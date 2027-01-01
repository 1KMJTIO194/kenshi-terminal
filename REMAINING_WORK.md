# 项目未完成内容与后续任务清单

> 应用快照：**v0.128**（原版时间型奔跑经验修正为百分比单位、负重经验/到达速度适配）
> 交接文档：**v0.129**（随 v0.128 一并更新）
> 编写日期：2026-12-31；最后更新：2027-01-01 v0.128 本地提交时
> 与 [AI_HANDOFF.md](AI_HANDOFF.md) 配套阅读。
>
> 标记说明：**已验证数据** = 已从用户资料录入；**本地原型** = 可运行但非原版精确复刻；**未接入** = 目前只有数据/占位，不能对用户说已经实现。

## 优先级总览

| 优先级 | 任务 | 当前状态 |
| --- | --- | --- |
| **P0-1** | 忍者小偷 / 盗贼塔机制接入 | **基本完成（v0.100 + v0.104 + v0.106 + v0.108 + v0.110）**：会员/免费床/本地简化训练/忍者商人 50% 商店/赃物标记已接入（v0.100）；塔内常驻 NPC、并存小偷酒吧小队、野外流浪刺客已接入（v0.104）；行会整形师免费整形/改性别/改名与角色资料已接入（v0.106）；塔内 4 层楼层切换、结构化家具、驻塔人物楼层/家具本地原型绑定、旧档回填与各服务楼层门槛已接入（v0.108）；地点页人物列表按层过滤与 `楼层 / 家具` 显示、塔内人物同层互动门槛（`residentAccess`）已接入（v0.110）；仅原版训练速率/人数概率、`RELATIONS`、原版楼层/楼梯脚本与逐层巡逻、原版精确楼层分布/耗时与按楼层变化的对话/战斗等细节未接入 |
| **P0-2** | 城镇分类/小队模型接入 TownDynamics | **基本完成（v0.102 + v0.104 + v0.106 + v0.108 + v0.112 + v0.118 + v0.122 + v0.124）**：schema v2、居民建筑绑定、酒吧城镇绑定、分类开关、旧档迁移已接入；v0.104 加 `tower`/`thieves-bar`/`wild` 小队与野外判定记录；v0.106 仅改行会整形师描述/物品栏；v0.108 塔内小队增 `楼层分布`、塔内人物关系增楼层/家具字段；v0.112 加食人族据点（食人族之都默认生成、其他食人族地点仅显式开启）；v0.118 27 城按建筑派生店主；v0.122 8 座蜂巢族之村默认生成（交易员/机器商人/工蜂/兵蜂）并加入工厂公共库存与 24h 刷新，蜘蛛工厂永不生成；v0.124 仅资料地点（210 个）不再开放通用酒吧/小型住宅（叛军基地仅酒吧、中继站保留默认）；逐城覆盖未采集、其他次要前哨/巢穴默认不生成、其他野外小队未生成 |
| **P0-3** | 食人族（Cannibals）派系 | **部分完成（v0.112 + v0.114 + v0.120）**：派系/种族/6 角色资料、2 个战斗种族、6 个 `user-cannibal-data` 战斗档案、`FACTIONS['食人族']`、食人族之都本地原型据点（15 人）已接入（v0.112）；食人族斯卡夫（Cannibal Skav）独立种族资料与 100/80 部位生命已补全，干瘦食人族战斗实际生效（v0.114）；v0.120 按食人族之都页面补入 `食人族大巫的小屋` 与 `俘虏日记` 只读资料（城镇面板提示，不开放进入/拾取/日志）；**未接入**：攻击路人/绑架/囚笼/烹饪坑、食人族野外小队（食人族 6~25 人 7 区域、干瘦食人族 3 区域）、大力士罐头人事件、食人族之村等次要地点自动生成、大巫小屋进入/俘虏日记拾取与阅读、种族速度/天气/经验倍率与分种族断肢 |
| **P1-1** | 城镇/派系数据档案填充与跨系统迁移 | **大部分完成（v0.116 + v0.118 + v0.122 + v0.124）**：27 座主要城镇已录入 Kenshi Wiki 资料（`KenshiTownData`），v0.118 起按 Wiki 建筑清单派生可进入服务型建筑（16 个 shop 模板、编号建筑、`shopRolesForTown`）并由 `TownDynamics` 按建筑生成店主（每类 1 名）；v0.122 录入蜂巢族之村（8 座）/蜂巢族工厂/机器人商店/蜘蛛工厂资料并接入生成、可进入建筑与库存；v0.124 `town-profiles-0.6` 收紧通用默认建筑——仅 `叛军基地`（仅酒吧）与 4 处 `中继站`（酒吧 + 小型住宅）保留通用建筑，210 个无建筑档案地点改为仅资料；本地显式城镇档案/派系现为 27 城 + 枢纽城 + 3 敌对废墟 + 蜂巢族之村 + 蜘蛛工厂，`FACTIONS` 5 个（忍者商人/忍者小偷/食人族/西部蜂巢族/旧机器）；逐店库存/价格/补货（除蜂巢机器人商店 24h 与工厂库存外）、奴隶商店、建筑待售/城镇覆盖仍未进入玩法，NPC 模板与贸易文化仍未完整读取城镇档案 |
| **P1-2** | 城镇动态原型缺项 | 常驻队伍/酒吧小队/购物/悬赏原型可用，仍缺多项原版行为（蜂巢族之村无酒馆/无购物居民；喙嘴兽/喙嘴猩猩追赶与进村庇护未接入） |
| **P1-3** | 商人/贸易系统缺口 | 本地交易可用；塔内忍者商人 50% 与赃物标记已接入（v0.100）；v0.122 蜂巢机器人商店接入 Wiki 库存（60±20%、固定 25000、24h 刷新、义肢品质后缀）与蜂巢族工厂公共库存（55±20%、24h、可拿取）；其他商店补货/折扣/完整品类仍缺；蜂巢族商店沿用综合商店原型 |
| **P2-1** | 战斗原型余项（远程/多目标/原版细节） | 近战 1v1 与动物战斗已可用，远程未接入 |
| **P2-2** | UI/数据/文档清理 | 包含夹板按钮死代码、旧文档过时描述等 |
| **P2-3** | 测试可移植性与文档维护 | 92 套测试通过，但 UI 测试依赖本机 JSDOM 绝对路径 |

> **v0.128 已完成（奔跑经验与负重，修正 v0.126 单位错误）**：`ST.ui.localArrive` 不再用一次性事件系数发放奔跑经验，改为原版时间型公式逐分钟累计（`applyTimedXp`：`0.02 × (20/11) × 0.75 × xpScale(100) × 奔跑率 × 种族 × 逐分钟等级衰减`；取消 0.05 保底）；`0.02` 是等级单位，本地一级 100 点，故 **1 级未超重满速快跑每分钟约 +2.005 点（约 2%）**。v0.126 漏乘 `xpScale=100` 导致每分钟少算 100 倍，v0.128 修正并更新测试/文档。本地到达固定按满速快跑 1.5 倍；负重自由度同时乘经验率与实际跑速（`11+(最高跑速−11)×负重自由度`，到达时间相应变长）；补齐焦土之子/蜂巢族王子/蜂巢族工蜂 +20%、沙克族 −20% 的奔跑倍率。详见 [docs/running-xp-v0.128.md](docs/running-xp-v0.128.md)。边界：AI 叙事移动与普通时间推进仍不自动发放奔跑经验；负重取自 `负重状态` 文本，到达速度未接入腿伤/饥饿/义肢/装备倍率。

---

## P0-1 忍者小偷 / 盗贼塔机制接入

### 数据已经有什么

文件：[js/kenshi-shinobi-thieves.js](js/kenshi-shinobi-thieves.js)；测试：[tests/shinobi-thieves-data-test.js](tests/shinobi-thieves-data-test.js)；说明：[docs/shinobi-thieves-data-v0.95.md](docs/shinobi-thieves-data-v0.95.md)。

已录入：

- 8 座有盗贼塔的城镇；酒吧小队控制派系列表；野外区域；种族权重；派系关系。
- 入会费 **10,000 开币**，由盗贼塔入口的小偷头头办理；不歧视种族/性别/技能。
- 会员可使用塔内床、暗杀人形模型 ×1、训练模型 ×2、锁匠训练盒 ×2，以及忍者商人和整形外科医生行会服务。
- 塔内角色：小偷头头 ×1、小偷 3–5、忍者警卫 2–3、忍者商人 ×1、整形外科医生行会 ×1；酒吧角色：小偷、小偷销赃犯、忍者；野外：流浪刺客。
- 塔内商人：买/卖价格为基准的 50%；收购赃物和违禁品；现金 = 库存总价值/4（下限 3000，上限 25000）；库存数量 15（±20%）；12 小时补货。
- 楼层、库存装备/武器/背包清单、生成比例、盗贼塔 FCS 队名 `Thieves Guild` 等。
- v0.108 起 `TOWER.floors` 带结构化 `furniture`（桌子×2/凳子×4/露营床×6 为本地原型数量，训练 3 项与床×3 为资料数量），并新增 `TOWER_PLACEMENT`（服务楼层与驻塔人物楼层/家具本地原型分配），见 [docs/tower-floors-v0.108.md](docs/tower-floors-v0.108.md)。

### v0.100 已完成（见 [docs/thieves-guild-v0.100.md](docs/thieves-guild-v0.100.md)）
- 模块 [js/kenshi-thieves-guild.js](js/kenshi-thieves-guild.js)（`window.KenshiThievesGuild`）；测试 `tests/thieves-guild-test.js`、`tests/thieves-guild-ui-test.js`。
- **建筑入口**：`renderTownBuildingPanel` 已处理 `kind === 'thieves-guild'`，建筑内显示 `renderThievesTowerBody(state)` 面板；`ST.ui.thievesGuild(action, arg)` 处理 join/sleep/train/buy/sell/restock，写状态 + 本地 receipt + 存档；进入建筑时 `syncTower` 初始化或按到期补货。
- **会员与入会（用户拍板：独立字段）**：仅盗贼塔内办理；未入会且开币 ≥ 10,000 时扣 10,000，写 `任务与声望.帮派会员.忍者小偷 = {加入:true, 入会时间, 已付, 办理人:'小偷头头', 地点}`，并写 `任务与声望.阵营声望.忍者小偷 = {value:100, desc:'崇敬'}`。重复入会不扣费；旧存档无字段视为未入会；不并入 Hub 的 `忍者商人` 声望规则。
- **塔内免费床（用户拍板：沿用现有规则）**：仅会员；`床×8`、`露营床×4`，不扣开币，经 `KenshiMedical.sleepHours` 结算；骨人拒绝普通床（`skeleton-bed`）；`骨人修理床` 仍走 Hub 服务。
- **训练设施（用户拍板：本地简化规则）**：暗杀人形模型 ×1 → 暗杀；训练模型 ×2 → 近战攻击；锁匠训练盒 ×2 → 开锁。每次 1 小时、事件系数 0.5，经 `KenshiProgression.applyEventXp` 结算；不消耗物品/体力，无每日上限；面板与文档均标注“本地简化规则，资料未提供原版训练速率”。
- **忍者商人商店**：塔内独立商店，不生成 NPC。库存从已录入的 26 件武器/护甲/背包池中按 `15±20%` 抽取（`round(15×(0.8+0.4r))` 件，每件 1 个）；买价 `max(1, round(基准价×0.5))`、卖价 `max(1, floor(基准价×0.5))`，不受本地价格文化倍率（如帝国 ×1200%）影响；现金 = 库存总价值/4，限 3000–25000；每 12 小时补货（`下次补货 = now + 720` 分钟，到期或 `force` 重掷并累计补货次数）；仅会员可交易。玩家侧状态在顶层 `盗贼塔.城镇.<城镇名>.商店`。
- **赃物标记（用户拍板：偷窃来源自动标记）**：`任务与声望.赃物标记 = {物品名: 数量}`；`KenshiThievery.stealFromNpc` 成功时写入；`KenshiMerchants` 对普通商人拒收带标记物品（`code:'stolen'`，UI 显示“赃物标记/赃物：普通城镇商人拒收”），识别为 shinobi/黑市的商人照收并按数量清标记；塔内忍者商人同样收赃物和违禁品，并按 50% 付款、清除对应标记。
- **文档同步**：`docs/thieves-guild-v0.100.md` 新建；`docs/shinobi-thieves-data-v0.95.md`、`docs/merchant-trading-v0.21.md` 顶部加 v0.100 后续注记；`kenshi-town-profiles.js` 的 `thieves-tower` 描述已更新；`kenshi-lorebook-rolebook.js` 的 `建筑-忍者塔`、`建筑-酒吧`、`建筑-机器人技术车间` 条目已改写（版本 `user-detailed-v15-thieves-guild`）。

