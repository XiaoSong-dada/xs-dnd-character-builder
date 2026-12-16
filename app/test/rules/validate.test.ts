import { describe, expect, it } from 'vitest'

import { buildStartingEquipmentState } from '@/rules/starting-equipment'
import { validateDraft } from '@/rules/validate'
import type { AbilityScores, CharacterDraft } from '@/types/character'

function createDraft(): CharacterDraft {
  return {
    schemaVersion: 4,
    id: 'test',
    ruleset: '5e-2014',
    createdAt: '',
    updatedAt: '',
    targetLevel: 3,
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
    currentStep: 'validation',
  }
}

describe('validateDraft', () => {
  it('报告缺失职业、起源和姓名', () => {
    const issueIds = validateDraft(createDraft()).map((issue) => issue.id)
    expect(issueIds).toContain('class-required')
    expect(issueIds).toContain('origin-required')
    expect(issueIds).toContain('name-required')
  })

  it('报告职业时间线缺失选择', () => {
    const draft: CharacterDraft = {
      ...createDraft(),
      classId: 'class-2014-fighter',
      backgroundId: 'background-2014-soldier',
      raceId: 'race-2014-human',
      name: '凯恩',
    }
    expect(validateDraft(draft).some((issue) => issue.id === 'checkpoint-fighter-2014-skills-1')).toBe(true)
    expect(validateDraft(draft).some((issue) => issue.id === 'checkpoint-fighter-2014-subclass-3')).toBe(true)
  })

  it('报告费兹本龙裔缺少子种族与自选属性数量不足', () => {
    const withoutSubrace: CharacterDraft = {
      ...createDraft(),
      classId: 'class-2014-fighter',
      backgroundId: 'background-2014-soldier',
      raceId: 'race-2014-dragonborn-fizban',
      name: '凯恩',
      raceAbilityChoices: ['str', 'con'],
    }
    expect(validateDraft(withoutSubrace).some((issue) => issue.id === 'subrace-required')).toBe(true)

    const partialChoices: CharacterDraft = {
      ...createDraft(),
      classId: 'class-2014-fighter',
      backgroundId: 'background-2014-soldier',
      raceId: 'race-2014-dragonborn-fizban',
      subraceId: 'race-2014-dragonborn-fizban-chromatic',
      name: '凯恩',
      raceAbilityChoices: ['str'],
    }
    expect(validateDraft(partialChoices).some((issue) => issue.id === 'race-ability-choice')).toBe(true)
  })

  it('报告超过20的属性提升和不满足前置条件的专长', () => {
    const draft: CharacterDraft = {
      ...createDraft(),
      targetLevel: 8,
      classId: 'class-2014-fighter',
      backgroundId: 'background-2014-soldier',
      raceId: 'race-2014-human',
      name: '凯恩',
      baseAbilities: { str: 20, dex: 14, con: 13, int: 8, wis: 12, cha: 10 },
      selections: [
        { checkpointId: 'fighter-2014-asi-4', optionIds: ['asi-str-2'], confirmedAt: '' },
        { checkpointId: 'fighter-2014-asi-6', optionIds: ['feat-actor'], confirmedAt: '' },
      ],
    }
    const issues = validateDraft(draft)
    expect(issues.some((issue) => issue.id.startsWith('ability-improvement-'))).toBe(true)
    expect(issues.some((issue) => issue.id.startsWith('feat-prerequisite-'))).toBe(true)
  })

  it('2014 同一不可复选专长跨等级重复取得时报错并定位节点（问题 #29）', () => {
    const draft: CharacterDraft = {
      ...createDraft(),
      targetLevel: 8,
      classId: 'class-2014-fighter',
      backgroundId: 'background-2014-soldier',
      raceId: 'race-2014-human',
      name: '凯恩',
      baseAbilities: { str: 15, dex: 14, con: 13, int: 8, wis: 12, cha: 13 },
      selections: [
        { checkpointId: 'fighter-2014-asi-4', optionIds: ['feat-actor'], confirmedAt: '' },
        { checkpointId: 'fighter-2014-asi-6', optionIds: ['asi-str-2'], confirmedAt: '' },
        { checkpointId: 'fighter-2014-asi-8', optionIds: ['feat-actor'], confirmedAt: '' },
      ],
    }
    const duplicate = validateDraft(draft).find((issue) => issue.id === 'feat-duplicate-feat-actor')
    expect(duplicate).toBeTruthy()
    expect(duplicate?.message).toContain('不可复选专长「演员」被重复取得')
    expect(duplicate?.message).toContain('4级属性提升或专长')
    expect(duplicate?.message).toContain('8级属性提升或专长')
  })

  it('27点预算只校验基础值，不计入等级属性提升', () => {
    const draft: CharacterDraft = {
      ...createDraft(),
      targetLevel: 4,
      abilityMethod: 'point-buy',
      classId: 'class-2014-fighter',
      backgroundId: 'background-2014-soldier',
      raceId: 'race-2014-human',
      name: '凯恩',
      baseAbilities: { str: 18, dex: 16, con: 15, int: 8, wis: 10, cha: 8 },
      selections: [
        { checkpointId: 'fighter-2014-asi-4', optionIds: ['asi-int-2'], confirmedAt: '' },
      ],
    }

    const issues = validateDraft(draft)

    expect(issues.some((issue) => issue.id === 'ability-method-invalid')).toBe(false)
    expect(issues.some((issue) => issue.id.startsWith('ability-improvement-'))).toBe(false)
  })

  it('属性提升超过20时只报告属性提升错误，不误报27点预算', () => {
    const draft: CharacterDraft = {
      ...createDraft(),
      targetLevel: 4,
      abilityMethod: 'point-buy',
      classId: 'class-2014-fighter',
      backgroundId: 'background-2014-soldier',
      raceId: 'race-2014-human',
      name: '凯恩',
      baseAbilities: { str: 18, dex: 16, con: 15, int: 8, wis: 10, cha: 8 },
      selections: [
        { checkpointId: 'fighter-2014-asi-4', optionIds: ['asi-str-2'], confirmedAt: '' },
      ],
    }

    const issues = validateDraft(draft)

    expect(issues.some((issue) => issue.id === 'ability-method-invalid')).toBe(false)
    expect(issues.some((issue) => issue.id.startsWith('ability-improvement-'))).toBe(true)
  })

  it('2014 官方 27 点购点拒绝超过 15 或超支的基础值，并给出官方口径说明', () => {
    const official = (baseAbilities: AbilityScores): CharacterDraft => ({
      ...createDraft(),
      targetLevel: 4,
      abilityMethod: 'official-point-buy',
      classId: 'class-2014-fighter',
      backgroundId: 'background-2014-soldier',
      raceId: 'race-2014-human',
      name: '凯恩',
      baseAbilities,
    })

    const legal = validateDraft(official({ str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 }))
    expect(legal.some((issue) => issue.id === 'ability-method-invalid')).toBe(false)

    // 16 超出官方基础值上限 15。
    const aboveMaximum = validateDraft(official({ str: 16, dex: 14, con: 13, int: 8, wis: 8, cha: 8 })).find((issue) => issue.id === 'ability-method-invalid')
    expect(aboveMaximum?.resolution).toContain('官方购点')
    expect(aboveMaximum?.resolution).toContain('8—15')

    // 15/15/15/9/8/8 按官方成本花 28 点，超出 27 点预算。
    const overspent = validateDraft(official({ str: 15, dex: 15, con: 15, int: 9, wis: 8, cha: 8 })).find((issue) => issue.id === 'ability-method-invalid')
    expect(overspent?.resolution).toContain('27点')

    // 同样的 15/15/15/9/8/8 在既有自由购点团规下合法（22 点）。
    const free = validateDraft({ ...official({ str: 15, dex: 15, con: 15, int: 9, wis: 8, cha: 8 }), abilityMethod: 'point-buy' })
    expect(free.some((issue) => issue.id === 'ability-method-invalid')).toBe(false)
  })

  it('吟游诗人专精选择已熟练技能时不报未熟练错误', () => {
    const draft: CharacterDraft = {
      ...createDraft(),
      targetLevel: 3,
      classId: 'class-2014-bard',
      backgroundId: 'background-2014-sage',
      raceId: 'race-2014-human',
      name: '诗人',
      spellSelections: { cantripIds: [], knownSpellIds: [], preparedSpellIds: [], spellbookSpellIds: [], transcribedSpellIds: [] },
      selections: [
        { checkpointId: 'bard-2014-skills-1', optionIds: ['skill-insight', 'skill-history', 'skill-persuasion'], confirmedAt: '' },
        { checkpointId: 'bard-2014-expertise-3', optionIds: ['skill-insight', 'skill-history'], confirmedAt: '' },
      ],
    }

    const issues = validateDraft(draft)

    expect(issues.some((issue) => issue.id === 'expertise-without-proficiency')).toBe(false)
  })

  it('吟游诗人专精选择未熟练技能时报告未熟练错误', () => {
    const draft: CharacterDraft = {
      ...createDraft(),
      targetLevel: 3,
      classId: 'class-2014-bard',
      backgroundId: 'background-2014-sage',
      raceId: 'race-2014-human',
      name: '诗人',
      spellSelections: { cantripIds: [], knownSpellIds: [], preparedSpellIds: [], spellbookSpellIds: [], transcribedSpellIds: [] },
      selections: [
        { checkpointId: 'bard-2014-skills-1', optionIds: ['skill-insight', 'skill-history', 'skill-persuasion'], confirmedAt: '' },
        { checkpointId: 'bard-2014-expertise-3', optionIds: ['skill-deception', 'skill-history'], confirmedAt: '' },
      ],
    }

    const issues = validateDraft(draft)

    expect(issues.some((issue) => issue.id === 'expertise-without-proficiency')).toBe(true)
  })

  it('冒险净增金币不触发起始装备不同步', () => {
    const base: CharacterDraft = {
      ...createDraft(),
      classId: 'class-2014-fighter',
      backgroundId: 'background-2014-soldier',
      name: '凯恩',
      targetLevel: 1,
      startingEquipmentSelections: [
        { groupId: 'fighter-armor', optionId: 'chain-mail', pickedItemIds: [] },
        { groupId: 'fighter-primary', optionId: 'two-weapons', pickedItemIds: ['longsword', 'longsword'] },
        { groupId: 'fighter-ranged', optionId: 'handaxes', pickedItemIds: [] },
        { groupId: 'fighter-pack', optionId: 'explorer-pack', pickedItemIds: [] },
      ],
    }
    const synced = buildStartingEquipmentState(base, false)
    const draft: CharacterDraft = {
      ...base,
      inventory: synced.inventory,
      currency: synced.currency,
      adventureGold: 42,
    }
    expect(validateDraft(draft).some((issue) => issue.id === 'starting-equipment-out-of-sync')).toBe(false)
  })

  it('冒险来源自定义物品不触发 inventory-invalid，非冒险未知物品仍报错', () => {
    const adventureCustom: CharacterDraft = {
      ...createDraft(),
      inventory: [{
        id: 'adventure:test:custom-potion:1',
        itemId: '自定义药水',
        quantity: 1,
        sourceKind: 'adventure',
        sourceId: 'adventure',
        equippedQuantity: 0,
      }],
    }
    expect(validateDraft(adventureCustom).some((issue) => issue.id === 'inventory-invalid')).toBe(false)

    const classUnknown: CharacterDraft = {
      ...createDraft(),
      inventory: [{
        id: 'class:test:unknown-item:1',
        itemId: '不存在物品',
        quantity: 1,
        sourceKind: 'class',
        sourceId: 'test',
        equippedQuantity: 0,
      }],
    }
    expect(validateDraft(classUnknown).some((issue) => issue.id === 'inventory-invalid')).toBe(true)
  })
})

