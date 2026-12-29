# D&D 5e 物种与种族资料索引

## A01 · 七个 2024 物种与一个 2014 种族

据 DND.26.09.13 的独立特质段核对。七项没有种族属性提升，按 2024 物种结构接入，来源默认关闭，需 DM 同意。节日包 §4881 记载 Roll & Play Press 的旧作修订背景，归类依据为本次收录的特质结构。旧版阴林地精有固定属性与语言。条目及分支总数 2014 从 205 增至 206，2024 从 70 增至 77。下列选项不另算独立物种。

| 名称与节号 | 来源 | 稳定 ID | 选择与手动边界 |
| --- | --- | --- | --- |
| 常春人 Hederan §4880 | `source-2024-tp-holiday-adventure-pack` | `species-2024-tp-hederan` | 小或中型，60 尺黑暗视觉，兽之联结长休一次。自然遮蔽由 DM 判定 |
| 雪人裔 Snowborn §4882 | 同上 | `species-2024-tp-snowborn` | 小或中型构装，寒冷抗性、颤栗之触、虚假生命长休一次。施法属性待 DM 裁定 |
| 雪狐人 Canisar §4883 | 同上 | `species-2024-tp-canisar` | 小型，掘穴 10 尺，黑暗视觉 120 尺，技能三选一。神导术短休一次，临时加速手动 |
| 驯鹿人 Tarandus §4884 | 同上 | `species-2024-tp-tarandus` | 中型，步行 35 尺，技能二选一。角之御短休一次，近战反应 AC 手动 |
| 人形 Manikin §4956 | `source-2024-tp-steinhardt` | `species-2024-tp-manikin` | 人偶为检索别名。小或中型构装，护层与服务型号各选一。盾牌仍生效，缴械条件手动 |
| 灾孽者 Scourgeborne §4957 | 同上 | `species-2024-tp-scourgeborne` | 中型怪兽，善恶与四血系分别选择。3 级解锁，5 级按熟练加值计次数或分钟。中立角色由 DM 裁定 |
| 花卉龙裔 Floral Dragonborn §5287 | `source-2024-tp-floral-dragons` | `species-2024-tp-floral-dragonborn` | 小或中型类人，语言须含龙语，六传承选一。魔法情境视为植物，吐息附效及治疗手动 |
| [阴林地精](species/5e-2014/dankwood-goblin/dankwood-goblin.md) Dankwood Goblin §436 | `muk-index` | `race-2014-dankwood-goblin` | 敏捷 +2、感知 +1。固定两门语言，独立于其他地精，无休息资源 |

[来源隔离、特性、选择及往返用例](../app/test/rules/a01-species.test.ts)覆盖八项。

## X 批次合作与 UA 种族（2026-10-10）

按[《合作与 UA 种族 X01—X05 与 V01 更新计划》](需求文档/合作与UA种族X01-X05更新计划.md)接入五批来源共 **48 条**：X01 Plane Shift 五世界 31 条、X02 探秘艾伯伦 9 条、X03 鬼魅幽谷玩家包 2 条、X04 Beyond Drops 暮精 1 条、X05 幽暗地域二期 UA 5 条。**第三方与 UA 条目按项目既有约定不建 `docs/species/` 逐条资料文件**，只在本索引与各数据模块头注释登记；来源默认关闭、需 DM 同意。

| 批次 | 书 | 规则集 | 来源 ID | 条目 |
| --- | --- | --- | --- | --- |
| X01 | 异界传送 Plane Shift（依夏兰／依尼翠／卡拉德许／赞迪卡／阿芒凯） | 2014 | `tp-planshift-index` | 31 条，见下节 2014 表 |
| X02 | 探秘艾伯伦 Exploring Eberron | 2024 | `source-2024-tp-exploring-eberron` | 9 条，见下节 2024 表 |
| X03 | 鬼魅幽谷：玩家包 Grim Hollow: Player Pack | 2014 | `tp-grim-hollow-index` | 无形之灵 The Disembodied、枉替之子 Wechselkind |
| X04 | Beyond Drops 26.9 | 2024 | `source-2024-tp-beyond-drops` | 暮精 Duskling |
| X05 | 破解奥秘 UA：幽暗地域二期 Underdark Options 2 | 2024 | `source-2024-ua-underdark` | 地渊伊玛斯卡人 Deep Imaskari、寇涛 Kuo-toa、灵吸裔 Illithidkin、蕈人 Myconid（**植物**）、蛛化卓尔 Drider（**怪兽**） |

**本轮五项用户裁定**（详见更新计划 §6.0）：赞迪卡鬼怪「坚毅」抗性以正文条目为准取火焰与心灵；主项与分支属性加值**叠加**（父项写加值、亚种写差值）；《鬼魅幽谷：玩家指南》族裔系统**不纳入本期**；Beyond Drops 来源分类**就地修订**为官方数字专栏；依夏兰 Orc 中文名用「半兽人」、英文名记 Orc。

**待核验未闭合**：暮精本地正文仅 582 字、UA 392／394／395 未见语言条目、393 的第二形态清单未展开，均为**疑似节选**，已保留待核验标注，不据本地页补齐。

## S08—S10官方2024物种（2026-10-10）

新增独立19项：17主项、2精灵血系；来源、接口与逐项验证见[阶段记录](需求文档/其他官方扩展S08-S10实施记录.md)。不覆盖MotM／2014血统，不导入祖先遗产。默认戏法、工具与抗性复用有效选择，详细边界见规则文档。

