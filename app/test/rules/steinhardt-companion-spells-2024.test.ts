import { describe, expect, it } from 'vitest'
import { getRulesRepository } from '@/rules/repositories'
import { getAvailableSpells, getSpellcastingConfig } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-steinhardt'
const prefix = 'spell-2024-tp-steinhardt-'
const repo = getRulesRepository('5e-2024')
const classic = getRulesRepository('5e-2014')
const entries = [
  ['brittle-bone-throw', '脆骨投掷', 0, '咒法', ['sorcerer', 'warlock', 'wizard'], '60尺', 'V、S、M（骨粉）', '立即'],
  ['gravity-spike', '重力尖钉', 0, '变化', ['druid', 'sorcerer', 'warlock', 'wizard'], '60尺', 'V、S', '立即'],
  ['blind-ambush', '盲口奇袭', 2, '咒法', ['bard', 'druid', 'ranger', 'warlock'], '60尺', 'V、S、M（一只骨哨）', '1分钟'],
  ['skeletal-tail', '骸骨之尾', 2, '咒法', ['druid', 'ranger'], '30尺', 'V、S、M（一条蝎尾）', '1分钟'],
  ['marrow-transplant', '易骨换髓', 4, '死灵', ['cleric', 'druid'], '30尺', 'V、S、M（一块脊椎骨及价值300+GP的耗用钻石）', '立即'],
] as const

describe('斯坦哈德 §4955 新版法术补齐', () => {
  it.each(entries)('%s 元数据使用同版独立ID、准确职业与施法字段', (slug, name, level, school, classes, range, components, duration) => {
    const id = prefix + slug
    expect(repo.getSpell(id)).toMatchObject({ id, name, ruleset: '5e-2024', level, school, classIds: classes.map(c => 'class-2024-' + c),
      sourceIds: [source], castingTime: '动作', range, components, duration, concentration: false, ritual: false })
    expect(classic.getSpell(id)).toBeUndefined()
    expect(classic.getSpell('spell-2014-' + slug)?.ruleset).toBe('5e-2014')
    expect(repo.getSpell('spell-2014-' + slug)).toBeUndefined()
  })
  it('各职业开启来源后仅得到所属法术，关闭来源撤销候选', () => {
    for (const [slug, , , , classes] of entries) {
      const id = prefix + slug
      for (const classSlug of [...classes, 'paladin']) {
        const draft = draft2024({ classId: `class-2024-${classSlug}`, targetLevel: 20, enabledSourceIds: [source] })
        const config = getSpellcastingConfig(draft)
        if (!config) throw new Error(`职业施法配置缺失：${classSlug}`)
        const hasSpell = getAvailableSpells(draft, config).some(spell => spell.id === id)
        expect(hasSpell).toBe((classes as readonly string[]).includes(classSlug))
        expect(getAvailableSpells({ ...draft, enabledSourceIds: [] }, config).some(spell => spell.id === id)).toBe(false)
      }
    }
  })
})
