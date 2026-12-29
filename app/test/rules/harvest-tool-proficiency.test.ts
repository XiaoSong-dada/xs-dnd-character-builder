import { afterEach, describe, expect, it, vi } from 'vitest'

import { getMulticlassProficiencyReport } from '@/rules/multiclass-session'
import { getRulesRepository } from '@/rules/repositories'
import { draft2024 } from '../fixtures/draft-2024'

const cleric = 'class-2024-cleric'
const rogue = 'class-2024-rogue'
const harvest = 'subclass-2024-tp-cm-cleric-harvest'
const source = 'source-2024-tp-crooked-moon'
const herbalism = 'equipment-2024-herbalism-kit'
const enabledSourceIds = ['source-2024-phb', source]
const draft = draft2024({ classId: cleric, targetLevel: 3, subclassId: harvest, enabledSourceIds })

describe('地方历法固定草药工具熟练', () => {
  afterEach(() => vi.restoreAllMocks())

  it('牧师3级将草药工具归该职业，兼容不提供完整草稿的既有调用', () => {
    const repository = getRulesRepository('5e-2024')
    expect(repository.getEquipment(herbalism)?.name).toBe('草药工具')
    const report = getMulticlassProficiencyReport({ ruleset: draft.ruleset, classId: cleric, targetLevel: 3, subclassId: harvest, enabledSourceIds })
    expect(report.toolProficiencies).toEqual([herbalism])
    expect(report.sources.find(item => item.classId === cleric)?.toolProficiencies).toEqual([herbalism])
    for (const inactive of [{ ...draft, targetLevel: 2 }, { ...draft, enabledSourceIds: ['source-2024-phb'] }, { ...draft, subclassId: 'subclass-2024-cleric-life-domain' }, { ...draft, classId: rogue }]) {
      expect(getMulticlassProficiencyReport(inactive).toolProficiencies).not.toContain(herbalism)
    }
  })

  it('兼职按牧师实际等级获得草药工具，原有盗贼工具熟练保留', () => {
    const mixed = { ...draft, classId: rogue, subclassId: undefined, targetLevel: 9,
      multiclass: { enabled: true, primaryClassId: rogue, classes: [{ classId: rogue, level: 6 }, { classId: cleric, level: 3, subclassId: harvest }], levelOrder: [] } }
    const report = getMulticlassProficiencyReport(mixed)
    expect(report.toolProficiencies).toEqual(['tool-thieves-tools', herbalism])
    expect(report.sources.find(item => item.classId === cleric)?.toolProficiencies).toEqual([herbalism])
    expect(report.sources.find(item => item.classId === rogue)?.toolProficiencies).toEqual(['tool-thieves-tools'])
    expect(getMulticlassProficiencyReport({ ...mixed, enabledSourceIds: ['source-2024-phb'] }).toolProficiencies).toEqual(['tool-thieves-tools'])
    const low = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: rogue, level: 7 }, { classId: cleric, level: 2, subclassId: harvest }] } }
    expect(getMulticlassProficiencyReport(low).toolProficiencies).toEqual(['tool-thieves-tools'])
  })

  it('同一工具重复授予时职业来源与角色汇总都去重', () => {
    const repository = getRulesRepository('5e-2024')
    const getSubclass = repository.getSubclass.bind(repository)
    vi.spyOn(repository, 'getSubclass').mockImplementation(id => {
      const subclass = getSubclass(id)
      if (!subclass || id !== harvest) return subclass
      return { ...subclass, features: subclass.features.map(feature => feature.id === 'tp-cm-cleric-harvest-community-almanac'
        ? { ...feature, toolProficiencies: [herbalism, herbalism, 'tool-thieves-tools'] } : feature) }
    })
    const mixed = { ...draft, classId: rogue, subclassId: undefined, targetLevel: 6,
      multiclass: { enabled: true, primaryClassId: rogue, classes: [{ classId: rogue, level: 3 }, { classId: cleric, level: 3, subclassId: harvest }], levelOrder: [] } }
    const report = getMulticlassProficiencyReport(mixed)
    expect(report.sources.find(item => item.classId === cleric)?.toolProficiencies).toEqual([herbalism, 'tool-thieves-tools'])
    expect(report.toolProficiencies).toEqual(['tool-thieves-tools', herbalism])
  })
})
