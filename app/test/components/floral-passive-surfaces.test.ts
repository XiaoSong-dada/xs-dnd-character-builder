import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { deriveCharacter } from '@/rules/derive'
import { useSessionAssistantStore } from '@/stores/session-assistant'
import CharacterSheetStep from '@/views/character-builder/components/CharacterSheetStep.vue'
import SessionPanel from '@/views/session-assistant/components/SessionPanel.vue'
import { draft2024, selection } from '../fixtures/draft-2024'
import type { CharacterDraft } from '@/types/character'

const source = 'source-2024-tp-floral-dragons'
const druid = 'class-2024-druid'
const blossom = 'subclass-2024-tp-fgd-druid-blossom'
const warlock = 'class-2024-warlock'
const mushroom = 'subclass-2024-tp-fgd-warlock-mushroom'
const flowerCheckpoint = 'subclass-feature-tp-fgd-druid-blossom-floral-form'
const flower = (slug: string) => selection(flowerCheckpoint, [`tp-fgd-floral-form-${slug}`])
const makeDraft = (slug: string, targetLevel = 14) => draft2024({ classId: druid, subclassId: blossom, targetLevel,
  enabledSourceIds: ['source-2024-phb', source], selections: [flower(slug)] })
const sectionSelector = 'section[aria-label="花型与感知"]'

async function mountSurfaces(draft: CharacterDraft) {
  useSessionAssistantStore().setActiveTab('features')
  const sheet = mount(CharacterSheetStep, { props: { draft, derived: deriveCharacter(draft) } })
  const tab = sheet.findAll('[role="tab"]').find(item => item.text() === '能力')
  if (!tab) throw new Error('无能力页签')
  await tab.trigger('click')
  const session = mount(SessionPanel, { props: { draft } })
  return { sheet, session }
}

describe('花型与感知能力页面', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('单职业展示实际花型及当前等级静态效果，切换花型后同步更新', async () => {
    const base = makeDraft('henbit')
    const { sheet, session } = await mountSurfaces(base)
    for (const surface of [sheet, session]) {
      const section = surface.get(sectionSelector)
      expect(section.text()).toContain('当前花型 · 宝盖花')
      expect(section.text()).toContain('游泳速度 60 尺')
      expect(section.text()).toContain('寒冷伤害免疫')
      expect(section.text()).toContain('基础步行速度的两倍')
    }
    const next = makeDraft('jade-vine')
    await sheet.setProps({ draft: next, derived: deriveCharacter(next) })
    await session.setProps({ draft: next })
    for (const surface of [sheet, session]) {
      const section = surface.get(sectionSelector)
      expect(section.text()).toContain('当前花型 · 翡翠葛')
      expect(section.text()).toContain('飞行速度 30 尺')
      expect(section.text()).toContain('额外治疗1d4')
      expect(section.text()).not.toContain('宝盖花')
      expect(section.text()).not.toContain('寒冷伤害免疫')
    }
    sheet.unmount()
    session.unmount()
  })

  it('兼职次职业花型按实际德鲁伊等级展示，魔契师10级暗蚀抗性与盲视同时显示', async () => {
    const draft = draft2024({ classId: warlock, subclassId: mushroom, targetLevel: 13, enabledSourceIds: ['source-2024-phb', source],
      multiclass: { enabled: true, primaryClassId: warlock, classes: [{ classId: warlock, level: 10, subclassId: mushroom }, { classId: druid, level: 3, subclassId: blossom }], levelOrder: [] },
      selections: [flower('henbit')] })
    const { sheet, session } = await mountSurfaces(draft)
    for (const surface of [sheet, session]) {
      const section = surface.get(sectionSelector)
      expect(section.text()).toContain('当前花型 · 宝盖花')
      expect(section.text()).toContain('游泳速度 30 尺')
      expect(section.text()).not.toContain('游泳速度 60 尺')
      expect(section.text()).toContain('暗蚀伤害抗性')
      expect(section.text()).toContain('盲视 15 尺')
    }
    const closed = { ...draft, enabledSourceIds: ['source-2024-phb'] }
    await sheet.setProps({ draft: closed, derived: deriveCharacter(closed) })
    await session.setProps({ draft: closed })
    for (const surface of [sheet, session]) expect(surface.find(sectionSelector).exists()).toBe(false)
    sheet.unmount()
    session.unmount()
  })

  it('合法选项即使只有条件治疗和授法也展示摘要，非法多选不展示', async () => {
    const draft = makeDraft('amaranth', 3)
    const { sheet, session } = await mountSurfaces(draft)
    for (const surface of [sheet, session]) expect(surface.get(sectionSelector).text()).toContain('当前花型 · 苋')
    const invalid = { ...draft, selections: [selection(flowerCheckpoint, ['tp-fgd-floral-form-amaranth', 'tp-fgd-floral-form-aconite'])] }
    await sheet.setProps({ draft: invalid, derived: deriveCharacter(invalid) })
    await session.setProps({ draft: invalid })
    for (const surface of [sheet, session]) expect(surface.find(sectionSelector).exists()).toBe(false)
    sheet.unmount()
    session.unmount()
  })

  it('玄秘显现合法选项在两个能力页同时显示，改选和关源撤销', async () => {
    const checkpoint = 'subclass-feature-tp-cm-wizard-occultist-occult-presence'
    const make = (slug: string) => draft2024({ classId: 'class-2024-wizard', subclassId: 'subclass-2024-tp-cm-wizard-occultist', targetLevel: 10,
      enabledSourceIds: ['source-2024-tp-crooked-moon'], selections: [selection(checkpoint, ['tp-cm-occult-presence-' + slug])] })
    const draft = make('cosmic-resistance')
    const { sheet, session } = await mountSurfaces(draft)
    const selector = 'section[aria-label="子职常驻效果"]'
    for (const surface of [sheet, session]) expect(surface.get(selector).text()).toContain('暗蚀与心灵伤害抗性')
    const spatial = make('spatial-domination')
    await sheet.setProps({ draft: spatial, derived: deriveCharacter(spatial) })
    await session.setProps({ draft: spatial })
    for (const surface of [sheet, session]) {
      expect(surface.get(selector).text()).toContain('飞行速度')
      expect(surface.get(selector).text()).not.toContain('宇宙抗性')
    }
    const closed = { ...spatial, enabledSourceIds: [] }
    await sheet.setProps({ draft: closed, derived: deriveCharacter(closed) })
    await session.setProps({ draft: closed })
    for (const surface of [sheet, session]) expect(surface.find(selector).exists()).toBe(false)
    sheet.unmount()
    session.unmount()
  })
})
