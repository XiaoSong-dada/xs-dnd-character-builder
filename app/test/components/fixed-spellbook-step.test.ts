import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SpellcastingStep from '@/views/character-builder/components/SpellcastingStep.vue'
import type { SpellSelections } from '@/types/character'
import { draft2024 } from '../fixtures/draft-2024'

const missile = 'spell-2024-magic-missile'
const shield = 'spell-2024-shield'
const draft = draft2024({ classId: 'class-2024-wizard', subclassId: 'subclass-2024-tp-vss-wizard-magic-missile', targetLevel: 3,
  enabledSourceIds: ['source-2024-phb', 'source-2024-tp-valdas-spire'] })
const current = { ...draft, spellSelections: { ...draft.spellSelections, spellbookSpellIds: [shield] } }

function missileCards(wrapper: ReturnType<typeof mount>) {
  return wrapper.findAll('.expandable-option-card').filter(card => card.text().includes('魔法飞弹'))
}

describe('飞弹学者固定法术书步骤', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('固定入书显示且锁定，普通学习计数仅计原书', async () => {
    const wrapper = mount(SpellcastingStep, { props: { draft: current } })
    await wrapper.get('[data-task-id$=":spellbook"]').trigger('click')
    expect(wrapper.text()).toContain('1 / 10（固定额外入书 1）')
    const cards = missileCards(wrapper).filter(card => card.text().includes('固定入书（不可移除）'))
    expect(cards).toHaveLength(2)
    for (const card of cards) {
      await card.get('button[aria-pressed]').trigger('click')
      await vi.advanceTimersByTimeAsync(260)
    }
    expect(wrapper.emitted('change')).toBeUndefined()
    wrapper.unmount()
  })

  it('准备任务可选择固定书，提交只变更准备列表', async () => {
    const wrapper = mount(SpellcastingStep, { props: { draft: current } })
    await wrapper.get('[data-task-id$=":spells"]').trigger('click')
    const card = missileCards(wrapper)[0]
    expect(card).toBeDefined()
    await card!.get('button[aria-pressed]').trigger('click')
    await vi.advanceTimersByTimeAsync(260)
    const next = wrapper.emitted('change')?.at(-1)?.[0] as SpellSelections
    expect(next.preparedSpellIds).toContain(missile)
    expect(next.spellbookSpellIds).toEqual([shield])
    wrapper.unmount()
  })

  it('关闭来源或降级后原准备提示失效，可手动移除', async () => {
    const prepared = { ...current, spellSelections: { ...current.spellSelections, preparedSpellIds: [missile] } }
    const wrapper = mount(SpellcastingStep, { props: { draft: prepared } })
    await wrapper.get('[data-task-id$=":spells"]').trigger('click')
    expect(wrapper.text()).not.toContain('保留了需要重新确认的旧选择')
    for (const inactive of [{ ...prepared, enabledSourceIds: ['source-2024-phb'] }, { ...prepared, targetLevel: 2 }]) {
      await wrapper.setProps({ draft: inactive })
      expect(wrapper.text()).toContain('保留了需要重新确认的旧选择')
      expect(wrapper.get('[data-task-id$=":spells"]').classes()).toContain('selection-task-nav__item--invalid')
    }
    const card = missileCards(wrapper).find(item => item.text().includes('点击移除'))!
    await card.get('button[aria-pressed]').trigger('click')
    await vi.advanceTimersByTimeAsync(260)
    const next = wrapper.emitted('change')?.at(-1)?.[0] as SpellSelections
    expect(next.preparedSpellIds).not.toContain(missile)
    expect(next.spellbookSpellIds).toEqual([shield])
    wrapper.unmount()
  })
})
