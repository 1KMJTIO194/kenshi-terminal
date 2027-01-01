# 仅资料地点不再开放通用建筑（v0.124）

> 应用版本：**v0.124**（`town-profiles-0.6`）
> 交接文档：**v0.125**
> 编写日期：2027-01-01
> 关联：[城镇档案框架](town-faction-profiles-v0.93.md)、[27 座主要城镇服务建筑与店主](town-services-v0.118.md)、[蜂巢族之村](hive-village-v0.122.md)

## 1. 背景

用户反馈：在「隐匿森林 - 侦查岗」（浪忍团 Scout Post，`type=9` / `category=poi`）的位置页出现：

- 当前城市建筑面板：`进入酒吧`、`进入小型住宅`；
- 备注「当前城镇与派系尚未配置专属建筑资料，使用通用建筑与服务。」

排查结果：

- 侦查岗没有城镇档案（`TOWNS`），浪忍团也没有派系档案（`FACTIONS`），`KenshiTownProfiles.resolve()` 落到 `DEFAULT_PROFILE`（`buildings: ['bar','small-residence']`）；
- 位置页只要 `findPlaceForLocation` 匹配到任意 `WorldData` 地点就渲染建筑面板，所以 225 个无档案地点（废墟、古代实验室、POI、次要聚落等）都会显示这两个通用建筑按钮；
- `KenshiTownDynamics.isSupportedTown(侦查岗)` 为 `false`，`syncCurrentTown` 返回 `not-supported-town`，不会生成酒保、守卫或居民；
- 但 `KenshiHubServices.enter` 会放行，`rentBed` 只检查当前建筑是否为酒吧（`currentBuilding` 在 `ctx.buildings` 中查得 `bar`），因此可在没有店主的侦查岗酒吧里按默认床位租「露营床 25 开币/天」。

结论：这是 v0.102 默认层的遗留——默认通用建筑被套用到所有地点，没有区分「受支持 / 有档案的城镇」与「仅资料 POI」。

## 2. 用户拍板（2027-01-01）

按推荐方案修改：**通用默认建筑只对真正受支持或有档案的城镇生效**；纯资料 POI / 废墟不再显示或进入通用酒吧与小型住宅。

补充：**「叛军基地」只有一个酒吧**。

## 3. 规则（v0.124）

`KenshiTownProfiles.resolve()` 的解析结果现在分三类：

| 情况 | `buildings` | 备注 |
| --- | --- | --- |
| 地点/派系档案自带 `buildings`（27 城、枢纽城、蜂巢族之村、食人族、旧机器、三座敌对废墟等） | 按档案（数组替换默认） | 档案自身 `notes` |
| 匹配到地点、无档案建筑，但在地点通用白名单 `GENERIC_FALLBACK_PLACES` 中 | `叛军基地`: `['bar']`；`中继站`: `['bar','small-residence']` | 默认通用说明 |
| 匹配到地点、既无档案建筑也不在白名单（如侦查岗、古代实验室、各类营地） | `[]` | `该地点暂无本地建筑资料，不开放通用酒吧/商店/小型住宅（仅资料记录）。` |
| 位置无法匹配任何地点（仅区域文本） | 保留旧解析默认 `['bar','small-residence']` | UI 不渲染建筑面板，仅兼容旧调用与测试 |

`layers` 对第三类改为 `[{ type: 'data-only', id: 'data-only', label: '仅资料（无本地建筑）' }]`；`GENERIC_FALLBACK_PLACES` 随模块导出。

因为 `KenshiHubServices.enter` / `rentBed` / `sleepShackBed` 都通过 `currentBuilding(ctx, ...)` 在 `ctx.buildings` 中查找当前建筑：

- 侦查岗等仅资料地点：`enter('酒吧')` / `enter('小型住宅')` 返回 `reason: 'location'`（「当前城镇未开放该建筑的本地交互」）；
- 旧档若仍停在 `场景状态.当前建筑 = '酒吧'`，`rentBed` / `sleepOneHour` 找不到当前建筑，返回 `reason: 'not-bar'`（「要先进入提供床位的建筑才能租床」），不会再扣钱或让无店主酒吧可租床；
- 位置页建筑面板显示「该地点没有开放的本地建筑。」+ 仅资料备注，不再出现进入按钮。

