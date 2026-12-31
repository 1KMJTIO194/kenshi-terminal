# v0.102：城镇动态 schema v2 —— 城镇居民绑定建筑 / 酒吧小队绑定城镇

> **v0.104 后续**：P0-1 剩余 A/B/C 已在本 schema 上接入——塔内常驻 NPC 用 `building`/`thieves-tower`；控制派系城镇额外并存的「忍者小偷酒吧小队」用 `town` 绑定；野外流浪刺客用 `wilderness` 绑定（`城镇动态.野外[regionId]` 记录每日 35% 判定）。详见 [thieves-npcs-v0.104.md](thieves-npcs-v0.104.md)。本文“A/B/C 留到下一轮/野外小队尚未生成”等句子保留 v0.102 当时口径。
>
> **v0.112 后续**：`KenshiTownDynamics` 升 `town-dynamics-0.6`：食人族控制地点改用食人族据点生成（不生成通用酒保/杂货店/守卫/居民/酒馆小队，食人族之都按本地原型编制生成食人族大巫×1、食人族领袖×4、食人族×6、干瘦食人族×4；其他食人族地点仅 `explicitPlaces` 显式开启时生成），`summary` 新增 `isCannibalPlace` / `cannibalStronghold`，见 [cannibals-v0.112.md](cannibals-v0.112.md)。
>
> 应用版本：v0.102
> 关联资料：[town-taxonomy-model-v0.98.md](town-taxonomy-model-v0.98.md)、[npc-town-dynamics-v0.82.md](npc-town-dynamics-v0.82.md)、[town-faction-profiles-v0.93.md](town-faction-profiles-v0.93.md)、[thieves-guild-v0.100.md](thieves-guild-v0.100.md)

## 背景与拍板

v0.98 只建立了 `KenshiTownTaxonomy` 数据模型（城镇分类、城镇居民小队/酒吧小队/野外小队定义、覆盖占位），`KenshiTownDynamics` 一直是 v0.82 旧原型：守卫与居民混在一支 `town:<id>:static` 小队，酒保/杂货店主只有关系没有小队记录，不读取分类与档案。本轮开工前用户确认：

1. **本轮范围**：只做 P0-2 的 schema、绑定与迁移；A/B/C（塔内/酒吧/野外 NPC 实体）留到下一轮，届时直接使用这里的绑定字段。
2. **生成范围**：保持现状 + 分类开关。默认只为 `major-town`（`place.type === 2` 的暂定分类）与显式地点（枢纽城、叛军基地、中继站）自动生成；`minor-outpost` / `nest` 仅在 `options.allowSubcategories` 或 `options.explicitPlaces` 显式开启时生成，不批量铺开 261 个地点。
3. **刷新语义**：保留“每个游戏日刷新一次酒吧小队”的本地原型，只新增绑定字段（`绑定类型: town`、`随城镇刷新: true`、`区域卸载保留: true`）。
4. **居民绑定**：按建筑拆成独立小队——酒保→酒吧、杂货店主→杂货店（逻辑建筑）、警卫→城镇守备（逻辑建筑）、居民→小型住宅；旧档按现有成员重新归档，不重新随机生成。

## 模块与依赖

`js/kenshi-town-dynamics.js`（`window.KenshiTownDynamics`，`VERSION = 'town-dynamics-0.2'`，`SCHEMA_VERSION = 2`）新增只读依赖 `KenshiTownTaxonomy`、`KenshiTownProfiles`。脚本加载顺序不变：`town-taxonomy` → `town-profiles` → … → `town-dynamics`（`index.html` 未调整）。

新增导出：`SCHEMA_VERSION`、`GENERATION_POLICY`、`LOGICAL_BUILDINGS`、`RESIDENT_SQUAD_RULES`、`classificationOf(place)`；`isSupportedTown / syncCurrentTown / runNpcShopping / summary` 增加可选 `options` 参数。`VERSION`、`SPECIAL_BAR_TOWNS`、`SHOPPER_RULES` 等旧导出保留。

## 状态结构（`state.城镇动态`，版本 2）

### 城镇记录 `城镇[placeId]` 新增字段

- `分类`：`{ 子分类: 'major-town' | 'minor-outpost' | 'nest', 标签, 暂定: true, 来源: 'KenshiTownTaxonomy', 分类说明 }`，来自 `Taxonomy.classify(place)`（地图类型到 Wiki 子分类是本地暂定映射）。
- `覆盖: null`、`覆盖状态: 'not-captured'`：逐城镇覆盖值未采集，不伪造。
- `模型版本: 2`。
- `常驻小队`：从单支 `town:<id>:static` 改为四支建筑绑定小队的 id 列表：
  - `merchant:<placeId>:bartender`（酒保小队）
  - `merchant:<placeId>:general`（杂货店小队）
  - `guard:<placeId>:static`（警卫小队）
  - `resident:<placeId>:static`（居民小队）

