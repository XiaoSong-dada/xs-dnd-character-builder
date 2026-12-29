import { describe, expect, it } from 'vitest'
import { applyHarvestPhase, getHarvestPhaseId } from '@/rules/harvest-phase'
import { changeHarvestForRest, restoreEternalWheel, undoHarvestRest, useBountifulHarvest } from '@/rules/harvest-session'
import { applyLongRest, applyShortRest, createInitialSessionState } from '@/rules/session-state'
import { applyResourceChange, getResourceUsed } from '@/rules/session-resources'
import { draft2024 } from '../fixtures/draft-2024'

const cleric = 'class-2024-cleric'
const paladin = 'class-2024-paladin'
const channel = 'cleric-2024-class-channel-divinity'
const paladinChannel = 'paladin-2024-class-channel-divinity'
const subclass = 'subclass-2024-tp-cm-cleric-harvest'
const sowing = 'tp-cm-cleric-harvest-phase-sowing'
const growing = 'tp-cm-cleric-harvest-phase-growing'
const reaping = 'tp-cm-cleric-harvest-phase-reaping'
const now = '2026-12-23T00:00:00.000Z'
const draft = draft2024({ classId: cleric, subclassId: subclass, targetLevel: 3, enabledSourceIds: ['source-2024-tp-crooked-moon'] })
const ready = applyHarvestPhase(draft, sowing, now)
const initial = createInitialSessionState(draft.id, 10)

describe('丰收领域跑团结算', () => {
  it('休息后切换并撤回，恢复阶段及休息前局内状态', () => {
    const rested = applyLongRest(initial, 20, { ruleset: '5e-2024' })
    const result = changeHarvestForRest(ready, rested, growing, now)
    expect(result?.state.lastRestSnapshot?.harvestPhaseChange).toEqual({ before: sowing, after: growing })
    expect(result?.state.currentHp).toBe(20)
    if (!result) throw new Error('休息未结算')
    const changed = { ...ready, selections: result.selections }
    expect(getHarvestPhaseId(changed)).toBe(growing)
    const undone = undoHarvestRest(changed, result.state, now)
    expect(getHarvestPhaseId({ ...changed, selections: undone.selections })).toBe(sowing)
    expect(undone.state.currentHp).toBe(10)
    expect(undone.state.lastRestSnapshot).toBeUndefined()
  })

  it('初次选择可撤回，保持原阶段时无阶段快照，普通休息仍能撤回', () => {
    const rested = applyShortRest(initial, [], 20, { ruleset: '5e-2024' })
    const first = changeHarvestForRest(draft, rested, sowing, now)
    if (!first) throw new Error('休息未结算')
    expect(first.state.lastRestSnapshot?.harvestPhaseChange).toEqual({ after: sowing })
    const undone = undoHarvestRest({ ...draft, selections: first.selections }, first.state, now)
    expect(undone.selections).toEqual(draft.selections)
    const same = changeHarvestForRest(ready, rested, sowing, now)
    expect(same?.state.lastRestSnapshot?.harvestPhaseChange).toBeUndefined()
    expect(undoHarvestRest(ready, rested, now).selections).toBe(ready.selections)
    expect(changeHarvestForRest(draft, initial, sowing, now)).toBeUndefined()
  })

  it('五谷丰登每次扣一次现有引导神力，同阶段也扣除且不能超支', () => {
    const result = useBountifulHarvest(ready, initial, sowing, now)
    if (!result) throw new Error('五谷丰登未结算')
    expect(result.selections).toBe(ready.selections)
    expect(getResourceUsed(result.state, channel)).toBe(1)
    const second = useBountifulHarvest(ready, result.state, growing, now)
    if (!second) throw new Error('五谷丰登未结算')
    expect(getHarvestPhaseId({ ...ready, selections: second.selections })).toBe(growing)
    expect(getResourceUsed(second.state, channel)).toBe(2)
    expect(useBountifulHarvest(ready, second.state, reaping, now)).toBeUndefined()
    expect(useBountifulHarvest(ready, initial, 'invalid', now)).toBeUndefined()
    const disabled = { ...ready, enabledSourceIds: [] }
    expect(useBountifulHarvest(disabled, initial, growing, now)).toBeUndefined()
    expect(changeHarvestForRest(disabled, applyLongRest(initial, 20), growing, now)).toBeUndefined()
  })

  it('之后使用五谷丰登会失效休息撤回快照，避免撤销已消耗次数', () => {
    const rested = changeHarvestForRest(ready, applyLongRest(initial, 20), growing, now)
    if (!rested) throw new Error('休息未结算')
    const changed = { ...ready, selections: rested.selections }
    const spent = useBountifulHarvest(changed, rested.state, reaping, now)
    if (!spent) throw new Error('五谷丰登未结算')
    const after = { ...changed, selections: spent.selections }
    expect(undoHarvestRest(after, spent.state, now)).toEqual(spent)
    expect(getResourceUsed(spent.state, channel)).toBe(1)
    expect(getHarvestPhaseId(after)).toBe(reaping)
  })

  it('圣武士先入兼职时消耗合并引导神力池', () => {
    const mixed = { ...ready, classId: paladin, subclassId: undefined, targetLevel: 6,
      multiclass: { enabled: true, primaryClassId: paladin, classes: [{ classId: paladin, level: 3 }, { classId: cleric, level: 3, subclassId: subclass }], levelOrder: [] } }
    const spent = applyResourceChange(initial, paladinChannel, 1, 2).state
    const result = useBountifulHarvest(mixed, spent, growing, now)
    expect(result?.state.resourceUsage).toEqual({ [paladinChannel]: 2 })
  })
})


