# AI 交接文档 · Kenshi 大陆 · 废土终端

> 编写日期：2026-12-31；最后更新：2027-01-01
> 应用版本：**v0.128**（tag `v0.128`，修正 v0.126 奔跑经验漏乘 `xpScale=100`；1 级满速快跑每分钟约 +2.005%，并保留时间型逐分钟公式、负重经验/到达速度适配）
> 交接文档：**v0.129**（随 v0.128 一并更新）
> 本次交接文档与 v0.128 应用代码为**本地状态，尚未上传**；远程 `main` 现为 **`cbc8005`（v0.125）**（2027-01-01 16:41 的 push 已更新，GitHub Pages 已核验；此前 v0.98–v0.117 由用户明确授权后以 `--no-verify` 快进推送，pre-push 钩子文件未改；v0.126–v0.129 未上传）。
> 接手前请先读本文档，再读同目录的 [REMAINING_WORK.md](REMAINING_WORK.md)。

## 1. 给接手 AI 的优先事项

1. **先读未完成清单。** [REMAINING_WORK.md](REMAINING_WORK.md) 按优先级列出剩余内容：P0 是已经录入数据但尚未接入机制的部分；P1 是现有原型的主要缺口；P2 是清理、余项与文档。
2. **不要自行编造游戏数据。** 这个项目的用户会持续提供 Kenshi Wiki / 世界书资料。没有来源的数值只能标注为“本地原型/暂定规则/未知”，或先向用户确认。已有数据见 [kenshi-shinobi-thieves.js](js/kenshi-shinobi-thieves.js)、[kenshi-town-taxonomy.js](js/kenshi-town-taxonomy.js)、[kenshi-trade-cultures.js](js/kenshi-trade-cultures.js)。
3. **不要把“数据已录入”说成“机制已实现”。** 当前最容易误解的两块：
   - 忍者小偷/盗贼塔：v0.100 已接入会员、塔内免费床、本地简化训练设施、塔内忍者商人 50% 商店（12h 补货、收违禁品与赃物）与赃物标记；v0.104 已接入塔内常驻 NPC（进入盗贼塔时生成、绑定 `thieves-tower`）、控制派系城镇额外并存的「忍者小偷酒吧小队」（绑定城镇整体、每日刷新）与 7 区域每日每区域 35% 概率的野外流浪刺客（`wilderness` 绑定）；v0.106 已接入行会整形师（整形外科医生行会 / Guild Plastic Surgeon）——会员在盗贼塔内可与他免费整形、改变性别与改名（改造范围仅外貌与性别，另可改名；本地原型不扣费不推进时间，不改种族/年龄/属性/物品），并录入用户提供的角色资料与专属 `战斗档案` 模板；v0.108 已接入塔内 4 层楼层切换、结构化家具、驻塔人物楼层/家具本地原型绑定（关系 `楼层`/`家具`、`本地生成.楼层/楼层名称/家具/家具名称/站位/楼层分配`、小队 `楼层分布`）、旧档回填与各服务楼层门槛（入会/商店一层、训练/整形二层、床三层、露营床顶楼；`reason:'floor'`）；v0.110 把同一套绑定延伸到地点页通用人物列表与 NPC 互动——新增 `KenshiThievesGuild.residentAccess(state, relation)`（塔外 `not-tower`、跨层 `floor`、同层才 `ok`），「当前位置 NPC」只列当前楼层塔内人物并显示 `楼层 / 家具`（标注本地原型），其他楼层人物归入「已知行踪」并标注楼层，交谈/观察/询问/偷窃/暗杀/攻击在塔外或隔层被本地拦截。**仍未接入**：原版训练速率/人数概率、`RELATIONS` 消费、原版楼层/楼梯脚本与 NPC 逐层巡逻、原版精确楼层分布/耗时、按楼层变化的对话或战斗；忍者商人与行会整形师仍不建通用 `交易档案`（忍者商人交易仍只走塔内 50% 商店）。详见第 7.1/7.6/7.7 节与 [docs/thieves-npcs-v0.104.md](docs/thieves-npcs-v0.104.md)、[docs/surgeon-service-v0.106.md](docs/surgeon-service-v0.106.md)、[docs/tower-floors-v0.108.md](docs/tower-floors-v0.108.md)、[docs/tower-floor-access-v0.110.md](docs/tower-floor-access-v0.110.md)。
   - 城镇分类/小队模型：v0.102 已把 `KenshiTownDynamics` 迁到 schema v2——居民小队按建筑绑定（酒保→酒吧、杂货店主→杂货店、警卫→城镇守备、居民→小型住宅，后两者中的建筑为逻辑建筑）、酒吧小队绑定城镇整体（保留每日刷新原型）、旧档自动迁移、`isSupportedTown` 按分类判定（默认仍只生成 `major-town` 与特殊三城）；v0.104 在其上新增 `tower`/`thieves-bar`/`wild` 三类小队与 `城镇动态.野外[regionId]` 记录；v0.108 塔内小队增 `楼层分布`、塔内人物关系增楼层/家具字段（`town-dynamics-0.5`）；v0.112 升 `town-dynamics-0.6`：食人族控制地点改用食人族据点生成（`FACTIONS['食人族']` 建筑为空；食人族之都按本地原型编制生成 15 名食人族，不生成酒保/杂货店/守卫/居民/酒馆小队；其他食人族地点仅 `explicitPlaces` 显式开启时生成，`summary.cannibalStronghold`）；v0.118 再升 `town-dynamics-0.7` 并配合 `town-profiles-0.4` / `hub-services-0.4`：27 座主要城镇按 Wiki 建筑清单派生可进入服务型建筑（数量按资料展开为编号建筑，如 酒吧1/酒吧2），城镇动态按建筑类别生成店主（每类商店每城 1 名本地原型店主，绑定该类第一间建筑；恒城酒保→酒吧1、蒙格勒科技商人→机器人工作坊、鲨鱼村鱼与毒品贩子→黑市商人），无城镇档案地点仍用旧 1 酒保 + 1 杂货店主；进入商店建筑面板显示店主与「与店主交易」按钮；守卫 2–4、居民 1–3 不变；v0.124 升 `town-profiles-0.6`：默认通用建筑只保留给 `叛军基地`（仅酒吧）与 4 处 `中继站`（酒吧 + 小型住宅），其余 210 个无档案地点（侦查岗、古代实验室等）改为仅资料、不再显示/进入通用酒吧或小型住宅，也不能在空酒吧租床；`叛军基地` 动态仍为旧 1 酒保 + 1 杂货店主。**仍没有**：逐城镇覆盖数据（`覆盖: null`/`not-captured`）、次要前哨/巢穴自动生成、奴隶商店/非服务建筑进入、食人族野外小队与攻击/绑架/囚笼/烹饪坑行为；v0.116 补入 Kenshi Wiki 27 座主要城镇资料（`KenshiTownData` 只读档案 + `TownProfiles.townReference`，建筑面板展示百科建筑/商店清单；卡特龙流亡者/鱼岛/南部蜂巢族无可进入建筑）。详见第 7.3/7.4/7.5/7.7/7.9 节与 [docs/town-binding-v0.102.md](docs/town-binding-v0.102.md)、[docs/thieves-npcs-v0.104.md](docs/thieves-npcs-v0.104.md)、[docs/cannibals-v0.112.md](docs/cannibals-v0.112.md)、[docs/town-data-v0.116.md](docs/town-data-v0.116.md)、[docs/town-services-v0.118.md](docs/town-services-v0.118.md)。
   - 食人族（Cannibals，v0.112；v0.114 补全斯卡夫种族）：新建 `js/kenshi-cannibals.js`（v0.114 升 `cannibals-data-0.2`，只读数据）录入派系关系/行为/区域/城镇/村庄建筑、两个种族（`食人族` 与 `食人族斯卡夫`；v0.114 起斯卡夫为独立完整资料，不再沿用食人族身体）、6 个角色（食人族/干瘦食人族/食人族领袖/大力士罐头人/肉大人/食人族大巫）的属性技能范围、武器（古人三档/未知低档）、护甲（锡罐/神圣胸甲 [标准] 5% [高]）与悬赏（10,000/20,000/30,000/40,000，`通缉派系` 多派系记录），以及 `TOWN_ROSTERS` 本地原型编制。`KenshiCombatData` 升 `combat-prototype-0.5-cannibal-skav-race`（新增两种族，不可选开局；斯卡夫部位生命 头部 100、其余 80）；`KenshiNpcRoles` 升 `npc-roles-0.5`（41 个类型）；`KenshiCombatNpc` 新增 `profileFromCannibal`（`profileSource:'user-cannibal-data'`）；`KenshiTownProfiles` 升 `town-profiles-0.2`。**仍未接入**：食人族攻击路人、绑架昏迷可食用角色、囚笼、烹饪坑处决、干瘦食人族就近囚禁、野外小队（6~25 人/3 区域）、大力士罐头人事件、食人族之村等次要地点自动生成、种族速度/天气/经验倍率/分种族断肢。详见第 7.8 节与 [docs/cannibals-v0.112.md](docs/cannibals-v0.112.md)、[docs/cannibal-skav-race-v0.114.md](docs/cannibal-skav-race-v0.114.md)。v0.120 按用户提供的食人族之都页面补入 `CAPITAL_LANDMARKS`（食人族大巫的小屋）与 `SPECIAL_ITEMS['俘虏日记']`（只读资料：小屋不开放进入、不生成物品/拾取/日志界面），详见 [docs/cannibal-capital-v0.120.md](docs/cannibal-capital-v0.120.md)。
4. **每次改动运行全量测试。** 当前 92 套测试全部通过；新增测试文件后更新 README 的测试数量与阶段文档。
5. **上传需要用户明确说“上传”。** 仓库带有阻止所有推送的本地 `pre-push` 钩子；只在用户明确授权后推送，不要删除/修改钩子，不要擅自用 `--no-verify`。2027-01-01 用户明确说“推送吧，先跑一遍再推”后，已先跑全量测试（87 套通过）再用 `git push --no-verify origin HEAD:refs/heads/main` 快进推送 v0.98–v0.117（钩子文件未改）；之后仍需新的明确授权才能再次推送。详见第 11 节。

## 2. 仓库、线上地址与当前 Git 状态

| 项目 | 值 |
| --- | --- |
| 本地仓库 | `D:\kenshi-terminal - 交互游戏` |
| GitHub 仓库 | <https://github.com/1KMJTIO194/kenshi-terminal> |
| 线上（GitHub Pages） | <https://1kmjtio194.github.io/kenshi-terminal/> |
| 当前分支 | `feature/world-map-xp` |
| 应用 HEAD | tag `v0.128`（原版时间型奔跑经验修正为百分比单位、负重适配，本地未上传） |
| 文档 HEAD | tag `v0.129`（交接/存留文档同步，本地未上传） |
| 本地 `main` | `cbc8005`（v0.125；已与已验证的远端同步） |
| `origin/main` | `cbc8005`（v0.125，2027-01-01 16:41 推送并经 Pages 核验） |
| 工作区 | 交接文档提交后应为干净状态（`.workbuddy/` 为未跟踪项目日志目录） |

分支历史说明：远程 `main` 在 2026-12-31 曾被改为从 v0.76 快进上传；v0.96、v0.97 均通过 `HEAD:refs/heads/main` 快进推送。之后 v0.98–v0.117 先以本地提交累积；2027-01-01 用户明确说“推送吧，先跑一遍再推”后，跑完全量 87 套测试并用 `--no-verify` 把 `feature/world-map-xp` 的 `f81394c` 快进推送到 `origin/main`（未推送标签，pre-push 钩子未改）。随后 2027-01-01 16:41 的 push 将远程 `main` 更新为 `cbc8005`（v0.125），已由 GitHub Pages 核验；本地 v0.126/v0.127 为已修正的中间版本，v0.128 应用 / v0.129 交接文档尚未上传。不要 force-push，不要覆盖远程历史。

## 3. 项目定位与工作方式

- **产品**：纯前端 AI 互动文字 RPG。AI 负责叙事，本地确定性 JavaScript 负责战斗、技能/经验、医疗、商人、建筑、城镇动态、世界资料等规则。
- **技术栈**：原生 HTML/CSS/JavaScript，无构建步骤、无后端、无 `package.json`。浏览器直接用 `fetch` 调用用户配置的 OpenAI 兼容 API。
- **数据入口**：`index.html` 按固定顺序加载所有脚本；`js/app.js` 是 UI 总控；`varMgr` 管理 MVU 状态；会话和状态在 IndexedDB。
- **重要原则**：
  - 本地规则函数不调用 AI；本地交易、医疗、战斗结果写回后由程序展示。
  - AI 只写允许的 MVU 字段，不允许直接决定本地交易/战斗/医疗结算。
  - 大多数计算模块接受输入状态、返回新状态（`clone` 后修改），不原地改输入。
  - UI 中文；用户对“显示/数据与说法不一致”很敏感，必须写清楚已实现与未实现。

## 4. 本机环境与运行命令

本次工作的本机路径（另一台机器请按实际环境替换）：

- Node：`F:\install\node\node.exe`
- Git：`F:\AI生图\sd-webui-aki-v4.10\git\cmd\git.exe`
- 测试用 JSDOM：`D:/角色卡生成器/node_modules/jsdom`
- 本地仓库：`D:\kenshi-terminal - 交互游戏`

项目没有依赖管理文件；测试脚本是普通 Node 脚本。UI 测试（例如 `tests/hub-shack-ui-test.js`、`tests/limb-cut-ui-test.js`）把 `require('D:/角色卡生成器/node_modules/jsdom')` 写成绝对路径，复制到别的机器时需安装 JSDOM 或调整路径。