- [幻身灵（奇械锻炉）](species/5e-2024/efa-changeling/efa-changeling.md)：`species-2024-efa-changeling`。
- [化兽者（奇械锻炉）](species/5e-2024/efa-shifter/efa-shifter.md)：`species-2024-efa-shifter`。
- [战俑（奇械锻炉）](species/5e-2024/efa-warforged/efa-warforged.md)：`species-2024-efa-warforged`。
- [离梦人](species/5e-2024/efa-kalashtar/efa-kalashtar.md)：`species-2024-efa-kalashtar`。
- [科拉瓦](species/5e-2024/efa-khoravar/efa-khoravar.md)：`species-2024-efa-khoravar`。
- [人狼裔](species/5e-2024/rthw-lupin/rthw-lupin.md)：`species-2024-rthw-lupin`。
- [半血裔（魔障深藏）](species/5e-2024/rthw-dhampir/rthw-dhampir.md)：`species-2024-rthw-dhampir`。
- [复生者（魔障深藏）](species/5e-2024/rthw-reborn/rthw-reborn.md)：`species-2024-rthw-reborn`。
- [巫咒之子（魔障深藏）](species/5e-2024/rthw-hexblood/rthw-hexblood.md)：`species-2024-rthw-hexblood`。
- [洛温幻身灵](species/5e-2024/lfl-changeling/lfl-changeling.md)：`species-2024-lfl-changeling`。
- [霜身](species/5e-2024/lfl-rimekin/lfl-rimekin.md)：`species-2024-lfl-rimekin`。
- [波尬](species/5e-2024/lfl-boggart/lfl-boggart.md)：`species-2024-lfl-boggart`。
- [仙灵（洛温）](species/5e-2024/lfl-faerie/lfl-faerie.md)：`species-2024-lfl-faerie`。
- [仙灵（影原）](species/5e-2024/lfl-shadowmoor-faerie/lfl-shadowmoor-faerie.md)：`species-2024-lfl-shadowmoor-faerie`。
- [炎身](species/5e-2024/lfl-flamekin/lfl-flamekin.md)：`species-2024-lfl-flamekin`。
- [洁英（洛温）](species/5e-2024/lfl-kithkin/lfl-kithkin.md)：`species-2024-lfl-kithkin`。
- [洁英（影原）](species/5e-2024/lfl-shadowmoor-kithkin/lfl-shadowmoor-kithkin.md)：`species-2024-lfl-shadowmoor-kithkin`。
- [洛温精灵血系](species/5e-2024/lfl-lorwyn-elf-lineage/lfl-lorwyn-elf-lineage.md)：`species-2024-lfl-lorwyn-elf-lineage`。
- [影原精灵血系](species/5e-2024/lfl-shadowmoor-elf-lineage/lfl-shadowmoor-elf-lineage.md)：`species-2024-lfl-shadowmoor-elf-lineage`。


> 本文档是物种、种族、血统与子种族的选择性加载入口，不属于每次开发任务的立即加载文档。
> 精灵双版本样例已通过审阅；当前索引覆盖计划内全部 2024 核心物种、2014 核心种族与 2014 扩展种族。

## 术语与版本边界

| 规则集 | 项目术语 | 属性提升来源 | 分支称呼 | 程序支持状态 |
| --- | --- | --- | --- | --- |
| `5e-2024` | 物种（Species） | 出身（Background），物种不提供属性提升 | 血统、传承或祖先选择 | 未来独立规则集资料 |
| `5e-2014` | 种族（Race） | 基础种族和部分子种族 | 子种族（Subrace） | 独立参考层，不自动进入 2024 车卡流程 |

- 两套规则的物种、种族、分支和特性 ID 必须完全独立；同名能力也不得隐式复用数值。
- `RaceRule.searchAliases` 仅服务目录检索，不创建条目或修改规则；2014 幻身灵保留旧译「变形怪」，英文 Changeling 与主译名均可搜索，已有草稿稳定 ID 不变。
- 角色只能绑定一个明确的 `ruleset`。跨版本采用内容必须由 DM 明确许可，并建立显式映射，不能叠加两个版本的同名能力。
- 2024 的语言由角色创建规则的其他步骤决定，不把 2014 种族语言直接移植到 2024 物种。

## 通用选择流程

MotM 共33项代码已接入，新增25项与原8项分批及联合回归见 [验收记录](需求文档/MotM完整接入验收记录.md)，历史设计见 [M00准备](需求文档/MotM完整接入实施准备.md)。地底侏儒及灰矮人感官证据未闭合，不标为整书已完成核验。逐项状态见 [逐书矩阵](需求文档/种族扩展逐书矩阵.md)。

S02-A4已接入：[气元素裔](species/5e-2014/motm-air-genasi/motm-air-genasi.md)、[土元素裔](species/5e-2014/motm-earth-genasi/motm-earth-genasi.md)、[火元素裔](species/5e-2014/motm-fire-genasi/motm-fire-genasi.md)、[水元素裔](species/5e-2014/motm-water-genasi/motm-water-genasi.md)。四个独立MotM主种族，创建体型与施法属性必选，不覆盖旧版/2024。逐法术免材料只作为对应种族施放说明；土裔附赠剑刃防护为单独熟练次数资源，不限制普通戏法。法术按等级授予，闭气/土行/两栖/抗性及游泳等情境只展示。

S02-A3已接入：[仙灵](species/5e-2014/motm-fairy/motm-fairy.md)。MotM与巫光机械规则相同，使用同一2014独立条目和双来源，不重复授予。固定小型、三种施法属性必选；1/3/5级法术进入角色卡/跑团/导出，妖火与变巨/缩小各一次长休免费次数，也可消耗合适法术位，不免法术成分。飞行等于当前步行速度及中/重甲禁用只作情境展示，不构造移动引擎。

S02-A2已接入：[兔人](species/5e-2014/motm-harengon/motm-harengon.md)、[多元宇宙版影灵](species/5e-2014/motm-shadar-kai/motm-shadar-kai.md)。兔人在MotM与巫光之间核验为同规则重印，任一来源启用生效，不能叠加两份收益。`RaceRule.initiativeProficiency`为已核验先攻熟练标志；`RaceFeature.resource`用于明确次数/恢复，按有效来源与等级进入局内资源和导出。

MotM首项已接入：[幻身灵（多元宇宙版）](species/5e-2014/motm-changeling/motm-changeling.md)，独立来源`motm-2022-index`。与旧艾伯伦版使用不同ID，搜索和显示可区分，不覆盖旧草稿。2014种族可选登记`fixedLanguages`和`languageChoices`；自选数量与背景相加，固定语言参与导出。未声明的旧条目不自动推断，2024语言基线不变。

