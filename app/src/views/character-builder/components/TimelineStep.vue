<script setup lang="ts">
import { listCharacterFeatures } from '@/rules/multiclass-features'
import { computed, ref, watch } from 'vue'

import ListShell from '@/components/ui/ListShell.vue'
import OptionCard from '@/components/ui/OptionCard.vue'
import ExpandableOptionCard from '@/components/ui/ExpandableOptionCard.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import FeatChoicePanel from '@/views/character-builder/components/FeatChoicePanel.vue'
import { useRulesRepository } from '@/hooks/useRulesRepository'
import { getClassEntries } from '@/rules/multiclass'
import { abilityModifier, deriveAbilities } from '@/rules/derive'
import { formatFeatBonusOption, getCheckpointSelectionBounds } from '@/rules/feats'
import { formatResourceText } from '@/rules/resources'
import { buildTimelineForDraft } from '@/rules/timeline'
import { getOptionPrerequisiteFailures, getRequiredSpellAutoAddPlan } from '@/rules/option-prerequisites'
import { getValidSpeciesChoice } from '@/rules/origins'
import { getCheckpointCandidates, isSpellbookReservationCheckpoint } from '@/rules/spellcasting'
import type { CharacterDraft, ChoiceSelection } from '@/types/character'
import type { ChoiceCheckpoint, ClassResource, RuleOption, SpellRule, SubclassFeature, SubclassRule } from '@/types/rules'
import { formatSpellLabel } from '@/utils/format-spell-label'

const props = defineProps<{
  classId: string
  targetLevel: number
  subraceId?: string
  backgroundSkillIds: readonly string[]
  selections: readonly ChoiceSelection[]
  draft: CharacterDraft
}>()
const emit = defineEmits<{ select: [checkpointId: string, optionIds: readonly string[]] }>()
const expandedCheckpointId = ref<string>()

/** 当前草稿规则版本的仓库：职业、子职、专长与装备名称一律由它解析。 */
const rulesRepository = useRulesRepository(() => props.draft.ruleset)

/** 时间线（MC-E04）：由草稿统一入口构建，自动带上兼职职业集合、各职业子职与来源开关。 */
const checkpoints = computed(() => buildTimelineForDraft(props.draft))

/**
 * 检查点徽章显示「N级」（需求 D22）：圆形徽章只有 2.25rem，塞不下「职业 + 等级」。
 * 归属职业改为标题右侧的 tag；等级取归属职业等级，无归属职业时取角色等级。
 * 「级」字保留（用户修订：纯数字缺少单位、不够直观），1—20 级在圆内都不会溢出。
 */
function checkpointLevelNumber(checkpoint: ChoiceCheckpoint): number {
  return checkpoint.classId ? (checkpoint.classLevel ?? checkpoint.level) : checkpoint.level
}

/** 徽章文本：「N级」。 */
function checkpointBadgeText(checkpoint: ChoiceCheckpoint): string {
  return `${checkpointLevelNumber(checkpoint)}级`
}

/** 归属职业名（无归属职业时为空串）：用于标题右侧 tag。 */
function checkpointClassName(checkpoint: ChoiceCheckpoint): string {
  if (!checkpoint.classId) return ''
  return rulesRepository.value.getClass(checkpoint.classId)?.name ?? checkpoint.classId
}

/** 徽章与 tag 的合成语义（读屏与悬停提示），避免只读出一个数字。 */
function checkpointLevelLabel(checkpoint: ChoiceCheckpoint): string {
  const name = checkpointClassName(checkpoint)
  const level = checkpointLevelNumber(checkpoint)
  return name ? `${name} 第 ${level} 级` : `第 ${level} 级`
}

/** 当前已熟练的技能与盗贼工具：职业技能选择 + 背景技能。与 validate.ts 的专精校验口径一致。 */
const proficientSkillIds = computed(() => {
  const classSkillIds = checkpoints.value
    .filter((checkpoint) => checkpoint.kind === 'skills')
    .flatMap((checkpoint) => selectedIds(checkpoint.id))
  return new Set([...classSkillIds, ...props.backgroundSkillIds, 'tool-thieves-tools'])
})

