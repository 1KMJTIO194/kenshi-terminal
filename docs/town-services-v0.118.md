# v0.118：27 座主要城镇的可进入服务建筑、城镇店主与城镇动态

> 应用版本：v0.118
> 关联资料：[town-data-v0.116.md](town-data-v0.116.md)、[town-binding-v0.102.md](town-binding-v0.102.md)、[town-faction-profiles-v0.93.md](town-faction-profiles-v0.93.md)、[thieves-guild-v0.100.md](thieves-guild-v0.100.md)、[thieves-npcs-v0.104.md](thieves-npcs-v0.104.md)
> 资料来源：v0.116 已录入的 Kenshi Wiki 27 座主要城镇建筑清单（KenshiTownData），以及 2027-01-01 用户对建筑范围、服务承载、城镇动态与数量的四项拍板
> **v0.124 后续**：默认通用建筑已收紧——只有 `叛军基地`（仅酒吧）与 4 处 `中继站`（酒吧 + 小型住宅）保留通用建筑，其余 210 个无建筑档案地点（侦查岗、古代实验室等）改为仅资料，不再显示/进入通用酒吧与小型住宅；本文中“没有城镇档案的地点仍沿用旧版 1 酒保 + 1 杂货店主”现只适用于这些受支持地点。详见 [data-only-places-v0.124.md](data-only-places-v0.124.md)。

## 背景与拍板

v0.116 只把 Wiki 的 27 座主要城镇建筑/商店清单作为只读资料附加在城镇面板上：本地可进入建筑仍只有通用的 酒吧 / 小型住宅 / 小棚屋 与 8 座城镇的盗贼塔；城镇动态也固定生成 1 名酒保 + 1 名杂货店主，与各城的 Wiki 建筑清单无关（例如巴克镇在 Wiki 中有防具商店、综合商店、游侠商店等，本地却只有通用酒吧与住宅）。

本轮用户要求“增加 27 座主要城镇的可进入建筑、服务或城镇动态规则”，并通过选项确认四项口径：

1. **可进入建筑范围 → 服务型建筑**：只把能提供服务的 Wiki 建筑做成可进入（酒吧、综合商店、武器商店、防具商店、服装/头部/靴子商店、机械/机器人商店、旅行与维修店、农场商店/面包房、科技猎人商店、黑市/赌场酒吧、小棚屋、盗贼塔；另把游侠商店/铁匠铺归入武器类、鱼与毒品贩子归入黑市类）。警察局、发电站、兵营、贵族宅邸、神殿、王座、仓库、农场/矿机、奴隶商店、派系总部、囚笼与废墟等仍只作百科资料显示。
2. **商店交易承载 → 店主 NPC 交易**：沿用现有商人交易界面与 `交易档案`；进入商店建筑时，建筑面板显示店主与「与店主交易」按钮，也可在地点页人物卡点击「交易」。
3. **城镇动态 → 按建筑生成店主**：每座主要城镇按 Wiki 建筑清单生成对应店主 NPC；原来固定的 1 酒保 + 1 杂货店主 只在没有城镇档案的地点保留（如 叛军基地、中继站、显式开启的次要地点）。守卫 2–4 人、居民 1–3 人维持现状（Wiki 没给人口/守卫数）。
4. **百科数量 → 按数量展开**：每间单独列出并编号（如 酒吧×2 → 酒吧1、酒吧2），可分别进入，按资料数量一一对应；数量为 1 时不加编号（酒吧）。

## 建筑映射（`KenshiTownProfiles.WIKI_BUILDING_MAP`）

按 Wiki 英文建筑名（小写归一化）映射到本地服务建筑模板（`KenshiTownProfiles.BUILDINGS`，`kind: 'shop'` 的模板带 `shopType` 与 `roleId`）：

