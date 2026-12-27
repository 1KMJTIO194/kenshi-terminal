# Kenshi 大陆 · 废土终端

一个纯前端的 AI 互动文字 RPG。你选择官方开局、自定义角色，以《Kenshi（剑士）》风格的废土世界为舞台，让 AI 主持人根据实时角色状态和世界书继续生成剧情。

> 不需要安装依赖，不需要后端，也没有构建步骤。把本目录放到任意静态网站托管即可分享。

## 在线游玩

**立即游玩：** <https://1kmjtio194.github.io/kenshi-terminal/>

源代码仓库：<https://github.com/1KMJTIO194/kenshi-terminal>

如果你 fork 或复制了本项目，把网页部署到自己的 GitHub Pages 后，访问地址通常是 `https://<你的GitHub用户名>.github.io/<仓库名>/`。

## 功能

- **开始页面**：`开始游戏`（继续存档）、`新的游戏`、`读取存档`、`设置` 四个入口。
- **13 个开局**：12 条官方开局 + 1 条自定义【SSS】挑战。点击开局会展开难度、风格、出生地、初始角色、初始开币、武装、详细背景等资料。
- **两步角色创建**：先看开局详情，再到独立页面填写姓名、性别、年龄、外貌和性格。
- **两级种族选择**：人类（绿原之子 / 焦土之子）、沙克族、蜂巢族（王子 / 兵蜂 / 工蜂）、骨人。
- **随种族变化的初始状态**：角色创建后自动写入种族对应的七部位生命上限、特性等 MVU 初始变量；骨人不会饥饿或疲劳，饱食度与疲劳度始终保持 100% 饱食、0 疲劳，不受开局饥饿惩罚或 AI 错误更新影响。
- **装备管理**：游戏内的武器和护甲可以卸下进入行囊，也可以从行囊重新装备；主武器、副武器、**五护甲槽（头盔 / 铠甲 / 裤子 / 衬衫 / 鞋子）**及独立背包槽分别记录，替换时旧装备回到行囊；旧存档七槽自动迁移。护甲类型分为衣物、轻甲、中甲、重甲，手动装备会同步当前变量、存档与最新回退快照。
- **实时 MVU 状态**：生命、七部位血量、饱食、疲劳、开币（Cats）、装备、物品、技能、声望、任务、人际关系等随剧情更新，并保存每回合快照。
- **所在地（独立页面）**：读取 MVU 中的当前位置和 `人际关系[*].位置`，显示当前地点 NPC、外貌与想法，并可直接点击「交谈 / 观察 / 询问去向」把行动填入剧情，同时展示当地区域、派系与邻近地点情报。
- **世界地图（交互式）**：纯 vanilla SVG 离线交互地图，数据来自固定在线快照的 261 个地点与 70 个区域；支持拖动平移、滚轮/按钮缩放、中英文搜索、分类筛选、点击地点/区域看档案、当前玩家位置高亮、点击「前往」只填剧情行动不直接瞬移。来源许可见 [third-party-kenshi-map-notice.md](docs/third-party-kenshi-map-notice.md)。
- **1v1 回合制战斗原型（本地实验分支）**：在「战斗原型」页用当前角色挑战 3 个本地预设对手，可随机/指定部位攻击、重击、撤离；武器/护甲数据改为从公开在线 Kenshi Wiki 逐项抓取并固化的快照（480 条武器变体、244 条护甲/衣物记录，附带来源 commit 与 MIT 许可），规则参考在线伤害/护甲/穿甲资料后在本地简化并调平衡。结果写回 MVU 与存档，并生成战斗记录供后续剧情参考。详见 [docs/combat-prototype.md](docs/combat-prototype.md) 与本分支 [分阶段验证报告](docs/verification-report.md)。此功能尚未上线，原型数值不是原版 Kenshi 精确公式。
  - 试炼场内置**仅本机**的试玩统计（胜负/回合/各行动使用次数/对手战绩，localStorage，不上传），用来验证玩法是否好玩；可随时清除。
  - **本地 NPC 生成器（阶段 2A）**：5 个原型模板（拾荒学徒 / 沙原游民 / 沙克流亡剑士 / 蜂巢流浪猎手 / 锈骨巡哨）× 3 个难度，可生成带种子、可复现、通过在线装备库校验的新对手。
  - **AI 剧情 NPC（阶段 2B）**：用当前已配置的主 API 生成 NPC 姓名、称谓和氛围描述（可选择模板、参考当前位置与已有人际关系摘要）；数值、技能、装备仍由本地生成器与在线装备库校验，不让模型凭空改平衡。AI 输出异常不会覆盖当前候选。
  - **助战同伴 / 2v1（阶段 2C）**：从当前 `人际关系` 选择一名友好人类同伴一起战斗；同伴自动行动、可被敌人攻击并有自己的七部位伤势，战后写回可选 `战斗状态`，再战/刷新保持。默认不选则仍是原 1v1。
  - **战后角色互动（阶段 2D）**：击败本地/AI 生成的对手后，结果页可选择「收为同伴」或「放对方离开」；收为同伴会写入人际关系、追加剧情记录，并在下一场可被选为助战同伴。串起“生成 NPC → 战斗 → 招揽 → 2v1”的闭环。
  - **可信世界场景包 / Prompt 提效（阶段 3A）**：剧情 Prompt 自动附上当前位置解析到的区域/地点/派系/邻近地点短卡；只给短文本，不下发坐标多边形。`stat_data` 改用紧凑 JSON，实测首回合总字符从 9,342 降到 8,669（应用估算 token 6,228 → 5,780），净省约 448 估算 token 并新增了世界一致性依据。
  - **官方细分技能 Schema v2 + 战斗 XP（阶段 3B）**：`属性与技能` 扩为 8 组 35 项（含武器/远程/运动/科学/贸易细分）；旧存档自动迁移并不丢值。试炼场战斗结束后由本地 `KenshiProgression` 按结构化事件确定性结算 近战攻击/武器技能/近战防御/躲闪/武术/力量/敏捷/韧性 XP，应用资料中的种族倍率与力量公式，结果显示在结果页和战报中；AI 被禁止重复发放。详见 [skills-xp.md](docs/skills-xp.md)。
  - **NPC 档案/物品/地图点击修复与 Wiki 伤害模型（阶段 3C）**：修复地图文字标签无法点击、拖动后吞下一次点击。当前 NPC 卡与人际档案共用一份持久化 `战斗档案`（属性、技能、武器、护甲），新增攻击进入本地试炼、偷窃/暗杀行动填充；装备库物品显示单重/总重/价值，武器护甲有「详细信息」弹窗。战斗伤害改用 Wiki 初始切/钝公式、护甲 coverage/穿透/切割效率转钝击、韧性减伤，并在日志显示拆分。详见 [npc-items-damage.md](docs/npc-items-damage.md)。
  - **属性 / 背包拆分与机械假肢（阶段 3D）**：左侧导航拆为独立「属性」「背包」两页；背包上方为「装备槽位」及「背包」「四肢」按钮。按用户提供的 `kenshi大陆1.json` 角色卡收录 20 种左右型号 × 6 品质＝120 条机械假肢（HP/重量/价值/属性修正），支持缺失肢体安装、卸下回背包、耐久 HP、百分比修正（战斗有效值已读取）；并补充角色卡医疗用品重量/价值元数据。详见 [limbs-inventory.md](docs/limbs-inventory.md)。
  - **背包装备槽与命中修正（阶段 3E）**：`装备状态.背包` 新增真正的装备槽，装备槽位页包含武器/护甲/背包/四肢四组；背包类行囊物品可装备、卸下、替换。命中技能分流改正：持械攻击者用「近战攻击」，徒手攻击者用「武术」；目标持械只以其「近战防御」格挡，目标徒手只以其「躲闪」回避。阶段 3H 已恢复原页签位置、删除防守蓄势并改用资料中的 70% 格挡基准。详见 [backpack-hit-fix.md](docs/backpack-hit-fix.md) 与 [hit-weapon-xp-localization.md](docs/hit-weapon-xp-localization.md)。
  - **背包属性表与效果（阶段 3F）**：录入用户提供的14种背包（含2种游戏中不生成参考项）的占用空间/背包空间/堆叠/重量/价值/负重清除/近战攻击·防御/战斗速度/潜行/躲闪；详情弹窗全列显示。近战攻击/防御平减与躲闪乘区已接入战斗有效技能；重量/价值/详情覆盖「拾荒者的篮子」等。容量、负重清除、战斗速度、潜行、堆叠目前仅数据展示。详见 [backpack-catalog.md](docs/backpack-catalog.md)。
  - **MVU 漏发自动补全与剧情滚动修复（阶段 3G）**：模型回复没有可执行 `<update>` 命令时自动发起一次补发请求，成功显示「MVU 补全 N 条」，仍无更新显示「MVU 未更新」并保留诊断，不再静默让状态过期。点击「剧情日志」或发送新行动明确滚到底部；流式输出中若用户向上翻消息则保留原阅读位置，不再重建 DOM 后跳顶。详见 [mvu-scroll-recovery.md](docs/mvu-scroll-recovery.md)。
  - **命中/武器技能/装备中文化/经验与删防守蓄势（阶段 3H）**：页签恢复 `[装备槽位][背包]` 左、`[四肢]` 右，只保留真正的背包装备槽。目标持械只用近战防御、徒手只用躲闪；等技能基础格挡70%（命中30%），界面与日志写明判定技能。六种武器类别各用对应武器技能（武士刀/军刀/砍刀/重型武器/钝器/长柄刀），伤害与XP随装备类型切换；480条武器与244条护甲显示全部中文化并可反查。删除玩家/敌人的防守蓄势、AI防护倾向和反击状态。战斗经验改按公开资料的事件系数×强敌倍率×种族×`((101−当前技能值)/101)²` 结算；经验条单位由阶段 3I 按官方累积量重算。详见 [hit-weapon-xp-localization.md](docs/hit-weapon-xp-localization.md)。
  - **官方累积量经验条（阶段 3I）**：技能存储升级为 schemaVersion 3，每级固定 100 进度点，`当前技能值 = value + xp/100`，单次获得量按其连续值乘 `((101−当前值)/101)²`，不再叠乘旧的 `100×1.1^(等级−1)` 阈值或 ×10 缓动。旧存档按原有本级进度比例迁移。真实引擎逐击验证：等技能系数1命中到 Lv10/20/30/50/70/80/90/99 分别需 148/333/569/1320/3040/5129/11016/66657 次（与资料表四舍五入最多差3击）；Lv90→91 需1237击。详见 [xp-curve-v3.md](docs/xp-curve-v3.md)。
