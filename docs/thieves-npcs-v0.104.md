# v0.104：忍者小偷 NPC 接入 —— 塔内常驻 / 酒吧小偷小队 / 野外流浪刺客（P0-1 剩余 A/B/C）

> 应用版本：v0.104
> **v0.106 后续**：本文中“整形外科医生行会的服务标注为未接入”为 v0.104 当时口径；v0.106 已接入行会整形师（Guild Plastic Surgeon）的免费整形、改变性别与改名服务，并录入用户提供的角色资料与专属 `战斗档案` 模板，见 [surgeon-service-v0.106.md](surgeon-service-v0.106.md)。
> **v0.108 后续**：塔内常驻 NPC 现按用户拍板的本地原型固定分配绑定到楼层/家具与站位（头头/商人第一层桌旁、行会整形师第二层训练区旁、小偷轮换桌凳/床铺/露营床、警卫各层楼梯口），关系写入 `楼层`/`家具` 与 `本地生成.楼层/楼层名称/家具/家具名称/站位/楼层分配`，小队记录写入 `楼层分布`；旧档已有驻塔人物时就地回填（不新增人物）；模块升 `town-dynamics-0.5`，详见 [tower-floors-v0.108.md](tower-floors-v0.108.md)。
> **v0.110 后续**：塔内人物的楼层绑定已延伸到地点页人物列表与通用 NPC 互动——新增 `KenshiThievesGuild.residentAccess`，只有进入盗贼塔且同层时才允许交谈/观察/询问/偷窃/暗杀/攻击；「当前位置 NPC」只显示当前楼层塔内人物并标注楼层/家具/站位，其他楼层人物归入「已知行踪」并标注楼层，详见 [tower-floor-access-v0.110.md](tower-floor-access-v0.110.md)。
> 关联资料：[shinobi-thieves-data-v0.95.md](shinobi-thieves-data-v0.95.md)、[thieves-guild-v0.100.md](thieves-guild-v0.100.md)、[town-binding-v0.102.md](town-binding-v0.102.md)、[town-taxonomy-model-v0.98.md](town-taxonomy-model-v0.98.md)

## 背景与拍板

v0.100 只接入了盗贼塔的会员、床位、训练设施与忍者商人 50% 商店；v0.102 让 `KenshiTownDynamics` 迁到 schema v2，为居民小队（`building` 绑定）、酒吧小队（`town` 绑定）和野外小队（`wilderness` 绑定）准备好了绑定字段，但塔内常驻 NPC、酒吧小偷/小偷销赃犯/忍者、野外流浪刺客仍未生成。本轮开工前用户确认了四项规则：

1. **A 塔内常驻 NPC 生成时机**：进入盗贼塔时生成（惰性）；重复进出不重复生成；旧档首次进入时补生成。
2. **忍者商人与整形外科医生行会**：仅作为塔内人物，不建立通用商人档案或交易档案；忍者商人的交易仍只走盗贼塔面板的 50% 商店；整形外科医生行会的服务标注为未接入。
3. **B 酒吧小偷小队**：在控制派系属于资料中 6 个控制派系的主要城镇中，**额外独立并存**一支「忍者小偷酒吧小队」，默认酒馆小队不变。
4. **C 流浪刺客**：**每日每区域 35% 概率**（确定性种子）；命中才生成一支小队，绑定类型 `wilderness`、绑定对象为区域。

资料没有给出原版人数、概率或生成脚本的细节，均标注为**本地原型**，不冒充原版数值。

## 模块与改动