const selectedSubclassId = computed(() => {
  const subclassCheckpoint = checkpoints.value.find((checkpoint) => checkpoint.kind === 'subclass')
  return subclassCheckpoint ? selectedIds(subclassCheckpoint.id)[0] : undefined
})
const subclassFeatures = computed(() => selectedSubclassId.value ? rulesRepository.value.getSubclass(selectedSubclassId.value)?.features ?? [] : [])
/** 职业基础特性（只读展示）：只列自动获得项，需玩家选择的特性已在对应检查点提供选择入口。 */
/** 职业基础特性（只读展示）：兼职时列出**全部职业**的自动获得项，并标注归属职业。 */
const classFeatures = computed(() => getClassEntries(props.draft).flatMap((entry) => {
  const classRule = rulesRepository.value.getClass(entry.classId)
  if (!classRule) return []
  return listCharacterFeatures(props.draft).filter(f => 'classId' in f && f.classId === classRule.id)
    .filter((feature) => !feature.requiresChoice && feature.level <= entry.level)
    .map((feature) => ({ feature, className: classRule.name, classLevel: entry.level, classId: entry.classId }))
}))
const firstClassCheckpointId = computed(() => checkpoints.value.find((checkpoint) => checkpoint.kind !== 'subclass-feature')?.id)
const featureByCheckpointId = computed(() => {
  const map = new Map<string, SubclassFeature>()
  for (const checkpoint of checkpoints.value) {
    if (checkpoint.kind !== 'subclass-feature') continue
    const feature = subclassFeatures.value.find((item) => `subclass-feature-${item.id}` === checkpoint.id)
    if (feature) map.set(checkpoint.id, feature)
  }
  return map
})
function featureOptionLabel(checkpointId: string, optionId: string): string | undefined {
  return featureByCheckpointId.value.get(checkpointId)?.optionLabels?.[optionId]
}

/** 子职候选展开区的「特性」行：让展开区提供折叠摘要之外的信息（逐级特性名）。 */
function subclassFeatureText(subclass: SubclassRule | undefined): string {
  if (!subclass?.features.length) return ''
  return subclass.features.map((feature) => `${feature.level} 级 ${feature.name}`).join('、')
}

/** 候选卡摘要：优先规则仓库条目描述，其次子职摘要，最后回退特性级标签（无则空串走组件占位提示）。 */
function optionSummary(checkpoint: ChoiceCheckpoint, optionId: string): string {
  return candidateRule(optionId)?.description
    ?? (checkpoint.kind === 'subclass' ? rulesRepository.value.getSubclass(optionId)?.summary : undefined)
    ?? featureOptionLabel(checkpoint.id, optionId)
    ?? ''
}

function selectedIds(checkpointId: string): readonly string[] {
  return props.selections.find((item) => item.checkpointId === checkpointId && !item.invalidatedAt)?.optionIds
    ?? getValidSpeciesChoice(props.draft, rulesRepository.value, checkpointId) ?? []
}

function isComplete(checkpointId: string, minSelections: number): boolean {
  return selectedIds(checkpointId).length >= minSelections
}

const currentCheckpointId = computed(() => (
  expandedCheckpointId.value
  ?? checkpoints.value.find((checkpoint) => !isComplete(checkpoint.id, checkpoint.minSelections))?.id
  ?? checkpoints.value[checkpoints.value.length - 1]?.id
))

function toggleCheckpoint(checkpointId: string): void {
  expandedCheckpointId.value = currentCheckpointId.value === checkpointId ? undefined : checkpointId
}

function isUniqueOptionUsedElsewhere(checkpointId: string, optionId: string): boolean {
  const checkpoint = checkpoints.value.find((item) => item.id === checkpointId)
  const group = checkpoint?.uniqueGroup
  if (!group) return false
  return checkpoints.value
    .filter((item) => item.id !== checkpointId && item.uniqueGroup === group)
    .some((item) => selectedIds(item.id).includes(optionId))
}

function isBackgroundSkill(checkpointId: string, optionId: string): boolean {
  return checkpoints.value.find((item) => item.id === checkpointId)?.kind === 'skills'
    && props.backgroundSkillIds.includes(optionId)
}

