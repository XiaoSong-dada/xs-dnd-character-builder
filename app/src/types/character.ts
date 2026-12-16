import type { ClassSpellSelections, MulticlassState } from '@/types/multiclass'

export type RulesetId = '5e-2014' | '5e-2024'
export type CompatibilityStatus = 'implemented' | 'selectable' | 'index-only' | 'dm-only' | 'unavailable'
export type AbilityKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'
export type AbilityMethod = 'standard-array' | 'point-buy' | 'official-point-buy' | 'custom'
export type SpellcastingMode = 'prepared' | 'known' | 'spellbook' | 'pact'
export type ManualSpellDestination = 'known' | 'pact-known' | 'prepared-list' | 'spellbook' | 'granted'
export type InactiveSpellBucket =
  | 'cantripIds'
  | 'knownSpellIds'
  | 'preparedSpellIds'
  | 'spellbookSpellIds'
  | 'transcribedSpellIds'
  | 'spellbookExtraSpellIds'
  | 'spellbookReservedSpellIds'
  | 'manualAddedSpells'
export type InactiveSpellReason = 'class-changed' | 'level-reduced' | 'source-removed' | 'user-archived'
export type ManualDerivedField =
  | 'armorClass'
  | 'hitPoints'
  | 'initiative'
  | 'speed'
  | 'attackBonus'
  | 'attackDamageBonus'
  | 'dexterityAttackBonus'
  | 'dexterityAttackDamageBonus'
  | 'passivePerception'
  | 'spellAttackBonus'
  | 'spellSaveDc'

export type DraftStep =
  | 'setup'
  | 'sources'
  | 'class'
  | 'origin'
  | 'abilities'
  | 'timeline'
  | 'equipment'
  | 'spells'
  | 'identity'
  | 'validation'
  | 'sheet'

export interface RuleSource {
  readonly id: string
  readonly title: string
  readonly shortTitle: string
  readonly ruleset: RulesetId
  readonly category: 'core' | 'supplement'
  readonly selectable: boolean
  /** 内容性质：缺省视为正式内容；`playtest` 用于破解奥秘（UA）等游玩测试来源，`third-party` 用于第三方合作内容，`custom` 用于内容工坊的玩家自制内容。 */
  readonly contentKind?: 'official' | 'playtest' | 'third-party' | 'legacy' | 'custom'
  /** 是否随默认来源全选启用；缺省视为启用（2014 既有行为），第三方来源显式设为 false。 */
  readonly defaultEnabled?: boolean
  readonly url?: string
}

export interface AbilityScores {
  readonly str: number
  readonly dex: number
  readonly con: number
  readonly int: number
  readonly wis: number
  readonly cha: number
}

/**
 * 第 5 步「自定义属性」下的天命掷骰原始记录。
 *
 * `count` 是玩家请求的组数（1—10）；`rolls` 是实际掷出的组，每组六项、每项为 4d6 去最低之和（3—18）。
 * 两者都是**原始选择**而非派生值，故随草稿保存、不随重算丢失；缺省表示尚未掷骰。
 */
export interface AbilityDestinyRolls {
  readonly count: number
  readonly rolls?: readonly (readonly number[])[]
}

export interface ChoiceSelection {
  readonly checkpointId: string
  readonly optionIds: readonly string[]
  readonly confirmedAt: string
  readonly invalidatedAt?: string
  readonly invalidatedReason?: string
}

export interface ProficiencyReplacement {
  readonly kind: 'skill' | 'tool' | 'language'
  readonly sourceId: string
  readonly duplicateId: string
  readonly replacementId: string
}

export interface SpellSelections {
  readonly cantripIds: readonly string[]
  readonly knownSpellIds: readonly string[]
  readonly preparedSpellIds: readonly string[]
  readonly spellbookSpellIds: readonly string[]
  /** 通过抄录写入法术书的法术 ID（spellbookSpellIds 的子集）；升级自动获得的不在此列。 */
  readonly transcribedSpellIds: readonly string[]
  /** 通过子职额外入书规则写入法术书的法术 ID（spellbookSpellIds 的子集，如 2024 塑能学者）。 */
  readonly spellbookExtraSpellIds?: readonly string[]
  /** 由法术精通／招牌法术等前置节点预留、并计入正常法术书学习额度的法术。 */
  readonly spellbookReservedSpellIds?: readonly string[]
  /**
   * 按职业归属的法术选择（schema v10 起；兼职时每个职业各一份）。
   * 单职业草稿仍以上方顶层数组为准；多职业草稿以本字段为准（消费方归 MC-D04）。
   */
  readonly classSpellSelections?: readonly ClassSpellSelections[]
}

export interface InactiveSpellSelection {
  readonly id: string
  readonly spellId: string
  readonly originalBucket: InactiveSpellBucket
  readonly reason: InactiveSpellReason
  readonly sourceKey?: string
  readonly invalidatedAt: string
}

