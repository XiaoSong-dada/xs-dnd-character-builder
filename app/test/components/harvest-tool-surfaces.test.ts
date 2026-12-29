import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { deriveCharacter } from '@/rules/derive'
import { getRulesRepository } from '@/rules/repositories'
import { useSessionAssistantStore } from '@/stores/session-assistant'
import CharacterSheetStep from '@/views/character-builder/components/CharacterSheetStep.vue'
import SessionPanel from '@/views/session-assistant/components/SessionPanel.vue'
import { draft2024 } from '../fixtures/draft-2024'
import type { CharacterDraft } from '@/types/character'

const cleric = 'class-2024-cleric'
const rogue = 'class-2024-rogue'
const harvest = 'subclass-2024-tp-cm-cleric-harvest'
const source = 'source-2024-tp-crooked-moon'
const toolSection = 'section[aria-label="职业工具熟练"]'
const base = draft2024({ classId: cleric, subclassId: harvest, targetLevel: 3, enabledSourceIds: ['source-2024-phb', source] })

async function mountSurfaces(draft: CharacterDraft) {
  useSessionAssistantStore().setActiveTab('features')
  const sheet = mount(CharacterSheetStep, { props: { draft, derived: deriveCharacter(draft) } })
  const tab = sheet.findAll('[role="tab"]').find(item => item.text() === '能力')
  if (!tab) throw new Error('无能力页签')
  await tab.trigger('click')
  const session = mount(SessionPanel, { props: { draft } })
  return { sheet, session }
}

describe('地方历法工具熟练展示', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })
  afterEach(() => vi.restoreAllMocks())

  it('单职业牧师3级展示草药工具及来源，降级至2级隐藏', async () => {
    const { sheet, session } = await mountSurfaces(base)
    for (const surface of [sheet, session]) {
      expect(surface.get(toolSection).text()).toContain('草药工具 · 地方历法（牧师）')
      expect(surface.findAll(toolSection)).toHaveLength(1)
    }
    const downgraded = { ...base, targetLevel: 2 }
    await sheet.setProps({ draft: downgraded, derived: deriveCharacter(downgraded) })
    await session.setProps({ draft: downgraded })
    for (const surface of [sheet, session]) expect(surface.find(toolSection).exists()).toBe(false)
    sheet.unmount()
    session.unmount()
  })

  it('次职业牧师也显示固定工具，关源立即隐藏且不增列其他职业工具', async () => {
    const draft = { ...base, classId: rogue, subclassId: undefined, targetLevel: 9,
      multiclass: { enabled: true, primaryClassId: rogue, classes: [{ classId: rogue, level: 6 }, { classId: cleric, level: 3, subclassId: harvest }], levelOrder: [] } }
    const { sheet, session } = await mountSurfaces(draft)
    for (const surface of [sheet, session]) {
      expect(surface.get(toolSection).text()).toContain('草药工具 · 地方历法（牧师）')
      expect(surface.get(toolSection).text()).not.toContain('盗贼工具')
    }
    const closed = { ...draft, enabledSourceIds: ['source-2024-phb'] }
    await sheet.setProps({ draft: closed, derived: deriveCharacter(closed) })
    await session.setProps({ draft: closed })
    for (const surface of [sheet, session]) expect(surface.find(toolSection).exists()).toBe(false)
    sheet.unmount()
    session.unmount()
  })

  it.each([false, true])('2014炉灶祝福显示厨具和实际来源，单职业/兼职均随关源撤销 (%s)', async (multiclass) => {
    const cleric2014 = 'class-2014-cleric'
    const rogue2014 = 'class-2014-rogue'
    const community = 'subclass-2014-tp-hw-cleric-community'
    const source2014 = 'tp-humblewood-index'
    const draft = draft2024({ ruleset: '5e-2014', classId: cleric2014, subclassId: community, targetLevel: 1,
      enabledSourceIds: ['phb-2014-index', source2014], ...(multiclass ? { classId: rogue2014, subclassId: undefined, targetLevel: 5,
        multiclass: { enabled: true, primaryClassId: rogue2014, classes: [{ classId: rogue2014, level: 4 }, { classId: cleric2014, level: 1, subclassId: community }], levelOrder: [] } } : {}) })
    const { sheet, session } = await mountSurfaces(draft)
    for (const surface of [sheet, session]) {
      expect(surface.get(toolSection).text()).toContain('厨具 · 炉灶祝福（牧师）')
      expect(surface.get(toolSection).text()).not.toContain('盗贼工具')
      expect(surface.get(toolSection).findAll('p')).toHaveLength(1)
    }
    const closed = { ...draft, enabledSourceIds: ['phb-2014-index'] }
    await sheet.setProps({ draft: closed, derived: deriveCharacter(closed) })
    await session.setProps({ draft: closed })
    for (const surface of [sheet, session]) expect(surface.find(toolSection).exists()).toBe(false)
    sheet.unmount()
    session.unmount()
  })

  it('同一子职特性重复授予相同工具时两页面只展示一条来源', async () => {
    const repository = getRulesRepository('5e-2024')
    const getSubclass = repository.getSubclass.bind(repository)
    vi.spyOn(repository, 'getSubclass').mockImplementation(id => {
      const subclass = getSubclass(id)
      if (!subclass || id !== harvest) return subclass
      return { ...subclass, features: subclass.features.map(feature => feature.id === 'tp-cm-cleric-harvest-community-almanac'
        ? { ...feature, toolProficiencies: ['equipment-2024-herbalism-kit', 'equipment-2024-herbalism-kit'] } : feature) }
    })
    const { sheet, session } = await mountSurfaces(base)
    for (const surface of [sheet, session]) expect(surface.get(toolSection).findAll('p')).toHaveLength(1)
    sheet.unmount()
    session.unmount()
  })
})