| 本地模板 id | 显示名 | shopType / 店主角色 `roleId` | 对应 Wiki 建筑（英文名） |
| --- | --- | --- | --- |
| `bar`（已有） | 酒吧 | bar / `bartender` | Bar, Empire Bar, Mongrel Bar, Tech Hunter Bar, Flats Lagoon Bar, Bar of Mourn, Adventurer Bar/Waystation, Black Market Bar, Blackshifter Casino Bar |
| `thieves-tower`（已有） | 盗贼塔 | — | Thieves Guild, Shinobi Thieves Watchtower |
| `small-shack`（已有） | 小棚屋 | — | Small Shack, Small Shack (Residential) |
| `general-shop` | 综合商店 | general / `general_merchant` | General Shop, Empire General Shop, Holy General Shop, Drifter's Last General Shop, Swamp General Shop |
| `weapon-shop` | 武器商店 | weapons / `weapons_merchant` | Weapon Shop, Empire Weapon Shop, Small Empire Weapon Shop, Mongrel Weapon Shop, Ronin Weapon Shop, Shark Smithy, Catun Scrapmasters |
| `ranger-shop` | 游侠商店 | weapons / `weapons_merchant` | Ranger Shop, Adventurer Ranger Shop, Empire Ranger Shop |
| `armour-shop` | 防具商店 | armor / `armor_merchant` | Armour Shop, Empire Armour Shop, Mongrel Armor Shop, Ronin Armor Shop |
| `clothing-shop` | 服装商店 | clothing / `clothing_merchant` | Clothing Shop, Clothes Shop, Mongrel Clothes Shop |
| `headgear-shop` | 头部装备商店 | clothing / `clothing_merchant` | Headgear Shop, Sho-Battai Headgear Shop |
| `boot-shop` | 靴子商店 | clothing / `clothing_merchant` | Boot Shop |
| `mechanical-shop` | 机械商店 | tech / `tech_merchant` | Mechanical Shop, Empire Mechanical Shop, Adventurer Mechanical Shop, Shark Mechanical Shop |
| `robotics-shop` | 机器人商店 | tech / `tech_merchant` | Robotics Shop |
| `robotics-workshop` | 机器人工作坊 | tech / `tech_merchant` | Robotics Workshop, Mongrel Robotics Workshop |
| `tech-workshop` | 科技工坊 | tech / `tech_merchant` | Mongrel Tech Workshop |
| `tech-hunter-shop` | 科技猎人商店 | tech / `tech_merchant` | Tech Hunter Shop |
| `travel-shop` | 旅行用品店 | travel / `travel_merchant` | Travel Gear, Travel and Repairs Shop, Shark Travel Shop |
| `farm-shop` | 农场商店 | food / `food_merchant` | Farm Shop |
| `bakery` | 面包房 | food / `food_merchant` | Bakery, Empire Bakery |
| `fish-drug-shop` | 鱼与毒品贩子 | shinobi / `black_market_merchant` | Fish and Drugs Seller |

本地适配说明（Wiki 没有独立本地商人角色的店型）：

- 游侠商店（Wiki 明确是卖十字弩与弩矢的武器店）→ 武器商店类，使用 `weapons_merchant` 与武器模板库存。
- 鲨鱼铁匠铺 / 开顿碎铁匠 → `weapon-shop`（武器商人）。
- 头部装备商店 / 靴子商店 → `clothing_merchant`（衣物模板）。
- 机械商店 / 机器人商店 / 机器人工作坊 / 科技工坊 / 科技猎人商店 → `tech_merchant`（同一科技模板）。
- 鱼与毒品贩子 → `fish-drug-shop`，`black_market_merchant`（`shinobi` 店型：收违禁品与赃物，库存为大麻制剂/大麻/酒类）。
- 黑市酒吧 / 黑移者赌场酒吧 / 冒险者酒吧‑中继站 → 本地 `bar`（酒吧）；枢纽城的酒吧仍由忍者商人经营（既有 `ownerFaction: '忍者商人'` 与结盟免费床位不变）。
- 奴隶商店 / 奴隶市场：没有本地奴隶交易系统，不开放进入，仅作百科资料显示。

