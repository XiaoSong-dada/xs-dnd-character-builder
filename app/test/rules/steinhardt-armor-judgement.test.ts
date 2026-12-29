import { describe, expect, it } from 'vitest'

import { deriveCharacter } from '@/rules/derive'
import { getRulesRepository } from '@/rules/repositories'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { getAlwaysPreparedSpellIds, getSpellFreeCastings } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'
import type { CharacterDraft } from '@/types/character'

const source = 'source-2024-tp-steinhardt'
const wizard = 'class-2024-wizard'
const rogue = 'class-2024-rogue'
const bone = 'subclass-2024-tp-sh-wizard-bone'
const blade = 'subclass-2024-tp-sh-rogue-radiant-blade'
const armor = 'tp-sh-wizard-bone-brittle-bone-armor'
const judgement = 'tp-sh-rogue-radiant-blade-final-judgement'
const guardians = 'spell-2024-spirit-guardians'

function resources(draft: CharacterDraft) {
  return listSessionResources(draft, deriveCharacter(draft).modifiers)
}

describe('脆骨护甲与最终审判独立次数', () => {
  it('法师3级脆骨护甲一次长休恢复，仅登记计数不恒定增强防御', () => {
    const draft = draft2024({ classId: wizard, subclassId: bone, targetLevel: 3, enabledSourceIds: [source] })
    const feature = getRulesRepository('5e-2024').getSubclass(bone)?.features.find(item => item.id === armor)
    expect(feature?.resource).toMatchObject({ maxByLevel: [1], recovery: 'long-rest', note: expect.stringContaining('二环及以上法术位') })
    expect(resources({ ...draft, targetLevel: 2 }).some(item => item.id === armor)).toBe(false)
    expect(resources({ ...draft, enabledSourceIds: [] }).some(item => item.id === armor)).toBe(false)
    expect(deriveCharacter(draft).armorClass.value).toBe(deriveCharacter({ ...draft, enabledSourceIds: [] }).armorClass.value)
    const available = resources(draft)
    expect(available.find(item => item.id === armor)).toMatchObject({ max: 1, recovery: 'long-rest' })
    const initial = createInitialSessionState(draft.id, 20)
    const spent = applyResourceChange(initial, armor, 1, 1).state
    expect(getResourceUsed(applyRestRecovery(spent, available, 'short-rest'), armor)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(spent, available, 'long-rest'), armor)).toBe(0)
  })

  it('游荡者17级圣刃持用期间独立免位灵体卫士一次，非无条件常备或重复神圣点计数', () => {
    const draft = draft2024({ classId: rogue, subclassId: blade, targetLevel: 17, enabledSourceIds: [source] })
    const free = (current: CharacterDraft) => getSpellFreeCastings(current).filter(item => item.sourceId === judgement)
    expect(free({ ...draft, targetLevel: 16 })).toEqual([])
    expect(free({ ...draft, enabledSourceIds: [] })).toEqual([])
    expect(free(draft)).toMatchObject([{ spellId: guardians, ability: 'wis', count: 1, recovery: 'long-rest' }])
    expect(getAlwaysPreparedSpellIds(draft)).not.toContain(guardians)
    const available = resources(draft)
    const id = `${judgement}:${guardians}`
    expect(available.filter(item => item.id === id)).toEqual([expect.objectContaining({ max: 1, recovery: 'long-rest', spellId: guardians })])
    expect(available.some(item => item.id === judgement)).toBe(false)
    const spent = applyResourceChange(createInitialSessionState(draft.id, 20), id, 1, 1).state
    expect(spent.resourceUsage).toEqual({ [id]: 1 })
    expect(spent.usedSpellSlots).toEqual({})
    expect(getResourceUsed(applyRestRecovery(spent, available, 'short-rest'), id)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(spent, available, 'long-rest'), id)).toBe(0)
  })

  it('兼职按实际拥有的法师与游荡者等级结算，两个池独立', () => {
    const draft = draft2024({ classId: wizard, subclassId: bone, targetLevel: 20, enabledSourceIds: [source], multiclass: {
      enabled: true, primaryClassId: wizard, classes: [{ classId: wizard, level: 3, subclassId: bone }, { classId: rogue, level: 17, subclassId: blade }], levelOrder: [],
    } })
    expect(resources(draft).find(item => item.id === armor)).toMatchObject({ max: 1 })
    expect(resources(draft).find(item => item.id === `${judgement}:${guardians}`)).toMatchObject({ max: 1 })
    const reduced = { ...draft, multiclass: { ...draft.multiclass!, classes: [{ classId: wizard, level: 4, subclassId: bone }, { classId: rogue, level: 16, subclassId: blade }] } }
    expect(resources(reduced).find(item => item.id === `${judgement}:${guardians}`)).toBeUndefined()
  })
})
