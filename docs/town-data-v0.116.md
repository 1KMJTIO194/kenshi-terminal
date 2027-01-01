# v0.116：按 Kenshi Wiki 城镇资料补全 27 座主要城镇档案

> 应用版本：v0.116
> 关联资料：[town-faction-profiles-v0.93.md](town-faction-profiles-v0.93.md)、[town-binding-v0.102.md](town-binding-v0.102.md)、[cannibals-v0.112.md](cannibals-v0.112.md)、[cannibal-skav-race-v0.114.md](cannibal-skav-race-v0.114.md)
> 资料来源：Kenshi Wiki（Fandom）`Major Towns` 页面及各城镇页面（`Buildings and Shops` / `Buildings` / `Unique Buildings`），2027-01-01 通过网页读取
>
> **v0.118 后续**：27 座主要城镇的 Wiki 建筑清单已由 `KenshiTownProfiles`（`town-profiles-0.4`）本地适配为可进入的服务型建筑（数量按资料展开为编号建筑），城镇动态改为按建筑生成店主（每类 1 名，无城镇档案地点保留旧店主对）；本文“百科建筑仅资料展示、不新增可进入商店 / 其余城镇建筑与服务不变”等句子保留 v0.116 当时口径。详见 [town-services-v0.118.md](town-services-v0.118.md)。

## 网页访问检查

本次先验证了当前会话可以浏览网页：

- `WebFetch` 访问 `https://kenshi.fandom.com/wiki/Towns`、`Major Towns` 成功，返回全部主要城镇的派系、区域与简介；
- `WebSearch` 能返回 Kenshi Wiki 的中文维基（huijiwiki）与英文维基页面；
- `WebFetch` 调用 Fandom 的 MediaWiki API（`action=query&prop=revisions&rvprop=content&rvslots=main`）可批量读取城镇页面的 wikitext；
- 命令行 `curl` 访问 fandom 被拦截（HTTP 000）、访问 huijiwiki 返回 403 验证页，因此数据全部通过 `WebFetch` 获取。

## 补全范围与拍板

用户要求“如果能浏览网页，就根据 Kenshi 城镇数据进行补充”。本轮按以下口径落地，不涉及玩法机制的额外设计：

1. **只做城镇资料档案与面板展示**：录入 27 座主要城镇的英文名、派系、区域、简介、百科建筑/商店清单（含数量）与来源链接；不新增可进入商店、不改变商人/交易/城镇动态生成逻辑。
2. **中文名与控制派系与本地 WorldData 对齐**：27 座城镇的中文名、控制派系、区域中文名取自本地 `KenshiWorldData` 的 `place.name.zh`、`place.faction.zh` 与区域名；英文名、派系英文、区域英文、建筑清单取自 Wiki。
3. **不编造数据**：资料未列商店的城镇（食人族之都、卡特龙流亡者、鱼岛）建筑清单为空，并在档案中写明 `buildingsNote`。
4. **敌对废墟修正**：根据 Wiki“无商店/仅蜂巢建筑”，`卡特龙流亡者`、`鱼岛`、`南部蜂巢族` 三座城镇的本地可进入建筑列表改为空（不再显示通用酒吧/小型住宅）；`食人族之都` 仍沿用 v0.112 的食人族派系档案（建筑为空）。

## 新数据模块 `js/kenshi-town-data.js`

版本 `town-data-0.1`，纯数据 + 只读辅助（导出均为 `clone` 副本），脚本在 `index.html` 中位于 `kenshi-town-taxonomy.js` 之后、`kenshi-town-profiles.js` 之前。

| 导出 | 内容 |
| --- | --- |
| `VERSION` | `town-data-0.1` |
| `SOURCE` | 来源说明（`Kenshi Wiki (Fandom)`、`fetchedAt: '2027-01-01'`、抓取页面与仅作资料记录的边界） |
| `TOWNS` | 27 座主要城镇的资料表，键为本地中文城镇名 |
| `names()` / `byName(name)` / `byEnglishName(name)` | 只读查询，未知名称返回 `null`，返回副本 |

