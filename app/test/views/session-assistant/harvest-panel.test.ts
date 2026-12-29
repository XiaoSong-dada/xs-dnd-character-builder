import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { createInitialSessionState } from '@/rules/session-state'
import { SessionStateStorageService } from '@/services/session-state-storage'
import { useCharacterDraftsStore } from '@/stores/character-drafts'
import SessionPanel from '@/views/session-assistant/components/SessionPanel.vue'
import { draft2024, selection } from '../../fixtures/draft-2024'

const checkpointId = 'subclass-feature-tp-cm-cleric-harvest-domain-spells'
const sowing = 'tp-cm-cleric-harvest-phase-sowing'
const growing = 'tp-cm-cleric-harvest-phase-growing'
const channelDivinity = 'cleric-2024-class-channel-divinity'
const eternalWheel = 'tp-cm-cleric-harvest-eternal-wheel'

function harvestDraft(phase?: string) {
  return draft2024({ classId: 'class-2024-cleric', subclassId: 'subclass-2024-tp-cm-cleric-harvest', targetLevel: 3,
    enabledSourceIds: ['source-2024-phb', 'source-2024-tp-crooked-moon'], selections: phase ? [selection(checkpointId, [phase])] : [] })
}

function mountPanel(draft = harvestDraft()) {
  const store = useCharacterDraftsStore()
  store.drafts.push(draft)
  const wrapper = mount(SessionPanel, { props: { draft }, global: { stubs: { teleport: true } } })
  return { store, wrapper }
}

function buttonByText(wrapper: ReturnType<typeof mount>, label: string) {
  const button = wrapper.findAll('button').find(item => item.text() === label)
  if (!button) throw new Error(`未找到按钮 ${label}`)
  return button
}

