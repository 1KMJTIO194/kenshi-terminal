# v0.122：蜂巢族之村（Hive Village）、工厂与机器人商店

> 应用版本：v0.122（`hive-data-0.1` / `town-profiles-0.5` / `town-dynamics-0.9` / `hub-services-0.5` / `merchants-prototype-0.3` / `npc-roles-0.6` / 世界书 `user-detailed-v24-hive-village`）
> 资料来源：用户 2027-01-01 提供的 Kenshi Wiki 中文页面段落：蜂巢族之村（Hive Village）、工厂（Factory：hive factory / spider factory）、机器人商店（Robotics Shop，西部蜂巢族）、蜘蛛工厂（Spider Factory，旧机器）。
> 关联文档：[town-services-v0.118.md](town-services-v0.118.md)、[cannibals-v0.112.md](cannibals-v0.112.md)、[cannibal-capital-v0.120.md](cannibal-capital-v0.120.md)、[town-data-v0.116.md](town-data-v0.116.md)

## 1. 用户拍板（四项）

| 问题 | 用户选择 |
| --- | --- |
| 蜂巢族之村（8 座：虚荣谷 5、渣滓 3）接入程度 | **资料 + 生成 + 可进入建筑**（进入自动生成本地原型驻留成员，并开放建筑） |
| 建筑接入 | **全部开放**：蜂巢族商店、机器人商店、蜂巢族工厂 |
| 蜘蛛工厂（旧机器） | **仅资料记录**（不生成据点、敌人或库存；蜘蛛工头/安全蜘蛛/铁之蜘蛛数据也仅记录） |
| 库存处理 | **全部接入商人/容器库存**：机器人商店走商人交易库存；蜂巢族工厂走可拿取公共库存；蜂巢族交易员商店因资料未给库存清单，沿用综合商店本地原型 |

## 2. 数据模块 `js/kenshi-hive-data.js`（`hive-data-0.1`，纯数据 + 只读辅助）

`index.html` 中位于 `kenshi-cannibals.js` 之后、`kenshi-town-taxonomy.js` 之前、`kenshi-town-profiles.js` / `kenshi-merchants.js` / `kenshi-town-dynamics.js` 之前加载。

- `VILLAGES`：蜂巢族之村 = 西部蜂巢族城镇，共 **8 座**：虚荣谷（Vain）5 座、渣滓（Dreg）3 座；列出世界地图快照 8 个地点 id（与 `KenshiWorldData` 一致）；虚荣谷有 **喙嘴兽** 和 **喙嘴猩猩** 出没，被追赶的玩家可进村寻求保护；居民与建筑：蜂巢族、蜂巢族交易员、蜂巢族工厂、机器人商店，另有 **蜂巢族住房×2**（仅资料）。
- `HIVE_SHOP`：蜂巢族商店，蜂巢族交易员经营；本次页面没有商店库存清单（`inventoryProvided:false`）。
- `HIVE_FACTORY`（`hive factory`，西部蜂巢族，`BD_TREASURE`，公共）：居民 **7~11 名工蜂** + 室友 **9 名兵蜂**；库存 **55（±20%）**、**24 小时刷新**、现金=库存价值/4（3000~25000）；库存清单 59 个物品名（原文照录，含原样保留的「按」并加注）；护甲清单 5 件（品质取决于派系，仅记录）；相对权重 `hive 20 / house junk trash 140 / basic mats 140 / Hi tech junk 10`；床位不对外出租，结盟玩家可免费使用（仅记录）。
- `ROBOTICS_SHOP`（`hive trader robotics`，西部蜂巢族，`BD_NONE`，公共）：蜂巢机器商人 + 兵蜂室友（数量未给，不额外生成）；假肢品质 **[模本]~[专家]，多为[标准]**；现金固定 **25000**；库存 **60（±20%）**、**24 小时刷新**；权重 `robot limbs cheapest 100 / economy repair kit 10`；商品：正宗的骨架修理工具包、经济型之腿（右/左）、经济型之臂（右/左）；骨人修理床租金 **200（4 倍）**，与西部蜂巢族结盟免费；亦出现在远部蜂巢族之村（本轮未自动生成远部蜂巢族之村）。
- `SPIDER_FACTORY`（`spider factory`，旧机器，禁岛，`BD_TREASURE`，公共）：**仅资料**——蜘蛛工头（领导者）、10 只安全蜘蛛、5 只铁之蜘蛛（动物数据乘数 0.9~1.0）；库存 35（±20%）、24 小时刷新、现金规则同库存价值/4（3000~25000）；权重 `ancient lab 100 / Hi tech junk 100`；特殊物品仅生成一次：古代科学书×4、工程研究×2；宝物：人工智能核心×3。
- 只读辅助：`isHiveVillagePlace(place)`（仅 `蜂巢族之村` / `Hive Village`，不含远部蜂巢族之村）、`townReference('蜂巢族之村')`、`spiderFactoryReference()`。