### v0.104 已完成：A/B/C 接入（见 [docs/thieves-npcs-v0.104.md](docs/thieves-npcs-v0.104.md)）

- `js/kenshi-npc-roles.js` 升 `npc-roles-0.3`，新增 `thieves_leader / thief / ninja_guard / shinobi_trader / surgeon_guild / fence / ninja / wandering_assassin` 8 个角色（无 `merchantType`，不走通用商人交易；旧别名 `忍者商人` 仍解析为 `black_market_merchant`）。
- `js/kenshi-town-dynamics.js` 升 `town-dynamics-0.3`（schema 仍为 2，纯增量），只读依赖 `KenshiShinobiThieves`；新增测试 `tests/thieves-npcs-test.js`。
- **A 塔内常驻 NPC（用户拍板：进入盗贼塔时生成）**：`ensureTowerResidents` 按 `TOWER.residents.tower` 生成小偷头头×1、小偷 3–5、忍者警卫 2–3、忍者商人×1、整形外科医生行会×1；确定性种子 `tower-residents|<placeId>`，种族按 `RACE_WEIGHTS`；小队 `tower:<placeId>:static`（`种类:'tower'`、`building` 绑定 `thieves-tower`、`漫游:false`、`随城镇刷新:false`、`资金:0`），成员 `位置:<城镇> · 盗贼塔`、`来源:'盗贼塔生成'`、`本地生成.可刷新:false`；写 `塔内小队` 并加入 `常驻小队`；幂等、离开保留、旧档首次进入补生成。`syncCurrentTown` 在 `currentTowerBuilding` 命中时自动生成；`renderThievesTowerBody` 显示名单。
- **商人边界（用户拍板：仅作塔内人物）**：忍者商人与整形外科医生行会不写 `交易档案`、`identifyMerchant` 返回 null、无通用「交易」按钮；忍者商人 50% 商店仍由 `KenshiThievesGuild` 面板驱动；整形外科服务在 v0.104 时未接入（v0.106 已接入，见下）；入会仍走面板按钮。
- **B 小偷酒吧小队（用户拍板：额外独立并存）**：`ensureThievesBarSquad` 在 `refreshBarSquad` 之后运行；仅 `thievesBarEligible(place)`（`BAR_SQUAD_CONTROLLERS` 6 派系）的受支持城镇；与默认酒馆小队并存；编制 = 小偷/小偷销赃犯/忍者各 1 + 50% 追加 1 小偷（3–4 人，本地原型）；`town` 绑定城镇整体、每日刷新、旧成员清理但同伴/昏迷保留；资金 0、不采购；`summary` 暴露 `thievesBarEligible` 与 `thievesBar`；面板新增一行。
- **C 野外流浪刺客（用户拍板：每日每区域 35% 概率）**：`syncWilderness` 在 `WILD_REGIONS` 7 区域的非城镇野外地点掷骰（确定性种子、每区域每日一次），命中生成 2–3 名 `wandering_assassin`（本地原型），小队 `wild:<regionId>:<cycle>:<ordinal>`、`wilderness` 绑定区域、`刷新语义:'每日概率刷新原型（35%）'`；`城镇动态.野外[regionId]` 记录 `区域/区域id/周期/代次/命中/小队`；未命中 `小队:null`；跨日命中替换旧成员（同伴/昏迷保留）；`app.js varMgr.setState` 在 `syncCurrentTown` 后调用。
- **世界书/文档**：`建筑-忍者塔`、`建筑-酒吧` 改写并升级 `user-detailed-v16-shinobi-npcs`（总长 174839，开币 29 条不变）；`docs/thieves-npcs-v0.104.md` 新建；`docs/shinobi-thieves-data-v0.95.md`、`docs/thieves-guild-v0.100.md`、`docs/town-binding-v0.102.md` 加 v0.104 后续注记；README / development-stages / handoff 同步。

### v0.106 已完成：行会整形师（见 [docs/surgeon-service-v0.106.md](docs/surgeon-service-v0.106.md)）

- 用户提供 Guild Plastic Surgeon / 整形外科医生行会资料与规则：忍者小偷一般角色，待在盗贼塔；与忍者小偷结盟后对话，**免费整形、改名**；**改造范围是外貌和性别**。
- `js/kenshi-shinobi-thieves.js` 升 `shinobi-thieves-data-0.2`，新增并导出 `SURGEON`（5 个资料种族、50% 女性、属性/技能范围、`古人` 制造 3 档忍者之刃、`护甲品质: 赝品（15% 标准）`、五件防具、`基础急救包×1`、`service:{free:true, scope:['外貌','性别'], also:['改名']}`；映射说明：`灵巧性→敏捷`、`知觉→感知`、`撬锁→开锁`、`1±3` 夹 `[1,4]`、`1.2` 取 1、`智力/魅力` 本地回退 3）。
- `js/kenshi-npc-roles.js` 升 `npc-roles-0.4`（`surgeon_guild` 别名补 `行会整形师`/`Guild Plastic Surgeon` 等，仍无 `merchantType`）。
- `js/kenshi-combat-npc.js` 升 `npc-generator-0.2`（只读依赖 `KenshiShinobiThieves`；`GUILD_SURGEON_TEMPLATE: 'guild-plastic-surgeon-v1'`、`profileFromGuildSurgeon(relation, index)`；`profileFromRelation`/`ensureRelationProfiles` 对 `surgeon_guild` 用该模板并重建旧档缺失/旧模板档案；`profileSource: 'user-shinobi-surgeon'`、`threat: 2` 为本地展示分级）。
- `js/kenshi-town-dynamics.js` 升 `town-dynamics-0.4`（schema 仍 2）：行会整形师描述/想法改为已接入口径，`towerResidentSpecs` 为 `surgeon_guild` 写 `SURGEON.inventory`（关系 `物品栏: ['基础急救包:1']`）。
- `js/kenshi-thieves-guild.js` 升 `thieves-guild-0.2`：`surgeonRelation(state)`、`surgeryView(state)`、`reshape(state, changes)`、`NAME_MAX:24`、`APPEARANCE_MAX:200`。门槛顺序 `not-tower` → `not-member`（`任务与声望.帮派会员.忍者小偷.加入 === true`；仅声望不算）→ `no-surgeon`；可改 `角色信息.姓名`（非空、≤24）、`角色信息.性别`（仅 男/女）、`角色详情.当前外貌`（≤200、可清空、缺则惰性创建）；`changed` 只记实际变化；`no-change`/`name-empty`/`name-long`/`gender`/`looks-long`；任何校验失败整单不落地。免费、不扣开币、不推进时间、不改种族/年龄/属性与技能/物品/装备/人际关系。
- `js/app.js`：`renderThievesTowerBody` 会员区在塔内已有行会整形师时显示“与<姓名>（行会整形师）对话”表单（`#towerSurgeryName` / `#towerSurgeryGender` / `#towerSurgeryLooks`）与当前值；未结盟只显示“在塔内；未与忍者小偷结盟时不能获取服务”，未生成提示尚未生成；`ST.ui.thievesGuild('reshape')` 读取表单或对象参数并走既有写回/receipt/保存/重绘流程；`hubService('enter')` 进入盗贼塔时额外调用 `KenshiTownDynamics.ensureTowerResidents`；footer 与 `join` 成功消息更新。`js/kenshi-town-profiles.js` 的 `thieves-tower` 描述同步。
- 世界书：`建筑-忍者塔` 改写整形外科医生行会段（服务条件、免费范围、本地原型边界、角色资料），版本 `user-detailed-v17-shinobi-surgeon`，总长 **175217**（原 174839），条目 166、开币 29 不变；`js/kenshi-npc-templates.js` 两处 `source.version` 同步。
- 测试：新增 `tests/surgeon-service-test.js`；扩展 `tests/thieves-guild-ui-test.js`（会员表单 + 真实 DOM reshape + 面板回填）；`tests/npc-roles-test.js`、`town-dynamics-test.js`、`town-binding-test.js`、`thieves-npcs-test.js` 版本断言；`tests/lookup-lore-test.js` 版本/总长/新文案断言；`tests/npc-opening-expansion-test.js` 版本同步。全量 **83 套**通过。
- 文档：`docs/surgeon-service-v0.106.md` 新建；`docs/shinobi-thieves-data-v0.95.md`、`docs/thieves-guild-v0.100.md`、`docs/thieves-npcs-v0.104.md` 顶部加 v0.106 后续注记；README / development-stages / handoff 同步。

### v0.110 已完成：塔内人物楼层互动门槛与人物列表（见 [docs/tower-floor-access-v0.110.md](docs/tower-floor-access-v0.110.md)）

