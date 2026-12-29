# 前端目录权限与依赖拓扑

## 1. 文档目的

本文档定义 `app/src` 下各目录能够承担的职责、允许访问的下游以及禁止越过的边界。目标不是提前创建完整目录树，而是让每个模块只拥有完成自身职责所需的最小权限，避免页面、状态、规则和外部副作用逐渐耦合。

开发前应先定位目标入口，并检查目标节点的：

- 扇入：哪些页面、组件或模块调用它；
- 扇出：它依赖哪些 hooks、stores、rules、services、types 或公共能力；
- 影响面：修改后需要同步验证的调用方、数据结构与规则结果。

## 2. 总体依赖方向

### 魔能祈唤先决统一校验实际拓扑（2026-11-16）

- 新增叶子规则模块 `rules/option-prerequisites`：依赖 `rules/multiclass`、`rules/spellcasting`、共享类型与规则仓库接口，按 `RuleOption.minimumLevel`（所属职业等级）、`requiredOptionIds`、`requiredSpellIds` 生成玩家可读的失败原因与修正建议，并给出缺失戏法的自动补选/跳转方案；不读写存储、不依赖 Vue／Pinia／Router／DOM，也不反向导入 UI。
- 调用方为 `rules/validate`（最终校验，含检查点已不在时间线的有效旧选择）、`views/character-builder/components/TimelineStep`（候选卡状态与提示）与 `views/character-builder/hooks/useCharacterBuilderPage`（点击后自动补选戏法、名额不足时跳转法术步骤）；三处共用同一判定与容量计算，避免候选、写入与最终结论分叉。
- 未新增 store、服务、组件或持久化字段；依赖方向保持 `views → rules → types`，`rules/option-prerequisites` 不反向依赖 `views` 或 `stores`。

已复核前端依赖拓扑，已更新（新增 1 个 `rules/option-prerequisites` 叶子模块）。

### X 批次合作与 UA 种族实际拓扑（2026-10-10）

新增五个纯数据模块，均只依赖共享类型 `@/types/rules`（2014 侧另有既有装备／技能目录）：

- `rules/data/races-planshift-2014`（X01，2014 第三方）
- `rules/data/races-grim-hollow-2014`（X03，2014 第三方）
- `rules/data/races-exploring-eberron-2024`（X02，2024 第三方）
- `rules/data/species-beyond-drops-2024`（X04，2024）
- `rules/data/species-ua-underdark-2024`（X05，2024 playtest）

装配点：2014 侧 `rules/repository.ts` 的 `races` 行；2024 侧 `rules/repositories.ts` 的 `races` 行。**新模块必须显式加进这两行**——`createRulesRepository()` 只做数组平铺与线性 `getRace()` 查找，没有去重、优先级或父链校验，漏加即「数据在但不可达」。来源登记分别在 `rules/data/sources-2014.ts` 与 `rules/data/sources-2024.ts`，且**必须落在条目所属规则集的注册表内**，否则来源永久不可启用。

本次没有新增 store、服务、组件或依赖方向：条目复用既有的声明式字段（`fixedAbilityBonuses`／`sizeChoices`／`darkvision`／`damageResistances`／`skillProficiencyChoices`／`spellGrants`／`countsAsRaceIds`／`replacesParentBonuses`／`originFeatChoices` 等），页面、派生、校验、导出与跑团全部走既有接口。`RaceRule` **未新增任何类型字段**；无法结构化表达的机制写入 `description` 作为展示级说明。

同批另有两处**非新增模块**的数据订正：`rules/data/sources-2024.ts` 就地修订 `source-2024-tp-beyond-drops` 的分类（第三方→官方数字专栏），以及 `rules/data/origins-2024.ts`／`rules/data/third-party-feats-2024.ts` 把幻身灵旅者、马伦蒂及其起源专长改挂 `source-2024-tp-exploring-eberron`。两者都不改变依赖方向。

v1.12.0 追加「天命掷骰」（第 5 步自定义属性）：纯函数 `rules/abilities` 的 `rollAbilityScoreSets`／`normalizeAbilityDestiny` 只依赖共享类型，随机源以参数注入；`useCharacterBuilderPage` 持有天命次数与掷骰编排并从 `services/dice-random` 注入 `secureUint32`，`AbilitiesStep.vue` 只收集输入与展示数组；`services/draft-storage` 复用 `normalizeAbilityDestiny` 做读入归一化。依赖方向保持 `views → hooks → services/rules → types`，无 `rules → services` 反向依赖，`CharacterDraft` 只新增可选原始字段、schema 仍为 v9。

已复核前端依赖拓扑，已更新（新增 5 个 `rules/data/*` 模块并接入两个仓库装配点；天命掷骰未新增模块）。

### S08—S10 实际拓扑（2026-10-10）

- 新增 `rules/data/species-official-expansions-2024`，只依赖2024装备、技能ID及共享类型；2024仓库装配19项与选项／特性，纯映射追加精灵血系。2014仓库未引入该模块，不跨版本导入数据。
- `origins`统一解析默认戏法、动态候选、具体工具、依赖及抗性选择；`timeline`与`validate`复用检查点和有效选择，`derive`解析有效来源的常驻AC加值，`spellcasting`解析有效戏法和父项施法属性。
- 时间线组件只调用纯规则和仓库名称查找，不编码物种ID或收益；角色卡、跑团、保存和导出复用既有接口，无新store、迁移版本或rules反向UI依赖。新增19项资料及专项／实际导出测试，保持 views/features → rules/services → types 方向。

### S03—S07 实际拓扑（2026-10-08）

- 新增纯数据模块 `rules/data/races-official-expansions-2014`，依赖现有PHB装备目录、技能ID和共享类型；由2014仓库装配，不进入2024仓库。
- 新增叶子规则模块 `rules/species-legacy`，只依赖技能ID、来源规则及共享类型；`derive`、`origins`、`languages`、`validate`复用其有效遗产解析，避免沿父种族链叠加原种族收益。
- 新增 `rules/lineage-transformation`，依赖派生、语言、起源、遗产及校验纯函数生成不可变预览草稿；不读写存储或UI，不与遗产叶子形成循环依赖。
- 新增页面私有 `useLineageTransformation` 编排目标/遗产选择、预览与确认，通过既有store更新原始草稿；`LineageTransformationModal`只收集输入与展示影响。页面入口仅组装绑定，未新增公共store或跨feature依赖。
- `CharacterDraft.raceToolChoices/lineageHistory`为可选可序列化原始字段，旧v9草稿兼容；storage/JSON/ZIP沿既有边界规范化。角色卡、跑团及共享导出继续复用有效特性、工具、体型、语言和施法出口。
- 已复核前端依赖拓扑，已更新；保持UI → hooks/store/services/rules → types方向，无rules → UI/存储反向依赖。

### MotM 共用契约实际拓扑（2026-10-08）

- `rules/data/races-motm-2014` 只依赖共享类型，登记33个主项、158个特性和14个分支选项；2014 `repository` 新增分支选项装配，不进入2024仓库。
- `rules/origins` 收束具体工具、有效分支检查点与有效特性解析；下游为版本仓库接口、来源过滤及共享类型。`timeline` 新增调用其检查点出口；`session-resources`、`derive`、`equipment-state`、角色卡/跑团与共享导出复用同一有效链，不在页面重复依赖判定。
- `rules/spellcasting` 复用 `origins` 输出逐来源施法方法与属性，跑团面板调用这些纯规则出口并通过既有 `useSessionPanel` 消耗环位/次数；无限次路径只显示确认，不保存伪造资源。`features/character-export/build-export-data` 与两页面共用有效特性及施法分组。
- `RaceRule.choices`、护甲协议、选择依赖及施法字段全部为只读数据。原选择沿用 `selections/raceToolChoice`，未新增 store、持久化版本或框架依赖；保持 views/features → rules → types，无 rules → UI/存储反向依赖。测试新增 fixture 与专项文件不属于运行时模块。



S01-B2：既有`rules/spellcasting`新增纯种族施法分组出口，复用`origins`、版本仓库及`derive`依赖，不引入UI或持久化。角色卡、跑团面板与共享导出均直接调用该规则出口；跑团复用hook现有derived，角色卡/导出使用既有派生参数。无新store、共享组件或原始状态字段，保持UI/features → rules → types方向。

S02-A2：`rules/session-resources`复用`origins.getDraftSpeciesRules`与`source-books`读取有效种族资源，`derive`沿用origins依赖读取先攻熟练标志；资源UI、持久化、休息及共享导出继续调用原有纯函数出口，无新增store或页面私有资源状态。MotM数据模块增加兔人和影灵，2014源表登记巫光重印来源。

S02-A1：新增纯数据模块`rules/data/races-motm-2014.ts`，由2014仓库登记种族、由`race-features-2014`合并特性；仅依赖共享类型。`rules/languages`新增依赖`source-books`解析有效种族语言声明，导出feature复用`languages`获取固定语言；沿用UI→rules→types方向，无反向或跨feature依赖。

```text
main
  -> router
      -> layout / views
          -> features / 页面私有 hooks
              -> stores / services / rules
                  -> types / constants / config / utils

views / features
  -> components
      -> components/ui

所有界面层
  -> styles
```

0.7.0 来源与工匠更新未改变上述依赖方向。新的规则拓扑为：`views/components → rules/source-books | rules/timeline | rules/spellcasting → rules/repository → types`；`services/draft-storage` 在迁移边界读取纯规则仓库，不反向引用 store 或 UI。

箭头表示“允许依赖”。下层不得反向导入上层。例如 `rules` 不得导入 `features`，`components` 不得导入 `views`，`stores` 不得导入 `router`。

## 3. 目录权限矩阵

| 目录 | 负责内容 | 可以依赖 | 禁止内容 |
|---|---|---|---|
| `src/router` | 路由注册、路由元信息、页面入口映射 | `views`、`layout`、路由私有类型 | 规则计算、持久化、请求、页面业务状态 |
| `src/views` | 路由页面目录、页面入口装配、页面私有配置与组件 | 页面私有 hooks、`features`、`components` | 在 `index.vue` 中维护业务状态、生命周期或副作用；直接访问 API、存储、Cookie；实现规则公式 |
| `src/layout` | 页面骨架、导航、公共布局 | `components`、全局 hooks、必要的 stores | 具体车卡步骤和 D&D 规则逻辑 |
| `src/features` | 按业务能力内聚 UI、配置、私有 hooks 与流程编排 | `components`、`stores`、`services`、`rules`、`types`、`constants`、`utils` | 导入 `views`、`layout`、`router`；访问其他 feature 内部文件 |
| `src/components/ui` | Reka UI 的项目级封装与基础视觉组件 | Reka UI、组件私有类型、styles | D&D 业务、stores、rules、services、路由 |
| `src/components` | 已确认跨功能复用的展示组件 | `components/ui`、共享 types、styles | 页面装配、外部请求、持久化、单业务专用逻辑 |
| `src/hooks` | 跨多个功能复用的响应式编排 | `stores`、`services`、`rules`、共享 types | 只服务单页面或单 feature 的 hook |
| `src/stores` | 跨页面共享的原始响应式状态 | `services`、`rules`、types、constants、utils | UI 组件、views、router；重复保存可计算派生值 |
| `src/rules` | 规则数据、派生计算、合法性校验 | rules 内部模块、types、constants、纯 utils | Vue、Pinia、Router、DOM、Cookie、存储、请求和 UI 文案装配 |
| `src/services` | localStorage、Cookie、文件导入导出、未来外部接口编排 | `api`、config、types、纯 utils | views、components、layout、router |
| `src/api` | 真实后端请求封装 | config、协议 types、纯 utils | UI、页面流程、状态管理、规则计算 |
| `src/types` | 跨模块共享类型和协议类型 | 其他 type-only 模块 | 运行时逻辑和副作用 |
| `src/config` | 环境变量与运行配置唯一入口 | `import.meta.env` | 页面或业务流程 |
| `src/constants` | 跨模块稳定常量 | 无，或 type-only 依赖 | 响应式状态、请求、页面逻辑 |
| `src/styles` | 主题令牌、全局样式、通用布局工具、覆盖层 | SCSS 内部模块和静态资源 | 业务状态与组件行为 |
| `src/utils` | 无状态、纯函数、通用工具 | types、constants | Vue 状态、DOM 副作用、请求、Cookie、业务流程 |