每座城镇字段：

- `name`、`englishName`、`faction`、`factionEnglish`、`region`、`regionEnglish`
- `description`：基于 Wiki 城镇页面/主要城镇页的中文简介
- `buildings`：百科“Buildings and Shops / Buildings / Unique Buildings”条目，每项 `{ name, nameEn, count, unique? }`（`unique: true` 表示独特建筑）
- `buildingsNote`：建筑清单为空时的说明（食人族之都、卡特龙流亡者、鱼岛）
- `source`：对应 Fandom 城镇页面 URL

## 27 座城镇资料一览

| 中文名 | 英文名 | 派系 | 区域 | 百科建筑/商店摘要 |
| --- | --- | --- | --- | --- |
| 阿德马克 | Admag | 沙克王国 | 斯坦沙漠 | 防具商店、酒吧×2、派系总部、综合商店、警察局×3、盗贼塔、旅行装备、武器商店 |
| 斯昆镇 | Squin | 沙克王国 | 边境之地 | 防具商店、酒吧×2、综合商店、警察局、旅行装备、武器商店 |
| 坏牙镇 | Bad Teeth | 圣国 | 奥克兰之傲 | 防具商店、军械库、面包房、酒吧×3、兵营×2、综合仓库、发电站、神殿、水井 III、武器商店 |
| 水泡山丘 | Blister Hill | 圣国 | 奥克兰之傲 | 防具商店、军械库、面包房、酒吧×3、兵营×2、靴子/服装/头部装备/机械商店、综合仓库、警察局、发电站、神殿×2、王座、武器商店 |
| 斯塔克镇 | Stack | 圣国 | 奥克兰之湾 | 防具商店、军械库、面包房、酒吧×3、兵营×2、靴子/服装/头部装备/机械商店、综合商店、综合仓库、警察局王座、发电站、水井 III |
| 漂泊终地 | Drifter's Last | 联合城 | 钩子海滨 | 防具商店、酒吧、兵营、综合商店×2、机械商店、游侠商店、贵族宅邸、发电站×2、小棚屋（住宅）×4 |
| 开顿城 | Catun | 联合城 | 骸骨荒原 | 酒吧、帝国酒吧、开顿碎铁匠、综合商店、机械商店、贵族宅邸、矿石加工机、警察局、发电站、游侠商店、盗贼塔 |
| 科隆斯城 | Clownsteady | 联合城 | 钩子海滨 | 酒吧、综合商店、机械商店、警察局×2、发电站×2、游侠商店、盗贼塔、武器商店 |
| 巴克镇 | Bark | 联合城 | 大沙漠 | 防具商店、帝国酒吧、农场商店、综合商店、机械商店、贵族宅邸、发电站×2、游侠商店、奴隶商店 |
| 边缘镇 | Brink | 联合城 | 风暴口海岸 | 酒吧×2、服装商店、农场商店、综合仓库×2、贵族宅邸、旧风暴屋（倒塌）×4、旧风暴屋×5、警察局、小棚屋、武器商店 |
| 小巴泰镇 | Sho-Battai | 联合城 | 大沙漠 | 兵营、面包房、酒吧×2、尸体焚化炉、综合商店、综合仓库、头部装备商店、机械商店、贵族宅邸、警察局、发电站×2、游侠商店、奴隶商店、盗贼塔、旅行装备 |
| 白鼬镇 | Stoat | 联合城 | 大沙漠 | 酒吧、兵营、面包房、服装商店、农场商店、综合商店、综合仓库、机械商店、贵族宅邸、警察局×2、发电站、游侠商店、奴隶商店、武器商店 |
| 赫夫特城 | Heft | 联合城 | 大沙漠 | 天狗宫殿、发电站×2、贵族宅邸、警察局、奴隶商店、军械库（赫夫特军械店）、面包房、酒吧×2、服装商店、农场商店、综合商店、机械商店、游侠商店、机器人工作坊、盗贼塔、旅行装备 |
| 恒城 | Heng | 联合城 | 恒城 | 酒吧×2、服装商店、农场商店、综合商店、机械商店、贵族宅邸、警察局、机器人工作坊、盗贼塔、武器商店 |
| 黑色划痕镇 | Black Scratch | 科技猎手 | 偏远之地 | 尸体焚化炉×2、农场商店、头部装备商店、机械商店、游侠商店、机器人工作坊、科技猎人商店、中继站、科技猎人酒吧（独特）、大图书馆（独特） |
| 洼地泻湖镇 | Flats Lagoon | 科技猎手 | 洼地泻湖镇 | 防具商店、酒吧×2、头部装备商店、游侠商店、旅行与维修、电池站×2 |
| 哀矿镇 | Mourn | 科技猎手 | 骸骨荒原 | 废弃总部、酒吧、囚笼、采矿机 III×4、矿石加工机×5、前哨站 IV（倒塌）、科技猎人商店、瞭望塔（倒塌）、Y形屋（倒塌） |
| 世界尽头 | World's End | 科技猎手 | 奥克兰之臂 | 防具商店、酒吧/中继站×4、电池站、头部装备商店、水培农场×2、机械商店、游侠商店、科学总部、旅行与维修、武器商店 |
| 枢纽城 | The Hub | 圣国逃犯 | 边境之地 | 黑市酒吧、盗贼塔、小棚屋（住宅） |
| 蒙格勒 | Mongrel | 蒙格勒 | 雾岛 | 防具商店、酒吧×3、兵营、靴子商店、服装商店、尸体焚化炉×8、派系总部、综合商店、采矿机 III（自动）、游侠商店、机器人工作坊、盗贼塔、科技工坊、武器商店 |
| 鲨鱼村 | Shark | 沼泽居民 | 沼泽地 | 黑移者赌场酒吧、黑移者藏身处、沼泽综合商店、鲨鱼旅行商店、鲨鱼铁匠铺、鲨鱼机械商店、鱼与毒品贩子、大麻农场(L)×6、水稻农场(L)×3、跳舞骷髅（独特）、猎犬帮总部（独特） |
| 泉眼镇 | Spring | 反蓄奴者 | 斯托伯的冒险 | 水培农场×2、游侠商店、炼钢厂 III、科技猎人商店、沼泽穹顶（派系总部与囚笼，独特） |
| 黑色沙漠城 | Black Desert City | 骨人 | 死亡之地 | 军械库、大仓库、机器人商店、酒吧、金属墙屋（骨人仓库）×7 |
| 食人族之都 | Cannibal Capital | 食人族 | 食人族平原 | 无（Wiki 未列出商店/建筑） |
| 卡特龙流亡者 | Cat-Lon's Exile | 第二帝国流亡者 | 灰烬之地 | 无（Wiki 未列出商店/建筑；敌对废墟） |
| 鱼岛 | Fish Isle | 鱼形人 | 鱼形人之岛 | 无（Wiki 未列出商店/建筑；废墟） |
| 南部蜂巢族 | Southern Hive | 南部蜂巢族 | 皇家山谷 | 蜂巢王座、蜂巢公社屋×5 |