/** 专精只能选择已熟练的技能（职业或背景），未熟练技能应锁定并提示。 */
function isExpertiseLocked(checkpointId: string, optionId: string): boolean {
  const checkpoint = checkpoints.value.find((item) => item.id === checkpointId)
  if (checkpoint?.kind !== 'expertise') return false
  return !proficientSkillIds.value.has(optionId)
}

/** 静态选项卡片的标题（兼容专长属性提升与子职特性选项标签回退）。 */
function optionTitle(checkpointId: string, optionId: string): string {
  return candidateRule(optionId)?.name
    ?? rulesRepository.value.getSubclass(optionId)?.name
    ?? formatFeatBonusOption(rulesRepository.value, optionId)
    ?? featureOptionLabel(checkpointId, optionId)
    ?? optionId
}

type OptionCardState = 'default' | 'selected' | 'locked' | 'incompatible'

/** 候选条目解析：专长优先。扩展书专长只登记在 `feats` 中，`options` 仅并入了核心专长（H2 修复原始 ID 展示）。 */
function candidateRule(optionId: string): RuleOption | undefined {
  return rulesRepository.value.getFeat(optionId) ?? rulesRepository.value.getOption(optionId) ?? rulesRepository.value.getSpell(optionId) ?? rulesRepository.value.getEquipment(optionId)
}

/** 候选状态：内置子职同时登记在 options，自定义子职只在 subclasses，需要单独回退。 */
function optionStatus(optionId: string) {
  return candidateRule(optionId)?.status ?? rulesRepository.value.getSubclass(optionId)?.status
}

/** 专长候选的完整效果（`detail`）：候选卡摘要只放一行，展开区补足完整效果。 */
function candidateFeatDetail(optionId: string): string | undefined {
  return rulesRepository.value.getFeat(optionId)?.detail
}

/**
 * 选项先决失败项（等级／依赖选项／依赖法术）。
 * 与 `validate` 最终校验共用 `rules/option-prerequisites`，候选卡与最终检查不会给出两套结论。
 */
function optionPrerequisiteFailures(checkpointId: string, optionId: string) {
  const option = rulesRepository.value.getOption(optionId) ?? rulesRepository.value.getFeat(optionId)
  if (!option) return []
  const checkpoint = checkpoints.value.find((item) => item.id === checkpointId)
  return getOptionPrerequisiteFailures(option, {
    draft: props.draft,
    repository: rulesRepository.value,
    classId: checkpoint?.classId,
  })
}

function optionState(checkpointId: string, optionId: string): OptionCardState {
  if (selectedIds(checkpointId).includes(optionId)) return 'selected'
  if (
    isUniqueOptionUsedElsewhere(checkpointId, optionId)
    || isBackgroundSkill(checkpointId, optionId)
    || isExpertiseLocked(checkpointId, optionId)
  ) return 'locked'
  // 仅缺必需法术时保持可点击：点击后由页面自动补选戏法，或引导到法术步骤调整。
  const failures = optionPrerequisiteFailures(checkpointId, optionId)
  if (failures.some((failure) => failure.kind !== 'required-spell')) return 'locked'
  return optionStatus(optionId) === 'index-only' ? 'incompatible' : 'default'
}

/** 仅缺必需法术的候选：保留可点击并给出补选/跳转提示，而不是当成硬锁定。 */
function isOnlyMissingRequiredSpell(checkpointId: string, optionId: string): boolean {
  const failures = optionPrerequisiteFailures(checkpointId, optionId)
  return failures.length > 0 && failures.every((failure) => failure.kind === 'required-spell')
}

function optionReasonTone(checkpointId: string, optionId: string): 'error' | 'hint' {
  if (selectedIds(checkpointId).includes(optionId)) return 'error'
  return isOnlyMissingRequiredSpell(checkpointId, optionId) ? 'hint' : 'error'
}