## 4. 页面目录与职权收束

每个可路由页面必须使用独立目录，入口统一命名为 `index.vue`。页面目录按实际职责逐步形成：

```text
src/views/<page>/
  index.vue
  hooks/
    use<Page>Page.ts
  components/       # 存在真实页面私有组件时才创建
  column.ts         # 存在页面私有表格列配置时才创建
  form.ts           # 存在页面私有表单配置时才创建
  dictionary.ts     # 存在页面私有字典时才创建
  config.ts         # 存在其他页面私有静态配置时才创建
```

除 `index.vue` 与 `hooks` 外，其余目录和文件均按需创建，禁止为了保持目录外观而预建空目录或占位文件。

### `index.vue` 的职责

`index.vue` 是路由页面的唯一入口，只负责组装，不承载实际页面逻辑。允许的内容包括：

- 引入并调用页面私有 hooks；
- 引入页面私有配置、页面私有组件和已确认可复用的公共组件；
- 将 hooks 返回的状态和动作绑定到模板；
- 组织组件层级、插槽、属性与事件。

禁止在 `index.vue` 中：

- 声明和维护页面业务状态；
- 编写 `computed`、`watch`、生命周期副作用或异步流程；
- 直接请求数据、读写存储或调用浏览器外部能力；
- 编写规则计算、合法性判断或复杂业务分支；
- 用内联逻辑替代本应属于页面 hook、feature、store、service 或 rule 的职责。

即使页面当前只有标题和“功能开发中”提示，也必须通过页面 hook 提供展示模型，由 `index.vue` 完成绑定与渲染。简单的模板表达式可以保留，但不能借此在模板中堆积业务判断。

### 页面私有 hooks 的职责

每个可路由页面必须建立 `hooks` 目录，并至少提供一个页面入口 hook。简单页面可以从 `use<Page>Page.ts` 开始；复杂度增长后，应按独立职责继续拆分，例如：

```text
hooks/
  useClassesPage.ts
  useClassSearch.ts
  useClassFilter.ts
  useClassDialog.ts
```

页面 hook 负责页面状态、派生状态、监听、生命周期、用户动作和流程编排。一个 hook 出现多个彼此独立的状态簇或交互流程时，应按表格、搜索、筛选、弹窗、工具栏、选择器、绑定关系等职责拆开，避免形成“万能 hook”。

页面私有 hook 可以组合其他页面 hooks、feature、store、service 与 rule，但仍须遵守本文件的依赖方向。它不能把网络、存储或规则公式重新实现在页面层，也不能返回具体 DOM 或 VNode 代替组件渲染。

### 页面私有组件与配置

- 只被单个页面使用的组件放在 `views/<page>/components`，存在真实组件时才创建该目录。
- 页面私有组件负责局部展示和交互输入；跨组件的页面流程仍由页面 hooks 编排。
- 只服务当前页面的列定义、表单结构、字典和静态配置留在页面目录，不上提到公共目录。
- 组件自身的 props、emits 等私有类型可以与组件就近放置；跨页面、跨 hook 使用的业务数据契约应进入 `src/types/<domain>`。
- 当同一组件、hook、配置或类型已有至少两个明确调用方，且语义确实一致时，才评估上提。

### 页面结构示例

简单页面：

```text
src/views/dice/
  index.vue
  hooks/
    useDicePage.ts
```

职责较多的页面：

```text
src/views/session-assistant/
  index.vue
  hooks/
    useSessionAssistantPage.ts
    useSessionPanel.ts
  components/
    SessionPanel.vue
```

该约定参考了成熟业务页面按表格、搜索、弹窗、工具栏等职责拆分私有 hooks 的实践，但本项目进一步要求入口 `index.vue` 完全收束为装配层。

## 5. 就近内聚与公共上提

- 仅服务一个页面的 hook 放在 `views/<page>/hooks`。
- 仅服务一个 feature 的组件、hook、配置和类型优先放在 `features/<feature>` 内。
- 只有出现至少两个明确调用方，且语义确实一致时，才允许上提到 `hooks`、`components`、`types`、`constants` 或 `utils`。
- 组件私有类型留在组件目录；跨模块共享类型才进入 `src/types`。
- 不得以“以后可能复用”为理由提前建立公共抽象。
- feature 之间不能深层导入内部文件。如确需共享，抽取公共模块或通过该 feature 的公开入口导出。

## 6. 调用边界

### 页面与外部能力

页面不能直接调用 `localStorage`、Cookie、文件 API 或未来的 HTTP API。推荐调用链为：

```text
view -> feature/page hook -> store或service -> api（如果存在）
```

### 页面与规则

页面不能自行计算属性调整值、HP、AC、技能或法术 DC。推荐调用链为：

```text
view -> feature hook/store -> rules -> derived result
```

### 规则纯度

`rules` 接收普通数据并返回普通数据或校验结果。同一输入必须得到同一输出，不读取浏览器状态，也不直接生成依赖具体页面结构的 UI。

## 7. 导入约定

所有 `src` 内部模块引用使用 `@` 别名：

```ts
import MainLayout from '@/layout/MainLayout.vue'
import type { CharacterDraft } from '@/types/character'
```

禁止：

```ts
import MainLayout from '../layout/MainLayout.vue'
import type { CharacterDraft } from '../../types/character'
```

第三方包使用包名导入。SCSS 模块之间同样优先通过 `@/styles/...` 定位。

## 8. 当前实际拓扑

截至 2026-08 基线，`app/src` 已建立完整的分层结构。以下按 import 语句核对，列出各层实际模块与它们的依赖。

### 8.1 入口、应用与路由

```text
src/main.ts
  -> src/App.vue
  -> src/router/router.ts
  -> src/styles/index.scss（含 flex.scss 布局工具；touch.scss 在 html/body/#app 根级统一使用 touch-action: manipulation，并保留局部 .touch-manipulation）
  -> Pinia（createPinia）

src/App.vue
  -> Vue Router 的 RouterView
  -> src/features/update-notice/components/UpdateNoticeModal.vue
  -> src/stores/update-notice.ts（浏览器挂载后执行一次版本检查）
  -> src/features/app-update/components/AppUpdatePrompt.vue
  -> src/stores/app-update.ts（浏览器首帧后的空闲期注册 Service Worker，并登记构建标识对账）

src/router/router.ts
  -> src/layout/MainLayout.vue
  -> src/views/character-builder/index.vue（懒加载）
  -> src/views/session-assistant/index.vue（懒加载）
  -> src/views/dice/index.vue（懒加载）
  -> src/views/about/index.vue（懒加载）
  -> src/views/not-found/index.vue（懒加载）
  -> import.meta.env.BASE_URL（vue-router 标准用法）
```

### 8.2 布局层

```text
src/layout/MainLayout.vue
  -> src/layout/components/BottomNavigation.vue
  -> vue-router（RouterView / useRoute）

src/layout/components/BottomNavigation.vue
  -> src/layout/hooks/useBottomNavigation.ts
  -> src/assets/icons/navigation.svg（?raw）

src/layout/hooks/useBottomNavigation.ts
  -> vue-router（useRoute，用于导航高亮）
```

### 8.3 页面层（车卡页之外）

关于本站页面采用「入口 `index.vue` + 页面私有 hooks/components」；404 页面仍为「入口 + 页面私有 hook」：

```text
src/views/about/index.vue
  -> src/views/about/hooks/useAboutPage.ts
      -> src/config/site.ts（可选收款码 URL）
      -> src/stores/update-notice.ts（手动回看当前版本公告）
  -> src/views/about/hooks/useOfflineAssets.ts（离线使用区块：模板缓存状态、一键下载、持久化存储状态）
      -> src/services/offline-assets.ts
      -> src/services/persistent-storage.ts
  -> src/views/about/hooks/useAppVersion.ts（构建标识展示、手动对账入口与自动检查周期设置）
      -> src/config/setting.ts（appBuildId / appBuildIdDirty）
      -> src/stores/app-update.ts（checkNow）
  -> src/views/about/components/AboutIntroSection.vue
  -> src/views/about/components/AboutLinksSection.vue
  -> src/views/about/components/OfflineAssetSection.vue
      -> src/components/ui/UiBadge.vue
      -> src/services/offline-assets.ts（type-only）
  -> src/views/about/components/TipQrSection.vue
      -> src/components/ui/UiModal.vue
src/views/not-found/index.vue  -> src/views/not-found/hooks/useNotFoundPage.ts（-> vue-router useRouter）
```

跑团助手（`/assistant`）为页面内聚模块（列表视图 ⇄ 局内面板视图）。面板的名称与条目查询（职业／子职／种族／背景／专长／法术／装备）一律按 `draft.ruleset` 通过 `getRulesRepository` 解析；该目录禁止导入 2014 单例 `@/rules/repository`，由 `test/architecture/session-assistant-repository.test.ts` 守卫：

```text
src/views/session-assistant/index.vue
  -> src/views/session-assistant/hooks/useSessionAssistantPage.ts
  -> src/views/session-assistant/components/SessionPanel.vue
  -> src/rules/derive.ts（deriveCharacterSummary，列表卡片摘要）
  -> src/stores/session-assistant.ts（选中角色/页签，本地视图状态）

src/views/session-assistant/hooks/useSessionAssistantPage.ts
  -> src/stores/{character-drafts,session-assistant}
  -> src/services/character-json.ts（CharacterImportError）

src/views/session-assistant/hooks/useSessionPanel.ts
  -> src/rules/{derive,manual-edits,repositories,spellcasting,session-resources,session-state,harvest-phase,harvest-session,persona-mask-selection,persona-session,data/persona-masks-2024}
  -> src/services/session-state-storage.ts
  -> src/stores/character-drafts.ts（updateDraftById：金币/物品写回；commitSessionAndSelections：局内状态与阶段、面具选择同步提交）
  -> src/types/{character,session-state}

src/views/session-assistant/components/SessionPanel.vue
  -> src/views/session-assistant/hooks/useSessionPanel.ts
  -> src/features/spellbook-transcription（抄录弹层：同一草稿的 spellSelections 与 adventureGold）
  -> src/components/{AddItemModal,AdjustItemModal}
  -> src/components/ui/{ExpandableOptionCard,ListShell,StatTile,UiBadge,UiModal,UiTabs}
  -> src/rules/{data/feats-2014,feats,repositories,session-state,spellcasting,starting-equipment,timeline,persona-mask-selection}
  -> src/stores/session-assistant.ts（activeTab 持久化）
  -> src/types/{character,rules,session-state}
  -> src/utils/format-spell-label.ts（法术环位、英文名与仪式标签）
```

跑团助手自 v1.14.0 起为**父级 + 子路由**结构：「局内模式」沿用原 `views/session-assistant` 目录，「内容工坊」为新增页面区；两段共用一个外壳（标题 + 分段控件）：