describe('丰收领域跑团阶段确认', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it.each(['短休息', '长休息'])('%s 未选阶段时必须选择；取消不结算', async (label) => {
    const draft = harvestDraft()
    const { wrapper, store } = mountPanel(draft)
    await buttonByText(wrapper, label).trigger('click')
    expect(wrapper.get('[role="dialog"]').attributes('aria-label')).toBe(label)
    expect(wrapper.get('fieldset').text()).toContain('播种')
    expect(wrapper.get('fieldset').text()).toContain('生长')
    expect(wrapper.get('fieldset').text()).toContain('收割')
    expect(buttonByText(wrapper, '确认休息').attributes('disabled')).toBeDefined()
    await buttonByText(wrapper, '取消').trigger('click')
    expect(SessionStateStorageService.load(draft.id)).toBeUndefined()
    expect(store.drafts[0]?.selections).toEqual([])

    await buttonByText(wrapper, label).trigger('click')
    await wrapper.get(`input[value="${growing}"]`).setValue(true)
    await buttonByText(wrapper, '确认休息').trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(store.drafts[0]?.selections).toContainEqual(expect.objectContaining({ checkpointId, optionIds: [growing] }))
    expect(SessionStateStorageService.load(draft.id)?.lastRestSnapshot?.harvestPhaseChange).toEqual({ after: growing })
    wrapper.unmount()
  })

  it('五谷丰登预选已有阶段，确认消耗引导神力，耗尽时禁用入口', async () => {
    const draft = harvestDraft(sowing)
    SessionStateStorageService.save({ ...createInitialSessionState(draft.id, 20), resourceUsage: { [channelDivinity]: 1 } })
    const { store, wrapper } = mountPanel(draft)
    await buttonByText(wrapper, '使用五谷丰登').trigger('click')
    expect(wrapper.get(`input[value="${sowing}"]`).element).toHaveProperty('checked', true)
    await wrapper.get(`input[value="${growing}"]`).setValue(true)
    await buttonByText(wrapper, '取消').trigger('click')
    expect(SessionStateStorageService.load(draft.id)?.resourceUsage?.[channelDivinity]).toBe(1)

    await buttonByText(wrapper, '使用五谷丰登').trigger('click')
    await wrapper.get(`input[value="${growing}"]`).setValue(true)
    await buttonByText(wrapper, '确认使用').trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(store.drafts[0]?.selections).toContainEqual(expect.objectContaining({ checkpointId, optionIds: [growing] }))
    expect(SessionStateStorageService.load(draft.id)?.resourceUsage?.[channelDivinity]).toBe(2)
    expect(buttonByText(wrapper, '使用五谷丰登').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('五谷丰登提交失败时保留弹窗和阶段选择', async () => {
    const draft = harvestDraft(sowing)
    const { store, wrapper } = mountPanel(draft)
    await buttonByText(wrapper, '使用五谷丰登').trigger('click')
    await wrapper.get(`input[value="${growing}"]`).setValue(true)
    // 弹窗打开后草稿已被删除，确认必须失败。
    store.deleteDraft(draft.id)
    await buttonByText(wrapper, '确认使用').trigger('click')
    expect(wrapper.get('[role="dialog"]').text()).toContain('五谷丰登')
    expect(wrapper.get('[role="dialog"] [role="alert"]').text()).not.toBe('')
    expect(wrapper.get(`input[value="${growing}"]`).element).toHaveProperty('checked', true)
    wrapper.unmount()
  })

  it('普通角色短休直接执行，长休仍只显示原确认', async () => {
    const draft = draft2024()
    const { wrapper } = mountPanel(draft)
    expect(wrapper.text()).not.toContain('使用五谷丰登')
    await buttonByText(wrapper, '短休息').trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(SessionStateStorageService.load(draft.id)?.lastRestSnapshot).toBeDefined()
    await buttonByText(wrapper, '长休息').trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
    expect(wrapper.find('fieldset').exists()).toBe(false)
    expect(buttonByText(wrapper, '确认休息').attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('永恒之轮需明确选择七环以上法术位，取消不结算，确认恢复并消耗所选环位', async () => {
    const draft = { ...harvestDraft(sowing), targetLevel: 17 }
    SessionStateStorageService.save({ ...createInitialSessionState(draft.id, 20), resourceUsage: { [eternalWheel]: 1 } })
    const { wrapper } = mountPanel(draft)
    await buttonByText(wrapper, '消耗法术位恢复').trigger('click')
    expect(wrapper.get('[role="dialog"]').attributes('aria-label')).toBe('恢复永恒之轮')
    expect(wrapper.get('fieldset').text()).toContain('7环法术位')
    expect(wrapper.find('input[value="6"]').exists()).toBe(false)
    expect(buttonByText(wrapper, '确认恢复').attributes('disabled')).toBeDefined()
    await wrapper.get('input[value="7"]').setValue(true)
    await buttonByText(wrapper, '取消').trigger('click')
    expect(SessionStateStorageService.load(draft.id)?.resourceUsage?.[eternalWheel]).toBe(1)
    expect(SessionStateStorageService.load(draft.id)?.usedSpellSlots[7]).toBeUndefined()
    await buttonByText(wrapper, '消耗法术位恢复').trigger('click')
    await wrapper.get('input[value="7"]').setValue(true)
    await buttonByText(wrapper, '确认恢复').trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(SessionStateStorageService.load(draft.id)?.resourceUsage?.[eternalWheel] ?? 0).toBe(0)
    expect(SessionStateStorageService.load(draft.id)?.usedSpellSlots[7]).toBe(1)
    expect(wrapper.findAll('button').some(button => button.text() === '消耗法术位恢复')).toBe(false)
    wrapper.unmount()
  })

  it.each([
    { sourceEnabled: false, slotsExhausted: false },
    { sourceEnabled: true, slotsExhausted: true },
  ])('来源关闭或高环位耗尽时无永恒之轮恢复入口 %j', ({ sourceEnabled, slotsExhausted }) => {
    const draft = { ...harvestDraft(sowing), targetLevel: 17,
      enabledSourceIds: sourceEnabled ? harvestDraft().enabledSourceIds : ['source-2024-phb'] }
    SessionStateStorageService.save({ ...createInitialSessionState(draft.id, 20), resourceUsage: { [eternalWheel]: 1 },
      usedSpellSlots: slotsExhausted ? { 7: 1, 8: 1, 9: 1 } : {} })
    const { wrapper } = mountPanel(draft)
    expect(wrapper.findAll('button').some(button => button.text() === '消耗法术位恢复')).toBe(false)
    wrapper.unmount()
  })

  it('永恒之轮确认失败时保留弹窗和选定环位', async () => {
    const draft = { ...harvestDraft(sowing), targetLevel: 17 }
    SessionStateStorageService.save({ ...createInitialSessionState(draft.id, 20), resourceUsage: { [eternalWheel]: 1 } })
    const { wrapper, store } = mountPanel(draft)
    await buttonByText(wrapper, '消耗法术位恢复').trigger('click')
    await wrapper.get('input[value="7"]').setValue(true)
    store.deleteDraft(draft.id)
    await buttonByText(wrapper, '确认恢复').trigger('click')
    expect(wrapper.get('[role="dialog"] [role="alert"]').text()).not.toBe('')
    expect(wrapper.get('input[value="7"]').element).toHaveProperty('checked', true)
    wrapper.unmount()
  })
})
