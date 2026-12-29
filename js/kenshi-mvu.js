/* =================================================================================
   Kenshi_MVUEngine — 完整 MVU 命令解析与执行引擎
   支持：
     - _.set('path', newVal)             两参数赋值
     - _.set('path', oldVal, newVal)     三参数校验赋值
     - _.assign('path', val)             数组追加 / 对象合并 / 字段添加
     - _.assign('path', key, val)        对象指定键写入 / 数组指定索引写入
     - _.remove('path', indexOrKeyOrVal) 数组索引/值删除、对象键删除
     - _.add('path', delta)              数值累加/减（不是数组插入！）
   路径解析支持点号与方括号索引：
     如 属性与技能.潜行技能.潜行.xp、人际关系[0].好感度、物品栏[1]
   执行前自动剥离 <update_analysis>...</update_analysis> 与行内注释 // ...
   返回可读的执行报告 { applied, failed, errors, warnings }
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Kenshi_MVUEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  function deepClone(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) {
      var arr = [];
      for (var i = 0; i < obj.length; i++) arr.push(deepClone(obj[i]));
      return arr;
    }
    var out = {};
    var keys = Object.keys(obj);
    for (var j = 0; j < keys.length; j++) out[keys[j]] = deepClone(obj[keys[j]]);
    return out;
  }

  /**
   * Parse a path like "人际关系[0].好感度" or "功法与能力.内功列表[2]['熟练度']"
   * into an array of string/number segments: ["人际关系", 0, "好感度"]
   */
  function parsePath(pathStr) {
    if (typeof pathStr !== 'string') return [];
    var s = pathStr.trim();
    // Optional leading stat_data. prefix
    if (s.indexOf('stat_data.') === 0) s = s.slice('stat_data.'.length);
    var segments = [];
    var i = 0;
    var buf = '';

    function flushBuf() {
      var t = buf.trim();
      if (t !== '') segments.push(t);
      buf = '';
    }

    while (i < s.length) {
      var ch = s[i];
      if (ch === '.') {
        flushBuf();
        i++;
      } else if (ch === '[') {
        flushBuf();
        i++;
        var quote = '';
        var idxBuf = '';
        if (s[i] === '"' || s[i] === "'") {
          quote = s[i];
          i++;
          while (i < s.length && s[i] !== quote) {
            if (s[i] === '\\' && i + 1 < s.length) { idxBuf += s[i + 1]; i += 2; continue; }
            idxBuf += s[i];
            i++;
          }
          if (s[i] === quote) i++;
          while (i < s.length && s[i] !== ']') i++;
          if (s[i] === ']') i++;
          segments.push(idxBuf);
        } else {
          while (i < s.length && s[i] !== ']') {
            idxBuf += s[i];
            i++;
          }
          if (s[i] === ']') i++;
          var trimmed = idxBuf.trim();
          if (/^\d+$/.test(trimmed)) segments.push(parseInt(trimmed, 10));
          else if (trimmed !== '') segments.push(trimmed);
        }
      } else {
        buf += ch;
        i++;
      }
    }
    flushBuf();
    return segments;
  }

  function getByPath(root, segments) {
    var cur = root;
    for (var i = 0; i < segments.length; i++) {
      if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
      cur = cur[segments[i]];
    }
    return cur;
  }

  function ensureContainer(parent, key, nextKey) {
    if (parent[key] === undefined || parent[key] === null || typeof parent[key] !== 'object') {
      parent[key] = typeof nextKey === 'number' ? [] : {};
    }
    return parent[key];
  }

  function setByPath(root, segments, value) {
    if (!segments.length) return false;
    var cur = root;
    for (var i = 0; i < segments.length - 1; i++) {
      var seg = segments[i];
      var nextSeg = segments[i + 1];
      cur = ensureContainer(cur, seg, nextSeg);
    }
    cur[segments[segments.length - 1]] = deepClone(value);
    return true;
  }

  function valuesEqual(a, b) {
    if (a === b) return true;
    if (typeof a === 'number' && typeof b === 'number') {
      return Math.abs(a - b) < 1e-6;
    }
    if (a === null || b === null || a === undefined || b === undefined) return a === b;
    try {
      return JSON.stringify(a) === JSON.stringify(b);
    } catch (e) {
      return String(a) === String(b);
    }
  }

  /**
   * Parse a single JS/JSON-like argument literal safely without eval.
   */
  function parseLiteral(raw) {
    var s = raw.trim();
    if (s === '') return '';
    if (s === 'null' || s === 'None') return null;
    if (s === 'undefined') return undefined;
    if (s === 'true' || s === 'True') return true;
    if (s === 'false' || s === 'False') return false;
    if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(s)) {
      return Number(s);
    }
    // Single-quoted string
    if (s[0] === "'" && s[s.length - 1] === "'" && s.length >= 2) {
      return unescapeString(s.slice(1, -1));
    }
    // Double-quoted string
    if (s[0] === '"' && s[s.length - 1] === '"' && s.length >= 2) {
      try { return JSON.parse(s); } catch (e) { return unescapeString(s.slice(1, -1)); }
    }
    // Object or Array literal (supports JSON and relaxed single-quoted / unquoted keys)
    if ((s[0] === '{' && s[s.length - 1] === '}') || (s[0] === '[' && s[s.length - 1] === ']')) {
      try {
        return JSON.parse(s);
      } catch (e) {
        var relaxed = relaxJson(s);
        try {
          return JSON.parse(relaxed);
        } catch (e2) {
          throw new Error('无法解析对象/数组参数: ' + s.slice(0, 80));
        }
      }
    }
    return s;
  }

  function unescapeString(str) {
    return str
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\'/g, "'")
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, '\\');
  }

  function relaxJson(src) {
    var out = '';
    var i = 0;
    while (i < src.length) {
      var ch = src[i];
      if (ch === '"') {
        out += ch; i++;
        while (i < src.length) {
          if (src[i] === '\\' && i + 1 < src.length) { out += src[i] + src[i + 1]; i += 2; continue; }
          out += src[i];
          if (src[i] === '"') { i++; break; }
          i++;
        }
      } else if (ch === "'") {
        // Convert single-quoted string to double-quoted JSON string
        out += '"'; i++;
        while (i < src.length && src[i] !== "'") {
          if (src[i] === '\\' && i + 1 < src.length) {
            var next = src[i + 1];
            if (next === "'") { out += "'"; i += 2; continue; }
            out += src[i] + next; i += 2; continue;
          }
          if (src[i] === '"') out += '\\"';
          else out += src[i];
          i++;
        }
        out += '"';
        if (src[i] === "'") i++;
      } else if (ch === '{' || ch === ',') {
        out += ch; i++;
        while (i < src.length && /\s/.test(src[i])) { out += src[i]; i++; }
        // Quote unquoted object keys: foo:
        if (i < src.length && src[i] !== '"' && src[i] !== "'" && src[i] !== '}' && src[i] !== ']') {
          var keyStart = i;
          while (i < src.length && /[^:\s,}]/.test(src[i])) i++;
          var candidate = src.slice(keyStart, i);
          var look = i;
          while (look < src.length && /\s/.test(src[look])) look++;
          if (src[look] === ':') {
            out += '"' + candidate + '"';
          } else {
            out += candidate;
          }
        }
      } else {
        out += ch; i++;
      }
    }
    return out
      .replace(/\bTrue\b/g, 'true')
      .replace(/\bFalse\b/g, 'false')
      .replace(/\bNone\b/g, 'null')
      .replace(/,\s*([}\]])/g, '$1');
  }

  /**
   * Split comma-separated arguments inside `_.op(...)`, respecting quotes and nesting.
   */
  function splitArgs(argText) {
    var args = [];
    var cur = '';
    var inSingle = false;
    var inDouble = false;
    var escaped = false;
    var brace = 0;
    var bracket = 0;
    var paren = 0;

    for (var i = 0; i < argText.length; i++) {
      var ch = argText[i];
      if (escaped) { cur += ch; escaped = false; continue; }
      if ((inSingle || inDouble) && ch === '\\') { cur += ch; escaped = true; continue; }
      if (ch === "'" && !inDouble) { inSingle = !inSingle; cur += ch; continue; }
      if (ch === '"' && !inSingle) { inDouble = !inDouble; cur += ch; continue; }
      if (!inSingle && !inDouble) {
        if (ch === '{') brace++;
        else if (ch === '}') brace--;
        else if (ch === '[') bracket++;
        else if (ch === ']') bracket--;
        else if (ch === '(') paren++;
        else if (ch === ')') paren--;
        else if (ch === ',' && brace === 0 && bracket === 0 && paren === 0) {
          args.push(cur.trim());
          cur = '';
          continue;
        }
      }
      cur += ch;
    }
    if (cur.trim() !== '') args.push(cur.trim());
    return args;
  }

  /**
   * Extract all `_.(set|assign|remove|add)(...)` calls from an `<update>` block string.
   */
  function extractCommands(updateText) {
    if (!updateText || typeof updateText !== 'string') return [];
    // Remove <update_analysis>...</update_analysis> and HTML comments
    var text = updateText
      .replace(/<update_analysis>[\s\S]*?<\/update_analysis>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '');

    var cmds = [];
    var re = /_\.(set|assign|remove|add)\s*\(/g;
    var match;
    while ((match = re.exec(text)) !== null) {
      var op = match[1];
      var openIdx = re.lastIndex; // right after '('
      var inSingle = false;
      var inDouble = false;
      var escaped = false;
      var depth = 1;
      var i = openIdx;
      while (i < text.length && depth > 0) {
        var ch = text[i];
        if (escaped) { escaped = false; i++; continue; }
        if ((inSingle || inDouble) && ch === '\\') { escaped = true; i++; continue; }
        if (ch === "'" && !inDouble) { inSingle = !inSingle; i++; continue; }
        if (ch === '"' && !inSingle) { inDouble = !inDouble; i++; continue; }
        if (!inSingle && !inDouble) {
          if (ch === '(') depth++;
          else if (ch === ')') depth--;
        }
        i++;
      }
      if (depth !== 0) {
        cmds.push({ op: op, rawArgs: '', parseError: '括号未闭合' });
        break;
      }
      var rawArgs = text.slice(openIdx, i - 1);
      cmds.push({ op: op, rawArgs: rawArgs, raw: text.slice(match.index, i) });
      re.lastIndex = i;
    }
    return cmds;
  }

  function getFactionDesc(val) {
    if (val >= 75) return '崇敬';
    if (val >= 50) return '尊敬';
    if (val >= 30) return '友善';
    if (val >= 10) return '中立';
    if (val >= -10) return '冷淡';
    if (val >= -30) return '厌恶';
    if (val >= -75) return '敌对';
    return '仇恨';
  }

  function getLimbStatus(cur, max, part, toughness) {
    var m = Math.max(1, Number(max) || 100), v = Number(cur) || 0;
    if (part === '头部' || part === '躯干' || part === '腹部') {
      if (v < -m) return '死亡';
      var t = Number(toughness); if (!Number.isFinite(t)) t = 50;
      if (v <= -(10 + 0.75 * Math.max(0, Math.min(100, t)))) return '昏迷';
    } else if (part) {
      if (v < -m) return '残废';
    } else if (v < -m) return '残废';
    if (v <= 0) return '重伤';
    if (v > m) return '正常';
    var ratio = m > 0 ? v / m : 0;
    if (ratio >= 0.75) return '正常';
    if (ratio >= 0.25) return '受伤';
    return '重伤';
  }

  function calcRequiredXP(level) {
    // Schema 3: xp is the fractional part of the skill value in percentage points.
    // Every whole level costs 100 points; difficulty is applied to each gain by
    // ((101 − current continuous skill) / 101)^2 instead of a rising threshold.
    return 100;
  }

  /**
   * Apply MVU commands to a stat_data object (mutates target when mutate=true, else clones).
   * Returns { data, applied, failed, errors, warnings }
   */
  function applyUpdate(statData, updateText, options) {
    options = options || {};
    var working = options.mutate ? statData : deepClone(statData || {});
    var commands = extractCommands(updateText);
    var applied = [];
    var failed = [];
    var errors = [];
    var warnings = [];

    for (var c = 0; c < commands.length; c++) {
      var cmd = commands[c];
      if (cmd.parseError) {
        failed.push(cmd);
        errors.push('命令 _.' + cmd.op + ' 解析失败: ' + cmd.parseError);
        continue;
      }
      var rawArgList = splitArgs(cmd.rawArgs);
      var args;
      try {
        args = rawArgList.map(parseLiteral);
      } catch (e) {
        failed.push(cmd);
        errors.push('命令 ' + cmd.raw.slice(0, 60) + ' 参数错误: ' + e.message);
        continue;
      }

      if (args.length < 2) {
        failed.push(cmd);
        errors.push('命令 _.' + cmd.op + ' 参数不足 (至少需要路径和值): ' + cmd.raw.slice(0, 60));
        continue;
      }

      var pathStr = String(args[0]);
      var segments = parsePath(pathStr);
      if (!segments.length) {
        failed.push(cmd);
        errors.push('命令 _.' + cmd.op + ' 路径无效: ' + pathStr);
        continue;
      }

      try {
        if (cmd.op === 'set') {
          var newVal, hasOld = false, expectedOld;
          if (args.length >= 3) {
            hasOld = true;
            expectedOld = args[1];
            newVal = args[2];
          } else {
            newVal = args[1];
          }
          if (hasOld) {
            var actualOld = getByPath(working, segments);
            if (actualOld !== undefined && !valuesEqual(actualOld, expectedOld)) {
              warnings.push('_.set 旧值不一致: ' + pathStr + ' (期望 ' + JSON.stringify(expectedOld) + ', 实际 ' + JSON.stringify(actualOld) + ')，已按新值写入');
            }
          }
          setByPath(working, segments, newVal);
          applied.push({ op: 'set', path: pathStr, value: newVal });
        } else if (cmd.op === 'assign') {
          var target = getByPath(working, segments);
          if (args.length >= 3) {
            var key = args[1];
            var val = args[2];
            if (Array.isArray(target)) {
              var idx = typeof key === 'number' ? key : parseInt(key, 10);
              if (!isNaN(idx)) target[idx] = deepClone(val);
              else target.push(deepClone(val));
            } else if (target && typeof target === 'object') {
              target[String(key)] = deepClone(val);
            } else {
              var newObj = {};
              newObj[String(key)] = deepClone(val);
              setByPath(working, segments, newObj);
            }
            applied.push({ op: 'assign', path: pathStr, key: key, value: val });
          } else {
            var addVal = args[1];
            if (Array.isArray(target)) {
              target.push(deepClone(addVal));
            } else if (target && typeof target === 'object') {
              if (addVal && typeof addVal === 'object' && !Array.isArray(addVal)) {
                var aKeys = Object.keys(addVal);
                for (var ak = 0; ak < aKeys.length; ak++) {
                  target[aKeys[ak]] = deepClone(addVal[aKeys[ak]]);
                }
              } else {
                throw new Error('向对象 assign 必须传入对象或使用三参数 _.assign(path, key, value)');
              }
            } else if (target === undefined) {
              // Initialize as array for list-like paths or primitive items; otherwise object
              var lastSeg = String(segments[segments.length - 1]);
              var looksLikeList = /(列表|清单|记录|关系|效果|List|Items)$/i.test(lastSeg);
              if (looksLikeList || !(addVal && typeof addVal === 'object' && !Array.isArray(addVal))) {
                setByPath(working, segments, [deepClone(addVal)]);
              } else {
                setByPath(working, segments, deepClone(addVal));
              }
            } else {
              // Convert scalar to array only when explicitly assigning to non-object
              setByPath(working, segments, [target, deepClone(addVal)]);
            }
            applied.push({ op: 'assign', path: pathStr, value: addVal });
          }
        } else if (cmd.op === 'remove') {
          var remTarget = getByPath(working, segments);
          var remArg = args[1];
          if (Array.isArray(remTarget)) {
            if (typeof remArg === 'number' && Number.isInteger(remArg)) {
              if (remArg >= 0 && remArg < remTarget.length) {
                remTarget.splice(remArg, 1);
                applied.push({ op: 'remove', path: pathStr, target: remArg });
              } else {
                throw new Error('数组索引越界: ' + remArg + ' (长度 ' + remTarget.length + ')');
              }
            } else {
              var foundIdx = -1;
              for (var fi = 0; fi < remTarget.length; fi++) {
                if (valuesEqual(remTarget[fi], remArg)) { foundIdx = fi; break; }
              }
              if (foundIdx === -1) {
                throw new Error('数组中未找到元素: ' + JSON.stringify(remArg));
              }
              remTarget.splice(foundIdx, 1);
              applied.push({ op: 'remove', path: pathStr, target: remArg });
            }
          } else if (remTarget && typeof remTarget === 'object') {
            var rk = String(remArg);
            if (!Object.prototype.hasOwnProperty.call(remTarget, rk)) {
              throw new Error('对象中不存在键: ' + rk);
            }
            delete remTarget[rk];
            applied.push({ op: 'remove', path: pathStr, target: rk });
          } else {
            throw new Error('目标路径不是数组或对象: ' + pathStr);
          }
        } else if (cmd.op === 'add') {
          var delta = Number(args[1]);
          if (isNaN(delta)) {
            throw new Error('_.add 需要数值增量，收到: ' + JSON.stringify(args[1]));
          }
          var curVal = getByPath(working, segments);
          var baseNum = curVal === undefined ? 0 : Number(curVal);
          if (isNaN(baseNum)) {
            throw new Error('目标路径当前值不是数字: ' + pathStr + ' = ' + JSON.stringify(curVal));
          }
          var nextNum = Math.round((baseNum + delta) * 10000) / 10000;
          setByPath(working, segments, nextNum);
          applied.push({ op: 'add', path: pathStr, delta: delta, value: nextNum });
        }
      } catch (e) {
        failed.push(cmd);
        errors.push('命令 _.' + cmd.op + '(\'' + pathStr + '\', ...) 执行失败: ' + e.message);
      }
    }

    return {
      data: working,
      applied: applied,
      failed: failed,
      errors: errors,
      warnings: warnings,
      total: commands.length
    };
  }

  return {
    parsePath: parsePath,
    getByPath: getByPath,
    setByPath: setByPath,
    extractCommands: extractCommands,
    applyUpdate: applyUpdate,
    deepClone: deepClone,
    getFactionDesc: getFactionDesc,
    getLimbStatus: getLimbStatus,
    calcRequiredXP: calcRequiredXP
  };
});