### 全量测试（PowerShell）

```powershell
$node = 'F:\install\node\node.exe'
$root = 'D:\kenshi-terminal - 交互游戏'
$tests = Get-ChildItem -LiteralPath "$root\tests" -Filter '*-test.js'
$bad = @()
foreach ($f in $tests) {
  $o = & $node $f.FullName 2>&1
  if ($LASTEXITCODE -ne 0) { $bad += $f.Name; "FAILED: $($f.Name)" }
}
"tests=$($tests.Count) failed=$($bad.Count)"
$bad -join ', '
```

截至交接：**92 套全部通过**。检查语法可对修改文件单独运行 `node --check <file>`。

### 本地运行

可直接打开 `index.html`，或用任意静态服务器（`python -m http.server 8080` / `npx serve .`）。线上站点由 `main` 分支根目录发布，`.nojekyll` 已在仓库。

## 5. 脚本加载顺序（修改/新增模块前必读）

`index.html` 中当前脚本顺序：

```text
js/kenshi-yaml.js
js/kenshi-mvu.js
js/kenshi-story-summary.js
js/kenshi-data.js
js/kenshi-lorebook-rolebook.js
js/kenshi-presets.js
js/kenshi-world-data.js
js/kenshi-atlas.js
js/kenshi-world-context.js
js/kenshi-shinobi-thieves.js
js/kenshi-cannibals.js
js/kenshi-town-taxonomy.js
js/kenshi-town-data.js
js/kenshi-town-profiles.js
js/kenshi-skills.js
js/kenshi-locale.js
js/kenshi-combat-data.js
js/kenshi-nutrition.js
js/kenshi-injury.js
js/kenshi-weapon-moves.js
js/kenshi-limbs.js
js/kenshi-backpacks.js
js/kenshi-items.js
js/kenshi-item-meta.js
js/kenshi-trade-cultures.js
js/kenshi-npc-templates.js
js/kenshi-npc-roles.js
js/kenshi-vendor-economy.js
js/kenshi-merchants.js
js/kenshi-medical.js
js/kenshi-hub-services.js
js/kenshi-skill-formulas.js
js/kenshi-travel.js
js/kenshi-bleeding.js
js/kenshi-animal-combat.js
js/kenshi-combat.js
js/kenshi-combat-npc.js
js/kenshi-combat-npc-ai.js
js/kenshi-progression.js
js/kenshi-npc-progression.js
js/kenshi-thievery.js
js/kenshi-town-dynamics.js
js/kenshi-thieves-guild.js
js/kenshi-local-receipts.js
js/app.js
```

模块通常使用 UMD 写法：Node 下 `require` 依赖并导出；浏览器下挂到 `window.Kenshi*`。新增模块必须同时处理这两条加载路径，并在 `index.html` 中放在依赖之后。`KenshiTownProfiles` 依赖 `WorldData`、`ShinobiThieves`、`TownTaxonomy`；`KenshiHubServices` 依赖 `Medical`、`TownProfiles`。顺序改错会导致 UI 测试或真实页面加载失败。

## 6. 数据流与状态约定

### 6.1 存档与 MVU

- `varMgr` 读取/保存当前 MVU 状态；常见顶层字段：
  - `角色信息`（姓名、种族、性别、位置、时间、天气等）
  - `生命状态`（健康值、饱食、疲劳、开币等）
  - `身体部位状态`（七部位 `value/max/status/wounds`；`wounds = {cut, blunt, untyped, treated, stun, splint}`）
  - `装备状态`、`物品栏`、`属性与技能`
  - `人际关系`（本地生成的 NPC/店主/守卫/酒客等；可带 `战斗档案`、`交易档案`、`本地生成` 元数据）
  - `任务与声望.阵营声望`（如 `忍者商人: {value:75, desc:'结盟'}`；v0.100 起入会会把 `忍者小偷` 写为 `{value:100, desc:'崇敬'}`，会员身份仍看 `任务与声望.帮派会员.忍者小偷.加入`）
  - `场景状态`（当前建筑 `当前建筑`、`住宿` 等）
  - `城镇动态`（TownDynamics 的持久化数据）
- 本地函数通常返回 `{ ok, state, message, reason, ... }`；UI handler 用 `varMgr.setState(result.state)` 写回并记录 receipt。
- 新增状态字段时，必须考虑旧存档缺省值、读档/迁移、JSON 导出、IndexedDB、AI MVU 契约，以及是否会影响 `syncLastAssistantSnapshot`。

### 6.2 本地规则与 AI

AI 负责叙事和允许的 MVU 更新；本地模块负责战斗、交互、交易、医疗、建筑等。不要用 AI 提示词替代本地结算，也不要在本地函数里偷偷调用 API。用户对“AI 重复发经验/编数值”很敏感。

## 7. 最近建立的城镇/派系/建筑数据链（v0.93–v0.124）

这是当前项目最需要小心接续的部分。链路：

```text
WorldData (261 地点, 70 区域)
  → TownTaxonomy.classify (广义城镇 + 暂定子分类)
  → TownProfiles.resolve (默认 → 地点派系 → 城镇 → 酒吧所属派系政策；v0.112：FACTIONS['食人族'] 建筑为空；v0.118：27 城按 Wiki 建筑清单派生服务建筑与 shopRoles)
  → app.js renderTownBuildingPanel (建筑面板；v0.118：shop 建筑显示店主与 openTrade 按钮，bar 显示酒吧店主)
  → HubServices 0.4 (进入/离开/租床/睡觉/棚屋床；进入盗贼塔时另调 TownDynamics.ensureTowerResidents 与 ThievesGuild.resetFloor；v0.118：支持编号建筑名)
  → TownDynamics v2 (v0.102：按分类开关生成；居民小队绑定建筑、酒吧小队绑定城镇整体)
  → TownDynamics 0.7 (v0.104：依赖 ShinobiThieves；A 塔内小队 / B 小偷酒吧小队 / C 野外流浪刺客；v0.106：整形外科医生行会描述与物品栏；v0.108：塔内人物楼层/家具/站位字段与小队 楼层分布、旧档回填；v0.112：依赖 Cannibals；食人族之都改为食人族据点，其他食人族地点仅显式开启；v0.118：店主按 TownProfiles.shopRolesForTown 生成并绑定到建筑实例)
  → ThievesGuild 0.4 (v0.100：盗贼塔入会/免费床/训练/忍者商人商店/赃物标记；v0.106：surgeryView/reshape 行会整形师免费整形/改性别/改名；v0.108：floorView/goFloor/resetFloor 楼层切换与各服务 floor 门槛；v0.110：residentAccess 塔内人物同层互动门槛)
  → CombatNpc 0.2 (v0.106：profileFromGuildSurgeon，只读依赖 ShinobiThieves；v0.112：profileFromCannibal/cannibalRoleOf 只读依赖 Cannibals)
  → TownData 0.1 (v0.116：Kenshi Wiki 27 座主要城镇英文名/派系/区域/简介/建筑商店清单/来源；被 TownProfiles 只读消费)
  → TownProfiles 0.4 (v0.116：resolve 附加 townReference/profile.reference；v0.118：WIKI_BUILDING_MAP、16 个 shop 模板、deriveTownBuildings/shopRolesForTown、编号实例 building/buildingByName、27 城派生 TOWNS)
  → Cannibals 0.2 (v0.112：派系/种族/6 角色/村庄建筑/据点编制；v0.114：食人族斯卡夫 Cannibal Skav 独立种族数据；被 TownProfiles、NpcRoles、CombatNpc、TownDynamics 只读消费)
```

`KenshiMerchants`、NPC 模板/角色、贸易文化各自仍独立，**还没有统一读取全部城镇档案**；v0.118 起店主生成读取 `TownProfiles.shopRolesForTown`，店主的交易内容仍走 `KenshiMerchants.PROFILES` 精简模板。

### 7.1 `js/kenshi-shinobi-thieves.js`（v0.95 建档，当前 `shinobi-thieves-data-0.3`，纯数据）

全局 `window.KenshiShinobiThieves`。目前导出：

   - `SURGEON`（v0.106）：整形外科医生行会 / 行会整形师（Guild Plastic Surgeon）资料——5 个资料种族、50% 女性、属性/技能范围（`灵巧性→敏捷`、`知觉→感知`、`撬锁→开锁`；`1±3` 夹到 `[1,4]`；`科学/耕作/烹饪 1.2` 取 1；`智力/魅力` 资料未给，本地回退 3）、古人制造 3 档忍者之刃、护甲赝品（15% 标准）、五件防具、`基础急救包×1`、`service: {free:true, scope:['外貌','性别'], also:['改名']}`。v0.106 已接入服务（见下）。
   - `TOWER_PLACEMENT`（v0.108）：本地原型固定分配表——`localPrototype:true`、`note`、`serviceFloors:{membership:1,shop:1,training:2,bed:3,campBed:4,surgery:2}`、`stairsSpot:'楼梯口'`、`residents`（`thieves_leader`/`shinobi_trader` → 第一层 `table` 桌子 桌旁；`surgeon_guild` → 第二层 无家具 训练区旁；`thief` 4 项轮换 凳子/桌子/床/露营床；`ninja_guard` 4 项轮换 各层楼梯口）。
- `FACTION` / `TOWER` / `TOWER_TOWNS` / `BAR_SQUAD_CONTROLLERS` / `WILD_REGIONS` / `RACE_WEIGHTS` / `RELATIONS` / `MEMBERSHIP`。
- 8 座有盗贼塔的城镇：`阿德马克、科隆斯城、开顿城、赫夫特城、恒城、蒙格勒、枢纽城、小巴泰镇`。
- 入会费 10,000 开币、由小偷头头办理；会员权益（床、训练设施、忍者商人与整形外科医生服务）；未结盟限制。
- 塔内居民、四层设施（第一层至顶楼；v0.108 起 `TOWER.floors[].furniture` 结构化：桌子×2/凳子×4/露营床×6 为 `countBasis:'local-prototype'` 带 `countNote`，暗杀人形模型×1/训练模型×2/锁匠训练盒×2/床×3 为 `countBasis:'reference'`，训练项带 `skill`）、库存/生成比例、商人规则（价格倍率 0.5、现金公式、库存数量/补货/赃物与违禁品）等。
- 详细字段与未接入项见 [docs/shinobi-thieves-data-v0.95.md](docs/shinobi-thieves-data-v0.95.md)。
- **v0.100 已接入**（见 [docs/thieves-guild-v0.100.md](docs/thieves-guild-v0.100.md)）：`KenshiThievesGuild` 模块实现 8 座有塔城镇盗贼塔内的会员入会、会员免费床、三座训练设施、忍者商人 50% 商店（12h 补货/收违禁品与赃物）；建筑面板按会员状态显示对应按钮。
- **v0.104 已接入**（见 [docs/thieves-npcs-v0.104.md](docs/thieves-npcs-v0.104.md)）：`KenshiTownDynamics` 直接消费本模块数据——`TOWER.residents.tower`（A 塔内常驻 NPC）、`BAR_SQUAD_CONTROLLERS`（B 控制派系城镇额外并存的酒吧小偷小队）、`WILD_REGIONS` 与 `TOWER.residents.wild`（C 野外流浪刺客，35%/区域/日）、`RACE_WEIGHTS`（种族加权）。
- **v0.106 已接入**（见 [docs/surgeon-service-v0.106.md](docs/surgeon-service-v0.106.md)）：`SURGEON` 数据被 `KenshiCombatNpc.profileFromGuildSurgeon`（塔内行会整形师专属 `战斗档案`，`stationedTemplate: 'guild-plastic-surgeon-v1'`，`profileSource: 'user-shinobi-surgeon'`）、`KenshiTownDynamics`（行会整形师关系描述/想法/`物品栏`）与 `KenshiThievesGuild.surgeryView/reshape`（服务范围/免费规则）消费；模块版本升 `shinobi-thieves-data-0.2`。
- **v0.108 已接入**（见 [docs/tower-floors-v0.108.md](docs/tower-floors-v0.108.md)）：`TOWER.floors[].furniture` 被 `KenshiThievesGuild.floorList/floorView` 与 `KenshiTownDynamics.towerPlacementFor`（校验引用家具存在于对应层）消费；`TOWER_PLACEMENT` 被 `KenshiTownDynamics`（关系楼层/家具/站位本地原型分配与回填）与 `KenshiThievesGuild.serviceFloors/currentFloor/goFloor/join/reshape/sleepInTower/trainFacility/buyItem/sellItem`（服务楼层门槛）消费；模块版本升 `shinobi-thieves-data-0.3`。**仍没有**：`RELATIONS` 关系数据消费、原版逐城生成概率/人数、原版楼层/楼梯脚本与逐层巡逻、原版外貌贴图/耗时（当前均为明确标注的本地原型）。

### 7.2 `js/kenshi-town-taxonomy.js`（v0.98，纯数据）

全局 `window.KenshiTownTaxonomy`。导出：

- `TOWN_DEFINITION`：用户提供的 Wiki 广义城镇定义。
- `TOWN_SUBCATEGORIES`：`major-town` 主要城镇、`minor-outpost` 次要前哨、`nest` 巢穴。
- `SQUAD_TYPES`：`resident`（绑定建筑，含酒吧老板及护卫）、`bar`（绑定城镇整体，随城镇刷新，区域卸载不消失）、`wild`（不绑定城镇）。
- `COVERAGE_MODEL`：城镇覆盖结构；`dataStatus: 'not-captured'`，**没有逐城镇覆盖值**。
- `classify(place)` / `withTaxonomy(place)` / `allPlaces()` / `countBySubcategory()`。
- 当前 261 地点全部 `town: true`；暂定地图类型映射：type 2 → 主要城镇（27 个），type 0 → 巢穴（当前快照 0 个），其他已知类型 → 次要前哨（234 个）。映射带 `provisional: true`，不要把它说成原版逐地点分类。
- 详见 [docs/town-taxonomy-model-v0.98.md](docs/town-taxonomy-model-v0.98.md)。