- 车卡第 4 步先选择主种族／物种，再根据所选条目动态生成子种族／血统、体型和技能／工具熟练任务；各任务可自由跳转，必选项未完成时给出数量与下一步入口。
- 主候选目录固定保留已选摘要，默认优先显示最多 6 个与职业匹配的推荐项；“查看全部”或输入中英文搜索词后查询完整候选池，并可按精确来源筛选。完整目录与筛选结果同样按「推荐优先、其余保持登记顺序」排序（v1.9.1）。
- 更换主种族／物种时不静默删除旧值；依赖项由既有非破坏语义保留并标记失效，界面转到新产生的首个必选任务。只有规则数据中已有的结构化字段才生成选项，纯文字分支仍按原书／与 DM 确认。

## 文档字段约定

S01-B3：`SpeciesSpellGrant.waivesMaterialComponents`仅在已核验的单个种族法术授予中登记。种族施法分组出口新增`materialFreeSpellIds`，按有效来源、等级和属性过滤；两页及导出注明「无需材料成分（种族施放）」，不修改全局法术成分，也不宣称免语言/姿势或专注。未声明的授予不推断豁免，关闭来源后说明停用。

S01-B2：种族授予法术在无职业施法配置时仍显示和导出。`getSpeciesSpellcastingProfiles`按有效种族链、等级及明确施法属性分组，固定属性优先，未选属性不猜测；每组攻击/DC只使用最终属性和熟练，不借用职业施法人工修正。角色卡与跑团显示来源/属性/数值，共享导出保留逐组特性摘要；有职业施法时不覆盖职业主字段。多来源法术按ID去重，免费次数继续按来源独立；未新增材料免除、法术位许可或种族条目。

S01-B1：`spellcastingAbilityChoices` 的2014选项独立注册，时间线按来源开关生成任务；属性解析只接受唯一、有效且在声明范围内的选择。`spellGrants` 按等级授予，免费次数复用既有跑团资源/休息管道。此契约验证不代表具体扩展种族已接入，也不推断材料免除或使用法术位的权限。

S01-A：2014 扩展允许多种属性加值方案时，用 `RaceRule.flexibleBonusAlternatives` 登记方案 ID、名称及有序分组；草稿 `raceAbilityBonusOptionId` 保存明确选择，缺省采用首方案。原有固定/单一灵活规则不改变；不同规则集独立登记。切换方案保留原 `raceAbilityChoices`，数量不符或非法方案必须重新确认，不截断旧选择。两版 `sizeChoices` 均参与起源阻断和保存；有效体型作为「选定体型」进入共享导出特性，不自动迁移或猜测。

每个物种或种族主文件至少记录：

- 稳定 ID、中文名、英文名、`ruleset`、来源与版权边界。
- 生物类型、体型、速度、感官、语言和属性提升来源。
- 创建角色时的必选项、互斥项、派生值与玩法定位。
- “快速索引 + 特性详解”，包含获得等级、特性 ID、动作或触发、资源恢复、效果和实现校验。
- 分支入口、继承关系，以及 2014/2024 兼容边界。
- 熟练项字段（`RaceRule`）：固定技能熟练 `skillProficiencies`、自选技能规格 `skillProficiencyChoices`（`count` + 限定 `optionIds`，缺省全部 18 项）、工具熟练规格 `toolProficiencyChoices`、武器/护甲熟练 `weaponArmorProficiencies`（展示级）；子种族沿 `parentRaceId` 继承父种族熟练，分支文件可不重复登记继承项。

分支文件只记录相对父项新增或替换的内容，并必须链接回父文件。ID 使用版本前缀，例如：

```text
species-2024-elf
species-2024-elf-drow-lineage
race-2014-elf
race-2014-elf-drow
```

> 实现状态（2026-09-02，v1.1.8）：2014 种族特性已落地为 `app/src/rules/data/race-features-2014.ts`
> （240 条，与本文档资料一致），角色卡与跑团助手「能力」页签分组展示（种族/子种族），按等级过滤。

## 2014 其他官方扩展 S03—S07

22个新增记录（含元素裔父项与分支），三项相同重印沿用旧ID。资料、英文证据待办及实际验收分别记录，不以登记数量代替规则核验。

| 名称 | ID | 资料 |
| --- | --- | --- |
| 枭人 | `race-2014-owlin` | [详细资料](species/5e-2014/owlin/owlin.md) |
| 佛丹人 | `race-2014-verdan` | [详细资料](species/5e-2014/verdan/verdan.md) |
| 坎德人 | `race-2014-kender` | [详细资料](species/5e-2014/kender/kender.md) |
| 洛卡鱼人 | `race-2014-locathah` | [详细资料](species/5e-2014/locathah/locathah.md) |
| 星界精灵 | `race-2014-astral-elf` | [详细资料](species/5e-2014/astral-elf/astral-elf.md) |
| 自动侏儒 | `race-2014-autognome` | [详细资料](species/5e-2014/autognome/autognome.md) |
| 诘弗人 | `race-2014-giff` | [详细资料](species/5e-2014/giff/giff.md) |
| 鼯猴人 | `race-2014-hadozee` | [详细资料](species/5e-2014/hadozee/hadozee.md) |
| 流浆体 | `race-2014-plasmoid` | [详细资料](species/5e-2014/plasmoid/plasmoid.md) |
| 螳螂人 | `race-2014-thri-kreen` | [详细资料](species/5e-2014/thri-kreen/thri-kreen.md) |
| 狮族 | `race-2014-leonin` | [详细资料](species/5e-2014/leonin/leonin.md) |
| 半羊人（旧版） | `race-2014-satyr` | [详细资料](species/5e-2014/satyr/satyr.md) |
| 元素裔（旧版） | `race-2014-genasi` | [详细资料](species/5e-2014/genasi/genasi.md) |
| 气元素裔（旧版） | `race-2014-genasi-air` | [详细资料](species/5e-2014/genasi/genasi-air.md) |
| 土元素裔（旧版） | `race-2014-genasi-earth` | [详细资料](species/5e-2014/genasi/genasi-earth.md) |
| 火元素裔（旧版） | `race-2014-genasi-fire` | [详细资料](species/5e-2014/genasi/genasi-fire.md) |
| 水元素裔（旧版） | `race-2014-genasi-water` | [详细资料](species/5e-2014/genasi/genasi-water.md) |
| 影灵（旧版） | `race-2014-elf-shadar-kai` | [详细资料](species/5e-2014/elf/elf-shadar-kai.md) |
| 定制血统 | `race-2014-custom-lineage` | [详细资料](species/5e-2014/custom-lineage/custom-lineage.md) |
| 半血裔 | `race-2014-dhampir` | [详细资料](species/5e-2014/dhampir/dhampir.md) |
| 巫咒之子 | `race-2014-hexblood` | [详细资料](species/5e-2014/hexblood/hexblood.md) |
| 复生者 | `race-2014-reborn` | [详细资料](species/5e-2014/reborn/reborn.md) |

