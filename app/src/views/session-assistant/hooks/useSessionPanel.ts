import { computed, ref, watch } from 'vue'
import type { Ref } from 'vue'

import { deriveCharacter } from '@/rules/derive'
import { personaOwnedOptions as allPersonaOwnedOptions, personaWornOptions as allPersonaWornOptions } from '@/rules/data/persona-masks-2024'
import { applyPersonaWornIds, getPersonaBardLevel, getValidPersonaOwnedIds, getValidPersonaWornIds } from '@/rules/persona-mask-selection'
import { changePersonaForLongRest, restorePersonaAfterRest } from '@/rules/persona-session'
import { getHarvestPhaseId, getHarvestPhaseOptions } from '@/rules/harvest-phase'
import { changeHarvestForRest, restoreEternalWheel as applyEternalWheelRecovery, undoHarvestRest, useBountifulHarvest as applyBountifulHarvest } from '@/rules/harvest-session'
import type { HarvestSessionChange } from '@/rules/harvest-session'
import { applyPaidResourceRecovery, getPaidRecoveryOptions } from '@/rules/paid-resource-recovery'
import type { PaidRecoveryOption } from '@/rules/paid-resource-recovery'
import { getClassLevelLabel, getHitDiceFaces } from '@/rules/multiclass-session'
import { getRulesRepository } from '@/rules/repositories'
import { applyClassSpellSelections, getClassSpellSelections, getEffectiveSpellSlots, getRequiredSpellCount, getSpellCandidates, getSpellcastingConfig, getUnpreparedManualSpellIds, getClassSpellcastingProfiles, groupSpellsByLevel } from '@/rules/spellcasting'
import { normalizeManualEdits } from '@/rules/manual-edits'
import {
  applyExhaustionChange,
  applyHeroicInspirationChange,
  applyHpChange,
  applyLongRest,
  applyShortRest,
  applySpellSlotChange,
  averageHitDieValue,
  clampCurrentHp,
  createInitialSessionState,
  ensureHitDicePool,
  getHeroicInspirationCount,
  getHitDicePoolEntries,
  restoreLastRest,
  spendHitDice,
  toggleDebuff,
  undoHitDiceSpend,
} from '@/rules/session-state'
import { applyResourceChange, applyRestRecovery, clearsExhaustionOnLongRest, getResourceUsed, getShortRestExhaustionReduction, listSessionResources } from '@/rules/session-resources'
import { SessionStateStorageService } from '@/services/session-state-storage'
import { useCharacterDraftsStore } from '@/stores/character-drafts'
import type { CharacterDraft } from '@/types/character'
import type { SessionState } from '@/types/session-state'

