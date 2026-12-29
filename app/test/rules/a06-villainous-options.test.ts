import { describe, expect, it } from 'vitest'
import { getFeatPool } from '@/rules/feats'
import { getRulesRepository } from '@/rules/repositories'
import { buildTimelineForDraft } from '@/rules/timeline'
import { validateDraft } from '@/rules/validate'
import { draft2024, selection } from '../fixtures/draft-2024'

const repo = getRulesRepository('5e-2024')
const second = 'source-2024-ua-villainous-2'
const third = 'source-2024-ua-villainous-3'
const overflow = 'invocation-2024-ua-elemental-overflow-'
const transmute = 'invocation-2024-ua-elemental-transmutation-'
describe('A06-C 反派二、三期配套', () => {
  it('三期四起源与四恩惠按来源、等级与属性上限过滤', () => {
    const pool = (level: number, source: string) => getFeatPool(repo, ['origin', 'epic-boon'], { level, enabledSourceIds: [source] }).filter(f => f.sourceIds.includes(third))
    expect(pool(19, second)).toHaveLength(0)
    expect(pool(1, third).map(f => f.name).sort()).toEqual(['赎罪者恩典', '邪教育成者', '陷阱大师', '阴招黑手'].sort())
    expect(pool(18, third)).toHaveLength(4)
    const boons = pool(19, third).filter(f => f.category === 'epic-boon')
    expect(boons).toHaveLength(4)
    for (const feat of boons) {
      expect(feat.choices?.[0]).toMatchObject({ abilityCap: 30, abilityBonus: 1 })
      for (const id of feat.choices?.[0]?.optionIds ?? []) expect(repo.getOption(id), id).toBeDefined()
    }
  })
  it('二期两种祈唤不限定宗主，满溢只可不同元素复选，转化不可复选', () => {
    const d = draft2024({ classId: 'class-2024-warlock', targetLevel: 7, enabledSourceIds: [second] })
    const at = (level: number, source = second) => buildTimelineForDraft({ ...d, enabledSourceIds: [source] }).find(cp => cp.id === 'class-2024-warlock-invocations-' + level)?.optionIds.filter(id => id.includes('ua-elemental'))
    expect(at(1)).toHaveLength(0)
    expect(at(2)).toHaveLength(5)
    expect(at(5)).toHaveLength(10)
    expect(at(5, third)).toHaveLength(0)
    const duplicates = (ids: string[]) => validateDraft({ ...d, selections: [selection('class-2024-warlock-invocations-5', [ids[0]!]), selection('class-2024-warlock-invocations-7', [ids[1]!])] }).some(i => i.id === 'ua-elemental-invocation-conflict')
    expect(duplicates([overflow + 'fire', overflow + 'cold'])).toBe(false)
    expect(duplicates([overflow + 'fire', overflow + 'fire'])).toBe(true)
    expect(duplicates([transmute + 'fire', transmute + 'cold'])).toBe(true)
  })
})