### 7.3 `js/kenshi-town-profiles.js`（v0.93，当前 `0.6` 版，v0.112 注册食人族派系，v0.116 接入 Wiki 城镇资料，v0.118 派生 27 城服务建筑与店主角色，v0.122 蜂巢族之村，v0.124 收紧通用默认建筑）

全局 `window.KenshiTownProfiles`。结构：

- `BUILDINGS` 注册表：`bar` 酒吧（kind `bar`，`shopType:'bar'`，`roleId:'bartender'`）、`thieves-tower` 盗贼塔（kind `thieves-guild`）、`small-residence`、`small-shack`（kind `shack`）；v0.118 新增 16 个 `kind:'shop'` 模板（`general-shop`/`weapon-shop`/`ranger-shop`/`armour-shop`/`clothing-shop`/`headgear-shop`/`boot-shop`/`mechanical-shop`/`robotics-shop`/`robotics-workshop`/`tech-workshop`/`tech-hunter-shop`/`travel-shop`/`farm-shop`/`bakery`/`fish-drug-shop`），各带 `shopType` 与 `roleId`（商人角色）。
- `WIKI_BUILDING_MAP`（v0.118 导出）：Wiki 英文建筑名小写归一化 → 本地模板 id（9 种酒吧变体→`bar`、盗贼塔两种→`thieves-tower`、小棚屋两种→`small-shack`、各商店变体、游侠/铁匠→武器类、科技类→tech 类、`fish and drugs seller`→`fish-drug-shop`）；警察局/发电站/兵营/贵族宅邸/神殿/王座/仓库/农场/矿机/奴隶商店/派系总部/囚笼与废墟等不在表中（仅资料）。
- `building(id)` / `buildingByName(name)`（v0.118）：支持实例 id `模板#n`（`bar#2` → 名称 `酒吧2`，带 `baseId`/`instanceIndex`）与编号名称；`buildingByName('酒吧2')` 返回实例副本；未知返回 `null`。
- `DEFAULT_PROFILE`：通用建筑 `['bar','small-residence']`（v0.124 起仅用于无档案建筑但受支持的地点 / 未匹配区域回退）；默认酒吧床位（露营床 25×4、床 50×8、骨人修理床 200×8）；默认小棚屋倍率 8；默认说明文案。
- `GENERIC_FALLBACK_PLACES`（v0.124 新增并导出）：`叛军基地: ['bar']`（用户确认只有一个酒吧）、`中继站: ['bar','small-residence']`。
- **v0.124 通用建筑收紧**：`resolve()` 在合并后判断 `place && !hasProfileBuildings`：命中 `GENERIC_FALLBACK_PLACES` 用其建筑列表；否则 `profile.buildings=[]`、备注「该地点暂无本地建筑资料，不开放通用酒吧/商店/小型住宅（仅资料记录）。」、`layers=[{type:'data-only',...}]`。无匹配地点（`place===null`）保留旧默认；`hasProfileBuildings` 看 `townData.buildings` 或 `factionData.buildings` 是否为数组。全图 210 个地点因此变为仅资料。
- `FACTIONS`：`忍者商人`（酒吧结盟免费规则，reputation 75）、`忍者小偷`（由 `ShinobiThieves.factionProfile()` 注入，只是数据，不是控制任何地图地点的派系）、`食人族`（v0.112 由 `Cannibals.factionProfile()` 注入：`buildings: []`，食人族控制地点不开放通用酒吧/商店/住宅建筑；食人族之都由 `KenshiTownDynamics` 生成据点成员）。
- `TOWNS`：`枢纽城`（`bar`,`thieves-tower`,`small-shack`；酒吧 owner `忍者商人`）；v0.116 新增 `卡特龙流亡者`、`鱼岛`、`南部蜂巢族` 空建筑档案（`buildings: []`）；v0.118 由 `TownData` 自动派生其余 27 座主要城镇的 `{buildings:[实例 id...], derivedFromWiki:true, notes}`（`buildings` 按 Wiki 顺序、数量 >1 时编号如 `bar#1`/`bar#2`，店主类别绑定该类第一间；`食人族之都` buildings 为空且沿用食人族派系 notes；`南部蜂巢族` 无服务建筑为空）；`Shinobi.TOWER_TOWNS` 仅作兜底（若派生列表缺 `thieves-tower` 则补上）。
- **v0.116 Wiki 城镇资料接入**：依赖 `KenshiTownData`；新增只读 `townReference(name)` 并导出；`resolve()` 额外返回 `townReference`（副本）与 `townReferenceConfigured`，并在 `profile.reference` 写入同一资料副本；不改 `layers`、不改既有建筑/床位/免费规则；非 27 座主要城镇 `townReference: null`。
- **v0.118 服务建筑派生**：导出 `deriveTownBuildings(ref)`（按 `WIKI_BUILDING_MAP` 累计数量 → `ids` 与 `roles`）与 `shopRolesForTown(name)`（有 `TOWNS` 档案的城镇返回按 `roleId` 去重的 `[{roleId, shopType, buildingId, buildingName, baseId}]`；无档案返回 `null` 供旧回退）；`resolve()` 返回值新增 `shopRoles`（由实际生效的 `profile.buildings` 计算，尊重 `townProfile` 内联覆盖）；建筑验证使用 `building(id)` 以接受 `模板#n`。
- `merge` 规则：对象递归合并，数组整体替换；未知/重复建筑 id 被忽略并生成 `warnings`。
- `resolve(stateOrLocation, options?)` 返回：
  - `rawLocation/place/region/townName/factionName/townLabel/factionLabel`
  - `settlement`（来自 TownTaxonomy；区域单独匹配时为 `null`）
  - `townConfigured/factionConfigured/barOwnerFaction`
  - `townProfile/factionProfile/profile/buildings/shopRoles/layers/warnings`
  - `layers` 顺序：`default` → `faction` → `town` → `bar-owner-faction`（若适用）。
- `BUILDINGS` 与 `TOWNS`、`FACTIONS`、`WIKI_BUILDING_MAP` 导出的是副本；修改返回值不应污染源数据。
- 城镇/派系档案目前驱动建筑面板、HubServices 的床位/棚屋规则、`KenshiThievesGuild` 的塔判定，以及 `KenshiTownDynamics` 的分类（经 `settlement`/Taxonomy）、`BUILDINGS`/`building` 名称与 v0.118 的店主生成（`shopRolesForTown`）；**没有迁移**：逐店库存/价格/补货、人口/守卫数、显式城镇档案对生成编制的完全覆盖。
- 详细字段见 [docs/town-faction-profiles-v0.93.md](docs/town-faction-profiles-v0.93.md)、[docs/hub-remove-residence-v0.94.md](docs/hub-remove-residence-v0.94.md)、[docs/town-services-v0.118.md](docs/town-services-v0.118.md)、[docs/data-only-places-v0.124.md](docs/data-only-places-v0.124.md)。

### 7.4 `js/kenshi-hub-services.js`（`hub-services-0.4`，v0.118 支持编号建筑名）

全局 `window.KenshiHubServices`。调用 `TownProfiles.resolve`。导出：

- `availableBuildings(state, options?)`：当前档案允许的建筑名（实例名称，如 `酒吧1`、`游侠商店`）。
- `enter(state, name, options?)` / `leave(state)`：进入/离开建筑；已知但当前城镇未开放的建筑返回 `reason: 'location'`；未知建筑返回 `reason: 'building'`（v0.118 起已知建筑名判断同时使用 `TownProfiles.buildingByName`，因此 `酒吧2` 这类编号名称未开放时返回 `location` 而不是 `building`）。
- `rentBed(state, type, options?)`：从档案 `services.bar.beds` 读取 `type/price/multiplier/race`；仅 `kind === 'bar'` 的建筑可用（编号酒吧同样可用）；结盟免费条件来自 `services.bar.freeBedAlliance`；住宿写入 `场景状态.住宿`，并写 `机械床` 标志。
- `sleepOneHour(state)`：按住宿记录恢复，`机械床` 标记决定是否走骨人修理床逻辑；旧存档缺字段时按类型名回退。
- `sleepShackBed(state, options?)`：要求当前档案开放且 `kind === 'shack'`，倍率来自 `services.shack.freeBedMultiplier`。
- 只支持酒吧/小棚屋的服务。`thieves-tower` 的进入/离开仍由 HubServices 处理；进入后 app 调用 `KenshiThievesGuild.syncTower` 初始化/补货货架、调用 `KenshiTownDynamics.ensureTowerResidents` 生成/补齐塔内常驻 NPC（v0.106 起），并在 v0.108 起调用 `KenshiThievesGuild.resetFloor` 把 `当前楼层` 归一到第一层；塔内动作走 `ST.ui.thievesGuild`（见 7.6）。v0.118 的 `shop` / `bar` 建筑由 `ST.ui.hubService('enter', 名称)` 进入，交易走 `ST.ui.openTrade(关系索引)`。

### 7.5 `app.js` 建筑面板

- `renderTownBuildingPanel(state, ctx)`：由 `renderLocation()` 调用，使用 `TownProfiles.resolve(s)`。
- 未进入建筑：显示城镇/派系 badge、建筑按钮（带 description title，v0.118 每个编号建筑一个按钮如 `进入酒吧1`）、`profile.notes`；v0.116 起若有 `ctx.townReference` 另显示 `townReferenceHtml(ctx.townReference)`：`百科城镇资料（Kenshi Wiki）：<EnglishName> · <FactionEnglish> · 区域 <中文>（<英文>）`、简介、`百科建筑与商店：…`（v0.118 起追加“服务型建筑已按 v0.118 本地适配为可进入建筑，其余仅资料记录”；无建筑时显示 `buildingsNote` 或“资料未列出商店或可进入建筑。”）；资料本身不生成按钮。
- 酒吧（kind `bar`）：v0.118 起在床位区块前显示 `酒吧店主：<姓名>（<角色标签>；本地原型每城 1 名酒保[；绑定在「酒吧1」，进入同类酒吧都可找这位店主交易]）` 与 `与酒吧店主交易（<姓名>）` 按钮（`ST.ui.openTrade(index)`）；随后仍显示 `profile.services.bar.beds` 床位按钮、`freeBedAlliance` 结盟提示与住宿状态。
- 商店（kind `shop`，v0.118）：显示 `roomDef.description`、`店主：<姓名>（<角色标签>[；本地原型每类店主 1 名，绑定在「<绑定建筑名>」，进入同类任一店铺都可找这位店主交易]）` 与 `与<店主>交易` 按钮；尚未生成店主时显示“进入城镇后会自动生成”。店主由模块内 `townMerchantInfoForRole(state, ctx, roleId)` 在 `人际关系` 中按 `本地生成.角色 === roleId` 与城镇 id 查找。
- 小棚屋（kind `shack`）：显示免费倍率和“睡棚屋床1小时（免费×N）”。
- 其他 kind（包括 `thieves-guild`）：`thieves-guild` 在 v0.100 由 `renderThievesTowerBody(state)` 渲染入会/床/训练/忍者商人面板；v0.106 起会员且塔内已有行会整形师时另渲染“与<姓名>（行会整形师）对话”表单（`#towerSurgeryName` / `#towerSurgeryGender` / `#towerSurgeryLooks`）；v0.108 起 `renderThievesTowerBody` 重写为按当前楼层渲染（楼层按钮 + 上楼/下楼、`当前楼层：<label>`、本层设施与家具、`本层驻塔人物（本地原型楼层/家具分配）：…`，按层显示入会/商店/训练/床/露营床/整形表单）；其余未识别 kind 仍只有“离开建筑”。
- **城镇动态面板（`renderTownDynamicsPanel`）**：v0.118 页脚改为说明“v0.118 起 27 座主要城镇的店主按 Kenshi Wiki 建筑清单生成，每类商店 1 名店主并绑定该类第一间可进入建筑；无城镇档案的地点仍按酒保→酒吧、杂货店主→杂货店…”，并自动列出新店主小队与绑定（如 `恒城武器店小队 → 武器商店`）。
- **通用人物列表与互动门槛（v0.110，`renderLocation` / `locationNpcAction` / `attackLocationNpc` / `attemptLocalStealth`）**：模块内辅助 `towerResidentAccess(state, rel)` 调用 `KenshiThievesGuild.residentAccess`。`renderLocation` 的 `here` 过滤要求 `residentAccess.ok`——塔外或非当前楼层的塔内人物不再列为「当前位置 NPC」；人物卡为塔内人物加一行 `楼层 / 家具：第一层 · 桌子 · 桌旁（本地原型）`（警卫为 `第一层楼梯口（本地原型）`，整形师为 `第二层 · 训练区旁（本地原型）`）；「已知行踪」给塔内人物位置追加 ` · <楼层>`。`ST.ui.locationNpcAction`（talk/observe/ask/steal/assassinate）与 `ST.ui.attackLocationNpc` 在动作前检查 `residentAccess`，不通过只 toast 并返回（不切视图、不填 `#aiInput`、不掷骰、不开战、不改状态）；`ST.ui.attemptLocalStealth` 选择“当前目标”时跳过不通过的塔内人物。塔面板本身与 `ST.ui.thievesGuild` 的楼层逻辑未改。
- `window.ST.ui.hubService(kind, arg)` 在 `app.js` 后半部分；enter/leave/rent/sleep/shackSleep。进入 `thieves-guild` 建筑时会调用 `KenshiThievesGuild.syncTower` 初始化并写回货架状态，调用 `KenshiTownDynamics.ensureTowerResidents` 确保塔内人物已生成（v0.106）并调用 `KenshiThievesGuild.resetFloor` 回到第一层（v0.108）。
- `window.ST.ui.thievesGuild(action, arg)`：`join` / `floor`（v0.108；`arg` 为 `'up'`/`'down'`/层数/层名，走 `TG.goFloor`；成功含同层 no-op 都写回状态并记 receipt `盗贼塔.floor`，失败只 toast） / `sleep` / `train` / `buy` / `sell` / `restock` / `reshape`（v0.106；`arg` 可为 `{name, gender, looks}`，否则从上述三个表单控件读取）；成功时写回状态、receipt（`盗贼塔.<action>`）、保存会话并重绘。
- **食人族据点面板与悬赏（v0.112）**：`renderTownDynamicsPanel` 在 `view.cannibalStronghold` 存在时，顶部统计行追加 `· 食人族据点 <n> 人`，并输出“食人族据点驻留成员（本地原型编制，资料未给逐城人数）：…”、“食人族之都为敌对派系据点：不生成酒保、杂货店主、守卫、居民与酒馆小队；驻留成员按本地原型编制生成（…）……”；未生成时提示“尚未生成本地食人族据点驻留成员；进入该地点会自动生成。”；面板 footer 追加食人族据点与未接入边界。人物卡悬赏行在 `悬赏.通缉派系` 存在时追加 `· 通缉派系：圣国、沙克王国、联合城`。建筑面板对 `buildings: []` 的食人族地点显示“该地点没有开放的本地建筑。”+ `Cannibals.factionProfile().notes`，不出现任何“进入…”按钮。