- 用户要求“继续接入塔内楼层和家具绑定”：把 v0.108 的楼层/家具绑定延伸到地点页通用人物列表与 NPC 互动（不新增数据，仍为本地原型口径）。
- `js/kenshi-thieves-guild.js` 升 `thieves-guild-0.4`：新增并导出只读 `residentAccess(state, relation)`（内部 `residentMeta`/`residentSpotText`）——非塔内人物恒 `{ok:true, resident:false}`；塔内人物在塔外 → `reason:'not-tower'`（消息“<姓名>在盗贼塔<楼层站位>（本地原型楼层/家具分配）；请先进入盗贼塔。”），在塔内但不同层 → `reason:'floor'`（消息带人物所在层、站位/家具与“当前在<当前层>”），同层才 `ok:true`；返回 `resident/inTower/floor/floorLabel/furniture/furnitureName/spot/placementLocalPrototype/currentFloor/currentFloorLabel`；无楼层字段的旧档人物不拦截；不修改输入。
- `js/app.js`：新增模块内 `towerResidentAccess` 辅助；`renderLocation` 的「当前位置 NPC」只列 `residentAccess.ok` 的塔内人物，塔外或非当前楼层塔内人物转入「已知行踪」并追加 `· <楼层>`；人物卡新增 `楼层 / 家具：第一层 · 桌子 · 桌旁（本地原型）` 行（警卫 `第一层楼梯口（本地原型）`、整形师 `第二层 · 训练区旁（本地原型）`）；`ST.ui.locationNpcAction`（talk/observe/ask/steal/assassinate）、`ST.ui.attackLocationNpc` 动作前拦截不通过的目标（只 toast，不切视图、不填 `#aiInput`、不掷骰、不开战、不改状态）；`ST.ui.attemptLocalStealth` 选目标时跳过不通过的塔内人物。
- 世界书：`建筑-忍者塔` 在“驻塔人物楼层/家具分配”段追加同层互动与人物列表说明，版本 `user-detailed-v19-tower-floor-access`，总长 **175847**（原 175724），条目 166、开币 29 不变；`js/kenshi-npc-templates.js` 两处 `source.version` 同步；`js/kenshi-town-profiles.js` 的 `thieves-tower` 描述追加 v0.110。
- 测试：`tests/tower-floors-test.js` 新增第 9 节 `residentAccess` 覆盖，`tests/thieves-guild-ui-test.js` 新增人物列表/人物卡/已知行踪与同层/跨层交谈/攻击拦截断言，`tests/lookup-lore-test.js` 与 `tests/npc-opening-expansion-test.js` 同步版本/总长/文案；全量 **84 套**通过（未新增测试文件）。
- 文档：`docs/tower-floor-access-v0.110.md` 新建；`docs/tower-floors-v0.108.md`、`docs/thieves-guild-v0.100.md` 顶部加 v0.110 后续注记；README / development-stages / handoff 同步。

### v0.108 已完成：塔内楼层/家具绑定（见 [docs/tower-floors-v0.108.md](docs/tower-floors-v0.108.md)）

- 用户拍板两项口径：驻塔 NPC 楼层/家具 = **本地原型固定分配**（资料未给原版分布）；交互 = **新增楼层切换**（塔面板楼层导航 + 当前楼层状态；训练仅二层、床三层、露营床顶楼；非当前楼层 NPC/家具不显示）。
- `js/kenshi-shinobi-thieves.js` 升 `shinobi-thieves-data-0.3`：`TOWER.floors[].furniture` 结构化（`table` 桌子×2、`stool` 凳子×4、`camp-bed` 露营床×6 标 `countBasis:'local-prototype'` + `countNote`；`assassination-dummy` 暗杀人形模型×1、`training-dummy` 训练模型×2、`lockpick-box` 锁匠训练盒×2、`bed` 床×3 标 `countBasis:'reference'`；训练项带 `skill`；原 `features` 保留）；新增导出 `TOWER_PLACEMENT`（`localPrototype:true`、`serviceFloors:{membership:1,shop:1,training:2,bed:3,campBed:4,surgery:2}`、`stairsSpot:'楼梯口'`、`residents`：头头/商人一层桌子桌旁、行会整形师二层训练区旁（家具 `null`）、小偷按序号轮换 凳子/桌子/床/露营床、忍者警卫按序号轮换各层楼梯口）。
- `js/kenshi-town-dynamics.js` 升 `town-dynamics-0.5`（schema 仍为 2，纯增量）：`buildBaseRelation` 写关系 `楼层`/`家具` 与 `本地生成.楼层/楼层名称/家具/家具名称/站位/楼层分配:'本地原型'`（仅 `spec.floor` 非空时）；新增 `towerFloorData`/`towerFloorLabel`/`towerPlacementFor`/`applyPlacementToRelation`/`towerFloorDistribution`/`backfillTowerFloorPlacement`；`towerResidentSpecs` 并入 placement；`towerResidentList` 扩 `floor/floorLabel/furniture/furnitureName/spot/placementLocalPrototype`；`ensureTowerResidents` 新生成分支写小队 `楼层分布` 与成员 `floor`，已有驻塔关系分支就地回填并同步 `楼层分布`（`created:false, floorBackfilled:true`、不新增人物、幂等、写城镇事件）。
- `js/kenshi-thieves-guild.js` 升 `thieves-guild-0.3`：新增并导出 `floorList`、`serviceFloors`、`floorLabel`、`currentFloor`、`goFloor`、`resetFloor`、`floorView`（内部 `resolveFloorTarget`、`towerResidentsInState`）；`当前楼层` 存于 `state['盗贼塔']['城镇'][townName]['当前楼层']`，缺失/非法回退第一层；`goFloor` 支持 `up/down`（含别名）、层数、层名，`boundary`（顶楼再上/一层再下）、`floor`（不存在/非法），不推进时间不扣开币，输入不可变；`resetFloor` 进入塔时归一到第一层；`surgeryView` 增 `onFloor`/`floor`/`currentFloor` 且 `ok` 需在第二层；`shopView` 增 `onFloor`/`floor`/`currentFloor`；`join`/`buyItem`/`sellItem`/`trainFacility`/`sleepInTower`/`reshape` 增 `reason:'floor'` 门槛（位于既有 `not-member`/`facility`/`bed-type`/`no-surgeon` 检查之后）。
- `js/app.js`：`renderThievesTowerBody` 重写为按当前楼层渲染——楼层按钮（当前层 `disabled`）、上楼/下楼、`当前楼层：<label>`、本层设施与家具（本地原型数量后缀）、本层驻塔人物（`本层驻塔人物（本地原型楼层/家具分配）：…`）、按层显示入会/商店/训练/床/露营床/整形表单；footer 写明楼层资料、服务楼层与人物分配（本地原型）；`ST.ui.thievesGuild` 新增 `floor` 动作；`ST.ui.hubService('enter')` 进入盗贼塔在 `ensureTowerResidents` 后调用 `resetFloor`。
- 世界书：`建筑-忍者塔` 新增“塔内楼层与家具（已接入，v0.108）”与“驻塔人物楼层/家具分配（本地原型，资料未给原版分布）”两段，未接入段补充原版楼层/楼梯脚本、NPC 逐层巡逻、原版精确楼层分布与按楼层变化对话；版本 `user-detailed-v18-tower-floors`，总长 **175724**（原 175217），条目 166、开币 29 不变；`js/kenshi-npc-templates.js` 两处 `source.version` 同步；`js/kenshi-town-profiles.js` 的 `thieves-tower` 描述追加 v0.108。
- 测试：新增 `tests/tower-floors-test.js`；适配 `tests/thieves-guild-test.js`（床/训练先 `goFloor`）、`tests/surgeon-service-test.js`（整形需二层）、`tests/thieves-guild-ui-test.js`（楼层导航与按层面板/训练/整形/床/露营床/商店）、`town-dynamics-test.js`、`town-binding-test.js`、`thieves-npcs-test.js`（版本 `town-dynamics-0.5`）、`lookup-lore-test.js`（版本/总长/楼层文案）、`npc-opening-expansion-test.js`（版本）。全量 **84 套**通过。
- 文档：`docs/tower-floors-v0.108.md` 新建；`docs/shinobi-thieves-data-v0.95.md`、`docs/thieves-guild-v0.100.md`、`docs/thieves-npcs-v0.104.md`、`docs/surgeon-service-v0.106.md` 顶部加 v0.108 后续注记；README / development-stages / handoff 同步。

### 仍未接入（P0-1 剩余）

- **原版训练速率/上限**：当前为本地简化（1h、系数 0.5），不是原版逐帧动作或训练速率。
- **原版人数/概率**：塔内常驻编制来自资料（小偷 3–5、忍者警卫 2–3），但资料未给原版概率；酒吧小偷 3–4 人、野外 2–3 人与 35%/区域/日均为明确标注的本地原型；原版逐城生成概率、小队规模乘数未接入。
- **塔内楼层/楼梯/对话/战斗（v0.108 已接入楼层/家具绑定与楼层切换，v0.110 已接入同层互动门槛与人物列表，以下为未接入边界）**：楼层用于关系元数据、服务门槛、面板过滤、地点页人物列表过滤与同层互动门槛——不模拟原版楼层/楼梯脚本与 NPC 逐层巡逻（NPC 不会在楼层间移动）；驻塔 NPC 楼层/家具分配与桌子×2、凳子×4、露营床×6 数量为本地原型（用户拍板/资料未给）；塔内人物不因楼层改变对话文本或触发敌对战斗（同层互动公式不变）；切层即时、不推进时间不扣开币、无楼梯动画/耗时；`Shinobi.RELATIONS` 关系数据未消费（关系亲密度优惠、绝对中立庇护所、守卫不入塔等原版设定未接入）。
- **整形外科医生行会余项（v0.106 已接入服务，以下为未接入边界）**：没有原版外貌贴图/立绘系统（只改文字字段 `角色详情.当前外貌`）；没有原版对话树/动画/耗时（资料只说免费，本地原型为即时生效、不推进时间）；没有“整容失败/感染”等资料未给机制；不改造种族、年龄、属性、技能、肢体/假体、装备外观；不参与战斗敌意或自动对话；不建通用交易档案。武器在 `古人` 制造的 3 档忍者之刃间等概率、护甲 15% 升标准为本地适配。
- **商店细节**：每件库存固定 1 个；批量买卖只有单件按钮；未接入 `KenshiMerchants` 的 NPC 交易模态（塔内面板直接买卖）；未按 `shinobi gear 100% / shinobi thief guild special items 50%` 比例生成，而是 26 件池等概率抽取；`STATE_KEY 盗贼塔` 没有随 Hub 酒吧/动态的存档迁移逻辑（新字段，旧存档按需惰性创建）。

### 用户拍板记录（已解决，勿重复询问）