```text
src/views/assistant/index.vue（外壳：h1 + 分段控件 + RouterView）
  -> src/views/assistant/hooks/useAssistantShell.ts（分段配置与路由归属判定）

src/views/session-assistant/index.vue（/assistant/session）

src/views/workshop/index.vue（/assistant/workshop，列表页）
  -> src/views/workshop/hooks/useWorkshopPage.ts
  -> src/views/workshop/components/{WorkshopEntryCard,WorkshopExpansionCard,WorkshopKindPicker,WorkshopDeleteDialog,WorkshopImportDialog}
  -> src/features/custom-content/{dictionary,labels}
  -> src/features/custom-content/hooks/useCustomEntryReferences.ts
  -> src/rules/{custom-content,custom-content-references,repositories}
  -> src/services/custom-content-files.ts
  -> src/stores/custom-content.ts

src/views/workshop/edit/index.vue（/assistant/workshop/:kind/:entryId，编辑器）
  -> src/views/workshop/edit/hooks/useWorkshopEditor.ts
  -> src/views/workshop/edit/components/{ExpansionForm,RaceForm,FeatForm,SpellForm,ClassForm,SubclassForm}
  -> src/features/custom-content/components/{CustomFormSection,CustomField,CustomTraitList,CustomPreview}
  -> src/hooks/useRulesRepository.ts
  -> src/components/ui/StickyActionBar.vue（自 quick-build 上提，车卡与工坊共用）
```

内容工坊的规则叠加层拓扑（单向，无反向依赖）：

```text
src/App.vue（setup 阶段实例化 store，早于任何页面渲染）
  -> src/stores/custom-content.ts（内容库唯一事实源；模块级 customContentVersion）
      -> src/services/custom-content-storage.ts（localStorage 读写、归一化、导入导出 JSON）
      -> src/rules/repositories.ts#registerCustomContent（注册 + 重建合并仓库 + 版本号）
          -> src/rules/custom-content-merge.ts（先注入自定义法术，再派生自定义职业施法，最后追加自定义子职）
              -> src/rules/custom-content.ts（ID 规则、类型投影、校验、摘要）
              -> src/rules/repository-builder.ts

src/hooks/useRulesRepository.ts（组件层响应式入口）
  -> 读取 stores/custom-content 的模块级版本号
  -> src/rules/repositories.ts#getRulesRepository
车卡 14 个组件与跑团面板改用该 hook；纯规则函数仍直接调用 `getRulesRepository(draft.ruleset)`。
```

- `src/rules/custom-content*` 必须保持框架无关（不 import Vue/Pinia/存储/页面），由 `test/architecture/custom-content-boundaries.test.ts` 守卫。
- 归档条目的"退出候选池"落在四处守卫：`ClassStep`、`OriginStep`、`getAvailableSpells`、`buildSubclassCheckpoint`；`getFeatPool` 原本已排除 `unavailable`。
- 自定义子职不新增仓库查询路径：`toSubclassRule` 投影后直接进入 `repository.subclasses`，时间线由既有 `buildSubclassCheckpoint` 动态生成选择节点；`ClassRule.checkpoints` 保持为空，避免把子职写进职业快照。
- 父职业删除保护是内容→内容引用：`stores/custom-content.ts#deleteEntry` 检查同规则集自定义子职的 `classId`；角色草稿引用仍由 `custom-content-references.ts` 统计。
- 子路由不预渲染、不进 sitemap（`/assistant` 仍重定向并预渲染）。
- 枭熊扩展清单由 Vite 插件按部署基路径输出。弹窗沿用 `/assistant/session?embed=owlbear`，应用外壳、主 Layout、跑团助手外壳和局内页面 Hook 通过 `useOwlbearEmbed` 读取嵌入模式。应用外壳在弹窗里隐藏更新提示。局内页面 Hook 通过会话存储服务探测本地写入能力，角色 JSON、规则计算和局内状态仍走跑团助手原有依赖。
- 弹窗导航复用辅助车卡、跑团助手及工坊路由。车卡编辑器 Hook 通过跑团视图 store 选中同一草稿，工坊通过路由查询传递返回草稿。嵌入页面通过共享 Hook 探测本地存储。车卡导出沿用现有生成服务，浏览器下载服务可将生成的 File 通过同站窗口消息交给独立下载页。
- 辅助车卡路由先装配轻量首页和草稿摘要。首页 Hook 通过 `draft-records` 读取旧存档与当前存档的摘要，点击草稿操作或命中草稿深链接时才动态加载编辑器及完整规则。车卡编辑器、跑团助手和内容工坊在各自入口初始化自定义内容 store。应用挂载后在首帧后的空闲期启动 PWA 注册和版本检查。

赛博骰娘页面为独立的页面内聚模块：

```text
src/views/dice/index.vue
  -> src/views/dice/hooks/useDicePage.ts
  -> src/views/dice/components/{DiceTypeSelector,DicePoolPanel,DicePresetList,DiceTray,DiceResultPanel,DiceSettings}

src/views/dice/hooks/useDicePage.ts
  -> src/stores/dice.ts（会话内骰池、结果、待公布结果、固定修正值输入与本次投掷修正值快照、投掷标识及开关；无持久化）
  -> src/services/dice-audio.ts（页面拥有的惰性 Web Audio 音效）
  -> src/services/dice-presets.ts（当前浏览器的骰池预设读写与归一化）
  -> src/rules/dice.ts
  -> src/services/dice-random.ts
  -> src/views/dice/engine/dice-worker-client.ts
  -> src/types/dice.ts

src/views/dice/components/DiceSettings.vue
  -> reka-ui（SwitchRoot / SwitchThumb）

src/stores/dice.ts
  -> src/types/dice.ts（不保存总和、轨迹或浏览器资源）

src/services/dice-audio.ts
  -> src/services/dice-audio/synthesis.ts（确定性 PCM 合成、包络与软压缩，供实时和离线试听共用）
  -> Web Audio（unlock / play / stop / dispose；不在预渲染阶段初始化）

src/services/dice-presets.ts
  -> src/rules/dice.ts（骰池归一化与物理骰上限校验）
  -> src/types/dice.ts（DicePoolPreset）
  -> localStorage（仅当前浏览器；不进入骰池 Store，也不上传）

src/views/dice/engine/*
  -> Three.js（渲染、骰面旋转）
  -> cannon-es（凸多面体刚体、固定步长物理）
  -> src/types/dice.ts

src/views/dice/engine/dice-tray-layout.ts
  -> 动态骰盘尺寸、出生网格、摄像机适配与视图边界纯函数
  <- dice-physics.ts、dice-renderer.ts

src/views/dice/workers/dicePhysics.worker.ts
  -> src/views/dice/engine/dice-physics.ts
```

### 8.4 车卡页面（views/character-builder）

```text
src/views/character-builder/index.vue
  -> src/views/character-builder/components/StartPanel.vue（轻量草稿列表）
  -> src/views/character-builder/hooks/useCharacterBuilderLanding.ts
     -> src/services/draft-records.ts（只读摘要）
     -> src/views/character-builder/components/CharacterBuilderEditor.vue（按需加载）

src/views/character-builder/components/CharacterBuilderEditor.vue
  -> src/views/character-builder/hooks/useCharacterBuilderPage.ts
  -> src/views/character-builder/hooks/{useSelectionTaskFlow,useSpellcastingStepFlow}.ts（第 4／8 步页面私有任务派生、活动项、自动推进与筛选状态）
  -> src/views/character-builder/steps.ts（STEP_ORDER / STEP_META）
  -> src/views/character-builder/selection-task.ts（页面私有任务接口：SelectionTask 与 SelectionTaskFocusHandle）
  -> src/views/character-builder/components/*（步骤组件；SelectionTaskNavigator 与 FeatChoicePanel 由内部引用）
  -> src/features/quick-build/components/{CharacterDrawer,QuickBuildShell,StepHeader,StickyActionBar}
  -> src/components/{AddItemModal,AdjustItemModal}（CharacterSheetStep 物品页签）
  -> src/components/ui/{BaseButton,ExpandableOptionCard,UiModal,UiNotice}
  -> src/types/character

src/views/character-builder/hooks/useCharacterBuilderPage.ts
  -> src/views/character-builder/steps.ts
  -> src/stores/character-drafts.ts
  -> src/services/character-json.ts
  -> src/services/export-xlsx.ts（exportXlsx：按规则集选择 v4 模板 + 字段映射 XML 填充 + 校验 + 下载）
  -> src/services/export-pdf.ts（exportPdf：v8 三页 AcroForm 模板填充 + 诊断 + 下载）
  -> src/features/character-export/build-export-data.ts（buildCharacterExportModel）
  -> src/rules/{derive,abilities,dependency,repository,timeline,spellcasting,starting-equipment}
  -> vue-router（useRoute / useRouter，路由查询与步骤编排）

src/views/character-builder/hooks/useCharacterSheetEditing.ts
  -> src/rules/{manual-edits,spellcasting}
  -> src/types/character
  （角色卡私有编辑状态、字段差值换算、人工法术与一键恢复；不持有第二份业务事实）

src/views/character-builder/components/*
  -> src/views/character-builder/components/SelectionTaskNavigator.vue（SetupStep／OriginStep／SpellcastingStep 共用的页面私有任务导航与键盘操作）
  -> src/views/character-builder/hooks/{useSelectionTaskFlow,useSpellcastingStepFlow}.ts
  -> src/views/character-builder/components/{EditableStatTile,AddManualSpellModal}（双击/键盘数值编辑与完整系统法术库选择；说明区由 components/ui/StatNote 承担两行截断与明细弹窗）
  -> src/views/character-builder/components/{FeatChoicePanel}（页面内复用）
  -> src/features/spellbook-transcription（CharacterSheetStep 抄录弹层：同一草稿的 spellSelections 与 adventureGold）
  -> src/components/ui/*
  -> src/rules/* 与 src/rules/data/*（推荐、时间线、法术、装备、子职特性等只读消费）
  -> src/config/site.ts（仅 StartPanel）
  -> src/types/*
  -> src/utils/format-spell-label.ts（法术环位、英文名与仪式标签）
```

### 8.5 features / components/ui