相同重印：[人马](species/5e-2014/centaur/centaur.md)、[牛头人](species/5e-2014/minotaur/minotaur.md)、[梭螺鱼人](species/5e-2014/triton/triton.md)使用原ID登记双来源，任一启用只授予一次。狮族候选译名疑点按用户确认先沿用本地，不标英文已核验。

`sizeByLevel`用于佛丹人体型升降级；`naturalArmor.requiresUnarmored`约束自动侏儒及螳螂人；`raceToolChoices`保存多项具体工具并兼容旧单项。`lineageHistory`保存转化追溯，`ancestralMovement`是允许保留移动的显式依据，不能从摘要或任意数值输入推断。见 [实施记录](需求文档/其他官方扩展S03-S07实施记录.md)。

## 2014 MotM 独立主种族

全部使用 `race-2014-motm-*`，不叠加旧父种族收益；角色卡、跑团及导出共用有效特性解析。以下「待感官证据」不表示所有数值已确认。

| 中文名 | 英文名 | 资料 | 状态 |
| --- | --- | --- | --- |
| 半羊人（多元宇宙） | Satyr | [详细资料](species/5e-2014/motm-satyr/motm-satyr.md) | 已接入及自动化回归 |
| 幻身灵（多元宇宙） | Changeling | [详细资料](species/5e-2014/motm-changeling/motm-changeling.md) | 已接入及自动化回归 |
| 兔人 | Harengon | [详细资料](species/5e-2014/motm-harengon/motm-harengon.md) | 已接入及自动化回归 |
| 影灵（多元宇宙） | Shadar-kai | [详细资料](species/5e-2014/motm-shadar-kai/motm-shadar-kai.md) | 已接入及自动化回归 |
| 仙灵 | Fairy | [详细资料](species/5e-2014/motm-fairy/motm-fairy.md) | 已接入及自动化回归 |
| 气元素裔（多元宇宙） | Air Genasi | [详细资料](species/5e-2014/motm-air-genasi/motm-air-genasi.md) | 已接入及自动化回归 |
| 土元素裔（多元宇宙） | Earth Genasi | [详细资料](species/5e-2014/motm-earth-genasi/motm-earth-genasi.md) | 已接入及自动化回归 |
| 火元素裔（多元宇宙） | Fire Genasi | [详细资料](species/5e-2014/motm-fire-genasi/motm-fire-genasi.md) | 已接入及自动化回归 |
| 水元素裔（多元宇宙） | Water Genasi | [详细资料](species/5e-2014/motm-water-genasi/motm-water-genasi.md) | 已接入及自动化回归 |
| 人马（多元宇宙） | Centaur | [详细资料](species/5e-2014/motm-centaur/motm-centaur.md) | 已接入及自动化回归 |
| 牛头人（多元宇宙） | Minotaur | [详细资料](species/5e-2014/motm-minotaur/motm-minotaur.md) | 已接入及自动化回归 |
| 熊地精（多元宇宙） | Bugbear | [详细资料](species/5e-2014/motm-bugbear/motm-bugbear.md) | 已接入及自动化回归 |
| 斑猫人（多元宇宙） | Tabaxi | [详细资料](species/5e-2014/motm-tabaxi/motm-tabaxi.md) | 已接入及自动化回归 |
| 海精灵（多元宇宙） | Sea Elf | [详细资料](species/5e-2014/motm-sea-elf/motm-sea-elf.md) | 已接入及自动化回归 |
| 兽人（多元宇宙） | Orc | [详细资料](species/5e-2014/motm-orc/motm-orc.md) | 已接入及自动化回归 |
| 地精（多元宇宙） | Goblin | [详细资料](species/5e-2014/motm-goblin/motm-goblin.md) | 已接入及自动化回归 |
| 大地精（多元宇宙） | Hobgoblin | [详细资料](species/5e-2014/motm-hobgoblin/motm-hobgoblin.md) | 已接入及自动化回归 |
| 歌利亚（多元宇宙） | Goliath | [详细资料](species/5e-2014/motm-goliath/motm-goliath.md) | 已接入及自动化回归 |
| 天狗（多元宇宙） | Kenku | [详细资料](species/5e-2014/motm-kenku/motm-kenku.md) | 已接入及自动化回归 |
| 蛇人（多元宇宙） | Yuan-ti | [详细资料](species/5e-2014/motm-yuan-ti/motm-yuan-ti.md) | 已接入及自动化回归 |
| 吉斯泽莱人（多元宇宙） | Githzerai | [详细资料](species/5e-2014/motm-githzerai/motm-githzerai.md) | 已接入及自动化回归 |
| 吉斯洋基人（多元宇宙） | Githyanki | [详细资料](species/5e-2014/motm-githyanki/motm-githyanki.md) | 已接入及自动化回归 |
| 地底侏儒（多元宇宙） | Deep Gnome | [详细资料](species/5e-2014/motm-deep-gnome/motm-deep-gnome.md) | 已接入，待感官证据 |
| 灰矮人（多元宇宙） | Duergar | [详细资料](species/5e-2014/motm-duergar/motm-duergar.md) | 已接入，待感官证据 |
| 费尔伯格人（多元宇宙） | Firbolg | [详细资料](species/5e-2014/motm-firbolg/motm-firbolg.md) | 已接入及自动化回归 |
| 鸟羽人（多元宇宙） | Aarakocra | [详细资料](species/5e-2014/motm-aarakocra/motm-aarakocra.md) | 已接入及自动化回归 |
| 梭螺鱼人（多元宇宙） | Triton | [详细资料](species/5e-2014/motm-triton/motm-triton.md) | 已接入及自动化回归 |
| 化兽者（多元宇宙） | Shifter | [详细资料](species/5e-2014/motm-shifter/motm-shifter.md) | 已接入及自动化回归 |
| 狗头人（多元宇宙） | Kobold | [详细资料](species/5e-2014/motm-kobold/motm-kobold.md) | 已接入及自动化回归 |
| 阿斯莫（多元宇宙） | Aasimar | [详细资料](species/5e-2014/motm-aasimar/motm-aasimar.md) | 已接入及自动化回归 |
| 雅灵（多元宇宙） | Eladrin | [详细资料](species/5e-2014/motm-eladrin/motm-eladrin.md) | 已接入及自动化回归 |
| 蜥蜴人（多元宇宙） | Lizardfolk | [详细资料](species/5e-2014/motm-lizardfolk/motm-lizardfolk.md) | 已接入及自动化回归 |
| 龟人（多元宇宙） | Tortle | [详细资料](species/5e-2014/motm-tortle/motm-tortle.md) | 已接入及自动化回归 |

