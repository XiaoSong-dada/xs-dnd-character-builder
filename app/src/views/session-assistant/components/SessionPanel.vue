<script setup lang="ts">
import { listCharacterFeatures } from '@/rules/multiclass-features'
import { canCastSpellWithNonSpeciesSlots, canCastSpellWithSlots, getSpeciesCastingMethods } from '@/rules/spellcasting'
import { getBackgroundToolNames, getEffectiveSpeciesFeatures } from '@/rules/origins'
import { computed, ref } from 'vue'
import { CharacterMediaImage } from '@/features/character-media'

import AddItemModal from '@/components/AddItemModal.vue'
import AdjustItemModal from '@/components/AdjustItemModal.vue'
import InventoryEquipmentToggle from '@/components/InventoryEquipmentToggle.vue'
import ExpandableOptionCard from '@/components/ui/ExpandableOptionCard.vue'
import ListShell from '@/components/ui/ListShell.vue'
import StatTile from '@/components/ui/StatTile.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiModal from '@/components/ui/UiModal.vue'
import UiNotice from '@/components/ui/UiNotice.vue'
import UiTabs from '@/components/ui/UiTabs.vue'
import { SpellbookTranscriptionModal } from '@/features/spellbook-transcription'
import { ABILITY_LABELS } from '@/rules/data/feats-2014'
import { decodeAbilityImprovement, formatFeatGrantSource, listFeatGrants } from '@/rules/feats'
import { getRulesRepository } from '@/rules/repositories'
import { useRulesRepository } from '@/hooks/useRulesRepository'
import { getEquipmentWarnings } from '@/rules/equipment-state'
import { getMulticlassProficiencyReport } from '@/rules/multiclass-session'
import { getFloralPassiveEffects } from '@/rules/floral-passive-effects'
import { getSubclassPassiveEffects } from '@/rules/subclass-effects'
import { deriveWeaponAttack } from '@/rules/weapon-attacks'
import { getAvailableSlotLevels } from '@/rules/session-state'
import { getValidPersonaWornIds } from '@/rules/persona-mask-selection'
import { isSourceEnabled } from '@/rules/source-books'
import { addAdventureItem, decreaseAdventureItem, increaseAdventureItem, removeAdventureItem, toggleInventoryEquipment } from '@/rules/starting-equipment'
import { getEffectiveSelectedSpellIds, getSpeciesSpellcastingProfiles, getSpellcastingConfig } from '@/rules/spellcasting'
import { buildTimeline, buildTimelineForDraft } from '@/rules/timeline'
import { useSessionAssistantStore } from '@/stores/session-assistant'
import { DEBUFF_STATUSES, EXHAUSTION_DESCRIPTION } from '@/types/session-state'
import type { AbilityKey, CharacterDraft, InventoryEntry, ValueSource } from '@/types/character'
import type { SpellRule } from '@/types/rules'
import { formatSpellLabel } from '@/utils/format-spell-label'
import { useSessionPanel } from '@/views/session-assistant/hooks/useSessionPanel'

const props = defineProps<{ draft: CharacterDraft; embedded?: boolean }>()

/** 名称与条目解析按草稿版本（2024 草稿不得使用 2014 静态仓库）。 */
const repository = useRulesRepository(() => props.draft.ruleset)
const equipmentWarnings = computed(() => getEquipmentWarnings(props.draft, repository.value))
const subclassToolEntries = computed(() => {
  const report = getMulticlassProficiencyReport(props.draft)
  const entries = new Map<string, { id: string; name: string; source: string }>()
  for (const feature of listCharacterFeatures(props.draft, repository.value)) {
    if (!('subclassId' in feature) || !feature.toolProficiencies?.length || feature.status === 'index-only' || feature.status === 'unavailable'
      || !isSourceEnabled(feature.sourceIds, props.draft.enabledSourceIds, repository.value)) continue
    const subclass = repository.value.getSubclass(feature.subclassId)
    const owner = report.sources.find(item => item.classId === subclass?.classId)
    if (!owner) continue
    for (const toolId of feature.toolProficiencies) {
      const tool = repository.value.getEquipment(toolId) ?? repository.value.getOption(toolId)
      if (!tool || !owner.toolProficiencies.includes(toolId)) continue
      const id = `${feature.id}:${toolId}`
      entries.set(id, { id, name: tool.name, source: `${feature.name}（${owner.className}）` })
    }
  }
  return [...entries.values()]
})

const panel = useSessionPanel(computed(() => props.draft))
const floralEffects = computed(() => getFloralPassiveEffects(props.draft, panel.derived.value))
const subclassPassiveEffects = computed(() => getSubclassPassiveEffects(props.draft, panel.derived.value))
const selectedFloralOption = computed(() => {
  const checkpointId = 'subclass-feature-tp-fgd-druid-blossom-floral-form'
  const checkpoint = buildTimelineForDraft(props.draft).find(item => item.id === checkpointId)
  const selections = props.draft.selections.filter(item => item.checkpointId === checkpointId && !item.invalidatedAt)
  const id = selections[0]?.optionIds[0]
  return selections.length === 1 && selections[0]?.optionIds.length === 1 && id && checkpoint?.optionIds.includes(id)
    ? repository.value.getOption(id) : undefined
})
const speciesSpellcastingProfiles = computed(() => getSpeciesSpellcastingProfiles(props.draft, panel.derived.value))

const tabs = [
  { id: 'overview', label: '总览' },
  { id: 'features', label: '能力' },
  { id: 'combat', label: '战斗' },
  { id: 'spells', label: '法术' },
  { id: 'items', label: '物品' },
] as const
// 页签状态持久化（切页/刷新保持，决策 19）；旧数据中的已移除页签（如 status）回退总览。
const viewStore = useSessionAssistantStore()
if (!tabs.some((item) => item.id === viewStore.activeTab)) {
  viewStore.setActiveTab('overview')
}
const activeTab = computed({
  get: () => viewStore.activeTab,
  set: (tab: string) => viewStore.setActiveTab(tab),
})

// ---- 输入量（空输入按 1）----
const hpInput = ref('')
function hpAmount(): number {
  const raw = hpInput.value.trim()
  return /^\d+$/.test(raw) ? Number(raw) : 1
}

// ---- 状态 tag ----
const mountedStatuses = computed(() => {
  const state = panel.sessionState.value
  if (!state) return []
  return DEBUFF_STATUSES.filter((status) => state.debuffs.includes(status.id))
})
const detailStatus = ref<{ id: string; name: string; description: string }>()
function openStatusDetail(id: string): void {
  const status = DEBUFF_STATUSES.find((item) => item.id === id)
  if (!status) return
  detailStatus.value = status
}
function openExhaustionDetail(): void {
  detailStatus.value = {
    id: 'exhaustion',
    name: '力竭',
    description: EXHAUSTION_DESCRIPTION,
  }
}

// ---- 休息与五谷丰登确认 ----
type HarvestAction = 'short-rest' | 'long-rest' | 'bountiful-harvest'
const restAction = ref<HarvestAction>()
const phaseSelectionRequired = ref(false)
const chosenPhase = ref<string>()
const personaSwapOldId = ref('')
const personaSwapNewId = ref('')
const personaSwapAvailable = computed(() => !panel.bloodDepleted.value
  && panel.personaOwnedOptions.value.length > 0 && panel.personaReplacementOptions.value.length > 0)
const validPersonaSwap = computed(() => !personaSwapOldId.value || (personaSwapAvailable.value
  && panel.personaOwnedOptions.value.some(option => option.id === personaSwapOldId.value)
  && panel.personaReplacementOptions.value.some(option => option.id === personaSwapNewId.value)))
const confirmTitle = computed(() => restAction.value === 'bountiful-harvest' ? '五谷丰登' : restAction.value === 'short-rest' ? '短休息' : '长休息')
const validChosenPhase = computed(() => panel.harvestPhaseOptions.value.some(option => option.id === chosenPhase.value))

function openRestAction(action: HarvestAction): void {
  phaseSelectionRequired.value = panel.harvestPhaseOptions.value.length > 0
  if (action === 'short-rest' && !phaseSelectionRequired.value) {
    panel.shortRest()
    return
  }
  chosenPhase.value = panel.harvestPhaseId.value
  personaSwapOldId.value = ''
  personaSwapNewId.value = ''
  panel.operationError.value = ''
  restAction.value = action
}

function confirmRestAction(): void {
  if (phaseSelectionRequired.value && (!chosenPhase.value || !validChosenPhase.value)) return
  if (restAction.value === 'long-rest' && !validPersonaSwap.value) return
  const phase = chosenPhase.value
  const personaSwap = personaSwapOldId.value && personaSwapNewId.value
    ? { oldOwnedId: personaSwapOldId.value, newOwnedId: personaSwapNewId.value } : undefined
  const succeeded = restAction.value === 'bountiful-harvest'
    ? Boolean(phase && panel.useBountifulHarvest(phase))
    : restAction.value === 'short-rest' ? panel.shortRest(phase) : panel.longRest(phase, personaSwap)
  if (succeeded) restAction.value = undefined
}

const showEternalWheelRecovery = ref(false)
const chosenEternalWheelSlot = ref<number>()
function openEternalWheelRecovery(): void {
  chosenEternalWheelSlot.value = undefined
  panel.operationError.value = ''
  showEternalWheelRecovery.value = true
}

