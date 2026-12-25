/* =================================================================================
   KenshiYAML — 本地零依赖 YAML 解析器（无 CDN）
   支持：缩进映射、嵌套对象、YAML 列表、内联 JSON 对象/数组、引号字符串、数字/布尔/null
   并自动清除 $__META_EXTENSIBLE__$ 标记
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.KenshiYAML = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  var META_MARKER = '$__META_EXTENSIBLE__$';

  function stripComment(line) {
    var inSingle = false;
    var inDouble = false;
    var escaped = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (escaped) { escaped = false; continue; }
      if (ch === '\\' && inDouble) { escaped = true; continue; }
      if (ch === "'" && !inDouble) { inSingle = !inSingle; continue; }
      if (ch === '"' && !inSingle) { inDouble = !inDouble; continue; }
      if (ch === '#' && !inSingle && !inDouble) {
        if (i === 0 || line[i - 1] === ' ' || line[i - 1] === '\t') {
          return line.slice(0, i);
        }
      }
    }
    return line;
  }

  function findColon(str) {
    var inSingle = false;
    var inDouble = false;
    var escaped = false;
    var depth = 0;
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (escaped) { escaped = false; continue; }
      if (ch === '\\' && inDouble) { escaped = true; continue; }
      if (ch === "'" && !inDouble) { inSingle = !inSingle; continue; }
      if (ch === '"' && !inSingle) { inDouble = !inDouble; continue; }
      if (!inSingle && !inDouble) {
        if (ch === '{' || ch === '[') depth++;
        else if (ch === '}' || ch === ']') depth = Math.max(0, depth - 1);
        else if (ch === ':' && depth === 0) {
          var next = str[i + 1];
          if (next === undefined || next === ' ' || next === '\t') {
            return i;
          }
        }
      }
    }
    return -1;
  }

  function parseScalar(raw) {
    var s = raw.trim();
    if (s === '') return '';
    if (s === 'null' || s === 'Null' || s === 'NULL' || s === '~') return null;
    if (s === 'true' || s === 'True' || s === 'TRUE') return true;
    if (s === 'false' || s === 'False' || s === 'FALSE') return false;

    // Inline JSON object or array
    if ((s[0] === '{' && s[s.length - 1] === '}') || (s[0] === '[' && s[s.length - 1] === ']')) {
      try {
        return cleanMeta(JSON.parse(s));
      } catch (e) {
        // Fallback: try converting single quotes safely for simple literals
        try {
          var normalized = s
            .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, '"$1"')
            .replace(/\bTrue\b/g, 'true')
            .replace(/\bFalse\b/g, 'false')
            .replace(/\bNone\b/g, 'null');
          return cleanMeta(JSON.parse(normalized));
        } catch (e2) {
          return s;
        }
      }
    }

    // Quoted string
    if (s[0] === '"' && s[s.length - 1] === '"' && s.length >= 2) {
      try {
        return JSON.parse(s);
      } catch (e) {
        return s.slice(1, -1);
      }
    }
    if (s[0] === "'" && s[s.length - 1] === "'" && s.length >= 2) {
      return s.slice(1, -1).replace(/''/g, "'");
    }

    // Number
    if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(s)) {
      var n = Number(s);
      if (!isNaN(n)) return n;
    }

    return s;
  }

  function cleanMeta(value) {
    if (Array.isArray(value)) {
      var out = [];
      for (var i = 0; i < value.length; i++) {
        if (value[i] === META_MARKER) continue;
        out.push(cleanMeta(value[i]));
      }
      return out;
    }
    if (value && typeof value === 'object') {
      var obj = {};
      var keys = Object.keys(value);
      for (var j = 0; j < keys.length; j++) {
        var k = keys[j];
        if (k === META_MARKER) continue;
        var v = value[k];
        if (v === META_MARKER) continue;
        obj[k] = cleanMeta(v);
      }
      return obj;
    }
    if (typeof value === 'string' && value.indexOf(META_MARKER) !== -1) {
      return value.split(META_MARKER).join('').trim();
    }
    return value;
  }

  function parse(yamlText) {
    if (!yamlText || typeof yamlText !== 'string') return {};
    var rawLines = yamlText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    var tokens = [];

    for (var i = 0; i < rawLines.length; i++) {
      var cleaned = stripComment(rawLines[i]).replace(/\s+$/, '');
      if (!cleaned.trim()) continue;
      if (cleaned.trim() === '---' || cleaned.trim() === '...') continue;
      var indentMatch = cleaned.match(/^(\s*)/);
      var indent = indentMatch ? indentMatch[1].replace(/\t/g, '  ').length : 0;
      tokens.push({ indent: indent, text: cleaned.trim() });
    }

    var idx = 0;

    function parseBlock(minIndent) {
      if (idx >= tokens.length) return {};
      var first = tokens[idx];
      if (first.indent < minIndent) return {};
      if (first.text === '-' || first.text.indexOf('- ') === 0) {
        return parseSequence(first.indent);
      }
      return parseMapping(first.indent);
    }

    function parseSequence(seqIndent) {
      var arr = [];
      while (idx < tokens.length) {
        var tok = tokens[idx];
        if (tok.indent < seqIndent) break;
        if (tok.indent > seqIndent) break;
        if (tok.text !== '-' && tok.text.indexOf('- ') !== 0) break;

        var afterDash = tok.text === '-' ? '' : tok.text.slice(2).trim();
        idx++;

        if (afterDash === '') {
          if (idx < tokens.length && tokens[idx].indent > seqIndent) {
            arr.push(parseBlock(tokens[idx].indent));
          } else {
            arr.push(null);
          }
          continue;
        }

        // Check if list item starts an inline mapping: "- key: value"
        var colonPos = findColon(afterDash);
        if (colonPos !== -1 && afterDash[0] !== '{' && afterDash[0] !== '[') {
          var itemKey = afterDash.slice(0, colonPos).trim().replace(/^['"]|['"]$/g, '');
          var itemValRaw = afterDash.slice(colonPos + 1).trim();
          var itemObj = {};
          if (itemValRaw === '') {
            if (idx < tokens.length && tokens[idx].indent > seqIndent) {
              itemObj[itemKey] = parseBlock(tokens[idx].indent);
            } else {
              itemObj[itemKey] = null;
            }
          } else {
            itemObj[itemKey] = parseScalar(itemValRaw);
          }
          // Consume sibling keys belonging to this object item
          if (idx < tokens.length && tokens[idx].indent > seqIndent) {
            var moreIndent = tokens[idx].indent;
            var more = parseMapping(moreIndent);
            if (more && typeof more === 'object' && !Array.isArray(more)) {
              var mk = Object.keys(more);
              for (var k = 0; k < mk.length; k++) itemObj[mk[k]] = more[mk[k]];
            }
          }
          arr.push(itemObj);
        } else {
          arr.push(parseScalar(afterDash));
        }
      }
      return arr;
    }

    function parseMapping(mapIndent) {
      var obj = {};
      while (idx < tokens.length) {
        var tok = tokens[idx];
        if (tok.indent < mapIndent) break;
        if (tok.indent > mapIndent) break;
        if (tok.text === '-' || tok.text.indexOf('- ') === 0) break;

        var colonPos = findColon(tok.text);
        if (colonPos === -1) {
          idx++;
          continue;
        }
        var rawKey = tok.text.slice(0, colonPos).trim();
        var key = rawKey;
        if ((key[0] === '"' && key[key.length - 1] === '"') || (key[0] === "'" && key[key.length - 1] === "'")) {
          key = key.slice(1, -1);
        }
        var valRaw = tok.text.slice(colonPos + 1).trim();
        idx++;

        if (valRaw === '|' || valRaw === '|-') {
          var blockLines = [];
          var blockIndent = -1;
          while (idx < tokens.length && tokens[idx].indent > mapIndent) {
            if (blockIndent === -1) blockIndent = tokens[idx].indent;
            blockLines.push(tokens[idx].text);
            idx++;
          }
          obj[key] = blockLines.join('\n');
        } else if (valRaw === '') {
          if (idx < tokens.length && tokens[idx].indent > mapIndent) {
            obj[key] = parseBlock(tokens[idx].indent);
          } else if (idx < tokens.length && tokens[idx].indent === mapIndent &&
            (tokens[idx].text === '-' || tokens[idx].text.indexOf('- ') === 0)) {
            obj[key] = parseSequence(tokens[idx].indent);
          } else {
            obj[key] = {};
          }
        } else {
          obj[key] = parseScalar(valRaw);
        }
      }
      return obj;
    }

    return cleanMeta(parseBlock(0));
  }

  return {
    parse: parse,
    cleanMeta: cleanMeta,
    META_MARKER: META_MARKER
  };
});
