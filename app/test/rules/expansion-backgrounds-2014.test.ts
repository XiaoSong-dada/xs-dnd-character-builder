import { describe, expect, it } from 'vitest'
import { rulesRepository as repo } from '@/rules/repository'
import { rulesRepository2024 } from '@/rules/repositories'
import { getOriginStepBlockers } from '@/rules/origins'
import { isSourceEnabled } from '@/rules/source-books'
import { buildStartingEquipmentState } from '@/rules/starting-equipment'
import { getAvailableSpells, getSpellcastingConfig } from '@/rules/spellcasting'
import { parseCharacterDraft } from '@/services/draft-storage'
import { draft2024 } from '../fixtures/draft-2024'

function draft(slug: string) {
  const backgroundId = 'background-2014-' + slug
  const bg = repo.getBackground(backgroundId)
  if (!bg) throw new Error(backgroundId)
  return draft2024({
    ruleset: '5e-2014', classId: 'class-2014-cleric', targetLevel: 9, raceId: 'race-2014-dwarf',
    backgroundId, enabledSourceIds: bg.sourceIds, backgroundSkillIds: bg.skillChoices?.optionIds.slice(0, 2) ?? bg.skillIds,
    backgroundToolIds: bg.toolChoices?.optionIds?.slice(0, 1) ?? bg.toolIds,
    languages: ['龙语', '地精语'].slice(0, bg.languageChoices),
  })
}

describe('A02 扩展背景', () => {
  it.each([
    ['simic-scientist', 10], ['faceless', 10], ['witchlight-hand', 8], ['anthropologist', 10],
    ['archaeologist', 25], ['reformed-cultist', 15], ['celebrity-adventurers-scion', 30],
    ['plaintiff', 20], ['haunted-one', 0], ['investigator', 10],
  ] as const)('%s 来源、选择、特性与装备可往返', (slug, gp) => {
    const d = draft(slug)
    const id = d.backgroundId ?? ''
    const bg = repo.getBackground(id)
    expect(rulesRepository2024.getBackground(id)).toBeUndefined()
    expect(bg?.originFeatId).toBeUndefined()
    expect(bg?.abilityChoices).toBeUndefined()
    expect(isSourceEnabled(bg?.sourceIds ?? [], [], repo)).toBe(false)
    expect(isSourceEnabled(bg?.sourceIds ?? [], d.enabledSourceIds, repo)).toBe(true)
    expect(repo.getBackgroundFeatures(id)[0]?.name).toBe(bg?.featureName)
    expect(getOriginStepBlockers(d, repo).filter(b => b.id.startsWith('background'))).toEqual([])
    const state = buildStartingEquipmentState(d)
    expect(state.currency.gp).toBe(gp)
    expect(state.currency.sp).toBe(slug === 'haunted-one' ? 1 : 0)
    expect(state.inventory.some(e => e.sourceKind === 'background')).toBe(true)
    for (const item of state.inventory) expect(repo.getEquipment(item.itemId)).toBeDefined()
    const loaded = parseCharacterDraft(JSON.parse(JSON.stringify({ ...d, ...state })))
    expect(loaded?.backgroundSkillIds).toEqual(d.backgroundSkillIds)
    expect(loaded?.backgroundToolIds).toEqual(d.backgroundToolIds)
    expect(loaded?.languages).toEqual(d.languages)
    expect(loaded?.inventory).toEqual(state.inventory)
  })
  it('噩梦缠身的特殊语言与技能必须合法，调查员不能重复选技能', () => {
    const d = draft('haunted-one')
    const blockers = getOriginStepBlockers({ ...d, languages: ['矮人语', '精灵语'], backgroundSkillIds: ['skill-religion', 'skill-history'] }, repo)
    expect(blockers.map(b => b.id)).toEqual(expect.arrayContaining(['background-languages-restricted', 'background-skill-choice']))
    expect(getOriginStepBlockers({ ...draft('investigator'), backgroundSkillIds: ['skill-insight', 'skill-insight'] }, repo).some(b => b.id === 'background-skill-choice')).toBe(true)
    expect(getOriginStepBlockers({ ...draft('archaeologist'), backgroundToolIds: ['flute'] }, repo).some(b => b.id.includes('background-tool-choice-invalid'))).toBe(true)
  })
  it('仅启用公会来源才扩展施法候选，不自动准备', () => {
    const d = draft('simic-scientist')
    const config = getSpellcastingConfig(d)
    if (!config) throw new Error('缺少牧师施法配置')
    expect(repo.backgrounds.filter(bg => bg.sourceIds.includes('ggr-2018-index'))).toHaveLength(10)
    for (const id of repo.getBackground(d.backgroundId ?? '')?.expandedSpellPool ?? []) {
      expect(repo.getSpell(id), id).toBeDefined()
    }
    expect(getAvailableSpells(d, config).some(s => s.id === 'spell-2014-druidcraft')).toBe(true)
    expect(getAvailableSpells({ ...d, enabledSourceIds: [] }, config).some(s => s.id === 'spell-2014-druidcraft')).toBe(false)
    expect(d.spellSelections.preparedSpellIds).toEqual([])
  })
  it('巫光雇工和起诉人的可选装备使用具体物品，不重复发放工具熟练', () => {
    for (const slug of ['witchlight-hand', 'plaintiff']) {
      const d = draft(slug)
      const groups = repo.getBackgroundStartingEquipment(d.backgroundId ?? '')?.groups ?? []
      expect(groups).toHaveLength(slug === 'witchlight-hand' ? 2 : 1)
      for (const group of groups) {
        for (const option of group.options) {
          const state = buildStartingEquipmentState({ ...d, startingEquipmentSelections: [{ groupId: group.id, optionId: option.id, pickedItemIds: [] }] })
          for (const grant of option.grants) {
            expect(repo.getEquipment(grant.itemId)).toBeDefined()
            expect(state.inventory.filter(e => e.itemId === grant.itemId)).toHaveLength(1)
          }
        }
      }
    }
  })
  it('切换背景重新发放装备，旧背景不重复授予', () => {
    const first = buildStartingEquipmentState(draft('faceless'))
    const second = buildStartingEquipmentState({ ...draft('investigator'), inventory: first.inventory })
    expect(second.inventory.some(e => e.itemId === 'disguise-kit')).toBe(false)
    expect(second.inventory.filter(e => e.itemId === 'magnifying-glass')).toHaveLength(1)
    expect(second.currency.gp).toBe(10)
  })
})