| 文件 | 改动 |
| --- | --- |
| `js/kenshi-npc-roles.js` | `VERSION` `npc-roles-0.2` → `npc-roles-0.3`；新增 8 个角色：`thieves_leader`（小偷头头）、`thief`（小偷）、`ninja_guard`（忍者警卫）、`shinobi_trader`（忍者商人）、`surgeon_guild`（整形外科医生行会）、`fence`（小偷销赃犯）、`ninja`（忍者）、`wandering_assassin`（流浪刺客）。全部**不带** `merchantType`，`KenshiMerchants.identifyMerchant` 对它们返回 `null`。旧别名 `忍者商人` 仍解析为 `black_market_merchant`（通用黑市商人），塔内商人用的是 `shinobi_trader`。 |
| `js/kenshi-town-dynamics.js` | `VERSION` `town-dynamics-0.2` → `town-dynamics-0.3`，`SCHEMA_VERSION` 仍为 2（纯增量）；新增只读依赖 `KenshiShinobiThieves`（脚本顺序 `shinobi-thieves` 已在 `town-dynamics` 之前，`index.html` 未调整）。新增导出：`TOWER_BUILDING_ID`、`TOWER_SQUAD_KIND`、`THIEVES_BAR_KIND`、`WILD_SQUAD_KIND`、`WILD_CHANCE`、`WILD_SIZE`、`thievesBarEligible`、`ensureTowerResidents`、`towerResidents`、`syncWilderness`。 |
| `js/app.js` | `varMgr.setState` 在 `syncCurrentTown` 后调用 `KenshiTownDynamics.syncWilderness`（结果写回 `stat_data`、记录 `lastWildEvent`）；`renderThievesTowerBody` 显示塔内常驻 NPC；`renderTownDynamicsPanel` 显示小偷酒吧小队；footer 说明 A/B/C。 |
| `js/kenshi-town-profiles.js` | `BUILDINGS['thieves-tower'].description` 追加“进入时生成塔内常驻 NPC 并绑定建筑（v0.104）；整形外科服务未接入”。 |
| `js/kenshi-lorebook-rolebook.js` | `建筑-忍者塔`、`建筑-酒吧` 改写 A/B/C 已接入边界；版本升为 `user-detailed-v16-shinobi-npcs`。 |

## 新增角色（`KenshiNpcRoles`，`npc-roles-0.3`）

| id | 名称（label） | 分类 | 说明 |
| --- | --- | --- | --- |
| `thieves_leader` | 小偷头头 | service | 塔内办理入会的头目；不带 `merchantType` |
| `thief` | 小偷 | civilian | 塔内常驻小偷 / 酒吧小偷 |
| `ninja_guard` | 忍者警卫 | service | 塔内警卫 |
| `shinobi_trader` | 忍者商人 | service | 塔内人物；**不**走通用商人识别，交易只在盗贼塔面板 50% 商店 |
| `surgeon_guild` | 整形外科医生行会 | service | 塔内人物；外貌改造服务未接入 |
| `fence` | 小偷销赃犯 | civilian | 酒吧小偷小队成员；不自动成为通用销赃商人 |
| `ninja` | 忍者 | combat | 酒吧小偷小队成员 |
| `wandering_assassin` | 流浪刺客 | combat | 野外小队成员 |

`KenshiNpcRoles.allIds()` 由 27 变为 35。战斗档案仍由 `KenshiCombatNpc.ensureRelationProfiles` 按 `local-estimated` 统一生成（`validate` 通过），不新增原版固定属性模板。

## 状态结构（`state.城镇动态` / `state.人际关系`，仍为 schema v2）

### 城镇记录新增字段

- `塔内小队`：`tower:<placeId>:static` 或不存在（旧档/未进入塔）。
- `帮派酒吧小队`：当前小偷酒吧小队 id；`帮派酒吧周期`：最近刷新周期；`帮派酒吧代次`：刷新计数（从 1 递增）。
- `塔内小队` 生成后也会加入 `常驻小队` 列表（与四支建筑绑定居民小队并列）。

### 小队绑定字段（复用 `applyThievesSquadBinding`）

| 字段 | 塔内常驻小队（A） | 小偷酒吧小队（B） | 野外流浪刺客（C） |
| --- | --- | --- | --- |
| `编号` | `tower:<placeId>:static` | `thieves-bar:<placeId>:<cycle>:<ordinal>` | `wild:<regionId>:<cycle>:<ordinal>` |
| `种类` | `tower` | `thieves-bar` | `wild` |
| `名称` | `<城镇名>盗贼塔常驻小队` | `<城镇名>忍者小偷酒吧小队` | `<区域名>流浪刺客` |
| `派系` | `忍者小偷` | `忍者小偷` | `忍者小偷` |
| `绑定类型` | `building` | `town` | `wilderness` |
| `绑定对象` | `thieves-tower` | 城镇 `place.id` | 区域名（如 `恒城`） |
| `绑定对象名称` | `盗贼塔`（当前建筑名） | 城镇名 | 区域名 |
| `绑定建筑` | `thieves-tower` | `null` | `null` |
| `漫游` | `false` | `true` | `true` |
| `随城镇刷新` | `false` | `true` | `false` |
| `区域卸载保留` | `true` | `true` | `true` |
| `刷新语义` | —（不刷新） | `每日刷新原型` | `每日概率刷新原型（35%）` |
| `资金` | `0` | `0` | `0` |

- 三类小队均不参与 `simulateShopping`（无 `SHOPPER_RULES`），`资金` 保持 0、无购物记录；不会自动新建商店或 `交易档案`。
- 塔内小队 `漫游:false`、`随城镇刷新:false`，成员 `本地生成.可刷新:false`；酒吧小偷小队与野外小队成员 `可刷新:true`。