编号规则：`deriveTownBuildings(ref)` 先按模板累计数量；某模板总数 > 1 时实例 id 为 `模板#n`、显示名为 `模板名+n`（`bar#1` → 酒吧1）；总数为 1 时直接用模板 id（`bar` → 酒吧）。`KenshiTownProfiles.building(id)` / `buildingByName(name)` 支持实例 id 与编号名称；`resolve()` 返回的 `buildings` 为解析后的实例数组，`shopRoles` 为按 `roleId` 去重后的店主类别列表（绑定该类第一间建筑）。

## 27 座城镇派生结果

| 城镇 | 可进入建筑（按资料顺序） | 店主类别（每类 1 名） | 仍仅资料显示的非服务建筑 |
| --- | --- | --- | --- |
| 阿德马克 | 防具商店、酒吧1、酒吧2、综合商店、盗贼塔、旅行用品店、武器商店 | armor, bartender, general, travel, weapons | 派系总部、警察局×3 |
| 斯昆镇 | 防具商店、酒吧1、酒吧2、综合商店、旅行用品店、武器商店 | armor, bartender, general, travel, weapons | 警察局 |
| 坏牙镇 | 防具商店、面包房、酒吧1、酒吧2、酒吧3、武器商店 | armor, food, bartender, weapons | 军械库、兵营×2、综合仓库、发电站、神殿、水井 III |
| 水泡山丘 | 防具商店、面包房、酒吧1、酒吧2、酒吧3、靴子商店、服装商店、头部装备商店、机械商店、武器商店 | armor, food, bartender, clothing, tech, weapons | 军械库、兵营×2、综合仓库、警察局、发电站、神殿×2、王座 |
| 斯塔克镇 | 防具商店、面包房、酒吧1、酒吧2、酒吧3、靴子商店、服装商店、综合商店、头部装备商店、机械商店 | armor, food, bartender, clothing, general, tech | 军械库、兵营×2、综合仓库、警察局王座、发电站、水井 III |
| 漂泊终地 | 防具商店、酒吧、综合商店1、综合商店2、机械商店、游侠商店、小棚屋1–4 | armor, bartender, general, tech, weapons | 兵营、贵族宅邸、发电站×2 |
| 开顿城 | 酒吧1、酒吧2、武器商店、综合商店、机械商店、游侠商店、盗贼塔 | bartender, weapons, general, tech | 贵族宅邸、矿石加工机、警察局、发电站 |
| 科隆斯城 | 酒吧、综合商店、机械商店、游侠商店、盗贼塔、武器商店 | bartender, general, tech, weapons | 警察局×2、发电站×2 |
| 巴克镇 | 防具商店、酒吧、农场商店、综合商店、机械商店、游侠商店 | armor, bartender, food, general, tech, weapons | 贵族宅邸、发电站×2、奴隶商店 |
| 边缘镇 | 酒吧1、酒吧2、服装商店、农场商店、小棚屋、武器商店 | bartender, clothing, food, weapons | 综合仓库×2、贵族宅邸、旧风暴屋（倒塌）×4、旧风暴屋×5、警察局 |
| 小巴泰镇 | 面包房、酒吧1、酒吧2、综合商店、头部装备商店、机械商店、游侠商店、盗贼塔、旅行用品店 | food, bartender, general, clothing, tech, weapons, travel | 兵营、尸体焚化炉、综合仓库、贵族宅邸、警察局、发电站×2、奴隶商店 |
| 白鼬镇 | 酒吧、面包房、服装商店、农场商店、综合商店、机械商店、游侠商店、武器商店 | bartender, food, clothing, general, tech, weapons | 兵营、综合仓库、贵族宅邸、警察局×2、发电站、奴隶商店 |
| 赫夫特城 | 面包房、酒吧1、酒吧2、服装商店、农场商店、综合商店、机械商店、游侠商店、机器人工作坊、盗贼塔、旅行用品店 | food, bartender, clothing, general, tech, weapons, travel | 天狗宫殿、发电站×2、贵族宅邸、警察局、奴隶商店、军械库 |
| 恒城 | 酒吧1、酒吧2、服装商店、农场商店、综合商店、机械商店、机器人工作坊、盗贼塔、武器商店 | bartender, clothing, food, general, tech, weapons | 贵族宅邸、警察局 |
| 黑色划痕镇 | 农场商店、头部装备商店、机械商店、游侠商店、机器人工作坊、科技猎人商店、酒吧 | food, clothing, tech, weapons, bartender | 尸体焚化炉×2、中继站、大图书馆 |
| 洼地泻湖镇 | 防具商店、酒吧1、酒吧2、头部装备商店、游侠商店、旅行用品店 | armor, bartender, clothing, weapons, travel | 电池站×2 |
| 哀矿镇 | 酒吧、科技猎人商店 | bartender, tech | 废弃总部、囚笼、采矿机 III×4、矿石加工机×5、前哨站 IV（倒塌）、瞭望塔（倒塌）、Y形屋（倒塌） |
| 世界尽头 | 防具商店、酒吧1、酒吧2、酒吧3、酒吧4、头部装备商店、机械商店、游侠商店、旅行用品店、武器商店 | armor, bartender, clothing, tech, weapons, travel | 电池站、水培农场×2、科学总部 |
| 枢纽城 | 酒吧、盗贼塔、小棚屋 | bartender | — |
| 蒙格勒 | 防具商店、酒吧1、酒吧2、酒吧3、靴子商店、服装商店、综合商店、游侠商店、机器人工作坊、盗贼塔、科技工坊、武器商店 | armor, bartender, clothing, general, weapons, tech | 兵营、尸体焚化炉×8、派系总部、采矿机 III（自动） |
| 鲨鱼村 | 酒吧、综合商店、旅行用品店、武器商店、机械商店、鱼与毒品贩子 | bartender, general, travel, weapons, tech, black-market | 黑移者藏身处、大麻农场(L)×6、水稻农场(L)×3、跳舞骷髅、猎犬帮总部 |
| 泉眼镇 | 游侠商店、科技猎人商店 | weapons, tech | 水培农场×2、炼钢厂 III、沼泽穹顶（派系总部与囚笼） |
| 黑色沙漠城 | 机器人商店、酒吧 | tech, bartender | 军械库、大仓库、金属墙屋（骨人仓库）×7 |
| 食人族之都 | — | — | — |
| 卡特龙流亡者 | — | — | — |
| 鱼岛 | — | — | — |
| 南部蜂巢族 | — | — | 蜂巢王座、蜂巢公社屋×5 |