## 3. 城镇档案（`js/kenshi-town-profiles.js`，`town-profiles-0.5`）

- 新建筑模板：
  - `hive-shop`：名称 `蜂巢族商店`，kind `shop`，shopType `general`，roleId `hive_trader`。
  - `hive-robotics-shop`：名称 `机器人商店`，kind `shop`，shopType `hive_robotics`，roleId `hive_robotics_merchant`。（与 27 城通用 `robotics-shop` 同名但 id 独立；蜂巢族之村解析优先使用本档案的建筑实例。）
  - `hive-factory`：名称 `蜂巢族工厂`，kind `factory`（新建筑类别，可进入）。
- `FACTIONS['西部蜂巢族']`：开放上述三栋建筑；`services.bedRooms['hive-robotics-shop']` 提供骨人修理床 200/天×4 与结盟免费（声望门槛 75 沿用本地既有原型并标注为本地规则）。
- `FACTIONS['旧机器']`：空建筑列表 + 只读资料说明。
- `TOWNS['蜂巢族之村']`：建筑 `['hive-shop','hive-robotics-shop','hive-factory']`；说明蜂巢族住房×2 仅资料。`TOWNS['蜘蛛工厂']`：空建筑 + 仅资料说明。
- `townReference('蜂巢族之村')` 返回 HiveData 的百科资料（不再只限 27 座主要城镇）；`hiveReference(name)` 单独导出。

## 4. NPC 角色与商人（`kenshi-npc-roles.js` `npc-roles-0.6`、`kenshi-merchants.js` `merchants-prototype-0.3`）

- 新角色类型（41 → 45 类型）：`hive_trader`（蜂巢族交易员，merchantType `general`，西部蜂巢族）、`hive_robotics_merchant`（蜂巢机器商人，merchantType `hive_robotics`）、`hive_worker`（工蜂，非商人）、`hive_soldier`（兵蜂，非商人）。
- `PROFILES.hive_robotics`（蜂巢机器人商店）：
  - `ensureMerchantProfile` 生成版本 2 档案，`生成规则:'hive-robotics-wiki-v2'`，固定开币 25000，24 小时刷新。
  - 库存总件数 `60×（0.8~1.2）`；按权重 100:10 分给义肢与维修工具包；4 种经济型义肢按确定性均分；每个义肢批次按确定性种子选择品质（约 70% 为「标准」，其余在「模本/赝品/高/专家」中抽取——**本地原型分配**，资料只写“[模本]~[专家]，多为[标准]”）。
  - `refreshMerchant(state,index)` 统一处理 24 小时刷新（枢纽城黑市酒吧沿用旧规则；蜂巢机器人商店刷新后恢复 25000 现金）；`refreshHubBar` 保持旧语义。
  - 交易买入/卖出沿用既有 `tradeView`/`buy`/`sell`：物品名带品质后缀可被 `KenshiItemMeta` 估值。
- 蜂巢族交易员的 `交易档案` 类型为 `general`（沿用既有综合商店本地原型库存与现金），因为本次页面未给该商店库存清单。

## 5. 城镇动态（`js/kenshi-town-dynamics.js`，`town-dynamics-0.9`）

- `isSupportedTown`：8 座蜂巢族之村默认生成；**蜘蛛工厂永不生成**（即使 `explicitPlaces` 也不生成，`isSpiderFactory` 返回 false）。
- `generateHiveVillage`（本地原型补充）：
  - 蜂巢族交易员 ×1（蜂巢族王子，绑定 `hive-shop` / 蜂巢族商店）；
  - 蜂巢机器商人 ×1（蜂巢族王子，绑定 `hive-robotics-shop` / 机器人商店）；
  - 工蜂 7~11 名（蜂巢族工蜂，绑定 `hive-factory`）；
  - 兵蜂 9 名（蜂巢族兵蜂，绑定 `hive-factory`）。
  - 不生成酒保、杂货店主、通用守卫、居民、酒馆小队或小偷酒吧小队；蜂巢族之村没有酒吧小队。
  - `townRec['蜂巢之村']` 记录编制；4 个 `常驻小队`（交易员/机器商人/工蜂/兵蜂）分别绑定建筑。
- `ensureHiveFactoryStock` / `takeHiveFactoryItem` / `hiveFactoryView`：
  - 在城镇记录 `城镇动态.城镇[placeId].建筑库存['hive-factory']` 生成公共库存：总件数 55×（0.8~1.2）= 44~66，按物品名单确定性等概率分配（**资料未给逐项权重，本地原型**），记录权重来源说明；护甲清单仅记录不生成。
  - 24 小时刷新（按游戏时间 `下次刷新` 判断）；`syncCurrentTown` 进入或跨日时检查并刷新，事件记录。
  - 玩家在工厂建筑面板点击「拿取 <物品>（N）」每次拿 1 件放入行囊（20 种物品上限、可堆叠），库存扣减并写回 `城镇动态`。