```text
src/features/update-notice/components/UpdateNoticeModal.vue
  -> src/components/ui/UiScrollModal.vue
  -> src/stores/update-notice.ts

src/features/app-update/components/AppUpdatePrompt.vue（全站非阻断更新提示；不自动刷新）
  -> src/stores/app-update.ts

src/features/spellbook-transcription（法师抄录法术书共享能力：角色卡与跑团助手双调用方）
  index.ts                          （装配导出：Modal + hook）
  components/SpellbookTranscriptionModal.vue
    -> src/components/ui/{ExpandableOptionCard,ListShell,UiNotice,UiScrollModal}
    -> src/features/spellbook-transcription/hooks/useSpellbookTranscription
    -> src/types/character
    -> src/utils/format-spell-label.ts
  hooks/useSpellbookTranscription.ts
    -> src/rules/{repository,spellbook,spellcasting}
    -> src/stores/character-drafts.ts（updateDraftById：spellSelections + adventureGold 一次 patch 原子写回）
    -> src/types/{character,rules}

src/features/character-media（身份步骤、角色卡、车卡首页与跑团助手共享的角色形象能力）
  components/CharacterMediaEditor.vue
    -> hooks/useCharacterMediaEditing.ts（上传、焦点调整、独立删除、从立绘生成头像）
  components/CharacterMediaImage.vue
    -> hooks/useCharacterMediaUrl.ts（客户端对象 URL、加载失败隐藏与释放）
  -> src/services/{character-image,character-media-storage}
  -> src/types/character

src/components/ui/StatTile.vue
  -> src/components/ui/StatNote.vue（说明区：两行截断 + 溢出检测 + 明细弹窗；跑团助手为只读视图，说明始终可交互）

src/components/ui/StatNote.vue
  -> src/components/ui/UiModal.vue（明细弹窗）
  （无业务、stores、rules 依赖；截断与明细来自同一个 items 数组，保证显示与弹窗同源）

src/components/ui/UiModal.vue
  -> src/components/ui/modal-layer.ts（弹窗层级：按打开顺序领取自增 z-index）
src/components/ui/UiScrollModal.vue
  -> src/components/ui/modal-layer.ts（与 UiModal 共用同一套层级）
src/components/ui/modal-layer.ts
  （模块级计数器 + useModalLayer(open: Readonly<Ref<boolean>>) → ComputedRef<{ zIndex }>，基底 100；
    解决「常驻挂载的页面级确认弹窗被后挂载弹窗盖住」——层级不再取决于 DOM 挂载顺序）

src/features/quick-build/components/CharacterDrawer.vue
  -> src/components/ui/{StatTile,UiDrawer}
  -> src/types/character

src/features/quick-build/components/QuickBuildShell.vue   （无 import，纯插槽布局壳）
src/features/quick-build/components/StepHeader.vue        -> src/components/ui/UiProgress
src/features/quick-build/components/StickyActionBar.vue   -> src/components/ui/BaseButton

src/components/ui/*（BaseButton、ExpandableOptionCard、OptionCard、StatTile、UiBadge、UiChip、UiDrawer、UiModal、UiScrollModal、UiNotice、UiProgress、UiTabs、modal-layer.ts）
  -> 无项目内 import（modal-layer 仅依赖 vue），仅依赖全局 CSS 变量主题（UiTabs 自 v0.7.0 支持 wrap 模式：固定宽度 + 换行；UiScrollModal 默认由内容区滚动，也可关闭 body 滚动并由调用方提供内部滚动区；用于抄录法术书与新增物品弹窗；UiModal／UiScrollModal 的 z-index 由 modal-layer 统一提供）

src/components/AddItemModal.vue（自 views/character-builder/components 抽象迁移，跨功能复用）
  -> src/components/ui/{ExpandableOptionCard,UiScrollModal}
  -> src/rules/{repository,equipment-filter,item-catalog-loader,source-books}
  -> src/rules/data/generated/magic-items-catalog-2014（动态 import 分块，仅弹窗打开时加载）
  -> src/types/rules

src/components/AdjustItemModal.vue（自 views/character-builder/components 抽象迁移，跨功能复用）
  -> src/components/ui/UiModal

src/components/spell（跨功能法术选择器：内容工坊授予法术 + 角色卡人工添加法术）
  spell-picker.ts（无 Vue 依赖：环级 Tab、搜索/环级/学派筛选、排序、归档判定、副标题）
    -> src/types/rules（type-only）
  SpellPickerList.vue
    -> src/components/ui/{ExpandableOptionCard,ListShell,UiBadge,UiTabs}
    -> src/components/spell/spell-picker.ts
    -> src/types/rules
  SpellPickerModal.vue
    -> src/components/ui/{BaseButton,UiScrollModal}
    -> src/components/spell/SpellPickerList.vue
    -> src/hooks/useRulesRepository.ts
    -> src/types/{character,rules}
  调用方：src/views/workshop/edit/components/FeatForm.vue、src/views/character-builder/components/AddManualSpellModal.vue
  （FeatForm 以多选授予、SpellPickerModal 汇总确认；AddManualSpellModal 以单选复用同一列表，保留加入方式与已准备选项）

src/utils/format-spell-label.ts（无状态法术列表副标题格式化）
  -> src/types/rules（type-only）
```

### 8.6 stores / services / config

```text
src/stores/character-drafts.ts
  -> src/rules/{derive,manual-edits,session-state,timeline,validate,spellcasting,starting-equipment}
  -> src/services/{character-json,character-media-storage,character-package,draft-storage,session-state-storage}
  -> src/types/character

src/stores/session-assistant.ts（跑团助手视图状态：选中角色 id + 当前页签，localStorage 持久化）
  -> src/stores/character-drafts.ts（草稿存在性校验，回退列表）
  -> src/services/session-state-storage.ts（共享视图存储键）

src/stores/update-notice.ts（全站公告开关、启动幂等与手动回看）
  -> src/config/site.ts
  -> src/constants/update-notices.ts
  -> src/services/update-notice-storage.ts

src/stores/app-update.ts（更新状态：构建标识对账为主、Service Worker waiting 兜底；注册与对账幂等、按可配置周期做自动检查、手动检查、切换进行中）
  -> src/services/app-build-id.ts（远端版本清单对账）
  -> src/services/service-worker.ts（离线外壳注册与切换）
  -> src/services/update-watch.ts（登记联网／回到前台两个补充触发时机）
  -> src/services/update-check-preference.ts（自动检查周期设置与上次检查时间）
  （两路信号取或：buildIdMismatch || waitingShell；不保存可由 services 重新得出的派生值；
    自动检查只在「上次拿到了结论」之后起算周期，手动检查不受周期限制）

src/services/character-json.ts
  -> src/rules/starting-equipment（EMPTY_CURRENCY）⚠️ 越权点
  -> src/types/character

src/services/character-media-storage.ts（IndexedDB Blob 边界；草稿不得直接保存图片二进制）
  -> 浏览器 IndexedDB

src/services/character-image.ts（格式/大小校验、WebP 压缩、头像裁切与立绘缩放）
  -> Canvas / ImageBitmap
  -> src/types/character

src/services/character-package.ts
  -> src/services/{character-json,character-media-storage}
  -> fflate（ZIP 完整角色包：character.json + 可选媒体与 custom-content.json）
  -> src/types/character

src/services/export-xlsx.ts
  -> fflate（解包模板、按「字段映射」修补单元格 XML、重新打包；不加载 ExcelJS）
  -> src/services/character-sheet-templates（2014/2024 XLSX 模板 URL 与离线缺失提示）
  -> src/features/character-export/build-export-data（消费唯一 CharacterExportModel，不导入 rules）

src/services/export-pdf.ts
  -> pdf-lib + @pdf-lib/fontkit（动态 import，仅导出时按需加载）
  -> src/services/character-sheet-templates（PDF 模板与中文字体 URL、离线缺失提示）
  -> public/templates/character-sheet-zh-plus.pdf（静态中文字体子集化后的运行时模板；原始底稿保留在 docs/export-templates）
  -> src/features/character-export/build-export-data（消费唯一 CharacterExportModel，不导入 rules）

src/services/character-sheet-templates.ts（public/templates/ 下全部导出模板资产 URL 的唯一事实源）
  -> src/config/site.ts（baseUrl）
  （与 vite.config.ts 的 workbox 运行时缓存规则通过 `/templates/` 前缀耦合：
    调整目录结构时必须同步该正则、`offline-assets.ts` 清单与本处常量）

src/services/offline-assets.ts（导出模板的离线清单：缓存状态查询与一键下载）
  -> src/services/character-sheet-templates.ts
  -> 浏览器 Cache Storage（经 Service Worker 的运行时缓存写入）
  （不读取 localStorage；无 Cache Storage 或无 SW 接管时返回 unavailable，由调用方给出中文说明）

src/services/service-worker.ts（`public/sw.js` 的注册与切换边界）
  -> src/config/setting.ts（isDev：开发服务不生成 sw.js，注册前短路）
  -> src/config/site.ts（baseUrl：sw.js 路径与作用域）
  -> 浏览器 ServiceWorkerContainer（注册、updatefound、controllerchange、SKIP_WAITING）
  （不导入 stores：注册结果通过回调上抛，避免 services 反向依赖状态层；
    没有等待中的新外壳时先 registration.update()，超时则整页刷新兜底）

src/services/app-build-id.ts（远端构建清单的对账边界）
  -> src/config/setting.ts（appBuildId：本机构建标识）
  -> src/config/site.ts（baseUrl：version.json 路径）
  -> 浏览器 fetch（cache: 'no-store'；离线／404／格式不符一律归为 unavailable，不抛错）
  （与 app/scripts/app-build-id.ts 通过产物文件名 `version.json` 耦合：
    改名时必须同步该常量与 nginx.conf 的 no-cache 规则）

src/services/update-watch.ts（更新对账的补充触发时机边界）
  -> 浏览器 window 的 `online`、document 的 `visibilitychange`
  （只把事件翻成一次触发信号；去重与冷却属于策略，留在 src/stores/app-update.ts，
    与 service-worker.ts 只负责接线、策略上抛的分工一致；返回解绑函数供测试与未来拆卸使用）

src/services/update-check-preference.ts（自动检查周期的本机记录边界）
  -> 浏览器 localStorage（`…:update-check-preference:v1` 存周期、`…:update-check-state:v1` 存上次检查时间）
  （两份记录分开：前者是用户偏好、后者是本机运行记录，损坏其一不连累另一；
    `isAutoCheckDue` 与 `parseUpdateCheckIntervalDays` 是不碰存储的纯函数，可直接被测试覆盖）

src/services/persistent-storage.ts（`navigator.storage.persist()` 提权边界）
  -> 浏览器 StorageManager
  （拒绝为正常结果，不抛错；仅在用户明确表达离线意图时调用）

src/features/character-export/build-export-data.ts
  -> src/rules/{feats,manual-edits,repositories,session-resources,spellcasting,source-books,timeline,weapon-attacks} + src/rules/data/feats-2014（ABILITY_LABELS）
  -> src/types/character
  （唯一导出模型：身份、属性、战斗、攻击、物品、钱币、特性与选择、资源、法术、人物资料与诊断；名称与选项按 draft.ruleset 解析）

src/services/draft-storage.ts
  -> src/services/draft-records.ts（首页与完整加载共用候选记录顺序，已迁移 ID 跳过旧副本）
  -> src/services/session-state-storage.ts（按角色 ID 删除各版草稿、跑团状态和选中记录，写入失败时尝试回滚）
  -> src/rules/{manual-edits,starting-equipment}（EMPTY_CURRENCY）⚠️ starting-equipment 为既有越权点
  -> src/types/character

src/services/session-state-storage.ts（跑团助手局内状态，独立 localStorage key）
  -> src/types/session-state

src/services/update-notice-storage.ts（已读版本，独立 localStorage key；SSR/异常安全降级）
  -> src/utils/version.ts

src/services/ruleset-preference.ts（本设备版本偏好，独立 localStorage key；SSR/异常容错；含新建版本解析与未开放回退报告）
  -> src/rules/repositories（isRulesetId、isRulesetOpen）
  -> src/types/character

src/types/session-state.ts
  -> 无项目内依赖（SessionState、13 项预置状态与力竭常量）

src/services/dice-random.ts
  -> Web Crypto（可靠 uint32 随机源与拒绝采样）

src/services/umami.ts
  -> src/config/site.ts（域名匹配后幂等加载 Umami 统计脚本）

src/config/site.ts    （项目内唯一读取 import.meta.env 的入口；版本由 package.json 构建期注入；导出 baseUrl 供字体等 public 资产 URL）
src/config/setting.ts （运行开关与构建指纹：isDev 供 services 判断是否注册 Service Worker；appBuildId／appBuildIdDirty 由 scripts/app-build-id.ts 构建期注入，供更新对账与关于页展示；其余 env 读取仍归 site.ts）

src/views/character-builder/components/CharacterPrintSheet.vue（页面私有打印版面）
  -> src/features/character-export/build-export-data（与 XLSX 共用同一导出数据）
  -> src/types/character
```

车卡与跑团助手的 ZIP 导入复用内容工坊 feature 的预览组件和 hook。ZIP 服务先拆包校验，再由草稿 Store 保存角色和图片。内容 Store 按预览选项校验合并并注册仓库。纯规则模块 `custom-content-package.ts` 负责依赖收集、冲突比较和按选择合并。未安装的自定义来源引用由草稿服务保留。车卡和共享导出模型复用规则层的缺失检查，PDF／XLSX 服务消费同一诊断并生成文件内说明。

