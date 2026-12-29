import { describe, expect, it } from 'vitest'
import { getRulesRepository } from '@/rules/repositories'
import { getAvailableSpells, getSpellcastingConfig } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-cthulhu-torchlight'
const prefix = 'spell-2024-tp-cthulhu-torchlight-'
const repo = getRulesRepository('5e-2024')
const classic = getRulesRepository('5e-2014')
const entries = [
  ['chant-of-thoth', '透特之颂', 0, '预言', 'bard sorcerer warlock wizard', '1分钟', '自身', 'V', '8小时'],
  ['evil-eye', '邪眼术', 0, '惑控', 'druid sorcerer warlock wizard', '动作', '120尺', 'S', '1轮'],
  ['body-warping-of-gorgoroth', '戈尔戈罗斯形体扭曲术', 1, '变化', 'sorcerer warlock wizard', '动作', '自身', 'S', '专注，至多10分钟'],
  ['create-mist-of-r-lyeh', '拉莱耶造雾术', 1, '咒法', 'sorcerer warlock wizard', '动作', '120尺', 'V、S', '专注，至多10分钟'],
  ['breath-of-the-deep', '深渊之息', 2, '咒法', 'sorcerer warlock wizard', '动作', '120尺', 'V、S', '专注，至多10分钟'],
  ['clutch-of-darkness', '黑暗攫握', 2, '咒法', 'sorcerer warlock wizard', '附赠动作', '120尺', 'V、S', '专注，至多1分钟'],
  ['curse-of-the-putrid-husk', '腐烂外皮之诅咒', 3, '幻术', 'sorcerer warlock wizard', '动作', '120尺', 'V、S', '专注，至多10分钟'],
  ['voorish-sign', '维瑞之印', 3, '防护', 'sorcerer warlock wizard', '附赠动作', '120尺', 'S', '立即'],
] as const

describe('火炬光下的克苏鲁 §5125 新版补录（前8条）', () => {
  it.each(entries)('%s 同版字段、职业及独立ID', (slug, name, level, school, classes, castingTime, range, components, duration) => {
    const id = prefix + slug
    expect(repo.getSpell(id)).toMatchObject({ id, name, ruleset: '5e-2024', level, school, classIds: classes.split(' ').map(c => 'class-2024-' + c), sourceIds: [source],
      castingTime, range, components, duration, concentration: duration.includes('专注'), ritual: false })
    expect(repo.spells.filter(spell => spell.id === id)).toHaveLength(1)
    expect(classic.getSpell(id)).toBeUndefined()
    expect(classic.getSpell('spell-2014-' + slug)?.ruleset).toBe('5e-2014')
  })
  it('开关来源、职业与环级候选正确', () => {
    for (const [slug, , level, , classes] of entries) {
      const id = prefix + slug
      for (const classSlug of ['bard', 'cleric', 'druid', 'paladin', 'ranger', 'sorcerer', 'warlock', 'wizard']) {
        const draft = draft2024({ classId: 'class-2024-' + classSlug, targetLevel: 20, enabledSourceIds: [source] })
        const config = getSpellcastingConfig(draft)
        if (!config) throw new Error('缺少职业施法配置')
        expect(getAvailableSpells(draft, config).some(spell => spell.id === id)).toBe(classes.split(' ').includes(classSlug))
        expect(getAvailableSpells({ ...draft, enabledSourceIds: [] }, config).some(spell => spell.id === id)).toBe(false)
        if (level > 1) expect(getAvailableSpells({ ...draft, targetLevel: 1 }, config).some(spell => spell.id === id)).toBe(false)
      }
    }
  })
})