function confirmEternalWheelRecovery(): void {
  if (chosenEternalWheelSlot.value !== undefined && panel.restoreEternalWheel(chosenEternalWheelSlot.value)) {
    showEternalWheelRecovery.value = false
  }
}

const paidRecoveryResourceId = ref<string>()
const paidRecoveryDraftId = ref<string>()
const chosenPaidRecoveryOptionId = ref<string>()
const paidRecoveryResource = computed(() => panel.resourceViews.value.find(resource => resource.id === paidRecoveryResourceId.value))
const currentPaidRecoveryOptions = computed(() => paidRecoveryResourceId.value && paidRecoveryDraftId.value === props.draft.id
  ? panel.paidRecoveryOptions(paidRecoveryResourceId.value) : [])
const validPaidRecoveryChoice = computed(() => Boolean(paidRecoveryResource.value
  && currentPaidRecoveryOptions.value.some(option => option.id === chosenPaidRecoveryOptionId.value)))

function openPaidRecovery(resourceId: string): void {
  paidRecoveryResourceId.value = resourceId
  paidRecoveryDraftId.value = props.draft.id
  chosenPaidRecoveryOptionId.value = undefined
  panel.operationError.value = ''
}

function confirmPaidRecovery(): void {
  if (paidRecoveryResourceId.value && chosenPaidRecoveryOptionId.value && validPaidRecoveryChoice.value
    && panel.restorePaidResource(paidRecoveryResourceId.value, chosenPaidRecoveryOptionId.value)) {
    paidRecoveryResourceId.value = undefined
  }
}

const showPersonaWorn = ref(false)
const chosenPersonaWornIds = ref<string[]>([])
const personaWornNames = computed(() => panel.personaWornOptions.value
  .filter(option => panel.personaWornIds.value.includes(option.id)).map(option => option.name).join('、'))
const validPersonaWornChoice = computed(() => panel.personaWornLimit.value > 0
  && chosenPersonaWornIds.value.length <= panel.personaWornLimit.value
  && chosenPersonaWornIds.value.every(id => panel.personaWornOptions.value.some(option => option.id === id)))

function openPersonaWorn(): void {
  chosenPersonaWornIds.value = [...panel.personaWornIds.value]
  panel.operationError.value = ''
  showPersonaWorn.value = true
}

function confirmPersonaWorn(): void {
  if (validPersonaWornChoice.value && panel.setPersonaWornIds(chosenPersonaWornIds.value)) {
    showPersonaWorn.value = false
  }
}

// ---- 物品 ----
const showAddItemModal = ref(false)
const adjustEntry = ref<InventoryEntry>()
const showAdjustItemModal = ref(false)

function handleAddItem(payload: { itemId: string; quantity: number; equip: boolean }): void {
  // 防御：非可装备物品（如自定义物品）不允许装备。
  const equip = payload.equip && Boolean(repository.value.getEquipment(payload.itemId)?.equippable)
  const inventory = addAdventureItem(props.draft.inventory, props.draft.id, {
    itemId: payload.itemId,
    quantity: payload.quantity,
    equip,
  })
  void updateInventory(inventory)
  showAddItemModal.value = false
}
function openAdjustItem(entry: InventoryEntry): void {
  adjustEntry.value = entry
  showAdjustItemModal.value = true
}
function handleAdjustItem(payload: { action: 'decrease' | 'increase' | 'remove'; count: number }): void {
  const entry = adjustEntry.value
  if (!entry) return
  const inventory = payload.action === 'remove'
    ? removeAdventureItem(props.draft.inventory, entry.id)
    : payload.action === 'decrease'
      ? decreaseAdventureItem(props.draft.inventory, entry.id, payload.count)
      : increaseAdventureItem(props.draft.inventory, entry.id, payload.count)
  void updateInventory(inventory)
  showAdjustItemModal.value = false
}
function updateInventory(inventory: readonly InventoryEntry[]): void {
  void panel.updateInventory(inventory)
}
function toggleEquipment(entryId: string): void {
  updateInventory(toggleInventoryEquipment(props.draft.inventory, entryId, repository.value))
}

function equipmentName(itemId: string): string {
  return repository.value.getEquipment(itemId)?.name ?? itemId
}
function equipmentDescription(itemId: string): string {
  return repository.value.getEquipment(itemId)?.description ?? ''
}
function equipmentSummary(itemId: string): string {
  const equipment = repository.value.getEquipment(itemId)
  if (!equipment) return ''
  if (equipment.damageDice) return `${equipment.damageDice} ${equipment.damageType ?? ''}伤害`
  if (equipment.armorBase) return `AC ${equipment.armorBase}${equipment.addsDexterityToArmor ? ' + 敏捷调整' : ''}`
  return equipment.description
}
/** 武器条目：命中/伤害加值标签。 */
function weaponBonusLabel(entry: InventoryEntry): string {
  const equipment = repository.value.getEquipment(entry.itemId)
  if (equipment?.category !== 'weapon') return ''
  const attack = deriveWeaponAttack(props.draft, panel.derived.value, equipment)
  if (!attack) return ''
  const signed = (value: number) => value >= 0 ? `+${value}` : String(value)
  return `命中 ${signed(attack.attackBonus)} · 伤害 ${signed(attack.damageBonus)}`
}
function inventorySourceLabel(entry: InventoryEntry): string {
  return entry.sourceKind === 'class' || entry.sourceKind === 'background' ? '起始装备' : '冒险获得'
}
/** 已持有物品的来源是否已全部关闭：保留物品与派生，仅提示（B07-05）。 */
function isFromClosedSource(itemId: string): boolean {
  const equipment = repository.value.getEquipment(itemId)
  if (!equipment) return false
  return !isSourceEnabled(equipment.sourceIds, props.draft.enabledSourceIds, repository.value)
}

// ---- 总览派生 ----
const abilityKeys = Object.keys(ABILITY_LABELS) as Array<keyof typeof ABILITY_LABELS>
const equippedEntries = computed(() => props.draft.inventory.filter((entry) => entry.equippedQuantity > 0))
const carriedEntries = computed(() => props.draft.inventory.filter((entry) => entry.equippedQuantity === 0))

// ---- 能力页签（R5B，复用角色卡同套组件与规则函数）----
function abilityLabel(key: string): string {
  return ABILITY_LABELS[key as AbilityKey] ?? key
}
function skillLabel(skillId: string): string {
  return repository.value.getOption(skillId)?.name ?? skillId
}
const className = computed(() => props.draft.classId ? (repository.value.getClass(props.draft.classId)?.name ?? '') : '')
const classFeatures = computed(() =>
  props.draft.classId
    ? listCharacterFeatures(props.draft).filter(f => 'classId' in f && f.classId === props.draft.classId).filter((feature) => feature.level <= props.draft.targetLevel)
    : [],
)
const subclassName = computed(() => props.draft.subclassId ? (repository.value.getSubclass(props.draft.subclassId)?.name ?? '') : '')
const subclassFeatures = computed(() =>
  props.draft.subclassId
    ? listCharacterFeatures(props.draft).filter(f => 'subclassId' in f && f.subclassId === props.draft.subclassId).filter((feature) => feature.level <= props.draft.targetLevel)
    : [],
)
const raceName = computed(() => props.draft.raceId ? (repository.value.getRace(props.draft.raceId)?.name ?? '') : '')
const raceFeatures = computed(() =>
  props.draft.raceId
    ? getEffectiveSpeciesFeatures(props.draft, repository.value, props.draft.raceId, panel.derived.value)
    : [],
)
const subraceName = computed(() =>
  props.draft.subraceId && props.draft.subraceId !== props.draft.raceId
    ? (repository.value.getRace(props.draft.subraceId)?.name ?? '')
    : '',
)
const subraceFeatures = computed(() =>
  props.draft.subraceId && props.draft.subraceId !== props.draft.raceId
    ? getEffectiveSpeciesFeatures(props.draft, repository.value, props.draft.subraceId, panel.derived.value)
    : [],
)
const backgroundName = computed(() => {
  const id = props.draft.backgroundId ?? props.draft.backgroundVariantId
  return id ? (repository.value.getBackground(id)?.name ?? '') : ''
})
const backgroundTools = computed(() => getBackgroundToolNames(props.draft, repository.value))
const backgroundFeatures = computed(() => {
  const id = props.draft.backgroundId ?? props.draft.backgroundVariantId
  if (!id) return []
  const background = repository.value.getBackground(id)
  const ownerId = background?.parentBackgroundId ?? id
  return getRulesRepository(props.draft.ruleset).getBackgroundFeatures(ownerId)
})
const featAndAsiEntries = computed(() => {
  const draft = props.draft
  const timeline = draft.classId
    ? buildTimeline(draft.classId, draft.targetLevel, { subraceId: draft.subraceId, subclassId: draft.subclassId, ruleset: draft.ruleset, raceId: draft.raceId, backgroundId: draft.backgroundId })
    : []
  const entries: {
    id: string
    level: number
    label: string
    summary?: string
    detail?: string
    sourceLabel?: string
  }[] = []
  const seen = new Set<string>()
  // 生效专长与车卡角色卡同源（H3）：背景固定授予／候选列表／任选池三类起源专长一并展示。
  for (const grant of listFeatGrants(draft, repository.value)) {
    const feat = repository.value.getFeat(grant.featId)
    if (!feat || seen.has(feat.id)) continue
    seen.add(feat.id)
    const checkpoint = grant.checkpointId ? timeline.find((item) => item.id === grant.checkpointId) : undefined
    entries.push({
      id: feat.id,
      level: grant.sourceKind === 'background' || grant.sourceKind === 'species' ? 1 : checkpoint?.level ?? 1,
      label: `${feat.name} · ${feat.englishName}`,
      summary: feat.description,
      detail: feat.detail,
      sourceLabel: formatFeatGrantSource(grant, repository.value),
    })
  }
  for (const selection of draft.selections) {
    if (selection.invalidatedAt) continue
    const checkpoint = timeline.find((item) => item.id === selection.checkpointId)
    for (const optionId of selection.optionIds) {
      if (optionId.startsWith('asi-')) {
        const improvement = decodeAbilityImprovement(optionId)
        if (!improvement) continue
        const text = improvement.mode === 'single'
          ? `属性提升（${ABILITY_LABELS[improvement.abilities[0]]}+2）`
          : `属性提升（${improvement.abilities.map((ability) => `${ABILITY_LABELS[ability]}+1`).join('、')}）`
        entries.push({ id: optionId, level: checkpoint?.level ?? 1, label: text })
      }
    }
  }
  return entries.sort((left, right) => left.level - right.level)
})

