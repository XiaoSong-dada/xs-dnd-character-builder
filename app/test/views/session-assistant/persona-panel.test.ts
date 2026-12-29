import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { PERSONA_OWNED_CHECKPOINT_ID, PERSONA_WORN_CHECKPOINT_ID } from '@/rules/persona-mask-selection'
import { createInitialSessionState } from '@/rules/session-state'
import { listSessionResources } from '@/rules/session-resources'
import { deriveCharacter } from '@/rules/derive'
import { SessionStateStorageService } from '@/services/session-state-storage'
import { useCharacterDraftsStore } from '@/stores/character-drafts'
import SessionPanel from '@/views/session-assistant/components/SessionPanel.vue'
import { draft2024, selection } from '../../fixtures/draft-2024'

const masks = ['angel', 'archmage', 'faceless', 'hierophant', 'devil']
const worn = (slug: string) => `tp-vss-bard-persona-worn-${slug}`
const owned = (slug: string) => `tp-vss-bard-persona-owned-${slug}`
const makeDraft = (level = 3, current = ['faceless']) => draft2024({
  classId: 'class-2024-bard', subclassId: 'subclass-2024-tp-vss-bard-persona', targetLevel: level,
  enabledSourceIds: ['source-2024-phb', 'source-2024-tp-valdas-spire'],
  selections: [selection(PERSONA_OWNED_CHECKPOINT_ID, masks.slice(0, level >= 14 ? 5 : 3).map(slug => `tp-vss-bard-persona-owned-${slug}`)),
    selection(PERSONA_WORN_CHECKPOINT_ID, current.map(worn))],
})

function mountPanel(draft = makeDraft()) {
  const store = useCharacterDraftsStore()
  store.drafts.push(draft)
  const wrapper = mount(SessionPanel, { props: { draft }, global: { stubs: { teleport: true } } })
  return { wrapper, store }
}

function buttonByText(wrapper: ReturnType<typeof mount>, text: string) {
  const button = wrapper.findAll('button').find(item => item.text() === text)
  if (!button) throw new Error(`未找到按钮：${text}`)
  return button
}

