import { describe, expect, it } from 'vitest'

import { getRulesRepository } from '@/rules/repositories'
import { getAvailableSpells } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-valdas-spire'
const cases = [
  ['concealed-shot', '隐蔽射击', 'Concealed Shot', 0, '幻术', 'bard druid sorcerer warlock wizard', '动作', '触碰', 'S、M（一把远程武器）', '1分钟', false],
  ['ballistic-smite', '斩击弹', 'Ballistic Smite', 1, '塑能', 'paladin', '附赠动作（远程武器命中后）', '自身', 'V', '立即', false],
  ['conjure-cover', '咒唤掩体', 'Conjure Cover', 1, '咒法', 'druid paladin sorcerer wizard', '附赠动作', '10尺', 'V、S、M（蹲姿鸭子模型）', '专注，至多1小时', true],
  ['perforating-shot', '贯星一条', 'Perforating Shot', 1, '塑能', 'paladin ranger', '附赠动作（远程武器攻击命中或失手后）', '自身', 'V', '立即', false],
  ['jam-weapon', '卡你武器', 'Jam Weapon', 2, '变化', 'bard wizard', '反应（60尺内可见生物以远程武器攻击）', '60尺', 'V、S、M（受潮火药）', '立即', false],
  ['jethro-s-instant-reload', '叶忒罗的自动换弹', "Jethro's Instant Reload", 2, '咒法', 'bard ranger wizard', '动作', '触碰', 'V、S、M（用过的弹壳）', '8小时', false],
  ['conjure-cannonball', '加农炮击', 'Conjure Cannonball', 3, '咒法', 'sorcerer wizard', '动作', '600尺', 'V、S、M（小号仿制加农炮）', '立即', false],
  ['antiballistic-field', '反弹道场', 'Antiballistic Field', 6, '防护', 'cleric wizard', '动作', '自身', 'V、S、M（受潮火药）', '专注，至多10分钟', true],
] as const

describe('瓦尔达2024法术 §5242', () => {
  it.each(cases)('%s 按新版资料登记且没有额外添加职业', (slug, name, englishName, level, school, classes, castingTime, range, components, duration, concentration) => {
    const repository = getRulesRepository('5e-2024')
    const id = `spell-2024-tp-valdas-spire-${slug}`
    expect(repository.getSpell(id)).toMatchObject({ id, name, englishName, ruleset: '5e-2024', level, school,
      classIds: classes.split(' ').map(value => `class-2024-${value}`), castingTime, range, components, duration, concentration,
      ritual: false, status: 'selectable', sourceIds: [source] })
    expect(repository.spells.filter(spell => spell.englishName === englishName)).toHaveLength(1)
    expect(repository.getSpell(id)?.classIds).not.toContain('class-2024-gunslinger')
    expect(getRulesRepository('5e-2014').getSpell(id)).toBeUndefined()
    expect(getRulesRepository('5e-2014').getSpell(`spell-2014-${slug}`)?.sourceIds).toContain('tp-valdas-spire-index')
  })

  it('来源及实际职业与等级控制候选，两个章节手指枪维持唯一', () => {
    const prefix = 'spell-2024-tp-valdas-spire-'
    const wizard = draft2024({ classId: 'class-2024-wizard', targetLevel: 3, enabledSourceIds: [source] })
    expect(getAvailableSpells(wizard).map(spell => spell.id)).toContain(prefix + 'jethro-s-instant-reload')
    expect(getAvailableSpells(wizard).map(spell => spell.id)).not.toContain(prefix + 'conjure-cannonball')
    expect(getAvailableSpells({ ...wizard, targetLevel: 5 }).map(spell => spell.id)).toContain(prefix + 'conjure-cannonball')
    expect(getAvailableSpells(wizard).map(spell => spell.id)).not.toContain(prefix + 'ballistic-smite')
    expect(getAvailableSpells({ ...wizard, classId: 'class-2024-paladin' }).map(spell => spell.id)).toContain(prefix + 'ballistic-smite')
    expect(getAvailableSpells({ ...wizard, enabledSourceIds: [] }).some(spell => spell.sourceIds.includes(source))).toBe(false)
    expect(getRulesRepository('5e-2024').spells.filter(spell => spell.englishName === 'Finger Guns')).toHaveLength(1)
  })
})
