import { describe, expect, it } from 'vitest'
import { ebonTidesShadowBindOptions2014 } from '@/rules/data/third-party-subclasses-ebon-tides-2014'
import { deriveCharacter } from '@/rules/derive'
import { getRulesRepository } from '@/rules/repositories'
import { buildTimelineForDraft } from '@/rules/timeline'
import { validateDraft } from '@/rules/validate'
import { draft2024, selection } from '../fixtures/draft-2024'

const rogue = 'class-2014-rogue'
const fighter = 'class-2014-fighter'
const subclassId = 'subclass-2014-tp-ebt-rogue-shadowbound'
const source = 'tp-ebon-tides-index'
const checkpointId = 'subclass-feature-tp-ebt-rogue-shadowbound-shadow-bind'
const ids = ebonTidesShadowBindOptions2014.map(option => option.id)
const draft = draft2024({ ruleset: '5e-2014', classId: rogue, subclassId, targetLevel: 3, enabledSourceIds: [source] })

describe('缚影使长休秘仪选择', () => {
  it('3级可选三个独立稳定选项，未举行仪式可不选', () => {
    const checkpoint = buildTimelineForDraft(draft).find(item => item.id === checkpointId)
    expect(checkpoint).toMatchObject({ required: false, minSelections: 0, maxSelections: 1, optionIds: ids })
    expect(ids).toHaveLength(3)
    expect(new Set(ids).size).toBe(3)
    for (const id of ids) {
      expect(getRulesRepository('5e-2014').getOption(id)?.sourceIds).toEqual([source])
      expect(getRulesRepository('5e-2024').getOption(id)).toBeUndefined()
    }
    expect(validateDraft(draft).some(issue => issue.id === `checkpoint-${checkpointId}`)).toBe(false)
  })
  it('仅选择用作条件说明，半身掩护不带常驻AC或敏捷豁免加值', () => {
    const before = deriveCharacter(draft)
    const selected = { ...draft, selections: [selection(checkpointId, ['tp-ebt-rogue-shadowbound-shadow-bind-cover'])] }
    const after = deriveCharacter(selected)
    expect(after.armorClass.value).toBe(before.armorClass.value)
    expect(after.savingThrows.dex.value).toBe(before.savingThrows.dex.value)
    expect(ebonTidesShadowBindOptions2014.find(option => option.id === 'tp-ebt-rogue-shadowbound-shadow-bind-cover')?.description).toContain('直至下回合开始')
  })
  it('关闭来源、低于游荡者3级、错误父职业均无检查点；兼职按游荡者等级', () => {
    for (const invalid of [{ ...draft, targetLevel: 2 }, { ...draft, enabledSourceIds: [] }, { ...draft, classId: fighter }]) {
      expect(buildTimelineForDraft(invalid).some(item => item.id === checkpointId)).toBe(false)
    }
    const mixed = { ...draft, classId: fighter, subclassId: undefined, targetLevel: 6, multiclass: { enabled: true, primaryClassId: fighter,
      classes: [{ classId: fighter, level: 3 }, { classId: rogue, level: 3, subclassId }], levelOrder: [] } }
    expect(buildTimelineForDraft(mixed).find(item => item.id === checkpointId)).toMatchObject({ classId: rogue, optionIds: ids })
    const below = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: fighter, level: 4 }, { classId: rogue, level: 2, subclassId }] } }
    expect(buildTimelineForDraft(below).some(item => item.id === checkpointId)).toBe(false)
  })
})
