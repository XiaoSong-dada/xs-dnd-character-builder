import { describe, expect, it } from 'vitest'
import { buildCharacterExportModel } from '@/features/character-export/build-export-data'
import { deriveCharacter } from '@/rules/derive'
import { canCastSpellWithSlots } from '@/rules/spellcasting'
import type { CharacterDraft } from '@/types/character'
import { draft2024, emptySpellSelections } from '../../fixtures/draft-2024'

const wizard = 'class-2024-wizard'
const fighter = 'class-2024-fighter'
const subclassId = 'subclass-2024-tp-vss-wizard-magic-missile'
const source = 'source-2024-tp-valdas-spire'
const missile = 'spell-2024-magic-missile'
const shield = 'spell-2024-shield'
const draft = draft2024({ classId: wizard, subclassId, targetLevel: 3, enabledSourceIds: [source] })
const base = { ...draft, spellSelections: { ...draft.spellSelections, spellbookSpellIds: [shield] } }
const spells = (value: CharacterDraft) => buildCharacterExportModel(value, deriveCharacter(value)).spellcasting?.spells ?? []

describe('飞弹学者固定入书共享导出模型', () => {
  it('未准备的额外入书法术存在且不授普通位，准备以后正确标记', () => {
    expect(spells(base)).toContainEqual(expect.objectContaining({ id: missile, prepared: false }))
    expect(spells(base)).toContainEqual(expect.objectContaining({ id: shield, prepared: false }))
    expect(canCastSpellWithSlots(base, missile)).toBe(false)
    const prepared = { ...base, spellSelections: { ...base.spellSelections, preparedSpellIds: [missile] } }
    expect(spells(prepared)).toContainEqual(expect.objectContaining({ id: missile, prepared: true }))
    expect(canCastSpellWithSlots(prepared, missile)).toBe(true)
    expect(prepared.spellSelections.spellbookSpellIds).toEqual([shield])
  })

  it('关源或降低等级撤销固定入书而已手选入书仍正常去重', () => {
    const old = { ...base, spellSelections: { ...base.spellSelections, spellbookSpellIds: [shield, missile] } }
    expect(spells(old).filter(spell => spell.id === missile)).toHaveLength(1)
    expect(spells({ ...old, enabledSourceIds: [] }).filter(spell => spell.id === missile)).toHaveLength(1)
    const prepared = { ...base, spellSelections: { ...base.spellSelections, preparedSpellIds: [missile] } }
    for (const inactive of [{ ...prepared, enabledSourceIds: [] }, { ...prepared, targetLevel: 2 }]) {
      expect(spells(inactive).some(spell => spell.id === missile)).toBe(false)
      expect(canCastSpellWithSlots(inactive, missile)).toBe(false)
    }
  })

  it('兼职次职业法师的固定书归属法师，按分桶确定准备并撤销失效授予', () => {
    const mixed = { ...base, classId: fighter, subclassId: undefined, targetLevel: 6,
      multiclass: { enabled: true, primaryClassId: fighter, classes: [{ classId: fighter, level: 3 }, { classId: wizard, level: 3, subclassId }], levelOrder: [] },
      spellSelections: { ...emptySpellSelections(), classSpellSelections: [
        { classId: wizard, cantripIds: [], knownSpellIds: [], preparedSpellIds: [], spellbookSpellIds: [shield] },
      ] } }
    expect(spells(mixed)).toContainEqual(expect.objectContaining({ id: missile, prepared: false, className: '法师' }))
    const ready = { ...mixed, spellSelections: { ...mixed.spellSelections, classSpellSelections: [
      { classId: wizard, cantripIds: [], knownSpellIds: [], preparedSpellIds: [missile], spellbookSpellIds: [shield] },
    ] } }
    expect(spells(ready)).toContainEqual(expect.objectContaining({ id: missile, prepared: true, className: '法师' }))
    const below = { ...ready, multiclass: { ...ready.multiclass, classes: [{ classId: fighter, level: 4 }, { classId: wizard, level: 2, subclassId }] } }
    expect(spells(below).some(spell => spell.id === missile)).toBe(false)
    expect(spells({ ...ready, enabledSourceIds: [] }).some(spell => spell.id === missile)).toBe(false)
  })
})
