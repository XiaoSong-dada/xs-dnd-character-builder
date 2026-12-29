import { describe, expect, it } from 'vitest'
import { getRulesRepository } from '@/rules/repositories'
import { getAvailableSpells, getMaximumSpellLevel, getSpellcastingConfig } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-cthulhu-torchlight'
const prefix = 'spell-2024-tp-cthulhu-torchlight-'
const repo = getRulesRepository('5e-2024')
const old = getRulesRepository('5e-2014')
const entries = [
  ['dust-of-suleiman', '苏莱曼之尘', 'Dust of Suleiman', 4, '咒法', 'cleric druid sorcerer warlock wizard', '动作', '120尺', 'V、S', '专注，至多10分钟'],
  ['fist-of-yog-sothoth', '犹格·索托斯之拳', 'Fist of Yog-Sothoth', 4, '咒法', 'sorcerer warlock wizard', '动作', '120尺', 'V、S', '立即'],
  ['contact-deity', '神话通神术', 'Contact Deity', 5, '预言', 'bard cleric druid sorcerer warlock wizard', '1分钟或仪式', '自身', 'V、S、M（材料未注明，须由 DM 确认）', '1分钟'],
  ['dismiss-deity', '送神术', 'Dismiss Deity', 5, '防护', 'bard cleric druid sorcerer warlock wizard', '动作', '120尺', 'V、S', '立即'],
  ['red-sign', '赤印', 'Red Sign', 6, '塑能', 'sorcerer warlock wizard', '动作', '自身', 'V、S', '专注，至多1分钟'],
  ['dread-curse-of-azathoth', '阿撒托斯的恐怖诅咒', 'Dread Curse of Azathoth', 7, '塑能', 'sorcerer warlock wizard', '附赠动作', '120尺', 'V', '专注，至多1分钟'],
  ['call-deity', '请神术', 'Call Deity', 8, '咒法', 'bard cleric druid sorcerer warlock wizard', '动作', '自身', 'V、S', '1小时'],
  ['wave-of-oblivion', '忘却之波', 'Wave of Oblivion', 9, '塑能', 'sorcerer warlock wizard', '动作', '自身', 'S', '立即'],
] as const

describe('火炬光下的克苏鲁 §5125 新版补录（后8条）', () => {
  it.each(entries)('%s 精确登记独立同版可选条目', (slug, name, englishName, level, school, classes, castingTime, range, components, duration) => {
    const id = prefix + slug
    expect(repo.getSpell(id)).toMatchObject({ id, name, englishName, ruleset: '5e-2024', level, school, status: 'selectable',
      classIds: classes.split(' ').map(c => 'class-2024-' + c), sourceIds: [source], castingTime, range,
      components, duration, concentration: duration.includes('专注'), ritual: castingTime.includes('仪式') })
    expect(repo.spells.filter(spell => spell.id === id)).toHaveLength(1)
    expect(old.getSpell(id)).toBeUndefined()
    expect(old.getSpell('spell-2014-' + slug)?.ruleset).toBe('5e-2014')
  })

  it('按来源、职业和实际可施法环级过滤，保留高环魔契师法表归属', () => {
    for (const [slug, , , level, , classes] of entries) {
      const id = prefix + slug
      for (const classSlug of ['bard', 'cleric', 'druid', 'paladin', 'ranger', 'sorcerer', 'warlock', 'wizard']) {
        const draft = draft2024({ classId: 'class-2024-' + classSlug, targetLevel: 20, enabledSourceIds: [source] })
        const config = getSpellcastingConfig(draft)
        if (!config) throw new Error('缺少施法配置')
        const belongs = classes.split(' ').includes(classSlug)
        expect(config.classSpellIds.includes(id)).toBe(belongs)
        expect(getAvailableSpells(draft, config).some(spell => spell.id === id)).toBe(belongs && level <= getMaximumSpellLevel(config, 20))
        expect(getAvailableSpells({ ...draft, enabledSourceIds: [] }, config).some(spell => spell.id === id)).toBe(false)
        expect(getAvailableSpells({ ...draft, targetLevel: 1 }, config).some(spell => spell.id === id)).toBe(false)
      }
    }
  })

  it('26道 CHM 神话法术同版差集归零，无重复ID', () => {
    const current = repo.spells.filter(spell => spell.sourceIds.includes(source))
    const classic = old.spells.filter(spell => spell.sourceIds.includes('tp-cthulhu-torchlight-index'))
    expect(current).toHaveLength(26)
    expect(classic).toHaveLength(26)
    expect(new Set(current.map(spell => spell.id)).size).toBe(26)
    expect(current.map(spell => spell.englishName).sort()).toEqual(classic.map(spell => spell.englishName).sort())
  })
})
