# 装备库扩充（2026-12-30）

## 来源

- 主数据：`mattresspad/kenshi-wiki`，固定提交 `83abc179fafa63b826d7f2662c4a18a134a9e6c1`（MIT）。
- 页面通过 GitHub raw 逐页抓取，脚本按每个条目的分类、Slot、Class、Material、分级表及 revision 解析。
- 中文显示名：`https://kenshi.zone/zh-CN/items-by-type` 官方中文本地化索引，与既有 `kenshi-locale.js` 同源。
- 没有从旧世界书估算装备属性；没有用模型生成数值。

## 新增范围

- 核对128个真实 `Armour` 分类页面；原有49个本地护甲/背包 slug 保持不变。
- 新增 **81 个基础护甲／衣物 slug**、**369 条记录**：
  - 96页为常规六级表，1页（沼泽忍者破布）为四档特殊表，31页为无品级衣物。
  - 新增内容覆盖头饰、鞋靴、衬衫、裤装、轻/中/重甲与特殊护甲，包括佣兵板甲、武术家绑带、护心镜、长袍、大衣、武士靴、三角帽、草帽、囚犯枷锁等。
- `ARMORS` 从244条增至 **613条**：611条来自128个护甲／衣物页，另2条为原有背包配件。
- `ARMOR_BY_SLUG` 从49增至 **130** 个本地化基础名，全部旧名称与旧 ID 保留。

## 字段与校验

- 分级护甲按源表逐档写入 `resist.cut/blunt`、`coverage`、`cutEfficiency`、`weight`、`value`、`gradeIndex`、`gradeLevel`。
- “Harpoon resistance” 目前仍未接入本地战斗，`resist.pierce` 维持旧快照约定为0，不把未使用字段伪装成已生效。
- `Fist protection` 转为 `fistProtection` 与 `fistInjuryMult`，例如武术家绑带0.30×、佣兵板甲0.50×、护心镜等无保护件为1.00×。
- 新增记录按 `slug` 后按品级从 Prototype 到 Masterwork 插入；中文基础名称的模糊查找会落在最低可用品级，而不是 High。
- 解析器曾在重叠49页上与旧快照逐字段比对，除 `coverage` 对象键顺序外无差异，再用于新增页面。

## 十字弩与弩矢参考目录

- `RANGED_WEAPONS`：7把十字弩 × 6档 =42条，含伤害区间、散布角、装填区间、射程、弹速、出血倍率、需求技能、弹药、重量、价值、revision。
- `AMMUNITION`：4种弩矢的每叠数量、价格与适配弩。
- 这些数据通过 `getRangedWeapon()` / `getAmmunition()` 查询，位于独立参考目录；没有放进近战 `WEAPONS`，因此不会被 `getWeapon()` 当成近战武器套用现有公式。
- 远程瞄准、弹道、装填与弩矢消耗尚未实现；装备界面与商人库存也未接入该参考目录。

## 测试

`tests/equipment-expansion-test.js` 校验来源数、分级档位、数值抽样、本地化往返、旧记录不变、开局装备池可解析及远程参考目录。全套测试保持通过。
