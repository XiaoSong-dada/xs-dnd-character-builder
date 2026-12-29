import { describe, expect, it } from 'vitest'
import { deriveCharacter } from '@/rules/derive'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import type { CharacterDraft } from '@/types/character'
import { draft2024 } from '../fixtures/draft-2024'

const cleric = 'class-2024-cleric'
const fighter = 'class-2024-fighter'
const subclass = 'subclass-2024-tp-cm-cleric-harvest'
const blessing = 'tp-cm-cleric-harvest-blessing-of-the-seasons'
const wheel = 'tp-cm-cleric-harvest-eternal-wheel'
const draft = draft2024({ classId: cleric, subclassId: subclass, enabledSourceIds: ['source-2024-tp-crooked-moon'],
  baseAbilities: { str: 15, dex: 14, con: 13, int: 8, wis: 18, cha: 10 } })

function harvestResources(character: CharacterDraft) {
  return listSessionResources(character, deriveCharacter(character).modifiers)
    .filter(resource => resource.id === blessing || resource.id === wheel)
}

describe('丰收领域四时祝福与永恒之轮资源', () => {
  it('按牧师等级授予，降级及关闭来源时撤销', () => {
    expect(harvestResources({ ...draft, targetLevel: 5 })).toEqual([])
    expect(harvestResources({ ...draft, targetLevel: 6 })).toMatchObject([{ id: blessing, max: 4, recovery: 'long-rest' }])
    const highLevel = { ...draft, targetLevel: 17 }
    expect(harvestResources(highLevel)).toMatchObject([
      { id: blessing, max: 4, recovery: 'long-rest' },
      { id: wheel, max: 1, recovery: 'long-rest' },
    ])
    expect(harvestResources({ ...highLevel, targetLevel: 16 }).map(resource => resource.id)).toEqual([blessing])
    expect(harvestResources({ ...highLevel, targetLevel: 5 })).toEqual([])
    expect(harvestResources({ ...highLevel, enabledSourceIds: [] })).toEqual([])
  })

  it('四时祝福按感知调整值且至少一次，兼职不以总等级授予', () => {
    const mixed = { ...draft, targetLevel: 18, classId: fighter, subclassId: undefined,
      multiclass: { enabled: true, primaryClassId: fighter,
        classes: [{ classId: fighter, level: 12 }, { classId: cleric, level: 6, subclassId: subclass }], levelOrder: [] } }
    expect(harvestResources(mixed)).toMatchObject([{ id: blessing, max: 4 }])
    expect(harvestResources({ ...mixed, baseAbilities: { ...mixed.baseAbilities, wis: 8 } })).toMatchObject([{ id: blessing, max: 1 }])
  })

  it('两项次数仅长休自动恢复，手动使用永恒之轮不会自动消耗法术位', () => {
    const resources = harvestResources({ ...draft, targetLevel: 17 })
    const initial = createInitialSessionState(draft.id, 10)
    const spentBlessing = applyResourceChange(initial, blessing, 4, 4).state
    const spentBoth = applyResourceChange(spentBlessing, wheel, 1, 1).state
    expect(spentBoth.usedSpellSlots).toEqual(initial.usedSpellSlots)
    expect(applyRestRecovery(spentBoth, resources, 'short-rest')).toBe(spentBoth)
    const rested = applyRestRecovery(spentBoth, resources, 'long-rest')
    expect(getResourceUsed(rested, blessing)).toBe(0)
    expect(getResourceUsed(rested, wheel)).toBe(0)
    expect(rested.usedSpellSlots).toEqual(initial.usedSpellSlots)
  })
})
