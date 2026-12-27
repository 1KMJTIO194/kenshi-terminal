# v0.29：NPC 模板匹配 MVP 已实现

按用户选择“先做模板匹配MVP”：**新 NPC 由程序按 Wiki 兵种属性范围+本地装备库生成；AI 只可选白名单 NPC原型，旧存档档案不改数值装备，只标来源。**

## 1. 数据来源与边界

固定使用 [mattresspad/kenshi-wiki 的同一公开快照 commit `83abc179fafa63b826d7f2662c4a18a134a9e6c1`](https://github.com/mattresspad/kenshi-wiki/tree/83abc179fafa63b826d7f2662c4a18a134a9e6c1/src/content/wiki)（与项目装备快照同commit）。每个模板在新文件 `js/kenshi-npc-templates.js` 中有：

- 原页面路径、页面标题、revision；
- 属性/技能的 Wiki 范围（原样保留范围，不冒充固定值）；
- 该兵种可用的武器/护甲与分级信息；
- `gradeAssumption` / `unmappedWikiGear` / `mappedVariants` 明确数据缺口或MVP简化。

**MVP 的诚实边界：**

- Wiki 表格只列力量/韧性/敏捷/感知4项；智力/魅力没有来源，程序统一回退为 **3**（`derivedAttributes`），不声称是原版值。
- 多个种族共用页面的模板只取**第一个基准统计块（Greenlander）**，默认绿原之子；尚未实现各亚种独立倍率/范围。Droneguard 是其唯一 Southern Hive Soldier Drone 数据，映射为本地种族“蜂巢族兵蜂”。
- 范围按种子均匀取整后 clamp 到引擎的1..100；Wiki 的负值/小数下界在此变成1，属于本地引擎兼容，不保证还原FCS原始小数。
- 装备只能从本地 `KenshiCombatData` 快照实际存在的记录中选；**允许清单内均匀抽取，不是Wiki精确概率**（MVP简化）。
- 对Wiki infobox只有装备名而无品级的模板（饥饿土匪/头目、奴隶猎人等），MVP 使用低阶武器/护甲品级并在模板中注明 `gradeAssumption`。不能把这些品级当精确官方结果。
- `threat` 1/2/3 是按该模板最高属性范围派生的本地难度标签，不是Wiki给的官方威胁评级。

## 2. 第一批8个模板

| id | 名称/种族（基准） | 属性范围（来源摘要） | 武器/护甲覆盖 |
|---|---|---|---|
| `cannibal_hunter` | 食人族猎手 / 绿原 | 力39–51 韧39–51 敏44–56 感49–61；核心技能约39–61 | Wiki主要装备表可用：沙漠军刀·中级救助/旧改装等；装甲兜帽、装甲布、锁链衬衫、流浪汉皮裤/靴。Tagelmust在本地快照缺记录，省略该备选 |
| `cannibal_hunter_captain` | 食人族猎手队长 / 绿原 | 力/韧/敏54–66，感知-5–7（夹到≥1）；近战等54–66 | 沙漠军刀Catun1-3/MkI-III；装甲兜帽、武士盔甲、锁链衬衫、皮裤/靴 |
| `hungry_bandit` | 饥饿土匪 / 绿原 | 力/韧/敏3–7，感知-1–3；近战3–7 | 铁棒低阶、破布衬衫、破布短裤/缠腰布。品级Wiki infobox未给，低阶为MVP假设 |
| `hungry_bandit_leader` | 饥饿土匪头目 / 绿原 | 力/韧/敏4–12，感知-3–5；近战4–12 | 斩马军刀低阶、破布短裤、木凉鞋。品级假设同上 |
| `empire_recruit` | 帝国新兵 / 绿原 | 六维/技能主要1（Wiki基准） | 武士刀Rusted Junk/Rusting Blade、破布短裤（无重量/无品级记录） |
| `dust_bandit` | 沙尘土匪 / 绿原 | 力/韧/敏/感12–18；近战12–18 | 斩马军刀Rusted Junk/Rusting Blade；本地只支持护甲布裙Shoddy/Standard；Wiki的Spiked Helmet、Heart Protector、Samurai Boots本地缺记录，未生成 |
| `slave_hunter` | 奴隶猎人 / 绿原 | 力/韧/敏9–15，感知-2–4；近战9–15 | 铁棒低阶、装甲面甲低阶、木凉鞋；Worn-out Shorts缺本地记录；品级为低阶假设 |
| `droneguard` | Droneguard 兵蜂守卫 / 蜂巢族兵蜂 | 力22–28 韧44.4–51.6 敏37–43... | 长柄武器Mid-Grade Salvage/Old Refitted/Refitted；装甲布、皮革蜂巢背心、装甲布裙；Wiki colored版本映射到本地无染色同名基础款（注明mappedVariants） |

注意：这是**数据与匹配框架 MVP**，不是所有Kenshi NPC全量；未收录的常见原型（圣骑士、圣国仆人、前哨站守卫等）后续可沿用相同格式扩充。线上Wiki是社区整理而非FCS原文，已标来源/commit/revision供核对。

## 3. 程序解析与生成

新 `js/kenshi-npc-templates.js`，在 `kenshi-combat.js` 之后、`kenshi-combat-npc.js` 之前加载；`KenshiCombatNpc` 新依赖它。

### 新关系只走一次

`profileFromRelation`：

1. 若关系已有合法 `战斗档案`：**不重算**，仅补来源标签后返回（见旧档策略）。
2. 新关系：
   - 先读可选字段 `NPC原型` / `原型ID` / `npcArchetype`，只接受注册表 id 或准确标题；
   - 未给字段时仅对 `姓名/关系类型/职业/身份/头衔` 做保守关键词匹配（取最长匹配，避免“队长”被基础“食人族猎手”抢走）；
   - **绝不从描述正文抓数字/武器/护甲**。`老练的冒险家` 描述里即使提到“食人族猎人开局”也不会硬套成食人族猎手。
   - 非法显式id不会乱配：回退通用本地推定，profile记 `templateWarning`。
3. 命中模板：`profileFromTemplate` 用稳定 seed 在各范围取值、组装合法本地装备名/等级/单位；补全29项技能到当前schema，`validate()` 通过后缓存为 `人际关系[i].战斗档案`。

新增字段：

- `profileSource:'wiki-archetype-template'`（模板）；
- `templateId`,`templateTitle`,`templateVersion` 可审计；
- fallback：`profileSource:'local-estimated'`，`templateId`不存在；如非法id有`templateWarning`；
- 新模板仍复用关系既有 `generatedBy:'relation-profile'`, `profileVersion:2` 等兼容字段，不破坏战斗/偷窃/助战读取。

### AI契约

- `KENSHI_MVU_RULES` 新增：首次新增普通人形NPC，如明确属于本轮“NPC原型模板”清单，可加 `"NPC原型":"<id>"`，**只许从清单选**；程序生成只读战斗档案。描述只写种族/外貌/气质/身份，不要先写具体数值/武器/护甲品级，后续以系统给的“战斗档案摘要”为准；不确定/独特具名角色则省略，程序标推定，不得硬套或编造。”
- `buildMessages` 每轮动态附上白名单（`cannibal_hunter=食人族猎手；……`）。AI看到的是程序摘要，才能写后续可见装备。
- 摘要末尾加“档案来源：…”。新模板为设定模板名；旧档案为旧版本地推定；未命中为本地推定。
- 没有改变试炼场 `KenshiCombatNpcAi` 的5个测试对手原型；这次MVP只接剧情人际关系新NPC。

## 4. 旧存档策略（只标来源，不改数值）

- 已有合法 `战斗档案` 在 `ensureRelationProfiles` / `profileFromRelation` 被读取时，若缺 `profileSource`：
  - 来自试炼场招募且关系 `来源==='试炼场招募'` → `trial-recruited`；
  - `generatedBy==='companion'` → `companion`；
  - `generatedBy==='ai'` 或 `generated===true` → `trial-generated`；
  - `generatedBy==='relation-profile'` 或来源不明 → **`legacy-relation-heuristic`**。
- **只加这个字符串元数据**，不改六维、技能、武器、护甲、健康/饱食；不重掷。旧NPC即使名字现在能匹配模板也不会改档案。
- 省去自动批量重算：这些档案可能已用于战斗/偷窃/助战，重算会复活被偷装备或改变既有事实。后续若要“修正当前这档”，需单独做带预览/备份的受控重算功能。
- UI：NPC卡片摘要末尾显示来源徽标；详细属性顶部解释来源。`旧版本地推定` 明确提示可能和描述/世界书不一致；`设定模板 · 名称` 表示属性来自公开Wiki范围且装备来自模板允许本地清单；`本地推定` 表示没匹配到模板。

## 5. 测试与风险

- 新增第34套 `tests/npc-template-test.js`：8模板/来源/范围完整性、所有装备ID可解析；显式原型与最长关键词匹配；“描述里提食人族猎人”不误套；30+种子×8模板全部validate且在clamp后范围、槽位不重复；旧档只标legacy不改任何数值/装备；旧/新同存、招募档案不被误标；UI/prompt接线。
- JSDOM烟测15项：真实加载顺序；旧档案 preserve；新关键词“新的饥饿土匪”自动get hungry_bandit；显式 `NPC原型:cannibal_hunter_captain` 命中队长；坐落卡片显示“旧版本地推定/设定模板·饥饿土匪/设定模板·食人族猎手队长”；提示含白名单、来源摘要、禁止AI编造数值装备；重复setState幂等；无运行时错误。
- 全部永久测试：**34套通过**。
- **平衡警告**：这些是Wiki真实范围，明显高于旧本地随机模板（旧饥饿土匪个位数接近，新食人族猎人约40–60、队长54–66、沙尘土匪12–18；旧随机往往个位数）。**只影响之后新建立的NPC关系**，但可能让现有低属性玩家遭遇这些新NPC时非常难。若需保留旧平衡，需另选“本地平衡档/区域难度档”；不能把当前高数值说成已经过平衡。旧档已有敌人不变。当前用户已存NPC不会突然变强。
- 其他未覆盖：所有原版NPC、各种族倍率、确切的装备概率、完整服装/护甲条目、具名唯一角色（奎因等）注册表、旧档re-roll UI。Template MVP是可扩展骨架，不是“全部对上了”。
