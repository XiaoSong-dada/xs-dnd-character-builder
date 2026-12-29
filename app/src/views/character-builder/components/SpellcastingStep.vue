<script setup lang="ts">
import { computed, ref, toRef, watch } from 'vue'

import ExpandableOptionCard from '@/components/ui/ExpandableOptionCard.vue'
import CustomContentBadge from '@/features/custom-content/components/CustomContentBadge.vue'
import ListShell from '@/components/ui/ListShell.vue'
import UiNotice from '@/components/ui/UiNotice.vue'
import UiTabs from '@/components/ui/UiTabs.vue'
import { ABILITY_LABELS } from '@/rules/data/ability-labels'
import { useRulesRepository } from '@/hooks/useRulesRepository'
import { getInactiveSpellRestoreStatus } from '@/rules/spell-selection-reconciliation'
import {
  applyClassSpellSelections,
  getAlwaysPreparedSpellIds,
  getEffectiveSpellSlots,
  getMaximumSpellLevel,
  getSpellbookExtraCandidates,
  getSpellSlots,
  sortSpellsByLevel,
  usesPreparedSelection,
  type SpellcastingScope,
} from '@/rules/spellcasting'
import type { CharacterDraft, InactiveSpellReason, SpellSelections } from '@/types/character'
import type { SpellRule } from '@/types/rules'
import { formatSpellLabel } from '@/utils/format-spell-label'
import SelectionTaskNavigator from '@/views/character-builder/components/SelectionTaskNavigator.vue'
import { useSpellcastingStepFlow } from '@/views/character-builder/hooks/useSpellcastingStepFlow'
import type { SelectionTaskFocusHandle } from '@/views/character-builder/selection-task'

const props = defineProps<{ draft: CharacterDraft }>()
const emit = defineEmits<{
  change: [value: SpellSelections]
  restoreInactive: [inactiveId: string]
  deleteInactive: [inactiveId: string]
}>()
const draft = toRef(() => props.draft)
const headingEl = ref<HTMLElement>()
const stepFlow = useSpellcastingStepFlow(draft, headingEl)
const { scopes, activeScopeData, invalidSpellSelectionCount, tasks, flow } = stepFlow
const repository = useRulesRepository(() => props.draft.ruleset)

/**
 * 当前任务所属的施法职业（MC-D03）：所有数量、候选与写回目标都取自该职业自己的作用域。
 * 单职业草稿只有一个作用域，取值与改造前逐字段一致。
 */
const activeScope = computed(() => activeScopeData.value?.scope)
/** 当前职业自己的法术选择分桶；单职业即顶层数组。 */
const scopeSelections = computed<SpellSelections>(() => activeScope.value?.selections ?? props.draft.spellSelections)
const config = computed(() => activeScope.value?.config)
const availableSpells = computed<readonly SpellRule[]>(() => activeScopeData.value?.availableSpells ?? [])
const requiredCantripCount = computed(() => activeScopeData.value?.requiredCantripCount ?? 0)
const requiredSpellCount = computed(() => activeScopeData.value?.requiredSpellCount ?? 0)
const requiredSpellbookCount = computed(() => activeScopeData.value?.requiredSpellbookCount ?? 0)
const selectedSpellIds = computed<readonly string[]>(() => activeScopeData.value?.selectedSpellIds ?? [])
const spellbookExtraIds = computed<readonly string[]>(() => activeScopeData.value?.spellbookExtraIds ?? [])
const fixedSpellbookIds = computed<readonly string[]>(() => activeScopeData.value?.fixedSpellbookIds ?? [])
const effectiveSpellbookIds = computed<readonly string[]>(() => activeScopeData.value?.effectiveSpellbookIds ?? [])
const spellbookReservedIds = computed<readonly string[]>(() => activeScopeData.value?.spellbookReservedIds ?? [])
const spellbookExtraAllowance = computed(() => activeScopeData.value?.spellbookExtraAllowance ?? 0)
const normalSpellbookCount = computed(() => activeScopeData.value?.normalSpellbookCount ?? 0)

