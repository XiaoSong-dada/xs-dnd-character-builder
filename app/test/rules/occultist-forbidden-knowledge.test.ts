import { describe, expect, it } from 'vitest'
import { getRequiredLanguageCount } from '@/rules/languages'
import { getRulesRepository } from '@/rules/repositories'
import { getAlwaysPreparedSpellIds, getCheckpointCandidates } from '@/rules/spellcasting'
import { buildTimelineForDraft } from '@/rules/timeline'
import { draft2024, selection } from '../fixtures/draft-2024'

const wizard = 'class-2024-wizard'
const fighter = 'class-2024-fighter'
const subclassId = 'subclass-2024-tp-cm-wizard-occultist'
const source = 'source-2024-tp-crooked-moon'
const checkpointId = 'subclass-feature-tp-cm-wizard-occultist-forbidden-knowledge'
const spell = 'spell-2024-hex'
const repository = getRulesRepository('5e-2024')
const draft = draft2024({ classId: wizard, subclassId, targetLevel: 3, enabledSourceIds: [source], selections: [selection(checkpointId, [spell])] })

describe('神秘学者·禁忌学识', () => {
  it('法师3级获得额外语言名额及一环魔契师法术必选检查点', () => {
    const checkpoint = buildTimelineForDraft(draft).find(item => item.id === checkpointId)
    expect(checkpoint).toMatchObject({ required: true, minSelections: 1, maxSelections: 1, candidateKind: 'spell-pool', spellPool: { level: 1, classIds: ['class-2024-warlock'] }, spellGrant: { alwaysPrepared: true, ability: 'int' } })
    if (!checkpoint) throw new Error('缺少禁忌学识检查点')
    const candidates = getCheckpointCandidates(draft, checkpoint)
    expect(candidates).toContain(spell)
    expect(candidates).not.toContain('spell-2024-magic-missile')
    expect(candidates).not.toContain('spell-2024-invisibility')
    expect(candidates.every(id => repository.getSpell(id)?.level === 1 && repository.getSpell(id)?.classIds.includes('class-2024-warlock'))).toBe(true)
    expect(getRequiredLanguageCount(draft, repository)).toBe(3)
    expect(getAlwaysPreparedSpellIds(draft)).toContain(spell)
  })
  it('降级、关闭来源、错误父职和失效记录不授予常备法术', () => {
    for (const invalid of [{ ...draft, targetLevel: 2 }, { ...draft, enabledSourceIds: [] }, { ...draft, classId: fighter }]) {
      expect(buildTimelineForDraft(invalid).some(item => item.id === checkpointId)).toBe(false)
      expect(getRequiredLanguageCount(invalid, repository)).toBe(2)
      expect(getAlwaysPreparedSpellIds(invalid)).not.toContain(spell)
    }
    expect(getAlwaysPreparedSpellIds({ ...draft, selections: draft.selections.map(item => ({ ...item, invalidatedAt: '2026-12-23' })) })).not.toContain(spell)
  })
  it('拒绝伪造的多选、重复记录、非魔契师法术和错误环级', () => {
    for (const options of [[], [spell, 'spell-2024-armor-of-agathys'], [spell, spell], ['spell-2024-magic-missile'], ['spell-2024-invisibility'], ['spell-2014-hex'], ['unknown']]) {
      expect(getAlwaysPreparedSpellIds({ ...draft, selections: [selection(checkpointId, options)] })).toEqual([])
    }
    expect(getAlwaysPreparedSpellIds({ ...draft, selections: [...draft.selections, ...draft.selections] })).toEqual([])
    expect(getAlwaysPreparedSpellIds({ ...draft, selections: [...draft.selections, { ...selection(checkpointId, ['spell-2024-magic-missile']), invalidatedAt: '2026-12-23' }] })).toContain(spell)
  })
  it('兼职以法师自身等级决定法术选择和语言名额', () => {
    const mixed = { ...draft, classId: fighter, subclassId: undefined, targetLevel: 7, multiclass: { enabled: true, primaryClassId: fighter,
      classes: [{ classId: fighter, level: 4 }, { classId: wizard, level: 3, subclassId }], levelOrder: [] } }
    const checkpoint = buildTimelineForDraft(mixed).find(item => item.id === checkpointId)
    expect(checkpoint?.classId).toBe(wizard)
    expect(getRequiredLanguageCount(mixed, repository)).toBe(3)
    expect(getAlwaysPreparedSpellIds(mixed)).toContain(spell)
    const below = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: fighter, level: 5 }, { classId: wizard, level: 2, subclassId }] } }
    expect(getAlwaysPreparedSpellIds(below)).not.toContain(spell)
    expect(getRequiredLanguageCount(below, repository)).toBe(2)
  })
})