### 关系 `本地生成`（`appendRelation` 扩展）

- `编号`：`gen:<placeId 或区域目标>:<kind>:<cycle 或 static>:<ordinal>:<index>`。
- 新增可选 `spec.location`：塔内成员 `位置` 为 `<城镇名> · 盗贼塔`，酒吧小偷成员为 `位置` 城镇名，野外成员为触发判定的野外地点名（如 `商人刃`）。
- `本地生成` 记录 `绑定类型 / 绑定对象 / 绑定对象名称`；`种类` 为 `tower` / `thieves-bar` / `wild`。
- `来源`：塔内 `盗贼塔生成`、酒吧小偷 `本地城镇生成`、野外 `本地野外生成`。
- `关系类型`：塔内使用角色名（`小偷头头`、`小偷`…），酒吧小偷与野外分别使用 `小偷/小偷销赃犯/忍者`、`流浪刺客`；`类型` 为对应角色 id，二者一致。

## A. 塔内常驻 NPC（用户拍板：进入盗贼塔时生成）

- 触发：`syncCurrentTown` 检测到当前 `场景状态.当前建筑` 通过 `TownProfiles.resolve(state).buildings` 解析为 `kind === 'thieves-guild'` 的建筑名，且当前地点是 `Shinobi.isTowerTown(place.name.zh)` 的 8 座有塔城镇之一时，调用 `KenshiTownDynamics.ensureTowerResidents`；也可单独调用。
- 编制来自 `Shinobi.TOWER.residents.tower`：`小偷头头×1`、`小偷 3–5`、`忍者警卫 2–3`、`忍者商人×1`、`整形外科医生行会×1`（共 8–12 人；数量为资料写入，资料未给原版概率）。
- 命名/种族：确定性种子 `hash('tower-residents|' + placeId)`，种族按 `Shinobi.RACE_WEIGHTS` 加权；同一城镇两份全新状态生成相同名单（不消耗外部随机）。
- 生成时若城镇没有 `城镇动态.城镇[placeId]` 记录，会先确认 `isSupportedTown(place)` 并调用 `generateBaseTown` 建基础城镇记录（只建记录与常规居民/酒保/守卫/杂货店，不额外生成塔内 NPC）。
- 首次生成写入 `人际关系`、创建 `tower:<placeId>:static` 小队并记 `塔内小队`，调用 `KenshiCombatNpc.ensureRelationProfiles` 补齐有效战斗档案；返回 `{ ok, changed, created, state, squadId, members, towerName }`。
- 幂等：已有塔内成员且小队存在时只补齐 `塔内小队`/`常驻小队` 引用，返回 `changed:false, created:false`；离开盗贼塔不移除成员；再次进入不重新生成。
- 旧档（v0.102 及以前）：首次进入盗贼塔时按上述种子补生成，不修改既有其他关系。
- 非盗贼塔建筑/非塔城镇/时间无效时返回 `ok:false`（`reason: 'not-tower' | 'not-supported-town' | 'invalid-time'`）。
- `towerResidents(state)` 返回当前地点的 `{ ok, id, name, towerName, binding, members }`，供面板显示。
- 边界：塔内成员不写 `交易档案`、`KenshiMerchants.identifyMerchant` 返回 `null`；忍者商人 50% 商店仍由 `KenshiThievesGuild.syncTower` 面板驱动，不依赖实体 NPC；入会仍由面板按钮办理（`办理人` 仍记为 `小偷头头`）。整形外科医生行会不提供任何改造服务。

## B. 小偷酒吧小队（用户拍板：额外独立小队并存）

