import { describe, expect, it } from 'vitest'

import { getRulesRepository } from '@/rules/repositories'
import { getAvailableSpells } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-valdas-spire'
const cases = [
  ['finger-guns', '手指枪', 'Finger Guns', 0, '塑能', 'bard sorcerer wizard', '附赠动作', '自身', 'V、S', '1分钟', false, false],
  ['clue', '显迹术', 'Clue', 1, '预言', 'bard cleric druid paladin ranger wizard', '动作或仪式', '触碰', 'V、S、M（放大镜与烟斗）', '10分钟', false, true],
  ['memorize', '记忆术', 'Memorize', 1, '惑控', 'bard cleric wizard', '动作或仪式', '触碰', 'V、S、M（价值10+GP的打结银线，消耗）', '立即', false, true],
  ['rumor', '流言', 'Rumor', 1, '惑控', 'bard wizard', '动作', '自身', 'V、S', '1分钟', false, false],
  ['defenestration', '掷出窗外', 'Defenestration', 2, '塑能', 'bard sorcerer wizard', '动作', '30尺', 'V、S', '立即', false, false],
  ['polybrachia', '多腕术', 'Polybrachia', 3, '咒法', 'druid paladin ranger warlock', '动作', '触碰', 'V、S、M（一对臂章）', '专注，至多10分钟', true, false],
  ['mandy-s-feral-follower', '曼蒂的野性随从', "Mandy's Feral Follower", 4, '变化', 'wizard', '动作', '30尺', 'V、S、M（小仆人铃）', '特殊', false, false],
  ['game-of-fate', '命运游戏', 'Game of Fate', 6, '惑控', 'bard wizard', '动作或仪式', '60尺', 'V、S、M（一副赌具）', '1小时', false, true],
  ['paradox', '悖论', 'Paradox', 9, '变化', 'sorcerer warlock wizard', '动作', '60尺', 'V、S', '立即', false, false],
] as const

describe('瓦尔达2024新增法术 §5207', () => {
  it.each(cases)('%s 按新版资料登记完整字段且唯一', (slug, name, englishName, level, school, classes, castingTime, range, components, duration, concentration, ritual) => {
    const repository = getRulesRepository('5e-2024')
    const id = `spell-2024-tp-valdas-spire-${slug}`
    expect(repository.getSpell(id)).toMatchObject({ id, name, englishName, ruleset: '5e-2024', level, school,
      classIds: classes.split(' ').map(value => `class-2024-${value}`), castingTime, range, components, duration, concentration, ritual,
      status: 'selectable', sourceIds: [source] })
    expect(repository.spells.filter(spell => spell.englishName === englishName)).toHaveLength(1)
    expect(getRulesRepository('5e-2014').getSpell(id)).toBeUndefined()
    expect(getRulesRepository('5e-2014').getSpell(`spell-2014-${slug}`)?.sourceIds).toContain('tp-valdas-spire-index')
  })

  it('法术候选由来源开关过滤，专属施法职业不交叉借用', () => {
    const wizard = draft2024({ classId: 'class-2024-wizard', targetLevel: 20, enabledSourceIds: [source] })
    const legal = getAvailableSpells(wizard).map(spell => spell.id)
    expect(legal).toContain('spell-2024-tp-valdas-spire-paradox')
    expect(legal).toContain('spell-2024-tp-valdas-spire-finger-guns')
    expect(legal).not.toContain('spell-2024-tp-valdas-spire-polybrachia')
    expect(getAvailableSpells({ ...wizard, enabledSourceIds: [] }).some(spell => spell.sourceIds.includes(source))).toBe(false)
  })

  it('新版术式保持新版特有持续时间与范围，手指枪两个章节只登记一次', () => {
    const repository = getRulesRepository('5e-2024')
    expect(repository.getSpell('spell-2024-tp-valdas-spire-finger-guns')?.description).toContain('150/600尺')
    expect(repository.getSpell('spell-2024-tp-valdas-spire-polybrachia')?.description).toContain('附赠动作')
    expect(repository.getSpell('spell-2024-tp-valdas-spire-mandy-s-feral-follower')?.description).toContain('10临时生命值')
    expect(repository.getSpell('spell-2024-tp-valdas-spire-paradox')?.description).toContain('10d8心灵伤害')
  })
})