export interface ManualAddedSpell {
  readonly spellId: string
  readonly destination: ManualSpellDestination
  readonly prepared: boolean
}

export interface ManualFeatGrant {
  readonly instanceId: string
  readonly featId: string
  readonly addedAt: string
  readonly note?: string
}

/** 角色卡人工编辑只保存相对系统计算值的差值；空对象代表完全使用系统规则。 */
export interface CharacterManualEdits {
  readonly abilityAdjustments: Readonly<Partial<Record<AbilityKey, number>>>
  readonly proficiencyBonusAdjustment: number
  readonly derivedAdjustments: Readonly<Partial<Record<ManualDerivedField, number>>>
  readonly savingThrowAdjustments: Readonly<Partial<Record<AbilityKey, number>>>
  readonly skillAdjustments: Readonly<Record<string, number>>
  readonly spellSlotAdjustments: Readonly<Record<number, number>>
  readonly addedSpells: readonly ManualAddedSpell[]
  readonly addedFeats: readonly ManualFeatGrant[]
}

export interface StartingEquipmentSelection {
  readonly groupId: string
  readonly optionId: string
  readonly pickedItemIds: readonly string[]
}

export type InventorySourceKind = 'class' | 'background' | 'legacy' | 'adventure'

export interface InventoryEntry {
  readonly id: string
  readonly itemId: string
  readonly quantity: number
  readonly sourceKind: InventorySourceKind
  readonly sourceId: string
  readonly equippedQuantity: number
}

/** Artificer 灌注与物品栏条目的生效绑定；已知灌注仍保存在时间线 selections。 */
export interface InfusionAssignment {
  readonly infusionId: string
  readonly inventoryEntryId: string
}

export interface CurrencyWallet {
  readonly cp: number
  readonly sp: number
  readonly ep: number
  readonly gp: number
  readonly pp: number
}

export interface CharacterMediaRef {
  readonly mediaId: string
  readonly mimeType: 'image/webp'
  readonly width: number
  readonly height: number
}

export interface CharacterPortraitRef extends CharacterMediaRef {
  readonly focusX: number
  readonly focusY: number
}

export interface CharacterMedia {
  readonly avatar?: CharacterMediaRef
  readonly portrait?: CharacterPortraitRef
}

export interface CharacterDraft {
  readonly lineageHistory?: readonly LineageHistoryEntry[]
  readonly schemaVersion: 10
  readonly id: string
  readonly ruleset: RulesetId
  readonly createdAt: string
  readonly updatedAt: string
  /** 角色总等级：schema v10 起恒等于 `Σ multiclass.classes[].level`（派生值，不单独维护）。 */
  readonly targetLevel: number
  readonly abilityMethod: AbilityMethod
  /** 当前角色允许使用的可选来源；Basic Rules 与 PHB 始终启用，不写入此数组；按草稿规则版本分别解释。 */
  readonly enabledSourceIds: readonly string[]
  /**
   * 兼职（多职业）状态；缺省表示单职业草稿，由 `classId`／`targetLevel`／`subclassId` 合成读取结果。
   * 见 `rules/multiclass.ts` 与需求文档 §4.1、决策 D2／D9。
   */
  readonly multiclass?: MulticlassState
  readonly classId?: string
  readonly subclassId?: string
  readonly raceId?: string
  readonly subraceId?: string
  readonly backgroundId?: string
  readonly backgroundVariantId?: string
  readonly raceAbilityChoices: readonly AbilityKey[]
  readonly raceAbilityBonusOptionId?: string
  /** 2024 背景三项候选属性的分配结果（+2/+1 或各 +1）；2014 草稿缺省。 */
  readonly backgroundAbilityAllocation?: Readonly<Partial<Record<AbilityKey, number>>>
  /** 2024 物种创建时选择的体型；固定体型的物种不需要。 */
  readonly speciesSizeChoice?: 'small' | 'medium'
  /** 种族自选技能熟练结果（如半精灵 2 项、兽人 7 选 2）；旧草稿缺省为空。 */
  readonly raceSkillChoices?: readonly string[]
  /** 种族自选工具熟练结果（矮人/战俑/维达肯/吉斯洋基）；展示级，不参与派生。 */
  readonly raceToolChoice?: string
  readonly raceToolChoices?: readonly string[]
  readonly backgroundSkillIds: readonly string[]
  readonly backgroundToolIds: readonly string[]
  readonly languages: readonly string[]
  readonly proficiencyReplacements: readonly ProficiencyReplacement[]
  readonly baseAbilities: AbilityScores
  /** 第 5 步自定义属性的天命掷骰记录；旧草稿缺省。 */
  readonly abilityDestiny?: AbilityDestinyRolls
  readonly selections: readonly ChoiceSelection[]
  readonly startingEquipmentSelections: readonly StartingEquipmentSelection[]
  readonly inventory: readonly InventoryEntry[]
  readonly infusionAssignments: readonly InfusionAssignment[]
  readonly currency: CurrencyWallet
  /** 冒险净增金币（GP，可为负）；持有总额 = currency.gp + adventureGold。 */
  readonly adventureGold: number
  readonly equipmentNeedsReview: boolean
  readonly spellSelections: SpellSelections
  /** 因转职、降级或来源失效退出当前规则的法术选择历史。 */
  readonly inactiveSpellSelections: readonly InactiveSpellSelection[]
  readonly manualEdits: CharacterManualEdits
  readonly name: string
  readonly alignment: string
  readonly notes: string
  /** 可选角色形象；二进制保存在 IndexedDB，草稿仅保存媒体引用。 */
  readonly media?: CharacterMedia
  readonly currentStep: DraftStep
}