### 7.6 `js/kenshi-thieves-guild.js`（v0.100，当前 `thieves-guild-0.4`；盗贼塔本地规则）与赃物标记

- 全局 `window.KenshiThievesGuild`，依赖 Medical/TownProfiles/ShinobiThieves/Progression/ItemMeta/VendorEconomy/TradeCultures；脚本位于 `kenshi-town-dynamics.js` 之后。
- 会员：`join(state)` 要求当前在盗贼塔建筑内且在第一层（未入会时先检查 `not-tower` → `already-member` → `floor` → `cats`）；扣 `Shinobi.MEMBERSHIP.fee`（10,000）；写 `任务与声望.帮派会员.忍者小偷 = {加入:true, 入会时间, 已付, 办理人:'小偷头头', 地点}` 与 `阵营声望.忍者小偷 = {value:100, desc:'崇敬'}`；重复入会/不在第一层/开币不足拒绝。
- 床位：`sleepInTower(state, '床'|'露营床')` 会员免费，本地原型沿用 `床×8 / 露营床×4`；骨人拒绝。v0.108 起 `床` 只能在第三层、`露营床` 只能在顶楼（否则 `reason:'floor'`；未知床型仍先报 `bed-type`）。
- 训练：`trainFacility(state, id)` 会员限定，`暗杀人形模型→暗杀`、`训练模型→近战攻击`、`锁匠训练盒→开锁`；本地简化规则每次 1 小时、事件系数 0.5（`applyEventXp`），设置 `timeSettled` 防重复结算；v0.108 起只能在第二层（无效设施先报 `facility`，再报 `floor`）。
- 忍者商人：`syncTower` / `shopView` / `buyItem` / `sellItem` / `restockShop`。50% 买卖（按基准价值，不套贸易文化倍率）；库存只从 `TOWER.stock` 26 项武器/护甲/背包抽 15±20%；开币 `stockValueCash(库存价值)`；12 小时补货；收违禁品与赃物。v0.108 起买卖只能在第一层（`reason:'floor'`）；`shopView` 增 `floor:1`/`currentFloor`/`onFloor`（不在商店层时 `ok` 仍可为 true 但 `onFloor:false`）。
- 塔内状态：`state['盗贼塔'] = {版本, 城镇: {<城镇名>: {商店: {...}, 当前楼层}}}`（v0.108 起 `当前楼层` 与 `商店` 同级，由 `ensureTowerRecord` 惰性创建；缺失/非法时 `currentFloor` 回退第一层），货架在进入盗贼塔时惰性创建，按时间补货。
- 赃物标记：顶层 `state['赃物标记'] = {物品名: 件数}`。`KenshiThievery.stealFromNpc` 成功时 +1；普通 `KenshiMerchants` 商人（非 shinobi）拒收（`code:'stolen'`，`tradeView` 行 `blockedReason:'stolen'`）；shinobi 商人与塔内商店收购后按件清除。
- 数据未给出的数值均为明确标注的本地原型；完整说明与未接入项见 [docs/thieves-guild-v0.100.md](docs/thieves-guild-v0.100.md)。
- **v0.104 塔内常驻 NPC**：进入盗贼塔（`场景状态.当前建筑` 解析为 `kind === 'thieves-guild'` 且在 8 座有塔城镇）时由 `TownDynamics.ensureTowerResidents` / `syncCurrentTown` 生成小偷头头×1、小偷 3–5、忍者警卫 2–3、忍者商人×1、整形外科医生行会×1；`tower:<placeId>:static` 小队 `building` 绑定 `thieves-tower`、`资金:0`、不刷新；成员 `位置` 为 `<城镇> · 盗贼塔`、`来源:'盗贼塔生成'`、`类型` 为 `thieves_leader/thief/ninja_guard/shinobi_trader/surgeon_guild`。忍者商人/整形外科医生行会**不写交易档案**、不走 `KenshiMerchants` 通用交易；忍者商人 50% 商店仍只由本模块面板驱动；入会仍由按钮办理（`办理人` 仍为 `小偷头头`）。详见 [docs/thieves-npcs-v0.104.md](docs/thieves-npcs-v0.104.md)。
- **v0.106 行会整形师服务**（见 [docs/surgeon-service-v0.106.md](docs/surgeon-service-v0.106.md)）：新增 `NAME_MAX:24`、`APPEARANCE_MAX:200`、`surgeonRelation(state)`（在 `人际关系` 找 `类型 === 'surgeon_guild'` 且 `本地生成.种类 === 'tower'` 或无 `本地生成` 的关系）、`surgeryView(state)`（返回 `{ok, inTower, allied, member, onFloor, floor:2, currentFloor, surgeon:{name, roleLabel, relationType}, current:{name, gender, looks}, free:true, scope:['外貌','性别','姓名'], localPrototype:true}`；v0.108 起 `ok` 需在第二层）与 `reshape(state, changes)`（输入不可变）。门槛顺序：`not-tower`（不在盗贼塔建筑内）→ `not-member`（`任务与声望.帮派会员.忍者小偷.加入 !== true`；只有 `阵营声望.忍者小偷` 不算）→ `no-surgeon`（塔内无行会整形师）→ `floor`（v0.108：不在第二层，消息提示到第二层训练区旁）。可改 `name`（去空白非空、`Array.from` 计长 ≤24，`name-empty`/`name-long`）、`gender`（只接受 `男`/`女`，否则 `gender`）、`looks`（≤200，`looks-long`，可清空；缺 `角色详情` 惰性创建）；无改动 `no-change`；任何校验失败整单不生效。成功返回 `{ok:true, state, changed:['姓名'|'性别'|'外貌'], free:true, message}`，免费、不扣开币、不推进时间，只写 `角色信息.姓名/性别` 与 `角色详情.当前外貌`，不动种族/年龄/属性技能/物品/装备/人际关系。`join` 成功消息与塔面板 footer 已加入整形提示。
- **v0.108 楼层/家具与楼层切换**（见 [docs/tower-floors-v0.108.md](docs/tower-floors-v0.108.md)）：数据来自 `Shinobi.TOWER.floors[].furniture` 与 `Shinobi.TOWER_PLACEMENT`（本地原型）。新增导出 `floorList()`（4 层新副本）、`serviceFloors()`（`{membership:1, shop:1, training:2, bed:3, campBed:4, surgery:2}`，读取 `TOWER_PLACEMENT.serviceFloors` 并在缺失/无效时按数据回退）、`floorLabel(level)`、`currentFloor(state)`（塔外 `null`；塔内读 `盗贼塔.城镇.<城镇>.当前楼层`，缺失/非法回退第一层）、`goFloor(state, target)`（`up`/`down` 及别名/层数/层名；`boundary` 顶楼再上或一层再下；`floor` 不存在/非法；同层 `changed:false`；成功写 `当前楼层`，不推进时间不扣开币、输入不可变）、`resetFloor(state)`（进入塔时归一到第一层）、`floorView(state)`（塔外 `{ok:false, reason:'not-tower', floors:[], current:null, members:[]}`；塔内 `{ok:true, inTower:true, townName, current, floors:[{level,label,features,furniture,isCurrent,residents,unassignedResidents}], members, serviceFloors, localPrototype:true, localPrototypeNote}`）；内部 `resolveFloorTarget`、`towerResidentsInState`。塔内常驻人物楼层/家具见 7.7。
- **v0.110 塔内人物同层互动门槛**（见 [docs/tower-floor-access-v0.110.md](docs/tower-floor-access-v0.110.md)）：新增并导出只读 `residentAccess(state, relation)`（内部 `residentMeta(relation)`、`residentSpotText(meta)`）——非塔内人物（无 `本地生成.种类 === 'tower'`）恒返回 `{ok:true, resident:false, reason:null, message:''}`；塔内人物：不在盗贼塔建筑内 → `reason:'not-tower'`（消息“<姓名>在盗贼塔<楼层站位>（本地原型楼层/家具分配）；请先进入盗贼塔。”），在塔内但 `currentFloor(state) !== 本地生成.楼层` → `reason:'floor'`（消息带人物所在层、站位/家具与“当前在<当前层>”），同层才 `ok:true`；缺楼层字段的旧档/未知角色 `floor:null` 不拦截。返回同时带 `resident/inTower/floor/floorLabel/furniture/furnitureName/spot/placementLocalPrototype/currentFloor/currentFloorLabel`；只读、不修改 state。`join/reshape/sleepInTower/trainFacility/buyItem/sellItem` 的服务楼层门槛保持 v0.108 不变。

### 7.7 `js/kenshi-town-dynamics.js`（v0.122 版本 `town-dynamics-0.9`，schema 仍为 v2：居民绑定建筑、酒吧绑定城镇、A/B/C 忍者小偷小队、行会整形师物品栏、塔内楼层/家具绑定、食人族据点及只读资料地点、Wiki 服务建筑店主、蜂巢族之村与工厂库存）

依赖：`WorldData`、`CombatNpc`、`Merchants`、`NpcRoles`、`TownTaxonomy`、`TownProfiles`、`ShinobiThieves`（v0.104 新增）、`Cannibals`（v0.112 新增，只读）。完整规则见 [docs/town-binding-v0.102.md](docs/town-binding-v0.102.md)、[docs/thieves-npcs-v0.104.md](docs/thieves-npcs-v0.104.md) 与 [docs/cannibals-v0.112.md](docs/cannibals-v0.112.md)。

