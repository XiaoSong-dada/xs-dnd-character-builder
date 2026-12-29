import { describe, expect, it } from 'vitest'

import { getRulesRepository } from '@/rules/repositories'
import { getAvailableSpells } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-valdas-spire'
const cases = [
  ['candy-blast', '糖果爆裂', 'Candy Blast', 0, '咒法', 'sorcerer wizard', '动作', '60尺', 'V、S', '立即', false, false],
  ['cheat', '出千', 'Cheat', 0, '预言', 'bard sorcerer warlock wizard', '附赠动作', '自身', 'S、M（灌铅骰子）', '1轮', false, false],
  ['flawed-reconstruction', '残缺缝合', 'Flawed Reconstruction', 1, '变化', 'sorcerer warlock wizard', '动作', '触碰', 'V、S、M（针与线）', '立即', false, false],
  ['transient-bulwark', '转瞬壁垒', 'Transient Bulwark', 1, '防护', 'sorcerer wizard', '动作或仪式', '自身', 'V、S、M（价值10+GP的珍珠，消耗）', '8小时', false, true],
  ['zephyr-s-feather', '西风之羽', "Zephyr's Feather", 1, '咒法', 'druid ranger sorcerer warlock wizard', '动作', '自身', 'V、S、M（鸽子羽毛）', '专注，至多1分钟', true, false],
  ['blunder', '弄巧成拙', 'Blunder', 2, '惑控', 'bard wizard', '反应（距离内可见生物的攻击命中）', '30尺', 'S、M（香蕉皮）', '立即', false, false],
  ['protect-threshold', '门扉守卫', 'Protect Threshold', 2, '防护', 'sorcerer wizard', '动作或仪式', '触碰', 'V、S、M（通道周长每尺一盎司盐）', '10分钟', false, true],
  ['stone-bones', '岩骨术', 'Stone Bones', 2, '变化', 'druid paladin ranger sorcerer wizard', '附赠动作', '30尺', 'V、S', '1轮', false, false],
  ['swift-flight', '迅捷飞行', 'Swift Flight', 2, '变化', 'sorcerer wizard', '附赠动作', '触碰', 'V、S、M（鸟类飞羽）', '1轮', false, false],
] as const

describe('瓦尔达2024法术 §5221 前半', () => {
  it.each(cases)('%s 准确登记2024版元数据且不重复', (slug, name, englishName, level, school, classes, castingTime, range, components, duration, concentration, ritual) => {
    const id = `spell-2024-tp-valdas-spire-${slug}`
    const repository = getRulesRepository('5e-2024')
    expect(repository.getSpell(id)).toMatchObject({ id, name, englishName, ruleset: '5e-2024', level, school,
      classIds: classes.split(' ').map(value => `class-2024-${value}`), castingTime, range, components, duration, concentration, ritual,
      status: 'selectable', sourceIds: [source] })
    expect(repository.spells.filter(spell => spell.englishName === englishName)).toHaveLength(1)
    expect(getRulesRepository('5e-2014').getSpell(id)).toBeUndefined()
    expect(getRulesRepository('5e-2014').getSpell(`spell-2014-${slug}`)?.sourceIds).toContain('tp-valdas-spire-index')
  })

  it('按职业、法术环阶与来源过滤候选，既有三个剑类不重复', () => {
    const wizard = draft2024({ classId: 'class-2024-wizard', targetLevel: 1, enabledSourceIds: [source] })
    const prefix = 'spell-2024-tp-valdas-spire-'
    const spells = (level: number) => getAvailableSpells({ ...wizard, targetLevel: level }).map(spell => spell.id)
    expect(spells(1)).toContain(prefix + 'candy-blast')
    expect(spells(1)).toContain(prefix + 'transient-bulwark')
    expect(spells(3)).toContain(prefix + 'blunder')
    expect(spells(1)).not.toContain(prefix + 'blunder')
    const bard = { ...wizard, classId: 'class-2024-bard', targetLevel: 3 }
    expect(getAvailableSpells(bard).map(spell => spell.id)).toContain(prefix + 'blunder')
    expect(getAvailableSpells(bard).map(spell => spell.id)).not.toContain(prefix + 'candy-blast')
    expect(getAvailableSpells({ ...wizard, enabledSourceIds: [] }).some(spell => spell.sourceIds.includes(source))).toBe(false)
    for (const name of ['Arc Blade', 'Burning Blade', 'Frigid Blade']) expect(getRulesRepository('5e-2024').spells.filter(spell => spell.englishName === name)).toHaveLength(1)
  })
})