/**
 * 写回当前职业的法术选择（MC-D03／D04）。
 *
 * 目标数据由规则层 `applyClassSpellSelections` 决定，**与 `getClassSpellSelections` 的读取口径严格对称**：
 * 该职业已有分桶就写分桶（并把顶层数组刷新为并集镜像），单职业／起始职业且无分桶时写顶层数组。
 * 修复背景：此前按「施法作用域数 > 1」判断，导致「单职业 + 迁移产生的分桶」写顶层、读分桶，法术加删无效。
 */
function emitScopeChange(scope: SpellcastingScope, next: SpellSelections): void {
  emit('change', applyClassSpellSelections(props.draft, scope.classId, next))
}

/** 吸底栏「去完成」经页面调用该句柄，与起源步骤同一出口（v1.9.1 R3-6）。 */
defineExpose<SelectionTaskFocusHandle>({ focusFirstIncomplete: flow.focusFirstIncomplete })

const search = ref('')
const sourceFilter = ref('all')
const schoolFilter = ref('all')
const ritualFilter = ref('all')
const concentrationFilter = ref('all')
const levelFilter = ref('all')
/** 「当前名额已选满」提示条：名额满时点击候选项会聚焦它（见 `focusCapacityNotice`）。 */
const capacityNotice = ref<HTMLElement>()

const sourceOptions = computed(() => [
  { id: 'all', label: '全部来源' },
  ...repository.value.sources
    .filter((source) => source.category === 'core' || (props.draft.enabledSourceIds ?? []).includes(source.id))
    .map((source) => ({ id: source.id, label: source.shortTitle })),
])
const schoolOptions = computed(() => [...new Set(taskCandidates.value.map((spell) => spell.school).filter((school): school is string => Boolean(school)))])
const hasConcentrationMetadata = computed(() => taskCandidates.value.some((spell) => spell.concentration !== undefined))
/** 当前职业的施法来源名：1/3 施法子职（奥法骑士／诡术师）显示子职名。 */
const castingSourceName = computed(() => {
  const scope = activeScope.value
  if (!scope) return ''
  const subclass = scope.subclassId ? repository.value.getSubclass(scope.subclassId) : undefined
  if (subclass?.spellcasting) return subclass.name
  return scope.className
})
const maximumLevel = computed(() => config.value && activeScope.value
  ? getMaximumSpellLevel(config.value, activeScope.value.classLevel)
  : 0)
/**
 * 法术位（D01／D02）：兼职时两个职业共用「兼职施法者」表算出的池，因此显示生效池；
 * 单职业仍显示该职业自己的表（既有行为不变）。
 */
const spellSlots = computed(() => {
  const scope = activeScope.value
  if (!config.value || !scope) return []
  return scopes.value.length > 1 ? getEffectiveSpellSlots(props.draft) : getSpellSlots(config.value, scope.classLevel)
})
const spellSlotsLabel = computed(() => {
  if (!spellSlots.value.length) return ''
  const first = spellSlots.value[0]
  if (first?.pact) return `${first.count} 个 ${first.level} 环契约法术位（短休恢复）`
  return spellSlots.value.map((slot) => `${slot.level}环×${slot.count}`).join(' · ')
})
const alwaysPreparedSpells = computed(() => getAlwaysPreparedSpellIds(props.draft).map((id) => repository.value.getSpell(id)).filter((spell): spell is SpellRule => Boolean(spell)))
const spellbookExtraCandidates = computed(() => config.value ? getSpellbookExtraCandidates(props.draft, config.value) : [])
const inactiveReasonLabels: Readonly<Record<InactiveSpellReason, string>> = {
  'class-changed': '更换职业',
  'level-reduced': '降低等级',
  'source-removed': '来源失效',
  'user-archived': '手动停用',
}
const inactiveBucketLabels = {
  cantripIds: '戏法',
  knownSpellIds: '已知法术',
  preparedSpellIds: '准备法术',
  spellbookSpellIds: '法术书',
  transcribedSpellIds: '抄录法术',
  spellbookExtraSpellIds: '子职额外入书',
  spellbookReservedSpellIds: '高等级能力预留',
  manualAddedSpells: '人工添加法术',
} as const
const inactiveSpellEntries = computed(() => (props.draft.inactiveSpellSelections ?? []).map((entry) => ({
  entry,
  spell: repository.value.getSpell(entry.spellId),
  restore: getInactiveSpellRestoreStatus(props.draft, entry),
})))