/** 缺失法术先决时的候选提示：能自动补选就说明会携带什么，名额不足则说明去法术步骤调整。 */
function missingRequiredSpellHint(checkpointId: string, optionId: string): string {
  const option = rulesRepository.value.getOption(optionId) ?? rulesRepository.value.getFeat(optionId)
  if (!option) return ''
  const checkpoint = checkpoints.value.find((item) => item.id === checkpointId)
  const plan = getRequiredSpellAutoAddPlan(option, {
    draft: props.draft,
    repository: rulesRepository.value,
    classId: checkpoint?.classId,
  })
  const names = (ids: readonly string[]) => ids
    .map((id) => rulesRepository.value.getSpell(id)?.name ?? id)
    .join('、')
  if (plan.blockedSpellIds.length === 0) {
    return `点击后将自动习得戏法${names(plan.autoAddSpellIds)}`
  }
  const blockedNames = names(plan.blockedSpellIds)
  const blockedCantripsOnly = plan.blockedSpellIds.every((id) => rulesRepository.value.getSpell(id)?.level === 0)
  return blockedCantripsOnly
    ? `戏法名额已满，点击前往法术步骤调整并选定${blockedNames}`
    : `需先在法术步骤选定${blockedNames}，点击前往调整`
}

function optionDisabledReason(checkpointId: string, optionId: string): string {
  if (isUniqueOptionUsedElsewhere(checkpointId, optionId)) {
    const checkpoint = checkpoints.value.find((item) => item.id === checkpointId)
    return checkpoint?.kind === 'expertise' ? '已在较低等级获得专精' : '已在同一选项组的其他等级掌握'
  }
  if (isBackgroundSkill(checkpointId, optionId)) return '背景已提供此技能，请选择另一项职业技能'
  if (isExpertiseLocked(checkpointId, optionId)) return '需先获得该技能熟练（职业技能或背景）'
  const failures = optionPrerequisiteFailures(checkpointId, optionId)
  if (failures.length === 0) return ''
  if (isOnlyMissingRequiredSpell(checkpointId, optionId)) {
    return selectedIds(checkpointId).includes(optionId)
      ? failures.map((failure) => failure.message).join('；')
      : missingRequiredSpellHint(checkpointId, optionId)
  }
  return failures.map((failure) => failure.message).join('；')
}

/** 展开区的先决条件行：由选项字段生成（等级／魔契／法术），子职选择另补「所属职业 · 选择等级」。 */
function optionPrerequisiteText(checkpoint: ChoiceCheckpoint, optionId: string): string | undefined {
  const option = candidateRule(optionId)
  const parts: string[] = []
  const subclass = checkpoint.kind === 'subclass' ? rulesRepository.value.getSubclass(optionId) : undefined
  if (subclass) {
    parts.push(`${rulesRepository.value.getClass(subclass.classId)?.name ?? '本职业'} · ${subclass.selectionLevel} 级可选`)
  }
  if (option?.minimumLevel) {
    const className = checkpoint.classId ? rulesRepository.value.getClass(checkpoint.classId)?.name : undefined
    parts.push(className ? `${className} ${option.minimumLevel} 级` : `${option.minimumLevel} 级`)
  }
  const requiredOptionNames = (option?.requiredOptionIds ?? [])
    .map((requiredId) => rulesRepository.value.getOption(requiredId)?.name ?? requiredId)
  if (requiredOptionNames.length) parts.push(`需先选择${requiredOptionNames.join('、')}`)
  if (option?.requiredSpellIds?.length) {
    const spellNames = option.requiredSpellIds.map((id) => rulesRepository.value.getSpell(id)?.name ?? id)
    parts.push(`已习得法术 ${spellNames.join('、')}`)
  }
  return parts.length ? parts.join('，') : undefined
}

/** 展开区的来源行：英文名 + 来源简写（如 “The Fiend · PHB”）；子职选择回退子职条目自身。 */
function optionSourceText(optionId: string): string | undefined {
  const option = candidateRule(optionId)
  const subclass = option ? undefined : rulesRepository.value.getSubclass(optionId)
  const englishName = option?.englishName ?? subclass?.englishName
  const sourceIds = option?.sourceIds ?? subclass?.sourceIds ?? []
  const titles = sourceIds
    .map((id) => rulesRepository.value.sources.find((source) => source.id === id)?.shortTitle ?? id)
    .join('／')
  return [englishName, titles].filter(Boolean).join(' · ') || undefined
}

