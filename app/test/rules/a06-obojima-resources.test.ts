import { describe, expect, it } from 'vitest'
import { listSessionResources } from '@/rules/session-resources'
import { getAvailableSpells, getSpellcastingScope } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'

const sourceId = 'tp-obojima-index'

function multiclassResource(classSlug: 'fighter' | 'ranger', classLevel: number, totalLevel: number, subclassSlug: string) {
  const classId = `class-2014-${classSlug}`
  const subclassId = `subclass-2014-tp-obojima-${classSlug}-${subclassSlug}`
  return draft2024({
    ruleset: '5e-2014', classId, subclassId, targetLevel: totalLevel, enabledSourceIds: [sourceId],
    multiclass: { enabled: true, primaryClassId: classId, levelOrder: [], classes: [
      { classId, level: classLevel, subclassId },
      { classId: 'class-2014-rogue', level: totalLevel - classLevel },
    ] },
  })
}

describe('胧忆岛兼职资源', () => {
  it('引灵御物在战士 7 级切换为总等级熟练加值', () => {
    const id = 'tp-obojima-fighter-bound-spirit-object-channeling'
    const at = (classLevel: number, totalLevel: number) => listSessionResources(
      multiclassResource('fighter', classLevel, totalLevel, 'bound-spirit'),
    ).find(resource => resource.id === id)
    expect(at(2, 13)).toBeUndefined()
    expect(at(6, 13)).toMatchObject({ max: 1, recovery: 'short-rest' })
    expect(at(7, 13)).toMatchObject({ max: 5, recovery: 'short-rest' })
  })

  it('第二性状按总等级熟练加值取半并向上取整', () => {
    const id = 'tp-obojima-ranger-eroding-second-manifestation'
    const draft = multiclassResource('ranger', 3, 13, 'eroding')
    expect(listSessionResources(draft).find(resource => resource.id === id))
      .toMatchObject({ max: 3, recovery: 'long-rest' })
    expect(listSessionResources({ ...draft, enabledSourceIds: [] }).find(resource => resource.id === id)).toBeUndefined()
  })

  it('提灯宗主在职业等级足够且开书时扩表，关书后仍可用基础契约魔法', () => {
    const classId = 'class-2014-warlock'
    const subclassId = 'subclass-2014-tp-obojima-warlock-lantern'
    const draft = draft2024({ ruleset: '5e-2014', classId, subclassId, targetLevel: 3, enabledSourceIds: [sourceId] })
    const openScope = getSpellcastingScope(draft, classId)
    expect(openScope && getAvailableSpells(draft, openScope.config, openScope).map(spell => spell.id))
      .toContain('spell-2014-locate-object')
    const closed = { ...draft, enabledSourceIds: [] }
    const closedScope = getSpellcastingScope(closed, classId)
    expect(closedScope?.config.mode).toBe('pact')
    expect(closedScope && getAvailableSpells(closed, closedScope.config, closedScope).map(spell => spell.id))
      .not.toContain('spell-2014-locate-object')
  })
})