> 说明：漂泊终地的 Wiki 清单同时有 General Shop 与 Drifter's Last General Shop 两项，合计 2 间综合商店 → 综合商店1、综合商店2；其余同类合计 >1 的情况同理。食人族之都继续按食人族据点处理（不生成通用店主），三座敌对废墟不开放通用服务建筑、也不生成店主；它们的守卫 2–4 人与居民 1–3 人仍按原规则生成。

## 城镇动态：店主生成与绑定（`town-dynamics-0.7`）

- `KenshiTownDynamics` 在 `generateBaseTown` 中调用 `KenshiTownProfiles.shopRolesForTown(place.name.zh)`：
  - **有城镇档案的主要城镇**：按派生出的店主类别循环生成店主（`roleId` 去重，每类 1 名，本地原型），已存在于该城镇的同角色不再重复生成（`existingRoleAtTown`）。生成的关系带 `本地生成.角色 = roleId`、`关系类型`（酒保/杂货店主/武器商人/护甲商人/衣物商人/旅行用品商人/科技机械商人/食品农牧商人/黑市商人）、`派系`、`描述`、`想法`；`交易档案` 由 `ensureRelationProfiles` 在同步后创建。
  - **绑定**：店主小队与关系绑定到该类第一间可进入建筑的实例 id（`本地生成.绑定对象` / `绑定对象名称`），如恒城酒保 → `bar#1` / 酒吧1；蒙格勒科技机械商人 → `robotics-workshop` / 机器人工作坊；蒙格勒武器商人 → `ranger-shop` / 游侠商店；鲨鱼村黑市商人 → `fish-drug-shop` / 鱼与毒品贩子。每类多间分店共用 1 名店主（本地原型）。
  - **没有城镇档案的地点**（如 叛军基地、中继站、显式开启的次要地点）：仍生成旧版 1 酒保 + 1 杂货店主，绑定沿用 `bar` 与逻辑建筑 `general-store`（不可进入）。
  - **无服务建筑的地点**（鱼岛 / 卡特龙流亡者 / 南部蜂巢族）：不生成店主；守卫与居民照旧生成。
