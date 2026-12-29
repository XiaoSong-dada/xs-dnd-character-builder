import { describe, expect, it } from 'vitest'

import { personaMaskDefinitions, personaOwnedOptions, personaWornOptions } from '@/rules/data/persona-masks-2024'
import { getRulesRepository } from '@/rules/repositories'
import { buildTimelineForDraft } from '@/rules/timeline'
import { draft2024 } from '../fixtures/draft-2024'

const bard = 'class-2024-bard'
const subclassId = 'subclass-2024-tp-vss-bard-persona'
const source = 'source-2024-tp-valdas-spire'
const ownedCheckpointId = 'subclass-feature-tp-vss-bard-persona-persona-masks'
const wornCheckpointId = 'subclass-feature-tp-vss-bard-persona-worn-masks'

describe('假面学院人格面具数据', () => {
  it('登记九副面具的拥有与佩戴选项，只有佩戴时可以获得授法', () => {
    const repository = getRulesRepository('5e-2024')
    expect(personaMaskDefinitions.map(mask => mask.slug)).toEqual([
      'angel', 'archmage', 'devil', 'dragon', 'faceless', 'gladiator', 'hierophant', 'jester', 'noble',
    ])
    expect(personaOwnedOptions).toHaveLength(9)
    expect(personaWornOptions).toHaveLength(9)
    expect(new Set([...personaOwnedOptions, ...personaWornOptions].map(option => option.id)).size).toBe(18)
    for (const option of personaOwnedOptions) {
      expect(repository.getOption(option.id)).toEqual(option)
      expect(option.alwaysPreparedSpellIdsByLevel).toBeUndefined()
      expect(option.grantedSpells).toBeUndefined()
    }
    for (const option of personaWornOptions) {
      expect(repository.getOption(option.id)).toEqual(option)
      expect(option.requiredOptionIds).toEqual([option.id.replace('-worn-', '-owned-')])
    }
  })

  it('大法师、圣职者及无面者为唯一常备授法面具，按吟游诗人等级登记', () => {
    const grants = Object.fromEntries(personaWornOptions.filter(option => option.alwaysPreparedSpellIdsByLevel).map(option => [option.id, option.alwaysPreparedSpellIdsByLevel]))
    expect(grants).toEqual({
      'tp-vss-bard-persona-worn-archmage': {
        3: ['spell-2024-fire-bolt', 'spell-2024-thunderwave', 'spell-2024-scorching-ray'],
        5: ['spell-2024-lightning-bolt'],
        7: ['spell-2024-ice-storm'],
        9: ['spell-2024-wall-of-stone'],
      },
      'tp-vss-bard-persona-worn-faceless': { 3: ['spell-2024-disguise-self'] },
      'tp-vss-bard-persona-worn-hierophant': {
        3: ['spell-2024-spare-the-dying', 'spell-2024-cure-wounds', 'spell-2024-aid'],
        5: ['spell-2024-revivify'],
        7: ['spell-2024-death-ward'],
        9: ['spell-2024-mass-cure-wounds'],
      },
    })
    for (const option of personaWornOptions) {
      for (const spellIds of Object.values(option.alwaysPreparedSpellIdsByLevel ?? {})) {
        for (const spellId of spellIds) expect(getRulesRepository('5e-2024').getSpell(spellId), spellId).toBeDefined()
      }
    }
  })

  it.each([[3, 3, 1], [6, 4, 1], [14, 5, 2]])('吟游诗人 %i 级选择 %i 副拥有面具、佩戴至多 %i 副', (targetLevel, ownedCount, wornCount) => {
    const draft = draft2024({ classId: bard, subclassId, targetLevel, enabledSourceIds: [source] })
    const timeline = buildTimelineForDraft(draft)
    expect(timeline.find(checkpoint => checkpoint.id === ownedCheckpointId)).toMatchObject({
      required: true, minSelections: ownedCount, maxSelections: ownedCount, optionIds: personaOwnedOptions.map(option => option.id),
    })
    expect(timeline.find(checkpoint => checkpoint.id === wornCheckpointId)).toMatchObject({
      required: false, minSelections: 0, maxSelections: wornCount, optionIds: personaWornOptions.map(option => option.id),
    })
  })

  it('兼职按吟游诗人等级确定选择数量，关闭来源或不足3级移除检查点', () => {
    const fighter = 'class-2024-fighter'
    const draft = draft2024({ classId: fighter, targetLevel: 14, enabledSourceIds: [source],
      multiclass: { enabled: true, primaryClassId: fighter,
        classes: [{ classId: fighter, level: 11 }, { classId: bard, level: 3, subclassId }],
        levelOrder: [...Array<string>(11).fill(fighter), ...Array<string>(3).fill(bard)] } })
    const timeline = buildTimelineForDraft(draft)
    expect(timeline.find(checkpoint => checkpoint.id === ownedCheckpointId)).toMatchObject({ minSelections: 3, maxSelections: 3 })
    expect(timeline.find(checkpoint => checkpoint.id === wornCheckpointId)).toMatchObject({ minSelections: 0, maxSelections: 1 })
    for (const inactive of [{ ...draft, enabledSourceIds: [] }, draft2024({ classId: bard, subclassId, targetLevel: 2, enabledSourceIds: [source] })]) {
      expect(buildTimelineForDraft(inactive).some(checkpoint => [ownedCheckpointId, wornCheckpointId].includes(checkpoint.id))).toBe(false)
    }
  })
})
