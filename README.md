# Kenshi 大陆 · 废土终端

一个纯前端的 AI 互动文字 RPG。你选择官方开局、自定义角色，以《Kenshi（剑士）》风格的废土世界为舞台，让 AI 主持人根据实时角色状态和世界书继续生成剧情。

> 不需要安装依赖，不需要后端，也没有构建步骤。把本目录放到任意静态网站托管即可分享。

## 在线游玩

**立即游玩：** <https://1kmjtio194.github.io/kenshi-terminal/>

源代码仓库：<https://github.com/1KMJTIO194/kenshi-terminal>

如果你 fork 或复制了本项目，把网页部署到自己的 GitHub Pages 后，访问地址通常是 `https://<你的GitHub用户名>.github.io/<仓库名>/`。

## 功能

- **开始与角色创建**：继续存档 / 新的游戏 / 读取存档 / 设置；13 个开局（12 条官方 + 1 条自定义挑战）、两步角色创建、七种族分支、随种族变化的初始状态。
- **角色状态与成长**：七部位生命与实时 MVU 状态（饱食、疲劳、开币、装备、物品、技能、声望、任务、人际关系与每回合快照）；官方细分技能与经验、伤势账本、包扎/恶化/自愈/床铺恢复等本地规则。
- **装备与行囊**：主/副武器、五护甲槽、独立背包槽与四肢；武器、护甲、机械假肢、背包与物品资料可在游戏内查看、装备、卸下；旧存档槽位自动迁移。
- **所在地与世界地图**：所在地人物/环境互动、当前位置 NPC 与临时遭遇；离线交互式世界地图（261 个地点 / 70 个区域）；城镇与派系差异化数据框架（已录入枢纽城、忍者小偷与盗贼塔资料）。
- **城镇动态 · 小队绑定（v0.102）**：主要城镇与枢纽城/叛军基地/中继站自动生成酒保、杂货店主、警卫、居民与每日酒吧小队；城镇居民小队按建筑拆分绑定（酒保→酒吧、杂货店主→杂货店、警卫→城镇守备、居民→小型住宅），酒吧小队绑定城镇整体；城镇显示 Wiki 子分类（暂定映射）与“覆盖未采集”；旧存档自动迁移。详见 [城镇动态绑定](docs/town-binding-v0.102.md)。
- **回合制战斗原型**：1v1/助战、指定部位、武器招式、武术、动物战斗、本地/AI 试炼对手与战后招揽；命中、伤害、装备速度与技能经验由本地规则结算。武器/护甲数据来自固化的 Wiki 快照，详见 [战斗原型](docs/combat-prototype.md)。
- **本地商人交易**：10 类商人识别、买入/卖出、库存/现金与违禁品规则由本地程序结算，不经过 AI；只读贸易文化行情可查。详见 [本地商人交易](docs/merchant-trading-v0.21.md)。
- **忍者小偷 · 盗贼塔（v0.100）**：8 座有塔城镇可进入盗贼塔；10,000 开币入会、会员免费床（床×8/露营床×4）、本地简化训练设施（暗杀/近战攻击/开锁，每次 1 小时）、塔内忍者商人基准价 50% 买卖与 12 小时补货、收购违禁品与赃物。偷窃成功会写入“赃物标记”，普通商人拒收，黑市与塔内商人收购并清除标记。详见 [盗贼塔本地规则](docs/thieves-guild-v0.100.md)。
- **忍者小偷 NPC 与野外小队（v0.104）**：进入盗贼塔时生成塔内常驻 NPC（小偷头头/小偷/忍者警卫/忍者商人/整形外科医生行会，绑定建筑、不重复生成；整形外科医生行会于 v0.106 接入免费整形、改性别与改名服务）；沙克/科技猎手/圣国/联合城控制的主要城镇额外并存一支每日刷新的「忍者小偷酒吧小队」（小偷/小偷销赃犯/忍者，本地原型 3–4 人）；7 个野外区域每日每区域 35% 概率触发 2–3 名流浪刺客（绑定区域，本地原型）。这些人物的通用交易档案均不建立，忍者商人仍只走塔内 50% 商店。详见 [忍者小偷 NPC 接入](docs/thieves-npcs-v0.104.md)。
- **行会整形师 · 免费整形与改名（v0.106）**：整形外科医生行会（Guild Plastic Surgeon）是待在盗贼塔内的忍者小偷角色；进入塔内生成并绑定 `thieves-tower`，资料数值与装备已按用户提供数据录入本地 `战斗档案`。与忍者小偷结盟（入会）后可在塔内向他免费整形、改变性别与改名；改造范围仅限外貌（`角色详情.当前外貌`）与性别（`角色信息.性别`），改名另计（`角色信息.姓名`），不改种族、年龄、属性与物品；本地原型不扣开币、不推进时间。详见 [行会整形师服务](docs/surgeon-service-v0.106.md)。
- **盗贼塔楼层 · 家具绑定与楼层切换（v0.108）**：盗贼塔 4 层改为可切换楼层（第一层桌凳、第二层暗杀人形模型×1/训练模型×2/锁匠训练盒×2、第三层床×3、顶楼露营床×6）；入会与忍者商人商店在第一层、训练设施与行会整形师在第二层、床在第三层、露营床在顶楼，不在对应楼层不能使用该层服务。驻塔 NPC 绑定楼层/家具与站位（头头/商人一层桌旁、整形师二层训练区旁、小偷轮换桌凳/床铺/露营床、警卫各层楼梯口），面板只显示当前楼层人物与设施；模糊数量（桌子×2、凳子×4、露营床×6）与人物楼层分配均为本地原型，旧档已有驻塔人物时自动补齐楼层字段（不新增人物）。详见 [塔内楼层与家具绑定](docs/tower-floors-v0.108.md)。
- **塔内人物楼层互动门槛与人物列表（v0.110）**：楼层/家具绑定延伸到地点页通用人物列表与 NPC 互动——只有进入盗贼塔且位于驻塔人物所在楼层时，才能与塔内人物交谈、观察、询问去向、偷窃、暗杀或攻击；「当前位置 NPC」只列出当前楼层的塔内人物，并在人物卡显示楼层/家具/站位（标注本地原型），其他楼层的塔内人物归入「已知行踪」并标注楼层；塔外或其他楼层互动会被本地拦截。详见 [塔内人物楼层互动](docs/tower-floor-access-v0.110.md)。
- **食人族派系资料与食人族之都据点（v0.112）**：新建 `KenshiCannibals` 数据模块，按用户提供的 Wiki 资料录入食人族派系（关系默认 -100、行为与区域/据点/村庄建筑）、食人族与「食人族斯卡夫」两个种族、食人族/干瘦食人族/食人族领袖/大力士罐头人/肉大人/食人族大巫 6 个角色的属性范围、武器（血肉砍刀/铁棍/月刃刀/长砍刀，古人三档或未知低档）、护甲（锡罐/神圣胸甲 [标准] 5% [高]）与悬赏（10,000/20,000/30,000/40,000）。两个种族加入战斗种族表（受击权重与部位生命），6 个角色加入 NPC 角色层并直接按资料生成 `user-cannibal-data` 战斗档案；食人族派系档案不开放通用建筑。**食人族之都改为食人族据点**：进入时按本地原型编制生成食人族大巫×1、食人族领袖×4、食人族×6、干瘦食人族×4，不再生成酒保/杂货店/守卫/居民/酒馆小队；食人族之村、第一村庄、疑惧实验室默认不生成（仅显式开启时按本地原型编制生成）。攻击路人、绑架/囚笼/烹饪坑、野外小队与大力士罐头人事件尚未接入。详见 [食人族派系资料接入](docs/cannibals-v0.112.md)。
- **食人族斯卡夫种族资料补全（v0.114）**：按用户提供的「食人族斯卡夫（Cannibal Skav）」Wiki 种族页，补全干瘦食人族专属种族的独立数据——头部 100、胸部/腹部/双臂/双腿 80 生命，受击权重 80/140/140/80/40/80/80，奔跑速度 `{[70 + (120 − 70) × 奔跑 / 100] × 2.237 / 10}` 英里/小时（奔跑 0 级 15.659、100 级 26.844），饥饿率 0.6x、视距 1、战斗移动 1、血量 75~150、流血/恢复 1x，免疫酸、不免疫燃烧/沙尘暴/毒气，烹饪经验 +20%、耕作减益，身体比其他食人族小得多；不可作为开局种族，也没有特殊招募角色。战斗种族 `食人族斯卡夫` 不再沿用食人族身体（原本地原型标记移除），干瘦食人族进入战斗后部位生命为 100/80/80/80/80/80/80。详见 [食人族斯卡夫种族资料](docs/cannibal-skav-race-v0.114.md)。
- **Kenshi Wiki 城镇资料补全（v0.116）**：验证可浏览网页后，按 Kenshi Wiki（Fandom）`Major Towns` 与各城镇页面整理 27 座主要城镇的只读资料模块 `KenshiTownData`——英文名、控制派系、区域（中英文）、简介、百科建筑/商店清单（含数量与独特建筑）及来源 URL，中文城镇名/派系/区域与本地世界数据对齐。城镇档案 `KenshiTownProfiles` 解析时为 27 座主要城镇附加 `townReference` / `profile.reference`，建筑面板显示「百科城镇资料」与「百科建筑与商店（资料记录，未接入本地进入）」；`卡特龙流亡者`、`鱼岛`、`南部蜂巢族` 按 Wiki 改为无可进入的本地建筑，其余城镇建筑与服务不变。详见 [Wiki 城镇资料补全](docs/town-data-v0.116.md)。
- **27 座主要城镇的可进入服务建筑、店主与城镇动态（v0.118）**：按 Wiki 建筑清单为全部 27 座主要城镇派生可进入的服务型建筑：酒吧、综合商店、武器/游侠/防具/服装/头部装备/靴子商店、机械/机器人/科技工坊、科技猎人商店、旅行用品店、农场商店/面包房、鱼与毒品贩子、小棚屋与盗贼塔；数量按资料展开为编号建筑（如 酒吧×2 → 酒吧1、酒吧2）。警察局、发电站、兵营、贵族宅邸、神殿、王座、仓库、农场/矿机、奴隶商店、派系总部、囚笼与废墟等只作百科资料显示。城镇动态改为按建筑生成店主（每类商店每城 1 名本地原型店主，绑定该类第一间可进入建筑；恒城酒保绑定酒吧1、蒙格勒科技商人绑定机器人工作坊、鲨鱼村鱼与毒品贩子由黑市商人经营），无城镇档案的地点仍沿用 1 酒保 + 1 杂货店主；守卫 2–4、居民 1–3 不变。进入商店建筑时面板显示店主与「与店主交易」按钮，直接打开现有商人交易窗口。详见 [27 座主要城镇服务建筑与店主](docs/town-services-v0.118.md)。
- **AI 叙事与提示词**：SillyTavern 风格预设与世界书（分块启停、排序、导入导出）；可信世界场景包；MVU 状态指令、更新补全、剧情总结与玩家称谓处理。
- **存档与隐私**：IndexedDB 本地存档与导入/导出；API Key 只保存在浏览器，不随仓库上传。

