# v0.98：城镇分类与小队绑定数据模型

> **v0.102 后续**：`KenshiTownDynamics` 已迁移到 schema v2 并消费本模型：城镇记录带 `分类`/`覆盖`，居民小队按建筑拆分绑定，酒吧小队绑定城镇整体，`isSupportedTown` 改为按本模型的子分类判定（默认仍只生成 `major-town` 与特殊三城）。见 [town-binding-v0.102.md](town-binding-v0.102.md)。本文“生成/刷新逻辑未改”等句子保留 v0.98 当时口径。

## 来源与范围

用户提供了 Kenshi 中文 Wiki 的「分类:城镇」页面文本。本版先把它落成**数据模型并接入城镇档案解析**，不改动现有的城镇 NPC 生成、酒吧小队刷新、住所/建筑服务或存档结构。

## 资料中的核心概念

- **城镇（广义）**：Kenshi 中所有的遗迹、巢穴、村庄、哨站等都属于城镇；城镇包含建筑和对应的城镇居民，受到城镇覆盖的影响。
- **城镇居民**：绑定了建筑的小队；商店小队、居民小队、警卫小队、派系领袖及护卫小队等多为城镇居民。酒吧老板及护卫所在的小队绑定对应建筑，也属于城镇居民。
- **酒吧小队／漫游小队**：未绑定建筑、在城镇各处（主要是酒吧）漫游的小队；绑定城镇整体，随城镇刷新而刷新，不会因为区域不再加载而消失。
- **野外小队**：与酒吧小队不同；酒吧小队绑定城镇整体，野外小队不属于城镇漫游小队。
- **城镇覆盖**：每个城镇的覆盖状态可在该城镇页面找到。
- **子分类**：巢穴、次要前哨、主要城镇。

## 新增模块：`js/kenshi-town-taxonomy.js`

全局对象 `window.KenshiTownTaxonomy`（Node 下可直接 `require`），依赖 `KenshiWorldData`，只读，不修改世界数据或存档。

### 数据字段

- `TOWN_DEFINITION`：广义城镇定义、包含的地点类别、居民小队/酒吧小队/城镇覆盖的原始说明、子分类名称。
- `TOWN_SUBCATEGORIES`：三个子分类：
  - `major-town`：主要城镇
  - `minor-outpost`：次要前哨
  - `nest`：巢穴
- `PROVISIONAL_TYPE_SUBCATEGORY`：本地暂定的地图类型映射：
  - `place.type === 2` → 主要城镇；
  - `place.type === 0` → 巢穴；
  - 其他当前已知地图类型（1、3、4、5、6、7、9）→ 次要前哨。
- `SQUAD_TYPES`：
  - `resident` 城镇居民：`bindingType: 'building'`、`buildingBound: true`、`roaming: false`；示例包含商店小队、居民小队、警卫小队、派系领袖及护卫小队、酒吧老板及护卫；备注明确酒吧老板及护卫属于城镇居民。
  - `bar` 酒吧小队（漫游小队）：`bindingType: 'town'`、`buildingBound: false`、`townBound: true`、`roaming: true`、`refreshWithTown: true`、`persistsWhenRegionUnloaded: true`；备注说明绑定城镇整体、随城镇刷新、不因区域卸载消失。
  - `wild` 野外小队：`bindingType: 'wilderness'`、`buildingBound: false`、`townBound: false`；仅记录它与城镇漫游小队的区别。
- `COVERAGE_MODEL`：城镇覆盖的结构说明：
  - `perTown: true`；
  - `dataStatus: 'not-captured'`；
  - 影响对象记录为建筑与城镇居民；
  - 不伪造各城镇具体覆盖值。

### 辅助函数

- `classify(place)`：按地图类型返回广义城镇分类结果；未知类型返回 `null`。
  - 结果包含 `town: true`、`categoryLabel: '城镇'`、子分类、地图类别、`provisional: true`、`classificationSource`、覆盖结构、地点 id/名称。
- `withTaxonomy(place)`：复制地点并附加 `taxonomy`。
- `allPlaces()`：为当前世界地图快照全部地点附加分类（当前 261 个地点）。
- `countBySubcategory()`：统计当前地图快照的各子分类数量。
- `subcategory(id)`：取得子分类定义。

## 当前快照统计与暂定性质

- 当前地图快照共 261 个地点：
  - 主要城镇 27 个；
  - 次要前哨 234 个；
  - 巢穴 0 个。
- 所有地点按本资料定义都标记为 `town: true`。
- **地图类别到 Wiki 子分类的映射是本地暂定规则**：资料只给出了子分类名称与“所有地点都属于城镇”，并未逐地点给出地图类型对应表。因此每个分类结果都带 `provisional: true` 和 `classificationSource: 'local map-type heuristic; per-town wiki classification not captured yet'`。
- 世界地图自身的 `category`（遗迹、村庄、兴趣点等）保留在结果的 `mapCategory` 中，不被覆盖。

## 与城镇档案的接入

- `index.html` 在 `KenshiTownProfiles` 之前加载 `kenshi-town-taxonomy.js`。
- `KenshiTownProfiles` 新增 `KenshiTownTaxonomy` 依赖；`resolve()` 返回值新增：
  - `settlement`：该地点的广义城镇分类结果；只匹配到区域、没有具体地点时为 `null`。
- 城镇档案解析到的 `settlement.town` 对所有当前已知地点为 `true`。
- 建筑列表、服务、派系/城镇覆盖、酒吧床位、建筑面板、HubServices 均未因本版改变。

## 与现有城镇动态的边界

`KenshiTownDynamics` 当前仍是既有的本地原型实现：

- 常驻居民/守卫作为不随机刷新的本地小队；
- 特定城镇生成每日刷新的酒吧小队；
- 仍未按“建筑绑定小队/城镇居民小队”的粒度建模，也未实现每个城镇的覆盖状态、酒吧小队在区域卸载后的持久化规则、逐城镇小队权重等。

本版只提供可复用的分类与小队类型数据，不把这些未接入机制伪装成已实现。

## 验证

- 新增 `tests/town-taxonomy-test.js`：
  - 广义城镇定义、三个子分类、暂定地图类型映射、全部地点均归为城镇及当前统计；
  - 城镇居民绑定建筑且酒吧老板不属于漫游小队；酒吧小队绑定城镇、随城镇刷新、区域卸载不消失；野外小队不绑定城镇；
  - 城镇覆盖为未采集状态，不伪造具体值；
  - `TownProfiles.resolve` 正常暴露 `settlement`，区域单独匹配时为 `null`；
  - 返回的分类对象为副本，修改不会污染模块数据。
- 更新 `tests/town-profiles-test.js`：枢纽城带 `major-town` 分类并暴露覆盖结构，区域单独匹配无 settlement。
- 全量 **77 套测试全部通过**。
- 未上传；本版只新增数据模型与档案解析字段，不改变 NPC 生成、刷新或游戏规则。
