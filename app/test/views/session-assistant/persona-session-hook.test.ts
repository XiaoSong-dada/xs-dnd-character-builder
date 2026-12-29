import { createPinia, setActivePinia } from 'pinia'
import { computed, effectScope } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { applyHarvestPhase } from '@/rules/harvest-phase'
import { PERSONA_OWNED_CHECKPOINT_ID, PERSONA_WORN_CHECKPOINT_ID } from '@/rules/persona-mask-selection'
import { deriveCharacter } from '@/rules/derive'
import { listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { DraftStorageService } from '@/services/draft-storage'
import { SessionStateStorageService } from '@/services/session-state-storage'
import { useCharacterDraftsStore } from '@/stores/character-drafts'
import { useSessionPanel } from '@/views/session-assistant/hooks/useSessionPanel'
import type { CharacterDraft } from '@/types/character'
import { draft2024, selection } from '../../fixtures/draft-2024'

const now = '2026-12-23T00:00:00.000Z'
const bard = 'class-2024-bard'
const cleric = 'class-2024-cleric'
const kindred = 'class-2024-kindred'
const subclass = 'subclass-2024-tp-vss-bard-persona'
const harvest = 'subclass-2024-tp-cm-cleric-harvest'
const harvestSource = 'source-2024-tp-crooked-moon'
const source = 'source-2024-tp-valdas-spire'
const sowing = 'tp-cm-cleric-harvest-phase-sowing'
const growing = 'tp-cm-cleric-harvest-phase-growing'
const oldOwnedId = 'tp-vss-bard-persona-owned-archmage'
const newOwnedId = 'tp-vss-bard-persona-owned-devil'
const swap = { oldOwnedId, newOwnedId }
const wornArchmage = 'tp-vss-bard-persona-worn-archmage'
const wornGladiator = 'tp-vss-bard-persona-worn-gladiator'
const owned = [oldOwnedId, 'tp-vss-bard-persona-owned-gladiator', 'tp-vss-bard-persona-owned-hierophant']
const draft = draft2024({ classId: bard, subclassId: subclass, targetLevel: 3, enabledSourceIds: [source], selections: [
  selection(PERSONA_OWNED_CHECKPOINT_ID, owned), selection(PERSONA_WORN_CHECKPOINT_ID, [wornArchmage]),
] })

function setup(current: CharacterDraft) {
  DraftStorageService.saveAll([current])
  const store = useCharacterDraftsStore()
  const scope = effectScope()
  const ref = computed(() => store.drafts.find(entry => entry.id === current.id) ?? current)
  const panel = scope.run(() => useSessionPanel(ref))
  if (!panel) throw new Error('缺少面板')
  return { panel, store, scope }
}

describe('人格面具跑团 hook', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('佩戴或摘下面具，长休可不替换；无效来源和非法佩戴拒绝', () => {
    const { panel, store, scope } = setup(draft)
    expect(panel.personaOwnedOptions.value.map(option => option.id)).toEqual(expect.arrayContaining(owned))
    expect(panel.personaWornOptions.value).toHaveLength(3)
    expect(panel.personaReplacementOptions.value).toHaveLength(6)
    expect(panel.personaWornLimit.value).toBe(1)
    expect(panel.setPersonaWornIds([wornGladiator])).toBe(true)
    expect(panel.personaWornIds.value).toEqual([wornGladiator])
    expect(panel.setPersonaWornIds([])).toBe(true)
    expect(panel.personaWornIds.value).toEqual([])
    expect(panel.setPersonaWornIds([wornArchmage, wornGladiator])).toBe(false)
    expect(panel.longRest()).toBe(true)
    expect(SessionStateStorageService.load(draft.id)?.lastRestSnapshot?.personaMaskChange).toBeUndefined()
    store.updateDraftById(draft.id, { enabledSourceIds: [] })
    expect(panel.setPersonaWornIds([wornGladiator])).toBe(false)
    expect(panel.longRest(undefined, swap)).toBe(false)
    expect(panel.operationError.value).not.toBe('')
    scope.stop()
  })

  it('牧师与吟游诗人兼职长休同时切换阶段与一副面具，撤回时一并还原', () => {
    const mixed = applyHarvestPhase({ ...draft, enabledSourceIds: [source, harvestSource], targetLevel: 6,
      multiclass: { enabled: true, primaryClassId: bard, classes: [{ classId: bard, level: 3, subclassId: subclass }, { classId: cleric, level: 3, subclassId: harvest }], levelOrder: [] } }, sowing, now)
    const { panel, scope } = setup(mixed)
    expect(panel.longRest(growing, swap)).toBe(true)
    expect(panel.harvestPhaseId.value).toBe(growing)
    expect(panel.personaOwnedOptions.value.map(option => option.id)).toContain(newOwnedId)
    expect(panel.personaWornIds.value).toEqual([])
    expect(panel.sessionState.value?.lastRestSnapshot?.harvestPhaseChange).toEqual({ before: sowing, after: growing })
    expect(panel.sessionState.value?.lastRestSnapshot?.personaMaskChange?.beforeWorn).toEqual([wornArchmage])
    panel.undoRest()
    expect(panel.harvestPhaseId.value).toBe(sowing)
    expect(panel.personaOwnedOptions.value.map(option => option.id)).toContain(oldOwnedId)
    expect(panel.personaWornIds.value).toEqual([wornArchmage])
    expect(panel.sessionState.value?.lastRestSnapshot).toBeUndefined()
    scope.stop()
  })

  it('血族鲜血耗尽导致长休退化时拒绝面具替换；普通休息仍可执行', () => {
    const mixed = { ...draft, targetLevel: 6, enabledSourceIds: [source, 'source-2024-tp-vtm'], multiclass: { enabled: true, primaryClassId: bard,
      classes: [{ classId: bard, level: 3, subclassId: subclass }, { classId: kindred, level: 3, subclassId: 'subclass-2024-kindred-brujah' }], levelOrder: [] } }
    const blood = listSessionResources(mixed, deriveCharacter(mixed).modifiers).find(resource => resource.id === 'kindred-2024-class-blood')
    if (!blood) throw new Error('无鲜血池')
    SessionStateStorageService.save({ ...createInitialSessionState(draft.id, 5), resourceUsage: { [blood.id]: blood.max } })
    const { panel, scope } = setup(mixed)
    expect(panel.bloodDepleted.value).toBe(true)
    expect(panel.longRest(undefined, swap)).toBe(false)
    expect(SessionStateStorageService.load(draft.id)?.lastRestSnapshot).toBeUndefined()
    expect(panel.longRest()).toBe(true)
    expect(panel.sessionState.value?.currentHp).toBe(5)
    expect(panel.personaWornIds.value).toEqual([wornArchmage])
    scope.stop()
  })
})