// ---- 法术页签（R5A）----
const spellcastingConfig = computed(() => getSpellcastingConfig(props.draft))
const preparedOrKnownLabel = computed(() =>
  spellcastingConfig.value?.mode === 'prepared' || spellcastingConfig.value?.mode === 'spellbook' ? '已准备' : '已掌握',
)
const effectiveSelectedSpellIds = computed(() => getEffectiveSelectedSpellIds(props.draft))
const selectedSpells = computed(() => {
  const grantedIds = panel.resourceViews.value.flatMap(resource => resource.spellId ? [resource.spellId] : [])
  return [...new Set([...effectiveSelectedSpellIds.value, ...grantedIds])]
    .map((id) => repository.value.getSpell(id))
    .filter((spell): spell is SpellRule => Boolean(spell && spell.level > 0))
})
const cantripSpells = computed(() =>
  getEffectiveSelectedSpellIds(props.draft)
    .map((id) => repository.value.getSpell(id))
    .filter((spell): spell is SpellRule => Boolean(spell && spell.level === 0)),
)
const spellGroups = computed(() => {
  const maximumLevel = Math.max(0, ...selectedSpells.value.map((spell) => spell.level))
  return Array.from({ length: maximumLevel }, (_, index) => index + 1)
    .map((level) => {
      const spells = selectedSpells.value.filter(spell => spell.level === level)
      const preparedCount = spells.filter(spell => effectiveSelectedSpellIds.value.includes(spell.id)).length
      return { level, spells, preparedCount, freeOnlyCount: spells.length - preparedCount }
    })
    .filter((group) => group.spells.length)
})
function slotCount(level: number): number {
  return panel.spellSlots.value.find((slot) => slot.level === level)?.count ?? 0
}
function castableLevels(spell: SpellRule): readonly number[] {
  const state = panel.sessionState.value
  if (!state || !canCastSpellWithSlots(props.draft, spell.id)) return []
  return getAvailableSlotLevels(state, spell.level, panel.spellSlots.value)
}
const castSpell = ref<SpellRule>()
const castNotice = ref('')
function openCastModal(spell: SpellRule): void {
  castSpell.value = spell
}
/** 该法术当前可用的免费施法条目（专长／物种／职业特性／祈唤）。 */
function freeCastsForSpell(spell: SpellRule) {
  return panel.resourceViews.value.filter((resource) => resource.spellId === spell.id && resource.remaining > 0)
}
function sessionSpellLabel(spell: SpellRule): string {
  const grants = panel.resourceViews.value.filter(resource => resource.spellId === spell.id)
  return [formatSpellLabel(spell), ...grants.map(grant => `${grant.name} · 免费次数剩余 ${grant.remaining} / ${grant.max} 次`)].join(' · ')
}
function consumeFreeCast(resource: { id: string; name: string; castingLevel?: number }): void {
  panel.changeResource(resource.id, 1)
  castNotice.value = `已免费施展：${resource.name}${resource.castingLevel ? `（${resource.castingLevel}环）` : ''}`
  castSpell.value = undefined
}
const facelessMaskId = 'tp-vss-bard-persona-worn-faceless'
function atWillCastsForSpell(spell: SpellRule): readonly { sourceId: string; sourceName: string; note: string }[] {
  const methods: { sourceId: string; sourceName: string; note: string }[] = getSpeciesCastingMethods(props.draft, spell.id)
    .filter(method => method.atWill)
    .map(({ sourceId, sourceName, note }) => ({ sourceId, sourceName, note }))
  if (spell.id === 'spell-2024-disguise-self' && getValidPersonaWornIds(props.draft).includes(facelessMaskId)) {
    methods.push({ sourceId: facelessMaskId, sourceName: '无面者', note: '不限次数，不耗法术位；施法时间1分钟，持续8小时，摘下面具提前结束。' })
  }
  return methods
}
function confirmAtWill(name: string, note: string): void {
  castNotice.value = `已施展：${name}；${note}`
  castSpell.value = undefined
}
function confirmCast(level: number): void {
  if (!castSpell.value) return
  // 内部已用 +1 = 可用 −1（施法消耗）
  panel.changeSpellSlot(level, 1)
  castNotice.value = `已使用 ${level} 环法术位`
  castSpell.value = undefined
}
function speciesSlotCastsForSpell(spell: SpellRule) {
  return getSpeciesCastingMethods(props.draft, spell.id).filter((method) => method.canCastWithSpellSlots !== false)
}
function confirmSpeciesSlotCast(level: number, sourceName: string, note: string): void {
  confirmCast(level)
  castNotice.value = `${sourceName}：已使用 ${level} 环法术位${note ? `；${note}` : ''}`
}

// ---- 法术页签：法术攻击加值与法术豁免 DC（与辅助车卡法术页签同口径，只读展示）----
/** 逐条来源说明：与总览数值卡同一格式，界面可解释数值由来。 */
function sourceDetails(sources: readonly ValueSource[]): string[] {
  return sources.map((source) => `${source.label} ${source.value >= 0 ? '+' : ''}${source.value}${source.detail ? ` · ${source.detail}` : ''}`)
}
const spellAttack = computed(() => panel.derived.value.spellAttackBonus)
const spellSaveDc = computed(() => panel.derived.value.spellSaveDc)
/** 法术攻击是加值，带正负号展示；无施法能力时按角色卡口径显示 0。 */
const spellAttackLabel = computed(() => {
  const value = spellAttack.value?.value
  if (value === undefined) return '0'
  return value >= 0 ? `+${value}` : `${value}`
})
const spellAttackDetails = computed(() => spellAttack.value ? sourceDetails(spellAttack.value.sources) : ['当前职业无施法能力'])
const spellSaveDcValue = computed(() => spellSaveDc.value?.value ?? 0)
const spellSaveDcDetails = computed(() => spellSaveDc.value ? sourceDetails(spellSaveDc.value.sources) : ['当前职业无施法能力'])

// ---- 抄录法术书（仅 spellbook 模式，与角色卡共享同一草稿数据）----
const showTranscribeModal = ref(false)
const transcribePreselectId = ref<string>()
function openTranscribe(spellId?: string): void {
  transcribePreselectId.value = spellId
  showTranscribeModal.value = true
}
</script>