1. 会员状态 → **独立帮派会员字段**（见上）。
2. 床位倍率/训练速率 → **沿用现有规则/本地简化模型**（床 ×8/×4；训练 1h、系数 0.5），UI/文档标注本地简化。
3. 本轮范围 → **P0-1 完整闭环**（入会→床→训练→商店→赃物标记），已交付 v0.100。
4. 50% 商人规则范围 → 仅塔内忍者商人（`KenshiThievesGuild`）；`KenshiMerchants` 的普通/shinobi 商人比例未改。
5. 是否必须实体小偷头头 → 不需要；塔内按钮办理，NPC 实体由 v0.104 的惰性生成补齐。
6. ~~A 塔内常驻 NPC 生成时机~~ → **进入盗贼塔时生成**（惰性、重复进出不重复、旧档首次进入补生成），已交付 v0.104。
7. ~~忍者商人与整形外科医生行会接口~~ → **仅作塔内人物**：不走通用商人识别或交易档案；忍者商人交易仍只走盗贼塔面板 50% 商店；整形外科当时标注未接入（v0.106 已接入），已交付 v0.104。
8. ~~B 酒吧小偷小队~~ → **额外独立小队并存**：控制派系属于资料 6 派系的受支持主要城镇额外生成一支「忍者小偷酒吧小队」，默认酒馆小队不变，已交付 v0.104。
9. ~~C 流浪刺客~~ → **每日每区域 35% 概率**（确定性种子），命中才生成一支 `wilderness` 绑定小队，已交付 v0.104。
10. ~~整形外科医生行会（行会整形师 / Guild Plastic Surgeon）~~ → **用户提供资料与规则**（v0.106）：待在盗贼塔内；与忍者小偷结盟（入会）后可在塔内对话，**免费整形、改名**；**改造范围是外貌和性别**，改名另计；不改种族、年龄、属性与物品；本地原型免费且不推进时间，已交付 v0.106。
11. ~~塔内楼层/家具绑定~~ → **本地原型固定分配 + 新增楼层切换**（v0.108）：驻塔 NPC 按职责固定映射到楼层/家具/站位（头头/商人一层桌旁、整形师二层训练区旁、小偷轮换桌凳/床铺/露营床、警卫各层楼梯口）；塔面板增加楼层导航与当前楼层，服务按层可用（入会/商店一层、训练/整形二层、床三层、露营床顶楼），非当前楼层人物/家具不显示；切层不推进时间；模糊数量（桌子×2、凳子×4、露营床×6）标本地原型，已交付 v0.108。v0.110 继续沿用同一口径：地点页「当前位置 NPC」只显示当前楼层塔内人物并标注楼层/家具，其他楼层人物归入「已知行踪」并标注楼层，塔外或隔层不能与塔内人物交谈/观察/询问/偷窃/暗杀/攻击。
12. ~~食人族（Cannibals）接入范围~~ → 已定（v0.112）：**数据 + 角色/种族档案**（不做野外小队）；**食人族之都改为食人族据点**（不生成通用酒保/杂货店/守卫/居民/酒馆小队，按本地原型编制生成 15 名食人族），食人族之村/第一村庄/疑惧实验室等只做数据、默认不生成；食人族领袖/大力士罐头人/肉大人/食人族大巫由用户补齐数值，全部按资料生成战斗档案。

---

## P0-2 城镇分类 / 城镇居民 / 酒吧小队模型接入

### v0.102 已完成（见 [docs/town-binding-v0.102.md](docs/town-binding-v0.102.md)）

模块 `js/kenshi-town-dynamics.js`（v0.102 交付 `town-dynamics-0.2` / schema v2；v0.104 升 `town-dynamics-0.3`，schema 仍为 2、纯增量）；新增测试 `tests/town-binding-test.js`、`tests/town-binding-ui-test.js`。

- **范围与分类开关（用户拍板：保持现状 + 分类开关）**：`GENERATION_POLICY.autoSubcategories = ['major-town']`、`explicitPlaces = ['枢纽城','叛军基地','中继站']`；`isSupportedTown(place, options)` 按 `Taxonomy.classify` 的子分类判定，默认仍只生成 27 个 `type===2` 城镇 + 特殊三城；`options.allowSubcategories` / `options.explicitPlaces` 显式开启次要前哨/巢穴（`syncCurrentTown / runNpcShopping / summary / bootstrap` 透传），不批量铺开 261 地点。
- **城镇记录**：新增 `分类`（`{子分类,标签,暂定:true,来源:'KenshiTownTaxonomy',分类说明}`）、`覆盖:null`、`覆盖状态:'not-captured'`、`模型版本:2`；`常驻小队` 由单支 `town:<id>:static` 改为四支建筑绑定小队 id。
- **居民小队按建筑拆分（用户拍板）**：酒保小队 `merchant:<id>:bartender` → `bar`（酒吧）、杂货店小队 `merchant:<id>:general` → `general-store`（杂货店，逻辑建筑）、警卫小队 `guard:<id>:static` → `town-guard`（城镇守备，逻辑建筑）、居民小队 `resident:<id>:static` → `small-residence`（小型住宅）。小队字段：`绑定类型:'building'`、`绑定对象`、`绑定对象名称`、`绑定建筑`（`bar`/`small-residence`，逻辑建筑为 `null`）、`漫游:false`、`随城镇刷新:false`、`区域卸载保留:true`；酒保/杂货店/警卫小队 `资金=0`，居民小队持有居民共享资金。
- **酒吧小队（用户拍板：保留每日刷新 + 绑定字段）**：`绑定类型:'town'`、`绑定对象: place.id`、`绑定对象名称`、`绑定建筑:null`、`漫游:true`、`随城镇刷新:true`、`区域卸载保留:true`、`刷新语义:'每日刷新原型'`；特殊三城编制（漂流者 + 酒吧赏金猎人）与跨日换队语义不变。
- **关系 `本地生成`**：新增 `绑定类型/绑定对象/绑定对象名称`；居民类 `种类` 为 `merchant`/`guard`/`resident`（不再产生 `town`），酒吧成员仍为 `bar`。
- **旧档迁移（v1→v2）**：`ensureDynamic` 内 `migrateDynamic` 自动迁移（纯函数）——城镇补分类/覆盖；旧 bar 小队补绑定；旧混合 `town` 小队按成员角色拆为四支小队，只改关系元数据、不新增/删除 NPC；居民小队继承旧小队的剩余资金、初始资金、上次购物周期、购物次数、购物记录；旧酒保/杂货店关系补建小队记录（`迁移来源:'v1-relation'`）；含未识别角色的旧小队保留并写 `迁移备注`；迁移幂等。
- **采购**：`simulateShopping` 只处理 `bar`/`resident`（兼容旧 `town`）小队；居民小队继续用共享资金采购。
- **UI**：`renderTownDynamicsPanel` 新增 `城镇分类：主要城镇（按地图类型暂定映射） · 城镇覆盖：未采集`、`城镇居民小队（绑定建筑）：…`、酒馆小队 `（绑定城镇整体：<城镇> · 每日刷新原型）`；footer 更新生成范围与绑定说明。
- **验证**：`town-dynamics-test.js`、`town-dynamics-ui-test.js` 只改版本断言（`town-dynamics-0.2`、版本 1→2），其余行为断言保持；新测试覆盖绑定/迁移/分类开关。

### 仍未接入 / 后续（P0-2 余项）

- **城镇覆盖**：仅 `null`/`not-captured` 占位，逐城覆盖数据未采集，不影响建筑/居民。
- **次要前哨/巢穴**：默认不生成；需逐地点资料或显式开启（`allowSubcategories`/`explicitPlaces`）。
- **逻辑建筑**：杂货店、城镇守备不在 `TownProfiles.BUILDINGS`，不可进入/交互。
- **野外小队（部分已接入，v0.104）**：`wilderness` 绑定已由野外流浪刺客使用（7 区域、非城镇野外地点、每日每区域 35% 概率、2–3 人本地原型、`城镇动态.野外[regionId]` 记录）；其他野外小队、原版逐区域生成表与野外遭遇表仍未接入。
- **酒吧小队刷新**：仍是每日刷新本地原型，不是原版“城镇整体刷新”；`区域卸载保留` 本地等价 = 存档持久化，离开城镇不移除已生成小队。
- **岗位完整度**：`SQUAD_TYPES.resident` 示例中的派系领袖及护卫小队、酒吧老板专属护卫等未建模；现有居民小队仅酒保/杂货店主/警卫/居民四类（v0.104 另加塔内常驻、小偷酒吧小队、野外流浪刺客三类独立小队）。
- **档案接入**：`TownDynamics` 已读取 `TownTaxonomy` 分类、`TownProfiles.BUILDINGS` 的名称与 `ShinobiThieves` 的塔/酒吧/野外名单数据；但 `TownProfiles` 的显式城镇档案（8 座）尚未直接影响生成数量/种类/绑定（塔内小队由 `TOWER_TOWNS` 判定，不是读城镇档案），`TRADE_NINJA_TOWNS` 仍为旧硬编码。
- **P0-1 剩余 A/B/C**：已完成（v0.104）；行会整形师服务已完成（v0.106）；塔内楼层/家具绑定与楼层切换已完成（v0.108，驻塔人物 `本地生成` 增楼层/家具/站位字段、小队增 `楼层分布`，非塔内人物不变）；v0.112 食人族据点接入（`town-dynamics-0.6`：食人族之都默认生成 15 名食人族、不生成通用城镇内容，其他食人族地点仅 `explicitPlaces` 显式开启，`summary.cannibalStronghold`）；剩余 `RELATIONS` 消费、原版训练速率/人数概率、原版楼层/楼梯脚本与食人族行为/野外小队，见 P0-1 / P0-3 剩余项。

### 原验收方向对照

- 居民小队带建筑绑定、酒吧小队带城镇整体绑定 → **已满足**（v0.102）。
- 酒吧小队刷新后旧成员按规则清理/保留；离开城镇不丢失 → 保留/清理逻辑未变；离开不丢失在本地为存档持久化（已满足）。
- `TownTaxonomy` 被读取、未采集覆盖值明确 `null/not-captured` → **已满足**；`TownProfiles` 仅读取建筑名称用于绑定标签，城镇档案尚未影响生成配置（**部分**）。
- 旧档迁移 + `town-dynamics-test.js`、`town-dynamics-ui-test.js`、`town-taxonomy-test.js`、`town-profiles-test.js` 全过并新增绑定/迁移测试 → **已满足**（v0.102 全量 81 套通过；v0.104 全量 82 套通过；v0.106 全量 83 套通过；v0.108 全量 84 套通过；v0.110 全量 84 套通过；v0.112 全量 86 套通过）。

---

## P0-3 食人族（Cannibals）派系

### 数据已经有什么

文件：[js/kenshi-cannibals.js](js/kenshi-cannibals.js)；测试：[tests/cannibals-test.js](tests/cannibals-test.js)、[tests/cannibals-ui-test.js](tests/cannibals-ui-test.js)；说明：[docs/cannibals-v0.112.md](docs/cannibals-v0.112.md)、[docs/cannibal-skav-race-v0.114.md](docs/cannibal-skav-race-v0.114.md)、[docs/cannibal-capital-v0.120.md](docs/cannibal-capital-v0.120.md)。