### 小队记录 `小队[squadId]` 绑定字段

| 字段 | 城镇居民小队（酒保/杂货店/警卫/居民） | 酒吧小队 |
| --- | --- | --- |
| `绑定类型` | `building` | `town` |
| `绑定对象` | `bar` / `general-store` / `town-guard` / `small-residence` | 城镇 `place.id` |
| `绑定对象名称` | 酒吧 / 杂货店 / 城镇守备 / 小型住宅（酒吧与小型住宅取 `TownProfiles.BUILDINGS` 的名称） | 城镇名 |
| `绑定建筑` | 建筑注册表 id：`bar` 或 `small-residence`；逻辑建筑为 `null` | `null` |
| `漫游` | `false` | `true` |
| `随城镇刷新` | `false` | `true` |
| `区域卸载保留` | `true` | `true` |
| `刷新语义` | — | `'每日刷新原型'` |

- `LOGICAL_BUILDINGS`：`general-store`（杂货店）、`town-guard`（城镇守备）是本地原型逻辑建筑，`TownProfiles.BUILDINGS` 尚未建模、不能进入或交互；标注为“逻辑建筑”而不是假装已建模。
- 酒保/杂货店/警卫小队 `资金 = 0`、`初始资金 = 0`；居民小队持有居民共享资金（初始资金为居民预算之和，只减不增，与 v0.82 一致）。`simulateShopping` 现在只处理 `种类` 为 `bar` / `resident`（兼容旧 `town`）的小队，不再从混合小队扣款。
- 新生成的小队 `种类`：`merchant`（酒保/杂货店）、`guard`、`resident`、`bar`；v1 的 `town` 不再由生成器产生。
- 小队名称：`<城镇名>酒保小队`、`<城镇名>杂货店小队`、`<城镇名>警卫小队`、`<城镇名>居民小队`；酒吧小队名称与规则不变（特殊三城为“漂流者酒吧小队”，其余为“<城镇名>酒馆客人”）。
- 小队成员与资金/采购逻辑保持原样：酒保/杂货店主/警卫不采购，居民与酒吧成员按 `SHOPPER_RULES` 采购。

### 关系记录 `人际关系[*].本地生成` 新增字段

- `绑定类型`、`绑定对象`、`绑定对象名称`；`小队` 指向所属小队 id（居民类为四支建筑绑定小队之一，酒吧成员为当日酒吧小队 id）。
- 保留 v1 字段：`编号`、`城镇`、`城镇名`、`小队`、`种类`、`角色`、`周期`、`可刷新`。其中 `种类` 对原混合小队成员由 `town` 改为 `guard` / `resident`。

## 生成规则与分类开关

- `GENERATION_POLICY = { autoSubcategories: ['major-town'], explicitPlaces: ['枢纽城', '叛军基地', '中继站'], allowExtraSubcategories: [], note }`。
- `isSupportedTown(place, options)`：显式地点命中即支持；否则按 `Taxonomy.classify(place).subcategory.id` 是否在允许子分类中判定（`Taxonomy` 不可用时退回 `place.type === 2`）。
- `options.allowSubcategories`：追加允许自动生成的子分类（例如 `['minor-outpost']` 或 `['nest']`）。
- `options.explicitPlaces`：追加显式地点名（用于单个次要前哨/巢穴）。
- `syncCurrentTown / runNpcShopping / summary / bootstrap` 透传 `options`；`summary(state, options)` 在未传选项时对次要前哨仍返回 `ok:false, supported:false`。
- 默认结果与 v0.82 一致：27 个 `place.type === 2` 城镇 + 特殊三城；特殊三城保留旧规则（枢纽城/叛军基地酒保与守卫为忍者商人派系、酒吧小队为漂流者 + 酒吧赏金猎人 3–4 人）。

## 旧存档迁移（v1 → v2）

`ensureDynamic(state)` 在克隆后的状态上自动迁移，不原地改输入：