/**
 * 任务 id 带职业前缀（MC-E04）：兼职时不会与另一职业的同名任务冲突。
 * 这里只按后缀分派，前缀不参与判断。
 */
function activeTaskKind(): 'cantrips' | 'spellbook' | 'spellbook-extra' | 'spells' {
  const id = flow.activeTaskId.value ?? ''
  const suffix = id.includes(':') ? id.slice(id.indexOf(':') + 1) : id
  if (suffix === 'cantrips' || suffix === 'spellbook' || suffix === 'spellbook-extra') return suffix
  return 'spells'
}

const taskSelectedIds = computed<readonly string[]>(() => {
  switch (activeTaskKind()) {
    case 'cantrips': return scopeSelections.value.cantripIds
    case 'spellbook': return effectiveSpellbookIds.value
    case 'spellbook-extra': return spellbookExtraIds.value
    default: return selectedSpellIds.value
  }
})
/** 当前任务的候选来源（未排序）：数据登记顺序会因扩表池成块追加而打断环位。 */
const taskCandidatePool = computed<readonly SpellRule[]>(() => {
  switch (activeTaskKind()) {
    case 'cantrips': return availableSpells.value.filter((spell) => spell.level === 0)
    case 'spellbook': return availableSpells.value.filter((spell) => spell.level > 0)
    case 'spellbook-extra': return spellbookExtraCandidates.value
    case 'spells': return config.value?.mode === 'spellbook'
      ? availableSpells.value.filter((spell) => spell.level > 0 && effectiveSpellbookIds.value.includes(spell.id))
      : availableSpells.value.filter((spell) => spell.level > 0)
    default: return []
  }
})
/** 候选池展示顺序：环级升序（戏法最先），同环内按规则表登记顺序（v1.9.1 追加，与角色卡同源）。 */
const taskCandidates = computed<readonly SpellRule[]>(() => sortSpellsByLevel(taskCandidatePool.value, props.draft.ruleset))
watch(() => flow.activeTaskId.value, () => {
  search.value = ''
  sourceFilter.value = 'all'
  schoolFilter.value = 'all'
  ritualFilter.value = 'all'
  concentrationFilter.value = 'all'
  // 默认展示全部环级（v1.9.1 追加）：不再落在首个候选的环级，便于通览有序列表。
  levelFilter.value = 'all'
}, { immediate: true, flush: 'post' })
const levelTabs = computed(() => {
  const levels = [...new Set(taskCandidates.value.map((spell) => spell.level))].sort((left, right) => left - right)
  return [
    { id: 'all', label: '全部' },
    ...levels.map((level) => ({ id: String(level), label: level === 0 ? '戏法' : `${level}环` })),
    { id: 'selected', label: `已选择 ${taskSelectedIds.value.length}` },
  ]
})
const filteredCandidates = computed(() => {
  const query = search.value.trim().toLocaleLowerCase('zh-CN')
  return taskCandidates.value.filter((spell) => {
    const selected = taskSelectedIds.value.includes(spell.id)
    if (levelFilter.value === 'selected' && !selected) return false
    if (levelFilter.value !== 'all' && levelFilter.value !== 'selected' && spell.level !== Number(levelFilter.value)) return false
    if (sourceFilter.value !== 'all' && !spell.sourceIds.includes(sourceFilter.value)) return false
    if (schoolFilter.value !== 'all' && spell.school !== schoolFilter.value) return false
    if (ritualFilter.value === 'ritual' && !spell.ritual) return false
    if (ritualFilter.value === 'non-ritual' && spell.ritual) return false
    if (concentrationFilter.value === 'concentration' && !spell.concentration) return false
    if (concentrationFilter.value === 'non-concentration' && spell.concentration) return false
    if (query && !`${spell.name}${spell.englishName}`.toLocaleLowerCase('zh-CN').includes(query)) return false
    // 候选保留已选项（v1.9.1 追加）：已选法术留在原位并显示已选态，再点即取消；
    // 只有「已选择」页签仍过滤未选项（见上方的 selected 判定）。
    return true
  })
})
const selectedSpells = computed(() => sortSpellsByLevel(
  taskSelectedIds.value.map((id) => repository.value.getSpell(id)).filter((spell): spell is SpellRule => Boolean(spell)),
  props.draft.ruleset,
))
const activeRequiredCount = computed(() => activeTaskKind() === 'cantrips' ? requiredCantripCount.value
  : activeTaskKind() === 'spellbook' ? requiredSpellbookCount.value
    : activeTaskKind() === 'spellbook-extra' ? spellbookExtraAllowance.value
      : requiredSpellCount.value)