- 派系关系（默认 -100；反蓄奴者/警察（废案）/食人族猎手/死猫村均 -100）、行为记录（攻击所有人、绑架无意识可食用角色、骨人不可食用但仍攻击、不时杀俘虏投烹饪坑、技术上不吃人）、区域（派系 3 个 / 食人族野外 7 个 / 干瘦食人族 3 个）。
- 种族：食人族（七部位 100 生命、受击权重 80/140/140/80/40/80/80；速度 27/16 mph、饥饿 1x、视距 1x、战斗移动 1、血量 75~150、流血/恢复 1x、断肢种类、天气免疫、装备槽、烹饪 +20%/耕作减益——仅记录）与干瘦食人族专属种族「食人族斯卡夫 / Cannibal Skav」（v0.114 补全独立资料：头部 100、其余六部位 80 生命，受击权重 80/140/140/80/40/80/80，奔跑速度公式 `{[70 + (120 − 70) × 奔跑 / 100] × 2.237 / 10}`（0 级 15.659、100 级 26.844），饥饿 0.6x、视距 1、战斗移动 1、血量 75~150、流血/恢复 1x、免疫酸、不免疫燃烧/沙尘暴/毒气、装备槽、烹饪 +20%/耕作减益、身体更小、不可开局、无特殊招募、斯卡夫残肢——速度/饥饿/天气/经验仅记录；部位生命已在战斗生效）。
- 6 个角色：食人族（力量/韧性/敏捷 17±5、感知 1±5、暗杀 8.5、血肉砍刀·古人 3 档、50% 女）、干瘦食人族（9±3、暗杀 4.5、铁棍·未知 2 档、50% 女）、食人族领袖（力量 40±6 / 韧性 30±6 / 敏捷 30±6 / 感知 1±6、暗杀 15、血肉砍刀、50% 概率 10,000 悬赏（联合城/圣国）、只在食人族控制城镇）、大力士罐头人（力量 60±6…、暗杀 15、月刃刀、锡罐 [标准] 5% [高]、20,000 悬赏（圣国/沙克王国/联合城）、“大力士罐头人（事件）”未接入）、肉大人（力量 80±6…、暗杀 20、长砍刀、30,000 悬赏、位于第一村庄）、食人族大巫（力量 50±6…、暗杀 25、月刃刀、神圣胸甲 [标准] 5% [高]、40,000 悬赏、位于食人族之都）；全部 物品栏 基础急救包×1。
- 食人族之村建筑：小屋×3、小帐篷×4、中型帐篷×8~10、篝火、烹饪坑、屠宰桌、尖顶笼子×26~30、食人族储具、临时墙（不可行走/不可放炮塔）；未给数量的 `count:null`。
- `TOWN_ROSTERS` 本地原型编制：食人族之都 大巫×1(固定名)/领袖×4/食人族×6/干瘦×4；第一村庄 肉大人×1(固定名)/领袖×1/食人族×4/干瘦×2；食人族之村 领袖×1/食人族×4/干瘦×2；疑惧实验室、食人族（巢穴）与默认 食人族×4/干瘦×2。

### v0.112 已完成（见 [docs/cannibals-v0.112.md](docs/cannibals-v0.112.md)）

- `js/kenshi-cannibals.js`（`cannibals-data-0.1`，只读数据）新建并加入 `index.html`（`kenshi-shinobi-thieves.js` 之后）。
- `js/kenshi-combat-data.js` 升 `combat-prototype-0.4-cannibal-race`：新增 `食人族`、`食人族斯卡夫` 两个战斗种族（不可选开局；`DATA.source.cannibalRaces` 记录来源）；`equipment-expansion-test.js`、`turn-based-speed-hit-test.js` 版本断言同步。
- `js/kenshi-npc-roles.js` 升 `npc-roles-0.5`：注册 6 个食人族战斗类型（35 → 41 类型）；`食人族猎手/食人族猎人` 仍归 `cannibal_hunter` 模板。
- `js/kenshi-combat-npc.js`：新增 `cannibalRoleOf`/`isCannibalRole`/`profileFromCannibal`（`profileSource:'user-cannibal-data'`、`stationedTemplate:'cannibal-role-<id>-v1'`、固定掷骰顺序、暗杀 8.5/4.5 取整 9/5、科学/耕作/烹饪取 1、智力/魅力回退 3、悬赏 `通缉派系`）；`profileFromRelation`/`ensureRelationProfiles`/`inferRelationRace` 接入；`悬赏` 写入关系。
- `js/kenshi-town-profiles.js` 升 `town-profiles-0.2`：`FACTIONS['食人族'] = Cannibals.factionProfile()`，`buildings: []`。
- `js/kenshi-town-dynamics.js` 升 `town-dynamics-0.6`：`isCannibalPlace`/`isCannibalStronghold`；`isSupportedTown` 仅食人族之都默认（其他食人族地点仅 `explicitPlaces`）；`generateCannibalStronghold`（不生成酒保/杂货店/守卫/居民/酒馆小队/小偷酒吧小队；小队 `cannibal:<placeId>:static`、城镇记录 `食人族据点.编制`、关系 `本地生成.种类:'cannibal'`）；`summary.isCannibalPlace`/`cannibalStronghold`；导出新常量与函数。
- `js/app.js`：城镇动态面板食人族据点统计/名单/说明/未生成提示/footer；人物卡悬赏追加 `通缉派系`。
- `js/kenshi-data.js`：MVU 派系示例加入食人族。
- 世界书：`势力格局-食人族`、`食人族平原` 追加“本地程序接入（v0.112）”段，版本 `user-detailed-v20-cannibals`，总长 **176957**（原 175847），条目 166、开币 30 条；`kenshi-npc-templates.js` 两处 `source.version` 同步。
- 测试：新增 `tests/cannibals-test.js`、`tests/cannibals-ui-test.js`；适配 `npc-roles-test.js`、`surgeon-service-test.js`、`town-dynamics-test.js`、`town-binding-test.js`、`thieves-npcs-test.js`、`tower-floors-test.js`、`equipment-expansion-test.js`、`turn-based-speed-hit-test.js`、`lookup-lore-test.js`、`npc-opening-expansion-test.js`；全量 **86 套**通过。
- 文档：`docs/cannibals-v0.112.md` 新建；`docs/town-binding-v0.102.md` 顶部加 v0.112 后续注记；README / development-stages / handoff 同步。

### v0.114 已完成（见 [docs/cannibal-skav-race-v0.114.md](docs/cannibal-skav-race-v0.114.md)）

- `js/kenshi-cannibals.js` 升 `cannibals-data-0.2`：`RACES['食人族斯卡夫']` 由本地原型占位改为完整资料（`Cannibal Skav`、干瘦食人族独有、不可开局/无特殊招募、头部 100/其余六部位 80 生命、受击权重、速度公式与 15.659/26.844、饥饿 0.6x、视距/战斗移动、血量 75~150、流血/恢复、免疫酸/不免疫燃烧/沙尘暴/毒气、装备槽、烹饪 +20%/耕作减益、`detail`、7 项 `bodyParts` 与斯卡夫残肢），移除 `localPrototype`/`bodyFrom`。
- `js/kenshi-combat-data.js` 升 `combat-prototype-0.5-cannibal-skav-race`：`DATA.races['食人族斯卡夫'].limbHp` 改为 `[100,80,80,80,80,80,80]`（移除原型标记）；`DATA.source.cannibalRaces.skav` 记录来源；干瘦食人族战斗档案经 `kenshi-combat.js` 的种族部位生命初始化后实际使用 100/80。
- 世界书：`势力格局-食人族` 干瘦食人族段替换为斯卡夫完整种族数据，版本 `user-detailed-v21-cannibal-skav-race`、总长 **177183**（原 176957），条目 166、开币 30 条；`kenshi-npc-templates.js` 两处版本同步。
- 测试：`tests/cannibals-test.js` 增斯卡夫档案与真实战斗部位生命断言；`equipment-expansion-test.js`、`turn-based-speed-hit-test.js` 版本同步；`lookup-lore-test.js` 版本/总长/文案断言更新（并断言旧原型字样已移除）；全量 **86 套**通过（未新增测试文件）。
- 文档：新建 `docs/cannibal-skav-race-v0.114.md`；`docs/cannibals-v0.112.md` 顶部加 v0.114 后续注记；README / development-stages / handoff / 本文件同步。

### v0.120 已完成（见 [docs/cannibal-capital-v0.120.md](docs/cannibal-capital-v0.120.md)）

- 用户贴出食人族之都（Cannibal Capital）Wiki 页面段落：食人族控制的城镇、食人族大巫居住于此、大量食人族与干瘦食人族、至少四名食人族领袖（其中两名护卫大巫）——以上已在 v0.112 记录；本轮新增事实为“玩家可以在食人族大巫的小屋内找到俘虏日记”。
- `js/kenshi-cannibals.js` 升 `cannibals-data-0.3`：新增 `CAPITAL_LANDMARKS`（食人族大巫的小屋，`enterable:false`、`items:['俘虏日记']`）、`SPECIAL_ITEMS['俘虏日记']`（只记录来源地点，不编造数量/内容/拾取规则）与只读辅助 `capitalLandmarks(placeName)`；`TOWNS` 食人族之都项增 `landmarks` 与说明；`cannibal_grand_wizard` 的 `locationNote`/`notes` 与 `factionProfile().notes` 追加说明。
- `js/kenshi-town-data.js`：食人族之都 `description` 补入“至少四名食人族领袖（其中两名护卫食人族大巫）”与“食人族大巫的小屋内有俘虏日记”，`buildingsNote` 说明小屋仅资料、不开建筑。
- `js/kenshi-town-dynamics.js` 升 `town-dynamics-0.8`：`summary().cannibalStronghold.landmarks` 透传 `KenshiCannibals.capitalLandmarks`。
- `js/app.js`：食人族据点面板新增“百科资料地点：食人族大巫的小屋（可找到：俘虏日记）”提示，并注明不开放进入、未接入拾取/日志。
- 世界书：`食人族平原` 条目补入俘虏日记句与“本地程序接入（v0.120）”说明，版本 `user-detailed-v23-cannibal-capital-hut`、总长 **178140**（原 178035），条目 166、开币 30 条；`kenshi-npc-templates.js` 两处版本同步。
- 测试：`tests/cannibals-test.js` / `tests/cannibals-ui-test.js` 增只读地点与面板提示断言；`tests/lookup-lore-test.js`、`npc-opening-expansion-test.js` 同步版本/总长/文案；`town-dynamics-0.8` 版本断言同步 6 个测试；全量 **89 套**通过（未新增测试文件）。
- 文档：新建 `docs/cannibal-capital-v0.120.md`；`docs/cannibals-v0.112.md` 顶部加 v0.120 后续注记；README / development-stages / handoff / 本文件同步。

### 仍未接入（P0-3 剩余）

- **食人族行为**：攻击遇到的所有人、绑架无意识的可食用角色（骨人不可食用但仍会被攻击）、把受害者拖回营地关进尖顶笼子、不定期杀死俘虏投入烹饪坑、干瘦食人族“附近有营地则囚禁、否则留在原地”的规则。
- **野外小队**：食人族 6~25 人（巴斯特、狂战士之国、食人族平原、黑暗之指、隐匿森林、北部海岸、紫色沙漠）与干瘦食人族（食人族平原、黑暗之指、渣滓）不生成；`syncWilderness` 仍只处理忍者小偷的流浪刺客（`食人族平原 - 食人族之村` 的 `not-wild-region` 断言仍成立）。
- **据点**：食人族之都 15 人与其他食人族地点的编制/人数均为本地原型；食人族之村/第一村庄/疑惧实验室/食人族（巢穴）默认不生成，仅 `explicitPlaces` 显式开启；食人族之村建筑不可进入、无面板；v0.120 的 `食人族大巫的小屋` / `俘虏日记` 仅为只读资料（不开放进入、不生成物品、无拾取/物品栏/日志界面）。
- **大力士罐头人（事件）**：事件未接入；大力士罐头人只作为数据与战斗档案存在。
- **原版细节**：种族速度/饥饿/视距/战斗移动/血量 75~150/天气免疫/经验倍率（烹饪 +20%、耕作减益）（含 v0.114 补全的斯卡夫 0.6x 饥饿、速度公式与免疫酸）、分种族断肢（食人族与食人族斯卡夫的右/左臂残肢、右/左腿残肢）、三派系悬赏分别移交、囚笼里尖叫土匪等冲突未接入；与食人族 NPC 的战斗沿用现有本地战斗引擎（仅部位生命与受击权重按种族生效），没有原版派系关系或特殊对话。