describe('跑团假面学院佩戴及摘下面具', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('只可选择拥有的面具，当前佩戴正确预选，取消保持原选择', async () => {
    const draft = makeDraft()
    const { wrapper, store } = mountPanel(draft)
    expect(wrapper.text()).toContain('当前佩戴：无面者')
    await buttonByText(wrapper, '切换人格面具').trigger('click')
    const modal = wrapper.get('[role="dialog"]')
    expect(modal.text()).toContain('附赠动作')
    expect(modal.findAll('input[type="checkbox"]')).toHaveLength(3)
    expect(modal.get(`input[value="${worn('faceless')}"]`).element).toHaveProperty('checked', true)
    expect(modal.get(`input[value="${worn('archmage')}"]`).attributes('disabled')).toBeDefined()
    await modal.get(`input[value="${worn('faceless')}"]`).setValue(false)
    await modal.get(`input[value="${worn('archmage')}"]`).setValue(true)
    await buttonByText(wrapper, '取消').trigger('click')
    expect(store.drafts[0]?.selections).toEqual(draft.selections)
    expect(wrapper.text()).toContain('当前佩戴：无面者')
    wrapper.unmount()
  })

  it('14级可确认两副面具，然后摘下全部', async () => {
    const { wrapper, store } = mountPanel(makeDraft(14))
    await buttonByText(wrapper, '切换人格面具').trigger('click')
    await wrapper.get(`input[value="${worn('hierophant')}"]`).setValue(true)
    expect(wrapper.get(`input[value="${worn('angel')}"]`).attributes('disabled')).toBeDefined()
    await buttonByText(wrapper, '确认佩戴').trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    const updated = store.drafts[0]
    expect(updated?.selections.find(item => item.checkpointId === PERSONA_WORN_CHECKPOINT_ID)?.optionIds).toEqual([worn('faceless'), worn('hierophant')])
    if (!updated) throw new Error('草稿未更新')
    await wrapper.setProps({ draft: updated })
    expect(wrapper.text()).toContain('当前佩戴：无面者、圣职者')
    await buttonByText(wrapper, '切换人格面具').trigger('click')
    await wrapper.get(`input[value="${worn('faceless')}"]`).setValue(false)
    await wrapper.get(`input[value="${worn('hierophant')}"]`).setValue(false)
    await buttonByText(wrapper, '确认佩戴').trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    const removed = store.drafts[0]
    expect(removed?.selections.find(item => item.checkpointId === PERSONA_WORN_CHECKPOINT_ID)?.optionIds ?? []).toEqual([])
    if (!removed) throw new Error('草稿未更新')
    await wrapper.setProps({ draft: removed })
    expect(wrapper.text()).toContain('当前佩戴：无')
    wrapper.unmount()
  })

  it('提交失败时保留弹窗、当前勾选与错误提示', async () => {
    const draft = makeDraft()
    const { wrapper, store } = mountPanel(draft)
    await buttonByText(wrapper, '切换人格面具').trigger('click')
    await wrapper.get(`input[value="${worn('faceless')}"]`).setValue(false)
    await wrapper.get(`input[value="${worn('archmage')}"]`).setValue(true)
    store.deleteDraft(draft.id)
    await buttonByText(wrapper, '确认佩戴').trigger('click')
    expect(wrapper.get('[role="dialog"] [role="alert"]').text()).not.toBe('')
    expect(wrapper.get(`input[value="${worn('archmage')}"]`).element).toHaveProperty('checked', true)
    wrapper.unmount()
  })

  it('关闭面具来源不显示切换入口', () => {
    const { wrapper } = mountPanel({ ...makeDraft(), enabledSourceIds: ['source-2024-phb'] })
    expect(wrapper.findAll('button').some(button => button.text() === '切换人格面具')).toBe(false)
    wrapper.unmount()
  })

  it('长休默认不替换，可选一副旧面具与未拥有新面具，取消不写入，确认替换与摘下', async () => {
    const draft = makeDraft()
    const { wrapper, store } = mountPanel(draft)
    await buttonByText(wrapper, '长休息').trigger('click')
    expect(wrapper.get('select').element).toHaveProperty('value', '')
    expect(buttonByText(wrapper, '确认休息').attributes('disabled')).toBeUndefined()
    await wrapper.get('select').setValue(owned('faceless'))
    expect(buttonByText(wrapper, '确认休息').attributes('disabled')).toBeDefined()
    expect(wrapper.findAll('select')[1]?.findAll('option').map(option => option.attributes('value'))).not.toContain(owned('angel'))
    await wrapper.findAll('select')[1]?.setValue(owned('devil'))
    await buttonByText(wrapper, '取消').trigger('click')
    expect(store.drafts[0]?.selections).toEqual(draft.selections)
    expect(SessionStateStorageService.load(draft.id)).toBeUndefined()

    await buttonByText(wrapper, '长休息').trigger('click')
    await wrapper.get('select').setValue(owned('faceless'))
    await wrapper.findAll('select')[1]?.setValue(owned('devil'))
    await buttonByText(wrapper, '确认休息').trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    const updated = store.drafts[0]
    expect(updated?.selections.find(item => item.checkpointId === PERSONA_OWNED_CHECKPOINT_ID)?.optionIds).toEqual([owned('angel'), owned('archmage'), owned('devil')])
    expect(updated?.selections.find(item => item.checkpointId === PERSONA_WORN_CHECKPOINT_ID)?.optionIds).toEqual([])
    expect(SessionStateStorageService.load(draft.id)?.lastRestSnapshot?.personaMaskChange?.beforeWorn).toEqual([worn('faceless')])
    wrapper.unmount()
  })

  it('长休同时切换丰收阶段和人格面具，撤回一并恢复', async () => {
    const base = makeDraft()
    const cleric = 'class-2024-cleric'
    const bard = 'class-2024-bard'
    const harvestCheckpoint = 'subclass-feature-tp-cm-cleric-harvest-domain-spells'
    const sowing = 'tp-cm-cleric-harvest-phase-sowing'
    const growing = 'tp-cm-cleric-harvest-phase-growing'
    const draft = { ...base, targetLevel: 6, enabledSourceIds: [...base.enabledSourceIds, 'source-2024-tp-crooked-moon'],
      multiclass: { enabled: true, primaryClassId: bard, classes: [{ classId: bard, level: 3, subclassId: base.subclassId }, { classId: cleric, level: 3, subclassId: 'subclass-2024-tp-cm-cleric-harvest' }], levelOrder: [] },
      selections: [...base.selections, selection(harvestCheckpoint, [sowing])] }
    const { wrapper, store } = mountPanel(draft)
    await buttonByText(wrapper, '长休息').trigger('click')
    await wrapper.get(`input[value="${growing}"]`).setValue(true)
    await wrapper.get('select').setValue(owned('faceless'))
    await wrapper.findAll('select')[1]?.setValue(owned('devil'))
    await buttonByText(wrapper, '确认休息').trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    const updated = store.drafts[0]
    expect(updated?.selections.find(item => item.checkpointId === harvestCheckpoint)?.optionIds).toEqual([growing])
    expect(updated?.selections.find(item => item.checkpointId === PERSONA_OWNED_CHECKPOINT_ID)?.optionIds).toContain(owned('devil'))
    if (!updated) throw new Error('草稿未更新')
    await wrapper.setProps({ draft: updated })
    await buttonByText(wrapper, '撤回上次休息').trigger('click')
    expect(store.drafts[0]?.selections.find(item => item.checkpointId === harvestCheckpoint)?.optionIds).toEqual([sowing])
    expect(store.drafts[0]?.selections.find(item => item.checkpointId === PERSONA_OWNED_CHECKPOINT_ID)?.optionIds).toContain(owned('faceless'))
    expect(store.drafts[0]?.selections.find(item => item.checkpointId === PERSONA_WORN_CHECKPOINT_ID)?.optionIds).toEqual([worn('faceless')])
    wrapper.unmount()
  })

  it('长休弹窗打开后关闭来源，已选替换无法确认，可改选不替换', async () => {
    const draft = makeDraft()
    const { wrapper } = mountPanel(draft)
    await buttonByText(wrapper, '长休息').trigger('click')
    await wrapper.get('select').setValue(owned('faceless'))
    await wrapper.findAll('select')[1]?.setValue(owned('devil'))
    await wrapper.setProps({ draft: { ...draft, enabledSourceIds: ['source-2024-phb'] } })
    expect(buttonByText(wrapper, '确认休息').attributes('disabled')).toBeDefined()
    await wrapper.get('select').setValue('')
    expect(buttonByText(wrapper, '确认休息').attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('鲜血耗尽导致长休仅有短休收益时不显示面具替换', async () => {
    const base = makeDraft()
    const bard = 'class-2024-bard'
    const draft = { ...base, targetLevel: 6, enabledSourceIds: [...base.enabledSourceIds, 'source-2024-tp-vtm'],
      multiclass: { enabled: true, primaryClassId: bard, classes: [{ classId: bard, level: 3, subclassId: base.subclassId }, { classId: 'class-2024-kindred', level: 3, subclassId: 'subclass-2024-kindred-brujah' }], levelOrder: [] } }
    const blood = listSessionResources(draft, deriveCharacter(draft).modifiers).find(resource => resource.id === 'kindred-2024-class-blood')
    if (!blood) throw new Error('无鲜血池')
    SessionStateStorageService.save({ ...createInitialSessionState(draft.id, 5), resourceUsage: { [blood.id]: blood.max } })
    const { wrapper } = mountPanel(draft)
    await buttonByText(wrapper, '长休息').trigger('click')
    expect(wrapper.get('[role="dialog"]').text()).toContain('本次长休只能获得短休收益')
    expect(wrapper.find('select').exists()).toBe(false)
    expect(buttonByText(wrapper, '确认休息').attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })
})
