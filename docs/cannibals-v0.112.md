# v0.112：食人族（Cannibals）派系资料接入与食人族之都据点

> 应用版本：v0.112
> 关联资料：[shinobi-thieves-data-v0.95.md](shinobi-thieves-data-v0.95.md)、[town-binding-v0.102.md](town-binding-v0.102.md)、[thieves-npcs-v0.104.md](thieves-npcs-v0.104.md)、[surgeon-service-v0.106.md](surgeon-service-v0.106.md)
> 资料来源：用户提供的食人族 Wiki 中文页面（食人族派系、食人族种族、食人族一般角色、干瘦食人族、食人族之村、食人族领袖、大力士罐头人、肉大人、食人族大巫，2027-01-01）
> **v0.114 后续**：用户补发了「食人族斯卡夫（Cannibal Skav）」Wiki 种族页，本文中“食人族斯卡夫无独立种族页、沿用食人族身体（本地原型）”的描述为 v0.112 当时口径；v0.114 已把斯卡夫改为独立种族数据（头部 100、其余部位 80 生命，饥饿 0.6x、免疫酸、速度公式等），战斗种族部位生命同步为 `[100,80,80,80,80,80,80]`，详见 [cannibal-skav-race-v0.114.md](cannibal-skav-race-v0.114.md)。
> **v0.120 后续**：用户补发了「食人族之都（Cannibal Capital）」Wiki 页面段落，新增“玩家可以在食人族大巫的小屋内找到俘虏日记”；v0.120 以只读资料记录 `食人族大巫的小屋` 与 `俘虏日记`（不开放进入、不生成物品、无拾取/日志界面），食人族据点编制不变，详见 [cannibal-capital-v0.120.md](cannibal-capital-v0.120.md)。

## 背景与拍板

用户贴出食人族（Cannibals）派系、种族、两种一般角色与食人族之村资料后，通过三项问题确认本轮口径，并补充了食人族领袖、大力士罐头人、肉大人、食人族大巫的完整数值与装备：

1. **接入范围**：数据 + 角色/种族档案（推荐）——新建独立数据模块、把食人族角色加入 NPC 角色层与战斗档案、把食人族两种族加入战斗种族表；**不做**食人族野外小队生成。
2. **据点处理**：食人族之都改为食人族据点（推荐）——不再生成通用酒保/杂货店/守卫/居民/酒馆小队，改为按食人族驻留成员生成；食人族之村、第一村庄、疑惧实验室等次要地点只做数据档案，默认不自动生成。
3. **特殊角色**：用户补全了数值——食人族领袖、大力士罐头人、肉大人、食人族大巫全部按资料生成战斗档案（不再只是登记名单）。

本轮**未接入**任何食人族行为（攻击路人、绑架昏迷角色、囚笼、烹饪坑处决、大力士罐头人事件、野外小队），这些只在数据、世界书与文档里记录为边界。

## 1. 新数据模块 `js/kenshi-cannibals.js`

版本 `cannibals-data-0.1`，纯数据 + 只读辅助（导出均为 `clone` 副本），脚本位置在 `index.html` 的 `kenshi-shinobi-thieves.js` 之后、`kenshi-town-taxonomy.js` 之前，供 `KenshiNpcRoles` / `KenshiTownProfiles` / `KenshiCombatNpc` / `KenshiTownDynamics` 读取。