限定工具规格支持 `optionIds/required`，半羊人必须选具体乐器，旧种族缺选提示规则不变。`RaceRule.choices` 复用 `selections` 和时间线任务，依赖、来源、等级及重复记录统一过滤；非法原值保留但停用。`RaceFeature.selectionRequirement` 支持主检查点、选项及额外检查点依赖，雅灵必须具有有效季节和能力属性才授予妖精步/季节效果。`naturalArmor` 声明基础值、是否加敏捷及禁止穿甲；替代公式不叠加。

逐法术契约增加 `waivedComponents`、`canCastWithSpellSlots`、`atWill` 与 `targetRestriction`，不改全局法术元数据或专注。吉斯免全部成分，蛇人仅蛇无限次施放不伪造次数资源，职业同名法术保持独立路径。

## 2024 核心物种

| 物种 | 英文名 | 详细资料 | 分支 | 状态 |
| --- | --- | --- | --- | --- |
| 阿斯莫 | Aasimar | [2024 阿斯莫](species/5e-2024/aasimar/aasimar.md) | 天界启示三形态保留在主文件选择表 | 已核验；商业摘要 |
| 龙裔 | Dragonborn | [2024 龙裔](species/5e-2024/dragonborn/dragonborn.md) | 龙族祖先保留在主文件选择表 | 已核验 |
| 矮人 | Dwarf | [2024 矮人](species/5e-2024/dwarf/dwarf.md) | 无机械血统分支 | 已核验 |
| 精灵 | Elf | [2024 精灵](species/5e-2024/elf/elf.md) | [卓尔](species/5e-2024/elf/elf-drow-lineage.md)、[高等精灵](species/5e-2024/elf/elf-high-elf-lineage.md)、[木精灵](species/5e-2024/elf/elf-wood-elf-lineage.md) | 已核验 |
| 侏儒 | Gnome | [2024 侏儒](species/5e-2024/gnome/gnome.md) | [森林侏儒](species/5e-2024/gnome/gnome-forest-lineage.md)、[岩石侏儒](species/5e-2024/gnome/gnome-rock-lineage.md) | 已核验 |
| 歌利亚 | Goliath | [2024 歌利亚](species/5e-2024/goliath/goliath.md) | 六种巨人祖先保留在主文件选择表 | 已核验 |
| 半身人 | Halfling | [2024 半身人](species/5e-2024/halfling/halfling.md) | 无机械血统分支 | 已核验 |
| 人类 | Human | [2024 人类](species/5e-2024/human/human.md) | 无独立血统文件 | 已核验 |
| 兽人 | Orc | [2024 兽人](species/5e-2024/orc/orc.md) | 无独立血统文件 | 已核验 |
| 提夫林 | Tiefling | [2024 提夫林](species/5e-2024/tiefling/tiefling.md) | [深渊](species/5e-2024/tiefling/tiefling-abyssal-legacy.md)、[冥界](species/5e-2024/tiefling/tiefling-chthonic-legacy.md)、[炼狱](species/5e-2024/tiefling/tiefling-infernal-legacy.md) | 已核验 |

## 2014 核心种族（开放内容）

以下种族与子种族以 [2014 Basic Rules：Races](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/races) 与 SRD 5.1 为依据，可整理到规则实现级。

| 种族 | 英文名 | 详细资料 | 子种族 | 状态 |
| --- | --- | --- | --- | --- |
| 矮人 | Dwarf | [2014 矮人](species/5e-2014/dwarf/dwarf.md) | [丘陵矮人](species/5e-2014/dwarf/dwarf-hill.md)、[山地矮人](species/5e-2014/dwarf/dwarf-mountain.md)、[地底矮人](species/5e-2014/dwarf/dwarf-duergar.md)（商业） | 已核验 |
| 精灵 | Elf | [2014 精灵](species/5e-2014/elf/elf.md) | [卓尔](species/5e-2014/elf/elf-drow.md)、[高等精灵](species/5e-2014/elf/elf-high-elf.md)（含日/月精灵叙事分支）、[木精灵](species/5e-2014/elf/elf-wood-elf.md)、[海精灵](species/5e-2014/elf/elf-sea-elf.md)（商业）、[伊拉德林](species/5e-2014/elf/elf-eladrin.md)（商业）、[苍白精灵](species/5e-2014/elf/elf-pallid-elf.md)（商业） | 已核验 |
| 半身人 | Halfling | [2014 半身人](species/5e-2014/halfling/halfling.md) | [轻足半身人](species/5e-2014/halfling/halfling-lightfoot.md)、[强心半身人](species/5e-2014/halfling/halfling-stout.md)、[莲沼半身人](species/5e-2014/halfling/halfling-lotusden.md)（商业） | 已核验 |
| 人类 | Human | [2014 人类](species/5e-2014/human/human.md) | [变体人类](species/5e-2014/human/human-variant.md)（可选规则，需 DM 许可） | 已核验 |
| 龙裔 | Dragonborn | [2014 龙裔](species/5e-2014/dragonborn/dragonborn.md) | 龙族祖先保留在主文件选择表；[费兹本龙裔三型](species/5e-2014/dragonborn/dragonborn-fizban.md)（色龙/宝石/金属，商业可选规则） | 已核验 |
| 侏儒 | Gnome | [2014 侏儒](species/5e-2014/gnome/gnome.md) | [森林侏儒](species/5e-2014/gnome/gnome-forest.md)、[岩石侏儒](species/5e-2014/gnome/gnome-rock.md)、[地底侏儒](species/5e-2014/gnome/gnome-deep-gnome.md)（商业） | 已核验 |
| 半精灵 | Half-Elf | [2014 半精灵](species/5e-2014/half-elf/half-elf.md) | 无核心子种族 | 已核验 |
| 半兽人 | Half-Orc | [2014 半兽人](species/5e-2014/half-orc/half-orc.md) | 无核心子种族 | 已核验 |
| 提夫林 | Tiefling | [2014 提夫林](species/5e-2014/tiefling/tiefling.md) | [九大炼狱血统](species/5e-2014/tiefling/tiefling-legacies.md)（商业可选规则） | 已核验 |

