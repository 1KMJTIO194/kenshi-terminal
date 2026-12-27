const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const S = require(path.join(root, 'js', 'kenshi-skills.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const YAML = require(path.join(root, 'js', 'kenshi-yaml.js'));

assert.strictEqual(S.VERSION, 'skills-schema-3');
assert.strictEqual(S.GROUPS.length, 8);
assert.strictEqual(S.ALL_SKILLS.length, 35);
assert.deepStrictEqual(S.GROUPS.map(g => g.key), ['基础属性', '战斗技能', '武器技能', '远程技能', '潜行技能', '运动技能', '科学技能', '贸易技能']);
assert.strictEqual(S.GROUPS.find(g => g.key === '武器技能').skills.length, 6);
assert.strictEqual(S.GROUPS.find(g => g.key === '远程技能').skills.length, 3);
assert.strictEqual(S.GROUPS.find(g => g.key === '科学技能').skills.length, 4);
assert.strictEqual(S.GROUPS.find(g => g.key === '贸易技能').skills.length, 6);

// Every online weapon slug maps to one of the six official weapon skill names.
const slugs = Array.from(new Set(Object.values(D.WEAPONS).map(w => w.slug)));
assert.ok(slugs.length >= 30);
for (const slug of slugs) {
  const name = S.weaponSkillForSlug(slug);
  assert.ok(['武士刀', '军刀', '砍刀', '重型武器', '钝器', '长柄刀'].includes(name), slug + ' weapon skill mapping');
}
assert.strictEqual(S.weaponSkillForSlug('katana'), '武士刀');
assert.strictEqual(S.weaponSkillForSlug('ringed-sabre'), '军刀');
assert.strictEqual(S.weaponSkillForSlug('short-cleaver'), '砍刀');
assert.strictEqual(S.weaponSkillForSlug('falling-sun'), '重型武器');
assert.strictEqual(S.weaponSkillForSlug('iron-club'), '钝器');
assert.strictEqual(S.weaponSkillForSlug('naginata'), '长柄刀');

// Official race multipliers from the supplied data (only the listed races/skills; default 1).
assert.strictEqual(S.getRaceXpMultiplier('沙克族', '力量'), 1.1);
assert.strictEqual(S.getRaceXpMultiplier('焦土之子', '力量'), 0.9);
assert.strictEqual(S.getRaceXpMultiplier('蜂巢族王子', '敏捷'), 1.2);
assert.strictEqual(S.getRaceXpMultiplier('沙克族', '敏捷'), 0.8);
assert.strictEqual(S.getRaceXpMultiplier('蜂巢族工蜂', '韧性'), 1.2);
assert.strictEqual(S.getRaceXpMultiplier('骨人', '躲闪'), 0.8);
assert.strictEqual(S.getRaceXpMultiplier('骨人', '力量'), 1);
assert.strictEqual(S.getRaceXpMultiplier('绿原之子', '烹饪'), 1);
assert.strictEqual(S.requiredXP(1), 100);
assert.strictEqual(S.requiredXP(2), 100);
assert.strictEqual(S.requiredXP(90), 100);
assert.strictEqual(S.XP_PER_LEVEL, 100);
assert.ok(Math.abs(S.legacyRequiredXP(2) - 110) < 1e-9);
// The supplied cumulative scale X(L)=101L/(101-L): every table anchor must match.
const cumulativeAnchors = [[10, 11.1, 148], [20, 24.9, 333], [30, 42.7, 569], [50, 99, 1320], [70, 228, 3041], [80, 385, 5130], [90, 826, 11018], [99, 5000, 66660]];
for (const [lv, expectedX, expectedHits] of cumulativeAnchors) {
  const x = S.cumulativeAmount(lv);
  assert.ok(Math.abs(x - expectedX) <= Math.max(0.05, expectedX * 0.001), 'cumulative X at ' + lv + ': ' + x);
  assert.strictEqual(Math.round(x / 0.075), expectedHits, 'same-level coefficient-1 hits (B=0.075) to Lv' + lv);
}
assert.strictEqual(S.cumulativeAmount(50), 101 * 50 / 51);
assert.strictEqual(S.cumulativeAmount(90), 101 * 90 / 11);

// Legacy schema migration: values carried to the new granular fields, defaults filled, input untouched.
const old = {
  '属性与技能': {
    '基础属性': { '力量': { value: 13, xp: 20 }, '敏捷': { value: 11, xp: 5 }, '韧性': { value: 12, xp: 0 }, '感知': { value: 9, xp: 3 }, '智力': { value: 8, xp: 0 }, '魅力': { value: 7, xp: 0 } },
    '战斗技能': { '近战攻击': { value: 4, xp: 10 }, '近战防御': { value: 3, xp: 20 }, '远程攻击': { value: 4, xp: 15 }, '闪避': { value: 7, xp: 8 }, '武术': { value: 2, xp: 0 } },
    '潜行技能': { '潜行': { value: 5, xp: 30 }, '开锁': { value: 1, xp: 0 }, '偷窃': { value: 1, xp: 0 }, '暗杀': { value: 1, xp: 0 } },
    '生存与劳动技能': { '急救': { value: 6, xp: 0 }, '科技知识': { value: 5, xp: 0 }, '游泳': { value: 2, xp: 0 }, '奔跑': { value: 3, xp: 0 }, '综合劳动': { value: 9, xp: 4 } }
  }
};
const before = JSON.stringify(old);
const migrated = S.migrateState(old);
assert.strictEqual(JSON.stringify(old), before, 'migration does not mutate input');
const sk = migrated['属性与技能'];
assert.strictEqual(sk.schemaVersion, 3);
assert.deepStrictEqual(Object.keys(sk).filter(k => k !== 'schemaVersion'), S.GROUPS.map(g => g.key));
assert.strictEqual(sk['基础属性']['力量'].value, 13);
assert.strictEqual(sk['战斗技能']['近战攻击'].value, 4);
assert.strictEqual(sk['战斗技能']['躲闪'].value, 7);
assert.strictEqual(sk['战斗技能']['闪避'], undefined);
assert.strictEqual(sk['战斗技能']['远程攻击'], undefined);
assert.ok(Math.abs(sk['战斗技能']['躲闪'].xp - 8 / S.legacyRequiredXP(7) * 100) < 1e-5, 'old progress fraction is preserved');
assert.strictEqual(sk['远程技能']['十字弩'].value, 4);
assert.strictEqual(sk['远程技能']['炮塔'].value, 4);
assert.strictEqual(sk['远程技能']['精准射击'].value, 4);
assert.strictEqual(sk['运动技能']['奔跑'].value, 3);
assert.strictEqual(sk['运动技能']['游泳'].value, 2);
assert.strictEqual(sk['科学技能']['战地医生'].value, 6);
assert.strictEqual(sk['科学技能']['科学'].value, 5);
assert.strictEqual(sk['科学技能']['工程师'].value, 1);
assert.strictEqual(sk['贸易技能']['劳动'].value, 9);
assert.ok(Math.abs(sk['贸易技能']['劳动'].xp - 4 / S.legacyRequiredXP(9) * 100) < 1e-5);
assert.strictEqual(sk['贸易技能']['烹饪'].value, 1);
assert.ok(Math.abs(sk['潜行技能']['潜行'].xp - 30 / S.legacyRequiredXP(5) * 100) < 1e-5);
assert.strictEqual(sk['生存与劳动技能'], undefined);
assert.strictEqual(sk['基础属性']['魅力'].value, 7);
// Idempotence: v3 in -> same numbers out.
const again = S.migrateState(migrated);
assert.deepStrictEqual(again['属性与技能'], sk);
assert.strictEqual(S.findSkill(migrated, '躲闪').value, 7);
assert.strictEqual(S.findSkill(migrated, '闪避').value, 7, 'old alias resolves to new skill');

// Fresh raw init state remains parseable and migrates to all 35 skills.
const ctx = { window: {}, globalThis: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), ctx);
const raw = ctx.window.KENSHI_INITVAR_YAML;
const parsed = YAML.parse(raw);
const fresh = S.migrateState(parsed);
assert.strictEqual(fresh['属性与技能'].schemaVersion, 3);
for (const g of S.GROUPS) for (const name of g.skills) assert.ok(fresh['属性与技能'][g.key][name] && Number.isFinite(fresh['属性与技能'][g.key][name].value), g.key + '.' + name);
assert.strictEqual(fresh['属性与技能']['基础属性']['力量'].value, 10);
assert.ok(Math.abs(fresh['属性与技能']['基础属性']['力量'].xp - 30 / S.legacyRequiredXP(10) * 100) < 1e-5, 'initvar old level-10 xp30 becomes 12.72 progress points');
assert.strictEqual(fresh['属性与技能']['战斗技能']['近战攻击'].xp, 30, 'level-1 xp30 keeps the same 30% progress');
assert.ok(ctx.window.KENSHI_MVU_RULES.includes('schemaVersion 3') && ctx.window.KENSHI_MVU_RULES.includes('不得重复发放'));
assert.ok(ctx.window.KENSHI_MVU_RULES.includes('每级经验条固定100点') && !ctx.window.KENSHI_MVU_RULES.includes('100 × 1.1^'));
assert.ok(ctx.window.KENSHI_MVU_RULES.includes('武器技能') && ctx.window.KENSHI_MVU_RULES.includes('战地医生'));
// Schema3 normalizes an overfilled bar and carries whole levels, then stays idempotent.
const over = JSON.parse(JSON.stringify(migrated));
over['属性与技能']['战斗技能']['近战攻击'].xp = 125.5;
const wrapped = S.migrateState(over)['属性与技能']['战斗技能']['近战攻击'];
assert.strictEqual(wrapped.value, 5);
assert.strictEqual(wrapped.xp, 25.5);
assert.deepStrictEqual(S.migrateState(S.migrateState(over))['属性与技能'], S.migrateState(over)['属性与技能']);

console.log('SKILL SCHEMA V3 TESTS PASSED!');
console.log(' - 8 groups / 35 skills, 32 online weapon slugs mapped to six weapon skills: OK');
console.log(' - official race XP multipliers and legacy migration aliases/idempotence/immutability: OK');
console.log(' - old per-point bars migrate by level-fraction; fixed 100-point bar, cumulative anchors and MVU rules: OK');