| 导出 | 内容 |
| --- | --- |
| `FACTION` / `factionProfile()` | 食人族（Cannibals）；`buildings: []`（不开放通用酒吧/商店/住宅建筑）；`towns: ['食人族之都','食人族之村','第一村庄','疑惧实验室','食人族（巢穴）']` |
| `RELATIONS` | 默认 `-100`；特定关系：反蓄奴者 `-100`、警察 `-100`（废案）、食人族猎手 `-100`、死猫村 `-100` |
| `BEHAVIOR` | 敌对所有人、攻击遇到的所有人、绑架无意识可食用角色（骨人不可食用但仍攻击）、不时杀死俘虏并投入烹饪坑、技术上不吃人、干瘦食人族就近囚禁规则等（仅记录，未实现） |
| `REGIONS` | 派系区域 3 个：食人族平原、黑暗之指、隐匿森林；食人族野外小队 7 区域：巴斯特、狂战士之国、食人族平原、黑暗之指、隐匿森林、北部海岸、紫色沙漠（6~25 人）；干瘦食人族 3 区域：食人族平原、黑暗之指、渣滓 |
| `RACES` | `食人族`（完整资料）与 `食人族斯卡夫`（无独立种族页，`localPrototype: true`，`bodyFrom: '食人族'`） |
| `TOWNS` | 食人族之都（食人族大巫所在）、食人族之村（食人族平原 3 座 + 黑暗之指 2 座，世界地图 5 处）、第一村庄（肉大人所在）、疑惧实验室、食人族（巢穴） |
| `VILLAGE_BUILDINGS` | 数据中的食人族之村建筑：小屋×3、小帐篷×4、中型帐篷×8~10、篝火、烹饪坑、屠宰桌、尖顶笼子×26~30、食人族储具、临时墙（不可行走、不可放炮塔，均有资料说明）；资料未给数量的保持 `count: null` 并标 `reference-unstated` |
| `ROLES` / `SPECIALS` | 6 个角色（见下表），含 `attributes` / `skills` 范围、`equipment`、`inventory`、`bounty`、`spawn`、`notes` |
| `TOWN_ROSTERS` / `townRoster(name)` | **本地原型编制**（`localPrototype: true`）：食人族之都、第一村庄、食人族之村、疑惧实验室、食人族（巢穴）与默认表 |
| `templateIdFor(id)` | `cannibal-role-<id>-v1`（写进战斗档案的 `stationedTemplate`） |
| `isCannibalFaction` / `isCannibalPlace` / `isRoleId` / `roleById` / `roleLabel` | 只读辅助 |

## 2. 种族与战斗数据

`js/kenshi-combat-data.js` 版本 `combat-prototype-0.3-online-armor-speed` → `combat-prototype-0.4-cannibal-race`：

- 新增 `DATA.races['食人族']`：七部位生命 `[100 × 7]`，受击权重 `头部 80 / 躯干(胸部) 140 / 腹部 140 / 左臂 80 / 右臂 40 / 左腿 80 / 右腿 80`（资料表：头部 80、胸部 140、腹部 140、右臂 40、左臂 80、右腿 80、左腿 80；本地顺序为 头部/躯干/腹部/左臂/右臂/左腿/右腿）。
- 新增 `DATA.races['食人族斯卡夫']`：资料只给种族名，没有独立种族页 → 身体数据沿用食人族，标 `localPrototype: true, bodyFrom: '食人族'`。
- 两个种族**不加入** `KENSHI_PLAYABLE_RACES`，角色创建界面仍只有 7 个可选种族。
- 资料来源写进 `DATA.source.cannibalRaces`。
- 种族的“最高/最低速度、饥饿率、视距倍率、战斗移动速度、流血/恢复倍率、天气免疫（酸性地面/酸雨/在酸液中游泳免疫，燃烧/沙尘暴/毒气不免疫）、装备槽（铠甲/裤子/头盔/衬衫/靴子）、经验（烹饪 +20%、耕作减益）”仅记录在 `KenshiCannibals.RACES['食人族']`；本地战斗/技能经验表未接入这些倍率，`血量 75~150` 也未映射到部位生命（七部位仍为 100）。

## 3. 六个食人族角色与战斗档案

`js/kenshi-combat-npc.js`（仍 `npc-generator-0.2`）新增 `cannibalRoleOf` / `isCannibalRole` / `profileFromCannibal`，在 `profileFromRelation` 里优先于 NPC 模板匹配：关系 `类型` / `NPC原型` / `本地生成.角色` 属于 6 个食人族 id 时，直接用 `KenshiCannibals.ROLES` 生成战斗档案（`profileSource: 'user-cannibal-data'`、`stationedTemplate: cannibal-role-<id>-v1`、`templateTitle: 角色名`、`templateVersion: cannibals-data-0.1`）。`ensureRelationProfiles` 会为食人族关系写入 `种族`、`战斗档案` 与 `悬赏`，旧档案的 `stationedTemplate` 不匹配时重建，且幂等、不修改输入。

