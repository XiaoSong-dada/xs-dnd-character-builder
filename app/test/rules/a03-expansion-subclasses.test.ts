import { describe, expect, it } from 'vitest'
import { getRulesRepository } from '@/rules/repositories'
import { listSessionResources } from '@/rules/session-resources'
import { buildTimeline } from '@/rules/timeline'
import { getAlwaysPreparedSpellIds } from '@/rules/spellcasting'
import { deriveCharacter } from '@/rules/derive'
import { listCharacterFeatures } from '@/rules/multiclass-features'
import { draft2024, selection } from '../fixtures/draft-2024'

const eberron = 'source-2024-tp-exploring-eberron'
const efa = 'source-2024-efa'
const ps = 'tp-planshift-index'
function character(id: string, level: number) {
  const ruleset = id.startsWith('subclass-2014-') ? '5e-2014' : '5e-2024'
  const rule = getRulesRepository(ruleset).getSubclass(id)
  if (!rule) throw new Error(id)
  return draft2024({ ruleset, classId: rule.classId, subclassId: rule.id, targetLevel: level, enabledSourceIds: [...rule.sourceIds, ...(rule.classId.includes('efa-') ? [efa] : [])] })
}
describe('A03 阿芒凯与探秘艾伯伦', () => {
  it.each([
    'subclass-2014-tp-ps-cleric-strength', 'subclass-2014-tp-ps-cleric-solidarity',
    'subclass-2014-tp-ps-cleric-zeal', 'subclass-2014-tp-ps-cleric-ambition',
    'subclass-2024-tp-ee-bard-dirge-singer', 'subclass-2024-tp-ee-cleric-mind', 'subclass-2024-tp-ee-druid-forged',
    'subclass-2024-tp-ee-monk-living-weapon', 'subclass-2024-tp-ee-efa-artificer-forge-adept', 'subclass-2024-tp-ee-efa-artificer-maverick',
  ])('%s 按等级、父项和来源筛选，法术与选择无失效引用', id => {
    const d = character(id, 20)
    const repo = getRulesRepository(d.ruleset)
    const sub = repo.getSubclass(id)
    if (!sub) throw new Error(id)
    const options = (level: number, enabledSourceIds: readonly string[]) => buildTimeline(sub.classId, level, { ruleset: d.ruleset, enabledSourceIds }).find(c => c.kind === 'subclass')?.optionIds ?? []
    expect(options(20, [])).not.toContain(id)
    expect(options(sub.selectionLevel, d.enabledSourceIds)).toContain(id)
    if (sub.selectionLevel > 1) expect(options(sub.selectionLevel - 1, d.enabledSourceIds)).not.toContain(id)
    if (sub.classId.includes('efa-')) {
      expect(options(20, [eberron])).not.toContain(id)
      expect(options(20, [efa])).not.toContain(id)
    }
    for (const f of sub.features) {
      expect(listCharacterFeatures({ ...d, targetLevel: f.level }).some(x => x.id === f.id)).toBe(true)
      if (f.level > 1) expect(listCharacterFeatures({ ...d, targetLevel: f.level - 1 }).some(x => x.id === f.id)).toBe(false)
      for (const optionId of f.optionIds ?? []) expect(repo.getOption(optionId), optionId).toBeDefined()
    }
    for (const [level, ids] of Object.entries(sub.alwaysPreparedSpellIdsByLevel ?? {})) for (const spell of ids) {
      expect(repo.getSpell(spell), spell).toBeDefined()
      expect(getAlwaysPreparedSpellIds({ ...d, targetLevel: Number(level) })).toContain(spell)
      expect(getAlwaysPreparedSpellIds({ ...d, enabledSourceIds: [] })).not.toContain(spell)
    }
    expect(repo.getOption(id)?.description).toContain('第三方')
    expect(sub.sourceIds).toEqual([d.ruleset === '5e-2014' ? ps : eberron])
  })
  it('力量领域选择获得技能，重复的历史熟练升级专精', () => {
    const cleric = character('subclass-2014-tp-ps-cleric-strength', 1)
    const cp = buildTimeline(cleric.classId ?? '', 1, cleric).find(c => c.kind === 'subclass-feature' && c.optionIds.includes('skill-nature'))
    expect(cp).toBeDefined()
    const a = deriveCharacter({ ...cleric, selections: [selection(cp?.id ?? '', ['skill-nature'])] })
    expect(a.skills['skill-nature']?.value).toBe(a.modifiers.int + 2)
    const bard = character('subclass-2024-tp-ee-bard-dirge-singer', 3)
    const b = deriveCharacter({ ...bard, backgroundId: 'background-2024-sage', backgroundSkillIds: ['skill-history'] })
    expect(b.skills['skill-history']?.value).toBe(b.modifiers.int + 4)
    expect(b.skills['skill-performance']?.value).toBe(b.modifiers.cha + 2)
  })
  it('引导神力不另设重复池，额外资源按属性与休息类型登记', () => {
    const d = character('subclass-2014-tp-ps-cleric-zeal', 17)
    const items = listSessionResources(d, { wis: 4 })
    expect(items.find(r => r.name === '狂信侍僧')).toMatchObject({ max: 4, recovery: 'long-rest' })
    expect(items.filter(r => r.name.startsWith('引导神力')).length).toBeLessThanOrEqual(1)
    const mind = character('subclass-2024-tp-ee-cleric-mind', 17)
    expect(listSessionResources(mind).find(r => r.name === '扭曲现实')).toMatchObject({ max: 1, recovery: 'short-rest' })
  })
  it('兼职职业等级限制领域法术与原型充能', () => {
    const d = character('subclass-2024-tp-ee-efa-artificer-maverick', 9)
    expect(listSessionResources(d).find(r => r.name === '奥术原型')?.max).toBe(5)
    const mind = character('subclass-2024-tp-ee-cleric-mind', 10)
    const multi = { ...mind, multiclass: { enabled: true, primaryClassId: 'class-2024-cleric', classes: [{ classId: 'class-2024-cleric', level: 3, subclassId: mind.subclassId }, { classId: 'class-2024-fighter', level: 7 }], levelOrder: [] } }
    expect(getAlwaysPreparedSpellIds(multi)).toContain('spell-2024-command')
    expect(getAlwaysPreparedSpellIds(multi)).not.toContain('spell-2024-synaptic-static')
  })
})
