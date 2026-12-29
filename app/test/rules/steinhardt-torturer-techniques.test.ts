import { describe, expect, it } from 'vitest'

import { deriveCharacter } from '@/rules/derive'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { getRulesRepository } from '@/rules/repositories'
import { draft2024 } from '../fixtures/draft-2024'
import type { CharacterDraft } from '@/types/character'

const source = 'source-2024-tp-steinhardt'
const ranger = 'class-2024-ranger'
const subclass = 'subclass-2024-tp-sh-ranger-torture'
const parent = 'tp-sh-ranger-torture-torturer-techniques'
const slugs = ['combing', 'enucleation', 'hamstringing', 'nerve-scraping', 'throat-chop', 'tympanic-rupture']
const ids = slugs.map(slug => `${parent}-${slug}`)
const names = ['梳毛', '剜目', '挑筋', '神经剥离', '割喉', '击破鼓膜'].map(name => `酷刑技法：${name}`)
const draft = draft2024({ classId: ranger, subclassId: subclass, targetLevel: 3, enabledSourceIds: [source] })

function resources(current: CharacterDraft) {
  return listSessionResources(current, deriveCharacter(current).modifiers)
}

describe('酷刑密会六种独立技法次数', () => {
  it('3级习得全部六技法，各两次长休，父特性保留统一机制说明', () => {
    const features = getRulesRepository('5e-2024').getSubclass(subclass)?.features ?? []
    expect(features.find(feature => feature.id === parent)?.resource).toBeUndefined()
    expect(features.find(feature => feature.id === parent)?.description).toContain('每种每回合限一次')
    const techniques = resources(draft).filter(resource => ids.includes(resource.id))
    expect(techniques.map(item => item.id)).toEqual(ids)
    expect(techniques.map(item => item.name)).toEqual(names)
    for (const resource of techniques) expect(resource).toMatchObject({ max: 2, recovery: 'long-rest' })
    expect(resources(draft).some(item => item.id === parent)).toBe(false)
    expect(resources({ ...draft, targetLevel: 2 }).some(item => ids.includes(item.id))).toBe(false)
    expect(resources({ ...draft, enabledSourceIds: [] }).some(item => ids.includes(item.id))).toBe(false)
  })

  it('使用一个技法不会消费其他技法、宿敌或法术位；短休不回、长休各回满', () => {
    const available = resources(draft)
    let state = createInitialSessionState(draft.id, 20)
    for (const id of ids.slice(0, 3)) state = applyResourceChange(state, id, 2, 2).state
    expect(Object.keys(state.resourceUsage ?? {}).sort()).toEqual(ids.slice(0, 3).sort())
    expect(state.usedSpellSlots).toEqual({})
    for (const id of ids.slice(3)) expect(getResourceUsed(state, id)).toBe(0)
    const short = applyRestRecovery(state, available, 'short-rest')
    const long = applyRestRecovery(state, available, 'long-rest')
    for (const id of ids.slice(0, 3)) expect(getResourceUsed(short, id)).toBe(2)
    for (const id of ids) expect(getResourceUsed(long, id)).toBe(0)
  })

  it('兼职仅游侠达到3级才生效，高角色总等级不提前解锁', () => {
    const fighter = 'class-2024-fighter'
    const mixed = { ...draft, classId: fighter, subclassId: undefined, targetLevel: 9,
      multiclass: { enabled: true, primaryClassId: fighter, classes: [{ classId: fighter, level: 6 }, { classId: ranger, level: 3, subclassId: subclass }], levelOrder: [] } }
    expect(resources(mixed).filter(item => ids.includes(item.id))).toHaveLength(6)
    expect(resources({ ...mixed, enabledSourceIds: [] }).some(item => ids.includes(item.id))).toBe(false)
    const earlier = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: fighter, level: 7 }, { classId: ranger, level: 2, subclassId: subclass }] } }
    expect(resources(earlier).some(item => ids.includes(item.id))).toBe(false)
  })
})
