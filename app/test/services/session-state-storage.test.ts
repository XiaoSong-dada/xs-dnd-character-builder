import { beforeEach, describe, expect, it } from 'vitest'

import { applyShortRest, createInitialSessionState } from '@/rules/session-state'
import { SESSION_STATES_KEY, SessionStateStorageService } from '@/services/session-state-storage'

describe('跑团局内状态存储（B10-04）', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('按草稿 id 隔离保存并在刷新后恢复', () => {
    SessionStateStorageService.save({
      ...createInitialSessionState('draft-a', 30),
      resourceUsage: { rage: 1 },
    })
    SessionStateStorageService.save(createInitialSessionState('draft-b', 40))

    expect(SessionStateStorageService.load('draft-a')).toMatchObject({ currentHp: 30, resourceUsage: { rage: 1 } })
    expect(SessionStateStorageService.load('draft-b')?.currentHp).toBe(40)
    expect(SessionStateStorageService.loadAll()).toHaveLength(2)
  })

  it('重复保存覆盖同一草稿，remove 只移除目标草稿', () => {
    SessionStateStorageService.save(createInitialSessionState('draft-a', 30))
    SessionStateStorageService.save(createInitialSessionState('draft-a', 25))
    expect(SessionStateStorageService.load('draft-a')?.currentHp).toBe(25)

    SessionStateStorageService.save(createInitialSessionState('draft-b', 40))
    SessionStateStorageService.remove('draft-a')
    expect(SessionStateStorageService.load('draft-a')).toBeUndefined()
    expect(SessionStateStorageService.load('draft-b')?.currentHp).toBe(40)
  })

  it.each([{ before: 'sowing', after: 'growing' }, { after: 'reaping' }])('保存并恢复休息阶段变化 %j', (harvestPhaseChange) => {
    const state = applyShortRest(createInitialSessionState('draft-a', 30), [], 30)
    if (!state.lastRestSnapshot) throw new Error('缺少休息快照')
    SessionStateStorageService.save({ ...state, lastRestSnapshot: { ...state.lastRestSnapshot, harvestPhaseChange } })

    expect(SessionStateStorageService.load('draft-a')?.lastRestSnapshot?.harvestPhaseChange).toEqual(harvestPhaseChange)
  })

  it.each([null, 'invalid', {}, { after: 1 }, { before: 1, after: 'growing' }])('忽略无效的休息阶段变化 %j 并保留旧快照', (harvestPhaseChange) => {
    const state = applyShortRest(createInitialSessionState('draft-a', 30), [], 30)
    localStorage.setItem(SESSION_STATES_KEY, JSON.stringify([
      { ...state, lastRestSnapshot: { ...state.lastRestSnapshot, harvestPhaseChange } },
      { ...state, draftId: 'draft-b' },
    ]))

    expect(SessionStateStorageService.load('draft-a')).toEqual(state)
    expect(SessionStateStorageService.load('draft-b')).toEqual({ ...state, draftId: 'draft-b' })
  })

  const personaMaskChange = {
    beforeOwned: ['angel', 'archmage', 'faceless'], afterOwned: ['angel', 'archmage', 'devil'],
    beforeWorn: ['faceless'], afterWorn: [],
  }
  const harvestPhaseChange = { before: 'sowing', after: 'growing' }

  it('面具休息快照可与丰收阶段快照一起保存并恢复，老快照保持原有字段', () => {
    const state = applyShortRest(createInitialSessionState('draft-a', 30), [], 30)
    if (!state.lastRestSnapshot) throw new Error('缺少休息快照')
    const updated = { ...state, lastRestSnapshot: { ...state.lastRestSnapshot, personaMaskChange, harvestPhaseChange } }
    const old = { ...state, draftId: 'draft-b' }
    SessionStateStorageService.save(updated)
    SessionStateStorageService.save(old)

    expect(SessionStateStorageService.load('draft-a')).toEqual(updated)
    expect(SessionStateStorageService.load('draft-b')).toEqual(old)
  })

  it.each([
    null, 'invalid', {}, { ...personaMaskChange, beforeOwned: [1] },
    { ...personaMaskChange, afterOwned: null }, { ...personaMaskChange, beforeWorn: 'faceless' },
    { ...personaMaskChange, afterWorn: [{ id: 'devil' }] },
  ])('忽略无效面具休息变化 %j，保留兑现正常的丰收及历史快照', (invalidPersona) => {
    const state = applyShortRest(createInitialSessionState('draft-a', 30), [], 30)
    localStorage.setItem(SESSION_STATES_KEY, JSON.stringify([
      { ...state, lastRestSnapshot: { ...state.lastRestSnapshot, personaMaskChange: invalidPersona, harvestPhaseChange } },
      { ...state, draftId: 'draft-b', lastRestSnapshot: { ...state.lastRestSnapshot, personaMaskChange, harvestPhaseChange: null } },
    ]))
    expect(SessionStateStorageService.load('draft-a')).toEqual({ ...state, lastRestSnapshot: { ...state.lastRestSnapshot, harvestPhaseChange } })
    expect(SessionStateStorageService.load('draft-b')).toEqual({ ...state, draftId: 'draft-b', lastRestSnapshot: { ...state.lastRestSnapshot, personaMaskChange } })
  })
})