**详细开发记录**：近期版本与阶段记录（含城镇分类模型、v0.81–v0.96 战斗原型补充、试玩统计、阶段 2A–4Q）已收拢到 [开发阶段与补充记录](docs/development-stages.md)。世界地图来源与许可见 [third-party-kenshi-map-notice.md](docs/third-party-kenshi-map-notice.md)；城镇/派系与盗贼塔数据见 [town-faction-profiles-v0.93.md](docs/town-faction-profiles-v0.93.md)、[shinobi-thieves-data-v0.95.md](docs/shinobi-thieves-data-v0.95.md)、[thieves-guild-v0.100.md](docs/thieves-guild-v0.100.md)；城镇分类与小队绑定见 [town-taxonomy-model-v0.98.md](docs/town-taxonomy-model-v0.98.md)、[town-binding-v0.102.md](docs/town-binding-v0.102.md)；忍者小偷 NPC 接入见 [thieves-npcs-v0.104.md](docs/thieves-npcs-v0.104.md)；行会整形师服务见 [surgeon-service-v0.106.md](docs/surgeon-service-v0.106.md)；盗贼塔楼层/家具绑定与楼层切换见 [tower-floors-v0.108.md](docs/tower-floors-v0.108.md)；塔内人物楼层互动门槛与人物列表见 [tower-floor-access-v0.110.md](docs/tower-floor-access-v0.110.md)；食人族派系资料与食人族之都据点见 [cannibals-v0.112.md](docs/cannibals-v0.112.md)；食人族斯卡夫种族资料见 [cannibal-skav-race-v0.114.md](docs/cannibal-skav-race-v0.114.md)；Wiki 城镇资料补全见 [town-data-v0.116.md](docs/town-data-v0.116.md)；27 座主要城镇服务建筑、店主与城镇动态见 [town-services-v0.118.md](docs/town-services-v0.118.md)；血条显示修复见 [restore-cut-segments-v0.96.md](docs/restore-cut-segments-v0.96.md)。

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

