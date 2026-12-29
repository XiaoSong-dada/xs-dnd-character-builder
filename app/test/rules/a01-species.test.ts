import { describe, expect, it } from 'vitest'
import { getRulesRepository, rulesRepository2024 as repo } from '@/rules/repositories'
import { getEquipmentWarnings } from '@/rules/equipment-state'
import { getDefaultEnabledSourceIds } from '@/rules/source-books'
import { collectRaceSkillIds, deriveCharacter, getRaceAbilityBonuses } from '@/rules/derive'
import { getEffectiveSpeciesFeatures, getSpeciesChoiceCheckpoints, getSpeciesProficiencyBlockers, getSpeciesToolProficiencies, getValidSpeciesChoice } from '@/rules/origins'
import { applyResourceChange, applyRestRecovery, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { getAlwaysPreparedSpellIds } from '@/rules/spellcasting'
import { parseCharacterDraft } from '@/services/draft-storage'
import { draft2024, selection } from '../fixtures/draft-2024'

const old = getRulesRepository('5e-2014')
const species = ['hederan', 'snowborn', 'canisar', 'tarandus', 'manikin', 'scourgeborne', 'floral-dragonborn']
function draft(slug: string, choices: Record<string, string> = {}, targetLevel = 4) {
  const raceId = 'species-2024-tp-' + slug
  return draft2024({ raceId, targetLevel, speciesSizeChoice: 'small', enabledSourceIds: repo.getRace(raceId)?.sourceIds ?? [],
    selections: Object.entries(choices).map(([key, value]) => selection(raceId + '-' + key, [raceId + '-' + value])) })
}
describe('A01 扩展种族与物种', () => {
  it('阴林地精只在 2014 获得固定属性和语言', () => {
    const raceId = 'race-2014-dankwood-goblin'
    const d = draft2024({ raceId, ruleset: '5e-2014', classId: 'class-2014-fighter', enabledSourceIds: ['muk-index'] })
    expect(repo.getRace(raceId)).toBeUndefined()
    expect(old.getRace(raceId)).toMatchObject({ size: 'small', darkvision: 60, fixedLanguages: ['通用语', '地精语'], speed: 30 })
    expect(getRaceAbilityBonuses(d)).toEqual({ dex: 2, wis: 1 })
    expect(getRaceAbilityBonuses({ ...d, enabledSourceIds: [] })).toEqual({})
    expect(parseCharacterDraft(JSON.parse(JSON.stringify(d)))?.raceId).toBe(raceId)
  })
  it.each(species)('%s 版本、来源、草稿往返', (slug) => {
    const d = draft(slug)
    expect(d.enabledSourceIds).toHaveLength(1)
    expect(getDefaultEnabledSourceIds('5e-2024')).not.toContain(d.enabledSourceIds[0])
    expect(old.getRace(d.raceId ?? '')).toBeUndefined()
    expect(getRaceAbilityBonuses(d)).toEqual({})
    expect(getEffectiveSpeciesFeatures(d, repo).length).toBeGreaterThan(0)
    const off = { ...d, enabledSourceIds: [] }
    expect(getEffectiveSpeciesFeatures(off, repo)).toEqual([])
    expect(listSessionResources(off).filter((r) => r.id.startsWith('species-'))).toEqual([])
    const loaded = parseCharacterDraft(JSON.parse(JSON.stringify(d)))
    expect(loaded?.raceId).toBe(d.raceId)
    expect(loaded?.enabledSourceIds).toEqual(d.enabledSourceIds)
  })
  it('节日包技能检查与限次施法、短长休', () => {
    for (const [slug, skill] of [['canisar', 'skill-nature'], ['tarandus', 'skill-perception']] as const) {
      const d = draft(slug)
      expect(getSpeciesProficiencyBlockers(d, repo).length).toBeGreaterThan(0)
      expect(collectRaceSkillIds({ ...d, raceSkillChoices: [skill] })).toEqual([skill])
      expect(collectRaceSkillIds({ ...d, raceSkillChoices: ['skill-arcana'] })).toEqual([])
    }
    expect(deriveCharacter(draft('tarandus')).speed.value).toBe(35)
    expect(getAlwaysPreparedSpellIds(draft('snowborn'))).toContain('spell-2024-chill-touch')
    for (const [slug, spell, short] of [['hederan', 'legacy-beast-bond', false], ['snowborn', 'false-life', false], ['canisar', 'guidance', true], ['tarandus', '', true]] as const) {
      const d = draft(slug)
      const resource = listSessionResources(d).find((r) => r.id.startsWith(d.raceId ?? ''))
      if (!resource) throw new Error(slug)
      if (spell) expect(resource.spellId).toBe('spell-2024-' + spell)
      const state = applyResourceChange(createInitialSessionState(d.id, 10), resource.id, 1, resource.max).state
      expect(applyRestRecovery(state, [resource], 'short-rest').resourceUsage?.[resource.id] ?? 0).toBe(short ? 0 : 1)
      expect(applyRestRecovery(state, [resource], 'long-rest').resourceUsage?.[resource.id] ?? 0).toBe(0)
    }
  })
  it('护层与型号互不干扰，穿甲不覆盖护层，盾牌仍生效', () => {
    const d = draft('manikin', { plating: 'tormentor', model: 'handler' })
    expect(getSpeciesChoiceCheckpoints(d, repo)).toHaveLength(2)
    expect(collectRaceSkillIds(d)).toEqual(['skill-stealth'])
    expect(getSpeciesToolProficiencies(d, repo).map((x) => x.id)).toEqual(['equipment-2024-disguise-kit'])
    const inventory = ['leather-armor', 'shield'].map((key) => ({ id: key, itemId: 'equipment-2024-' + key, quantity: 1, equippedQuantity: 1 }))
    expect(deriveCharacter({ ...d, inventory }).armorClass.value).toBe(20)
    expect(deriveCharacter(draft('manikin', { plating: 'infiltrator' })).armorClass.value).toBe(13)
    const changed = draft('manikin', { model: 'custodian', plating: 'sentinel-str' }, 5)
    expect(collectRaceSkillIds(changed)).toEqual([])
    expect(listSessionResources(changed).some((r) => r.id.endsWith('-intercept') && r.max === 3)).toBe(true)
  })
  it('未着甲护层可采用更优无甲防御，中重甲护层阻止武僧移动并提示训练', () => {
    const monk = (plating: string) => ({
      ...draft('manikin', { plating, model: 'handler' }), classId: 'class-2024-monk',
      baseAbilities: { str: 12, dex: 14, con: 13, int: 8, wis: 18, cha: 10 },
    })
    const light = deriveCharacter(monk('infiltrator'))
    expect(light.armorClass.value).toBe(16)
    expect(light.speed.value).toBe(40)
    for (const armor of ['sentinel-dex', 'tormentor']) {
      const d = monk(armor)
      expect(deriveCharacter(d).speed.value).toBe(30)
      expect(deriveCharacter(d).armorClass.value).toBe(armor === 'tormentor' ? 17 : 15)
      expect(getEquipmentWarnings(d).some((item) => item.id === 'species-plating-training')).toBe(true)
    }
  })
  it('灾孽者血系按等级成长且邪恶阵营加值可撤销', () => {
    for (const lineage of ['spider', 'beast', 'stag', 'bat']) for (const level of [1, 3, 4, 5, 9, 17, 20]) {
      const d = draft('scourgeborne', { lineage, alignment: 'evil' }, level)
      const actual = deriveCharacter(d)
      expect(actual.speed.value).toBe(lineage === 'stag' ? 40 : 30)
      expect(actual.savingThrows.dex.value).toBe(actual.modifiers.dex + actual.proficiencyBonus.value)
      const r = listSessionResources(d).find((item) => item.id.startsWith(d.raceId ?? ''))
      expect(r?.max).toBe(level < 3 ? undefined : level < 5 ? 1 : actual.proficiencyBonus.value)
      if (r) expect(r.recovery).toBe(lineage === 'bat' ? 'short-rest' : 'long-rest')
    }
    const good = deriveCharacter(draft('scourgeborne', { alignment: 'good' }))
    expect(good.savingThrows.dex.value).toBe(good.modifiers.dex)
  })
  it('花卉六传承必选，改选只保留一项技能，五级解锁绽放', () => {
    const base = draft('floral-dragonborn')
    const [cp] = getSpeciesChoiceCheckpoints(base, repo)
    if (!cp) throw new Error('未登记花卉传承')
    expect(cp.required).toBe(true)
    expect(cp.optionIds).toHaveLength(6)
    expect(getValidSpeciesChoice(base, repo, cp.id)).toBeUndefined()
    expect(listSessionResources(base).filter((r) => r.id.startsWith('species-'))).toHaveLength(0)
    const skills = ['persuasion', 'perception', 'medicine', 'intimidation', 'athletics', 'acrobatics']
    cp.optionIds.forEach((id, i) => {
      const d = { ...base, selections: [selection(cp.id, [id])] }
      expect(collectRaceSkillIds(d)).toEqual(['skill-' + skills[i]])
      expect(listSessionResources(d).filter((r) => r.id.startsWith('species-'))).toHaveLength(1)
      expect(listSessionResources({ ...d, targetLevel: 5 }).filter((r) => r.id.startsWith('species-'))).toHaveLength(2)
      expect(parseCharacterDraft(JSON.parse(JSON.stringify(d)))?.selections).toEqual(d.selections)
      expect(collectRaceSkillIds({ ...d, enabledSourceIds: [] })).toEqual([])
    })
  })
})
