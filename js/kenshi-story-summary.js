/* =================================================================================
   KenshiStorySummary — persistent, program-maintained 剧情总结 timeline.

   state.剧情总结 is an Array<string> of plain one-line summaries in chronological order.
   Display numbering "1. … 2. … 3. …" is generated from the array index, never stored.
   After every successful host/assistant message the app appends one entry:
     - normal AI replies use their <sum> summary (fallback: a short story excerpt);
     - opening greeting, battle reports and post-battle recruitment use their message.sum.
   Old saves are backfilled once from their assistant messages; message snapshots receive
   the matching prefix so rollback rewinds the summary timeline as well.
   AI must not write this field: the local app owns it.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KenshiStorySummary = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var FIELD = '剧情总结';
  var VERSION = 1;
  var MAX_ENTRY_LENGTH = 600;

  function clean(text) {
    return String(text === undefined || text === null ? '' : text)
      .replace(/<[^>]+>/g, ' ')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function normalizeEntry(text) {
    var s = clean(text);
    if (!s) return '';
    s = s.replace(/^\s*(?:\d+\s*[.、．)）]|[（(]\d+[)）]|[-*•])\s*/, '').trim();
    if (s.length > MAX_ENTRY_LENGTH) s = s.slice(0, MAX_ENTRY_LENGTH - 1).replace(/\s+$/, '') + '…';
    return s;
  }
  function isFailedHostMessage(msg) {
    if (!msg || msg.role !== 'assistant') return true;
    var content = clean(msg.content);
    if (!content || content === '……' || content === '...') return true;
    if (content.indexOf('[请求失败]') === 0) return true;
    if (content.indexOf('[已手动停止生成]') !== -1) return true;
    return false;
  }
  /** Text actually appended. A missing <sum> gets a short deterministic excerpt, never an empty bullet. */
  function entryTextForMessage(msg) {
    if (!msg || msg.role !== 'assistant' || isFailedHostMessage(msg)) return '';
    var preferred = normalizeEntry(msg.sum);
    if (preferred) return preferred;
    var content = normalizeEntry(msg.content);
    if (!content) return '';
    return content.length > 180 ? content.slice(0, 179).replace(/\s+$/, '') + '…' : content;
  }
  function ensureState(state) {
    if (!state || typeof state !== 'object') return state;
    if (!Array.isArray(state[FIELD])) state[FIELD] = [];
    var out = [];
    state[FIELD].forEach(function(v) { var s = normalizeEntry(v); if (s) out.push(s); });
    state[FIELD] = out;
    return state;
  }
  function entries(state) {
    if (Array.isArray(state)) return state.slice();
    if (!state || !Array.isArray(state[FIELD])) return [];
    return state[FIELD].slice();
  }
  /** "1. …\n2. …\n3. …"; empty list → ''. */
  function numbered(stateOrList) {
    return entries(stateOrList).map(function(v, i) { return (i + 1) + '. ' + v; }).join('\n');
  }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  /** Pure append: returns a new state; the input is not mutated. */
  function appendEntry(state, text) {
    var entry = normalizeEntry(text);
    if (!entry) return { ok: false, reason: 'empty', state: state };
    var next = state && typeof state === 'object' ? clone(state) : {};
    ensureState(next);
    next[FIELD].push(entry);
    return { ok: true, state: next, entry: entry, index: next[FIELD].length };
  }
  /**
   * One-time migration of an old session: replay completed assistant messages in order,
   * attach each prefix to that message's rollback snapshot, and store final list in stat_data.
   * Idempotent via summaryVersion; returns true when the session was changed and should be saved.
   */
  function migrateSession(session) {
    if (!session || typeof session !== 'object' || !Array.isArray(session.messages)) return false;
    if (session.summaryVersion === VERSION && session.stat_data && Array.isArray(session.stat_data[FIELD])) return false;
    var collected = [];
    session.messages.forEach(function(msg) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.role === 'assistant') {
        var entry = entryTextForMessage(msg);
        if (entry) {
          collected.push(entry);
          msg.summaryRecorded = true;
          msg.summaryIndex = collected.length;
        }
        if (msg.variablesAfter && typeof msg.variablesAfter === 'object') {
          msg.variablesAfter[FIELD] = collected.slice();
        }
      }
    });
    if (!session.stat_data || typeof session.stat_data !== 'object') session.stat_data = {};
    session.stat_data[FIELD] = collected.slice();
    session.summaryVersion = VERSION;
    return true;
  }

  return { FIELD: FIELD, VERSION: VERSION, MAX_ENTRY_LENGTH: MAX_ENTRY_LENGTH, normalizeEntry: normalizeEntry, clean: clean, entryTextForMessage: entryTextForMessage, isFailedHostMessage: isFailedHostMessage, ensureState: ensureState, entries: entries, numbered: numbered, appendEntry: appendEntry, migrateSession: migrateSession };
});