/** 局内面板 hook：SessionState 读写、HP/金币/法术位/力竭/休息/撤回操作。 */
export function useSessionPanel(draft: Ref<CharacterDraft>) {
  const store = useCharacterDraftsStore()

  // ---- 派生数据 ----
  const derived = computed(() => deriveCharacter(draft.value))
  const maxHp = computed(() => derived.value.hitPoints.value)
  /** 名称与条目解析按草稿版本（2024 草稿不得使用 2014 静态仓库）。 */
  const repository = computed(() => getRulesRepository(draft.value.ruleset))
  const className = computed(() => draft.value.classId ? (repository.value.getClass(draft.value.classId)?.name ?? '') : '')
  /** 职业展示标签（MC-E05）：单职业 `战士5`，多职业 `战士3 / 游荡者2（5 级角色）`；未选职业时为空串。 */
  const classLabel = computed(() => getClassLevelLabel(draft.value, repository.value))
  const spellcastingConfig = computed(() => getSpellcastingConfig(draft.value))
  const spellSlots = computed(() => getEffectiveSpellSlots(draft.value))
  /** 2024 角色追踪生命骰池（总数＝职业等级）；2014 保持既有行为不追踪。 */
  const tracksHitDice = computed(() => draft.value.ruleset === '5e-2024')
  const classHitDie = computed(() => draft.value.classId
    ? repository.value.getClass(draft.value.classId)?.hitDie ?? 8
    : 8)
  /** 生命骰按骰面展开（MC-E05）：兼职时池里同时有 d10 与 d8，必须分组记账。 */
  const hitDiceFaces = computed(() => getHitDiceFaces(draft.value))

  // ---- 法术书（spellbook 模式）：未准备法术与准备切换 ----
  /**
   * 该角色在跑团助手里编辑的施法作用域数据（起始职业）：与法术步骤、角色卡同一读取口径
   * （有分桶读分桶、单职业读顶层），写入也走 `applyClassSpellSelections`，避免写进读取不看的数组。
   */
  const scopeSelections = computed(() => getClassSpellSelections(draft.value, draft.value.classId ?? ''))
  const requiredSpellCount = computed(() =>
    spellcastingConfig.value ? getRequiredSpellCount(draft.value, spellcastingConfig.value) : 0,
  )
  /** 法术书中未准备的法术（长休可换入准备）；仅 spellbook 模式有值。 */
  const unpreparedFromBook = computed(() => {
    const config = spellcastingConfig.value
    const normal = config ? getSpellCandidates(draft.value, config).prepareFromBook : []
    return [...new Set([...normal, ...getUnpreparedManualSpellIds(draft.value)])]
      .map((id) => repository.value.getSpell(id))
      .filter((spell): spell is NonNullable<typeof spell> => Boolean(spell))
  })
  const canPrepareMore = computed(() =>
    scopeSelections.value.preparedSpellIds.length < requiredSpellCount.value,
  )
  /** U01：候选池与人工添加法术合并后，按环级升序 + 同环规则表顺序分组展示。 */
  const unpreparedFromBookGroups = computed(() =>
    groupSpellsByLevel(unpreparedFromBook.value, draft.value.ruleset),
  )

  /** 准备/取消准备法术书中未准备的法术（与角色卡 togglePrepare 同一语义）。 */
  function togglePrepareSpell(spellId: string): void {
    const manual = normalizeManualEdits(draft.value.manualEdits)
    const manualSpell = manual.addedSpells.find((item) => item.spellId === spellId)
    if (manualSpell) {
      store.updateDraftById(draft.value.id, {
        manualEdits: {
          ...manual,
          addedSpells: manual.addedSpells.map((item) => item.spellId === spellId ? { ...item, prepared: !item.prepared } : item),
        },
      })
      return
    }
    const current = scopeSelections.value.preparedSpellIds
    const next = current.includes(spellId)
      ? current.filter((id) => id !== spellId)
      : canPrepareMore.value
        ? [...current, spellId]
        : current
    if (next === current) return
    store.updateDraftById(draft.value.id, {
      spellSelections: applyClassSpellSelections(draft.value, draft.value.classId ?? '', {
        ...scopeSelections.value,
        preparedSpellIds: next,
      }),
    })
  }

  function canPrepareSpell(spellId: string): boolean {
    return normalizeManualEdits(draft.value.manualEdits).addedSpells.some((item) => item.spellId === spellId)
      || canPrepareMore.value
  }

  // ---- 局内状态（首次进入初始化；按草稿 id 独立存储）----
  const sessionState = ref<SessionState>()

  function ensureState(): SessionState {
    const existing = sessionState.value
    if (existing) return existing
    const loaded = SessionStateStorageService.load(draft.value.id)
    const next = loaded
      ? clampCurrentHp(tracksHitDice.value ? ensureHitDicePool(loaded, hitDiceFaces.value) : loaded, maxHp.value)
      : createInitialSessionState(draft.value.id, maxHp.value, tracksHitDice.value ? hitDiceFaces.value : undefined)
    sessionState.value = next
    return next
  }
  ensureState()

  // Store 会先协调并持久化 HP/环位；草稿刷新后重新载入，避免面板内存态覆盖协调结果。
  watch([maxHp, () => spellSlots.value.map((slot) => `${slot.level}:${slot.count}`).join('|')], ([value]) => {
    const stored = SessionStateStorageService.load(draft.value.id)
    if (!stored) return
    sessionState.value = clampCurrentHp(stored, value)
  })

  function persist(next: SessionState): void {
    SessionStateStorageService.save(next)
    sessionState.value = next
  }

  // ---- 操作越界提示（钳制类操作统一出口）----
  const operationError = ref('')

  // ---- 血量 ----
  function changeHp(delta: number): void {
    const state = ensureState()
    // 双向钳制：加血超过最大生命值自动满血，减血低于 0 自动归零，均不弹错误。
    const next = Math.min(maxHp.value, Math.max(0, state.currentHp + delta))
    operationError.value = ''
    try {
      persist(applyHpChange(state, next - state.currentHp, maxHp.value))
    } catch {
      operationError.value = '无法保存生命值，请检查浏览器的本地存储设置后重试。'
    }
  }

  // ---- 法术位 ----
  /** 各环可用数（可用 = 总量 − 已用；展示层语义，内部仍存已用）。 */
  const availableSlots = computed(() =>
    Object.fromEntries(
      spellSlots.value.map((slot) => [slot.level, Math.max(0, slot.count - (sessionState.value?.usedSpellSlots[slot.level] ?? 0))]),
    ),
  )

  function changeSpellSlot(level: number, delta: number): void {
    const state = ensureState()
    const maxForLevel = spellSlots.value.find((slot) => slot.level === level)?.count ?? 0
    const next = (state.usedSpellSlots[level] ?? 0) + delta
    if (next < 0) {
      operationError.value = `${level}环法术位已全部恢复`
      return
    }
    if (next > maxForLevel) {
      operationError.value = `${level}环法术位已用尽`
      return
    }
    operationError.value = ''
    persist(applySpellSlotChange(state, level, delta, maxForLevel))
  }

  // ---- 力竭 ----
  function changeExhaustion(delta: number): void {
    const state = ensureState()
    const next = state.exhaustionLevel + delta
    if (next < 0 || next > 6) {
      operationError.value = '力竭层数范围 0—6'
      return
    }
    operationError.value = ''
    persist(applyExhaustionChange(state, delta))
  }

  // ---- debuff ----
  function toggleStatus(debuffId: string): void {
    persist(toggleDebuff(ensureState(), debuffId))
  }

  // ---- 休息与撤回 ----
  /**
   * 生命骰池视图（MC-E05）：按**骰面**分组，每组各自剩余数与「直接回」平均值。
   * 旧状态（只有 total／spent、无骰面信息）退化为单组，骰面取起始职业，行为与改造前一致。
   */
  const hitDiceGroups = computed(() => {
    if (!tracksHitDice.value) return []
    const pool = ensureState().hitDice
    if (!pool) return []
    const groups = getHitDicePoolEntries(pool)
    if (groups.length === 0) {
      return [{
        die: classHitDie.value,
        total: pool.total,
        spent: pool.spent,
        remaining: Math.max(0, pool.total - pool.spent),
        average: averageHitDieValue(classHitDie.value),
      }]
    }
    return groups.map((group) => ({
      die: group.die,
      total: group.total,
      spent: group.spent,
      remaining: Math.max(0, group.total - group.spent),
      average: averageHitDieValue(group.die),
    }))
  })
  /** 汇总视图：总剩余／总上限，供「全部耗尽」判断与既有调用点使用。 */
  const hitDice = computed(() => {
    const groups = hitDiceGroups.value
    if (groups.length === 0) return undefined
    const total = groups.reduce((sum, group) => sum + group.total, 0)
    const spent = groups.reduce((sum, group) => sum + group.spent, 0)
    const remaining = Math.max(0, total - spent)
    return { total, spent, remaining, groups }
  })
  const hitDiceSnapshotAvailable = computed(() => Boolean(ensureState().lastHitDiceSnapshot))

  /**
   * 短休花费生命骰：mode = roll 掷骰（随机骰点）或 average 直接回（骰面平均值）。
   * `die` 指定骰面时只扣该组（兼职角色按骰面记账）；省略时沿用汇总扣减。
   */
  function spendHitDiceAction(count: number, mode: 'roll' | 'average', die?: number): void {
    const state = ensureState()
    const pool = state.hitDice
    if (!pool) return
    const groups = getHitDicePoolEntries(pool)
    const target = die !== undefined ? groups.find((group) => group.die === die) : undefined
    // 指定骰面但池中无该组（旧状态）时按汇总处理，避免操作静默失效。
    const effectiveDie = target?.die ?? (groups.length === 0 ? classHitDie.value : die)
    const remaining = target
      ? Math.max(0, target.total - target.spent)
      : Math.max(0, pool.total - pool.spent)
    const spendCount = Math.min(count, remaining)
    if (spendCount <= 0) {
      operationError.value = effectiveDie === undefined
        ? '生命骰已用完。'
        : `d${effectiveDie} 生命骰已用完。`
      return
    }
    if (effectiveDie === undefined) {
      operationError.value = '请先选择要花费的生命骰类型。'
      return
    }
    const outcomes = Array.from({ length: spendCount }, () => mode === 'roll'
      ? Math.floor(Math.random() * effectiveDie) + 1
      : averageHitDieValue(effectiveDie))
    const next = spendHitDice(state, {
      count: spendCount,
      outcomes,
      conModifier: derived.value.modifiers.con,
      maxHp: maxHp.value,
      ...(target ? { die: effectiveDie } : {}),
    })
    operationError.value = ''
    persist(next)
  }

  function undoHitDice(): void {
    persist(undoHitDiceSpend(ensureState()))
  }

  /** 每职业施法属性（MC-D02）：兼职时并列展示各职业的法术攻击／DC。 */
  const classSpellcastingProfiles = computed(() => getClassSpellcastingProfiles(draft.value))
  /** 已登记的职业、种族及免费施法资源，按草稿规则集解析。 */
  const sessionResources = computed(() => listSessionResources(draft.value, derived.value.modifiers))
  const harvestPhaseOptions = computed(() => getHarvestPhaseOptions(draft.value))
  const harvestPhaseId = computed(() => getHarvestPhaseId(draft.value))
  const canUseBountifulHarvest = computed(() => harvestPhaseOptions.value.length > 0
    && resourceViews.value.some(resource => (resource.id === 'cleric-2024-class-channel-divinity'
      || resource.id === 'paladin-2024-class-channel-divinity' && resource.sharedSources?.includes('牧师'))
      && resource.remaining > 0))
  const eternalWheelSlotOptions = computed(() => {
    const state = ensureState()
    return [7, 8, 9].filter(level => applyEternalWheelRecovery(draft.value, state, level, state.updatedAt) !== undefined)
  })
  const personaOwnedIds = computed(() => getValidPersonaOwnedIds(draft.value))
  const personaOwnedOptions = computed(() => allPersonaOwnedOptions.filter(option => personaOwnedIds.value.includes(option.id)))
  const personaWornOptions = computed(() => allPersonaWornOptions.filter(option => option.requiredOptionIds?.every(id => personaOwnedIds.value.includes(id))))
  const personaWornIds = computed(() => getValidPersonaWornIds(draft.value))
  const personaWornLimit = computed(() => {
    const level = getPersonaBardLevel(draft.value)
    return personaOwnedIds.value.length === 0 ? 0 : level >= 14 ? 2 : 1
  })
  const personaReplacementOptions = computed(() => personaOwnedIds.value.length === 0 ? []
    : allPersonaOwnedOptions.filter(option => !personaOwnedIds.value.includes(option.id)))
  const heroicInspirationCount = computed(() => getHeroicInspirationCount(ensureState()))

  function changeHeroicInspiration(delta: 1 | -1): void {
    const state = ensureState()
    const next = applyHeroicInspirationChange(state, delta)
    if (next !== state) persist(next)
  }

  /** 资源已用/剩余视图。 */
  const resourceViews = computed(() => sessionResources.value.map((resource) => ({
    ...resource,
    used: getResourceUsed(ensureState(), resource.id),
    remaining: Math.max(0, resource.max - getResourceUsed(ensureState(), resource.id)),
  })))

  function changeResource(id: string, delta: number): void {
    const resource = sessionResources.value.find((item) => item.id === id)
    if (!resource) return
    const result = applyResourceChange(ensureState(), id, delta, resource.max)
    operationError.value = result.clamped ? '已达到该资源的数量上限。' : ''
    persist(result.state)
  }

  function calculateRest(current: CharacterDraft, state: SessionState, timing: 'short-rest' | 'long-rest'): SessionState {
    const calculated = deriveCharacter(current)
    const hp = calculated.hitPoints.value
    const resources = listSessionResources(current, calculated.modifiers)
    const depleted = resources.some(resource => resource.id === 'kindred-2024-class-blood'
      && getResourceUsed(state, resource.id) >= resource.max)
    if (timing === 'long-rest' && !depleted) {
      const rested = applyLongRest(state, hp, { ruleset: current.ruleset, clearExhaustion: clearsExhaustionOnLongRest(current) })
      return applyRestRecovery(rested, resources, 'long-rest')
    }
    const pactLevels = getEffectiveSpellSlots(current).filter(slot => slot.pact).map(slot => slot.level)
    const rested = applyShortRest(state, pactLevels, hp, {
      ruleset: current.ruleset,
      exhaustionReduction: getShortRestExhaustionReduction(current),
    })
    const peak = current.classId === 'class-2024-pugilist' && current.targetLevel === 20
      && current.enabledSourceIds.includes('source-2024-tp-pugilist') && !current.multiclass?.classes.some(c => c.classId !== current.classId)
    return applyRestRecovery(peak ? { ...rested, currentHp: Math.min(hp, rested.currentHp + 40) } : rested, resources, 'short-rest')
  }

  function commitHarvestAction(update: (current: CharacterDraft, state: SessionState) => HarvestSessionChange | undefined, error: string): boolean {
    const success = store.commitSessionAndSelections(draft.value.id, (current, stored) => {
      const hp = deriveCharacter(current).hitPoints.value
      const faces = current.ruleset === '5e-2024' ? getHitDiceFaces(current) : undefined
      const state = stored ?? createInitialSessionState(current.id, hp, faces)
      const normalized = clampCurrentHp(faces ? ensureHitDicePool(state, faces) : state, hp)
      return update(current, normalized)
    })
    if (!success) {
      operationError.value = error
      return false
    }
    sessionState.value = SessionStateStorageService.load(draft.value.id)
    operationError.value = ''
    return true
  }

  function rest(timing: 'short-rest' | 'long-rest', phaseId?: string, personaSwap?: { oldOwnedId: string; newOwnedId: string }): boolean {
    if (phaseId !== undefined || harvestPhaseOptions.value.length > 0 || personaSwap) {
      return commitHarvestAction((current, state) => {
        const now = new Date().toISOString()
        if (phaseId === undefined && getHarvestPhaseOptions(current).length > 0) return undefined
        if (personaSwap && (timing !== 'long-rest' || listSessionResources(current, deriveCharacter(current).modifiers)
          .some(resource => resource.id === 'kindred-2024-class-blood' && getResourceUsed(state, resource.id) >= resource.max))) return undefined
        const rested = calculateRest(current, state, timing)
        const phaseChange = phaseId === undefined ? { selections: current.selections, state: rested }
          : changeHarvestForRest(current, rested, phaseId, now)
        if (!phaseChange) return undefined
        return personaSwap ? changePersonaForLongRest({ ...current, selections: phaseChange.selections }, phaseChange.state,
          personaSwap.oldOwnedId, personaSwap.newOwnedId, now) : phaseChange
      }, '无法结算休息，请确认阶段、面具、来源与本地存储后重试。')
    }
    try {
      persist(calculateRest(draft.value, ensureState(), timing))
      operationError.value = ''
      return true
    } catch {
      operationError.value = '无法保存休息，请检查本地存储后重试。'
      return false
    }
  }

  function shortRest(phaseId?: string): boolean {
    return rest('short-rest', phaseId)
  }

  const bloodDepleted = computed(() => resourceViews.value.some(r => r.id === 'kindred-2024-class-blood' && r.remaining === 0))
  function longRest(phaseId?: string, personaSwap?: { oldOwnedId: string; newOwnedId: string }): boolean {
    return rest('long-rest', phaseId, personaSwap)
  }

  function setPersonaWornIds(ids: readonly string[]): boolean {
    return commitHarvestAction((current, state) => {
      const next = applyPersonaWornIds(current, ids, new Date().toISOString())
      return next ? { selections: next.selections, state } : undefined
    }, '无法佩戴人格面具，请确认拥有的面具、数量、来源与本地存储后重试。')
  }

  function useBountifulHarvest(phaseId: string): boolean {
    return commitHarvestAction((current, state) => applyBountifulHarvest(current, state, phaseId, new Date().toISOString()),
      '无法使用五谷丰登，请确认引导神力剩余次数、阶段与来源后重试。')
  }

  function paidRecoveryOptions(resourceId: string): readonly PaidRecoveryOption[] {
    return getPaidRecoveryOptions(draft.value, ensureState(), resourceId)
  }

  function restorePaidResource(resourceId: string, optionId: string): boolean {
    return commitHarvestAction((current, state) => {
      const next = applyPaidResourceRecovery(current, state, resourceId, optionId, new Date().toISOString())
      return next ? { selections: current.selections, state: next } : undefined
    }, '无法恢复资源，请确认费用余额、已用次数、来源与本地存储后重试。')
  }

  function restoreEternalWheel(slotLevel: number): boolean {
    return commitHarvestAction((current, state) => applyEternalWheelRecovery(current, state, slotLevel, new Date().toISOString()),
      '无法恢复永恒之轮，请确认可用法术位、已用次数及来源后重试。')
  }

  function undoRest(): void {
    const snapshot = ensureState().lastRestSnapshot
    if (snapshot?.harvestPhaseChange || snapshot?.personaMaskChange) {
      commitHarvestAction((current, state) => {
        if (!state.lastRestSnapshot) return undefined
        const now = new Date().toISOString()
        const restored = restorePersonaAfterRest(current, state.lastRestSnapshot, now)
        return undoHarvestRest(restored, state, now)
      }, '无法撤回休息及选择，请检查本地存储后重试。')
      return
    }
    persist(restoreLastRest(ensureState()))
  }

  // ---- 金币（写回 adventureGold，与角色卡页共享事实源）----
  const totalGold = computed(() => draft.value.currency.gp + draft.value.adventureGold)

  function changeAdventureGold(adventureGold: number): void {
    store.updateDraftById(draft.value.id, { adventureGold })
  }

  /** 物品变更（新增/调整/删除）写回草稿；复用角色卡页同一套纯函数与事件语义。 */
  function updateInventory(inventory: readonly import('@/types/character').InventoryEntry[]): boolean {
    return store.updateDraftById(draft.value.id, { inventory })
  }

  const currencyInput = ref('')
  const currencyError = ref('')
  function applyCurrency(mode: 'add' | 'set' | 'decrease'): void {
    const raw = currencyInput.value.trim()
    if (!/^-?\d+$/.test(raw)) {
      currencyError.value = '请输入整数金币数'
      return
    }
    const value = Number(raw)
    const startingGold = draft.value.currency.gp
    // decrease 对输入值取绝对值作为扣减量；输入 0 不产生变化。
    const nextGold = mode === 'add'
      ? draft.value.adventureGold + value
      : mode === 'set'
        ? value - startingGold
        : draft.value.adventureGold - Math.abs(value)
    if (startingGold + nextGold < 0) {
      currencyError.value = '金币不能为负'
      return
    }
    changeAdventureGold(nextGold)
    currencyInput.value = ''
    currencyError.value = ''
  }

  return {
    derived,
    className,
    classLabel,
    classSpellcastingProfiles,
    maxHp,
    spellSlots,
    sessionState,
    availableSlots,
    totalGold,
    unpreparedFromBook,
    unpreparedFromBookGroups,
    canPrepareMore,
    togglePrepareSpell,
    canPrepareSpell,
    changeHp,
    changeSpellSlot,
    changeExhaustion,
    toggleStatus,
    hitDice,
    hitDiceGroups,
    hitDiceSnapshotAvailable,
    heroicInspirationCount,
    changeHeroicInspiration,
    bloodDepleted,
    harvestPhaseOptions,
    harvestPhaseId,
    canUseBountifulHarvest,
    useBountifulHarvest,
    eternalWheelSlotOptions,
    personaOwnedOptions,
    personaWornOptions,
    personaWornIds,
    personaWornLimit,
    personaReplacementOptions,
    setPersonaWornIds,
    restoreEternalWheel,
    paidRecoveryOptions,
    restorePaidResource,
    resourceViews,
    changeResource,
    spendHitDice: spendHitDiceAction,
    undoHitDice,
    shortRest,
    longRest,
    undoRest,
    updateInventory,
    operationError,
    currencyInput,
    currencyError,
    applyCurrency,
  } as const
}