<template>
  <div class="session-panel">
    <header class="session-panel__header">
      <CharacterMediaImage
        v-if="draft.media?.portrait"
        class="session-panel__portrait"
        :media-id="draft.media.portrait.mediaId"
        decorative
        :focus-x="draft.media.portrait.focusX"
        :focus-y="draft.media.portrait.focusY"
      />
      <button type="button" class="session-panel__back" @click="$emit('back')">← 返回列表</button>
      <div class="session-panel__identity" :class="{ 'session-panel__identity--portrait': draft.media?.portrait }">
        <CharacterMediaImage v-if="draft.media?.avatar" class="session-panel__avatar" :media-id="draft.media.avatar.mediaId" :alt="`${draft.name || '角色'}头像`" />
        <span class="session-panel__identity-copy">
        <strong>{{ draft.name || '未命名角色' }}</strong>
        <small>
          {{ panel.classLabel.value || `${draft.targetLevel}级` }}
          · {{ draft.raceId ? '已选种族' : '未选种族' }}{{ draft.alignment ? ` · ${draft.alignment}` : '' }}
        </small>
        </span>
      </div>
      <div class="session-panel__tags" aria-label="已挂载状态">
        <button
          v-for="status in mountedStatuses"
          :key="status.id"
          type="button"
          class="session-panel__tag"
          @click="openStatusDetail(status.id)"
        >
          {{ status.name }}
        </button>
        <button
          v-if="(panel.sessionState.value?.exhaustionLevel ?? 0) > 0"
          type="button"
          class="session-panel__tag session-panel__tag--exhaustion"
          @click="openExhaustionDetail"
        >
          力竭 ×{{ panel.sessionState.value?.exhaustionLevel }}
        </button>
      </div>
    </header>

    <section class="session-panel__base" aria-label="基础信息">
      <p v-if="panel.operationError.value" class="session-panel__base-error" role="alert">{{ panel.operationError.value }}</p>
      <div class="session-panel__hp">
        <h3>生命值</h3>
        <p v-if="embedded">护甲等级（AC） <strong>{{ panel.derived.value.armorClass.value }}</strong></p>
        <div class="session-panel__content">
          <div class="session-panel__hp-row">
            <button type="button" class="session-panel__step" aria-label="减少生命值" @click="panel.changeHp(-hpAmount())">−</button>
            <div class="session-panel__hp-meter">
              <div class="session-panel__hp-fill" :style="{ width: `${(panel.sessionState.value?.currentHp ?? 0) / panel.maxHp.value * 100}%` }" />
              <span>{{ panel.sessionState.value?.currentHp ?? 0 }} / {{ panel.maxHp.value }}</span>
            </div>
            <button type="button" class="session-panel__step" aria-label="增加生命值" @click="panel.changeHp(hpAmount())">＋</button>
            <input v-model="hpInput" type="text" inputmode="numeric" placeholder="数量（空按1）" aria-label="生命值调整数量" />
          </div>
        </div>
        <div class="session-panel__footer" />
      </div>

      <div class="session-panel__gold">
        <h3>金币</h3>
        <div class="session-panel__content">
          <strong>{{ panel.totalGold.value }} GP</strong>
          <div class="session-panel__gold-actions">
            <input v-model="panel.currencyInput.value" type="text" inputmode="numeric" placeholder="输入金币数" aria-label="金币调整数值" />
            <button type="button" @click="panel.applyCurrency('add')">添加</button>
            <button type="button" @click="panel.applyCurrency('decrease')">减少</button>
            <button type="button" @click="panel.applyCurrency('set')">设置</button>
          </div>
        </div>
        <div class="session-panel__footer">
          <p v-if="panel.currencyError.value" class="session-panel__error">{{ panel.currencyError.value }}</p>
          <small>起始金币 {{ draft.currency.gp }} GP，可随冒险增减</small>
        </div>
      </div>

      <div class="session-panel__rest">
        <h3>休息</h3>
        <div class="session-panel__content">
          <div class="session-panel__rest-actions">
            <button type="button" class="session-panel__rest-button" @click="openRestAction('short-rest')">短休息</button>
            <button type="button" class="session-panel__rest-button" @click="openRestAction('long-rest')">长休息</button>
            <button
              v-if="panel.sessionState.value?.lastRestSnapshot"
              type="button"
              class="session-panel__rest-button session-panel__rest-button--undo"
              @click="panel.undoRest()"
            >
              撤回上次休息
            </button>
          </div>
          <div v-if="panel.hitDiceGroups.value.length" class="session-panel__hit-dice">
            <p>
              生命骰共剩余
              <b>{{ panel.hitDice.value?.remaining ?? 0 }}</b> / {{ panel.hitDice.value?.total ?? 0 }} 颗
              <small>短休可花费生命骰恢复生命（骰点＋消耗数×体质调整值）。兼职时按骰面分别记账。</small>
            </p>
            <div v-for="group in panel.hitDiceGroups.value" :key="group.die" class="session-panel__hit-die-group">
              <p>
                生命骰 d{{ group.die }}：剩余
                <b>{{ group.remaining }}</b> / {{ group.total }} 颗
              </p>
              <div class="session-panel__rest-actions">
                <button type="button" class="session-panel__rest-button" :disabled="group.remaining === 0" @click="panel.spendHitDice(1, 'roll', group.die)">掷骰消耗 1 颗 d{{ group.die }}</button>
                <button type="button" class="session-panel__rest-button" :disabled="group.remaining === 0" @click="panel.spendHitDice(1, 'average', group.die)">直接回 1 颗（{{ group.average }}）</button>
              </div>
            </div>
            <div class="session-panel__rest-actions">
              <button
                v-if="panel.hitDiceSnapshotAvailable.value"
                type="button"
                class="session-panel__rest-button session-panel__rest-button--undo"
                @click="panel.undoHitDice()"
              >
                撤回生命骰消耗
              </button>
            </div>
          </div>
        </div>
        <div class="session-panel__footer" />
      </div>
    </section>

    <UiTabs v-model="activeTab" wrap :items="tabs" />
    <UiNotice v-for="issue in equipmentWarnings" :key="issue.id" tone="warning" title="装备提示">
      {{ issue.message }} {{ issue.resolution }}
    </UiNotice>

    <div v-if="activeTab === 'overview'" class="session-panel__tab">
      <section class="session-panel__section">
        <div class="session-panel__stats">
          <StatTile label="护甲等级" :value="panel.derived.value.armorClass.value" :details="panel.derived.value.armorClass.sources.map((item) => `${item.label} ${item.value >= 0 ? '+' : ''}${item.value}${item.detail ? ` · ${item.detail}` : ''}`)" />
          <StatTile label="先攻" :value="panel.derived.value.initiative.value >= 0 ? `+${panel.derived.value.initiative.value}` : `${panel.derived.value.initiative.value}`" :details="['敏捷调整值']" />
          <StatTile label="速度" :value="`${panel.derived.value.speed.value}尺`" :details="panel.derived.value.speed.sources.map((item) => item.detail ?? item.label)" />
          <StatTile label="熟练加值" :value="`+${panel.derived.value.proficiencyBonus.value}`" :details="[`${draft.targetLevel}级角色`]" />
          <StatTile v-for="key in abilityKeys" :key="key" :label="ABILITY_LABELS[key]" :value="panel.derived.value.abilities[key]" :details="[`${panel.derived.value.modifiers[key] >= 0 ? '+' : ''}${panel.derived.value.modifiers[key]}`]" />
        </div>
      </section>
      <section class="session-panel__section">
        <h3>力竭</h3>
        <div class="session-panel__exhaustion">
          <span>当前层数：{{ panel.sessionState.value?.exhaustionLevel ?? 0 }}</span>
          <button type="button" class="session-panel__step" aria-label="减少力竭层数" @click="panel.changeExhaustion(-1)">−</button>
          <button type="button" class="session-panel__step" aria-label="增加力竭层数" @click="panel.changeExhaustion(1)">＋</button>
        </div>
      </section>
      <section class="session-panel__section">
        <h3>资源</h3>
        <div class="session-panel__resource-list">
          <div class="session-panel__heroic-inspiration">
            <span>
              英雄激励
              <small>当前持有 {{ panel.heroicInspirationCount.value }} 份</small>
              <small>消耗 1 份可重投</small>
            </span>
            <button
              type="button"
              class="session-panel__step"
              aria-label="消耗英雄激励"
              :disabled="panel.heroicInspirationCount.value === 0"
              @click="panel.changeHeroicInspiration(-1)"
            >−</button>
            <button type="button" class="session-panel__step" aria-label="获得英雄激励" @click="panel.changeHeroicInspiration(1)">＋</button>
          </div>
          <div v-for="resource in panel.resourceViews.value" :key="resource.id" class="session-panel__resource">
            <span>
              {{ resource.name }}
              <small>剩余 {{ resource.remaining }} / {{ resource.max }} {{ resource.dice ? resource.unit : '次' }}</small>
              <!-- 同名资源合并（MC-E05，R5.3）：多个职业提供同一个计数池时说明来源与上限口径 -->
              <small v-if="resource.sharedSources">由{{ resource.sharedSources.join('、') }}共用同一计数池，上限取较高者</small>
            </span>
            <div class="session-panel__resource-actions">
              <button
                v-if="resource.id === 'tp-cm-cleric-harvest-eternal-wheel' && panel.eternalWheelSlotOptions.value.length"
                type="button"
                class="session-panel__rest-button"
                @click="openEternalWheelRecovery"
              >消耗法术位恢复</button>
              <button
                v-if="resource.id !== 'tp-cm-cleric-harvest-eternal-wheel' && panel.paidRecoveryOptions(resource.id).length"
                type="button"
                class="session-panel__rest-button"
                @click="openPaidRecovery(resource.id)"
              >支付恢复</button>
              <button type="button" class="session-panel__step" :aria-label="`恢复${resource.name}`" @click="panel.changeResource(resource.id, -1)">＋</button>
              <button type="button" class="session-panel__step" :aria-label="`消耗${resource.name}`" @click="panel.changeResource(resource.id, 1)">−</button>
            </div>
          </div>
          <div v-if="panel.harvestPhaseOptions.value.length" class="session-panel__resource">
            <span>
              五谷丰登
              <small>消耗 1 次引导神力，选择丰收阶段增益。</small>
            </span>
            <button type="button" class="session-panel__rest-button" :disabled="!panel.canUseBountifulHarvest.value" @click="openRestAction('bountiful-harvest')">使用五谷丰登</button>
          </div>
          <div v-if="panel.personaWornLimit.value > 0" class="session-panel__resource">
            <span>
              人格面具
              <small>当前佩戴：{{ personaWornNames || '无' }}</small>
              <small>佩戴或切换请在团务中结算附赠动作。</small>
            </span>
            <button type="button" class="session-panel__rest-button" :disabled="!panel.personaWornOptions.value.length" @click="openPersonaWorn">切换人格面具</button>
          </div>
        </div>
      </section>
      <section class="session-panel__section">
        <h3>状态</h3>
        <div class="session-panel__status-grid">
          <button
            v-for="status in DEBUFF_STATUSES"
            :key="status.id"
            type="button"
            class="session-panel__status-card"
            :class="{ 'session-panel__status-card--active': panel.sessionState.value?.debuffs.includes(status.id) }"
            @click="panel.toggleStatus(status.id)"
          >
            {{ status.name }}
          </button>
        </div>
      </section>
    </div>

    <div v-else-if="activeTab === 'features'" class="session-panel__tab">
      <section v-if="subclassToolEntries.length" class="session-panel__section" aria-label="职业工具熟练">
        <h3>职业工具熟练</h3>
        <p v-for="entry in subclassToolEntries" :key="entry.id">{{ entry.name }} · {{ entry.source }}</p>
      </section>
      <section v-if="floralEffects.length || selectedFloralOption" class="session-panel__section" aria-label="花型与感知">
        <h3>花型与感知</h3>
        <ListShell>
          <ExpandableOptionCard v-for="effect in floralEffects" :key="effect.id" :title="effect.name" :description="effect.description" />
          <ExpandableOptionCard v-if="selectedFloralOption" :title="`当前花型 · ${selectedFloralOption.name}`" :description="selectedFloralOption.description" />
        </ListShell>
      </section>
      <section v-if="subclassPassiveEffects.length" class="session-panel__section" aria-label="子职常驻效果">
        <h3>子职常驻效果</h3>
        <ListShell>
          <ExpandableOptionCard v-for="effect in subclassPassiveEffects" :key="effect.id" :title="effect.name" :description="effect.description" />
        </ListShell>
      </section>
      <section class="session-panel__section">
        <h3>豁免</h3>
        <div class="session-panel__stats">
          <StatTile
            v-for="(value, key) in panel.derived.value.savingThrows"
            :key="key"
            :label="abilityLabel(String(key))"
            :value="value.value >= 0 ? `+${value.value}` : `${value.value}`"
            :details="value.sources.map((source) => `${source.label} ${source.value >= 0 ? '+' : ''}${source.value}${source.detail ? ` · ${source.detail}` : ''}`)"
          />
        </div>
      </section>
      <section class="session-panel__section">
        <h3>技能</h3>
        <div class="session-panel__stats">
          <StatTile
            v-for="(value, key) in panel.derived.value.skills"
            :key="key"
            :label="skillLabel(String(key))"
            :value="value.value >= 0 ? `+${value.value}` : `${value.value}`"
            :details="value.sources.map((source) => (source.detail ? `${source.label} ${source.value >= 0 ? '+' : ''}${source.value} · ${source.detail}` : `${source.label} ${source.value >= 0 ? '+' : ''}${source.value}`))"
          />
        </div>
      </section>
      <section class="session-panel__section">
        <h3>职业特性{{ className ? ` · ${className}` : '' }}</h3>
        <ListShell v-if="classFeatures.length">
          <ExpandableOptionCard
            v-for="feature in classFeatures"
            :key="feature.id"
            :title="feature.name"
            :description="`${feature.level}级 · ${feature.englishName}`"
            expanded-label="特性详情"
          >
            <template #suffix>
              <em v-if="feature.requiresChoice" class="session-panel__feature-choice">需选择</em>
            </template>
            <template #expanded>{{ feature.description }}</template>
          </ExpandableOptionCard>
        </ListShell>
        <p v-else class="session-panel__empty">该职业在当前等级暂无已登记特性。</p>
      </section>
      <section class="session-panel__section">
        <h3>子职特性{{ subclassName ? ` · ${subclassName}` : '' }}</h3>
        <ListShell v-if="subclassFeatures.length">
          <ExpandableOptionCard
            v-for="feature in subclassFeatures"
            :key="feature.id"
            :title="feature.name"
            :description="`${feature.level}级 · ${feature.englishName}`"
            expanded-label="特性详情"
          >
            <template #suffix>
              <em v-if="feature.requiresChoice" class="session-panel__feature-choice">需选择</em>
            </template>
            <template #expanded>{{ feature.description }}</template>
          </ExpandableOptionCard>
        </ListShell>
        <p v-else-if="subclassName" class="session-panel__empty">该子职在当前等级暂无已登记特性。</p>
        <p v-else class="session-panel__empty">尚未选择子职，完成时间线步骤后这里会展示子职特性。</p>
      </section>
      <section v-if="raceName" class="session-panel__section">
        <h3>种族特性 · {{ raceName }}</h3>
        <ListShell v-if="raceFeatures.length">
          <ExpandableOptionCard
            v-for="feature in raceFeatures"
            :key="feature.id"
            :title="feature.name"
            :description="`${feature.level}级 · ${feature.englishName}`"
            expanded-label="特性详情"
          >
            <template #expanded>{{ feature.description }}</template>
          </ExpandableOptionCard>
        </ListShell>
        <p v-else class="session-panel__empty">该种族在当前等级暂无已登记特性。</p>
      </section>
      <section v-if="subraceName" class="session-panel__section">
        <h3>种族特性 · {{ subraceName }}</h3>
        <ListShell v-if="subraceFeatures.length">
          <ExpandableOptionCard
            v-for="feature in subraceFeatures"
            :key="feature.id"
            :title="feature.name"
            :description="`${feature.level}级 · ${feature.englishName}`"
            expanded-label="特性详情"
          >
            <template #expanded>{{ feature.description }}</template>
          </ExpandableOptionCard>
        </ListShell>
        <p v-else class="session-panel__empty">该子种族在当前等级暂无已登记特性。</p>
      </section>
      <section v-if="backgroundName" class="session-panel__section">
        <h3>背景特性 · {{ backgroundName }}</h3>
        <p v-if="backgroundTools.length">背景工具熟练 · {{ backgroundTools.join('、') }}</p>
        <ListShell v-if="backgroundFeatures.length">
          <ExpandableOptionCard
            v-for="feature in backgroundFeatures"
            :key="feature.id"
            :title="feature.name"
            :description="`${feature.level}级 · ${feature.englishName}`"
            expanded-label="特性详情"
          >
            <template #expanded>{{ feature.description }}</template>
          </ExpandableOptionCard>
        </ListShell>
        <p v-else class="session-panel__empty">该背景暂无已登记特性。</p>
      </section>
      <section v-if="featAndAsiEntries.length" class="session-panel__section">
        <h3>专长与属性提升 · {{ featAndAsiEntries.length }}</h3>
        <ListShell>
          <ExpandableOptionCard
            v-for="entry in featAndAsiEntries"
            :key="entry.id"
            :title="entry.label"
            :description="[`${entry.level}级`, entry.summary].filter(Boolean).join(' · ')"
            expanded-label="效果"
          >
            <template #suffix>
              <UiBadge v-if="entry.sourceLabel" tone="primary">{{ entry.sourceLabel }}</UiBadge>
            </template>
            <template v-if="entry.detail" #expanded>{{ entry.detail }}</template>
          </ExpandableOptionCard>
        </ListShell>
      </section>
    </div>

    <div v-else-if="activeTab === 'combat'" class="session-panel__tab">
      <section class="session-panel__section">
        <h3>武器与护甲</h3>
        <ListShell v-if="equippedEntries.length">
          <ExpandableOptionCard
            v-for="entry in equippedEntries"
            :key="entry.id"
            :title="equipmentName(entry.itemId)"
            :description="equipmentSummary(entry.itemId)"
            expanded-label="装备详情"
          >
            <template #suffix>
              <em v-if="weaponBonusLabel(entry)" class="session-panel__combat-bonus">{{ weaponBonusLabel(entry) }}</em>
              <span class="session-panel__qty">×{{ entry.quantity }}</span>
            </template>
            <template #expanded>{{ equipmentDescription(entry.itemId) }}</template>
          </ExpandableOptionCard>
        </ListShell>
        <p v-else class="session-panel__empty">尚无已装备物品</p>
      </section>

      <section class="session-panel__section">
        <h3>法术位</h3>
        <div v-if="panel.spellSlots.value.length" class="session-panel__slots">
          <div v-for="slot in panel.spellSlots.value" :key="slot.level" class="session-panel__slot-row">
            <span>{{ slot.pact ? `契约位（${slot.level}环）` : `${slot.level}环` }}：可用 {{ panel.availableSlots.value[slot.level] ?? slot.count }} / {{ slot.count }}</span>
            <button type="button" class="session-panel__step" :aria-label="`使用${slot.level}环法术位`" @click="panel.changeSpellSlot(slot.level, 1)">−</button>
            <button type="button" class="session-panel__step" :aria-label="`恢复${slot.level}环法术位`" @click="panel.changeSpellSlot(slot.level, -1)">＋</button>
          </div>
        </div>
        <p v-else class="session-panel__empty">该角色没有法术位</p>
      </section>

      <section class="session-panel__section">
        <h3>情境规则提示</h3>
        <ul class="session-panel__hints">
          <li>武器精通：仅所选武器类型生效，长休可更换；不自动改写命中或伤害。</li>
          <li>擒抱／推撞：以无甲打击发动，目标进行力量或敏捷豁免；结果按当次结算，不写入长期状态。</li>
          <li>突袭：被突袭方先攻检定具有劣势（2024）；不自动调整先攻或跳过回合。</li>
          <li>施法限制：每回合只能消耗一个法术位施法；免费施放与戏法不受此限。</li>
        </ul>
      </section>
    </div>

    <div v-else-if="activeTab === 'spells'" class="session-panel__tab">
      <p v-if="castNotice" class="session-panel__notice" role="status">{{ castNotice }}</p>
      <!-- 法术攻击加值与法术豁免 DC（与辅助车卡法术页签同口径） -->
      <div class="session-panel__spell-stats">
        <StatTile label="法术攻击" :value="spellAttackLabel" :details="spellAttackDetails" />
        <StatTile label="法术豁免 DC" :value="spellSaveDcValue" :details="spellSaveDcDetails" />
      </div>
      <!-- 每职业施法属性（MC-D02）：兼职时各职业的法术攻击／DC 与最高环级并列展示 -->
      <section v-if="panel.classSpellcastingProfiles.value.length > 1" class="session-panel__section">
        <h3>各职业施法属性</h3>
        <p v-for="profile in panel.classSpellcastingProfiles.value" :key="profile.classId">
          {{ profile.className }}{{ profile.classLevel }} 级 · {{ ABILITY_LABELS[profile.ability] }} · 法术攻击 {{ profile.attackBonus >= 0 ? '+' : '' }}{{ profile.attackBonus }} · 法术豁免 DC {{ profile.saveDc }} · 最高 {{ profile.maxSpellLevel }} 环
          <template v-if="profile.pact"><br>契约魔法：法术位按{{ profile.className }}自身等级单独结算（短休恢复）。</template>
        </p>
      </section>
      <section v-if="speciesSpellcastingProfiles.length" class="session-panel__section">
        <h3>种族施法</h3>
        <p v-for="profile in speciesSpellcastingProfiles" :key="profile.id">
          {{ profile.sourceName }} · {{ ABILITY_LABELS[profile.ability] }} · 法术攻击 {{ profile.attackBonus >= 0 ? '+' : '' }}{{ profile.attackBonus }} · 法术豁免 DC {{ profile.saveDc }}
          <template v-if="profile.materialFreeSpellIds.length"><br>无需材料成分（种族施放）：{{ profile.materialFreeSpellIds.map((id) => repository.getSpell(id)?.name ?? id).join('、') }}</template>
          <template v-if="profile.castingNotes.length"><br>{{ profile.castingNotes.join('；') }}</template>
        </p>
      </section>
      <div v-if="spellcastingConfig?.mode === 'spellbook'" class="session-panel__tab-header">
        <button type="button" class="session-panel__transcribe" aria-label="抄录法术书" @click="openTranscribe()">抄录法术</button>
      </div>
      <section v-if="cantripSpells.length" class="session-panel__section">
        <h3>戏法</h3>
        <ListShell>
          <ExpandableOptionCard
            v-for="spell in cantripSpells"
            :key="spell.id"
            :title="spell.name"
            :description="spell.englishName"
            expanded-label="法术效果"
          >
            <template v-if="spell.description" #expanded>{{ spell.description }}</template>
          </ExpandableOptionCard>
        </ListShell>
      </section>
      <section v-for="group in spellGroups" :key="group.level" class="session-panel__section">
        <h3>{{ group.level }}环 · {{ preparedOrKnownLabel }} {{ group.preparedCount }}<template v-if="group.freeOnlyCount"> · 独立免费施法 {{ group.freeOnlyCount }}</template></h3>
        <div v-if="slotCount(group.level) > 0 && group.spells.some(spell => canCastSpellWithSlots(draft, spell.id))" class="session-panel__slot-row">
          <span>法术位 可用 {{ panel.availableSlots.value[group.level] ?? slotCount(group.level) }} / {{ slotCount(group.level) }}</span>
          <button type="button" class="session-panel__step" :aria-label="`使用${group.level}环法术位`" @click="panel.changeSpellSlot(group.level, 1)">−</button>
          <button type="button" class="session-panel__step" :aria-label="`恢复${group.level}环法术位`" @click="panel.changeSpellSlot(group.level, -1)">＋</button>
        </div>
        <ListShell>
          <ExpandableOptionCard
            v-for="spell in group.spells"
            :key="spell.id"
            :title="spell.name"
            :description="sessionSpellLabel(spell)"
            expanded-label="法术效果"
          >
            <template #suffix>
              <button
                type="button"
                class="session-panel__adjust"
                :disabled="!castableLevels(spell).length && !freeCastsForSpell(spell).length && !atWillCastsForSpell(spell).length"
                @click="openCastModal(spell)"
              >
                施法
              </button>
            </template>
            <template v-if="spell.description" #expanded>{{ spell.description }}</template>
          </ExpandableOptionCard>
        </ListShell>
      </section>
      <section v-if="panel.unpreparedFromBook.value.length" class="session-panel__section">
        <h3>未准备法术 · {{ panel.unpreparedFromBook.value.length }}（法术书中未准备）</h3>
        <ListShell>
          <div v-for="group in panel.unpreparedFromBookGroups.value" :key="group.level" class="session-panel__level">
            <h4>{{ group.level }}环 · {{ group.spells.length }} 个未准备</h4>
            <ExpandableOptionCard
              v-for="spell in group.spells"
              :key="spell.id"
              :title="spell.name"
              :description="formatSpellLabel(spell)"
              expanded-label="法术效果"
            >
              <template #suffix>
                <button
                  type="button"
                  class="session-panel__adjust"
                    :disabled="!panel.canPrepareSpell(spell.id)"
                    @click="panel.togglePrepareSpell(spell.id)"
                  >
                    {{ panel.canPrepareSpell(spell.id) ? '准备' : '已满' }}
                </button>
              </template>
              <template v-if="spell.description" #expanded>{{ spell.description }}</template>
            </ExpandableOptionCard>
          </div>
        </ListShell>
      </section>
      <p v-if="!cantripSpells.length && !spellGroups.length" class="session-panel__empty">暂无已准备法术</p>
    </div>

    <div v-else-if="activeTab === 'items'" class="session-panel__tab">
      <section class="session-panel__section">
        <h3>已装备</h3>
        <ListShell v-if="equippedEntries.length">
          <ExpandableOptionCard
            v-for="entry in equippedEntries"
            :key="entry.id"
            :title="equipmentName(entry.itemId)"
            :description="equipmentSummary(entry.itemId)"
            expanded-label="装备详情"
          >
            <template #suffix>
              <span class="session-panel__qty">×{{ entry.equippedQuantity }}</span>
              <UiBadge v-if="entry.sourceKind !== 'adventure'">{{ inventorySourceLabel(entry) }}</UiBadge>
              <UiBadge v-if="isFromClosedSource(entry.itemId)" tone="warning">来源已关闭</UiBadge>
              <InventoryEquipmentToggle :entry="entry" :equipment="repository.getEquipment(entry.itemId)" @toggle="toggleEquipment" />
              <button v-if="entry.sourceKind === 'adventure'" type="button" class="session-panel__adjust" @click="openAdjustItem(entry)">调整</button>
            </template>
            <template #expanded>{{ equipmentDescription(entry.itemId) }}</template>
          </ExpandableOptionCard>
        </ListShell>
        <p v-else class="session-panel__empty">尚无已装备物品</p>
      </section>

      <section class="session-panel__section">
        <h3>物品栏</h3>
        <ListShell v-if="carriedEntries.length">
          <ExpandableOptionCard
            v-for="entry in carriedEntries"
            :key="entry.id"
            :title="equipmentName(entry.itemId)"
            :description="equipmentSummary(entry.itemId)"
            expanded-label="装备详情"
          >
            <template #suffix>
              <span class="session-panel__qty">×{{ entry.quantity }}</span>
              <UiBadge v-if="entry.sourceKind !== 'adventure'">{{ inventorySourceLabel(entry) }}</UiBadge>
              <UiBadge v-if="isFromClosedSource(entry.itemId)" tone="warning">来源已关闭</UiBadge>
              <InventoryEquipmentToggle :entry="entry" :equipment="repository.getEquipment(entry.itemId)" @toggle="toggleEquipment" />
              <button v-if="entry.sourceKind === 'adventure'" type="button" class="session-panel__adjust" @click="openAdjustItem(entry)">调整</button>
            </template>
            <template #expanded>{{ equipmentDescription(entry.itemId) }}</template>
          </ExpandableOptionCard>
        </ListShell>
        <p v-else class="session-panel__empty">物品栏为空</p>
        <button type="button" class="session-panel__add-item" @click="showAddItemModal = true">添加物品</button>
      </section>
    </div>

    <UiModal :open="Boolean(detailStatus)" :title="detailStatus?.name ?? ''" @close="detailStatus = undefined">
      <p v-if="detailStatus">{{ detailStatus.description }}</p>
    </UiModal>

    <UiModal :open="Boolean(castSpell)" :title="castSpell ? `施放 ${castSpell.name}` : ''" @close="castSpell = undefined">
      <p v-for="method in castSpell ? getSpeciesCastingMethods(draft, castSpell.id) : []" :key="method.sourceId">{{ method.sourceName }}：{{ method.note }}</p>
      <template v-for="method in castSpell ? atWillCastsForSpell(castSpell) : []" :key="method.sourceId">
        <p v-if="method.sourceId === facelessMaskId">{{ method.sourceName }}：{{ method.note }}</p>
        <button type="button" @click="confirmAtWill(method.sourceName, method.note)">不耗法术位施放（{{ method.sourceName }}）</button>
      </template>
      <p class="session-panel__cast-hint">选择消耗的法术位（支持升环施法）：</p>
      <div class="session-panel__cast-levels">
        <button
          v-for="level in castSpell && canCastSpellWithNonSpeciesSlots(draft, castSpell.id) ? castableLevels(castSpell) : []"
          :key="level"
          type="button"
          class="session-panel__cast-level"
          @click="confirmCast(level)"
        >
          消耗 {{ level }} 环法术位
        </button>
        <p v-if="castSpell && !castableLevels(castSpell).length && !freeCastsForSpell(castSpell).length && !atWillCastsForSpell(castSpell).length" class="session-panel__empty">没有可用的施法资源。</p>
      </div>
      <template v-for="method in castSpell ? speciesSlotCastsForSpell(castSpell) : []" :key="method.sourceId">
        <div class="session-panel__cast-levels">
          <button v-for="level in castSpell ? castableLevels(castSpell) : []" :key="level" type="button" class="session-panel__cast-level" @click="confirmSpeciesSlotCast(level, method.sourceName, method.note)">{{ method.sourceName }}：消耗 {{ level }} 环法术位</button>
        </div>
      </template>
      <template v-if="castSpell && freeCastsForSpell(castSpell).length">
        <p class="session-panel__cast-hint">也可以免费施放：</p>
        <div class="session-panel__cast-levels">
          <button
            v-for="free in freeCastsForSpell(castSpell)"
            :key="free.id"
            type="button"
            class="session-panel__cast-level"
            @click="consumeFreeCast(free)"
          >
            {{ free.name }}：免费施放{{ free.castingLevel ? `（${free.castingLevel}环）` : '' }}（剩余 {{ free.remaining }} 次）
          </button>
        </div>
      </template>
    </UiModal>

    <UiModal :open="Boolean(restAction)" :title="confirmTitle" @close="restAction = undefined">
      <template v-if="restAction === 'long-rest'">
        <p v-if="panel.bloodDepleted.value">鲜血点已耗尽，本次长休只能获得短休收益。血饲恢复鲜血点后才可正常长休。</p>
        <p v-else>将恢复生命值与法术位，按规则结算状态与力竭。此操作可撤回。</p>
      </template>
      <p v-else-if="restAction === 'bountiful-harvest'">消耗 1 次引导神力，授予目标所选丰收阶段的增益并切换阶段。目标的实际增益请在团务中结算。</p>
      <fieldset v-if="phaseSelectionRequired" class="session-panel__harvest-phases">
        <legend>选择丰收阶段</legend>
        <label v-for="option in panel.harvestPhaseOptions.value" :key="option.id">
          <input v-model="chosenPhase" type="radio" name="harvest-phase" :value="option.id" />
          {{ option.name }}
        </label>
        <p v-if="!panel.harvestPhaseOptions.value.length">当前角色已无法选择丰收阶段，请取消后重试。</p>
      </fieldset>
      <fieldset v-if="restAction === 'long-rest' && (personaSwapAvailable || personaSwapOldId)" class="session-panel__harvest-phases">
        <legend>长休替换人格面具</legend>
        <label>
          替换已有面具
          <select v-model="personaSwapOldId" @change="personaSwapNewId = ''">
            <option value="">不替换</option>
            <option v-for="option in panel.personaOwnedOptions.value" :key="option.id" :value="option.id" :disabled="!personaSwapAvailable">{{ option.name }}</option>
          </select>
        </label>
        <label v-if="personaSwapOldId">
          获得新面具
          <select v-model="personaSwapNewId" :disabled="!personaSwapAvailable">
            <option value="">请选择</option>
            <option v-for="option in panel.personaReplacementOptions.value" :key="option.id" :value="option.id">{{ option.name }}</option>
          </select>
        </label>
        <p v-if="personaSwapOldId && !personaSwapAvailable">当前无法替换面具，可以选择不替换，或取消后重试。</p>
      </fieldset>
      <p v-if="panel.operationError.value" class="session-panel__base-error" role="alert">{{ panel.operationError.value }}</p>
      <div class="session-panel__modal-actions">
        <button type="button" @click="restAction = undefined">取消</button>
        <button
          type="button"
          class="session-panel__modal-confirm"
          :disabled="(phaseSelectionRequired && !validChosenPhase) || (restAction === 'bountiful-harvest' && !panel.canUseBountifulHarvest.value) || (restAction === 'long-rest' && !validPersonaSwap)"
          @click="confirmRestAction"
        >{{ restAction === 'bountiful-harvest' ? '确认使用' : '确认休息' }}</button>
      </div>
    </UiModal>

    <UiModal :open="showEternalWheelRecovery" title="恢复永恒之轮" @close="showEternalWheelRecovery = false">
      <p>消耗一枚七环或更高环阶的法术位，恢复永恒之轮的一次使用机会。</p>
      <fieldset class="session-panel__harvest-phases">
        <legend>选择消耗的法术位</legend>
        <label v-for="level in panel.eternalWheelSlotOptions.value" :key="level">
          <input v-model="chosenEternalWheelSlot" type="radio" name="eternal-wheel-slot" :value="level" />
          {{ level }}环法术位（剩余 {{ panel.availableSlots.value[level] ?? 0 }}）
        </label>
        <p v-if="!panel.eternalWheelSlotOptions.value.length">当前没有可用于恢复永恒之轮的法术位，请取消后重试。</p>
      </fieldset>
      <p v-if="panel.operationError.value" class="session-panel__base-error" role="alert">{{ panel.operationError.value }}</p>
      <div class="session-panel__modal-actions">
        <button type="button" @click="showEternalWheelRecovery = false">取消</button>
        <button
          type="button"
          class="session-panel__modal-confirm"
          :disabled="chosenEternalWheelSlot === undefined || !panel.eternalWheelSlotOptions.value.includes(chosenEternalWheelSlot)"
          @click="confirmEternalWheelRecovery"
        >确认恢复</button>
      </div>
    </UiModal>

    <UiModal :open="Boolean(paidRecoveryResourceId)" :title="paidRecoveryResource ? `恢复${paidRecoveryResource.name}` : '支付恢复'" @close="paidRecoveryResourceId = undefined">
      <p>支付所选费用，恢复一次使用机会。</p>
      <fieldset class="session-panel__harvest-phases">
        <legend>选择恢复费用</legend>
        <label v-for="option in currentPaidRecoveryOptions" :key="option.id">
          <input v-model="chosenPaidRecoveryOptionId" type="radio" name="paid-recovery-option" :value="option.id" />
          {{ option.label }}
        </label>
        <p v-if="!currentPaidRecoveryOptions.length">当前没有可支付的恢复费用，请取消后重试。</p>
      </fieldset>
      <p v-if="panel.operationError.value" class="session-panel__base-error" role="alert">{{ panel.operationError.value }}</p>
      <div class="session-panel__modal-actions">
        <button type="button" @click="paidRecoveryResourceId = undefined">取消</button>
        <button type="button" class="session-panel__modal-confirm" :disabled="!validPaidRecoveryChoice" @click="confirmPaidRecovery">确认恢复</button>
      </div>
    </UiModal>

    <UiModal :open="showPersonaWorn" title="佩戴人格面具" @close="showPersonaWorn = false">
      <p>可同时佩戴 {{ panel.personaWornLimit.value }} 副面具，取消勾选即摘下。请在团务中结算附赠动作。</p>
      <fieldset class="session-panel__harvest-phases">
        <legend>选择已拥有的面具</legend>
        <label v-for="option in panel.personaWornOptions.value" :key="option.id">
          <input
            v-model="chosenPersonaWornIds"
            type="checkbox"
            :value="option.id"
            :disabled="!chosenPersonaWornIds.includes(option.id) && chosenPersonaWornIds.length >= panel.personaWornLimit.value"
          />
          {{ option.name }}
        </label>
        <p v-if="!panel.personaWornOptions.value.length">当前没有可佩戴的人格面具，请取消后重试。</p>
      </fieldset>
      <p v-if="panel.operationError.value" class="session-panel__base-error" role="alert">{{ panel.operationError.value }}</p>
      <div class="session-panel__modal-actions">
        <button type="button" @click="showPersonaWorn = false">取消</button>
        <button type="button" class="session-panel__modal-confirm" :disabled="!validPersonaWornChoice" @click="confirmPersonaWorn">确认佩戴</button>
      </div>
    </UiModal>

    <SpellbookTranscriptionModal
      :open="showTranscribeModal"
      :draft="draft"
      :preselect-spell-id="transcribePreselectId"
      @close="showTranscribeModal = false"
    />
    <AddItemModal :draft="draft" :open="showAddItemModal" :enabled-source-ids="draft.enabledSourceIds" :ruleset="draft.ruleset" @close="showAddItemModal = false" @add="handleAddItem" />
    <AdjustItemModal
      v-if="adjustEntry"
      :open="showAdjustItemModal"
      :item-name="equipmentName(adjustEntry.itemId)"
      :quantity="adjustEntry.quantity"
      :equipped-quantity="adjustEntry.equippedQuantity"
      @close="showAdjustItemModal = false"
      @adjust="handleAdjustItem"
    />
  </div>