---

## P1-1 城镇 / 派系数据档案填充与跨系统迁移

现状：

- 本地建筑/服务档案：枢纽城（酒吧 owner 忍者商人 + 盗贼塔 + 小棚屋）、7 个其余盗贼塔城镇、3 座敌对废墟空建筑档案（`卡特龙流亡者`、`鱼岛`、`南部蜂巢族`）；v0.118 起 27 座主要城镇全部按 Kenshi Wiki 建筑清单派生可进入服务建筑（酒吧/综合/武器/游侠/防具/服装/头部/靴子/机械/机器人/机器人工作坊/科技工坊/科技猎人商店/旅行用品店/农场商店/面包房/鱼与毒品贩子/小棚屋/盗贼塔；数量按资料编号展开），非服务建筑仅资料显示；v0.122 蜂巢族之村开放蜂巢族商店/机器人商店/蜂巢族工厂，蜘蛛工厂空建筑仅资料。
- v0.116 起 27 座主要城镇另有 Wiki 只读参考资料（`KenshiTownData`：英文名/派系/区域/简介/百科建筑商店清单/来源），`TownProfiles.resolve` 附加 `townReference`/`profile.reference` 并在建筑面板展示；v0.118 起资料中的服务建筑已生成本地可进入建筑与店主；v0.122 `townReference` 亦支持蜂巢族之村（来自 `KenshiHiveData`）。
- 默认城镇建筑（v0.124 起收紧）：无城镇/派系建筑档案的地点不再默认套用 `bar` + `small-residence`；只有 `GENERIC_FALLBACK_PLACES` 中的 `叛军基地`（仅 `bar`，用户确认）与 `中继站`（`bar` + `small-residence`）保留通用建筑；其余 210 个无档案地点（侦查岗、古代实验室等）解析为空建筑、仅资料提示，`HubServices.enter` / `rentBed` 自动拦截。酒吧默认床位/价格、默认小棚屋倍率 8 不变；机器人商店骨人修理床 200×4 通过 `services.bedRooms` 挂载。
- `FACTIONS` 现有 5 个显式档案：`忍者商人`（barAlliance 75）、`忍者小偷`（数据档案）、`食人族`（v0.112，`buildings: []`）、`西部蜂巢族`（v0.122，蜂巢族商店/机器人商店/蜂巢族工厂 + 骨人修理床床位）、`旧机器`（v0.122，空建筑仅资料）。
- 其余约 210 个地点（v0.124 起仅资料，不开放通用建筑）没有专属建筑/服务/商店/覆盖数据。
- `KenshiTradeCultures` 已有独立的城镇价格文化与派系违禁文化索引；不要重复造数据或更改既有价格/违禁逻辑，必要时通过引用/ID 连接。
- `TownProfiles` 被建筑面板、`HubServices`、`KenshiThievesGuild` 与 `KenshiTownDynamics`（v0.102 起读取 `BUILDINGS` 名称，v0.118 起读取 `shopRolesForTown` 生成店主）使用；v0.122 起 `KenshiMerchants` 读取 `KenshiHiveData.ROBOTICS_SHOP` 生成机器人商店库存，`KenshiTownDynamics` 读取 `KenshiHiveData.HIVE_FACTORY` 生成工厂库存；NPC 模板与贸易文化仍未完整读取城镇档案；`TownDynamics` 仍不读逐店库存/覆盖数据（v0.122 除蜂巢工厂/机器人商店外）。

### v0.124 已完成（见 [docs/data-only-places-v0.124.md](docs/data-only-places-v0.124.md)）

- 用户反馈「隐匿森林 - 侦查岗」（浪忍团 Scout Post，type 9）位置页出现「进入酒吧」「进入小型住宅」与默认通用说明；并拍板按推荐方案收紧默认建筑，同时明确「叛军基地」只有一个酒吧。
- `js/kenshi-town-profiles.js` 升 `town-profiles-0.6`：新增并导出 `GENERIC_FALLBACK_PLACES`（`叛军基地:['bar']`、`中继站:['bar','small-residence']`）；`resolve()` 对匹配到、无城镇/派系 `buildings` 且不在白名单的地点置空建筑、备注仅资料、`layers` 记为 `data-only`；无匹配地点（仅区域）保留旧默认。共 210 个地点改为仅资料（type 4 109、POI 34、type 3 30、type 1 19、type 6 9、type 5 8、type 7 1）。
- `js/app.js`、`js/kenshi-hub-services.js`、`js/kenshi-town-dynamics.js` 未改：面板空状态由 `profile.notes` 驱动；`currentBuilding(ctx)` 查 `ctx.buildings`，因此 `enter` / `rentBed` / `sleepShackBed` 自动拦截仅资料地点（旧档残留 `当前建筑:'酒吧'` 时 `rentBed` 返回 `not-bar`）。
- 边界：`叛军基地` 建筑仅酒吧，但城镇动态仍按旧规则生成 1 酒保 + 1 杂货店主 + 守卫 2–4 + 居民 1–3（杂货店为不可进入逻辑建筑）；仅资料地点无室内/NPC；以后给浪忍团/侦查岗声明档案 `buildings` 即可恢复开放。
- 测试：`tests/town-profiles-test.js` 增第 10 节、`tests/town-services-ui-test.js` 增第 3 节；4 个测试同步 `town-profiles-0.6`；全量 **91 套通过**（未新增文件）。
- 文档：新建 `docs/data-only-places-v0.124.md`；README / development-stages / handoff / 本文件同步。

### v0.122 已完成（见 [docs/hive-village-v0.122.md](docs/hive-village-v0.122.md)）

- 用户贴出蜂巢族之村（Hive Village，8 座：虚荣谷 5、渣滓 3）、工厂（hive factory / spider factory）、机器人商店（Robotics Shop）、蜘蛛工厂（旧机器）Wiki 页面，并拍板：① 资料 + 生成 + 可进入建筑；② 三栋建筑全部开放；③ 蜘蛛工厂仅资料；④ 全部库存接入。
- 新建 `js/kenshi-hive-data.js`（`hive-data-0.1`）：8 座村庄分布、喙嘴兽/喙嘴猩猩、蜂巢族商店（库存未给）、蜂巢族工厂（7~11 工蜂 + 9 兵蜂；55±20%、24h、现金库存/4、权重 hive 20/house junk trash 140/basic mats 140/Hi tech junk 10、59 项物品、5 件护甲仅记录）、机器人商店（现金固定 25000、60±20%、24h、品质 [模本]~[专家] 多为[标准]、权重 100:10、骨人修理床 200×4）、蜘蛛工厂（35±20%、24h、古代科学书×4/工程研究×2 仅一次、人工智能核心×3、蜘蛛工头 + 10 安全蜘蛛 + 5 铁之蜘蛛仅资料）。
- `js/kenshi-town-profiles.js` 升 `town-profiles-0.5`（`hive-shop`/`hive-robotics-shop`/`hive-factory`、西部蜂巢族/旧机器档案、`services.bedRooms`、蜂巢族之村/蜘蛛工厂 TOWNS、`townReference`/`hiveReference`）；`js/kenshi-npc-roles.js` 升 `npc-roles-0.6`（+4 类型：蜂巢族交易员/蜂巢机器商人/工蜂/兵蜂）；`js/kenshi-merchants.js` 升 `merchants-prototype-0.3`（`hive_robotics` 版本 2 库存、`refreshMerchant`）；`js/kenshi-town-dynamics.js` 升 `town-dynamics-0.9`（蜂巢族之村生成、工厂库存/拿取/视图/刷新、蜘蛛工厂永不生成）；`js/kenshi-hub-services.js` 升 `hub-services-0.5`（非酒吧床位）；`js/app.js`（商店床位区、工厂面板与拿取、提示/参考/脚注/刷新入口）。
- 世界书：`势力格局-西部蜂巢族`（1121）与 `禁岛`（1063）追加 v0.122 段；版本 `user-detailed-v24-hive-village`、总长 **178778**（原 178140）；`kenshi-npc-templates.js` 两处同步。
- 测试：新增 `tests/hive-village-test.js`、`tests/hive-village-ui-test.js`（89 → 91 套）；适配版本、角色类型数 45、规则表、`town-binding` 蜂巢例外、`merchant-trade` 档案数 11、世界书与面板文案、`vendor-restock` 源码断言；全量 **91 套通过**。
- 文档：新建 `docs/hive-village-v0.122.md`；README / development-stages / handoff / 本文件同步。
- 边界：蜂巢族商店库存沿用综合商店原型；工厂逐项权重/单件数量、机器人商店品质分布为本地确定性原型；远部蜂巢族之村与蜘蛛工厂不自动生成；喙嘴兽/喙嘴猩猩遭遇、蜂巢族交易员排斥同族玩家、工厂床位免费、特殊物品仅一次生成等未接入玩法。

### v0.118 已完成（见 [docs/town-services-v0.118.md](docs/town-services-v0.118.md)）

- 用户要求“增加 27 座主要城镇的可进入建筑、服务或城镇动态规则”，并拍板：① 只开放服务型建筑；② 商店交易沿用店主 NPC 与现有交易窗口；③ 城镇动态按建筑生成店主（每类 1 名，守卫 2–4/居民 1–3 不变）；④ 百科数量按数量展开为编号建筑（酒吧×2 → 酒吧1/酒吧2）。
- `js/kenshi-town-profiles.js` 升 `town-profiles-0.4`：16 个 `kind:'shop'` 模板（`shopType`/`roleId`）、`WIKI_BUILDING_MAP`、`deriveTownBuildings`、`shopRolesForTown`、实例化 `building`/`buildingByName`（`bar#2`→酒吧2）、27 城派生 `TOWNS` 与 `ctx.shopRoles`；`js/kenshi-hub-services.js` 升 `hub-services-0.4`（编号建筑名）。`js/kenshi-town-dynamics.js` 升 `town-dynamics-0.7`：店主按 `shopRolesForTown` 生成并绑定该类第一间建筑实例（新增 7 个店主角色规则与 `MERCHANT_TEXT`），无档案地点回退旧 1 酒保 + 1 杂货店主，敌对废墟无店主。`js/app.js`：shop 建筑面板显示店主与「与店主交易」按钮（`ST.ui.openTrade`），bar 面板显示酒吧店主，百科参考与城镇动态页脚更新。
- 世界书：`建筑-酒吧`、`建筑-机器人技术车间`、`城市-枢纽城` 追加 v0.118 段；版本 `user-detailed-v22-major-town-services`、总长 **178035**（条目 166、开币 30 不变）；`kenshi-npc-templates.js` 两处版本同步。
- 测试：新增 `tests/town-services-test.js`、`tests/town-services-ui-test.js`（测试总数 87 → 89）；适配 13 个既有测试（版本/派生建筑/Hub 单酒保/恒城 6 店主/世界书 v22 等）；全量 **89 套通过**。
- 文档：新建 `docs/town-services-v0.118.md`；`docs/town-data-v0.116.md`、`docs/town-faction-profiles-v0.93.md` 顶部加 v0.118 后续注记；README / development-stages / handoff / 本文件同步。
- 边界：店主库存仍为 `KenshiMerchants` 精简模板（非逐店 Wiki 库存/补货）；奴隶商店与非服务建筑不进入；每类每城 1 名店主；守卫/居民数仍本地原型；旧存档 `当前建筑` 旧名（如 赫夫特城 `酒吧`）不自动重命名，需离开后重新进入。

