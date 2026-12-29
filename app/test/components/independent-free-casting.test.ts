import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { getEffectiveSelectedSpellIds } from '@/rules/spellcasting'
import { SessionStateStorageService } from '@/services/session-state-storage'
import { useSessionAssistantStore } from '@/stores/session-assistant'
import SessionPanel from '@/views/session-assistant/components/SessionPanel.vue'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-crooked-moon'
const messenger = 'spell-2024-animal-messenger'
const resourceId = `tp-cm-monk-plague-gift-of-pestilence:${messenger}`
const monk = 'class-2024-monk'
const plague = 'subclass-2024-tp-cm-monk-plague'

const base = draft2024({ classId: monk, subclassId: plague, targetLevel: 3, enabledSourceIds: ['source-2024-phb', source] })

function buttonByText(wrapper: ReturnType<typeof mount>, text: string) {
  const button = wrapper.findAll('button').find(item => item.text().includes(text))
  if (!button) throw new Error(`未找到按钮：${text}`)
  return button
}

describe('独立免费施法的跑团法术列表', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    useSessionAssistantStore().setActiveTab('spells')
  })

  it('疫赐感悟武僧只获免费施法，次数耗尽仍保留来源与法术卡，关源后隐藏', async () => {
    expect(getEffectiveSelectedSpellIds(base)).not.toContain(messenger)
    const wrapper = mount(SessionPanel, { props: { draft: base }, global: { stubs: { teleport: true } } })
    expect(wrapper.text()).toContain('独立免费施法 1')
    expect(wrapper.text()).toContain('动物信使（疫赐感悟）')
    expect(wrapper.text()).toContain('免费次数剩余 1 / 1 次')
    expect(wrapper.find('button[aria-label="使用2环法术位"]').exists()).toBe(false)
    await buttonByText(wrapper, '施法').trigger('click')
    expect(wrapper.get('[role="dialog"]').text()).not.toMatch(/消耗\s+\d+\s+环法术位/)
    await buttonByText(wrapper, '免费施放').trigger('click')
    expect(SessionStateStorageService.load(base.id)?.resourceUsage?.[resourceId]).toBe(1)
    expect(SessionStateStorageService.load(base.id)?.usedSpellSlots).toEqual({})
    expect(wrapper.text()).toContain('动物信使（疫赐感悟）')
    expect(wrapper.text()).toContain('免费次数剩余 0 / 1 次')
    expect(buttonByText(wrapper, '施法').attributes('disabled')).toBeDefined()
    expect(getEffectiveSelectedSpellIds(base)).not.toContain(messenger)
    await wrapper.setProps({ draft: { ...base, enabledSourceIds: ['source-2024-phb'] } })
    expect(wrapper.findAll('.expandable-option-card').some(card => card.text().includes('动物信使'))).toBe(false)
    wrapper.unmount()
  })

  it('有普通法术位但未独立掌握动物信使的兼职角色仍只有免费入口', async () => {
    const bard = 'class-2024-bard'
    const draft = { ...base, classId: bard, subclassId: undefined, targetLevel: 6,
      multiclass: { enabled: true, primaryClassId: bard, classes: [{ classId: bard, level: 3 }, { classId: monk, level: 3, subclassId: plague }], levelOrder: [] } }
    const wrapper = mount(SessionPanel, { props: { draft }, global: { stubs: { teleport: true } } })
    expect(wrapper.text()).toContain('独立免费施法 1')
    expect(wrapper.find('button[aria-label="使用2环法术位"]').exists()).toBe(false)
    await buttonByText(wrapper, '施法').trigger('click')
    expect(wrapper.get('[role="dialog"]').text()).not.toMatch(/消耗\s+\d+\s+环法术位/)
    await buttonByText(wrapper, '免费施放').trigger('click')
    expect(SessionStateStorageService.load(draft.id)?.usedSpellSlots).toEqual({})
    wrapper.unmount()
  })
})