- **生成范围与分类开关**：`GENERATION_POLICY = { autoSubcategories:['major-town'], explicitPlaces:[枢纽城,叛军基地,中继站] }`；`isSupportedTown(place, options)` 按 `Taxonomy.classify().subcategory.id` 判定，默认仍是 27 个 `type===2` 城镇 + 特殊三城。`options.allowSubcategories` / `options.explicitPlaces` 可显式开启次要前哨/巢穴；`syncCurrentTown / runNpcShopping / summary / bootstrap` 都透传 options。**v0.112**：食人族地点（`Cannibals.isCannibalPlace`）不走通用分类规则——`explicitPlaces` 命中时返回 true；否则只有 `食人族之都`（`isCannibalStronghold`）默认生成，食人族之村/第一村庄/疑惧实验室/食人族（巢穴）默认不生成（`allowSubcategories` 不会打开它们）。
- **城镇记录** `城镇[id]` 新增 `分类`（`{子分类,标签,暂定,来源,分类说明}`）、`覆盖: null`、`覆盖状态: 'not-captured'`、`模型版本: 2`；`常驻小队` 为四支建筑绑定小队 id：`merchant:<id>:bartender`、`merchant:<id>:general`、`guard:<id>:static`、`resident:<id>:static`。
- **小队绑定字段**：居民小队 `绑定类型:'building'`、`绑定对象` 为 `bar`/`general-store`/`town-guard`/`small-residence`、`绑定对象名称` 为 酒吧/杂货店/城镇守备/小型住宅、`绑定建筑` 为注册表 id（`bar`/`small-residence`）或 `null`（`general-store`/`town-guard` 是 `LOGICAL_BUILDINGS` 逻辑建筑，不可进入）、`漫游:false`、`随城镇刷新:false`、`区域卸载保留:true`；酒吧小队 `绑定类型:'town'`、`绑定对象: place.id`、`绑定对象名称: 城镇名`、`绑定建筑:null`、`漫游:true`、`随城镇刷新:true`、`区域卸载保留:true`、`刷新语义:'每日刷新原型'`。
- **生成**：`generateBaseTown` 为酒保、杂货店主、警卫（2–4）、居民（1–3）各建独立小队；酒保/杂货店/警卫小队 `资金=0`，居民小队持有居民共享资金（只减不增）。关系 `本地生成` 新增 `绑定类型/绑定对象/绑定对象名称`；`种类` 为 `merchant`/`guard`/`resident`（不再产生 `town`），酒吧成员仍为 `bar`。
- **刷新与采购**：`refreshBarSquad` 保留每日刷新原型（特殊三城漂流者+酒吧赏金猎人，其余酒客）；`simulateShopping` 只处理 `bar`/`resident`（兼容旧 `town`）小队。
- **旧档迁移（v1→v2）**：`ensureDynamic` 内 `migrateDynamic`：城镇补分类/覆盖；旧 `bar` 小队补绑定；旧混合 `town:<id>:static` 小队按成员角色拆为四支小队（只改 `本地生成.小队/种类/绑定*`，不新增/删除 NPC；居民小队继承旧小队的资金、初始资金、上次购物周期、购物次数、购物记录；无法归类的成员留在旧小队并写 `迁移备注`）；旧酒保/杂货店关系补建小队记录（`迁移来源:'v1-relation'`）；所有 `本地生成` 关系补绑定字段；迁移幂等。
- **summary** 新增 `classification`、`coverage`、`coverageStatus`、`residentSquads[]`、`bar.binding`；**面板** `renderTownDynamicsPanel` 显示城镇分类/覆盖、`城镇居民小队（绑定建筑）：…`、酒馆小队 `（绑定城镇整体：<城镇> · 每日刷新原型）`。
- **v0.104 A/B/C（`town-dynamics-0.3`，schema 仍为 2，纯增量）**（见 [docs/thieves-npcs-v0.104.md](docs/thieves-npcs-v0.104.md)）：
  - 常量：`TOWER_BUILDING_ID:'thieves-tower'`、`TOWER_SQUAD_KIND:'tower'`、`THIEVES_BAR_KIND:'thieves-bar'`、`WILD_SQUAD_KIND:'wild'`、`WILD_CHANCE:0.35`、`WILD_SIZE:[2,3]`；导出 `thievesBarEligible`、`ensureTowerResidents`、`towerResidents`、`syncWilderness`。
  - **A 塔内常驻 NPC**：`ensureTowerResidents(state)`（纯函数，`syncCurrentTown` 检测到 `currentTowerBuilding` 时自动调用）——生成 `tower:<placeId>:static` 小队（`种类:'tower'`、`building` 绑定 `thieves-tower`、`漫游:false`、`随城镇刷新:false`、`资金:0`），成员 `本地生成.种类:'tower'`、`可刷新:false`、`位置:<城镇> · 盗贼塔`、`来源:'盗贼塔生成'`；城镇记录写 `塔内小队` 并加入 `常驻小队`；种子 `hash('tower-residents|'+placeId)`，种族按 `RACE_WEIGHTS`；幂等、离开保留、旧档进入补生成；无城镇记录时先 `generateBaseTown`。
  - **B 小偷酒吧小队**：`ensureThievesBarSquad`（`syncCurrentTown` 在 `refreshBarSquad` 后调用）——仅 `thievesBarEligible(place)`（`place.faction.zh` ∈ `BAR_SQUAD_CONTROLLERS`）的受支持城镇；小队 `thieves-bar:<placeId>:<cycle>:<ordinal>`、`种类:'thieves-bar'`、`名称:<城镇名>忍者小偷酒吧小队`、`town` 绑定、`资金:0`；编制 = 小偷/小偷销赃犯/忍者各 1 + 50% 追加 1 小偷（3–4 人本地原型）；城镇记录 `帮派酒吧小队/帮派酒吧周期/帮派酒吧代次`；每日替换（同伴/昏迷成员按 `barRelationPreserved` 保留）；不参与采购；`summary` 新增 `thievesBarEligible` 与 `thievesBar`。
  - **C 野外流浪刺客**：`syncWilderness(state, options)`（纯函数；`app.js varMgr.setState` 在 `syncCurrentTown` 后自动调用）——`WorldData.findPlaceForLocation` 必须落在 `WILD_REGIONS` 且解析出非 `isSupportedTown` 的地点；`state.城镇动态.野外[regionId] = {区域,区域id,周期,代次,命中,小队}`；每区域每日一次（种子 `hash('wild|'+regionId+'|'+cycle+'|'normal'|'force'')`），`rng.next() < 0.35`；命中生成 `wild:<regionId>:<cycle>:<ordinal>` 小队（`种类:'wild'`、`名称:<区域名>流浪刺客`、`wilderness` 绑定、`刷新语义:'每日概率刷新原型（35%）'`、`资金:0`）与 2–3 名 `wandering_assassin`（`关系类型:'流浪刺客'`、`来源:'本地野外生成'`）；未命中 `小队:null`；跨日命中替换旧成员（同伴/昏迷保留）。
  - **修正**：`appendRelation` 接受 `spec.location` 与 `ctx.binding`，关系 `本地生成` 记 `绑定类型/绑定对象/绑定对象名称`。
  - **v0.106 增量**：`TOWER_RESIDENT_TEXT['整形外科医生行会']` 描述/想法改为服务已接入口径；`towerResidentSpecs` 为 `surgeon_guild` 写入 `SURGEON.inventory`（关系 `物品栏: ['基础急救包:1']`），其他塔内角色仍 `inventory: []`。
  - **v0.108 增量（`town-dynamics-0.5`，schema 仍为 2，纯增量）**：`buildBaseRelation` 在 `spec.floor` 非空时写关系 `楼层`（`spec.floorLabel` 或 `第N层`）与 `家具`（`spec.furnitureName` 非空时），并在 `本地生成` 写 `楼层`（数值）/`楼层名称`/`家具`（家具 id 或 `null`）/`家具名称`/`站位`/`楼层分配:'本地原型'`；新增 `towerFloorData(data)`、`towerFloorLabel(data, level)`、`towerPlacementFor(data, roleId, ordinal)`（读 `Shinobi.TOWER_PLACEMENT`，`localPrototype` 必须为 true；数组规则按 `ordinal % length` 取；无规则/无表返回 `null`）、`applyPlacementToRelation(rel, placement)`（就地写入并返回是否变化；`本地生成.家具` 缺失时补 `null`）、`towerFloorDistribution(state, squadId)`（`{楼层: [编号...]}`）、`backfillTowerFloorPlacement(state, data, squadId)`（按同角色序号回填旧档驻塔关系）；`towerResidentSpecs` 按角色独立序号 `roleOrdinals` 计算 placement 并入 spec（`thieves_leader`/`shinobi_trader` 第一层桌子桌旁、`surgeon_guild` 第二层训练区旁（`furnitureId:null, furnitureName/spot:'训练区旁'`）、`thief` 轮换凳子/桌子/床/露营床、`ninja_guard` 轮换各层楼梯口（`furnitureId:null, furnitureName:'楼梯口', spot:'<层>楼梯口'`））；`towerResidentList` 成员扩 `floor/floorLabel/furniture/furnitureName/spot/placementLocalPrototype`；`ensureTowerResidents` 新生成分支成员带 `floor`、小队记录写 `楼层分布`，已有关系分支执行回填并比较/更新小队 `楼层分布`，变化时写城镇事件“<城镇>：盗贼塔常驻小队已补齐楼层/家具绑定（本地原型，不新增人物）。”并返回 `{ok:true, changed:true, created:false, floorBackfilled:true, state, squadId, members, towerName}`；无变化再次调用为 `changed:false`。非塔内关系（酒保/居民/酒吧小队/野外等）不写楼层字段。
  - **v0.112 增量（`town-dynamics-0.6`，schema 仍为 2）**：常量 `CANNIBAL_FACTION:'食人族'`、`CANNIBAL_STRONGHOLD_PLACE:'食人族之都'`、`CANNIBAL_SQUAD_KIND:'cannibal'`；`NAME_BANKS` 新增 `食人族` / `食人族斯卡夫`（本地原型名字池）；`isCannibalPlace(place)`、`isCannibalStronghold(place)`；`buildBaseRelation` 支持 `spec.fixedName`（固定姓名，重名时加 `-2` 后缀）与无模板角色的 `spec.gender`（否则仍 50/50）；`generateCannibalStronghold` 按 `Cannibals.townRoster(place.name.zh)` 生成关系（`类型=角色id`、`关系类型=角色名`、`派系=食人族`、`好感度=-100`、`种族`、`性别`、`物品栏:['基础急救包:1']`、`来源:'本地食人族据点生成'`、`本地生成.{种类:'cannibal', 角色, 可刷新:false, 绑定类型:'town', 绑定对象/名称}`），写小队 `cannibal:<placeId>:static`（`种类:'cannibal'`、`名称:<地点>食人族据点`、`绑定类型:'town'`、`资金:0`、`本地原型:true`、`刷新语义:'常驻据点，不每日刷新（本地原型）'`）、城镇记录 `食人族据点 = { 编号, 本地原型:true, 编制:[{roleId,label,count,basis}] }` 并把小队加入 `常驻小队`；`generateBaseTown` 对食人族地点只走该函数（酒保/杂货店/守卫/居民都不生成）；`syncCurrentTown` 对食人族地点跳过 `refreshBarSquad` 与 `ensureThievesBarSquad`；`summary` 新增 `isCannibalPlace` 与 `cannibalStronghold`（`{ok, localPrototype:true, squadId, name, faction, roster, members, binding, note}`），`residentSquads` 跳过 `种类==='cannibal'` 的小队。导出 `CANNIBAL_FACTION`、`CANNIBAL_STRONGHOLD_PLACE`、`CANNIBAL_SQUAD_KIND`、`isCannibalPlace`、`isCannibalStronghold`。
- **仍未接入**：逐城镇覆盖数据、默认生成次要前哨/巢穴、奴隶商店与非服务建筑进入、原版“城镇整体刷新”语义、犯罪/押送、商队；A/B/C（v0.104）、行会整形师服务（v0.106）、塔内楼层/家具绑定（v0.108）、塔内人物同层互动门槛（v0.110）、食人族据点（v0.112，仅食人族之都默认生成）、27 城 Wiki 服务建筑店主（v0.118）已接入，但仍缺原版训练速率/人数概率、原版楼层/楼梯脚本与逐层巡逻、原版精确楼层分布与按楼层变化的对话/战斗、`RELATIONS` 消费、食人族野外小队与攻击/绑架/囚笼/烹饪坑行为；v0.118 起仍未按人口/守卫数生成（守卫 2–4、居民 1–3 保持本地原型），店主库存仍为 `KenshiMerchants` 精简模板。

  - **v0.118 增量（`town-dynamics-0.7`，schema 仍为 2）**：`RESIDENT_SQUAD_RULES` 新增 7 个店主角色（`weapons_merchant`→`weapon-shop`、`armor_merchant`→`armour-shop`、`clothing_merchant`→`clothing-shop`、`travel_merchant`→`travel-shop`、`tech_merchant`→`mechanical-shop`、`food_merchant`→`farm-shop`、`black_market_merchant`→`fish-drug-shop`；旧 4 条规则不变作为回退/迁移兜底）；新增 `MERCHANT_TEXT`（各店主的 `relationType/favor/describe(place, role)/thought`）；`generateBaseTown` 改为调用 `Profiles.shopRolesForTown(place.name.zh)`：有城镇档案的城镇每类生成 1 名店主（已存在同角色则跳过），否则回退旧 `bartender` + `general_merchant` 两角色；`putResidentSquad` / `applyResidentSquadBinding` / `roleBinding` 接受绑定覆盖（实例 id/名称，如 `bar#1`/`酒吧1`）；`bindingLabel` 改用 `Profiles.building(target)` 以支持编号建筑；`ensureResidentSquadForRelation` 优先沿用关系 `本地生成.绑定对象` 作为绑定覆盖。`summary` 的 `merchants` 自动包含新店主（`identifyMerchant` 基于 `npc-roles` 的 `merchantType`）。

- **角色（v0.104，v0.106 升 `npc-roles-0.4`，v0.112 升 `npc-roles-0.5`）**：`js/kenshi-npc-roles.js` 由 `npc-roles-0.2` 升至 `npc-roles-0.3`（27 → 35 个角色），新增 `thieves_leader / thief / ninja_guard / shinobi_trader / surgeon_guild / fence / ninja / wandering_assassin`；全部不带 `merchantType`，`KenshiMerchants.identifyMerchant` 返回 `null`；旧别名 `忍者商人` 仍解析为通用黑市商人 `black_market_merchant`（塔内商人用 `shinobi_trader`）。v0.106 仅把 `surgeon_guild` 别名扩为 `整形外科医生行会/整形外科医生/行会整形师/整形医生/Guild Plastic Surgeon/surgeon guild`，不改其他角色。v0.112 依赖 `KenshiCannibals`，把 6 个食人族角色注册为 `category:'combat'` 类型（`combatRoleId`、`defaultFaction:'食人族'`、别名取自 `Cannibals.ROLES[*].aliases`），类型总数 35 → 41；`食人族猎手/食人族猎人` 仍归 `cannibal_hunter` 模板，不受影响。

### 7.8 `js/kenshi-cannibals.js`（v0.112 新增，v0.120 起 `cannibals-data-0.3`，纯数据）与食人族分支

全局 `window.KenshiCannibals`，脚本位于 `kenshi-shinobi-thieves.js` 之后、`kenshi-town-taxonomy.js` 之前，无运行依赖；导出均为 `clone` 副本。详见 [docs/cannibals-v0.112.md](docs/cannibals-v0.112.md)；v0.114 斯卡夫种族补全见 [docs/cannibal-skav-race-v0.114.md](docs/cannibal-skav-race-v0.114.md)；v0.120 食人族之都小屋/俘虏日记只读资料见 [docs/cannibal-capital-v0.120.md](docs/cannibal-capital-v0.120.md)。