- 资格：`thievesBarEligible(place)` = `Shinobi.isBarSquadController(place.faction.zh)`，名单为 `死猫村、帝国平民、沙克王国、科技猎手、圣国、联合城`；实际只在 `syncCurrentTown` 已支持的城镇（默认主要城镇 + 枢纽城/叛军基地/中继站）里生成。当前世界快照中 `死猫村`/`帝国平民` 没有受控的主要城镇，实际可生成的是沙克王国（阿德马克、斯昆镇）、圣国（坏牙镇、水泡山丘、斯塔克镇）、联合城 9 城、科技猎手（黑色划痕镇、洼地泻湖镇、哀矿镇、世界尽头）。
- 并存：在默认 `refreshBarSquad` 之后调用 `ensureThievesBarSquad`；默认 `酒吧小队`（酒保/酒客/漂流者等）完全不变，两者互不覆盖。
- 编制：资料 `TOWER.residents.bar` 的三类每类 1 名（`小偷`、`小偷销赃犯`、`忍者`），另有 50% 概率追加 1 名 `小偷`（`rng.int(0,1)`），共 **3–4 人（本地原型，资料未给人数与概率）**；种族按 `RACE_WEIGHTS`。
- 刷新：按 `帮派酒吧周期 < 当天周期` 或 `force` 触发；删除旧 `thieves-bar` 小队中不被 `barRelationPreserved` 保留的成员（同伴/队友/伙伴、健康≤0 或昏迷/死亡、`可刷新:false` 的成员保留）并删除旧小队记录；`ordinal = 帮派酒吧代次 + 1`，确定性种子 `hash('thieves-bar|'+placeId+'|'+cycle+'|'+ordinal+'|force')`；同日重复同步幂等。
- 记录：`城镇动态.城镇[placeId].帮派酒吧小队/帮派酒吧周期/帮派酒吧代次/最近周期`；小队与成员 `本地生成` 均为 `town` 绑定（`绑定对象` 为 `place.id`）。
- 不参与采购：`runNpcShopping` / `simulateShopping` 不处理 `thieves-bar` 小队，资金保持 0、无购物记录；成员无 `交易档案`、无通用商店。
- `summary(state)` 新增 `thievesBarEligible` 与 `thievesBar: { id, name, faction, members, cycle, binding } | null`。

## C. 野外流浪刺客（用户拍板：每日每区域 35% 概率）

- 区域：`Shinobi.WILD_REGIONS` 的 7 个区域——`大沙漠、钩子海滨、恒城、沼泽地、边境之地、蜘蛛平原、飞掠沙漠`。
- 地点：当前 `角色信息.位置` 经 `WorldData.findPlaceForLocation` 解析后，必须在野外区域内且解析出具体地点，且该地点不是 `isSupportedTown` 的城镇（城镇/主要城镇处理为 `not-wild-place`）；只有区域没有地点也返回 `not-wild-place`。
- 判定：`syncWilderness(state, options)` 为纯函数（先 `clone`）；每个区域每个游戏日只掷一次；种子 `hash('wild|' + regionId + '|' + cycle + '|' + 'normal'|'force'')`；`rng.next() < 0.35`（`WILD_CHANCE`）。`options.force` 可强制重掷并在种子中使用 `force` 区分。
- 记录：`state.城镇动态.野外[regionId] = { 区域, 区域id, 周期, 代次, 命中, 小队 }`；同日再次调用返回 `{ ok:true, reason:'already-rolled', changed:false, hit, spawned:false, squadId }`，同区域换地点也视为已掷。
- 命中：生成 `2–3` 名 `流浪刺客`（`WILD_SIZE`，本地原型，资料未给人数），`角色 id = wandering_assassin`，`关系类型 = 流浪刺客`，`派系 = 忍者小偷`，`来源 = 本地野外生成`，`位置 = 触发地点名`；小队 `wild:<regionId>:<cycle>:<ordinal>`，`名称 = <区域名>流浪刺客`，`wilderness` 绑定（`绑定对象 = 绑定对象名称 = 区域名`、`绑定建筑:null`、`漫游:true`、`随城镇刷新:false`、`刷新语义:'每日概率刷新原型（35%）'`）；写 `城镇动态.小队` 与 `人际关系`，`ensureRelationProfiles` 生成战斗档案；`summary(hs).ok === false`（野外地点不产生城镇记录）。
- 跨日：下一次命中日先删除旧 `wild` 小队中不被 `barRelationPreserved` 保留的成员（同伴/昏迷等保留）与旧小队记录，再按新种子生成；`代次` 递增。未命中日不生成任何人，只记录 `命中:false, 小队:null`。
- 返回：`{ ok, reason: 'spawned' | 'miss' | 'not-wild-region' | 'not-wild-place' | 'already-rolled' | 'invalid-time' | 'no-data', changed, hit, spawned, state, region, regionId, cycle, squadId, memberNames, members }`。
- `app.js` 的 `varMgr.setState` 在 `syncCurrentTown` 之后调用 `syncWilderness(this.stat_data, {})`，仅在 `changed && state` 时写回；`this.lastWildEvent` 记录结果。用固定日期测试可验证 400 天命中率约 0.335（±采样波动，断言 0.27–0.43）。

## UI

- `renderThievesTowerBody`：
  - 有塔内小队时显示 `塔内常驻 NPC（进入盗贼塔时生成到人际关系，绑定建筑：盗贼塔，不随机刷新）：姓名（小偷头头）、…`；否则显示 `…尚未生成；进入盗贼塔时由本地程序生成。`
  - 固定说明：盗贼塔楼层资料；`忍者商人的交易仍只走本面板的 50% 商店（塔内人物不走通用商人档案）；整形外科医生行会的服务未接入。`
