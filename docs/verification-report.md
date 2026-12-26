# 战斗原型分阶段验证报告

> **历史快照。** 本报告覆盖阶段 1～3G；阶段 3H 的变更与最新验证见 [hit-weapon-xp-localization.md](hit-weapon-xp-localization.md)。文中 66%基础命中、防守蓄势/反击胜率、移到四肢旁的背包按钮均已过时。

> 分支：`feature/combat-prototype`（仅本地）  
> 最终提交：`a808271 Add post-victory recruitment interaction for generated NPCs`  
> 状态：阶段 1、2A、2B、2C、2D 已完成本地实现与工程验证；**未上传 GitHub / 线上**。

## 阶段对照

| 阶段 | 交付 | 主要文件 |
|---|---|---|
| 1 数据库 + 1v1 | 在线 Wiki 装备快照、七种族部位、3 个预设对手、命中/伤害/护甲/蓄势/撤离、回合引擎、持久化、伤害写回与战报 | `js/kenshi-combat-data.js`、`js/kenshi-combat.js`、`docs/combat-prototype.md` |
| 1 试玩反馈 | 本地试玩统计（胜负/回合/行动使用/对手战绩），不联网 | `js/app.js` localStorage `kenshi_battle_stats_v1` |
| 2A 本地 NPC 生成 | 5 个模板 × 3 难度，种子可复现，在线装备解析与 `validate()` | `js/kenshi-combat-npc.js` |
| 2B AI 剧情 NPC | LLM 只写 `archetypeId + name/title/description`，数值/装备仍本地生成并校验；非法/失败输出不覆盖候选 | `js/kenshi-combat-npc-ai.js` |
| 2C 多人队伍 | 从 `人际关系` 选一名人类同伴组 2v1；玩家→同伴→敌方；敌人可打同伴；同伴七部位伤势写回 `人际关系[*].战斗状态` | `js/kenshi-combat.js`、`js/app.js` |
| 2D 更多角色交互 | 击败生成对手后可收为同伴/放行；写入 `人际关系` 与剧情记录，下一场可作为 2v1 同伴 | `recruitDefeatedEnemy`、`app.js` 结果页招揽面板 |

## 证据

### 装备数据来源

- 从 MIT 许可的 [mattresspad/kenshi-wiki](https://github.com/mattresspad/kenshi-wiki/tree/83abc179fafa63b826d7f2662c4a18a134a9e6c1) 固定 commit 抓取。
- 武器 **480 条** = 32 个武器页 × 15 个厂商等级；护甲/衣物 **238 条** = 48 个物品页（六档护甲 + 无品级衣物）。
- `KenshiCombatData.SOURCE` 保留 repo、commit、MIT 许可、机制参考 URL；试玩大厅显示来源与条目数。
- 旧中文装备名通过明确别名映射到在线记录；代表档选择记录在 `docs/combat-prototype.md`。本地抓取脚本未进入仓库；运行时无需联网。

### 自动测试（8 套，全部 exit 0）

```text
node tests/mvu-test.js
node tests/preset-test.js
node tests/game-feature-test.js
node tests/combat-test.js
node tests/combat-npc-test.js
node tests/combat-npc-ai-test.js
node tests/combat-ally-test.js
node tests/combat-interaction-test.js
```

覆盖重点：

- 战斗数据库：480 武器 / 238 护甲 / 7 种族 / 3 预设全部可解析；同一 seed 同一结果；纯函数不改原 battle。
- 平衡：初始流浪者对入门对手瞄准躯干 93%（约 7.7 回合）；对有挑战/高难对手需靠防守蓄势→重击、装备或同伴；不同动作/装备/瞄准不是单一支配或纯随机。
- NPC 生成：3 档 × 240 种子全部合法确定，非法定义会被拒绝；AI 提示词包含场景/关系/模板，围栏 JSON 可解析，错误输出不覆盖当前候选。
- 队伍：关系过滤只取人类友好同伴；同伴自动行动、敌人会选其为目标、同伴倒下不结束战斗；可选 2v1 的固定种子入门胜率 95% → 100%；状态写回不就地修改旧 state。
- 角色互动：胜利后可招揽；战败/重复/固定预设拒绝；新同伴会成为下场的合法 2v1 候选。

### 浏览器 UI 冒烟（临时 JSDOM 脚本，验证后清除、不依赖 npm 安装）

- 1v1：开始 → 命中/伤害/日志/回合 → 11 回合胜利 → 写完 MVU 与剧情战报 → 离开清理记录。
- 本地生成 NPC：生成候选 → 持久化 → 战斗 → 统计 → 用 `enemyDef` 快照再战。
- AI 适配器：mock `router.generate` 返回围栏 JSON → 姓名/称谓由 AI、装备由本地数据库 → 挑战；非法输出不覆盖候选。
- 2v1：选老兵 → 显示玩家/同伴/敌方三卡 → 同伴自动行动 → 战斗报告含同伴 → 关系条目的 `战斗状态` 写回 → 再战保留同伴。
- 招揽闭环：击败本地生成对手 → 结果页出现招揽 → 收为同伴 → `人际关系` 追加、剧情记录追加 → 回大厅选作同伴 → 成功开启下一场 2v1。

### 本地预览

- 仅本地静态服务：`http://127.0.0.1:8765/`
- 无 GitHub / GitHub Pages 请求执行；分支保护 hook 仍在，远端提交未发生。
- 旧目录 `D:\kenshi-terminal` 保持 `main` 未改动。

## 已知边界（不是本轮完成度宣传）

- 战斗规则是简化原型：在线数值/覆盖率/抗性/穿甲已进入，但 coverage 概率化、cut→blunt 转换、武器技能类别、出血、攻速、远程等未完整复刻原版。
- AI `router.generate` 的真实外部调用没有在本机完成端到端验证；已验证请求构造、mock 响应解析、错误保护。需要用户配置可用 API 后试真实模型。
- 队伍是 1 名可选同伴 + 1 敌人；还没有多同伴/多敌人、队友自主技能选择/治疗/物品、永久死亡或离队好感。
- 角色互动目前只有单步战后招揽（固定好感 35）；没有多轮谈判、性格/阵营拒绝、交易/威胁/比武等。
- “好玩”是主观判断：工程模拟、胜率与本地统计只能提供证据，仍需真人试玩反馈；这些数据不上传。
- 之前的本地世界书开局叙述与装备显示名未必等于官方简中；本次在线校准重点是战斗装备数据库与规则，不重写旧剧情/存档。