- 常量/数据：`FACTION`、`RELATIONS`（默认 -100；反蓄奴者/警察（废案）/食人族猎手/死猫村均 -100）、`BEHAVIOR`（攻击所有人、绑架无意识可食用角色、骨人不可食用但仍攻击、不时杀俘虏投烹饪坑、技术上不吃人、`corpseDisposal:'烹饪坑'` 等，仅记录）、`REGIONS`（`factionRegions` 3 个 / `cannibalWildRegions` 7 个 / `scrawnyWildRegions` 3 个）、`RACES`（`食人族` 完整资料；`食人族斯卡夫` 自 v0.114 起为独立完整资料——`englishName:'Cannibal Skav'`、`exclusiveTo:'干瘦食人族'`、`specialRecruit:false`、速度公式与 15.659/26.844、饥饿 0.6x、视距 1、战斗移动 1、血量 75~150、流血/恢复 1x、部位表 头部 100/其余 80 与斯卡夫残肢、免疫酸、装备槽、烹饪 +20%/耕作减益、`detail`；两项种族的速度/饥饿/天气/经验等仅记录）、`TOWNS`（5 个）、`VILLAGE_BUILDINGS`（小屋×3、小帐篷×4、中型帐篷×8~10、篝火、烹饪坑、屠宰桌、尖顶笼子×26~30、食人族储具、临时墙；未给数量的 `count:null` + `reference-unstated`）、`ROLES`（6 个）、`SPECIALS`、`TOWN_ROSTERS`（`localPrototype:true`：食人族之都 大巫×1(固定名)/领袖×4/食人族×6/干瘦×4；第一村庄 肉大人×1(固定名)/领袖×1/食人族×4/干瘦×2；食人族之村 领袖×1/食人族×4/干瘦×2；疑惧实验室与巢穴/默认 食人族×4/干瘦×2）、`GENERIC_ROLE_IDS`/`SPECIAL_ROLE_IDS`。
- 辅助：`isRoleId`、`roleById`、`roleLabel`、`templateIdFor(id)='cannibal-role-<id>-v1'`、`isCannibalFaction(name)`、`isCannibalPlace(place)`、`townRoster(placeName)`（未知地点回退 `default`）、`capitalLandmarks(placeName)`（v0.120，未知地点返回 `[]`）、`factionProfile()`（`buildings: []`）。
- v0.120 只读资料：`CAPITAL_LANDMARKS`（1 项：`食人族大巫的小屋`，`place:'食人族之都'`、`kind:'hut'`、`items:['俘虏日记']`、`enterable:false`）、`SPECIAL_ITEMS['俘虏日记']`（记录来源地点/小屋，注明资料未给数量、内容、可读文本或拾取规则）；`TOWNS` 食人族之都项增 `landmarks:['食人族大巫的小屋']` 与说明；`ROLES.cannibal_grand_wizard` 的 `locationNote`/`notes` 追加俘虏日记线索；`factionProfile().notes` 标注小屋与俘虏日记不开放为可进入建筑或拾取物品。`KenshiTownDynamics.summary().cannibalStronghold.landmarks` 透传上述只读地点，`app.js` 城镇动态面板显示「百科资料地点：食人族大巫的小屋（可找到：俘虏日记）」提示。**未接入**：小屋进入/室内场景、俘虏日记物品、拾取、物品栏、日志阅读或任何任务奖励。
- 6 个角色（`ROLES`）：`cannibal`（食人族，食人族，50% 女，威胁 2，力量/韧性/敏捷 17±5、感知 1±5，暗杀 8.5，血肉砍刀·古人 3 档）、`scrawny_cannibal`（干瘦食人族，食人族斯卡夫，50% 女，威胁 1，9±3/1±3，暗杀 4.5，铁棍·未知 2 档）、`cannibal_chief`（食人族领袖，男，威胁 3，40±6/30±6/30±6/1±6，暗杀 15，血肉砍刀，50% 概率 10,000 悬赏（联合城、圣国），只在食人族控制城镇）、`mighty_canhead`（大力士罐头人，男，威胁 3，60±6…，暗杀 15，月刃刀，锡罐 [标准] 5% [高]，20,000 悬赏（圣国/沙克王国/联合城），事件未接入）、`meat_lord`（肉大人，男，威胁 3，80±6/40±6/40±6/1±6，暗杀 20，长砍刀，30,000 悬赏，位于第一村庄）、`cannibal_grand_wizard`（食人族大巫，男，威胁 3，50±6…，暗杀 25，月刃刀，神圣胸甲 [标准] 5% [高]，40,000 悬赏，位于食人族之都）。全部 `物品栏 {基础急救包:1}`；`cannibal` 的 `spawn` 记 7 区域 6~25 人野外小队与偷袭事件（未生成）。
- 种族：`js/kenshi-combat-data.js` 自 v0.114 升 `combat-prototype-0.5-cannibal-skav-race`，`DATA.races['食人族']`（七部位 100 生命）与 `['食人族斯卡夫']`（头部 100、其余六部位 80 生命；受击权重两者同为 `[80,140,140,80,40,80,80]`；`DATA.source.cannibalRaces` 记录来源与 `skav` 说明；不在 `KENSHI_PLAYABLE_RACES`）。`kenshi-combat.js` 按 `Data.getRace(def.race).limbHp` 初始化敌人部位生命，干瘦食人族进入战斗即使用斯卡夫生命值。
- 战斗档案：`KenshiCombatNpc` 新增并导出 `cannibalRoleOf(relation)`（顺序：`类型`/`NPC类型`/`兵种模板` → `NPC原型`/`原型ID`/`npcArchetype` → `本地生成.角色` → 仅无明示身份时用 `Roles.getRole` 推断）、`isCannibalRole`、`profileFromCannibal(relation, roleId, index)`（`profileSource:'user-cannibal-data'`、`stationedTemplate: Cannibals.templateIdFor(roleId)`、`templateTitle`、`templateVersion`；掷骰顺序 属性→技能→武器→护甲品级→性别→悬赏；`rollTemplateRange` 夹 1..100 取整；`智力/魅力` 3；悬赏 `{派系:'联合城', 金额, 状态:'active', 来源:'user-cannibal-data', 通缉派系:[...]}`）；`profileFromRelation` 在行会整形师之后、`Templates.resolve` 之前分流；`ensureRelationProfiles` 为食人族关系写 `种族`/`战斗档案`（`stationedTemplate` 不符即重建）/`悬赏`；`inferRelationRace` 识别食人族（排除 `食人族猎手/食人族猎人/cannibal hunter*`）。

### 7.9 `js/kenshi-town-data.js`（v0.116 新增，`town-data-0.1`，纯数据）

全局 `window.KenshiTownData`，脚本位于 `kenshi-town-taxonomy.js` 之后、`kenshi-town-profiles.js` 之前，无运行依赖；导出均为 `clone` 副本。详见 [docs/town-data-v0.116.md](docs/town-data-v0.116.md)。

- `VERSION`、`SOURCE`（`Kenshi Wiki (Fandom)`、`fetchedAt:'2027-01-01'`、仅作资料记录的边界说明）、`TOWNS`（27 座主要城镇，键为与 WorldData 对齐的中文城镇名）、`names()`、`byName(name)`、`byEnglishName(name)`（大小写不敏感，未知返回 `null`，返回副本）。
- 每城字段：`name/englishName/faction/factionEnglish/region/regionEnglish/description/buildings/buildingsNote?/source`；`buildings` 每项 `{ name, nameEn, count, unique? }`，来自 Wiki `Buildings and Shops` / `Buildings` / `Unique Buildings` 章节。
- 27 座城镇与 `WorldData` 中 `type===2` 的主要城镇集合完全一致；`食人族之都`、`卡特龙流亡者`、`鱼岛` 建筑清单为空并附 `buildingsNote`；`VERSION` 为 `town-data-0.1`。
- 仅资料记录：不生成可进入建筑、不改城镇动态；建筑中文名为本地按常见译名整理并同时保留 `nameEn`（非官方中文版逐字校对）。

### 7.10 `js/kenshi-hive-data.js`（v0.122 新增，`hive-data-0.1`，纯数据）与蜂巢族之村分支

全局 `window.KenshiHiveData`，脚本位于 `kenshi-cannibals.js` 之后、`kenshi-town-taxonomy.js` 之前；TownProfiles / Merchants / TownDynamics 依赖它。详见 [docs/hive-village-v0.122.md](docs/hive-village-v0.122.md)。

- 数据：`VILLAGES`（8 座：虚荣谷 5、渣滓 3；世界地图 8 个 place id；喙嘴兽/喙嘴猩猩；进村庇护说明；建筑 蜂巢族商店×1/机器人商店×1/蜂巢族工厂×1/蜂巢族住房×2）、`HIVE_SHOP`（库存未提供）、`HIVE_FACTORY`（7~11 工蜂 + 9 兵蜂室友；库存 55±20%、24h、现金库存/4 3000~25000；权重 hive 20 / house junk trash 140 / basic mats 140 / Hi tech junk 10；物品清单 59 项原文照录（含「按」注记）；护甲 5 件仅记录）、`ROBOTICS_SHOP`（蜂巢机器商人 + 兵蜂；品质 [模本]~[专家] 多为[标准]；现金固定 25000；库存 60±20%、24h；权重 robot limbs cheapest 100 / economy repair kit 10；骨人修理床 200×4、结盟免费）、`SPIDER_FACTORY`（仅资料：蜘蛛工头 + 10 安全蜘蛛 + 5 铁之蜘蛛；库存 35±20%、24h；特殊物品古代科学书×4/工程研究×2；宝物 人工智能核心×3）。辅助：`isHiveVillagePlace(place)`（仅蜂巢族之村，不含远部蜂巢族之村）、`townReference('蜂巢族之村')`、`spiderFactoryReference()`。
- `js/kenshi-town-profiles.js` 升 `town-profiles-0.5`：`BUILDINGS` 新增 `hive-shop`（shop/general/hive_trader）、`hive-robotics-shop`（shop/hive_robotics/hive_robotics_merchant；与通用 `robotics-shop` 同名但 id 独立）、`hive-factory`（新 kind `factory`）；`FACTIONS['西部蜂巢族']`（含 `services.bedRooms['hive-robotics-shop']` 骨人修理床 200×4 + 结盟免费声望 75 本地门槛）、`FACTIONS['旧机器']`（空建筑+仅资料）；`TOWNS['蜂巢族之村']`、`TOWNS['蜘蛛工厂']`（空）；`townReference` 对蜂巢族之村回退 HiveData，新增 `hiveReference`。
- `js/kenshi-npc-roles.js` 升 `npc-roles-0.6`（41 → 45 类型）：`hive_trader`（merchantType general）、`hive_robotics_merchant`（merchantType hive_robotics）、`hive_worker`（工蜂，非商人）、`hive_soldier`（兵蜂，非商人），defaultFaction 西部蜂巢族。
- `js/kenshi-merchants.js` 升 `merchants-prototype-0.3`：`PROFILES.hive_robotics`（蜂巢机器人商店）；`buildHiveRobotics` 版本 2 档案（库存 60±20%、权重 100:10、4 种经济型义肢均分、品质按本地原型约 70% 标准其余在模本~专家中抽取、固定开币 25000、24h 刷新字段）；`ensureMerchantProfile` 对 hive_robotics 走版本 2；新增 `refreshMerchant(state,index)`（Hub 酒吧沿用旧 `refreshHubBar`，蜂巢机器人商店 24h 刷新）；`refreshHubBar` 语义不变。
- `js/kenshi-town-dynamics.js` 升 `town-dynamics-0.9`：`isSupportedTown` 对 8 座蜂巢族之村返回 true（`isHiveVillage`）；`isSpiderFactory` 使蜘蛛工厂永不生成（含 `explicitPlaces`）；`generateHiveVillage` 生成本地原型驻留（蜂巢族交易员×1 绑 `hive-shop`、蜂巢机器商人×1 绑 `hive-robotics-shop`、工蜂 7~11 与兵蜂 9 绑 `hive-factory`），不生成酒馆小队/通用 NPC；`RESIDENT_SQUAD_RULES` 新增 4 角色；`townRec.蜂巢之村`、`townRec.建筑库存['hive-factory']`（55±20%、等概率分配、24h 刷新、护甲清单仅记录）；`hiveFactoryView`、`takeHiveFactoryItem`（每次拿 1 件、20 种行囊上限、扣库存写事件）；`ensureTownMerchantProfiles` 追加 `refreshMerchant`；`syncCurrentTown` 跳过蜂巢族之村酒馆/小偷酒吧并刷新工厂库存；`summary.isHiveVillage`。
- `js/kenshi-hub-services.js` 升 `hub-services-0.5`：`bedServiceFor(profile,room)` 支持 `services.bedRooms`，`rentBed` 不再只限酒吧（酒吧原语义/文案保留）；机器人商店骨人修理床 200×4、骨人限定、西部蜂巢族声望≥75 免费（本地门槛）。
- `js/app.js`：`renderTownBuildingPanel` 的 shop 分支渲染非酒吧床位、新增 factory 分支（驻留人数、库存总数/规则、拿取按钮、护甲清单）；`hubService('takeFactory', name)`；`openTrade` 改用 `refreshMerchant`（回退 `refreshHubBar`）；百科参考文案改为“服务型建筑已按本地规则适配为可进入建筑，其余仅资料记录”；城镇动态面板增加蜂巢族之村提示；交易脚注注明蜂巢机器人商店 24h 刷新。
- **边界**：蜂巢族商店库存沿用综合商店原型；工厂逐项权重/单件数量、机器人商店品质分布为本地确定性原型；蜂巢族住房×2、蜘蛛工厂全部数据仅资料；远部蜂巢族之村不自动生成；喙嘴兽/喙嘴猩猩遭遇与蜂巢族交易员排斥同族角色未接入。