| id | 名称 | 种族 | 性别 | 威胁 | 力量/韧性/敏捷/感知 | 暗杀 | 武器（制造者） | 护甲 | 悬赏（可移交派系） | 备注 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `cannibal` | 食人族 | 食人族 | 50% 女 | 2 | 17±5 / 17±5 / 17±5 / 1±5 | 8.5 | 血肉砍刀（古人，3 档古人品级） | 无 | — | 食人族控制城镇、偷袭事件、7 区域 6~25 人野外小队（未生成） |
| `scrawny_cannibal` | 干瘦食人族 | 食人族斯卡夫（本地沿用食人族身体） | 50% 女 | 1 | 9±3 / 9±3 / 9±3 / 1±3 | 4.5 | 铁棍（未知，2 档低品级） | 无 | — | 分布 3 区域；资料写“基础急救包”未给数量，本地取 1 |
| `cannibal_chief` | 食人族领袖 | 食人族 | 男 | 3 | 40±6 / 30±6 / 30±6 / 1±6 | 15 | 血肉砍刀（古人） | 无 | 50% 概率 10,000（通缉：联合城、圣国） | 只在食人族控制的城镇出现 |
| `mighty_canhead` | 大力士罐头人 | 食人族 | 男 | 3 | 60±6 / 30±6 / 30±6 / 1±6 | 15 | 月刃刀（古人） | 锡罐 [标准]，5% 升 [高] | 20,000（通缉：圣国、沙克王国、联合城） | 出现于“大力士罐头人（事件）”（事件未接入） |
| `meat_lord` | 肉大人 | 食人族 | 男 | 3 | 80±6 / 40±6 / 40±6 / 1±6 | 20 | 长砍刀（古人） | 无 | 30,000（通缉：圣国、联合城、沙克王国） | 位于黑暗之指的第一村庄 |
| `cannibal_grand_wizard` | 食人族大巫 | 食人族 | 男 | 3 | 50±6 / 50±6 / 50±6 / 1±6 | 25 | 月刃刀（古人） | 神圣胸甲 [标准]，5% 升 [高] | 40,000（通缉：圣国、沙克王国、联合城） | 位于食人族之都 |

数值映射（沿用 v0.106 行会整形师的本地约定）：

- `属性 等级` 的 `base±dev` 存为 `[max(1, base−dev), base+dev]`，掷骰后夹到 `1..100` 并取整；`近战攻击/防御、躲闪、武术、六种武器技能、炮塔、十字弩、精准射击、潜行、撬锁→开锁、偷窃、奔跑、游泳、战地医生、工程师、机器人学、武器工匠、盔甲工匠、劳动、耕作、烹饪` 全部按资料范围录入。
- 固定小数：`科学 1` 取 1；`耕作 0.8`、`烹饪 1.2` 夹取为整数 schema 的 1；`暗杀 8.5 / 4.5` 数据保留 8.5 / 4.5，档案掷骰取整为 9 / 5（记录在 `skillNotes`）。
- 资料未给的 `智力/魅力` 沿用本地回退值 3。
- 武器制造者 古人 → 在 `中级救助 / 旧改装刀 / 改装刀` 三档间等概率选取（与酒吧赏金猎人、行会整形师一致）；制造者 未知 → `生锈的垃圾 / 生锈的兵刃` 两档。
- 护甲：[标准] 为基准，5% 概率升 [高]（逐件判定；两个角色的护甲都只有一件）。
- 悬赏：`悬赏.派系` 为可移交的 `联合城`，`金额` / `状态: 'active'` / `来源: 'user-cannibal-data'`，另写 `通缉派系` 列出资料给出的全部通缉派系；本地 `claimBounty` 仍只在联合城控制的城镇可移交（活捉全额、尸体半额），其他派系悬赏只作记录。
- 掷骰顺序固定：属性 → 技能 → 武器 → 护甲品级 → 性别（无固定性别时才掷） → 悬赏。

`inferRelationRace` 增加食人族判定：`干瘦食人族 / 食人族斯卡夫` → `食人族斯卡夫`；`食人族 / cannibal`（排除 `食人族猎手 / 食人族猎人 / cannibal hunter`）→ `食人族`。

## 4. 角色身份层 `js/kenshi-npc-roles.js`

版本 `npc-roles-0.4` → `npc-roles-0.5`：把 6 个食人族角色注册为 `category: 'combat'` 类型（`combatRoleId`、`defaultFaction: '食人族'`、别名取自 `KenshiCannibals.ROLES[*].aliases`）。这些 id **不在** `KenshiNpcTemplates.TEMPLATES` 中，战斗档案由 `KenshiCombatNpc.profileFromCannibal` 直接构建。别名按长度优先匹配，`食人族猎手 / 食人族猎人` 仍归 `cannibal_hunter / cannibal_hunter_captain` 模板，不会被误判为食人族。

