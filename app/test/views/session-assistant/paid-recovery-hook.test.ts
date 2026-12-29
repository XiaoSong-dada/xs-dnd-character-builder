import { createPinia, setActivePinia } from 'pinia'
import { computed, effectScope, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createInitialSessionState } from '@/rules/session-state'
import { DraftStorageService } from '@/services/draft-storage'
import { SessionStateStorageService } from '@/services/session-state-storage'
import { useCharacterDraftsStore } from '@/stores/character-drafts'
import { useSessionPanel } from '@/views/session-assistant/hooks/useSessionPanel'
import { draft2024 } from '../../fixtures/draft-2024'

const resource = 'tp-cbt-monk-skybalance-seeker'
const pool = 'monk-2024-class-monks-focus'
const optionId = 'resource:' + pool
const draft = draft2024({ classId: 'class-2024-monk', subclassId: 'subclass-2024-tp-cbt-monk-skybalance', targetLevel: 3,
  enabledSourceIds: ['source-2024-tp-cthulhu-torchlight'] })
const state = { ...createInitialSessionState(draft.id, 10), resourceUsage: { [resource]: 1, [pool]: 2 } }

describe('付费补回跑团 hook', () => {
  beforeEach(() => {
    localStorage.clear()
    DraftStorageService.saveAll([draft])
    SessionStateStorageService.save(state)
    setActivePinia(createPinia())
  })

  it('原子扣除实际点数并刷新已用资源及可恢复选项', () => {
    const store = useCharacterDraftsStore()
    const scope = effectScope()
    const panel = scope.run(() => useSessionPanel(computed(() => store.drafts[0]!)))
    if (!panel) throw new Error('缺少面板')
    const options = computed(() => panel.paidRecoveryOptions(resource))
    expect(options.value).toEqual([expect.objectContaining({ id: optionId })])
    expect(panel.restorePaidResource(resource, optionId)).toBe(true)
    expect(SessionStateStorageService.load(draft.id)?.resourceUsage).toEqual({ [resource]: 0, [pool]: 3 })
    expect(panel.sessionState.value?.resourceUsage).toEqual({ [resource]: 0, [pool]: 3 })
    expect(store.drafts[0]?.selections).toEqual(draft.selections)
    expect(options.value).toEqual([])
    panel.changeResource(resource, 1)
    expect(options.value).toEqual([])
    panel.changeResource(pool, -1)
    expect(options.value).toHaveLength(1)
    store.updateDraftById(draft.id, { enabledSourceIds: [] })
    expect(options.value).toEqual([])
    scope.stop()
  })

  it('确认时重新读取持久状态与草稿，拒绝耗尽余额及关闭来源', () => {
    const store = useCharacterDraftsStore()
    const scope = effectScope()
    const panel = scope.run(() => useSessionPanel(ref(draft)))
    if (!panel) throw new Error('缺少面板')
    const exhausted = { ...state, resourceUsage: { [resource]: 1, [pool]: 3 } }
    SessionStateStorageService.save(exhausted)
    expect(panel.restorePaidResource(resource, optionId)).toBe(false)
    expect(SessionStateStorageService.load(draft.id)).toEqual(exhausted)
    SessionStateStorageService.save(state)
    store.updateDraftById(draft.id, { enabledSourceIds: [] })
    const disabledState = SessionStateStorageService.load(draft.id)
    expect(panel.restorePaidResource(resource, optionId)).toBe(false)
    expect(panel.operationError.value).not.toBe('')
    expect(SessionStateStorageService.load(draft.id)).toEqual(disabledState)
    scope.stop()
  })

  it('保存失败时持久状态、草稿及面板原值均保留', () => {
    const store = useCharacterDraftsStore()
    const scope = effectScope()
    const panel = scope.run(() => useSessionPanel(computed(() => store.drafts[0]!)))
    if (!panel) throw new Error('缺少面板')
    const before = panel.sessionState.value
    const beforeDraft = store.drafts[0]
    const save = vi.spyOn(DraftStorageService, 'saveAll').mockImplementationOnce(() => { throw new Error('保存失败') })
    expect(panel.restorePaidResource(resource, optionId)).toBe(false)
    expect(panel.operationError.value).not.toBe('')
    expect(panel.sessionState.value).toEqual(before)
    expect(SessionStateStorageService.load(draft.id)).toEqual(state)
    expect(store.drafts[0]).toEqual(beforeDraft)
    save.mockRestore()
    scope.stop()
  })
})