## 8. 其他核心模块与工作流

| 模块/文件 | 作用与入口 |
| --- | --- |
| `js/app.js` | 页面渲染、状态读取、AI 请求、所有 UI handler、`renderLocation`、`renderBattle`、`renderStatus`、`renderInventory`、`trade`、`medical` 等。改动 UI 常在这里。 |
| `js/kenshi-mvu.js` / `js/kenshi-data.js` | MVU 命令引擎、开局、世界书、默认协议、数据。新增变量先看规则与迁移。 |
| `js/kenshi-world-data.js` / `kenshi-atlas.js` / `kenshi-world-context.js` | 261 地点/70 区域只读快照、地图、场景 Prompt 短卡。地图来源许可见 docs。 |
| `js/kenshi-combat.js` / `kenshi-combat-data.js` / `kenshi-weapon-moves.js` / `kenshi-animal-combat.js` | 回合制 1v1 引擎、武器/护甲快照、招式、动物本地战斗。 |
| `js/kenshi-combat-npc.js` / `kenshi-npc-roles.js` / `kenshi-npc-templates.js` / `kenshi-npc-progression.js` | NPC 档案、角色、模板、成长；含 Hub 酒保专属模板。 |
| `js/kenshi-progression.js` / `kenshi-skills.js` / `kenshi-travel.js` | 战斗/事件 XP、原版时间型 XP（v0.128 `applyTimedXp`，含 `xpScale=100` 单位换算）、技能 schema 与种族经验倍率；地图坐标与负重修正的到达速度/时间。 |
| `js/kenshi-injury.js` / `kenshi-nutrition.js` / `kenshi-limbs.js` / `kenshi-backpacks.js` / `kenshi-bleeding.js` | 伤势有效属性、营养、假肢、背包、流血。 |
| `js/kenshi-medical.js` | 包扎、夹板、修理包、时间医疗、恶化/自愈、床位恢复。导出 `bandage`、`applySplint`、`repairWithKit`、`bandageAndAdvance`、`applyTimePassage`、`sleepHours` 等。 |
| `js/kenshi-merchants.js` / `kenshi-vendor-economy.js` / `kenshi-trade-cultures.js` | 本地商人、交易档案、贸易文化、库存/现金/价格。 |
| `js/kenshi-thievery.js` | 潜行/开锁/偷窃/暗杀本地判定；不是盗贼塔会员系统。 |
| `js/kenshi-story-summary.js` / `kenshi-presets.js` / `kenshi-lorebook-rolebook.js` | 剧情总结、预设、世界书。 |

### 战斗/医疗/经济当前注意点

- **奔跑经验（v0.128）**：只有 `ST.ui.localArrive` 自动结算；固定按满速快跑 `0.5×1.5=0.75` 的奔跑率，按原版时间公式逐分钟累计：`0.02 × (20/11) × 0.75 × xpScale(100) × 奔跑率 × 种族 × 衰减`。`0.02` 是等级单位，本地一级为 100 点，所以 **1 级未超重满速快跑每分钟约 +2.005 点（约 2%）**；v0.126 漏乘 `xpScale=100` 导致少算 100 倍，v0.128 修正。负重自由度同时乘经验率和实际跑速（`11+(最高跑速−11)×负重自由度`，到达时间随之增加）。`applyEventXp` 仍用于战斗/事件类技能，不再用于奔跑。AI 叙事移动、普通时间推进不自动发放奔跑经验；负重只读 `生命状态.负重状态` 文本，到达速度暂未接入腿伤/饥饿/义肢/装备倍率。详见 [docs/running-xp-v0.128.md](docs/running-xp-v0.128.md)。
- 战斗原型不是原版逐帧复刻；十字弩/远程战斗、1v1 多目标/射程、原版动作时序等仍是缺口（见未完成清单）。
- 医疗：角色状态页伤口文字行会计算 `splintBtn`，但当前 `woundLine` 只拼接 `bandageBtn`，**`上夹板`按钮在部位行未渲染**；夹板实际操作可从背包医疗物品的 `useMedicalItem` 入口进行。见 `app.js` `limbOrder` 伤口行。
- 商人：`KenshiMerchants` 有 10 类、本地库存/现金/交易；Hub 黑市酒保有 `refreshHubBar` 24 小时刷新；普通商店补货、城镇±30%、交易技能/声望折扣、偷盗物品标记与销赃、完整原版品类尚未实现。贸易文化卡为只读提示。
- `README.md` 已压缩（v0.97）；历史阶段细节在 [docs/development-stages.md](docs/development-stages.md)。部分旧 doc 有历史性“尚未上线/未实现”描述，可能已被后续版本覆盖（尤其 `docs/combat-prototype.md`），开发前用当前代码/最新测试核实。

## 9. 测试体系与注意事项

- 测试文件是 `tests/*-test.js`，没有统一框架，多用 Node `assert`。JSDOM 测试模式：
  - 读 `index.html`，去掉 `<script src>` 后创建 JSDOM；
  - 按 HTML 中脚本顺序 `w.eval(...)` 注入脚本；
  - stub `w.ST.idb`、`w.confirm`、`w.scrollTo` 等；
  - `w.ST.chat.createFromOpening(...)` 创建会话，`w.switchView(...)` 触发渲染；
  - 用 `w.ST.ui.*` 调真实 handler，断言状态/DOM/无错误。
- UI 测试的 JSDOM 依赖是绝对路径 `D:/角色卡生成器/node_modules/jsdom`；新增 UI 测试请沿用当前入口模式。
- 重要测试：
  - `tests/town-profiles-test.js`：档案优先级、数组替换、Hub/塔城镇、兼容回退；v0.118 起覆盖赫夫特城/巴克镇 Wiki 派生建筑、`ctx.shopRoles`、实例化编号与内联 `townProfile` 覆盖；v0.124 起第 10 节覆盖 `GENERIC_FALLBACK_PLACES`、侦查岗/古代实验室仅资料且不可进入/租床、叛军基地仅酒吧、中继站保留默认、区域未匹配回退及 27 城/蜂巢未受影响；
  - `tests/town-data-test.js`（v0.116 新增）：`KenshiTownData` 27 座主要城镇资料（与 WorldData 主要城镇集合一致、字段/来源校验、建筑清单数量抽查、空建筑城镇、克隆安全）与 `TownProfiles` 集成（`townReference`/`profile.reference`、层级不变、三座敌对废墟空建筑、克隆隔离；v0.118 起 27 城均有派生的 town 层建筑）；
  - `tests/hub-services-test.js`、`hub-shack-test.js`、`hub-shack-ui-test.js`：建筑/床位/棚屋/面板（v0.118 起用巴克镇/编号建筑验证派生建筑进入与面板文案）；
  - `tests/town-services-test.js`（v0.118 新增）：16 个 shop 模板与 `WIKI_BUILDING_MAP`、`deriveTownBuildings` 编号规则与非服务建筑过滤、27 城派生表与逐城生成/幂等、`shopRolesForTown`、编号建筑 `HubServices.enter`、各城店主生成与绑定（恒城/蒙格勒/鲨鱼村/阿德马克）、无档案地点旧店主对回退、敌对废墟无店主、新店主真实买卖；
  - `tests/town-services-ui-test.js`（v0.118 新增）：巴克镇建筑按钮与游侠商店店主、点击建筑面板交易按钮打开交易弹窗并买入、恒城 `酒吧1`/`酒吧2` 编号按钮、酒吧2 共享酒保提示、武器商店店主、城镇动态面板店主小队与 v0.118 页脚；v0.124 起第 3 节验证侦查岗面板无进入按钮/仅资料提示/拒绝进入酒吧、叛军基地只渲染「进入酒吧」；
  - `tests/running-xp-test.js`（v0.126 新增，v0.128 更新期望值）：原版时间型常量与逐分钟经验（1 级满速快跑 1 分钟约 +2.005%，含 `xpScale=100`）、无 0.05 保底、60 分钟与 60 次 1 分钟一致、60/166 分钟中途升级后的衰减、负重自由度与超重经验/到达速度、7 个可玩种族的奔跑倍率、`app.js` 调用接线，以及 JSDOM 中真实 `ST.ui.localArrive` 的未超重/超重位置、时间、奔跑 xp 与模块预期一致；
  - `tests/town-taxonomy-test.js`：城镇分类与小队模型；
  - `tests/shinobi-thieves-data-test.js`：盗贼塔数据档案；
  - `tests/thieves-guild-test.js` / `thieves-guild-ui-test.js`：盗贼塔入会/床/训练/忍者商人 50% 商店/12h 补货/赃物标记与面板 handler；v0.106 起 `thieves-guild-ui-test.js` 还覆盖会员整形表单、`ST.ui.thievesGuild('reshape')` 真实 DOM 交互与回填；v0.108 起两者都按楼层适配（会员床/训练/整形先 `goFloor` 到对应层，UI 覆盖楼层按钮/上楼/下楼、按层人物列表、二层训练与整形、三层床、顶楼露营床、回一层商店与买卖/补货）；v0.110 起 `thieves-guild-ui-test.js` 还覆盖地点页人物列表按层过滤、人物卡 `楼层 / 家具` 标注、已知行踪楼层与同层/跨层交谈/攻击拦截；
  - `tests/surgeon-service-test.js`（v0.106 新增）：`SURGEON` 数据与角色别名、行会整形师 `战斗档案`（属性/技能范围、三档古人忍者之刃、赝品/标准面具、物品栏、幂等、旧档重建）、400 确定性样本（15% 标准面具、50% 女性、种族覆盖）、服务门槛与整形/改名边界（v0.108 起整形需在第二层，`surgeryView.onFloor`）；
  - `tests/tower-floors-test.js`（v0.108 新增）：4 层结构化家具与 `countBasis`（reference vs local-prototype）、`TOWER_PLACEMENT` 数据表、塔内生成楼层/家具/站位与小队 `楼层分布`、旧档回填（不新增人物、幂等、事件）、`floorView`/`goFloor`/`resetFloor`（边界/非法/不推进时间/输入不可变）、各服务楼层门槛（加入/买卖/训练/床/露营床/整形）与 `shopView`/`surgeryView` 的 `onFloor`；v0.110 起第 9 节覆盖 `residentAccess`（非塔内人物放行、塔外 `not-tower`、跨层 `floor`、同层 `ok`、守卫消息不重复楼层名、小偷轮换逐层可访问、无楼层字段不拦截、只读）；
  - `tests/cannibals-test.js`（v0.112 新增）：`KenshiCannibals` 数据（关系/行为/区域/村庄建筑/6 角色范围与装备/据点编制/克隆安全）、两个战斗种族（受击权重/部位生命/不可选开局）、6 个角色类型注册与 `食人族猎手` 区分、`profileFromCannibal`/`ensureRelationProfiles`（范围、古人武器 3 档/铁棍 2 档、暗杀取整、锡罐/神圣胸甲 5% 升 [高]、领袖 50% 悬赏、大巫/肉大人/罐头人 100% 悬赏、50/50 性别、确定性、幂等）、食人族派系 `buildings: []` 与枢纽城不变、食人族之都 15 人据点（无通用 NPC/酒吧小队、`summary.cannibalStronghold`、悬赏不可在食人族之都移交）、第一村庄显式开启 8 人（肉大人固定名）、其他食人族地点仅 `explicitPlaces`；v0.114 起还覆盖斯卡夫完整种族档案（英文名/专属/速度公式/饥饿/天气/经验/7 部位与残肢/不再含 `localPrototype`）与真实战斗部位生命（头部 100、其余 80）；v0.120 起还覆盖只读的食人族大巫的小屋 / 俘虏日记资料（`CAPITAL_LANDMARKS`/`SPECIAL_ITEMS`/`capitalLandmarks`、`enterable:false`）与 `summary.cannibalStronghold.landmarks` 透传；
  - `tests/cannibals-ui-test.js`（v0.112 新增）：真实 DOM——食人族之都自动生成 15 人据点（全部 `user-cannibal-data` 档案）、城镇动态面板食人族据点区块与“不生成通用服务”说明、v0.120 只读资料地点提示（食人族大巫的小屋 / 俘虏日记）、无“进入…”建筑按钮、人物卡 40000 悬赏与通缉派系列表、食人族之村不生成人物与建筑；
  - `tests/hive-village-test.js`（v0.122 新增）：`KenshiHiveData` 数据（8 座村庄与区域/地点 id、工厂 55±20%/权重/物品/护甲、机器人商店 60±20%/现金 25000/品质/骨人修理床、蜘蛛工厂仅资料）、TownProfiles 蜂巢族之村档案/参考/商店角色、NPC 角色与商人档案（版本 2 库存与品质后缀、买卖、24h 刷新、蜂巢族交易员 general 原型）、TownDynamics 蜂巢族之村生成（交易员/机器商人/7~11 工蜂/9 兵蜂、无通用 NPC/酒吧小队）、工厂库存拿取/行囊上限/24h 刷新、HubServices 骨人修理床与结盟免费、蜘蛛工厂永不生成；
  - `tests/hive-village-ui-test.js`（v0.122 新增）：真实 DOM——蜂巢族之村面板与百科参考、蜂巢族商店交易弹窗、机器人商店店主/交易/买入/骨人修理床租用、工厂驻留/库存拿取与数量刷新、蜘蛛工厂不生成人物与建筑；
  - `tests/lookup-lore-test.js` / `npc-opening-expansion-test.js`：世界书版本、条目长度与静态文案断言（改世界书要同步；v0.122 起版本 `user-detailed-v24-hive-village`、总长 178778、开币条目 30，并断言 `势力格局-西部蜂巢族` 的 v0.122 文案、`禁岛` 的蜘蛛工厂只读文案与既有 v0.118/v0.120 文案）；
  - `tests/limb-cut-ui-test.js`：状态页/战斗卡血条、红黄切割段、伤口文字、骨人蓝/有机绿；
  - `tests/town-dynamics-test.js` / `town-dynamics-ui-test.js`：城镇 NPC 生成、酒吧每日刷新、采购、联合城悬赏；
  - `tests/town-binding-test.js` / `town-binding-ui-test.js`：城镇动态 schema v2、分类开关、居民建筑绑定、酒吧城镇绑定、居民小队采购、v1→v2 迁移与面板（改 TownDynamics 必跑；迁移 fixture 使用非控制派系城镇 `边境之地 - 枢纽城`，避免 v0.104 小偷酒吧小队干扰“不新增 NPC”断言）；
  - `tests/thieves-npcs-test.js`：v0.104 A/B/C——角色与非通用商人边界、塔内常驻 NPC（进入生成/确定性/绑定/幂等/旧档补生成）、小偷酒吧小队（控制派系/并存/3–4 人/每日替换/同伴保留/不采购）、野外流浪刺客（7 区域非城镇地点/35% 确定性/每日每区域一次/命中结构/跨日替换/400 天概率区间）；
  - `tests/merchant-trade-test.js` / `vendor-restock-test.js`：商人交易与 Hub 酒吧刷新；
  - `tests/medical-*`、`tests/combat-*` 等。
