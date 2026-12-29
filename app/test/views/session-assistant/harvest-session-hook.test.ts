import { createPinia, setActivePinia } from 'pinia'
import { computed, effectScope, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { applyHarvestPhase } from '@/rules/harvest-phase'
import { createInitialSessionState } from '@/rules/session-state'
import { DraftStorageService } from '@/services/draft-storage'
import { SessionStateStorageService } from '@/services/session-state-storage'
import { useCharacterDraftsStore } from '@/stores/character-drafts'
import { useSessionPanel } from '@/views/session-assistant/hooks/useSessionPanel'
import { draft2024 } from '../../fixtures/draft-2024'

const sowing = 'tp-cm-cleric-harvest-phase-sowing'
const growing = 'tp-cm-cleric-harvest-phase-growing'
const reaping = 'tp-cm-cleric-harvest-phase-reaping'
const channel = 'cleric-2024-class-channel-divinity'
const now = '2026-12-23T00:00:00.000Z'
const draft = applyHarvestPhase(draft2024({ classId: 'class-2024-cleric', subclassId: 'subclass-2024-tp-cm-cleric-harvest', targetLevel: 3,
  enabledSourceIds: ['source-2024-tp-crooked-moon'] }), sowing, now)

describe('丰收领域跑团 hook', () => {
  beforeEach(() => {
    localStorage.clear()
    DraftStorageService.saveAll([draft])
    setActivePinia(createPinia())
  })

  it('休息、撤回和五谷丰登同次保存阶段及局内状态', () => {
    const store = useCharacterDraftsStore()
    const scope = effectScope()
    const current = computed(() => store.drafts.find(entry => entry.id === draft.id) ?? draft)
    const panel = scope.run(() => useSessionPanel(current))
    if (!panel) throw new Error('缺少面板')
    expect(panel.harvestPhaseOptions.value).toHaveLength(3)
    expect(panel.harvestPhaseId.value).toBe(sowing)
    expect(panel.canUseBountifulHarvest.value).toBe(true)
    expect(panel.shortRest()).toBe(false)
    expect(panel.longRest(growing)).toBe(true)
    expect(panel.harvestPhaseId.value).toBe(growing)
    expect(SessionStateStorageService.load(draft.id)?.lastRestSnapshot?.harvestPhaseChange).toEqual({ before: sowing, after: growing })
    panel.undoRest()
    expect(panel.harvestPhaseId.value).toBe(sowing)
    expect(panel.useBountifulHarvest(reaping)).toBe(true)
    expect(panel.harvestPhaseId.value).toBe(reaping)
    expect(panel.sessionState.value?.resourceUsage?.[channel]).toBe(1)
    expect(panel.useBountifulHarvest(reaping)).toBe(true)
    expect(panel.canUseBountifulHarvest.value).toBe(false)
    expect(panel.useBountifulHarvest(growing)).toBe(false)
    expect(panel.operationError.value).not.toBe('')
    scope.stop()
  })

  it('确认弹窗后使用最新草稿和持久局内数据拒绝无效来源或耗尽的资源', () => {
    const store = useCharacterDraftsStore()
    const scope = effectScope()
    const panel = scope.run(() => useSessionPanel(ref(draft)))
    if (!panel) throw new Error('缺少面板')
    SessionStateStorageService.save({ ...createInitialSessionState(draft.id, 10), resourceUsage: { [channel]: 2 } })
    expect(panel.useBountifulHarvest(growing)).toBe(false)
    store.updateDraftById(draft.id, { enabledSourceIds: [] })
    expect(panel.longRest(growing)).toBe(false)
    expect(SessionStateStorageService.load(draft.id)?.lastRestSnapshot).toBeUndefined()
    expect(SessionStateStorageService.load(draft.id)?.resourceUsage?.[channel]).toBe(2)
    scope.stop()
  })

  it('永恒之轮只列出可用高环法术位，提交恢复资源并扣除实际法术位', () => {
    const store = useCharacterDraftsStore()
    store.updateDraftById(draft.id, { targetLevel: 17 })
    const wheel = 'tp-cm-cleric-harvest-eternal-wheel'
    SessionStateStorageService.save({ ...createInitialSessionState(draft.id, 10), resourceUsage: { [wheel]: 1 }, usedSpellSlots: { 7: 1 } })
    const scope = effectScope()
    const current = computed(() => store.drafts.find(entry => entry.id === draft.id) ?? draft)
    const panel = scope.run(() => useSessionPanel(current))
    if (!panel) throw new Error('缺少面板')
    expect(panel.eternalWheelSlotOptions.value).toEqual([8, 9])
    expect(panel.restoreEternalWheel(7)).toBe(false)
    expect(panel.restoreEternalWheel(8)).toBe(true)
    expect(panel.eternalWheelSlotOptions.value).toEqual([])
    expect(panel.sessionState.value?.resourceUsage?.[wheel]).toBe(0)
    expect(SessionStateStorageService.load(draft.id)?.usedSpellSlots).toEqual({ 7: 1, 8: 1 })
    panel.changeResource(wheel, 1)
    expect(panel.eternalWheelSlotOptions.value).toEqual([9])
    store.updateDraftById(draft.id, { enabledSourceIds: [] })
    expect(panel.restoreEternalWheel(9)).toBe(false)
    expect(panel.eternalWheelSlotOptions.value).toEqual([])
    expect(panel.operationError.value).not.toBe('')
    expect(SessionStateStorageService.load(draft.id)?.usedSpellSlots[9]).toBeUndefined()
    scope.stop()
  })

  it('原子保存失败时提示错误并保留原显示与持久状态', () => {
    const store = useCharacterDraftsStore()
    const scope = effectScope()
    const current = computed(() => store.drafts.find(entry => entry.id === draft.id) ?? draft)
    const panel = scope.run(() => useSessionPanel(current))
    if (!panel) throw new Error('缺少面板')
    const save = vi.spyOn(SessionStateStorageService, 'save').mockImplementationOnce(() => { throw new Error('存储失败') })
    expect(panel.longRest(growing)).toBe(false)
    expect(panel.harvestPhaseId.value).toBe(sowing)
    expect(panel.operationError.value).not.toBe('')
    expect(SessionStateStorageService.load(draft.id)).toBeUndefined()
    save.mockRestore()
    scope.stop()
  })
})