</template>

<style scoped lang="scss">
.session-panel {
  &__header {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 1rem;
    border-bottom: 1px solid var(--color-border);
    overflow: hidden;
  }

  &__back {
    position: relative;
    z-index: 2;
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    margin-left: -0.5rem;
    padding: 0.5rem;
    border: 0;
    border-radius: var(--radius-sm);
    color: var(--color-primary);
    background: transparent;
    font-size: 0.8rem;
    font-weight: 700;
    cursor: pointer;

    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
  }

  &__identity {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 0.25rem;

    &--portrait { max-width: 72%; }

    small {
      color: var(--color-text-muted);
    }
  }

  &__identity-copy { display: grid; gap: 0.25rem; }
  &__avatar { width: 4rem; height: 4rem; flex: none; margin-right: 0.55rem; border: 2px solid var(--color-surface); border-radius: 50%; object-fit: cover; }
  &__portrait { position: absolute; z-index: 1; inset: 0 0 0 auto; width: 48%; height: 100%; object-fit: cover; mask-image: linear-gradient(to right, transparent, #000 42%); opacity: 0.88; }

  &__tags {
    position: relative;
    z-index: 2;
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }

  &__tag {
    min-height: 2rem;
    padding: 0.25rem 0.6rem;
    border: 1px solid var(--color-border);
    border-radius: 999px;
    background: var(--color-surface);
    color: var(--color-danger, #c0392b);
    font-size: 0.75rem;
    font-weight: 700;

    &--exhaustion {
      color: var(--color-primary);
    }
  }

  &__base {
    display: grid;
    grid-template-columns: 1fr;
    gap: 0.9rem;
    padding: 1rem;
    border-bottom: 1px solid var(--color-border);

    @media (min-width: 48rem) {
      grid-template-columns: repeat(3, 1fr);

      // 三块卡片式（与角色卡页 character-sheet__panel 观感一致）
      .session-panel__hp,
      .session-panel__gold,
      .session-panel__rest {
        padding: 0.75rem 1rem;
        border: 1px solid var(--color-border);
        border-radius: var(--radius-lg);
        background: var(--color-surface);
      }
    }

    h3 {
      margin: 0 0 0.4rem;
      font-size: 0.85rem;
    }
  }

  &__base-error {
    grid-column: 1 / -1;
    margin: 0;
    color: var(--color-danger, #c0392b);
    font-size: 0.8rem;
    font-weight: 700;
  }

  &__hp,
  &__gold,
  &__rest {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  &__content {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  &__footer {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;

    // 宽屏占位：预留错误提示行 + 说明行高度，避免错误出现/消失引起三列高度跳动
    @media (min-width: 48rem) {
      min-height: 1.3rem;
      justify-content: flex-end;
    }

    small {
      color: var(--color-text-muted);
      font-size: 0.72rem;
    }
  }

  &__hp-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;

    input {
      width: 5rem;
      min-height: 2.75rem;
      padding: 0 0.5rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
    }
  }

  &__hp-meter {
    position: relative;
    flex: 1;
    min-height: 2.75rem;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    overflow: hidden;

    span {
      position: relative;
      z-index: 1;
      font-weight: 700;
    }
  }

  &__hp-fill {
    position: absolute;
    inset: 0 auto 0 0;
    background: color-mix(in srgb, var(--color-primary) 25%, transparent);
    transition: width 0.2s ease;
  }

  &__step {
    min-height: 2.75rem;
    min-width: 2.75rem;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    color: var(--color-primary);
    font-size: 1.1rem;
    font-weight: 700;

    &:disabled {
      opacity: 0.5;
      cursor: default;
    }
  }

  &__gold-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;

    input {
      flex: 1 1 8rem;
      min-height: 2.75rem;
      padding: 0 0.7rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
    }

    button {
      min-height: 2.75rem;
      min-width: 4rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      color: var(--color-primary);
      font-size: 0.75rem;
      font-weight: 700;
    }
  }

  &__error {
    margin: 0.25rem 0 0;
    color: var(--color-danger, #c0392b);
    font-size: 0.72rem;
  }

  &__rest-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }

  /* 生命骰按骰面分组（MC-E05）：每组各自一行剩余数与消耗按钮。 */
  &__hit-dice {
    display: grid;
    gap: 0.5rem;
    margin-top: 0.6rem;

    > p { margin: 0; }

    small { display: block; color: var(--color-text-muted); font-size: 0.7rem; }
  }

  &__hit-die-group {
    display: grid;
    gap: 0.4rem;
    padding: 0.5rem 0.6rem;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);

    p { margin: 0; font-size: 0.78rem; }
  }

  &__rest-button {
    min-height: 2.75rem;
    padding: 0 1rem;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    color: var(--color-primary);
    font-weight: 700;

    &--undo {
      color: var(--color-danger, #c0392b);
    }
  }

  &__tab {
    padding: 1rem;
  }

  &__tab-header {
    display: flex;
    justify-content: flex-end;
    margin-bottom: 0.6rem;
  }

  &__transcribe {
    min-height: 2.75rem;
    padding: 0 1rem;
    border: 1px solid var(--color-primary);
    border-radius: var(--radius-md);
    color: var(--color-surface);
    background: var(--color-primary);
    font-size: 0.78rem;
    font-weight: 700;
  }

  &__stats {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
    gap: 0.5rem;
  }

  // 法术攻击／法术豁免 DC：与角色卡法术页签相同两列数值卡
  &__spell-stats {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
    margin-bottom: 1rem;
  }

  &__section {
    margin-bottom: 1rem;

    h3 {
      margin: 0 0 0.5rem;
      font-size: 0.9rem;
    }
  }

  // 环级分组（U01）：与角色卡法术页签同口径，环级升序 + 同环规则表顺序。
  &__level {
    display: grid;
    gap: 0.6rem;

    & + & { margin-top: 0.7rem; }

    h4 {
      margin: 0.15rem 0 0;
      color: var(--color-text-muted);
      font-size: 0.78rem;
    }
  }

  &__qty {
    color: var(--color-text-muted);
    font-size: 0.8rem;
    font-weight: 700;
  }

  &__combat-bonus {
    color: var(--color-primary);
    font-style: normal;
    font-size: 0.75rem;
    font-weight: 700;
  }

  &__notice {
    margin: 0 0 0.5rem;
    color: var(--color-primary);
    font-size: 0.8rem;
    font-weight: 700;
  }

  &__cast-hint {
    margin: 0 0 0.5rem;
    color: var(--color-text-muted);
    font-size: 0.8rem;
  }

  &__cast-levels {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  &__cast-level {
    min-height: 2.75rem;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    color: var(--color-primary);
    font-weight: 700;
  }

  &__adjust {
    align-self: center;
    min-height: 2.75rem;
    padding: 0 0.75rem;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    color: var(--color-primary);
    font-size: 0.75rem;
    font-weight: 700;

    &:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
  }

  &__add-item {
    width: 100%;
    min-height: 2.75rem;
    margin-top: 0.5rem;
    border: 1px dashed var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    color: var(--color-primary);
    font-weight: 700;
  }

  &__empty {
    margin: 0;
    color: var(--color-text-muted);
    font-size: 0.8rem;
  }

  &__hints {
    margin: 0;
    padding-left: 1.1rem;
    display: grid;
    gap: 0.25rem;
    color: var(--color-text-muted);
    font-size: 0.82rem;
    line-height: 1.45;
  }

  &__feature-choice {
    color: var(--color-primary);
    font-style: normal;
    font-size: 0.75rem;
    font-weight: 700;
  }

  &__slot-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.3rem 0;

    span {
      flex: 1;
    }
  }

  &__exhaustion {
    display: flex;
    align-items: center;
    gap: 0.5rem;

    span {
      flex: 1;
      font-weight: 700;
    }
  }

  &__heroic-inspiration {
    display: grid;
    grid-template-columns: 1fr auto auto;
    align-items: center;
    gap: 0.5rem;

    small {
      display: block;
      color: var(--color-text-muted);
    }
  }

  &__status-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(4.5rem, 1fr));
    gap: 0.5rem;
  }

  &__status-card {
    min-height: 2.75rem;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    color: var(--color-text);
    font-size: 0.8rem;
    font-weight: 700;

    &--active {
      border-color: var(--color-danger, #c0392b);
      color: var(--color-danger, #c0392b);
      background: color-mix(in srgb, var(--color-danger, #c0392b) 10%, var(--color-surface));
    }
  }

  &__harvest-phases {
    display: grid;
    gap: 0.25rem;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    padding: 0.75rem;

    label {
      display: flex;
      align-items: center;
      min-height: 2.75rem;
      gap: 0.5rem;
      cursor: pointer;
    }
  }

  &__modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
    margin-top: 1rem;

    button {
      min-height: 2.75rem;
      padding: 0 1rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      color: var(--color-text);
      font-weight: 700;

      &:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
    }

    .session-panel__modal-confirm {
      color: var(--color-primary);
    }
  }
}
</style>