- `RESIDENT_SQUAD_RULES` 新增 7 个店主角色（`weapons_merchant` → `weapon-shop`、`armor_merchant` → `armour-shop`、`clothing_merchant` → `clothing-shop`、`travel_merchant` → `travel-shop`、`tech_merchant` → `mechanical-shop`、`food_merchant` → `farm-shop`、`black_market_merchant` → `fish-drug-shop`），旧 4 个规则（`bartender` / `general_merchant` / `guard` / `resident`）保持原样作为回退与旧档迁移使用。`putResidentSquad` / `roleBinding` / `applyResidentSquadBinding` 支持按城镇传入绑定覆盖（实例 id）。
- `ensureResidentSquadForRelation` 在补建缺失小队时优先沿用关系 `本地生成.绑定对象`，因此旧档里新增角色的店主关系即使小队记录丢失也会按原名重建绑定。
- 小队编号沿用 `merchant:<placeId>:<squadKey>`：`bartender`、`general`（旧）与新增 `weapons`、`armor`、`clothing`、`travel`、`tech`、`food`、`black_market`。小队名称使用 `place + suffix`（武器店小队、防具店小队、服装店小队、旅行用品店小队、科技商店小队、食品店小队、黑市小队）。
- 守卫 2–4、居民 1–3 的本地原型不变；居民小队仍绑定逻辑建筑 `small-residence`、守卫小队仍绑定逻辑建筑 `town-guard`（不可进入）。NPC 采购（`runNpcShopping`）自动使用新店主及其库存。

## 界面与交互（`js/app.js`）

- **城镇建筑面板**：按钮按派生建筑实例逐个渲染（如 `进入酒吧1`、`进入酒吧2`、`进入游侠商店`）；提示 title 为该建筑说明。
- **进入 `kind: 'shop'` 建筑**：显示店铺说明、生成店主（姓名、角色标签）；若该类店主绑定在其它同类别建筑则注明「本地原型每类店主 1 名，绑定在「酒吧1」，进入同类任一店铺都可找这位店主交易」；提供「与<店主>交易」按钮，调用现有 `ST.ui.openTrade(关系索引)` 打开交易弹窗（商人类型与库存沿用 `KenshiMerchants` 模板）。尚未生成店主时显示“进入城镇后会自动生成”。
- **进入 `kind: 'bar'` 建筑**：在租床区块上方新增「酒吧店主：<姓名>（酒保；本地原型每城 1 名酒保[；绑定在「酒吧1」…]）」与「与酒吧店主交易」按钮；床位、联盟免费等既有内容不变。
- **百科参考区块**：改为「百科建筑与商店：…（服务型建筑已按 v0.118 本地适配为可进入建筑，其余仅资料记录）」。
- **城镇动态面板**：页脚改为“v0.118 起 27 座主要城镇的店主按 Kenshi Wiki 建筑清单生成，每类商店 1 名店主并绑定该类第一间可进入建筑；无城镇档案的地点仍按酒保→酒吧、杂货店主→杂货店…”。`城镇居民小队（绑定建筑）` 列表自动展示新店主小队与其建筑绑定。

## 模块版本与世界书

