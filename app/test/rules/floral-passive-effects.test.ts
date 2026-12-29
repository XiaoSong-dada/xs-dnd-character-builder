import { describe, expect, it } from 'vitest'
import { deriveCharacter } from '@/rules/derive'
import { getFloralPassiveEffects } from '@/rules/floral-passive-effects'
import type { CharacterDraft } from '@/types/character'
import { draft2024, selection } from '../fixtures/draft-2024'

const source = 'source-2024-tp-floral-dragons'
const druid = 'class-2024-druid'
const warlock = 'class-2024-warlock'
const fighter = 'class-2024-fighter'
const blossom = 'subclass-2024-tp-fgd-druid-blossom'
const fungus = 'subclass-2024-tp-fgd-warlock-mushroom'
const checkpoint = 'subclass-feature-tp-fgd-druid-blossom-floral-form'
const flowers = (level: number, slug: string) => draft2024({ classId: druid, subclassId: blossom, targetLevel: level, enabledSourceIds: [source],
  selections: [selection(checkpoint, [`tp-fgd-floral-form-${slug}`])] })
const descriptions = (draft: CharacterDraft) => getFloralPassiveEffects(draft, deriveCharacter(draft)).map(effect => effect.description)

describe('花苑形态与蘑契师静态效果', () => {
  it.each(['aconite', 'clematis', 'larkspur'])('%s的毒素抗性14级提升至免疫', slug => {
    expect(descriptions(flowers(2, slug))).toEqual([])
    expect(descriptions(flowers(3, slug))).toEqual(['毒素伤害抗性'])
    expect(descriptions(flowers(14, slug))).toEqual(['毒素伤害免疫'])
  })
  it.each(['azalea', 'hydrangea', 'peony', 'succulent'])('%s花型抗中毒豁免优势', slug => {
    expect(descriptions(flowers(3, slug))).toEqual(['对抗中毒的豁免检定具有优势'])
  })
  it.each(['cherry', 'dandelion', 'heliconia', 'wisteria'])('%s花型免疫魔法睡眠', slug => {
    expect(descriptions(flowers(3, slug))).toEqual(['免疫魔法睡眠'])
  })
  it.each(['henbit', 'water-lily'])('%s采用种族基础速度计算泳速，14级强化', slug => {
    for (const level of [3, 14]) {
      const draft = flowers(level, slug)
      const derived = deriveCharacter(draft)
      const adjusted = { ...derived, speed: { value: 45, sources: [{ id: 'race-speed', label: '种族速度', value: 25, detail: '' }, { id: 'feat-speed', label: '专长', value: 20, detail: '' }] } }
      const effects = getFloralPassiveEffects(draft, adjusted).map(effect => effect.description)
      expect(effects).toEqual(level === 3 ? ['游泳速度 25 尺'] : ['游泳速度 50 尺', '可以在水下呼吸', '寒冷伤害免疫'])
      expect(adjusted.speed.value).toBe(45)
    }
  })
  it.each(['jade-vine', 'dandelion', 'heliconia', 'star-of-bethlehem'])('%s仅14级飞行速度等于当前步行速度', slug => {
    const draft = flowers(14, slug)
    const derived = deriveCharacter(draft)
    expect(getFloralPassiveEffects(draft, { ...derived, speed: { ...derived.speed, value: 45 } }).map(effect => effect.description)).toContain('飞行速度 45 尺')
    expect(descriptions(flowers(13, slug)).some(description => description.includes('飞行速度'))).toBe(false)
  })
  it('关源、错父项、重复/失效/非法花型均撤销效果', () => {
    const draft = flowers(14, 'aconite')
    for (const invalid of [{ ...draft, enabledSourceIds: [] }, { ...draft, classId: fighter }, { ...draft, subclassId: undefined },
      { ...draft, selections: [...draft.selections, ...draft.selections] }, { ...draft, selections: draft.selections.map(item => ({ ...item, invalidatedAt: '2026-12-23' })) },
      { ...draft, selections: [selection(checkpoint, ['tp-fgd-floral-form-aconite', 'tp-fgd-floral-form-clematis'])] }, flowers(14, 'unknown')]) {
      expect(descriptions(invalid)).toEqual([])
    }
  })
  it('蘑契师10级获得暗蚀抗性及15尺盲视，关源和错父项不生效', () => {
    const draft = draft2024({ classId: warlock, subclassId: fungus, targetLevel: 10, enabledSourceIds: [source] })
    expect(descriptions(draft)).toEqual(['暗蚀伤害抗性', '盲视 15 尺'])
    expect(descriptions({ ...draft, targetLevel: 9 })).toEqual([])
    expect(descriptions({ ...draft, enabledSourceIds: [] })).toEqual([])
    expect(descriptions({ ...draft, classId: fighter })).toEqual([])
  })
  it('兼职按所属德鲁伊、魔契师等级，两个子职的静态效果可并存', () => {
    const draft = { ...flowers(3, 'aconite'), targetLevel: 13, classId: warlock, subclassId: fungus, multiclass: { enabled: true, primaryClassId: warlock,
      classes: [{ classId: warlock, level: 10, subclassId: fungus }, { classId: druid, level: 3, subclassId: blossom }], levelOrder: [] } }
    expect(descriptions(draft)).toEqual(['毒素伤害抗性', '暗蚀伤害抗性', '盲视 15 尺'])
    const below = { ...draft, multiclass: { ...draft.multiclass, classes: [{ classId: warlock, level: 9, subclassId: fungus }, { classId: druid, level: 4, subclassId: blossom }] } }
    expect(descriptions(below)).toEqual(['毒素伤害抗性'])
  })
})