function toggle(checkpointId: string, optionId: string, max: number): void {
  const current = selectedIds(checkpointId)
  const alreadySelected = current.includes(optionId)
  if (
    !alreadySelected
    && (
      isUniqueOptionUsedElsewhere(checkpointId, optionId)
      || isBackgroundSkill(checkpointId, optionId)
      || isExpertiseLocked(checkpointId, optionId)
      // 仅缺必需法术时允许点击：页面会自动补选戏法，名额不足则跳到法术步骤。
      || optionPrerequisiteFailures(checkpointId, optionId).some((failure) => failure.kind !== 'required-spell')
    )
  ) return
  const next = alreadySelected
    ? current.filter((id) => id !== optionId)
    : max === 1
      ? [optionId]
      : [...current, optionId].slice(0, max)
  emit('select', checkpointId, next)
}

function saveSpecialSelection(checkpointId: string, optionId?: string): void {
  emit('select', checkpointId, optionId ? [optionId] : [])
}

/** 法术级候选（candidateKind）的搜索关键词：切换检查点时重置。 */
const spellCandidateSearch = ref('')
watch(currentCheckpointId, () => {
  spellCandidateSearch.value = ''
})

/** 当前检查点的候选选项：静态 optionIds 或动态候选池。 */
function checkpointCandidates(checkpoint: ChoiceCheckpoint): readonly string[] {
  return getCheckpointCandidates(props.draft, checkpoint)
}

/** 检查点数量：支持按等级变化的武器精通与固定数量。 */
function checkpointBounds(checkpoint: ChoiceCheckpoint): { readonly min: number; readonly max: number } {
  return getCheckpointSelectionBounds(props.draft, checkpoint)
}

/** 资源展示文本（B08 结构化登记，B10 结算）；属性型资源按当前属性调整值显示上限。 */
function featureResourceText(feature: { readonly resource?: ClassResource }): string {
  const resource = feature.resource
  if (!resource) return ''
  const ability = resource.maxFromAbility?.ability
  const modifier = ability ? abilityModifier(deriveAbilities(props.draft)[ability]) : 0
  return formatResourceText(resource, props.targetLevel, modifier)
}

function masteryItemDescription(itemId: string): string {
  const item = rulesRepository.value.getEquipment(itemId)
  const mastery = item?.masteryId ? rulesRepository.value.getWeaponMastery(item.masteryId) : undefined
  const damage = item?.damageDice ? `${item.damageDice} ${item.damageType}伤害` : ''
  return [damage, mastery?.name].filter(Boolean).join(' · ')
}

function masteryEffect(itemId: string): string {
  const item = rulesRepository.value.getEquipment(itemId)
  const mastery = item?.masteryId ? rulesRepository.value.getWeaponMastery(item.masteryId) : undefined
  return mastery ? `${mastery.name}（${mastery.englishName}）：${mastery.summary}` : '该武器没有精通词条。'
}

/** 法术级候选按环级分组并应用搜索过滤（魔法奥秘、法术精通、招牌法术）。 */
function spellCandidateGroups(checkpoint: ChoiceCheckpoint): ReadonlyArray<{
  readonly level: number
  readonly spells: readonly SpellRule[]
}> {
  if (!checkpoint.candidateKind) return []
  const query = spellCandidateSearch.value.trim().toLocaleLowerCase('zh-CN')
  const spells = checkpointCandidates(checkpoint)
    .map((id) => rulesRepository.value.getSpell(id))
    .filter((spell): spell is SpellRule => Boolean(spell))
    .filter((spell) => !query || spell.name.toLocaleLowerCase('zh-CN').includes(query))
  const byLevel = new Map<number, SpellRule[]>()
  for (const spell of spells) {
    const list = byLevel.get(spell.level) ?? []
    list.push(spell)
    byLevel.set(spell.level, list)
  }
  return [...byLevel.entries()]
    .sort((left, right) => left[0] - right[0])
    .map(([level, items]) => ({ level, spells: items }))
}

function spellCandidateDescription(spell: SpellRule): string {
  return [formatSpellLabel(spell), spell.description].filter(Boolean).join(' · ')
}
</script>

