import { describe, expect, it } from 'vitest'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { getSpellFreeCastings, getAlwaysPreparedSpellIds } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-valdas-spire'
const giga = 'tp-vss-wizard-magic-missile-giga-missile'
const precautions = 'tp-vss-fighter-dungeon-delver-dungeon-precautions'

describe('瓦尔达终极飞弹与地城共享次数', () => {
  it.each([
    ['wizard', 'magic-missile', giga, 14, 1],
    ['fighter', 'dungeon-delver', precautions, 7, 5],
  ] as const)('%s %s 的次数独立且长休全回', (classSlug, subclassSlug, id, level, max) => {
    const draft = draft2024({ classId: 'class-2024-' + classSlug, subclassId: 'subclass-2024-tp-vss-' + classSlug + '-' + subclassSlug, targetLevel: level, enabledSourceIds: [source] })
    const resources = listSessionResources(draft)
    expect(resources.filter(resource => resource.id.startsWith(id))).toMatchObject([{ id, max, recovery: 'long-rest' }])
    const used = applyResourceChange(createInitialSessionState(draft.id, 10), id, max, max).state
    expect(applyResourceChange(used, id, 1, max)).toEqual({ state: used, clamped: true })
    expect(getResourceUsed(applyRestRecovery(used, resources, 'short-rest'), id)).toBe(max)
    expect(getResourceUsed(applyRestRecovery(used, resources, 'long-rest'), id)).toBe(0)
    expect(listSessionResources({ ...draft, targetLevel: level - 1 }).some(resource => resource.id === id)).toBe(false)
    expect(listSessionResources({ ...draft, enabledSourceIds: [] }).some(resource => resource.id === id)).toBe(false)
    expect(getSpellFreeCastings(draft).some(grant => grant.sourceId === id)).toBe(false)
  })

  it('七种地城预防法术共享五次，兼职取战士等级且无自动常备', () => {
    const fighter = 'class-2024-fighter'
    const wizard = 'class-2024-wizard'
    const subclassId = 'subclass-2024-tp-vss-fighter-dungeon-delver'
    const draft = draft2024({ classId: wizard, targetLevel: 10, enabledSourceIds: [source] })
    const mixed = { ...draft, multiclass: { enabled: true, primaryClassId: wizard, classes: [{ classId: wizard, level: 3 }, { classId: fighter, level: 7, subclassId }], levelOrder: [] } }
    expect(listSessionResources(mixed).filter(resource => resource.id.startsWith(precautions))).toMatchObject([{ id: precautions, max: 5 }])
    expect(getAlwaysPreparedSpellIds(mixed)).toEqual([])
    const below = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: wizard, level: 4 }, { classId: fighter, level: 6, subclassId }] } }
    expect(listSessionResources(below).some(resource => resource.id === precautions)).toBe(false)
  })

  it('肌肉法师模拟法术不授予真实法术或错误共享资源', () => {
    const draft = draft2024({ classId: 'class-2024-barbarian', subclassId: 'subclass-2024-tp-vss-barbarian-muscle-mage', targetLevel: 6, enabledSourceIds: [source] })
    expect(getSpellFreeCastings(draft)).toEqual([])
    expect(getAlwaysPreparedSpellIds(draft)).toEqual([])
    expect(listSessionResources(draft).some(resource => resource.id === 'tp-vss-barbarian-muscle-mage-spells')).toBe(false)
  })
})
