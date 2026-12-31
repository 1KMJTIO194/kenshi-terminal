const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const S = require(path.join(root, 'js', 'kenshi-shinobi-thieves.js'));

const expectedTowns = ['阿德马克', '科隆斯城', '开顿城', '赫夫特城', '恒城', '蒙格勒', '枢纽城', '小巴泰镇'];
const expectedBarControllers = ['死猫村', '帝国平民', '沙克王国', '科技猎手', '圣国', '联合城'];
const expectedRegions = ['边境之地', '恒城', '飞掠沙漠', '蜘蛛平原', '大沙漠', '钩子海滨', '沼泽地'];

assert.deepStrictEqual(S.TOWER_TOWNS, expectedTowns);
assert.deepStrictEqual(S.BAR_SQUAD_CONTROLLERS, expectedBarControllers);
assert.deepStrictEqual(S.WILD_REGIONS, expectedRegions);
assert.deepStrictEqual(S.FACTION.towerTowns, expectedTowns);
assert.deepStrictEqual(S.FACTION.barSquadControllers, expectedBarControllers);
assert.deepStrictEqual(S.FACTION.wildRegions, expectedRegions);
assert.deepStrictEqual(S.RACE_WEIGHTS, [
  { race: '绿原之子', weight: 90 },
  { race: '焦土之子', weight: 200 },
  { race: '蜂巢族王子', weight: 30 },
  { race: '蜂巢族兵蜂', weight: 5 },
  { race: '蜂巢族工蜂', weight: 30 }
]);
assert.deepStrictEqual(S.RELATIONS, { default: 0, specific: { '反蓄奴者': 50, '漂流者': 100 } });

assert.strictEqual(S.FACTION.name, '忍者小偷');
assert.strictEqual(S.FACTION.englishName, 'Shinobi Thieves');
assert.ok(S.FACTION.aliases.includes('Shinobi Thieves') && S.FACTION.aliases.includes('Thieves'));
assert.ok(S.FACTION.quote.includes('这里是个安全的地方') && S.FACTION.quote.includes('出售你偷来的东西') && S.FACTION.quote.includes('低价买进'));

assert.strictEqual(S.MEMBERSHIP.fee, 10000);
assert.strictEqual(S.FACTION.membership.fee, 10000);
assert.strictEqual(S.MEMBERSHIP.joinedBy, '小偷头头');
assert.strictEqual(S.MEMBERSHIP.noDiscrimination, true);
assert.ok(S.MEMBERSHIP.benefits.includes('自由使用暗杀人形模型') && S.MEMBERSHIP.benefits.includes('自由使用锁匠训练盒') && S.MEMBERSHIP.benefits.includes('自由使用盗贼塔内的床'));
assert.ok(S.MEMBERSHIP.restriction.includes('不能使用训练设施和床，也不能获取服务'));
assert.strictEqual(S.FACTION.trade.priceMultiplier, 0.5);
assert.strictEqual(S.FACTION.trade.sellsAtBasePercent, 50);
assert.strictEqual(S.FACTION.trade.buysAtBasePercent, 50);
assert.strictEqual(S.FACTION.trade.buysStolenGoods, true);
assert.strictEqual(S.FACTION.trade.buysContraband, true);

assert.strictEqual(S.TOWER.name, '盗贼塔');
assert.strictEqual(S.TOWER.englishName, 'Thieves');
assert.strictEqual(S.TOWER.fcsSquad, 'Thieves Guild');
assert.strictEqual(S.TOWER.category, 'BD_HQ');
assert.strictEqual(S.TOWER.public, true);
assert.strictEqual(S.TOWER.buildingType, '望楼');
assert.strictEqual(S.TOWER.bed.publicRent, false);
assert.strictEqual(S.TOWER.bed.alliedFree, true);
assert.ok(S.TOWER.bed.rule.includes('床位不对外出租'));
assert.strictEqual(S.TOWER.trade.priceMultiplier, 0.5);
assert.strictEqual(S.TOWER.trade.sellsAtBasePercent, 50);
assert.strictEqual(S.TOWER.trade.buysAtBasePercent, 50);
assert.strictEqual(S.TOWER.trade.openAllDay, true);
assert.strictEqual(S.TOWER.trade.restockHours, 12);
assert.strictEqual(S.TOWER.trade.buysStolenGoods, true);
assert.strictEqual(S.TOWER.trade.buysContraband, true);
assert.deepStrictEqual(S.TOWER.trade.cash, { formula: 'floor(stockTotalValue / 4)', valueBasis: '队伍库存中所有物品的价值；若价值会变动则使用平均价格', min: 3000, max: 25000 });
assert.deepStrictEqual(S.TOWER.trade.stockCount, { base: 15, variancePercent: 20 });