## 城镇档案接入（`js/kenshi-town-profiles.js` 升 `town-profiles-0.3`）

- 依赖新增 `KenshiTownData`（浏览器 `root.KenshiTownData` / Node `require('./kenshi-town-data.js')`）。
- 新增只读 `townReference(name)`；`resolve()` 在解析出城镇名后读取对应资料，写入：
  - 返回对象 `townReference`（副本）与 `townReferenceConfigured: true/false`；
  - `profile.reference`（副本，与 `townReference` 独立）。
- 不改变 `layers`（避免影响既有优先层级测试）与既有城镇/派系的建筑、床位、免费规则；非主要城镇 `townReference` 为 `null`。
- 新增三座敌对废墟的显式城镇档案，建筑列表为空并写明说明：`卡特龙流亡者`、`鱼岛`、`南部蜂巢族`。其余 18 座非塔主要城镇继续使用通用建筑（酒吧、小型住宅），`townConfigured` 语义不变。
- `townReference(name)` 一并导出供测试/调用方查询。

## 建筑面板（`js/app.js`）

- 新增 `townReferenceHtml(ref)`：在城镇建筑面板（未进入建筑时）显示：
  - `百科城镇资料（Kenshi Wiki）：<EnglishName> · <FactionEnglish> · 区域 <中文区域>（<EnglishRegion>）`
  - 中文简介
  - `百科建筑与商店（资料记录，未接入本地进入）：酒吧×2、防具商店、…`；无建筑时显示 `百科建筑与商店：<buildingsNote 或 资料未列出商店或可进入建筑。>`