- `renderTownDynamicsPanel`：在酒馆小队行后新增 `小偷酒吧小队「<城镇名>忍者小偷酒吧小队」（绑定城镇整体：<城镇名> · 每日刷新原型）：姓名（角色）…。`；非控制派系城镇不显示；footer 补 A/B/C 与 35% 说明。
- 既有人际关系/所在地 NPC 卡按普通关系显示这些人物（可观察/攻击/偷窃等沿用既有规则），不新增专属按钮或商店。

## 世界书

- `建筑-忍者塔`：把“尚未在人际关系中生成实体NPC”改为三条已接入说明——塔内常驻 NPC（进入盗贼塔生成、人数、绑定 `thieves-tower`、不随每日刷新、旧档补生成）、忍者商人与整形外科医生行会仅塔内人物（不建立交易档案、无通用「交易」按钮、50% 商店仍走面板、服务未接入）、忍者小偷酒吧小队（控制名单、3–4 人本地原型、绑定城镇整体每日刷新、无通用商店）、野外流浪刺客（7 区域、非城镇地点、每日每区域 35% 本地原型、2–3 人、绑定区域）。
- `建筑-酒吧`：补一条小偷酒吧小队说明（并存、不占用通用商人档案、不自动开商店）。
- 版本 `user-detailed-v16-shinobi-npcs`；总内容长度 174058 → 174839；`开币` 条目数保持 29；`js/kenshi-npc-templates.js` 两处与 `tests/npc-opening-expansion-test.js` 的 `source.version` 同步升级。

## 测试

- 新增 `tests/thieves-npcs-test.js`：常量/角色/非通用商人边界；A 塔内生成（数量、字段、确定性、绑定、幂等、离开保留、再进入不重复、旧档补生成、错误建筑/非塔城镇拒绝）；B 酒吧小偷小队（资格、并存、编制、绑定、幂等、跨日替换、同伴/昏迷保留、不采购、四派系城镇有/无）；C 野外（区域/地点判定、首次判定、命中/未命中结构、同日同区域幂等、跨日替换与保留、400 天命中率区间）。
- 更新 `tests/npc-roles-test.js`（版本 `npc-roles-0.3`、角色数 35）、`tests/town-dynamics-test.js` / `tests/town-binding-test.js`（`VERSION` `town-dynamics-0.3`；v1→v2 迁移 fixture 从恒城改为非控制派系城镇 `边境之地 - 枢纽城`，避免迁移后额外生成酒吧小偷小队导致“不新增 NPC”断言失败）、`tests/town-binding-ui-test.js`（枢纽城面板不显示小偷酒吧小队行，恒城显示 `小偷酒吧小队「恒城忍者小偷酒吧小队」（绑定城镇整体：恒城 · 每日刷新原型）`）、`tests/thieves-guild-ui-test.js`（进入盗贼塔后断言塔内 NPC 与面板文案）。
- 更新 `tests/lookup-lore-test.js`、`tests/npc-opening-expansion-test.js`（世界书版本/长度/文案断言）。
- 全量：**82 套全部通过**。

## 仍未接入 / 后续

- **整形外科医生行会服务**：仅作为塔内人物，外貌改造系统未接入；需要用户先给规则。
- **原版数值**：塔内/酒吧/野外人数与 35% 概率均为本地原型（资料未给）；原版逐城生成概率、小队规模乘数、层内位置/巡逻未接入。
- **塔内楼层与设施交互**：楼层资料仍只在面板文字与既有设施按钮体现；塔内 NPC 不与具体楼层/家具绑定，也不自动开启对话/战斗。
- **与商人/模板系统的统一**：塔内商人/销赃犯不写 `交易档案`、不接入 `KenshiNpcTemplates`；`IDENTIFY` 仍靠角色 id，不会因描述文本误识别为通用商人。
- **RELATIONS 数据**（`Shinobi.RELATIONS`）仍未被消费；关系亲密度优惠、绝对中立庇护所、守卫不入塔等原版设定未接入。
- **野外触发入口**：当前由 `varMgr.setState`（状态写回/刷新）与直接调用 `syncWilderness` 驱动；旅行/时间推进若绕过 `setState`，需要另接调用点。
- **逐城镇覆盖数据**、次要前哨/巢穴默认生成、逻辑建筑进入、城镇整体刷新语义等 P0-2 余项保持原状。
