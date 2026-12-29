import { describe, expect, it } from 'vitest'
import { getRulesRepository } from '@/rules/repositories'
import { getDefaultEnabledSourceIds, isSourceEnabled } from '@/rules/source-books'
import { buildTimelineForDraft } from '@/rules/timeline'
import { getMulticlassPrerequisite } from '@/rules/multiclass-prerequisites'
import { listCharacterFeatures } from '@/rules/multiclass-features'
import { applyResourceChange, applyRestRecovery, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { CharacterJsonService } from '@/services/character-json'
import { isStartingEquipmentComplete, buildStartingEquipmentState } from '@/rules/starting-equipment'
import { deriveWeaponAttack } from '@/rules/weapon-attacks'
import { deriveCharacter } from '@/rules/derive'
import { getFeatEligibility } from '@/rules/feats'
import { getFeatEligibilityContext } from '@/rules/feat-eligibility'
import { getCheckpointCandidates, getSpellFreeCastings, getMulticlassSpellSlots, getSpellcastingConfig } from '@/rules/spellcasting'
import { draft2024, selection } from '../fixtures/draft-2024'

const cases = [
  ['5e-2014', 'blood-hunter', 4],
  ['5e-2014', 'illrigger', 5],
  ['5e-2024', 'pugilist', 6],
  ['5e-2024', 'gunslinger', 7],
  ['5e-2024', 'monster-hunter', 4],
  ['5e-2024', 'kindred', 6],
] as const

describe('A05 第三方职业', () => {
  for (const [ruleset, slug, count] of cases) {
    const repo = getRulesRepository(ruleset)
    const id = 'class-' + ruleset.slice(3) + '-' + slug
    it(slug + ' 来源隔离、装备、兼职、各分支 1—20 级与导入导出', () => {
      const rule = repo.getClass(id)
      if (!rule) throw new Error(id)
      expect(getRulesRepository(ruleset === '5e-2014' ? '5e-2024' : '5e-2014').getClass(id)).toBeUndefined()
      expect(isSourceEnabled(rule.sourceIds, getDefaultEnabledSourceIds(ruleset), repo)).toBe(false)
      expect(getMulticlassPrerequisite(ruleset, id)?.anyOf.length).toBeGreaterThan(0)
      const equipment = repo.getClassStartingEquipment(id)
      if (!equipment) throw new Error(id + '缺少装备')
      for (const item of [...equipment.fixedGrants, ...equipment.groups.flatMap(g => g.options.flatMap(o => o.grants))]) {
        expect(repo.getEquipment(item.itemId), item.itemId).toBeDefined()
      }
      const branches = repo.subclasses.filter(s => s.classId === id)
      expect(branches).toHaveLength(count)
      for (const branch of branches) {
        expect(repo.getOption(branch.id)?.name).toBe(branch.name)
        for (let targetLevel = 1; targetLevel <= 20; targetLevel++) {
          const d = draft2024({ ruleset, targetLevel, enabledSourceIds: rule.sourceIds, classId: id, subclassId: targetLevel >= branch.selectionLevel ? branch.id : undefined })
          const timeline = buildTimelineForDraft(d)
          expect(timeline.some(cp => cp.kind === 'subclass' && cp.optionIds.includes(branch.id))).toBe(targetLevel >= branch.selectionLevel)
          expect(listCharacterFeatures(d).some(f => 'subclassId' in f)).toBe(targetLevel >= branch.selectionLevel)
          expect(listCharacterFeatures({ ...d, enabledSourceIds: [] })).toEqual([])
          for (const cp of timeline) {
            if (cp.kind === 'ability-improvement') continue
            for (const option of cp.optionIds) expect(repo.getOption(option) ?? repo.getFeat(option) ?? repo.getEquipment(option), option).toBeDefined()
          }
          if (targetLevel === 20) {
            const loaded = CharacterJsonService.importDraft(CharacterJsonService.exportDraft(d))
            expect(loaded.classId).toBe(id)
            expect(loaded.subclassId).toBe(branch.id)
            expect(listSessionResources(loaded)).toEqual(listSessionResources(d))
          }
        }
      }
    })
  }
  it.each([['illrigger', 200], ['blood-hunter', 160]] as const)('%s 起始金币替代全部职业装备', (slug, gp) => {
    const d = draft2024({ ruleset: '5e-2014', classId: 'class-2014-' + slug,
      startingEquipmentSelections: [{ groupId: slug + '-weapons', optionId: slug + '-gold-' + gp, pickedItemIds: [] }] })
    expect(isStartingEquipmentComplete(d)).toBe(true)
    const built = buildStartingEquipmentState(d)
    expect(built.currency.gp).toBe(gp)
    expect(built.inventory).toEqual([])
  })
  it('血族氏族前置、属性上限、鲜血及近战精通', () => {
    const d = draft2024({ classId: 'class-2024-kindred', subclassId: 'subclass-2024-kindred-brujah', enabledSourceIds: ['source-2024-tp-vtm'], targetLevel: 20,
      selections: [selection('class-2024-kindred-awakening-20', ['str', 'con', 'int', 'dex'].map(k => 'class-2024-kindred-awaken-' + k))] })
    const repo = getRulesRepository(d.ruleset)
    const timeline = buildTimelineForDraft(d)
    expect(timeline.filter(cp => cp.featCategories?.includes('bloodline'))).toHaveLength(5)
    const mastery = timeline.find(cp => cp.candidateKind === 'weapon-mastery')!
    const weapons = getCheckpointCandidates(d, mastery)
    expect(weapons).toContain('equipment-2024-longsword')
    expect(weapons).not.toContain('equipment-2024-longbow')
    const pool = listSessionResources(d).find(r => r.name === '鲜血点')!
    expect(pool.max).toBe(11)
    const state = applyResourceChange(createInitialSessionState(d.id, 10), pool.id, 11, 11).state
    expect(applyRestRecovery(state, [pool], 'long-rest').resourceUsage?.[pool.id]).toBe(11)
    expect(deriveCharacter(d).abilities).toEqual({ str: 21, dex: 16, con: 15, int: 10, wis: 12, cha: 10 })
    expect(deriveCharacter({ ...d, baseAbilities: { ...d.baseAbilities, str: 29, con: 24 } }).abilities).toMatchObject({ str: 30, con: 25 })
    expect(deriveCharacter({ ...d, enabledSourceIds: [] }).abilities).toEqual(d.baseAbilities)
    const thin = repo.getFeat('feat-2024-tp-thin-blooded')!
    expect(getFeatEligibility(thin, getFeatEligibilityContext(d)).available).toBe(false)
    const artist = { ...d, subclassId: 'subclass-2024-kindred-toreador', targetLevel: 11, selections: [
      selection('class-2024-kindred-skills-1', ['skill-athletics', 'skill-history']),
      selection('subclass-feature-subclass-2024-kindred-toreador-soul', ['skill-insight', 'skill-arcana']),
    ] }
    expect(deriveCharacter(artist).abilities.dex).toBe(16)
    const expertise = buildTimelineForDraft(artist).find(c => c.candidateKind === 'proficient-skills')!
    expect([...getCheckpointCandidates(artist, expertise)].sort()).toEqual(['skill-arcana', 'skill-athletics', 'skill-history', 'skill-insight'])
    const ready = { ...artist, selections: [...artist.selections, selection(expertise.id, ['skill-arcana', 'skill-history', 'skill-insight'])] }
    expect(deriveCharacter(ready).skills['skill-arcana']?.value).toBe(7)
    expect(buildTimelineForDraft({ ...ready, enabledSourceIds: [] })).toEqual([])
  })
  it('惧恶之手选择授予体质施法及免费次数，改换子职后回收', () => {
    const draft = draft2024({ classId: 'class-2024-pugilist', subclassId: 'subclass-2024-pugilist-dread', enabledSourceIds: ['source-2024-tp-pugilist'] })
    const cp = buildTimelineForDraft(draft).find(c => c.spellPool?.level === 1)!
    const selected = { ...draft, selections: [selection(cp.id, getCheckpointCandidates(draft, cp).slice(0, 1))] }
    expect(getSpellFreeCastings(selected)).toMatchObject([{ ability: 'con', count: 1, recovery: 'long-rest' }])
    expect(getSpellFreeCastings({ ...selected, subclassId: 'subclass-2024-pugilist-hound' })).toEqual([])
  })
  it('魔典研究分级且不泛化目标重击，专家打击与秘学会施法按职业等级', () => {
    const draft = draft2024({ classId: 'class-2024-monster-hunter', subclassId: 'subclass-2024-monster-hunter-occultist', targetLevel: 13,
      enabledSourceIds: ['source-2024-tp-grim-hollow'], baseAbilities: { str: 14, dex: 14, con: 10, int: 16, wis: 10, cha: 10 } })
    expect(buildTimelineForDraft(draft).filter(cp => cp.id.includes('grimoire-')).map(cp => cp.minSelections)).toEqual([2, 1, 1])
    const cp = 'class-2024-monster-hunter-grimoire-1'
    const tongue = 'class-2024-monster-hunter-tongue-1'
    const languages = (indices: number[]) => buildTimelineForDraft({ ...draft, selections: [selection(cp, indices.map(i => 'class-2024-monster-hunter-target-' + i))] }).find(item => item.id === tongue)?.optionIds
    expect(languages([])).toEqual([])
    expect(languages([3, 4])).toEqual(['class-2024-monster-hunter-tongue-4'])
    expect(languages([0, 1])).not.toContain('class-2024-monster-hunter-tongue-4')
    const weapon = getRulesRepository('5e-2024').getEquipment('equipment-2024-longsword')!
    expect(deriveWeaponAttack(draft, deriveCharacter(draft), weapon)?.damageBonus).toBe(5)
    expect(getSpellcastingConfig(draft)?.maxSpellLevelByClassLevel[12]).toBe(3)
  })
  it('铳士风险骰、特有弹药、斩尽杀绝及魔弹客准备施法', () => {
    const draft = draft2024({ classId: 'class-2024-gunslinger', subclassId: 'subclass-2024-gunslinger-spellslinger', targetLevel: 10, enabledSourceIds: ['source-2024-tp-valdas-spire'] })
    expect(getSpellcastingConfig(draft)?.preparedCountByLevel?.[9]).toBe(7)
    expect(listSessionResources(draft).find(r => r.name === '风险骰')?.max).toBe(5)
    const item = getRulesRepository('5e-2024').getEquipment('equipment-2024-tp-vss-revolver')!
    expect(deriveWeaponAttack(draft, deriveCharacter(draft), item)).toMatchObject({ damageDice: '2d6', damageBonus: 0, proficient: true })
    expect(deriveWeaponAttack({ ...draft, targetLevel: 11 }, deriveCharacter(draft), item)?.damageBonus).toBe(2)
    expect(deriveWeaponAttack({ ...draft, enabledSourceIds: [] }, deriveCharacter(draft), item)).toBeUndefined()
  })
  it('赌具随拳斗士起始熟练联动，改选触发复核，金币方案不发赌具', () => {
    const d = draft2024({ classId: 'class-2024-pugilist', enabledSourceIds: ['source-2024-tp-pugilist'],
      selections: [selection('class-2024-pugilist-gaming-1', ['class-2024-pugilist-game-1'])],
      startingEquipmentSelections: [{ groupId: 'pugilist-2024-starting', optionId: 'pugilist-2024-a', pickedItemIds: ['equipment-2024-dragonchess'] }] })
    expect(isStartingEquipmentComplete(d)).toBe(true)
    const changed = { ...d, selections: [selection('class-2024-pugilist-gaming-1', ['class-2024-pugilist-game-0'])] }
    expect(isStartingEquipmentComplete(changed)).toBe(false)
    expect(buildStartingEquipmentState(changed).inventory.some(i => i.itemId === 'equipment-2024-dice')).toBe(true)
    const gold = { ...changed, startingEquipmentSelections: [{ groupId: 'pugilist-2024-starting', optionId: 'pugilist-2024-b', pickedItemIds: [] }] }
    expect(isStartingEquipmentComplete(gold)).toBe(true)
    expect(buildStartingEquipmentState(gold).inventory).toEqual([])
  })
  it('拳斗士防御、锐气、猎犬及街角圣徒资源', () => {
    const draft = draft2024({ classId: 'class-2024-pugilist', subclassId: 'subclass-2024-pugilist-hound', targetLevel: 20, enabledSourceIds: ['source-2024-tp-pugilist'] })
    expect(deriveCharacter(draft).armorClass.value).toBe(14)
    expect(listSessionResources(draft).filter(item => item.name === '锐气').map(item => item.max)).toEqual([12])
    expect(listSessionResources({ ...draft, targetLevel: 6, subclassId: 'subclass-2024-pugilist-saint' }).find(item => item.name === '圣疗')?.max).toBe(18)
  })
  it('邪狱使缄印、交移骰与筑灭师法术使用职业等级', () => {
    const draft = draft2024({ ruleset: '5e-2014', classId: 'class-2014-illrigger', subclassId: 'subclass-2014-illrigger-architect', targetLevel: 7, enabledSourceIds: ['tp-illrigger-index'] })
    expect(listSessionResources(draft).find(item => item.name === '极恶禁令')?.max).toBe(5)
    expect(listSessionResources(draft).find(item => item.name === '炼狱交移')?.max).toBe(4)
    const config = getSpellcastingConfig(draft)
    expect(config?.maxSpellLevelByClassLevel[6]).toBe(2)
    expect(config?.classSpellIds.filter(id => getRulesRepository('5e-2014').getSpell(id)?.sourceIds.includes('tp-illrigger-index'))).toHaveLength(8)
    expect(getMulticlassSpellSlots(draft).filter(s => !s.pact).map(s => s.count)).toEqual([4, 2])
  })
  it('血猎手血咒成长、短休、暗黑增幅与渎魂契约法术', () => {
    const base = draft2024({ ruleset: '5e-2014', classId: 'class-2014-blood-hunter', enabledSourceIds: ['tp-blood-hunter-index'], targetLevel: 10 })
    expect(deriveCharacter(base).speed.value).toBe(35)
    const ghost = { ...base, subclassId: 'subclass-2014-blood-hunter-ghostslayer' }
    const pool = listSessionResources(ghost).find(r => r.name === '鲜血恶戾')
    if (!pool) throw new Error('未登记血咒')
    expect(pool.max).toBe(3)
    const used = applyResourceChange(createInitialSessionState(ghost.id, 30), pool.id, pool.max, pool.max).state
    expect(applyRestRecovery(used, [pool], 'short-rest').resourceUsage?.[pool.id] ?? 0).toBe(0)
    const profane = { ...base, subclassId: 'subclass-2014-blood-hunter-profane-soul' }
    expect(getSpellcastingConfig(profane)?.mode).toBe('pact')
    expect(getMulticlassSpellSlots(profane)).toEqual([{ level: 2, count: 2, pact: true }])
    const variant = { ...profane, selections: [selection('class-2014-blood-hunter-hemocraft-1', ['class-2014-blood-hunter-wis'])] }
    expect(getSpellcastingConfig(variant)?.ability).toBe('wis')
    const hybrid = draft2024({ ...variant, targetLevel: 12, multiclass: {
      enabled: true, primaryClassId: base.classId!, classes: [
        { classId: base.classId!, level: 10, subclassId: profane.subclassId }, { classId: 'class-2014-warlock', level: 2 },
      ], levelOrder: [...Array<string>(10).fill(base.classId!), 'class-2014-warlock', 'class-2014-warlock'],
    } })
    expect(getMulticlassSpellSlots(hybrid)).toEqual([{ level: 3, count: 2, pact: true }])
    const curse = buildTimelineForDraft(ghost).find(c => c.id.endsWith('curse-1'))
    if (!curse) throw new Error('缺少血咒')
    const chosen = { ...ghost, selections: [selection(curse.id, curse.optionIds.slice(0, 1))] }
    expect(CharacterJsonService.importDraft(CharacterJsonService.exportDraft(chosen)).selections).toEqual(chosen.selections)
  })
})
