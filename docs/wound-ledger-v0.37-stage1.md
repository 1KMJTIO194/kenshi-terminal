# v0.37 第一阶段：可持续保存的伤势账本

本阶段只做数据与战斗回写，不启用流血、恶化、愈合、包扎动作、夹板操作或床铺时间模拟；UI与tooltip明确标注。

## 每部位新增

`身体部位状态[部位].wounds`：

```json
{"cut": 0, "blunt": 0, "untyped": 0, "treated": 0, "stun": 0, "splint": 0}
```

- `cut`／`blunt`：本次战斗实际损失总生命按该次最终护甲后切割/钝击贡献比例拆出的累计伤势；两词与 `armorCut/armorBlunt` 的比例一致，总和等于各次 `damage` 整数损失，浮点保留2位。
- `untyped`：旧档/剧情直接改动扣掉的血量，无法知道类型时不伪造切钝；旧档迁移或再读档会自动把 `max-value-(cut+blunt+untyped)` 的正差额归到这里。`value/max/status` 保持原语义与原引擎判定，全部旧数值规则不变。
- `treated`：未来可包扎的切割伤累计（只能≤cut，当前没有操作会涨，旧档/外部写入的合法数据会保留）。
- `stun`／`splint`：为后续晕眩、夹板预留并持久化，当前结算和恢复时间推进不读取它们。
- `value`仍为战斗有效值，本阶段不因新字段改变伤害、断肢、胜负、XP、AI或平衡。

## 迁移与归属

- `KenshiCombat.ensureWoundState(state)` 对七部位补全并核对账本，幂等、不修改输入；`app.setState`在技能迁移后调用。`unitFromState`也兼容未经过setState的输入；`applyOutcomeToState`把战斗运行时的`wounds`写回原部位，不再只留下总生命值。
- 角色在战斗中被玩家/AI/动物命中都用同一`recordWound`回写。旧 `attack/power`、新官方武器招/武术多段都接入。
- 角色详情七部位伤势卡显示：切、钝、已包扎、晕眩、夹板；有旧伤时加“旧伤未分类”。

## 已知范围

- 还没有任何时间推进减少切割/钝击、把 `treated` 转为恢复、消耗急救包、设置 splint、流血致死等逻辑。
- AI目前仍可能只写value/max/status；程序会在状态读入时把缺失/少记的损失差额记为`untyped`，不推断类型。后续阶段需要规定AI只写总览、不直接写wounds。
- 下一阶段才实现包扎、每秒医疗时钟、恶化/愈合和床铺倍率。

## 验证

新增第40套`tests/wound-accounting-test.js`：

- 七部位默认全0；旧档左臂63/100迁移为untyped37；输入不修改、重复迁移幂等、treated钳制≤cut。
- 真武士刀命中产生切伤；铁棒命中以钝伤为主且同时有切伤，账本总和等于损失HP。
- 玩家被命中后的运行时wounds经`applyOutcomeToState`保存，再`unitFromState`恢复同值；删掉wounds模拟旧档则总损失记untyped、不伪分类。
- UI静态断言伤势字段显示、旧伤未分类及阶段限制说明。
- **40套全套通过**。