`js/kenshi-data.js` 的 MVU 派系示例补充了“食人族”（`……沙克王国、食人族、食人族猎手、饥饿土匪……`）。

## 5. 派系档案与食人族之都据点

- `js/kenshi-town-profiles.js` 版本 `town-profiles-0.1` → `town-profiles-0.2`：注册 `FACTIONS['食人族'] = Cannibals.factionProfile()`。食人族控制地点解析出的 `buildings` 为 `[]`（建筑面板显示“该地点没有开放的本地建筑。”与派系说明），其他城镇/派系档案不受影响。
- `js/kenshi-town-dynamics.js` 版本 `town-dynamics-0.5` → `town-dynamics-0.6`（schema 仍为 2）：
  - `isCannibalPlace(place)` / `isCannibalStronghold(place)`；`isSupportedTown`：食人族地点不再走通用主要城镇/次要前哨判定——只有 **食人族之都** 默认自动生成；食人族之村、第一村庄、疑惧实验室只有列在 `options.explicitPlaces` 时才生成（`allowSubcategories` 不会打开它们）。
  - `generateBaseTown` 对食人族地点改走 `generateCannibalStronghold`：按 `Cannibals.townRoster(place.name.zh)` 生成驻留成员，**不生成**酒保、杂货店主、守卫、居民、酒馆小队与忍者小偷酒吧小队（`syncCurrentTown` 对食人族地点跳过 `refreshBarSquad` / `ensureThievesBarSquad`）。
  - 食人族之都本地原型编制（15 人）：食人族大巫×1（固定姓名“食人族大巫”，资料位置）、食人族领袖×4（世界书“至少四个食人族领袖，其中两个护卫食人族大巫”）、食人族×6、干瘦食人族×4；第一村庄（仅显式开启时，8 人）：肉大人×1（固定姓名）、食人族领袖×1、食人族×4、干瘦食人族×2；食人族之村/疑惧实验室/巢穴默认表：食人族领袖×1（村）/ 无领袖（实验室、巢穴）+ 食人族×4 + 干瘦食人族×2。除资料给出的固定角色外，人数全部为本地原型（`TOWN_ROSTERS.note`）。
  - 关系写入：`类型 = 角色 id`、`关系类型 = 角色名`、`派系 = 食人族`、`好感度 = -100`、`种族`、`性别`、`物品栏: ['基础急救包:1']`、`来源 = '本地食人族据点生成'`、`本地生成.{编号, 城镇, 城镇名, 小队, 种类:'cannibal', 角色, 周期, 可刷新:false, 绑定类型:'town', 绑定对象, 绑定对象名称}`；食人族姓名使用新 `NAME_BANKS['食人族'] / ['食人族斯卡夫']`（本地原型名字池）+ 通用前缀。
  - 小队记录 `cannibal:<placeId>:static`：`种类: 'cannibal'`、`名称: <地点>食人族据点`、`派系: 食人族`、`绑定类型: 'town'`、`资金: 0`、`本地原型: true`、`刷新语义: '常驻据点，不每日刷新（本地原型）'`；`城镇动态.城镇[placeId].食人族据点 = { 编号, 本地原型: true, 编制: [{roleId, label, count, basis}] }`。
  - `summary(state)` 新增 `isCannibalPlace` 与 `cannibalStronghold: { ok, localPrototype, squadId, name, faction, roster, members, binding, note }`；食人族小队不再混入 `residentSquads`。
  - 导出新增 `CANNIBAL_FACTION`、`CANNIBAL_STRONGHOLD_PLACE`、`CANNIBAL_SQUAD_KIND`、`isCannibalPlace`、`isCannibalStronghold`。

## 6. 界面（`js/app.js`）

