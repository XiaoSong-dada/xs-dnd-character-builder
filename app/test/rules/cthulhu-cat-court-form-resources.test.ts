import { describe, expect, it } from 'vitest'
import { listSessionResources, applyResourceChange, applyRestRecovery, getResourceUsed } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-cthulhu-torchlight'
const form = 'tp-cbt-warlock-cat-court-feline-form'
const distraction = 'tp-cbt-warlock-cat-court-vexing-distraction'
const draft = (targetLevel: number) => draft2024({ classId: 'class-2024-warlock', subclassId: 'subclass-2024-tp-cbt-warlock-cat-court', targetLevel, enabledSourceIds: [source] })

describe('猫之形态与魂牵梦萦心难静', () => {
  it('3级与6级解锁，两个池均按魅力至少1且长休恢复', () => {
    expect(listSessionResources(draft(2), { cha: 3 }).some(item => [form, distraction].includes(item.id))).toBe(false)
    expect(listSessionResources(draft(3), { cha: 4 }).find(item => item.id === form)).toMatchObject({ max: 4, recovery: 'long-rest' })
    expect(listSessionResources(draft(5), { cha: 4 }).some(item => item.id === distraction)).toBe(false)
    const pools = listSessionResources(draft(6), { cha: -2 })
    expect(pools.find(item => item.id === form)).toMatchObject({ max: 1, recovery: 'long-rest' })
    expect(pools.find(item => item.id === distraction)).toMatchObject({ max: 1, recovery: 'long-rest' })
  })
  it('两个独立资源可分别消耗且仅长休恢复，关源撤销', () => {
    const current = draft(6)
    const pools = listSessionResources(current, { cha: 3 })
    const usedForm = applyResourceChange(createInitialSessionState(current.id, 10), form, 1, 3).state
    expect(getResourceUsed(usedForm, distraction)).toBe(0)
    const spent = applyResourceChange(usedForm, distraction, 2, 3).state
    const short = applyRestRecovery(spent, pools, 'short-rest')
    expect([form, distraction].map(id => getResourceUsed(short, id))).toEqual([1, 2])
    const long = applyRestRecovery(spent, pools, 'long-rest')
    expect([form, distraction].map(id => getResourceUsed(long, id))).toEqual([0, 0])
    expect(listSessionResources({ ...current, enabledSourceIds: [] }, { cha: 3 }).some(item => [form, distraction].includes(item.id))).toBe(false)
  })
})