### 8.6.1 schema v9 与有效角色数据

`CharacterDraft` schema v9 在 v8 双规则版本契约上新增 `inactiveSpellSelections`、`spellbookReservedSpellIds` 与 `manualEdits.addedFeats`。专长授予以稳定 `instanceId` 区分重复实例；系统来源实例可确定性重建，手动来源实例持久化。两版草稿存于同一 `drafts:v9` 数组并以记录内 `ruleset` 区分。v2—v8 草稿与 JSON 导入统一经过 `draft-storage` 的 v9 迁移入口：v8 的 2014／2024 草稿均可无损补字段，v2—v7 继续只迁移 2014；v9 key 与旧 key 并存读取（旧键原文保留不删），保存只写 v9。当前键中无法解析、缺少版本、未知版本或非法 ID 的条目移入 `drafts:unsupported:v1` 隔离区原样保留，不进入草稿列表。产品入口通过 `rules/repositories.ts` 的 `OPEN_RULESETS`／`isRulesetOpen` 判断已开放版本，未开放版本的 JSON／ZIP 导入由 store 拦截并给出中文原因。车卡各步骤与导出模型一律通过 `getRulesRepository(draft.ruleset)` 解析候选和名称。图片 Blob 保存在 IndexedDB，普通 JSON 导出移除 `media`，ZIP 完整角色包负责跨设备迁移角色与图片。JSON 保存原始选择、人工差值、人工法术、手动专长与停用法术历史，不持久化可重算的派生结果。

`rules/derive.ts` 是有效属性、熟练、技能、豁免与派生战斗数值的唯一规则出口；`rules/manual-edits.ts` 负责人工数据归一化和字段差值换算；`rules/spellcasting.ts` 负责有效环位、有效法术集合，以及高等级法师精通／招牌法术的首次候选与法术书预留协调（`getCheckpointCandidates`、`applySpellbookReservationSelection`）；`rules/weapon-attacks.ts` 将公共人工武器调整应用到每件可计算武器。手动专长由能力页的 `AddManualFeatModal`／`ManualFeatConfigModal` 写入授予实例与实例级 `feat-child` 选择；`rules/feats.ts` 统一判断系统／手动父实例是否仍生效，`timeline` 只在校验、角色卡与导出上下文展开这些能力页检查点，避免污染普通重编时间线。角色卡、摘要、跑团助手和导出模型均消费这些有效结果。

职业或等级变更后的法术协调由纯规则模块 `rules/spell-selection-reconciliation.ts` 负责：它依赖 `rules/spellcasting.ts` 与 `types/character.ts`，输出仍有效的选择、停用历史和恢复状态，不依赖 Vue、Store 或页面。`views/character-builder/hooks/useCharacterBuilderPage.ts` 在转职和降级入口调用协调器，并在法术精通／招牌法术保存时原子写入选择与法术书预留；`SpellcastingStep.vue` 展示停用记录和预留锁定，并上报恢复／删除或普通法术选择意图；最终有效法术及导出仍只读取 `spellSelections`。

草稿替换由 `character-drafts` Store 统一协调：写入前归一化人工编辑；若已有局内状态，则比较变更前后有效最大生命值、环位、生命骰总数与职业资源上限（`rules/session-resources.ts` 枚举，含免费施法），并通过 `rules/session-state.ts` 的 `reconcileSessionLimits` 同步当前状态与休息快照：资源已用量按新上限钳制、失效条目移除。页面组件不得直接改写 localStorage 或自行复制协调公式。

跑团局内状态的休息与资源结算由 `rules/session-state.ts` 与 `rules/session-resources.ts` 分工：前者负责 HP、法术位、力竭、生命骰与两版休息口径，后者按草稿枚举 2024 职业／子职的资源与可消耗骰池（上限、恢复时机与 `shortRestRecovery`），并负责消耗／恢复与短休力竭差额。已用量以稳定特性 id 存入 `SessionState.resourceUsage`，与休息快照共用撤回语义；2014 没有资源登记，天然为空（Q-B10-1）。

丰收领域阶段由纯规则模块 `rules/harvest-phase.ts` 经 `timeline.ts` 和 `repositories.ts` 解析合法阶段，保存沿用时间线选择。`rules/harvest-session.ts` 依赖该模块与 `session-state.ts`、`session-resources.ts`、`derive.ts`、`spellcasting.ts`，产出休息、撤回及五谷丰登操作的新选择和局内状态，五谷丰登消耗既有引导神力合并池，永恒之轮恢复时校验并同步扣除一个七环以上普通法术位。`SessionPanel.vue` 收集阶段及恢复永恒之轮的法术位，在资源面板展示当前阶段与恢复入口；`useSessionPanel.ts` 调用纯规则后经 `character-drafts` Store 的 `commitSessionAndSelections` 读取最新草稿及局内状态、同步写入两份存储，保存失败时回滚已写一侧，成功才更新 Pinia，自动保存跳过已同步的快照。`SessionRestSnapshot.harvestPhaseChange` 为可选阶段变化记录，`session-state-storage.ts` 兼容旧快照并清除结构损坏的扩展字段。撤回可恢复初次选择前的未选状态；阶段已另行更换或失效时保留当前选择。五谷丰登及永恒之轮的后续消耗使旧休息快照失效。四时祝福和永恒之轮均沿用结构化资源计数及长休恢复。

假面学院由 `rules/data/persona-masks-2024.ts` 提供拥有与佩戴选项，`rules/persona-mask-selection.ts` 经 `multiclass.ts`、`repositories.ts`、`source-books.ts` 解析实际吟游诗人等级、有效拥有与佩戴集合。`types/rules.ts` 的 `SubclassFeature.selectionCountByLevel`、`optionalChoice` 由 `timeline.ts` 解析为具体上下限；`option-prerequisites.ts`、`validate.ts`、`spellcasting.ts`、`feats.ts`、`weapon-attacks.ts` 共用严格面具选择结果。`rules/persona-session.ts` 处理长休替换及撤回，`types/session-state.ts` 的 `SessionRestSnapshot.personaMaskChange` 保存拥有、佩戴前后 ID 列表，与 `harvestPhaseChange` 可以共存，`services/session-state-storage.ts` 分别校验可选快照字段，兼容旧状态。`useSessionPanel.ts` 将佩戴切换或长休替换与局内状态同步提交，撤回仅在相应选择仍有效且未另行改变时恢复。`SessionPanel.vue` 负责佩戴及长休替换确认、无面者不限次数免位施放易容术的入口及特殊施法提示。佩戴状态、常备、护甲和武器熟练均派生自当前有效选择。

`rules/paid-resource-recovery.ts` 依赖 `derive.ts`、`session-resources.ts`、`spellcasting.ts`、`multiclass.ts` 和 `session-state.ts`，从实际有效资源、法术位和生命骰列出二十五项目标的合法付费恢复选项，使用现有术法点、功力、锐气、宿敌、法术位以及生命骰账本。普通与契约位同环重叠时，`SessionState.usedSpellSlots` 只有环级键，无法区分对应池，该环无法作为付费选项；非重叠契约位正常支持。血源沸血按实际术士14级门槛，不经过短休治疗入口，使用 `getHitDicePoolEntries` 与 `spendHitDiceDie` 原子扣除选择的骰面组；旧总池仍可扣一枚。提交时重新读取最新草稿与局内状态，校验已用次数、费用余额和来源，扣费、恢复及清除旧休息快照同次返回；生命骰付费还清除旧生命骰消耗快照。`useSessionPanel.ts` 通过 `commitSessionAndSelections` 同步保存并刷新，`SessionPanel.vue` 提供费用选择及确认入口。规则、hook、面板回归分别见 `paid-resource-recovery.test.ts`、`a06-special-remainders.test.ts`、`paid-recovery-hook.test.ts`、`paid-recovery-panel.test.ts`。

### 8.7 rules 层

```text
src/rules/repository.ts          -> src/rules/data/{classes-2014,class-features-2014,arcane-casters-2014,fighter,martials-2014,equipment-2014,magic-items-2014,magic-items-dmg-catalog-2014,magic-items-expansions-2014,magic-items-xgte-tcoe-2014,generated/magic-items-catalog-index-2014,feats-2014,half-casters-2014,full-casters-2014,origins-2014,spell-lists-2014,starting-equipment-2014,subclasses-2014,spells-2014}
src/rules/repositories.ts        -> src/rules/data/{classes-2024,sources-2024,subclasses-2024,skill-options-2024,barbarian-2024,bard-2024,cleric-2024,druid-2024,fighter-2024,invocations-2024,metamagic-2024,monk-2024,paladin-2024,ranger-2024,rogue-2024,sorcerer-2024,warlock-2024,wizard-2024,feats-2024,spells-2024,origins-2024,species-traits-2024,equipment-2024,equipment-packs-2024,magic-items-2024,starting-equipment-2024,weapon-masteries-2024} + src/rules/repository（双版本仓库注册、未知版本拒绝与已开放版本判断）
src/rules/item-catalog-loader.ts  -> src/rules/data/generated/magic-items-catalog-2014（2014 动态 import，模块级 Promise 缓存 + 失败重试）；ruleset 为 5e-2024 时返回 equipment-2024 与 magic-items-2024 的静态装配（B09-06 最小切片；购买与来源关闭全量语义归 B07-05）
src/rules/derive.ts              -> src/rules/{repositories,feats,origins,subclass-effects,multiclass,multiclass-session}
src/rules/validate.ts            -> src/rules/{repositories,derive,feats,abilities,timeline,spellcasting,starting-equipment,weapon-mastery,multiclass,multiclass-prerequisites}（含子职必备戏法等提示级校验与逐职业法术核对）
src/rules/draft-progress.ts      （无内部依赖，纯函数：是否存在构筑选择，供改版门禁与后续影响提示使用）
src/rules/dependency.ts          -> src/rules/{derive,repositories,feats,timeline,multiclass}（`class-allocation` 分支按 `primaryClassId` 取起始职业，而不是 `classes[0]`）
src/rules/timeline.ts            -> src/rules/{repositories,feats,multiclass} + src/rules/data/feats-2014（含固定背景专长与手动授予实例的未预设子任务展开；按职业集合展开检查点并注入 classId／classLevel）
src/rules/spellcasting.ts        -> src/rules/{repositories,derive,origins,multiclass} + src/rules/data/{multiclass-2014,multiclass-2024,multiclass-spell-slots-2014,cantrip-scaling-2014,cantrip-scaling-2024}（双版本施法配置、表定准备数、始终准备与免费施法来源解析；施法作用域、兼职施法等级与法术位表、戏法成长）
src/rules/spell-selection-reconciliation.ts -> src/rules/spellcasting + src/types/{character,multiclass}（转职／降级后的有效选择、停用历史与显式恢复纯函数；兼职时逐职业核对并把归属职业写入 sourceKey）
src/rules/spellbook.ts           -> src/rules/{repositories,spellcasting}（抄录候选池、双费率费用、金币校验与抄录应用纯函数）
src/rules/starting-equipment.ts  -> src/rules/{repositories,repository,currency}（按草稿版本解析；无版本兼容入口固定 2014）
src/rules/weapon-mastery.ts      -> src/types/rules（2024 精通候选与选择校验纯函数）
src/rules/weapon-training.ts     （无依赖，纯函数：武器类别与训练覆盖判定，含词条覆盖的军用武器）
src/rules/weapon-attacks.ts      -> src/rules/{repositories,weapon-training}（按草稿版本解析职业武器训练；2014 回退兼容映射）
src/rules/resources.ts           （无依赖，纯函数：资源上限／恢复文本与骰池文本）
src/rules/session-resources.ts   -> src/rules/{repositories,resources,spellcasting,multiclass,multiclass-features} + src/types/{character,rules,session-state}（跑团资源结算：枚举 2024 职业资源、可消耗骰池与免费施法授予、消耗／恢复 reducer、休息回充与短休力竭差额；资源上限按**所属职业等级**取值，同名资源合并为一个计数池）
src/rules/feats.ts               -> src/rules/{repositories,source-books} + src/rules/data/{feats-2014,feats-2024}（双版本专长能力：稳定授予实例、手动实例子检查点／存活判断、结构化效果摘要、候选池、前置、复选、属性上限与护甲训练）
src/rules/origins.ts             -> src/rules/{repositories,source-books}（物种链、背景属性分配与校验、物种生命值）
src/rules/languages.ts           （无 rules 内部依赖，纯函数：2024 标准语言表与 2014 候选；必选数＝规则基础值＋职业特性追加 `ClassFeature.languageChoices`）
src/rules/origins.ts             -> src/rules/{languages,source-books}（起源派生与完成判定单一来源：`getOriginStepBlockers`／`isOriginStepComplete`，供步骤门禁、起源页提示、完成度与 validate 共用；B09-07）
src/rules/feats.ts               （专长能力与显示：`decodeFeatBonusOption`／`formatFeatBonusOption` 解析 `feat-bonus-<ability>-<1|2>` 子选项标签，时间线／角色卡／导出共用；B09-09）
src/rules/feat-eligibility.ts    -> src/rules/{derive,feats,repositories,spellcasting,timeline}（专长资格上下文单一来源：`getFeatEligibilityContext`，供时间线专长面板与 validate 共用；2024 携带节点等级、护甲训练与战斗风格，2014 保持最小上下文；B09-08）
src/rules/recommend.ts           -> src/rules/data/feats-2014（仅保留成长速览与起源提示）
src/rules/source-books.ts        -> src/rules/data/sources-2014 + src/rules/repository（迁移推导入口）
src/rules/equipment-filter.ts    -> src/types/rules（中英文/ID、稀有度、类别、同调、来源组合筛选纯函数）
src/rules/abilities.ts           （无 rules 内部依赖，最纯）
src/rules/subclass-effects.ts    -> src/rules/{multiclass-features,repositories,source-books} + src/types/character（纯函数）
src/rules/dice.ts                -> src/types/dice（骰池、d100、总和与投掷准备纯函数）
src/rules/multiclass.ts          -> src/types/{character,multiclass}（多职业状态纯函数族：职业集合／等级／升级顺序的读写、总等级与起始职业解析、`normalizeMulticlass` 的稳定错误码；写入函数不静默失败、不改动 selections；不依赖仓库，保持最纯）
src/rules/multiclass-prerequisites.ts -> src/rules/{repositories,source-books,multiclass,data/multiclass-2014,data/ability-labels} + src/rules/data/multiclass-2024（兼职先决：只读基础属性、anyOf 表达「或／及」、未登记先决返回 pending 不阻断）
src/rules/multiclass-session.ts  -> src/rules/{repositories,multiclass,derive,source-books,weapon-training,data/multiclass-2014,data/multiclass-2024}（兼职熟练项合并、起始职业豁免、生命骰骰面与逐级 HP 明细、`getClassLevelLabel` 职业展示标签的唯一实现）
src/rules/multiclass-features.ts -> src/rules/{repositories,source-books,multiclass}（按各职业自己的等级汇总角色特性；额外攻击取最大值、AC 公式收集、同名资源使用并集说明）
```