<template>
  <section class="timeline-step">
    <article
      v-for="checkpoint in checkpoints"
      :key="checkpoint.id"
      :class="{ 'timeline-step__checkpoint--current': currentCheckpointId === checkpoint.id }"
    >
      <button
        class="timeline-step__header"
        type="button"
        :aria-expanded="currentCheckpointId === checkpoint.id"
        @click="toggleCheckpoint(checkpoint.id)"
      >
        <!-- 徽章显示「N级」，职业名以 tag 形式放在标题右侧（需求 D22）：圆形徽章容不下长职业名 -->
        <span class="timeline-step__badge" :title="checkpointLevelLabel(checkpoint)" :aria-label="checkpointLevelLabel(checkpoint)">{{ checkpointBadgeText(checkpoint) }}</span>
        <div>
          <span class="timeline-step__title-row">
            <strong>{{ checkpoint.title }}</strong>
            <UiBadge v-if="checkpointClassName(checkpoint)" tone="primary">{{ checkpointClassName(checkpoint) }}</UiBadge>
          </span>
          <small>{{ checkpoint.description }}</small>
        </div>
        <UiBadge :tone="selectedIds(checkpoint.id).length >= checkpointBounds(checkpoint).min ? 'success' : 'warning'">
          {{ selectedIds(checkpoint.id).length }}/{{ checkpointBounds(checkpoint).max }}
        </UiBadge>
      </button>
      <div v-if="currentCheckpointId === checkpoint.id" class="timeline-step__options">
        <FeatChoicePanel
          v-if="checkpoint.kind === 'ability-improvement' || checkpoint.id === 'race-2014-human-variant-feat-1'"
          :checkpoint-id="checkpoint.id"
          :checkpoint-level="checkpoint.level"
          :draft="draft"
          :selected-option-id="selectedIds(checkpoint.id)[0]"
          :allow-ability-improvement="checkpoint.kind === 'ability-improvement'"
          @select="saveSpecialSelection(checkpoint.id, $event)"
        />
        <ListShell
          v-else-if="checkpoint.optionPresentation === 'expandable'"
        >
          <ExpandableOptionCard
            v-for="optionId in checkpoint.optionIds"
            :key="optionId"
            :title="optionTitle(checkpoint.id, optionId)"
            :description="optionSummary(checkpoint, optionId)"
            expanded-label="详情"
            :state="optionState(checkpoint.id, optionId)"
            :disabled-reason="optionDisabledReason(checkpoint.id, optionId)"
            :reason-tone="optionReasonTone(checkpoint.id, optionId)"
            @select="toggle(checkpoint.id, optionId, checkpointBounds(checkpoint).max)"
          >
            <template #suffix>
              <UiBadge v-if="optionStatus(optionId) === 'index-only'" tone="warning">仅索引</UiBadge>
              <UiBadge v-else-if="optionStatus(optionId) === 'selectable'" tone="warning">可选择 · 部分效果需手动处理</UiBadge>
            </template>
            <template #expanded>
              <div class="timeline-step__option-detail">
                <p>{{ optionSummary(checkpoint, optionId) }}</p>
                <p v-if="candidateFeatDetail(optionId)">专长效果：{{ candidateFeatDetail(optionId) }}</p>
                <p v-if="subclassFeatureText(rulesRepository.getSubclass(optionId))">特性：{{ subclassFeatureText(rulesRepository.getSubclass(optionId)) }}</p>
                <p v-if="optionPrerequisiteText(checkpoint, optionId)">先决条件：{{ optionPrerequisiteText(checkpoint, optionId) }}</p>
                <p v-if="optionSourceText(optionId)">来源：{{ optionSourceText(optionId) }}</p>
              </div>
            </template>
          </ExpandableOptionCard>
        </ListShell>
        <ListShell
          v-else-if="checkpoint.optionIds.length"
        >
          <OptionCard
            v-for="optionId in checkpoint.optionIds"
            :key="optionId"
            :title="optionTitle(checkpoint.id, optionId)"
            :description="candidateRule(optionId)?.description"
            :state="optionState(checkpoint.id, optionId)"
            :disabled-reason="optionDisabledReason(checkpoint.id, optionId)"
            @select="toggle(checkpoint.id, optionId, checkpointBounds(checkpoint).max)"
          >
            <template #suffix>
              <UiBadge v-if="optionStatus(optionId) === 'index-only'" tone="warning">仅索引</UiBadge>
              <UiBadge v-else-if="optionStatus(optionId) === 'selectable'" tone="warning">可选择 · 部分效果需手动处理</UiBadge>
            </template>
          </OptionCard>
        </ListShell>
        <div v-else-if="checkpoint.candidateKind === 'weapon-mastery'" class="timeline-step__mastery-candidates">
          <ListShell :count="`${selectedIds(checkpoint.id).length}/${checkpointBounds(checkpoint).max}`" count-label="已选 ">
            <ExpandableOptionCard
              v-for="itemId in checkpointCandidates(checkpoint)"
              :key="itemId"
              :title="rulesRepository.getEquipment(itemId)?.name ?? itemId"
              :description="masteryItemDescription(itemId)"
              expanded-label="精通词条"
              :state="selectedIds(checkpoint.id).includes(itemId) ? 'selected' : 'default'"
              @select="toggle(checkpoint.id, itemId, checkpointBounds(checkpoint).max)"
            >
              <template #suffix>
                <UiBadge v-if="selectedIds(checkpoint.id).includes(itemId)" tone="success">已选</UiBadge>
              </template>
              <template #expanded>{{ masteryEffect(itemId) }}</template>
            </ExpandableOptionCard>
          </ListShell>
        </div>
        <div v-else-if="checkpoint.candidateKind" class="timeline-step__spell-candidates">
          <p v-if="isSpellbookReservationCheckpoint(checkpoint.id)" class="timeline-step__spell-reservation-hint">所选法术会预留到法术书，并占用正常学习名额；之后可在法术步骤继续补齐。</p>
          <label class="timeline-step__spell-search">
            <input v-model="spellCandidateSearch" type="search" placeholder="搜索法术名称" aria-label="搜索法术名称">
          </label>
          <section v-for="group in spellCandidateGroups(checkpoint)" :key="group.level" class="timeline-step__spell-group">
            <h4>{{ group.level }} 环</h4>
            <ListShell>
              <OptionCard
                v-for="spell in group.spells"
                :key="spell.id"
                :title="spell.name"
                :description="spellCandidateDescription(spell)"
                :state="selectedIds(checkpoint.id).includes(spell.id) ? 'selected' : 'default'"
                @select="toggle(checkpoint.id, spell.id, checkpointBounds(checkpoint).max)"
              >
                <template #suffix>
                  <UiBadge v-if="selectedIds(checkpoint.id).includes(spell.id)" tone="success">已选</UiBadge>
                </template>
              </OptionCard>
            </ListShell>
          </section>
          <p v-if="spellCandidateGroups(checkpoint).length === 0" class="timeline-step__spell-empty">没有匹配的法术{{ checkpoint.candidateKind.startsWith('spellbook') ? '（已有角色只能从当前有效法术书中选择）' : '' }}。</p>
        </div>
        <div v-if="checkpoint.kind === 'subclass' && subclassFeatures.length" class="timeline-step__subclass-features">
          <h4>子职特性 · {{ rulesRepository.getSubclass(selectedSubclassId ?? '')?.name ?? '' }}</h4>
          <ExpandableOptionCard
            v-for="feature in subclassFeatures"
            :key="feature.id"
            :title="feature.name"
            :description="[`${feature.level}级 · ${feature.englishName}`, featureResourceText(feature)].filter(Boolean).join(' · ')"
            expanded-label="特性详情"
          >
            <template #suffix>
              <UiBadge v-if="feature.status === 'index-only'" tone="warning">仅索引</UiBadge>
              <UiBadge v-else-if="feature.status === 'selectable'" tone="warning">可选择 · 情境效果</UiBadge>
            </template>
            <template #expanded>{{ feature.description }}</template>
          </ExpandableOptionCard>
        </div>
        <div v-if="checkpoint.id === firstClassCheckpointId && classFeatures.length" class="timeline-step__subclass-features">
          <h4>职业特性 · {{ classFeatures.map((item) => item.className).filter((name, index, all) => all.indexOf(name) === index).join(' / ') }}</h4>
          <ExpandableOptionCard
            v-for="item in classFeatures"
            :key="item.feature.id"
            :title="item.feature.name"
            :description="[`${item.className} ${item.feature.level}级 · ${item.feature.englishName}`, featureResourceText(item.feature)].filter(Boolean).join(' · ')"
            expanded-label="特性详情"
          >
            <template #suffix>
              <UiBadge v-if="item.feature.status === 'index-only'" tone="warning">仅索引</UiBadge>
              <UiBadge v-else-if="item.feature.status === 'selectable'" tone="warning">可选择 · 情境效果</UiBadge>
            </template>
            <template #expanded>{{ item.feature.description }}</template>
          </ExpandableOptionCard>
        </div>
      </div>
    </article>
  </section>