describe('永恒之轮法术位补回', () => {
  const wheel = 'tp-cm-cleric-harvest-eternal-wheel'
  const veteran = { ...ready, targetLevel: 17 }
  const expended = applyResourceChange(initial, wheel, 1, 1).state

  it.each([7, 8, 9])('消耗一个%i环普通法术位，恢复已用资源并撤销旧休息快照', level => {
    const rested = applyShortRest(expended, [], 20, { ruleset: '5e-2024' })
    const result = restoreEternalWheel(veteran, rested, level, now)
    expect(result?.selections).toBe(veteran.selections)
    expect(result?.state.resourceUsage?.[wheel]).toBe(0)
    expect(result?.state.usedSpellSlots).toEqual({ [level]: 1 })
    expect(result?.state.lastRestSnapshot).toBeUndefined()
  })

  it('拒绝未消耗、无剩余法术位、低环级、无源、错误父职业及牧师等级不足', () => {
    expect(restoreEternalWheel(veteran, initial, 7, now)).toBeUndefined()
    expect(restoreEternalWheel(veteran, { ...expended, usedSpellSlots: { 7: 1 } }, 7, now)).toBeUndefined()
    for (const level of [1, 6, 7.5, 10]) expect(restoreEternalWheel(veteran, expended, level, now)).toBeUndefined()
    expect(restoreEternalWheel({ ...veteran, enabledSourceIds: [] }, expended, 7, now)).toBeUndefined()
    expect(restoreEternalWheel({ ...veteran, classId: paladin }, expended, 7, now)).toBeUndefined()
    expect(restoreEternalWheel({ ...veteran, targetLevel: 16 }, expended, 7, now)).toBeUndefined()
  })

  it('兼职使用普通法术位并以牧师自身等级为准', () => {
    const mixed = { ...ready, classId: 'class-2024-warlock', subclassId: undefined, targetLevel: 20,
      multiclass: { enabled: true, primaryClassId: 'class-2024-warlock', classes: [{ classId: 'class-2024-warlock', level: 3 }, { classId: cleric, level: 17, subclassId: subclass }], levelOrder: [] } }
    const result = restoreEternalWheel(mixed, expended, 9, now)
    expect(result?.state.usedSpellSlots).toEqual({ 9: 1 })
    const below = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: 'class-2024-warlock', level: 4 }, { classId: cleric, level: 16, subclassId: subclass }] } }
    expect(restoreEternalWheel(below, expended, 7, now)).toBeUndefined()
  })
})