## 2014 扩展种族（商业内容）

以下种族来自商业补充书，只记录稳定 ID、属性提升、原创玩法摘要、选择提示、兼容边界和官方链接，不复制规则正文；未经核验的具体效果不得进入自动计算。

| 种族 | 英文名 | 来源 | 详细资料 | 分支 | 状态 |
| --- | --- | --- | --- | --- | --- |
| 哥布林 | Goblin | VGM | [2014 哥布林](species/5e-2014/goblin/goblin.md) | 无 | 已实现；商业摘要 |
| 大地精 | Hobgoblin | VGM | [2014 大地精](species/5e-2014/hobgoblin/hobgoblin.md) | 无 | 已实现；商业摘要 |
| 熊地精 | Bugbear | VGM | [2014 熊地精](species/5e-2014/bugbear/bugbear.md) | 无 | 已实现；商业摘要 |
| 兽化人 | Shifter | ERftLW | [2014 兽化人](species/5e-2014/shifter/shifter.md) | [熊皮](species/5e-2014/shifter/shifter-beasthide.md)、[长牙](species/5e-2014/shifter/shifter-longtooth.md)、[疾行](species/5e-2014/shifter/shifter-swiftstride.md)、[野猎](species/5e-2014/shifter/shifter-wildhunt.md) | 已实现；商业摘要 |
| 天裔 | Aasimar | VGM | [2014 天裔](species/5e-2014/aasimar/aasimar.md) | [守护者](species/5e-2014/aasimar/aasimar-protector.md)、[惩戒者](species/5e-2014/aasimar/aasimar-scourge.md)、[堕落者](species/5e-2014/aasimar/aasimar-fallen.md) | 已实现；商业摘要 |
| 歌利亚 | Goliath | EEPC/VGM | [2014 歌利亚](species/5e-2014/goliath/goliath.md) | 无 | 已实现；商业摘要 |
| 猫人 | Tabaxi | VGM | [2014 猫人](species/5e-2014/tabaxi/tabaxi.md) | 无 | 已实现；商业摘要 |
| 特里同 | Triton | EEPC/VGM | [2014 特里同](species/5e-2014/triton/triton.md) | 无 | 已实现；商业摘要 |
| 半巨人 | Firbolg | VGM | [2014 半巨人](species/5e-2014/firbolg/firbolg.md) | 无 | 已实现；商业摘要 |
| 兽人 | Orc | VGM | [2014 兽人](species/5e-2014/orc/orc.md) | 无 | 已实现；商业摘要 |
| 鸦人 | Kenku | VGM | [2014 鸦人](species/5e-2014/kenku/kenku.md) | 无 | 已实现；商业摘要 |
| 狗头人 | Kobold | VGM | [2014 狗头人](species/5e-2014/kobold/kobold.md) | 无 | 已实现；商业摘要 |
| 鸟人 | Aarakocra | EEPC/VGM | [2014 鸟人](species/5e-2014/aarakocra/aarakocra.md) | 无 | 已实现；商业摘要 |
| 蜥蜴人 | Lizardfolk | VGM | [2014 蜥蜴人](species/5e-2014/lizardfolk/lizardfolk.md) | 无 | 已实现；商业摘要 |
| 蛇人 | Yuan-ti Pureblood | VGM | [2014 蛇人](species/5e-2014/yuan-ti/yuan-ti.md) | 无 | 已实现；商业摘要 |
| 战俑 | Warforged | ERftLW | [2014 战俑](species/5e-2014/warforged/warforged.md) | 无 | 已实现；商业摘要 |
| 幻身灵 | Changeling | ERftLW | [2014 幻身灵](species/5e-2014/changeling/changeling.md) | 无 | 已实现；商业摘要；旧名「变形怪」可搜索 |
| 卡拉司塔 | Kalashtar | ERftLW | [2014 卡拉司塔](species/5e-2014/kalashtar/kalashtar.md) | 无 | 已实现；商业摘要 |
| 龟人 | Tortle | Tortle Package | [2014 龟人](species/5e-2014/tortle/tortle.md) | 无 | 已实现；商业摘要 |
| 吉斯 | Gith | MToF | [2014 吉斯](species/5e-2014/gith/gith.md) | [吉斯洋基人](species/5e-2014/gith/gith-githyanki.md)、[吉斯泽莱人](species/5e-2014/gith/gith-githzerai.md) | 已实现；商业摘要 |
| 米诺陶 | Minotaur | GGR | [2014 米诺陶](species/5e-2014/minotaur/minotaur.md) | 无 | 已实现；商业摘要 |
| 半人马 | Centaur | GGR | [2014 半人马](species/5e-2014/centaur/centaur.md) | 无 | 已实现；商业摘要 |
| 维达肯 | Vedalken | GGR | [2014 维达肯](species/5e-2014/vedalken/vedalken.md) | 无 | 已实现；商业摘要 |
| 洛克斯 | Loxodon | GGR | [2014 洛克斯](species/5e-2014/loxodon/loxodon.md) | 无 | 已实现；商业摘要 |
| 析米克混血 | Simic Hybrid | GGR | [2014 析米克混血](species/5e-2014/simic-hybrid/simic-hybrid.md) | 无 | 已实现；商业摘要 |

