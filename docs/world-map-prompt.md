# 阶段 3A：世界数据、所在地页面、交互地图与场景 Prompt

> 实现分支：`feature/world-map-xp`（本地，未上传）。
> 状态：世界数据快照、页面拆分、SVG 交互地图、场景包 Prompt 与紧凑状态已落地；技能 schema/XP 引擎为下一步。

## 1. 页面拆分

| 页面 | 导航 | 内容 |
|---|---|---|
| **所在地** | `data-view="location"` → `#view-location` / `#locationContent` | 原「当前位置 + NPC」内容迁到这里；展示当前 MVU `角色信息.位置`、实时天气时间、当前位置 NPC 卡（交谈 / 观察 / 询问去向，点击后只把行动填入剧情输入框并切回剧情页）、以及从在线地图快照获得的区域简介/派系/常见生物/邻近地点 |
| **世界地图** | `data-view="map"` → `#view-map` / `#mapContent` | 全新的可交互 SVG 地图，由 `KenshiAtlas` 渲染；不再只放当前位置 NPC 列表 |

地图页点击「前往」或所在地页点击邻近地点不会直接瞬移，只会调用 `ST.ui.fillAction` 把行动文本填到剧情输入框；位置变化仍由剧情/MVU 更新。

## 2. 在线地图数据快照

