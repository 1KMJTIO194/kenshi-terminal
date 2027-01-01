# v0.120：食人族之都（Cannibal Capital）——食人族大巫的小屋与俘虏日记只读资料

> 应用版本：v0.120（`cannibals-data-0.3` / `town-dynamics-0.8` / 世界书 `user-detailed-v23-cannibal-capital-hut`）
> 资料来源：用户 2027-01-01 提供的食人族之都（Cannibal Capital）Wiki 页面段落：
>
> 食人族之都（英文：Cannibal Capital）是一座被食人族控制的城镇，食人族大巫居住于此。
> 这里有许多食人族和干瘦食人族。此外，这里有至少四个食人族领袖，其中两个会护卫食人族大巫。
> 玩家可以在食人族大巫的小屋内找到俘虏日记。
>
> 关联文档：[cannibals-v0.112.md](cannibals-v0.112.md)、[cannibal-skav-race-v0.114.md](cannibal-skav-race-v0.114.md)、[town-data-v0.116.md](town-data-v0.116.md)

## 1. 本轮新增与既有口径

| 页面事实 | 本轮处理 |
| --- | --- |
| 食人族控制的城镇，食人族大巫居住于此 | v0.112 已记录（`TOWNS` 食人族之都、`cannibal_grand_wizard` 位置/生成地点、城镇动态据点头目固定名） |
| 许多食人族和干瘦食人族 | v0.112 已记录（据本地原型编制生成 食人族×6、干瘦食人族×4） |
| 至少四个食人族领袖，其中两个护卫食人族大巫 | v0.112 已记录（本地原型取 4 名领袖；资料未给具体护卫绑定，未额外指定哪两名护卫） |
| 玩家可以在食人族大巫的小屋内找到俘虏日记 | **v0.120 新增**：只读资料记录小屋地点与物品线索，不开放进入、不生成物品或拾取/日志界面 |

本轮未收到“俘虏日记”的英文名、数量、文本内容、可读效果或小屋数量/外观资料，因此不编造这些字段，也不新增可进入建筑或物品系统。

## 2. 数据变更

### `js/kenshi-cannibals.js`（`cannibals-data-0.3`）

- `CAPITAL_LANDMARKS`：1 项 —— `{ id:'grand_wizard_hut', name:'食人族大巫的小屋', place:'食人族之都', kind:'hut', items:['俘虏日记'], enterable:false, note }`。
- `SPECIAL_ITEMS['俘虏日记']`：记录 `place:'食人族之都'`、`landmark:'食人族大巫的小屋'`，并注明资料未给数量、内容、可读文本或拾取规则。
- `capitalLandmarks(placeName)`：只读辅助，返回该地点的资料地点副本；未知地点返回 `[]`。
- `TOWNS` 食人族之都项：新增 `landmarks:['食人族大巫的小屋']`，`note` 补入“食人族大巫居住于此…其中两个护卫…玩家可以在食人族大巫的小屋内找到俘虏日记（小屋与俘虏日记仅作资料记录）”。
- `ROLES.cannibal_grand_wizard`：`locationNote` 与 `notes` 追加俘虏日记线索（只记录位置）。
- `factionProfile().notes`：补充“食人族大巫的小屋与俘虏日记仅作资料记录（不开放为可进入建筑或拾取物品）”。

### `js/kenshi-town-data.js`（仍 `town-data-0.1`）

- 食人族之都 `description` 补入“至少四名食人族领袖（其中两名护卫食人族大巫）”与“玩家可以在食人族大巫的小屋内找到俘虏日记”。
- `buildingsNote` 说明小屋/俘虏日记线索仅资料记录，不开放为可进入建筑或拾取物品；`buildings` 仍为空。

### `js/kenshi-town-dynamics.js`（`town-dynamics-0.8`）

- `summary().cannibalStronghold.landmarks` 透传 `KenshiCannibals.capitalLandmarks(place.name.zh)`，供面板显示；不生成新 NPC、建筑、小队或物品。

### `js/app.js`

- 食人族据点动态面板在驻留成员名单后新增一行：“百科资料地点：食人族大巫的小屋（可找到：俘虏日记）。仅作资料记录，不开放为可进入建筑，也未接入物品拾取或日志系统。”

### 世界书（`user-detailed-v23-cannibal-capital-hut`，总长 178140）

- `食人族平原`（id 1087）食人族之都段追加“玩家可以在食人族大巫的小屋内找到俘虏日记。”，并追加“本地程序接入（v0.120）”边界说明。
- 版本由 `user-detailed-v22-major-town-services` 升为 `user-detailed-v23-cannibal-capital-hut`；`js/kenshi-npc-templates.js` 两处来源版本同步。

## 3. 明确边界（未接入）

- 不开放“食人族大巫的小屋”为可进入建筑，无室内场景、无进入按钮、无建筑面板。
- 不生成“俘虏日记”物品，无拾取、物品栏、阅读/日志界面、任务或奖励。
- 不指定四名食人族领袖中哪两名护卫大巫（资料只说“其中两个”，本地原型未额外绑定）。
- 不新增食人族行为（攻击/绑架/囚笼/烹饪坑）、野外小队、大力士罐头人事件或次要地点自动生成。

## 4. 测试

- `tests/cannibals-test.js`：`cannibals-data-0.3`、食人族之都 `landmarks`/note、`CAPITAL_LANDMARKS`（`enterable:false`）、`SPECIAL_ITEMS['俘虏日记']`、`capitalLandmarks` 查询与未知地点回退、大巫角色说明、`summary.cannibalStronghold.landmarks` 透传；`town-dynamics-0.8`。
- `tests/cannibals-ui-test.js`：真实 DOM 面板显示“百科资料地点：食人族大巫的小屋（可找到：俘虏日记）”与“仅作资料记录，不开放为可进入建筑，也未接入物品拾取或日志系统”，且仍无“进入…”按钮。
- `tests/lookup-lore-test.js` / `tests/npc-opening-expansion-test.js`：世界书版本、总长 178140 与 `食人族平原` 新增文案断言。
- 全量 **89 套**通过（未新增测试文件）。