## 4. 受影响范围

世界地图 261 个地点按解析结果重新统计：

- 36 个地点名在 `TOWNS` 中（27 座主要城镇 + 8 座蜂巢族之村 + 枢纽城）；
- 10 个地点所在派系有派系建筑档案：食人族 7 个（`buildings: []`）、西部蜂巢族 3 个（沿用蜂巢族商店 / 机器人商店 / 蜂巢族工厂）；
- 5 个受本地生成支持并保留通用建筑：`叛军基地`（仅酒吧）与 4 处 `中继站`（酒吧 + 小型住宅）；
- **210 个地点改为仅资料**：type 4 废墟/实验室 109、type 9 POI 34（含 2 处侦查岗）、type 3 聚落 30、type 1 地点 19、type 6 9 个、type 5 8 个、type 7 1 个。

未改动：

- 27 座主要城镇的 Wiki 派生服务建筑与店主绑定；
- 枢纽城（酒吧 / 盗贼塔 / 小棚屋）、边缘镇（含 1 间小棚屋）、漂泊终地（小棚屋1–4）；
- 蜂巢族之村三建筑（蜂巢族商店 / 机器人商店 / 蜂巢族工厂）；远部蜂巢族之村沿用西部蜂巢族派系建筑；
- 食人族之都、卡特龙流亡者、鱼岛、南部蜂巢族等空建筑档案；
- 城镇动态的驻留编制：`叛军基地` 仍按旧规则生成 1 酒保 + 1 杂货店主 + 守卫 2–4 + 居民 1–3 与每日酒吧小队（`isSupportedTown` 与 `generateBaseTown` 未改；店铺建筑列表只有酒吧，杂货店仍是不可进入的逻辑建筑 `general-store`）。

## 5. 改动文件

| 文件 | 改动 |
| --- | --- |
| `js/kenshi-town-profiles.js` | 升 `town-profiles-0.6`；新增并导出 `GENERIC_FALLBACK_PLACES`；`resolve()` 对无档案建筑地点按白名单/仅资料处理 |
| `tests/town-profiles-test.js` | 版本号同步；新增第 10 节：侦查岗 / 古代实验室无建筑、不可进入与租床、仅资料层；叛军基地仅酒吧；中继站保留默认；区域未匹配回退；27 城/蜂巢未受影响 |
| `tests/town-services-ui-test.js` | 新增第 3 节：侦查岗面板无进入按钮并显示仅资料说明，拒绝进入酒吧；叛军基地只渲染「进入酒吧」 |
| `tests/cannibals-test.js`、`tests/hive-village-test.js`、`tests/town-data-test.js`、`tests/town-services-test.js` | `town-profiles-0.6` 版本断言同步 |

未改 `js/app.js`（面板空状态由 `profile.notes` 驱动）、未改 `js/kenshi-hub-services.js`（`currentBuilding` 已按 `ctx.buildings` 校验）、未改 `js/kenshi-town-dynamics.js`。

## 6. 验证与边界

- 全量测试：**91 套全部通过**（无新增测试文件；断言补入既有测试，README 测试数保持 91）。
- 本地原型/边界：
  - `叛军基地` 建筑列表按用户要求只保留酒吧；其城镇动态仍是旧的 1 酒保 + 1 杂货店主 + 守卫 2–4 + 居民 1–3（杂货店主绑定不可进入的逻辑建筑 `general-store`），如需只保留酒保需另行调整。
  - 仅资料地点没有室内场景、NPC 或可交互内容；若以后给侦查岗补浪忍团/哨所专属档案，可在 `TOWNS` 或 `FACTIONS`（浪忍团）里声明 `buildings` 后自动恢复开放。
  - 位置文本只匹配到区域、未匹配到具体地点时仍保留解析默认（仅兼容旧调用，界面不会渲染建筑面板）。
