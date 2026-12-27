# v0.14：世界书条目排版修复与递归设置

本地标签 `v0.14`，仅本地提交。刷新预览即可。

> v0.15 后续：用户确认要更简洁，收起行上的递归 chips 已移除，递归开关只在展开后的触发设置中显示。请以 [lorebook-concise-v0.15.md](lorebook-concise-v0.15.md) 为准；本文保留 v0.14 的实现记录。


## 1. 显示问题修复

用户贴出的旧行结构在标题行复用了全局 `.mvu-badge`（带 `margin-left:6px`），与 `.lore-row-title` 的 flex `gap` 叠加，标题、常驻、token、order 的间距不统一；展开区只是把 `key=[...] constant=...` 一串原始字段塞进一行，递归设置完全没有显示/保留。

现在每个世界书条目：

- 标题行使用独立结构：`<span class="lore-entry-name">标题</span>` + 独立 `.lore-chip`（关键词触发/常驻/超大参考、N tok、order N），不再套用带额外左 margin 的 `.mvu-badge`。窄屏自动换行。
- 关键词行仍用金色主词 chips；辅助词用绿色 chips + 选择逻辑。 
- 新增一行“递归”状态 chips，始终可见：
  - `✓/✕ 不可递归（不会被其他条目激活）`
  - `✓/✕ 阻止进一步递归`
  - `✓/✕ 延迟至递归`
- 展开“查看完整内容与触发设置”后，除了完整正文，现在是结构化的“触发设置”面板：
  - 触发方式、触发概率、插入位置、order、constant、选择逻辑；
  - `关键词 / key` 与 `辅助词 / keysecondary` 的 chips；
  - 三个可编辑开关（写回真实条目并保存 IndexedDB）：
    - **不可递归** `excludeRecursion` — 不会被其他条目激活；
    - **阻止进一步递归** `preventRecursion` — 该条目激活后，不用它的内容触发其他条目；
    - **延迟至递归** `delayUntilRecursion` — 只在递归阶段尝试激活，不参与第一轮关键词扫描；
  - 底部保留 SillyTavern 原始字段映射但增加三个递归字段，不再只显示一串 key。
- 条目展开状态按 `data-lore-detail-id` 在本次页面内记忆；开启/关闭递归开关导致列表重渲染时，仍保持该条目的设置面板展开，不会点一次就自动合上。整页刷新后不保留这种世界书详情临时展开状态（与 NPC 详情的 localStorage 记忆不同）。

## 2. 实际递归语义（不只是显示）

原先匹配器只有“第一轮关键词 + 来自已选内容的单层递归”，没有保存资料里的递归开关。现在：

- `excludeRecursion=true`：第一轮按主扫描文本直接命中仍然有效；但**递归第二轮不会再被其他已选条目的正文触发**。
- `preventRecursion=true`：该条目正常被选中/常驻后，它的正文**不会进入递归触发文本**，所以不会继续触发其他条目；不阻止别人（别的无 prevent 条目）正常直接命中。
- `delayUntilRecursion=true`：非递归第一轮不因关键词选择它；只有已选非 prevent 条目正文进入递归阶段时，才按关键词尝试加入（仍受 `excludeRecursion`、概率、预算限制）。
- constant + preventRecursion：常驻正常注入但不贡献递归文本；constant + 非 prevent 仍可贡献递归文本。
- 概率、辅助关键词逻辑、按预算加入、重排序等相关行为保持。
- 现有本项目的 23 条核心速查没有原始 ST 递归元数据 → 视作 `excludeRecursion/preventRecursion/delayUntilRecursion=false`；完整角色卡176条从原 JSON 恢复原值：`excludeRecursion=true` 147条、`preventRecursion=true` 155条、`delayUntilRecursion=true` 0条。

## 3. 数据导入/导出与旧存档迁移

- `normalizeWorldEntry` 现在读取顶层 camelCase 或 `extensions.exclude_recursion / prevent_recursion / delay_until_recursion`（及 snake 顶层）并规范为布尔字段。
- `toSillyTavernWorldbook` 输出时同时提供顶层 `excludeRecursion/preventRecursion/delayUntilRecursion` 和 `extensions` 里的 ST snake_case 字段，便于再次导入/导出。
- 完整角色卡原典文件更新为 `rolebook-full-v2-177-recursion`，恢复上述147/155个原始开关。
- 世界书引擎记录 `contentVersion`。启动时：
  - 旧的精炼默认或旧完整默认（名称为本应用内置完整版）且版本不是 v2 → 自动重新载入 v2 原典，不丢成没有递归信息的 v1；
  - 用户自行导入且名称不同的世界书仍优先保留，不覆盖；
  - 启用/停用/递归字段保存、恢复默认、导出均保留当前版本标记（自定义导入清空内置版本）。
- 注意：升级到 v2 时会用角色卡原值替换旧默认中缺失的递归开关；你自己此前对内置默认的手工启用/停用修改会在这一次版本升级被刷新，这是为恢复原典递归语义所需。后续对v2的修改会正常持久化，不会被再次刷新。

## 4. 验证

- 扩展 `tests/lookup-lore-test.js`：原典版本/三个 flag 数量与原值（物品-假肢等）、import/export 读写的 camel/snake 字段、引擎三处条件、存档版本刷新与 UI 方法均做断言。
- JSDOM **26 项**全部通过：
  - 默认199条为v2；核心条目默认false；物品-假肢 exclude/prevent 都true。
  - 自造条目 A→B：默认递归选中 A,B；B excludeRecursion → 只 A；A preventRecursion → 只 A；B exclude 但仍可直接被输入关键词选中；C delay 单独不触发、经D内容递归触发。
  - constant prevent 不种下递归、constant 无prevent会触发B。
  - importWorldbookJson 读 extensions.exclude_recursion等；toSillyTavernWorldbook 同时输出 camel和extensions。
  - 新布局：标题仅 lore-entry-name+lore-chip、无 mvu-badge；递归三 chips 可见；展开有结构化触发设置、关键词/辅助词、三项开关；核心默认✕/物品-假肢✓；点击不可递归后写回真实 entry、IndexedDB记录保留 bundle 版本；重渲染后该条详情仍展开且checkbox为true；无运行时错误。
- Node 永久测试：**26 套全部通过**。

## 5. 边界

- 匹配器仍是项目原有的单层递归（只从第一轮命中/常驻的正文触发第二轮，不会无限递归）。`preventRecursion` 控制“该条目是否贡献递归文本”；`delayUntilRecursion` 控制只在第二轮尝试；若要支持多层/延时递归链需另扩引擎，本轮未声称无限递归。
- 展示的“触发概率”仍是0–100值，未新增 `useProbability` 开关；它属于本次用户未要求扩展的 ST 字段。