### v0.116 已完成（见 [docs/town-data-v0.116.md](docs/town-data-v0.116.md)）

- 验证可浏览网页：`WebFetch` 可读 kenshi.fandom.com 与 MediaWiki API；命令行 `curl` 被拦截。
- 新建 `js/kenshi-town-data.js`（`town-data-0.1`，只读资料；`index.html` 位于 `kenshi-town-taxonomy.js` 之后、`kenshi-town-profiles.js` 之前）：27 座主要城镇（与 WorldData `type===2` 集合完全一致）的英文名、派系（中英）、区域（中英）、中文简介、百科建筑/商店清单（`{ name, nameEn, count, unique? }`）与来源 URL；食人族之都/卡特龙流亡者/鱼岛建筑为空并附 `buildingsNote`；`byName`/`byEnglishName` 返回副本。
- `js/kenshi-town-profiles.js` 升 `town-profiles-0.3`：依赖 `KenshiTownData`；导出 `townReference(name)`；`resolve()` 返回 `townReference`/`townReferenceConfigured` 并写 `profile.reference`（不改 `layers`）；新增 `卡特龙流亡者`/`鱼岛`/`南部蜂巢族` 空建筑档案（本地不再显示通用酒吧/小型住宅）。
- `js/app.js`：`renderTownBuildingPanel` 的城镇视图新增 `townReferenceHtml(ctx.townReference)`，显示「百科城镇资料（Kenshi Wiki）：英文名 · 英文派系 · 区域 中文（英文）」、简介与「百科建筑与商店（资料记录，未接入本地进入）：…」/无建筑说明；不生成按钮。
- 测试：新增 `tests/town-data-test.js`（第 87 套）；`tests/hub-shack-ui-test.js` 补巴克镇百科参考区块断言；`tests/cannibals-test.js` 同步 `town-profiles-0.3`；全量 **87 套通过**。
- 文档：新建 `docs/town-data-v0.116.md`；`docs/town-faction-profiles-v0.93.md` 顶部加 v0.116 后续注记；README / development-stages / handoff / 本文件同步。
- 边界：百科建筑/商店仅资料展示（仍只有 酒吧/盗贼塔/小型住宅/小棚屋 可进入）；建筑待售、城镇覆盖/世界状态、逐城居民/守卫编制未录入；城镇动态生成未改；3 座潜在城镇（自由城/南部奴隶农场/奥克兰之盾）未纳入。

后续：

- 按用户提供的 Wiki / 世界书继续录入其他城镇/派系，先做数据档案（来源、版本、暂定/已确认状态）；不要用未提供的数值填满。
- 设计统一的城镇/派系数据读取接口，把动态生成、建筑服务、商人、覆盖状态逐步迁移；迁移过程中保留旧默认行为。
- 引入每城镇 `coverage`、实际建筑待售/世界状态与逐城居民/守卫编制；v0.118 已补 16 个服务建筑模板与编号实例，v0.122 蜂巢机器人商店已接入 Wiki 库存与 24h 刷新、蜂巢族工厂接入公共库存，其余逐店 Wiki 库存/价格/补货与奴隶商店仍未接入。
- 真实商店库存、建筑绑定、覆盖、居民小队等内容需要先有数据来源，再由服务/动态系统消费。

验收：

- 新增/修改城镇或派系档案只改数据即可改变对应 UI/规则；未配置地点仍落到通用默认。
- 档案数据与 `TownDynamics`、商人、NPC 生成至少有一条真实消费路径；禁止只加数据却让界面假装已启用。

---

## P1-2 城镇动态原型缺项

当前已有（不要重复实现）：

- 特定城镇自动生成居民/守卫/店主/酒保；每日刷新酒吧小队；特殊三城 Drifter + Bar Bounty Hunter；共享资金采购；联合城悬赏活捉/尸体支付；NPC 战斗成长。

仍未实现（来自 `docs/npc-town-dynamics-v0.82.md` 及当前代码）：

- 酒吧小队雇佣（NPC 模板说明也标注“未接入”）。
- 原版小队规模乘数、逐城精确出现概率、全城逐户模拟、所有城镇的离线模拟。
- 城镇犯罪、逮捕、押送、罚金/守卫反应（NPC 系统提示没有完整实现）。
- 完整原版小队与商队系统：NPC 商队、跨城镇商队采购、商队成员生成与旅行。
- NPC 购买生产/建造/新物品；玩家自有商铺被 NPC 购买；NPC 购买后换装/使用物品。
- 更完整的每类物品权重、城镇库存补货（Hub 酒吧 24h、盗贼塔忍者商人 12h 已有刷新，见 P1-3）、NPC 雇佣、逐帧/逐秒原版行为。
- 非 type-2 城镇的生成、城镇居民建筑绑定、覆盖状态：v0.102 已完成默认范围外显式开启、居民按建筑绑定与覆盖占位；v0.104 已接入流浪刺客野外小队。**仍缺**逐城覆盖数据、默认生成次要前哨/巢穴、其他野外小队（P0-2 余项）。
- 悬赏系统只按联合城/联合城控制城镇实现；其他悬赏体系未建模。

注意：`docs/npc-town-dynamics-v0.82.md` 的“未实现”列表中有一些是当时状态，之后 v0.83–v0.102 已补部分（v0.102 升级为 schema v2，见 P0-2）；开始前以当前代码与最新测试为准，但不应把原型当原版精确模拟。

---

## P1-3 商人 / 贸易系统缺口

已有（不要重复）：

- `KenshiMerchants`：10 类商人识别、本地确定性库存/现金、买入/卖出、数量/开币/违禁校验、`交易档案` 持久化。
- `KenshiTradeCultures`：只读价格文化/违禁提示；`KenshiVendorEconomy`：库存数量/现金/刷新间隔公式。
- Hub 黑市酒保 `refreshHubBar` 24 小时补货（仅 Hub 酒吧）。
- 普通商人拒收违禁品；识别为 shinobi 的商人可收购违禁品。
- v0.100：赃物标记（`任务与声望.赃物标记`，偷窃成功时写入）与普通商人拒收赃物（`code:'stolen'`）；识别为 shinobi/黑市的商人照收并清除标记。
- v0.100：盗贼塔内忍者商人独立商店（`KenshiThievesGuild`）：买/卖 50%、15±20% 库存、现金 3000–25000、12 小时补货、收违禁品与赃物、仅会员可交易（详见 P0-1 与 `docs/thieves-guild-v0.100.md`）。

未完成（以当前代码 + docs/merchant-trading-v0.21.md 为准）：

- 逐城镇/逐建筑的真实库存、随机补货计时；其他普通商店自动补货；普通商店的按时间刷新。
- 城镇±30% 价格波动、交易技能折扣/派系关系折扣（当前 UI 文案也写明未实现）。
- 完整原版“商人拒绝收购品类”表、奴隶交易、动物/牲畜买卖、建筑/造店经营。
- 自动生成全城 NPC、完整原版商店库存与随机浮动。
- 塔内忍者商人细节：每件库存固定 1 个、仅单件买卖按钮、未按 `shinobi gear 100% / shinobi thief guild special items 50%` 生成比例（26 件池等概率）、未接入 `KenshiMerchants` NPC 交易模态（塔内面板直接买卖）。
- 旧注释/UI 文案：`kenshi-merchants.js` 头部与 `app.js` 交易 footnote 已在 v0.100 同步更新（写明 Hub 酒吧 24h、盗贼塔 12h 补货与赃物标记）；旧文档 `docs/merchant-trading-v0.21.md` 已加 v0.100 后续注记。

---

## P2-1 战斗 / 远程 / 原版细节余项

已有（当前代码/测试包含，不要当作未实现）：

- 1v1 回合制、指定部位、武器多方招式与多段伤害、武术专属招、动物本地战斗、同伴 2v1、NPC 模板/成长/XP、护甲/穿透/爆裂/伤势等本地原型。
- 速差命中（v0.84）、护甲速度/自动负重/徒手需求力量（v0.85）、武器重量失衡与整回合跳过（v0.83）、流血/血容量/医疗（v0.81 之后）。

仍未完成（以最新代码与文档核实；`docs/combat-prototype.md` 一些历史句已过时）：

- 十字弩/远程武器：`kenshi-combat-data.js` 有 42 条十字弩参考和 4 条弩矢资料，但没有接入装备界面/远程战斗（NPC 模板也排除 Ranger/Tooth Pick 等远程原型）。
- 1v1 只结算优先目标；`rangeBonus`、`maxTargets` 仍是参考元数据，多目标/射程/范围招式不生效。
- 原版更细的战斗细节：随机逐层护甲生效、对人类/机器人/动物的武器种族增伤、护甲攻击效果词条、各招式独立倍率/动作时序、原版动作/格挡速度、某些控制/反击/多目标规则等；不要只凭旧文档断言，逐项核对当前代码。
- 动物战斗的部分近似：物种 HP/属性/通用野兽兜底；非精确原版。
- 远程/多目标/原版动作系统属于较大分支，开始前向用户确认范围与优先级，不要顺带重做已验证的战斗平衡。

---

## P2-2 UI / 数据 / 代码清理

1. **夹板按钮死代码**：`app.js` 在角色状态页的伤口行计算了 `splintBtn`，但 `woundLine` 只拼接 `bandageBtn`，所以直接“上夹板”按钮未显示。夹板可从背包装备医疗物品的 `useMedicalItem` 入口使用，`ST.ui.splintLimb` handler 也存在。需确认是：
   - 把 `splintBtn` 加入 `woundLine`（建议检查样式/测试）；或
   - 删除未使用的 `splintBtn` 计算。
   当前测试 `medical-splint-stun-test.js` 主要覆盖医疗模块，不覆盖该 UI。