## 第三方合作种族与物种（G3-I1，共 63 条）

G3-I1（2026-09-21）补录第三方合作书中的种族／物种 **63 条**（2014 写法 45 + 2024 写法 18），全部挂在默认关闭的「合作内容」来源下、需 DM 同意后启用；只登记选择与展示所需元数据与原创中文摘要，效果不进入自动计算。

**文档口径**：与第三方子职（见 [`dnd-classes.md`](dnd-classes.md) §4.3）一致，**第三方条目不在 `docs/species/` 下建立逐条资料文件**（该目录只登记核心与官方种族／物种），来源、兼容边界与摘要以数据模块头注释和本节表格为准。

### 2014 写法（45 条，进 `5e-2014` 仓库）

| 书 | 主族 | 亚种 | 来源 ID |
| --- | --- | --- | --- |
| 《胧忆岛》 | 达良人 Dara、鸣玉族 Nakudama | — | `tp-obojima-index` |
| 《谦卑林》 | 浣熊族 Mapach、狡狐族 Vulpin、猬族 Hedge、跳鼠族 Jerbeen、鹿族 Cervan、隼族 Raptor、雉族 Gallus、鸦族 Corvum、鸮族 Strig、鸽族 Luma | 林地鹿／叉角鹿；海隼族／风隼族；靓雉族／野雉族；昏鸦族／煽鸦族；敦实鸮／迅疾鸮；黑鸽族／艳鸽族（12 条） | `tp-humblewood-index` |
| 《黯潮之书》 | 熊民 Bearfolk、达拉库食尸鬼 Darakhul、幽影地精 Shadow Goblin、影蚀人类 Umbral Human、疾步族 Quickstep、猬族（灵魂渡者）Spiritfarer Erina、树鼠族 Ratatosk、萨塔雷（无缚者）Unbound Satarre、鸦族（崇高）Sublime Ravenfolk、幽影（冥河）Stygian Shade | 影裔熊民；达拉库食尸鬼（熊民／人类遗承）；影蚀人类（嬗变者／天赋者）；艾科尔／特拉德瓦克特树鼠族；影妖精／暗精灵／月精灵（父种族＝核心精灵）；玄命侏儒（父种族＝核心侏儒）（11 条） | `tp-ebon-tides-index` |
| 《鬼魅幽谷：玩家包》（X03） | 无形之灵 The Disembodied、枉替之子 Wechselkind（2 条，无亚种） | — | `tp-grim-hollow-index` |
| 《异界传送 Plane Shift》（X01） | 依夏兰：人类、人鱼（绿／蓝 2 亚种）、吸血鬼、半兽人、地精、塞连；依尼翠：依尼翠人类（4 行省亚种）；卡拉德许：人类、乙太种、精灵、矮人、维多肯；赞迪卡：人类、人鱼、吸血鬼、精灵、寇族、鬼怪；阿芒凯：人类、牛头人、胡狼人、艾文（鹭首／鹰首 2 亚种）、那伽（31 条） | 人鱼绿／蓝；依尼翠加渥尼／凯锡革／涅非利亚／史顿襄；艾文鹭首／鹰首（共 8 亚种） | `tp-planshift-index` |

**X01 已核验要点**：全分支为 2014 写法；人类与半兽人直接引用《玩家手册》模板（`countsAsRaceIds`，不重复授予）；依尼翠人类为**替换式方案**（`replacesParentBonuses`，原文要求不再使用 PHB 人类变体）；属性加值按用户裁定**叠加**——主项写父项、亚种只写差值（例：艾文父项敏捷 +2 ＋ 鹰首感知 +2）。赞迪卡鬼怪「坚毅」抗性以正文条目为准取**火焰与心灵**（依夏兰章末概述作强酸与火焰，已在 description 保留差异说明）。

### 2024 写法（进 `5e-2024` 仓库）

| 书 | 主族 | 亚种 | 来源 ID |
| --- | --- | --- | --- |
| 《歪曲之月》 | 丝虫种 Silkborn、丰收种 Harvestborn、咒狼种 Curseborn、沼泽种 Bogborn、深潜种 Deepborn、灰烬种 Ashborn、疫鼠种 Plagueborn、石像种 Stoneborn、线偶种 Threadborn、绘骨种 Relicborn、苍羽种 Azureborn、诡木种 Gnarlborn、霜墓种 Graveborn（13 条，无亚种） | — | `source-2024-tp-crooked-moon` |
| 《瓦尔达的秘密尖塔》玩家包Ⅰ | 匠偶 Geppettin、曼德拉 Mandrake | 素瓷／枢木／毛绒匠偶（3 条） | `source-2024-tp-valdas-spire` |
| 《探秘艾伯伦》（X02） | 卡拉默陆行者（人鱼）Kalamer Landwalker、厄兆者 Ruinbound、约衮塔珥（半兽人）Jhorgun'taal、达坎伽珥达（大地精）Dhakaani Ghaal'dar、达坎古珥达（熊地精）Dhakaani Guul'dar、达坎哥林达（地精）Dhakaani Golin'dar、鬣狗人 Gnoll、鲨华鱼人 Sahuagin（8 条）＋阿斯莫变体（艾伯伦）1 条 | — | `source-2024-tp-exploring-eberron` |
| 《Beyond Drops》26.9（X04） | 暮精 Duskling（1 条） | — | `source-2024-tp-beyond-drops` |
| 破解奥秘 UA：幽暗地域二期 Underdark Options 2（X05） | 地渊伊玛斯卡人 Deep Imaskari、寇涛 Kuo-toa、灵吸裔 Illithidkin、蕈人 Myconid（**植物**）、蛛化卓尔 Drider（**怪兽**）（5 条） | — | `source-2024-ua-underdark` |

**X02 已核验要点**：原书 2020 年出版，但本地中文版正文版式已整体 2024 化（八条种族全部含「生物类型」且不含「属性值提升」），故登记在 2024 仓库。**4927／4929 的 CHM 标题与文件名对调**，已按正文英文名登记为「达坎伽珥达（大地精）」与「达坎哥林达（地精）」；4916 幻身灵旅者与 4933 马伦蒂是**背景**（不计入种族），且已修正其来源归属为 `source-2024-tp-exploring-eberron`。阿斯莫变体只挂 `countsAsRaceIds`、不挂 `parentRaceId`，以免自动授予基础条目中被替换的「光明使者」。