const activeCount = computed(() => activeTaskKind() === 'spellbook' ? normalSpellbookCount.value : taskSelectedIds.value.length)
const activeFull = computed(() => activeCount.value >= activeRequiredCount.value)
const selectedCountLabel = computed(() => {
  if (activeTaskKind() !== 'spellbook') return `${activeCount.value} / ${activeRequiredCount.value}`
  const transcribedCount = props.draft.spellSelections.transcribedSpellIds.length
  const reservedCount = spellbookReservedIds.value.length
  const fixedCount = fixedSpellbookIds.value.filter(id => !scopeSelections.value.spellbookSpellIds.includes(id)).length
  return `${activeCount.value} / ${activeRequiredCount.value}${reservedCount ? `（含预留 ${reservedCount}）` : ''}${transcribedCount ? `（另有抄录 ${transcribedCount}）` : ''}${fixedCount ? `（固定额外入书 ${fixedCount}）` : ''}`
})

/** 抄录锁定与「已在书中」判定 + 候选徽标（v1.9.1 追加）：不可切换的候选项要说明原因，不能静默失效。 */
const transcribedIds = computed(() => new Set(props.draft.spellSelections.transcribedSpellIds))
function isTranscribedLocked(spell: SpellRule): boolean {
  return activeTaskKind() === 'spellbook' && transcribedIds.value.has(spell.id)
}
function isReservedLocked(spell: SpellRule): boolean {
  return activeTaskKind() === 'spellbook' && spellbookReservedIds.value.includes(spell.id)
}
/** 额外入书候选含已在书中的法术（`getSpellbookExtraCandidates`）；这些法术不能再占额外名额。 */
function isAlreadyInBook(spell: SpellRule): boolean {
  return activeTaskKind() === 'spellbook-extra'
    && effectiveSpellbookIds.value.includes(spell.id)
    && !spellbookExtraIds.value.includes(spell.id)
}
function isFixedBookLocked(spellId: string): boolean {
  return activeTaskKind() === 'spellbook' && fixedSpellbookIds.value.includes(spellId)
}
function candidateBadge(spell: SpellRule): string {
  if (isFixedBookLocked(spell.id)) return '固定入书（不可移除）'
  if (isReservedLocked(spell)) return '能力预留（占正常名额）'
  if (isTranscribedLocked(spell)) return '在书中（抄录，不可移除）'
  if (isAlreadyInBook(spell)) return '已在书中'
  if (taskSelectedIds.value.includes(spell.id)) return '已选'
  if (activeFull.value) return '已满'
  return activeTaskKind().includes('spellbook') ? '写入' : '选择'
}

