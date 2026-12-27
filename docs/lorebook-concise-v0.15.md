# v0.15：按用户确认收简世界书条目

v0.14 把递归状态做成了收起状态行里一直显示的 `✕ 不可递归… / ✕ 阻止进一步递归… / ✕ 延迟至递归…`，同时标题/关键词/正文预览/完整内容入口也在同一行里，信息过密，用户反馈“你确定这个样子是改好了吗”。经确认，用户选择：**更简洁：递归开关只在展开后的设置里**。本地标签 `v0.15`。

## 现在的收起状态（默认）

每个世界书条目的 `.lore-row-main` 直接子结构只剩：

1. `.lore-row-title`：条目名 + 常驻/触发方式 chip + tok chip + order chip；
2. `.lore-row-meta`：插入位置 · 关键词数量 · 触发概率；
3. `.lore-keys-line`：主关键词 chips（辅助词有则仍在后面显示副关键词行）；
4. `.lore-content-preview`：内容预览；
5. `.lore-content-details`（默认关闭）：`查看完整内容与触发设置（N 字符）`。

**移除**：`.`lore-recursion-line` 和 `.lore-flag-chip` 的 HTML/CSS 不再出现；收起时看不到不可递归/阻止递归/延迟递归的 ✕/✓ 行，也不会显得状态杂乱。

## 展开后才有递归设置

点击完整内容与触发设置后仍是结构化面板（继承 v0.14）：触发方式、概率、位置、order、constant、选择逻辑、主/辅助关键词，以及三个真正可勾选并保存的开关：

- 不可递归 `excludeRecursion`：不会被其他条目激活；
- 阻止进一步递归 `preventRecursion`：该条目激活后不贡献递归文本；
- 延迟至递归 `delayUntilRecursion`：只在递归阶段尝试激活。

引擎递归逻辑、原始角色卡147/155个 flag 恢复、导入导出兼容 ST extension、默认 v2 自动迁移均保留不改。只调整了信息分层：收起干净，设置放进展开面板。

## 验证

- `tests/lookup-lore-test.js` 更新：仍断言 `updateLoreEntrySetting` / `rememberLoreDetailState` / `.lore-settings-toggles` 存在；改为断言 `lore-recursion-line`、`lore-flag-chip` 不再存在（退出收起行）。
- 临时 JSDOM 端到端11项通过：核心条目仅有 `lore-row-title | lore-row-meta | lore-keys-line | lore-content-preview | lore-content-details` 五个直接段；无 recursion line/flag chip；标题三枚 `.lore-chip` 对齐且无 mvu-badge；默认详情关闭；展开后有且仅有三个递归开关及语义说明，关键词/辅助词仍在面板；完整角色卡的物品-假肢条目收起时同样不显示递归行，展开后 exclude/prevent 仍为 true、delay false。
- Node 永久测试：**26 套全部通过**。
