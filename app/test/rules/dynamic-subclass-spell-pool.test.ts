import { describe, expect, it } from 'vitest'
import { getRulesRepository } from '@/rules/repositories'
import { getAlwaysPreparedSpellIds, getCheckpointCandidates, getSpellFreeCastings } from '@/rules/spellcasting'
import { buildTimelineForDraft } from '@/rules/timeline'
import type { ChoiceCheckpoint } from '@/types/rules'
import { draft2024, selection } from '../fixtures/draft-2024'

const wizard = 'class-2024-wizard'
const fighter = 'class-2024-fighter'
const warlock = 'class-2024-warlock'
const repo = getRulesRepository('5e-2024')
const checkpoint: ChoiceCheckpoint = { id: 'synthetic', classId: wizard, level: 3, step: 'timeline', kind: 'subclass-feature', title: '测试',
  description: '', required: true, minSelections: 1, maxSelections: 1, optionIds: [], candidateKind: 'spell-pool', spellPool: { classIds: [warlock], maximumLevel: 3 } }
const levels = (ids: readonly string[]) => [...new Set(ids.map(id => repo.getSpell(id)?.level))].sort()

describe('动态法术池环级上限及一致性校验', () => {
  it('候选最高环取职业可用环与池上限较小值，不包含戏法；固定环优先', () => {
    const high = draft2024({ classId: wizard, targetLevel: 9 })
    expect(levels(getCheckpointCandidates(high, checkpoint))).toEqual([1, 2, 3])
    expect(levels(getCheckpointCandidates({ ...high, targetLevel: 3 }, checkpoint))).toEqual([1, 2])
    expect(levels(getCheckpointCandidates(high, { ...checkpoint, spellPool: { classIds: [warlock] } }))).toEqual([1, 2, 3, 4, 5])
    expect(levels(getCheckpointCandidates(high, { ...checkpoint, spellPool: { classIds: [warlock], level: 4, maximumLevel: 3 } }))).toEqual([4])
    expect(levels(getCheckpointCandidates(high, { ...checkpoint, spellPool: { ...checkpoint.spellPool, includeCantrips: true } }))).toEqual([0, 1, 2, 3])
  })
  it('兼职根据检查点所属职业最高环且候选只含同版开启来源的魔契师法术', () => {
    const mixed = draft2024({ classId: fighter, targetLevel: 13, multiclass: { enabled: true, primaryClassId: fighter,
      classes: [{ classId: fighter, level: 10 }, { classId: wizard, level: 3 }], levelOrder: [] } })
    const candidates = getCheckpointCandidates(mixed, checkpoint)
    expect(levels(candidates)).toEqual([1, 2])
    expect(candidates.every(id => repo.getSpell(id)?.classIds.includes(warlock))).toBe(true)
    expect(candidates).not.toContain('spell-2014-hex')
    expect(candidates).not.toContain('spell-2024-magic-missile')
  })
  it('已有动态子职固定环授法和免费次数采用同一记录校验', () => {
    const draft = draft2024({ classId: 'class-2024-pugilist', subclassId: 'subclass-2024-pugilist-dread', targetLevel: 3, enabledSourceIds: ['source-2024-tp-pugilist'] })
    const cp = buildTimelineForDraft(draft).find(item => item.spellPool?.level === 1)
    if (!cp) throw new Error('缺少法术池')
    const selected = { ...draft, selections: [selection(cp.id, ['spell-2024-hex'])] }
    const check = (value: typeof selected, expected: boolean) => {
      expect(getAlwaysPreparedSpellIds(value).includes('spell-2024-hex')).toBe(expected)
      expect(getSpellFreeCastings(value).some(grant => grant.sourceId === cp.id && grant.spellId === 'spell-2024-hex')).toBe(expected)
    }
    check(selected, true)
    expect(getSpellFreeCastings(selected).find(grant => grant.sourceId === cp.id)).toMatchObject({ count: 1, recovery: 'long-rest', ability: 'con' })
    for (const invalid of [{ ...selected, enabledSourceIds: [] }, { ...selected, targetLevel: 2 }, { ...selected, selections: [...selected.selections, ...selected.selections] },
      { ...selected, selections: [selection(cp.id, ['spell-2024-hex', 'spell-2024-hex'])] }, { ...selected, selections: [selection(cp.id, ['spell-2024-hex', 'spell-2024-armor-of-agathys'])] },
      { ...selected, selections: selected.selections.map(record => ({ ...record, invalidatedAt: '2026-12-23' })) }]) check(invalid, false)
    for (const spell of ['spell-2024-invisibility', 'spell-2024-magic-missile', 'spell-2014-hex']) {
      const invalid = { ...draft, selections: [selection(cp.id, [spell])] }
      expect(getAlwaysPreparedSpellIds(invalid)).not.toContain(spell)
      expect(getSpellFreeCastings(invalid).some(grant => grant.sourceId === cp.id)).toBe(false)
    }
  })
})
