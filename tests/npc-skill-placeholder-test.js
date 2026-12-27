const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const S = require(path.join(root, 'js', 'kenshi-skills.js'));
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');

// Regression: the em dash in NPC details is a missing-value placeholder, not a real zero.
// Old saved / AI-authored profiles may lack skill keys added later. They must be upgraded
// with the same deterministic derivation instead of rendered as blank dashes.
const fresh = N.generate({ seed: 73, tier: 2 });
assert.ok(N.validate(fresh).ok);
const legacy = JSON.parse(JSON.stringify(fresh));
const removed = ['战地医生', '机器人学', '武器工匠', '烹饪', '躲闪'];
for (const k of removed) delete legacy.skills[k];
assert.strictEqual(N.validate(legacy).ok, false, 'partial legacy profile fails validation until upgraded');
const upgraded = N.upgradeProfile(legacy);
assert.ok(N.validate(upgraded).ok, 'upgradeProfile fills every missing skill');
const detailSkills = S.ALL_SKILLS.filter(k => ['力量', '敏捷', '韧性', '感知', '智力', '魅力'].indexOf(k) === -1);
assert.strictEqual(detailSkills.length, 29);
for (const k of detailSkills) assert.ok(Number.isFinite(Number(upgraded.skills[k])) && Number(upgraded.skills[k]) >= 1, 'skill has numeric fallback: ' + k);
assert.strictEqual(upgraded.skills['武士刀'], fresh.skills['武士刀'], 'existing known values are preserved');
assert.ok(JSON.stringify(upgraded) !== JSON.stringify(legacy) && legacy.skills['烹饪'] === undefined, 'upgrade is a fresh value and does not hide the original profile by mutation');
// No dash placeholder in the NPC profile renderer anymore.
const start = app.indexOf('  function renderNpcBattleProfile(profile, openByDefault, relation) {');
const end = app.indexOf('  function renderTradeAdvisory(s) {', start);
assert.ok(start > 0 && end > start); const renderer = app.slice(start, end);
assert.ok(renderer.includes('Npc.upgradeProfile(profile)'), 'renderer self-heals legacy profile');
assert.ok(!renderer.includes("=== undefined ? '—'"), 'renderer no longer prints em dash for missing skills');
assert.ok(renderer.includes("'未记录'"), 'even a structurally impossible missing value gets explicit label instead of bare dash');
// Both callers normalize before using cached profiles (social + location).
assert.ok((app.match(/\.upgradeProfile\(profile\)/g) || []).length >= 3, 'display callers and renderer all normalize a copy');
assert.ok(app.includes("if (profile && window.KenshiCombatNpc && typeof window.KenshiCombatNpc.upgradeProfile === 'function')"));
assert.ok(app.includes("if (profile && Npc && typeof Npc.upgradeProfile === 'function')"));
console.log('NPC SKILL PLACEHOLDER REGRESSION TESTS PASSED!');
console.log(' - missing "—" means no recorded value, not a real stat; legacy partial profiles derive all 29 skills deterministically; existing values retained; no dash placeholder in detail renderer');
