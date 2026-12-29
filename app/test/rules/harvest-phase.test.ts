import { describe, expect, it } from 'vitest'
import { applyHarvestPhase, getHarvestPhaseId, getHarvestPhaseOptions, HARVEST_PHASE_CHECKPOINT_ID, restoreHarvestPhase } from '@/rules/harvest-phase'
import { getAlwaysPreparedSpellIds } from '@/rules/spellcasting'
import { draft2024, selection } from '../fixtures/draft-2024'

const cleric = 'class-2024-cleric'
const fighter = 'class-2024-fighter'
const subclass = 'subclass-2024-tp-cm-cleric-harvest'
const source = 'source-2024-tp-crooked-moon'
const [sowing, growing, reaping] = ['tp-cm-cleric-harvest-phase-sowing', 'tp-cm-cleric-harvest-phase-growing', 'tp-cm-cleric-harvest-phase-reaping'] as const
const now = '2026-12-23T00:00:00.000Z'
const draft = draft2024({ classId: cleric, subclassId: subclass, targetLevel: 9, enabledSourceIds: [source] })

describe('丰收领域阶段切换', () => {
  it('列出有效阶段，替换活动选择并保留历史与其他选择', () => {
    expect(getHarvestPhaseOptions(draft).map(option => option.id)).toEqual([sowing, growing, reaping])
    const history = { ...selection(HARVEST_PHASE_CHECKPOINT_ID, [reaping]), invalidatedAt: now }
    const unrelated = selection('other-checkpoint', ['other-option'])
    const initial = { ...draft, selections: [history, selection(HARVEST_PHASE_CHECKPOINT_ID, [sowing]), unrelated] }
    const changed = applyHarvestPhase(initial, growing, now)
    expect(getHarvestPhaseId(changed)).toBe(growing)
    expect(changed).toEqual({ ...initial, selections: [history, unrelated, { checkpointId: HARVEST_PHASE_CHECKPOINT_ID, optionIds: [growing], confirmedAt: now }] })
    expect(getAlwaysPreparedSpellIds(changed)).toContain('spell-2024-plant-growth')
    expect(getAlwaysPreparedSpellIds(changed)).not.toContain('spell-2024-goodberry')
    expect(applyHarvestPhase(changed, growing, now)).toBe(changed)
    expect(applyHarvestPhase(changed, 'invalid-phase', now)).toBe(changed)
  })

  it('拒绝错误规则集、关闭来源、低于3级及错父职业', () => {
    const invalid = [
      { ...draft, ruleset: '5e-2014' as const },
      { ...draft, enabledSourceIds: [] },
      { ...draft, targetLevel: 2 },
      { ...draft, classId: fighter },
      { ...draft, subclassId: 'subclass-2024-cleric-life' },
    ]
    for (const entry of invalid) {
      expect(getHarvestPhaseOptions(entry)).toEqual([])
      expect(applyHarvestPhase(entry, sowing, now)).toBe(entry)
    }
  })

  it('按兼职牧师等级确定可用性和常备法术', () => {
    const multiclass = { enabled: true, primaryClassId: fighter, classes: [{ classId: fighter, level: 6 }, { classId: cleric, level: 3, subclassId: subclass }], levelOrder: [] }
    const mixed = { ...draft, classId: fighter, subclassId: undefined, multiclass }
    expect(getHarvestPhaseOptions(mixed)).toHaveLength(3)
    const changed = applyHarvestPhase(mixed, reaping, now)
    expect(getAlwaysPreparedSpellIds(changed)).toEqual(['spell-2024-chill-touch', 'spell-2024-inflict-wounds', 'spell-2024-hold-person'])
    const below = { ...mixed, multiclass: { ...multiclass, classes: [{ classId: fighter, level: 7 }, { classId: cleric, level: 2, subclassId: subclass }] } }
    expect(getHarvestPhaseOptions(below)).toEqual([])
  })

  it('撤回时恢复原阶段或清除初次选择，并保留用户后改的选择', () => {
    const initial = applyHarvestPhase(draft, sowing, now)
    const changed = applyHarvestPhase(initial, growing, now)
    expect(getHarvestPhaseId(restoreHarvestPhase(changed, growing, sowing, now))).toBe(sowing)
    expect(restoreHarvestPhase(initial, sowing, undefined, now)).toEqual(draft)
    const later = applyHarvestPhase(changed, reaping, now)
    expect(restoreHarvestPhase(later, growing, sowing, now)).toBe(later)
    const disabled = { ...changed, enabledSourceIds: [] }
    expect(restoreHarvestPhase(disabled, growing, sowing, now)).toBe(disabled)
  })
})