- 城镇动态面板：顶部统计行在食人族据点追加 `· 食人族据点 <n> 人`；新增两行说明——驻留成员名单（标注“本地原型编制，资料未给逐城人数”）与“敌对派系据点：不生成酒保、杂货店主、守卫、居民与酒馆小队……”并列出未接入行为；未生成时提示“尚未生成本地食人族据点驻留成员；进入该地点会自动生成。”；面板 footer 追加食人族据点与未接入边界。
- 人物卡悬赏行：若 `悬赏.通缉派系` 存在则追加 `· 通缉派系：圣国、沙克王国、联合城`（普通模板悬赏无该字段，显示不变）。
- 建筑面板：食人族地点 `buildings` 为空，沿用“该地点没有开放的本地建筑。”+ 派系档案说明；不出现进入酒吧/盗贼塔/小型住宅按钮。
- 食人族据点成员生成后直接带 `战斗档案`，可沿用现有“攻击”按钮进入战斗（`ST.ui.attackLocationNpc` 走 `profileFromRelation`，无需额外改动）。

## 7. 数据与文案改动

| 文件 | 改动 |
| --- | --- |
| `js/kenshi-cannibals.js`（新增） | `cannibals-data-0.1`：派系/关系/行为/区域/种族/城镇/村庄建筑/6 角色/据点编制/辅助函数。 |
| `index.html` | 在 `kenshi-shinobi-thieves.js` 之后加载 `js/kenshi-cannibals.js`。 |
| `js/kenshi-combat-data.js` | 版本 `combat-prototype-0.4-cannibal-race`；新增 `食人族`、`食人族斯卡夫` 两个种族与来源记录。 |
| `js/kenshi-combat-npc.js` | 依赖 `KenshiCannibals`；新增 `cannibalRoleOf`、`isCannibalRole`、`profileFromCannibal` 并导出；`profileFromRelation` / `ensureRelationProfiles` / `inferRelationRace` 接入。 |
| `js/kenshi-npc-roles.js` | 版本 `npc-roles-0.5`；依赖 `KenshiCannibals`；注册 6 个食人族战斗类型。 |
| `js/kenshi-town-profiles.js` | 版本 `town-profiles-0.2`；依赖 `KenshiCannibals`；注册 `FACTIONS['食人族']`。 |
| `js/kenshi-town-dynamics.js` | 版本 `town-dynamics-0.6`；依赖 `KenshiCannibals`；食人族据点生成、跳过通用城镇内容、`summary.cannibalStronghold`。 |
| `js/kenshi-data.js` | MVU 派系示例加入“食人族”。 |
| `js/app.js` | 城镇动态面板食人族据点区块、悬赏通缉派系文案。 |
| `js/kenshi-lorebook-rolebook.js` | 版本 `user-detailed-v19-tower-floor-access` → `user-detailed-v20-cannibals`；`势力格局-食人族` 追加“本地程序接入（v0.112）”段（派系资料、角色与种族、四个特殊角色与悬赏、食人族之都据点、未接入行为）；`食人族平原` 追加据点生成/次要地点默认不生成/村庄建筑仅资料记录；条目总长 **176957**（原 175847；条目 166、开币 30 条）。 |
| `js/kenshi-npc-templates.js` | 两处 `source.version` 同步为 `user-detailed-v20-cannibals`。 |
| `tests/cannibals-test.js`（新增） | 数据、种族、角色、战斗档案、派系档案、据点生成与边界断言。 |
| `tests/cannibals-ui-test.js`（新增） | 真实 DOM：食人族之都自动生成 15 人据点、面板与人物卡文案、建筑为空、食人族之村默认不生成。 |
| `tests/equipment-expansion-test.js`、`tests/turn-based-speed-hit-test.js` | 战斗数据版本字符串同步。 |
| `tests/npc-roles-test.js`、`tests/surgeon-service-test.js` | `npc-roles-0.5`；角色类型总数 35 → 41。 |
| `tests/town-dynamics-test.js`、`tests/town-binding-test.js`、`tests/thieves-npcs-test.js`、`tests/tower-floors-test.js` | `town-dynamics-0.6`。 |
| `tests/lookup-lore-test.js`、`tests/npc-opening-expansion-test.js` | 世界书版本 `user-detailed-v20-cannibals`、总长 176957、开币条目 30、食人族条目文案断言。 |

## 8. 测试