需要 Node.js，无需 npm install。在项目根目录运行全部独立测试脚本：

```powershell
$tests = Get-ChildItem tests -Filter '*-test.js'
$failed = 0
foreach ($f in $tests) {
  node $f.FullName
  if ($LASTEXITCODE -ne 0) { $failed++ }
}
"tests=$($tests.Count) failed=$failed"
```

当前共 **89 套**测试，覆盖 MVU、开局与预设、世界地图/地点、战斗/NPC/同伴、技能与经验、商人/城镇/派系档案、Wiki 城镇资料（27 座主要城镇建筑/商店清单与档案接入）、27 座主要城镇服务型建筑派生/店主生成/建筑内交易、城镇分类与动态小队绑定/迁移、盗贼塔会员/训练/商店与赃物标记、忍者小偷塔内/酒吧/野外 NPC、行会整形师免费整形/改名、盗贼塔楼层/家具绑定、各服务楼层门槛与塔内人物同层互动门槛、食人族派系资料/种族/角色战斗档案与食人族之都据点、食人族斯卡夫独立种族数据、伤势/医疗、建筑面板等。各阶段验证与测试来源见 [开发阶段与补充记录](docs/development-stages.md) 和 [分阶段验证报告](docs/verification-report.md)。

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
│   ├── kenshi-combat-npc.js # 阶段 2A：本地程序化 NPC 挑战者生成器（数据校验）；v0.112：食人族 6 角色直接按 KenshiCannibals 生成战斗档案
│   ├── kenshi-combat-npc-ai.js # 阶段 2B：AI 剧情 NPC 的提示词、解析与本地数值桥接
│   ├── kenshi-world-data.js # 在线地图快照：261 地点 / 70 区域 / 派系查询（只读）
│   ├── kenshi-town-data.js  # v0.116：Kenshi Wiki 27 座主要城镇资料（英文名/派系/区域/简介/建筑商店清单/来源；只读）
│   ├── kenshi-world-context.js # 给剧情 Prompt 的当前场景短卡（省 token）
│   ├── kenshi-atlas.js      # 交互 SVG 世界地图：平移缩放/搜索/筛选/详情
│   ├── kenshi-skills.js     # 官方细分技能 schema v3（固定100点/级、连续值、旧进度比例迁移）
│   ├── kenshi-progression.js # 事件驱动战斗 XP（公开资料系数、连续值递减、强敌倍率；纯函数）
│   ├── kenshi-items.js      # 物品重量/价值元数据（装备库 + 在线 Wiki 物品页）
│   ├── kenshi-limbs.js      # 20 型号×6品质=120条机械假肢（角色卡）、槽位状态与有效修正
│   ├── kenshi-backpacks.js  # 14种背包属性表（空间/堆叠/重量/价值/清除/攻防/速度/潜行/躲闪）
│   ├── kenshi-cannibals.js  # v0.112：食人族（Cannibals）派系/种族/6 角色/村庄建筑/据点编制资料（只读数据）；v0.114：食人族斯卡夫（Cannibal Skav）独立种族数据
│   ├── kenshi-thieves-guild.js # v0.100：盗贼塔会员/免费床/训练设施/忍者商人 50% 商店/赃物规则；v0.106：行会整形师免费整形、改性别与改名；v0.108：楼层切换与各服务楼层门槛；v0.110：塔内人物同层互动门槛 residentAccess
│   └── app.js               # 页面控制、状态、提示词装配、AI 请求与存档
├── tests/                   # Node 测试
├── docs/development-stages.md # 开发阶段与版本补充记录（README 详细历史）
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
- 世界书默认以内置的用户手改详细版为主；超大的装备参考表不参与自动注入，以免超出上下文预算。
- 已支持角色状态、装备、预设、世界书、世界地图与本地回合制战斗原型；未接入或仍为简化的机制，以各阶段文档中的“已知范围/未接入项”为准。
- 各阶段范围、已知边界与测试证据见 [开发阶段与补充记录](docs/development-stages.md) 与 [分阶段验证报告](docs/verification-report.md)。
- 浏览器建议使用最新版 Chrome / Edge。

## License

本仓库当前未附带开源许可证；如果公开给其他人复用，建议在 GitHub 仓库中补充一个 `LICENSE` 文件。