- 只展示资料，不生成按钮、不改变可进入建筑列表与 HubServices 行为。

## 测试

- 新增 `tests/town-data-test.js`（87 套测试中的第 87 套）：
  - 资料模块：`VERSION`、`SOURCE`、27 座城镇与 WorldData 主要城镇集合完全一致、逐城字段校验（英文名、派系与 WorldData 一致、中英文区域、简介、来源 URL、建筑字段与正整数数量）；
  - 抽查 15 座以上城镇的百科建筑清单与数量（阿德马克、斯昆镇、坏牙镇、水泡山丘、赫夫特城、恒城、世界尽头、枢纽城、黑色沙漠城、南部蜂巢族、鲨鱼村、蒙格勒、泉眼镇、洼地泻湖镇、哀矿镇、小巴泰镇等），以及三座空建筑城镇；
  - `byName` / `byEnglishName` 大小写与未知值、导出与返回值的克隆隔离；
  - `TownProfiles` 集成：`town-profiles-0.3`、27 座城镇均带 `townReference` / `profile.reference`、非主要城镇为 `null`、巴克镇通用建筑与层不变、赫夫特城塔城镇不变、三座敌对废墟与食人族之都建筑为空、内联覆盖不丢参考层、克隆隔离。
- `tests/hub-shack-ui-test.js`：巴克镇建筑面板新增「百科城镇资料（Kenshi Wiki）：Bark · United Cities · 区域 大沙漠（The Great Desert）」与「百科建筑与商店（资料记录，未接入本地进入）：…」断言。
- `tests/cannibals-test.js`：`TP.VERSION` 同步为 `town-profiles-0.3`。
- 全量 **87 套通过**（tests=87 failed=0）。

## 仍未接入 / 边界

- 百科建筑与商店清单（武器/防具/综合/机械/游侠/机器人商店、奴隶商店、贵族宅邸、面包房等）**只作资料记录与面板展示**，本地可进入的仍然只有 `KenshiTownProfiles.BUILDINGS` 中的 酒吧 / 盗贼塔 / 小型住宅 / 小棚屋；没有新增商人类型、货架、店内布局或 NPC。
- 百科的“建筑待售（Buildings for Sale）”、城镇覆盖（Town Overrides/世界状态）、各城详细居民/守卫编制未录入；仍属于 P0-2/P1-1 余项。
- 城镇动态生成（`KenshiTownDynamics`）仍按既有分类与本地原型生成，没有因为新增城镇资料而改成逐城真实居民编制；卡特龙流亡者/鱼岛/南部蜂巢族虽已去掉本地可进入建筑，但其据点生成仍是既有本地原型（尚未接入敌对据点专属编制）。
- Wiki 的 3 座“潜在城镇”（自由城、南部奴隶农场、奥克兰之盾）不在 WorldData 的 27 座主要城镇中，未纳入本轮档案。
- `KenshiTownData` 的建筑中文名由本地按常见译名整理（同时保留原始英文名），不是官方中文版逐字校对结果。
- 其余 P0/P1/P2 余项见 [REMAINING_WORK.md](../REMAINING_WORK.md)。
