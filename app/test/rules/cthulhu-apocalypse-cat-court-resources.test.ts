import { describe, expect, it } from 'vitest'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-cthulhu-torchlight'
const vision = 'tp-cbt-cleric-apocalypse-visions-of-annihilation'
const nine = 'tp-cbt-warlock-cat-court-nine-lives'
const court = 'tp-cbt-warlock-cat-court-summon-the-coutriers'
const apocalypse = (level: number) => draft2024({ classId: 'class-2024-cleric', subclassId: 'subclass-2024-tp-cbt-cleric-apocalypse', targetLevel: level, enabledSourceIds: [source] })
const cat = (level: number) => draft2024({ classId: 'class-2024-warlock', subclassId: 'subclass-2024-tp-cbt-warlock-cat-court', targetLevel: level, enabledSourceIds: [source] })

describe('天启领域与猫庭计数资源', () => {
  it('毁灭愿景3级按感知调整值，原文无最低一次，长休恢复', () => {
    const draft = apocalypse(3)
    expect(listSessionResources(apocalypse(2), { wis: 3 }).some(item => item.id === vision)).toBe(false)
    expect(listSessionResources(draft, { wis: -1 }).some(item => item.id === vision)).toBe(false)
    expect(listSessionResources(draft, { wis: 0 }).some(item => item.id === vision)).toBe(false)
    const pools = listSessionResources(draft, { wis: 4 })
    expect(pools.find(item => item.id === vision)).toMatchObject({ max: 4, recovery: 'long-rest' })
    const spent = applyResourceChange(createInitialSessionState(draft.id, 10), vision, 1, 4).state
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'short-rest'), vision)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'long-rest'), vision)).toBe(0)
    expect(listSessionResources({ ...draft, enabledSourceIds: [] }, { wis: 4 }).some(item => item.id === vision)).toBe(false)
  })
  it('九命猫10级确为9条共同消耗，长休恢复', () => {
    expect(listSessionResources(cat(9)).some(item => item.id === nine)).toBe(false)
    const draft = cat(10)
    const pools = listSessionResources(draft)
    expect(pools.find(item => item.id === nine)).toMatchObject({ max: 9, recovery: 'long-rest', unit: '条命' })
    const initial = createInitialSessionState(draft.id, 10)
    const spent = [1, 2, 5, 1].reduce((state, amount) => applyResourceChange(state, nine, amount, 9).state, initial)
    expect(getResourceUsed(spent, nine)).toBe(9)
    expect(applyResourceChange(spent, nine, 1, 9).clamped).toBe(true)
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'short-rest'), nine)).toBe(9)
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'long-rest'), nine)).toBe(0)
  })
  it('众臣归位14级独立长休1，不消耗九命或自动恢复契约位', () => {
    expect(listSessionResources(cat(13)).some(item => item.id === court)).toBe(false)
    const draft = cat(14)
    const pools = listSessionResources(draft)
    expect(pools.find(item => item.id === court)).toMatchObject({ max: 1, recovery: 'long-rest' })
    const spent = applyResourceChange(createInitialSessionState(draft.id, 10), court, 1, 1).state
    expect(getResourceUsed(spent, nine)).toBe(0)
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'short-rest'), court)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'long-rest'), court)).toBe(0)
    expect(spent.usedSpellSlots).toEqual({})
    expect(listSessionResources({ ...draft, enabledSourceIds: [] }).some(item => [nine, court].includes(item.id))).toBe(false)
  })
  it('兼职按魔契师职业等级，错父项不授予', () => {
    const draft = cat(14)
    const mixed = { ...draft, classId: 'class-2024-fighter', subclassId: undefined, targetLevel: 17, multiclass: { enabled: true, primaryClassId: 'class-2024-fighter',
      classes: [{ classId: 'class-2024-fighter', level: 3 }, { classId: 'class-2024-warlock', level: 14, subclassId: draft.subclassId }], levelOrder: [] } }
    expect(listSessionResources(mixed).some(item => item.id === court)).toBe(true)
    const below = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: 'class-2024-fighter', level: 4 }, { classId: 'class-2024-warlock', level: 13, subclassId: draft.subclassId }] } }
    expect(listSessionResources(below).some(item => item.id === court)).toBe(false)
    expect(listSessionResources(below).some(item => item.id === nine)).toBe(true)
    expect(listSessionResources({ ...draft, classId: 'class-2024-fighter' }).some(item => [nine, court].includes(item.id))).toBe(false)
  })
})
