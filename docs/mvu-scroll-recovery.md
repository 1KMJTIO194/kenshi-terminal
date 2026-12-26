# 阶段 3G：剧情日志滚动定位 + 模型漏发 MVU 更新时的自动补全

> 根据用户贴出的 #6–#16 记录反馈。分支 `feature/world-map-xp`，本地实现，未上传。

## 1. 变量为什么看起来没更新

### 诊断证据（来自用户贴出的记录）

- `#8` 标题带 **MVU 更新 6 条**；该回合正文给了 6 条命令（时间、饱食、疲劳、负重、物品栏、奔跑xp）。
- `#10` 带 **MVU 更新 7 条**；该回合给了 7 条（时间、饱食、疲劳、物品栏、潜行xp、奔跑xp、当前状态效果）。
- 但从 `#12`、`#14`、`#16` 开始只有「废土主持 · deepseek-flash」，**没有 MVU 更新徽章，也没有 `<update>` 折叠块**。引擎只有在 `finalParsed.update` 非空时才调用 `applyMvuUpdate` 并设置 `mvuReport`；所以这些回合状态不变不是被回滚，而是模型回复没有给出可执行变量命令。
- 用本地 MVU 引擎按迁移后的 v2 stat_data 重放用户贴出的 #8 的 6 条、#10 的 7 条命令：`applied=6/failed=0/errors=0` 和 `applied=7/failed=0/errors=0`。时间17:10→17:35、饱食241、疲劳22、潜行xp12、奔跑xp58、三条状态效果、两件战利品都实际写入；再经 `KenshiSkills.migrateState` 仍保留。所以命令语法/迁移不是根因。
- 另外发现 AI 的拾取名称不统一：`铁棒 - 生锈的垃圾` 与 `铁棍 - 生锈的垃圾` 都被解析为同一武器数据，但物品栏按字符串分别保留为两条。MVU 引擎按命令如实写入（两件都保留）；这属于 AI 别名不统一，不是更新失败。后续可考虑物品别名合并/提醒 AI 用规范名，当前未改库存语义。

### 新修复：一轮 MVU 自动补全

当主回复解析后 `extractCommands(updateText).length === 0`（包括完全没有 `<update>` 标签或标签为空）时：

1. 保存原故事展示不变（不会把 `<update>` 写进可见正文）。
2. 自动发起**一次**新的 `router.generate` 补发请求，messages = 原组装请求 + 原 assistant 回复 + 一条「系统校验（不是玩家剧情输入）」user消息：
   - 明说上一条没有可执行 `<update>` 命令；
   - 只根据刚写的正文与当前 stat_data 补一个 `<update>` 块；
   - 不重写故事，不输出正文/sum/其他；
   - 确实无变化才输出空 `<update></update>`。
3. 补发内容中若 `extractCommands` 找到命令：设置为 `aiMsg.updateText`，照常走 `applyMvuUpdate`，标 `aiMsg.mvuRepaired=true`；UI 徽章显示 **MVU 补全 N 条**，toast 提示“AI 漏发状态更新，已自动补全并应用 N 条”。
4. 补发仍无命令 / 补发请求失败：不伪造状态变更；标 `aiMsg.mvuMissing=true` 与 `mvuRepairError`，UI 显示 **MVU 未更新** 徽章、红色 toast；折叠内容显示失败原因/补发原文 (`mvuRepairRaw`)，方便检查。原故事保留。
5. 原本已有命令的回复（含部分失败）：不触发补发，仍走原有 `mvuReport`/失败/警告徽章。
6. 代价：这会在“模型漏发或给空 update”的回合多调用一次 API；不修改用户模型设置。Abort 仍可停止补发。

### 测试

新增 `tests/mvu-persistence-test.js`：重放上述6+7条真实命令并通过 v2 迁移/四肢ensure后断言所有关键值；检查补发 prompt、mvuRepaired/mvuMissing、MVU补全/未更新 badge 和滚动源码契约。
临时 JSDOM 冒烟 12项PASS：
- 缺 update 主回复 → 调用第2次补发 → 时钟16:00→17:10写入状态，消息带 `mvuRepaired=true`、report applied1、`MVU 补全 1 条`。
- 补发请求含原 assistant 回复+系统校验 user 提示。
- 可见故事不含 `<update>`。
- 正常带命令回复只调用一次、没有补发。
- 补发仍为空 → `mvuMissing=true`、显示 `MVU 未更新`、不改状态、无报错。

## 2. 点击剧情日志跳最上面

### 原因

- 剧情页使用 window/document 滚动；`renderStory()` 每次直接 `container.innerHTML = html` 重建全部消息。
- 切换到剧情页时 `switchView` 只切 `.active` 显示隐藏，其它页隐藏导致文档高度瞬间改变，浏览器可能把 scroll 钳回顶部；之后没有主动滚到底。
- 流式输出每来一块就重建全部消息，没有任何“用户是否在底部 / 保留原滚动位置”的判断。

### 修复

- 新增 `pageScrollTop()`、`scrollPageToBottom()`（设置 `window.scrollTo` + `document.documentElement/body.scrollTop` 双保险）。
- `renderStory(scrollIntent)`：
  - 在替换 innerHTML **之前**记录原 `scrollTop`、原 `scrollHeight`、viewport 高度，并计算 `wasNearBottom = scrollHeight − (scrollTop+innerHeight) ≤ 180px`。
  - 剧情页可见时：`scrollIntent==='bottom'` 或「原本就在底部且没有指定 preserve」→ 渲染后滚到底；否则恢复原 `scrollTop`（例如用户向上翻旧消息/自动滚动被用户中止时，不会把阅读位置弹回顶部）。
  - 非剧情页可见时不动窗口滚动。
- `switchView('story')` 在显示剧情页后显式 `renderStory('bottom')`：每次点击侧栏「剧情日志」都定位最新底部。
- `sendMessage` 推送用户新行动/助手占位后使用 `renderStory('bottom')`：发送后先滚到最新；之后流式片段仅在用户仍靠近底部时跟随，若用户已向上翻则保留阅读位置。
- `finally` 的 `renderAll()` 仍走 `renderStory()`；底部用户自动跟随最终状态，向上翻的用户保留位置。

临时 JSDOM 模拟滚动：点击剧情按钮后 scrollTop 设为文档底部；流式中把 scrollTop 调到100并增高文档后再次 `renderStory`，位置保持100而未跳顶。详见上面的12项冒烟。
