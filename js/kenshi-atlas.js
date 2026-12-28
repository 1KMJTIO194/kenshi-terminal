/* =================================================================================
   KenshiAtlas — dependency-free interactive SVG world map for the local terminal.
   Uses the pinned online-derived world snapshot (KenshiWorldData), no network or
   game-art tiles are required at runtime. This is a UI layer only: clicking a
   location can propose a travel action; it never teleports the player or edits MVU.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-world-data.js'));
  else root.KenshiAtlas = factory(root.KenshiWorldData);
})(typeof self !== 'undefined' ? self : this, function(W) {
  'use strict';
  if (!W) throw new Error('KenshiAtlas requires KenshiWorldData');
  var EXTENT = 147456;
  var state = { zoom: 1.35, centerX: 0, centerZ: 0, selectedPlaceId: null, selectedRegionId: null, filter: 'all', query: '', message: '', lastLocationKey: null, initialized: false };
  var el = null, currentData = null, callbacks = {}, drag = null;

  function esc(v) { return String(v === undefined || v === null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function num(v) { var n = Number(v); return Number.isFinite(n) ? n : 0; }
  function span() { return (EXTENT * 2) / state.zoom; }
  function viewBox() { var s = span(); return [state.centerX - s / 2, state.centerZ - s / 2, s, s].map(function(n) { return n.toFixed(2); }).join(' '); }
  function clampZoom(z) { return Math.max(0.75, Math.min(7, z)); }
  function currentState() { return currentData || {}; }
  function currentResolved() { var cur = state; var data = currentState(); return W.findPlaceForLocation((data['角色信息'] || {})['位置'] || ''); }
  function locKey(data) { return String((data['角色信息'] || {})['位置'] || ''); }

  function ensureForState(data) {
    currentData = data || {};
    var key = locKey(currentData);
    if (!state.initialized || state.lastLocationKey !== key) {
      var r = W.findPlaceForLocation(key);
      if (r.place) { state.centerX = r.place.x; state.centerZ = r.place.z; state.selectedPlaceId = r.place.id; state.selectedRegionId = r.place.regionId || null; state.zoom = 1.45; }
      else if (r.region && r.region.label) { state.centerX = r.region.label[0]; state.centerZ = r.region.label[1]; state.selectedPlaceId = null; state.selectedRegionId = r.region.id; state.zoom = 1.1; }
      else { state.centerX = 0; state.centerZ = 0; state.selectedPlaceId = null; state.selectedRegionId = null; state.zoom = 1.15; }
      state.lastLocationKey = key; state.initialized = true; state.message = '';
    }
  }

  function regionPath(region) {
    var out = [];
    (region.polygons || []).forEach(function(poly) {
      (poly || []).forEach(function(ring) {
        if (!ring || !ring.length) return;
        out.push('M' + ring.map(function(pt) { return pt[0] + ' ' + pt[1]; }).join('L') + 'Z');
      });
    });
    return out.join(' ');
  }

  function chipLabel(c) { return c.label; }

  function buildRegionSvg() {
    var labels = state.zoom >= 1.65;
    return W.REGIONS.map(function(r) {
      var color = /^#[0-9a-fA-F]{3,8}$/.test(r.colour) ? r.colour : '#778899';
      var cls = 'atlas-region' + (state.selectedRegionId === r.id ? ' selected' : '');
      var label = r.label && labels ? '<text class="atlas-region-label" data-region-id="' + esc(r.id) + '" x="' + r.label[0] + '" y="' + r.label[1] + '" font-size="' + (2450 / state.zoom) + '" text-anchor="middle">' + esc(r.name.zh) + '</text>' : '';
      return '<path class="' + cls + '" data-region-id="' + esc(r.id) + '" d="' + regionPath(r) + '" fill="' + color + '" fill-opacity="0.2" fill-rule="evenodd" vector-effect="non-scaling-stroke"><title>' + esc(r.name.zh) + ' · ' + esc(r.name.en) + '</title></path>' + label;
    }).join('');
  }

  function categoryInfo(type) { return W.categoryOfType(type); }
  function placeIsVisible(p) { return state.filter === 'all' || p.category === state.filter; }

  function buildPlaceSvg() {
    var resolved = currentResolved();
    var currentId = resolved.place ? resolved.place.id : null;
    var shown = W.PLACES.filter(placeIsVisible);
    var base = Math.min(1, state.zoom);
    var markers = shown.map(function(p) {
      var cat = categoryInfo(p.type);
      var town = p.type === 2;
      var selected = state.selectedPlaceId === p.id, current = currentId === p.id;
      var cls = 'atlas-place cat-' + cat.key + (town ? ' town' : '') + (selected ? ' selected' : '') + (current ? ' current' : '');
      var r = (town ? 1650 : 950) / state.zoom;
      var showLabel = selected || current || town;
      if (!showLabel && state.zoom >= 3 && (p.type === 3 || p.category === 'outpost')) showLabel = true;
      var label = showLabel ? '<text class="atlas-place-label" x="' + (r + 600 / state.zoom) + '" y="' + (r * 0.32) + '" font-size="' + (2750 / state.zoom) + '">' + esc(p.name.zh) + '</text>' : '';
      return '<g class="' + cls + '" data-place-id="' + esc(p.id) + '" transform="translate(' + p.x + ' ' + p.z + ')"><circle r="' + r.toFixed(1) + '" fill="' + cat.color + '" vector-effect="non-scaling-stroke"></circle>' + label + '<title>' + esc(p.name.zh) + ' · ' + esc(cat.label) + '</title></g>';
    }).join('');
    return { html: markers, shown: shown.length };
  }

  function detailHtml() {
    var resolved = currentResolved();
    var cur = resolved.place;
    if (state.selectedPlaceId) {
      var p = W.getPlace(state.selectedPlaceId);
      if (!p) { state.selectedPlaceId = null; return detailHtml(); }
      var region = p.regionId ? W.getRegion(p.regionId) : null;
      var cat = categoryInfo(p.type);
      var near = W.nearbyPlaces(p, { limit: 4 });
      var isCurrent = cur && cur.id === p.id;
      return '<div class="atlas-detail">' +
        '<div class="atlas-detail-kicker">地点档案 // PLACE</div>' +
        '<div class="atlas-detail-title">' + esc(p.name.zh) + (isCurrent ? ' <span class="atlas-here-badge">当前位置</span>' : '') + '</div>' +
        '<div class="atlas-detail-sub">' + esc(p.name.en) + ' · ' + esc(cat.label) + '</div>' +
        '<div class="atlas-detail-tags"><span class="atlas-tag" style="border-color:' + cat.color + ';color:' + cat.color + '">' + esc(cat.label) + '</span><span class="atlas-tag">' + esc(p.faction.zh || p.faction.en || '无记录') + '</span><span class="atlas-tag">' + esc(region ? region.name.zh : '区域未知') + '</span></div>' +
        '<p class="atlas-detail-bio">' + esc(p.bio || '暂无简介。') + '</p>' +
        '<div class="atlas-detail-sub">坐标 ' + esc(p.x) + ', ' + esc(p.z) + '</div>' +
        '<div class="atlas-detail-actions"><button type="button" class="btn btn-accent btn-sm" data-atlas-action="travel" data-place-name="' + esc(p.name.zh) + '">将「前往」填入剧情</button><button type="button" class="btn btn-outline btn-sm" data-atlas-action="arrive" data-place-id="' + esc(p.id) + '">本地到达</button><button type="button" class="btn btn-outline btn-sm" data-atlas-action="nearby-place" data-place-id="' + esc(p.id) + '">放大到此处</button></div>' +
        '<div class="atlas-near-title">附近地点 <small>直线方位 / 距离，仅供方位参考</small></div>' +
        '<div class="atlas-near-list">' + near.map(function(n) { return '<button type="button" class="atlas-near-btn" data-place-id="' + esc(n.place.id) + '"><b>' + esc(n.place.name.zh) + '</b><span>' + esc(n.direction) + ' · ' + esc(n.distance) + '</span><small>' + esc(categoryInfo(n.place.type).label) + '</small></button>'; }).join('') + '</div>' +
      '</div>';
    }
    if (state.selectedRegionId) {
      var rg = W.getRegion(state.selectedRegionId);
      if (!rg) { state.selectedRegionId = null; return detailHtml(); }
      var factions = W.regionFactions(rg.id);
      var places = W.placesInRegion(rg.id);
      return '<div class="atlas-detail">' +
        '<div class="atlas-detail-kicker">区域档案 // REGION</div>' +
        '<div class="atlas-detail-title">' + esc(rg.name.zh) + '</div><div class="atlas-detail-sub">' + esc(rg.name.en) + ' · ' + places.length + ' 个已记录地点</div>' +
        '<p class="atlas-detail-bio">' + esc(rg.bio || '暂无简介。') + '</p>' +
        '<div class="atlas-near-title">地区派系 <small>含流动势力</small></div>' +
        '<div class="atlas-faction-list">' + (factions.length ? factions.map(function(f) { return '<span class="atlas-faction-chip">' + esc(f.zh || f.en) + (f.roam ? ' <i>流动</i>' : '') + (f.places ? ' <i>' + esc(f.places) + ' 处</i>' : '') + '</span>'; }).join('') : '<span class="location-more">暂无记录</span>') + '</div>' +
        (rg.animals && rg.animals.length ? '<div class="atlas-detail-sub">常见生物：' + esc(rg.animals.join('、')) + '</div>' : '') +
        '<div class="atlas-near-title">地点列表</div><div class="atlas-near-list">' + places.slice(0, 12).map(function(pp) { return '<button type="button" class="atlas-near-btn" data-place-id="' + esc(pp.id) + '"><b>' + esc(pp.name.zh) + '</b><small>' + esc(categoryInfo(pp.type).label) + '</small></button>'; }).join('') + '</div>' +
      '</div>';
    }
    var r = resolved;
    return '<div class="atlas-detail">' +
      '<div class="atlas-detail-kicker">当前位置 // YOU ARE HERE</div>' +
      '<div class="atlas-detail-title">' + esc(r.place ? r.place.name.zh : (r.region ? r.region.name.zh : '未知地点')) + '</div>' +
      '<div class="atlas-detail-sub">' + esc(r.place ? r.place.name.en : (r.region ? r.region.name.en : '角色信息.位置 未匹配')) + '</div>' +
      (r.place ? '<p class="atlas-detail-bio">' + esc(r.place.bio || '') + '</p>' : '') +
      '<div class="atlas-detail-sub">当前位置文本：' + esc((currentState()['角色信息'] || {})['位置'] || '未知') + '</div>' +
      '<div class="atlas-near-title">怎么用这张地图</div>' +
      '<ul class="atlas-help"><li>拖动地图平移；滚轮或右上角按钮缩放。</li><li>点击区域看势力与动物，点击圆点看地点档案与附近地点。</li><li>搜索地名或点击提示地点会把行动填入剧情输入框，不会直接瞬移或改存档。</li><li>地图只发送当前场景摘要给 AI，完整多边形与地点表不会进入 Prompt。</li></ul>' +
      '<div class="atlas-detail-actions"><button type="button" class="btn btn-outline btn-sm" data-atlas-action="locate">回到当前位置</button></div>' +
    '</div>';
  }

  function filterBar(shownCount) {
    var options = [{ key: 'all', label: '全部', count: W.PLACES.length }].concat(W.CATEGORIES.map(function(c) { return { key: c.key, label: chipLabel(c), count: W.PLACES.filter(function(p) { return p.category === c.key; }).length }; })).filter(function(c) { return c.key === 'all' || c.count > 0; });
    return options.map(function(c) { return '<button type="button" class="atlas-filter-btn' + (state.filter === c.key ? ' active' : '') + '" data-atlas-filter="' + esc(c.key) + '">' + esc(c.label) + ' <i>' + c.count + '</i></button>'; }).join('');
  }

  function html() {
    var places = buildPlaceSvg();
    var resolved = currentResolved();
    var currentText = resolved.place ? resolved.place.name.zh : (resolved.region ? resolved.region.name.zh + '（仅区域匹配）' : '未匹配地图');
    return '<div class="atlas-shell">' +
      '<div class="atlas-toolbar panel-card"><div class="atlas-toolbar-head"><div><div class="atlas-kicker">WORLD ATLAS // 交互世界地图</div><h3>探索废土</h3></div><div class="atlas-zoom-row"><button type="button" id="atlasZoomOut" class="atlas-tool-btn" title="缩小">−</button><span id="atlasZoomLabel">' + state.zoom.toFixed(1) + '×</span><button type="button" id="atlasZoomIn" class="atlas-tool-btn" title="放大">＋</button><button type="button" id="atlasLocate" class="atlas-tool-btn wide" title="回到当前位置">⌖ 当前</button><button type="button" id="atlasReset" class="atlas-tool-btn wide" title="显示整个世界">重置</button></div></div>' +
      '<div class="atlas-search-row"><input id="atlasSearchInput" class="atlas-search-input" type="search" maxlength="40" placeholder="搜索城镇 / 区域地点（中英文均可）" value="' + esc(state.query) + '" /><button type="button" id="atlasSearchBtn" class="btn btn-outline btn-sm">搜索地点</button><span class="atlas-current-inline">当前位置：<b>' + esc(currentText) + '</b></span></div>' +
      '<div class="atlas-filter-row">' + filterBar(places.shown) + '<span class="atlas-count">显示 ' + places.shown + ' / ' + W.PLACES.length + ' 个地点 · ' + W.REGIONS.length + ' 个区域</span></div>' +
      (state.message ? '<div class="atlas-message">' + esc(state.message) + '</div>' : '') +
      '</div>' +
      '<div class="atlas-layout"><div class="atlas-canvas-panel panel-card"><svg id="atlasSvg" viewBox="' + viewBox() + '" preserveAspectRatio="xMidYMid meet" aria-label="Kenshi 废土交互地图">' +
        '<rect class="atlas-bg" x="' + (-EXTENT) + '" y="' + (-EXTENT) + '" width="' + (EXTENT * 2) + '" height="' + (EXTENT * 2) + '"></rect>' +
        '<g class="atlas-regions">' + buildRegionSvg() + '</g><g class="atlas-places">' + places.html + '</g></svg>' +
        '<div class="atlas-legend"><span><i class="dot current"></i>当前位置</span><span><i class="dot town"></i>城镇</span><span><i class="dot other"></i>其他地点</span><span class="atlas-legend-hint">拖动平移 · 滚轮缩放 · 点击查看</span></div></div>' +
        '<div class="atlas-side panel-card" id="atlasDetail">' + detailHtml() + '</div></div>' +
      '<div class="atlas-source">地图数据快照：<a href="' + esc(W.SOURCE.repo) + '" target="_blank" rel="noopener">RockChinQ/kenshi-map</a>（MIT 代码；游戏内容 © Lo-Fi Games）commit ' + esc(String(W.SOURCE.commit).slice(0, 7)) + ' · 游戏版本 ' + esc(W.SOURCE.gameVersion) + ' · 本地离线绘制，不请求瓦片。区域/坐标/简介用于辅助推演，直线距离不等于路程。</div></div>';
  }

  function render() { if (!el) return; el.innerHTML = html(); bind(); }
  function setViewBoxOnly() { var svg = el && el.querySelector('#atlasSvg'); if (svg) svg.setAttribute('viewBox', viewBox()); var z = el && el.querySelector('#atlasZoomLabel'); if (z) z.textContent = state.zoom.toFixed(1) + '×'; }
  function setZoom(z) { state.zoom = clampZoom(z); state.message = ''; render(); }
  function zoomBy(f) { setZoom(state.zoom * f); }
  function reset() { state.zoom = 1.15; state.centerX = 0; state.centerZ = 0; state.selectedPlaceId = null; state.selectedRegionId = null; state.message = ''; render(); }
  function locate() { var r = currentResolved(); if (r.place) { state.centerX = r.place.x; state.centerZ = r.place.z; state.selectedPlaceId = r.place.id; state.selectedRegionId = r.place.regionId || null; state.zoom = Math.max(1.6, state.zoom); } else if (r.region && r.region.label) { state.centerX = r.region.label[0]; state.centerZ = r.region.label[1]; state.selectedPlaceId = null; state.selectedRegionId = r.region.id; state.zoom = Math.max(1.2, state.zoom); } else { state.message = '当前位置未能匹配到在线地图地点，仅显示全世界。'; } render(); }
  function selectPlace(id) { var p = W.getPlace(id); if (!p) return; state.selectedPlaceId = id; state.selectedRegionId = p.regionId || null; state.centerX = p.x; state.centerZ = p.z; state.zoom = Math.max(1.95, state.zoom); state.message = ''; render(); }
  function selectRegion(id) { if (!W.getRegion(id)) return; state.selectedRegionId = id; state.selectedPlaceId = null; state.message = ''; render(); }
  function setFilter(key) { state.filter = key || 'all'; state.message = ''; render(); }
  function search(q) {
    state.query = String(q === undefined || q === null ? '' : q).trim();
    if (!state.query) { state.message = '请输入地点名或英文名。'; render(); return; }
    var hits = W.search(state.query, 1);
    if (!hits.length) { state.message = '没有找到「' + state.query + '」对应的地点（在线地图快照）。'; render(); return; }
    var p = hits[0].place; state.filter = 'all'; state.selectedPlaceId = p.id; state.selectedRegionId = p.regionId || null; state.centerX = p.x; state.centerZ = p.z; state.zoom = Math.max(2.25, state.zoom); state.message = '已定位：' + p.name.zh + (hits[0].score > 0 ? '（按名称最接近的地点）' : ''); render();
  }

  function bind() {
    if (!el) return;
    var svg = el.querySelector('#atlasSvg');
    var zIn = el.querySelector('#atlasZoomIn'), zOut = el.querySelector('#atlasZoomOut'), resetBtn = el.querySelector('#atlasReset'), locateBtn = el.querySelector('#atlasLocate');
    if (zIn) zIn.addEventListener('click', function() { zoomBy(1.3); });
    if (zOut) zOut.addEventListener('click', function() { zoomBy(1 / 1.3); });
    if (resetBtn) resetBtn.addEventListener('click', reset);
    if (locateBtn) locateBtn.addEventListener('click', locate);
    var searchBtn = el.querySelector('#atlasSearchBtn'); var input = el.querySelector('#atlasSearchInput');
    if (searchBtn) searchBtn.addEventListener('click', function() { search(input ? input.value : ''); });
    if (input) input.addEventListener('keydown', function(ev) { if (ev.key === 'Enter') { ev.preventDefault(); search(input.value); } });
    var filterBtns = el.querySelectorAll('[data-atlas-filter]'); Array.prototype.forEach.call(filterBtns, function(b) { b.addEventListener('click', function() { setFilter(b.getAttribute('data-atlas-filter')); }); });
    if (!svg) return;
    svg.addEventListener('click', function(ev) {
      if (state.suppressClickUntil && Date.now() < state.suppressClickUntil) return;
      var placeEl = ev.target && ev.target.closest ? ev.target.closest('[data-place-id]') : null;
      if (placeEl) { selectPlace(placeEl.getAttribute('data-place-id')); return; }
      var regionEl = ev.target && ev.target.closest ? ev.target.closest('[data-region-id]') : null;
      if (regionEl) selectRegion(regionEl.getAttribute('data-region-id'));
    });
    svg.addEventListener('wheel', function(ev) { ev.preventDefault(); zoomBy(ev.deltaY < 0 ? 1.18 : 1 / 1.18); }, { passive: false });
svg.addEventListener('pointerdown', function(ev) { if (ev.button !== undefined && ev.button !== 0) return; var pressed = ev.target && ev.target.closest ? ev.target.closest('[data-place-id]') : null; drag = { x: ev.clientX, y: ev.clientY, cx: state.centerX, cz: state.centerZ, moved: false, pressedPlaceId: pressed ? pressed.getAttribute('data-place-id') : null }; if (svg.setPointerCapture) try { svg.setPointerCapture(ev.pointerId); } catch (e) {} });
    svg.addEventListener('pointermove', function(ev) { if (!drag) return; var dx = ev.clientX - drag.x, dy = ev.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) < 5) return; drag.moved = true; var rect = svg.getBoundingClientRect(); var px = rect && rect.width ? Math.max(1, rect.width) : 900; var py = rect && rect.height ? Math.max(1, rect.height) : 560; var scale = span() / Math.max(1, Math.min(px, py)); state.centerX = drag.cx - dx * scale; state.centerZ = drag.cz - dy * scale; setViewBoxOnly(); });
function endDrag(ev) { if (drag && drag.moved) state.suppressClickUntil = Date.now() + 150; else if (ev && ev.type === 'pointerup' && drag && drag.pressedPlaceId) { var id = drag.pressedPlaceId; drag = null; selectPlace(id); return; } drag = null; }
    svg.addEventListener('pointerup', endDrag); svg.addEventListener('pointercancel', endDrag); svg.addEventListener('pointerleave', function() { if (drag) endDrag(); });
    Array.prototype.forEach.call(el.querySelectorAll('[data-atlas-action]'), function(b) { b.addEventListener('click', function() { var act = b.getAttribute('data-atlas-action'); if (act === 'travel' && callbacks.onTravel) callbacks.onTravel(b.getAttribute('data-place-name')); else if (act === 'arrive' && callbacks.onArrive) callbacks.onArrive(b.getAttribute('data-place-id')); else if (act === 'locate') locate(); else if (act === 'nearby-place') selectPlace(b.getAttribute('data-place-id')); }); });
    Array.prototype.forEach.call(el.querySelectorAll('#atlasDetail [data-place-id]'), function(b) { b.addEventListener('click', function() { selectPlace(b.getAttribute('data-place-id')); }); });
  }

  function mount(container, data, options) {
    el = container; callbacks = options || {}; ensureForState(data || {}); render();
  }
  function getView() { return JSON.parse(JSON.stringify(state)); }
  function invalidate() { state.initialized = false; }

  return { VERSION: 'atlas-0.1', mount: mount, render: render, renderMap: render, getView: getView, invalidate: invalidate,
    zoomIn: function() { zoomBy(1.3); }, zoomOut: function() { zoomBy(1 / 1.3); }, reset: reset, locate: locate, selectPlace: selectPlace, selectRegion: selectRegion,
    setFilter: setFilter, search: search, regionPathD: regionPath, state: state };
});