function toggleSpell(id: string): void {
  const scope = activeScope.value
  const current = selectedSpellIds.value
  const next = current.includes(id) ? current.filter((spellId) => spellId !== id) : current.length < requiredSpellCount.value ? [...current, id] : current
  if (!scope || !config.value || next === current) return
  emitScopeChange(scope, { ...scopeSelections.value, ...(usesPreparedSelection(config.value) ? { preparedSpellIds: next } : { knownSpellIds: next }) })
}
function toggleCantrip(id: string): void {
  const scope = activeScope.value
  if (!scope) return
  const current = scopeSelections.value.cantripIds
  const next = current.includes(id) ? current.filter((spellId) => spellId !== id) : current.length < requiredCantripCount.value ? [...current, id] : current
  if (next !== current) emitScopeChange(scope, { ...scopeSelections.value, cantripIds: next })
}
function toggleSpellbook(id: string): void {
  if (fixedSpellbookIds.value.includes(id)) return
  const scope = activeScope.value
  if (!scope) return
  const current = scopeSelections.value.spellbookSpellIds
  const transcribed = props.draft.spellSelections.transcribedSpellIds
  const removing = current.includes(id)
  if (removing && (transcribed.includes(id) || spellbookReservedIds.value.includes(id))) return
  const nextBook = removing ? current.filter((spellId) => spellId !== id) : normalSpellbookCount.value < requiredSpellbookCount.value ? [...current, id] : current
  if (nextBook === current) return
  emitScopeChange(scope, {
    ...scopeSelections.value,
    spellbookSpellIds: nextBook,
    ...(removing ? { spellbookExtraSpellIds: spellbookExtraIds.value.filter((spellId) => spellId !== id) } : {}),
    preparedSpellIds: removing ? scopeSelections.value.preparedSpellIds.filter((spellId) => spellId !== id) : scopeSelections.value.preparedSpellIds,
  })
}
function toggleSpellbookExtra(id: string): void {
  const scope = activeScope.value
  if (!scope) return
  const book = scopeSelections.value.spellbookSpellIds
  if (spellbookExtraIds.value.includes(id)) {
    const keepInBook = spellbookReservedIds.value.includes(id)
    emitScopeChange(scope, { ...scopeSelections.value, spellbookSpellIds: keepInBook ? book : book.filter((spellId) => spellId !== id), spellbookExtraSpellIds: spellbookExtraIds.value.filter((spellId) => spellId !== id), preparedSpellIds: keepInBook ? scopeSelections.value.preparedSpellIds : scopeSelections.value.preparedSpellIds.filter((spellId) => spellId !== id) })
    return
  }
  if (effectiveSpellbookIds.value.includes(id) || spellbookExtraIds.value.length >= spellbookExtraAllowance.value) return
  emitScopeChange(scope, { ...scopeSelections.value, spellbookSpellIds: [...book, id], spellbookExtraSpellIds: [...spellbookExtraIds.value, id] })
}
/**
 * 名额已满时点击候选项原先**静默无效**（各 toggle 函数直接 return），用户只会觉得「点不动」。
 * 这里把既有的「当前名额已选满」提示条聚焦（并把视图滚到它），让点击有明确反馈。
 */
function capacityBlocked(id: string): boolean {
  switch (activeTaskKind()) {
    case 'cantrips':
      return !scopeSelections.value.cantripIds.includes(id) && scopeSelections.value.cantripIds.length >= requiredCantripCount.value
    case 'spellbook':
      return !scopeSelections.value.spellbookSpellIds.includes(id) && normalSpellbookCount.value >= requiredSpellbookCount.value
    case 'spellbook-extra':
      return !spellbookExtraIds.value.includes(id) && spellbookExtraIds.value.length >= spellbookExtraAllowance.value
    default:
      return !selectedSpellIds.value.includes(id) && selectedSpellIds.value.length >= requiredSpellCount.value
  }
}
function focusCapacityNotice(): void {
  const notice = capacityNotice.value
  if (!notice) return
  notice.focus()
  notice.scrollIntoView?.({ block: 'center' })
}
function toggleForTask(id: string): void {
  if (isFixedBookLocked(id)) return
  if (capacityBlocked(id)) {
    focusCapacityNotice()
    return
  }
  const kind = activeTaskKind()
  if (kind === 'cantrips') toggleCantrip(id)
  else if (kind === 'spellbook') toggleSpellbook(id)
  else if (kind === 'spellbook-extra') toggleSpellbookExtra(id)
  else toggleSpell(id)
}
function canRemove(spellId: string): boolean {
  return !(activeTaskKind() === 'spellbook'
    && (fixedSpellbookIds.value.includes(spellId) || props.draft.spellSelections.transcribedSpellIds.includes(spellId) || spellbookReservedIds.value.includes(spellId)))
}
function lockedSelectionLabel(spellId: string): string {
  if (isFixedBookLocked(spellId)) return '固定入书（不可移除）'
  return spellbookReservedIds.value.includes(spellId) ? '能力预留（占正常名额，不可移除）' : '在书中（抄录，不可移除）'
}
</script>

