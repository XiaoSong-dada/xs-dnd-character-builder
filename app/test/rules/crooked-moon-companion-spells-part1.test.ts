import { describe, expect, it } from 'vitest'
import { getRulesRepository } from '@/rules/repositories'
import { getAvailableSpells, getSpellcastingConfig } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'

const source='source-2024-tp-crooked-moon'
const prefix='spell-2024-tp-crooked-moon-'
const repo=getRulesRepository('5e-2024')
const classic=getRulesRepository('5e-2014')
const entries = [
  ['dissolution', '瓦解术', 0, '变化', 'wizard', '动作', '触碰', 'V、S', '立即'],
  ['eye-burn', '灼眼术', 0, '变化', 'druid wizard', '反应（30尺内可见生物以你为攻击目标）', '30尺', 'V、S、M（一抹樟脑）', '1轮'],
  ['captivate-undead', '迷惑亡灵', 1, '死灵', 'bard cleric sorcerer warlock wizard', '动作', '60尺', 'V、S、M（一撮骨灰）', '专注，至多1小时'],
  ['devil-s-due', '魔鬼报偿', 1, '死灵', 'sorcerer warlock wizard', '反应（30尺内另一生物受伤）', '30尺', 'S、M（一滴沥青）', '立即'],
  ['hungering-blade', '饕餮魔刃', 1, '死灵', 'paladin ranger warlock', '附赠动作', '自身', 'V、S', '1分钟'],
  ['chorus-of-the-lost', '失落者合颂', 2, '死灵', 'bard cleric sorcerer warlock wizard', '动作', '60尺', 'V、S、M（价值10+GP的银铃铛）', '专注，至多1分钟'],
  ['harrowing-ballad', '黯然销魂曲', 2, '惑控', 'bard sorcerer wizard', '附赠动作', '120尺', 'V、S', '专注，至多1分钟'],
  ['sanguine-secrets', '血色隐秘', 2, '预言', 'ranger sorcerer warlock wizard', '附赠动作', '30尺', 'V、S、M（一滴血，耗材）', '1轮'],
  ['unraveling-whisper', '溃心低语', 2, '惑控', 'bard sorcerer warlock wizard', '动作', '30尺', 'V、S', '1轮'],
  ['veil-of-the-reaper', '死神面纱', 2, '幻术', 'ranger sorcerer warlock wizard', '附赠动作', '自身', 'V、S、M（一颗干燥的玉米壳或麦秸）', '专注，至多1分钟'],
  ['creeping-rot', '蠕行腐朽', 3, '死灵', 'druid ranger sorcerer warlock wizard', '动作', '90尺', 'V、S', '1分钟'],
  ['crooked-ward', '歪曲结界', 3, '防护', 'druid ranger warlock wizard', '动作', '触碰', 'V、S、M（一枚柳条编的五角星）', '专注，至多10分钟'],
] as const

describe('歪曲之月 §4981 新版补录（前12条）', () => {
  it.each(entries)('%s 同版法术字段、职业及独立ID', (slug, name, level, school, classes, castingTime, range, components, duration) => {
    const id = prefix + slug
    expect(repo.getSpell(id)).toMatchObject({ id, name, ruleset: '5e-2024', level, school, classIds: classes.split(' ').map(c => 'class-2024-' + c), sourceIds: [source],
      castingTime, range, components, duration, concentration: duration.includes('专注'), ritual: false })
    expect(repo.spells.filter(spell => spell.id === id)).toHaveLength(1)
    expect(classic.getSpell(id)).toBeUndefined()
    expect(classic.getSpell('spell-2014-' + slug)?.ruleset).toBe('5e-2014')
  })
  it('开关书源与职业、环级候选合法性', () => {
    for (const [slug, , level, , classes] of entries) {
      const id = prefix + slug
      for (const classSlug of ['bard', 'cleric', 'druid', 'paladin', 'ranger', 'sorcerer', 'warlock', 'wizard']) {
        const draft = draft2024({ classId: 'class-2024-' + classSlug, targetLevel: 20, enabledSourceIds: [source] })
        const config = getSpellcastingConfig(draft)
        if (!config) throw new Error('施法配置缺失')
        expect(getAvailableSpells(draft, config).some(spell => spell.id === id)).toBe(classes.split(' ').includes(classSlug))
        expect(getAvailableSpells({ ...draft, enabledSourceIds: [] }, config).some(spell => spell.id === id)).toBe(false)
        if (level > 1) expect(getAvailableSpells({ ...draft, targetLevel: 1 }, config).some(spell => spell.id === id)).toBe(false)
      }
    }
  })
})