- 来源：[RockChinQ/kenshi-map](https://github.com/RockChinQ/kenshi-map)，固定 commit `8c6eedb6955dca665a1063ba53b6e991823db58c`（游戏版本标注 `1.0.65`，生成日期 `2026-11-10`）。
- 代码许可 MIT；该项目 NOTICE 明确：游戏名称、翻译、地点/区域/角色/武器名称与位置是从游戏提取的游戏内容，© Lo-Fi Games，仅用于非商业粉丝地图。本次仅复制其 `places.json` / `regions.json` 的数据并保留来源/许可说明；未复制游戏地图瓦片、图标、阵营图片。
- 本地生成文件：`js/kenshi-world-data.js`（约 186KB，含 261 个地点的坐标/中英文名/类型/所属派系/区域/简介 与 70 个区域的 polygon/颜色/派系/动物/简介）。
- 原始快照里 type→类别映射来自其 `src/categories.ts`：城镇(2)27 个、村庄(3)47、前哨/军营/监狱(1,6,7)33、奴隶营(5)8、遗迹(4)111、兴趣点(9)35（合计261）。
- 已知限制：版本标注比装备 Wiki (1.0.68) 旧；7 个地点无 regionId；同名地点有重复；无道路/地形可行走图；直线方向/距离不等于实际旅行路线。使用前需保留 attribution/NOTICE。

### `KenshiWorldData` 查询 API

`getPlace(id)`, `getRegion(id)`, `categoryOfType(type)`, `search(q,limit)`, `placesInRegion(id)`, `regionFactions(id)`, `findPlaceForLocation(text)`, `nearbyPlaces(ref,{limit,maxDistance})`, `directionOf(dx,dz)`, `sceneFacts(text)`。

- `findPlaceForLocation` 兼容旧存档自由位置字符串：支持中文/英文包含匹配、区域别名（恒→恒城、虚荣→虚荣谷）、地点别名（驿站→中继站）、按所属区域消除同名歧义。现有 11 个不同开局位置中 10 个可解析为 place+region，唯一「边境之地 - 荒野」为 region-only，均不会误报未知。
- `sceneFacts` 返回当前 region/place、区域派系、常见生物、按欧氏距离排序的邻近地点（直线方向/距离）。截图中枢纽城的例子：最近地点「叛军基地」北 3977 地图单位，仅供方位参考。

## 3. 交互地图 `KenshiAtlas`（纯 vanilla SVG）

文件：`js/kenshi-atlas.js`。
- 绘制 70 个 region polygons（来自在线数据 `polygons` 的四层环形坐标，使用 `fill-rule=evenodd`，只读 SVG `<path>`），以及 261 个地点 marker（按类别着色，城镇带标签；筛选分类后只显示对应 marker）。
- 初始以 MVU `角色信息.位置` 解析出的位置为中心并选中（当前位置有高亮标记）；当前地点无法解析时回退中心。
- 拖动平移（pointer events），滚轮/按钮缩放（0.75~7×，缩放时重新计算 marker 半径和标签字号避免过小/过大）。
- 搜索中英文名（`KenshiWorldData.search`）；分类筛选（全部/城镇/村庄/前哨/村庄等）；详情侧栏可看地点档案/归属/区域/简介/相对附近地点，或区域档案/派系（含流动+数量）/生物/地点列表。
- 点击「前往」只填 `前往：{地点}` 到剧情输入框并切回剧情；不直接改变位置、时间或存档。
- 来源与许可在页面底部显示（repo、commit、游戏内容 © Lo-Fi Games）。
- 暂未使用 Leaflet/OpenLayers 或游戏地图图片；没有真实地图瓦片/道路寻路/精确旅行时间。

## 4. 给剧情 AI 的「当前场景包」

文件：`js/kenshi-world-context.js`。
`buildScenePacket(state,userInput,{maxChars})` 只返回短文本，不返回多边形/完整表：

- 当前 `角色信息.位置` 文本、解析到的区域/地点、区域简介与地点简介（截短到 160 字）、该区域记录的派系（最多 8 个，含流动/数量标记）、区域动物、3 个邻近地点的相对直线方位（若输入中含移动意图或明确提到某地点，则扩到 5 个）。
- 从用户输入中检测到的地点名（中英文，排除当前地点；同名优先同区域；最多3个），附上地点类别/所属区域/相对当前的大致方位。例如问“去坏牙镇”会加入坏牙镇（城镇，奥克兰之傲，东北方）——不给坐标数字、不编造旅行耗时。
- 使用约束明确要求模型不要展示坐标/系统字段/伪造精确旅行时间；路况/遭遇由剧情决定；实际移动才更新位置。
- 未知位置返回空文本（安全降级）；超长按 `maxChars`（默认 1200）截断并标注。

### Prompt 接入与实测结果

`ST_PromptAssembler.buildMessages` 在 state 块之前插入场景包（若预设没有 state marker 则补在系统消息末尾），并在返回对象加 `worldContext.meta`；`sendMessage` 状态栏会显示「场景包 572 字符」。同时把完整 `stat_data` 从 `JSON.stringify(stat,null,2)` 改为紧凑单行 JSON。

Wanderer 第一回合（同样输入，JSDOM 探针）：

| | 改动前 | 改动后 |
|---|---:|---:|
| 总消息字符 | 9,342 | **8,669** |
| 应用估算 tokens（字符/1.5） | 6,228 | **5,780** |
| 状态 JSON | 2,561 字符 / 估1,708 | **1,312 字符 / 估875** |
| 场景包 | 无 | 572 字符 / 估382 |
| 世界书命中估算 | 873 | 873 |

即：增加约 382 估算 token 的可信场景资料后，靠紧凑状态仍净减少约 448 估算 token（总字符 −673）。中文实际 token 仍应以模型 usage 为准；这次没有激进削减历史窗口（仍12条消息），后续可继续用摘要替换旧消息。

## 5. 测试与验证

- `tests/world-map-test.js`：快照版本/许可/条目数/261 地点坐标范围/4314 个 polygon 坐标合法性/区域 path 生成/全部开局位置解析（10 place+region、1 region-only）/nearby 排序/direction/search/sceneFacts/UI 页面拆分契约。
- `tests/world-context-test.js`：场景包内容、长度/估算、无原始坐标多边形、提及目的地方位、未知位置降级、maxChars 截断、Prompt 接线与 compact state。
- 浏览器 UI 冒烟（临时 JSDOM）：所在地页独立导航；NPC 卡片有 3 个交互按钮，交谈填入行动并切剧情；地图页 SVG 有 261 个 marker /70 个 region；初始选中当前地点；搜索坏牙镇定位并显示圣国/奥克兰之傲/附近地点；分类筛选 town 后 27 个 marker；点击斯昆 marker 更新详情；点击「前往」只填输入不乱跳。
- 现有 8 套永久测试全部通过（加入新模块后再跑）。

## 6. 仍待做（下一步）

- 官方技能 schema v2 的扩展/迁移/别名。
- `KenshiProgression` 事件驱动 XP 引擎：先把战斗事件里的力量/近战攻防/躲闪/敏捷/韧性/武术按资料结算，并接入 `finalizeBattleOutcome`；未知精确公式的技能继续标注待查。
- 把派系/地区驱动的 NPC 装备解析器从 5 模板继续泛化。
- 更多 token 优化：历史摘要、场景包按需缓存、A/B 真实 API 用量。