</template>

<style scoped lang="scss">
.timeline-step {
  display: grid;
  gap: 0.75rem;

  article { padding: 0.75rem; border: 1px solid var(--color-border); border-radius: var(--radius-lg); background: var(--color-surface); }

  &__checkpoint--current { border-color: var(--color-primary) !important; box-shadow: var(--shadow-sm); }

  &__header {
    display: flex;
    width: 100%;
    min-height: 44px;
    align-items: center;
    gap: 0.65rem;
    padding: 0;
    border: 0;
    color: inherit;
    text-align: left;
    background: transparent;
    cursor: pointer;

    > div { display: grid; min-width: 0; flex: 1; }
    strong { font-size: 0.82rem; }
    small { color: var(--color-text-muted); line-height: 1.45; }
  }

  /**
   * 等级徽章：只放数字（需求 D22）。
   * 注意规则必须限定到本类，不能用 `&__header > span`——标题行与计数徽章都是 span，
   * 会被圆形徽章样式一并命中（标题区会被压成 36px 圆）。
   */
  &__badge {
    display: grid;
    width: 2.25rem;
    height: 2.25rem;
    flex: none;
    place-items: center;
    border-radius: 50%;
    color: white;
    background: var(--color-primary);
    font-size: 0.72rem;
    font-weight: 700;
  }

  /** 标题行：标题优先收缩，职业 tag 不换行也不被截断（需求 D22）。 */
  &__title-row {
    display: flex;
    min-width: 0;
    align-items: center;
    gap: 0.35rem;

    strong { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    :deep(.ui-badge) { flex: none; }
  }

  &__options { display: grid; gap: 0.5rem; margin-top: 0.75rem; }

  &__spell-candidates { display: grid; gap: 0.75rem; }
  &__spell-reservation-hint { margin: 0; color: var(--color-text-muted); font-size: 0.78rem; line-height: 1.6; }
  &__mastery-candidates { display: grid; gap: 0.5rem; }
  &__spell-search input {
    width: 100%;
    min-height: 2.5rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    color: var(--color-text);
    background: var(--color-surface);
    font-size: 0.82rem;
  }
  &__spell-group { display: grid; gap: 0.5rem; }
  &__spell-group h4 { margin: 0; font-size: 0.78rem; color: var(--color-text-muted); }
  &__spell-empty { margin: 0; padding: 0.6rem 0.75rem; border-radius: var(--radius-md); color: var(--color-text-muted); background: var(--color-surface-muted, #f4efe6); font-size: 0.75rem; line-height: 1.5; }

  &__subclass-features { display: grid; gap: 0.5rem; margin-top: 0.75rem; padding-top: 0.75rem; border-top: 1px dashed var(--color-border); }

  // 展开区内容（祈唤／魔契恩泽／宗主选择）：段落间距由容器统一控制，避免 <p> 默认外边距撑开卡片
  &__option-detail {
    display: grid;
    gap: 0.3rem;

    p { margin: 0; }
  }
  &__subclass-features h4 { margin: 0; font-size: 0.78rem; color: var(--color-text-muted); }

  &__feature { display: flex; gap: 0.6rem; padding: 0.5rem; border-radius: var(--radius-sm); background: var(--color-surface-alt, rgba(0, 0, 0, 0.03)); }
  &__feature-level { display: grid; width: 2rem; height: 2rem; flex: none; place-items: center; border-radius: 50%; color: white; background: var(--color-primary); font-size: 0.68rem; font-weight: 700; }
  &__feature > div { display: grid; gap: 0.2rem; min-width: 0; }
  &__feature strong { font-size: 0.8rem; }
  &__feature strong small { color: var(--color-text-muted); font-weight: 400; }
  &__feature p { margin: 0; color: var(--color-text-muted); font-size: 0.72rem; line-height: 1.45; }
  &__feature-note { color: var(--color-warning, #b58900); font-size: 0.68rem; }
}
</style>
