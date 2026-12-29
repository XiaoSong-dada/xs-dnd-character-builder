import { describe, expect, it } from 'vitest'

import { getRaceAbilityBonuses } from '@/rules/derive'
import { rulesRepository } from '@/rules/repository'
import { officialExpansionRaces2014 } from '@/rules/data/races-official-expansions-2014'
import type { CharacterDraft } from '@/types/character'

function draft(patch: Partial<CharacterDraft> = {}): CharacterDraft {
  return {
    schemaVersion: 4,
    id: 'origin-test',
    ruleset: '5e-2014',
    createdAt: '',
    updatedAt: '',
    targetLevel: 1,
    abilityMethod: 'standard-array',
    preferences: [],
    raceAbilityChoices: [],
    backgroundSkillIds: [],
    backgroundToolIds: [],
    languages: [],
    proficiencyReplacements: [],
    baseAbilities: { str: 15, dex: 14, con: 13, int: 8, wis: 12, cha: 10 },
    selections: [],
    startingEquipmentSelections: [],
    inventory: [],
    currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
    adventureGold: 0,
    equipmentNeedsReview: false,
    name: '',
    alignment: '',
    notes: '',
    currentStep: 'origin',
    ...patch,
  }
}

describe('2014 origins', () => {
  it('registers all extended core races and every base background', () => {
    // 种族数量随第三方补录批次增长（G3-I1 起含胧忆岛／谦卑林），按「核心 35 主族 / 37 亚种齐备」+ 下界断言。
    const baseRaces = rulesRepository.races.filter((item) => !item.parentRaceId)
    const subraces = rulesRepository.races.filter((item) => item.parentRaceId)
    const newExpansionIds = new Set([...officialExpansionRaces2014.map((item) => item.id), 'race-2014-dankwood-goblin'])
    const coreRaceIds = baseRaces.filter((item) => !item.id.startsWith('race-2014-tp-') && !item.id.startsWith('race-2014-motm-') && !newExpansionIds.has(item.id))
    expect(coreRaceIds).toHaveLength(35)
    expect(subraces.filter((item) => !item.id.startsWith('race-2014-tp-') && !newExpansionIds.has(item.id))).toHaveLength(37)
    expect(baseRaces.length).toBeGreaterThanOrEqual(35)
    expect(subraces.length).toBeGreaterThanOrEqual(37)
    // 背景数量随补全批次增长（G 批次起），这里按「核心集合必须齐备」断言，避免每次补数据都要改计数。
    const baseBackgroundIds = rulesRepository.backgrounds
      .filter((item) => !item.parentBackgroundId)
      .map((item) => item.id)
    expect(new Set(baseBackgroundIds).size).toBe(baseBackgroundIds.length)
    for (const id of [
      // PHB 核心 13
      'background-2014-acolyte', 'background-2014-charlatan', 'background-2014-criminal', 'background-2014-entertainer',
      'background-2014-folk-hero', 'background-2014-guild-artisan', 'background-2014-hermit', 'background-2014-noble',
      'background-2014-outlander', 'background-2014-sage', 'background-2014-sailor', 'background-2014-soldier',
      'background-2014-urchin',
      // 扩展：SCAG 12 / GGR 9 / MOT 1
      'background-2014-city-watch', 'background-2014-clan-crafter', 'background-2014-cloistered-scholar',
      'background-2014-courtier', 'background-2014-faction-agent', 'background-2014-far-traveler',
      'background-2014-inheritor', 'background-2014-knight-of-the-order', 'background-2014-mercenary-veteran',
      'background-2014-urban-bounty-hunter', 'background-2014-uthgardt-tribe-member', 'background-2014-waterdhavian-noble',
      'background-2014-azorius-functionary', 'background-2014-boros-legionnaire', 'background-2014-dimir-operative',
      'background-2014-golgari-agent', 'background-2014-gruul-anarch', 'background-2014-izzet-engineer',
      'background-2014-orzhov-representative', 'background-2014-rakdos-cultist', 'background-2014-selesnya-initiate',
      'background-2014-athlete',
      // G 批次 G-A：GoS 4 / AI 3 / EGtW 2
      'background-2014-marine', 'background-2014-fisher', 'background-2014-shipwright', 'background-2014-smuggler',
      'background-2014-failed-merchant', 'background-2014-rival-intern', 'background-2014-gambler',
      'background-2014-grinner', 'background-2014-volstrucker-agent',
      // G2 批次：BMT 2 / Bigby 2 / 寻路者指南 1 / Plane Shift 2
      'background-2014-rewarded', 'background-2014-ruined',
      'background-2014-giant-foundling', 'background-2014-rune-carver',
      'background-2014-house-agent', 'background-2014-vizier', 'background-2014-inquisitor',
    ]) {
      expect(baseBackgroundIds, id).toContain(id)
    }
    expect(rulesRepository.backgrounds.filter((item) => item.parentBackgroundId)).toHaveLength(5)
  })

  it('G2 批次背景必须登记原创 description 与背景特性', () => {
    const g2Ids = [
      'background-2014-rewarded', 'background-2014-ruined',
      'background-2014-giant-foundling', 'background-2014-rune-carver',
      'background-2014-house-agent', 'background-2014-vizier', 'background-2014-inquisitor',
    ]
    for (const id of g2Ids) {
      const background = rulesRepository.getBackground(id)
      expect(background, id).toBeDefined()
      expect(background?.description.length ?? 0, id).toBeGreaterThan(40)
      expect(background?.featureName, id).toBeTruthy()
      const features = rulesRepository.getBackgroundFeatures(id)
      expect(features.length, id).toBeGreaterThanOrEqual(1)
      expect(features[0]?.name, id).toBe(background?.featureName)
    }
  })

  it('试行内容（Plane Shift）登记为 dm-only 且来源为第三方', () => {
    for (const id of ['background-2014-vizier', 'background-2014-inquisitor']) {
      const background = rulesRepository.getBackground(id)
      expect(background?.status, id).toBe('dm-only')
      expect(background?.sourceIds, id).toContain('tp-planshift-index')
    }
  })

  it('combines parent and subrace bonuses', () => {
    expect(getRaceAbilityBonuses(draft({
      raceId: 'race-2014-dwarf',
      subraceId: 'race-2014-dwarf-mountain',
    }))).toEqual({ con: 2, str: 2 })
  })

  it('variant human replaces the ordinary human bonuses', () => {
    expect(getRaceAbilityBonuses(draft({
      raceId: 'race-2014-human',
      subraceId: 'race-2014-human-variant',
      raceAbilityChoices: ['str', 'con'],
    }))).toEqual({ str: 1, con: 1 })
  })

  it('fizban dragonborn applies grouped flexible bonuses (+2/+1 in choice order)', () => {
    expect(getRaceAbilityBonuses(draft({
      raceId: 'race-2014-dragonborn-fizban',
      subraceId: 'race-2014-dragonborn-fizban-chromatic',
      raceAbilityChoices: ['str', 'con'],
    }))).toEqual({ str: 2, con: 1 })
  })

  it('fizban dragonborn group order follows the selection order', () => {
    expect(getRaceAbilityBonuses(draft({
      raceId: 'race-2014-dragonborn-fizban',
      subraceId: 'race-2014-dragonborn-fizban-metallic',
      raceAbilityChoices: ['con', 'dex'],
    }))).toEqual({ con: 2, dex: 1 })
  })

  it('shifter subrace supplies the full ability bonuses while the parent adds none', () => {
    expect(getRaceAbilityBonuses(draft({
      raceId: 'race-2014-shifter',
      subraceId: 'race-2014-shifter-beasthide',
    }))).toEqual({ con: 2, str: 1 })
  })

  it('扩展背景数据完整性：ID 唯一、变体引用双向有效、技能已注册、description 非空', () => {
    const backgrounds = rulesRepository.backgrounds
    const ids = backgrounds.map((b) => b.id)
    expect(new Set(ids).size).toBe(ids.length)
    const byId = new Map(backgrounds.map((b) => [b.id, b]))
    const optionIds = new Set(rulesRepository.options.map((o) => o.id))
    for (const bg of backgrounds) {
      if (bg.parentBackgroundId) {
        expect(byId.get(bg.parentBackgroundId), `${bg.id} 的父背景应存在`).toBeTruthy()
        expect(byId.get(bg.parentBackgroundId)?.variantIds, `${bg.id} 应在父背景 variantIds 中`).toContain(bg.id)
      }
      for (const variantId of bg.variantIds) {
        expect(byId.get(variantId)?.parentBackgroundId, `${variantId} 应反向指向父背景`).toBe(bg.id)
      }
      for (const skillId of bg.skillIds) {
        expect(optionIds.has(skillId), `${bg.id} 技能 ${skillId} 已注册`).toBe(true)
      }
      for (const toolId of bg.toolIds) {
        expect(toolId, `${bg.id} 工具 ID 格式`).toMatch(/^tool-[a-z-]+$/)
      }
      expect(bg.description.trim(), `${bg.id} 应有展开介绍`).not.toBe('')
    }
  })

  it('tiefling legacy stacks its +1 on top of the parent charisma +2', () => {
    expect(getRaceAbilityBonuses(draft({
      raceId: 'race-2014-tiefling',
      subraceId: 'race-2014-tiefling-legacy-zariel',
    }))).toEqual({ cha: 2, str: 1 })
  })

  it('扩展种族数据完整性：ID 唯一、父子引用双向有效、灵活加值分组互斥', () => {
    const ids = rulesRepository.races.map((race) => race.id)
    expect(new Set(ids).size).toBe(ids.length)
    const byId = new Map(rulesRepository.races.map((race) => [race.id, race]))
    for (const race of rulesRepository.races) {
      if (race.parentRaceId) {
        expect(byId.get(race.parentRaceId), `${race.id} 的父种族应存在`).toBeTruthy()
      }
      for (const subraceId of race.subraceIds) {
        const subrace = byId.get(subraceId)
        expect(subrace, `${race.id} 声明的子种族应存在`).toBeTruthy()
        expect(subrace?.parentRaceId, `${subraceId} 应反向指向父种族`).toBe(race.id)
      }
      expect(race.flexibleBonusGroups && race.flexibleBonusCount, `${race.id} 灵活加值分组与单组互斥`).toBeFalsy()
      for (const group of race.flexibleBonusGroups ?? []) {
        expect(group.count, `${race.id} 分组 count 应为正数`).toBeGreaterThan(0)
      }
    }
  })

  it('种族熟练登记完整：固定/自选/工具/武器字段与 ID 合法', () => {
    const byId = new Map(rulesRepository.races.map((race) => [race.id, race]))
    // 固定技能熟练（11 处，含精灵系与兽化人系继承源）。
    expect(byId.get('race-2014-elf')?.skillProficiencies).toEqual(['skill-perception'])
    expect(byId.get('race-2014-half-orc')?.skillProficiencies).toEqual(['skill-intimidation'])
    expect(byId.get('race-2014-goliath')?.skillProficiencies).toEqual(['skill-athletics'])
    expect(byId.get('race-2014-tabaxi')?.skillProficiencies).toEqual(['skill-perception', 'skill-stealth'])
    expect(byId.get('race-2014-shifter')?.skillProficiencies).toEqual(['skill-perception'])
    expect(byId.get('race-2014-shifter-beasthide')?.skillProficiencies).toEqual(['skill-athletics'])
    // 自选技能熟练（13 处规格存在）。
    expect(byId.get('race-2014-half-elf')?.skillProficiencyChoices).toEqual({ count: 2 })
    expect(byId.get('race-2014-orc')?.skillProficiencyChoices?.count).toBe(2)
    expect(byId.get('race-2014-orc')?.skillProficiencyChoices?.optionIds).toHaveLength(7)
    expect(byId.get('race-2014-minotaur')?.skillProficiencyChoices?.optionIds).toEqual(['skill-intimidation', 'skill-persuasion'])
    expect(byId.get('race-2014-centaur')?.skillProficiencyChoices?.optionIds).toHaveLength(4)
    // 工具熟练（4 处）与武器/护甲（9 处）。
    expect(byId.get('race-2014-dwarf')?.toolProficiencyChoices).toEqual({ count: 1 })
    expect(byId.get('race-2014-warforged')?.toolProficiencyChoices).toEqual({ count: 1 })
    expect(byId.get('race-2014-gith-githyanki')?.weaponArmorProficiencies).toContain('longsword')
    expect(byId.get('race-2014-dwarf')?.weaponArmorProficiencies).toEqual(['battleaxe', 'handaxe', 'light-hammer', 'warhammer'])
    expect(byId.get('race-2014-elf-high')?.weaponArmorProficiencies).toEqual(['longsword', 'shortsword', 'longbow', 'shortbow'])
    // 所有熟练字段的选项 ID 必须可解析（技能）或为展示级 ID。
    for (const race of rulesRepository.races) {
      for (const skillId of race.skillProficiencies ?? []) {
        expect(rulesRepository.getOption(skillId), `${race.id} 固定技能 ${skillId} 应可解析`).toBeTruthy()
      }
      for (const optionId of race.skillProficiencyChoices?.optionIds ?? []) {
        expect(rulesRepository.getOption(optionId), `${race.id} 自选技能 ${optionId} 应可解析`).toBeTruthy()
      }
    }
    // 矮人描述补全（战斗训练 + 工具熟练）。
    expect(byId.get('race-2014-dwarf')?.description).toContain('矮人战斗训练')
    expect(byId.get('race-2014-dwarf')?.description).toContain('工具熟练')
  })
})