describe('validateSubclassSelections 子职特性多选校验', () => {
  const battleMasterSelections = (combatSuperiority: readonly string[] = [], extra7: readonly string[] = [], extra10: readonly string[] = []) => [
    { checkpointId: 'fighter-2014-skills-1', optionIds: ['skill-acrobatics', 'skill-athletics'], confirmedAt: '' },
    { checkpointId: 'fighter-2014-style-1', optionIds: ['style-dueling'], confirmedAt: '' },
    { checkpointId: 'fighter-2014-subclass-3', optionIds: ['subclass-2014-fighter-battle-master'], confirmedAt: '' },
    ...(combatSuperiority.length ? [{ checkpointId: 'subclass-feature-fighter-battle-master-combat-superiority', optionIds: combatSuperiority, confirmedAt: '' }] : []),
    ...(extra7.length ? [{ checkpointId: 'subclass-feature-fighter-battle-master-extra-maneuvers-7', optionIds: extra7, confirmedAt: '' }] : []),
    ...(extra10.length ? [{ checkpointId: 'subclass-feature-fighter-battle-master-extra-maneuvers-10', optionIds: extra10, confirmedAt: '' }] : []),
  ]

  function battleMasterDraft(targetLevel: number, selections: CharacterDraft['selections']): CharacterDraft {
    return {
      ...createDraft(),
      targetLevel,
      classId: 'class-2014-fighter',
      subclassId: 'subclass-2014-fighter-battle-master',
      selections,
    }
  }

  function issueIds(draft: CharacterDraft): string[] {
    return validateDraft(draft).map((issue) => issue.id)
  }

  it('选满 3 项战技：无互斥、未完成与索引提示', () => {
    const draft = battleMasterDraft(3, battleMasterSelections(['maneuver-precision', 'maneuver-trip', 'maneuver-rally']))
    const ids = issueIds(draft)
    expect(ids.some((id) => id.startsWith('subclass-feature-exclusive-'))).toBe(false)
    expect(ids.some((id) => id.startsWith('subclass-feature-choice-'))).toBe(false)
    expect(ids.some((id) => id.startsWith('checkpoint-subclass-feature-fighter-battle-master-combat-superiority'))).toBe(false)
    // 战技效果摘要已核验为 implemented，不再产生 index-only 提示。
    expect(ids.some((id) => id.startsWith('index-only-subclass-feature-fighter-battle-master-combat-superiority'))).toBe(false)
  })

  it('只选 2 项战技：无互斥报错，检查点报未完成', () => {
    const draft = battleMasterDraft(3, battleMasterSelections(['maneuver-precision', 'maneuver-trip']))
    const ids = issueIds(draft)
    expect(ids.some((id) => id.startsWith('subclass-feature-exclusive-'))).toBe(false)
    expect(ids).toContain('checkpoint-subclass-feature-fighter-battle-master-combat-superiority')
  })

  it('选 4 项战技（超选）：报最多只能选择 3 项', () => {
    const draft = battleMasterDraft(3, battleMasterSelections(['maneuver-precision', 'maneuver-trip', 'maneuver-rally', 'maneuver-menacing']))
    const exclusive = validateDraft(draft).find((issue) => issue.id === 'subclass-feature-exclusive-fighter-battle-master-combat-superiority')
    expect(exclusive?.severity).toBe('error')
    expect(exclusive?.message).toContain('最多只能选择 3 项')
  })

  it('单选特性互斥语义保持：图腾之灵选 2 项仍报选项互斥', () => {
    const totemDraft: CharacterDraft = {
      ...createDraft(),
      classId: 'class-2014-barbarian',
      subclassId: 'subclass-2014-barbarian-totem-warrior',
      selections: [
        { checkpointId: 'barbarian-2014-subclass-3', optionIds: ['subclass-2014-barbarian-totem-warrior'], confirmedAt: '' },
        { checkpointId: 'subclass-feature-barbarian-totem-warrior-totem-spirit', optionIds: ['totem-bear', 'totem-eagle'], confirmedAt: '' },
      ],
    }
    const exclusive = validateDraft(totemDraft).find((issue) => issue.id === 'subclass-feature-exclusive-barbarian-totem-warrior-totem-spirit')
    expect(exclusive?.severity).toBe('error')
    expect(exclusive?.message).toContain('选项互斥')
    expect(exclusive?.resolution).toContain('每个特性只能选择其中一项')
  })

  it('3 级战斗大师未选战技：不出现高等级额外战技提示，卓越战技提示存在', () => {
    const draft = battleMasterDraft(3, battleMasterSelections())
    const ids = issueIds(draft)
    // 7/10/15 级额外战技未解锁，不校验。
    expect(ids.some((id) => id.includes('extra-maneuvers'))).toBe(false)
    expect(ids).toContain('subclass-feature-choice-fighter-battle-master-combat-superiority')
    expect(ids).toContain('checkpoint-subclass-feature-fighter-battle-master-combat-superiority')
  })

  it('10 级完成 3/7 级战技、未完成 10 级：仅 10 级额外战技提示', () => {
    const draft = battleMasterDraft(10, battleMasterSelections(
      ['maneuver-precision', 'maneuver-trip', 'maneuver-rally'],
      ['maneuver-riposte', 'maneuver-menacing'],
    ))
    const ids = issueIds(draft)
    // 排除 index-only 提示（只针对已选选项生成，ID 也含特性名）。
    const relevant = (id: string): boolean => id.startsWith('subclass-feature-') || id.startsWith('checkpoint-subclass-feature-')
    expect(ids.some((id) => relevant(id) && id.includes('combat-superiority'))).toBe(false)
    expect(ids.some((id) => relevant(id) && id.includes('extra-maneuvers-7'))).toBe(false)
    expect(ids).toContain('subclass-feature-choice-fighter-battle-master-extra-maneuvers-10')
    expect(ids).toContain('checkpoint-subclass-feature-fighter-battle-master-extra-maneuvers-10')
  })

  it('10 级全部选满（3/2/2）：无子职特性选择相关报错', () => {
    const draft = battleMasterDraft(10, battleMasterSelections(
      ['maneuver-precision', 'maneuver-trip', 'maneuver-rally'],
      ['maneuver-riposte', 'maneuver-menacing'],
      ['maneuver-pushing', 'maneuver-disarming'],
    ))
    const ids = issueIds(draft)
    expect(ids.some((id) => id.startsWith('subclass-feature-exclusive-'))).toBe(false)
    expect(ids.some((id) => id.startsWith('subclass-feature-choice-'))).toBe(false)
    expect(ids.some((id) => id.startsWith('checkpoint-subclass-feature-fighter-battle-master-'))).toBe(false)
  })
})