/** 转化前的起源只用于追溯及证明可保留遗产，不是可恢复的角色快照。 */
export interface LineageHistoryEntry {
  readonly targetRaceId: string
  readonly transformedAt: string
  readonly level: number
  readonly retainedKeys: readonly string[]
  readonly origin: {
    readonly raceId: string
    readonly subraceId?: string
    readonly sourceIds: readonly string[]
    readonly raceAbilityChoices: readonly AbilityKey[]
    readonly raceAbilityBonusOptionId?: string
    readonly raceSkillChoices: readonly string[]
    readonly raceToolChoice?: string
    readonly raceToolChoices?: readonly string[]
    readonly speciesSizeChoice?: 'small' | 'medium'
    readonly selections: readonly ChoiceSelection[]
    readonly languages: readonly string[]
  }
}

export interface LegacyDraftRecord {
  readonly id: string
  readonly name: string
  readonly ruleset: string
  readonly targetLevel?: number
  readonly raw: unknown
}

export interface ValueSource {
  readonly id: string
  readonly label: string
  readonly value: number
  readonly detail: string
}

export interface DerivedValue<T> {
  readonly value: T
  readonly sources: readonly ValueSource[]
}

export interface DerivedCharacter {
  readonly abilities: AbilityScores
  readonly modifiers: Record<AbilityKey, number>
  readonly proficiencyBonus: DerivedValue<number>
  readonly hitPoints: DerivedValue<number>
  readonly armorClass: DerivedValue<number>
  readonly initiative: DerivedValue<number>
  readonly attackBonus: DerivedValue<number>
  readonly attackDamageBonus: DerivedValue<number>
  readonly dexterityAttackBonus: DerivedValue<number>
  readonly dexterityAttackDamageBonus: DerivedValue<number>
  readonly spellAttackBonus?: DerivedValue<number>
  readonly spellSaveDc?: DerivedValue<number>
  readonly speed: DerivedValue<number>
  readonly passivePerception: DerivedValue<number>
  readonly savingThrows: Readonly<Record<AbilityKey, DerivedValue<number>>>
  readonly skills: Readonly<Record<string, DerivedValue<number>>>
}

export interface DerivedCharacterSummary {
  readonly level: number
  readonly className?: string
  /**
   * 职业展示标签（MC-E05，需求 §3.1）：单职业 `战士5`，多职业 `战士3 / 游荡者2（5 级角色）`；未选职业时不提供。
   * 与 `className` 并存：`className` 仍是「起始职业」的语义，导出与既有调用点依赖它。
   */
  readonly classLabel?: string
  readonly proficiencyBonus: string
  readonly hitPoints?: number
  readonly armorClass?: number
  readonly initiative?: string
  readonly speed?: number
}

export interface ValidationIssue {
  readonly id: string
  readonly step: DraftStep
  readonly severity: 'error' | 'warning'
  readonly message: string
  readonly resolution: string
}

/** 依赖影响清单中的检查点引用：id 用于定位，title 用于界面展示。 */
export interface DependencyCheckpointRef {
  readonly checkpointId: string
  readonly title: string
}

export interface DependencyImpact {
  readonly invalidated: readonly string[]
  readonly review: readonly string[]
  readonly preserved: readonly string[]
  /** 升级时：新等级时间线新增且尚未完成的检查点（用于引导玩家补全）。 */
  readonly added?: readonly DependencyCheckpointRef[]
  /** 降级时：将失效选择的展示信息（checkpointId → 标题）。 */
  readonly invalidatedDetails?: readonly DependencyCheckpointRef[]
  /** 降级时：按新等级列出数量减少、需玩家复查的资源说明。 */
  readonly reviews?: readonly string[]
  /** 升级时：施法配置随新等级需补全的说明（已知/准备/法术书/戏法数量不足时）。 */
  readonly spellUpdates?: readonly string[]
}
