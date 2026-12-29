import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { PERSONA_OWNED_CHECKPOINT_ID, PERSONA_WORN_CHECKPOINT_ID } from '@/rules/persona-mask-selection'
import { createInitialSessionState } from '@/rules/session-state'
import { SessionStateStorageService } from '@/services/session-state-storage'
import { useSessionAssistantStore } from '@/stores/session-assistant'
import SessionPanel from '@/views/session-assistant/components/SessionPanel.vue'
import { draft2024, emptySpellSelections, selection } from '../fixtures/draft-2024'

const owned = ['angel', 'archmage', 'faceless'].map(slug => `tp-vss-bard-persona-owned-${slug}`)
const faceless = 'tp-vss-bard-persona-worn-faceless'
const disguiseSelf = 'spell-2024-disguise-self'
const spellSelections = { ...emptySpellSelections(), preparedSpellIds: [disguiseSelf] }

const makeDraft = () => draft2024({ classId: 'class-2024-bard', subclassId: 'subclass-2024-tp-vss-bard-persona', targetLevel: 3,
  enabledSourceIds: ['source-2024-phb', 'source-2024-tp-valdas-spire'], spellSelections,
  selections: [selection(PERSONA_OWNED_CHECKPOINT_ID, owned), selection(PERSONA_WORN_CHECKPOINT_ID, [faceless])] })

function mountPanel(draft = makeDraft()) {
  return mount(SessionPanel, { props: { draft }, global: { stubs: { teleport: true } } })
}

function buttonByText(wrapper: ReturnType<typeof mount>, text: string) {
  const button = wrapper.findAll('button').find(item => item.text() === text)
  if (!button) throw new Error(`未找到按钮：${text}`)
  return button
}

describe('无面者易容术施法入口', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    useSessionAssistantStore().setActiveTab('spells')
  })

  it('有效佩戴时提供免位改版易容术及普通法术位施法，无限次免位不写资源', async () => {
    const draft = makeDraft()
    const initial = createInitialSessionState(draft.id, 20)
    SessionStateStorageService.save(initial)
    const wrapper = mountPanel(draft)
    await buttonByText(wrapper, '施法').trigger('click')
    expect(wrapper.get('[role="dialog"]').text()).toContain('施法时间1分钟，持续8小时，摘下面具提前结束')
    expect(buttonByText(wrapper, '消耗 1 环法术位').exists()).toBe(true)
    await buttonByText(wrapper, '不耗法术位施放（无面者）').trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(SessionStateStorageService.load(draft.id)).toEqual(initial)
    await buttonByText(wrapper, '施法').trigger('click')
    await buttonByText(wrapper, '不耗法术位施放（无面者）').trigger('click')
    expect(SessionStateStorageService.load(draft.id)).toEqual(initial)
    await buttonByText(wrapper, '施法').trigger('click')
    await buttonByText(wrapper, '消耗 1 环法术位').trigger('click')
    expect(SessionStateStorageService.load(draft.id)?.usedSpellSlots[1]).toBe(1)
    wrapper.unmount()
  })

  it.each(['摘下', '不拥有', '关源'])('%s 时免位施法入口消失，正常准备的易容术仍可以使用法术位', async (condition) => {
    const draft = makeDraft()
    const wrapper = mountPanel(draft)
    await buttonByText(wrapper, '施法').trigger('click')
    expect(buttonByText(wrapper, '不耗法术位施放（无面者）').exists()).toBe(true)
    const next = condition === '摘下' ? { ...draft, selections: [selection(PERSONA_OWNED_CHECKPOINT_ID, owned)] }
      : condition === '不拥有' ? { ...draft, selections: [selection(PERSONA_OWNED_CHECKPOINT_ID, [...owned.slice(0, 2), 'tp-vss-bard-persona-owned-devil']), selection(PERSONA_WORN_CHECKPOINT_ID, [faceless])] }
        : { ...draft, enabledSourceIds: ['source-2024-phb'] }
    await wrapper.setProps({ draft: next })
    expect(wrapper.findAll('button').some(button => button.text() === '不耗法术位施放（无面者）')).toBe(false)
    expect(buttonByText(wrapper, '消耗 1 环法术位').exists()).toBe(true)
    wrapper.unmount()
  })
})
