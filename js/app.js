/* =================================================================================
   Kenshi 废土终端 — 主运行时（基于 D:\dushixiaoyuan 架构重构）
   数据流：玩家输入 → 世界书(带Token预算)/系统提示/历史/stat_data → 流式 API
          → 解析 <zhengwen>/<sum>/<update> → Kenshi_MVUEngine 执行 → IndexedDB 快照 → 刷新面板
   ================================================================================= */
(function() {
  'use strict';

  var STORAGE_PREFIX = 'kenshi_';
  var DB_NAME = 'KenshiTerminal';
  var DB_VERSION = 2;

  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function fmtItemNumber(value) {
    var n = Number(value);
    if (!Number.isFinite(n)) return '—';
    return String(Math.round(n * 1000) / 1000);
  }

  // Naming guard: models sometimes dodge an unusual stored name ("我去") with descriptive
  // stand-ins learned from earlier replies. Normalize those narration aliases deterministically.
  function getNarrationPlayerName(state) {
    var raw = state && state['角色信息'] ? state['角色信息']['姓名'] : '';
    var name = String(raw === undefined || raw === null ? '' : raw).replace(/[\r\n\t]+/g, ' ').trim().slice(0, 80);
    if (!name || name === '未知' || name === '{{user}}' || name === '玩家') return '';
    return name;
  }
  function normalizeNarrationAliases(text, playerName) {
    if (!playerName) return text;
    // Only explicit speaker-stand-ins invalidated by the host rules; don't touch generic
    // pronouns like “那个人/此人” that may legitimately refer to an NPC.
    return String(text === undefined || text === null ? '' : text).replace(/(?:(?:那个|这个|那位|这位)?(?:讲的人|说话的人|提问的人|发问的人))/g, playerName);
  }
  function buildPlayerNamingGuard(playerName) {
    if (!playerName) return '';
    return '# 玩家称谓（本轮硬性校对）\n当前玩家角色的姓名是「' + playerName + '」。在正文和摘要里指代玩家时，必须完整使用这个姓名，或在与角色性别相符时使用“他/她”；禁止出现“讲的人”“讲话的人”“说话的人”“提问的人”“发问的人”“开口的人”“玩家”等代称。此前历史中若有这些旧代称，指的都是当前玩家，必须一律改称「' + playerName + '」。即使姓名像口语、误填或不合常理，也把它当作专名原样使用，不得自行改名。';
  }

  function npcProfileOrigin(profile) {
    var src = profile && profile.profileSource || '';
    if (src === 'wiki-archetype-template') return {
      kind: 'template', label: '设定模板 · ' + (profile.templateTitle || profile.templateId || ''),
      detail: '档案来源：设定模板「' + (profile.templateTitle || profile.templateId || '') + '」。属性范围来自公开 Wiki 的该兵种统计；武器/护甲从本地装备库中的模板允许清单确定性生成。模板未覆盖的字段/装备有本地推定或省略，不代表每个原版实例的精确随机结果。'
    };
    if (src === 'legacy-relation-heuristic') return {
      kind: 'legacy', label: '旧版本地推定',
      detail: '档案来源：旧版本地推定。此档案在模板匹配上线前生成，已保留原数值与装备、不会自动重写；它们可能与人物描述或世界书设定不一致。'
    };
    if (src === 'local-estimated') return {
      kind: 'estimated', label: '本地推定',
      detail: '档案来源：本地推定。没有匹配到任何已知 NPC 原型模板；使用通用兜底模板，不代表设定中的真实数值与装备。'
    };
    if (src === 'trial-recruited') return { kind: 'trial', label: '试炼场招募原档', detail: '档案来源：试炼场生成并招募，保留那场战斗的原始数值与装备。' };
    if (src === 'companion') return { kind: 'companion', label: '同伴原档案', detail: '档案来源：同伴系统沿用已有档案。' };
    if (src === 'trial-generated') return { kind: 'trial', label: '试炼场生成', detail: '档案来源：试炼场本地生成。' };
    return { kind: 'unknown', label: '已保存档案', detail: '档案来源未标记。' };
  }

  function escJsStr(str) {
    return esc(String(str === undefined || str === null ? '' : str)
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/\r/g, '')
      .replace(/\n/g, '\\n'));
  }

  function zhWeapon(w) { return window.KenshiLocale && w ? window.KenshiLocale.weaponName(w) : ((w && w.name) || ''); }
  function zhArmor(a) { return window.KenshiLocale && a ? window.KenshiLocale.armorName(a) : ((a && a.name) || ''); }
  function zhEquipment(rawName) {
    if (!rawName) return rawName;
    var info = window.KenshiItems ? window.KenshiItems.getItemInfo(rawName) : null;
    return info && info.displayName ? info.displayName : rawName;
  }

  function showToast(msg, type) {
    var box = document.getElementById('toastContainer');
    if (!box) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function() {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(function() { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    }, 3200);
  }

  // v0 saves used the old currency key/label. Migrate state snapshots without touching story prose.
  function migrateLegacyCurrency(value) {
    if (Array.isArray(value)) return value.map(migrateLegacyCurrency);
    if (value && typeof value === 'object') {
      var out = {};
      Object.keys(value).forEach(function(k) {
        var nk = k === '信用点' ? '开币' : k;
        out[nk] = migrateLegacyCurrency(value[k]);
      });
      return out;
    }
    if (typeof value === 'string' && value.indexOf('信用点') !== -1) return value.replace(/信用点/g, '开币（Cats）');
    return value;
  }

  // Skeletons do not eat or sleep: their hunger/fatigue fields and related statuses are invariant,
  // even when an eligible opening (such as Rock Bottom) normally starts a living character hungry.
  function normalizeSkeletonMetabolism(state) {
    if (!state || !state['角色信息'] || state['角色信息']['种族'] !== '骨人') return state;
    if (!state['生命状态'] || typeof state['生命状态'] !== 'object') return state;
    var vitals = state['生命状态'];
    function fractionMax(text, fallback) {
      var parts = String(text === undefined || text === null ? '' : text).split('/');
      var max = parts.length > 1 ? parseFloat(parts[1]) : parseFloat(parts[0]);
      if (!Number.isFinite(max) || max <= 0) max = fallback;
      return max;
    }
    var hungerMax = fractionMax(vitals['饱食度'], 250);
    var fatigueMax = fractionMax(vitals['疲劳度'], 100);
    vitals['饱食度'] = hungerMax.toFixed(1) + '/' + hungerMax.toFixed(1);
    vitals['疲劳度'] = '0.0/' + fatigueMax.toFixed(1);
    if (typeof vitals['身体状态'] === 'string') {
      var statusParts = vitals['身体状态'].split(/\s*[\/、，,]\s*/).map(function(x) { return x.trim(); }).filter(Boolean)
        .filter(function(x) { return !/(饥饿|挨饿|饥肠|饱食|疲劳|力竭|疲惫|困倦)/.test(x); });
      vitals['身体状态'] = statusParts.length ? statusParts.join('/') : '正常';
    }
    if (Array.isArray(state['当前状态效果'])) {
      state['当前状态效果'] = state['当前状态效果'].filter(function(effect) {
        return !/(饥饿|挨饿|饥肠|饱食度|疲劳|力竭|疲惫|困倦)/.test(String(effect));
      });
    }
    return state;
  }

  // Some opening narratives mention the default (living) starter being hungry. Bones need a variant.
  function skeletonGreeting(openingId, greeting) {
    var text = String(greeting || '');
    if (openingId === 'son_of_captain') {
      return text.replace('你发现自己身无分文且饥肠辘辘', '你发现自己身无分文；作为骨人，你不会饥饿也不会疲劳');
    }
    if (openingId === 'rock_bottom') {
      return text
        .replace('你孤身一人、没有武器、赤身裸体、饥肠辘辘，迷失在满是奴隶主的荒漠之中，而且你刚刚失去了一条手臂。祝你好运。', '你孤身一人、没有武器、赤身裸体，迷失在满是奴隶主的荒漠之中，而且你刚刚失去了一条手臂。骨人不会饥饿也不会疲劳，但断臂和奴隶主不会因此手下留情。祝你好运。')
        .replace('所有的人物数据都是 1，并且已经处于饥饿状态。', '所有人物的数据都是 1；作为骨人，你不需要进食，也不会疲劳，但失去的左臂仍处于截肢状态。');
    }
    if (openingId === 'guy_with_dog') {
      return text.replace('一个无家可归、饥肠辘辘的漂泊者救了一只被遗弃的小狗。它似乎非常没用。也许他只会吃了它。', '一个无家可归的漂泊者救了一只被遗弃的小狗。它似乎非常没用。作为骨人，你不需要进食，也不用担心多一张嘴——也许它只是派不上用场。');
    }
    return text;
  }

  function openingSummaryForRace(opening, race) {
    if (opening && opening.id === 'rock_bottom' && race === '骨人') {
      return '赤身裸体、左臂截肢、0开币（Cats），迷失在满是奴隶主的大沙漠；骨人不需要进食，也不会疲劳，全属性 1。';
    }
    return opening ? opening.summary : '';
  }

  // ==================== 1. ST_EventBus ====================
  function ST_EventBus() {
    var listeners = {};
    this.on = function(ev, cb) {
      if (!listeners[ev]) listeners[ev] = [];
      listeners[ev].push(cb);
      var self = this;
      return function() { self.off(ev, cb); };
    };
    this.off = function(ev, cb) {
      var list = listeners[ev];
      if (!list) return;
      var i = list.indexOf(cb);
      if (i !== -1) list.splice(i, 1);
    };
    this.emit = function(ev, data) {
      var list = listeners[ev];
      if (!list) return;
      for (var i = 0; i < list.length; i++) {
        try { list[i](data); } catch (e) { console.warn('[EventBus]', ev, e); }
      }
    };
  }

  // ==================== 2. ST_IDBManager (KenshiTerminal) ====================
  function ST_IDBManager() {
    var STORES = ['chats', 'lorebooks', 'settings', 'presets', 'session_meta', 'battles'];
    var _db = null;

    this.open = function() {
      if (_db) return Promise.resolve(_db);
      return new Promise(function(resolve, reject) {
        if (!window.indexedDB) return reject(new Error('浏览器不支持 IndexedDB'));
        var req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = function(e) {
          var db = e.target.result;
          STORES.forEach(function(s) {
            if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
          });
        };
        req.onsuccess = function(e) { _db = e.target.result; resolve(_db); };
        req.onerror = function() { reject(req.error || new Error('IndexedDB 打开失败')); };
      });
    };

    this.get = function(store, id) {
      return this.open().then(function(db) {
        return new Promise(function(resolve, reject) {
          var tx = db.transaction(store, 'readonly');
          var req = tx.objectStore(store).get(id);
          req.onsuccess = function() { resolve(req.result || null); };
          req.onerror = function() { reject(req.error); };
        });
      });
    };

    this.put = function(store, record) {
      return this.open().then(function(db) {
        return new Promise(function(resolve, reject) {
          var tx = db.transaction(store, 'readwrite');
          var req = tx.objectStore(store).put(record);
          req.onsuccess = function() { resolve(record); };
          req.onerror = function() { reject(req.error); };
        });
      });
    };

    this.del = function(store, id) {
      return this.open().then(function(db) {
        return new Promise(function(resolve, reject) {
          var tx = db.transaction(store, 'readwrite');
          var req = tx.objectStore(store).delete(id);
          req.onsuccess = function() { resolve(); };
          req.onerror = function() { reject(req.error); };
        });
      });
    };

    this.getAll = function(store) {
      return this.open().then(function(db) {
        return new Promise(function(resolve, reject) {
          var tx = db.transaction(store, 'readonly');
          var req = tx.objectStore(store).getAll();
          req.onsuccess = function() { resolve(req.result || []); };
          req.onerror = function() { reject(req.error); };
        });
      });
    };

    this.clear = function(store) {
      return this.open().then(function(db) {
        return new Promise(function(resolve, reject) {
          var tx = db.transaction(store, 'readwrite');
          var req = tx.objectStore(store).clear();
          req.onsuccess = function() { resolve(); };
          req.onerror = function() { reject(req.error); };
        });
      });
    };
  }

  // ==================== 3. ST_StreamParser ====================
  function ST_StreamParser(tags, opaqueTags) {
    this.tags = tags || ['zhengwen', 'maintext', 'update', 'sum', 'option', 'thinking', 'think', 'disclaimer'];
    this.opaqueTags = opaqueTags || ['thinking', 'think', 'disclaimer', 'update'];

    this.parse = function(rawText) {
      var text = String(rawText || '');
      var result = { raw: text, blocks: {} };
      this.tags.forEach(function(tag) {
        var re = new RegExp('<' + tag + '>([\\s\\S]*?)(?:<\\/' + tag + '>|$)', 'gi');
        var matches = [];
        var m;
        while ((m = re.exec(text)) !== null) {
          matches.push(m[1].trim());
        }
        if (matches.length) result.blocks[tag] = matches.join('\n');
      });

      // Extract clean visible story body
      if (result.blocks.zhengwen) {
        result.story = result.blocks.zhengwen;
      } else if (result.blocks.maintext) {
        result.story = result.blocks.maintext;
      } else {
        // Fallback: strip opaque/update/sum/StatusPlaceHolderImpl tags
        var cleaned = text;
        ['update', 'sum', 'thinking', 'think', 'disclaimer'].forEach(function(t) {
          cleaned = cleaned.replace(new RegExp('<' + t + '>[\\s\\S]*?(?:<\\/' + t + '>|$)', 'gi'), '');
        });
        cleaned = cleaned.replace(/<StatusPlaceHolderImpl\s*\/?>/gi, '');
        result.story = cleaned.trim();
      }
      result.update = result.blocks.update || '';
      result.sum = result.blocks.sum || '';
      result.thinking = [result.blocks.thinking, result.blocks.think].filter(Boolean).join('\n');
      return result;
    };
  }

  // ==================== 4. ST_VariableManager (直连 stat_data) ====================
  function ST_VariableManager(bus) {
    this.stat_data = {};

    this.buildInitialForOpening = function(opening, character) {
      var base = window.KenshiYAML.parse(window.KENSHI_INITVAR_YAML);
      base = migrateLegacyCurrency(base);
      if (window.KenshiSkills) base = window.KenshiSkills.migrateState(base);
      if (base && base['角色信息'] && (base['角色信息']['姓名'] === '{{user}}' || base['角色信息']['姓名'] === '' || base['角色信息']['姓名'] === undefined)) {
        base['角色信息']['姓名'] = '流浪者';
      }
      if (opening && opening.overrides) {
        var ov = opening.overrides;
        if (ov._allStats1 && base['属性与技能']) {
          Object.keys(base['属性与技能']).forEach(function(cat) {
            var group = base['属性与技能'][cat];
            if (group && typeof group === 'object') {
              Object.keys(group).forEach(function(sk) {
                group[sk] = { value: 1, xp: 0 };
              });
            }
          });
        }
        Object.keys(ov).forEach(function(path) {
          if (path === '_allStats1') return;
          var segs = window.Kenshi_MVUEngine.parsePath(path);
          window.Kenshi_MVUEngine.setByPath(base, segs, ov[path]);
        });
      }
      if (opening) applyOpeningStarterGearRolls(base, opening);
      if (opening) applyOpeningCompanionRolls(base, opening);
      if (opening) applyOpeningArmorQualityRolls(base, opening.id);
      if (opening) applyOpeningWeaponQualityRolls(base, opening.id);
      if (character && base['角色信息']) {
        if (character.name) base['角色信息']['姓名'] = String(character.name).trim();
        if (character.gender) base['角色信息']['性别'] = String(character.gender);
        if (character.race) base['角色信息']['种族'] = String(character.race);
        if (character.age !== undefined && character.age !== '' && Number.isFinite(Number(character.age))) base['角色信息']['年龄'] = Number(character.age);
        if (!base['角色详情']) base['角色详情'] = {};
        if (character.looks) base['角色详情']['当前外貌'] = String(character.looks);
        if (character.personality) base['角色详情']['性格特征'] = String(character.personality);
        if (!base['角色详情']['总体概述'] || base['角色详情']['总体概述'] === '暂无') {
          base['角色详情']['总体概述'] = (opening ? opening.title + '出身' : '废土旅人') + '，当前位于' + (base['角色信息']['位置'] || '未知');
        }
        if (character.race && base['身体部位状态']) {
          var allRaces = (window.KENSHI_CODEX && window.KENSHI_CODEX.races) || [];
          var raceInfo = allRaces.find(function(r) { return r.value === character.race || r.name === character.race; });
          var partMax = raceInfo && raceInfo.limbHpParts;
          if (partMax) {
            Object.keys(partMax).forEach(function(part) {
              var limb = base['身体部位状态'][part];
              if (!limb || typeof limb !== 'object') return;
              var oldMax = Number(limb.max) || 100;
              var cur = Number(limb.value);
              if (!Number.isFinite(cur)) cur = oldMax;
              var newMax = Number(partMax[part]);
              if (!Number.isFinite(newMax) || newMax <= 0) return;
              var wasFull = cur >= oldMax;
              limb.max = newMax;
              limb.value = wasFull ? newMax : Math.min(cur, newMax);
              limb.status = wasFull ? '正常' : window.Kenshi_MVUEngine.getLimbStatus(limb.value, newMax);
            });
          }
        }
      }
      if (window.KenshiLimbs) base = window.KenshiLimbs.ensure(base);
      ensureEquipmentContainers(base);
      base = normalizeSkeletonMetabolism(base);
      if (window.KenshiNutrition) base = window.KenshiNutrition.ensureState(base);
      if (window.KenshiItemMeta) base = window.KenshiItemMeta.ensureState(base);
      if (window.KenshiStorySummary) base = window.KenshiStorySummary.ensureState(base);
      return base;
    };

    this.setState = function(nextData, silent) {
      var previous = this.stat_data;
      var next = window.Kenshi_MVUEngine.deepClone(nextData || {}); var __timeSettled = next && next.timeSettled === true; if(next) delete next.timeSettled;
      if (window.KenshiSkills) next = window.KenshiSkills.migrateState(next);
      if (window.KenshiCombat && window.KenshiCombat.ensureWoundState) next = window.KenshiCombat.ensureWoundState(next);
      if (window.KenshiCombatNpc && window.KenshiCombatNpc.ensureRelationProfiles) next = window.KenshiCombatNpc.ensureRelationProfiles(next);
      if (window.KenshiLimbs) next = window.KenshiLimbs.ensure(next);
      ensureEquipmentContainers(next);
      this.stat_data = normalizeSkeletonMetabolism(next);
      if (window.KenshiItemMeta) this.stat_data = window.KenshiItemMeta.ensureState(this.stat_data);
      if (window.KenshiStorySummary) this.stat_data = window.KenshiStorySummary.ensureState(this.stat_data);
      if (window.KenshiNutrition) {
        this.stat_data = window.KenshiNutrition.ensureState(this.stat_data);
        if (!silent) {
          window.KenshiNutrition.clearBlackoutOnRecovery(this.stat_data);
          this.lastNutritionEvent = window.KenshiNutrition.applyTimePassage(previous, this.stat_data);
        }
      }
      if (!__timeSettled) { if (window.KenshiMedical && window.KenshiMedical.applyTimePassage) this.stat_data = window.KenshiMedical.applyTimePassage(previous, this.stat_data); }
      if (!__timeSettled && window.KenshiBleeding && window.KenshiMedical && previous && previous['角色信息'] && this.stat_data['角色信息']) { var bleedPrevM=window.KenshiMedical.parseTimeMinutes(previous['角色信息']['时间']); var bleedNextM=window.KenshiMedical.parseTimeMinutes(this.stat_data['角色信息']['时间']); if(bleedPrevM!==null&&bleedNextM!==null&&bleedNextM>bleedPrevM) this.stat_data=window.KenshiBleeding.tick(this.stat_data,(bleedNextM-bleedPrevM)); } if(window.KenshiMedical&&window.KenshiMedical.syncVitals)this.stat_data=window.KenshiMedical.syncVitals(this.stat_data);
      if (window.KenshiTownDynamics && this.stat_data && this.stat_data['城镇动态']) {
        try {
          var townResult = window.KenshiTownDynamics.syncCurrentTown(this.stat_data, {});
          if (townResult && townResult.state) this.stat_data = townResult.state;
          this.lastTownEvent = townResult || null;
          if (window.KenshiTownDynamics.syncWilderness) {
            var wildResult = window.KenshiTownDynamics.syncWilderness(this.stat_data, {});
            if (wildResult && wildResult.changed && wildResult.state) this.stat_data = wildResult.state;
            this.lastWildEvent = wildResult || null;
          }
        } catch (townError) { console.warn('[TownDynamics]', townError); }
      }
      window.stat_data = this.stat_data;
      if (!silent) bus.emit('vars:changed', this.stat_data);
    };

    this.getState = function() {
      return this.stat_data;
    };

    this.applyMvuUpdate = function(updateText) {
      var report = window.Kenshi_MVUEngine.applyUpdate(this.stat_data, updateText, { mutate: false });
      if (report.applied.length > 0) {
        this.setState(report.data, false);
        report.data = window.Kenshi_MVUEngine.deepClone(this.stat_data);
      }
      return report;
    };
  }

  // ==================== 5. ST_LorebookEngine（参考 SillyTavern World Info，带 Token 预算） ====================
  function ST_LorebookEngine() {
    this.entries = [];
    this.name = 'kenshi大陆 · 精炼世界书';

    this.loadDefault = function() {
      var core = window.Kenshi_MVUEngine.deepClone(window.KENSHI_LOREBOOK_ENTRIES || []);
      var rolebook = window.Kenshi_MVUEngine.deepClone(window.KENSHI_LOREBOOK_ROLEBOOK || []);
      // v0.19: the user's edited detailed worldbook is the default by itself. The old 23 core
      // summaries duplicated several detailed entries; only the race summary replaces 种族数据 in-place.
      this.entries = rolebook.length ? rolebook : core;
      this.name = rolebook.length ? 'kenshi大陆 · 完整世界书（手改详细版）' : 'kenshi大陆 · 精炼世界书';
      this.contentVersion = window.KENSHI_LOREBOOK_ROLEBOOK_VERSION || '';
    };

    this.setEntries = function(list, name, contentVersion) {
      this.entries = Array.isArray(list) ? list : [];
      if (name) this.name = name;
      this.contentVersion = contentVersion || '';
    };

    this.estimateTokens = function(text) {
      if (!text) return 0;
      return Math.ceil(String(text).length / 1.5);
    };

    function arr(v) {
      if (Array.isArray(v)) return v.map(function(x) { return String(x).trim(); }).filter(Boolean);
      if (typeof v === 'string' && v.trim()) return v.split(/[,，\n]/).map(function(s) { return s.trim(); }).filter(Boolean);
      return [];
    }
    function parsePosition(raw, ext) {
      var p = raw !== undefined && raw !== null && raw !== '' ? raw : (ext && ext.position);
      if (typeof p === 'string' && /before/i.test(p)) return 'before_char';
      if (p === 0 || p === '0') return 'before_char';
      return 'after_char';
    }
    function parseLogic(v) {
      var map = { '0': 'and_any', '1': 'not_all', '2': 'not_any', '3': 'and_all' };
      var s = String(v === undefined || v === null ? 'and_any' : v);
      return map[s] || (['and_any', 'not_all', 'not_any', 'and_all'].indexOf(s) !== -1 ? s : 'and_any');
    }
    function normalizeWorldEntry(e, i) {
      var ext = e.extensions && typeof e.extensions === 'object' ? e.extensions : {};
      function boolFlag(camel, snake) {
        var v = e[camel];
        if (v === undefined) v = e[snake];
        if (v === undefined) v = ext[camel];
        if (v === undefined) v = ext[snake];
        return v === true || v === 1 || v === 'true' || v === '1';
      }
      var comment = String(e.comment || e.name || e.memo || ('条目 ' + i));
      var content = String(e.content || '');
      var enabled = e.enabled !== undefined ? e.enabled !== false : (e.disable !== undefined ? !e.disable : (e.disabled !== undefined ? !e.disabled : true));
      var keys = arr(e.keys !== undefined ? e.keys : (e.key !== undefined ? e.key : e.keywords));
      var secondaryKeys = arr(e.secondaryKeys !== undefined ? e.secondaryKeys : (e.secondary_keys !== undefined ? e.secondary_keys : e.keysecondary));
      var selective = e.selective !== undefined ? !!e.selective : (e.selectiveLogic !== undefined && e.selectiveLogic !== null ? true : secondaryKeys.length > 0);
      var probabilityRaw = e.probability !== undefined ? e.probability : (ext.probability !== undefined ? ext.probability : 100);
      var probability = Number(probabilityRaw);
      if (!Number.isFinite(probability)) probability = 100;
      probability = Math.max(0, Math.min(100, probability));
      var orderRaw = e.order !== undefined ? e.order : (e.insertion_order !== undefined ? e.insertion_order : (e.insertionOrder !== undefined ? e.insertionOrder : (e.displayIndex !== undefined ? e.displayIndex : (ext.display_index !== undefined ? ext.display_index : 100))));
      var order = Number(orderRaw);
      if (!Number.isFinite(order)) order = 100;
      var depthRaw = e.depth !== undefined ? e.depth : ext.depth;
      var depth = Number(depthRaw);
      if (!Number.isFinite(depth)) depth = 4;
      return {
        id: e.id !== undefined ? e.id : (e.uid !== undefined ? e.uid : i),
        comment: comment,
        keys: keys,
        secondaryKeys: secondaryKeys,
        selective: selective,
        selectiveLogic: parseLogic(e.selectiveLogic !== undefined ? e.selectiveLogic : ext.selectiveLogic),
        constant: !!e.constant,
        enabled: enabled,
        position: parsePosition(e.position, ext),
        depth: depth,
        order: order,
        probability: probability,
        excludeRecursion: boolFlag('excludeRecursion', 'exclude_recursion'),
        preventRecursion: boolFlag('preventRecursion', 'prevent_recursion'),
        delayUntilRecursion: boolFlag('delayUntilRecursion', 'delay_until_recursion'),
        content: content,
        isHeavyRef: false
      };
    }

    /**
     * Import a SillyTavern World Info JSON / Character Book JSON (also tolerates an array or a V3 card's character_book).
     * Returns statistics for the UI; [initvar] and active MVU rule entries are not duplicated into lore text.
     */
    this.importWorldbookJson = function(obj) {
      if (!obj) throw new Error('未找到世界书 JSON');
      var raw = null;
      var name = '';
      if (Array.isArray(obj)) raw = obj;
      else if (obj.entries && Array.isArray(obj.entries)) { raw = obj.entries; name = obj.name || ''; }
      else if (obj.entries && typeof obj.entries === 'object') { raw = Object.keys(obj.entries).map(function(k) { return obj.entries[k]; }); name = obj.name || (obj.originalData && obj.originalData.name) || ''; }
      else if (obj.data && obj.data.character_book && Array.isArray(obj.data.character_book.entries)) { raw = obj.data.character_book.entries; name = obj.data.character_book.name || obj.data.name || obj.name || ''; }
      else if (obj.character_book && Array.isArray(obj.character_book.entries)) { raw = obj.character_book.entries; name = obj.character_book.name || obj.name || ''; }
      else if (obj.data && Array.isArray(obj.data.entries)) { raw = obj.data.entries; name = obj.data.name || obj.name || ''; }
      if (!raw) throw new Error('不是有效的世界书：找不到 entries / character_book.entries');
      var imported = [];
      var skippedDisabled = 0;
      var skippedMeta = 0;
      var heavyCount = 0;
      var initYaml = null;
      for (var i = 0; i < raw.length; i++) {
        var e = raw[i];
        if (!e || typeof e !== 'object') continue;
        var comment = String(e.comment || e.name || e.memo || ('条目 ' + i));
        var content = String(e.content || '');
        if (comment.trim().toLowerCase() === '[initvar]') { initYaml = content; continue; }
        if (/^MVU变量/.test(comment.trim())) { if (e.enabled !== false && e.disable !== true) skippedMeta++; continue; }
        var norm = normalizeWorldEntry(e, i);
        if (!norm.enabled) { skippedDisabled++; continue; }
        // Keep terminology consistent across imported worldbooks.
        norm.content = norm.content.replace(/信用点/g, '开币（Cats）');
        norm.comment = norm.comment.replace(/信用点/g, '开币（Cats）');
        var isHeavy = norm.content.length > 15000;
        if (isHeavy) { heavyCount++; norm.isHeavyRef = true; norm.enabled = false; }
        imported.push(norm);
      }
      this.entries = imported;
      this.name = name || '导入的世界书';
      this.contentVersion = '';
      return {
        importedCount: imported.length,
        skippedDisabled: skippedDisabled,
        skippedMeta: skippedMeta,
        heavyCount: heavyCount,
        hasInitVar: !!initYaml,
        initYaml: initYaml,
        worldbookName: this.name,
        cardName: name
      };
    };
    // Backward-compatible name for callers/tests from the first iteration.
    this.importFromCardJson = this.importWorldbookJson;

    /** Export as SillyTavern World Info-style entries object (keywords / secondary keys / flags / order). */
    this.toSillyTavernWorldbook = function() {
      var entries = {};
      for (var i = 0; i < this.entries.length; i++) {
        var e = this.entries[i];
        entries[String(i)] = {
          uid: i,
          key: arr(e.keys),
          keysecondary: arr(e.secondaryKeys),
          comment: e.comment || ('条目 ' + i),
          content: e.content || '',
          constant: !!e.constant,
          selective: !!e.selective,
          selectiveLogic: e.selectiveLogic || 'and_any',
          disable: e.enabled === false,
          order: Number(e.order) || 100,
          position: e.position === 'before_char' ? 0 : 1,
          depth: Number(e.depth) || 4,
          probability: e.probability === undefined ? 100 : Number(e.probability),
          excludeRecursion: !!e.excludeRecursion,
          preventRecursion: !!e.preventRecursion,
          delayUntilRecursion: !!e.delayUntilRecursion,
          extensions: {
            exclude_recursion: !!e.excludeRecursion,
            prevent_recursion: !!e.preventRecursion,
            delay_until_recursion: !!e.delayUntilRecursion
          },
          isHeavyRef: !!e.isHeavyRef
        };
      }
      return { name: this.name || 'kenshi大陆 · 世界书', entries: entries };
    };

    function hasKey(haystack, key) {
      return key && haystack.indexOf(String(key).toLowerCase()) !== -1;
    }
    function primaryMatch(entry, haystack) {
      var keys = arr(entry.keys);
      if (!keys.length) return false;
      return keys.some(function(k) { return hasKey(haystack, k); });
    }
    function secondaryMatch(entry, haystack) {
      var sec = arr(entry.secondaryKeys !== undefined ? entry.secondaryKeys : entry.secondary_keys);
      if (!sec.length || entry.selective === false) return true;
      var logic = entry.selectiveLogic || 'and_any';
      var hits = sec.map(function(k) { return hasKey(haystack, k); });
      var any = hits.some(Boolean), all = hits.every(Boolean);
      if (logic === 'not_all') return !all;
      if (logic === 'not_any') return !any;
      if (logic === 'and_all') return all;
      return any;
    }
    function probabilityPass(entry) {
      var p = entry.probability === undefined ? 100 : Number(entry.probability);
      if (!Number.isFinite(p) || p >= 100) return true;
      if (p <= 0) return false;
      return Math.random() * 100 < p;
    }
    function activatedByKeywords(entry, haystack) {
      if (!primaryMatch(entry, haystack)) return false;
      if (!secondaryMatch(entry, haystack)) return false;
      return probabilityPass(entry);
    }

    /**
     * Scan text against enabled lorebook entries: constants first, keyword triggers,
     * secondary-key logic, probability and one-level recursion, all under a token budget.
     */
    this.match = function(scanText, budgetTokens, options) {
      var budget = Number(budgetTokens);
      if (!Number.isFinite(budget) || budget < 0) budget = 12000;
      var used = 0;
      var haystack = String(scanText || '').toLowerCase();
      var queryText = options && options.queryText !== undefined ? String(options.queryText || '').toLowerCase() : haystack;
      var selected = [];
      var selectedIds = {};

      var sorted = this.entries.slice().sort(function(a, b) {
        if (!!a.constant !== !!b.constant) return a.constant ? -1 : 1;
        return (Number(a.order) || 100) - (Number(b.order) || 100);
      });

      function tryAdd(entry, ignoreProb) {
        if (!entry || !entry.enabled || entry.isHeavyRef || selectedIds[entry.id]) return false;
        if (!ignoreProb && !probabilityPass(entry)) return false;
        var text = String(entry.content || '').trim();
        if (!text) return false;
        var tokens = Math.ceil(text.length / 1.5);
        if (used + tokens > budget) return false;
        selected.push(entry);
        selectedIds[entry.id] = true;
        used += tokens;
        return true;
      }

      // Pass 1: constants first, then keyword hits ranked by relevance to the player's
      // current input (so specific named factions/places beat broad ambient location hits).
      var extraText = '';
      var keywordHits = [];
      for (var i = 0; i < sorted.length; i++) {
        var e = sorted[i];
        if (!e.enabled || e.isHeavyRef) continue;
        if (e.constant) {
          if (tryAdd(e) && !e.preventRecursion) extraText += '\n' + e.content;
        } else if (!e.delayUntilRecursion && activatedByKeywords(e, haystack)) keywordHits.push(e);
      }
      function relevance(entry) {
        var ks = arr(entry.keys), qHits = 0, hHits = 0, longest = 0;
        ks.forEach(function(k) {
          var key = String(k || '').toLowerCase().trim(); if (!key) return;
          if (queryText.indexOf(key) !== -1) qHits++;
          if (haystack.indexOf(key) !== -1) hHits++;
          if (key.length > longest) longest = key.length;
        });
        return qHits * 10000 + hHits * 100 + longest;
      }
      keywordHits = keywordHits.map(function(entry, idx) { return { entry: entry, idx: idx, score: relevance(entry) }; });
      keywordHits.sort(function(a, b) { return (b.score - a.score) || (a.idx - b.idx); });
      for (var ki = 0; ki < keywordHits.length; ki++) {
        if (tryAdd(keywordHits[ki].entry, true) && !keywordHits[ki].entry.preventRecursion) extraText += '\n' + keywordHits[ki].entry.content;
      }

      // Pass 2: one-level recursive keyword trigger from newly included content.
      if (extraText && used < budget) {
        var recHay = extraText.toLowerCase();
        for (var j = 0; j < sorted.length; j++) {
          var re = sorted[j];
          if (!re.enabled || re.isHeavyRef || selectedIds[re.id] || re.constant) continue;
          if (re.excludeRecursion) continue;
          if (activatedByKeywords(re, recHay) && tryAdd(re, true)) { /* selected */ }
        }
      }

      return { entries: selected, usedTokens: used, budgetTokens: budget };
    };
  }

  // ==================== 6. ST_PromptAssembler（SillyTavern 风格提示词栈） ====================
  function ST_PromptAssembler(loreEngine, varMgr) {
    this.expandVars = function(text) {
      var stat = varMgr.getState();
      var info = stat && stat['角色信息'] ? stat['角色信息'] : {};
      var userName = info['姓名'] && info['姓名'] !== '未知' && info['姓名'] !== '{{user}}' ? String(info['姓名']) : '玩家';
      return String(text || '')
        .replace(/\{\{user\}\}/g, userName)
        .replace(/\{\{char\}\}/g, '废土主持')
        .replace(/\{\{get_message_variable::stat_data\.([^}]+)\}\}/g, function(_, path) {
          var val = window.Kenshi_MVUEngine.getByPath(stat, window.Kenshi_MVUEngine.parsePath(path));
          if (val === undefined) return '未知';
          return typeof val === 'object' ? JSON.stringify(val) : String(val);
        });
    };

    function cleanHistoryContent(content) {
      var s = String(content || '');
      s = s.replace(/<update>[\s\S]*?<\/update>/gi, '')
        .replace(/<update_analysis>[\s\S]*?<\/update_analysis>/gi, '')
        .replace(/<sum>[\s\S]*?<\/sum>/gi, '')
        .replace(/<\/?(?:zhengwen|maintext)>/gi, '')
        .replace(/<StatusPlaceHolderImpl\s*\/?>/gi, '')
        .replace(/<disclaimer>[\s\S]*?<\/disclaimer>/gi, '')
        .trim();
      return s;
    }

    this.buildMessages = function(session, userInput, settings, presetOverride) {
      settings = settings || {};
      var K = window.KenshiPresets;
      var preset = presetOverride || (typeof getActivePromptPreset === 'function' ? getActivePromptPreset() : null) ||
        (K ? K.createDefaultPreset(window.KENSHI_CARD_META, window.KENSHI_MVU_RULES) : null);
      var stat = varMgr.getState();
      var playerNameForPrompt = getNarrationPlayerName(stat);
      var storySummaryEntries = window.KenshiStorySummary ? window.KenshiStorySummary.entries(stat) : [];
      var sourceMessages = session && Array.isArray(session.messages) ? session.messages : [];
      var limitRaw = settings.historyTurns !== undefined ? settings.historyTurns : (preset && preset.parameters ? preset.parameters.historyTurns : 12);
      var histLimit = Math.max(0, Math.floor(Number(limitRaw)));
      if (!Number.isFinite(histLimit)) histLimit = 12;
      var recent = histLimit > 0 ? sourceMessages.slice(-histLimit) : [];
      // Only sanitized visible story is fed back. Raw <update> blocks must never leak into history.
      var historyMsgs = [];
      for (var hi = 0; hi < recent.length; hi++) {
        var hm = recent[hi];
        if (!hm || (hm.role !== 'user' && hm.role !== 'assistant')) continue;
        var hc = hm.role === 'assistant' ? cleanHistoryContent(hm.content || '') : String(hm.content || '').trim();
        if (!hc || hc === '……' || hc.indexOf('[请求失败]') === 0) continue;
        historyMsgs.push({ role: hm.role, content: hc });
      }
      var scanBuf = String(userInput || '') + '\n' + (stat && stat['角色信息'] ? (stat['角色信息']['位置'] || '') : '') + '\n' +
        recent.slice(-3).map(function(m) { return m && m.content ? String(m.content) : ''; }).join('\n');
      var budgetRaw = settings.loreBudget !== undefined ? settings.loreBudget : (preset && preset.parameters ? preset.parameters.loreBudget : 12000);
      var budget = Number(budgetRaw);
      if (!Number.isFinite(budget) || budget <= 0) budget = 12000;
      var matched = loreEngine.match(scanBuf, budget, { queryText: String(userInput || '') });
      var worldContext = null;
      try {
        if (window.KenshiWorldContext) worldContext = window.KenshiWorldContext.buildScenePacket(stat, userInput, { maxChars: settings.worldContextMaxChars || 1200 });
      } catch (e) { worldContext = null; }
      try {
        if (window.KenshiTradeCultures) {
          var tradeContextText = window.KenshiTradeCultures.buildPromptContext(stat);
          if (tradeContextText) {
            if (worldContext && worldContext.text) {
              worldContext.text += '\n\n' + tradeContextText;
              if (worldContext.meta) { worldContext.meta.chars = worldContext.text.length; worldContext.meta.tokensEstimate = Math.ceil(worldContext.text.length / 1.5); worldContext.meta.tradeCulture = true; }
            } else {
              worldContext = { text: tradeContextText, meta: { matched: true, chars: tradeContextText.length, tokensEstimate: Math.ceil(tradeContextText.length / 1.5), tradeOnly: true, tradeCulture: true } };
            }
          }
        }
      } catch (e) { /* advisory context is optional; never block prompt building */ }

      var self = this;
      function renderLore(entries) {
        return entries.map(function(e) {
          return '【' + e.comment + '】\n' + self.expandVars(e.content);
        }).join('\n\n');
      }
      var beforeEntries = matched.entries.filter(function(e) { return e.position === 'before_char'; });
      var afterEntries = matched.entries.filter(function(e) { return e.position !== 'before_char'; });
      var beforeText = renderLore(beforeEntries);
      var afterText = renderLore(afterEntries);

      var messages = [];
      var sysParts = [];
      function flushSystem() {
        if (sysParts.length) {
          messages.push({ role: 'system', content: sysParts.join('\n\n') });
          sysParts = [];
        }
      }

      var ordered = K ? K.sortedPrompts(preset) : [];
      var worldContextInserted = false;
      // Full NPC combat profiles are for local engines/UI. The LLM gets a compact summary so the
      // relationship coherence is preserved without re-sending every weapon/armor record each turn.
      var promptStat = stat;
      try {
        promptStat = JSON.parse(JSON.stringify(stat));
        if (Array.isArray(promptStat['人际关系'])) promptStat['人际关系'].forEach(function(r) {
          var p = r && r['战斗档案'];
          if (!p || !p.attributes || !p.attributes['力量']) return;
          r['战斗档案摘要'] = '本地档案：健康' + (r['健康'] !== undefined ? r['健康'] : 100) + ' / 100 · 饱食' + (r['饱食'] !== undefined ? r['饱食'] : 250) + ' / 250（' + (window.KenshiNutrition ? window.KenshiNutrition.statusOf(Number(r['饱食'] !== undefined ? r['饱食'] : 250)).label : '') + '）；力量' + p.attributes['力量'] + ' 敏捷' + p.attributes['敏捷'] + ' 韧性' + p.attributes['韧性'] + ' 感知' + p.attributes['感知'] + ' 智力' + p.attributes['智力'] + ' 魅力' + p.attributes['魅力'] + '；近战攻击' + p.skills['近战攻击'] + ' 近战防御' + p.skills['近战防御'] + ' 躲闪' + (p.skills['躲闪'] !== undefined ? p.skills['躲闪'] : p.skills['闪避']) + ' 武术' + p.skills['武术'] + ' 潜行' + p.skills['潜行'] + ' 开锁' + p.skills['开锁'] + ' 偷窃' + p.skills['偷窃'] + ' 暗杀' + p.skills['暗杀'] + '；武器' + p.weapon + '；护甲' + ((p.armors || []).join('、') || '无') + '；档案来源：' + npcProfileOrigin(p).label + '。';
          delete r['战斗档案'];
        });
      } catch (e) { promptStat = stat; }
      // 剧情总结 is rendered as a numbered memory block below; don't duplicate the raw array in JSON.
      if (window.KenshiStorySummary && promptStat && promptStat !== stat && typeof promptStat === 'object') delete promptStat[window.KenshiStorySummary.FIELD];
      // Defensive fallback if a malformed external preset is supplied without our helper.
      if (!ordered.length) ordered = [{ role: 'system', content: window.KENSHI_CARD_META.description }, { role: 'system', content: window.KENSHI_MVU_RULES }];
      for (var i = 0; i < ordered.length; i++) {
        var block = ordered[i];
        if (!block || block.enabled === false) continue;
        if (block.marker === 'worldInfoBefore' || block.marker === 'worldInfoAfter') {
          var isBefore = block.marker === 'worldInfoBefore';
          var txt = isBefore ? beforeText : afterText;
          var count = isBefore ? beforeEntries.length : afterEntries.length;
          if (txt) sysParts.push('# 世界书参考资料（World Info · ' + (isBefore ? 'before' : 'after') + '，已激活 ' + count + ' 条）\n' + txt);
        } else if (block.marker === 'state') {
          if (worldContext && worldContext.text && !worldContextInserted) { sysParts.push(worldContext.text); worldContextInserted = true; }
          if (window.KenshiStorySummary && storySummaryEntries.length) {
            sysParts.push('# 剧情总结（本地维护的持久前情，按时间顺序编号）\n' + window.KenshiStorySummary.numbered(storySummaryEntries) + '\n这些编号条目由程序从历次主持人回复的 <sum> 自动追加，是供核对与承接前情的记录；不得增删改写此列表，也不要在正文里照抄编号。');
          }
    if (window.KenshiLocalReceipts) { var __receiptPrompt = window.KenshiLocalReceipts.prompt(session); if (__receiptPrompt) sysParts.push(__receiptPrompt); }
          sysParts.push('# 当前状态 stat_data（实时紧凑 JSON，仅供推演与核对；不要原样输出）\n```json\n' + JSON.stringify(promptStat) + '\n```');
        } else if (block.marker === 'chatHistory') {
          flushSystem();
          for (var hj = 0; hj < historyMsgs.length; hj++) messages.push({ role: historyMsgs[hj].role, content: historyMsgs[hj].content });
        } else {
          var content = self.expandVars(block.content || '').trim();
          if (!content) continue;
          var role = block.role === 'user' || block.role === 'assistant' ? block.role : 'system';
          if (role === 'system') sysParts.push(content);
          else { flushSystem(); messages.push({ role: role, content: content }); }
        }
      }
      if (worldContext && worldContext.text && !worldContextInserted) { sysParts.push(worldContext.text); worldContextInserted = true; }
      if (window.KenshiNpcRoles) {
        sysParts.push('# NPC 身份字段：派系 + 类型（新增人形必须填写）\n每个新增普通人形NPC的关系对象必须同时带 "派系":"<所属势力或群体>" 和 "类型":"<下列英文id>"。派系按真实归属写，如浪忍团、圣国、联合城、沙克王国、食人族猎手、饥饿土匪、平民、无派系；实在不明写"未知"。类型只许从下面清单选英文id，不确定或不适合兵种/普通职业时用 other；不能因为身在酒吧/商店就把类型写成商人。只有 bartender 或各类 *_merchant 才可交易，tavern_patron（酒客）、resident（居民）、traveler（流浪者）、guard（守卫）等绝无交易按钮。兵种模板id会让程序自动生成匹配战斗档案；不要自行填写或覆盖“战斗档案”、数值、品级或装备ID。“描述”只写种族、外貌、气质和身份，不提前写具体数值、武器名或护甲品级。旧字段NPC原型仅作兼容，新关系统一用类型；已有人形关系缺少派系或类型时也要补齐。\n' + window.KenshiNpcRoles.listForPrompt());
      }
      flushSystem();
      // Put the naming correction after the whole history, immediately before the new action:
      // recency beats dozens of old “讲的人” occurrences in the history.
      var playerNamingGuard = buildPlayerNamingGuard(playerNameForPrompt);
      if (playerNamingGuard) messages.push({ role: 'system', content: playerNamingGuard });
      if (userInput) messages.push({ role: 'user', content: String(userInput) });
      return { messages: messages, matchedLore: matched, worldContext: worldContext ? worldContext.meta : null, promptBlocks: ordered.filter(function(b) { return b.enabled !== false; }).map(function(b) { return b.name; }) };
    };
  }

  // ==================== 7. ST_ApiRouter (OpenAI 兼容 + 流式 + 模型自动检测 + 主/辅回退) ====================
  function ST_ApiRouter(getSettings) {
    function normalizeBaseUrl(baseUrl) {
      var u = String(baseUrl || '').trim().replace(/\/+$/, '');
      if (!u) return '';
      u = u.replace(/\/chat\/completions$/i, '');
      u = u.replace(/\/models$/i, '');
      return u.replace(/\/+$/, '');
    }

    function normalizeEndpoint(baseUrl) {
      var b = normalizeBaseUrl(baseUrl);
      if (!b) return '';
      return b + '/chat/completions';
    }

    function normalizeModelsEndpoint(baseUrl) {
      var b = normalizeBaseUrl(baseUrl);
      if (!b) return '';
      return b + '/models';
    }

    async function callOne(cfg, messages, options, onChunk) {
      var url = normalizeEndpoint(cfg.url);
      if (!url || !cfg.key || !cfg.model) {
        throw new Error('API 配置不完整（请检查 Base URL / Key / 模型名）');
      }
      var stream = options.stream !== false && typeof onChunk === 'function';
      var res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + cfg.key
        },
        signal: options.signal,
        body: JSON.stringify({
          model: cfg.model,
          messages: messages,
          temperature: options.temperature !== undefined ? Number(options.temperature) : 0.85,
          top_p: options.topP !== undefined ? Number(options.topP) : undefined,
          frequency_penalty: options.frequencyPenalty !== undefined ? Number(options.frequencyPenalty) : undefined,
          presence_penalty: options.presencePenalty !== undefined ? Number(options.presencePenalty) : undefined,
          max_tokens: options.max_tokens !== undefined ? Number(options.max_tokens) : 4000,
          stream: stream
        })
      });

      if (!res.ok) {
        var errTxt = '';
        try { errTxt = await res.text(); } catch (e) {}
        throw new Error('HTTP ' + res.status + ' ' + errTxt.slice(0, 200));
      }

      if (!stream) {
        var data = await res.json();
        return (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
      }

      var reader = res.body.getReader();
      var decoder = new TextDecoder('utf-8');
      var buffer = '';
      var full = '';

      while (true) {
        var part = await reader.read();
        if (part.done) break;
        buffer += decoder.decode(part.value, { stream: true });
        var lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (var i = 0; i < lines.length; i++) {
          var line = lines[i].trim();
          if (!line || line.indexOf('data:') !== 0) continue;
          var payload = line.slice(5).trim();
          if (payload === '[DONE]') continue;
          try {
            var json = JSON.parse(payload);
            var delta = json.choices && json.choices[0] && json.choices[0].delta && json.choices[0].delta.content;
            if (delta) {
              full += delta;
              onChunk(full, delta);
            }
          } catch (e) {}
        }
      }
      return full;
    }

    this.generate = async function(messages, onChunk, signal) {
      var s = getSettings();
      var opts = { temperature: s.temperature, topP: s.topP, frequencyPenalty: s.frequencyPenalty, presencePenalty: s.presencePenalty, max_tokens: s.maxTokens, stream: true, signal: signal };
      var primary = { url: s.primaryUrl, key: s.primaryKey, model: s.primaryModel };
      var secondary = { url: s.secondaryUrl, key: s.secondaryKey, model: s.secondaryModel };

      if (s.apiMode === 'dual' && secondary.url && secondary.key && secondary.model) {
        try {
          var out = await callOne(primary, messages, opts, onChunk);
          return { text: out, apiUsed: primary.model };
        } catch (err) {
          if (err && err.name === 'AbortError') throw err;
          console.warn('[ApiRouter] 主 API 失败，回退至辅助 API:', err);
          var out2 = await callOne(secondary, messages, opts, onChunk);
          return { text: out2, apiUsed: secondary.model + ' (回退)' };
        }
      }
      var resText = await callOne(primary, messages, opts, onChunk);
      return { text: resText, apiUsed: primary.model };
    };

    this.fetchModels = async function(cfg) {
      var url = normalizeModelsEndpoint(cfg && cfg.url);
      if (!url) throw new Error('请先填写 Base URL');
      var headers = {};
      if (cfg && cfg.key) headers['Authorization'] = 'Bearer ' + cfg.key;
      var res = await fetch(url, { method: 'GET', headers: headers });
      if (!res.ok) {
        var errTxt = '';
        try { errTxt = await res.text(); } catch (e) {}
        throw new Error('HTTP ' + res.status + ' ' + errTxt.slice(0, 180));
      }
      var data = await res.json();
      var rawList = Array.isArray(data) ? data : (Array.isArray(data.data) ? data.data : (Array.isArray(data.models) ? data.models : []));
      var ids = [];
      var seen = {};
      for (var i = 0; i < rawList.length; i++) {
        var item = rawList[i];
        var id = typeof item === 'string' ? item : (item && (item.id || item.name || item.model));
        if (id && !seen[id]) { seen[id] = true; ids.push(String(id)); }
      }
      ids.sort();
      return ids;
    };

    this.normalizeBaseUrl = normalizeBaseUrl;
    this.normalizeEndpoint = normalizeEndpoint;
    this.normalizeModelsEndpoint = normalizeModelsEndpoint;

    this.testConnection = async function() {
      var s = getSettings();
      var primary = { url: s.primaryUrl, key: s.primaryKey, model: s.primaryModel };
      var out = await callOne(primary, [{ role: 'user', content: '请回复：OK' }], { temperature: 0, max_tokens: 16, stream: false });
      return out;
    };
  }

  // ==================== 8. ST_ChatManager ====================
  function ST_ChatManager(idb, varMgr, bus) {
    this.sessions = [];
    this.activeId = null;

    this.getActive = function() {
      for (var i = 0; i < this.sessions.length; i++) {
        if (this.sessions[i].id === this.activeId) return this.sessions[i];
      }
      return null;
    };

    this.loadAll = async function() {
      var list = await idb.getAll('chats');
      var summaryMigrated = [];
      // Seamlessly upgrade old saves whose variable key was 开币（Cats） instead of 开币.
      list.forEach(function(session) {
        if (!session) return;
        if (session.stat_data) session.stat_data = normalizeSkeletonMetabolism(migrateLegacyCurrency(session.stat_data));
        if (session.stat_data && window.KenshiSkills) session.stat_data = window.KenshiSkills.migrateState(session.stat_data);
        if (Array.isArray(session.messages)) session.messages.forEach(function(m) { if (m && m.variablesAfter) m.variablesAfter = normalizeSkeletonMetabolism(migrateLegacyCurrency(m.variablesAfter)); });
        if (session.stat_data && session.stat_data['角色信息'] && session.stat_data['角色信息']['种族'] === '骨人' &&
            Array.isArray(session.messages) && session.messages[0] && session.messages[0].role === 'assistant') {
          session.messages[0].content = skeletonGreeting(session.openingId, session.messages[0].content);
        }
        if (window.KenshiStorySummary && window.KenshiStorySummary.migrateSession(session)) summaryMigrated.push(session);
      });
      for (var smi = 0; smi < summaryMigrated.length; smi++) {
        try { await idb.put('chats', summaryMigrated[smi]); }
        catch (e) { console.warn('[StorySummary] migration save failed:', e); }
      }
      list.sort(function(a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
      this.sessions = list;
      var savedActive = localStorage.getItem(STORAGE_PREFIX + 'active_session');
      if (savedActive && list.some(function(s) { return s.id === savedActive; })) {
        this.activeId = savedActive;
      } else if (list.length) {
        this.activeId = list[0].id;
      }
      var active = this.getActive();
      if (active) { active.stat_data = bootstrapLocalTownState(active.stat_data); varMgr.setState(active.stat_data, true); }
      return active;
    };

    this.saveSession = async function(session) {
      if (!session) return;
      session.updatedAt = Date.now();
      session.stat_data = window.Kenshi_MVUEngine.deepClone(varMgr.getState());
      await idb.put('chats', session);
      var idx = this.sessions.findIndex(function(s) { return s.id === session.id; });
      if (idx === -1) this.sessions.unshift(session);
      else this.sessions[idx] = session;
      this.sessions.sort(function(a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    };

    this.createFromOpening = async function(opening, character) {
      var initVars = varMgr.buildInitialForOpening(opening, character);
      var id = 'kenshi_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      var greeting = opening ? String(opening.greeting || '') : '欢迎来到 Kenshi 废土。';
      // Character creation has replaced the old "type 选择种族" onboarding text.
      greeting = greeting.replace(/\n?（可输入[^\n]*?选择种族[^\n]*?）/g, '').trim();
      if (character && character.race === '骨人') greeting = skeletonGreeting(opening ? opening.id : '', greeting);
      if (character) {
        greeting += '\n\n—— 角色档案 ——\n姓名：' + character.name + '　性别：' + character.gender + '　种族：' + character.race + '　年龄：' + character.age + ' 岁';
      }
      var openingSummary = '开局：' + (opening ? opening.title : '流浪者') + '（' + (opening ? opening.location : '枢纽城') + '）';
      if (window.KenshiStorySummary) {
        var openingSummaryResult = window.KenshiStorySummary.appendEntry(initVars, openingSummary);
        if (openingSummaryResult.ok) initVars = openingSummaryResult.state;
      }
      initVars = bootstrapLocalTownState(initVars);
      var session = {
        id: id,
        title: (character && character.name ? character.name + ' · ' : '') + (opening ? opening.title : '流浪者') + ' · ' + new Date().toLocaleDateString('zh-CN'),
        openingId: opening ? opening.id : 'wanderer',
        character: character || null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        stat_data: initVars,
        messages: [
          {
            role: 'assistant',
            content: greeting,
            raw: greeting,
            sum: openingSummary,
            summaryRecorded: true,
            summaryIndex: 1,
            variablesAfter: window.Kenshi_MVUEngine.deepClone(initVars),
            timestamp: Date.now()
          }
        ],
        summaryVersion: window.KenshiStorySummary ? window.KenshiStorySummary.VERSION : 0
      };
      this.activeId = id;
      localStorage.setItem(STORAGE_PREFIX + 'active_session', id);
      varMgr.setState(initVars, true);
      await this.saveSession(session);
      bus.emit('session:changed', session);
      return session;
    };

    this.switchTo = async function(id) {
      var target = this.sessions.find(function(s) { return s.id === id; });
      if (!target) return null;
      this.activeId = id;
      localStorage.setItem(STORAGE_PREFIX + 'active_session', id);
      target.stat_data = bootstrapLocalTownState(target.stat_data);
      varMgr.setState(target.stat_data, true);
      bus.emit('session:changed', target);
      return target;
    };

    this.deleteSession = async function(id) {
      await idb.del('chats', id);
      this.sessions = this.sessions.filter(function(s) { return s.id !== id; });
      if (this.activeId === id) {
        if (this.sessions.length) {
          await this.switchTo(this.sessions[0].id);
        } else {
          this.activeId = null;
          localStorage.removeItem(STORAGE_PREFIX + 'active_session');
          varMgr.setState({}, true);
          bus.emit('session:changed', null);
        }
      }
    };

    this.rollbackToMessage = async function(index) {
      var s = this.getActive();
      if (!s || index < 0 || index >= s.messages.length) return;
      s.messages = s.messages.slice(0, index + 1);
      var lastVars = null;
      for (var i = s.messages.length - 1; i >= 0; i--) {
        if (s.messages[i].variablesAfter) { lastVars = s.messages[i].variablesAfter; break; }
      }
      if (lastVars) { lastVars = bootstrapLocalTownState(lastVars); varMgr.setState(lastVars, true); }
      await this.saveSession(s);
      bus.emit('session:changed', s);
    };
  }

  // ==================== 全局实例 & 设置 ====================
  var DEFAULT_SETTINGS = {
    apiMode: 'single',
    primaryUrl: 'https://api.deepseek.com/v1',
    primaryKey: '',
    primaryModel: 'deepseek-chat',
    secondaryUrl: '',
    secondaryKey: '',
    secondaryModel: 'deepseek-chat',
    loreBudget: 12000,
    historyTurns: 12,
    maxTokens: 4000,
    temperature: 0.85,
    topP: 1,
    frequencyPenalty: 0,
    presencePenalty: 0,
    activePresetId: '',
    customTags: 'zhengwen,maintext,update,sum,option,thinking,think,disclaimer',
    opaqueTags: 'thinking,think,disclaimer,update',
    customSystemPrompt: ''
  };

  function loadSettings() {
    try {
      var raw = localStorage.getItem(STORAGE_PREFIX + 'settings');
      var rawObj = raw ? JSON.parse(raw) : {};
      var merged = Object.assign({}, DEFAULT_SETTINGS, rawObj);
      // One-time upgrade for the old built-in 3000-token budget after enabling the full rolebook.
      if (!rawObj.loreFullbookBudgetMigrated && (!rawObj.activePresetId || rawObj.activePresetId === 'builtin_wasteland') && merged.loreBudget === 3000) merged.loreBudget = 12000;
      merged.loreFullbookBudgetMigrated = true;
      localStorage.setItem(STORAGE_PREFIX + 'settings', JSON.stringify(merged));
      return merged;
    } catch (e) {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }

  function saveSettings(obj) {
    localStorage.setItem(STORAGE_PREFIX + 'settings', JSON.stringify(obj));
  }

  var settings = loadSettings();
  var bus = new ST_EventBus();
  var idb = new ST_IDBManager();
  var varMgr = new ST_VariableManager(bus);
  var loreEngine = new ST_LorebookEngine();
  var parser = new ST_StreamParser(
    settings.customTags.split(',').map(function(s) { return s.trim(); }).filter(Boolean),
    settings.opaqueTags.split(',').map(function(s) { return s.trim(); }).filter(Boolean)
  );
  var assembler = new ST_PromptAssembler(loreEngine, varMgr);
  var router = new ST_ApiRouter(function() { return settings; });
  var chatMgr = new ST_ChatManager(idb, varMgr, bus);
  var isGenerating = false;
  var activeAbort = null;
  var currentCodexTab = 'races';
  var inventorySubView = 'backpack';
  var locationSubView = 'people';
  var tradeOpenIndex = null;
  var NPC_DETAIL_OPEN_STORAGE_KEY = STORAGE_PREFIX + 'npc_detail_open_v1';
  var npcDetailOpenMemory = {};
  var loreDetailOpenState = {};
  try {
    var savedNpcDetailOpen = JSON.parse(localStorage.getItem(NPC_DETAIL_OPEN_STORAGE_KEY) || '{}');
    if (savedNpcDetailOpen && typeof savedNpcDetailOpen === 'object') npcDetailOpenMemory = savedNpcDetailOpen;
  } catch (e) { npcDetailOpenMemory = {}; }
  function npcDetailKey(relation, profile) {
    if (relation && typeof relation === 'object') return ['npc', relation['姓名'] || '', relation['位置'] || '', relation['关系类型'] || ''].join('§');
    return 'profile§' + String(profile && (profile.id || profile.name) || 'unknown');
  }
  function npcDetailsShouldOpen(relation, profile, fallback) {
    var key = npcDetailKey(relation, profile);
    return Object.prototype.hasOwnProperty.call(npcDetailOpenMemory, key) ? !!npcDetailOpenMemory[key] : !!fallback;
  }
  function rememberNpcDetailState(detailsEl) {
    if (!detailsEl) return;
    var key = detailsEl.getAttribute('data-npc-detail-key'); if (!key) return;
    npcDetailOpenMemory[key] = !!detailsEl.open;
    try { localStorage.setItem(NPC_DETAIL_OPEN_STORAGE_KEY, JSON.stringify(npcDetailOpenMemory)); } catch (e) { /* storage unavailable: runtime memory still works */ }
  }

  // ==================== 预设运行时（SillyTavern 风格：提示词块 + 采样参数） ====================
  var presetCatalog = [];
  var currentPreset = null;
  var presetEditingId = null;
  var presetDirty = false;

  function presetParamFromSource(key, value) {
    var n = Number(value);
    return Number.isFinite(n) ? n : settings[key];
  }

  function parametersFromSettings() {
    return {
      temperature: Number.isFinite(Number(settings.temperature)) ? Number(settings.temperature) : 0.85,
      topP: Number.isFinite(Number(settings.topP)) ? Number(settings.topP) : 1,
      frequencyPenalty: Number.isFinite(Number(settings.frequencyPenalty)) ? Number(settings.frequencyPenalty) : 0,
      presencePenalty: Number.isFinite(Number(settings.presencePenalty)) ? Number(settings.presencePenalty) : 0,
      maxTokens: Number.isFinite(Number(settings.maxTokens)) ? Number(settings.maxTokens) : 4000,
      loreBudget: Number.isFinite(Number(settings.loreBudget)) ? Number(settings.loreBudget) : 12000,
      historyTurns: Number.isFinite(Number(settings.historyTurns)) ? Number(settings.historyTurns) : 12
    };
  }

  function applyPresetParametersToSettings(params) {
    params = params || {};
    settings.temperature = Number.isFinite(Number(params.temperature)) ? Number(params.temperature) : 0.85;
    settings.topP = Number.isFinite(Number(params.topP)) ? Number(params.topP) : 1;
    settings.frequencyPenalty = Number.isFinite(Number(params.frequencyPenalty)) ? Number(params.frequencyPenalty) : 0;
    settings.presencePenalty = Number.isFinite(Number(params.presencePenalty)) ? Number(params.presencePenalty) : 0;
    settings.maxTokens = Number.isFinite(Number(params.maxTokens)) ? Number(params.maxTokens) : 4000;
    settings.loreBudget = Number.isFinite(Number(params.loreBudget)) ? Number(params.loreBudget) : 12000;
    settings.historyTurns = Number.isFinite(Number(params.historyTurns)) ? Number(params.historyTurns) : 12;
  }

  function getDefaultPresetObject() {
    var K = window.KenshiPresets;
    var p = K.createDefaultPreset(window.KENSHI_CARD_META, window.KENSHI_MVU_RULES);
    // One-time compatibility for the v0 single customSystemPrompt field.
    if (settings.customSystemPrompt) {
      var c = p.prompts.find(function(x) { return x.id === 'prompt_custom'; });
      if (c) { c.content = settings.customSystemPrompt; c.enabled = true; }
    }
    return p;
  }

  function getActivePromptPreset() {
    if (currentPreset) return currentPreset;
    return getDefaultPresetObject();
  }

  async function normalizePresetRecord(id, raw) {
    var K = window.KenshiPresets;
    if (id === 'builtin_wasteland' || !raw) return getDefaultPresetObject();
    var normalized = K.normalizePreset(raw, window.KENSHI_CARD_META, window.KENSHI_MVU_RULES);
    normalized.builtin = false;
    if (raw && !Array.isArray(raw.prompts)) normalized.id = raw.id || normalized.id;
    return normalized;
  }

  async function refreshPresetCatalog() {
    var K = window.KenshiPresets;
    var custom = [];
    try { custom = await idb.getAll('presets'); } catch (e) { custom = []; }
    var out = [getDefaultPresetObject()];
    for (var i = 0; i < custom.length; i++) {
      var rec = custom[i];
      if (!rec || rec.id === 'builtin_wasteland') continue;
      out.push(await normalizePresetRecord(rec.id, rec));
    }
    presetCatalog = out;
    return out;
  }

  async function loadActivePromptSettings() {
    var K = window.KenshiPresets;
    await refreshPresetCatalog();
    var wanted = settings.activePresetId || 'builtin_wasteland';
    var picked = presetCatalog.find(function(p) { return p.id === wanted; });
    if (!picked) {
      picked = presetCatalog[0];
      showToast('原活动预设不存在，已回退到内置标准预设', 'err');
    }
    // On first migration, runtime settings may hold custom values from v0; let those win once.
    if (wanted === 'builtin_wasteland' && !settings.activePresetId && settings.customSystemPrompt) {
      var c = picked.prompts.find(function(x) { return x.id === 'prompt_custom'; });
      if (c) { c.content = settings.customSystemPrompt; c.enabled = true; }
    }
    currentPreset = K.clone(picked);
    settings.activePresetId = currentPreset.id;
    if (wanted !== 'builtin_wasteland') applyPresetParametersToSettings(currentPreset.parameters);
    saveSettings(settings);
    return currentPreset;
  }

  async function loadPresetRuntime(id) {
    var K = window.KenshiPresets;
    await refreshPresetCatalog();
    var picked = presetCatalog.find(function(p) { return p.id === id; });
    if (!picked) return false;
    currentPreset = K.clone(picked);
    settings.activePresetId = currentPreset.id;
    presetEditingId = null;
    presetDirty = false;
    applyPresetParametersToSettings(currentPreset.parameters);
    saveSettings(settings);
    return true;
  }

  // ==================== 辅助解析 ====================
  function parseFraction(str) {
    var s = String(str === undefined || str === null ? '0/100' : str);
    var p = s.split('/');
    if (p.length >= 2) {
      var cur = parseFloat(p[0]);
      var max = parseFloat(p[1]);
      if (!isNaN(cur) && !isNaN(max) && max > 0) {
        return { cur: cur, max: max, pct: Math.min(100, Math.max(0, (cur / max) * 100)), txt: s };
      }
    }
    var n = parseFloat(s);
    if (!isNaN(n)) return { cur: n, max: 100, pct: Math.min(100, Math.max(0, n)), txt: s };
    return { cur: 0, max: 100, pct: 0, txt: s };
  }

  function parseLimb(raw, part, toughness) {
    if (raw && typeof raw === 'object') {
      var cur = Number(raw.value !== undefined ? raw.value : raw.cur);
      var max = Number(raw.max !== undefined ? raw.max : 100);
      if (isNaN(cur)) cur = 100;
      if (isNaN(max) || max <= 0) max = 100;
      var status = raw.status || window.Kenshi_MVUEngine.getLimbStatus(cur, max, part, toughness);
      return { cur: cur, max: max, pct: Math.min(100, Math.max(0, (cur / max) * 100)), status: status };
    }
    return { cur: 100, max: 100, pct: 100, status: '正常' };
  }
  /** Stable two-decimal display for wound values. */
  function round2Text(value) { return (Math.round((Number(value) || 0) * 100) / 100).toFixed(2); }
  /** Text wound ledger. Untreated cut is red text and treated cut is yellow text;
   *  the numeric ledger stays available alongside the segments drawn inside the health bar. */
  function woundLedgerHtml(wounds, compact) {
    var w = wounds || {};
    var cut = Math.max(0, Number(w.cut) || 0);
    var treated = Math.min(cut, Math.max(0, Number(w.treated) || 0));
    var untreated = Math.max(0, cut - treated);
    var blunt = Math.max(0, Number(w.blunt) || 0);
    var untyped = Math.max(0, Number(w.untyped) || 0);
    var stun = Math.max(0, Number(w.stun) || 0);
    var splint = Math.max(0, Number(w.splint) || 0);
    if (!(cut > 0 || blunt > 0 || untyped > 0 || stun > 0 || splint > 0)) return '';
    var parts = [];
    if (cut > 0 || !compact) parts.push('切 ' + round2Text(cut) + '（<span class="wound-untreated">未包扎 ' + round2Text(untreated) + '</span> / <span class="wound-treated">已包扎 ' + round2Text(treated) + '</span>）');
    if (blunt > 0 || !compact) parts.push('钝 ' + round2Text(blunt));
    if (stun > 0 || !compact) parts.push('晕眩 ' + round2Text(stun));
    if (splint > 0 || !compact) parts.push('夹板 ' + round2Text(splint));
    if (untyped > 0) parts.push('旧伤未分类 ' + round2Text(untyped));
    return parts.join(' · ');
  }
  /** Colored cut-damage segments inside the same health track: treated yellow, untreated red.
   *  Segments begin at current health and never extend beyond the track; the current-health
   *  fill itself keeps the fixed green/blue race colour. */
  function cutDamageBarHtml(cur, max, wounds) {
    var m = Number(max); if (!(m > 0)) return '';
    var c = Number(cur); if (!Number.isFinite(c)) c = m;
    var w = wounds || {};
    var cut = Math.max(0, Number(w.cut) || 0);
    var treated = Math.min(cut, Math.max(0, Number(w.treated) || 0));
    var untreated = Math.max(0, cut - treated);
    var start = Math.max(0, Math.min(100, c / m * 100)), room = 100 - start;
    var treatedPct = Math.min(room, treated / m * 100);
    var untreatedPct = Math.min(Math.max(0, room - treatedPct), untreated / m * 100);
    var html = '';
    if (treatedPct > 0.0001) html += '<div class="cut-seg cut-treated" title="已包扎切割伤 ' + esc(treated.toFixed(2)) + '（黄色段，随时间恢复）" style="left:' + start.toFixed(2) + '%;width:' + treatedPct.toFixed(2) + '%;"></div>';
    if (untreatedPct > 0.0001) html += '<div class="cut-seg cut-untreated" title="未包扎切割伤 ' + esc(untreated.toFixed(2)) + '（红色段，流血并可能恶化）" style="left:' + (start + treatedPct).toFixed(2) + '%;width:' + untreatedPct.toFixed(2) + '%;"></div>';
    return html;
  }
  function isStateLimbDisabled(state, slot) {
    var raw = state && state['身体部位状态'] && state['身体部位状态'][slot];
    if (!raw) return true;
    var v = Number(raw.value) || 0, m = Math.max(1, Number(raw.max) || 100);
    return v < -m || (v <= 0 && (raw.status === '残废' || raw.status === '残疾'));
  }

  function parseInventoryItem(item) {
    if (typeof item === 'string') {
      var idx = item.lastIndexOf(':');
      if (idx > -1) {
        var name = item.slice(0, idx).trim();
        var qty = parseInt(item.slice(idx + 1).trim(), 10);
        return { name: name, qty: isNaN(qty) ? 1 : qty };
      }
      return { name: item.trim(), qty: 1 };
    }
    if (item && typeof item === 'object') {
      var k = Object.keys(item)[0];
      return { name: item.name || k || '物品', qty: item.qty || item[k] || 1 };
    }
    return null;
  }

  // ==================== 装备管理（纯状态函数，可供 UI / MVU / 测试复用） ====================
  // Official Kenshi armour slots: headgear, body armour, legwear, shirt, footwear.
  var EQUIPMENT_ARMOR_SLOTS = ['头盔', '铠甲', '裤子', '衬衫', '鞋子'];
  var LEGACY_ARMOR_SLOTS = ['头部', '上半身', '下半身', '腰部', '内衣', '内裤'];
  var _weaponCatalogCache = null;

  function noEquipmentValue(value) {
    var v = String(value === undefined || value === null ? '' : value).trim();
    return !v || v === '无装备' || v === '无使用装备' || v === '无' || v === '空';
  }

  function getWeaponBaseName(name) {
    var raw = String(name === undefined || name === null ? '' : name).trim();
    // Localized inventory names use " · " between base type and grade (older saves may use " - ").
    // Ask the authoritative record first so every alias/grade spelling resolves to the codex base name.
    var D = window.KenshiCombatData, L = window.KenshiLocale;
    if (D && raw && raw !== '赤手空拳') {
      var rec = D.getWeapon(raw);
      if (rec && !rec.missing && rec.slug) {
        var localized = L && L.weaponBaseName ? L.weaponBaseName(rec) : (rec.baseType || rec.name);
        if (localized) return String(localized).split(' · ')[0].trim();
      }
    }
    return raw.split(' - ')[0].split(' · ')[0].trim();
  }

  function getWeaponCatalogMeta() {
    if (_weaponCatalogCache) return _weaponCatalogCache;
    var names = {}, secondary = {};
    var groups = (window.KENSHI_CODEX && Array.isArray(window.KENSHI_CODEX.weapons)) ? window.KENSHI_CODEX.weapons : [];
    groups.forEach(function(group) {
      var raw = String(group.items || '');
      var allSecondary = raw.indexOf('均为副手单手') !== -1;
      raw.split('、').forEach(function(part) {
        var isSecondary = allSecondary || /（副手）|\(副手\)/.test(part);
        var base = part.replace(/（[^）]*）|\([^)]*\)/g, '').trim();
        if (!base) return;
        names[base] = group.type || '武器';
        if (isSecondary) secondary[base] = true;
      });
    });
    _weaponCatalogCache = { names: names, secondary: secondary };
    return _weaponCatalogCache;
  }

  function generatedItemInfo(name, state) {
    if (!window.KenshiItemMeta) return null;
    try { return window.KenshiItemMeta.resolve(state || varMgr.getState(), name); } catch (e) { return null; }
  }
  function isWeaponEquipmentName(name, state) {
    var generated = generatedItemInfo(name, state);
    if (generated && generated.generated) return generated.kind === 'weapon';
    var base = getWeaponBaseName(name);
    if (!base) return false;
    var meta = getWeaponCatalogMeta();
    if (meta.names[base]) return true;
    // Fallback for homebrew weapons named in later AI turns, while excluding consumables/armor names.
    return /剑|刀|棒|棍|斧|锤|匕首|矛|戟|弩|弓|杖|十手|胁差|钺/.test(base) && !/护甲|铠甲|布甲|皮甲|重甲|轻甲|铁甲|袍|衬衫/.test(base);
  }

  function canUseSecondaryWeapon(name, state) {
    var generated = generatedItemInfo(name, state);
    if (generated && generated.generated && generated.kind === 'weapon') return !!(generated.record && generated.record.offhandAllowed);
    return !!getWeaponCatalogMeta().secondary[getWeaponBaseName(name)];
  }

  function inferArmorSlot(name) {
    var armorRecord = window.KenshiCombatData ? window.KenshiCombatData.getArmor(name) : null;
    if (armorRecord && armorRecord.equipSlot) return armorRecord.equipSlot;
    var base = String(name === undefined || name === null ? '' : name).split(' - ')[0].trim();
    if (!base) return '';
    if (/头盔|帽子|兜帽|头巾|面具|面罩|头环|护目镜/.test(base)) return '头盔';
    if (/鞋|靴/.test(base)) return '鞋子';
    if (/裤|裙|护腿|腿甲|腰布|缠腰布/.test(base)) return '裤子';
    if (/衬衫|汗衫|背心/.test(base)) return '衬衫';
    if (/护甲|铠甲|皮甲|布甲|盔甲|长袍|外衣|布衣|粗衣|大衣|夹克|上衣|服饰/.test(base) || /衣$/.test(base)) return '铠甲';
    return '';
  }

  function isBackpackEquipmentName(name) {
    var s = String(name === undefined || name === null ? '' : name).trim();
    if (window.KenshiBackpacks && window.KenshiBackpacks.get(s)) return true;
    return !!s && !/^无/.test(s) && /背包|货物包|货包|行囊/.test(s);
  }

  function classifyEquipmentName(name, state) {
    var generated = generatedItemInfo(name, state);
    if (generated && generated.generated) {
      if (generated.kind === 'weapon') return { kind: 'weapon', label: '武器', canSecondary: !!(generated.record && generated.record.offhandAllowed) };
      if (generated.kind === 'limb') return { kind: 'limb', label: '机械假肢', slot: generated.record && generated.record.slot };
      if (generated.kind === 'backpack') return { kind: 'backpack', label: '背包', slot: '背包' };
      if (generated.kind === 'armor' || generated.kind === 'clothing') { var generatedSlot = inferArmorSlot(name, state); if (generatedSlot) return { kind: 'armor', label: '护甲', slot: generatedSlot }; }
      return { kind: 'misc', label: '物品' };
    }
    var limb = window.KenshiLimbs && window.KenshiLimbs.get(name);
    if (limb) return { kind: 'limb', label: '机械假肢', slot: limb.slot };
    if (isWeaponEquipmentName(name)) return { kind: 'weapon', label: '武器', canSecondary: canUseSecondaryWeapon(name) };
    if (isBackpackEquipmentName(name)) return { kind: 'backpack', label: '背包', slot: '背包' };
    var slot = inferArmorSlot(name);
    if (slot) return { kind: 'armor', label: '护甲', slot: slot };
    return { kind: 'misc', label: '物品' };
  }

  // Source game starts explicitly say "[Shoddy] (5% chance [Standard])" for these pieces.
  // Roll once per eligible piece on new-game creation; the chosen shoddy display name is replaced in place.
  var OPENING_ARMOR_UPGRADE_SLOTS = {
    trader: ['裤子', '铠甲'],
    holy_sword: ['铠甲'],
    cannibal_hunter: ['头盔', '铠甲', '裤子', '衬衫', '鞋子'],
    son_of_captain: ['衬衫', '裤子', '鞋子'],
    empire_citizen: ['铠甲'],
    holy_citizen: ['鞋子']
  };
  /** First start profile describes the player character created by this opening. */
  function openingPlayerProfile(opening) { return opening && Array.isArray(opening.startProfiles) && opening.startProfiles.length ? opening.startProfiles[0] : null; }
  function pickOpeningArmorCandidate(baseName, qualityLabel) {
    if (!window.KenshiCombatData || !window.KenshiLocale) return null;
    var rec = window.KenshiCombatData.getArmor(baseName); if (!rec || rec.missing) return null;
    if (qualityLabel && rec.gradeIndex !== null && rec.gradeIndex !== undefined) {
      var q = window.KenshiCombatData.getArmor(baseName + ' · ' + qualityLabel);
      if (q && !q.missing && q.equipSlot === rec.equipSlot) return q;
    }
    return rec;
  }
  /** Roll one locally-resolvable armor from each supplied pool; unsupported wiki gear is skipped, never faked. */
  function applyOpeningStarterGearRolls(state, opening) {
    var profile = openingPlayerProfile(opening); if (!profile || !profile.gearPools) return state;
    var armor = state && state['装备状态'] && state['装备状态']['护甲']; if (!armor) return state;
    var quality = profile.armorQuality && profile.armorQuality.base ? profile.armorQuality.base : '';
    Object.keys(profile.gearPools).forEach(function(slot) {
      var names = Array.isArray(profile.gearPools[slot]) ? profile.gearPools[slot] : [], candidates = [];
      names.forEach(function(name) { var rec = pickOpeningArmorCandidate(name, quality); if (rec && rec.equipSlot === slot && !candidates.some(function(c) { return c.id === rec.id; })) candidates.push(rec); });
      if (!candidates.length) return;
      var chosen = candidates[Math.floor(Math.random() * candidates.length) % candidates.length];
      armor[slot] = window.KenshiLocale.armorName(chosen);
    });
    return state;
  }
  function randomGeneratedNameFor(race, fallbackTitle) {
    if (window.KenshiCombatNpc && typeof window.KenshiCombatNpc.generate === 'function') {
      for (var i = 0; i < 24; i++) {
        try { var def = window.KenshiCombatNpc.generate({ seed: (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0, tier: (i % 3) + 1 }); if (def && def.name && (!race || def.race === race)) return def.name; } catch (e) {}
      }
    }
    return (fallbackTitle || '无名者') + '·' + Math.floor(1000 + Math.random() * 9000);
  }
  /** Random default name for starts whose source character uses a randomly-named generic identity. */
  function randomOpeningDefaultName(opening, race) {
    var profile = openingPlayerProfile(opening); if (!profile || !profile.randomName) return '';
    return randomGeneratedNameFor(race, profile.title);
  }
  /** Resolve a start profile's base weapon + maker label to one of the local graded records. */
  function pickOpeningWeaponCandidate(weaponBase, makerLabel) {
    if (!window.KenshiCombatData || !window.KenshiLocale) return null;
    var D = window.KenshiCombatData, base = D.getWeapon(weaponBase);
    if (!base || base.missing || !base.slug) return null;
    var candidates = Object.keys(D.WEAPONS).map(function(id) { return D.WEAPONS[id]; }).filter(function(w) {
      return w.slug === base.slug && (!makerLabel || window.KenshiLocale.manufacturerLabel(w.manufacturer) === makerLabel);
    });
    if (!candidates.length) return null;
    return candidates[Math.floor(Math.random() * candidates.length) % candidates.length];
  }
  /** Additional starting characters (currently the cannibal-hunter companion) get a random name/race. */
  function applyOpeningCompanionRolls(state, opening) {
    var profiles = opening && Array.isArray(opening.startProfiles) ? opening.startProfiles : [];
    if (profiles.length < 2 || !state || !Array.isArray(state['人际关系'])) return state;
    for (var i = 1; i < profiles.length; i++) {
      var profile = profiles[i], rel = state['人际关系'][i - 1]; if (!profile || !rel || typeof rel !== 'object') continue;
      if (Array.isArray(profile.races) && profile.races.length) {
        var race = profile.races[Math.floor(Math.random() * profile.races.length) % profile.races.length];
        rel['种族'] = race;
        if (profile.randomName) rel['姓名'] = randomGeneratedNameFor(race, profile.title);
      } else if (profile.randomName) rel['姓名'] = randomGeneratedNameFor(rel['种族'], profile.title);
      rel['身份'] = profile.title || rel['身份'];
      // Opening companions use the same structured start profile as the player. Persist their
      // actual weapon, armor rolls and medical supplies on the relationship so the NPC profile
      // bridge can use them, rather than leaving the gear as narrative-only data.
      var equipment = { '武器': {}, '护甲': {} };
      var weapon = pickOpeningWeaponCandidate(profile.weapon, profile.manufacturer);
      if (weapon) {
        equipment['武器']['主武器'] = window.KenshiLocale.weaponName(weapon);
        equipment['武器']['当前使用'] = window.KenshiLocale.weaponName(weapon);
      }
      var pools = profile.gearPools && typeof profile.gearPools === 'object' ? profile.gearPools : {};
      var baseQuality = profile.armorQuality && profile.armorQuality.base ? profile.armorQuality.base : '';
      var upgradeChance = profile.armorQuality ? Number(profile.armorQuality.upgradeChance) || 0 : 0;
      Object.keys(pools).forEach(function(slot) {
        var names = Array.isArray(pools[slot]) ? pools[slot] : [], candidates = [];
        names.forEach(function(name) {
          var rec = pickOpeningArmorCandidate(name, baseQuality);
          if (rec && rec.equipSlot === slot && !candidates.some(function(c) { return c.id === rec.id; })) candidates.push(rec);
        });
        if (!candidates.length) return;
        var chosen = candidates[Math.floor(Math.random() * candidates.length) % candidates.length];
        if (chosen.grade === 'Shoddy' && Math.random() < upgradeChance) {
          var upgraded = window.KenshiCombatData.getArmor(String(chosen.id).split('--')[0] + '--standard');
          if (upgraded && upgraded.equipSlot === slot) chosen = upgraded;
        }
        equipment['护甲'][slot] = window.KenshiLocale.armorName(chosen);
      });
      if (Object.keys(equipment['武器']).length || Object.keys(equipment['护甲']).length) rel['装备状态'] = equipment;
      if (profile.inventory && typeof profile.inventory === 'object') {
        rel['物品栏'] = Object.keys(profile.inventory).map(function(name) {
          var qty = Math.max(0, Math.floor(Number(profile.inventory[name]) || 0));
          return qty > 0 ? name + ':' + qty : '';
        }).filter(Boolean);
      }
    }
    return state;
  }
  function applyOpeningArmorQualityRolls(state, openingId) {
    var eligible = OPENING_ARMOR_UPGRADE_SLOTS[openingId] || [];
    var armor = state && state['装备状态'] && state['装备状态']['护甲'];
    if (!armor || !eligible.length || !window.KenshiCombatData || !window.KenshiLocale) return state;
    eligible.forEach(function(slot) {
      if (Math.random() >= 0.05) return;
      var rec = window.KenshiCombatData.getArmor(armor[slot]);
      if (!rec || rec.grade !== 'Shoddy') return;
      var standard = window.KenshiCombatData.getArmor(rec.id.replace(/--shoddy$/, '--standard'));
      if (standard) armor[slot] = window.KenshiLocale.armorName(standard);
    });
    return state;
  }
  // Official game-starts: Holy Sword gets one of Edge Type 1/2/3 Nodachi at equal odds;
  // Son of a Captain gets one of Catun No.1/2/3 Katana at equal odds.
  var OPENING_WEAPON_ROLLS = {
    holy_sword: { slot: '主武器', ids: ['nodachi--edge-type-1', 'nodachi--edge-type-2', 'nodachi--edge-type-3'] },
    son_of_captain: { slot: '主武器', ids: ['katana--catun-no-1', 'katana--catun-no-2', 'katana--catun-no-3'] }
  };
  function applyOpeningWeaponQualityRolls(state, openingId) {
    var rule = OPENING_WEAPON_ROLLS[openingId];
    if (!rule || !window.KenshiCombatData || !window.KenshiLocale) return state;
    var weapons = state && state['装备状态'] && state['装备状态']['武器'];
    if (!weapons) return state;
    var id = rule.ids[Math.floor(Math.random() * rule.ids.length) % rule.ids.length];
    var rec = window.KenshiCombatData.getWeapon(id);
    if (!rec || rec.missing) return state;
    weapons[rule.slot] = window.KenshiLocale.weaponName(rec);
    if (rule.slot === '主武器') weapons['当前使用'] = weapons[rule.slot];
    return state;
  }

  function addInventoryItemToList(list, name) {
    if (!Array.isArray(list) || !name) return false;
    for (var i = 0; i < list.length; i++) {
      var parsed = parseInventoryItem(list[i]);
      if (parsed && parsed.name === name) {
        list[i] = name + ':' + (Math.max(0, parsed.qty) + 1);
        return true;
      }
    }
    if (list.length >= 20) return false;
    list.push(name + ':1');
    return true;
  }

  function removeInventoryItemFromList(list, name) {
    if (!Array.isArray(list) || !name) return false;
    for (var i = 0; i < list.length; i++) {
      var parsed = parseInventoryItem(list[i]);
      if (parsed && parsed.name === name) {
        if (parsed.qty > 1) list[i] = name + ':' + (parsed.qty - 1);
        else list.splice(i, 1);
        return true;
      }
    }
    return false;
  }

  // Migrate pre-3J saves: the role card's seven adapted keys -> official five slots.
  // Legacy 腰部 backpacks move to the real 装备状态.背包 slot; colliding old pieces fall back to inventory.
  function migrateLegacyArmorSlots(state) {
    var eq = state && state['装备状态'];
    if (!eq || !eq['护甲'] || typeof eq['护甲'] !== 'object') return state;
    var armor = eq['护甲'], displaced = [];
    LEGACY_ARMOR_SLOTS.forEach(function(legacyKey) {
      if (!Object.prototype.hasOwnProperty.call(armor, legacyKey)) return;
      var old = armor[legacyKey];
      delete armor[legacyKey];
      if (noEquipmentValue(old)) return;
      if (isBackpackEquipmentName(old)) {
        if (noEquipmentValue(eq['背包'])) eq['背包'] = old; else displaced.push(old);
        return;
      }
      var newSlot = inferArmorSlot(old);
      if (newSlot && EQUIPMENT_ARMOR_SLOTS.indexOf(newSlot) !== -1) {
        if (noEquipmentValue(armor[newSlot])) armor[newSlot] = old;
        else if (armor[newSlot] !== old) displaced.push(old);
      } else displaced.push(old);
    });
    if (displaced.length) {
      var inv = Array.isArray(state['物品栏']) ? state['物品栏'].slice() : [];
      displaced.forEach(function(item) { addInventoryItemToList(inv, item); });
      state['物品栏'] = inv;
    }
    return state;
  }

  function ensureEquipmentContainers(state) {
    migrateLegacyArmorSlots(state);
    if (!state['装备状态'] || typeof state['装备状态'] !== 'object') state['装备状态'] = {};
    if (!state['装备状态']['武器'] || typeof state['装备状态']['武器'] !== 'object') state['装备状态']['武器'] = { '主武器': '无装备', '副武器': '无装备', '当前使用': '无使用装备' };
    if (!state['装备状态']['护甲'] || typeof state['装备状态']['护甲'] !== 'object') state['装备状态']['护甲'] = {};
    EQUIPMENT_ARMOR_SLOTS.forEach(function(slot) { if (state['装备状态']['护甲'][slot] === undefined) state['装备状态']['护甲'][slot] = '无'; });
    if (state['装备状态']['背包'] === undefined || state['装备状态']['背包'] === null || typeof state['装备状态']['背包'] !== 'string') state['装备状态']['背包'] = '无';
  }

  function equipWeaponInState(state, itemName, slot) {
    var name = String(itemName === undefined || itemName === null ? '' : itemName).trim();
    if (slot !== '主武器' && slot !== '副武器') return { ok: false, message: '未知的武器槽位' };
    if (!isWeaponEquipmentName(name, state)) return { ok: false, message: '「' + name + '」不是能够装备的武器' };
    if (slot === '副武器' && !canUseSecondaryWeapon(name, state)) return { ok: false, message: '「' + name + '」不能放入副武器槽：这里只接受副手单手武器' };
    if (!state || typeof state !== 'object') return { ok: false, message: '当前没有角色状态' };
    var inv = Array.isArray(state['物品栏']) ? state['物品栏'].slice() : [];
    if (!removeInventoryItemFromList(inv, name)) return { ok: false, message: '行囊中没有这件武器' };
    ensureEquipmentContainers(state);
    var weapon = state['装备状态']['武器'];
    var old = weapon[slot];
    if (!noEquipmentValue(old)) {
      if (!addInventoryItemToList(inv, old)) return { ok: false, message: '行囊已满（最多 20 种物品），无法替换下来的武器' };
    }
    state['物品栏'] = inv;
    weapon[slot] = name;
    weapon['当前使用'] = name;
    return { ok: true, message: '已装备「' + name + '」到' + slot + '，当前使用已切换' };
  }

  function unequipWeaponInState(state, slot) {
    if (slot !== '主武器' && slot !== '副武器') return { ok: false, message: '未知的武器槽位' };
    var eq = state && state['装备状态'] && state['装备状态']['武器'];
    if (!eq) return { ok: false, message: '当前没有可卸下的武器' };
    var old = eq[slot];
    if (noEquipmentValue(old)) return { ok: false, message: '该武器槽本来就是空的' };
    var inv = Array.isArray(state['物品栏']) ? state['物品栏'].slice() : [];
    if (!addInventoryItemToList(inv, old)) return { ok: false, message: '行囊已满（最多 20 种物品），无法卸下武器' };
    state['物品栏'] = inv;
    eq[slot] = '无装备';
    if (eq['当前使用'] === old || noEquipmentValue(eq['当前使用'])) {
      var other = slot === '主武器' ? '副武器' : '主武器';
      eq['当前使用'] = !noEquipmentValue(eq[other]) ? eq[other] : '无使用装备';
    }
    return { ok: true, message: '已卸下' + slot + '「' + old + '」并放入行囊' };
  }

  function equipArmorInState(state, itemName) {
    var name = String(itemName === undefined || itemName === null ? '' : itemName).trim();
    var slot = inferArmorSlot(name);
    if (!slot) return { ok: false, message: '「' + name + '」不是可穿着的护甲或衣物' };
    if (!state || typeof state !== 'object') return { ok: false, message: '当前没有角色状态' };
    var inv = Array.isArray(state['物品栏']) ? state['物品栏'].slice() : [];
    if (!removeInventoryItemFromList(inv, name)) return { ok: false, message: '行囊中没有这件护甲' };
    ensureEquipmentContainers(state);
    var armor = state['装备状态']['护甲'];
    var old = armor[slot];
    if (!noEquipmentValue(old)) {
      if (!addInventoryItemToList(inv, old)) return { ok: false, message: '行囊已满（最多 20 种物品），无法替换下来的护甲' };
    }
    state['物品栏'] = inv;
    armor[slot] = name;
    return { ok: true, message: '已将「' + name + '」装备到' + slot + '槽' };
  }

  function unequipArmorInState(state, slot) {
    if (EQUIPMENT_ARMOR_SLOTS.indexOf(slot) === -1) return { ok: false, message: '未知的护甲槽位' };
    var eq = state && state['装备状态'] && state['装备状态']['护甲'];
    if (!eq) return { ok: false, message: '当前没有可卸下的护甲' };
    var old = eq[slot];
    if (noEquipmentValue(old)) return { ok: false, message: '该护甲槽本来就是空的' };
    var inv = Array.isArray(state['物品栏']) ? state['物品栏'].slice() : [];
    if (!addInventoryItemToList(inv, old)) return { ok: false, message: '行囊已满（最多 20 种物品），无法卸下护甲' };
    state['物品栏'] = inv;
    eq[slot] = '无';
    return { ok: true, message: '已卸下' + slot + '护甲「' + old + '」并放入行囊' };
  }

  function equipBackpackInState(state, itemName) {
    var name = String(itemName === undefined || itemName === null ? '' : itemName).trim();
    if (!isBackpackEquipmentName(name)) return { ok: false, message: '「' + name + '」不是可装备的背包' };
    if (!state || typeof state !== 'object') return { ok: false, message: '当前没有角色状态' };
    var inv = Array.isArray(state['物品栏']) ? state['物品栏'].slice() : [];
    if (!removeInventoryItemFromList(inv, name)) return { ok: false, message: '行囊中没有这件背包' };
    ensureEquipmentContainers(state);
    var old = state['装备状态']['背包'];
    if (!noEquipmentValue(old)) {
      if (!addInventoryItemToList(inv, old)) return { ok: false, message: '行囊已满（最多 20 种物品），无法替换下来的背包' };
    }
    state['物品栏'] = inv;
    state['装备状态']['背包'] = name;
    return { ok: true, message: '已将「' + name + '」装备到背包槽位' };
  }

  function unequipBackpackInState(state) {
    if (!state || typeof state !== 'object') return { ok: false, message: '当前没有角色状态' };
    ensureEquipmentContainers(state);
    var old = state['装备状态']['背包'];
    if (noEquipmentValue(old)) return { ok: false, message: '背包槽本来就是空的' };
    var inv = Array.isArray(state['物品栏']) ? state['物品栏'].slice() : [];
    if (!addInventoryItemToList(inv, old)) return { ok: false, message: '行囊已满（最多 20 种物品），无法卸下背包' };
    state['物品栏'] = inv;
    state['装备状态']['背包'] = '无';
    return { ok: true, message: '已从背包槽卸下「' + old + '」并放回行囊' };
  }

  function installLimbInState(state, slot, itemName) {
    var Limbs = window.KenshiLimbs;
    if (!Limbs) return { ok: false, message: '机械假肢数据尚未载入' };
    if (!state || typeof state !== 'object') return { ok: false, message: '当前没有角色状态' };
    var name = String(itemName === undefined || itemName === null ? '' : itemName).trim();
    var limbInfo = Limbs.get(name);
    if (!limbInfo) return { ok: false, message: '「' + name + '」不是机械假肢' };
    if (limbInfo.slot !== slot) return { ok: false, message: '「' + limbInfo.name + '」只能安装在' + limbInfo.slot + '，不是' + slot };
    ensureEquipmentContainers(state);
    Limbs.ensure(state);
    var installed = state['装备状态']['机械假肢'];
    if (installed[slot]) return { ok: false, message: slot + '已经装有机械假肢，请先卸下再更换' };
    var part = state['身体部位状态'] && state['身体部位状态'][slot];
    if (!part) return { ok: false, message: '缺少' + slot + '身体部位数据' };
    var partVal = Number(part.value) || 0, partMax = Math.max(1, Number(part.max) || 100);
    var limbLost = partVal < -partMax || (partVal <= 0 && (part.status === '残废' || part.status === '残疾'));
    if (!limbLost) return { ok: false, message: slot + '仍是可用天然肢体；只有肢体跌破负生命上限（<-max）或因先天/角色卡缺失时才能安装机械假肢' };
    var inv = Array.isArray(state['物品栏']) ? state['物品栏'].slice() : [];
    if (!removeInventoryItemFromList(inv, name)) return { ok: false, message: '行囊中没有这件机械假肢' };
    state['物品栏'] = inv;
    installed[slot] = limbInfo.name;
    part.max = limbInfo.hp;
    part.value = limbInfo.hp;
    part.status = '正常';
    return { ok: true, message: '已把「' + limbInfo.name + '」安装到' + slot + '（最大耐久 ' + limbInfo.hp + '）' };
  }

  function unequipLimbInState(state, slot) {
    var Limbs = window.KenshiLimbs;
    if (!Limbs || Limbs.SLOTS.indexOf(slot) === -1) return { ok: false, message: '未知的四肢槽位' };
    if (!state || typeof state !== 'object') return { ok: false, message: '当前没有角色状态' };
    Limbs.ensure(state);
    var installed = state['装备状态']['机械假肢'];
    var old = installed[slot];
    if (!old) return { ok: false, message: slot + '没有可卸下的机械假肢' };
    var inv = Array.isArray(state['物品栏']) ? state['物品栏'].slice() : [];
    if (!addInventoryItemToList(inv, old)) return { ok: false, message: '行囊已满（最多 20 种物品），无法卸下机械假肢' };
    state['物品栏'] = inv;
    installed[slot] = '';
    var Data = window.KenshiCombatData;
    var info = state['角色信息'] || {};
    var race = Data && Data.getRace(info['种族']) ? info['种族'] : '绿原之子';
    var raceDef = Data && Data.getRace(race);
    var idx = Data ? Data.LIMB_ORDER.indexOf(slot) : -1;
    var naturalMax = raceDef && idx >= 0 && raceDef.limbHp ? Number(raceDef.limbHp[idx]) || 100 : 100;
    var part = state['身体部位状态'] && state['身体部位状态'][slot];
    if (part) { part.max = naturalMax; part.value = 0; part.status = '残废'; }
    return { ok: true, message: '已卸下' + slot + '机械假肢「' + old + '」并放回行囊，该部位重新成为断肢' };
  }

  // Manual state-changing actions must also refresh the latest rollback/snapshot view,
  // not only the live varMgr state and session.stat_data.
  function recordLocalReceipt(kind, summary, data) { try { var s=chatMgr.getActive(); if(!s||!window.KenshiLocalReceipts)return; var st=varMgr.getState(); window.KenshiLocalReceipts.record(s,{at:(st['角色信息']&&st['角色信息']['时间'])||'',kind:kind,summary:summary,data:data||{}}); chatMgr.saveSession(s).catch(function(){}); } catch(e){} }
function bootstrapLocalTownState(state, options) {
    if (!window.KenshiTownDynamics || !state || typeof state !== 'object' || !state['角色信息']) return state;
    try {
      var result = window.KenshiTownDynamics.bootstrap(state, options || {});
      return result && result.state ? result.state : state;
    } catch (e) { console.warn('[TownDynamics bootstrap]', e); return state; }
}
function syncLastAssistantSnapshot(state) {
    // The live state may contain automatic local changes (for example town dynamics)
    // applied inside varMgr.setState after the caller built its own state object.
    var live = varMgr.getState();
    if (live && typeof live === 'object' && live['角色信息']) state = live;
    var s = chatMgr.getActive();
    if (!s || !Array.isArray(s.messages)) return;
    for (var i = s.messages.length - 1; i >= 0; i--) {
      if (s.messages[i] && s.messages[i].role === 'assistant') {
        s.messages[i].variablesAfter = window.Kenshi_MVUEngine.deepClone(state);
        break;
      }
    }
  }

  async function commitEquipmentChange(mutator) {
    if (activeBattleInProgress()) { showToast('战斗进行中，无法更换装备。请先完成或撤离战斗。', 'err'); return { ok: false, message: '战斗进行中' }; }
    var session = chatMgr.getActive();
    if (!session) { showToast('当前没有存档，无法操作装备', 'err'); return { ok: false, message: '当前没有存档' }; }
    var next = window.Kenshi_MVUEngine.deepClone(varMgr.getState());
    var result = mutator(next);
    if (!result || !result.ok) { showToast((result && result.message) || '装备操作失败', 'err'); return result || { ok: false }; }
    varMgr.setState(next, false);
    // Keep the newest rollback snapshot in sync with the same manual state change.
    syncLastAssistantSnapshot(next);
    try {
      await chatMgr.saveSession(session);
    } catch (e) {
      showToast('装备状态已更新，但写入存档失败：' + e.message, 'err');
      return { ok: false, message: e.message };
    }
    showToast(result.message, 'ok');
    return result;
  }

  function updateApiDot() {
    var dot = document.getElementById('stApiStatus');
    if (!dot) return;
    var ok = !!(settings.primaryUrl && settings.primaryKey && settings.primaryModel);
    dot.className = 'api-status-dot ' + (ok ? '' : 'off');
    dot.title = ok ? ('已配置：' + settings.primaryModel) : 'API 未配置';
  }

  // ==================== UI 渲染：剧情 ====================
  function renderStatBar() {
    var el = document.getElementById('statBar');
    if (!el) return;
    var s = varMgr.getState();
    var info = s['角色信息'] || {};
    var vitals = s['生命状态'] || {};
    var hp = parseFraction(vitals['健康值']);
    var hpCls = hp.pct >= 65 ? 'ok' : (hp.pct >= 30 ? 'warn' : 'bad');
    el.innerHTML = [
      '<span class="stat-chip"><span class="lbl">角色</span><span class="val">' + esc(info['姓名'] || '--') + '</span></span>',
      '<span class="stat-chip"><span class="lbl">种族</span><span class="val">' + esc(info['种族'] || '未知') + '</span></span>',
      '<span class="stat-chip"><span class="lbl">时间</span><span class="val">' + esc(info['时间'] || '--') + '</span></span>',
      '<span class="stat-chip"><span class="lbl">位置</span><span class="val">' + esc(info['位置'] || '--') + '</span></span>',
      '<span class="stat-chip"><span class="lbl">天气</span><span class="val">' + esc(info['天气'] || '--') + '</span></span>',
      '<span class="stat-chip"><span class="lbl">健康</span><span class="val ' + hpCls + '">' + esc(vitals['健康值'] || '--') + '</span></span>',
      '<span class="stat-chip"><span class="lbl">开币（Cats）</span><span class="val">' + esc(vitals['开币'] !== undefined ? vitals['开币'] : 0) + ' c.</span></span>'
    ].join('');
  }

  function pageScrollTop() {
    return Math.max(window.pageYOffset || 0, document.documentElement.scrollTop || 0, document.body.scrollTop || 0);
  }

  function scrollPageToBottom() {
    var bottom = Math.max(document.documentElement.scrollHeight || 0, document.body.scrollHeight || 0);
    try { window.scrollTo(0, bottom); } catch (e) {}
    document.documentElement.scrollTop = bottom;
    document.body.scrollTop = bottom;
  }

  function renderStory(scrollIntent) {
    renderStatBar();
    var session = chatMgr.getActive();
    var container = document.getElementById('storyContent');
    var sumStrip = document.getElementById('latestSummaryStrip');
    var summaryLog = document.getElementById('storySummaryLog');
    var summaryLogTitle = document.getElementById('storySummaryLogTitle');
    var summaryListEl = document.getElementById('storySummaryList');
    var summaryHistory = window.KenshiStorySummary ? window.KenshiStorySummary.entries(varMgr.getState()) : [];
    var label = document.getElementById('stCurrentSessionLabel');
    var storyPanel = document.getElementById('view-story');
    var storyVisible = !!(storyPanel && storyPanel.classList.contains('active'));
    var previousScrollTop = pageScrollTop();
    var previousScrollHeight = Math.max(document.documentElement.scrollHeight || 0, document.body.scrollHeight || 0);
    var viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
    var wasNearBottom = storyVisible && (previousScrollHeight - (previousScrollTop + viewportHeight) <= 180);
    if (label) label.textContent = session ? ('存档：' + session.title + '（' + session.messages.length + ' 楼）') : '无活动存档';
    if (!container) return;

    if (!session || !session.messages.length) {
      container.innerHTML = '<div class="panel-card" style="text-align:center;color:var(--text-dim);">尚未开始冒险，点击左侧「选择开局」开始。</div>';
      if (sumStrip) sumStrip.style.display = 'none';
      if (summaryLog) summaryLog.style.display = 'none';
      return;
    }

    var latestSum = '';
    var html = session.messages.map(function(msg, idx) {
      if (msg.sum) latestSum = msg.sum;
      var roleLbl = msg.role === 'user' ? '玩家行动' : ('废土主持' + (msg.apiUsed ? ' · ' + msg.apiUsed : ''));
      var badge = '';
      if (msg.mvuReport) {
        if (msg.mvuReport.failed && msg.mvuReport.failed.length) {
          badge = '<span class="mvu-badge err">MVU 失败 ' + msg.mvuReport.failed.length + ' 条</span>';
        } else if (msg.mvuReport.applied && msg.mvuReport.applied.length) {
          badge = '<span class="mvu-badge ok">' + (msg.mvuRepaired ? 'MVU 补全 ' : 'MVU 更新 ') + msg.mvuReport.applied.length + ' 条</span>';
        }
      }
      if (msg.mvuMissing && (!msg.mvuReport || !msg.mvuReport.applied || !msg.mvuReport.applied.length)) badge = '<span class="mvu-badge err">MVU 未更新</span>';
      var folds = '';
      if (msg.updateText || msg.mvuRepairError || (msg.mvuReport && (msg.mvuReport.errors.length || msg.mvuReport.warnings.length))) {
        var detail = (msg.updateText || '');
        if (msg.mvuRepairError) detail += (detail ? '\n\n' : '') + '[自动补全未果] ' + msg.mvuRepairError;
        if (msg.mvuReport && msg.mvuReport.warnings.length) detail += '\n\n[警告]\n' + msg.mvuReport.warnings.join('\n');
        if (msg.mvuReport && msg.mvuReport.errors.length) detail += '\n\n[错误]\n' + msg.mvuReport.errors.join('\n');
        folds += '<details class="msg-fold"><summary>查看状态更新 (&lt;update&gt;)' + badge + '</summary><pre>' + esc(detail) + '</pre></details>';
      }
      if (msg.thinking) {
        folds += '<details class="msg-fold"><summary>查看思考过程</summary><pre>' + esc(msg.thinking) + '</pre></details>';
      }
      return (
        '<div class="story-msg ' + esc(msg.role) + '" data-msg-idx="' + idx + '">' +
          '<div class="story-msg-head">' +
            '<span>#' + (idx + 1) + ' ' + esc(roleLbl) + badge + '</span>' +
            '<span>' + (msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString('zh-CN', { hour12: false }) : '') + '</span>' +
          '</div>' +
          '<div class="story-msg-body">' + esc(msg.content) + '</div>' +
          folds +
        '</div>'
      );
    }).join('');
    container.innerHTML = html;

    if (sumStrip) {
      if (latestSum) {
        sumStrip.style.display = 'block';
        sumStrip.textContent = '最近摘要：' + latestSum;
      } else {
        sumStrip.style.display = 'none';
      }
    }
    if (summaryLog && summaryListEl) {
      if (summaryHistory.length) {
        summaryLog.style.display = 'block';
        if (summaryLogTitle) summaryLogTitle.textContent = '剧情总结 · ' + summaryHistory.length + ' 条';
        summaryListEl.innerHTML = summaryHistory.map(function(entry) { return '<li>' + esc(entry) + '</li>'; }).join('');
      } else {
        summaryLog.style.display = 'none';
      }
    }
    if (storyVisible) {
      if (scrollIntent === 'bottom' || (wasNearBottom && scrollIntent !== 'preserve')) {
        scrollPageToBottom();
      } else {
        // Replacing innerHTML must not throw a reader who scrolled up back to the top.
        document.documentElement.scrollTop = previousScrollTop;
        document.body.scrollTop = previousScrollTop;
      }
    }
  }

  // ==================== UI 渲染：生存状态 ====================
  function renderStatus() {
    var el = document.getElementById('statusContent');
    var meta = document.getElementById('statusLocationMeta');
    if (!el) return;
    var s = varMgr.getState();
    var info = s['角色信息'] || {};
    var vitals = s['生命状态'] || {};
    var limbs = s['身体部位状态'] || {};
    var equip = s['装备状态'] || {};
    var wpn = equip['武器'] || {};
    var arm = equip['护甲'] || {};
    var effects = Array.isArray(s['当前状态效果']) ? s['当前状态效果'] : [];
    var isSkeleton = info['种族'] === '骨人';
    var bloodStateLabel = vitals['失血状态'] || (window.KenshiBleeding && window.KenshiBleeding.bloodVolumeOf ? window.KenshiBleeding.bloodVolumeOf(s).status : '正常');

    if (meta) meta.textContent = (info['位置'] || '--') + ' · ' + (info['天气'] || '--');

    var hp = parseFraction(vitals['健康值']);
    var hunger = parseFraction(vitals['饱食度']);
    var fatigue = parseFraction(vitals['疲劳度']);
    var nutritionState = isSkeleton ? '无需进食' : (vitals['营养状态'] || (window.KenshiNutrition ? window.KenshiNutrition.statusOf(hunger.cur).label : ''));

    var limbOrder = [
      { k: '头部', cls: 'head' },
      { k: '躯干', cls: 'span-2' },
      { k: '腹部', cls: 'span-2' },
      { k: '左臂', cls: '' },
      { k: '右臂', cls: '' },
      { k: '左腿', cls: '' },
      { k: '右腿', cls: '' }
    ];
    var toughnessValue = Number((((s['属性与技能'] || {})['基础属性'] || {})['韧性'] || {}).value);
    if (!Number.isFinite(toughnessValue)) toughnessValue = 50;
    var limbHtml = limbOrder.map(function(l) {
      var d = parseLimb(limbs[l.k], l.k, toughnessValue);
      var col = d.pct >= 75 ? 'var(--green)' : (d.pct >= 25 ? 'var(--yellow)' : (d.pct > 0 ? 'var(--red)' : '#555'));
      var rawLimb = limbs[l.k] || {}, wd = rawLimb.wounds || {};
      var wdCut = Math.max(0, Number(wd.cut) || 0);
      var treatedCut = Math.min(wdCut, Math.max(0, Number(wd.treated) || 0));
      var untreatedCut = Math.max(0, wdCut - treatedCut);
      var bandageBtn = untreatedCut > 0 && info['种族'] !== '骨人' ? ' <button type="button" class="btn btn-outline btn-sm" style="padding:1px 6px;font-size:.62rem;" onclick="ST.ui.bandageLimb(\'' + l.k + '\')">包扎</button>' : '';
      var splintBtn = untreatedCut > 0 && info['种族'] !== '骨人' && Number(wd.splint || 0) < untreatedCut ? ' <button type="button" class="btn btn-outline btn-sm" style="padding:1px 6px;font-size:.62rem;" onclick="ST.ui.splintLimb(\'' + l.k + '\')">上夹板</button>' : '';
      // Health-panel wound symbols (kenshi.zone medical formulas); mechanical limb slots only ask for repairs and omit the symbol.
      var mechanicalLimb = ['左臂', '右臂', '左腿', '右腿'].indexOf(l.k) !== -1 && (isSkeleton || !!(equip['机械假肢'] && equip['机械假肢'][l.k]));
      var vitalPart = ['头部', '躯干', '腹部'].indexOf(l.k) !== -1;
      var koPoint = window.KenshiCombat && window.KenshiCombat.vitalCollapseThreshold ? window.KenshiCombat.vitalCollapseThreshold(toughnessValue) : -(10 + 0.75 * Math.max(0, Math.min(100, toughnessValue)));
      var stunValue = Math.max(0, Number(wd.stun) || 0), healthWithTreated = d.cur + treatedCut;
      var woundSymbol = '', woundTone = 'warn', woundTitle = '';
      if (!mechanicalLimb) {
        if (healthWithTreated - stunValue <= -d.max) { woundSymbol = '!!!'; woundTone = 'destroyed'; woundTitle = '部位已完全毁坏：生命＋已包扎量−晕眩不高于负最大生命。'; }
        else if (vitalPart && healthWithTreated < koPoint) { woundSymbol = '<<!!'; woundTone = 'critical'; woundTitle = '致命伤势：重要部位生命＋已包扎量低于击倒点，若不治疗会死亡。'; }
        else if (healthWithTreated < 0) { woundSymbol = '<<'; woundTone = 'danger'; woundTitle = '伤口正在快速恶化：生命＋已包扎量已低于0，请尽快包扎。'; }
        else if (d.max - healthWithTreated > 20) { woundSymbol = '<'; woundTitle = '缺失超过20点（已包扎量按已恢复计算）：伤口可能缓慢恶化，已包扎时恢复较慢。'; }
      }
      var woundWarnHtml = woundSymbol ? ' <span class="limb-warn limb-warn-' + woundTone + '" title="' + esc(woundTitle) + '">' + esc(woundSymbol) + '</span>' : '';
      var barTitle = '当前生命 ' + d.cur + ' / ' + d.max + '（固定绿/蓝填充）；未包扎切割伤 ' + untreatedCut + '（红色段）；已包扎切割伤 ' + treatedCut + '（黄色段）；晕眩 ' + stunValue + (woundSymbol ? '；伤口符号 ' + woundSymbol : '；无伤口符号');
      var woundText = woundLedgerHtml(wd);
      var cutBarHtml = cutDamageBarHtml(d.cur, d.max, wd);
      var woundLine = woundText
        ? '<div class="limb-wounds" title="已保存切割伤/钝击伤/已包扎量/晕眩/夹板。每次点击=医疗治疗1秒+游戏时间前进1分钟（现实1秒≈游戏1分钟）：按战地医生速度与急救包品质上限、自疗×0.8结算，并消耗对应急救包耐久；随后按1分钟结算自然恢复、伤口恶化/自愈、流血与晕眩消退；高韧性可触发负恶化自愈。当前包扎速度为本地简化模型，不是原版逐秒精度">' + woundText + bandageBtn + '</div>' : '';
      return (
        '<div class="limb-box ' + l.cls + '">' +
          '<div class="limb-name">' + l.k + woundWarnHtml + '</div>' +
          '<div class="limb-track" title="' + esc(barTitle) + '">' +
            '<div class="limb-fill' + (isSkeleton ? ' mechanical-race' : '') + '" style="width:' + d.pct + '%;"></div>' + cutBarHtml +
            '<div class="limb-val">' + Math.floor(d.cur) + ' / ' + Math.floor(d.max) + '</div>' +
          '</div>' +
          '<div class="limb-status" style="color:' + col + ';">' + esc(d.status) + '</div>' +
          woundLine +
        '</div>'
      );
    }).join('');

    var effHtml = effects.length
      ? effects.map(function(e) { return '<span class="effect-tag">' + esc(e) + '</span>'; }).join('')
      : '<span class="effect-tag none">无活跃效果</span>';

    var weaponSlots = [['主武器', '主武器（背负）'], ['副武器', '副武器（腰间）']];
    var weaponHtml = weaponSlots.map(function(pair) {
      var slot = pair[0], label = pair[1], val = wpn[slot] || '无装备';
      return '<div class="equip-slot-row"><span class="k">' + label + '</span><span class="v amber">' + esc(zhEquipment(val)) + '</span>' +
        (!noEquipmentValue(val) ? '<button type="button" class="equip-inline-btn" onclick="ST.ui.showEquipmentDetails(\'' + escJsStr(val) + '\')">详情</button>' : '') +
        (!noEquipmentValue(val) ? '<button type="button" class="equip-inline-btn" onclick="ST.ui.unequipWeapon(\'' + escJsStr(slot) + '\')">卸下</button>' : '') + '</div>';
    }).join('');
    var armorHtml = EQUIPMENT_ARMOR_SLOTS.map(function(slot) {
      var val = arm[slot] || '无';
      return '<div class="equip-slot-row"><span class="k">' + slot + '</span><span class="v amber">' + esc(zhEquipment(val)) + '</span>' +
        (!noEquipmentValue(val) ? '<button type="button" class="equip-inline-btn" onclick="ST.ui.showEquipmentDetails(\'' + escJsStr(val) + '\')">详情</button>' : '') +
        (!noEquipmentValue(val) ? '<button type="button" class="equip-inline-btn" onclick="ST.ui.unequipArmor(\'' + escJsStr(slot) + '\')">卸下</button>' : '') + '</div>';
    }).join('');

    el.innerHTML = (
      '<div class="grid-2">' +
        '<div>' +
          '<div class="panel-card">' +
            '<div class="panel-title"><span>基本档案</span></div>' +
            '<div class="info-row"><span class="k">姓名</span><span class="v">' + esc(info['姓名'] || '--') + '</span></div>' +
            '<div class="info-row"><span class="k">种族 / 性别 / 年龄</span><span class="v amber">' + esc(info['种族'] || '未知') + ' / ' + esc(info['性别'] || '未知') + ' / ' + esc(info['年龄'] || '未知') + '</span></div>' +
            '<div class="info-row"><span class="k">时间</span><span class="v mono">' + esc(info['时间'] || '--') + '</span></div>' +
            '<div class="info-row"><span class="k">位置</span><span class="v">' + esc(info['位置'] || '--') + '</span></div>' +
            '<div class="info-row"><span class="k">天气</span><span class="v">' + esc(info['天气'] || '--') + '</span></div>' +
          '</div>' +
          '<div class="panel-card">' +
            '<div class="panel-title"><span>生命体征</span><span class="mono" style="font-size:0.78rem;color:var(--green);">' + esc(vitals['身体状态'] || '正常') + '</span></div>' +
            '<div class="bar-row"><span class="bar-label">健康</span><div class="bar-track"><div class="bar-fill hp' + (isSkeleton ? ' mechanical-race' : '') + '" style="width:' + hp.pct + '%"></div><div class="bar-text">' + esc(hp.txt) + '</div></div></div>' +
            '<div class="info-row"><span class="k">血容量</span><span class="v mono" title="无未处理流血时按本地规则缓慢恢复；≤0 进入失血昏迷，≤−上限为失血死亡">' + esc(vitals['血容量'] || '100.0/100.0') + (bloodStateLabel && bloodStateLabel !== '正常' ? ' · <span style="color:var(--red);">' + esc(bloodStateLabel) + '</span>' : '') + '</span></div>' +
            '<div class="bar-row"><span class="bar-label">饱食</span><div class="bar-track"><div class="bar-fill hunger" style="width:' + hunger.pct + '%"></div><div class="bar-text">' + esc(isSkeleton ? '无需进食（骨人不会饥饿）' : hunger.txt) + '</div></div></div>' +
            (isSkeleton ? '' : '<div class="info-row"><span class="k">营养状态</span><span class="v" style="color:' + (nutritionState === '正常' ? 'var(--green)' : (nutritionState === '营养不良' || nutritionState === '严重营养不良' ? 'var(--yellow)' : 'var(--red)')) + ';">' + esc(nutritionState) + '</span></div>') +
            '<div class="bar-row"><span class="bar-label">疲劳</span><div class="bar-track"><div class="bar-fill fatigue" style="width:' + fatigue.pct + '%"></div><div class="bar-text">' + esc(isSkeleton ? '不会疲劳（骨人）' : fatigue.txt) + '</div></div></div>' +
            (isSkeleton ? '<div class="form-hint" style="margin-top:5px;">骨人是机械生命：无需进食与睡眠，饱食度永不下降，疲劳度始终为 0。</div>' : '') +
            '<div class="info-row" style="margin-top:8px;"><span class="k">开币（Cats）</span><span class="v amber mono">' + esc(vitals['开币'] !== undefined ? vitals['开币'] : 0) + ' c.</span></div>' +
            '<div class="info-row"><span class="k">负重</span><span class="v mono">' + esc(vitals['负重状态'] || '--') + '</span></div>' +
            '<div class="info-row"><span class="k">当前移动状态</span><span class="v">' + esc(info['移动状态'] || '站立') + '</span></div>' +
          '</div>' +
          '<div class="panel-card">' +
            '<div class="panel-title"><span>当前状态效果</span></div>' +
            '<div class="tag-list">' + effHtml + '</div>' +
          '</div>' +
        '</div>' +
        '<div>' +
          '<div class="panel-card">' +
            '<div class="panel-title"><span>七部位损伤监控</span></div>' +
            '<div class="limb-grid">' + limbHtml + '</div>' +
            '<div class="limb-legend"><span><i class="swatch swatch-health"></i>当前生命（有机角色绿色；机械族/骨人蓝色）</span><span><i class="swatch swatch-untreated-cut"></i>未包扎切割伤（红）</span><span><i class="swatch swatch-treated-cut"></i>已包扎切割伤（黄）</span><span><i class="swatch swatch-other"></i>其他损伤 / 空血</span><span class="limb-legend-note">血条内红色段为未包扎切割伤、黄色段为已包扎切割伤，当前生命填充固定为绿色/蓝色；各部位伤口数值见下方文字行。符号：&lt; 缺失超过20点；&lt;&lt; 生命＋已包扎量低于0；&lt;&lt;!! 重要部位低于击倒点；!!! 部位毁坏。机械肢体不显示伤口符号，仍需骨人修理包/修理床维修。</span></div>' +
          '</div>' +
          '<div class="panel-card">' +
            '<div class="panel-title"><span>武器槽位</span><span class="mono" style="font-size:0.68rem;color:var(--text-dim);">可直接卸下</span></div>' +
            weaponHtml +
            '<div class="info-row"><span class="k">当前使用</span><span class="v green">' + esc(wpn['当前使用'] || '无使用装备') + '</span></div>' +
      '<div class="form-hint" style="margin-top:6px;">卸下的武器会进入行囊；可在「背包 → 装备槽位」中重新装备。副武器槽仅接受副手单手武器。</div>' +
          '</div>' +
          '<div class="panel-card">' +
            '<div class="panel-title"><span>护甲槽位</span><span class="mono" style="font-size:0.68rem;color:var(--text-dim);">可直接卸下</span></div>' +
            armorHtml +
      '<div class="form-hint" style="margin-top:6px;">卸下的护甲会进入行囊；可在「背包」中对可装备物品点击「装备」。</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================== UI 渲染：武学与行囊 ====================
  function renderSkillGroup(title, groupObj) {
    var keys = groupObj && typeof groupObj === 'object' ? Object.keys(groupObj) : [];
    var rows = keys.map(function(name) {
      var d = groupObj[name] || {};
      var lv = Number(d.value) || 0;
      var xp = Number(d.xp) || 0;
      var continuous = lv + xp / 100;
      var pct = Math.max(0, Math.min(100, xp));
      var cumulative = window.KenshiSkills ? window.KenshiSkills.cumulativeAmount(continuous) : 0;
      var skillFormulaNote = window.KenshiSkillFormulas && window.KenshiSkillFormulas.describe ? window.KenshiSkillFormulas.describe(varMgr.getState(), name) : '';
      var skillTitle = (lv >= 100 ? '满级 100' : ('当前技能值 ' + continuous.toFixed(2) + '；本级进度 ' + pct.toFixed(1) + '%；官方累积量 X=' + cumulative.toFixed(2) + '；获得量乘 ((101 − 当前技能值) / 101)²')) + (skillFormulaNote ? '；' + skillFormulaNote : '');
      return (
        '<div class="skill-item" title="点击生成练习指令" onclick="window.ST.ui.fillAction(\'尝试通过实际行动锻炼「' + escJsStr(name) + '」技能\')">' +
          '<span class="skill-name">' + esc(name) + '</span>' +
          '<span class="skill-lv">' + Math.floor(lv) + '</span>' +
          '<div class="skill-track"><div class="skill-fill" style="width:' + pct.toFixed(1) + '%"></div></div>' +
          '<span class="skill-xp" title="' + esc(skillTitle) + '">' + xp.toFixed(2) + ' / 100</span>' +
        '</div>'
      );
    }).join('');
    return '<div class="panel-card"><div class="panel-title"><span>' + esc(title) + '</span></div>' + (rows || '<div class="form-hint">暂无数据</div>') + '</div>';
  }

  function renderCodexBody() {
    var c = window.KENSHI_CODEX;
    if (currentCodexTab === 'races') {
      return c.races.map(function(r) {
        return '<div class="codex-item"><strong>' + esc(r.name) + '</strong> · 部位生命 ' + esc(r.limbHpSummary || r.limbHp) + ' · 食量 ' + esc(r.hunger) + ' · 恢复 ' + esc(r.heal) + '<br><span style="color:var(--text-secondary);">' + esc(r.traits) + '</span></div>';
      }).join('');
    }
    if (currentCodexTab === 'weapons') {
      return '<div class="codex-item"><strong>品质梯队：</strong>' + esc(c.weaponQualities.join(' → ')) + '</div>' +
        c.weapons.map(function(w) {
          return '<div class="codex-item"><strong>' + esc(w.type) + '：</strong>' + esc(w.items) + '</div>';
        }).join('');
    }
    return c.medical.map(function(m) {
      return '<div class="codex-item"><strong>' + esc(m.name) + '</strong> · ' + m.weight + ' · ' + m.price + ' · 次数 ' + m.uses + '<br><span style="color:var(--text-secondary);">' + esc(m.desc) + '</span></div>';
    }).join('');
  }

  function renderLimbModifierSummary(s) {
    if (!window.KenshiLimbs) return '';
    var totals = window.KenshiLimbs.modifierTotals(s);
    var keys = Object.keys(totals).filter(function(k) { return totals[k]; });
    var installedCount = window.KenshiLimbs.SLOTS.filter(function(slot) { return window.KenshiLimbs.get(window.KenshiLimbs.installedMap(s)[slot]); }).length;
    if (!keys.length && !installedCount) return '';
    return '<div class="panel-card limb-mod-card"><div class="panel-title"><span>机械假肢有效修正</span><span class="mono" style="font-size:0.68rem;color:var(--text-dim);">已安装 ' + installedCount + ' / 4</span></div>' +
      (keys.length ? '<div class="limb-mod-list">' + keys.map(function(k) { var v = totals[k]; return '<span class="limb-mod-tag ' + (v >= 0 ? 'plus' : 'minus') + '">' + esc(k) + ' ' + (v >= 0 ? '+' : '') + esc(v) + '%</span>'; }).join('') + '</div><div class="form-hint">百分比修正作用于有效属性/技能；战斗读取力量/敏捷/奔跑等有效值。Wiki 注：徒手伤害加成字段在 1.0.68 中无效，未应用。</div>' : '') + '</div>';
  }

  function renderBackpackEffectSummary(s) {
    var Backpacks = window.KenshiBackpacks;
    var pack = Backpacks && Backpacks.equipped(s);
    if (!pack) return '';
    return '<div class="panel-card backpack-effect-card"><div class="panel-title"><span>背包装备效果 · ' + esc(pack.name) + '</span><span class="mono" style="font-size:0.68rem;color:var(--text-dim);">占用 ' + esc(pack.space) + ' · 背包空间 ' + esc(pack.capacity) + '</span></div>' +
      '<div class="limb-mod-list">' + Backpacks.bonusTexts(pack).map(function(t) { return '<span class="limb-mod-tag">' + esc(t) + '</span>'; }).join('') + '</div>' +
      '<div class="form-hint">近战攻击/防御平减值、躲闪乘区与战斗速度已作用于战斗；负重清除参与战斗自动负重的背包内容减重估算。潜行乘区、空间与堆叠仍为角色卡/属性表数据；战斗自动负重不改写叙事「负重状态」。</div></div>';
  }

  function renderNutritionSummary(s) {
    var N = window.KenshiNutrition; if (!N) return '';
    var info = s['角色信息'] || {}, vitals = s['生命状态'] || {};
    if (info['种族'] === '骨人') return '<div class="panel-card"><div class="panel-title"><span>营养状态 · 无需进食</span></div><div class="form-hint">骨人不会饥饿，营养不产生属性惩罚。</div></div>';
    var hunger = N.hungerOf(s), stage = N.statusOf(hunger), factors = N.factorMap(hunger);
    var threshold = N.blackoutThreshold(N.toughnessOf(s));
    var color = stage.dead ? 'var(--red)' : (stage.malnourished ? 'var(--yellow)' : 'var(--green)');
    var chips = Object.keys(factors).map(function(k) { return '<span class="limb-mod-tag minus">' + esc(k) + ' ' + Math.round(factors[k] * 1000) / 10 + '%</span>'; }).join('');
    var warning = stage.dead ? '饱食为 0：已饿死。' : (stage.starving ? '饱食低于 100：严重营养不良；低于你的晕倒阈值时会周期性饿晕，饱食归零会饿死。' : (stage.malnourished ? '饱食低于 200：营养不良，下列属性/技能受官方公式折扣。' : '饱食 ≥ 200：正常，无饥饿属性惩罚。'));
    return '<div class="panel-card"><div class="panel-title"><span>营养状态 · <span style="color:' + color + ';">' + esc(stage.label) + '</span></span><span class="mono" style="font-size:0.68rem;color:var(--text-dim);">饱食 ' + esc(hunger) + ' / 250 · 饿晕阈值 ' + Math.round(threshold * 100) / 100 + '</span></div>' +
      '<div class="form-hint">' + esc(warning) + '</div>' +
      (chips ? '<div class="limb-mod-list">' + chips + '</div>' : '') +
      '<div class="form-hint">惩罚系数来自 kenshi.zone 饥饿资料：先按饱食 100→200 线性从 a 到 1，再套官方 b 地板；已乘入本地战斗与潜行/开锁/偷窃有效值。饱食度何时下降由剧情时间/进食推进，本地不暗中扣饭。</div></div>';
  }

  function renderInjurySummary(s) {
    var I = window.KenshiInjury; if (!I) return '';
    var frac = I.fractions(s), adjustments = I.adjustmentMap(s), names = Object.keys(adjustments);
    var baseInfo = function(name) {
      var entry = window.KenshiSkills && window.KenshiSkills.findSkill ? window.KenshiSkills.findSkill(s, name) : null;
      return entry ? (Number(entry.value) || 0) + (Number(entry.xp) || 0) / 100 : null;
    };
    var chips = names.map(function(name) {
      var base = baseInfo(name), effective = base === null ? null : Math.round(base * I.factor(name, s) * 100) / 100;
      return '<span class="limb-mod-tag minus" title="因伤额外 ×' + adjustments[name].toFixed(3) + '">' + esc(name) + (effective === null ? '' : ' ' + esc(base.toFixed(1)) + ' → ' + esc(effective)) + ' · 因伤额外 -' + esc((Math.round((1 - adjustments[name]) * 1000) / 10)) + '%</span>';
    }).join('');
    var summary = '最佳手臂 ' + Math.round(frac.bestArm * 100) + '% · 头部 ' + Math.round(frac.head * 100) + '% · 最低躯干 ' + Math.round(frac.torso * 100) + '%';
    return '<div class="panel-card injury-summary"><div class="panel-title"><span>伤势对属性的影响</span><span class="mono" style="font-size:0.68rem;color:var(--text-dim);">' + esc(summary) + '</span></div>' +
      (chips ? '<div class="limb-mod-list">' + chips + '</div>' : '<div class="form-hint">当前伤势未对已收录的属性/技能造成额外减益。</div>') +
      '<div class="form-hint">按 MeitouClient 实测表：有效系数 = lerp(f0, 1, 饥饱项 H × 肢体项 L)。手臂取较好的那只，躯干取躯干/腹部中较低的生命比例；当前值已乘入本地战斗、潜行、开锁与偷窃有效值，昏迷记录不会自动改写你的基础属性。攻击/防御等另受假肢、背包、饥饿与武器修正影响。</div></div>';
  }

  function renderAttributes() {
    var el = document.getElementById('attributesContent');
    if (!el) return;
    var s = varMgr.getState();
    var stats = s['属性与技能'] || {};
    var skillGroups = window.KenshiSkills ? window.KenshiSkills.GROUPS : [{ key: '基础属性', label: '基础属性' }, { key: '战斗技能', label: '战斗技能' }, { key: '潜行技能', label: '潜行技能' }, { key: '生存与劳动技能', label: '生存与劳动技能' }];
    var leftGroups = skillGroups.slice(0, 4).map(function(g) { return renderSkillGroup(g.label, stats[g.key]); }).join('');
    var rightGroups = skillGroups.slice(4).map(function(g) { return renderSkillGroup(g.label, stats[g.key]); }).join('');
    el.innerHTML = '<div class="grid-2">' +
      '<div>' + leftGroups + '</div>' +
      '<div>' + rightGroups + '</div>' +
      '</div>' + renderLimbModifierSummary(s) + renderBackpackEffectSummary(s) + renderInjurySummary(s) + renderNutritionSummary(s);
  }

  function renderEquipmentSlotsInBackpack(s) {
    var equip = s['装备状态'] || {};
    var wpn = equip['武器'] || {};
    var arm = equip['护甲'] || {};
    var backpackVal = equip['背包'] || '无';
    var weaponSlots = [['主武器', '主武器（背负）'], ['副武器', '副武器（腰间）']];
    var weaponHtml = weaponSlots.map(function(pair) {
      var slot = pair[0], label = pair[1], val = wpn[slot] || '无装备';
      return '<div class="equip-slot-row"><span class="k">' + label + '</span><span class="v amber">' + esc(zhEquipment(val)) + '</span>' +
        (!noEquipmentValue(val) ? '<button type="button" class="equip-inline-btn" onclick="ST.ui.showEquipmentDetails(\'' + escJsStr(val) + '\')">详情</button>' : '') +
        (!noEquipmentValue(val) ? '<button type="button" class="equip-inline-btn" onclick="ST.ui.unequipWeapon(\'' + escJsStr(slot) + '\')">卸下</button>' : '') + '</div>';
    }).join('');
    var armorHtml = EQUIPMENT_ARMOR_SLOTS.map(function(slot) {
      var val = arm[slot] || '无';
      return '<div class="equip-slot-row"><span class="k">' + slot + '</span><span class="v amber">' + esc(zhEquipment(val)) + '</span>' +
        (!noEquipmentValue(val) ? '<button type="button" class="equip-inline-btn" onclick="ST.ui.showEquipmentDetails(\'' + escJsStr(val) + '\')">详情</button>' : '') +
        (!noEquipmentValue(val) ? '<button type="button" class="equip-inline-btn" onclick="ST.ui.unequipArmor(\'' + escJsStr(slot) + '\')">卸下</button>' : '') + '</div>';
    }).join('');
    var limbHtml = (window.KenshiLimbs ? window.KenshiLimbs.SLOTS : []).map(function(slot) {
      var name = window.KenshiLimbs.installedMap(s)[slot] || '';
      var part = (s['身体部位状态'] || {})[slot] || {};
      var disabledLimb = isStateLimbDisabled(s, slot);
      var description = name ? '机械假肢 · ' + name : (disabledLimb ? '断肢（未安装）' : '天然肢体');
      return '<div class="equip-slot-row"><span class="k">' + esc(slot) + '</span><span class="v amber">' + esc(description) + '</span></div>';
    }).join('');
    var packDef = window.KenshiBackpacks ? window.KenshiBackpacks.get(backpackVal) : null;
    var backpackHtml = '<div class="equip-slot-row"><span class="k">背包</span><span class="v amber">' + esc(backpackVal) + '</span>' +
      (packDef ? '<button type="button" class="equip-inline-btn" onclick="ST.ui.showEquipmentDetails(\'' + escJsStr(backpackVal) + '\')">详情</button>' : '') +
      (!noEquipmentValue(backpackVal) ? '<button type="button" class="equip-inline-btn" onclick="ST.ui.unequipBackpack()">卸下</button>' : '') + '</div>' +
      (packDef ? '<div class="form-hint">' + esc(window.KenshiBackpacks.bonusTexts(packDef).join(' · ')) + '</div>' : '<div class="form-hint">背包槽可装备行囊中的背包类物品；卸下会回到行囊。</div>');
    return '<div class="panel-card equip-slots-panel"><div class="panel-title"><span>装备槽位</span><span class="mono" style="font-size:0.7rem;color:var(--text-dim);">卸下装备会回到背包</span></div>' +
      '<div class="equip-slots-groups"><div class="equip-slots-group"><h4>武器</h4>' + weaponHtml + '</div><div class="equip-slots-group"><h4>护甲</h4>' + armorHtml + '</div><div class="equip-slots-group"><h4>背包</h4>' + backpackHtml + '</div><div class="equip-slots-group"><h4>四肢</h4>' + limbHtml + '<div class="form-hint">安装或卸下机械假肢请点击上方「四肢」按钮。</div></div></div>' +
      '<div class="form-hint">点击「详情」可查看在线装备库中的完整武器/护甲数据。护甲槽位：头盔、铠甲、裤子、衬衫、鞋子；装甲类型：衣物、轻甲、中甲、重甲。</div></div>';
  }

  function renderLimbsInBackpack(s) {
    var Limbs = window.KenshiLimbs;
    if (!Limbs) return '<div class="panel-card"><div class="form-hint">机械假肢数据尚未载入。</div></div>';
    var installed = Limbs.installedMap(s);
    var parsedInv = (Array.isArray(s['物品栏']) ? s['物品栏'] : []).map(parseInventoryItem).filter(Boolean);
    var parts = s['身体部位状态'] || {};
    var limbToughness = Number((((s['属性与技能'] || {})['基础属性'] || {})['韧性'] || {}).value);
    if (!Number.isFinite(limbToughness)) limbToughness = 50;
    var cards = Limbs.SLOTS.map(function(slot) {
      var installedName = installed[slot];
      var info = installedName ? Limbs.get(installedName) : null;
      var part = parseLimb(parts[slot], slot, limbToughness);
      if (info) {
        return '<div class="limb-card installed"><div class="limb-card-head"><span>' + esc(slot) + ' · 机械假肢</span><span class="atlas-tag">' + esc(info.quality) + ' · 角色卡</span></div>' +
          '<div class="limb-card-name">' + esc(info.name) + '</div>' +
          '<div class="limb-hp">当前耐久 ' + Math.round(part.cur) + ' / ' + Math.round(part.max) + ' · ' + esc(part.status) + '</div>' +
          '<div class="limb-mods">' + esc(Limbs.formatMods(info)) + '</div>' +
          '<div class="limb-card-actions"><button type="button" class="equip-inline-btn" onclick="ST.ui.showEquipmentDetails(\'' + escJsStr(info.name) + '\')">详情</button>' +
          '<button type="button" class="equip-inline-btn" onclick="ST.ui.unequipLimb(\'' + escJsStr(slot) + '\')">卸下</button></div></div>';
      }
      var limbDisabled = isStateLimbDisabled(s, slot);
      if (limbDisabled) {
        var eligible = parsedInv.filter(function(p) { var li = Limbs.get(p.name); return li && li.slot === slot; });
        var rows = eligible.length ? '<div class="limb-install-list">' + eligible.map(function(p) {
          var li = Limbs.get(p.name);
          return '<div class="limb-install-row"><div><b>' + esc(li.name) + ' ×' + esc(p.qty) + '</b><small>' + esc(Limbs.formatMods(li)) + ' · ' + esc(li.quality) + ' · 最大耐久 ' + li.hp + ' · ' + li.weight + ' kg</small></div>' +
            '<button type="button" class="inventory-tab install-btn" onclick="ST.ui.installLimb(\'' + escJsStr(slot) + '\', \'' + escJsStr(p.name) + '\')">安装</button></div>';
        }).join('') + '</div>' : '<div class="form-hint">行囊中没有适配' + esc(slot) + '的机械假肢。可以在蜂巢族/机器人技术车间/旅行与修理店/遗迹找到，或在背包中放入对应假肢物品。</div>';
        return '<div class="limb-card missing"><div class="limb-card-head"><span>' + esc(slot) + ' · 肢体缺失</span><span class="limb-status-bad">需要假肢</span></div>' +
          '<div class="limb-card-name">' + Math.round(part.cur) + ' / ' + Math.round(part.max) + ' · ' + esc(part.status) + '</div>' + rows + '</div>';
      }
      return '<div class="limb-card natural"><div class="limb-card-head"><span>' + esc(slot) + ' · 天然肢体</span><span class="atlas-tag">' + (part.cur < 0 ? '仍可使用' : '完好') + '</span></div>' +
        '<div class="limb-card-name">无需假肢</div><div class="limb-hp">当前耐久 ' + Math.round(part.cur) + ' / ' + Math.round(part.max) + ' · ' + esc(part.status) + '</div>' +
        '<div class="form-hint">四肢可以降为负数并溢出，只有跌破负生命上限（<-max）成为断肢/残废后才能安装机械假肢。</div></div>';
    }).join('');
    return '<div class="panel-card"><div class="panel-title"><span>四肢 · 机械假肢</span><span class="mono" style="font-size:0.68rem;color:var(--text-dim);">仅缺失肢体可安装</span></div>' +
      '<div class="limb-rules">机械假肢可替代断掉的四肢，不同型号、品质提供不同的技能/属性加成与减益。这里按角色卡收录 20 种左右型号 × 6 品质（模本/赝品/标准/高/专家/杰作）＝120 条数据。安装会在背包中消耗对应假肢，并把该肢体最大耐久替换为假肢 HP；卸下会把假肢放回背包并将肢体恢复为断肢。原型尚未模拟磨损/骨人修理床/修理包/圣国敌意。</div>' +
      '<div class="limb-grid">' + cards + '</div></div>' + renderLimbModifierSummary(s);
  }

  function renderInventory() {
    var el = document.getElementById('inventoryContent');
    if (!el) return;
    var s = varMgr.getState();
    var items = Array.isArray(s['物品栏']) ? s['物品栏'] : [];
    var parsedInv = items.map(parseInventoryItem).filter(Boolean);
    if (['equipment', 'backpack', 'limbs'].indexOf(inventorySubView) === -1) inventorySubView = 'backpack';
    var tab = inventorySubView;
    var tabs = '<div class="inventory-subnav"><div class="inventory-subnav-main">' +
      '<button type="button" class="inventory-tab' + (tab === 'equipment' ? ' active' : '') + '" onclick="ST.ui.switchInventoryTab(\'equipment\')">装备槽位</button>' +
      '<button type="button" class="inventory-tab' + (tab === 'backpack' ? ' active' : '') + '" onclick="ST.ui.switchInventoryTab(\'backpack\')">背包</button>' +
      '</div><button type="button" class="inventory-tab limbs-tab' + (tab === 'limbs' ? ' active' : '') + '" onclick="ST.ui.switchInventoryTab(\'limbs\')">四肢</button></div>';
    var body = '';
    if (tab === 'equipment') body = renderEquipmentSlotsInBackpack(s);
    else if (tab === 'limbs') body = renderLimbsInBackpack(s);
    else {
      var slotsHtml = '';
      for (var i = 0; i < 20; i++) {
        if (i < parsedInv.length) {
          var it = parsedInv[i];
          var eqInfo = classifyEquipmentName(it.name, s);
          var itemInfo = generatedItemInfo(it.name, s);
          var itemWeight = itemInfo ? itemInfo.weight : null;
          var itemValue = itemInfo ? itemInfo.value : null;
          var totalWeightText = window.KenshiItemMeta ? window.KenshiItemMeta.totalWeight(s, it.name, it.qty) : (itemWeight * Number(it.qty));
          var totalValueText = window.KenshiItemMeta ? window.KenshiItemMeta.totalValue(s, it.name, it.qty) : (itemValue * Number(it.qty));
          var weightLine = '';
          if (itemInfo && itemWeight !== null && itemWeight !== undefined) {
            weightLine = '<div class="inv-weight">单重 ' + esc(fmtItemNumber(itemWeight)) + ' kg · 总重 ' + esc(fmtItemNumber(totalWeightText)) + ' kg' +
              (itemValue !== null && itemValue !== undefined ? ' · 单价 ' + esc(fmtItemNumber(itemValue)) + ' 开币 · 总值 ' + esc(fmtItemNumber(totalValueText)) + ' 开币' : '') +
              (itemInfo.generated ? ' · ' + esc(itemInfo.sourceLabel || '生成资料') : '') +
              (itemInfo.kind === 'limb' ? ' · ' + esc(itemInfo.record.quality) : '') +
              (itemInfo.kind === 'limb' ? ' · 安装后不计入负重' : '') + '</div>';
          } else {
            weightLine = '<div class="inv-weight unknown">重量未知</div>';
          }
          var detailHtml = itemInfo && (itemInfo.generated || itemInfo.kind === 'weapon' || itemInfo.kind === 'armor' || itemInfo.kind === 'limb' || itemInfo.kind === 'backpack') ? '<button type="button" class="inv-detail-btn" title="查看物品详细资料（单重、价值、装备参数与修正）" onclick="event.stopPropagation();ST.ui.showEquipmentDetails(\'' + escJsStr(it.name) + '\')">详细信息</button>' : '';
          var actionHtml = '';
          var cardAttrs = '';
          var cardTitle = '点击生成使用/检查指令';
          if (eqInfo.kind === 'weapon') {
            var wname = escJsStr(it.name);
            cardTitle = '可装备武器：主手可装备，副手仅限副手单手武器';
            actionHtml = '<div class="inv-equip-actions">' +
              '<button type="button" class="inv-equip-btn" title="装备到主武器槽" onclick="ST.ui.equipWeaponFromInventory(\'' + wname + '\', \'主武器\')">主手</button>' +
              (eqInfo.canSecondary
                ? '<button type="button" class="inv-equip-btn" title="装备到副武器槽" onclick="ST.ui.equipWeaponFromInventory(\'' + wname + '\', \'副武器\')">副手</button>'
                : '<button type="button" class="inv-equip-btn" disabled title="只有副手单手武器可装备到副武器槽">副手</button>') +
              '</div>';
          } else if (eqInfo.kind === 'armor') {
            cardTitle = '可装备护甲：点击下方按钮装备到对应槽位';
            actionHtml = '<div class="inv-equip-actions"><button type="button" class="inv-equip-btn armor-btn" onclick="ST.ui.equipArmorFromInventory(\'' + escJsStr(it.name) + '\')">装备 · ' + esc(eqInfo.slot) + '</button></div>';
          } else if (eqInfo.kind === 'limb') {
            cardTitle = '机械假肢：点击「四肢」菜单安装到对应断肢';
            actionHtml = '<div class="inv-equip-actions"><button type="button" class="inv-equip-btn armor-btn" onclick="ST.ui.switchInventoryTab(\'limbs\')">四肢 · ' + esc(eqInfo.slot) + '</button></div>';
          } else if (eqInfo.kind === 'backpack') {
            cardTitle = '可装备背包：点击后装备到装备槽位的背包槽';
            actionHtml = '<div class="inv-equip-actions"><button type="button" class="inv-equip-btn armor-btn" onclick="ST.ui.equipBackpackFromInventory(\'' + escJsStr(it.name) + '\')">装备 · 背包</button></div>';
          } else if (window.KenshiMedical && window.KenshiMedical.MEDICAL_ITEMS && window.KenshiMedical.MEDICAL_ITEMS[it.name] && window.KenshiMedical.MEDICAL_ITEMS[it.name].kind === 'first-aid') {
              var medMeta = window.KenshiMedical.MEDICAL_ITEMS[it.name];
              var medState = varMgr.getState(), medRace = medState['角色信息'] && medState['角色信息']['种族'];
              var medLimbs = medRace === '骨人' ? [] : Object.keys(medState['身体部位状态'] || {}).filter(function(part){ var w = medState['身体部位状态'][part].wounds || {}; return Number(w.cut || 0) > Number(w.treated || 0); });
              cardTitle = '本地使用 '+it.name+'：质量'+medMeta.quality+'，每次点击=1秒包扎+1分钟游戏时间';
              actionHtml = '<div class="inv-equip-actions">' + (medRace === '骨人' ? '<small>骨人不能用血肉急救包</small>' : (medLimbs.length ? medLimbs.map(function(part){ return '<button type="button" class="inv-equip-btn" onclick="event.stopPropagation();ST.ui.useMedicalItem(\'' + escJsStr(it.name) + '\',\'' + part + '\')">使用 · '+part+'</button>'; }).join('') : '<small>没有未包扎切割伤</small>')) + '</div>';
            } else if (window.KenshiMedical && window.KenshiMedical.MEDICAL_ITEMS && window.KenshiMedical.MEDICAL_ITEMS[it.name] && window.KenshiMedical.MEDICAL_ITEMS[it.name].kind === 'splint') {
              var spMeta = window.KenshiMedical.MEDICAL_ITEMS[it.name];
              var spState = varMgr.getState(), spRace = spState['角色信息'] && spState['角色信息']['种族'];
              var spLimbs = spRace === '骨人' ? [] : Object.keys(spState['身体部位状态'] || {}).filter(function(part){ var w = spState['身体部位状态'][part].wounds || {}; var untreated = Number(w.cut || 0) - Number(w.treated || 0); return untreated > 0 && Number(w.splint || 0) < Math.min(untreated, 1 + spMeta.quality); });
              cardTitle = '本地使用 '+it.name+'：回复/固定上限为质量+1='+(1+spMeta.quality)+'，不恢复生命';
              actionHtml = '<div class="inv-equip-actions">' + (spRace === '骨人' ? '<small>骨人机械部位不使用夹板</small>' : (spLimbs.length ? spLimbs.map(function(part){ return '<button type="button" class="inv-equip-btn" onclick="event.stopPropagation();ST.ui.useMedicalItem(\'' + escJsStr(it.name) + '\',\'' + part + '\')">上夹板 · '+part+'</button>'; }).join('') : '<small>没有需要夹板的部位</small>')) + '</div>';
            } else if (window.KenshiMedical && window.KenshiMedical.MEDICAL_ITEMS && window.KenshiMedical.MEDICAL_ITEMS[it.name] && window.KenshiMedical.MEDICAL_ITEMS[it.name].kind === 'robotic') {
              var rbMeta = window.KenshiMedical.MEDICAL_ITEMS[it.name];
              var rbState = varMgr.getState();
              var rbLimbs = Object.keys(rbState['身体部位状态'] || {}).filter(function(part){ var w = rbState['身体部位状态'][part].wounds || {}; return window.KenshiMedical.isMechanicalPart(rbState, part) && Number(w.cut || 0) > 0; });
              cardTitle = '本地使用 '+it.name+'：质量上限'+rbMeta.quality+'，每点击1秒维修机械部位并消耗耐久';
              actionHtml = '<div class="inv-equip-actions">' + (rbLimbs.length ? rbLimbs.map(function(part){ return '<button type="button" class="inv-equip-btn" onclick="event.stopPropagation();ST.ui.useMedicalItem(\'' + escJsStr(it.name) + '\',\'' + part + '\')">维修 · '+part+'</button>'; }).join('') : '<small>没有机械切割损伤</small>') + '</div>';
            } else {
            cardAttrs = ' onclick="window.ST.ui.fillAction(\'检查或使用物品：' + escJsStr(it.name) + '\')"';
          }
          slotsHtml += '<div class="inv-slot' + (eqInfo.kind === 'misc' ? '' : ' equippable') + '" title="' + esc(cardTitle) + '"' + cardAttrs + '>' +
            '<div class="inv-name">' + esc(itemInfo && itemInfo.displayName ? itemInfo.displayName : it.name) + '</div>' +
            '<div class="inv-qty">×' + esc(it.qty) + '</div>' + actionHtml +
            weightLine + detailHtml +
          '</div>';
        } else {
          slotsHtml += '<div class="inv-slot empty"></div>';
        }
      }
      body = '<div class="panel-card">' +
          '<div class="panel-title"><span>行囊物品栏 (' + parsedInv.length + ' / 20 格)</span><span class="mono" style="font-size:0.74rem;color:var(--text-dim);">可装备物品点按钮 · 其他物品点卡片填入指令</span></div>' +
          '<div class="inventory-grid">' + slotsHtml + '</div>' +
        '</div>' +
        '<div class="panel-card">' +
          '<div class="panel-title"><span>废土图鉴速查（不占用 Prompt Token）</span></div>' +
          '<div class="codex-tabs">' +
            '<button class="codex-tab ' + (currentCodexTab === 'races' ? 'active' : '') + '" onclick="window.ST.ui.switchCodex(\'races\')">种族数据</button>' +
            '<button class="codex-tab ' + (currentCodexTab === 'weapons' ? 'active' : '') + '" onclick="window.ST.ui.switchCodex(\'weapons\')">武器与品质</button>' +
            '<button class="codex-tab ' + (currentCodexTab === 'medical' ? 'active' : '') + '" onclick="window.ST.ui.switchCodex(\'medical\')">医疗用品</button>' +
          '</div>' +
          '<div>' + renderCodexBody() + '</div>' +
        '</div>';
    }
    el.innerHTML = tabs + body;
  }

  // ==================== UI 渲染：江湖关系 ====================
  function renderSocial() {
    var el = document.getElementById('socialContent');
    var countEl = document.getElementById('socialCount');
    if (!el) return;
    var s = varMgr.getState();
    var rels = Array.isArray(s['人际关系']) ? s['人际关系'] : [];
    var repObj = s['任务与声望'] && s['任务与声望']['阵营声望'] ? s['任务与声望']['阵营声望'] : {};
    var quest = s['任务与声望'] ? s['任务与声望']['当前任务'] : '无进行中任务';

    if (countEl) countEl.textContent = rels.length + ' 名人物 · ' + Object.keys(repObj).length + ' 个阵营';

    var relHtml = rels.length ? (
      '<div class="social-grid">' +
      rels.map(function(r, realIndex) {
        var name = r['姓名'] || '未知';
        var type = r['关系类型'] || '陌生人';
        var val = Number(r['好感度']) || 0;
        var desc = r['描述'] || '';
        var col = val >= 50 ? 'var(--green)' : (val >= 0 ? 'var(--accent)' : 'var(--red)');
        var pct = Math.min(100, Math.max(0, (val + 100) / 2));
        var socRoles = window.KenshiNpcRoles;
        var socAnimal = window.KenshiCombatNpc ? window.KenshiCombatNpc.isAnimalRelation(r) : false;
        var socRole = !socAnimal && socRoles ? socRoles.getRole(r) : null;
        var profile = r['战斗档案'];
        if (profile && window.KenshiCombatNpc && typeof window.KenshiCombatNpc.upgradeProfile === 'function') { try { profile = window.KenshiCombatNpc.upgradeProfile(profile); } catch (e) {} }
        var npcGender = window.KenshiCombatNpc ? window.KenshiCombatNpc.inferRelationGender(r, profile && profile.race) : (r['性别'] || '未知');
        var profileHtml = profile && window.KenshiCombatNpc && window.KenshiCombatNpc.validate(profile).ok ? renderNpcBattleProfile(profile, false, r) : '';
        return (
          '<div class="social-card">' +
            '<div class="social-head"><span class="social-name">' + esc(name) + '</span><span class="social-type" style="color:' + col + ';border-color:' + col + ';">' + esc(type) + '</span></div>' +
            '<div class="social-desc">' + esc(desc) + '</div>' +
            '<div class="form-hint" style="margin-bottom:4px;">性别：' + esc(npcGender) + '</div>' +
            (!socAnimal ? '<div class="form-hint" style="margin-bottom:4px;">派系：' + esc(r['派系'] || '未知') + ' · 类型：' + esc(socRole ? socRole.label : '未分类') + (socRole && socRole.id ? '（' + esc(socRole.id) + '）' : '') + '</div>' : '') +
            profileHtml +
            (r['位置'] ? '<div class="form-hint" style="margin-bottom:4px;">位置：' + esc(r['位置']) + '</div>' : '') +
            '<div class="social-bar-bg"><div class="social-bar-fill" style="width:' + pct + '%;background:' + col + ';"></div></div>' +
            '<div class="social-val" style="color:' + col + ';">好感 ' + val + '</div>' +
          '</div>'
        );
      }).join('') +
      '</div>'
    ) : '<div style="color:var(--text-dim);padding:16px;text-align:center;">孤身一人……在废土中结交或得罪 NPC 后将自动记录于此。</div>';

    var facKeys = Object.keys(repObj);
    var facHtml = facKeys.length ? facKeys.map(function(fac) {
      var entry = repObj[fac];
      var val = (entry && typeof entry === 'object') ? Number(entry.value) : Number(entry);
      if (isNaN(val)) val = 0;
      var desc = (entry && typeof entry === 'object' && entry.desc) ? entry.desc : window.Kenshi_MVUEngine.getFactionDesc(val);
      var col = val >= 30 ? 'var(--green)' : (val >= -10 ? 'var(--text-secondary)' : 'var(--red)');
      return '<div class="info-row"><span class="k">' + esc(fac) + '</span><span class="v mono" style="color:' + col + ';">' + val + ' (' + esc(desc) + ')</span></div>';
    }).join('') : '<div class="form-hint">暂无阵营接触记录。</div>';

    el.innerHTML = (
      '<div class="panel-card">' +
        '<div class="panel-title"><span>当前任务目标</span></div>' +
        '<div style="font-size:0.94rem;color:var(--accent);">' + esc(quest || '无进行中任务') + '</div>' +
      '</div>' +
      '<div class="panel-card">' +
        '<div class="panel-title"><span>阵营声望</span></div>' +
        facHtml +
      '</div>' +
      '<div class="panel-card">' +
        '<div class="panel-title"><span>人际关系档案</span></div>' +
        relHtml +
      '</div>'
    );
  }

  // ==================== 标题页 / 角色创建 / 地图 ====================
  var creationState = { openingId: null, raceCategory: null, race: null, profileVisible: false };

  function getAllowedRacesForOpening(opening) {
    var rules = window.KENSHI_OPENING_RACE_RULES || {};
    var all = window.KENSHI_PLAYABLE_RACES || ['绿原之子'];
    if (opening && Array.isArray(rules[opening.id])) return rules[opening.id].slice();
    return all.slice();
  }

  function updateStartScreenState() {
    var btn = document.getElementById('startContinueBtn');
    var hint = document.getElementById('startContinueHint');
    var active = chatMgr.getActive();
    if (btn) btn.disabled = !active;
    if (hint) hint.textContent = active ? ('继续：' + active.title + ' · ' + active.messages.length + ' 楼') : '暂无存档，请选择「新的游戏」';
  }

  function showStartScreen() {
    var st = document.getElementById('startScreen');
    if (st) st.style.display = 'flex';
    var cs = document.getElementById('creationScreen');
    if (cs) cs.style.display = 'none';
    document.body.classList.add('pre-game');
    document.body.classList.remove('creating');
    updateStartScreenState();
  }

  function enterGame() {
    var st = document.getElementById('startScreen');
    if (st) st.style.display = 'none';
    var cs = document.getElementById('creationScreen');
    if (cs) cs.style.display = 'none';
    document.body.classList.remove('pre-game');
    document.body.classList.remove('creating');
    var shell = document.querySelector('.app-container');
    if (shell) shell.style.display = '';
    var bar = document.getElementById('aiChatBar');
    if (bar) bar.style.display = '';
    renderAll();
  }

  function normalizeMapPlace(value) {
    return String(value || '').replace(/[（(][^）)]*[）)]/g, '').replace(/[\s·•\-—–－_\/]/g, '').toLowerCase();
  }
  function isUnknownPlace(value) {
    var v = String(value || '').trim();
    return !v || v === '未知' || v === '--' || v === '暂无' || v === '无';
  }
  function npcLocationMatches(npcLoc, currentLoc) {
    if (isUnknownPlace(npcLoc) || isUnknownPlace(currentLoc)) return false;
    var a = normalizeMapPlace(npcLoc), b = normalizeMapPlace(currentLoc);
    if (!a || !b) return false;
    if (a === b || a.indexOf(b) !== -1 || b.indexOf(a) !== -1) return true;
    var parts = String(currentLoc).split(/\s*[-—–－·\/]\s*/).map(normalizeMapPlace).filter(function(p) { return p.length >= 2 && p !== '某处' && p !== '未知'; });
    return parts.some(function(p) { return a.indexOf(p) !== -1 || p.indexOf(a) !== -1; });
  }
  // v0.110: tower residents only count as "here" inside the tower on their own floor.
  // Returns null when the module is not loaded (keeps old behaviour in isolation tests).
  function towerResidentAccess(state, rel) {
    var TG = window.KenshiThievesGuild;
    if (!TG || typeof TG.residentAccess !== 'function') return null;
    try { return TG.residentAccess(state, rel); } catch (e) { return null; }
  }

  function renderNpcBattleProfile(profile, openByDefault, relation) {
    if (!profile) return '';
    var Npc = window.KenshiCombatNpc, D = window.KenshiCombatData;
    // Older/AI-authored profiles may lack skills added to the current schema. Fill them
    // with the same deterministic derivation as generated NPCs instead of rendering "—".
    if (Npc && typeof Npc.upgradeProfile === 'function') { try { profile = Npc.upgradeProfile(profile); } catch (e) {} }
    if (!Npc || !D || !Npc.validate(profile).ok) return '<div class="form-hint">该人物暂无可用的人形战斗档案。</div>';
    var w = D.getWeapon(profile.weapon);
    var attrs = ['力量', '敏捷', '韧性', '感知', '智力', '魅力'].map(function(k) { return '<span><i>' + k + '</i>' + esc(profile.attributes[k]) + '</span>'; }).join('');
    var skills = window.KenshiSkills ? window.KenshiSkills.GROUPS.filter(function(g) { return g.key !== '基础属性'; }).map(function(g) {
      var cells = g.skills.map(function(k) { var v = profile.skills[k]; return '<span title="旧存档或AI手写的残缺档案会缺项；显示时已按当前人形档案规则补齐。"><i>' + esc(k) + '</i>' + esc(Number.isFinite(Number(v)) ? v : '未记录') + '</span>'; }).join('');
      return '<div class="npc-profile-gear-title">' + esc(g.label) + '</div><div class="npc-attr-grid npc-skill-grid">' + cells + '</div>';
    }).join('') : '';
    var armorDetails = (profile.armors || []).map(function(name) {
      var a = D.getArmor(name); if (!a) return esc(name);
      var cov = Object.keys(a.coverage || {}).filter(function(k) { return a.coverage[k] > 0; }).map(function(k) { return k + Math.round(a.coverage[k] * 100) + '%'; }).join('、') || '无覆盖';
      return '<div class="npc-gear-row"><b>' + esc(zhArmor(a)) + '</b><span>' + esc(a.equipSlot || '装备槽未知') + ' · ' + esc(window.KenshiLocale ? window.KenshiLocale.armorKindLabel(a.kind) : a.kind) + ' · 割抗 ' + Math.round((a.resist.cut || 0) * 1000) / 10 + '% · 钝抗 ' + Math.round((a.resist.blunt || 0) * 1000) / 10 + '% · 覆盖 ' + esc(cov) + ' · ' + esc(a.weight) + 'kg</span></div>';
    }).join('') || '<div class="npc-gear-row">无</div>';
    var signing = function(v) { var n = Number(v) || 0; return (n >= 0 ? '+' : '') + n; };
    var healthNow = relation && Number.isFinite(Number(relation['健康'])) ? Number(relation['健康']) : 100;
    var hungerNow = relation && Number.isFinite(Number(relation['饱食'])) ? Number(relation['饱食']) : 250;
    var nutritionNow = window.KenshiNutrition ? window.KenshiNutrition.statusOf(hungerNow) : { label: hungerNow < 100 ? '严重营养不良' : (hungerNow < 200 ? '营养不良' : '正常'), malnourished: hungerNow < 200 };
    var vitalsSummary = relation ? '<span style="color:' + (healthNow <= 0 || nutritionNow.dead ? 'var(--red)' : (nutritionNow.malnourished ? 'var(--yellow)' : 'var(--green)')) + ';">健康 ' + esc(healthNow) + ' / 100 · 饱食 ' + esc(hungerNow) + ' / 250 · ' + esc(nutritionNow.label) + '</span> · ' : '';
    var profileOrigin = npcProfileOrigin(profile);
    var summary = vitalsSummary + '力量 ' + esc(profile.attributes['力量']) + ' · 敏捷 ' + esc(profile.attributes['敏捷']) + ' · 韧性 ' + esc(profile.attributes['韧性']) + ' · ' + esc(zhWeapon(w)) + ' <span class="npc-profile-source source-' + esc(profileOrigin.kind) + '" title="' + esc(profileOrigin.detail) + '">' + esc(profileOrigin.label) + '</span>';
    var detailKey = npcDetailKey(relation, profile);
    var openAttr = npcDetailsShouldOpen(relation, profile, openByDefault) ? ' open' : '';
    return '<div class="npc-profile-block"><div class="npc-profile-summary">' + summary + '</div><details class="npc-profile-details" data-npc-detail-key="' + esc(detailKey) + '" ontoggle="ST.ui.rememberNpcDetailState(this)"' + openAttr + '><summary>详细属性与武器装备</summary>' +
      '<div class="npc-profile-provenance">' + esc(profileOrigin.detail) + '</div>' +
      '<div class="npc-attr-grid">' + attrs + '</div>' +
      skills +
      '<div class="npc-profile-gear"><div class="npc-profile-gear-title">武器 <b>' + esc(zhWeapon(w)) + '</b> <small>' + esc(window.KenshiLocale ? window.KenshiLocale.manufacturerLabel(w.manufacturer) : w.manufacturer) + '</small></div>' +
      '<div class="npc-gear-stats">伤害基值 ' + esc(w.damage) + '（切割 ' + esc(w.cut) + ' / 钝击 ' + esc(w.blunt) + '） · 攻击加成 ' + signing(w.attackBonus) + ' · 防御加成 ' + signing(w.defenceBonus) + ' · 穿甲 ' + signing(w.armorPenetration) + '% · 需求力量 ' + esc(w.strengthRequired) + ' · 重量 ' + esc(w.weight) + 'kg</div>' +
      '<div class="npc-profile-gear-title">护甲</div>' + armorDetails + '</div></details></div>';
  }

  function renderTradeAdvisory(s) {
    var T = window.KenshiTradeCultures; if (!T) return '';
    var ctx = T.resolveContext(s);
    var head = '<div class="panel-title"><span>当地行情 · 贸易文化</span><span class="mvu-badge ok">只读提示 · 不结算</span></div>';
    if (!ctx.matchedPlace && !ctx.townName) {
      return '<div class="panel-card trade-advisory">' + head + '<div class="form-hint">当前位置文本无法识别为具体城镇，未自动猜测贸易文化；不套用价格倍率或违禁判断。</div><div class="form-hint">规则依据：' + esc(T.SOURCE.file.path) + '；缺失项不推断。</div></div>';
    }
    var townLine = '城镇：' + esc(ctx.townName || '未识别') + ' · 控制派系（世界快照）：' + esc(ctx.ownerFaction || '无记录');
    var blockers = ctx.warnings.length ? '<div class="trade-warning">' + ctx.warnings.map(esc).join('<br>') + '</div>' : '';
    var priceHead = ctx.townCulture
      ? '城镇价格文化：<b>' + esc(ctx.townCulture.label) + '</b>（城镇文化仅价格有效） · 派系规则文化：<b>' + esc(ctx.factionCulture ? ctx.factionCulture.label : '未列入已知文化') + '</b>'
      : (ctx.townCandidates.length > 1 ? '城镇价格文化：<b>归属不明</b> · 派系规则文化：<b>' + esc(ctx.factionCulture ? ctx.factionCulture.label : '未列入已知文化') + '</b>'
        : '城镇未单独指定文化 → 价格与规则文化：<b>' + esc(ctx.factionCulture ? ctx.factionCulture.label : '未列入已知文化') + '</b>');
    if (ctx.townCulture && ctx.townCulture === ctx.factionCulture) priceHead = '城镇与所属派系同为 <b>' + esc(ctx.townCulture.label) + '</b>：城镇只作用价格，违禁等按派系文化。';
    var priceEntries = T.effectivePrices(ctx), names = Object.keys(priceEntries);
    var priceHtml = '';
    if (names.length) {
      priceHtml = '<div class="trade-price-list">' + names.map(function(name) {
        var p = priceEntries[name], q = T.quote(ctx, name, s);
        return '<span class="trade-price-chip" title="' + esc(p.layer === 'town' ? '来自城镇价格文化：' + p.cultureLabel : '来自控制派系价格文化：' + p.cultureLabel) + '"><b>' + esc(name) + '</b><i>' + esc(p.multiplier) + '</i><small>' + esc(p.percent) + '%' + (q.adjustedValue !== null ? ' · 参考 ' + esc(q.baseValue) + '→' + esc(q.adjustedValue) + ' 开币' : '') + '</small></span>';
      }).join('') + '</div>';
      priceHtml += '<div class="form-hint">倍率只作用于上面列出的货品；参考算式＝基础价×百分比，示例基准来自价目资料，不是本城/本存档的成交价，不含城镇浮动、买卖折价、商人现金或折扣。</div>';
    } else if (ctx.townCandidates.length > 1) {
      priceHtml = '<div class="form-hint">价格倍率：<b>城镇归属不明，未套用候选城镇文化</b>；也没有可用的派系价格表。</div>';
    } else if (ctx.priceStatus === 'unknown' || (ctx.townCulture && ctx.townCulture.priceStatus === 'unknown') || (ctx.factionCulture && ctx.factionCulture.priceStatus === 'unknown')) {
      priceHtml = '<div class="form-hint">价格倍率：<b>资料未知</b>（未补全的条目不会自动当成原价或无特殊价格）。</div>';
    } else if (ctx.priceStatus === 'no-culture') {
      priceHtml = '<div class="form-hint">这个地点/派系未列入已知贸易文化表：无已知的贸易文化价格倍率。</div>';
    } else {
      priceHtml = '<div class="form-hint">价格倍率：<b>无已知条目</b>（' + esc(T.priceStatusText(ctx.priceStatus)) + '）。</div>';
    }
    var ch = T.contrabandHint(ctx), contraHtml = '';
    if (ch.status === 'unresolved') contraHtml = '<div class="form-hint">违禁品：无法确定控制派系。</div>';
    else if (ch.status === 'no-culture') contraHtml = '<div class="form-hint">违禁品：控制派系未列入已知贸易文化，无特殊违禁文化规则。</div>';
    else if (ch.status === 'unknown') contraHtml = '<div class="form-hint">违禁品：<b>资料未知</b>，不能据此断定合法或非法。</div>';
    else if (ch.items.length) contraHtml = '<div class="trade-contraband"><span class="trade-line-label">违禁品（仅派系文化）</span>' + ch.items.map(function(x) { return '<span class="trade-contra-chip">' + esc(x) + '</span>'; }).join('') + '<div class="form-hint">' + esc(T.contrabandStatusText(ch.status)) + '。普通城镇商人拒收这些货；资料注明小偷塔里的忍者商人例外，不要据此自动认定玩家被捕。</div></div>';
    else contraHtml = '<div class="form-hint">违禁品：' + esc(T.contrabandStatusText(ch.status)) + '。</div>';
    var knownBuildings = ctx.factionCulture && ctx.factionCulture.knownIllegalBuildings && ctx.factionCulture.knownIllegalBuildings.length
      ? '<div class="form-hint">已收录的非法建筑：' + esc(ctx.factionCulture.knownIllegalBuildings.join('、')) + '（仅资料，建筑系统未接入、不触发惩罚）。</div>' : '';
    return '<div class="panel-card trade-advisory">' + head + '<div class="trade-location-line">' + townLine + '</div>' + blockers +
      '<div class="trade-culture-line">' + priceHead + '</div>' + priceHtml + contraHtml + knownBuildings +
      '<div class="form-hint">本卡只读；实际买卖只在所在地可交易 NPC 的「交易」按钮中进行，由本地商户程序结算，不经过 AI。不可生成物品、非法建筑执行尚未接入；本卡不会直接扣开币、改物品栏或改存档。价格/违禁候选补充自 ' + esc(T.SOURCE.supplement.label) + '（' + esc(T.SOURCE.supplement.gameVersion) + ' 概览，可能不完整）；未知项不推断。</div></div>';
  }

  function renderTradeModal() {
    var modal = document.getElementById('stTradeModal'), titleEl = document.getElementById('stTradeTitle'), body = document.getElementById('stTradeDetail');
    if (!modal || !body || tradeOpenIndex === null) return;
    var M = window.KenshiMerchants;
    if (!M) { body.innerHTML = '<div class="form-hint">商人交易模块尚未加载。</div>'; return; }
    var view = M.tradeView(varMgr.getState(), tradeOpenIndex);
    if (!view.ok) { if (titleEl) titleEl.textContent = '交易'; body.innerHTML = '<div class="form-hint">' + esc(view.message || '无法打开交易。') + '</div>'; return; }
    if (titleEl) titleEl.textContent = '交易 · ' + view.name + '（' + view.typeLabel + '）';
    var ctx = view.context || {};
    var cultureBits = [];
    if (ctx.townCulture) cultureBits.push('城镇价格文化「' + ctx.townCulture.label + '」');
    if (ctx.factionCulture) cultureBits.push('派系规则文化「' + ctx.factionCulture.label + '」');
    if (!cultureBits.length) cultureBits.push('未收录贸易文化（价格按基础价×100%原型处理）');
    var cultureHtml = cultureBits.map(esc).join(' · ') + (ctx.warnings && ctx.warnings.length ? '<div class="trade-warning">' + ctx.warnings.map(esc).join('<br>') + '</div>' : '');
    var reasonText = { poor: '开币不足', full: '行囊已满（20种物品）', contraband: '违禁品：普通城镇商人拒收', stolen: '赃物：普通城镇商人拒收', 'no-cash': '商人开币不足', 'no-value': '没有本地估值', inventory: '行囊数量不足' };
    var stockRows = view.stock.map(function(row, ri) {
      var reason = reasonText[row.blockedReason] || '';
      return '<div class="trade-row">' +
        '<div class="trade-row-info"><b>' + esc(row.name) + '</b><small>库存 ' + esc(row.qty) + ' · 基准价 ' + esc(fmtItemNumber(row.baseValue)) + ' × ' + esc(row.percent) + '%' + (row.cultureListed ? '（当地贸易文化）' : '（未列/未知，原型按100%）') + '</small></div>' +
        '<div class="trade-row-price">' + esc(fmtItemNumber(row.price)) + ' <small>开币 / 件</small></div>' +
        '<input class="trade-qty-input" id="tradeBuyQty-' + ri + '" type="number" min="1" max="' + esc(row.qty) + '" value="1" aria-label="买入数量">' +
        '<button type="button" class="btn btn-outline btn-sm trade-action" ' + (!row.canBuy ? 'disabled title="' + esc(reason) + '"' : '') + ' onclick="ST.ui.tradeBuy(' + view.relationIndex + ',' + ri + ')">买入</button>' +
        '</div>';
    }).join('');
    if (!stockRows) stockRows = '<div class="form-hint">商人货架上已经卖空了。</div>';
    var sellRows = view.inventory.map(function(row, ii) {
      var reason = row.blockedReason === 'contraband' ? '违禁品，普通城镇商人拒收' : (reasonText[row.blockedReason] || '');
      var ratioLabel = row.saleClass === 'trade' ? '贸易品 · 全价' : (row.saleClass === 'gear' ? '装备 · 25%' : '普通物资 · 50%');
      var max = Math.max(1, Math.min(row.qty, row.maxAffordable || row.qty));
      return '<div class="trade-row">' +
        '<div class="trade-row-info"><b>' + esc(row.name) + '</b><small>持有 ' + esc(row.qty) + ' · ' + esc(ratioLabel) + ' · 基准价×' + esc(row.percent) + '%' + (row.stolen ? ' · <span class="trade-blocked">赃物标记</span>' : '') + (row.blocked ? ' · <span class="trade-blocked">' + esc(reason) + '</span>' : '') + '</small></div>' +
        '<div class="trade-row-price">' + (row.unitOffer === null ? '—' : esc(fmtItemNumber(row.unitOffer)) + ' <small>开币 / 件</small>') + '</div>' +
        '<input class="trade-qty-input" id="tradeSellQty-' + ii + '" type="number" min="1" max="' + esc(max) + '" value="1" aria-label="出售数量">' +
        '<button type="button" class="btn btn-outline btn-sm trade-action" ' + (!row.canSell ? 'disabled title="' + esc(reason || '现在无法收购') + '"' : '') + ' onclick="ST.ui.tradeSell(' + view.relationIndex + ',' + ii + ')">卖出</button>' +
        '</div>';
    }).join('');
    if (!sellRows) sellRows = '<div class="form-hint">行囊里没有可出售的物品。</div>';
    body.innerHTML = '<div class="trade-header-stats"><span>商人开币 <b>' + esc(fmtItemNumber(view.cash)) + '</b> c.</span><span>你的开币 <b>' + esc(fmtItemNumber(view.playerCats)) + '</b> c.</span><span>商店类型 <b>' + esc(view.typeLabel) + '</b></span></div>' +
      '<div class="form-hint trade-culture-strip">贸易文化：' + cultureHtml + '</div>' +
      '<div class="trade-columns"><div class="trade-section"><div class="trade-section-head"><b>商店库存 · 买入</b><small>现货</small></div>' + stockRows + '</div>' +
      '<div class="trade-section"><div class="trade-section-head"><b>你的行囊 · 卖出</b><small>' + (view.type === 'shinobi' ? '黑市收购：可收违禁品与赃物' : '普通商人：拒收违禁品与赃物') + '</small></div>' + sellRows + '</div></div>' +
      '<div class="form-hint trade-footnote">本地程序结算：买入价＝基准价值×当地已知贸易文化倍率；卖出倍率为贸易品100%、普通物资50%、武器/护甲/假肢/背包装备25%。未列出或资料未知的倍率在原型中按100%处理；普通商店的城镇±30%浮动、交易技能折扣与自动补货尚未实现（枢纽城黑市酒吧与蜂巢机器人商店24小时刷新、盗贼塔忍者商人每12小时补货并按基准价50%买卖，由各自模块处理）。带「赃物标记」的物品普通商人拒收，黑市/忍者商人收购后会清除标记。库存与初始开币按这名商人的身份确定性生成并写入其「交易档案」；每次成交立即写回存档，不经过AI。</div>';
  }

  async function commitMerchantTradeResult(result) {
    if (!result || !result.ok) { showToast((result && result.message) || '交易未能完成', 'err'); return result; }
    varMgr.setState(result.state, false);
    syncLastAssistantSnapshot(result.state);
    try { await chatMgr.saveSession(chatMgr.getActive()); }
    catch (err) { showToast('交易已结算，但写入存档失败：' + err.message, 'err'); renderAll(); if (tradeOpenIndex !== null) renderTradeModal(); return { ok: false, message: err.message, state: result.state }; }
    renderAll();
    if (tradeOpenIndex !== null) renderTradeModal();
    showToast(result.message, 'ok');
    return result;
  }

  function renderTownDynamicsPanel(state, facts) {
    var TD = window.KenshiTownDynamics;
    if (!TD || !facts || !facts.place) return '';
    var view = TD.summary(state);
    if (!view || !view.ok) return '';
    var bar = view.bar;
    var html = '<div class="panel-card town-dynamics-card"><div class="panel-title"><span>本地城镇动态 · 自动生成</span><span class="mvu-badge ok">本地原型 · 自动结算</span></div>';
    html += '<div class="battle-stat-line">城镇 <b>' + esc(view.townName) + '</b> · 控制派系 <b>' + esc(view.controlFaction) + '</b> · 酒馆小队 <b>' + esc(bar ? bar.members.length + ' 人' : '未生成') + '</b> · 店铺 <b>' + esc(view.merchants.length) + '</b> · 本地守卫 <b>' + esc(view.guards.length) + '</b> · 本地居民 <b>' + esc(view.residents.length) + '</b>' + (view.cannibalStronghold ? ' · 食人族据点 <b>' + esc(view.cannibalStronghold.members.length) + ' 人</b>' : '') + '</div>';
    if (view.cannibalStronghold) {
      html += '<div class="form-hint">食人族据点驻留成员（本地原型编制，资料未给逐城人数）：' + (view.cannibalStronghold.members.length ? view.cannibalStronghold.members.map(function(m) { return esc(m.name) + '（' + esc(m.roleLabel) + '）'; }).join('、') : '尚未生成') + '。</div>';
      var cannibalLandmarks = view.cannibalStronghold.landmarks || [];
      if (cannibalLandmarks.length) {
        html += '<div class="form-hint">百科资料地点：' + cannibalLandmarks.map(function(l) { return esc(l.name) + (l.items && l.items.length ? '（可找到：' + esc(l.items.join('、')) + '）' : ''); }).join('；') + '。仅作资料记录，不开放为可进入建筑，也未接入物品拾取或日志系统。</div>';
      }
      html += '<div class="form-hint">食人族之都为敌对派系据点：不生成酒保、杂货店主、守卫、居民与酒馆小队；驻留成员按本地原型编制生成（食人族大巫×1、食人族领袖×4、食人族×6、干瘦食人族×4，其中食人族大巫固定位于食人族之都）。食人族攻击所有遇到的人、绑架无意识的可食用角色、杀死俘虏并投入烹饪坑等行为与野外小队截至 v0.112 未接入。</div>';
    }
    if (view.isHiveVillage) {
      html += '<div class="form-hint">蜂巢族之村（v0.122）：不生成酒馆小队；驻留蜂巢族交易员×1（蜂巢族商店）、蜂巢机器商人×1（机器人商店）、工蜂 7~11 名与兵蜂 9 名（蜂巢族工厂，本地原型）。开放蜂巢族商店、机器人商店（义肢与骨人修理床）和蜂巢族工厂（可拿取库存）；蜂巢族住房×2 仅资料记录。</div>';
    }
    if (view.classification) {
      html += '<div class="form-hint">城镇分类：<b>' + esc(view.classification.label) + '</b>' + (view.classification.provisional ? '（按地图类型暂定映射）' : '') + ' · 城镇覆盖：<b>' + (view.coverageStatus === 'not-captured' ? '未采集' : esc(view.coverageStatus)) + '</b>（当前世界快照与城镇档案未收录逐城覆盖值）。</div>';
    }
    if (view.generated) {
      if (bar) {
        var barBind = bar.binding && bar.binding.type ? '（绑定' + esc(bar.binding.typeLabel) + '：' + esc(bar.binding.targetName) + ' · 每日刷新原型）' : '';
        html += '<div class="form-hint">酒馆小队「' + esc(bar.name) + '」' + barBind + '：' + bar.members.map(function(m) { return esc(m.name) + '（' + esc(m.roleLabel) + '）'; }).join('、') + '。</div>';
        html += '<div class="form-hint">队伍资金 <b>' + esc(bar.funds) + '</b> 开币（初始 ' + esc(bar.initialFunds) + '）· 已采购 ' + esc(bar.shoppingCount) + ' 次；当前小队成员共享资金，同一小队内用尽不补充。</div>';
        if (bar.purchases.length) html += '<div class="form-hint">最近采购：' + bar.purchases.map(function(p) { return esc(p['成员']) + ' → ' + esc(p['物品']) + '（' + esc(p['商人']) + '，' + esc(p['价格']) + '开币）'; }).join('；') + '。</div>';
      }
      if (view.thievesBar) {
        var thBind = view.thievesBar.binding && view.thievesBar.binding.type ? '（绑定' + esc(view.thievesBar.binding.typeLabel) + '：' + esc(view.thievesBar.binding.targetName) + ' · 每日刷新原型）' : '';
        html += '<div class="form-hint">小偷酒吧小队「' + esc(view.thievesBar.name) + '」' + thBind + '：' + view.thievesBar.members.map(function(m) { return esc(m.name) + '（' + esc(m.roleLabel) + '）'; }).join('、') + '。</div>';
      }
      if (view.residentSquads && view.residentSquads.length) {
        html += '<div class="form-hint">城镇居民小队（绑定建筑）：' + view.residentSquads.map(function(q) {
          var bindName = q.binding && q.binding.targetName ? q.binding.targetName : '未登记';
          var logical = q.binding && q.binding.building === null ? '（逻辑建筑）' : '';
          return esc(q.name) + ' → ' + esc(bindName) + logical + '：' + (q.members.length ? q.members.map(function(m) { return esc(m.name) + '（' + esc(m.roleLabel) + '）'; }).join('、') : '暂无成员');
        }).join('；') + '。</div>';
      }
      if (view.merchants.length) html += '<div class="form-hint">当前可交易店铺：' + view.merchants.map(function(m) { return esc(m.name) + '（' + esc(m.roleLabel) + '）'; }).join('、') + '。</div>';
      if (view.events.length) html += '<div class="form-hint">最近城镇动态：' + view.events.slice(-3).map(esc).join('；') + '。</div>';
    } else {
      html += '<div class="form-hint">' + (view.isCannibalPlace ? '尚未生成本地食人族据点驻留成员；进入该地点会自动生成。' : '尚未生成本地常驻居民、守卫、商铺和酒馆小队；进入城镇会自动生成。') + '</div>';
    }
    if (view.isUnitedCities) {
      if (view.claimables.length) {
        html += '<div class="form-hint">联合城悬赏：以下已制服的悬赏目标可直接移交。本地原型省略押送与笼舍流程；活捉全额、尸体半额，当前同伴不能移交。</div><div class="location-npc-actions">' +
          view.claimables.map(function(c) { return '<button type="button" class="location-act-btn" onclick="ST.ui.claimBounty(' + c.index + ')" title="本地城镇移交流程简化：目标须已昏迷或死亡；活捉全额、尸体半额">移交 ' + esc(c.name) + ' · +' + esc(c.payout) + ' 开币（' + (c.dead ? '尸体半额' : '活捉全额') + '）</button>'; }).join('') + '</div>';
      } else {
        html += '<div class="form-hint">联合城悬赏：当前没有已制服且尚未领取的有效悬赏目标。</div>';
      }
    } else {
      html += '<div class="form-hint">联合城悬赏只能在联合城控制的城镇移交（例如恒城、巴克镇等）；本地原型省略押送流程。</div>';
    }
    html += '<div class="location-npc-actions"><button type="button" class="location-act-btn" onclick="ST.ui.syncTown()" title="本地原型：重新生成当前城镇的酒馆小队，并让本地队伍按日周期采购一次；不推进游戏时间">推进本地酒馆动态</button></div>';
    html += '<div class="form-hint">本地自动生成仅覆盖主要城镇（地图 type=2，暂定分类）与枢纽城/叛军基地/中继站；次要前哨/巢穴默认不生成，需显式开启。城镇居民小队绑定建筑（v0.118 起 27 座主要城镇的店主按 Kenshi Wiki 建筑清单生成，每类商店 1 名店主并绑定该类第一间可进入建筑；无城镇档案的地点仍按酒保→酒吧、杂货店主→杂货店；守卫→城镇守备、居民→小型住宅；城镇守备/杂货店等逻辑建筑不可进入），酒吧小队绑定城镇整体、每日刷新一次（本地原型），离开城镇不会移除已生成小队；常驻居民/守卫不随机刷新。控制派系属于忍者小偷酒吧小队控制派系名单（死猫村、帝国平民、沙克王国、科技猎手、圣国、联合城；当前世界快照实际为沙克王国、联合城、圣国、科技猎手）的城镇会额外生成一支并存的「忍者小偷酒吧小队」（小偷/小偷销赃犯/忍者，绑定城镇整体、每日刷新）；进入盗贼塔时另生成塔内常驻 NPC，野外流浪刺客按区域每日 35% 概率本地原型触发。采购使用队伍共享资金并真实扣减本地商人库存；居民小队资金用尽后不补充，每日新生成的酒吧小队会获得新的初始资金（本地日刷新规则）。逐城镇覆盖数据未采集；原版小队规模乘数、全城逐户模拟、犯罪/押送流程未接入。食人族控制的食人族之都按敌对派系据点生成本地原型驻留成员（不生成酒保/杂货店/守卫/居民/酒馆小队，v0.112）；食人族之村、第一村庄、疑惧实验室等次要地点默认不自动生成（仅显式开启时按本地原型编制生成），食人族野外小队（食人族 6~25 人、干瘦食人族）与绑架/囚笼/烹饪坑行为未接入。</div></div>';
    return html;
  }

  /** Inner HTML for a Thieves' Guild tower (kind 'thieves-guild'). All rules come from
   *  KenshiThievesGuild; non-members only see membership info, never active bed/training/shop buttons.
   *  v0.108: floor navigation; only the current floor's furniture, residents and services are shown. */
  function renderThievesTowerBody(state) {
    var TG = window.KenshiThievesGuild, TM = window.KenshiMedical;
    if (!TG) return '<div class="form-hint">盗贼塔模块尚未加载。</div>';
    var html = '';
    var member = TG.isMember(state);
    var fee = TG.membershipFee();
    if (!member) {
      html += '<div class="form-hint">忍者小偷 · 盗贼塔：入会费 <b>' + esc(fee) + '</b> 开币，由塔内的小偷头头办理；不歧视种族、性别或技能。未与忍者小偷结盟时不能使用塔内的床与训练设施，也不能获取忍者商人与整形外科医生行会的服务。</div>';
    } else {
      var ms = TG.membershipOf(state) || {};
      html += '<div class="form-hint">你已是忍者小偷会员（入会时间 ' + esc(ms['入会时间'] || '未知') + '，已付 ' + esc(ms['已付'] === undefined ? fee : ms['已付']) + ' 开币）。会员权益：免费使用塔内床铺、暗杀人形模型、训练模型与锁匠训练盒，并可使用忍者商人与整形外科医生行会服务。</div>';
    }
    var fv = TG.floorView ? TG.floorView(state) : null;
    if (!fv || !fv.ok || !fv.current) {
      html += '<div class="form-hint">盗贼塔楼层：无法解析当前盗贼塔位置。</div>';
      return html;
    }
    var svc = TG.serviceFloors ? TG.serviceFloors() : { membership: 1, shop: 1, training: 2, bed: 3, campBed: 4, surgery: 2 };
    var cur = fv.current;
    var firstLevel = fv.floors.length ? fv.floors[0].level : cur.level;
    var lastLevel = fv.floors.length ? fv.floors[fv.floors.length - 1].level : cur.level;
    var floorBtns = fv.floors.map(function(f) {
      return '<button type="button" class="location-act-btn" ' + (f.isCurrent ? 'disabled title="当前楼层"' : 'onclick="ST.ui.thievesGuild(\'floor\',' + esc(f.level) + ')"') + '>' + esc(f.label) + (f.isCurrent ? '（当前）' : '') + '</button>';
    }).join('');
    if (cur.level > firstLevel) floorBtns += '<button type="button" class="location-act-btn" onclick="ST.ui.thievesGuild(\'floor\',\'down\')">下楼</button>';
    if (cur.level < lastLevel) floorBtns += '<button type="button" class="location-act-btn" onclick="ST.ui.thievesGuild(\'floor\',\'up\')">上楼</button>';
    html += '<div class="form-hint">当前楼层：<b>' + esc(cur.label) + '</b>（进入盗贼塔默认在第一层；上下楼为本地原型，不推进时间）。</div>' +
      '<div class="location-npc-actions">' + floorBtns + '</div>';
    var furnText = (cur.furniture || []).map(function(x) {
      return esc(x.name) + '×' + esc(x.count) + (x.countBasis === 'local-prototype' ? '（本地原型数量）' : '');
    }).join('、') || '无';
    html += '<div class="form-hint">' + esc(cur.label) + '设施：' + esc((cur.features || []).join('；') || '无') + '。家具：' + furnText + '。</div>';
    var floorResidents = (cur.residents || []).concat(cur.unassignedResidents || []);
    if (floorResidents.length) {
      html += '<div class="form-hint">本层驻塔人物（本地原型楼层/家具分配）：' + floorResidents.map(function(m) {
        return esc(m.name) + '（' + esc(m.roleLabel) + (m.spot ? ' · ' + esc(m.spot) : '') + '）';
      }).join('、') + '。</div>';
    } else {
      html += '<div class="form-hint">本层没有驻塔人物。</div>';
    }
    var bedsOnFloor = [];
    (cur.furniture || []).forEach(function(x) {
      if (x.kind === 'bed' && bedsOnFloor.indexOf('床') === -1) bedsOnFloor.push('床');
      if (x.kind === 'camp-bed' && bedsOnFloor.indexOf('露营床') === -1) bedsOnFloor.push('露营床');
    });
    var hasTraining = (cur.furniture || []).some(function(x) { return x.kind === 'training'; });
    if (!member) {
      if (cur.level === svc.membership) {
        html += '<div class="location-npc-actions"><button type="button" class="location-act-btn" onclick="ST.ui.thievesGuild(\'join\')">向小偷头头缴纳 ' + esc(fee) + ' 开币入会</button></div>';
      } else {
        html += '<div class="form-hint">入会由第一层入口的小偷头头办理；请先回到第一层。</div>';
      }
      if (cur.level === svc.surgery) {
        var svNon = TG.surgeryView ? TG.surgeryView(state) : null;
        if (svNon && svNon.surgeon) html += '<div class="form-hint">行会整形师：' + esc(svNon.surgeon.name) + ' 在' + esc(cur.label) + '训练区旁；未与忍者小偷结盟时不能获取服务。</div>';
      }
    } else {
      if (cur.level === svc.shop) {
        var shop = TG.shopView(state);
        if (!shop.ok) {
          html += '<div class="form-hint">忍者商人：' + esc(shop.message || '货架尚未就绪') + '</div>';
        } else {
          var pct = Math.round(shop.priceMultiplier * 100);
          html += '<div class="form-hint">忍者商人（买/卖均为基准价×' + pct + '%，收购赃物与违禁品，每 ' + esc(shop.restockHours) + ' 小时补货）：商人开币 <b>' + esc(shop.cash) + '</b> · 现货 ' + esc(shop.stock.length) + ' 种' + (shop.nextRestock !== null ? ' · 下次补货 ' + esc(TM ? TM.formatTimeMinutes(shop.nextRestock) : shop.nextRestock) : '') + '。</div>';
          html += '<div class="form-hint">购买现货：</div><div class="location-npc-actions">' + (shop.stock.length ? shop.stock.map(function(row) {
            var why = row.blockedReason === 'poor' ? '开币不足' : (row.blockedReason === 'full' ? '行囊已满（20种物品）' : '');
            return '<button type="button" class="location-act-btn" ' + (!row.canBuy ? 'disabled title="' + esc(why) + '"' : '') + ' onclick="ST.ui.thievesGuild(\'buy\',\'' + escJsStr(row.name) + '\')">买入 ' + esc(row.name) + ' · ' + esc(row.price) + ' 开币（库存' + esc(row.qty) + '）</button>';
          }).join('') : '<span class="form-hint">货架已卖空，等待补货。</span>') + '</div>';
          var offers = shop.offers.filter(function(o) { return o.unitPrice !== null; });
          html += '<div class="form-hint">向忍者商人出售（基准价×' + pct + '%）：</div><div class="location-npc-actions">' + (offers.length ? offers.map(function(o) {
            var tags = (o.stolen ? ' · 赃物×' + o.stolen : '') + (o.contraband ? ' · 违禁品' : '');
            var why = o.blockedReason === 'merchant-cash' ? '忍者商人开币不足' : '';
            return '<button type="button" class="location-act-btn" ' + (!o.canSell ? 'disabled title="' + esc(why) + '"' : '') + ' onclick="ST.ui.thievesGuild(\'sell\',\'' + escJsStr(o.name) + '\')">卖出 ' + esc(o.name) + ' · ' + esc(o.unitPrice) + ' 开币（持有' + esc(o.qty) + tags + '）</button>';
          }).join('') : '<span class="form-hint">行囊里没有可出售的物品。</span>') + '</div>';
          if (shop.restockDue) {
            html += '<div class="location-npc-actions"><button type="button" class="location-act-btn" onclick="ST.ui.thievesGuild(\'restock\')">忍者商人补货（已到补货时间）</button></div>';
          }
        }
      }
      if (hasTraining) {
        var facilities = TG.trainingOptions();
        html += '<div class="form-hint">训练设施（' + esc(cur.label) + '；本地简化规则：每次训练1小时并推进游戏时间，资料未提供原版训练速率）：</div><div class="location-npc-actions">' +
          facilities.map(function(f) {
            return '<button type="button" class="location-act-btn" title="本地简化训练：' + esc(f.skill) + '，每次' + esc(f.hours) + '小时，事件系数' + esc(f.coefficient) + '" onclick="ST.ui.thievesGuild(\'train\',\'' + escJsStr(f.id) + '\')">' + esc(f.name) + ' ×' + esc(f.count) + ' · 训练' + esc(f.skill) + '（1小时）</button>';
          }).join('') + '</div>';
      }
      if (bedsOnFloor.length) {
        var beds = TG.bedOptions().filter(function(b) { return bedsOnFloor.indexOf(b.type) !== -1; });
        html += '<div class="form-hint">塔内床位（' + esc(cur.label) + '；会员免费，不对外出租）：</div><div class="location-npc-actions">' +
          beds.map(function(b) {
            return '<button type="button" class="location-act-btn" onclick="ST.ui.thievesGuild(\'sleep\',\'' + escJsStr(b.type) + '\')">在' + esc(b.type) + '上睡1小时（免费×' + esc(b.multiplier) + '）</button>';
          }).join('') + '</div>';
      }
      if (cur.level === svc.surgery) {
        var sv = TG.surgeryView ? TG.surgeryView(state) : null;
        if (sv && sv.surgeon && sv.allied) {
          html += '<div class="form-hint">与' + esc(sv.surgeon.name) + '（行会整形师）对话：免费整形、改变性别与改名（改造范围：外貌与性别，另可改名；不改变种族、年龄与属性；本地原型不推进时间）。当前：姓名 ' + esc(sv.current.name || '未知') + ' · 性别 ' + esc(sv.current.gender || '未知') + ' · 外貌 ' + esc(sv.current.looks || '未填写') + '。</div>' +
            '<div class="location-npc-actions">' +
              '<label class="form-hint">新姓名 <input id="towerSurgeryName" class="form-input" type="text" maxlength="' + esc(TG.NAME_MAX || 24) + '" value="' + esc(sv.current.name) + '" style="width:140px;"></label>' +
              '<label class="form-hint">性别 <select id="towerSurgeryGender" class="form-select" style="width:auto;"><option value="男"' + (sv.current.gender === '女' ? '' : ' selected') + '>男</option><option value="女"' + (sv.current.gender === '女' ? ' selected' : '') + '>女</option></select></label>' +
              '<label class="form-hint">外貌 <input id="towerSurgeryLooks" class="form-input" type="text" maxlength="' + esc(TG.APPEARANCE_MAX || 200) + '" value="' + esc(sv.current.looks) + '" placeholder="例如：浅褐短发，左脸有一道旧疤" style="width:260px;"></label>' +
              '<button type="button" class="location-act-btn" onclick="ST.ui.thievesGuild(\'reshape\')">请行会整形师免费整形/改名</button>' +
            '</div>';
        } else {
          html += '<div class="form-hint">整形外科医生行会：塔内人物尚未生成；进入盗贼塔时由本地程序生成。</div>';
        }
      }
    }
    html += '<div class="form-hint">盗贼塔楼层资料：第一层桌凳（桌子×2、凳子×4，数量为本地原型）；第二层暗杀人形模型×1、训练模型×2、锁匠训练盒×2；第三层床×3；顶楼露营床×6（“许多露营床”的本地原型数量）。服务楼层（本地原型）：入会与忍者商人商店在第一层；训练设施与行会整形师在第二层；床在第三层；露营床在顶楼；不在对应楼层无法使用该层设施。驻塔人物楼层/家具分配为本地原型：小偷头头与忍者商人→第一层桌旁，行会整形师→第二层训练区旁，小偷→桌凳/床铺，忍者警卫→各层楼梯口。忍者商人的交易仍只走本面板的 50% 商店（塔内人物不走通用商人档案）；会员可在第二层与行会整形师（Guild Plastic Surgeon）对话，免费整形、改性别与改名（改造范围：外貌与性别，另可改名；本地原型不推进时间），不改种族、年龄与属性。</div>';
    return html;
  }

  /** v0.116: wiki town reference block (KenshiTownData). Reference only; local enterable
   *  buildings remain the profile-driven buttons above. */
  function townReferenceHtml(ref) {
    if (!ref || typeof ref !== 'object') return '';
    var meta = [];
    if (ref.englishName) meta.push(ref.englishName);
    if (ref.factionEnglish) meta.push(ref.factionEnglish);
    if (ref.region) meta.push('区域 ' + ref.region + (ref.regionEnglish ? '（' + ref.regionEnglish + '）' : ''));
    var list = Array.isArray(ref.buildings) ? ref.buildings.map(function(b) {
      var name = b && (b.name || b.nameEn) ? String(b.name || b.nameEn) : '';
      if (!name) return '';
      var count = Number(b.count) || 1;
      return count > 1 ? name + '×' + count : name;
    }).filter(Boolean) : [];
    return '<div class="form-hint">百科城镇资料（Kenshi Wiki）：' + esc(meta.join(' · ')) +
      (ref.description ? '<br>' + esc(ref.description) : '') +
      '<br>' + (list.length ? '百科建筑与商店：' + esc(list.join('、')) + '（服务型建筑已按本地规则适配为可进入建筑，其余仅资料记录）' : '百科建筑与商店：' + esc(ref.buildingsNote || '资料未列出商店或可进入建筑。')) +
      '</div>';
  }

  /** v0.118: find the generated town shopkeeper (by role category) of the current town. */
  function townMerchantInfoForRole(state, ctx, roleId) {
    if (!roleId) return null;
    var rels = state && Array.isArray(state['人际关系']) ? state['人际关系'] : [];
    var placeId = ctx && ctx.place && ctx.place.id;
    var townName = ctx && ctx.townName;
    for (var i = 0; i < rels.length; i++) {
      var r = rels[i], m = r && r['本地生成'];
      if (!r || !r['姓名'] || !m || typeof m !== 'object') continue;
      if (String(m['角色'] || r['类型'] || '') !== roleId) continue;
      if (placeId && m['城镇'] && m['城镇'] !== placeId) continue;
      if (!placeId && townName && String(r['位置'] || '').indexOf(townName) === -1) continue;
      var roleLabel = roleId;
      try {
        if (window.KenshiNpcRoles && window.KenshiNpcRoles.typeLabel) roleLabel = window.KenshiNpcRoles.typeLabel(roleId) || roleId;
      } catch (e) { roleLabel = roleId; }
      return { index: i, name: r['姓名'], roleLabel: roleLabel, bindingName: m['绑定对象名称'] || '' };
    }
    return null;
  }

  /** Building panel driven by the resolved town/faction profile. No town-specific names or
   *  bed prices are hard-coded here: buttons, bed services, alliance hints and shack data all
   *  come from KenshiTownProfiles, while KenshiHubServices performs the validated actions. */
  function renderTownBuildingPanel(state, ctx) {
    var TP = window.KenshiTownProfiles, HB = window.KenshiHubServices;
    if (!TP || !HB || !ctx) return '';
    var profile = ctx.profile || {};
    var buildings = Array.isArray(ctx.buildings) ? ctx.buildings : [];
    var scene = state && state['场景状态'] && typeof state['场景状态'] === 'object' ? state['场景状态'] : {};
    var roomName = scene['当前建筑'];
    var stay = scene['住宿'];
    var badge = esc(ctx.townLabel || '未知地点') + ' · ' + esc(ctx.factionLabel || '未知派系');
    if (!roomName) {
      var buttons = buildings.map(function(b) {
        return '<button type="button" class="location-act-btn" title="' + esc(b.description || b.name) + '" onclick="ST.ui.hubService(\'enter\',\'' + escJsStr(b.name) + '\')">进入' + esc(b.name) + '</button>';
      }).join('');
      return '<div class="panel-card"><div class="panel-title"><span>当前城市建筑</span><span class="mvu-badge">' + badge + '</span></div>' +
        '<div class="location-npc-actions">' + (buttons || '<span class="form-hint">该地点没有开放的本地建筑。</span>') + '</div>' +
        '<div class="form-hint">' + esc(profile.notes || '建筑与服务按当前城镇与派系资料解析。') + '</div>' +
        townReferenceHtml(ctx.townReference) + '</div>';
    }
    var roomDef = null;
    for (var bIdx = 0; bIdx < buildings.length; bIdx++) {
      if (buildings[bIdx] && buildings[bIdx].name === roomName) { roomDef = buildings[bIdx]; break; }
    }
    if (!roomDef) roomDef = TP.buildingByName(roomName);
    var kind = roomDef ? roomDef.kind : '';
    var services = profile.services || {};
    var body = '';
    if (kind === 'bar') {
      var bar = services.bar || {};
      var beds = Array.isArray(bar.beds) ? bar.beds : [];
      var barKeeper = townMerchantInfoForRole(state, ctx, roomDef.roleId || 'bartender');
      if (barKeeper) {
        var barBindingNote = barKeeper.bindingName && barKeeper.bindingName !== roomName
          ? '；绑定在「' + esc(barKeeper.bindingName) + '」，进入同类酒吧都可找这位店主交易' : '';
        body += '<div class="form-hint">酒吧店主：' + esc(barKeeper.name) + '（' + esc(barKeeper.roleLabel) + '；本地原型每城 1 名酒保' + barBindingNote + '）。</div>' +
          '<div class="location-npc-actions"><button type="button" class="location-act-btn" onclick="ST.ui.openTrade(' + barKeeper.index + ')">与酒吧店主交易（' + esc(barKeeper.name) + '）</button></div>';
      } else {
        body += '<div class="form-hint">尚未生成酒吧店主；进入城镇后会自动生成。</div>';
      }
      if (beds.length) {
        body += '<div class="form-hint">租床（扣开币）：</div><div class="location-npc-actions">' +
          beds.map(function(b) {
            return '<button type="button" class="location-act-btn" onclick="ST.ui.hubService(\'rent\',\'' + escJsStr(b.type) + '\')">租' + esc(b.type) + ' ' + esc(b.price) + '/天×' + esc(b.multiplier) + '</button>';
          }).join('') + '</div>';
      } else {
        body += '<div class="form-hint">当前城镇资料没有配置可租用床位。</div>';
      }
      if (bar.freeBedAlliance && bar.freeBedAlliance.faction) {
        body += '<div class="form-hint">与酒吧所属' + esc(bar.freeBedAlliance.faction) + '结盟（声望≥' + esc(bar.freeBedAlliance.reputation) + '）时床位免费，程序会自动免单。</div>';
      }
      if (stay) {
        body += '<div class="form-hint">已租：' + esc(stay['类型']) + ' · 恢复倍率×' + esc(stay['倍率']) + ' · 到期：' + esc(window.KenshiMedical.formatTimeMinutes(stay['租到'])) + (stay['免费'] ? ' · 免费' : '') + '</div>' +
          '<div class="location-npc-actions"><button type="button" class="location-act-btn" onclick="ST.ui.hubService(\'sleep\')">睡觉1小时</button></div>';
      } else {
        body += '<div class="form-hint">尚未租用床位。</div>';
      }
    } else if (kind === 'shack') {
      var shack = services.shack || {};
      var multiplier = Number(shack.freeBedMultiplier) > 0 ? Number(shack.freeBedMultiplier) : 8;
      body += '<div class="form-hint">' + esc(ctx.townLabel || '当地') + '这间小棚屋里的普通床可免费使用，恢复倍率×' + esc(multiplier) + '：</div>' +
        '<div class="location-npc-actions"><button type="button" class="location-act-btn" onclick="ST.ui.hubService(\'shackSleep\')">睡棚屋床1小时（免费×' + esc(multiplier) + '）</button></div>';
    } else if (kind === 'shop') {
      var shopKeeper = townMerchantInfoForRole(state, ctx, roomDef.roleId);
      body += '<div class="form-hint">' + esc(roomDef.description || '本地服务型商店。') + '</div>';
      if (shopKeeper) {
        var otherBinding = shopKeeper.bindingName && shopKeeper.bindingName !== roomName
          ? '；本地原型每类店主 1 名，绑定在「' + esc(shopKeeper.bindingName) + '」，进入同类任一店铺都可找这位店主交易' : '';
        body += '<div class="form-hint">店主：' + esc(shopKeeper.name) + '（' + esc(shopKeeper.roleLabel) + otherBinding + '）。</div>' +
          '<div class="location-npc-actions"><button type="button" class="location-act-btn" onclick="ST.ui.openTrade(' + shopKeeper.index + ')">与' + esc(shopKeeper.name) + '交易</button></div>';
      } else {
        body += '<div class="form-hint">尚未生成该店店主；进入城镇后会自动生成（本地原型：每类店主 1 名）。</div>';
      }
      // v0.122: non-bar buildings can expose rentable beds through services.bedRooms.
      var shopBedService = services.bedRooms && services.bedRooms[roomDef.baseId || roomDef.id];
      if (shopBedService && Array.isArray(shopBedService.beds) && shopBedService.beds.length) {
        body += '<div class="form-hint">租床（扣开币）：</div><div class="location-npc-actions">' +
          shopBedService.beds.map(function(b) {
            return '<button type="button" class="location-act-btn" onclick="ST.ui.hubService(\'rent\',\'' + escJsStr(b.type) + '\')">租' + esc(b.type) + ' ' + esc(b.price) + '/天×' + esc(b.multiplier) + '</button>';
          }).join('') + '</div>';
        if (shopBedService.freeBedAlliance && shopBedService.freeBedAlliance.faction) {
          body += '<div class="form-hint">与' + esc(shopBedService.freeBedAlliance.faction) + '结盟（声望≥' + esc(shopBedService.freeBedAlliance.reputation) + '，本地原型门槛）时床位免费，程序会自动免单。</div>';
        }
        if (stay) {
          body += '<div class="form-hint">已租：' + esc(stay['类型']) + ' · 恢复倍率×' + esc(stay['倍率']) + ' · 到期：' + esc(window.KenshiMedical.formatTimeMinutes(stay['租到'])) + (stay['免费'] ? ' · 免费' : '') + '</div>' +
            '<div class="location-npc-actions"><button type="button" class="location-act-btn" onclick="ST.ui.hubService(\'sleep\')">睡觉1小时</button></div>';
        }
      }
    } else if (kind === 'factory') {
      var HiveTD = window.KenshiTownDynamics;
      var factoryView = HiveTD && typeof HiveTD.hiveFactoryView === 'function' ? HiveTD.hiveFactoryView(state) : null;
      body += '<div class="form-hint">' + esc(roomDef.description || '本地工厂。') + '</div>';
      if (factoryView && factoryView.ok) {
        body += '<div class="form-hint">驻留：工蜂 ' + esc(factoryView.workerCount) + ' 名、兵蜂 ' + esc(factoryView.soldierCount) + ' 名。库存 ' + esc(factoryView.total) + ' 件（基数 ' + esc(factoryView.baseCount) + '，±20%；每 ' + esc(factoryView.refreshHours) + ' 小时刷新；公共库存可直接拿取）。</div>';
        if (factoryView.ruleNote) body += '<div class="form-hint">' + esc(factoryView.ruleNote) + '</div>';
        if (factoryView.stock.length) {
          body += '<div class="form-hint">工厂库存（点击拿取 1 件）：</div><div class="location-npc-actions">' +
            factoryView.stock.map(function(it) {
              return '<button type="button" class="location-act-btn" onclick="ST.ui.hubService(\'takeFactory\',\'' + escJsStr(it.name) + '\')">拿取 ' + esc(it.name) + '（' + esc(it.qty) + '）</button>';
            }).join('') + '</div>';
        } else {
          body += '<div class="form-hint">工厂库存已空。</div>';
        }
        if (factoryView.armors && factoryView.armors.length) body += '<div class="form-hint">资料护甲清单：' + esc(factoryView.armors.join('、')) + '。' + esc(factoryView.armorNote || '') + '</div>';
      } else {
        body += '<div class="form-hint">尚未生成蜂巢族工厂库存；进入蜂巢族之村后会自动生成。</div>';
      }
    } else if (kind === 'thieves-guild') {
      body += renderThievesTowerBody(state);
    }
    return '<div class="panel-card"><div class="panel-title"><span>建筑 · ' + esc(roomName) + '</span><span class="mvu-badge">' + badge + '</span></div>' +
      '<div class="location-npc-actions"><button type="button" class="location-act-btn" onclick="ST.ui.hubService(\'leave\')">离开建筑</button></div>' + body + '</div>';
  }

  function renderLocation() {
    var el = document.getElementById('locationContent');
    if (!el) return;
    if (['people', 'environment'].indexOf(locationSubView) === -1) locationSubView = 'people';
    var showingEnvironment = locationSubView === 'environment';
    var peopleTabBtn = document.getElementById('locationTabPeople');
    var envTabBtn = document.getElementById('locationTabEnvironment');
    if (peopleTabBtn) { peopleTabBtn.classList.toggle('active', !showingEnvironment); peopleTabBtn.setAttribute('aria-selected', String(!showingEnvironment)); }
    if (envTabBtn) { envTabBtn.classList.toggle('active', showingEnvironment); envTabBtn.setAttribute('aria-selected', String(showingEnvironment)); }
    var modeMeta = document.getElementById('locationModeMeta');
    if (modeMeta) modeMeta.textContent = showingEnvironment ? '当地环境、天气、地形与可尝试的环境行动' : '当前所在地的人物、敌人、动物与互动';
    var s = varMgr.getState() || {};
    var info = s['角色信息'] || {};
    var current = info['位置'] || '未知';
    var allRelations = Array.isArray(s['人际关系']) ? s['人际关系'] : [];
    var relations = allRelations.filter(function(r) { return r && typeof r === 'object'; });
    var located = relations.filter(function(r) { return !isUnknownPlace(r['位置'] || r['location']); });
    var here = located.filter(function(r) {
      if (!npcLocationMatches(r['位置'] || r['location'], current)) return false;
      var ta = towerResidentAccess(s, r);
      return !ta || ta.ok;
    });
    var elsewhere = located.filter(function(r) { return here.indexOf(r) === -1; });
    var unknown = relations.length - located.length;
    var settingLine = (info['天气'] || '未知') + ' · ' + (info['时间'] || '--');
    var W = window.KenshiWorldData;
    var facts = W ? W.sceneFacts(current) : null;

    function npcCard(r) {
      var name = String(r['姓名'] || '未知人物');
      var type = r['关系类型'] || '陌生人';
      var val = Number(r['好感度']);
      if (!Number.isFinite(val)) val = 0;
      var color = val >= 50 ? 'var(--green)' : (val >= 0 ? 'var(--accent)' : 'var(--red)');
      var desc = r['描述'] || '暂无更多记录';
      var looks = r['外貌'] || '';
      var thought = r['想法'] || '';
      var realIndex = allRelations.indexOf(r);
      var Npc = window.KenshiCombatNpc;
      var isAnimal = !!(Npc && Npc.isAnimalRelation(r));
      var hostileAnimal = !!(isAnimal && Npc && Npc.isHostileAnimalRelation && Npc.isHostileAnimalRelation(r));
      var RoleApi = window.KenshiNpcRoles;
      var npcRole = !isAnimal && RoleApi ? RoleApi.getRole(r) : null;
      var npcFaction = r['派系'] || '未知';
      var npcTypeLabel = npcRole ? npcRole.label : '未分类';
      var merchantInfo = !isAnimal && window.KenshiMerchants ? window.KenshiMerchants.identifyMerchant(r) : null;
      var isTempEncounter = !!r['临时遭遇'];
      var localGenerated = !!(r['本地生成'] && typeof r['本地生成'] === 'object');
      var towerAccess = towerResidentAccess(s, r);
      var towerResident = !!(towerAccess && towerAccess.resident);
      var towerResidentLabel = '';
      if (towerResident) {
        var towerSpot = towerAccess.spot || '';
        if (towerSpot && towerAccess.floorLabel && towerSpot.indexOf(towerAccess.floorLabel) === 0) towerResidentLabel = towerSpot;
        else {
          var towerBits = [];
          if (towerAccess.floorLabel) towerBits.push(towerAccess.floorLabel);
          if (towerAccess.furnitureName && towerAccess.furnitureName !== towerSpot) towerBits.push(towerAccess.furnitureName);
          if (towerSpot) towerBits.push(towerSpot);
          towerResidentLabel = towerBits.join(' · ');
        }
        if (towerAccess.placementLocalPrototype) towerResidentLabel += '（本地原型）';
      }
      var bounty = r['悬赏'] && typeof r['悬赏'] === 'object' ? r['悬赏'] : null;
      var bountyText = '';
      if (bounty) {
        var wantedList = Array.isArray(bounty['通缉派系']) && bounty['通缉派系'].length ? ' · 通缉派系：' + bounty['通缉派系'].join('、') : '';
        if (bounty['状态'] === 'active') bountyText = esc(String(bounty['派系'] || '联合城')) + ' ' + esc(bounty['金额'] || 0) + ' 开币（有效；活捉全额 / 尸体半额）' + esc(wantedList);
        else if (bounty['状态'] === 'claimed') bountyText = '已领取 ' + esc(bounty['领取金额'] || 0) + ' 开币（' + esc(bounty['领取方式'] || '已移交') + '）';
        else bountyText = esc(bounty['状态'] || '未知状态');
      }
      var profile = r['战斗档案'];
      if (profile && Npc && typeof Npc.upgradeProfile === 'function') { try { profile = Npc.upgradeProfile(profile); } catch (e) {} }
      if ((!profile || (Npc && !Npc.validate(profile).ok)) && Npc && !isAnimal) {
        try { profile = Npc.profileFromRelation(r, { relationIndex: realIndex, playerRace: info['种族'] }); } catch (e) { profile = null; }
      }
      var npcGender = Npc ? Npc.inferRelationGender(r, profile && profile.race) : (r['性别'] || '未知');
      var profileHtml = profile ? renderNpcBattleProfile(profile, false, r) : (isAnimal ? '<div class="form-hint npc-animal-note">野兽 / 动物遭遇：不写入人形战斗档案，偷窃/暗杀不适用。' + (hostileAnimal ? '敌对野兽可点「攻击」直接进入本地动物遭遇战（世界书物种属性·本地简化徒手规则）。' : '非敌对动物仅可观察。') + '</div>' : '');
      var animalVitalsHtml = '';
      if (isAnimal) {
        var animalHealth = Number.isFinite(Number(r['健康'])) ? Number(r['健康']) : 100;
        var animalHunger = Number.isFinite(Number(r['饱食'])) ? Number(r['饱食']) : 250;
        var animalNutrition = window.KenshiNutrition ? window.KenshiNutrition.statusOf(animalHunger).label : (animalHunger < 100 ? '严重营养不良' : (animalHunger < 200 ? '营养不良' : '正常'));
        animalVitalsHtml = '<div class="map-npc-detail"><span>健康 / 饱食</span>健康 ' + esc(animalHealth) + ' / 100 · 饱食 ' + esc(animalHunger) + ' / 250 · ' + esc(animalNutrition) + '</div>';
      }
      var Thief = window.KenshiThievery;
      var interaction = r['潜行交互'] && typeof r['潜行交互'] === 'object' ? r['潜行交互'] : {};
      var stealthStatus = interaction['状态'] || '正常';
      var statusHtml = stealthStatus === '昏迷'
        ? '<div class="map-npc-detail"><span>潜行状态</span>昏迷（约剩余 ' + esc(Math.max(0, Math.round(Number(interaction['昏迷剩余分钟']) || 0))) + ' 分钟）</div>'
        : (stealthStatus === '警觉' ? '<div class="map-npc-detail"><span>潜行状态</span>警觉（偷窃/暗杀成功率已受影响）</div>' : '');
      var stealText = '偷窃', stealTitle = '', stealDisabled = false, assassinateText = '暗杀', assassinateTitle = '', assassinateDisabled = false;
      if (Thief && profile) {
        var stealInfo = Thief.pickpocketChance(s, profile, r);
        stealTitle = 'title="潜行 ' + Math.round(stealInfo.stealth.chance * 100) + '% × 偷窃 ' + Math.round(stealInfo.thievery.chance * 100) + '% = 总成功率 ' + Math.round(stealInfo.chance * 100) + '%（有效潜行 ' + stealInfo.stealth.effectiveStealth + '，有效偷窃 ' + stealInfo.thievery.effectiveThievery + '，目标感知 ' + stealInfo.stealth.targetPerception + '）"';
        stealText = '偷窃 ' + Math.round(stealInfo.chance * 100) + '%';
        if (!Thief.availableStealItems(profile).length) { stealText = '无可偷物品'; stealDisabled = true; }
        var assassinateInfo = Thief.assassinationChance(s, profile, r);
        assassinateTitle = 'title="有效暗杀 ' + assassinateInfo.skill + ' − 目标防御 ' + assassinateInfo.targetDefense + ' = ' + assassinateInfo.delta + ' → 成功率 ' + Math.round(assassinateInfo.chance * 100) + '%"';
        assassinateText = '暗杀 ' + Math.round(assassinateInfo.chance * 100) + '%';
        if (stealthStatus === '昏迷') { assassinateText = '昏迷中'; assassinateDisabled = true; }
      }
      var tradeDisabled = merchantInfo && (Number(r['健康']) <= 0 || stealthStatus === '昏迷');
      var tradeButton = merchantInfo ? '<button type="button" class="location-act-btn trade-btn"' + (tradeDisabled ? ' disabled title="对方已昏迷或死亡，暂时无法交易"' : ' title="打开本地商店：由程序校验库存、现金与贸易文化，不经 AI"') + ' onclick="ST.ui.openTrade(' + realIndex + ')">交易 · ' + esc(merchantInfo.label) + '</button>' : '';
      var interactButtons = '<div class="location-npc-actions">' + tradeButton +
        '<button type="button" class="location-act-btn" onclick="ST.ui.locationNpcAction(' + realIndex + ', \'talk\')">交谈</button>' +
        '<button type="button" class="location-act-btn" onclick="ST.ui.locationNpcAction(' + realIndex + ', \'observe\')">观察</button>' +
        '<button type="button" class="location-act-btn" onclick="ST.ui.locationNpcAction(' + realIndex + ', \'ask\')">询问去向</button>' +
        '<button type="button" class="location-act-btn attack" onclick="ST.ui.attackLocationNpc(' + realIndex + ')">攻击</button>' +
        '<button type="button" class="location-act-btn" ' + stealTitle + (stealDisabled ? ' disabled' : '') + ' onclick="ST.ui.locationNpcAction(' + realIndex + ', \'steal\')">' + esc(stealText) + '</button>' +
        '<button type="button" class="location-act-btn" ' + assassinateTitle + (assassinateDisabled ? ' disabled' : '') + ' onclick="ST.ui.locationNpcAction(' + realIndex + ', \'assassinate\')">' + esc(assassinateText) + '</button>' +
      '</div>';
      if (isAnimal) {
        interactButtons = '<div class="location-npc-actions">' +
          (hostileAnimal ? '<button type="button" class="location-act-btn attack" title="直接进入本地动物遭遇战：世界书物种属性/肢体生命 + 本地天生武器公式；不写入人形战斗档案" onclick="ST.ui.attackLocationNpc(' + realIndex + ')">攻击</button>' : '') +
          '<button type="button" class="location-act-btn" onclick="ST.ui.locationNpcAction(' + realIndex + ', \'observe\')">观察</button>' +
        '</div>';
      }
      return '<div class="map-npc-card">' +
        '<div class="map-npc-avatar">' + esc(name.slice(0, 1)) + '</div>' +
        '<div class="map-npc-main">' +
          '<div class="map-npc-head"><span class="map-npc-name">' + esc(name) + '</span>' +
            '<span class="social-type" style="color:' + color + ';border-color:' + color + ';">' + esc(type) + '</span>' +
            (isTempEncounter ? '<span class="encounter-badge">临时遭遇</span>' : '') +
            (localGenerated ? '<span class="encounter-badge">本地生成</span>' : '') +
            (merchantInfo ? '<span class="encounter-badge merchant-badge">' + esc(merchantInfo.label) + ' · 可交易</span>' : '') +
            '<span class="map-npc-affinity" style="color:' + color + ';">好感 ' + val + '</span></div>' +
          '<div class="map-npc-desc">' + esc(desc) + '</div>' +
          (!isAnimal ? '<div class="map-npc-detail"><span>派系</span>' + esc(npcFaction) + '</div><div class="map-npc-detail"><span>类型</span>' + esc(npcTypeLabel) + '</div>' : '') +
          (towerResident ? '<div class="map-npc-detail"><span>楼层 / 家具</span>' + esc(towerResidentLabel) + '</div>' : '') +
          (bountyText ? '<div class="map-npc-detail"><span>悬赏</span>' + bountyText + '</div>' : '') +
          '<div class="map-npc-detail"><span>性别</span>' + esc(npcGender) + '</div>' +
          (looks ? '<div class="map-npc-detail"><span>外貌</span>' + esc(looks) + '</div>' : '') +
          (thought ? '<div class="map-npc-detail"><span>此刻所想</span>' + esc(thought) + '</div>' : '') +
          animalVitalsHtml +
          statusHtml +
          profileHtml +
          interactButtons +
        '</div></div>';
    }

    var hereHtml = here.length
      ? here.map(npcCard).join('')
      : '<div class="map-empty">当前位置暂无已记录的 NPC、敌人或动物。<br><span>与人物互动或遭遇敌人/野兽后，AI 会把姓名、关系、描述、位置等写入「人际关系」；临时遭遇会带「临时遭遇」标记，位置与当前地点匹配时自动出现在这里。</span></div>';
    var elsewhereHtml = elsewhere.length
      ? elsewhere.map(function(r) {
          var ta = towerResidentAccess(s, r);
          var locText = esc(r['位置'] || '位置未知') + (ta && ta.resident && ta.floorLabel ? ' · ' + esc(ta.floorLabel) : '');
          return '<div class="map-trace-row"><span class="map-trace-name">' + esc(r['姓名'] || '未知人物') + '</span><span class="map-trace-loc">' + locText + '</span><span class="map-trace-type">' + esc(r['关系类型'] || '') + '</span></div>';
        }).join('')
      : '<div class="form-hint">没有其他已记录位置的人物。</div>';

    var localInfo = '';
    if (W && facts && (facts.region || facts.place)) {
      var rg = facts.region, pl = facts.place;
      var factions = facts.factions || [];
      var factionHtml = factions.length ? factions.slice(0, 9).map(function(f) { return '<span class="location-faction-chip">' + esc(f.zh || f.en) + (f.roam ? ' · 流动' : '') + '</span>'; }).join('') + (factions.length > 9 ? '<span class="location-more">等 ' + factions.length + ' 个势力</span>' : '') : '<span class="location-more">暂无该区域的派系记录</span>';
      var animals = rg && rg.animals && rg.animals.length ? '<div class="location-world-line"><span>常见生物</span>' + rg.animals.map(function(a) { return '<i>' + esc(a) + '</i>'; }).join('') + '</div>' : '';
      var near = (facts.nearby || []).map(function(n) {
        return '<button type="button" class="location-near-btn" onclick="ST.ui.worldTravel(\'' + escJsStr(n.place.name.zh) + '\')"><b>' + esc(n.place.name.zh) + '</b><small>' + esc(W.categoryOfType(n.place.type).label) + (n.direction ? ' · ' + esc(n.direction) + ' · 坐标距离 ' + esc(n.distance) + (function(){ if(!window.KenshiTravel||!n.place)return '';var te=window.KenshiTravel.estimate(s,n.place);return ' · 约'+esc(te.meters)+'米 · 按当前奔跑'+esc(te.runSkill)+'：'+esc(te.runUnitsPerSec)+'单位/秒（'+esc(te.metersPerSec)+'米/秒）· 直线约'+esc(te.gameMinutes)+'游戏分钟';})() :'') + '</small></button>';
      }).join('');
      localInfo = '<div class="panel-card location-world-card">' +
        '<div class="panel-title"><span>当地情报 · 在线地图数据</span><span class="mvu-badge ok">' + esc(W.SOURCE.gameVersion ? '地图快照 ' + W.SOURCE.gameVersion : '只读快照') + '</span></div>' +
        '<div class="location-world-name">' + (rg ? esc(rg.name.zh) + ' <small>' + esc(rg.name.en) + '</small>' : '区域未识别') + (pl ? ' <span>· ' + esc(pl.name.zh) + '</span>' : '') + '</div>' +
        (rg && rg.bio ? '<p class="location-world-bio">' + esc(rg.bio) + '</p>' : '<p class="location-world-bio">当前地点是自由文本，未能精确匹配到地图地点；下面的派系与邻近地点可能为空。</p>') +
        '<div class="location-world-line"><span>地区派系</span><div class="location-factions">' + factionHtml + '</div></div>' + animals +
        (near ? '<div class="location-world-line"><span>邻近地点 <em>直线方位 / 距离 · 不代表实际路程</em></span><div class="location-near-list">' + near + '</div></div>' : '') +
        '<div class="form-hint">这些数据来自公开在线地图快照，用于减少模型胡编；完整可缩放地图请进入「地图」页。点击邻近地点只会把行动填入剧情输入框。</div>' +
      '</div>';
    }

    var thieveryPanel = '';
    var Thievery = window.KenshiThievery;
    if (Thievery) {
      var stealthInfo = Thievery.stealthProfile(s), lockPreview = Thievery.lockpickInfo(s, 40);
      thieveryPanel = '<div class="panel-card"><div class="panel-title"><span>潜行与偷窃 · 本地检定</span><span class="mvu-badge ok">直接写回变量</span></div>' +
        '<div class="battle-stat-line">有效潜行（含装备） <b>' + esc(stealthInfo.effective) + '</b> · 有效开锁 <b>' + esc(Thievery.effectiveSkill(s, '开锁')) + '</b> · 有效偷窃 <b>' + esc(Thievery.effectiveSkill(s, '偷窃')) + '</b> · 有效暗杀 <b>' + esc(Thievery.effectiveSkill(s, '暗杀')) + '</b></div>' +
        '<div class="form-hint">潜行基础 ' + esc(stealthInfo.base) + ' × 假肢修正 ' + (stealthInfo.limbModifier >= 0 ? '+' : '') + esc(stealthInfo.limbModifier) + '% × 背包装备 ' + (stealthInfo.backpack ? esc(stealthInfo.backpack) + '（' + stealthInfo.backpackMultiplier + 'x）' : '无（1x）') + (stealthInfo.armorBonuses.length ? ' × 护甲潜行加成 ' + stealthInfo.armorBonuses.map(function(x) { return x.name + ' +' + Math.round(x.bonus * 100) + '%'; }).join('、') : '') + (stealthInfo.injuryFactor !== undefined && stealthInfo.injuryFactor < 0.9999 ? ' × 当前伤势修正 ' + Math.round(stealthInfo.injuryFactor * 1000) / 10 + '%' : '') + '。</div>' +
        '<div class="form-hint">点击 NPC 的「偷窃」/「暗杀」按钮立即掷骰：成功或失败都会改动对应关系、物品栏/状态、好感和技能 XP，不经过 AI。偷窃/暗杀的总成功率显示在按钮上。</div>' +
        '<div class="form-hint" style="margin-top:6px;">开锁公式：90 / 2^((锁等级 − 有效开锁)/10)，最高90%，低于5%不能尝试。锁40、当前有效开锁 ' + esc(lockPreview.skill) + ' → ' + esc(lockPreview.percent) + '%。<label>试撬锁等级 <input id="locationLockLevel" type="number" min="1" max="100" value="40" style="width:56px;"></label> <button type="button" class="btn btn-outline btn-sm" onclick="ST.ui.attemptLocationLockpick()">尝试开锁</button><button type="button" class="btn btn-outline btn-sm" onclick="ST.ui.attemptLocalStealth()">潜行</button></div>' +
      '</div>';
    }

    var environmentPanel = '';
    if (showingEnvironment) {
      var envActions = [
        ['look', '观察环境', '查看天气、光线、地形、掩体与周围动静'],
        ['track', '搜索踪迹', '寻找足迹、血迹、遗落物或敌对生物接近的线索'],
        ['forage', '搜寻物资', '寻找可拾取物资、食物、水源或可用材料'],
        ['hide', '隐蔽观察', '寻找掩体，暗中观察附近人物、敌人和动物'],
        ['rest', '短暂休整', '在相对安全处歇息，留意时间、饥饿与周围变化'],
      ];
    if (facts && facts.place) envActions.push(['cityAsk','城市消息','在城镇里观察人群、打听消息、寻找调停人或可招募者']);
    var envFace = String(current) + ' ' + (s['场景状态'] && s['场景状态']['当前建筑'] || '');
    if (/商店|武器店|护甲店|杂货|市场|军械库|面包店/.test(envFace)) envActions.push(['shopBrowse','查看商铺','比较货架、价格、品质与店主库存，再决定是否交易']);
    if (/酒吧|酒馆|旅店/.test(envFace)) envActions.push(['barTalk','酒吧打听','听酒客与佣兵谈论行情、传闻、招募和附近危险']);
      environmentPanel = '<div class="panel-card location-env-card"><div class="panel-title"><span>环境互动 · 观察与探索</span><span class="mvu-badge">交给 AI 叙述</span></div>' +
        '<div class="form-hint">这里处理环境、追踪、搜索和休整；点击后把行动填入剧情输入框，由 AI 根据当前位置、时间、饥饿和世界书继续叙述，不会伪走数值。</div>' +
        '<div class="location-env-actions">' + envActions.map(function(a) {
          return '<button type="button" class="location-env-action" onclick="ST.ui.locationEnvironmentAction(\'' + a[0] + '\')"><b>' + esc(a[1]) + '</b>' + esc(a[2]) + '</button>';
        }).join('') + '</div>' +
        '<div class="form-hint" style="margin-top:7px;">若剧情在探索中实际遭遇敌人或动物，AI 会把它们作为带「临时遭遇」标记的人物写入所在地；离开或遭遇结束后移除临时条目。</div>' +
      '</div>';
    }

    var peopleModeHtml = 
      '<div class="map-grid">' +
        '<div class="panel-card map-main-card"><div class="panel-title"><span>当前位置 NPC</span><span class="mvu-badge ok">由 MVU · 人际关系生成</span></div>' + hereHtml + '</div>' +
        '<div class="panel-card"><div class="panel-title"><span>已知行踪</span></div><div class="map-trace-list">' + elsewhereHtml + '</div>' +
          '<div class="form-hint" style="margin-top:10px;">地图会随 <code>角色信息.位置</code> 与 <code>人际关系[*].位置</code> 的 MVU 更新实时刷新。</div></div>' +
      '</div>';
    var lootable = here.filter(function(r){ var hs=Number(r['健康']); var st=r['战斗状态']&&r['战斗状态']['状态']; var inter=r['潜行交互']&&r['潜行交互']['状态']; var hostile=/敌对|敌人|野兽|野生/.test(String(r['关系类型']||'')+' '+String(r['类型']||'')); return hostile && (hs<=0 || /昏迷|死亡/.test(String(st||'')) || inter==='昏迷'); });
    if (lootable.length) environmentPanel += '<div class="panel-title" style="margin-top:8px;"><span>倒下的敌对角色与动物 · 搜刮</span><span class="mvu-badge">填入行动</span></div><div class="location-env-actions">' + lootable.map(function(r){ var i=allRelations.indexOf(r); return '<button type="button" class="location-env-action" onclick="ST.ui.locationEnvironmentAction(\'loot\','+i+')"><b>搜刮 '+esc(r['姓名']||'未知目标')+'</b>检查并拿取可搜刮物品</button>'; }).join('') + '</div>';
    var environmentModeHtml = localInfo + environmentPanel + thieveryPanel;

    var hubPanelHtml = '';
    if (W && W.findPlaceForLocation(current).place && window.KenshiHubServices) {
      var townCtx = window.KenshiTownProfiles ? window.KenshiTownProfiles.resolve(s) : null;
      hubPanelHtml = renderTownBuildingPanel(s, townCtx);
    }
    var tradeAdvisoryHtml = renderTradeAdvisory(s);
    var townDynamicsHtml = renderTownDynamicsPanel(s, facts);
    el.innerHTML =
      '<div class="map-hero">' +
        '<div class="map-radar"><div class="map-radar-ring"></div><div class="map-pin">◈</div></div>' +
        '<div class="map-hero-text">' +
          '<div class="map-overline">CURRENT POSITION // 废土定位</div>' +
          '<div class="map-location-big">' + esc(current) + '</div>' +
          '<div class="map-weather-line">' + esc(settingLine) + '</div>' +
          '<div class="map-metrics"><span><b>' + here.length + '</b> 当前位置NPC</span><span><b>' + located.length + '</b> 已记录位置</span><span><b>' + unknown + '</b> 位置未明</span></div>' +
        '</div>' +
      '</div>' + hubPanelHtml + townDynamicsHtml + tradeAdvisoryHtml +
      (showingEnvironment ? environmentModeHtml : peopleModeHtml);
  }

  function renderMap() {
    var el = document.getElementById('mapContent');
    if (!el) return;
    if (!window.KenshiAtlas) { el.innerHTML = '<div class="panel-card battle-empty">交互地图模块未加载</div>'; return; }
    try {
      window.KenshiAtlas.mount(el, varMgr.getState(), {
        onTravel: function(name) { ST_UI.fillAction('前往：' + name); },
      onArrive: function(id) { if (window.ST && window.ST.ui && window.ST.ui.localArrive) window.ST.ui.localArrive(id); }
      });
    } catch (e) {
      console.warn('[Atlas]', e);
      el.innerHTML = '<div class="panel-card battle-empty">交互地图暂时无法渲染：' + esc(e.message) + '</div>';
    }
  }

  // ==================== 战斗原型：浏览器 UI、存档与结果写回 ====================
  var combatRuntime = { battle: null, aim: '躯干', busy: false, generatedNpc: null, aiGenerating: false, aiPrompt: '', allyRelationIndex: null };
  var BATTLE_STATS_KEY = STORAGE_PREFIX + 'battle_stats_v1';
  var GENERATED_NPC_KEY = STORAGE_PREFIX + 'generated_npc_v1';

  function activeBattleInProgress() {
    return !!(combatRuntime.battle && combatRuntime.battle.status === 'active');
  }

  function loadBattleStats() {
    try {
      var list = JSON.parse(localStorage.getItem(BATTLE_STATS_KEY) || '[]');
      return Array.isArray(list) ? list.filter(function(r) { return r && typeof r === 'object' && r.status && r.enemyId; }) : [];
    } catch (e) { return []; }
  }

  function writeBattleStats(list) {
    try { localStorage.setItem(BATTLE_STATS_KEY, JSON.stringify(list)); return true; }
    catch (e) { return false; }
  }

  // Records what the player actually did, locally only. This is validation telemetry for the prototype:
  // it helps answer "is it fun / which actions get used", not AI training or remote analytics.
  function recordBattleStats(battle) {
    if (!battle || battle.statsRecorded) return;
    var actions = { attack: 0, power: 0, flee: 0 };
    var dealt = 0, taken = 0;
    (battle.log || []).forEach(function(entry) {
      if (entry.actor === 'player' && Object.prototype.hasOwnProperty.call(actions, entry.kind)) actions[entry.kind]++;
      if (entry.damage && entry.actor === 'player') dealt += Number(entry.damage) || 0;
      if (entry.damage && entry.actor === 'enemy') taken += Number(entry.damage) || 0;
    });
    var rec = {
      id: battle.battleId, enemyId: battle.enemyId, enemyName: battle.enemy && battle.enemy.name || battle.enemyId,
      status: battle.status, rounds: Number(battle.roundsPlayed) || 0, actions: actions,
      damageDealt: dealt, damageTaken: taken, finishedAt: Date.now()
    };
    var list = loadBattleStats();
    if (list.some(function(r) { return r.id === rec.id; })) { battle.statsRecorded = true; return; }
    list.push(rec);
    if (list.length > 200) list = list.slice(-200);
    if (writeBattleStats(list)) battle.statsRecorded = true;
  }

  function renderBattleStatsPanel() {
    var list = loadBattleStats();
    var title = '<div class="panel-title"><span>试炼统计</span><span class="mvu-badge">仅本机 · 不上传</span></div>';
    if (!list.length) return '<div class="battle-stats-panel panel-card">' + title + '<div class="battle-stats-empty">完成一场战斗后，这里会记录你的胜负、回合数、实际使用的行动与伤害。仅用于评估这个原型是否好玩，不会联网上传。</div></div>';
    var tally = { victory: 0, defeat: 0, fled: 0 }, actions = { attack: 0, power: 0, flee: 0 }, rounds = 0, byEnemy = {};
    list.forEach(function(r) {
      if (tally[r.status] !== undefined) tally[r.status]++;
      rounds += Number(r.rounds) || 0;
      if (!byEnemy[r.enemyId]) byEnemy[r.enemyId] = { name: r.enemyName || r.enemyId, victory: 0, defeat: 0, fled: 0, rounds: 0, n: 0 };
      var be = byEnemy[r.enemyId];
      if (be[r.status] !== undefined) be[r.status]++;
      be.rounds += Number(r.rounds) || 0; be.n++;
      Object.keys(actions).forEach(function(k) { if (r.actions) actions[k] += Number(r.actions[k]) || 0; });
    });
    var rows = Object.keys(byEnemy).map(function(id) {
      var be = byEnemy[id];
      return '<div class="battle-stat-row"><span class="bsr-name">' + esc(be.name) + '</span><span class="bsr-record"><b>' + be.victory + '</b>胜 <b>' + be.defeat + '</b>败 <b>' + be.fled + '</b>撤</span><span class="bsr-rounds">均 ' + (be.n ? (be.rounds / be.n).toFixed(1) : '0.0') + ' 回合</span></div>';
    }).join('');
    var actionTotal = actions.attack + actions.power + actions.flee;
    var actionText = '<span>普通 ' + actions.attack + '</span><span>重击 ' + actions.power + '</span><span>撤离 ' + actions.flee + '</span>';
    return '<div class="battle-stats-panel panel-card">' + title +
      '<div class="battle-stats-totals"><span>共 <b>' + list.length + '</b> 场</span><span>胜 <b>' + tally.victory + '</b> · 败 <b>' + tally.defeat + '</b> · 撤离 <b>' + tally.fled + '</b></span><span>平均 <b>' + (list.length ? (rounds / list.length).toFixed(1) : '0.0') + '</b> 回合</span></div>' +
      '<div class="battle-stats-rows">' + rows + '</div>' +
      '<div class="battle-stats-actions"><span class="bsa-label">玩家行动（' + actionTotal + '）</span>' + actionText + '<button type="button" class="btn btn-outline btn-sm battle-stats-clear" onclick="ST.ui.clearBattleStats()">清除统计</button></div>' +
      '<div class="battle-stats-note">统计保存在此浏览器 localStorage；仅用于你判断节奏/难度，不会自动反馈给我。</div></div>';
  }

  function loadGeneratedNpc() {
    try {
      var v = JSON.parse(localStorage.getItem(GENERATED_NPC_KEY) || 'null');
      if (v && window.KenshiCombatNpc && window.KenshiCombatNpc.validate(v).ok) return v;
    } catch (e) {}
    return null;
  }

  function saveGeneratedNpc(def) {
    try { localStorage.setItem(GENERATED_NPC_KEY, JSON.stringify(def)); return true; } catch (e) { return false; }
  }

  function renderAiNpcControls() {
    var busy = !!combatRuntime.aiGenerating;
    return '<div class="battle-ai-row"><div class="battle-ai-copy"><b>AI 剧情对手</b><span>调用当前设置的主 API，只生成姓名/称谓/描述；数值、装备与 AI 倾向仍由本地校验生成。</span></div>' +
      '<input id="battleAiPrompt" class="battle-ai-input" type="text" maxlength="160" placeholder="可留空：按当前场景生成；或写：酒馆里的独眼赏金猎人" value="' + esc(combatRuntime.aiPrompt || '') + '"' + (busy ? ' disabled' : '') + ' />' +
      '<button type="button" class="btn btn-outline btn-sm" onclick="ST.ui.generateAiNpc()"' + (busy ? ' disabled' : '') + '>' + (busy ? 'AI 构思中…' : 'AI 生成剧情对手') + '</button></div>';
  }

  function renderGeneratedNpcPanel() {
    var N = window.KenshiCombatNpc, D = window.KenshiCombatData;
    if (!N) return '';
    if (!combatRuntime.generatedNpc) combatRuntime.generatedNpc = loadGeneratedNpc();
    var gen = combatRuntime.generatedNpc;
    var head = '<div class="panel-title"><span>本地 NPC 生成器 · 原型 0.1</span><span class="mvu-badge ok">数据校验通过</span></div>';
    var genButtons = '<button type="button" class="btn btn-outline btn-sm" onclick="ST.ui.generateNpcCandidate(1)">入门新对手</button><button type="button" class="btn btn-outline btn-sm" onclick="ST.ui.generateNpcCandidate(2)">有挑战新对手</button><button type="button" class="btn btn-outline btn-sm" onclick="ST.ui.generateNpcCandidate(3)">高难新对手</button>';
    var note = '<div class="battle-stats-note">本地按钮按原型模板与在线装备数据库确定性生成，保存种子后可复现。AI 按钮让当前配置的模型创作姓名/称谓/氛围描述，但数值、装备、倾向仍由本地校验的同一生成器提供；不是让 AI 任意编造数值。</div>';
    var aiControls = renderAiNpcControls();
    if (!gen) return '<div class="battle-generated panel-card"><div class="panel-title"><span>本地 NPC 生成器 · 原型 0.1</span><span class="mvu-badge">待生成</span></div><p class="battle-generated-desc">用在线武器/护甲库和本地种族数据生成一名随机挑战者：种族、名字、装备、属性、技能和 AI 倾向都会被数据校验。选择难度试一次：</p><div class="battle-generate-actions">' + genButtons + '</div>' + aiControls + note + '</div>';
    var w = D.getWeapon(gen.weapon), valid = N.validate(gen);
    var stars = ''; for (var i = 0; i < 3; i++) stars += i < gen.threat ? '★' : '☆';
    var modal = gen.attributes['力量'] + '·' + gen.attributes['敏捷'] + '·' + gen.attributes['韧性'];
    return '<div class="battle-generated generated-ready panel-card threat-' + esc(gen.threat || 1) + '">' + head +
      '<div class="battle-generated-body"><div class="battle-generated-info"><div class="bec-top"><span class="bec-threat">' + stars + ' <span class="bec-diff">' + esc(gen.difficultyLabel) + '</span></span><span class="bsr-rounds">种子 ' + esc(gen.generatorSeed) + ' · ' + esc(gen.generatorVersion) + '</span></div>' +
      '<div class="battle-generated-name">' + esc(gen.name) + '</div><div class="battle-generated-title">' + esc(gen.title) + ' · ' + esc(gen.race) + '</div><div class="battle-generated-desc">' + esc(gen.description) + '</div>' +
      '<div class="battle-generated-stats">武器 <b>' + esc(zhWeapon(w)) + '</b> · 伤害基值 ' + esc(w.damage) + ' · 攻击 ' + (Number(w.attackBonus) >= 0 ? '+' : '') + esc(w.attackBonus || 0) + ' · 力量/敏捷/韧性 ' + esc(modal) + ' · 目标倾向 ' + esc(gen.ai.aim || 'random') + '</div>' +
      '<div class="battle-generated-valid">' + (valid.ok ? '✓ 武器/护甲/属性均通过数据库校验' : '✗ ' + esc(valid.errors.join('；'))) + ' · ' + (gen.generatedBy === 'ai' ? 'AI 叙事（' + esc(gen.aiModel || '模型未标注') + '）' : '本地程序生成') + '</div></div>' +
      '<div class="battle-generated-controls"><button type="button" class="btn btn-accent" onclick="ST.ui.startGeneratedBattle()">挑战这名生成对手</button><div class="btn-row">' + genButtons + '</div></div></div>' + aiControls + note + '</div>';
  }

  function buildSelectedAllyDef() {
    if (combatRuntime.allyRelationIndex === null || combatRuntime.allyRelationIndex === undefined) return null;
    var N = window.KenshiCombatNpc;
    if (!N) return null;
    var state = varMgr.getState();
    var candidates = N.companionCandidates(state);
    var chosen = candidates.filter(function(c) { return c.index === combatRuntime.allyRelationIndex; })[0];
    if (!chosen) return null;
    try {
      return N.companionFromRelation(state['人际关系'][chosen.index], {
        relationIndex: chosen.index, playerRace: state['角色信息'] && state['角色信息']['种族']
      });
    } catch (e) { console.warn('[Battle ally]', e); return null; }
  }

  function renderCompanionSelector() {
    var N = window.KenshiCombatNpc;
    if (!N) return '';
    var state = varMgr.getState();
    var candidates = N.companionCandidates(state);
    if (!candidates.length) return '';
    if (combatRuntime.allyRelationIndex !== null && !candidates.some(function(c) { return c.index === combatRuntime.allyRelationIndex; })) combatRuntime.allyRelationIndex = null;
    var options = '<button type="button" class="battle-companion-option' + (combatRuntime.allyRelationIndex === null ? ' active' : '') + '" onclick="ST.ui.setBattleAlly(null)">独自上阵（1v1）</button>' +
      candidates.map(function(c) {
        return '<button type="button" class="battle-companion-option' + (combatRuntime.allyRelationIndex === c.index ? ' active' : '') + '" onclick="ST.ui.setBattleAlly(' + c.index + ')"><b>' + esc(c.name) + '</b><small>' + esc(c.relationType) + ' · 自动助战</small></button>';
      }).join('');
    return '<div class="battle-companion panel-card"><div class="panel-title"><span>多人队伍原型 · 助战同伴</span><span class="mvu-badge">2v1 · 可选</span></div>' +
      '<p class="battle-companion-desc">从当前「人际关系」中选一名人类同伴，下一场试炼会与你并肩作战（2v1）。同伴会自动攻击，也可能被敌人选为目标；战后若其关系条目仍在，会写回 <code>战斗状态</code>。宠物 / 驮兽暂不参战；未选择时仍为 1v1。</p>' +
      '<div class="battle-companion-list">' + options + '</div></div>';
  }

  function renderBattleUnitCard(unit, side, battle) {
    var C = window.KenshiCombat, D = window.KenshiCombatData;
    var hp = unit.defeated ? 0 : C.healthPercent(unit);
    var isAnimalUnit = unit.animal === true;
    var isSkeletonUnit = unit.race === '骨人';
    var unitPartLabel = function(p) { return unit.partLabels && unit.partLabels[p] ? unit.partLabels[p] : p; };
    var weapon = unit.weaponRecord || D.getWeapon(unit.weaponName);
    var generatedWeapon = !!(weapon && weapon.generated);
    var weaponLabel = isAnimalUnit ? (unit.animalWeapon || '爪牙/撞击') : (zhWeapon(weapon) || unit.weaponName);
    var weaponLegacy = !generatedWeapon && weapon.requestedName && weapon.requestedName !== weapon.name ? weapon.requestedName : '';
    var armorLabel = isAnimalUnit ? '无外部护甲（天然躯体）' : (unit.armorNames && unit.armorNames.length ? unit.armorNames.map(function(n) { var a = D.getArmor(n); return a ? zhArmor(a) : zhEquipment(n); }).join('、') : '无');
    var fistProtection = isAnimalUnit ? 0 : Math.round((1 - (C.fistInjuryMultiplierFor ? C.fistInjuryMultiplierFor(unit) : 1)) * 100);
    var weaponSkillName = unit.weaponSkillName || ((!weapon.slug || weapon.id === 'unarmed') ? '武术' : (window.KenshiSkills ? window.KenshiSkills.weaponSkillForSlug(weapon.slug) : ''));
    var weaponSkillValue = weaponSkillName ? (weaponSkillName === '武术' ? unit.skills['武术'] : ((isAnimalUnit || weaponSkillName === '近战攻击') ? unit.skills['近战攻击'] : unit.skills['武器技能'])) : null;
    var limbs = C.PARTS.map(function(part) {
      var limb = unit.limbs[part];
      var pct = limb.max > 0 ? Math.max(0, Math.min(100, limb.value / limb.max * 100)) : 0;
      var tone = C.isPartDisabled(unit, part) ? 'broken' : (pct >= 75 ? 'normal' : (pct >= 25 ? 'hurt' : 'critical'));
      var woundText = woundLedgerHtml(limb.wounds, true);
      var cutBarHtml = cutDamageBarHtml(limb.value, limb.max, limb.wounds);
      var woundHtml = woundText ? '<div class="bl-wounds" title="伤口数值：未包扎切割伤为红字、已包扎切割伤为黄字；钝伤、晕眩、夹板与旧伤仅在有数值时显示">' + woundText + '</div>' : '';
      return '<div class="battle-limb ' + tone + (isSkeletonUnit ? ' mechanical-race' : '') + '"><span class="bl-name">' + esc(unitPartLabel(part)) + '</span><span class="bl-value">' + Math.round(limb.value) + ' / ' + Math.round(limb.max) + '</span><div class="bl-track" title="当前生命 ' + esc(limb.value) + ' / ' + esc(limb.max) + '；红色段为未包扎切割伤，黄色段为已包扎切割伤"><div class="bl-fill" style="width:' + pct.toFixed(1) + '%;"></div>' + cutBarHtml + '</div>' + woundHtml + '<span class="bl-state">' + esc(limb.status) + '</span></div>';
    }).join('');
    var collapseLine = C.vitalCollapseThreshold(unit.attributes['韧性']);
    var collapseHtml = '<div class="battle-collapse-line">头部 / 躯干 / 腹部昏迷线 <b>' + esc(Math.round(collapseLine * 100) / 100) + '</b>（按韧性 ' + esc(unit.attributes['韧性']) + '）· 任一处 ≤ 昏迷线才昏迷；&lt; −max 当场死亡。四肢负值未低于 −max 不会昏迷。</div>';
    var stagger = unit.stagger || (C.ensureStagger ? C.ensureStagger(unit) : null);
    var staggerLine = C.staggerThreshold ? C.staggerThreshold(unit.attributes['韧性']) : Math.round((Number(unit.attributes['韧性']) || 0) * 0.52 * 10000) / 10000;
    var staggerActive = C.isStaggerPending ? C.isStaggerPending(unit, battle ? battle.round : 0) : !!(stagger && stagger.skipRound >= (battle ? battle.round : 0));
    var staggerWeapon = C.weaponRecordOf ? C.weaponRecordOf(unit) : (unit.weaponRecord || null);
    var staggerWeight = staggerWeapon && staggerWeapon.id !== 'unarmed' && !staggerWeapon.missing ? Math.max(0, Number(staggerWeapon.weight) || 0) : 0;
    var staggerBonus = C.weaponStaggerBonus ? C.weaponStaggerBonus(staggerWeapon) : Math.round(staggerWeight * 0.5 * 10000) / 10000;
    var staggerHtml = isAnimalUnit
      ? '<div class="battle-collapse-line battle-stagger-line">动物不参与本地失衡规则；失衡阈值仅对遵循该规则的人形单位生效。</div>'
      : '<div class="battle-collapse-line battle-stagger-line">失衡阈值 <b>' + esc(Math.round(staggerLine * 100) / 100) + '</b>（韧性×0.52）· 失衡判定 = 单次最终伤害 + 武器重量×0.5（当前武器 ' + esc(Math.round(staggerWeight * 100) / 100) + ' kg → +' + esc(Math.round(staggerBonus * 100) / 100) + '）；达到阈值会令目标跳过下一个完整回合，触发后 2 回合内免疫再次失衡' + (staggerActive ? ' · <b>当前失衡：下一个回合将整回合无法行动</b>' : '') + '。</div>';
    var injuryAdjust = window.KenshiInjury ? window.KenshiInjury.adjustmentMap(unit, unit.hunger) : {};
    var injuryNames = Object.keys(injuryAdjust).filter(function(n) { return ['力量', '敏捷', '感知', '近战攻击', '近战防御', '武术', '游泳'].indexOf(n) !== -1; });
    var injuryHtml = injuryNames.length ? '<div class="battle-injury-line">当前伤势减益（已计入上方有效属性/技能）：' + injuryNames.map(function(n) { return esc(n) + ' ×' + esc(Math.round(injuryAdjust[n] * 1000) / 1000); }).join(' · ') + '</div>' : '';
    var tempoProfile = C.speedTempoProfile ? C.speedTempoProfile(unit) : null;
    var tempoHtml = '';
    if (tempoProfile && tempoProfile.applies) {
      var tempoAttack = tempoProfile.attack, tempoDefense = tempoProfile.defense;
      var tempoStrength = tempoAttack.requirementSource === 'martial-arts-80pct'
        ? '徒手需求力量 <b>' + esc(Math.round(tempoAttack.requiredStrength * 100) / 100) + '</b>（武术×80%；当前力量 ' + esc(Math.round(tempoAttack.strength * 100) / 100) + (tempoAttack.strengthShortfall > 0 ? '，不足 ' + esc(Math.round(tempoAttack.strengthShortfall * 100) / 100) : '，已满足') + '）'
        : (tempoAttack.requiredStrength > 0
          ? '武器需求力量 <b>' + esc(tempoAttack.requiredStrength) + '</b>（当前力量 ' + esc(Math.round(tempoAttack.strength * 100) / 100) + (tempoAttack.strengthShortfall > 0 ? '，不足 ' + esc(Math.round(tempoAttack.strengthShortfall * 100) / 100) : '，已满足') + '）'
          : '无需求力量门槛');
      var tempoLoad = tempoAttack.carriedWeight === null || tempoAttack.carriedWeight === undefined
        ? '负重未计算'
        : '负重 <b>' + esc(tempoAttack.carriedWeight) + ' / ' + esc(tempoAttack.carryCapacity) + ' kg</b>（重量占用 ' + esc(Math.round(tempoAttack.weightRatioPercent * 10) / 10) + '%，负重百分比 ' + esc(Math.round(tempoAttack.encumbrancePercent * 10) / 10) + '%，负荷系数 ' + esc(tempoAttack.loadFactor.toFixed(3)) + '）';
      tempoHtml = '<div class="battle-collapse-line battle-tempo-line">速度节奏：攻击 <b>' + esc(tempoAttack.tempo.toFixed(3)) + '</b>（' + esc(tempoAttack.skillName) + ' ' + esc(Math.round(tempoAttack.skillValue * 100) / 100) + '） · 防御 <b>' + esc(tempoDefense.tempo.toFixed(3)) + '</b>（' + esc(tempoDefense.skillName) + ' ' + esc(Math.round(tempoDefense.skillValue * 100) / 100) + '）· ' + tempoStrength + ' · ' + tempoLoad + ' · 护甲速度 ×' + esc(tempoAttack.armorSpeedMultiplier.toFixed(3)) + ' · 背包速度 ×' + esc(tempoAttack.backpackSpeedMultiplier.toFixed(2)) + '。命中速度修正按双方节奏差计算（±8个百分点封顶）；动物不参与。</div>';
    }
    var badges = '';
    if (unit.defeated) badges += '<span class="battle-flag down">已倒下</span>';
    else if (staggerActive) badges += '<span class="battle-flag counter">失衡</span>';
    var gearHtml = isAnimalUnit
      ? '<div class="battle-gear"><div><span>天生武器</span><b>' + esc(weaponLabel) + '（本地天生武器公式）</b></div><div><span>武器制造者</span><b>' + esc(unit.animalWeaponMaker || '未知') + '</b></div></div><div class="battle-armor"><span>天然躯体</span>' + esc(armorLabel) + '</div>'
      : '<div class="battle-gear"><div><span>' + (generatedWeapon ? '武器 · 物品资料' : '武器 · 在线图鉴') + '</span><b title="' + esc(weaponLegacy ? '存档显示名：' + weaponLegacy : weaponLabel) + '">' + esc(weaponLabel) + '</b></div><div><span>伤害基值</span><b>' + esc(weapon.damage) + '</b></div><div><span>攻击加成</span><b>' + (Number(weapon.attackBonus) >= 0 ? '+' : '') + esc(weapon.attackBonus || 0) + '</b></div><div><span>重量</span><b>' + esc(weapon.weight) + ' kg</b></div></div><div class="battle-armor"><span>护甲</span>' + esc(armorLabel) + ' · 拳头保护 ' + fistProtection + '%</div>';
    var weaponSkillLine = isAnimalUnit ? '当前攻击技能' : '当前武器技能';
    var weaponSkillNote = isAnimalUnit ? '动物天生武器近战攻击；不读取武术技能' : '按武器种类生效，用于伤害与武器经验';
    return '<div class="battle-unit ' + side + (unit.defeated ? ' defeated' : '') + '">' +
      '<div class="battle-unit-head"><div><div class="battle-unit-name">' + esc(unit.name) + '</div><div class="battle-unit-sub">' + esc(unit.race) + (unit.title ? ' · ' + esc(unit.title) : '') + '</div></div><div class="battle-unit-flags">' + badges + '</div></div>' +
      '<div class="battle-health"><span>综合生命状态</span><div class="battle-health-track"><div class="battle-health-fill' + (isSkeletonUnit ? ' mechanical-race' : '') + '" style="width:' + Math.max(0, Math.min(100, hp)).toFixed(1) + '%;"></div><b>' + hp.toFixed(0) + '%</b></div></div>' +
      '<div class="battle-limb-grid">' + limbs + '</div>' +
      collapseHtml +
      staggerHtml +
      tempoHtml +
      gearHtml +
      '<div class="battle-stat-line">力量 ' + esc(unit.attributes['力量']) + ' · 敏捷 ' + esc(unit.attributes['敏捷']) + ' · 韧性 ' + esc(unit.attributes['韧性']) + ' · 近战攻击 ' + esc(unit.skills['近战攻击']) + ' · 闪避 ' + esc(unit.skills['闪避']) + ' · 近战防御 ' + esc(unit.skills['近战防御']) + '</div>' +
      injuryHtml +
      '<div class="battle-stat-line battle-weapon-skill">' + weaponSkillLine + '：<b>' + esc(weaponSkillName || '未知') + ' ' + esc(weaponSkillValue === null || weaponSkillValue === undefined ? '—' : weaponSkillValue) + '</b>（' + weaponSkillNote + '）</div>' +
    '</div>';
  }

  function renderBattleLobby() {
    var C = window.KenshiCombat, D = window.KenshiCombatData;
    var session = chatMgr.getActive();
    if (!session) return '<div class="panel-card battle-empty"><h3>还没有可以参战的角色</h3><p>先在标题页选择「新的游戏」创建角色，或「读取存档」继续已有冒险，再回到试炼场。</p></div>';
    var unit;
    try { unit = C.unitFromState(varMgr.getState()); } catch (e) { return '<div class="panel-card battle-empty"><h3>无法读取角色状态</h3><p>' + esc(e.message) + '</p></div>'; }
    return '<div class="battle-intro panel-card"><div class="battle-kicker">COMBAT LAB // PROTOTYPE 0.1</div><h3>试炼场 · 1v1 回合制</h3>' +
      '<p>你选择行动与瞄准部位，本地规则引擎结算命中、伤害、护甲、部位破坏与胜负。AI 不参与战斗判定；战斗结束后结果会写回当前 MVU 存档，并留下一条战斗记录供后续剧情参考。</p>' +
      '<p class="battle-warning">原型对手由下方本地 NPC 生成器生成（可选用 AI 辅助创作姓名与氛围），数值与装备仍由本地校验。战斗会真实影响当前存档的伤势，建议先导出一份存档备份。</p>' +
      '<p class="battle-source">装备数据快照：<a href="' + esc(D.SOURCE.repo) + '" target="_blank" rel="noopener">Kenshi Wiki（mattresspad/kenshi-wiki，MIT）</a> commit ' + esc(String(D.SOURCE.commit).slice(0, 7)) + '（游戏 1.0.68 变体表，武器 ' + esc(Object.keys(D.WEAPONS).length) + ' 条 / 护甲 ' + esc(Object.keys(D.ARMORS).length) + ' 条）。机制参考其 Weapons/Damage、Weapons/Modifiers、Resistances 与 Game Starts；本地仍是简化原型模型。</p></div>' +
      '<div class="battle-lobby-grid"><div class="panel-card"><div class="panel-title"><span>你的角色</span><span class="mvu-badge ok">由当前 MVU 快照生成</span></div>' + renderBattleUnitCard(unit, 'player', null) + '</div></div>' +
      renderGeneratedNpcPanel() +
      renderCompanionSelector() +
      renderBattleStatsPanel();
  }

  function renderPostBattleInteraction(battle) {
    if (battle.status !== 'victory' || !battle.enemyDef || !battle.enemyDef.generated) return '';
    var def = battle.enemyDef;
    if (battle.recruitDecision === 'recruited') {
      var idx = battle.recruitedRelationIndex;
      return '<div class="battle-interaction done panel-card"><div class="panel-title"><span>角色互动 · 战后招揽</span><span class="mvu-badge ok">已加入队伍</span></div><p><b>' + esc(def.name) + '</b> 已被你收为同伴，加入「人际关系」（关系类型：同伴，好感度 35）。回到大厅可在「助战同伴」里选择其参加下一场试炼。</p><p class="battle-stats-note">新增人际关系索引：' + esc(idx) + '。已写入当前存档与剧情记录。</p></div>';
    }
    if (battle.recruitDecision === 'dismissed') {
      return '<div class="battle-interaction done panel-card"><div class="panel-title"><span>角色互动 · 战后招揽</span><span class="mvu-badge">已放行</span></div><p>你让 <b>' + esc(def.name) + '</b> 离开了。人际关系没有变化。</p></div>';
    }
    return '<div class="battle-interaction panel-card"><div class="panel-title"><span>角色互动 · 战后招揽</span><span class="mvu-badge">试炼场生成人物</span></div>' +
      '<p><b>' + esc(def.name) + '</b>（' + esc(def.title) + '）败在你的手下。对方喘着气，等待你决定如何处置这场相遇。</p>' +
      '<div class="btn-row"><button type="button" class="btn btn-accent" onclick="ST.ui.recruitDefeatedEnemy()">伸手拉起，收为同伴</button><button type="button" class="btn btn-outline" onclick="ST.ui.dismissDefeatedEnemy()">放对方离开</button></div>' +
      '<div class="battle-stats-note">招揽会把此人加入「人际关系」（同伴，好感度 35），回到大厅可选为助战同伴。仅此一次：放走或直接返回剧情会错过这次机会。</div></div>';
  }

  function renderBattleResult(battle) {
    var label = window.KenshiCombat.resultLabel(battle.status);
    var tone = battle.status === 'victory' ? 'win' : (battle.status === 'defeat' ? 'lose' : 'flee');
    var limbs = window.KenshiCombat.PARTS.map(function(part) {
      var l = battle.player.limbs[part];
      return '<div class="battle-result-limb"><span>' + esc(part) + '</span><b>' + Math.round(l.value) + ' / ' + l.max + '</b><em>' + esc(l.status) + '</em></div>';
    }).join('');
    var allyResult = '';
    if (battle.ally) {
      var allyHp = battle.ally.defeated ? 0 : window.KenshiCombat.healthPercent(battle.ally);
      allyResult = '<div class="battle-ally-result">助战同伴：<b>' + esc(battle.ally.name) + '</b> · ' + (battle.ally.defeated ? '倒下' : '仍在场') + ' · 健康 ' + allyHp.toFixed(1) + '%</div>';
    }
    var xpHtml = battle.xpSummary ? '<div class="battle-xp-result">技能成长：' + esc(battle.xpSummary) + '</div><div class="battle-stats-note">经验规则：每级固定100点，当前技能值 = value + xp/100。获得量 = 公开基础量 B=0.075 × 事件系数 × 强敌倍率 × 种族倍率 × ((101−当前技能值)/101)² × 100；速度变慢来自递减系数，不是升级所需点数变多。</div>' : '';
    var npcXpHtml = battle.npcXpSummary ? '<div class="battle-xp-result">NPC成长：' + esc(battle.npcXpSummary) + '</div>' : '';
    var actions = '';
    if (!battle.applied) actions += '<button type="button" class="btn btn-primary" onclick="ST.ui.finalizeCurrentBattle()">应用战斗结果</button>';
    else actions += '<button type="button" class="btn btn-accent" onclick="ST.ui.leaveBattle()">返回剧情</button>';
    actions += '<button type="button" class="btn btn-outline" onclick="ST.ui.rematchBattle()">再战此对手</button><button type="button" class="btn btn-outline" onclick="ST.ui.clearBattleResult()">更换对手</button>';
    return '<div class="battle-result ' + tone + '"><div class="battle-result-kicker">TRIAL COMPLETE</div><h3>' + esc(label) + '</h3><p>' + esc(battle.enemy.name) + ' · 共 ' + esc(battle.roundsPlayed) + ' 回合 · ' + (battle.applied ? '结果已写入当前存档' : '结果尚未写入') + '</p>' +
      '<div class="battle-result-limbs">' + limbs + '</div>' + allyResult + xpHtml + npcXpHtml + '<div class="btn-row battle-result-actions">' + actions + '</div></div>' +
      renderPostBattleInteraction(battle) +
      '<div class="panel-card"><div class="panel-title"><span>战斗记录</span></div><div class="battle-log" id="battleLog">' + battle.log.map(function(e) { return '<div class="battle-log-line ' + esc(e.actor) + ' ' + esc(e.kind) + '">' + esc(e.text).replace(/\n/g, '<br>') + '</div>'; }).join('') + '</div></div>';
  }

  function renderBattle() {
    var el = document.getElementById('battleContent');
    if (!el) return;
    var b = combatRuntime.battle;
    if (!b) { el.innerHTML = renderBattleLobby(); return; }
    if (b.status !== 'active') { el.innerHTML = renderBattleResult(b); return; }
    var C = window.KenshiCombat, D = window.KenshiCombatData;
    var aims = [['random', '随机部位'], ['躯干', '躯干'], ['腹部', '腹部'], ['头部', '头部'], ['左臂', '左臂'], ['右臂', '右臂'], ['左腿', '左腿'], ['右腿', '右腿']];
    var displayAim = function(k) { return k === 'random' ? '随机部位' : ((b.enemy.partLabels && b.enemy.partLabels[k]) || k); };
    var aimBtns = aims.map(function(a) {
      var k = a[0], disabled = k !== 'random' && (!b.enemy.limbs[k] || C.isPartDisabled(b.enemy, k));
      return '<button type="button" class="battle-aim-btn' + (combatRuntime.aim === k ? ' active' : '') + '" ' + (disabled ? 'disabled' : 'onclick="ST.ui.setCombatAim(\'' + escJsStr(k) + '\')"') + '>' + esc(displayAim(k)) + (disabled ? '（已毁）' : '') + '</button>';
    }).join('');
    var hitNormal = C.previewHitChance(b, combatRuntime.aim, false), hitPower = C.previewHitChance(b, combatRuntime.aim, true);
    var hitDetail = C.hitChanceDetails(b, 'player', 'enemy', { aim: combatRuntime.aim, power: false });
    var flee = C.previewFleeChance(b);
    var disabled = combatRuntime.busy ? ' disabled' : '';
    var speedInfoView = hitDetail.speed || null;
    var speedModifierPct = Math.round((Number(hitDetail.speedHitModifier) || 0) * 1000) / 10;
    var speedHint = speedInfoView && speedInfoView.applies
      ? ' 速度项：攻击节奏 <b>' + esc((Math.round(speedInfoView.attackTempo * 1000) / 1000).toFixed(3)) + '</b> 对 防御节奏 <b>' + esc((Math.round(speedInfoView.defenseTempo * 1000) / 1000).toFixed(3)) + '</b>，命中速度修正 <b>' + (speedModifierPct >= 0 ? '+' : '') + esc(speedModifierPct) + ' 个百分点</b>（计入敏捷、有效攻防、武器/徒手需求力量、护甲与背包速度、按实际装备物品计算的自动负重；动物不参与）。'
      : ' 本次不应用速度命中修正（' + esc(speedInfoView && speedInfoView.reason === 'staggered' ? '目标失衡，无法防守' : '动物或缺少参战单位') + '）。';
    var actionSkillName = b.player.weaponSkillName || '武术';
    var actionSkillValue = actionSkillName === '武术' ? b.player.skills['武术'] : b.player.skills['武器技能'];
    var actionSkillNumber = Number(actionSkillValue);
    if (!Number.isFinite(actionSkillNumber)) actionSkillNumber = 0;
    var actionSkillText = actionSkillName + ' ' + (Math.round(actionSkillNumber * 100) / 100);
    var weaponMoveRef = window.KenshiWeaponMoves ? window.KenshiWeaponMoves.forSkill(actionSkillName) : null;
    var moveLabels = window.KenshiWeaponMoves ? window.KenshiWeaponMoves.labels(actionSkillName) : { basic: actionSkillName + '攻击', heavy: actionSkillName + '重击' };
    var actionTip = '当前武器技能：' + actionSkillText + '。每个招式只用该类武器技能计算伤害与该技能经验；命中率使用近战攻击。';
    var martialMoves = (!weaponMoveRef && actionSkillName === '武术' && window.KenshiCombat && typeof window.KenshiCombat.martialMovesForUnit === 'function') ? window.KenshiCombat.martialMovesForUnit(b.player) : [];
    var actionButtonsHtml = '';
    if (weaponMoveRef) {
      actionButtonsHtml = weaponMoveRef.moves.map(function(m, mi) {
        var coeffText = m.damage.map(function(v) { return v + '%'; }).join(' + ');
        var extraNote = (m.damage.length > 1 ? m.damage.length + '段，每段独立命中/结算护甲与伤害；' : '') + '表列射程加成 +' + m.rangeBonus + '、最多 ' + m.maxTargets + ' 目标（本地1v1只结算当前单个目标，不应用这两个字段）。';
        var tip = '当前武器技能：' + actionSkillText + '。官方招式「' + m.name + '」：' + (m.description || '') + ' 伤害倍率 ' + coeffText + '。' + extraNote;
        return '<button type="button" class="battle-action-btn move-btn ' + (mi === 0 ? 'primary' : 'power') + '" title="' + esc(tip) + '" onclick="ST.ui.combatAction(\'move:' + escJsStr(m.name) + '\')"' + disabled + '><span>' + esc(m.name) + '</span><small>' + esc(actionSkillName) + ' · 官方倍率 ' + esc(coeffText) + (m.damage.length > 1 ? '（' + m.damage.length + '段独立命中）' : '') + ' · 每段命中 ' + hitNormal + '% · 当前瞄准：' + esc(displayAim(combatRuntime.aim)) + ' · 武器技能 ' + esc(actionSkillText) + ' 计入伤害/XP</small></button>';
      }).join('');
    } else if (martialMoves.length) {
      actionButtonsHtml = martialMoves.map(function(m, mi) {
        var coeffText = m.damage.map(function(v) { return v + '%'; }).join(' + ');
        var weightText = m.maxWeight === 0 ? '仅空载（负重≤0%）' : (m.maxWeight < 999 ? '负重≤' + m.maxWeight + '%' : '负重≤999%');
        var needs = '武术' + m.requiredSkill + ' · ' + weightText + ' · 需肢体：' + m.limbs.join('、');
        var martialExtra = (m.damage.length > 1 ? m.damage.length + '段独立命中；' : '') + 'AI出招概率乘数×' + m.probability + '；表列射程+' + m.rangeBonus + '。' + (m.noHead ? '低扫踢不会命中头部。' : '') + '范围/距离/多目标在本地1v1不模拟。徒手反伤每段都会结算：命中按目标护甲材质，被格挡5切1晕，被闪避0切1晕（均为武术与韧性0级时的基准）；自身护甲「拳头保护」可减免，机械肢体与骨人免疫。';
        var tip = '当前武术：' + actionSkillText + '。官方武术招式「' + m.name + '」：' + (m.description || '') + ' 伤害倍率 ' + coeffText + '。' + needs + '。' + martialExtra;
        return '<button type="button" class="battle-action-btn move-btn ' + (mi === 0 ? 'primary' : 'power') + '" title="' + esc(tip) + '" onclick="ST.ui.combatAction(\'move:' + escJsStr(m.name) + '\')"' + disabled + '><span>' + esc(m.name) + '</span><small>武术 · 官方倍率 ' + esc(coeffText) + (m.damage.length > 1 ? '（' + m.damage.length + '段独立命中）' : '') + ' · ' + esc(needs) + ' · 每段命中 ' + hitNormal + '% · 武术 ' + esc(actionSkillText) + ' 计入伤害/XP</small></button>';
      }).join('');
    } else {
      actionButtonsHtml = '<div class="form-hint">当前武术等级、负重占用或可用肢体没有符合的已启用招式；可以撤离或调整装备、负重、伤势。</div>';
    }
    var actionBtns = actionButtonsHtml + '<button type="button" class="battle-action-btn flee" onclick="ST.ui.combatAction(\'flee\')"' + disabled + '><span>撤离</span><small>成功率 ' + flee + '% · 失败会让对手白打一轮</small></button>';
    var moveListHtml = '';
    if (weaponMoveRef) {
      moveListHtml = '<span class="battle-move-list">《武器技能》' + esc(actionSkillName) + '已收录招式：' + weaponMoveRef.moves.map(function(m) { return '<b title="' + esc(m.description || m.name) + '">' + esc(m.name) + '</b><small>' + esc(m.damage.join('+')) + '%</small>'; }).join('、') + '（所需技能 ' + esc(weaponMoveRef.moves[0].requiredSkill) + '，均无解锁等级门槛）。上方每个招式都是独立按钮；多段招式的每一段分别判定命中、护甲、伤害与XP。射程加成/最多目标数在1v1原型中不结算。</span>';
    } else if (actionSkillName === '武术') {
      moveListHtml = '<span class="battle-move-list">《武术》招式随武术等级解锁、部分会随等级提高被淘汰；还受最大负重与所需肢体限制，只显示当前可用的已启用招式（原始表已停用废案不显示）。多段武术招式的每一段分别判定命中、护甲、伤害与XP；范围/距离/最多目标数在本地1v1原型中不结算。</span>';
    }
    var logs = b.log.slice(-14).map(function(e) { return '<div class="battle-log-line ' + esc(e.actor) + ' ' + esc(e.kind) + '">' + esc(e.text).replace(/\n/g, '<br>') + '</div>'; }).join('');
    var hint = '<div class="battle-tip route">本次命中判定：你的 <b>' + esc(hitDetail.attackSkill) + ' ' + esc(hitDetail.attackValue) + '</b> 对敌方 <b>' + esc(hitDetail.defenseSkill) + ' ' + esc(hitDetail.defenseValue) + '</b>。' +
      (hitDetail.defenderUnarmed ? '目标徒手，只能用躲闪。' : '目标持械，只能用近战防御格挡，不会用躲闪。') +
      ' 同级基础格挡 ' + Math.round(hitDetail.blockChance * 100) + '%，叠加瞄准/武器/速度等修正后最终命中 ' + hitNormal + '%。' + speedHint + ' ' +
      '<span class="battle-weapon-route">' + (actionSkillName === '武术' ? '当前武术伤害技能' : '当前武器伤害技能') + '：<b>' + esc(actionSkillName) + ' ' + esc(Math.round(actionSkillNumber * 100) / 100) + '</b>；所有可用招式都用该技能计算伤害并增加其经验，命中率则按上面的近战攻击判定。' + moveListHtml + '</span></div>';
    var partyHtml = renderBattleUnitCard(b.player, 'player', b);
    if (b.ally) partyHtml = '<div class="battle-party">' + partyHtml + renderBattleUnitCard(b.ally, 'ally', b) + '</div>';
    var fieldHtml = '<div class="battle-field' + (b.ally ? ' battle-field-team' : '') + '">' + partyHtml + '<div class="battle-vs">VS</div>' + renderBattleUnitCard(b.enemy, 'enemy', b) + '</div>';
    el.innerHTML = '<div class="battle-arena">' +
      '<div class="battle-arena-head"><div><span class="battle-round-label">ROUND ' + esc(b.round) + '</span><span class="battle-arena-subtitle">试炼场 · ' + esc(b.enemy.title || b.enemy.name) + '</span></div><span class="battle-arena-subtitle">战斗进行中 · 暂时无法操作其他页面</span></div>' +
      fieldHtml +
      '<div class="battle-command-panel panel-card"><div class="battle-aim-label">瞄准部位 <span>（非随机瞄准会降低命中率；点击选择后使用下方任一武器招式）</span></div><div class="battle-aim-grid">' + aimBtns + '</div>' + hint + '<div class="battle-action-grid">' + actionBtns + '</div></div>' +
      '<div class="battle-log-panel panel-card"><div class="panel-title"><span>战斗日志</span><span class="mono" style="font-size:.68rem;color:var(--text-dim);">种子 ' + esc(String(b.seed).slice(-6)) + ' · 本地结算</span></div><div class="battle-log" id="battleLog">' + (logs || '<div class="battle-log-line system">战斗即将开始。</div>') + '</div></div>' +
      '</div>';
    var logEl = document.getElementById('battleLog'); if (logEl) logEl.scrollTop = logEl.scrollHeight;
  }

  async function saveBattleRecord(battle) {
    try { await idb.put('battles', battle); }
    catch (e) { console.warn('[Battle] persist failed:', e); }
  }

  async function launchBattleFromDef(enemyDef, seed, allyDef) {
    try {
      var check = enemyDef && enemyDef.animal === true
        ? (window.KenshiAnimalCombat ? window.KenshiAnimalCombat.validateEnemyDef(enemyDef) : { ok:false, errors:['动物战斗模块尚未加载'] })
        : window.KenshiCombatNpc.validate(enemyDef);
      if (!check.ok) throw new Error(check.errors.join('；'));
      var session = chatMgr.getActive();
      if (!session) throw new Error('当前没有存档角色');
      var opts = { sessionId: session.id };
      if (typeof seed === 'number' && Number.isFinite(seed)) opts.seed = seed;
      if (allyDef) opts.allyDef = allyDef;
      var battle = window.KenshiCombat.createBattleWithEnemyDef(varMgr.getState(), enemyDef, opts);
      combatRuntime.battle = battle;
      combatRuntime.aim = '躯干';
      await saveBattleRecord(battle);
      window.switchView('battle');
      renderBattle();
      showToast('进入试炼场：' + battle.enemy.name, 'ok');
    } catch (e) { showToast('无法进入战斗：' + e.message, 'err'); }
  }

  async function loadBattleRecord() {
    try {
      var saved = await idb.get('battles', 'active_battle');
      if (!saved || saved.version !== 1 || !saved.player || !saved.enemy) return null;
      if (saved.sessionId && (!chatMgr.getActive() || saved.sessionId !== chatMgr.activeId)) return null;
      combatRuntime.battle = saved;
      return saved;
    } catch (e) { console.warn('[Battle] load failed:', e); return null; }
  }

  async function finalizeBattleOutcome(battle) {
    if (!battle || battle.applied) return;
    var session = chatMgr.getActive();
    if (!session || (battle.sessionId && session.id !== battle.sessionId)) { showToast('找不到这场战斗对应的存档，结果尚未应用', 'err'); return; }
    var newState = window.KenshiCombat.applyOutcomeToState(varMgr.getState(), battle);
    var xpResult = null;
    if (window.KenshiProgression) {
      try {
        xpResult = window.KenshiProgression.applyBattleXP(newState, battle);
        if (xpResult && xpResult.ok) { newState = xpResult.state; battle.xpAwards = xpResult.awards; battle.xpLevelUps = xpResult.levelUps; battle.xpSummary = xpResult.summary; }
        else xpResult = null;
      } catch (e) { console.warn('[Battle XP]', e); xpResult = null; }
    }
    var npcXpResult = null;
    if (window.KenshiNpcProgression) {
      try {
        npcXpResult = window.KenshiNpcProgression.applyBattleXP(newState, battle);
        if (npcXpResult && npcXpResult.ok && npcXpResult.results.length) {
          newState = npcXpResult.state;
          if (npcXpResult.enemyDef) battle.enemyDef = npcXpResult.enemyDef;
          if (npcXpResult.allyDef) battle.allyDef = npcXpResult.allyDef;
          battle.npcXpSummary = npcXpResult.summary;
        } else npcXpResult = null;
      } catch (e) { console.warn('[NPC Battle XP]', e); npcXpResult = null; }
    }
    var battleSummary = '试炼场战斗：' + window.KenshiCombat.resultLabel(battle.status) + '（' + battle.enemy.name + '，' + battle.roundsPlayed + ' 回合）';
    var battleSummaryAppend = window.KenshiStorySummary ? window.KenshiStorySummary.appendEntry(newState, battleSummary) : { ok: false };
    if (battleSummaryAppend.ok) newState = battleSummaryAppend.state;
    varMgr.setState(newState, true);
    var report = window.KenshiCombat.formatReport(battle);
    if (xpResult && xpResult.awards && xpResult.awards.length) report += '\n\n【技能成长】\n' + xpResult.summary;
    if (npcXpResult && npcXpResult.summary) report += '\n\n【NPC成长】\n' + npcXpResult.summary;
    battle.applied = true;
    session.messages.push({
      role: 'assistant', content: report, raw: report,
      sum: battleSummary,
      summaryRecorded: !!battleSummaryAppend.ok,
      summaryIndex: battleSummaryAppend.index,
      variablesAfter: window.Kenshi_MVUEngine.deepClone(varMgr.getState()), timestamp: Date.now(),
      generatedBy: 'combat-engine', combatReport: true
    });
    try { await chatMgr.saveSession(session); } catch (e) { console.warn('[Battle] chat save failed:', e); }
    recordBattleStats(battle);
    await saveBattleRecord(battle);
    renderAll();
  }

  function renderQuickActions() {
    var box = document.getElementById('quickActions');
    if (!box) return;
    var items = [
      '观察四周环境与可疑人物',
      '前往附近酒吧打听情报',
      '查看自身伤势并包扎',
      '寻找附近的铜矿/铁矿',
      '选择种族：人类-绿原之子-男'
    ];
    box.innerHTML = items.map(function(t) {
      return '<button class="quick-btn" onclick="window.ST.ui.fillAction(\'' + esc(t) + '\')">' + esc(t) + '</button>';
    }).join('');
  }

  function renderAll() {
    renderStory();
    renderStatus();
    renderAttributes();
    renderInventory();
    renderSocial();
    renderLocation();
    renderMap();
    renderBattle();
    updateStartScreenState();
    updateApiDot();
  }

  // ==================== 发送消息 & 流式生成 ====================
  async function sendMessage(overrideText) {
    if (isGenerating) return;
    if (activeBattleInProgress()) { showToast('战斗进行中，请先完成或撤离战斗，再让 AI 继续剧情', 'err'); window.switchView('battle'); return; }
    var inputEl = document.getElementById('aiInput');
    var text = overrideText !== undefined ? String(overrideText).trim() : (inputEl ? inputEl.value.trim() : '');
    if (!text) return;

    if (!settings.primaryUrl || !settings.primaryKey || !settings.primaryModel) {
      showToast('请先在「系统设置」中配置 API Key 与模型', 'err');
      ST.ui.openSettings();
      return;
    }

    var session = chatMgr.getActive();
    if (!session) session = await chatMgr.createFromOpening(window.KENSHI_OPENINGS[0]);

    if (inputEl && overrideText === undefined) inputEl.value = '';
    isGenerating = true;
    activeAbort = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var sendBtn = document.getElementById('sendBtn');
    var stopBtn = document.getElementById('stopBtn');
    var statusEl = document.getElementById('storyStatus');
    if (sendBtn) { sendBtn.disabled = true; sendBtn.textContent = '生成中…'; }
    if (stopBtn) stopBtn.style.display = 'inline-block';

    // Build messages before appending user turn to avoid duplication
    var __sentReceiptIds = window.KenshiLocalReceipts ? window.KenshiLocalReceipts.ids(session) : [];
    var assembled = assembler.buildMessages(session, text, settings, currentPreset);
    if (statusEl) statusEl.textContent = '世界书命中 ' + assembled.matchedLore.entries.length + ' 条 (' + assembled.matchedLore.usedTokens + ' tok)' + (assembled.worldContext && assembled.worldContext.matched ? ' · 场景包 ' + assembled.worldContext.chars + ' 字符' : '') + ' · 正在请求 AI…';

    var userMsg = { role: 'user', content: text, timestamp: Date.now() };
    var aiMsg = { role: 'assistant', content: '……', raw: '', timestamp: Date.now() };
    session.messages.push(userMsg, aiMsg);
    renderStory('bottom');

    try {
      var narrationPlayerName = getNarrationPlayerName(varMgr.getState());
      var res = await router.generate(assembled.messages, function(full) {
        var partial = parser.parse(full);
        aiMsg.raw = full;
        aiMsg.content = normalizeNarrationAliases(partial.story || '……', narrationPlayerName);
        renderStory();
      }, activeAbort ? activeAbort.signal : undefined);

      var finalParsed = parser.parse(res.text);
      aiMsg.raw = normalizeNarrationAliases(res.text, narrationPlayerName);
      aiMsg.content = normalizeNarrationAliases(finalParsed.story || res.text, narrationPlayerName);
      aiMsg.sum = normalizeNarrationAliases(finalParsed.sum, narrationPlayerName);
      aiMsg.thinking = finalParsed.thinking;
      aiMsg.apiUsed = res.apiUsed;

      var updateText = finalParsed.update || '';
      var updateCommandCount = window.Kenshi_MVUEngine.extractCommands(updateText).length;
      // Models sometimes finish the story and forget the separate <update> block. Ask for one
      // focused repair turn instead of silently leaving the whole status panel stale.
      if (!updateCommandCount) {
        try {
          var repairMessages = assembled.messages.concat([
            { role: 'assistant', content: normalizeNarrationAliases(res.text, narrationPlayerName) },
            { role: 'user', content: '系统校验（不是玩家剧情输入）：上一条回复没有给出可执行的 <update> 变量命令。请只根据上一条回复正文和当前 stat_data，补发一个单独的 <update>...</update> 块。只写确实发生的状态变化，沿用原有命令语法；不要重写故事，不要输出 <zhengwen>、<sum> 或其他文字；如果确实没有状态变化，只输出 <update></update>。' }
          ]);
          var repairRes = await router.generate(repairMessages, function(full) { aiMsg.mvuRepairRaw = full; }, activeAbort ? activeAbort.signal : undefined);
          var repairParsed = parser.parse(repairRes.text || '');
          var repairedUpdate = repairParsed.update || repairRes.text || '';
          if (window.Kenshi_MVUEngine.extractCommands(repairedUpdate).length > 0) {
            updateText = repairedUpdate;
            aiMsg.mvuRepaired = true;
          } else {
            aiMsg.mvuMissing = true;
            aiMsg.mvuRepairError = '补发回复中仍没有可执行的变量命令';
          }
        } catch (repairErr) {
          if (repairErr && repairErr.name === 'AbortError') throw repairErr;
          aiMsg.mvuMissing = true;
          aiMsg.mvuRepairError = repairErr && repairErr.message ? repairErr.message : String(repairErr);
        }
      }
      // The summary timeline is owned by the local app, not by AI-authored MVU commands.
      var summaryBeforeAi = window.KenshiStorySummary ? window.KenshiStorySummary.entries(varMgr.getState()) : null;
      aiMsg.updateText = updateText;
      if (updateText) {
        var report = varMgr.applyMvuUpdate(updateText);
        if (summaryBeforeAi && report && Array.isArray(report.applied)) {
          var blockedSummaryWrites = report.applied.filter(function(a) { return a && typeof a.path === 'string' && (a.path === '剧情总结' || a.path.indexOf('剧情总结.') === 0 || a.path.indexOf('剧情总结[') === 0); });
          if (blockedSummaryWrites.length) {
            report.applied = report.applied.filter(function(a) { return blockedSummaryWrites.indexOf(a) === -1; });
            report.blockedSummaryWrites = blockedSummaryWrites;
            report.warnings.push('剧情总结由本地程序维护；已忽略AI对该字段的 ' + blockedSummaryWrites.length + ' 条写入，程序仍会在本回合追加一条摘要。');
          }
        }
        aiMsg.mvuReport = report;
        if (report.errors.length) {
          showToast('MVU 有 ' + report.errors.length + ' 条命令失败，请展开 <update> 查看', 'err');
        } else if (report.applied.length) {
          showToast((aiMsg.mvuRepaired ? 'AI 漏发状态更新，已自动补全并应用 ' : '已应用 ') + report.applied.length + ' 条状态更新', 'ok');
        }
      }
      if (aiMsg.mvuMissing) showToast('AI 本回合没有给出可执行的变量更新' + (aiMsg.mvuRepairError ? '：' + aiMsg.mvuRepairError : '，状态保持不变'), 'err');
      if (window.KenshiStorySummary) {
        var settledState = varMgr.getState();
        if (summaryBeforeAi) settledState[window.KenshiStorySummary.FIELD] = summaryBeforeAi.slice();
        var summaryAppend = window.KenshiStorySummary.appendEntry(settledState, window.KenshiStorySummary.entryTextForMessage(aiMsg));
        if (summaryAppend.ok) {
          varMgr.setState(summaryAppend.state, false);
          aiMsg.summaryRecorded = true;
          aiMsg.summaryIndex = summaryAppend.index;
        }
      }
    if (window.KenshiLocalReceipts) { var __clearedReceipts=window.KenshiLocalReceipts.clearSent(session,__sentReceiptIds); if(__clearedReceipts)aiMsg.localReceiptsDelivered=__clearedReceipts; }
      aiMsg.variablesAfter = window.Kenshi_MVUEngine.deepClone(varMgr.getState());
      await chatMgr.saveSession(session);
      if (statusEl) statusEl.textContent = '本回合完成 · 世界书 ' + assembled.matchedLore.usedTokens + ' tok';
    } catch (err) {
      if (err && err.name === 'AbortError') {
        aiMsg.content = (aiMsg.content && aiMsg.content !== '……' ? aiMsg.content : '') + '\n[已手动停止生成]';
        showToast('已停止生成', '');
        if (statusEl) statusEl.textContent = '已停止生成';
      } else {
        aiMsg.content = '[请求失败] ' + err.message;
        showToast('API 请求失败: ' + err.message, 'err');
        if (statusEl) statusEl.textContent = '请求失败';
      }
    } finally {
      isGenerating = false;
      activeAbort = null;
      if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = '发送'; }
      if (stopBtn) stopBtn.style.display = 'none';
      renderAll();
    }
  }

  // ==================== 弹窗与交互控制器 (ST.ui) ====================
  var ST_UI = {
    setCombatAim: function(aim) {
      if (!combatRuntime.battle || combatRuntime.battle.status !== 'active') return;
      combatRuntime.aim = aim || 'random';
      renderBattle();
    },
    generateNpcCandidate: function(tier, seed) {
      if (activeBattleInProgress()) { showToast('战斗进行中，不能生成新对手', 'err'); return; }
      if (!window.KenshiCombatNpc) { showToast('NPC 生成器未加载', 'err'); return; }
      var t = Number(tier);
      if ([1, 2, 3].indexOf(t) === -1) t = Math.floor(Math.random() * 3) + 1;
      var s = typeof seed === 'number' && Number.isFinite(seed) ? seed >>> 0 : ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
      try {
        var def = window.KenshiCombatNpc.generate({ seed: s, tier: t });
        combatRuntime.generatedNpc = def;
        saveGeneratedNpc(def);
        renderBattle();
        showToast('已生成新对手：' + def.name + '（' + def.difficultyLabel + '）', 'ok');
      } catch (e) { showToast('NPC 生成失败：' + e.message, 'err'); }
    },
    generateAiNpc: async function() {
      if (activeBattleInProgress()) { showToast('战斗进行中，不能生成新对手', 'err'); return; }
      if (combatRuntime.aiGenerating) return;
      if (isGenerating) { showToast('AI 正在生成剧情，请稍后再让 AI 生成对手', 'err'); return; }
      if (!window.KenshiCombatNpcAi) { showToast('AI NPC 适配器未加载', 'err'); return; }
      if (!settings.primaryUrl || !settings.primaryKey || !settings.primaryModel) { showToast('请先在「系统设置」配置主 API，再使用 AI 生成对手', 'err'); return; }
      var input = document.getElementById('battleAiPrompt');
      var requested = input ? String(input.value || '').trim().slice(0, 320) : '';
      combatRuntime.aiPrompt = requested;
      var seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
      combatRuntime.aiGenerating = true;
      renderBattle();
      try {
        var messages = window.KenshiCombatNpcAi.buildMessages(varMgr.getState(), requested, seed);
        var result = await router.generate(messages, null);
        var parsed = window.KenshiCombatNpcAi.parseResponse(result && result.text, seed);
        if (!parsed.ok) throw new Error(parsed.error);
        parsed.def.aiModel = result.apiUsed || settings.primaryModel || 'unknown';
        combatRuntime.generatedNpc = parsed.def;
        combatRuntime.aiPrompt = '';
        saveGeneratedNpc(parsed.def);
        showToast('AI 已生成剧情对手：' + parsed.def.name, 'ok');
      } catch (e) {
        console.warn('[Battle AI NPC]', e);
        showToast('AI 生成失败：' + String(e && e.message || e).slice(0, 120) + '。可先用本地按钮生成。', 'err');
      } finally {
        combatRuntime.aiGenerating = false;
        renderBattle();
      }
    },
    startGeneratedBattle: async function(seed) {
      if (isGenerating) { showToast('AI 正在生成剧情，请稍后再进入试炼场', 'err'); return; }
      if (activeBattleInProgress()) { showToast('当前已有一场进行中的战斗', 'err'); window.switchView('battle'); return; }
      if (!combatRuntime.generatedNpc) combatRuntime.generatedNpc = loadGeneratedNpc();
      if (!combatRuntime.generatedNpc) { showToast('请先生成一名本地挑战者', 'err'); return; }
      await launchBattleFromDef(combatRuntime.generatedNpc, seed, buildSelectedAllyDef());
    },
    rematchBattle: async function() {
      var b = combatRuntime.battle;
      if (!b || b.status === 'active') return;
      var def = b.enemyDef || (b.enemyId ? window.KenshiCombatData.getEnemy(b.enemyId) : null);
      if (!def) { showToast('找不到原对手的定义，无法重赛', 'err'); return; }
      await launchBattleFromDef(def, undefined, b.allyDef || null);
    },
    recruitDefeatedEnemy: async function() {
      var b = combatRuntime.battle;
      if (!b || b.status !== 'victory') { showToast('只有赢下试炼后，才能向生成对手发出同行邀请', 'err'); return; }
      if (b.recruitDecision) { showToast(b.recruitDecision === 'recruited' ? '这名对手已经加入队伍' : '你已经放对方离开了', 'err'); return; }
      if (!b.applied) { showToast('请先完成战斗结算', 'err'); return; }
      var session = chatMgr.getActive();
      if (!session || (b.sessionId && session.id !== b.sessionId)) { showToast('找不到对应的当前存档', 'err'); return; }
      var result = window.KenshiCombatNpc.recruitDefeatedEnemy(varMgr.getState(), b);
      if (!result.ok) { showToast(result.error, 'err'); return; }
      var newState = result.state;
      var recruitSummary = '试炼后招揽：' + result.relation['姓名'] + ' 成为同伴';
      var recruitSummaryAppend = window.KenshiStorySummary ? window.KenshiStorySummary.appendEntry(newState, recruitSummary) : { ok: false };
      if (recruitSummaryAppend.ok) newState = recruitSummaryAppend.state;
      varMgr.setState(newState, true);
      var content = '【角色互动 · 试炼后招揽】\n' + b.enemy.name + '（' + b.enemy.title + '）在试炼中败下阵来。你伸手把对方拉起，邀请其同行。\n对方沉默片刻，最终点头，加入了你的旅途。\n新增同伴：' + result.relation['姓名'] + '；关系类型：同伴；好感度：35；位置：' + result.relation['位置'] + '。可在试炼场选择为助战同伴。';
      session.messages.push({ role: 'assistant', content: content, raw: content, sum: recruitSummary, summaryRecorded: !!recruitSummaryAppend.ok, summaryIndex: recruitSummaryAppend.index, variablesAfter: window.Kenshi_MVUEngine.deepClone(newState), timestamp: Date.now(), generatedBy: 'combat-interaction' });
      b.recruitDecision = 'recruited';
      b.recruitedRelationIndex = result.relationIndex;
      try { await chatMgr.saveSession(session); } catch (e) { console.warn('[Battle] recruit chat save failed:', e); }
      await saveBattleRecord(b);
      renderAll();
      renderBattle();
      showToast('已将 ' + result.relation['姓名'] + ' 收为同伴', 'ok');
    },
    dismissDefeatedEnemy: async function() {
      var b = combatRuntime.battle;
      if (!b || b.status !== 'victory') return;
      if (b.recruitDecision) return;
      b.recruitDecision = 'dismissed';
      await saveBattleRecord(b);
      renderBattle();
      showToast('你放 ' + b.enemy.name + ' 离开了', '');
    },
    combatAction: async function(action) {
      if (combatRuntime.busy) return;
      var b = combatRuntime.battle;
      if (!b || b.status !== 'active') return;
      combatRuntime.busy = true;
      try {
        var next = window.KenshiCombat.playerAction(b, action, combatRuntime.aim);
        combatRuntime.battle = next;
        if (combatRuntime.aim !== 'random' && (!next.enemy.limbs[combatRuntime.aim] || next.enemy.limbs[combatRuntime.aim].value <= 0)) combatRuntime.aim = 'random';
        if (next.status === 'active') await saveBattleRecord(next);
        else { await saveBattleRecord(next); await finalizeBattleOutcome(next); }
      } catch (e) { showToast('战斗结算失败：' + e.message, 'err'); }
      finally { combatRuntime.busy = false; renderBattle(); }
    },
    finalizeCurrentBattle: async function() {
      var b = combatRuntime.battle;
      if (!b || b.status === 'active') return;
      combatRuntime.busy = true;
      try { await finalizeBattleOutcome(b); } catch (e) { showToast('战斗结算失败：' + e.message, 'err'); }
      finally { combatRuntime.busy = false; renderBattle(); renderAll(); }
    },
    leaveBattle: async function() {
      var b = combatRuntime.battle;
      if (b && b.status === 'active') { showToast('战斗尚未结束。请继续战斗，或用「撤离」结束。', 'err'); return; }
      combatRuntime.battle = null; combatRuntime.aim = '躯干';
      try { await idb.del('battles', 'active_battle'); } catch (e) {}
      renderBattle(); window.switchView('story'); renderAll();
    },
    clearBattleResult: async function() {
      var b = combatRuntime.battle;
      if (!b || b.status === 'active') return;
      combatRuntime.battle = null; combatRuntime.aim = '躯干';
      try { await idb.del('battles', 'active_battle'); } catch (e) {}
      renderBattle();
    },
    clearBattleStats: function() {
      if (!confirm('确定清除本机的试炼统计吗？不会影响角色存档或战斗记录。')) return;
      try { localStorage.removeItem(BATTLE_STATS_KEY); } catch (e) {}
      showToast('本机试炼统计已清除', 'ok');
      renderBattle();
    },
    setBattleAlly: function(index) {
      if (activeBattleInProgress()) { showToast('战斗进行中，不能更换助战同伴', 'err'); return; }
      if (index === null || index === undefined || index === 'null') {
        combatRuntime.allyRelationIndex = null;
        renderBattle();
        return;
      }
      var n = Number(index);
      var candidates = window.KenshiCombatNpc ? window.KenshiCombatNpc.companionCandidates(varMgr.getState()) : [];
      if (!Number.isInteger(n) || !candidates.some(function(c) { return c.index === n; })) { showToast('该人物当前不能作为助战同伴', 'err'); return; }
      combatRuntime.allyRelationIndex = n;
      renderBattle();
    },
    equipWeaponFromInventory: async function(itemName, slot) {
      return commitEquipmentChange(function(st) { return equipWeaponInState(st, itemName, slot); });
    },
    unequipWeapon: async function(slot) {
      return commitEquipmentChange(function(st) { return unequipWeaponInState(st, slot); });
    },
    equipArmorFromInventory: async function(itemName) {
      return commitEquipmentChange(function(st) { return equipArmorInState(st, itemName); });
    },
    unequipArmor: async function(slot) {
      return commitEquipmentChange(function(st) { return unequipArmorInState(st, slot); });
    },
    equipBackpackFromInventory: async function(itemName) {
      return commitEquipmentChange(function(st) { return equipBackpackInState(st, itemName); });
    },
    unequipBackpack: async function() {
      return commitEquipmentChange(function(st) { return unequipBackpackInState(st); });
    },
    switchInventoryTab: function(tab) {
      if (['equipment', 'backpack', 'limbs'].indexOf(tab) === -1) return;
      inventorySubView = tab;
      renderInventory();
    },
    switchLocationTab: function(tab) {
      if (['people', 'environment'].indexOf(tab) === -1) return;
      locationSubView = tab;
      renderLocation();
    },
    rememberNpcDetailState: function(detailsEl) {
      rememberNpcDetailState(detailsEl);
    },
    locationEnvironmentAction: function(kind, index) {
      if (isGenerating) { showToast('AI 正在生成剧情，请稍后再尝试环境互动', 'err'); return; }
      if (activeBattleInProgress()) { showToast('战斗进行中，不能进行环境互动', 'err'); return; }
      var envTexts = {
        look: '观察当前环境：看清天气、光线、地形、掩体、声响以及任何可互动或可利用的事物。',
        track: '搜索当前地点周围的踪迹：留意足迹、血迹、遗落物、气味和可疑动静，判断是否有敌人或动物靠近。',
        forage: '在附近搜寻可拾取的物资、食物、水源或可用材料，并留意是否惊动附近的生物。',
        hide: '利用周围地形寻找掩体并隐蔽观察，留意附近人物、敌人和动物的动向。',
        rest: '在附近找一处相对安全的位置短暂歇息，留意时间、饥饿、体力与周围环境的变化。',
      cityAsk: '在当前城镇里观察人群并打听消息、行情、可招募者、调停人与附近危险。',
      shopBrowse: '查看当前商铺的货架、价格、品质与店主库存，比较后再决定是否交易。',
      barTalk: '在酒吧向酒保、酒客和佣兵打听传闻、行情、可招募者及附近危险。',
      stealth: '在当前环境中尝试潜行：结合有效潜行、光线、掩体与附近人物的警觉来决定结果。'
      };
    if (kind === 'loot') { var rel = Array.isArray(varMgr.getState()['人际关系']) ? varMgr.getState()['人际关系'][index] : null; if (!rel) { showToast('目标已不在当前记录中','err'); return; } var down = Number(rel['健康']) <= 0 || /昏迷|死亡/.test(String(rel['战斗状态'] && rel['战斗状态']['状态'] || '')) || (rel['潜行交互'] && rel['潜行交互']['状态'] === '昏迷'); if (!down) { showToast('目标仍然清醒，不能当作倒地目标搜刮','err'); return; } this.fillAction('搜刮倒地的' + String(rel['姓名'] || '目标') + '：检查并拿取可搜刮的物品，留意他是否还有气息。'); return; }
    if (!envTexts[kind]) return;
    this.fillAction(envTexts[kind]);
    },
    installLimb: async function(slot, itemName) {
      return commitEquipmentChange(function(st) { return installLimbInState(st, slot, itemName); });
    },
    unequipLimb: async function(slot) {
      return commitEquipmentChange(function(st) { return unequipLimbInState(st, slot); });
    },
    startContinue: function() {
      var active = chatMgr.getActive();
      if (!active) { showToast('还没有可继续的存档，请先选择「新的游戏」', 'err'); return; }
      enterGame();
      window.switchView(activeBattleInProgress() ? 'battle' : 'story');
      showToast(activeBattleInProgress() ? '继续试炼场战斗：' + active.title : '继续冒险：' + active.title, 'ok');
    },
    startNewGame: function() {
      if (activeBattleInProgress()) { showToast('战斗进行中，不能开始新游戏。请先完成或撤离当前战斗。', 'err'); window.switchView('battle'); return; }
      if (combatRuntime.battle) { combatRuntime.battle = null; try { idb.del('battles', 'active_battle').catch(function() {}); } catch (e) {} }
      this.closeArchiveManager();
      this.openCharacterCreation();
    },
    openCharacterCreation: function() {
      creationState = { openingId: null, raceCategory: null, race: null, profileVisible: false };
      var clearName = document.getElementById('creationName'); if (clearName) clearName.value = '';
      var clearGender = document.getElementById('creationGender'); if (clearGender) clearGender.value = '男';
      var clearAge = document.getElementById('creationAge'); if (clearAge) clearAge.value = '20';
      var clearLooks = document.getElementById('creationLooks'); if (clearLooks) clearLooks.value = '';
      var clearPersonality = document.getElementById('creationPersonality'); if (clearPersonality) clearPersonality.value = '';
      var hiddenRace = document.getElementById('creationRace'); if (hiddenRace) hiddenRace.value = '';
      var cats = document.getElementById('creationRaceCategories'); if (cats) cats.innerHTML = '';
      var branches = document.getElementById('creationRaceBranches'); if (branches) branches.innerHTML = '';
      var branchWrap = document.getElementById('creationRaceBranchesWrap'); if (branchWrap) branchWrap.style.display = 'none';
      var raceInfo = document.getElementById('creationRaceInfo'); if (raceInfo) { raceInfo.innerHTML = ''; raceInfo.style.display = 'block'; }
      var summary = document.getElementById('creationOriginSummary'); if (summary) summary.innerHTML = '';
      var profOrigin = document.getElementById('creationProfileOrigin'); if (profOrigin) profOrigin.innerHTML = '';
      this.renderCreationOpenings();
      var openingStep = document.getElementById('creationOpeningStep'); if (openingStep) openingStep.style.display = 'block';
      var profileStep = document.getElementById('creationProfileStep'); if (profileStep) profileStep.style.display = 'none';
      var details = document.getElementById('creationDetails'); if (details) details.style.display = 'none';
      var preview = document.getElementById('creationMvuPreview'); if (preview) preview.innerHTML = '';
      this.updateCreationProgress(false);
      var cs = document.getElementById('creationScreen');
      if (cs) { cs.style.display = 'block'; cs.scrollTop = 0; }
      var ss = document.getElementById('startScreen'); if (ss) ss.style.display = 'none';
      document.body.classList.add('pre-game', 'creating');
      document.querySelectorAll('.modal-overlay').forEach(function(m) { m.style.display = 'none'; });
    },
    closeCharacterCreation: function() {
      var cs = document.getElementById('creationScreen'); if (cs) cs.style.display = 'none';
      document.body.classList.remove('creating');
      showStartScreen();
    },
    updateCreationProgress: function(profileVisible) {
      var a = document.getElementById('creationProgressOpening');
      var b = document.getElementById('creationProgressProfile');
      if (a) { a.classList.toggle('active', !profileVisible); a.classList.toggle('done', !!profileVisible); }
      if (b) { b.classList.toggle('active', !!profileVisible); b.classList.toggle('done', false); }
    },
    renderCreationOpenings: function() {
      var grid = document.getElementById('creationOpeningGrid');
      if (!grid) return;
      grid.innerHTML = window.KENSHI_OPENINGS.map(function(op) {
        var active = op.id === creationState.openingId;
        return '<button type="button" class="opening-card creation-opening-card' + (active ? ' selected' : '') + '" onclick="ST.ui.selectCreationOpening(\'' + escJsStr(op.id) + '\')">' +
          '<div class="opening-head"><span class="opening-title">' + esc(op.title) + '</span><span class="opening-diff">' + esc(op.difficulty) + '</span></div>' +
          '<div class="opening-meta">出生地：' + esc(op.location) + '</div>' +
          '<div class="opening-meta">种族限制：' + esc(op.raceLimit) + '</div>' +
          '<div class="opening-desc">' + esc(op.summary) + '</div></button>';
      }).join('');
    },
    renderSelectedOriginDetails: function(op) {
      var el = document.getElementById('creationOriginSummary');
      if (!el || !op) return;
      var ov = op.overrides || {};
      var cats = ov['生命状态.开币'];
      var catsText = cats === undefined ? '—' : Number(cats).toLocaleString('en-US') + ' Cats' + (Number(cats) < 0 ? '（负债）' : '');
      var weapon = ov['装备状态.武器.主武器'] || '赤手空拳';
      var effects = Array.isArray(ov['当前状态效果']) ? ov['当前状态效果'] : [];
      var detailText = String(op.greeting || '').replace(/\n?（可输入[^\n]*?选择种族[^\n]*?）/g, '').trim();
      if (creationState.race === '骨人') {
        effects = effects.filter(function(x) { return !/(饥饿|挨饿|饥肠|饱食|疲劳|力竭|疲惫|困倦)/.test(String(x)); });
        detailText = skeletonGreeting(op.id, detailText);
      }
      var summaryText = openingSummaryForRace(op, creationState.race);
      var effectHtml = effects.length ? '<div class="opening-effect-tags">' + effects.map(function(x) { return '<span class="opening-effect-tag">' + esc(x) + '</span>'; }).join('') + '</div>' : '';
      var techHtml = op.initialTech ? '<div class="opening-tech-note"><span>初始科技</span><b>' + esc(op.initialTech) + '</b>' + (op.techUnlocks && op.techUnlocks.length ? '<em>解锁：' + esc(op.techUnlocks.join('、')) + '</em>' : '') + '</div>' : '';
      el.innerHTML =
        '<div class="opening-detail-layout">' +
          '<div class="opening-detail-main">' +
            '<div class="creation-origin-kicker">SELECTED ORIGIN // 已选择开局</div>' +
            '<div class="creation-origin-headline"><h3>' + esc(op.title) + '</h3><span class="opening-diff">' + esc(op.difficulty) + '</span></div>' +
            '<p class="opening-desc">' + esc(summaryText) + '</p>' +
            '<div class="opening-fact-grid">' +
              '<div class="opening-fact"><span>难度</span><b>' + esc(op.difficulty) + '</b></div>' +
              '<div class="opening-fact"><span>游戏风格</span><b>' + esc(op.playStyle || '—') + '</b></div>' +
              '<div class="opening-fact"><span>英文名称</span><b>' + esc(op.englishName || '—') + '</b></div>' +
              '<div class="opening-fact"><span>初始开币</span><b>' + esc(catsText) + '</b></div>' +
              '<div class="opening-fact opening-fact-wide"><span>出生地</span><b>' + esc(op.location) + '</b></div>' +
              '<div class="opening-fact opening-fact-wide"><span>初始角色</span><b>' + esc((op.initialCharacters || []).join('、') || '—') + '</b></div>' +
              '<div class="opening-fact opening-fact-wide"><span>种族限制</span><b>' + esc(op.raceLimit) + '</b></div>' +
              '<div class="opening-fact opening-fact-wide"><span>初始武装</span><b>' + esc(weapon) + '</b></div>' +
            '</div>' +
            effectHtml +
            techHtml +
            '<div class="opening-detail-label">开局详细介绍</div>' +
            '<div class="opening-greeting-text">' + esc(detailText) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="opening-detail-actions"><button class="btn btn-accent creation-next-btn" id="creationNextBtn" onclick="ST.ui.goCreationProfile()">下一步：填写角色档案 →</button><button class="btn btn-outline" onclick="ST.ui.closeCharacterCreation()">返回标题</button></div>';
    },
    selectCreationOpening: function(id) {
      var op = window.KENSHI_OPENINGS.find(function(o) { return o.id === id; });
      if (!op) return;
      var same = creationState.openingId === id;
      creationState.openingId = id;
      if (!same) { creationState.raceCategory = null; creationState.race = null; }
      this.renderCreationOpenings();
      this.renderSelectedOriginDetails(op);
      var details = document.getElementById('creationDetails');
      if (details) details.style.display = 'block';
      this.renderRaceChooser();
      this.renderCreationPreview();
      if (details && typeof details.scrollIntoView === 'function') { try { details.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }
    },
    goCreationProfile: function() {
      var op = window.KENSHI_OPENINGS.find(function(o) { return o.id === creationState.openingId; });
      if (!op) { showToast('请先点击选择一个开局', 'err'); return; }
      creationState.profileVisible = true;
      var defaultNameInput = document.getElementById('creationName');
      if (defaultNameInput && !String(defaultNameInput.value || '').trim()) { var defaultName = randomOpeningDefaultName(op, creationState.race); if (defaultName) defaultNameInput.value = defaultName; }
      var openingStep = document.getElementById('creationOpeningStep'); if (openingStep) openingStep.style.display = 'none';
      var profileStep = document.getElementById('creationProfileStep'); if (profileStep) profileStep.style.display = 'block';
      this.updateCreationProgress(true);
      this.renderProfileOrigin();
      this.renderRaceChooser();
      this.renderCreationPreview();
      var cs = document.getElementById('creationScreen'); if (cs) cs.scrollTop = 0;
    },
    backToCreationOpenings: function() {
      creationState.profileVisible = false;
      var openingStep = document.getElementById('creationOpeningStep'); if (openingStep) openingStep.style.display = 'block';
      var profileStep = document.getElementById('creationProfileStep'); if (profileStep) profileStep.style.display = 'none';
      this.updateCreationProgress(false);
      var op = window.KENSHI_OPENINGS.find(function(o) { return o.id === creationState.openingId; });
      if (op) this.renderSelectedOriginDetails(op);
      var cs = document.getElementById('creationScreen'); if (cs) cs.scrollTop = 0;
    },
    renderProfileOrigin: function() {
      var el = document.getElementById('creationProfileOrigin');
      var op = window.KENSHI_OPENINGS.find(function(o) { return o.id === creationState.openingId; });
      if (!el || !op) return;
      var cats = op.overrides && op.overrides['生命状态.开币'];
      el.innerHTML = '<div class="creation-origin-kicker">ACTIVE ORIGIN // 当前开局</div>' +
        '<div class="creation-origin-headline"><h3>' + esc(op.title) + '</h3><span class="opening-diff">' + esc(op.difficulty) + '</span></div>' +
        '<div class="creation-profile-origin-meta">' + esc(op.location) + ' · 初始开币 ' + esc(cats === undefined ? '—' : Number(cats).toLocaleString('en-US') + ' Cats') + '</div>' +
        '<p class="opening-desc">' + esc(openingSummaryForRace(op, creationState.race)) + '</p>' +
        '<button class="btn btn-outline btn-sm" style="margin-top:9px;" onclick="ST.ui.backToCreationOpenings()">← 返回开局详情 / 重新选择</button>';
    },
    getRaceInfo: function(race) {
      var races = (window.KENSHI_CODEX && window.KENSHI_CODEX.races) || [];
      return races.find(function(r) { return r.value === race || r.name === race; }) || null;
    },
    renderRaceChooser: function() {
      var op = window.KENSHI_OPENINGS.find(function(o) { return o.id === creationState.openingId; });
      var el = document.getElementById('creationRaceCategories');
      if (!el) return;
      if (!op) { el.innerHTML = ''; return; }
      var allowed = getAllowedRacesForOpening(op);
      var cats = window.KENSHI_RACE_CATEGORIES || [];
      var validCats = cats.filter(function(cat) { return cat.branches.some(function(r) { return allowed.indexOf(r) !== -1; }); });
      if (creationState.raceCategory && !validCats.some(function(c) { return c.id === creationState.raceCategory; })) { creationState.raceCategory = null; creationState.race = null; }
      if (creationState.race && allowed.indexOf(creationState.race) === -1) creationState.race = null;
      if (!creationState.raceCategory) creationState.race = null;
      var categoryEls = cats.map(function(cat) {
        var okBranches = cat.branches.filter(function(r) { return allowed.indexOf(r) !== -1; });
        var disabled = !okBranches.length;
        var active = cat.id === creationState.raceCategory;
        return '<button type="button" class="race-category-btn' + (active ? ' active' : '') + '" data-race-category="' + esc(cat.id) + '" ' + (disabled ? 'disabled title="该开局不可选择此种族"' : 'onclick="ST.ui.selectRaceCategory(\'' + escJsStr(cat.id) + '\')"') + '>' +
          '<span class="race-cat-name">' + esc(cat.name) + '</span>' +
          '<span class="race-cat-hint">' + esc(disabled ? '此开局不可选' : cat.hint) + '</span>' +
          '<span class="race-cat-count">' + (okBranches.length > 1 ? okBranches.length + ' 个分支 ›' : (disabled ? '锁定' : '无分支')) + '</span></button>';
      }).join('');
      el.innerHTML = categoryEls;
      var wrap = document.getElementById('creationRaceBranchesWrap');
      var branchEl = document.getElementById('creationRaceBranches');
      var activeCat = cats.find(function(c) { return c.id === creationState.raceCategory; });
      if (activeCat && branchEl && wrap) {
        var options = activeCat.branches.filter(function(r) { return allowed.indexOf(r) !== -1; });
        if (options.length > 1) {
          wrap.style.display = 'block';
          branchEl.innerHTML = options.map(function(r) {
            var ri = this.getRaceInfo(r);
            return '<button type="button" class="race-branch-btn' + (creationState.race === r ? ' selected' : '') + '" data-race-branch="' + esc(r) + '" onclick="ST.ui.selectRaceBranch(\'' + escJsStr(r) + '\')">' +
              '<span>' + esc(ri ? ri.name : r) + '</span><small>' + esc(ri ? ri.traits : '') + '</small></button>';
          }, this).join('');
        } else { wrap.style.display = 'none'; branchEl.innerHTML = ''; }
      } else if (branchEl && wrap) { wrap.style.display = 'none'; branchEl.innerHTML = ''; }
      var hiddenRace = document.getElementById('creationRace'); if (hiddenRace) hiddenRace.value = creationState.race || '';
      this.renderRaceInfo();
    },
    selectRaceCategory: function(catId) {
      var op = window.KENSHI_OPENINGS.find(function(o) { return o.id === creationState.openingId; });
      if (!op) return;
      var cats = window.KENSHI_RACE_CATEGORIES || [];
      var cat = cats.find(function(c) { return c.id === catId; });
      if (!cat) return;
      var allowed = getAllowedRacesForOpening(op);
      var branches = cat.branches.filter(function(r) { return allowed.indexOf(r) !== -1; });
      if (!branches.length) { showToast('这个开局不能选择该种族', 'err'); return; }
      var sameCategory = creationState.raceCategory === catId;
      creationState.raceCategory = catId;
      if (!(sameCategory && branches.indexOf(creationState.race) !== -1)) creationState.race = branches.length === 1 ? branches[0] : null;
      this.renderRaceChooser();
      this.renderCreationPreview();
    },
    selectRaceBranch: function(race) {
      var op = window.KENSHI_OPENINGS.find(function(o) { return o.id === creationState.openingId; });
      if (!op) return;
      var cat = (window.KENSHI_RACE_CATEGORIES || []).find(function(c) { return c.id === creationState.raceCategory; });
      var allowed = getAllowedRacesForOpening(op);
      if (!cat || cat.branches.indexOf(race) === -1 || allowed.indexOf(race) === -1) { showToast('该种族分支不属于当前选择或此开局不可用', 'err'); return; }
      creationState.race = race;
      this.renderRaceChooser();
      this.renderCreationPreview();
    },
    renderRaceInfo: function() {
      var el = document.getElementById('creationRaceInfo');
      if (!el) return;
      el.style.display = 'block';
      if (!creationState.race) {
        el.innerHTML = '<div class="race-info-empty"><span>RACE DOSSIER</span>先选择种族类别' + (creationState.raceCategory ? '及具体分支' : '') + '，这里会显示详细种族信息、肢体耐久、食量、治疗倍率与特性。</div>';
        return;
      }
      var info = this.getRaceInfo(creationState.race);
      if (!info) { el.innerHTML = ''; return; }
      el.innerHTML = '<div class="race-info-head"><div><div class="race-info-kicker">RACE DOSSIER // 种族档案</div><h4>' + esc(info.name) + '</h4></div><span class="race-info-category">' + esc(info.category || '') + '</span></div>' +
        '<p class="race-info-detail">' + esc(info.detail || info.traits || '') + '</p>' +
        '<div class="race-stat-grid">' +
          '<div class="race-stat"><span>部位生命上限</span><b>' + esc(info.limbHpSummary || info.limbHp) + '</b></div>' +
          '<div class="race-stat"><span>饥饿倍率</span><b>' + esc(info.hunger) + '</b></div>' +
          '<div class="race-stat"><span>治疗倍率</span><b>' + esc(info.heal) + '</b></div>' +
        '</div>' +
        '<div class="race-info-traits"><span>种族特性</span>' + esc(info.traits || '—') + '</div>';
    },
    renderCreationPreview: function() {
      var preview = document.getElementById('creationMvuPreview');
      if (!preview) return;
      var op = window.KENSHI_OPENINGS.find(function(o) { return o.id === creationState.openingId; });
      if (!op) { preview.innerHTML = '<div class="form-hint">请先选择一个开局。</div>'; return; }
      var character = this.readCreationCharacter(true);
      var st = varMgr.buildInitialForOpening(op, character);
      var info = st['角色信息'] || {};
      var displayInfo = Object.assign({}, info);
      if (!character.name) displayInfo['姓名'] = '待填写';
      if (!character.race) displayInfo['种族'] = '待选择';
      var vit = st['生命状态'] || {};
      var weapon = st['装备状态'] && st['装备状态']['武器'] ? st['装备状态']['武器']['主武器'] : '无装备';
      var limbPreview = Object.keys(st['身体部位状态'] || {}).map(function(part) {
        var limb = st['身体部位状态'][part] || {};
        return part + ' ' + limb.value + '/' + limb.max;
      }).join(' · ');
      function line(path, val) { return '<div class="creation-kv"><span>' + esc(path) + '</span><b>' + esc(val === undefined || val === '' ? '—' : val) + '</b></div>'; }
      preview.innerHTML =
        '<div class="creation-preview-title">将写入的初始 MVU 变量预览</div>' +
        line('角色信息.姓名', displayInfo['姓名']) + line('角色信息.性别', displayInfo['性别']) + line('角色信息.种族', displayInfo['种族']) + line('角色信息.年龄', displayInfo['年龄']) +
        line('角色信息.位置', info['位置']) + line('生命状态.开币（Cats）', vit['开币'] !== undefined ? vit['开币'] : vit['信用点']) + line('装备状态.武器.主武器', weapon) +
        line('身体部位状态', limbPreview) +
        line('角色详情.总体概述', st['角色详情'] && st['角色详情']['总体概述']) +
        '<div class="form-hint">以上是合并「开局覆盖 + 当前填写内容」后的真实 stat_data 摘要；创建完成时会完整写入存档。</div>';
    },
    readCreationCharacter: function(allowEmpty) {
      function val(id) { var el = document.getElementById(id); return el ? el.value : ''; }
      var name = val('creationName').trim();
      var gender = val('creationGender') || '男';
      var race = val('creationRace');
      var ageRaw = val('creationAge');
      var age = Number(ageRaw);
      return { name: name, gender: gender, race: race, age: Number.isFinite(age) ? age : (allowEmpty ? 20 : undefined), looks: val('creationLooks').trim(), personality: val('creationPersonality').trim() };
    },
    confirmCharacterCreation: async function() {
      var op = window.KENSHI_OPENINGS.find(function(o) { return o.id === creationState.openingId; });
      if (!op) { showToast('请先点击选择一个开局', 'err'); return; }
      var character = this.readCreationCharacter(false);
      if (!character.name) { showToast('请填写角色名字', 'err'); var n = document.getElementById('creationName'); if (n) n.focus(); return; }
      if (Array.from(character.name).length > 24) { showToast('角色名字过长（最多 24 字符）', 'err'); return; }
      if ((window.KENSHI_GENDERS || ['男', '女']).indexOf(character.gender) === -1) { showToast('请选择角色性别', 'err'); return; }
      if (!character.race) { showToast(creationState.raceCategory ? '请继续选择种族分支' : '请先选择种族类别', 'err'); return; }
      var allowed = getAllowedRacesForOpening(op);
      if (allowed.indexOf(character.race) === -1) { showToast('这个开局不能选择该种族', 'err'); return; }
      if (!Number.isInteger(character.age) || character.age < 1 || character.age > 200) { showToast('请填写合理的角色年龄（正整数）', 'err'); return; }
      try {
        await chatMgr.createFromOpening(op, character);
        var cs = document.getElementById('creationScreen'); if (cs) cs.style.display = 'none';
        document.body.classList.remove('creating');
        enterGame();
        window.switchView('story');
        showToast('角色创建完成：' + character.name + '（' + character.race + ' / ' + character.gender + ' / ' + character.age + '岁）', 'ok');
      } catch (e) { showToast('创建角色失败：' + e.message, 'err'); }
    },

    locationNpcAction: async function(index, kind) {
      var s = varMgr.getState();
      var rel = s && Array.isArray(s['人际关系']) ? s['人际关系'][index] : null;
      if (!rel || !rel['姓名']) { showToast('当前地点已找不到这名人物', 'err'); renderLocation(); return; }
      var towerGate = towerResidentAccess(s, rel);
      if (towerGate && towerGate.resident && !towerGate.ok) { showToast(towerGate.message, 'err'); return; }
      if (kind === 'steal' || kind === 'assassinate') {
        if (isGenerating) { showToast('AI 正在生成剧情，请稍后再进行本地潜行行动', 'err'); return; }
        if (activeBattleInProgress()) { showToast('战斗进行中，不能进行本地潜行行动', 'err'); window.switchView('battle'); return; }
        if (!window.KenshiThievery) { showToast('潜行/偷窃模块尚未加载', 'err'); return; }
        var work = window.Kenshi_MVUEngine.deepClone(s);
        if (window.KenshiCombatNpc) work = window.KenshiCombatNpc.ensureRelationProfiles(work);
        var result = kind === 'steal' ? window.KenshiThievery.stealFromNpc(work, index) : window.KenshiThievery.assassinateNpc(work, index);
        if (!result.ok) { showToast(result.message || '本地潜行行动失败', 'err'); return; }
        varMgr.setState(result.state, false);
        syncLastAssistantSnapshot(result.state);
        try { await chatMgr.saveSession(chatMgr.getActive()); }
        catch (err) { showToast('结果已写回，但保存失败：' + err.message, 'err'); renderAll(); return; }
        renderAll();
        var awardText = (result.awards || []).map(function(a) { return a.skill + ' +' + (a.amount < 0.1 ? a.amount.toFixed(3) : a.amount.toFixed(2)); }).join('、');
        showToast(result.message + (awardText ? '\n技能成长：' + awardText : ''), result.success ? 'ok' : 'err');
        return;
      }
      var name = String(rel['姓名']);
      var text = kind === 'talk' ? '与' + name + '交谈' :
        (kind === 'observe' ? '观察' + name + '的外貌、神情与举动' :
          (kind === 'ask' ? '向' + name + '询问附近的地点、道路和势力' : ''));
      this.fillAction(text);
    },
    attemptLocationLockpick: async function() {
      if (isGenerating) { showToast('AI 正在生成剧情，请稍后再尝试开锁', 'err'); return; }
      if (activeBattleInProgress()) { showToast('战斗进行中，不能尝试开锁', 'err'); window.switchView('battle'); return; }
      if (!window.KenshiThievery) { showToast('开锁模块尚未加载', 'err'); return; }
      var input = document.getElementById('locationLockLevel');
      var lockLevel = input ? Number(input.value) : 40;
      if (!Number.isFinite(lockLevel) || lockLevel < 1 || lockLevel > 100) { showToast('锁等级必须在 1~100 之间', 'err'); return; }
      var result = window.KenshiThievery.attemptLockpick(varMgr.getState(), lockLevel);
      if (!result.ok) { showToast(result.message || '无法尝试开锁', 'err'); return; }
      varMgr.setState(result.state, false);
      syncLastAssistantSnapshot(result.state);
      try { await chatMgr.saveSession(chatMgr.getActive()); } catch (err) { showToast('开锁结果已写回，但保存失败：' + err.message, 'err'); renderAll(); return; }
      renderAll();
      var aw = (result.awards || []).map(function(a) { return a.skill + ' +' + (a.amount < 0.1 ? a.amount.toFixed(3) : a.amount.toFixed(2)); }).join('、');
      showToast(result.message + (aw ? '\n技能成长：' + aw : ''), result.success ? 'ok' : 'err');
    },
    worldTravel: function(placeName) {
      this.fillAction('前往：' + String(placeName || ''));
    },
    attackLocationNpc: async function(index) {
      if (isGenerating) { showToast('AI 正在生成剧情，请稍后再攻击', 'err'); return; }
      if (activeBattleInProgress()) { showToast('当前已有一场进行中的战斗', 'err'); window.switchView('battle'); return; }
      var s = varMgr.getState();
      var rel = s && Array.isArray(s['人际关系']) ? s['人际关系'][index] : null;
      var Npc = window.KenshiCombatNpc;
      if (!rel || !rel['姓名'] || !Npc) { showToast('当前地点找不到这名人物', 'err'); return; }
      if (Npc.isAnimalRelation(rel)) {
        if (!Npc.isHostileAnimalRelation(rel)) { showToast('这不是敌对动物，不提供攻击行动', 'err'); return; }
        if (Number(rel['健康']) <= 0 || Number(rel['饱食']) <= 0) { showToast(String(rel['姓名']) + '已经死亡，无法再发起攻击', 'err'); return; } if (rel['战斗状态'] && /昏迷|死亡/.test(String(rel['战斗状态']['状态']||''))) { showToast(String(rel['姓名']) + '当前已' + rel['战斗状态']['状态'] + '，不能再次发起战斗', 'err'); return; }
        if (!window.KenshiAnimalCombat) { showToast('动物战斗模块尚未加载，请刷新页面', 'err'); return; }
        try {
          var animalDef = window.KenshiAnimalCombat.buildEnemyDef(rel, { relationIndex: index });
          await launchBattleFromDef(animalDef, undefined, buildSelectedAllyDef());
        } catch (e) { showToast('无法与这只野兽开战：' + e.message, 'err'); }
        return;
      }
      var towerGate = towerResidentAccess(s, rel);
      if (towerGate && towerGate.resident && !towerGate.ok) { showToast(towerGate.message, 'err'); return; }
      if (Number(rel['健康']) <= 0 || Number(rel['饱食']) <= 0) { showToast(String(rel['姓名']) + '已经死亡，无法再发起战斗', 'err'); return; }
      if (combatRuntime.allyRelationIndex === index) { showToast('此人正被选为助战同伴，请先在大厅取消其助战选择再攻击', 'err'); return; }
      try {
        var def = Npc.profileFromRelation(rel, { relationIndex: index, playerRace: s['角色信息'] && s['角色信息']['种族'] });
        def = JSON.parse(JSON.stringify(def));
        def.id = 'attack-rel-' + index + '-' + String(def.generatorSeed || Npc.normalizeSeed(rel['姓名']));
        def.generated = false;
        def.generatedBy = 'relation-profile';
        def.title = String(rel['关系类型'] || '陌生人');
        await launchBattleFromDef(def, undefined, buildSelectedAllyDef());
      } catch (e) { showToast('无法与这名人物开战：' + e.message, 'err'); }
    },
    showEquipmentDetails: function(name) {
      var info = generatedItemInfo(name, varMgr.getState());
      var modal = document.getElementById('stEquipmentModal');
      var titleEl = document.getElementById('stEquipmentTitle');
      var body = document.getElementById('stEquipmentDetail');
      if (!info || !modal || !body) { showToast('没有找到这件装备的详细数据', 'err'); return; }
      var signed = function(v) { var n = Number(v) || 0; return (n >= 0 ? '+' : '') + n; };
      var pct = function(v) { return (v === null || v === undefined) ? '—' : (Math.round(Number(v) * 1000) / 10) + '%'; };
      var row = function(k, v) { return '<div class="equip-detail-row"><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>'; };
      var modifierSection = function(mods, note) {
        var toneLabel = { buff: '增益', nerf: '减益', neutral: '中性' };
        return '<div class="equip-modifiers"><div class="equip-modifiers-title">数值增益 / 减益</div><div class="equip-modifiers-list">' +
          mods.map(function(m) { return '<span class="equip-mod-tag ' + m.tone + '" title="' + esc(m.note || '') + '">' + esc(m.label + ' ' + m.value + ' · ' + toneLabel[m.tone]) + '</span>'; }).join('') +
          '</div>' + (note ? '<div class="equip-modifiers-note">' + esc(note) + '</div>' : '') + '</div>';
      };
      var html = '';
      if (info.kind === 'weapon') {
        var w = info.record;
        var generatedWeapon = !!info.generated;
        if (titleEl) titleEl.textContent = generatedWeapon ? name : zhWeapon(w);
        html += '<div class="equip-detail-lead"><span class="atlas-tag">武器</span><span class="atlas-tag">' + esc(generatedWeapon ? '近战' : (window.KenshiLocale ? window.KenshiLocale.weaponCategoryLabel(w.category) : w.category)) + '</span><span class="atlas-tag">' + esc(window.KenshiLocale ? window.KenshiLocale.weaponGradeLabel(w.grade || w.quality) || (w.grade || w.quality) : (w.grade || w.quality)) + '</span>' + (generatedWeapon ? '<span class="atlas-tag">武器技能 · ' + esc(w.weaponSkill || '砍刀') + '</span>' : '') + '</div>';
        html += '<div class="equip-detail-grid">' +
          row('基础类型', generatedWeapon ? (w.baseType || '—') : (window.KenshiLocale ? window.KenshiLocale.weaponBaseName(w) : (w.baseType || '—'))) + row('制造商', window.KenshiLocale ? window.KenshiLocale.manufacturerLabel(w.manufacturer) : (w.manufacturer || '未知')) +
          row('伤害基值', String(w.damage)) + row('切割 / 钝击 / 穿刺', w.cut + ' / ' + w.blunt + ' / ' + w.pierce) +
          row('攻击加成', signed(w.attackBonus)) + row('防御加成', signed(w.defenceBonus)) +
          row('穿甲效果', signed(w.armorPenetration) + '%') + row('出血倍率', w.bleed || '—') +
          row('需求力量', String(w.strengthRequired)) + row('重量', String(w.weight) + ' kg') +
          row('基础价值', String(w.value) + ' 开币') + row('品级', window.KenshiLocale ? window.KenshiLocale.weaponGradeLabel(w.quality || w.grade) : (w.quality || w.grade || '—')) +
          '</div>';
        html += modifierSection(window.KenshiItemMeta ? window.KenshiItemMeta.weaponModifiers(w) : [], '攻防加成为命中修正；穿甲抵消目标护甲抗性；出血倍率低于1.00x为减益。正负值都已计入本地武器公式。');
        if (generatedWeapon) {
          html += '<div class="equip-detail-note">' + (info.source === 'ai-generated' ? '数据来自 AI 写入的【物品资料】条目，尚未经 Wiki 核对。' : '数据来自本地【物品资料】' + (info.source === 'curated' ? '示例估值' : '自动估算') + '（AI 尚未生成专属资料）；这是可玩的兜底值，不是官方 Wiki 数据。') + '伤害基值还需经力量、敏捷、武器技能、韧性、护甲防护与穿甲等战斗公式修正。</div>';
        } else {
          html += '<div class="equip-detail-note">数据读取自在线 Wiki 装备库快照（rev ' + esc(w.revision || '—') + '）。伤害基值还需经力量、敏捷、当前武器种类技能、韧性、护甲防护与穿甲等战斗公式修正。</div>';
        }
      } else if (info.kind === 'armor' && !info.generated) {
        var a = info.record;
        if (titleEl) titleEl.textContent = zhArmor(a);
        var cov = Object.keys(a.coverage || {}).filter(function(k) { return Number(a.coverage[k]) > 0; }).map(function(k) { return k + ' ' + pct(a.coverage[k]); }).join('、') || '无覆盖';
        var materialNames = { Plate: '金属板', Chain: '锁链', Leather: '皮革', Cloth: '布料' };
        var materialLabel = materialNames[a.material] || a.material || '—';
        var rawFistMult = a.fistInjuryMult === undefined ? 1 : Number(a.fistInjuryMult);
        var fistProtection = a.fistProtection === undefined ? 1 - rawFistMult : Number(a.fistProtection);
        html += '<div class="equip-detail-lead"><span class="atlas-tag">装备槽 · ' + esc(a.equipSlot || '—') + '</span><span class="atlas-tag">装甲类型 · ' + esc(window.KenshiLocale ? window.KenshiLocale.armorKindLabel(a.kind) : (a.kind || '—')) + '</span><span class="atlas-tag">' + esc(window.KenshiLocale ? window.KenshiLocale.armorGradeLabel(a.grade) : (a.grade || '')) + '</span></div>';
        html += '<div class="equip-detail-grid">' +
          row('装备槽位', a.equipSlot || '—') + row('装甲类型', window.KenshiLocale ? window.KenshiLocale.armorKindLabel(a.kind) : (a.kind || '—')) +
          row('切割抵抗', pct((a.resist || {}).cut)) + row('钝击抵抗', pct((a.resist || {}).blunt)) +
          row('穿刺抵抗', pct((a.resist || {}).pierce)) + row('切割抵抗效率', a.cutEfficiency === null || a.cutEfficiency === undefined ? '100%（未显示时默认）' : pct(a.cutEfficiency)) +
          row('护甲覆盖', cov) + row('材质', materialLabel) + row('拳头保护', pct(fistProtection) + '（反伤系数 ×' + rawFistMult + '）') + row('重量', String(a.weight) + ' kg') +
          row('战斗速度', esc(Math.round((a.combatSpeed === undefined ? 1 : Number(a.combatSpeed)) * 1000) / 1000) + '×') + row('基础价值', String(a.value) + ' 开币') + row('品级', window.KenshiLocale ? window.KenshiLocale.armorGradeLabel(a.grade) : (a.quality || a.grade || '—')) +
          '</div>';
        html += modifierSection(window.KenshiItemMeta ? window.KenshiItemMeta.armorModifiers(a) : [], '抵抗数值为正时是防护增益：按覆盖部位降低对应类型的伤害；切割抵抗效率决定被挡下的切割伤害转化为钝击的比例。');
        html += '<div class="equip-detail-note">数据读取自在线 Wiki 装备库快照（rev ' + esc(a.revision || '—') + '）；战斗速度取自同快照品级表的 Combat speed effect（头装备固定为 1）。切割抵抗效率决定被切割抗性挡下的部分有多少转为钝击伤害。拳头保护只减免徒手武术攻击造成的自伤反伤，不是普通攻击减伤。</div>';
      } else if (info.kind === 'limb') {
        var limb = info.record || (window.KenshiLimbs && window.KenshiLimbs.get(name));
        if (titleEl) titleEl.textContent = limb.name + ' · ' + limb.slot;
        html += '<div class="equip-detail-lead"><span class="atlas-tag">机械假肢</span><span class="atlas-tag">' + esc(limb.slot) + '</span><span class="atlas-tag">' + esc(limb.quality) + '</span></div>';
        html += '<div class="equip-detail-grid">' + row('适配部位', limb.slot) + row('品质', limb.quality) + row('最大耐久', String(limb.hp)) + row('基础价值', String(limb.price) + ' 开币') + row('玩家制作', limb.craftable === false ? '否（Wiki 标 *，仅可寻获）' : '可研究科技后制作') + row('重量', String(limb.weight) + ' kg（安装后不计入负重）') + '</div>';
        html += '<div class="limb-detail-bonuses">' + Object.keys(limb.bonuses || {}).map(function(k) { var v = limb.bonuses[k]; return '<span class="limb-mod-tag ' + (v >= 0 ? 'plus' : 'minus') + '">' + esc(k) + ' ' + (v >= 0 ? '+' : '') + esc(v) + '%</span>'; }).join('') + '</div>';
        if (limb.unarmedBonus) html += '<div class="equip-detail-note">徒手伤害加成 +' + esc(Number(limb.unarmedBonus).toFixed(2)) + '（Wiki 注：v1.0.68 该字段实际无效，因此本地战斗不应用；其余百分比修正应用于有效属性/技能）。</div>';
        html += '<div class="equip-detail-note">数据来自你提供的角色卡（假肢条目，含全部六档品质）；数值与 mattresspad/kenshi-wiki 的 Masterwork 表有版本差异，以角色卡为准。只有肢体缺失（耐久 0）时才能在「四肢」菜单安装。</div>';
      } else if (info.kind === 'backpack') {
        var pack = info.record;
        if (titleEl) titleEl.textContent = pack.name;
        html += '<div class="equip-detail-lead"><span class="atlas-tag">背包</span><span class="atlas-tag">占用 ' + esc(pack.space) + '</span><span class="atlas-tag">容量 ' + esc(pack.capacity) + '</span>' + (pack.prototype ? '<span class="atlas-tag">游戏中不生成 · 仅参考</span>' : '') + '</div>';
        html += '<div class="equip-detail-grid">' +
          row('占用空间', String(pack.space)) + row('背包空间', String(pack.capacity)) +
          row('最小可堆叠数', String(pack.minStack)) + row('堆叠系数', String(pack.stack)) +
          row('重量', String(pack.weight) + ' kg') + row('价值', Number(pack.value).toLocaleString('en-US') + ' 开币') +
          row('负重清除', Math.round(pack.weightReduction * 100) + '%') + row('近战攻击/防御', signed(pack.meleePenalty)) +
          row('战斗速度', pack.combatSpeed.toFixed(2) + 'x') + row('潜行', pack.stealthMultiplier.toFixed(2) + 'x') + row('躲闪', pack.dodgeMultiplier.toFixed(2) + 'x') +
          '</div>';
        html += '<div class="limb-detail-bonuses">' + window.KenshiBackpacks.bonusTexts(pack).map(function(t) { return '<span class="limb-mod-tag">' + esc(t) + '</span>'; }).join('') + '</div>';
        html += '<div class="equip-detail-note">数据来自你提供的背包属性表。战斗已读取：近战攻击/防御平减值、躲闪乘区、战斗速度，以及负重清除对自动负重中背包内容重量的减少。当前把扁平物品栏视为已装备背包的内容（仅战斗内计算，不改写叙事负重文本）；潜行乘区、背包空间与堆叠仍为展示数据，容器格位尚未接入。</div>';
      } else {
        if (titleEl) titleEl.textContent = info.name;
        var genericLabel = info.record && info.record.categoryLabel ? info.record.categoryLabel : (window.KenshiItemMeta && window.KenshiItemMeta.KIND_LABELS[info.kind] || '物品');
        html += '<div class="equip-detail-lead"><span class="atlas-tag">' + esc(genericLabel) + '</span>' + (info.generated ? '<span class="atlas-tag">' + esc(info.sourceLabel || '生成资料') + '</span>' : '') + '</div>';
        html += '<div class="equip-detail-grid">' + row('类别', genericLabel) + row('单重', fmtItemNumber(info.weight) + ' kg') + row('基础价值', (info.value === null || info.value === undefined ? '—' : fmtItemNumber(info.value) + ' 开币')) + '</div>';
        if (info.desc) html += '<div class="equip-detail-note">' + esc(info.desc) + '</div>';
        if (info.generated) html += '<div class="equip-detail-note">' + (info.source === 'ai-generated' ? '数据来自 AI 写入的【物品资料】条目。' : '数据来自本地自动估算，AI 尚未写入【物品资料】；下一次生成时可以按要求补写更贴合剧情的单重、基础价值与描述。') + '</div>';
        else if (info.estimatedFields && info.estimatedFields.length) html += '<div class="equip-detail-note">官方资料缺少 ' + esc(info.estimatedFields.indexOf('value') !== -1 ? '基础价值' : '单重') + '，此处用本地自动估算补齐并明确标注，不是 Wiki 数值。</div>';
      }
      body.innerHTML = html;
      modal.style.display = 'flex';
    },
    openTrade: async function(index) {
      if (isGenerating) { showToast('AI 正在生成剧情，请稍后再进行本地交易', 'err'); return; }
      if (activeBattleInProgress()) { showToast('战斗进行中，无法与商人交易', 'err'); window.switchView('battle'); return; }
      var M = window.KenshiMerchants;
      if (!M) { showToast('商人交易模块尚未加载', 'err'); return; }
      var state = varMgr.getState();
      var rel = state && Array.isArray(state['人际关系']) ? state['人际关系'][index] : null;
      if (!rel || !rel['姓名']) { showToast('当前地点已找不到这名商人', 'err'); return; }
      if (window.KenshiCombatNpc && window.KenshiCombatNpc.isAnimalRelation(rel)) { showToast('动物不能进行本地商店交易', 'err'); return; }
      if (Number(rel['健康']) <= 0 || (rel['潜行交互'] && rel['潜行交互']['状态'] === '昏迷')) { showToast('这名商人已昏迷或死亡，暂时无法交易', 'err'); return; }
      var ens = M.ensureMerchantProfile(state, index);
      if (!ens.ok) { showToast(ens.message || '这名人物不能交易', 'err'); return; }
      tradeOpenIndex = index;
      if (ens.created) {
        varMgr.setState(ens.state, false);
        syncLastAssistantSnapshot(ens.state);
        try { await chatMgr.saveSession(chatMgr.getActive()); }
        catch (err) { showToast('商人档案初始化后写入存档失败：' + err.message, 'err'); }
      }
      var RefreshFn = typeof M.refreshMerchant === 'function' ? M.refreshMerchant : M.refreshHubBar;
      if (typeof RefreshFn === 'function') { var hbRefresh = RefreshFn(varMgr.getState(), index); if (hbRefresh.ok && hbRefresh.refreshed) { varMgr.setState(hbRefresh.state, false); syncLastAssistantSnapshot(hbRefresh.state); try { await chatMgr.saveSession(chatMgr.getActive()); } catch (err) {} showToast(hbRefresh.message, 'ok'); } }
      renderTradeModal();
      var modal = document.getElementById('stTradeModal');
      if (modal) modal.style.display = 'flex';
    },
    closeTrade: function() {
      tradeOpenIndex = null;
      var modal = document.getElementById('stTradeModal');
      if (modal) modal.style.display = 'none';
    },
    tradeBuy: async function(index, rowIndex) {
      if (isGenerating) { showToast('AI 正在生成剧情，请稍后再进行本地交易', 'err'); return; }
      if (activeBattleInProgress()) { showToast('战斗进行中，无法交易', 'err'); return; }
      var M = window.KenshiMerchants; if (!M) { showToast('商人交易模块尚未加载', 'err'); return; }
      var state = varMgr.getState(); var view = M.tradeView(state, index);
      if (!view.ok) { showToast(view.message || '交易已失效', 'err'); return; }
      var row = view.stock[rowIndex]; if (!row) { showToast('找不到这件商品', 'err'); return; }
      var input = document.getElementById('tradeBuyQty-' + rowIndex);
      var qty = input ? Number(input.value) : 1;
      var result = M.buy(state, index, row.name, qty);
      if (!result.ok) { showToast(result.message || '买入失败', 'err'); renderTradeModal(); return; }
      await commitMerchantTradeResult(result);
    },
    tradeSell: async function(index, rowIndex) {
      if (isGenerating) { showToast('AI 正在生成剧情，请稍后再进行本地交易', 'err'); return; }
      if (activeBattleInProgress()) { showToast('战斗进行中，无法交易', 'err'); return; }
      var M = window.KenshiMerchants; if (!M) { showToast('商人交易模块尚未加载', 'err'); return; }
      var state = varMgr.getState(); var view = M.tradeView(state, index);
      if (!view.ok) { showToast(view.message || '交易已失效', 'err'); return; }
      var row = view.inventory[rowIndex]; if (!row) { showToast('找不到这件物品', 'err'); return; }
      var input = document.getElementById('tradeSellQty-' + rowIndex);
      var qty = input ? Number(input.value) : 1;
      var result = M.sell(state, index, row.name, qty);
      if (!result.ok) { showToast(result.message || '出售失败', 'err'); renderTradeModal(); return; }
      await commitMerchantTradeResult(result);
    },
    closeEquipmentDetails: function() {
      var modal = document.getElementById('stEquipmentModal');
      if (modal) modal.style.display = 'none';
    },
    fillAction: function(text) {
      window.switchView('story');
      var inp = document.getElementById('aiInput');
      if (inp) { inp.value = text; inp.focus(); }
    },
    stopGeneration: function() {
      if (activeAbort) {
        try { activeAbort.abort(); } catch (e) {}
      }
    },
    detectModels: async function(which) {
      var isSec = which === 'secondary';
      var urlEl = document.getElementById(isSec ? 'stSecondaryUrl' : 'stPrimaryUrl');
      var keyEl = document.getElementById(isSec ? 'stSecondaryKey' : 'stPrimaryKey');
      var modelEl = document.getElementById(isSec ? 'stSecondaryModel' : 'stPrimaryModel');
      var btnEl = document.getElementById(isSec ? 'stSecondaryDetectBtn' : 'stPrimaryDetectBtn');
      var listEl = document.getElementById(isSec ? 'stSecondaryModelList' : 'stPrimaryModelList');
      var selEl = document.getElementById(isSec ? 'stSecondaryModelSelect' : 'stPrimaryModelSelect');
      var hintEl = document.getElementById('stPrimaryModelHint');
      var url = urlEl ? urlEl.value.trim() : '';
      var key = keyEl ? keyEl.value.trim() : '';
      if (!url) { showToast('请先填写 Base URL', 'err'); return; }

      if (btnEl) { btnEl.disabled = true; btnEl.textContent = '检测中…'; }
      try {
        var ids = await router.fetchModels({ url: url, key: key });
        if (!ids.length) {
          showToast('接口返回为空，未检测到模型列表', 'err');
          if (!isSec && hintEl) { hintEl.style.color = 'var(--yellow)'; hintEl.textContent = '接口未返回模型 ID，请手动输入模型名称。'; }
          return;
        }
        if (listEl) {
          listEl.innerHTML = ids.map(function(id) { return '<option value="' + esc(id) + '"></option>'; }).join('');
        }
        if (selEl) {
          var cur = modelEl ? modelEl.value.trim() : '';
          selEl.innerHTML = '<option value="">— 选择检测到的模型（共 ' + ids.length + ' 个）—</option>' +
            ids.map(function(id) {
              return '<option value="' + esc(id) + '"' + (id === cur ? ' selected' : '') + '>' + esc(id) + '</option>';
            }).join('');
          selEl.style.display = 'block';
        }
        if (modelEl && !modelEl.value.trim()) {
          modelEl.value = ids[0];
        }
        if (!isSec && hintEl) {
          hintEl.style.color = 'var(--green)';
          hintEl.textContent = '已检测到 ' + ids.length + ' 个可用模型，可在下拉框中选择或直接输入。';
        }
        showToast('已检测到 ' + ids.length + ' 个模型', 'ok');
      } catch (e) {
        if (!isSec && hintEl) {
          hintEl.style.color = 'var(--red)';
          hintEl.textContent = '检测失败：' + e.message + '（部分接口可能不支持浏览器直接 CORS 请求 /models，可手动填写模型名）';
        }
        showToast('模型检测失败：' + e.message, 'err');
      } finally {
        if (btnEl) { btnEl.disabled = false; btnEl.textContent = '自动检测'; }
      }
    },
    pickDetectedModel: function(which, val) {
      if (!val) return;
      var el = document.getElementById(which === 'secondary' ? 'stSecondaryModel' : 'stPrimaryModel');
      if (el) el.value = val;
    },
    switchCodex: function(tab) {
      currentCodexTab = tab;
      renderInventory();
    },
    regenerateLast: async function() {
      if (isGenerating) return;
      if (activeBattleInProgress()) { showToast('战斗进行中，无法重新生成剧情', 'err'); return; }
      var s = chatMgr.getActive();
      if (!s || s.messages.length < 2) {
        showToast('没有可重生成的回合', 'err');
        return;
      }
      var last = s.messages[s.messages.length - 1];
      var prev = s.messages[s.messages.length - 2];
      if (last.role !== 'assistant' || prev.role !== 'user') {
        showToast('仅支持重生成最近一轮 AI 回复', 'err');
        return;
      }
      var promptText = prev.content;
      // Restore variables before last user message
      var rollbackIdx = s.messages.length - 3;
      if (rollbackIdx >= 0) {
        await chatMgr.rollbackToMessage(rollbackIdx);
      } else {
        s.messages = [];
        var op = window.KENSHI_OPENINGS.find(function(o) { return o.id === s.openingId; }) || window.KENSHI_OPENINGS[0];
        varMgr.setState(varMgr.buildInitialForOpening(op, s.character || null), false);
      }
      await sendMessage(promptText);
    },

    // --- 旧版开局选择器 API：已迁移到角色创建页面 ---
    openOpeningPicker: function() { this.openCharacterCreation(); },
    closeOpeningPicker: function() { this.closeCharacterCreation(); },
    startOpening: async function(id) {
      this.openCharacterCreation();
      if (id) this.selectCreationOpening(id);
    },

    // --- 设置 ---
    openSettings: function() {
      document.getElementById('stApiMode').value = settings.apiMode;
      document.getElementById('stPrimaryUrl').value = settings.primaryUrl;
      document.getElementById('stPrimaryKey').value = settings.primaryKey;
      document.getElementById('stPrimaryModel').value = settings.primaryModel;
      document.getElementById('stSecondaryUrl').value = settings.secondaryUrl;
      document.getElementById('stSecondaryKey').value = settings.secondaryKey;
      document.getElementById('stSecondaryModel').value = settings.secondaryModel;
      document.getElementById('stLoreBudget').value = settings.loreBudget;
      document.getElementById('stHistoryTurns').value = settings.historyTurns;
      document.getElementById('stMaxTokens').value = settings.maxTokens;
      document.getElementById('stTemperature').value = settings.temperature;
      var topPEl = document.getElementById('stTopP'); if (topPEl) topPEl.value = settings.topP;
      var freqEl = document.getElementById('stFrequencyPenalty'); if (freqEl) freqEl.value = settings.frequencyPenalty;
      var presEl = document.getElementById('stPresencePenalty'); if (presEl) presEl.value = settings.presencePenalty;
      document.getElementById('stCustomTags').value = settings.customTags;
      document.getElementById('stOpaqueTags').value = settings.opaqueTags;
      this.onApiModeChange();
      document.getElementById('stSettingsModal').style.display = 'flex';
    },
    closeSettings: function() { document.getElementById('stSettingsModal').style.display = 'none'; },
    switchSettingsTab: function(tab) {
      document.querySelectorAll('.settings-tab').forEach(function(b) { b.classList.remove('active'); });
      document.querySelectorAll('.settings-tab-panel').forEach(function(p) { p.classList.remove('active'); });
      var map = { api: 0, game: 1, tags: 2 };
      var btns = document.querySelectorAll('.settings-tab');
      if (btns[map[tab]]) btns[map[tab]].classList.add('active');
      var panel = document.getElementById('stSettingsTab-' + tab);
      if (panel) panel.classList.add('active');
    },
    onApiModeChange: function() {
      var mode = document.getElementById('stApiMode').value;
      document.getElementById('stSecondarySection').style.display = mode === 'dual' ? 'block' : 'none';
    },
    saveApiSettings: function() {
      settings.apiMode = document.getElementById('stApiMode').value;
      settings.primaryUrl = document.getElementById('stPrimaryUrl').value.trim();
      settings.primaryKey = document.getElementById('stPrimaryKey').value.trim();
      settings.primaryModel = document.getElementById('stPrimaryModel').value.trim();
      settings.secondaryUrl = document.getElementById('stSecondaryUrl').value.trim();
      settings.secondaryKey = document.getElementById('stSecondaryKey').value.trim();
      settings.secondaryModel = document.getElementById('stSecondaryModel').value.trim();
      saveSettings(settings);
      updateApiDot();
      showToast('API 设置已保存（仅存储在本机浏览器）', 'ok');
    },
    testApiConnection: async function() {
      this.saveApiSettings();
      var out = document.getElementById('stApiTestResult');
      out.textContent = '正在测试连接…';
      try {
        var r = await router.testConnection();
        out.style.color = 'var(--green)';
        out.textContent = '连接成功！模型返回：' + r;
      } catch (e) {
        out.style.color = 'var(--red)';
        out.textContent = '连接失败：' + e.message;
      }
    },
    saveGameSettings: function() {
      function num(id, fallback) {
        var el = document.getElementById(id);
        if (!el || String(el.value).trim() === '') return fallback;
        var n = Number(el.value);
        return Number.isFinite(n) ? n : fallback;
      }
      settings.loreBudget = Math.max(0, num('stLoreBudget', settings.loreBudget));
      settings.historyTurns = Math.max(0, Math.round(num('stHistoryTurns', settings.historyTurns)));
      settings.maxTokens = Math.max(64, Math.round(num('stMaxTokens', settings.maxTokens)));
      settings.temperature = Math.min(2, Math.max(0, num('stTemperature', settings.temperature)));
      settings.topP = Math.min(1, Math.max(0.01, num('stTopP', settings.topP)));
      settings.frequencyPenalty = Math.min(2, Math.max(-2, num('stFrequencyPenalty', settings.frequencyPenalty)));
      settings.presencePenalty = Math.min(2, Math.max(-2, num('stPresencePenalty', settings.presencePenalty)));
      if (currentPreset) { currentPreset.parameters = parametersFromSettings(); presetDirty = true; }
      saveSettings(settings);
      showToast('上下文与生成参数已保存；如修改了当前预设参数，请在预设管理中保存', 'ok');
    },
    saveTagSettings: function() {
      settings.customTags = document.getElementById('stCustomTags').value.trim();
      settings.opaqueTags = document.getElementById('stOpaqueTags').value.trim();
      parser = new ST_StreamParser(
        settings.customTags.split(',').map(function(s) { return s.trim(); }).filter(Boolean),
        settings.opaqueTags.split(',').map(function(s) { return s.trim(); }).filter(Boolean)
      );
      saveSettings(settings);
      showToast('标签协议已更新', 'ok');
    },

    // --- 世界书：参考 SillyTavern World Info 的浏览、导入与导出 ---
    openLorebooks: function() {
      this.renderLorebookList();
      document.getElementById('stLorebookModal').style.display = 'flex';
    },
    closeLorebooks: function() { document.getElementById('stLorebookModal').style.display = 'none'; },
    renderLorebookList: function() {
      var q = (document.getElementById('stLoreSearch').value || '').trim().toLowerCase();
      var filter = (document.getElementById('stLoreFilter') && document.getElementById('stLoreFilter').value) || 'all';
      var listEl = document.getElementById('stLorebookList');
      var statsEl = document.getElementById('stLoreStats');
      var enabledCount = 0, constCount = 0, totalTokens = 0;
      loreEngine.entries.forEach(function(e) {
        if (e.enabled && !e.isHeavyRef) { enabledCount++; constCount += e.constant ? 1 : 0; totalTokens += loreEngine.estimateTokens(e.content); }
      });
      var filtered = loreEngine.entries.filter(function(e) {
        if (filter === 'enabled' && (!e.enabled || e.isHeavyRef)) return false;
        if (filter === 'constant' && (!e.constant || !e.enabled || e.isHeavyRef)) return false;
        if (filter === 'keyword' && (e.constant || !e.enabled || e.isHeavyRef)) return false;
        if (filter === 'disabled' && (e.enabled || e.isHeavyRef)) return false;
        if (filter === 'heavy' && !e.isHeavyRef) return false;
        if (!q) return true;
        return (e.comment || '').toLowerCase().indexOf(q) !== -1 ||
          (e.keys || []).join(',').toLowerCase().indexOf(q) !== -1 ||
          (e.secondaryKeys || []).join(',').toLowerCase().indexOf(q) !== -1 ||
          (e.content || '').toLowerCase().indexOf(q) !== -1;
      });
      if (statsEl) statsEl.textContent = '启用 ' + enabledCount + '/' + loreEngine.entries.length + ' 条（常驻 ' + constCount + '） · 约 ' + totalTokens + ' tok';
      var logicLabel = { and_any: '主关键词 + 任一辅助词', not_all: '主关键词 + 非全部辅助词', not_any: '主关键词 + 无辅助词', and_all: '主关键词 + 全部辅助词' };
      if (!filtered.length) { listEl.innerHTML = '<div class="form-hint" style="padding:20px;text-align:center;">没有匹配的世界书条目。</div>'; return; }
      listEl.innerHTML = filtered.map(function(e) {
        var tok = loreEngine.estimateTokens(e.content);
        var keys = e.keys || [];
        var sec = e.secondaryKeys || [];
        var tag = e.isHeavyRef ? '超大参考·不注入' : (e.constant ? '常驻' : (keys.length ? '关键词触发' : '无关键词'));
        var badgeCls = e.constant ? 'ok' : (e.isHeavyRef ? 'warn' : (e.enabled ? '' : 'err'));
        var keyHtml = keys.length ? keys.map(function(k) { return '<span class="lore-key">' + esc(k) + '</span>'; }).join('') : '<span class="lore-key empty">无关键词</span>';
        var secHtml = sec.length ? '<div class="lore-keys-line"><span class="lore-keys-label">辅助词</span><span class="lore-key secondary">' + sec.map(function(k) { return esc(k); }).join('</span><span class="lore-key secondary">') + '</span><span class="lore-logic">逻辑：' + esc(logicLabel[e.selectiveLogic] || e.selectiveLogic || 'and_any') + '</span></div>' : '';
        var preview = String(e.content || '');
        if (preview.length > 200) preview = preview.slice(0, 200) + '…';
        var posLabel = e.position === 'before_char' ? '角色定义前' : '角色定义后';
        var prob = e.probability === undefined ? 100 : e.probability;
        var excludeRec = !!e.excludeRecursion, preventRec = !!e.preventRecursion, delayRec = !!e.delayUntilRecursion;
        var entryIdJs = escJsStr(String(e.id));
        var detailOpenAttr = loreDetailOpenState[String(e.id)] ? ' open' : '';
        var keywordsInSettings = keys.length ? keys.map(function(k) { return '<span class="lore-key">' + esc(k) + '</span>'; }).join('') : '<span class="lore-key empty">无关键词</span>';
        var secondaryInSettings = sec.length ? sec.map(function(k) { return '<span class="lore-key secondary">' + esc(k) + '</span>'; }).join('') : '<span class="lore-key empty">无辅助词</span>';
        return '<div class="lore-row detailed' + (e.enabled ? '' : ' off') + '">' +
          '<input type="checkbox" title="启用/停用" ' + (e.enabled ? 'checked' : '') + (e.isHeavyRef ? ' disabled title="超大参考表不参与自动注入，仅用于离线查阅"' : (' onchange="ST.ui.toggleLoreEntry(\'' + escJsStr(e.id) + '\', this.checked)"')) + '>' +
          '<div class="lore-row-main">' +
            '<div class="lore-row-title"><span class="lore-entry-name">' + esc(e.comment) + '</span><span class="lore-chip ' + badgeCls + '">' + tag + '</span><span class="lore-chip">' + tok + ' tok</span><span class="lore-chip order">order ' + esc(e.order === undefined ? 100 : e.order) + '</span></div>' +
            '<div class="lore-row-meta">插入位置：' + esc(posLabel) + ' · 关键词 ' + keys.length + ' 个' + (sec.length ? ' · 辅助词 ' + sec.length + ' 个' : '') + ' · 触发概率 ' + esc(prob) + '%</div>' +
            '<div class="lore-keys-line"><span class="lore-keys-label">关键词</span>' + keyHtml + '</div>' + secHtml +
            '<div class="lore-content-preview">' + esc(preview) + '</div>' +
            '<details class="lore-content-details" data-lore-detail-id="' + esc(String(e.id)) + '" ontoggle="ST.ui.rememberLoreDetailState(this)"' + detailOpenAttr + '><summary>查看完整内容与触发设置（' + String(e.content || '').length + ' 字符）</summary>' +
              '<div class="lore-content">' + esc(String(e.content || '')) + '</div>' +
              '<div class="lore-settings-panel">' +
                '<div class="lore-settings-head"><b>触发设置</b><span>SillyTavern World Info 字段</span></div>' +
                '<div class="lore-settings-grid">' +
                  '<div class="lore-setting"><span>触发方式</span><b>' + esc(tag) + '</b></div>' +
                  '<div class="lore-setting"><span>触发概率</span><b>' + esc(prob) + '%</b></div>' +
                  '<div class="lore-setting"><span>插入位置</span><b>' + esc(posLabel) + '</b></div>' +
                  '<div class="lore-setting"><span>顺序 order</span><b>' + esc(e.order === undefined ? 100 : e.order) + '</b></div>' +
                  '<div class="lore-setting"><span>常驻 constant</span><b>' + (e.constant ? '是' : '否') + '</b></div>' +
                  '<div class="lore-setting"><span>选择逻辑 selectiveLogic</span><b>' + esc(e.selective ? (logicLabel[e.selectiveLogic] || e.selectiveLogic || 'and_any') : '不启用辅助词') + '</b></div>' +
                '</div>' +
                '<div class="lore-settings-keywords"><span class="lore-keys-label">关键词 / key</span>' + keywordsInSettings + '</div>' +
                '<div class="lore-settings-keywords"><span class="lore-keys-label">辅助词 / keysecondary</span>' + secondaryInSettings + '</div>' +
                '<div class="lore-settings-title">递归设置</div>' +
                '<div class="lore-settings-toggles">' +
                  '<label class="lore-flag"><input type="checkbox" ' + (excludeRec ? 'checked' : '') + ' onchange="ST.ui.updateLoreEntrySetting(\'' + entryIdJs + '\',\'excludeRecursion\',this.checked)"><span><b>不可递归 <small>excludeRecursion</small></b><em>不会被其他条目激活</em></span></label>' +
                  '<label class="lore-flag"><input type="checkbox" ' + (preventRec ? 'checked' : '') + ' onchange="ST.ui.updateLoreEntrySetting(\'' + entryIdJs + '\',\'preventRecursion\',this.checked)"><span><b>阻止进一步递归 <small>preventRecursion</small></b><em>该条目激活后不触发其他条目</em></span></label>' +
                  '<label class="lore-flag"><input type="checkbox" ' + (delayRec ? 'checked' : '') + ' onchange="ST.ui.updateLoreEntrySetting(\'' + entryIdJs + '\',\'delayUntilRecursion\',this.checked)"><span><b>延迟至递归 <small>delayUntilRecursion</small></b><em>只在递归阶段尝试激活，不参与第一轮关键词扫描</em></span></label>' +
                '</div>' +
                '<div class="form-hint">SillyTavern 字段：key=' + esc(JSON.stringify(keys)) + ' · constant=' + (e.constant ? 'true' : 'false') + ' · selective=' + (e.selective ? 'true' : 'false') + ' · selectiveLogic=' + esc(e.selectiveLogic || 'and_any') + ' · position=' + esc(e.position || 'after_char') + ' · order=' + esc(e.order === undefined ? 100 : e.order) + ' · excludeRecursion=' + (excludeRec ? 'true' : 'false') + ' · preventRecursion=' + (preventRec ? 'true' : 'false') + ' · delayUntilRecursion=' + (delayRec ? 'true' : 'false') + '</div>' +
              '</div>' +
            '</details>' +
          '</div></div>';
      }).join('');
    },
    rememberLoreDetailState: function(detailsEl) {
      if (!detailsEl) return;
      var id = detailsEl.getAttribute('data-lore-detail-id');
      if (id === null || id === undefined) return;
      loreDetailOpenState[String(id)] = !!detailsEl.open;
    },
    updateLoreEntrySetting: async function(id, field, checked) {
      if (['excludeRecursion', 'preventRecursion', 'delayUntilRecursion'].indexOf(field) === -1) return;
      var e = loreEngine.entries.find(function(x) { return String(x.id) === String(id); });
      if (!e) return;
      e[field] = !!checked;
      await idb.put('lorebooks', { id: 'active_lorebook', name: loreEngine.name, entries: loreEngine.entries, contentVersion: loreEngine.contentVersion || '' });
      this.renderLorebookList();
      var fieldName = field === 'excludeRecursion' ? '不可递归（不会被其他条目激活）' : (field === 'preventRecursion' ? '阻止进一步递归' : '延迟至递归');
      showToast('已保存「' + (e.comment || e.id) + '」：' + fieldName + ' = ' + (checked ? '开' : '关'), 'ok');
    },
    toggleLoreEntry: async function(id, checked) {
      var e = loreEngine.entries.find(function(x) { return String(x.id) === String(id); });
      if (!e || e.isHeavyRef) return;
      e.enabled = !!checked;
      await idb.put('lorebooks', { id: 'active_lorebook', name: loreEngine.name, entries: loreEngine.entries, contentVersion: loreEngine.contentVersion || '' });
      this.renderLorebookList();
    },
    resetDefaultLorebook: async function() {
      loreEngine.loadDefault();
      await idb.put('lorebooks', { id: 'active_lorebook', name: loreEngine.name, entries: loreEngine.entries, contentVersion: window.KENSHI_LOREBOOK_ROLEBOOK_VERSION || '' });
      this.renderLorebookList();
      showToast('已恢复内置完整世界书（角色卡原典＋核心速查）', 'ok');
    },
    importWorldbook: function() {
      var inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.json,application/json';
      inp.onchange = async function(ev) {
        var file = ev.target.files && ev.target.files[0];
        if (!file) return;
        try {
          var txt = await file.text();
          var obj = JSON.parse(txt);
          var info = loreEngine.importWorldbookJson(obj);
          await idb.put('lorebooks', { id: 'active_lorebook', name: loreEngine.name, entries: loreEngine.entries });
          // Worldbook import only changes lorebook entries; it never overwrites the corrected base character template.
          ST.ui.renderLorebookList();
          showToast('已导入世界书《' + loreEngine.name + '》：' + info.importedCount + ' 条（跳过停用 ' + info.skippedDisabled + '、内置规则 ' + info.skippedMeta + '；超大默认只读 ' + info.heavyCount + '）', 'ok');
        } catch (err) {
          showToast('导入世界书失败：' + err.message, 'err');
        }
      };
      inp.click();
    },
    exportWorldbook: function() {
      var obj = loreEngine.toSillyTavernWorldbook();
      var blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'kenshi_worldbook_' + (loreEngine.name || 'world').replace(/[\\/:*?"<>|]/g, '_') + '.json';
      a.click();
      showToast('已导出 SillyTavern 风格世界书 JSON', 'ok');
    },

    // --- 预设：SillyTavern 风格的提示词栈 + 采样参数 ---
    openPresets: async function() {
      if (!window.KenshiPresets) { showToast('预设模块未加载', 'err'); return; }
      await refreshPresetCatalog();
      if (!currentPreset) await loadActivePromptSettings();
      if (!presetDirty) currentPreset.parameters = parametersFromSettings();
      presetEditingId = null;
      this.renderPresetManager();
      document.getElementById('stPresetModal').style.display = 'flex';
    },
    closePresets: function() { document.getElementById('stPresetModal').style.display = 'none'; },
    selectPreset: async function(id) {
      if (!currentPreset || id === currentPreset.id) { this.renderPresetManager(); return; }
      if (presetDirty && !confirm('当前预设的提示词修改尚未保存，切换后将丢失。继续？')) { this.renderPresetManager(); return; }
      if (!(await loadPresetRuntime(id))) { showToast('预设不存在或读取失败', 'err'); return; }
      await refreshPresetCatalog();
      this.renderPresetManager();
      showToast('已加载预设：' + currentPreset.name, 'ok');
    },
    renderPresetManager: function() {
      if (!currentPreset) return;
      var K = window.KenshiPresets;
      var sel = document.getElementById('stPresetSelect');
      if (sel) {
        sel.innerHTML = presetCatalog.map(function(p) {
          return '<option value="' + esc(p.id) + '"' + (p.id === currentPreset.id ? ' selected' : '') + '>' +
            esc(p.name) + (p.builtin ? '（内置）' : '（自定义）') + '</option>';
        }).join('');
      }
      var label = document.getElementById('stPresetCurrentLabel');
      if (label) label.innerHTML = '当前预设：<strong style="color:var(--accent);">' + esc(currentPreset.name) + '</strong>' +
        (currentPreset.builtin ? ' <span class="mvu-badge ok">内置·只读底稿</span>' : ' <span class="mvu-badge ok">自定义</span>') +
        (presetDirty ? ' <span class="mvu-badge err">有未保存修改</span>' : '');
      var nameEl = document.getElementById('stPresetName'); if (nameEl) nameEl.value = currentPreset.name || '';
      var descEl = document.getElementById('stPresetDesc'); if (descEl) descEl.value = currentPreset.description || '';
      var p = currentPreset.parameters || {};
      ['stPresetTemperature','stPresetTopP','stPresetFrequencyPenalty','stPresetPresencePenalty','stPresetMaxTokens','stPresetLoreBudget','stPresetHistoryTurns'].forEach(function(id, idx) {
        var key = ['temperature','topP','frequencyPenalty','presencePenalty','maxTokens','loreBudget','historyTurns'][idx];
        var el = document.getElementById(id); if (el) el.value = p[key] !== undefined ? p[key] : '';
      });
      var delBtn = document.getElementById('stPresetDeleteBtn'); if (delBtn) delBtn.disabled = !!currentPreset.builtin;
      this.renderPresetPromptList();
      this.fillPresetPromptEditor();
    },
    renderPresetPromptList: function() {
      if (!currentPreset) return;
      var K = window.KenshiPresets;
      var ordered = K.sortedPrompts(currentPreset);
      if (!presetEditingId || !ordered.some(function(p) { return p.id === presetEditingId; })) presetEditingId = ordered.length ? ordered[0].id : null;
      var el = document.getElementById('stPresetPromptList');
      if (!el) return;
      el.innerHTML = ordered.map(function(p) {
        var isMarker = !!p.marker;
        var badgeCls = isMarker ? 'dynamic' : (p.role === 'system' ? 'sys' : (p.role === 'user' ? 'usr' : 'ast'));
        var badge = isMarker ? ('动态 · ' + p.marker) : p.role;
        var cls = 'preset-prompt-row' + (p.id === presetEditingId ? ' active' : '') + (p.enabled === false ? ' off' : '');
        return '<div class="' + cls + '" data-prompt-id="' + esc(p.id) + '">' +
          '<input type="checkbox" title="启用/停用此提示词" ' + (p.enabled !== false ? 'checked' : '') + ' onchange="ST.ui.togglePresetPrompt(\'' + escJsStr(p.id) + '\', this.checked)">' +
          '<span class="preset-order" title="排序权重，小号在前">' + esc(p.order) + '</span>' +
          '<span class="preset-pname">' + esc(p.name) + '</span>' +
          '<span class="preset-badge ' + badgeCls + '">' + esc(badge) + '</span>' +
          '<button class="btn btn-outline btn-sm" onclick="ST.ui.editPresetPrompt(\'' + escJsStr(p.id) + '\')">编辑</button>' +
          '</div>';
      }).join('') || '<div class="form-hint">没有提示词块，点击「+ 新增提示词」。</div>';
    },
    fillPresetPromptEditor: function() {
      if (!currentPreset) return;
      var p = currentPreset.prompts.find(function(x) { return x.id === presetEditingId; });
      var nameEl = document.getElementById('stPresetPromptName');
      var roleEl = document.getElementById('stPresetPromptRole');
      var orderEl = document.getElementById('stPresetPromptOrder');
      var contentEl = document.getElementById('stPresetPromptContent');
      var hintEl = document.getElementById('stPresetMarkerHint');
      var delBtn = document.getElementById('stPresetPromptDeleteBtn');
      var applyBtn = document.getElementById('stPresetPromptApplyBtn');
      if (!p) {
        if (nameEl) { nameEl.value = ''; nameEl.disabled = true; }
        if (roleEl) roleEl.disabled = true;
        if (orderEl) orderEl.value = ''; if (orderEl) orderEl.disabled = true;
        if (contentEl) { contentEl.value = ''; contentEl.disabled = true; }
        if (hintEl) hintEl.textContent = '从左侧选择一个提示词块。';
        if (delBtn) delBtn.disabled = true;
        if (applyBtn) applyBtn.disabled = true;
        return;
      }
      var isMarker = !!p.marker;
      var markerHelp = {
        worldInfoBefore: '动态注入：按关键词/常驻从世界书检索，位置 before_char 的条目（只读内容，可改排序或开关）。',
        worldInfoAfter: '动态注入：按关键词/常驻从世界书检索，位置 after_char 的条目（只读内容，可改排序或开关）。',
        state: '动态注入：当前存档的 stat_data 实时 JSON；模型据此推演，勿手动删除。',
        chatHistory: '动态注入：按“携带最近对话楼层数”注入历史消息，只含可见剧情，自动剥离旧 <update> 标签。'
      };
      if (nameEl) { nameEl.value = p.name || ''; nameEl.disabled = isMarker; }
      if (roleEl) { roleEl.value = isMarker ? 'system' : (p.role || 'system'); roleEl.disabled = isMarker; }
      if (orderEl) { orderEl.value = p.order; orderEl.disabled = false; }
      if (contentEl) {
        contentEl.value = isMarker ? '' : (p.content || '');
        contentEl.disabled = isMarker;
        contentEl.placeholder = isMarker ? '此块由前端动态注入，不需要填写内容。' : '输入提示词内容…';
      }
      if (hintEl) hintEl.textContent = isMarker ? markerHelp[p.marker] || '动态注入块' : ('普通提示词 · identifier: ' + p.identifier + '（生效顺序由 order 数字决定，可配置 role）');
      if (delBtn) delBtn.disabled = p.deletable === false;
      if (applyBtn) applyBtn.disabled = false;
      var idEl = document.getElementById('stPresetPromptId'); if (idEl) idEl.value = p.id;
    },
    editPresetPrompt: function(id) {
      presetEditingId = id;
      this.renderPresetPromptList();
      this.fillPresetPromptEditor();
    },
    togglePresetPrompt: function(id, checked) {
      if (!currentPreset) return;
      var p = currentPreset.prompts.find(function(x) { return x.id === id; });
      if (!p) return;
      p.enabled = !!checked;
      presetDirty = true;
      this.renderPresetPromptList();
      this.fillPresetPromptEditor();
      var lbl = document.getElementById('stPresetCurrentLabel');
      if (lbl) lbl.innerHTML = '当前预设：<strong style="color:var(--accent);">' + esc(currentPreset.name) + '</strong> ' + (currentPreset.builtin ? '<span class="mvu-badge ok">内置预设</span>' : '<span class="mvu-badge ok">自定义</span>') + ' <span class="mvu-badge err">有未保存修改</span>';
    },
    newPresetPrompt: function() {
      if (!currentPreset) return;
      var K = window.KenshiPresets;
      var maxOrder = currentPreset.prompts.reduce(function(m, p) { return Math.max(m, Number(p.order) || 0); }, 0);
      var id = K.newId('prompt');
      var p = K.normalizePrompt({ id: id, identifier: id, name: '新提示词 ' + (currentPreset.prompts.length + 1), role: 'system', order: maxOrder + 10, enabled: true, builtin: false, deletable: true, marker: '', content: '' }, currentPreset.prompts.length);
      currentPreset.prompts.push(p);
      presetEditingId = id;
      presetDirty = true;
      this.renderPresetPromptList();
      this.fillPresetPromptEditor();
      var el = document.getElementById('stPresetPromptName'); if (el) el.focus();
    },
    applyPresetPromptChanges: function(opts) {
      opts = opts || {};
      if (!currentPreset) return false;
      var p = currentPreset.prompts.find(function(x) { return x.id === presetEditingId; });
      if (!p) return false;
      var nameEl = document.getElementById('stPresetPromptName');
      var roleEl = document.getElementById('stPresetPromptRole');
      var orderEl = document.getElementById('stPresetPromptOrder');
      var contentEl = document.getElementById('stPresetPromptContent');
      if (!p.marker) {
        var nm = nameEl ? nameEl.value.trim() : '';
        if (!nm) { showToast('提示词名称不能为空', 'err'); return false; }
        p.name = nm;
        p.role = roleEl && ['system','user','assistant'].indexOf(roleEl.value) !== -1 ? roleEl.value : 'system';
        p.content = contentEl ? contentEl.value : '';
      }
      var ord = Number(orderEl ? orderEl.value : p.order);
      if (!Number.isFinite(ord)) { showToast('排序必须是数字', 'err'); return false; }
      p.order = ord;
      presetDirty = true;
      this.renderPresetPromptList();
      this.fillPresetPromptEditor();
      var lbl = document.getElementById('stPresetCurrentLabel');
      if (lbl) lbl.innerHTML = '当前预设：<strong style="color:var(--accent);">' + esc(currentPreset.name) + '</strong> ' + (currentPreset.builtin ? '<span class="mvu-badge ok">内置预设</span>' : '<span class="mvu-badge ok">自定义</span>') + ' <span class="mvu-badge err">有未保存修改</span>';
      if (!opts.silent) showToast('提示词修改已写入当前预设草稿；点击「保存当前预设」后持久化', 'ok');
      return true;
    },
    deletePresetPrompt: function() {
      if (!currentPreset || !presetEditingId) return;
      var idx = currentPreset.prompts.findIndex(function(x) { return x.id === presetEditingId; });
      if (idx === -1) return;
      var p = currentPreset.prompts[idx];
      if (p.deletable === false || p.marker || p.builtin) { showToast('这个动态/内置块不能删除，可以停用或修改排序', 'err'); return; }
      if (!confirm('删除提示词块「' + p.name + '」？')) return;
      currentPreset.prompts.splice(idx, 1);
      presetEditingId = null;
      presetDirty = true;
      this.renderPresetPromptList();
      this.fillPresetPromptEditor();
      showToast('提示词块已从草稿删除', 'ok');
    },
    saveCurrentPreset: async function() {
      if (!currentPreset) return;
      if (!this.applyPresetPromptChanges({ silent: true })) return;
      var K = window.KenshiPresets;
      var num = function(id, fallback) {
        var el = document.getElementById(id);
        if (!el || String(el.value).trim() === '') return fallback;
        var n = Number(el.value);
        return Number.isFinite(n) ? n : fallback;
      };
      var params = {
        temperature: num('stPresetTemperature', currentPreset.parameters.temperature),
        topP: num('stPresetTopP', currentPreset.parameters.topP),
        frequencyPenalty: num('stPresetFrequencyPenalty', currentPreset.parameters.frequencyPenalty),
        presencePenalty: num('stPresetPresencePenalty', currentPreset.parameters.presencePenalty),
        maxTokens: Math.max(64, Math.round(num('stPresetMaxTokens', currentPreset.parameters.maxTokens))),
        loreBudget: Math.max(0, Math.round(num('stPresetLoreBudget', currentPreset.parameters.loreBudget))),
        historyTurns: Math.max(0, Math.round(num('stPresetHistoryTurns', currentPreset.parameters.historyTurns)))
      };
      if (currentPreset.builtin) {
        var suggested = currentPreset.name + ' · 自定义';
        var newName = prompt('内置预设不会被覆盖。另存为自定义副本，输入名称：', suggested);
        if (!newName || !newName.trim()) return;
        currentPreset = K.clone(currentPreset);
        currentPreset.id = K.newId('preset');
        currentPreset.builtin = false;
        settings.customSystemPrompt = ''; // migrated into the custom prompt block above
        currentPreset.name = newName.trim();
        currentPreset.prompts.forEach(function(p) { p.builtin = false; if (!p.marker) p.deletable = true; });
      } else {
        var nmEl = document.getElementById('stPresetName');
        var nm = nmEl ? nmEl.value.trim() : '';
        if (!nm) { showToast('预设名称不能为空', 'err'); return; }
        currentPreset.name = nm;
        var descEl = document.getElementById('stPresetDesc');
        currentPreset.description = descEl ? descEl.value.trim() : '';
      }
      currentPreset.parameters = params;
      await idb.put('presets', K.clone(currentPreset));
      settings.activePresetId = currentPreset.id;
      applyPresetParametersToSettings(params);
      saveSettings(settings);
      presetDirty = false;
      await refreshPresetCatalog();
      this.renderPresetManager();
      showToast('预设已保存：' + currentPreset.name, 'ok');
    },
    deleteSelectedPreset: async function() {
      if (!currentPreset || currentPreset.builtin) { showToast('内置预设不能删除', 'err'); return; }
      if (!confirm('删除预设「' + currentPreset.name + '」？')) return;
      await idb.del('presets', currentPreset.id);
      await loadPresetRuntime('builtin_wasteland');
      await refreshPresetCatalog();
      this.renderPresetManager();
      showToast('已删除预设并回到内置标准预设', 'ok');
    },
    exportPreset: function() {
      if (!currentPreset) return;
      var blob = new Blob([JSON.stringify(window.KenshiPresets.toSTPreset(currentPreset), null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'kenshi_preset_' + String(currentPreset.name || 'preset').replace(/[\\/:*?"<>|]/g, '_') + '.json';
      a.click();
      showToast('已导出 ST 风格预设 JSON', 'ok');
    },
    importPreset: function() {
      var inp = document.createElement('input');
      inp.type = 'file'; inp.accept = '.json,application/json';
      inp.onchange = async function(ev) {
        var f = ev.target.files && ev.target.files[0];
        if (!f) return;
        try {
          var obj = JSON.parse(await f.text());
          var res = window.KenshiPresets.fromSTPreset(obj, window.KENSHI_CARD_META, window.KENSHI_MVU_RULES);
          await idb.put('presets', window.KenshiPresets.clone(res.preset));
          await loadPresetRuntime(res.preset.id);
          await refreshPresetCatalog();
          ST.ui.renderPresetManager();
          if (res.warnings.length) alert('预设已导入并自动适配：\n\n' + res.warnings.join('\n'));
          showToast('已导入预设：' + res.preset.name, 'ok');
        } catch (e) { showToast('导入预设失败：' + e.message, 'err'); }
      };
      inp.click();
    },

    // --- MVU 变量浏览器 ---
    openMvuViewer: function() {
      document.getElementById('stMvuJsonView').textContent = JSON.stringify(varMgr.getState(), null, 2);
      document.getElementById('stMvuModal').style.display = 'flex';
    },
    closeMvuViewer: function() { document.getElementById('stMvuModal').style.display = 'none'; },
    runManualMvu: async function() {
      if (activeBattleInProgress()) { showToast('战斗进行中，无法手动改动变量。请先完成或撤离战斗。', 'err'); return; }
      var cmd = document.getElementById('stMvuCmdInput').value.trim();
      if (!cmd) return;
      var report = varMgr.applyMvuUpdate(cmd);
      document.getElementById('stMvuJsonView').textContent = JSON.stringify(varMgr.getState(), null, 2);
      var s = chatMgr.getActive();
      if (s) { syncLastAssistantSnapshot(varMgr.getState()); await chatMgr.saveSession(s); }
      if (report.errors.length) {
        showToast('失败 ' + report.errors.length + ' 条：' + report.errors[0], 'err');
      } else {
        showToast('成功执行 ' + report.applied.length + ' 条 MVU 命令', 'ok');
      }
      renderAll();
    },
    exportMvuJson: function() {
      var blob = new Blob([JSON.stringify(varMgr.getState(), null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'kenshi_stat_data.json';
      a.click();
    },
    importMvuJson: function() {
      var inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.json,application/json';
      inp.onchange = async function(ev) {
        var f = ev.target.files && ev.target.files[0];
        if (!f) return;
        try {
          var obj = JSON.parse(await f.text());
          varMgr.setState(obj, false);
          var s = chatMgr.getActive();
          if (s) { syncLastAssistantSnapshot(varMgr.getState()); await chatMgr.saveSession(s); }
          document.getElementById('stMvuJsonView').textContent = JSON.stringify(obj, null, 2);
          renderAll();
          showToast('已导入 stat_data', 'ok');
        } catch (e) { showToast('导入失败：' + e.message, 'err'); }
      };
      inp.click();
    },

    // --- 存档管理 ---
    openArchiveManager: function() {
      var el = document.getElementById('stArchiveList');
      el.innerHTML = chatMgr.sessions.map(function(s) {
        var active = s.id === chatMgr.activeId;
        return '<div class="archive-row ' + (active ? 'active' : '') + '">' +
          '<div><strong>' + esc(s.title) + '</strong><div class="archive-meta">' + s.messages.length + ' 楼 · ' + new Date(s.updatedAt || s.createdAt).toLocaleString('zh-CN') + '</div></div>' +
          '<div class="btn-row">' +
            (active ? '<span class="mvu-badge ok">当前</span>' : '<button class="btn btn-outline btn-sm" onclick="ST.ui.switchArchive(\'' + s.id + '\')">切换</button>') +
            '<button class="btn btn-danger btn-sm" onclick="ST.ui.deleteArchive(\'' + s.id + '\')">删除</button>' +
          '</div>' +
        '</div>';
      }).join('') || '<div class="form-hint">暂无存档</div>';
      document.getElementById('stArchiveModal').style.display = 'flex';
    },
    closeArchiveManager: function() { document.getElementById('stArchiveModal').style.display = 'none'; },
    switchArchive: async function(id) {
      if (activeBattleInProgress()) { showToast('战斗进行中，无法切换存档。请先结束并应用或撤离战斗。', 'err'); return; }
      if (combatRuntime.battle) { combatRuntime.battle = null; try { await idb.del('battles', 'active_battle'); } catch (e) {} }
      await chatMgr.switchTo(id);
      this.closeArchiveManager();
      enterGame();
      window.switchView('story');
      showToast('已切换存档', 'ok');
    },
    deleteArchive: async function(id) {
      if (activeBattleInProgress()) { showToast('战斗进行中，无法删除存档。请先结束并应用或撤离战斗。', 'err'); return; }
      if (!confirm('确定删除这个存档吗？')) return;
      await chatMgr.deleteSession(id);
      renderAll();
      if (!chatMgr.getActive()) { this.closeArchiveManager(); showStartScreen(); }
      else this.openArchiveManager();
    },
    cleanAllArchives: async function() {
      if (activeBattleInProgress()) { showToast('战斗进行中，无法清空存档。请先结束并应用或撤离战斗。', 'err'); return; }
      if (!confirm('确定清空全部存档并回到标题画面？')) return;
      await idb.clear('chats');
      try { await idb.clear('battles'); } catch (e) {}
      combatRuntime.battle = null; combatRuntime.aim = '躯干';
      chatMgr.sessions = [];
      chatMgr.activeId = null;
      try { localStorage.removeItem(STORAGE_PREFIX + 'active_session'); } catch (e) {}
      varMgr.setState({}, true);
      this.closeArchiveManager();
      showStartScreen();
      renderAll();
      showToast('已清空全部存档', 'ok');
    },
    exportActiveArchive: function() {
      var s = chatMgr.getActive();
      if (!s) { showToast('当前没有可导出的存档', 'err'); return; }
      var blob = new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'kenshi_save_' + (s.openingId || 'game') + '_' + Date.now() + '.json';
      a.click();
      showToast('已导出当前存档 JSON', 'ok');
    },
    importArchive: function() {
      var inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.json,application/json';
      inp.onchange = async function(ev) {
        var f = ev.target.files && ev.target.files[0];
        if (!f) return;
        try {
          var obj = JSON.parse(await f.text());
          if (!obj || !Array.isArray(obj.messages) || !obj.stat_data) {
            throw new Error('存档格式无效（缺少 messages 或 stat_data）');
          }
          obj.id = 'kenshi_imp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
          obj.updatedAt = Date.now();
          await idb.put('chats', obj);
          await chatMgr.loadAll();
          await chatMgr.switchTo(obj.id);
          ST.ui.closeArchiveManager();
          enterGame();
          window.switchView('story');
          showToast('已导入存档：' + (obj.title || obj.id), 'ok');
        } catch (e) {
          showToast('导入存档失败：' + e.message, 'err');
        }
      };
      inp.click();
    },

    // --- 楼层历史抽屉 ---
    toggleHistory: function() {
      var drawer = document.getElementById('stHistoryDrawer');
      var overlay = document.getElementById('stHistoryOverlay');
      var opening = !drawer.classList.contains('open');
      drawer.classList.toggle('open', opening);
      overlay.classList.toggle('open', opening);
      if (opening) {
        var s = chatMgr.getActive();
        var listEl = document.getElementById('stHistoryList');
        if (!s || !s.messages.length) {
          listEl.innerHTML = '<div class="form-hint">暂无历史楼层</div>';
          return;
        }
        listEl.innerHTML = s.messages.map(function(m, idx) {
          var preview = String(m.content || '').slice(0, 60).replace(/\n/g, ' ');
          return '<div class="history-item">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
              '<strong style="color:var(--accent);">#' + (idx + 1) + ' ' + (m.role === 'user' ? '玩家' : '主持') + '</strong>' +
              '<button class="btn btn-outline btn-sm" onclick="ST.ui.rollback(' + idx + ')">回退至此</button>' +
            '</div>' +
            '<div style="color:var(--text-secondary);">' + esc(preview) + '</div>' +
          '</div>';
        }).join('');
      }
    },
    rollback: async function(idx) {
      if (activeBattleInProgress()) { showToast('战斗进行中，无法回退楼层。请先完成或撤离战斗。', 'err'); return; }
      if (!confirm('确定回退到第 #' + (idx + 1) + ' 楼？（之后的楼层将被截断并恢复当时变量快照）')) return;
      await chatMgr.rollbackToMessage(idx);
      this.toggleHistory();
      renderAll();
      showToast('已回退到 #' + (idx + 1) + ' 楼', 'ok');
    }
  };

  // ==================== 全局导出 & 初始化 ====================
  window.ST = {
    bus: bus,
    idb: idb,
    varMgr: varMgr,
    loreEngine: loreEngine,
    parser: parser,
    assembler: assembler,
    router: router,
    chat: chatMgr,
    ui: ST_UI,
    getPreset: function() { return currentPreset && window.KenshiPresets ? window.KenshiPresets.clone(currentPreset) : null; },
    getSettings: function() { return settings; },
    getBattle: function() { return combatRuntime.battle ? window.KenshiCombat ? JSON.parse(JSON.stringify(combatRuntime.battle)) : null : null; },
    reloadBattle: loadBattleRecord,
    equipment: {
      classify: classifyEquipmentName,
      equipWeapon: equipWeaponInState,
      unequipWeapon: unequipWeaponInState,
      equipArmor: equipArmorInState,
      unequipArmor: unequipArmorInState,
      equipBackpack: equipBackpackInState,
      unequipBackpack: unequipBackpackInState,
      isBackpack: isBackpackEquipmentName,
      installLimb: installLimbInState,
      unequipLimb: unequipLimbInState,
      armorSlots: EQUIPMENT_ARMOR_SLOTS.slice(),
      ensureContainers: ensureEquipmentContainers,
      migrateLegacyArmorSlots: migrateLegacyArmorSlots
    }
  };

  window.ST.ui.hubService = function(kind, arg) {
    if (activeBattleInProgress()) { showToast('战斗进行中，无法进行建筑交互', 'err'); return; }
    var HB=window.KenshiHubServices; if(!HB){showToast('建筑服务模块未加载','err');return;}
    var r;
    if(kind==='enter')r=HB.enter(varMgr.getState(),arg);
    else if(kind==='leave')r={ok:true,state:HB.leave(varMgr.getState()),message:'已离开建筑。'};
    else if(kind==='rent')r=HB.rentBed(varMgr.getState(),arg);
    else if(kind==='sleep')r=HB.sleepOneHour(varMgr.getState());
    else if(kind==='shackSleep')r=HB.sleepShackBed(varMgr.getState());
    else if(kind==='takeFactory'){var TD=window.KenshiTownDynamics;r=TD&&typeof TD.takeHiveFactoryItem==='function'?TD.takeHiveFactoryItem(varMgr.getState(),arg,1):{ok:false,message:'城镇动态模块尚未加载'};}
    else r={ok:false,message:'未知操作'};
    if (kind==='enter' && r && r.ok && r.state && window.KenshiThievesGuild && window.KenshiTownProfiles) {
      var entered = window.KenshiTownProfiles.buildingByName(r.state['场景状态'] && r.state['场景状态']['当前建筑']);
      if (entered && entered.kind === 'thieves-guild') {
        var towerSync = window.KenshiThievesGuild.syncTower(r.state); if (towerSync && towerSync.state) r.state = towerSync.state;
        if (window.KenshiTownDynamics && window.KenshiTownDynamics.ensureTowerResidents) { var towerRes = window.KenshiTownDynamics.ensureTowerResidents(r.state); if (towerRes && towerRes.ok && towerRes.state) r.state = towerRes.state; }
        if (window.KenshiThievesGuild.resetFloor) { var towerFloor = window.KenshiThievesGuild.resetFloor(r.state); if (towerFloor && towerFloor.state) r.state = towerFloor.state; }
      }
    }
    if(r.state)varMgr.setState(r.state); if(r.ok)recordLocalReceipt('建筑.'+kind,r.message,{kind:kind,arg:arg||null}); if((kind==='sleep'||kind==='shackSleep')&&r.ok)renderAll(); renderLocation(); if(window.showToast)showToast(r.message,r.ok?'ok':'err');
  };

  window.ST.ui.thievesGuild = function(action, arg) {
    if (activeBattleInProgress()) { showToast('战斗进行中，无法使用盗贼塔设施', 'err'); return; }
    var TG = window.KenshiThievesGuild; if (!TG) { showToast('盗贼塔模块未加载', 'err'); return; }
    var s = varMgr.getState(), r;
    if (action === 'join') r = TG.join(s);
    else if (action === 'floor') r = TG.goFloor(s, arg);
    else if (action === 'sleep') r = TG.sleepInTower(s, arg);
    else if (action === 'train') r = TG.trainFacility(s, arg);
    else if (action === 'buy') r = TG.buyItem(s, arg, 1);
    else if (action === 'sell') r = TG.sellItem(s, arg, 1);
    else if (action === 'restock') r = TG.restockShop(s);
    else if (action === 'reshape') {
      var payload = arg && typeof arg === 'object' ? arg : null;
      if (!payload) {
        var nameEl = document.getElementById('towerSurgeryName');
        var genderEl = document.getElementById('towerSurgeryGender');
        var looksEl = document.getElementById('towerSurgeryLooks');
        payload = { name: nameEl ? nameEl.value : undefined, gender: genderEl ? genderEl.value : undefined, looks: looksEl ? looksEl.value : undefined };
      }
      r = TG.reshape(s, payload);
    }
    else r = { ok: false, message: '未知的盗贼塔操作。' };
    if (r && r.ok && r.state) {
      varMgr.setState(r.state, false);
      syncLastAssistantSnapshot(varMgr.getState());
      recordLocalReceipt('盗贼塔.' + action, r.message, { action: action, arg: arg || null });
      try { chatMgr.saveSession(chatMgr.getActive()).catch(function(){}); } catch (e) {}
    }
    renderAll();
    if (window.showToast) showToast((r && r.message) || (r && r.ok ? '操作完成' : '操作失败'), r && r.ok ? 'ok' : 'err');
  };

  window.ST.ui.syncTown = async function() {
    if (isGenerating) { showToast('AI 正在生成剧情，请稍后再推进本地城镇动态', 'err'); return; }
    if (activeBattleInProgress()) { showToast('战斗进行中，无法推进本地城镇动态', 'err'); return; }
    var TD = window.KenshiTownDynamics;
    if (!TD) { showToast('城镇动态模块尚未加载', 'err'); return; }
    var result = TD.syncCurrentTown(varMgr.getState(), { force: true });
    if (!result || !result.ok) { showToast(result && result.reason === 'not-supported-town' ? '当前位置不是可自动生成的城镇' : '无法推进本地城镇动态', 'err'); return; }
    varMgr.setState(result.state, false);
    syncLastAssistantSnapshot(varMgr.getState());
    var summary = result.events && result.events.length ? result.events[result.events.length - 1] : (result.placeName + '本地城镇动态已刷新。');
    recordLocalReceipt('城镇.本地刷新', summary, { place: result.placeName || '', cycles: result.cycle === undefined ? null : result.cycle });
    try { await chatMgr.saveSession(chatMgr.getActive()); } catch (e) { showToast('本地城镇已刷新，但写入存档失败：' + e.message, 'err'); }
    renderAll();
    showToast(summary, 'ok');
  };

  window.ST.ui.claimBounty = async function(index) {
    if (isGenerating) { showToast('AI 正在生成剧情，请稍后移交悬赏', 'err'); return; }
    if (activeBattleInProgress()) { showToast('战斗进行中，无法移交悬赏', 'err'); return; }
    var TD = window.KenshiTownDynamics;
    if (!TD) { showToast('城镇动态模块尚未加载', 'err'); return; }
    var result = TD.claimBounty(varMgr.getState(), index);
    if (!result || !result.ok) { showToast((result && result.message) || '无法移交悬赏', 'err'); return; }
    varMgr.setState(result.state, false);
    syncLastAssistantSnapshot(varMgr.getState());
    recordLocalReceipt('悬赏.移交', result.message, { name: result.name, faction: '联合城', payout: result.payout, dead: result.dead, location: result.location });
    try { await chatMgr.saveSession(chatMgr.getActive()); } catch (e) { showToast('悬赏已结算，但写入存档失败：' + e.message, 'err'); }
    renderAll();
    showToast(result.message, 'ok');
  };

  window.ST.ui.splintLimb = function(part) {
    if (activeBattleInProgress()) { showToast('战斗进行中，无法使用夹板', 'err'); return; }
    if (!window.KenshiMedical) { showToast('医疗模块未加载', 'err'); return; }
    var result = window.KenshiMedical.applySplint(varMgr.getState(), part);
    if (!result.ok) { showToast(result.message, 'err'); return; }
    varMgr.setState(result.state); recordLocalReceipt('医疗.夹板',result.message,{part:part,kit:result.kit,splint:result.splint}); renderAll(); showToast(result.message, 'ok');
  };

  window.ST.ui.attemptLocalStealth = function() {
    if (activeBattleInProgress()) { showToast('战斗进行中，无法潜行', 'err'); return; }
    var Th=window.KenshiThievery, Npc=window.KenshiCombatNpc, state=varMgr.getState(); if(!Th||!Npc){showToast('潜行模块未加载','err');return;}
    var current=state['角色信息']&&state['角色信息']['位置'], here=(Array.isArray(state['人际关系'])?state['人际关系']:[]).filter(function(r){if(!r||!r['姓名']||Npc.isAnimalRelation(r)||!npcLocationMatches(r['位置']||r['location'],current))return false;var ta=towerResidentAccess(state,r);return !ta||ta.ok;}); if(!here.length){showToast('当前没有可用于潜行警觉检定的目标','err');return;}
    var idx=state['人际关系'].indexOf(here[0]), rel=state['人际关系'][idx], profile=rel['战斗档案']; try{if(!profile||!Npc.validate(profile).ok)profile=Npc.profileFromRelation(rel,{relationIndex:idx,playerRace:state['角色信息']['种族']});}catch(e){showToast('目标档案无效，无法潜行检定','err');return;}
    var info=Th.stealthChance(state,profile,rel), success=Math.random()<info.chance; var next=JSON.parse(JSON.stringify(state)); if(!next['角色信息'])next['角色信息']={}; next['角色信息']['移动状态']=success?'潜行':'站立'; var nr=next['人际关系'][idx]; if(!success){nr['潜行交互']=nr['潜行交互']&&typeof nr['潜行交互']==='object'?nr['潜行交互']:{};nr['潜行交互']['状态']='警觉';}
    if(window.KenshiProgression){var xp=window.KenshiProgression.applyEventXp(next,'潜行',success?0.6:1.5,{});if(xp&&xp.ok)next=xp.state;}
    varMgr.setState(next); var stealthSummary='本地潜行检定：有效潜行 '+info.effectiveStealth+' 对 '+rel['姓名']+' 感知 '+info.targetPerception+' → '+Math.round(info.chance*100)+'% · '+(success?'成功隐蔽，移动状态潜行':'被发现，目标警觉，移动状态站立')+'。';recordLocalReceipt('潜行.检定',stealthSummary,{target:rel['姓名'],success:success,chance:info.chance});renderAll();showToast(stealthSummary,'ok');
  };

  window.ST.ui.localArrive = async function(placeId) {
    if (activeBattleInProgress()) { showToast('战斗进行中，不能本地到达', 'err'); return; }
    if (isGenerating) { showToast('AI 正在生成剧情，请稍后再本地到达', 'err'); return; }
    var W=window.KenshiWorldData, T=window.KenshiTravel, M=window.KenshiMedical; if(!W||!T||!M){showToast('地图/旅行模块未加载','err');return;}
    var state=varMgr.getState(), info=state&&state['角色信息'], target=W.getPlace(placeId); if(!info||!target){showToast('找不到目标地点','err');return;}
    var fr=W.findPlaceForLocation(info['位置']); var origin=fr&&(fr.place||fr); if(!origin||origin.x===undefined){showToast('当前位置未能匹配地图坐标，无法估算到达时间','err');return;}
    var est=T.estimate(state,origin,target); if(!est||est.realSeconds===null){showToast('无法计算到达时间','err');return;}
    var next=M.advanceClock(state,est.gameMinutes); if(!next){showToast('角色时间格式无效，无法本地到达','err');return;}
    next['场景状态']=next['场景状态']&&typeof next['场景状态']==='object'?next['场景状态']:{}; delete next['场景状态']['当前建筑']; next['角色信息']['位置']=target.name.zh; next['角色信息']['移动状态']='奔跑';
    var travelHrs=est.gameMinutes/60, hungerLoss=0, fatigueGain=0, runXp=0;
    if (state['角色信息'] && state['角色信息']['种族'] !== '骨人') { var vit=next['生命状态']=next['生命状态']||{}; function fracChange(text,delta,cap){ var a=String(text||'').split('/'),cur=Number(a[0]),mx=Number(a[1]||cap); if(!Number.isFinite(cur))cur=0; if(!Number.isFinite(mx)||mx<=0)mx=cap; return Math.max(0,Math.min(mx,Math.round((cur+delta)*10)/10)).toFixed(1)+'/'+mx.toFixed(1); } hungerLoss=travelHrs*2;fatigueGain=travelHrs*4; if(vit['饱食度']!==undefined)vit['饱食度']=fracChange(vit['饱食度'],-hungerLoss,250); if(vit['疲劳度']!==undefined)vit['疲劳度']=fracChange(vit['疲劳度'],fatigueGain,100); }
    if (window.KenshiProgression && est.gameMinutes>0) { var Progression=window.KenshiProgression; var freedom=Progression.parseLoadFreedom(state['生命状态']&&state['生命状态']['负重状态']); var runRate=Progression.TUNING.athleticsBaseRate*Progression.TUNING.athleticsFullSpeedMultiplier*(Number.isFinite(Number(freedom))?Number(freedom):1); var xpres=Progression.applyTimedXp(next,'奔跑',est.gameMinutes,runRate,{}); if(xpres&&xpres.ok){ next=xpres.state; if(xpres.awards&&xpres.awards.length){runXp=xpres.awards[0].amount;} } }
    var arriveSummary='本地到达'+target.name.zh+'：直线约'+est.meters+'米，奔跑'+est.runUnitsPerSec+'单位/秒，耗时'+est.gameMinutes+'游戏分钟；饱食-'+Math.round(hungerLoss*10)/10+'，疲劳+'+Math.round(fatigueGain*10)/10+'，奔跑经验+'+Math.round(runXp*10)/10+'；已按统一管线结算时间、伤势与流血。';recordLocalReceipt('旅行.本地到达',arriveSummary,{place:target.name.zh,meters:est.meters,minutes:est.gameMinutes,hungerLoss:hungerLoss,fatigueGain:fatigueGain,runXp:runXp});varMgr.setState(next,false); syncLastAssistantSnapshot(next); try { await chatMgr.saveSession(chatMgr.getActive()); } catch(e){}
    renderAll(); showToast('本地到达：'+target.name.zh+'（约'+est.meters+'米，耗时'+est.gameMinutes+'游戏分钟；饱食-'+(Math.round(hungerLoss*10)/10)+'，疲劳+'+(Math.round(fatigueGain*10)/10)+'，奔跑经验+'+(Math.round(runXp*10)/10)+'）','ok');
    try { var old=document.getElementById('arrivalOverlay'); if(old)old.remove(); var ov=document.createElement('div'); ov.id='arrivalOverlay'; ov.style.cssText='position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(5,8,10,.82);color:#e8d8a8;font-size:1.25rem;text-align:center;opacity:0;transition:opacity .35s ease;pointer-events:none;'; ov.innerHTML='<div style="padding:24px 34px;border:1px solid #8b7b4d;border-radius:12px;background:#14191bea;transform:translateY(12px);transition:transform .45s ease;"><div style="font-size:2rem;letter-spacing:.3em;">旅途</div><div style="margin-top:10px;">抵达 <b>'+String(target.name.zh).replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</b></div><div style="margin-top:6px;opacity:.8;">坐标直线约 '+est.meters+' 米 · 奔跑 '+est.runUnitsPerSec+' 单位/秒 · '+est.gameMinutes+' 游戏分钟 · 饱食-'+(Math.round(hungerLoss*10)/10)+' · 疲劳+'+(Math.round(fatigueGain*10)/10)+' · 奔跑XP+'+(Math.round(runXp*10)/10)+'</div></div>'; document.body.appendChild(ov); requestAnimationFrame(function(){ov.style.opacity='1';if(ov.firstChild)ov.firstChild.style.transform='translateY(0)';}); setTimeout(function(){ov.style.opacity='0';setTimeout(function(){if(ov.parentNode)ov.parentNode.removeChild(ov);},400);},1800); } catch(e){}
  };

  window.ST.ui.useMedicalItem = function(itemName, part) {
    if (activeBattleInProgress()) { showToast('战斗进行中，无法使用医疗物品', 'err'); return; }
    if (!window.KenshiMedical) { showToast('医疗模块未加载', 'err'); return; }
    var meta = window.KenshiMedical.MEDICAL_ITEMS && window.KenshiMedical.MEDICAL_ITEMS[itemName]; var result = meta && meta.kind === 'splint' ? window.KenshiMedical.applySplint(varMgr.getState(), part, itemName) : (meta && meta.kind === 'robotic' ? window.KenshiMedical.repairWithKit(varMgr.getState(), part, itemName) : window.KenshiMedical.bandageAndAdvance(varMgr.getState(), part, itemName));
    if (!result.ok) { showToast(result.message, 'err'); return; }
    varMgr.setState(result.state); recordLocalReceipt('医疗.'+(meta&&meta.kind==='robotic'?'骨人修理包':meta&&meta.kind==='splint'?'夹板':'包扎'),result.message,{item:itemName,part:part,repaired:result.repaired,durabilityUsed:result.durabilityUsed,treatedAdded:result.treatedAdded}); renderAll(); renderInventory(); showToast(result.message, 'ok');
  };

  window.ST.ui.bandageLimb = function(part) {
    if (activeBattleInProgress()) { showToast('战斗进行中，无法包扎', 'err'); return; }
    if (!window.KenshiMedical) { showToast('医疗模块未加载', 'err'); return; }
    var result = window.KenshiMedical.bandageAndAdvance(varMgr.getState(), part);
    if (!result.ok) { showToast(result.message, 'err'); return; }
    varMgr.setState(result.state); recordLocalReceipt('医疗.包扎',result.message,{part:part,kit:result.kit,treatedAdded:result.treatedAdded,durabilityUsed:result.durabilityUsed});
    renderAll();
    showToast(result.message, 'ok');
  };

window.switchView = function(viewName) {
    if (viewName === 'skills') viewName = 'inventory';
    if (activeBattleInProgress() && viewName !== 'battle') {
      showToast('战斗进行中。请先完成或撤离当前战斗，再切回其他页面。', 'err');
      viewName = 'battle';
    }
    document.querySelectorAll('.view-panel').forEach(function(p) { p.classList.remove('active'); });
    document.querySelectorAll('.nav-item').forEach(function(b) { b.classList.remove('active'); });
    var panel = document.getElementById('view-' + viewName);
    var btn = document.querySelector('.nav-item[data-view="' + viewName + '"]');
    if (panel) panel.classList.add('active');
    if (btn) btn.classList.add('active');
    document.getElementById('sidebar').classList.remove('open');
    if (viewName === 'status') renderStatus();
    if (viewName === 'attributes') renderAttributes();
    if (viewName === 'inventory') renderInventory();
    if (viewName === 'social') renderSocial();
    if (viewName === 'location') renderLocation();
    if (viewName === 'map') renderMap();
    if (viewName === 'battle') renderBattle();
    if (viewName === 'story') renderStory('bottom');
  };

  window.toggleSidebar = function() {
    document.getElementById('sidebar').classList.toggle('open');
  };

  window.sendMessage = sendMessage;

  bus.on('vars:changed', function() {
    renderStatBar();
    renderStatus();
    renderAttributes();
    renderInventory();
    renderSocial();
    renderLocation();
    renderMap();
  });

  async function init() {
    renderQuickActions();
    try {
      await idb.open();
      await loadActivePromptSettings();
      var savedLore = await idb.get('lorebooks', 'active_lorebook');
      var rolebookVersion = window.KENSHI_LOREBOOK_ROLEBOOK_VERSION || '';
      var oldConciseDefault = savedLore && savedLore.name === 'kenshi大陆 · 精炼世界书';
      var bundledFullNames = ['kenshi大陆 · 完整世界书（角色卡原典＋核心速查）', 'kenshi大陆 · 完整世界书（手改详细版＋核心速查）', 'kenshi大陆 · 完整世界书（手改详细版）'];
      var needsBundledRefresh = !!(rolebookVersion && savedLore && (oldConciseDefault || bundledFullNames.indexOf(savedLore.name) !== -1) && savedLore.contentVersion !== rolebookVersion);
      if (savedLore && Array.isArray(savedLore.entries) && savedLore.entries.length && !needsBundledRefresh) {
        loreEngine.setEntries(savedLore.entries, savedLore.name || '', savedLore.contentVersion || '');
      } else {
        loreEngine.loadDefault();
        await idb.put('lorebooks', { id: 'active_lorebook', name: loreEngine.name, entries: loreEngine.entries, contentVersion: rolebookVersion });
      }
      // Legacy card_initvar cache is ignored: new games always use the corrected base plus structured opening overrides.
      await chatMgr.loadAll();
      await loadBattleRecord();
      // The title screen is now the entry point. No session is created until the player finishes character creation.
    } catch (e) {
      console.warn('[Init] IndexedDB 降级:', e);
      loreEngine.loadDefault();
      if (!currentPreset) currentPreset = getDefaultPresetObject();
      settings.activePresetId = currentPreset.id;
      saveSettings(settings);
      varMgr.setState(varMgr.buildInitialForOpening(window.KENSHI_OPENINGS[0]), true);
      showToast('本地数据库初始化异常，已使用内存模式', 'err');
    }
    renderAll();
    showStartScreen();
  }

  // 点击弹窗遮罩或按 Escape 关闭弹窗/抽屉
  document.addEventListener('click', function(ev) {
    if (ev.target && ev.target.classList && ev.target.classList.contains('modal-overlay')) {
      ev.target.style.display = 'none';
    }
  });
  document.addEventListener('keydown', function(ev) {
    if (ev.key === 'Escape') {
      document.querySelectorAll('.modal-overlay').forEach(function(m) { m.style.display = 'none'; });
      var dr = document.getElementById('stHistoryDrawer');
      var ov = document.getElementById('stHistoryOverlay');
      if (dr) dr.classList.remove('open');
      if (ov) ov.classList.remove('open');
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