- `js/kenshi-town-profiles.js`：`town-profiles-0.3` → **`town-profiles-0.4`**（16 个服务建筑模板、`WIKI_BUILDING_MAP`、`deriveTownBuildings`、`shopRolesForTown`、实例化 `building`/`buildingByName`、27 城派生 `TOWNS`、`ctx.shopRoles`）。
- `js/kenshi-hub-services.js`：`hub-services-0.3` → **`hub-services-0.4`**（已知建筑名判断支持编号实例名）。
- `js/kenshi-town-dynamics.js`：`town-dynamics-0.6` → **`town-dynamics-0.7`**（店主按城镇档案推导、绑定覆盖、`MERCHANT_TEXT`、新角色规则；schema 仍为 2）。
- `js/app.js`：`renderTownBuildingPanel` 建筑解析与 shop/bar 店主区块、`townMerchantInfoForRole`、城镇动态页脚与百科参考文案。
- `js/kenshi-town-data.js`：未改（仍 `town-data-0.1`，纯资料）。
- 世界书：`建筑-酒吧`、`建筑-机器人技术车间`、`城市-枢纽城` 追加“本地程序接入（v0.118）”段；版本 `user-detailed-v21-cannibal-skav-race` → **`user-detailed-v22-major-town-services`**，总长 **178035**（原 177183；条目 166、开币条目 30 不变）；`js/kenshi-npc-templates.js` 两处 `source.version` 同步。

## 测试

- 新增 `tests/town-services-test.js`：服务模板与 Wiki 映射、实例 id/名称、27 城派生建筑与角色（含编号展开、非服务建筑仅资料、敌对废墟无建筑）、`HubServices` 进入编号建筑、各城店主生成与绑定（恒城 / 蒙格勒 / 鲨鱼村 / 阿德马克）、无档案地点回退旧店主对、敌对废墟无店主、新店主真实买卖、27 城逐城生成与幂等。
- 新增 `tests/town-services-ui-test.js`：巴克镇与恒城的建筑按钮、进入游侠商店的店主与交易按钮、点击按钮打开交易弹窗并完成买入、酒吧2 共享酒保提示、武器商店店主、城镇动态面板中的店主小队与页脚说明。
- 适配既有测试：`town-profiles-test.js`、`town-data-test.js`、`town-dynamics-test.js`、`town-dynamics-ui-test.js`、`town-binding-test.js`、`town-binding-ui-test.js`、`thieves-npcs-test.js`、`hub-shack-test.js`、`hub-services-test.js`、`hub-shack-ui-test.js`、`cannibals-test.js`、`lookup-lore-test.js`、`npc-opening-expansion-test.js`（版本号、城镇派生建筑清单、Hub 不再生成通用杂货店主、恒城 6 名店主小队、世界书 v22 与 178035）。
- 全量：**tests=89 failed=0**。

## 未接入边界与已知取舍

- 商店交易仍走 `KenshiMerchants` 的本地精简库存模板（不按 Wiki 逐店库存/价格/补货重建）；游侠商店没有独立弩具库存，头部装备/靴子店共用衣物模板，机器人/科技店共用科技模板。
- 奴隶商店 / 奴隶市场（以及 Wiki 的非服务建筑）只作资料，不开放进入，也没有奴隶买卖。
- 店主每类每城 1 名（本地原型）：如 恒城的 酒吧1、酒吧2 共用同一名酒保；进入分店同样可打开该店主的交易窗口；资料未给每店独立店主数量与营业时间。
- 城镇动态未按人口/守卫数列生成（资料未给）；守卫 2–4、居民 1–3 维持本地原型；食人族之都仍按食人族据点处理。
- 旧存档兼容：城镇档案按城镇名即时派生（无需迁移数据）；但若旧存档的 `场景状态.当前建筑` 记录的是旧默认名称（例如 赫夫特城的 `酒吧`，而 v0.118 该城为 `酒吧1`/`酒吧2`），该房间名不再匹配任何建筑，面板只显示离开按钮，点击「离开建筑」后即可从新建筑列表重新进入；未对 `当前建筑` 做自动重命名。
- 进入商店建筑本身不推进时间、不触发额外事件；交易弹窗沿用既有规则（不推进时间，立即写档）。
