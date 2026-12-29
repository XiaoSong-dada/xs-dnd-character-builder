import { describe, expect, it } from 'vitest'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import type { CharacterDraft } from '@/types/character'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-cthulhu-torchlight'
const ward = 'tp-cbt-paladin-guardian-ward-of-the-guardian'
const surge = 'tp-cbt-druid-symbiosis-surge-of-sustenance'
const presence = 'tp-cbt-fighter-hero-bolstering-presence'
const durable = 'tp-cbt-fighter-hero-durable-presence'
const character = (classSlug: string, subclassSlug: string, targetLevel: number) => draft2024({ classId: `class-2024-${classSlug}`,
  subclassId: `subclass-2024-tp-cbt-${classSlug}-${subclassSlug}`, targetLevel, enabledSourceIds: [source] })
const resources = (draft: CharacterDraft, cha = 3) => listSessionResources(draft, { cha })

describe('守护之誓、共生结社及英雄资源', () => {
  it('15级御者之护按魅力最少1次、长休恢复', () => {
    expect(resources(character('paladin', 'guardian', 14)).find(item => item.id === ward)).toBeUndefined()
    const draft = character('paladin', 'guardian', 15)
    expect(resources(draft, -2).find(item => item.id === ward)).toMatchObject({ max: 1, recovery: 'long-rest' })
    const pools = resources(draft, 4)
    expect(pools.find(item => item.id === ward)).toMatchObject({ max: 4, recovery: 'long-rest' })
    const spent = applyResourceChange(createInitialSessionState(draft.id, 10), ward, 2, 4).state
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'short-rest'), ward)).toBe(2)
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'long-rest'), ward)).toBe(0)
    expect(resources({ ...draft, enabledSourceIds: [] }).some(item => item.id === ward)).toBe(false)
  })
  it('14级生机迸发长休一次，独立于既有荒野变形池', () => {
    expect(resources(character('druid', 'symbiosis', 13)).some(item => item.id === surge)).toBe(false)
    const draft = character('druid', 'symbiosis', 14)
    const pools = resources(draft)
    expect(pools.find(item => item.id === surge)).toMatchObject({ max: 1, recovery: 'long-rest' })
    const spent = applyResourceChange(createInitialSessionState(draft.id, 10), surge, 1, 1).state
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'short-rest'), surge)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'long-rest'), surge)).toBe(0)
    expect(resources({ ...draft, enabledSourceIds: [] }).some(item => item.id === surge)).toBe(false)
  })
  it('英雄3级激励之仪长休恢复，15级同一个池改为短休恢复', () => {
    expect(resources(character('fighter', 'hero', 2)).some(item => item.id === presence)).toBe(false)
    expect(resources(character('fighter', 'hero', 3), -1).find(item => item.id === presence)).toMatchObject({ max: 1, recovery: 'long-rest' })
    const before = character('fighter', 'hero', 14)
    const after = { ...before, targetLevel: 15 }
    const firstPools = resources(before, 4)
    const afterPools = resources(after, 4)
    expect(firstPools.find(item => item.id === presence)).toMatchObject({ max: 4, recovery: 'long-rest' })
    expect(afterPools.find(item => item.id === presence)).toMatchObject({ max: 4, recovery: 'short-rest' })
    expect(afterPools.filter(item => item.id === presence || item.id === durable)).toHaveLength(1)
    const spent = applyResourceChange(createInitialSessionState(before.id, 10), presence, 2, 4).state
    expect(getResourceUsed(applyRestRecovery(spent, firstPools, 'short-rest'), presence)).toBe(2)
    expect(getResourceUsed(applyRestRecovery(spent, afterPools, 'short-rest'), presence)).toBe(0)
    expect(getResourceUsed(applyRestRecovery(spent, firstPools, 'long-rest'), presence)).toBe(0)
  })
  it('兼职按实际职业等级，关源和错父职业均撤销特性次数', () => {
    const draft = character('fighter', 'hero', 15)
    const mixed = { ...draft, classId: 'class-2024-bard', subclassId: undefined, targetLevel: 19, multiclass: { enabled: true, primaryClassId: 'class-2024-bard',
      classes: [{ classId: 'class-2024-bard', level: 4 }, { classId: 'class-2024-fighter', level: 15, subclassId: draft.subclassId }], levelOrder: [] } }
    expect(resources(mixed).find(item => item.id === presence)?.recovery).toBe('short-rest')
    const below = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: 'class-2024-bard', level: 5 }, { classId: 'class-2024-fighter', level: 14, subclassId: draft.subclassId }] } }
    expect(resources(below).find(item => item.id === presence)?.recovery).toBe('long-rest')
    expect(resources({ ...mixed, enabledSourceIds: [] }).some(item => item.id === presence)).toBe(false)
    expect(resources({ ...draft, classId: 'class-2024-bard' }).some(item => item.id === presence)).toBe(false)
  })
})