规则层保持框架无关：不导入 Vue、Pinia、Router、DOM、Cookie、存储或 `import.meta.env`。`rules/data` 之间仅存在单向、无环的横向依赖：

```text
feats-2014             <- {martials-2014, fighter, arcane-casters-2014, half-casters-2014, full-casters-2014}（属性提升/专长选项）
feats-2024             <- feats-2014（ABILITY_KEYS/LABELS）；由 repositories 挂载到 2024 仓库，内容独立于 2014
spells-2024            <- wizard-2024（法师职业池 classSpellIds，经 repositories 挂载）；由 scripts/build-spell-catalog-2024.mjs 从 B01 分环矩阵生成
fighter-2024           （战士职业／17 条职业特性／勇士子职，特性内联；经 classes-2024、subclasses-2024 挂载）
barbarian-2024         （野蛮人职业／19 条职业特性／4 道途／兽心形貌选项，特性内联；经 classes-2024、subclasses-2024 挂载）
rogue-2024             （游荡者职业／17 条职业特性／4 子职／诡术师三分之一施法配置，特性内联；经 classes-2024、subclasses-2024 挂载）
monk-2024              （武僧职业／21 条职业特性／4 子职／功力资源与武艺骰池／工具或乐器选项，特性内联；经 classes-2024、subclasses-2024 挂载；MONK_TOOL_ITEM_IDS 供 starting-equipment-2024 使用）
cleric-2024            （牧师职业／10 条职业特性／4 领域与领域法术始终准备／圣职与受祝击选项（含附带训练与戏法加值），特性内联；经 classes-2024、subclasses-2024 挂载）
druid-2024             （德鲁伊职业／12 条职业特性／4 结社／荒野变形资源与形态边界／原初职能、元素之怒与地形选项（含附带训练与始终准备法术），特性内联；经 classes-2024、subclasses-2024 挂载）
bard-2024              （吟游诗人职业／11 条职业特性／4 学院／激励骰与属性型次数／专精、乐器选项与魔法奥秘扩展池；学院训练与无甲 AC 数据内联；经 classes-2024、subclasses-2024 挂载；BARD_INSTRUMENT_ITEM_IDS 供 starting-equipment-2024 使用）
sorcerer-2024          （术士职业／9 条职业特性／4 术法／术法点与先天术法资源／2024 超魔检查点与子职法术；龙族无甲 AC 数据内联；经 classes-2024、subclasses-2024 挂载）
metamagic-2024         （2024 超魔 10 项独立数据表，与 metamagic-2014 分离；由 sorcerer-2024 引用并经 repositories 挂载）
warlock-2024           （魔契师职业／8 条职业特性／4 宗主／契约施法（pact 模式＋准备表）／玄奥秘法与宗主法术；经 classes-2024、subclasses-2024 挂载）
invocations-2024       （2024 魔能祈唤 28 项独立数据（等级先决、依赖先决、复选标记）；由 warlock-2024 引用并经 repositories 挂载）
paladin-2024           （圣武士职业／16 条职业特性／4 誓言与誓言法术／圣疗池与引导神力资源／半施法者施法；法术位、最高环级与准备数取自 spell-slots-2024；经 classes-2024、subclasses-2024 挂载）
ranger-2024            （游侠职业／16 条职业特性／4 范型与范型法术／宿敌与感知型资源／半施法者施法；法术位、最高环级与准备数取自 spell-slots-2024；猎人范型选项由 rangerOptions2024 登记；经 classes-2024、subclasses-2024 挂载）
magic-items-2024       （DMG 2024 魔法物品 348 条／同调、动作、充能与消耗登记；由 scripts/build-magic-items-2024.mjs 从 B01 两份矩阵生成，经 repositories 挂载到 2024 仓库）
wizard-2024            （法师 9 条职业特性、学者专精与塑能师额外入书规则，经 classes-2024、subclasses-2024 挂载）
classes-2024           <- {barbarian-2024, bard-2024, cleric-2024, druid-2024, fighter-2024, monk-2024, paladin-2024, ranger-2024, rogue-2024, sorcerer-2024, warlock-2024, wizard-2024}（职业装配列表）
subclasses-2024        <- {barbarian-2024, bard-2024, cleric-2024, druid-2024, fighter-2024, monk-2024, paladin-2024, ranger-2024, rogue-2024, sorcerer-2024, warlock-2024, wizard-2024}（子职装配与子职选项投影）
sorcerer-2024          <- metamagic-2024（2024 超魔选项；与 2014 数据隔离）
warlock-2024           <- invocations-2024（2024 魔能祈唤；与 2014 索引隔离）
starting-equipment-2024 <- monk-2024（初始装备 A 的工具／乐器选择候选 MONK_TOOL_ITEM_IDS）
origins-2024           （16 背景、10 物种、8 血统／传承；含物种 `spellGrants`，经 repositories 挂载）
species-traits-2024    （物种特性注册表，按 raceId 关联 origins-2024）
subclass-features-2014 <- {martials-2014, fighter, arcane-casters-2014, half-casters-2014, full-casters-2014, subclasses-2014}（子职特性）
spells-2014            <- {arcane-casters-2014, half-casters-2014, full-casters-2014, subclasses-2014}（职业/子职法术归属）
spell-slots-2014       <- {arcane-casters-2014, half-casters-2014, full-casters-2014, subclasses-2014}（法术位表与最高施法环级常量；无依赖，最底层）
spell-slots-2024       <- {paladin-2024, ranger-2024, ua-artificer-2024}（2024 半施法者法术位表、最高施法环级与准备数量常量；1 级起即有环位，与 2014 表互相独立；无依赖，最底层）
magic-items-dmg-catalog-2014 <- magic-items-2014 <- repository（同调审计表 JSON 共享；DMG 候选目录由构建期脚本生成，运行时仅做合并去重）
magic-items-expansions-2014  <- repository（ERftLW/EGtW 目录由构建期脚本生成；重印按稳定身份合并来源）
generated/magic-items-catalog-2014       （构建期产物：完整目录含 description，由 item-catalog-loader 动态加载；不进入主分块）
generated/magic-items-catalog-index-2014 （构建期产物：目录轻量索引，description 为空串，静态装配进最小运行时索引）
equipment-metadata     <- {equipment-2014,magic-items-2014,magic-items-xgte-tcoe-2014}（英文名、细分类别与特殊同调迁移辅助）
```

`rules/data/generated/` 是构建期产物目录：`scripts/build-item-catalog.mjs` 从 `docs/equipment/5e-2014/` Markdown 生成类型化 TS（提交进仓库、纳入 vue-tsc 校验），运行时不再解析 Markdown；`src/rules/data/dmg-attunement-table.json` 为同调审计表，与生成脚本共享同一数据源。2024 侧由 `scripts/build-equipment-2024.mjs` 与 `scripts/build-magic-items-2024.mjs` 分别从装备与魔法物品矩阵生成 `equipment-2024.ts`、`magic-items-2024.ts`。

### 8.8 types / styles

```text
src/types/character.ts（叶子类型，全项目共享）
src/types/rules.ts     -> src/types/character（type-only）
src/types/dice.ts      （骰池、逻辑结果、物理请求与轨迹协议）
src/styles/index.scss  -> @use src/styles/flex.scss
```

### 8.9 已知偏差与注意事项

- ⚠️ `services -> rules`：`character-json.ts` 与 `draft-storage.ts` 导入 `rules/starting-equipment` 的 `EMPTY_CURRENCY`，而权限矩阵中 services 允许依赖 `api、config、types、纯 utils`（未含 rules）。建议后续把该常量上提到 `types` 或 `constants`，或修订矩阵授权。
- 页面组件直接消费 `rules/data/*`（`TimelineStep`、`CharacterSheetStep`、`FeatChoicePanel`、`SourcesStep`），符合「views -> rules」权限；如需收紧可改经 `repository` 聚合。
- ~~`config/setting.ts` 为空占位文件~~ 已不成立：v1.8.0 起导出运行开关 `isDev`，v1.9.0 起再导出构建指纹 `appBuildId`／`appBuildIdDirty`，成为除 `site.ts` 之外唯一读取构建期常量的入口。
- `assets/icons/DND.png` 无任何 import 引用；它仅作为 PWA 图标（`public/icons/*.png`）的一次性派生源图，派生命令见 `docs/需求文档/PWA离线与可安装-更新计划.md`。
- 构建期脚本位于 `app/scripts/`（不属于 `src/` 拓扑）：`build-item-catalog.mjs` 等为独立 Node 脚本，`app-build-id.ts`（构建标识对账）与 `deploy-base.ts`（`VITE_BASE_URL` 归一化，供 `vite.config.ts` 推导 base、PWA 清单前缀与 `templates/` 排除规则）额外被 `vite.config.ts` 导入，因此纳入 `tsconfig.node.json` 的类型检查；它们依赖 node 内置模块，运行时代码不得反向导入。运行时的部署前缀只经 `src/config/site.ts` 的 `baseUrl`（= `import.meta.env.BASE_URL`）读取。
- `src/utils` 当前仅包含无状态的 `format-spell-label.ts`；`src/api`、`src/constants`、顶层 `src/hooks` 当前不存在，只有出现对应真实职责时才创建。