describe('validateRaceSkillChoices 种族自选熟练校验', () => {
  function raceDraft(raceId: string, patch: Partial<CharacterDraft> = {}): CharacterDraft {
    return {
      ...createDraft(),
      raceId,
      backgroundId: 'background-2014-soldier',
      name: '测试',
      ...patch,
    }
  }

  function ids(draft: CharacterDraft): string[] {
    return validateDraft(draft).map((issue) => issue.id)
  }

  it('半精灵选满 2 项通过，选 3 项或越权选项报错', () => {
    const ok = raceDraft('race-2014-half-elf', { raceSkillChoices: ['skill-deception', 'skill-persuasion'] })
    expect(ids(ok).some((id) => id.startsWith('race-skill-choice-'))).toBe(false)

    const over = raceDraft('race-2014-half-elf', { raceSkillChoices: ['skill-deception', 'skill-persuasion', 'skill-stealth'] })
    expect(ids(over)).toContain('race-skill-choice-count')

    const missing = raceDraft('race-2014-half-elf')
    expect(ids(missing)).toContain('race-skill-choice-count')
  })

  it('兽人限定列表外选项报错', () => {
    const invalid = raceDraft('race-2014-orc', { raceSkillChoices: ['skill-deception', 'skill-persuasion'] })
    expect(ids(invalid)).toContain('race-skill-choice-invalid-skill-deception')
  })

  it('吉斯洋基技能/工具二选一互斥，工具侧满足时不要求技能', () => {
    const toolOnly = raceDraft('race-2014-gith-githyanki', { raceToolChoice: 'tool-thieves-tools' })
    expect(ids(toolOnly).some((id) => id.startsWith('race-skill-choice-') || id === 'githyanki-choice-exclusive')).toBe(false)

    const both = raceDraft('race-2014-gith-githyanki', { raceToolChoice: 'tool-thieves-tools', raceSkillChoices: ['skill-arcana'] })
    expect(ids(both)).toContain('githyanki-choice-exclusive')

    const neither = raceDraft('race-2014-gith-githyanki')
    expect(ids(neither)).toContain('race-skill-choice-count')
  })

  it('战俑未选工具给出警告但不阻塞；旧草稿无字段不报错', () => {
    const warforged = raceDraft('race-2014-warforged', { raceSkillChoices: ['skill-perception'] })
    expect(ids(warforged)).toContain('race-tool-choice-missing')
    expect(ids(warforged).filter((id) => id === 'race-tool-choice-missing')).toHaveLength(1)

    const legacy = raceDraft('race-2014-human')
    expect(ids(legacy).some((id) => id.startsWith('race-skill-choice-'))).toBe(false)
  })

  it('法师法术书数量超过升级名额（含抄录所得）时不报 spellbook-count', () => {
    const draft: CharacterDraft = {
      ...createDraft(),
      classId: 'class-2014-wizard',
      backgroundId: 'background-2014-sage',
      raceId: 'race-2014-human',
      name: '抄录法师',
      targetLevel: 1,
      spellSelections: {
        cantripIds: ['spell-2014-fire-bolt', 'spell-2014-mage-hand', 'spell-2014-ray-of-frost'],
        knownSpellIds: [],
        preparedSpellIds: ['spell-2014-magic-missile', 'spell-2014-shield', 'spell-2014-burning-hands'],
        spellbookSpellIds: ['spell-2014-magic-missile', 'spell-2014-shield', 'spell-2014-burning-hands', 'spell-2014-mage-armor', 'spell-2014-thunderwave', 'spell-2014-find-familiar', 'spell-2014-detect-magic'],
        transcribedSpellIds: ['spell-2014-detect-magic'],
      },
    }
    const issues = validateDraft(draft)
    expect(issues.some((issue) => issue.id === 'spellbook-count')).toBe(false)
    expect(issues.some((issue) => issue.id === 'spellbook-transcription-invalid')).toBe(false)
  })

  it('法师法术书少于升级名额仍报 spellbook-count', () => {
    const draft: CharacterDraft = {
      ...createDraft(),
      classId: 'class-2014-wizard',
      backgroundId: 'background-2014-sage',
      raceId: 'race-2014-human',
      name: '缺书法师',
      targetLevel: 1,
      spellSelections: {
        cantripIds: ['spell-2014-fire-bolt', 'spell-2014-mage-hand', 'spell-2014-ray-of-frost'],
        knownSpellIds: [],
        preparedSpellIds: ['spell-2014-magic-missile'],
        spellbookSpellIds: ['spell-2014-magic-missile'],
        transcribedSpellIds: [],
      },
    }
    const issues = validateDraft(draft)
    expect(issues.some((issue) => issue.id === 'spellbook-count')).toBe(true)
  })

  it('转录记录包含不在法术书中或职业池外的法术时报 spellbook-transcription-invalid', () => {
    const draft: CharacterDraft = {
      ...createDraft(),
      classId: 'class-2014-wizard',
      backgroundId: 'background-2014-sage',
      raceId: 'race-2014-human',
      name: '异常转录',
      targetLevel: 1,
      spellSelections: {
        cantripIds: ['spell-2014-fire-bolt', 'spell-2014-mage-hand', 'spell-2014-ray-of-frost'],
        knownSpellIds: [],
        preparedSpellIds: ['spell-2014-magic-missile'],
        spellbookSpellIds: ['spell-2014-magic-missile', 'spell-2014-shield', 'spell-2014-burning-hands', 'spell-2014-mage-armor', 'spell-2014-thunderwave', 'spell-2014-find-familiar'],
        transcribedSpellIds: ['spell-2014-cure-wounds'],
      },
    }
    const issues = validateDraft(draft)
    expect(issues.some((issue) => issue.id === 'spellbook-transcription-invalid')).toBe(true)
  })

  it('转录记录合法（书中且可用）且数量达标时不报错', () => {
    const draft: CharacterDraft = {
      ...createDraft(),
      classId: 'class-2014-wizard',
      backgroundId: 'background-2014-sage',
      raceId: 'race-2014-human',
      name: '合法转录',
      targetLevel: 1,
      spellSelections: {
        cantripIds: ['spell-2014-fire-bolt', 'spell-2014-mage-hand', 'spell-2014-ray-of-frost'],
        knownSpellIds: [],
        preparedSpellIds: ['spell-2014-magic-missile', 'spell-2014-shield', 'spell-2014-burning-hands'],
        spellbookSpellIds: ['spell-2014-magic-missile', 'spell-2014-shield', 'spell-2014-burning-hands', 'spell-2014-mage-armor', 'spell-2014-thunderwave', 'spell-2014-find-familiar', 'spell-2014-detect-magic'],
        transcribedSpellIds: ['spell-2014-detect-magic'],
      },
    }
    const issues = validateDraft(draft)
    expect(issues.some((issue) => issue.id === 'spellbook-count')).toBe(false)
    expect(issues.some((issue) => issue.id === 'spellbook-transcription-invalid')).toBe(false)
  })
})
