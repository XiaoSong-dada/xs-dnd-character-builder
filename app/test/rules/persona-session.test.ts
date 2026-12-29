import { describe, expect, it } from 'vitest'
import { changePersonaForLongRest, restorePersonaAfterRest } from '@/rules/persona-session'
import { applyPersonaWornIds, getValidPersonaOwnedIds, getValidPersonaWornIds, PERSONA_OWNED_CHECKPOINT_ID, PERSONA_WORN_CHECKPOINT_ID } from '@/rules/persona-mask-selection'
import { applyLongRest, createInitialSessionState } from '@/rules/session-state'
import { SessionStateStorageService } from '@/services/session-state-storage'
import { draft2024, selection } from '../fixtures/draft-2024'

const now = '2026-12-23T00:00:00.000Z'
const owned = ['archmage', 'hierophant', 'faceless', 'angel', 'gladiator'].map(mask => `tp-vss-bard-persona-owned-${mask}`)
const worn = ['archmage', 'hierophant'].map(mask => `tp-vss-bard-persona-worn-${mask}`)
const oldMask = 'tp-vss-bard-persona-owned-archmage'
const newMask = 'tp-vss-bard-persona-owned-devil'
const history = { ...selection(PERSONA_WORN_CHECKPOINT_ID, worn), invalidatedAt: now }
const other = selection('other', ['other-option'])
const draft = draft2024({ classId: 'class-2024-bard', subclassId: 'subclass-2024-tp-vss-bard-persona', targetLevel: 14,
  enabledSourceIds: ['source-2024-tp-valdas-spire'], selections: [selection(PERSONA_OWNED_CHECKPOINT_ID, owned), selection(PERSONA_WORN_CHECKPOINT_ID, worn), history, other] })
const initial = createInitialSessionState(draft.id, 10)
const rested = applyLongRest(initial, 20, { ruleset: '5e-2024' })

describe('假面学院长休替换及撤回', () => {
  it('记录前后拥有与佩戴并保留同次丰收快照及其他选择', () => {
    if (!rested.lastRestSnapshot) throw new Error('缺少休息快照')
    const harvestPhaseChange = { before: 'phase1', after: 'phase2' }
    const result = changePersonaForLongRest(draft, { ...rested, lastRestSnapshot: { ...rested.lastRestSnapshot, harvestPhaseChange } }, oldMask, newMask, now)
    if (!result) throw new Error('面具替换失败')
    const changed = { ...draft, selections: result.selections }
    const afterOwned = owned.map(id => id === oldMask ? newMask : id)
    expect(getValidPersonaOwnedIds(changed)).toEqual(afterOwned)
    expect(getValidPersonaWornIds(changed)).toEqual(worn.slice(1))
    expect(result.state.lastRestSnapshot?.harvestPhaseChange).toEqual(harvestPhaseChange)
    expect(result.state.lastRestSnapshot?.personaMaskChange).toEqual({ beforeOwned: owned, beforeWorn: worn, afterOwned, afterWorn: worn.slice(1) })
    expect(result.selections).toContain(history)
    expect(result.selections).toContain(other)
    SessionStateStorageService.save(result.state)
    const reloaded = SessionStateStorageService.load(draft.id)
    expect(reloaded?.lastRestSnapshot?.personaMaskChange).toEqual(result.state.lastRestSnapshot?.personaMaskChange)
    expect(reloaded?.lastRestSnapshot?.harvestPhaseChange).toEqual(harvestPhaseChange)
    const restored = restorePersonaAfterRest(changed, reloaded?.lastRestSnapshot, now)
    SessionStateStorageService.remove(draft.id)
    expect(getValidPersonaOwnedIds(restored)).toEqual(owned)
    expect(getValidPersonaWornIds(restored)).toEqual(worn)
    expect(restored.selections).toContain(history)
    expect(restored.selections).toContain(other)
  })

  it('拒绝缺快照、错角色、非法来源、重复同次替换和不合法选项', () => {
    expect(changePersonaForLongRest(draft, initial, oldMask, newMask, now)).toBeUndefined()
    expect(changePersonaForLongRest(draft, { ...rested, draftId: 'other' }, oldMask, newMask, now)).toBeUndefined()
    expect(changePersonaForLongRest({ ...draft, enabledSourceIds: [] }, rested, oldMask, newMask, now)).toBeUndefined()
    expect(changePersonaForLongRest(draft, rested, oldMask, owned[1] ?? '', now)).toBeUndefined()
    const result = changePersonaForLongRest(draft, rested, oldMask, newMask, now)
    if (!result) throw new Error('面具替换失败')
    expect(changePersonaForLongRest({ ...draft, selections: result.selections }, result.state, newMask, oldMask, now)).toBeUndefined()
  })

  it('之后手动改佩戴、来源失效或快照缺失时保持原状', () => {
    const result = changePersonaForLongRest(draft, rested, oldMask, newMask, now)
    if (!result) throw new Error('面具替换失败')
    const changed = { ...draft, selections: result.selections }
    const later = applyPersonaWornIds(changed, ['tp-vss-bard-persona-worn-devil'], now)
    if (!later) throw new Error('手动佩戴失败')
    expect(restorePersonaAfterRest(later, result.state.lastRestSnapshot, now)).toBe(later)
    const disabled = { ...changed, enabledSourceIds: [] }
    expect(restorePersonaAfterRest(disabled, result.state.lastRestSnapshot, now)).toBe(disabled)
    expect(restorePersonaAfterRest(changed, undefined, now)).toBe(changed)
  })
})