<template>
  <section class="spellcasting-step">
    <UiNotice v-if="!config" tone="info" title="当前职业无需配置法术">这一步会自动跳过，不影响角色完成。</UiNotice>
    <UiNotice v-else-if="draft.targetLevel < config.startsAtLevel" tone="info" title="施法尚未开始">{{ castingSourceName }}从{{ config.startsAtLevel }}级开始施法；当前等级无需选择法术。</UiNotice>
    <template v-else>
      <header class="spellcasting-step__summary">
        <div><span>{{ ABILITY_LABELS[config.ability] }}施法 · 最高{{ maximumLevel }}环</span><p v-if="spellSlots.length">{{ spellSlotsLabel }}</p><h3>{{ castingSourceName }}法术配置</h3></div>
        <strong>{{ tasks.filter((task) => task.status === 'complete').length }} / {{ tasks.length }}</strong>
      </header>
      <SelectionTaskNavigator v-model="flow.activeTaskId.value" :tasks="tasks" :completed="flow.completedCount.value" />
      <UiNotice v-if="alwaysPreparedSpells.length" tone="success" title="自动获得／始终准备">{{ alwaysPreparedSpells.map((spell) => spell.name).join('、') }}（不占选择上限）</UiNotice>
      <UiNotice v-if="invalidSpellSelectionCount" tone="warning" title="保留了需要重新确认的旧选择">有 {{ invalidSpellSelectionCount }} 项法术来自之前的职业、等级或法术书状态；它们没有被静默删除，但不会计入合法完成。</UiNotice>
      <div ref="capacityNotice" class="spellcasting-step__capacity" tabindex="-1">
        <UiNotice v-if="activeFull && filteredCandidates.length && levelFilter !== 'selected'" tone="info" title="当前名额已选满">请先取消一项已选法术，再选择其他法术。</UiNotice>
      </div>

      <section class="spellcasting-step__panel" role="tabpanel">
        <h2 ref="headingEl" tabindex="-1">{{ flow.activeTask.value?.label }}</h2>
        <p v-if="activeTaskKind() === 'spellbook-extra'" class="spellcasting-step__hint">子职提供的额外入书名额不占升级名额；该任务可选。</p>
        <p v-else-if="config.mode === 'spellbook' && activeTaskKind() === 'spellbook'" class="spellcasting-step__hint">先把升级获得的法术写入法术书，之后再从书中准备法术。精通法术／招牌法术的预留项已计入正常学习名额，需回到对应能力节点才能更换。</p>

        <ListShell v-if="selectedSpells.length" title="当前已选" :count="selectedCountLabel">
          <ExpandableOptionCard v-for="spell in selectedSpells" :key="`selected-${spell.id}`" :title="spell.name" :description="formatSpellLabel(spell)" expanded-label="法术效果" state="selected" @select="canRemove(spell.id) && toggleForTask(spell.id)">
            <template #suffix><span v-if="!canRemove(spell.id)">{{ lockedSelectionLabel(spell.id) }}</span><span v-else>点击移除</span></template>
            <template v-if="spell.description" #expanded>{{ spell.description }}</template>
          </ExpandableOptionCard>
        </ListShell>

        <UiTabs v-model="levelFilter" :items="levelTabs" />
        <div class="spellcasting-step__filters">
          <input v-model="search" type="search" placeholder="搜索中英文法术名" aria-label="搜索法术">
          <select v-model="sourceFilter" aria-label="按法术来源筛选"><option v-for="source in sourceOptions" :key="source.id" :value="source.id">{{ source.label }}</option></select>
          <select v-if="schoolOptions.length" v-model="schoolFilter" aria-label="按法术学派筛选"><option value="all">全部学派</option><option v-for="school in schoolOptions" :key="school" :value="school">{{ school }}</option></select>
          <select v-model="ritualFilter" aria-label="按仪式筛选"><option value="all">仪式不限</option><option value="ritual">仅仪式</option><option value="non-ritual">非仪式</option></select>
          <select v-if="hasConcentrationMetadata" v-model="concentrationFilter" aria-label="按专注筛选"><option value="all">专注不限</option><option value="concentration">仅专注</option><option value="non-concentration">非专注</option></select>
        </div>

        <ListShell :empty="filteredCandidates.length === 0" empty-text="没有匹配的法术。">
          <ExpandableOptionCard v-for="spell in filteredCandidates" :key="`${flow.activeTaskId.value}-${spell.id}`" :title="spell.name" :description="`${formatSpellLabel(spell)}${spell.summary ? ` · ${spell.summary}` : ''}`" expanded-label="法术效果" :state="taskSelectedIds.includes(spell.id) ? 'selected' : 'default'" @select="toggleForTask(spell.id)">
            <template #suffix><CustomContentBadge :source-ids="spell.sourceIds" /><span>{{ candidateBadge(spell) }}</span></template>
            <template v-if="spell.description" #expanded>{{ spell.description }}</template>
          </ExpandableOptionCard>
        </ListShell>
      </section>
    </template>
    <section v-if="inactiveSpellEntries.length" class="spellcasting-step__inactive" aria-labelledby="inactive-spells-title">
      <div>
        <h2 id="inactive-spells-title">停用记录</h2>
        <p>这些法术已退出当前规则，不参与校验、角色卡或资源计算。满足当前条件时可显式恢复。</p>
      </div>
      <article v-for="item in inactiveSpellEntries" :key="item.entry.id" class="spellcasting-step__inactive-item">
        <div>
          <strong>{{ item.spell?.name ?? item.entry.spellId }}</strong>
          <span>{{ inactiveReasonLabels[item.entry.reason] }} · {{ inactiveBucketLabels[item.entry.originalBucket] }}</span>
          <small v-if="!item.restore.available">{{ item.restore.reason }}</small>
        </div>
        <div class="spellcasting-step__inactive-actions">
          <button type="button" :disabled="!item.restore.available" @click="emit('restoreInactive', item.entry.id)">恢复</button>
          <button type="button" @click="emit('deleteInactive', item.entry.id)">删除记录</button>
        </div>
      </article>
    </section>
  </section>