### A01、A02 与 A04 的扩展装配

- `rules/repository.ts` 聚合 `data/races-muk-2014.ts`。2024 由 `rules/repositories.ts` 装配 `data/species-partners-2024.ts` 的物种、选项和特性。`rules/origins.ts` 按来源、主项和已选分支筛出有效值，供派生、校验、资源及车卡页面使用。
- `data/additional-backgrounds-2014.ts` 向 `data/origins-2014.ts`、`data/background-features-2014.ts`、`data/starting-equipment-2014.ts` 提供背景、特性和工具范围。选择规则和装备生成保留在 rules，页面私有 hook 只组织输入。
- `data/efa-artificer-2024.ts` 由 `data/classes-2024.ts`、`data/subclasses-2024.ts` 与 `rules/repositories.ts` 装配，`rules/validate.ts` 按有效职业版本核对仿制绑定。正式版复用施法位表和仿制方案类型，运行时身份与 UA 分离。

### A03 与正式子职

- `rules/data/subclasses-2014.ts` 装配 `subclasses-amonkhet-2014.ts`，`subclasses-2024.ts` 装配 `subclasses-exploring-eberron-2024.ts` 和 `official-revisions-2024.ts`。选项在对应仓库注册，时间线按父职业、来源及职业等级生成检查点。跨书奇械师子职使用正式 EFA 父项，UA 继续保留旧索引。

### A06-A 试验子职

`rules/data/subclasses-new-ua-2024.ts` 向 `subclasses-2024.ts` 提供 UA 子职，配套选项由 `rules/repositories.ts` 注册。来源和规则版本继续由规则层过滤。

## 9. 变更复核

完成修改后必须检查：

1. 新文件是否位于职责正确的目录；
2. 是否出现下层反向导入上层；
3. views、components 或 stores 是否越过中间层直接访问外部能力；
4. 单业务逻辑是否被过早上提；
5. 新增、删除、移动模块是否改变本文件的“当前实际拓扑”；
6. 所有 `src` 内部导入是否使用 `@` 别名；
7. 每个可路由页面是否使用 `views/<page>/index.vue` 与页面私有 `hooks`；
8. `index.vue` 是否混入了状态、生命周期、副作用或业务规则；
9. 页面 hook 是否因职责过多而需要继续拆分；
10. 是否创建了没有真实内容的 `components` 等占位目录。

如果依赖关系有变化，在同一修改中更新本文件；如果没有变化，在交付说明中明确写出“已复核前端依赖拓扑，无需更新”。

## 10. 快速车卡当前拓扑

早期“尚未创建 features、stores、rules、services”的描述已经过时。当前实际调用链为：

```text
views/character-builder/index.vue
  -> views/character-builder/hooks/useCharacterBuilderPage.ts
  -> views/character-builder/hooks/{useSelectionTaskFlow,useSpellcastingStepFlow}.ts
  -> views/character-builder/steps.ts（STEP_META/STEP_ORDER 步骤顺序与友好文案公共常量，被 hook 与 StartPanel 共用）
  -> views/character-builder/selection-task.ts（页面私有任务接口：SelectionTask 与步骤向页面暴露的 SelectionTaskFocusHandle）
  -> views/character-builder/components/*（新增 SelectionTaskNavigator；SetupStep、OriginStep 与 SpellcastingStep 复用，后二者 defineExpose 聚焦句柄）
  -> features/quick-build/components/{CharacterDrawer,QuickBuildShell,StepHeader,StickyActionBar}
  -> stores/character-drafts.ts
      -> rules/{derive,validate,timeline,dependency,repository,subclass-effects,abilities,feats,recommend,spellcasting,starting-equipment}
          -> rules/data/{sources-2014,artificer-2014,subclasses-2014,subclass-features-2014,class-features-2014,classes-2014,martials-2014,fighter,half-casters-2014,arcane-casters-2014,full-casters-2014,origins-2014,equipment-2014,magic-items-2014,magic-items-dmg-catalog-2014,magic-items-xgte-tcoe-2014,equipment-metadata,starting-equipment-2014,feats-2014,spells-2014}
      -> services/{draft-storage,character-json}
          -> rules/starting-equipment（EMPTY_CURRENCY）⚠️ 越权点，见 8.9
  -> components/ui/*（BaseButton、ExpandableOptionCard、OptionCard、StatTile、UiBadge、UiChip、UiDrawer、UiModal、UiNotice、UiProgress、UiTabs）
```

规则层仍保持框架无关，不读取 DOM、路由或存储。Store 只保存原始选择；文件和
localStorage 副作用只存在于 services（其中 `EMPTY_CURRENCY` 的跨层依赖见 8.9 越权点说明）；路由查询同步和步骤编排只存在于页面 hook。

`rules/data/class-features-2014.ts` 登记 13 个 2014 职业（含工匠）的等级特性；`rules/data/artificer-2014.ts` 提供工匠施法、灌注目录与数量曲线。子职状态由子特性与必选结构聚合，`selectable` 用于可选但仍需桌面裁定的情境效果，`index-only` 不进入有效选择。

`rules/data/spells-2014.ts` 是 2014 全量法术元数据（稳定 ID、中英文名、环级、8 主施法职业归属、来源索引与**原创中文效果摘要** `description`）的唯一聚合入口，收录 PHB/XGtE/EGtW（非 dunamancy）/TCoE/FTD/SCC 法术；`repository.spells` 直接引用该表。三个旧施法者文件（`half-casters-2014`、`arcane-casters-2014`、`full-casters-2014`）不再持有法术 seed，仅保留职业等级表与子职配置，其 `classSpellIds` 均从 `spells-2014` 按职业过滤派生；跨职业共享法术只登记一次并合并归属，历史 `spell-2014-<slug>` ID 规则保持不变以保证草稿兼容。

`rules/data/sources-2014.ts` 是 2014 来源注册表；`rules/source-books.ts` 提供核心永久启用、可选来源归一化、草稿迁移推导与统一可用性判断。`SourcesStep` 只写入草稿来源 ID，页面内搜索/筛选不持久化。`rules/recommend.ts` 仅保留职业成长速览和种族/背景提示，不再提供职业评分。

`rules/dependency.ts` 的 `target-level` 与 `class-allocation` 两种变更都支持升级与降级影响计算：升级时返回 `added`（新等级新增且未完成的检查点清单，含等级与标题，供 UI 引导补全），降级时返回 `invalidatedDetails`（将失效选择的等级与标题）与 `reviews`（按新等级列出数量减少的资源：熟练加值、属性提升/专长次数、战技数量、已知法术上限、子职特性、生命值上限），并沿用"旧选择保留并标记失效、不静默删除"的约定。页面层 `CharacterSheetStep` 提供"调整等级 / 重新编辑"入口与"待补全"徽标（徽标用兼职口径的 `buildTimelineForDraft`，与 `startReedit`、`validate` 同源），`LevelAdjustModal.vue`（页面私有组件）内嵌与第 1／3 步共用的 `ClassAllocationControl`；等级操作由 `LevelGrid.vue`（页面私有：固定 1—20 单元格、越界禁用）与 `− N级 ＋` 组成——**角色卡弹窗形态不渲染滑杆**，第 1／3 步内联形态保留滑杆（决策 D38／Q1），兼职另有逐职业步进、职业行的等级表格（单行展开）与起始职业入口。

所有等级／分配变更统一走**页面持有的待定态**（决策 D37／D43）：控件只 emit（等级类 `applyTotalLevel`、结构类 `apply`），`useCharacterBuilderPage` 的 `applyClassAllocation` 恒 `alwaysConfirm` 生成 `pendingChange`（含 `summary`「本次变更」、`stagedDraft` 待定草稿、`levelAdjust` 续调句柄；完全没有变化时仍走轻量路径），`index.vue` 的确认弹窗按「本次变更 / 继续调整等级（`±1`，共用同一待定变更）/ 待补全 / 需复查 / 将失效 / 保留 / 将协调」展示，**确认前不写库**；确认后「调整等级」弹窗保留并显示新等级（`stagedAllocationDraft ?? activeDraft`）。关闭兼职即提交 `mergeIntoPrimaryClass` 的合并草稿（总等级不变、只保留起始职业），明细由确认弹窗呈现。调整后的引导由 `guideLevelAdjust()` 统一产出：**只在角色卡步骤**（第 1／3 步属线性流程，不提示也不跳转）写 `levelAdjustNotice`，结构类升级自动跳转 `timeline`／`spells`，等级类变更与降级只出引导条（点击前往，`step` 缺失时不显示可点击文案），没有待办项时清空过期引导条；`startReedit` 智能定位到需处理步骤（否则进入属性步骤）。草稿首页角色条仅保留打开与删除操作，编辑、等级调整与导出均从角色卡页发起。

`views/character-builder/steps.ts` 是车卡步骤顺序（`STEP_ORDER`）与友好文案（`STEP_META`，`eyebrow`/`title`）的公共常量模块，仅依赖 `types/character`（`DraftStep`）；`useCharacterBuilderPage`（步骤编排、`stepMeta`/`stepNumber`）与 `StartPanel`（首页角色条第三段信息）共用。`StartPanel` 的角色条信息分级展示：完成态（`sheet`）显示职业名（查询不到回退"角色完成"），进行中已选职业显示"职业 · 第N步"，未选职业显示"第N步 · 步骤名"，不再裸显 `currentStep` 英文 ID。

`src/config/site.ts` 是站点与统计配置模块，为项目内**唯一**读取 `import.meta.env` 的入口（站点信息及 `VITE_UMAMI_SCRIPT_URL`/`VITE_UMAMI_WEBSITE_ID`/`VITE_UMAMI_DOMAINS`，空串归一化为 `undefined`，统计域名解析为列表），导出 `siteConfig`；`StartPanel` 消费站点信息渲染署名行，`main.ts` 在应用挂载后调用 `services/umami.ts`，由该服务校验当前域名并幂等加载 Umami 脚本。Umami 自行监听 History API，不额外注册 Router 页面访问钩子。其余业务模块一律不直接读取 `import.meta.env`。


### 物品装备与卸下操作（C01-A）

`components/InventoryEquipmentToggle.vue` 为角色卡与跑团助手共用的展示组件，仅依赖共享类型 `InventoryEntry` / `EquipmentRule`，按可装备性、拥有数量与装备数量显示按钮并发送条目 ID，不读取规则仓库、store 或存储。`CharacterSheetStep` 与 `SessionPanel` 调用框架无关的 `rules/starting-equipment.toggleInventoryEquipment`，分别通过既有 `changeInventory` 事件和 `useSessionPanel.updateInventory` 保存原始装备数量。规则函数在版本仓库中核对可装备性，再复用 `updateEquippedQuantity`；依赖方向保持 `views → components/types` 与 `views/hooks → stores/rules`，无反向依赖。