**X05 已核验要点**：五项**全部是玩家种族**，但蛛化卓尔／蕈人／寇涛另有同名的官方怪物条目，必须独立登记、不合并。蕈人为**植物**、蛛化卓尔为**怪兽**（2024 术语），按约定写在 `description` 并明示「不属类人生物」；`RaceRule` 无 creaturesType 字段，若日后要让依赖「类人生物」的效果自动判定须另立字段或 `RaceFeature`。

**2024 物种不给属性加值**（属性来自背景），故 2024 条目的 `fixedAbilityBonuses` 一律为空；2014 写法条目按 2014 口径使用 `属性值提升` 与固定／自选加值。

**未登记（留档）**：胧忆岛的「人类」「精灵」两页只有风味文字、无种族特质段（规则数据已在核心种族中登记）；谦卑林的「鸟族」「地族」是分类总览页而非可玩种族；此前漏识别的花卉龙裔和灾孽者已在 A01 据 §5287 和 §4957 的完整特质段补录。

## 来源与版权边界

- 2024 的九个开放物种以 [2024 Free Rules：Character Origins](https://www.dndbeyond.com/sources/dnd/br-2024/character-origins) 与 SRD 5.2.1 为依据，可用项目原创表述整理到规则实现级；阿斯莫来自商业版 2024 PHB，只记录摘要。
- 2014 开放内容以 [2014 Basic Rules：Races](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/races) 与 SRD 5.1 为依据，可整理到规则实现级。
- 仅见于商业规则书的内容只记录稳定 ID、等级、特性名称、原创玩法摘要、选择提示、兼容边界和官方链接，不复制规则正文。
- 第三方合作内容（G3-I1 的 63 条种族／物种）同样只登记元数据与原创中文摘要，来源默认关闭并在界面上标注「合作内容，需 DM 同意」；其逐条说明不在 `docs/species/` 下设文件，见上节表格与各数据模块头注释。
- 2014 扩展种族来源索引：
  - **VGM**：Volo's Guide to Monsters（哥布林、大地精、熊地精、天裔、歌利亚、猫人、特里同、半巨人、兽人、鸦人、狗头人、鸟人、蜥蜴人、蛇人）。
  - **EEPC**：Elemental Evil Player's Companion（歌利亚、特里同、鸟人首发，VGM 重印数值相同）。
  - **ERftLW**：Eberron: Rising from the Last War（兽化人、战俑、变形怪、卡拉司塔）。
  - **MToF**：Mordenkainen's Tome of Foes（地底矮人、海精灵、伊拉德林、地底侏儒重印、提夫林血统、吉斯）。
  - **GGR**：Guildmaster's Guide to Ravnica（米诺陶、半人马、维达肯、洛克斯、析米克混血）。
  - **FToD**：Fizban's Treasury of Dragons（龙裔三型：色龙/宝石/金属，2021 年出版、2014 规则兼容）。
  - **Tortle Package**：The Tortle Package（龟人）。
  - **EGtW**：Explorer's Guide to Wildemount（苍白精灵、莲沼半身人）。
- 版本勘误记录（2026-08-11 核验）：天裔三形态官方来源为 VGM 而非 SCAG；5e 2014 无官方“灰精灵”亚种（灰精灵为 3.x/4e 时代亚种，PHB 高精灵文本中的“灰精灵/月精灵”仅是被遗忘国度叙事别称）；Deep Gnome 首发 EEPC，由 MToF 重印（XGtE 仅含同名专长）；ERftLW 重印的哥布林、兽人数值与 VGM 完全相同；Fizban 龙裔无黑暗视觉。

## 选择性加载

1. 任务只涉及通用基础设施、样式、构建或与物种无关的规则时，不加载本文档。
2. 已知规则集和目标物种时，先读取本文档的字段约定，再只读取对应主文件。
3. 只有目标分支明确或需要该分支规则时，才读取对应血统或子种族文件。
4. 禁止一次性把 `docs/species/` 全目录作为普通开发上下文加载。

## 核验记录

- 全量核验日期：2026-07-27（原 38 个文件）；2026-08-11 扩展种族考察、勘误核验与程序登记。
- 初始资料基线：18个`5e-2024`物种/血统文件、19个`5e-2014`核心种族/子种族文件及42个扩展种族/分支文件（见[归档种族扩展需求](需求文档/归档需求/种族扩展需求.md)）；当时程序登记72条种族记录。本轮新增资料与接入状态见[逐书矩阵](需求文档/种族扩展逐书矩阵.md)，不把历史计数当作当前全部覆盖范围。
- 当前程序已注册 `5e-2014` 核心种族与扩展种族共 72 条（2026-08-11 扩展种族登记完成）；2024 物种资料作为未来独立规则集保留。
- 所有本地链接、稳定 ID、规则集字段、属性提升来源和版权边界应在规则资料变更后重新校验。

### A06-B 鬼魅幽谷玩家指南

2014 来源 `tp-grim-hollow-guide-index`，稳定前缀 `race-2014-tp-ghpg-`。§5358—5383 的人类、侏儒、半身人、矮人、精灵、龙裔、半血裔、受诅之徒、唤狼之嗣、宿怨裔、无形之灵、智人魔、枉替之子、沉梦裔、苍浪裔、苏生之人、谪天使共 17 项。§5378 按族裔分配 +2 / +1。§5351、5352 的玩家包无形之灵及枉替之子保留原 `race-2014-tp-gh-` 身份和固定特质。

§5359 传承为总称。§5368—5370 的战斗 45、扮演 31、探索 31 合计 107 基础项。通常选八项，小型及矮人可减速换第九项。汲命须先有天生攻击，强化须逐阶解锁。体型、移动、先攻、生命、技能、训练、AC 及部分次数按有效选择派生。武器、工具、环境、法术、临时触发和协商语言按团处理。见 [族裔规则](../app/src/rules/data/grim-hollow-heritages-2014.ts)。