- **阶段 3K · 溢出负血 / NPC健康饱食 / 营养不良与饿死**：伤害不再截断，七部位可溢出到 −103、−125；严格 `< −max` 才死亡或断肢，恰好−100仍活着/重伤。当前地点 NPC 的摘要/数据增加 `健康 0~100`、`饱食 0~250`，旧关系自动补默认；NPC 饥饿会削弱有效属性/技能，健康按比例带入战斗。营养不良按 kenshi.zone 的 a/floor 曲线作用于力量、敏捷、感知、近战/武术等大部分属性（饱食100时力量仅剩10%）；饱食<200自动“营养不良”、<100“严重营养不良”，低于韧性晕倒阈值时随本地游戏时间推进周期掷晕倒（越饿越频繁），饱食0自动写“饿死”且喂食不复活。详见 [nutrition-overflow-v0.9.md](docs/nutrition-overflow-v0.9.md)。
- **阶段 3L · 所在地人物互动/环境互动按钮与剧情遭遇 NPC**：所在地页内的旧标题替换为「人物互动」「环境互动」两个可切换按钮；环境互动页展示当地情报与 5 个观察/追踪/搜寻/隐蔽/休整行动（只填 AI 剧情输入）。剧情实际遭遇的敌人与动物通过 MVU `人际关系` 的 `临时遭遇:true` 条目即时出现在当前位置 NPC：人形敌人带完整档案可攻击/互动，动物按实际物种显示详情与健康/饱食但只提供观察；遭遇结束由 AI 用 `_.remove` 清理。详见 [location-encounters-v0.10.md](docs/location-encounters-v0.10.md)。
- **阶段 3M · 战斗按钮与武器技能来源（v0.10.1→v0.11）**：核对 `九环刀 · 改装刀` → `ringed-sabre--refitted-blade` → `军刀` 无误，军刀1确实计入伤害/XP，命中仍按近战攻击（截图27%为攻5对防4、武器−2、力量1<需求5.6等修正结果）。v0.10.1 先修复原按钮硬编码普通攻击/重击并显示军刀攻击/军刀重击；用户提供 `E:kenshi数据武器技能.txt` 后，v0.11 依据原文件招式表改为官方招名：军刀/武士刀/长柄刀=左砍，砍刀/重型武器/钝器=重挥，重击=重下劈；界面列出全招式（含武士刀向下二连斩80%+60%、长柄刀重挥），并明确当前原型仅映射显示名、尚未逐招结算多段/范围/打击数。文件同时确认六类持械技能只影响伤害、不随等级解锁新招式；月刃刀/圣骑士十字官方名已改且旧名保留别名；补预留放逐平板剑/牛角斧重武路由。旧负血UI按<=0禁用瞄准/染残废色也修了。详见 [weapon-skill-source-v0.11.md](docs/weapon-skill-source-v0.11.md) 与 [battle-weapon-labels-v0.10.1.md](docs/battle-weapon-labels-v0.10.1.md)。
- **阶段 3N · 简短战后记录与昏迷阈值透明化**：剧情里的【战斗记录·试炼场】不再贴完整逐击日志，「战斗经过」改为“（经历了一场战斗）”；完整 `battle.log` 仍保留在试炼场界面。战后状态同时列我方、敌方和助战同伴的健康/七部位实际值；双方战斗卡直接显示按韧性计算的头部/躯干/腹部昏迷线。核查44回合战例：敌方韧性1的昏迷线是−10.75，最终头−6/躯干−2/腹−4都未到线，所以仍清醒“重伤”不是漏判；玩家躯干−18≤−10.75才昏迷。详见 [concise-report-unconscious-v0.12.md](docs/concise-report-unconscious-v0.12.md)。
- **阶段 3O · NPC详情折叠记忆与性别显示**：所在地/社交卡的“详细属性与武器装备”默认收起，并按键 `kenshi_npc_detail_open_v1` 记住每个NPC的展开/收起状态；切换人物/环境模式、切页或变量刷新都不再强行弹开。所有人形NPC与动物新增性别：普通写男/女、骨人等机械族固定显示“机械族”、动物写雄性/雌性；旧关系缺失时确定性补齐，AI MVU契约要求新遭遇带 `性别`。详见 [npc-details-gender-v0.13.md](docs/npc-details-gender-v0.13.md)。
- **阶段 3P · 世界书排版与递归设置（v0.15收简）**：世界书条目标题改用独立 `.lore-chip` 不再继承 mvu-badge 的错位 margin；**收起时只显示标题/状态徽标/关键词/摘要/展开入口**，不显示递归状态行；不可递归、阻止进一步递归、延迟至递归三项可编辑开关只在展开的“触发设置”面板里，旁边有结构化概率/位置/顺序/主辅关键词。匹配器实际支持 `excludeRecursion`、`preventRecursion`、`delayUntilRecursion`；当时内置角色卡v2曾恢复147/155个原典递归开关；v0.16起详细世界书已换为用户手改版（见下），递归引擎/导入导出兼容 ST extensions/不覆盖自定义世界书均保留。详见 [lorebook-concise-v0.15.md](docs/lorebook-concise-v0.15.md) 与 [lorebook-recursion-ui-v0.14.md](docs/lorebook-recursion-ui-v0.14.md)。
- **阶段 3Q · 用户手改详细世界书（v0.16）**：采用用户手动整理的 [kenshi大陆世界书.json](file:///C:/Users/六六六/Downloads/kenshi大陆世界书.json)（165条）作为新的内置详细世界书 `user-detailed-v3-165`，（v0.16当时与23条核心速查合为188条；**v0.19已取消合并，只保留165条手改详细版，种族摘要原地覆盖，见阶段3T**）；保留用户删掉的11条旧项、70段人工修剪、order/概率/启用状态。全文件64处 `信用点`→`开币`（含社会生活触发词），5个原本无关键词的启用地区条目标题补齐为关键词，73k装备表仍为不注入的重参考。旧内置默认自动升级，详细来源/核对/数据缺口见 [user-detailed-worldbook-v0.16.md](docs/user-detailed-worldbook-v0.16.md)。
- **阶段 3R · AI物品资料与生成武器数值（v0.17）**：新增 `物品资料`（AI MVU 自动写单重/基础价值/描述/武器参数），旧存档未知品先显示明确标注的本地估值；`干肉/绳索/磨尖的骨刀/残破的能量棒` 不再重量未知，能量棒归为食物不再显示主副手。物品栏卡显示单重·总重·单价·总值；生成武器详情包含类型/品级/制造商/伤害基值/切钝穿/攻防加成/穿甲/出血/需求力量/重量/基础价值，并新增红绿“数值增益 / 减益”标签；AI生成近战武器实际参与命中、伤害、穿甲与技能XP。官方Wiki数据优先不覆盖。详见 [item-metadata-generated-v0.17.md](docs/item-metadata-generated-v0.17.md)。
- **阶段 3S · 副手武器名称修复与伤势有效属性（v0.18）**：修正 `getWeaponBaseName` 只认旧 `" - "` 而不认本地化 `" · "` 的问题——`铁棒 · 生锈的兵刃` 现在按图鉴钝器组可放副手，九环刀等仍限定主手。新增 `KenshiInjury` 按MeitouClient实测公式 `lerp(f0,1,H×L)` 用当前头/双臂/躯干腹部伤势降低有效属性与技能；玩家、敌人、同伴战斗及命中后动态刷新、盗贼有效值接入，属性页有因伤减益卡；基础数值仍不改。详见 [injury-attributes-offhand-v0.18.md](docs/injury-attributes-offhand-v0.18.md)。
- **阶段 3T · 默认仅用手改详细世界书并覆盖种族条目（v0.19）**：去掉与核心速查的23条合并，默认只加载用户手改详细版的 **165条** `user-detailed-v4-165-race-summary`，名称 `kenshi大陆 · 完整世界书（手改详细版）`；不再重复叠加 `世界规则（派系与声望）/货币体系与法律` 等核心摘要。原10857字 `种族数据`（id1000）原地替换为161字 `种族核心设定（摘要）`（6关键词、角色定义后、常驻 order30、维持递归false）；保留信用点→开币、五条地区补关键词、启用144/停用21含1heavy、常驻3（摘要/世界规则派系/社会生活）。旧内置默认名自动升级，自定义世界书不覆盖。详见 [worldbook-detail-only-v0.19.md](docs/worldbook-detail-only-v0.19.md)。
- **阶段 3U · 贸易文化只读行情与AI上下文（v0.20）**：新增 `KenshiTradeCultures`，按主TXT优先级（城镇文化只管价格、派系文化管违禁；城镇价按品项优先并回退派系价）解析；补充录入kenshi.zone 1.0.68概览的价格/违禁候选并明确未知/部分/无三态。所在地页新增只读「当地行情·贸易文化」卡（倍率/参考144→1728等、违禁红标、异教镇歧义警告），无买卖按钮不改开币/存档；system prompt的scene packet追加规则上下文限制AI编造。实际商店、库存/现金/补货、不可生成物品、非法建筑执行、守卫罚则未实现。详见 [trade-culture-advisory-v0.20.md](docs/trade-culture-advisory-v0.20.md)（调研/分期见 [trade-cultures-research-v0.20.md](docs/trade-cultures-research-v0.20.md)）。

- **SillyTavern 风格预设**：提示词分块启停、排序、单独编辑，采样参数随预设保存；内置标准预设不可覆盖，支持副本、导入导出 ST Chat Completion 风格 JSON。
- **阶段 3V · 本地商人交易原型与NPC属性占位修复（v0.21）**：当前所在地写有酒保/店主/商人等身份的NPC新增金色「交易」按钮；本地 `KenshiMerchants` 按角色文字/可选`商人类型`归类酒吧、杂货、武器、护甲、衣物、医疗、旅行、科技、食品、黑市10类模板。每名商人首开生成并持久化 `交易档案`（确定性进货/现金）；买入/卖出由纯本地函数原子校验库存、现金、20种行囊上限、数量及违禁拒收，写回开币/物品栏/库存/存档并更新回退快照，不调用AI也不允许AI代为成交。价格＝物品基准×当地贸易文化倍率；出售倍率为贸易品100%、普通物资50%、武器装备25%；忍者/黑市商人可收违禁。公开酒吧资料把干肉基准估值12校正为78并补清酒428等常用货值。UI交易弹窗含商店库存/行囊卖出两栏、金额汇总、禁用原因；完整说明与未实现的补货/城镇浮动等见 [merchant-trading-v0.21.md](docs/merchant-trading-v0.21.md)。同时修复NPC详细属性一排「—」：那只是旧/残缺档案缺少后来加入技能键的占位而非0；显示前由 `KenshiCombatNpc.upgradeProfile` 确定性地补齐29项技能并保留已有值，不再显示裸占位。
- **阶段 3W · 世界书「建筑-酒吧」改写与刷新（v0.22）**：把原2207字酒吧条目重写为2623字，明确「已接入酒保本地交易」与「仅背景/叙事，未接入租床、雇佣兵、整容、招酒吧招募、派系调停、商店警卫」的边界；删除高偷窃/魅力销赃加成、固定3000c销赃贩子现金等与当前程序不符的承诺；保留派系特色酒吧氛围。补触发词 `酒吧/酒保/吧台`（原仅酒馆/酒肆），版本升为 `user-detailed-v5-165-race-summary-bar-trade`，旧内置默认刷新自动更新；销赃贩子识别为黑市商人、整容医生不再误判医疗店；同步fallback摘要。见 [worldbook-bar-v0.22.md](docs/worldbook-bar-v0.22.md)。
- **阶段 3J · 偷窃四技能 / 五护甲槽 / 完整世界书 / 负血规则**：潜行、开锁、偷窃、暗杀接入连续技能与种族 XP；所在地 NPC 的偷窃/暗杀改为本地掷骰并直接写回状态、物品栏、好感、技能和存档，不再只填 AI 行动。NPC 详细档案补全 29 项非属性技能；默认世界书升级为角色卡 176 条原典＋23 条核心速查，并按当前输入相关性在 12000 token 预算内检索；修复中文武器别名的分隔符/品质写法导致“没有详细数据”。七部位可负血，韧性决定重要部位昏迷阈值，头/躯干/腹到 −max 当场死亡，四肢到 −max 才残废，负值未到上限不会开放假肢安装。详见 [thievery-armor-lore-v0.8.md](docs/thievery-armor-lore-v0.8.md)。
- **SillyTavern 风格世界书**：关键词、辅助关键词、常驻/停用、顺序、概率、正文预览与完整内容；支持 ST World Info JSON 和 Character Book 导入、导出。
- **本地存档**：IndexedDB 保存所有会话与变量快照，支持读取、切换、删除、导入和导出。

## 使用前配置

打开网页后点击首页的「设置」，切到 **API 配置**，填写：

- **API Base URL**：兼容 OpenAI `/chat/completions` 的接口，默认是 `https://api.deepseek.com/v1`
- **API Key**：你自己的密钥
- **模型名**：例如 `deepseek-chat`

也可以点「自动检测」尝试读取 `/models`；若接口不支持浏览器跨域请求，就直接手动填写模型名称。

保存后，在首页点「新的游戏」→ 选择开局并点击详情 →「下一步：填写角色档案」→ 选择种族和分支 → 完成创建。

> **API Key 只会保存在你自己的浏览器里，不会写进仓库或发送给本项目作者。**  
> 本项目没有自己的后端，浏览器会直接向你在设置中填写的 API 服务发起请求。因此不要把自己的 Key 写进代码；别人部署后也需要各自配置自己的 Key。

如果接口返回浏览器 CORS 错误，请换用允许浏览器直连的 OpenAI 兼容服务，或由部署者另行提供代理。

## 本地运行

直接双击 `index.html` 通常也能用，但某些浏览器对 `file://` 的存储和网络请求限制较多。更推荐在本目录打开终端后运行任意静态文件服务器，例如：

```powershell
# Python 3
python -m http.server 8080
```

或 Node.js 已安装时：

```powershell
npx serve .
```

然后打开 `http://localhost:8080/`。

## 存档与隐私

- 存档保存在浏览器的 **IndexedDB**，不同玩家、不同浏览器、不同设备互不相通。
- 清理浏览器站点数据会丢失存档；建议在「存档」弹窗定期点击「导出当前存档」。
- 「导出当前存档」会生成 JSON；换设备时在新设备上点「导入存档 JSON」。
- 游戏本身不上传数据到第三方，只有你配置的 AI API 会收到对话请求和组装后的提示词。
- API Key 只由当前浏览器保存，部署到 GitHub Pages 时不会随仓库公开。

## 部署到 GitHub Pages

1. 在 GitHub 新建一个公开仓库，例如 `kenshi-terminal`。
2. 把本目录的以下内容上传到**仓库根目录**（保持目录结构）：
   - `index.html`
   - `css/`
   - `js/`
   - `tests/`（可选，用于测试）
   - `.nojekyll`
   - `.gitignore`
   - `README.md`
3. 打开仓库的 **Settings → Pages**。
4. **Build and deployment → Source** 选 `Deploy from a branch`。
5. Branch 选 `main`，Folder 选 `/(root)`，保存。
6. 等待约 1–2 分钟，GitHub 会给出站点地址：`https://<用户名>.github.io/<仓库名>/`。

本项目使用相对路径加载 CSS 和 JS，不需要配置根路径或构建命令。`.nojekyll` 让 GitHub Pages 直接按静态文件发布，不经过 Jekyll 处理。

也可以把同一目录上传到 Cloudflare Pages、Netlify 或任意支持静态文件的服务器。

### 手动上传与 Git 命令

如果使用 Git：

```powershell
cd D:\kenshi-terminal
git init -b main
git add .
git commit -m "Initial release: Kenshi wasteland terminal"
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

不要把 API Key、`.env`、备份目录、个人存档、浏览器用户数据上传到仓库。`.gitignore` 已忽略常见的本地依赖、日志和备份文件。

## 运行测试

需要本机有 Node.js，不需要 npm install：

```powershell
node tests/mvu-test.js
node tests/preset-test.js
node tests/game-feature-test.js
node tests/combat-test.js
node tests/combat-npc-test.js
node tests/combat-npc-ai-test.js
node tests/combat-ally-test.js
node tests/combat-interaction-test.js
node tests/world-map-test.js
node tests/world-context-test.js
node tests/skills-test.js
node tests/progression-test.js
node tests/damage-test.js
node tests/location-npc-test.js
node tests/limbs-test.js
node tests/hit-defense-test.js
node tests/backpacks-test.js
node tests/mvu-persistence-test.js
node tests/combat-v2-test.js
node tests/xp-curve-test.js
node tests/thievery-test.js
node tests/negative-hp-test.js
node tests/lookup-lore-test.js
node tests/nutrition-test.js
node tests/location-encounters-test.js
node tests/battle-weapon-ui-test.js
```

三十一套测试分别覆盖 MVU 引擎与开局数据、SillyTavern 风格预设模型、静态数据与界面契约、战斗数据库/1v1引擎与平衡模拟、本地 NPC 生成器的确定性与合法性、AI NPC 提示词/JSON 解析与校验、可选助战同伴 2v1 引擎与状态写回、战后招揽与同伴关系闭环、在线世界快照/位置解析/地图契约、场景包与 Prompt 接线、官方细分技能迁移、战斗事件 XP 引擎、Wiki 伤害公式、共享 NPC 档案/物品重量/装备详情与地图点击契约、机械假肢目录/修正叠加/属性背包拆分契约、命中防御技能分流、背包14种属性表/效果、真实 MVU 更新重放与补全/滚动源码契约、全装备中文名反查与经验10/90级倍率、官方累积量经验条与真实逐击边界、官方五护甲槽/偷窃四技能/NPC完整技能档案、严格跌破负上限/−max溢出与肢残阈值、用户手改详细世界书与递归设置、官方实测伤势对有效属性技能的动态减益与副手武器名称修复、AI生成物品单重/总重/价值与生成武器数值/增益减益、完整角色卡世界书与中文武器别名归一化、营养不良官方惩罚曲线与NPC健康饱食晕倒/饿死、贸易文化只读行情/优先级与AI提示（v0.20）、所在地人物互动/环境互动按钮及临时遭遇敌人动物MVU流转、九环刀改装刀的军刀伤害/命中路由与动态战斗按钮、本地商人角色识别/10类库存模板/买卖原子写回/违禁与黑市/AI边界（v0.21）、旧残缺NPC技能档案补齐不再显示—、世界书「建筑-酒吧」与真实本地交易/叙事边界及新触发词（v0.22）。

## 项目结构

```text
kenshi-terminal/
├── index.html               # 页面结构、标题页、角色创建页、设置与各类弹窗
├── css/style.css            # 铁锈/沙土/琥珀色主题与响应式布局
├── js/
│   ├── kenshi-yaml.js       # 无依赖 YAML 子集解析器（解析 [initvar]）
│   ├── kenshi-mvu.js        # MVU 变量命令引擎
│   ├── kenshi-data.js       # 种族、开局、图鉴、世界书、默认协议等静态数据
│   ├── kenshi-presets.js    # SillyTavern 风格提示词预设模型
│   ├── kenshi-combat-data.js # 在线 Wiki 快照归一化：武器、护甲、种族受击权重、预设对手
│   ├── kenshi-locale.js    # 阶段 3H：32类武器/15档品级/48类护甲的中文显示名与反查
│   ├── kenshi-combat.js     # 1v1 回合制纯函数引擎与结算写回
│   ├── kenshi-combat-npc.js # 阶段 2A：本地程序化 NPC 挑战者生成器（数据校验）
│   ├── kenshi-combat-npc-ai.js # 阶段 2B：AI 剧情 NPC 的提示词、解析与本地数值桥接
│   ├── kenshi-world-data.js # 在线地图快照：261 地点 / 70 区域 / 派系查询（只读）
│   ├── kenshi-world-context.js # 给剧情 Prompt 的当前场景短卡（省 token）
│   ├── kenshi-atlas.js      # 交互 SVG 世界地图：平移缩放/搜索/筛选/详情
│   ├── kenshi-skills.js     # 官方细分技能 schema v3（固定100点/级、连续值、旧进度比例迁移）
│   ├── kenshi-progression.js # 事件驱动战斗 XP（公开资料系数、连续值递减、强敌倍率；纯函数）
│   ├── kenshi-items.js      # 物品重量/价值元数据（装备库 + 在线 Wiki 物品页）
│   ├── kenshi-limbs.js      # 20 型号×6品质=120条机械假肢（角色卡）、槽位状态与有效修正
│   ├── kenshi-backpacks.js  # 14种背包属性表（空间/堆叠/重量/价值/清除/攻防/速度/潜行/躲闪）
│   └── app.js               # 页面控制、状态、提示词装配、AI 请求与存档
├── tests/                   # Node 测试
├── docs/combat-prototype.md # 战斗原型设计、规则、模拟结果与后续阶段
├── docs/verification-report.md # 阶段 1~2D 的测试证据、已完成范围与已知边界
├── docs/research-ai-world-map-skills.md # Token/世界数据/地图/技能 XP 研究方案
├── docs/world-map-prompt.md # 阶段 3A：所在地、交互地图与场景包实现记录
├── docs/third-party-kenshi-map-notice.md # 地图快照上游许可与游戏内容版权声明
├── docs/skills-xp.md        # 阶段 3B：技能 schema v2 与战斗 XP 规则/边界
├── docs/npc-items-damage.md # 阶段 3C：点击修复/NPC共享档案/物品重量/伤害模型
├── docs/limbs-inventory.md  # 阶段 3D：属性/背包拆分、装备槽位与四肢机械假肢
├── docs/backpack-hit-fix.md # 阶段 3E：背包装备槽与命中防御技能分流
├── docs/backpack-catalog.md # 阶段 3F：14种背包属性表与效果接入边界
├── docs/hit-weapon-xp-localization.md # 阶段 3H：70%格挡/武器技能/中文化/经验公式/删防守
├── docs/xp-curve-v3.md # 阶段 3I：官方累积量X(L)、固定100点经验条、逐击验证与迁移
├── docs/mvu-scroll-recovery.md # 阶段 3G：剧情滚动定位与漏发 MVU 更新自动补全
├── .gitignore
├── .nojekyll
└── README.md
```

## 说明与限制

- 目前 AI 生成的剧情取决于你所使用的模型；不同模型对中文叙事和 MVU 命令的稳定程度不同。
- 世界书目前内置精炼版；导入完整的 73k 字装备表时该超大条目默认只读，不参与自动注入，以免超出上下文预算。
- 目前已支持种族部位血量、装备操作、预设、世界书、地图等；手动战术战斗系统尚未实装。
- 浏览器建议使用最新版 Chrome / Edge。

## License

本仓库当前未附带开源许可证；如果公开给其他人复用，建议在 GitHub 仓库中补充一个 `LICENSE` 文件。
