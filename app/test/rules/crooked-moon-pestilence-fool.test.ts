import { describe, expect, it } from 'vitest'

import { deriveCharacter } from '@/rules/derive'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { getAlwaysPreparedSpellIds, getSpellFreeCastings } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'
import type { CharacterDraft } from '@/types/character'

const source = 'source-2024-tp-crooked-moon'
const monk = 'class-2024-monk'
const warlock = 'class-2024-warlock'
const pestilence = 'subclass-2024-tp-cm-monk-plague'
const fool = 'subclass-2024-tp-cm-warlock-great-fool'
const gift = 'tp-cm-monk-plague-gift-of-pestilence'
const messenger = 'spell-2024-animal-messenger'
const clowns = 'tp-cm-warlock-great-fool-send-in-the-clowns'

function resources(draft: CharacterDraft) {
  return listSessionResources(draft, deriveCharacter(draft).modifiers)
}

describe('疫赐感悟与丑角登场的独立长休次数', () => {
  it('武僧3级获得感知施展动物信使一次，非额外常备法术或功力池', () => {
    const draft = draft2024({ classId: monk, subclassId: pestilence, targetLevel: 3, enabledSourceIds: [source] })
    const getGift = (current: CharacterDraft) => getSpellFreeCastings(current).filter(item => item.sourceId === gift)
    expect(getGift({ ...draft, targetLevel: 2 })).toEqual([])
    expect(getGift({ ...draft, enabledSourceIds: [] })).toEqual([])
    expect(getGift(draft)).toMatchObject([{ spellId: messenger, ability: 'wis', count: 1, recovery: 'long-rest' }])
    expect(getAlwaysPreparedSpellIds(draft)).not.toContain(messenger)
    const available = resources(draft)
    const id = `${gift}:${messenger}`
    expect(available.find(item => item.id === id)).toMatchObject({ max: 1, recovery: 'long-rest', spellId: messenger })
    const initial = createInitialSessionState(draft.id, 20)
    const spent = applyResourceChange(initial, id, 1, 1).state
    expect(spent.resourceUsage).toEqual({ [id]: 1 })
    expect(spent.usedSpellSlots).toEqual(initial.usedSpellSlots)
    expect(getResourceUsed(applyRestRecovery(spent, available, 'short-rest'), id)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(spent, available, 'long-rest'), id)).toBe(0)
  })

  it('魔契师14级丑角登场一次长休恢复，兼职按实际等级', () => {
    const draft = draft2024({ classId: warlock, subclassId: fool, targetLevel: 14, enabledSourceIds: [source] })
    expect(resources({ ...draft, targetLevel: 13 }).find(item => item.id === clowns)).toBeUndefined()
    expect(resources({ ...draft, enabledSourceIds: [] }).find(item => item.id === clowns)).toBeUndefined()
    const mixed = { ...draft, classId: monk, subclassId: undefined, targetLevel: 17, multiclass: { enabled: true, primaryClassId: monk,
      classes: [{ classId: monk, level: 3, subclassId: pestilence }, { classId: warlock, level: 14, subclassId: fool }], levelOrder: [] } }
    const available = resources(mixed)
    expect(available.find(item => item.id === clowns)).toMatchObject({ max: 1, recovery: 'long-rest' })
    expect(available.find(item => item.id === `${gift}:${messenger}`)).toMatchObject({ max: 1, recovery: 'long-rest' })
    const spent = applyResourceChange(createInitialSessionState(draft.id, 20), clowns, 1, 1).state
    expect(getResourceUsed(applyRestRecovery(spent, available, 'short-rest'), clowns)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(spent, available, 'long-rest'), clowns)).toBe(0)
    const earlier = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: monk, level: 4, subclassId: pestilence }, { classId: warlock, level: 13, subclassId: fool }] } }
    expect(resources(earlier).find(item => item.id === clowns)).toBeUndefined()
  })
})
