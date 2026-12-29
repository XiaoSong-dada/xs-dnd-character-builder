import { describe, expect, it } from 'vitest'
import { getRulesRepository } from '@/rules/repositories'
import { getAvailableSpells, getSpellcastingConfig } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-crooked-moon'
const prefix = 'spell-2024-tp-crooked-moon-'
const repo = getRulesRepository('5e-2024')
const classic = getRulesRepository('5e-2014')
const entries = [
  ['cursed-cacophony', '受诅杂音', 3, '惑控', 'bard sorcerer warlock', '动作或仪式', '特殊', 'S、M（一张乐谱）', '专注，至多10分钟'],
  ['isolation', '孤立术', 3, '惑控', 'warlock wizard', '动作', '120尺', 'V、S、M（一小块金属立方）', '专注，至多1分钟'],
  ['martyr', '殉难者', 3, '死灵', 'cleric paladin wizard', '动作', '触碰', 'V、S、M（一把价值1+CP的匕首）', '立即'],
  ['mist-of-mourning', '悼亡迷雾', 3, '惑控', 'sorcerer warlock wizard', '动作', '60尺', 'V、S、M（一小瓶眼泪）', '专注，至多10分钟'],
  ['sanctum-of-the-flock', '牧群圣所', 3, '变化', 'bard cleric paladin', '1分钟', '5尺', 'V、S、M（价值25+GP的耗用银粉）', '24小时'],
  ['scarlet-dawn', '猩红黎明', 3, '塑能', 'cleric druid paladin ranger warlock wizard', '动作', '120尺', 'V、S', '立即'],
  ['shadow-drain', '汲影术', 3, '死灵', 'sorcerer warlock wizard', '动作', '自身', 'V、S', '专注，至多1分钟'],
  ['buried-alive', '活埋术', 4, '变化', 'druid sorcerer warlock wizard', '动作', '60尺', 'V、S、M（一撮坟土）', '立即'],
  ['call-of-the-wild', '野性呼唤', 4, '惑控', 'bard druid ranger warlock', '动作', '自身', 'V、S、M（少许兽毛或兽皮）', '专注，至多1分钟'],
  ['murder-of-crows', '凶杀鸦群', 4, '咒法', 'druid ranger sorcerer warlock wizard', '动作', '自身', 'V、S、M（一根乌鸦羽毛）', '立即'],
  ['mirrored-agony', '镜像痛苦', 5, '防护', 'bard sorcerer wizard', '反应（60尺内可见生物伤害你的盟友）', '60尺', 'V、S、M（一根别针或针）', '立即'],
  ['ghastly-charge', '惊怖冲锋', 6, '死灵', 'sorcerer warlock wizard', '动作', '自身', 'V、S、M（一块旗帜碎片）', '立即'],
] as const

describe('歪曲之月 §4981 新版补录（后12条）', () => {
  it.each(entries)('%s 同版字段、职业及独立ID', (slug, name, level, school, classes, castingTime, range, components, duration) => {
    const id = prefix + slug
    expect(repo.getSpell(id)).toMatchObject({ id, name, ruleset: '5e-2024', level, school, classIds: classes.split(' ').map(c => 'class-2024-' + c), sourceIds: [source],
      castingTime, range, components, duration, concentration: duration.includes('专注'), ritual: castingTime.includes('仪式') })
    expect(repo.spells.filter(spell => spell.id === id)).toHaveLength(1)
    expect(classic.getSpell(id)).toBeUndefined()
    expect(classic.getSpell('spell-2014-' + slug)?.ruleset).toBe('5e-2014')
  })
  it('牧群圣所与幸运符保持不同 ID、环级与材料', () => {
    const flock = repo.getSpell(prefix + 'sanctum-of-the-flock')
    const charm = repo.getSpell(prefix + 'lucky-charm')
    expect(flock).toMatchObject({ name: '牧群圣所', englishName: 'Sanctum of the Flock', level: 3, duration: '24小时' })
    expect(charm).toMatchObject({ name: '幸运符', level: 5, duration: '专注，至多1小时' })
    expect(flock?.id).not.toBe(charm?.id)
    expect(flock?.components).not.toBe(charm?.components)
  })
  it('开启来源后法表、环级适用；关闭来源撤销候选', () => {
    for (const [slug, , level, , classes] of entries) {
      const id = prefix + slug
      for (const classSlug of ['bard', 'cleric', 'druid', 'paladin', 'ranger', 'sorcerer', 'warlock', 'wizard']) {
        const draft = draft2024({ classId: 'class-2024-' + classSlug, targetLevel: 20, enabledSourceIds: [source] })
        const config = getSpellcastingConfig(draft)
        if (!config) throw new Error('缺少施法配置')
        const expected = classes.split(' ').includes(classSlug) && level <= (config.maxSpellLevelByClassLevel[19] ?? 0)
        expect(getAvailableSpells(draft, config).some(spell => spell.id === id)).toBe(expected)
        expect(getAvailableSpells({ ...draft, enabledSourceIds: [] }, config).some(spell => spell.id === id)).toBe(false)
        expect(getAvailableSpells({ ...draft, targetLevel: 1 }, config).some(spell => spell.id === id)).toBe(false)
      }
    }
  })
})
