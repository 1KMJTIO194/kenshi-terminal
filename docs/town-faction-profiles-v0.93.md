# v0.93：城镇与派系差异化数据框架

> v0.94 后续：枢纽城城镇档案已移除 `small-residence`（小型住宅），只保留 `bar`、`thieves-tower`、`small-shack`；通用默认与其他城市仍保留小型住宅。见 [v0.94 说明](hub-remove-residence-v0.94.md)。
>
> v0.95 后续：通用默认建筑已改为 `bar`、`small-residence`，不再默认包含盗贼塔；盗贼塔仅在用户资料列出的 8 座城镇档案中开放。见 [v0.95 说明](shinobi-thieves-data-v0.95.md)。
>
> v0.116 后续：Kenshi Wiki 的 27 座主要城镇资料已录入 `KenshiTownData`（英文名/派系/区域/简介/百科建筑商店清单），`KenshiTownProfiles` 解析时附加 `townReference`/`profile.reference` 并在建筑面板展示；`卡特龙流亡者`/`鱼岛`/`南部蜂巢族` 改为无本地可进入建筑。本文“没有配置专属资料的地点继续使用通用默认”等句子保留 v0.93 当时口径；当前状态见 [town-data-v0.116.md](town-data-v0.116.md)。
>
> v0.118 后续：27 座主要城镇已按 Wiki 建筑清单派生可进入的服务型建筑（`town-profiles-0.4`，服务建筑模板与 `WIKI_BUILDING_MAP`、编号实例、`shopRolesForTown`），城镇动态按建筑生成店主；默认的 `bar`/`small-residence` 仅用于没有城镇档案的地点（如叛军基地、中继站、显式开启的次要地点）。详见 [town-services-v0.118.md](town-services-v0.118.md)。
>
> v0.124 后续：`town-profiles-0.6` 起默认 `bar`/`small-residence` 不再用于所有无档案地点——仅 `GENERIC_FALLBACK_PLACES` 中的 `叛军基地`（仅 `bar`）与 `中继站`（`bar` + `small-residence`）保留通用建筑，其余 210 个无建筑档案地点改为仅资料（空建筑、`layers: data-only`），`HubServices.enter`/`rentBed` 自动拦截。详见 [data-only-places-v0.124.md](data-only-places-v0.124.md)。

## 目标

建立一套可扩展的城镇/派系资料层，让不同城镇和不同派系可以拥有不同的建筑、服务与数据，而不是所有地点共用硬编码面板。框架保持对旧行为的兼容：没有配置专属资料的地点继续使用通用默认，现有枢纽城规则原样保留。

## 新模块

### `js/kenshi-town-profiles.js`

全局对象 `window.KenshiTownProfiles`（Node 下可直接 `require`）。依赖 `KenshiWorldData`，脚本顺序位于世界数据之后、`KenshiHubServices` 之前。

主要数据：

- `BUILDINGS`：建筑定义表，按 id 存放：
  - `bar`：酒吧，`kind: 'bar'`
  - `thieves-tower`：盗贼塔，`kind: 'generic'`
  - `small-residence`：小型住宅，`kind: 'generic'`
  - `small-shack`：小棚屋，`kind: 'shack'`
  每个定义包含显示名、类型、说明。
- `DEFAULT_PROFILE`：所有未配置地点的基线：
  - 建筑：酒吧、盗贼塔、小型住宅；
  - 酒吧床位：露营床 25×4、床 50×8、骨人修理床 200×8，均为普通资料原型；
  - 小棚屋倍率 8（只有档案开放小棚屋时才能使用）；
  - 默认说明文案。
- `FACTIONS`：派系档案，按 `WorldData` 中地点所属派系名称索引。当前内置：
  - `忍者商人`：`barAlliance.reputation = 75`，以及派系说明。
- `TOWNS`：城镇档案，按 `WorldData` 地点中文名索引。当前内置：
  - `枢纽城`：建筑列表额外加入 `small-shack`；酒吧经营派系设为 `忍者商人`；附带枢纽城说明。

### 优先级与合并

解析顺序（后者覆盖前者）：

1. `DEFAULT_PROFILE`
2. 地点控制派系的档案（`place.faction.zh`）
3. 城镇档案（`place.name.zh`）
4. 酒吧所属派系的政策：当城镇档案或当前资料设置了 `services.bar.ownerFaction`，且该派系档案有 `barAlliance` 时，补充酒吧的结盟免费床位条件。

合并规则：

- 普通对象递归合并；
- 数组由更高层的数组整体替换，不与低层拼接；
- 高层传入 `undefined` 不会覆盖低层；
- 未知或重复的建筑 id 会被忽略并写入 warnings；
- 每次解析返回独立副本，不修改 `world-data`、`TownProfiles` 源数据或存档状态。

### `resolve(stateOrLocation, options)`

接受存档状态对象或位置字符串。可选择传入：

- `options.townName` / `options.factionName`：覆盖从世界数据解析出的地点名/派系名；
- `options.townProfile` / `options.factionProfile`：内联资料补丁，适合剧情覆盖和隔离测试，不写回模块内置数据；
- 返回结果包含：
  - `place` / `region` / `townName` / `factionName`；
  - `townConfigured` / `factionConfigured`；
  - `barOwnerFaction`；
  - `townProfile` / `factionProfile`；
  - 合并后的 `profile`；
  - 已校验的建筑定义数组 `buildings`；
  - 生效层 `layers` 与 `warnings`。