- 新增 `tests/cannibals-test.js`：
  - 数据：`VERSION`、6 个角色 id、关系（默认 -100 / 4 个特定 / 警察废案）、行为标记（`actuallyEatsInGame: false` 等）、区域表、城镇与村庄建筑数量（含未给数量的 `null`）、角色属性/技能范围（`12~22`、`感知 1±5 → [1,6]`、`暗杀 8.5/4.5`、`科学/耕作/烹饪 → [1,1]`、`智力/魅力` 回退）、武器与护甲 id 全部可在战斗数据库解析、悬赏表、`townRoster` 编制、克隆安全与 `isCannibalFaction/Place`。
  - 种族：`combat-prototype-0.4-cannibal-race`、受击权重与部位生命、`食人族斯卡夫` 本地原型标记、不可选为开局种族。
  - 角色层：`npc-roles-0.5`、6 个类型注册且非商人；`食人族/干瘦食人族/领袖/大巫/大力士罐头人/肉大人` 推断正确，`食人族猎手/食人族猎人` 仍是猎手模板。
  - 战斗档案：6 个角色档案校验通过、确定性、来源/模板 id/种族/威胁；200 个一般食人族样本（范围、暗杀取整 9、性别约 50/50、3 档血肉砍刀）；100 个干瘦样本（暗杀 5、铁棍、50/50）；400 个食人族领袖样本（悬赏约 50%、联合城 10,000、通缉派系）；300 个大力士罐头人样本（锡罐 [标准] 约 95% / [高] 约 5%、20,000 悬赏）；100 个大巫/肉大人样本（神圣胸甲 / 长砍刀 / 40,000 / 30,000）；`ensureRelationProfiles` 写入类型、派系、种族、档案、悬赏且幂等；`inferRelationRace` 不把食人族猎手当食人族。
  - 派系档案：`FACTIONS['食人族'].buildings` 为空；食人族之都解析出 0 建筑；枢纽城仍开放酒吧与盗贼塔。
  - 城镇动态：食人族之都/之村/第一村庄/疑惧实验室的支持判定；食人族之都生成 15 人（1/4/6/4）、无通用角色、无酒吧小队、常驻小队与 `食人族据点.编制`、再次同步幂等、`summary.cannibalStronghold` 与 `residentSquads` 分离、悬赏不能在食人族之都移交；第一村庄仅显式开启时生成 8 人（肉大人固定名与 30,000 悬赏）；枢纽城仍正常生成酒保与酒吧小队。
- 新增 `tests/cannibals-ui-test.js`：进入食人族之都后自动生成 15 人据点且全部有 `user-cannibal-data` 档案；面板出现“食人族据点驻留成员（本地原型编制…）”、食人族大巫/领袖/干瘦食人族、食人族据点 15 人、酒馆小队未生成、不生成通用服务的说明；建筑面板为“该地点没有开放的本地建筑”且无任何“进入…”按钮；人物卡显示 40000 悬赏与 `通缉派系：圣国、沙克王国、联合城`；食人族之村不生成任何人物与建筑。
- 全量：**86 套全部通过**（本轮新增 2 套）。

## 9. 仍未接入 / 边界

- **食人族行为**：攻击遇到的所有人、绑架无意识的可食用角色（骨人不可食用但仍会被攻击）、拖回营地关进尖顶笼子、不定期杀死俘虏投入烹饪坑、干瘦食人族“附近有营地则囚禁、否则留在原地”的规则都未实现。
- **野外小队**：食人族（6~25 人，7 个区域）、干瘦食人族（3 个区域）不生成；`syncWilderness` 仍只处理忍者小偷的流浪刺客。
- **据点**：食人族之都的驻留人数、食人族之村/第一村庄/疑惧实验室/食人族（巢穴）的编制与默认不生成口径均为本地原型；食人族之村建筑只作数据记录，不可进入、没有建筑面板；食人族之村/第一村庄不会因 `allowSubcategories` 自动生成。
- **大力士罐头人（事件）**：事件未接入，大力士罐头人只作为数据与战斗档案存在。
- **原版细节**：种族速度/饥饿/视距/战斗移动、天气免疫、经验倍率（烹饪 +20%、耕作减益）、`血量 75~150`、分种族断肢（食人族右/左臂残肢、右/左腿残肢）、原版悬赏三派系分别移交、食人族与尖叫土匪在囚笼中的冲突均未接入。
- **战斗/对话**：与食人族 NPC 的战斗沿用现有本地战斗引擎，没有原版派系关系或特殊对话；`RELATIONS` 只作资料保存。
- 其余 P0/P1/P2 余项见 [REMAINING_WORK.md](../REMAINING_WORK.md)。
