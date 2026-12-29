import { describe, expect, it } from 'vitest'
import { canCastSpellWithSlots, getAlwaysPreparedSpellIds, getSpellFreeCastings } from '@/rules/spellcasting'
import { buildTimelineForDraft } from '@/rules/timeline'
import { draft2024, selection } from '../fixtures/draft-2024'

const classId = 'class-2024-druid'
const subclassId = 'subclass-2024-tp-fgd-druid-blossom'
const checkpointId = 'subclass-feature-tp-fgd-druid-blossom-floral-form'
const sourceId = 'source-2024-tp-floral-dragons'
const spell = (slug: string) => `spell-2024-${slug}`
const character = (flower: string, targetLevel: number) => draft2024({
  classId, subclassId, targetLevel, enabledSourceIds: [sourceId], selections: [selection(checkpointId, [`tp-fgd-floral-form-${flower}`])],
})

describe('林木护御', () => {
  it('德鲁伊 6 级只获一次树肤术免位施法，原有准备与法术位路径独立', () => {
    const draft = character('cherry', 6)
    const barkskin = spell('barkskin')
    const freeCastings = (value: ReturnType<typeof character>) => getSpellFreeCastings(value).filter(grant => grant.spellId === barkskin)
    expect(freeCastings({ ...draft, targetLevel: 5 })).toEqual([])
    expect(freeCastings(draft)).toMatchObject([{ sourceId: 'tp-fgd-druid-blossom-dendrology-defenses', count: 1, recovery: 'long-rest', ability: 'wis' }])
    expect(freeCastings({ ...draft, enabledSourceIds: [] })).toEqual([])
    expect(getAlwaysPreparedSpellIds(draft)).not.toContain(barkskin)
    expect(canCastSpellWithSlots(draft, barkskin)).toBe(false)

    const prepared = { ...draft, spellSelections: { ...draft.spellSelections, preparedSpellIds: [barkskin] } }
    expect(canCastSpellWithSlots(prepared, barkskin)).toBe(true)
    const ranger = { ...prepared, classId: 'class-2024-ranger' }
    expect(canCastSpellWithSlots(ranger, barkskin)).toBe(true)
    expect(freeCastings(ranger)).toEqual([])
  })
})

describe('花苑形态', () => {
  it('德鲁伊 3 级从 21 种花中选一，关书后不再显示检查点或授法', () => {
    const draft = character('cherry', 3)
    const checkpoint = buildTimelineForDraft(draft).find(item => item.id === checkpointId)
    expect(checkpoint).toMatchObject({ required: true, minSelections: 1, maxSelections: 1 })
    expect(new Set(checkpoint?.optionIds).size).toBe(21)
    expect(getAlwaysPreparedSpellIds(draft)).toContain(spell('sleep'))
    const closed = { ...draft, enabledSourceIds: [] }
    expect(buildTimelineForDraft(closed).some(item => item.id === checkpointId)).toBe(false)
    expect(getAlwaysPreparedSpellIds(closed)).not.toContain(spell('sleep'))
  })

  it.each([
    ['amaranth', 'goodberry', 'heroes-feast'],
    ['cherry', 'sleep', 'etherealness'],
    ['rhododendron', 'bane', 'mordenkainen-s-sword'],
  ])('%s 的繁花盛放法术在德鲁伊 14 级常备', (flower, firstSpell, fullBloomSpell) => {
    expect(getAlwaysPreparedSpellIds(character(flower, 13))).not.toContain(spell(fullBloomSpell))
    expect(getAlwaysPreparedSpellIds(character(flower, 14))).toEqual(expect.arrayContaining([spell(firstSpell), spell(fullBloomSpell)]))
  })

  it('翡翠葛与苋同获神莓术，14 级不授予英雄宴', () => {
    const spells = getAlwaysPreparedSpellIds(character('jade-vine', 14))
    expect(spells).toContain(spell('goodberry'))
    expect(spells).not.toContain(spell('heroes-feast'))
  })

  it.each(['cherry', 'wisteria'])('%s 的每日免位以太化使用长休恢复近似结算', flower => {
    const draft = character(flower, 14)
    const freeCastings = (value: ReturnType<typeof character>) => getSpellFreeCastings(value).filter(grant => grant.spellId === spell('etherealness'))
    expect(freeCastings(draft)).toMatchObject([{ count: 1, recovery: 'long-rest', ability: 'wis' }])
    expect(freeCastings({ ...draft, targetLevel: 13 })).toEqual([])
    expect(freeCastings({ ...draft, enabledSourceIds: [] })).toEqual([])
  })
})