`buildingByName(name)` 供 UI/服务按存档中的建筑名查回建筑类型；`buildingsOf(profile)` 解析档案中的建筑 id 列表；`merge` 暴露深合并规则。

## 已接入的模块

### `js/kenshi-hub-services.js`（v0.3）

- 不再硬编码 `小棚屋仅枢纽城`、床位常量表或“忍者商人免费床位”判断。
- `availableBuildings(state, options?)` 返回当前解析档案中的建筑名。
- `enter(state, name, options?)` 按档案允许建筑进入；已知但当前地点未开放的建筑保持 `reason: 'location'`，未知建筑保持 `reason: 'building'`。
- `rentBed(state, type, options?)`：
  - 从当前档案 `services.bar.beds` 读取可租类型、价格、倍率和适用种族字段 `race`；
  - 当前建筑必须是档案中的 `kind: 'bar'`；
  - 结盟免费条件从 `services.bar.freeBedAlliance` 读取，再由玩家声望判定；
  - 租到的住宿记录新增 `机械床` 标记，后续睡觉按该标记决定是否走骨人修理床逻辑；旧存档没有该字段时仍按原类型名回退。
- `sleepShackBed(state, options?)`：要求当前建筑在档案中开放且 `kind: 'shack'`，倍率读取 `services.shack.freeBedMultiplier`。
- 保留原导出 `BUILDINGS`、`BEDS` 与原有方法名，兼容调用方。

### `js/app.js`

- 原“当前城市建筑”硬编码面板替换为 `renderTownBuildingPanel(state, ctx)`。
- 面板现在显示：
  - 当前城镇与地点控制派系标识；
  - 档案中允许的建筑按钮及建筑说明（title）；
  - 档案的说明文字；
  - 酒吧租床按钮（类型、价格、倍率均来自档案）；
  - 仅当档案配置结盟政策时显示免费床位提示（修复了之前非枢纽城也可能显示忍者商人提示的问题）；
  - 小棚屋的免费倍率与按钮文案来自档案；
  - 已租床位/睡觉信息仍按存档渲染。
- 建筑面板仍只在当前位置能匹配到地图上的具体地点时显示。

### `index.html`

脚本顺序加入 `js/kenshi-town-profiles.js`，位于世界数据之后、`KenshiHubServices` 之前。

## 当前实际数据与未接入范围

- 当前内置的专属城镇数据只有枢纽城；它迁移的是原有规则，不是新增猜测性城市设定。
- 当前内置的派系规则只有忍者商人的酒吧结盟政策；其他派系尚未编造建筑或价格数据，会使用通用默认。
- 贸易价格/违禁品仍由 `KenshiTradeCultures` 独立解析；酒吧酒保模板、城镇动态、NPC 生成、悬赏/商店库存等仍使用各自模块，本版没有把它们迁移进 TownProfiles。
- 框架本身支持任意资料字段，但本版实际消费的字段是：
  - `buildings`；
  - `services.bar.ownerFaction`；
  - `services.bar.beds`（`type`、`price`、`multiplier`、`race`）；
  - `services.bar.freeBedAlliance`（`faction`、`reputation`）；
  - `services.shack.freeBedMultiplier`；
  - `notes`；
  - 派系 `barAlliance`。
  未消费的字段不会被 UI 或服务读取。

## 如何添加一个城镇或派系

在 `js/kenshi-town-profiles.js` 的 `TOWNS` 或 `FACTIONS` 中增加条目即可。示例（仅说明结构，不是实际游戏数据）：

```js
FACTIONS['示例派系'] = {
  buildings: ['bar', 'small-residence'],
  services: {
    bar: {
      beds: [
        { type: '示例床', price: 30, multiplier: 6, race: 'organic' }
      ],
      freeBedAlliance: { faction: '示例派系', reputation: 80 }
    }
  },
  notes: '示例派系的建筑与服务说明。'
};

TOWNS['示例城镇'] = {
  buildings: ['bar', 'small-residence', 'small-shack'],
  services: {
    bar: { ownerFaction: '示例派系' },
    shack: { freeBedMultiplier: 6 }
  },
  notes: '示例城镇说明。'
};
```

注意：`buildings` 和 `beds` 是数组，高层会整体替换低层；城镇如果只想修改某个字段，仍应在该字段提供完整的高层数组或对象。

## 验证

- 新增 `tests/town-profiles-test.js`：
  - 枢纽城解析出 4 个建筑（含小棚屋）及 `bar-owner-faction` 生效层，免费床位条件来自忍者商人派系档案；
  - 赫夫特城解析为“联合城”派系、3 个通用建筑、无免费床位；
  - 只匹配区域时不冒充地点，回退通用档案；
  - 内联派系档案可以改变建筑和床位；城镇档案覆盖派系档案；数组为整体替换；
  - 未知/重复建筑 id 被忽略并生成 warnings；解析结果和输入状态隔离；
  - `KenshiHubServices` 使用内联城镇档案验证建筑列表、床位价格/倍率/种族、机械床标记、小棚屋倍率，以及枢纽城原有免费床位行为。
- 更新 `tests/hub-shack-ui-test.js`：
  - 枢纽城面板显示城镇/圣国逃犯标识、小棚屋、忍者商人结盟提示与免费床位；
  - 赫夫特城面板显示赫夫特城/联合城、通用三建筑、不显示小棚屋，即使声望里有忍者商人也不显示免费床位提示，床位按钮仍按档案数据渲染。
- 全量 **75 套测试全部通过**。
- 未上传；本版只建立框架、迁移现有枢纽城/忍者商人数据并接入建筑面板，不改存档结构、战斗或医疗规则。
