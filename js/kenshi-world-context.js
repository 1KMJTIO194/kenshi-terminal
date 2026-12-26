/* =================================================================================
   KenshiWorldContext — tiny, read-only "scene packet" builder for the story Prompt.
   It queries KenshiWorldData locally and returns a short text block. It must never be
   confused with the full atlas: polygons, coordinates and all 261 places stay in the
   local data layer; only current-region facts and a few nearby/mentioned places enter.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-world-data.js'));
  else root.KenshiWorldContext = factory(root.KenshiWorldData);
})(typeof self !== 'undefined' ? self : this, function(W) {
  'use strict';
  if (!W) throw new Error('KenshiWorldContext requires KenshiWorldData');
  var MOVE_WORDS = /去哪|怎么去|怎么走|前往|去往|出发|带我去|路线|多远|远近|附近|周边|哪里|哪儿|城镇|村子|遗迹|方向/;

  function clean(v, max) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max); }
  function mentionedPlaces(input, currentPlace) {
    var raw = String(input || ''); if (!raw) return [];
    var lower = raw.toLowerCase();
    var hits = W.PLACES.filter(function(p) {
      var zh = p.name.zh || '', en = p.name.en || '';
      return (zh.length >= 2 && raw.indexOf(zh) !== -1) || (en.length >= 4 && lower.indexOf(en.toLowerCase()) !== -1);
    });
    var seen = {}, out = [];
    hits.sort(function(a, b) { return (b.name.zh || '').length - (a.name.zh || '').length || String(a.id).localeCompare(String(b.id)); });
    hits.forEach(function(p) {
      var key = p.name.zh || p.name.en;
      if (seen[key]) return; seen[key] = true;
      if (currentPlace && p.id === currentPlace.id) return;
      out.push(p);
    });
    // Prefer duplicates from the same region as the player, when a place name is ambiguous.
    if (currentPlace) out.sort(function(a, b) { return (a.regionId === currentPlace.regionId ? 0 : 1) - (b.regionId === currentPlace.regionId ? 0 : 1); });
    return out.slice(0, 3);
  }

  function buildScenePacket(state, userInput, options) {
    options = options || {};
    var info = state && state['角色信息'] ? state['角色信息'] : {};
    var rawLocation = String(info['位置'] || '').trim();
    if (!rawLocation) return { text: '', meta: { matched: false, chars: 0, tokensEstimate: 0 } };
    var facts = W.sceneFacts(rawLocation);
    if (!facts.region && !facts.place) return { text: '', meta: { matched: false, chars: 0, tokensEstimate: 0, rawLocation: rawLocation } };
    var reg = facts.region, place = facts.place;
    var lines = ['# 可信世界资料 · 当前场景（只读在线地图快照）'];
    lines.push('当前位置文本：' + rawLocation);
    if (reg) lines.push('所在区域：' + reg.name.zh + '（' + reg.name.en + '）。' + clean(reg.bio, 160));
    if (place) lines.push('所在地点：' + place.name.zh + '（' + place.name.en + '，' + W.categoryOfType(place.type).label + '），资料归属：' + ((place.faction && (place.faction.zh || place.faction.en)) || '无记录') + '。' + clean(place.bio, 160));
    var factions = facts.factions || [];
    if (factions.length) lines.push('该区域记录的派系（含流动）：' + factions.slice(0, 8).map(function(f) { return (f.zh || f.en) + (f.roam ? '（流动）' : '') + (f.places ? '（资料中有' + f.places + '处）' : ''); }).join('、') + (factions.length > 8 ? ' 等' : '') + '。');
    if (reg && reg.animals && reg.animals.length) lines.push('该区域常见生物：' + reg.animals.join('、') + '。');
    var nearby = facts.nearby || [];
    var mentions = mentionedPlaces(userInput, place || null);
    var relevant = !!MOVE_WORDS.test(String(userInput || '')) || mentions.length > 0;
    if (nearby.length) {
      lines.push('邻近地点（只给相对直线方位；不代表实际道路距离）：' + nearby.slice(0, relevant ? 5 : 3).map(function(n) { return n.place.name.zh + '［' + n.direction + '］'; }).join('、') + '。');
    }
    if (mentions.length) {
      lines.push('玩家本轮提到的地点：' + mentions.map(function(p) {
        var direction = place && Number.isFinite(Number(p.x)) ? W.directionOf(Number(p.x) - Number(place.x), Number(p.z) - Number(place.z)) : null;
        return p.name.zh + '（' + W.categoryOfType(p.type).label + (p.regionId && W.getRegion(p.regionId) ? '，' + W.getRegion(p.regionId).name.zh : '') + (direction ? '，相对当前大致 ' + direction + ' 方' : '') + '）';
      }).join('；') + '。');
    }
    lines.push('使用约束：以上是本地只读世界数据，仅用于保持地点、派系、方位与风土一致。不要向玩家展示坐标、系统字段或伪造精确旅行时间；路况、安全、遭遇与耗时由当前剧情和状态决定。若角色实际移动，移动完成后由你按协议更新 角色信息.位置。');
    var text = lines.join('\n');
    var maxChars = Number(options.maxChars) > 0 ? Number(options.maxChars) : 1600;
    if (text.length > maxChars) text = text.slice(0, maxChars - 15) + '\n…[场景资料已截断]';
    return { text: text, meta: { matched: true, chars: text.length, tokensEstimate: Math.ceil(text.length / 1.5), regionId: reg ? reg.id : null, placeId: place ? place.id : null, mentionedPlaceIds: mentions.map(function(p) { return p.id; }), nearbyCount: Math.min(nearby.length, relevant ? 5 : 3), relevant: relevant } };
  }

  return { VERSION: 'world-context-0.1', buildScenePacket: buildScenePacket, mentionedPlaces: mentionedPlaces };
});