### 装备状态与盾牌条件（C01-B）

`rules/equipment-state.ts` 提供来源有效的已装备物品、两版持盾收益条件及装备警告。其下游仅为 `rules/{feats,repositories,source-books}` 与共享类型；`derive`、`validate` 以及 `EquipmentStep` / `CharacterSheetStep` / `SessionPanel` 复用该模块，不复制手部或受训判定。规则模块不改变草稿状态，不访问 Vue、存储、DOM 或网络；警告由页面用既有 `UiNotice` 展示。`starting-equipment` 重建仅向新条目推荐护甲/武器，保留旧装备数量。`collectArmorTrainings` 加入职业、选项和子职特性的来源检查，仍由规则层收集训练。

### 种族译名与搜索别名（S00）

`RaceRule.searchAliases` 是可选只读元数据，由 `rules/data/origins-2014` 登记，`OriginStep` 在既有目录搜索中读取；不新增模块或存储字段，不改来源筛选链，依赖仍为页面 → rules/types。规则特性及导出通过稳定 ID 解析当前显示名，旧草稿无需迁移。

### 双攻击参考与逐武器计算（C02）

`rules/derive` 提供力量/敏捷两组带来源的固定参考值；共享 `ManualDerivedField` 与 `rules/manual-edits` 承载独立人工修正，角色卡既有 `useCharacterSheetEditing` 通用处理四格提交，不增加存储结构。`rules/weapon-attacks` 不再从参考值来源倒推实际武器加值，改为依赖 `rules/{equipment-state,source-books,manual-edits,subclass-effects}` 与既有灌注数据，选定实际属性后匹配对应修正。`SessionPanel` 与 `features/character-export/build-export-data` 共用该纯函数。方向仍为页面/features → rules → rules/types，无框架或存储反向依赖。`EditableStatTile` 阻止输入提交的 Enter 冒泡，避免提交后重新开始编辑。

### 骰娘音效试听工具

`app/scripts/render-dice-audio-previews.mjs` 经 Vite SSR 加载 `src/services/dice-audio/synthesis.ts`，使用与实时播放相同的 PCM 合成器导出 WAV；旧版通过原算法离线复现作为对照。输出在根目录已忽略的 `tmp/dice-audio-previews/`，不进入生产资源或 Git。运行时服务保持 services 内部单向依赖，不引用脚本或页面。

### 种族属性方案与体型（S01-A）

`types/rules.RaceRule.flexibleBonusAlternatives` 登记有序方案，`types/character.CharacterDraft.raceAbilityBonusOptionId` 保存原始选择。`rules/derive.getFlexibleBonusGroups` 是派生、校验与页面 hook 的共用解析入口；`useCharacterBuilderPage` 返回方案、有效分组及更新操作，`index.vue` 仅绑定 `AbilitiesStep` 的单选控件。切换保留属性选择，更换种族/子种族按既有重置流程清除方案；`services/draft-storage` 只做字段归一化。两版体型阻断共用 `rules/origins`，`features/character-export/build-export-data` 新增对该纯规则模块的依赖，仅导出有效种族链允许的体型。依赖方向保持 views/hooks/features → rules → types，无新增模块或反向依赖。

### 兼职（多职业）拓扑（MC 批次）

**新增模块与目录**（均在既有目录职责内，无新顶层目录）：

```text
src/types/multiclass.ts                    多职业状态、职业等级条目、按职业法术分桶、兼职先决与熟练项类型
src/rules/multiclass.ts                    多职业状态纯函数族
src/rules/multiclass-prerequisites.ts      兼职先决判定
src/rules/multiclass-session.ts            兼职熟练项、起始职业豁免、生命骰骰面与职业展示标签
src/rules/multiclass-features.ts           按各职业等级汇总特性、额外攻击／AC 公式／同名资源
src/rules/data/multiclass-2014.ts          2014 兼职先决、兼职熟练项、施法系数、1/3 施法子职
src/rules/data/multiclass-2024.ts          2024 兼职先决（复用 B01 字段）、兼职受训条目、施法系数
src/rules/data/multiclass-spell-slots-2014.ts  兼职施法者法术位表（20×9）
src/rules/data/cantrip-scaling-2014.ts     戏法成长规则（2014，25 条）
src/rules/data/cantrip-scaling-2024.ts     戏法成长规则（2024，18 条）
src/views/character-builder/components/ClassAllocationControl.vue  职业与等级分配控件（第 1 步／第 3 步／等级调整弹窗共用的单一数据源）
src/views/character-builder/components/LevelGrid.vue  等级表格（1—20 单元格、越界禁用、点当前值不产生事件；总等级与兼职各职业共用）
src/components/ui/modal-layer.ts  弹窗层级（按打开顺序领取自增 z-index；UiModal 与 UiScrollModal 共用）
```

**依赖方向**：全部保持 `views/features → rules → rules/data → types`，无反向依赖、无跨层导入。`rules/multiclass*` 与 `rules/data/multiclass-*` 之间为单向依赖；`derive`／`validate`／`spellcasting`／`timeline`／`session-resources`／`spell-selection-reconciliation` 对 `rules/multiclass*` 的引用属同层引用。`rules/multiclass-session.ts` 与 `rules/derive.ts` 之间存在既有的双向引用（`derive` 取 HP／骰面，`multiclass-session` 取属性调整值与熟练加值），与改造前 `derive ↔ spellcasting` 的形态一致，不影响初始化顺序。

**存储边界**：草稿 `schemaVersion` 升到 10，新增 `multiclass` 与 `spellSelections.classSpellSelections`；迁移与归一化仍然只由 `services/draft-storage.ts` 负责，规则层不读写存储。局内状态新增 `HitDicePool.byDie` 与 `resourceUsage` 的同名合并用法，仍由 `services/session-state-storage.ts` 持久化。

**展示层单一来源**：职业展示标签由 `rules/multiclass-session.getClassLevelLabel` 单点定义，角色卡头部、跑团助手标题、草稿列表与车卡吸底摘要共用；导出模型（`features/character-export/build-export-data`）复用同一函数，不在各页面重复拼接。

### A05 职业装配与 A06-C 配套

`rules/data/partner-class-builder.ts` 生成职业和分支。2014 的 `blood-hunter-2014.ts`、`illrigger-2014.ts` 与 2024 的 `pugilist-2024.ts`、`gunslinger-2024.ts` 按规则集装配。`hemocraft.ts` 解析血术属性，`spellcasting.ts` 与 `session-resources.ts` 读取职业等级、契约位和次数。`weapon-attacks.ts` 计算枪械攻击，物品选择界面核验职业限定。

`rules/data/exploring-eberron-2024.ts` 提供领域法术之外的职业法术、专长与替代项。`timeline.ts` 生成可选替换，`feats.ts` 对固定背景专长与替换检查点择一授予。`multiclass-features.ts` 按来源、父职业等级、子职和选择解析有效终阶特性，时间线、角色卡、跑团面板与 `features/character-export/build-export-data.ts` 共用。

怪物猎人和血族分别由 `rules/data/monster-hunter-2024.ts`、`kindred-2024.ts` 装配。`grim-hollow-heritages-2014.ts` 向 `repository.ts` 提供族裔及特质，`origins.ts`、`timeline.ts` 和 `derive.ts` 只处理有效选择。`villainous-options-2024.ts` 供新版 UA 专长和祈唤使用。2014 故事集祈唤由 `invocations-2014.ts` 按等级加入邪术师时间线，野性转化复用跑团资源。

`rules/data/companion-spells-2024.ts` 向 `rules/repositories.ts` 提供同版配套法术，与基础法术一起按 `classIds` 生成职业法术候选。分书子职模块持有分级常备和固定授法的 ID。`spellcasting.ts` 按草稿来源、有效子职、所属职业等级和选择解析授法。`session-resources.ts` 复用 `derive.ts` 的 `proficiencyBonus` 计算熟练加值次数，两者均留在规则层。

《歪曲之月》神秘学者的语言选项由 `rules/languages.ts` 的 `getLanguageOptionsForDraft`、`getLanguageSelectionIssue` 统一提供给 `OriginStep.vue`、`origins.ts` 和 `validate.ts`；有效禁忌学识增加一个名额，允许至多一门罕见语言，专属秘语除外。禁忌学识与现实撕裂分别由时间线魔契师法术池检查点及 `spellcasting.ts` 派生常备，现实撕裂额外提供一次长休免位资源。丰收地方历法的固定工具由 `starting-equipment.ts` 按有效特性生成稳定来源的库存项，和自然／求生技能任选、工具熟练分别经时间线及派生规则结算。三书新增次数及尸鬼骰继续使用各自数据模块的 `resource`／`dicePool` 字段和 `session-resources.ts`，包括激励之仪的等级恢复变化与部分短休回充。肌肉法师原父「法术」特性保留，新增三个稳定子特性 ID 并分别提供一次长休计数，狂暴条件由玩家确认。地城预防措施七法共用一个五次池，法术及属性手记。

`FixedSpellGrant.shortRestRecovery` 由 `spellcasting.ts` 透传至 `FreeCastingGrant` 和 `session-resources.ts`；旧数据省略该字段时保持短休全回。瓦尔达飞弹学者、织网使用此字段。跑团 `SessionPanel.vue` 的法术分组额外显示独立免费施法，次数耗尽仍展示法术卡，仅具独立免费资格时不可使用普通法术位。见 `free-casting-partial-rest.test.ts`、`a06-valdas-spire-missile-webbing.test.ts`、`independent-free-casting.test.ts`。

`multiclass-session.ts` 汇总有效子职 `toolProficiencies`，按所属职业归因并去重；`CharacterSheetStep.vue` 和 `SessionPanel.vue` 展示地方历法草药工具及 2014 炉灶祝福厨具熟练的实际来源。装备取得仍经 `starting-equipment.ts` 独立处理。见 `harvest-tool-proficiency.test.ts`、`harvest-tool-surfaces.test.ts`、`obojima-humblewood-fixed-effects.test.ts`。

`rules/floral-passive-effects.ts` 依据有效花型、子职等级和角色派生速度解析静态展示项，`CharacterSheetStep.vue`、`SessionPanel.vue` 共用该出口。抗性、免疫、游泳／飞行速度等展示不覆写步行速度主字段。规则及组件覆盖见 `floral-passive-effects.test.ts`、`floral-passive-surfaces.test.ts`。

`CharacterSheetStep.vue`、`SessionPanel.vue` 同时调用 `rules/subclass-effects.ts` 的 `getSubclassPassiveEffects`，从 `multiclass-features.ts` 与来源过滤解析当前子职常驻效果及合法玄秘显现选项。选项由 `rules/data/third-party-subclasses-crooked-moon-2024.ts` 通过 `subclasses-2024.ts` 注册；显示飞行速度、免疫、抗性及先攻优势使用共享派生角色，保持两页面同一出口。`derive.ts` 按有效子职为解剖专家医药、求生加上智力调整值（至少 +1），2014 腐败化身追加固定 AC+2 并保留特性来源，独立于变形条件。

《花卉龙博考》巡野客在 `rules/data/third-party-subclasses-floral-dragons-2024.ts` 登记技能任选和固定授法。`derive.ts` 复用 `multiclass-features.ts` 的有效特性解析，在映射为智力的五项技能上追加有来源标记的感知调整值（至少 +1）。`types/rules.ts` 的 `FixedSpellGrant.canCastWithSpellSlots` 区分法术位施放权限与常备，`spellcasting.ts` 将明确许可的职业／子职固定授法加入有效法术集合，沿用已登记法术的普通法术位入口，独立的免费次数由 `session-resources.ts` 管理；巡野客 15 级花卉协作使用该字段授予龙类召唤术，保持 `alwaysPrepared: false`。