const towerResidents = S.TOWER.residents.tower;
const role = name => towerResidents.find(r => r.role === name);
assert.deepStrictEqual(role('小偷头头'), { role: '小偷头头', count: 1, leader: true });
assert.deepStrictEqual(role('小偷').count, { min: 3, max: 5 });
assert.deepStrictEqual(role('忍者警卫').count, { min: 2, max: 3 });
assert.strictEqual(role('忍者商人').count, 1);
assert.strictEqual(role('整形外科医生行会').count, 1);
assert.deepStrictEqual(S.TOWER.residents.bar, ['小偷', '小偷销赃犯', '忍者']);
assert.deepStrictEqual(S.TOWER.residents.wild, ['流浪刺客']);

assert.strictEqual(S.TOWER.floors.length, 4);
assert.deepStrictEqual(S.TOWER.floors[0].features, ['几张桌子和凳子']);
assert.deepStrictEqual(S.TOWER.floors[1].features, ['暗杀人形模型 ×1', '训练模型 ×2', '锁匠训练盒 ×2']);
assert.deepStrictEqual(S.TOWER.floors[2].features, ['床 ×3']);
assert.ok(S.TOWER.floors[3].features.some(f => f.includes('许多露营床')));

assert.deepStrictEqual(S.TOWER.stock.weaponMakers, ['古人', '开顿废品大师', '骨人铁匠']);
assert.deepStrictEqual(S.TOWER.stock.weapons, ['忍者之刃', '无锷武士刀', '武士刀', '胁差', '野太刀']);
assert.strictEqual(S.TOWER.stock.armorQuality, '取决于派系');
assert.strictEqual(S.TOWER.stock.armors.length, 19);
assert.ok(S.TOWER.stock.armors.includes('刺客的破布') && S.TOWER.stock.armors.includes('黑色锁链衬衫'));
assert.deepStrictEqual(S.TOWER.stock.backpacks, ['小偷背包', '小型小偷背包']);
assert.deepStrictEqual(S.TOWER.stock.generationTables, [
  { list: 'shinobi gear', chancePercent: 100 },
  { list: 'shinobi thief guild special items', chancePercent: 50 }
]);
assert.deepStrictEqual(S.TOWER.services.training, ['暗杀人形模型', '训练模型', '锁匠训练盒']);
assert.deepStrictEqual(S.TOWER.services.beds, ['床', '露营床']);
assert.deepStrictEqual(S.TOWER.services.merchants, ['忍者商人']);
assert.deepStrictEqual(S.TOWER.services.surgeons, ['整形外科医生行会']);

assert.strictEqual(S.isTowerTown('枢纽城'), true);
assert.strictEqual(S.isTowerTown('赫夫特城'), true);
assert.strictEqual(S.isTowerTown('巴克镇'), false);
assert.strictEqual(S.isBarSquadController('死猫村'), true);
assert.strictEqual(S.isBarSquadController('联合城'), true);
assert.strictEqual(S.isBarSquadController('枢纽城'), false);
assert.strictEqual(S.isWildRegion('边境之地'), true);
assert.strictEqual(S.isWildRegion('沼泽地'), true);
assert.strictEqual(S.isWildRegion('枢纽城'), false);

const tower = S.towerForTown('赫夫特城');
assert.ok(tower && tower.townName === '赫夫特城');
assert.strictEqual(tower.tower.fcsSquad, 'Thieves Guild');
assert.strictEqual(tower.faction.membership.fee, 10000);
assert.strictEqual(S.towerForTown('巴克镇'), null);

const profile = S.factionProfile();
assert.strictEqual(profile.label, '忍者小偷');
assert.strictEqual(profile.membershipFee, 10000);
assert.deepStrictEqual(profile.raceWeights, S.RACE_WEIGHTS);
assert.deepStrictEqual(profile.relations, S.RELATIONS);
assert.strictEqual(profile.trade.priceMultiplier, 0.5);

// Returned data are clones; mutating exports or helper results must not change later reads.
tower.tower.floors[1].features.push('被改');
S.FACTION.membership.benefits.push('被改');
S.TOWER_TOWNS.push('不存在的城镇');
assert.ok(!S.towerForTown('赫夫特城').tower.floors[1].features.includes('被改'));
assert.ok(!S.towerForTown('赫夫特城').faction.membership.benefits.includes('被改'));
assert.ok(!S.isTowerTown('不存在的城镇'));

console.log('SHINOBI THIEVES DATA TESTS PASSED! - faction, eight tower towns, bar/wild distribution, race weights, relations, 10,000 membership, bed/training/trade rules, residents, floors and stock archive are structured and isolated');