</template>

<style scoped lang="scss">
.spellcasting-step {
  display: grid;
  gap: 0.85rem;

  &__summary { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.9rem; border: 1px solid var(--color-border); border-radius: var(--radius-lg); background: var(--color-surface); }
  &__summary span { color: var(--color-text-muted); font-size: 0.72rem; font-weight: 700; }
  &__summary p { margin: 0.15rem 0 0; color: var(--color-primary); font-size: 0.78rem; font-weight: 600; }
  &__summary h3 { margin: 0.2rem 0 0; }
  &__summary > strong { min-width: 4.5rem; padding: 0.5rem 0.7rem; border-radius: var(--radius-md); color: var(--color-primary); background: var(--color-primary-soft); text-align: center; }
  &__panel { display: grid; gap: 0.65rem; }
  &__panel > h2 { margin: 0; font-size: 1rem; outline: none; }
  /* 名额已满提示的聚焦容器：名额满时点击候选项会聚焦到这里作为反馈 */
  &__capacity { outline: none; }
  &__capacity:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; border-radius: var(--radius-md); }
  &__hint { margin: 0; color: var(--color-text-muted); font-size: 0.75rem; line-height: 1.5; }
  &__inactive {
    display: grid;
    gap: 0.55rem;
    padding: 0.8rem;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    background: var(--color-surface);

    h2,
    p { margin: 0; }

    p,
    span,
    small { color: var(--color-text-muted); font-size: 0.75rem; line-height: 1.5; }
  }
  &__inactive-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding-top: 0.55rem;
    border-top: 1px solid var(--color-border);

    > div:first-child { display: grid; gap: 0.1rem; }
  }
  &__inactive-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;

    button {
      min-height: 2.75rem;
      padding: 0 0.7rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      color: var(--color-text);
      font: inherit;
      cursor: pointer;

      &:disabled { cursor: not-allowed; opacity: 0.5; }
    }
  }
  &__filters {
    display: grid;
    // 容器自适应（v1.9.1 R2）：车卡容器恒为 32rem 且不随视口变宽，
    // 列数必须按容器宽度计算，不得用视口断点或固定 rem 最小列宽（会把筛选行撑出容器）。
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
    gap: 0.5rem;

    input { grid-column: 1 / -1; }

    input,
    select {
      min-height: 2.75rem;
      min-width: 0;
      padding: 0 0.65rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
    }
  }
}
</style>
