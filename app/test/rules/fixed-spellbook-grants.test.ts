import { describe, expect, it } from 'vitest'
import { getAlwaysPreparedSpellIds, getClassSpellSelections, getEffectiveSelectedSpellIds, getEffectiveSpellbookIds,
  getFixedSpellbookIds, getRequiredSpellbookCount, getRequiredCantripCount, getRequiredSpellCount, getAvailableSpells, getSpellcastingConfig, getSpellFreeCastings, getSpellCandidates, validateSpellSelections, canCastSpellWithSlots } from '@/rules/spellcasting'
import { applyTranscription, getTranscribeCandidates } from '@/rules/spellbook'
import { validateDraft } from '@/rules/validate'
import { draft2024 } from '../fixtures/draft-2024'

const wizard = 'class-2024-wizard'
const fighter = 'class-2024-fighter'
const subclassId = 'subclass-2024-tp-vss-wizard-magic-missile'
const source = 'source-2024-tp-valdas-spire'
const missile = 'spell-2024-magic-missile'
const shield = 'spell-2024-shield'
const draft = draft2024({ classId: wizard, subclassId, targetLevel: 3, enabledSourceIds: [source] })

describe('飞弹学者固定入书规则', () => {
  it('法师三级固定额外入书，二级、关源以及错子职均失效', () => {
    expect(getFixedSpellbookIds(draft, wizard)).toEqual([missile])
    for (const invalid of [{ ...draft, targetLevel: 2 }, { ...draft, enabledSourceIds: [] }, { ...draft, subclassId: undefined }]) {
      expect(getFixedSpellbookIds(invalid, wizard)).toEqual([])
      expect(getEffectiveSpellbookIds(invalid, wizard)).not.toContain(missile)
    }
  })

  it('派生入书不修改原始书、原升级名额或准备状态；免位路径独立', () => {
    const current = { ...draft, spellSelections: { ...draft.spellSelections, spellbookSpellIds: [shield] } }
    const config = getSpellcastingConfig(current)
    if (!config) throw new Error('法师施法配置缺失')
    expect(getRequiredSpellbookCount(current, config)).toBe(10)
    expect(getClassSpellSelections(current, wizard).spellbookSpellIds).toEqual([shield])
    expect(getEffectiveSpellbookIds(current, wizard)).toEqual([shield, missile])
    expect(getAlwaysPreparedSpellIds(current)).not.toContain(missile)
    expect(getEffectiveSelectedSpellIds(current)).not.toContain(missile)
    expect(getSpellFreeCastings(current).some(grant => grant.spellId === missile)).toBe(true)
    expect(current.spellSelections.spellbookSpellIds).toEqual([shield])
  })

  it('已手选入书时去重，关源保留原始手选记录', () => {
    const current = { ...draft, spellSelections: { ...draft.spellSelections, spellbookSpellIds: [shield, missile] } }
    expect(getEffectiveSpellbookIds(current, wizard)).toEqual([shield, missile])
    expect(getClassSpellSelections(current, wizard).spellbookSpellIds).toEqual([shield, missile])
    const closed = { ...current, enabledSourceIds: [] }
    expect(getFixedSpellbookIds(closed, wizard)).toEqual([])
    expect(getEffectiveSpellbookIds(closed, wizard)).toEqual([shield, missile])
  })

  it('固定书可准备、不能重复选择或抄录，未准备时只有免费施法方式', () => {
    const config = getSpellcastingConfig(draft)
    if (!config) throw new Error('法师施法配置缺失')
    expect(getSpellCandidates(draft, config).writeToBook).not.toContain(missile)
    expect(getSpellCandidates(draft, config).prepareFromBook).toContain(missile)
    expect(getTranscribeCandidates(draft, config).some(spell => spell.id === missile)).toBe(false)
    const result = applyTranscription(draft, [missile])
    expect(result.cost).toBe(0)
    expect(result.spellSelections.spellbookSpellIds).not.toContain(missile)
    expect(result.adventureGold).toBe(draft.adventureGold)
    expect(canCastSpellWithSlots(draft, missile)).toBe(false)
  })

  it('固定书不抵升级名额，合法准备通过校验，失去授予后原始准备失效', () => {
    const config = getSpellcastingConfig(draft)
    if (!config) throw new Error('法师施法配置缺失')
    const spells = getAvailableSpells(draft, config)
    const raw = spells.filter(spell => spell.level > 0 && spell.id !== missile).slice(0, getRequiredSpellbookCount(draft, config)).map(spell => spell.id)
    const cantripIds = spells.filter(spell => spell.level === 0).slice(0, getRequiredCantripCount(draft, config)).map(spell => spell.id)
    const preparedSpellIds = [missile, ...raw.slice(0, getRequiredSpellCount(draft, config) - 1)]
    const current = { ...draft, spellSelections: { ...draft.spellSelections, cantripIds, spellbookSpellIds: raw, preparedSpellIds } }
    expect(validateSpellSelections(current)).toBe(true)
    expect(validateDraft(current).some(issue => issue.id === 'spellbook-count')).toBe(false)
    expect(canCastSpellWithSlots(current, missile)).toBe(true)
    const insufficient = { ...current, spellSelections: { ...current.spellSelections, spellbookSpellIds: raw.slice(0, -1) } }
    expect(validateSpellSelections(insufficient)).toBe(false)
    expect(validateDraft(insufficient).some(issue => issue.id === 'spellbook-count')).toBe(true)
    for (const inactive of [{ ...current, enabledSourceIds: ['source-2024-phb'] }, { ...current, targetLevel: 2 }]) {
      expect(validateSpellSelections(inactive)).toBe(false)
      expect(validateDraft(inactive).some(issue => issue.id === 'spellbook-count')).toBe(true)
      expect(canCastSpellWithSlots(inactive, missile)).toBe(false)
      expect(inactive.spellSelections.preparedSpellIds).toContain(missile)
    }
  })

  it('兼职只授予实际法师等级3的法术书，错误父职不授予', () => {
    const mixed = { ...draft, classId: fighter, subclassId: undefined, targetLevel: 6, multiclass: { enabled: true, primaryClassId: fighter,
      classes: [{ classId: fighter, level: 3 }, { classId: wizard, level: 3, subclassId }], levelOrder: [] } }
    expect(getFixedSpellbookIds(mixed, wizard)).toEqual([missile])
    expect(getEffectiveSpellbookIds(mixed, wizard)).toEqual([missile])
    expect(getFixedSpellbookIds(mixed, fighter)).toEqual([])
    const below = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: fighter, level: 4 }, { classId: wizard, level: 2, subclassId }] } }
    expect(getFixedSpellbookIds(below, wizard)).toEqual([])
    const wrong = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: fighter, level: 3, subclassId }, { classId: wizard, level: 3 }] } }
    expect(getFixedSpellbookIds(wrong, wizard)).toEqual([])
  })
})
