import { describe, expect, it } from 'vitest'
import { getCheckpointSelectionBounds } from '@/rules/feats'
import { getRulesRepository } from '@/rules/repositories'
import { buildTimeline } from '@/rules/timeline'
import type { SubclassFeature, SubclassRule } from '@/types/rules'
import { draft2024 } from '../fixtures/draft-2024'

const fighter = 'class-2024-fighter'
const wizard = 'class-2024-wizard'
const subclassId = 'subclass-2024-fighter-champion'
const base = getRulesRepository('5e-2024')
const original = base.getSubclass(subclassId)
if (!original) throw new Error('缺少用于时间线探针的勇士子职')

function feature(id: string, properties: Partial<SubclassFeature>): SubclassFeature {
  return {
    id, subclassId, level: 3, name: id, englishName: id, summary: '', description: '',
    kind: 'choice', requiresChoice: true, optionIds: ['probe-a', 'probe-b', 'probe-c', 'probe-d', 'probe-e'],
    status: 'selectable', sourceIds: original?.sourceIds ?? [], ...properties,
  }
}

const counts = [0, 0, 1, 1, 2, 2, 3, 3]
const subclass: SubclassRule = { ...original, features: [
  feature('required-count', { selectionCountByLevel: counts }),
  feature('optional-count', { selectionCountByLevel: counts, optionalChoice: true }),
  feature('optional-fixed', { maxSelections: 2, optionalChoice: true }),
  feature('proficiency-count', { selectionsByProficiency: true }),
  feature('fixed-count', { minSelections: 2, maxSelections: 3 }),
] }
const repository = { ...base, getSubclass: (id: string) => id === subclassId ? subclass : base.getSubclass(id) }

function checkpoint(timeline: ReturnType<typeof buildTimeline>, id: string) {
  return timeline.find(item => item.id === `subclass-feature-${id}`)
}

describe('子职特性按职业等级的可选选择数量', () => {
  it('从实际等级解析固定检查点数量，降级与表尾行为正确', () => {
    const timeline = (level: number) => buildTimeline(fighter, level, { repository, subclassId })
    expect(checkpoint(timeline(2), 'required-count')).toBeUndefined()
    for (const [level, max] of [[3, 1], [5, 2], [7, 3], [20, 3], [4, 1]] as const) {
      expect(checkpoint(timeline(level), 'required-count')).toMatchObject({ required: true, minSelections: max, maxSelections: max })
      expect(checkpoint(timeline(level), 'optional-count')).toMatchObject({ required: false, minSelections: 0, maxSelections: max })
    }
    expect(checkpoint(timeline(7), 'optional-fixed')).toMatchObject({ required: false, minSelections: 0, maxSelections: 2 })
    expect(checkpoint(timeline(7), 'fixed-count')).toMatchObject({ required: true, minSelections: 2, maxSelections: 3 })
  })

  it('兼职按父职业等级取表，而旧熟练加值规格继续按总等级', () => {
    const classes = [{ classId: fighter, level: 5, subclassId }, { classId: wizard, level: 8 }]
    const timeline = buildTimeline(fighter, 13, { repository, classes, classSubclassIds: { [fighter]: subclassId } })
    const optional = checkpoint(timeline, 'optional-count')
    expect(optional).toMatchObject({ classId: fighter, classLevel: 3, required: false, minSelections: 0, maxSelections: 2 })
    expect(checkpoint(timeline, 'required-count')).toMatchObject({ minSelections: 2, maxSelections: 2 })
    expect(checkpoint(timeline, 'proficiency-count')).toMatchObject({ minSelections: 5, maxSelections: 5 })
    if (!optional) throw new Error('缺少可选检查点')
    const draft = draft2024({ classId: fighter, targetLevel: 13,
      multiclass: { enabled: true, primaryClassId: fighter, classes, levelOrder: [] } })
    expect(getCheckpointSelectionBounds(draft, optional)).toEqual({ min: 0, max: 2 })
  })
})