1. 城镇记录补 `分类`（按 `place.id` 从 `WorldData.PLACES` 取地点再 `Taxonomy.classify`）、`覆盖: null`、`覆盖状态: 'not-captured'`、`模型版本: 2`。
2. 旧 `bar` 小队补绑定字段（`town` 绑定、`刷新语义: '每日刷新原型'`）。
3. 旧混合 `town:<id>:static` 小队按成员 `角色` 拆成酒保/杂货店/警卫/居民小队：只改关系的 `本地生成.小队 / 种类 / 绑定*`，**不新增或删除 NPC**；居民小队继承旧小队的剩余 `资金`、`初始资金`、`上次购物周期`、`购物次数`、`购物记录`（`迁移来源: 旧小队 id`）；酒保/杂货店/警卫小队资金 0。若旧混合小队中含无法归类的角色，则旧小队保留并写 `迁移备注`，不丢成员。
4. 旧酒保/杂货店主关系原本指向没有小队记录的 `merchant:<id>:bartender` / `merchant:<id>:general`：迁移时补建对应小队记录（`迁移来源: 'v1-relation'`），并加入城镇 `常驻小队`。
5. 所有 `本地生成` 关系补齐 `绑定类型/绑定对象/绑定对象名称`；旧关系所属小队已不存在时（例如跨日刷新后被保留的酒吧旧成员）按 `种类: 'bar'` 回填城镇绑定。
6. 迁移幂等：同一状态第二次 `syncCurrentTown` 不再改动；`最近事件` 不因迁移新增条目。

## UI（`app.js renderTownDynamicsPanel`）

- 新增一行：`城镇分类：<标签>（按地图类型暂定映射） · 城镇覆盖：未采集（当前世界快照与城镇档案未收录逐城覆盖值）。`
- 酒馆小队行显示 `（绑定城镇整体：<城镇名> · 每日刷新原型）`。
- 新增一行：`城镇居民小队（绑定建筑）：<城镇名>酒保小队 → 酒吧：姓名（酒保）；<城镇名>杂货店小队 → 杂货店（逻辑建筑）：…；<城镇名>警卫小队 → 城镇守备（逻辑建筑）：…；<城镇名>居民小队 → 小型住宅：…`。
- footer 说明生成范围、居民绑定、逻辑建筑不可进入、酒吧小队每日刷新原型、覆盖数据未采集。
- 原有面板文本（`本地城镇动态 · 自动生成`、`漂流者酒吧小队`、`酒吧赏金猎人`、`推进本地酒馆动态`、`本地生成`、`联合城悬赏`、`移交 … +N 开币` 等）保留，既有 UI 测试语义不变。

## 测试

- 新增 `tests/town-binding-test.js`：常量与策略；分类开关（27 个主要城镇默认支持、234 个次要前哨 + 巢穴默认不生成、`allowSubcategories` / `explicitPlaces` 开启后才生成、`summary` 需同样传选项）；枢纽城四支建筑绑定小队与关系字段；酒馆小队城镇绑定；跨日刷新后新酒吧小队仍带绑定、四支居民小队保留；居民小队采购与资金递减；v1 → v2 迁移（不新增 NPC、名称不变、居民资金/购物记录继承、旧混合小队删除、旧酒保/杂货店小队补建、绑定字段补全、幂等）；含未识别角色的旧小队保留并写 `迁移备注`。
- 新增 `tests/town-binding-ui-test.js`：JSDOM 新游戏 → 所在地面板显示分类/覆盖/四支绑定小队/酒馆小队城镇绑定 → 手动刷新后仍在 → 切到恒城后同样生成并显示，无运行时错误。
- 更新 `tests/town-dynamics-test.js`、`tests/town-dynamics-ui-test.js`：`VERSION` 断言改 `town-dynamics-0.2`、`城镇动态.版本` 断言由 1 改 2（其余行为断言全部保持）。
- 全量：**81 套全部通过**。

## 仍未完成（P0-2 余项与后续）

- **城镇覆盖**：只存 `null` / `not-captured` 占位，逐城覆盖数据未采集，也不影响建筑/居民。
- **次要前哨/巢穴**：默认不生成；需要逐地点资料或显式开启。
- **逻辑建筑**：杂货店、城镇守备未进入 `TownProfiles.BUILDINGS`，不能进入或交互。
- **刷新语义**：酒吧小队仍是每日刷新本地原型，不是原版“城镇整体刷新”语义；`区域卸载保留` 在本地只是“离开城镇不移除已生成小队”（所有生成小队都持久化在存档中）。
- **野外小队**：`SQUAD_TYPES.wild`（`bindingType: 'wilderness'`）仍是 Taxonomy 数据，TownDynamics 尚未生成野外小队。
- **P0-1 剩余 NPC（A/B/C）**：可直接使用本 schema 接入——塔内 NPC 用 `绑定类型: 'building'`、`绑定对象/绑定建筑: 'thieves-tower'`（名称“盗贼塔”）；酒吧小偷/小偷销赃犯/忍者用 `绑定类型: 'town'` 的小队；流浪刺客用 `绑定类型: 'wilderness'`、`绑定对象: 区域`。
- 原版小队规模乘数、逐城精确概率、全城逐户模拟、犯罪/押送仍未接入。