2. **建筑面板内部服务**：v0.100 起 `thieves-guild` 已由 `renderThievesTowerBody` 渲染入会/床/训练/忍者商人面板；v0.104 起进入盗贼塔会生成塔内常驻 NPC 并在面板显示名单（忍者商人/整形外科医生行会仅塔内人物，不走通用交易）；v0.106 起会员在塔面板可找行会整形师免费整形/改性别/改名；v0.108 起塔面板按当前楼层渲染（楼层导航、本层设施/家具、本层驻塔人物、按层显示对应服务）；v0.110 起地点页通用人物列表按当前楼层过滤塔内人物并在人物卡显示 `楼层 / 家具`（本地原型），塔外或隔层互动被拦截；v0.112 起食人族据点（`buildings: []`）建筑面板只显示“该地点没有开放的本地建筑”与派系说明，城镇动态面板显示食人族据点成员/编制与未接入边界；其余未识别 kind（generic 等）仍只有进入与离开。
3. **旧文档/文案的过时描述**：
   - `docs/combat-prototype.md` 的“尚未部署到线上/十字弩/某些未实现项”等为历史口径；当前 v0.96+ 已上线、部分机制已加入。做相关开发时更新或加“后续版本”注记。
   - `kenshi-merchants.js` 头部“No restock”与 `app.js` 交易 footnote 已在 v0.100 改正（现写明 Hub 酒吧 24h、盗贼塔 12h、赃物标记）；若再发现类似过时文案，同步更正；
   - `README` 当前已压缩；历史细节在 `docs/development-stages.md`，不要把新增记录重新塞回 README。
4. **历史文档中的本地绝对路径/旧示例**：许多 docs 仍引用 `E:\kenshi数据\...`、`C:\Users\...` 等历史路径，仅作来源记录，不要当作当前运行依赖。
5. **状态/默认值核对**：新增字段或迁移时检查旧存档、`stat_data` 默认值、MVU 规则、导出/导入、`syncLastAssistantSnapshot` 与读档回填。

---

## P2-3 测试可移植性与维护

- 当前 92 套测试全部通过；没有统一 runner / `package.json`。
- UI 测试硬编码 JSDOM 路径 `D:/角色卡生成器/node_modules/jsdom`；换机器需要安装 JSDOM 或改成可配置路径。普通非 UI 测试只依赖 Node 内置模块与本地 js。
- 测试直接加载 `index.html` 中全部脚本，所以脚本顺序/缺失模块会影响所有 UI 测试。新增模块先更新 `index.html`，再改/加测试。
- 新测试文件应命名 `*-test.js`；README 当前写 **92 套**，新增后同步更新。
- 常见验证：修改模块后 `node --check <file>`；全量测试；必要时 `git diff --check`；文档相对链接校验（README、docs/*）。
- 不要通过删除/放宽断言来让测试变绿；测试中有很多静态源码/文案断言，更新行为时要同步更新对应断言。

---

## 需要用户拍板的设计问题（开始高风险实现前）

> 1–3 已在 v0.100 前拍板并实现（记录见 P0-1“用户拍板记录”）；4、6 已在 v0.102 拍板；A/B/C 四项（生成时机/商人接口/酒吧小队/流浪刺客概率）已在 v0.104 前拍板并实现；整形外科医生行会（行会整形师）的资料与服务规则已在 v0.106 前由用户提供并实现（记录见 P0-1 第 6–10 条与 [docs/surgeon-service-v0.106.md](docs/surgeon-service-v0.106.md)）；塔内楼层/家具绑定与楼层切换口径已在 v0.108 前拍板并实现（记录见 P0-1 第 11 条与 [docs/tower-floors-v0.108.md](docs/tower-floors-v0.108.md)），v0.110 按同一口径继续把绑定接入通用人物列表与同层互动门槛（见 [docs/tower-floor-access-v0.110.md](docs/tower-floor-access-v0.110.md)）；食人族接入范围、食人族之都改为食人族据点与四个特殊角色的处理口径已在 v0.112 前拍板并实现（记录见 P0-1 第 12 条与 [docs/cannibals-v0.112.md](docs/cannibals-v0.112.md)）；v0.114 补全的斯卡夫种族资料按最新 Wiki 页替换本地原型；27 座主要城镇的服务建筑范围、店主交易方式、按建筑生成店主与编号展开已在 v0.118 前拍板并实现（见 [docs/town-services-v0.118.md](docs/town-services-v0.118.md)）。以下保留未决项。

1. ~~忍者小偷会员状态字段~~ → 已定：独立字段 `任务与声望.帮派会员.忍者小偷`，不并入 Hub 酒吧的 `忍者商人` 声望规则。
2. ~~盗贼塔床位倍率/训练速率/上限~~ → 已定：床 ×8/×4、训练 1h/系数 0.5，明确标注本地简化；若日后拿到原版速率再替换。
3. ~~50% 规则作用范围与赃物标记定义~~ → 已定：仅塔内忍者商人 50%；赃物标记由偷窃来源自动写入（`stealFromNpc` 成功），普通商人拒收、shinobi/黑市与塔内商人照收并清标记。是否允许用户手动标记/去除赃物仍未定义。
4. ~~城镇模拟范围~~ → 已定（v0.102）：保持现状 + 分类开关，默认只生成 `major-town` + 特殊三城，次要前哨/巢穴用 `allowSubcategories`/`explicitPlaces` 显式开启，不为 261 地点批量生成。
5. 逐城镇“城镇覆盖”原始数据从哪里获取、放哪个字段、覆盖是否影响建筑/居民/酒吧小队全部？（v0.102 只落了 `覆盖: null`/`not-captured` 占位）
6. ~~是否迁移 `TownDynamics` 到 `TownProfiles`/`TownTaxonomy`~~ → 部分已定（v0.102）：已读取 `TownTaxonomy` 分类与 `TownProfiles.BUILDINGS` 名称，`isSupportedTown` 按分类判定；保留每日刷新原型。**未定**：8 座城镇的显式档案是否/如何影响生成配置（如盗贼塔城镇塔内小队）、`KenshiMerchants`/NPC 模板是否迁移。
7. 战斗远程/多目标/原版细节是否在可预见范围，还是保持 1v1 近战原型？
8. ~~P0-1 剩余：塔内/酒吧/野外 NPC 实体何时生成~~ → 已定（v0.104）：进入盗贼塔时惰性生成塔内常驻 NPC；控制派系城镇额外并存的酒吧小偷小队；野外 35%/区域/日流浪刺客。~~整形外科医生行会是否要做、参考什么规则~~ → 已定（v0.106）：按用户资料做行会整形师，结盟（入会）后塔内免费整形、改性别与改名，改造范围仅外貌与性别，本地原型不推进时间。~~塔内楼层/家具如何绑定~~ → 已定（v0.108）：本地原型固定分配 + 新增楼层切换，服务按层可用，模糊数量标本地原型；v0.110 延续为塔外/隔层不可与塔内人物互动、人物列表按层过滤。~~食人族接入范围/据点/特殊角色~~ → 已定（v0.112）：数据 + 角色/种族档案，不做野外小队；食人族之都改为食人族据点（本地原型 15 人），其他食人族地点只做数据、默认不生成；四个特殊角色按用户补齐资料生成战斗档案。**未定**：`RELATIONS` 是否消费；原版训练速率/人数概率是否需要；35% 与 3–4/2–3 人是否接受为长期本地原型；整形是否要原版耗时/对话树/贴图（资料未给）；原版楼层/楼梯脚本与逐层巡逻是否需要（资料未给）；食人族行为（攻击路人/绑架/囚笼/烹饪坑）与野外小队（食人族 6~25 人 7 区域、干瘦食人族 3 区域）是否/如何接入（资料未给概率与触发规则）；食人族之村/第一村庄是否要做成可进入据点；`食人族斯卡夫` 是否等待独立种族数据替换沿用食人族身体的本地原型。（注：斯卡夫独立种族数据已于 v0.114 补全；27 城服务建筑/店主已于 v0.118 拍板实现，见上条）
9. ~~27 座主要城镇的可进入建筑、服务与城镇动态规则~~ → 已定（v0.118）：只开放服务型建筑（酒吧、综合/武器/游侠/防具/服装/头部/靴子/机械/机器人/科技工坊/科技猎人/旅行/农场/面包房/鱼与毒品贩子/小棚屋/盗贼塔），数量按 Wiki 资料展开为编号建筑（酒吧1、酒吧2…）；商店交易沿用店主 NPC 与现有交易窗口；城镇动态按建筑类别生成店主（每类每城 1 名，绑定该类第一间建筑；守卫 2–4/居民 1–3 不变；无城镇档案地点保留旧店主对）；奴隶商店与非服务建筑仅资料。**未定**：是否要给每间分店独立店主/库存、逐店 Wiki 库存与补货；是否要把奴隶商店做成可进入（需奴隶交易规则）；旧档 `当前建筑` 旧名是否要自动重命名（目前需离开后重进）。

---

## 建议接手顺序（可直接执行）

1. **P0-1 收尾**：`Shinobi.RELATIONS` 关系数据消费、原版训练速率/上限与塔内人数概率（需资料）、原版楼层/楼梯脚本与逐层巡逻、按楼层变化的对话/战斗（需资料/规则）；行会整形师服务已完成（v0.106），塔内楼层/家具绑定与楼层切换已完成（v0.108，本地原型），同层互动门槛与人物列表已完成（v0.110，本地原型），其原版贴图/耗时/对话树/楼梯脚本为未接入边界；食人族资料/战斗档案/食人族之都据点已完成（v0.112，本地原型），食人族斯卡夫独立种族资料已补全（v0.114，部位生命在战斗生效），食人族行为（攻击/绑架/囚笼/烹饪坑）与野外小队待用户拍板规则。
2. **P0-2 余项 / P1-1**：27 座主要城镇的 Wiki 资料已于 v0.116 录入，v0.118 起已派生可进入服务建筑与店主（每类 1 名）并支持建筑内交易；剩余逐城覆盖数据（等用户资料）、逐店 Wiki 库存/价格/补货、奴隶商店、建筑待售/世界状态是否进入玩法、城镇显式档案影响更细的生成配置、NPC 模板与贸易文化读取城镇档案、其他野外小队与逐区域遭遇表。
3. **P0-3 余项（食人族）**：攻击/绑架/囚笼/烹饪坑行为（需先和用户确认触发、概率、囚笼/处决节奏等规则）、食人族与干瘦食人族野外小队生成（可用现有 35%/区域/日原型，但需用户确认）、大力士罐头人（事件）、食人族之村/第一村庄是否做可进入据点、种族速度/饥饿/天气/经验倍率与分种族断肢是否接入（v0.114 已补全斯卡夫种族数据，仍只在档案中记录）。
4. **P1-1 档案填充**：按用户给的 Wiki/世界书继续录入其他城镇/派系，先数据档案再消费路径。
5. **P1-2 / P1-3 缺项**：城镇动态原型缺项、其他普通商店补货/折扣/完整品类；不要改动已验证的交易/教程平衡。
6. **P2 清理**：夹板死代码、旧文档注记等，随时可做但不要优先于 P0/P1。
7. 每个阶段：改代码 + 更新测试 + 更新具体 doc + README 测试数 + 本地 commit/tag；只有用户明确说“上传”才推送。
