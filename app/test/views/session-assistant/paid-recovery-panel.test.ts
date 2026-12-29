import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createInitialSessionState } from '@/rules/session-state'
import { SessionStateStorageService } from '@/services/session-state-storage'
import { useCharacterDraftsStore } from '@/stores/character-drafts'
import SessionPanel from '@/views/session-assistant/components/SessionPanel.vue'
import { draft2024 } from '../../fixtures/draft-2024'
import type { CharacterDraft } from '@/types/character'

const wallId = 'tp-vss-druid-city-wall-warp'
const feastId = 'tp-cm-sorcerer-crimson-sanguine-feast'
const sorceryPoints = 'sorcerer-2024-class-font-of-magic'
const wallDraft = draft2024({ classId: 'class-2024-druid', subclassId: 'subclass-2024-tp-vss-druid-city', targetLevel: 10,
  enabledSourceIds: ['source-2024-phb', 'source-2024-tp-valdas-spire'] })
const feastDraft = draft2024({ classId: 'class-2024-sorcerer', subclassId: 'subclass-2024-tp-cm-sorcerer-crimson', targetLevel: 18,
  enabledSourceIds: ['source-2024-phb', 'source-2024-tp-crooked-moon'] })

function mountPanel(draft: CharacterDraft) {
  const store = useCharacterDraftsStore()
  store.drafts.push(draft)
  return mount(SessionPanel, { props: { draft }, global: { stubs: { teleport: true } } })
}

function buttonByText(wrapper: ReturnType<typeof mount>, text: string) {
  const button = wrapper.findAll('button').find(item => item.text() === text)
  if (!button) throw new Error(`未找到按钮：${text}`)
  return button
}

describe('跑团资源付费恢复', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })
  afterEach(() => vi.restoreAllMocks())

  it('墙体扭曲选择三环法术位，取消不写入、确认消耗所选环且只恢复一次', async () => {
    const initial = { ...createInitialSessionState(wallDraft.id, 20), resourceUsage: { [wallId]: 1 } }
    SessionStateStorageService.save(initial)
    const wrapper = mountPanel(wallDraft)
    await buttonByText(wrapper, '支付恢复').trigger('click')
    expect(wrapper.get('[role="dialog"]').attributes('aria-label')).toBe('恢复墙体扭曲')
    expect(wrapper.get('[role="dialog"]').text()).toContain('消耗 3 环法术位')
    expect(wrapper.find('input[value="slot:2"]').exists()).toBe(false)
    expect(buttonByText(wrapper, '确认恢复').attributes('disabled')).toBeDefined()
    await wrapper.get('input[value="slot:3"]').setValue(true)
    await buttonByText(wrapper, '取消').trigger('click')
    expect(SessionStateStorageService.load(wallDraft.id)).toEqual(initial)
    await buttonByText(wrapper, '支付恢复').trigger('click')
    await wrapper.get('input[value="slot:3"]').setValue(true)
    await buttonByText(wrapper, '确认恢复').trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(SessionStateStorageService.load(wallDraft.id)?.resourceUsage?.[wallId] ?? 0).toBe(0)
    expect(SessionStateStorageService.load(wallDraft.id)?.usedSpellSlots[3]).toBe(1)
    expect(wrapper.findAll('button').some(button => button.text() === '支付恢复')).toBe(false)
    wrapper.unmount()
  })

  it('血宴支付五点术法点恢复，无需消耗法术位', async () => {
    SessionStateStorageService.save({ ...createInitialSessionState(feastDraft.id, 20), resourceUsage: { [feastId]: 1, [sorceryPoints]: 2 } })
    const wrapper = mountPanel(feastDraft)
    await buttonByText(wrapper, '支付恢复').trigger('click')
    expect(wrapper.get('[role="dialog"]').text()).toContain('消耗 5 点术法点')
    await wrapper.get(`input[value="resource:${sorceryPoints}"]`).setValue(true)
    await buttonByText(wrapper, '确认恢复').trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(SessionStateStorageService.load(feastDraft.id)?.resourceUsage?.[sorceryPoints]).toBe(7)
    expect(SessionStateStorageService.load(feastDraft.id)?.resourceUsage?.[feastId] ?? 0).toBe(0)
    expect(SessionStateStorageService.load(feastDraft.id)?.usedSpellSlots).toEqual({})
    wrapper.unmount()
  })

  it('费用不足无入口；弹窗打开后关源则费用失效，不能确认', async () => {
    SessionStateStorageService.save({ ...createInitialSessionState(feastDraft.id, 20), resourceUsage: { [feastId]: 1, [sorceryPoints]: 14 } })
    const insufficient = mountPanel(feastDraft)
    expect(insufficient.findAll('button').some(button => button.text() === '支付恢复')).toBe(false)
    insufficient.unmount()

    localStorage.clear()
    setActivePinia(createPinia())
    SessionStateStorageService.save({ ...createInitialSessionState(wallDraft.id, 20), resourceUsage: { [wallId]: 1 } })
    const wrapper = mountPanel(wallDraft)
    await buttonByText(wrapper, '支付恢复').trigger('click')
    await wrapper.get('input[value="slot:3"]').setValue(true)
    await wrapper.setProps({ draft: { ...wallDraft, enabledSourceIds: ['source-2024-phb'] } })
    expect(buttonByText(wrapper, '确认恢复').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[role="dialog"]').text()).toContain('没有可支付的恢复费用')
    wrapper.unmount()
  })

  it('确认费用时存储失败，资源与环位原样保留且弹窗留开', async () => {
    const initial = { ...createInitialSessionState(wallDraft.id, 20), resourceUsage: { [wallId]: 1 } }
    SessionStateStorageService.save(initial)
    const wrapper = mountPanel(wallDraft)
    await buttonByText(wrapper, '支付恢复').trigger('click')
    await wrapper.get('input[value="slot:3"]').setValue(true)
    vi.spyOn(SessionStateStorageService, 'save').mockImplementationOnce(() => { throw new Error('storage failed') })
    await buttonByText(wrapper, '确认恢复').trigger('click')
    expect(wrapper.get('[role="dialog"] [role="alert"]').text()).not.toBe('')
    expect(wrapper.get('input[value="slot:3"]').element).toHaveProperty('checked', true)
    expect(SessionStateStorageService.load(wallDraft.id)).toEqual(initial)
    wrapper.unmount()
  })
})
