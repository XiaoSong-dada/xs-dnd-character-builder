import { describe, expect, it } from 'vitest'
import { deriveCharacter } from '@/rules/derive'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { canCastSpellWithSlots, getAlwaysPreparedSpellIds, getSpellFreeCastings } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-valdas-spire'
const wizard = 'class-2024-wizard'
const missile = 'subclass-2024-tp-vss-wizard-magic-missile'
const rogue = 'class-2024-rogue'
const spider = 'subclass-2024-tp-vss-rogue-webstalker'
const savant = 'tp-vss-wizard-magic-missile-magic-missile-savant'
const shield = 'tp-vss-wizard-magic-missile-shield-of-missiles'
const web = 'tp-vss-rogue-webstalker-webbing'
const savantResource = `${savant}:spell-2024-magic-missile`
const webResource = `${web}:spell-2024-web`

describe('瓦尔达飞弹与织网次数', () => {
  it('飞弹学者智力至少1，短休恢复一，长休恢复全部', () => {
    const draft = draft2024({ classId: wizard, subclassId: missile, targetLevel: 3, enabledSourceIds: [source] })
    const high = { ...draft, baseAbilities: { ...draft.baseAbilities, int: 18 } }
    const low = { ...draft, baseAbilities: { ...draft.baseAbilities, int: 8 } }
    expect(listSessionResources(low, deriveCharacter(low).modifiers).find(resource => resource.id === savantResource)?.max).toBe(1)
    const resources = listSessionResources(high, deriveCharacter(high).modifiers)
    expect(resources.find(resource => resource.id === savantResource)).toMatchObject({ max: 4, recovery: 'short-rest', shortRestRecovery: 1 })
    const state = applyResourceChange(createInitialSessionState(high.id, 10), savantResource, 3, 4).state
    expect(getResourceUsed(applyRestRecovery(state, resources, 'short-rest'), savantResource)).toBe(2)
    expect(getResourceUsed(applyRestRecovery(state, resources, 'long-rest'), savantResource)).toBe(0)
    expect(getAlwaysPreparedSpellIds(high)).not.toContain('spell-2024-magic-missile')
    expect(getSpellFreeCastings(high).find(grant => grant.sourceId === savant)).toMatchObject({ spellId: 'spell-2024-magic-missile', count: 4, ability: 'int', shortRestRecovery: 1 })
    expect(resources.some(resource => resource.id === savant)).toBe(false)
    expect(canCastSpellWithSlots(high, 'spell-2024-magic-missile')).toBe(false)
    const prepared = { ...high, spellSelections: { ...high.spellSelections, spellbookSpellIds: ['spell-2024-magic-missile'], preparedSpellIds: ['spell-2024-magic-missile'] } }
    expect(canCastSpellWithSlots(prepared, 'spell-2024-magic-missile')).toBe(true)
    expect(listSessionResources({ ...high, targetLevel: 2 }).some(resource => resource.id === savantResource)).toBe(false)
    expect(listSessionResources({ ...high, enabledSourceIds: [] }).some(resource => resource.id === savantResource)).toBe(false)
  })

  it('飞弹护盾十级独立长休一次，不消耗飞弹学者池', () => {
    const draft = draft2024({ classId: wizard, subclassId: missile, targetLevel: 10, enabledSourceIds: [source] })
    const resources = listSessionResources(draft)
    expect(resources.find(resource => resource.id === shield)).toMatchObject({ max: 1, recovery: 'long-rest' })
    const used = applyResourceChange(createInitialSessionState(draft.id, 10), shield, 1, 1).state
    expect(getResourceUsed(used, savantResource)).toBe(0)
    expect(getResourceUsed(applyRestRecovery(used, resources, 'short-rest'), shield)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(used, resources, 'long-rest'), shield)).toBe(0)
    expect(listSessionResources({ ...draft, targetLevel: 9 }).some(resource => resource.id === shield)).toBe(false)
  })

  it('织网的蛛网术子项2次且短休补1；兼职取游荡者等级', () => {
    const draft = draft2024({ classId: rogue, subclassId: spider, targetLevel: 3, enabledSourceIds: [source] })
    const resources = listSessionResources(draft)
    expect(resources.find(resource => resource.id === webResource)).toMatchObject({ max: 2, recovery: 'short-rest', shortRestRecovery: 1 })
    const used = applyResourceChange(createInitialSessionState(draft.id, 10), webResource, 2, 2).state
    expect(getResourceUsed(applyRestRecovery(used, resources, 'short-rest'), webResource)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(used, resources, 'long-rest'), webResource)).toBe(0)
    expect(getAlwaysPreparedSpellIds(draft)).not.toContain('spell-2024-web')
    expect(getSpellFreeCastings(draft).find(grant => grant.sourceId === web)).toMatchObject({ spellId: 'spell-2024-web', count: 2, ability: 'dex', shortRestRecovery: 1 })
    expect(resources.some(resource => resource.id === web)).toBe(false)
    expect(canCastSpellWithSlots(draft, 'spell-2024-web')).toBe(false)
    const mixed = { ...draft, classId: wizard, subclassId: undefined, targetLevel: 8, multiclass: { enabled: true, primaryClassId: wizard,
      classes: [{ classId: wizard, level: 5 }, { classId: rogue, level: 3, subclassId: spider }], levelOrder: [] } }
    expect(listSessionResources(mixed).some(resource => resource.id === webResource)).toBe(true)
    expect(listSessionResources({ ...mixed, enabledSourceIds: [] }).some(resource => resource.id === webResource)).toBe(false)
    const prepared = { ...mixed, spellSelections: { ...mixed.spellSelections, spellbookSpellIds: ['spell-2024-web'], preparedSpellIds: ['spell-2024-web'] } }
    expect(canCastSpellWithSlots(prepared, 'spell-2024-web')).toBe(true)
  })
})