- 修改共享函数、数据字段或 UI 文案后，除新测试外要检查既有测试的静态字符串断言；测试有源码断言时更新它们不是可选步骤。
- 文档中测试数量：README 当前写 **92 套**；新增测试文件后更新 README 和 `docs/development-stages.md` 的记录。

## 10. 开发约定与风格

- **不伪造数据**：资料不足时用 `unknown` / `provisional` / `not-captured` / `notes` 明确标记（参考 `KenshiTradeCultures`、`TownTaxonomy`、Shinobi 档案）。
- **资料优先**：用户给出 Wiki / 世界书时，先结构化数据、加来源/未接入说明，再考虑接机制；最近 v0.95 与 v0.98 都是这种先例。
- **输入不可变**：模块函数先 `clone` 输入，返回新 state；不要意外改写 `WorldData.PLACES` 或档案常量。
- **纯函数/本地规则**：交易、战斗、医疗、经验由本地模块结算，AI 不参与骰子/数值；调用 AI 的地方要防 CORS/错误/不覆盖合法候选。
- **UI**：中文标签；新增交互要有 handler、状态写回、toast、本地 receipt、将状态纳入存档；对未实现按钮不要伪装可点。
- **脚本顺序与测试**：新增模块先写 UMD，更新 `index.html`，更新或新增测试；所有脚本按 HTML 顺序加载。
- **README**：保持压缩；功能详细记录放 `docs/development-stages.md` 或具体 `docs/*.md`，README 加链接，不重新塞回长段落。
- **历史文档**：旧阶段文档保留历史口径，不批量改写；新版本用新 doc 说明当前状态。必要时在旧 doc 顶部加“vX 后续”注记（已有先例）。
- **版本**：功能/文档完成后本地 commit + tag；目前应用 v0.128、handoff v0.129。建议继续 v0.130+ 递增，不要把 v0.9 误认为 v0.90 之前（标签排序不直观，注意 `v0.9` 是早期版本，`v0.90` 才是 0.90）。
- **上传**：仅用户明确“上传”时。

## 11. 上传规则（GitHub Pages）

当前仓库 `.git/hooks/pre-push` 内容是阻止所有 push 的钩子，要求用户明确确认。此前已上传 v0.96、v0.97；2027-01-01 用户明确说“推送吧，先跑一遍再推”后，已先跑全量测试并用 `git push --no-verify origin HEAD:refs/heads/main` 将 `v0.98–v0.117` 快进推送到 `f81394c`（v0.117，分支-only，标签未推，钩子文件未改）。随后 2027-01-01 16:41 的 push 将远程 `main` 更新为 `cbc8005`（v0.125），本地 `main` 已同步；当前本地 v0.126 应用 / v0.127 交接文档**尚未上传**，远端 `origin/main` 为 `cbc8005`。

只有用户明确说“上传”后：

1. 检查 `git status --short --branch` 干净；确认当前 HEAD 与待上传版本。
2. 先 `git ls-remote origin refs/heads/main` 确认远程状态（网络偶发连接失败，可重试；此前用 `git -c http.version=HTTP/1.1` 可以成功）。
3. 确认远程 `main` 是 HEAD 的祖先（快进）：`git merge-base --is-ancestor origin/main HEAD`。
4. 不修改钩子；已获明确的“上传”授权后，可用一次性的 `git -c http.version=HTTP/1.1 push --no-verify origin HEAD:refs/heads/main` 推送（这是已确认授权下的上传，不要静默使用）。若远程有未知新提交，先合并/确认，禁止 force push。
5. 验证远程 `ls-remote` 的 `refs/heads/main` 等于目标提交。
6. 等待 GitHub Pages 部署（约 10–120 秒），用带缓存破坏参数的 GET 检查线上 `README.md`、新增文档、`js/app.js`/`css/style.css` 的标记；确认线上更新再回复用户。
7. 上传后可更新本地 `main` 到当前提交：`git branch -f main HEAD`（当前分支不必切换）。不要把未授权内容上传。

用户为本项目的所有者；不要修改 `origin` URL、不要删除 `.git/hooks/pre-push`。

## 12. 当前已完成的关键线索（便于快速导航）

- [README.md](README.md)：压缩后的功能概览、环境/部署/测试。
- [docs/development-stages.md](docs/development-stages.md)：v0.81–v0.96 战斗补充、阶段 2A–4Q、v0.98 城镇模型索引、v0.100 盗贼塔机制、v0.102 城镇动态绑定、v0.104 忍者小偷 NPC、v0.106 行会整形师服务、v0.108 塔内楼层/家具绑定与楼层切换、v0.110 塔内人物楼层互动门槛与人物列表、v0.112 食人族派系资料与食人族之都据点、v0.114 食人族斯卡夫独立种族数据、v0.116 Kenshi Wiki 城镇资料补全、v0.118 27 城服务建筑/店主/城镇动态、v0.124 仅资料地点建筑收紧、v0.126 时间型奔跑经验与负重适配、v0.128 修正奔跑经验百分比单位（补乘 xpScale=100）。
- [docs/running-xp-v0.128.md](docs/running-xp-v0.128.md)：v0.128 时间型奔跑经验的正确单位与数值（1 级约 +2%/分钟，60/166/394 分钟升级后结果）、负重适配、测试与边界；[running-xp-v0.126.md](docs/running-xp-v0.126.md) 保留为带更正提示的历史记录。
- [docs/town-services-v0.118.md](docs/town-services-v0.118.md)：v0.118 27 座主要城镇服务型建筑（模板/Wiki 映射/编号展开）、27 城派生表、店主生成与绑定、建筑内交易 UI、世界书 v22、测试与未接入边界。
- [docs/town-data-v0.116.md](docs/town-data-v0.116.md)：v0.116 网页访问检查、27 座主要城镇 Wiki 资料表（英文名/派系/区域/简介/建筑商店清单/来源）、`KenshiTownData` 模块、`TownProfiles` 的 `townReference` 接入、建筑面板参考区块、三座敌对废墟空建筑与未接入边界。
- [docs/cannibal-skav-race-v0.114.md](docs/cannibal-skav-race-v0.114.md)：v0.114 食人族斯卡夫（Cannibal Skav）种族资料、档案/战斗种族改动、干瘦食人族战斗部位生命、世界书 v21、测试与未接入边界。
- [docs/cannibals-v0.112.md](docs/cannibals-v0.112.md)：v0.112 `KenshiCannibals` 数据表、两个战斗种族、6 个食人族角色与战斗档案、角色层/派系档案、食人族之都本地原型据点（15 人）、UI、测试与未接入边界。
- [docs/tower-floor-access-v0.110.md](docs/tower-floor-access-v0.110.md)：v0.110 塔内人物同层互动门槛 `residentAccess`、地点页人物列表按层过滤与 `楼层 / 家具` 显示、已知行踪楼层、互动拦截范围与未接入边界。
- [docs/tower-floors-v0.108.md](docs/tower-floors-v0.108.md)：v0.108 盗贼塔 4 层结构化家具（资料数量 vs 本地原型数量）、服务楼层、驻塔人物楼层/家具本地原型分配、关系/小队/状态字段、旧档回填、`floorView`/`goFloor`/`resetFloor`、楼层门槛矩阵、UI 与未接入边界。
- [docs/surgeon-service-v0.106.md](docs/surgeon-service-v0.106.md)：v0.106 行会整形师（Guild Plastic Surgeon）资料、专属 `战斗档案` 模板、会员免费整形/改性别/改名规则、门槛、可改字段与未接入边界。
- [docs/thieves-guild-v0.100.md](docs/thieves-guild-v0.100.md)：v0.100 盗贼塔会员/床位/训练/忍者商人 50% 商店/赃物标记规则与未接入项。
- [docs/thieves-npcs-v0.104.md](docs/thieves-npcs-v0.104.md)：v0.104 塔内常驻 NPC、并存小偷酒吧小队、野外流浪刺客（A/B/C）规则、状态结构、测试与未接入项。
- [docs/town-binding-v0.102.md](docs/town-binding-v0.102.md)：v0.102 城镇动态 schema v2（分类开关、居民建筑绑定、酒吧城镇绑定、旧档迁移）。
- [docs/town-faction-profiles-v0.93.md](docs/town-faction-profiles-v0.93.md)：城镇/派系档案。
- [docs/shinobi-thieves-data-v0.95.md](docs/shinobi-thieves-data-v0.95.md)：忍者小偷数据档案。
- [docs/town-taxonomy-model-v0.98.md](docs/town-taxonomy-model-v0.98.md)：城镇分类与小队模型。
- [docs/restore-cut-segments-v0.96.md](docs/restore-cut-segments-v0.96.md)：当前血条显示最终状态。
- [docs/merchant-trading-v0.21.md](docs/merchant-trading-v0.21.md)、[docs/npc-town-dynamics-v0.82.md](docs/npc-town-dynamics-v0.82.md)、[docs/combat-prototype.md](docs/combat-prototype.md)：原型与历史边界（部分历史句子已过时，以最新代码为准）。

## 13. 下一步建议

按 [REMAINING_WORK.md](REMAINING_WORK.md) 的优先级工作。P0-2 的 schema/绑定/迁移已在 v0.102 完成，P0-1 剩余 A/B/C 已在 v0.104 接入，行会整形师服务已在 v0.106 按用户资料与规则接入（免费整形、改变性别与改名，改造范围仅外貌与性别；见 7.6/7.7 与 [docs/surgeon-service-v0.106.md](docs/surgeon-service-v0.106.md)），塔内楼层/家具绑定与楼层切换已在 v0.108 按用户拍板接入（本地原型固定分配 + 楼层切换 + 服务楼层门槛；见 7.6/7.7 与 [docs/tower-floors-v0.108.md](docs/tower-floors-v0.108.md)），v0.110 继续把同一套绑定接到地点页通用人物列表与 NPC 互动（同层才可交谈/观察/偷窃/暗杀/攻击；见 7.5/7.6 与 [docs/tower-floor-access-v0.110.md](docs/tower-floor-access-v0.110.md)），v0.112 按用户资料接入食人族派系（数据 + 种族/6 角色战斗档案 + 食人族之都本地原型据点；见 7.7/7.8 与 [docs/cannibals-v0.112.md](docs/cannibals-v0.112.md)），v0.114 按用户补发的斯卡夫种族页把 `食人族斯卡夫` 从本地原型替换为独立完整种族资料（头部 100/其余 80 部位生命、饥饿 0.6x、免疫酸、速度公式；见 7.8 与 [docs/cannibal-skav-race-v0.114.md](docs/cannibal-skav-race-v0.114.md)）；v0.116 验证可浏览网页后按 Kenshi Wiki 补入 27 座主要城镇资料（`KenshiTownData` + `TownProfiles.townReference` + 建筑面板百科参考区块；见 7.3/7.9 与 [docs/town-data-v0.116.md](docs/town-data-v0.116.md)）；v0.118 按用户拍板把 27 座主要城镇的 Wiki 建筑清单本地适配为可进入服务建筑并按类生成店主（`town-profiles-0.4` / `hub-services-0.4` / `town-dynamics-0.7`，见 7.3/7.4/7.5/7.7 与 [docs/town-services-v0.118.md](docs/town-services-v0.118.md)）。剩余：逐店库存/价格/补货与奴隶商店、食人族行为（攻击/绑架/囚笼/烹饪坑）与野外小队（需用户拍板规则）、`RELATIONS` 数据消费、原版训练速率/塔内人数概率、原版楼层/楼梯脚本与逐层巡逻、按楼层变化的对话/战斗、逐城镇覆盖数据（待用户资料）、P0-2 余项与 P1 缺口。每次开始一项前先和用户确认未定义的设计细节，不要用臆造数值推进。