- `ensureTownMerchantProfiles` 在原有初始化后调用 `refreshMerchant`，因此蜂巢机器人商店在跨日同步时 24 小时补货。
- `summary.isHiveVillage` 标记蜂巢族之村；`app.js` 城镇动态面板显示 v0.122 说明。

## 6. 建筑服务与界面（`js/kenshi-hub-services.js` `hub-services-0.5`、`js/app.js`）

- `HubServices`：新增 `bedServiceFor(profile, room)` 与 `profile.services.bedRooms[buildingId]`，`rentBed` 不再只限 `kind==='bar'`（酒吧床位语义与文案保持）；机器人商店骨人修理床 200/天×4，骨人种族限定，与西部蜂巢族结盟（声望≥75 本地门槛）免费；`sleepOneHour` 沿用。
- `renderTownBuildingPanel`：
  - `shop` 分支新增非酒吧床位区（租床按钮、结盟免费提示、已租/睡觉按钮）；
  - 新增 `factory` 分支：驻留工蜂/兵蜂数量、库存总件数与基数/刷新规则/拿取按钮、资料护甲清单；
  - 百科参考文案改为“服务型建筑已按本地规则适配为可进入建筑，其余仅资料记录”（v0.118 测试同步）；
  - 蜂巢族之村参考区块显示 4 类 5 栋百科建筑。
- `hubService('takeFactory', name)` 调用 `TD.takeHiveFactoryItem`；`openTrade` 改用 `refreshMerchant`（回退 `refreshHubBar`）；交易弹窗脚注注明蜂巢机器人商店 24 小时刷新。

## 7. 世界书（`user-detailed-v24-hive-village`，总长 178778）

- `势力格局-西部蜂巢族`（id 1121）：追加“本地程序接入（v0.122，按用户提供的 Wiki 页面）”——8 座村庄分布、驻留生成、三栋建筑、机器人商店库存/床位、工厂库存、住房仅资料。
- `禁岛`（id 1063）：追加“本地程序接入（v0.122）”——蜘蛛工厂仅资料记录与库存/特殊物品/宝物清单。
- 版本由 `user-detailed-v23-cannibal-capital-hut` 升为 `user-detailed-v24-hive-village`；`js/kenshi-npc-templates.js` 两处来源版本同步；条目数 166、开币 30 条不变。

## 8. 测试

- 新增 `tests/hive-village-test.js`：资料模块字段、世界地图 8 座与区域分布、城镇档案与百科参考、角色/商人档案、机器人商店库存 60±20%/现金 25000/品质后缀/24 小时刷新/买卖、蜂巢族之村生成（1 交易员 + 1 机器商人 + 7~11 工蜂 + 9 兵蜂）、工厂库存 55±20%/拿取/24 小时刷新、骨人修理床 200×4 与结盟免费、蜘蛛工厂仅资料。
- 新增 `tests/hive-village-ui-test.js`：真实 DOM——面板按钮与百科参考、蜂巢商店交易弹窗、机器人商店交易与买入、骨人修理床租用、工厂拿取与数量刷新、蜘蛛工厂不生成。
- 适配既有测试：模块版本字符串（`npc-roles-0.6`、`merchants-prototype-0.3`、`town-profiles-0.5`、`hub-services-0.5`、`town-dynamics-0.9`）、角色类型数 45、居民规则表、`town-binding-test` 蜂巢族之村例外、`merchant-trade-test` 商店档案数 11、世界书版本/总长/文案、参考区块文案、`vendor-restock-test` 源码断言。
- 全量 **91 套**通过（tests=91 failed=0）。

## 9. 明确边界（未接入 / 本地原型）

- **资料未给**：蜂巢族商店库存清单（用综合商店原型）、工厂逐项权重与单件数量（等概率分配）、机器人商店各义肢/品质分布（本地确定性分配，多为标准）、护甲品级（仅列清单）、机器人商店兵蜂室友数量（不额外生成）、工地/工厂床位（仅注释）。
- **未自动生成**：远部蜂巢族之村（2 处）保持数据/显式开启；蜘蛛工厂即使显式开启也不生成（仅资料）。
- **未接入**：虚荣谷喙嘴兽/喙嘴猩猩追赶与进村庇护机制、蜂巢族交易员排斥玩家西部蜂巢族角色（世界书旧述）、工厂/蜘蛛工厂特殊物品仅生成一次的玩法、蜂巢族工厂护甲掉落、建筑内部场景与家具。
- 蜂巢族之村与 27 座主要城镇一样受同一 `TownDynamics` 自动生成规则管理；旧存档中该地无记录时会自动补生成。
