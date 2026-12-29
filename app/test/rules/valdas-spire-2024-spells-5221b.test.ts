import { describe, expect, it } from 'vitest'

import { getRulesRepository } from '@/rules/repositories'
import { getAvailableSpells } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-valdas-spire'
const cases = [
  ['cosmic-horror', '寰宇怖景', 'Cosmic Horror', 3, '咒法', 'sorcerer warlock wizard', '动作', '60尺', 'V、S、M（一本梦境日记）', '专注，至多1分钟', true, false],
  ['flashback', '时光回溯', 'Flashback', 3, '预言', 'bard cleric wizard', '动作', '自身', 'V、S', '立即', false, false],
  ['rusting-grasp', '锈蚀之握', 'Rusting Grasp', 3, '变化', 'druid sorcerer wizard', '动作', '触碰', 'V、S', '立即', false, false],
  ['s-ance', '通灵仪式', 'Séance', 3, '死灵', 'bard wizard', '10分钟', '自身', 'V、S、M（水晶球、塔罗牌或通灵板之一，以及价值50+GP的熏香）', '1分钟', false, false],
  ['mandy-s-marvelous-dress', '曼蒂的华美礼裙', "Mandy's Marvelous Dress", 4, '咒法', 'bard', '动作', '触碰', 'V、S、M（价值100+GP的玻璃鞋）', '专注，特殊', true, false],
  ['soul-effigy', '灵魂替身', 'Soul Effigy', 4, '死灵', 'warlock', '1分钟或仪式', '触碰', 'V、S、M（价值1+CP的稻草娃娃）', '8小时', false, true],
  ['sword-of-judgment', '审判之剑', 'Sword of Judgment', 5, '咒法', 'cleric paladin', '动作', '60尺', 'V、S、M（一缕马尾毛）', '专注，至多1分钟', true, false],
  ['frenzy', '狂乱不羁', 'Frenzy', 6, '惑控', 'bard wizard', '动作', '120尺', 'V、S、M（一滴新鲜血液）', '专注，至多1分钟', true, false],
  ['rocks-fall', '石从天降', 'Rocks Fall', 8, '咒法', 'druid sorcerer warlock wizard', '动作', '120尺', 'V、S、M（十枚骰子）', '立即', false, false],
] as const

describe('瓦尔达2024法术 §5221 后半', () => {
  it.each(cases)('%s 具有同版核验的全部元数据且不重复', (slug, name, englishName, level, school, classes, castingTime, range, components, duration, concentration, ritual) => {
    const repository = getRulesRepository('5e-2024')
    const id = `spell-2024-tp-valdas-spire-${slug}`
    expect(repository.getSpell(id)).toMatchObject({ id, name, englishName, ruleset: '5e-2024', level, school,
      classIds: classes.split(' ').map(value => `class-2024-${value}`), castingTime, range, components, duration, concentration, ritual,
      status: 'selectable', sourceIds: [source] })
    expect(repository.spells.filter(spell => spell.englishName === englishName)).toHaveLength(1)
    expect(getRulesRepository('5e-2014').getSpell(id)).toBeUndefined()
    expect(getRulesRepository('5e-2014').getSpell(`spell-2014-${slug}`)?.sourceIds).toContain('tp-valdas-spire-index')
  })

  it('法术候选按来源、所属职业和当前可选环阶判断', () => {
    const prefix = 'spell-2024-tp-valdas-spire-'
    const wizard = draft2024({ classId: 'class-2024-wizard', targetLevel: 5, enabledSourceIds: [source] })
    const spells = getAvailableSpells(wizard).map(spell => spell.id)
    expect(spells).toContain(prefix + 's-ance')
    expect(spells).toContain(prefix + 'cosmic-horror')
    expect(spells).not.toContain(prefix + 'rocks-fall')
    expect(getAvailableSpells({ ...wizard, targetLevel: 15 }).map(spell => spell.id)).toContain(prefix + 'rocks-fall')
    expect(getAvailableSpells({ ...wizard, targetLevel: 15 }).map(spell => spell.id)).not.toContain(prefix + 'mandy-s-marvelous-dress')
    expect(getAvailableSpells({ ...wizard, classId: 'class-2024-bard', targetLevel: 7 }).map(spell => spell.id)).toContain(prefix + 'mandy-s-marvelous-dress')
    expect(getAvailableSpells({ ...wizard, enabledSourceIds: [] }).some(spell => spell.sourceIds.includes(source))).toBe(false)
  })
})
