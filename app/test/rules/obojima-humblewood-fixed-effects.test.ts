import { describe, expect, it } from 'vitest'

import { deriveCharacter } from '@/rules/derive'
import { getMulticlassProficiencyReport } from '@/rules/multiclass-session'
import { getRulesRepository } from '@/rules/repositories'
import { listSessionResources } from '@/rules/session-resources'
import { draft2024 } from '../fixtures/draft-2024'

const cleric = 'class-2014-cleric'
const fighter = 'class-2014-fighter'
const warlock = 'class-2014-warlock'
const community = 'subclass-2014-tp-hw-cleric-community'
const lantern = 'subclass-2014-tp-obojima-warlock-lantern'
const hearth = 'tp-hw-cleric-community-blessing-of-the-hearth'
const oracle = 'tp-obojima-warlock-lantern-oracle-illumination'
const tool = 'cooks-utensils'

describe('旧版神谕之辉与炉灶祝福', () => {
  it('神谕之辉按具体光源长休冷却，不注册整体使用次数', () => {
    const draft = draft2024({ ruleset: '5e-2014', classId: warlock, subclassId: lantern, targetLevel: 6, enabledSourceIds: ['tp-obojima-index'] })
    const feature = getRulesRepository(draft.ruleset).getSubclass(lantern)?.features.find(item => item.id === oracle)
    expect(feature?.level).toBe(6)
    expect(feature?.description).toContain('对该光源再次使用')
    expect(feature?.resource).toBeUndefined()
    expect(listSessionResources(draft, deriveCharacter(draft).modifiers).some(item => item.id === oracle)).toBe(false)
  })

  it('团队牧师1级固定厨师工具熟练，在真实职业来源下展示对应旧版装备ID', () => {
    const draft = draft2024({ ruleset: '5e-2014', classId: cleric, subclassId: community, targetLevel: 1, enabledSourceIds: ['tp-humblewood-index'] })
    const repository = getRulesRepository(draft.ruleset)
    expect(repository.getEquipment(tool)?.name).toBe('厨具')
    expect(repository.getSubclass(community)?.features.find(item => item.id === hearth)?.toolProficiencies).toEqual([tool])
    const report = getMulticlassProficiencyReport(draft)
    expect(report.toolProficiencies).toContain(tool)
    expect(report.sources.find(item => item.classId === cleric)?.toolProficiencies).toContain(tool)
    expect(listSessionResources(draft, deriveCharacter(draft).modifiers).some(item => item.id === hearth)).toBe(false)
    expect(getMulticlassProficiencyReport({ ...draft, enabledSourceIds: [] }).toolProficiencies).not.toContain(tool)

    const mixed = { ...draft, classId: fighter, subclassId: undefined, targetLevel: 5,
      multiclass: { enabled: true, primaryClassId: fighter, classes: [{ classId: fighter, level: 4 }, { classId: cleric, level: 1, subclassId: community }], levelOrder: [] } }
    const multiclass = getMulticlassProficiencyReport(mixed)
    expect(multiclass.toolProficiencies.filter(id => id === tool)).toHaveLength(1)
    expect(multiclass.sources.find(item => item.classId === cleric)?.toolProficiencies).toContain(tool)
    expect(multiclass.sources.find(item => item.classId === fighter)?.toolProficiencies).not.toContain(tool)
    expect(getMulticlassProficiencyReport({ ...mixed, enabledSourceIds: [] }).toolProficiencies).not.toContain(tool)
  })
})
