import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { deriveCharacter } from '@/rules/derive'
import { canCastSpellWithSlots } from '@/rules/spellcasting'
import CharacterSheetStep from '@/views/character-builder/components/CharacterSheetStep.vue'
import type { CharacterDraft, SpellSelections } from '@/types/character'
import { draft2024 } from '../fixtures/draft-2024'

const missile = 'spell-2024-magic-missile'
const shield = 'spell-2024-shield'
const base = draft2024({ classId: 'class-2024-wizard', subclassId: 'subclass-2024-tp-vss-wizard-magic-missile', targetLevel: 3,
  enabledSourceIds: ['source-2024-phb', 'source-2024-tp-valdas-spire'] })
const draft = { ...base, spellSelections: { ...base.spellSelections, spellbookSpellIds: [shield] } }

async function openSheet(value: CharacterDraft) {
  const wrapper = mount(CharacterSheetStep, { props: { draft: value, derived: deriveCharacter(value) } })
  await wrapper.get('[role="tab"]:nth-child(4)').trigger('click')
  return wrapper
}

function section(wrapper: ReturnType<typeof mount>, heading: string) {
  return wrapper.findAll('.character-sheet__spell-section').find(item => item.find('h4').text().startsWith(heading))!
}

describe('飞弹学者角色卡的固定法术书', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('固定额外入书显示，不计正常名额，未准备候选而非抄录候选', async () => {
    const wrapper = await openSheet(draft)
    expect(section(wrapper, '法术书').text()).toContain('法术书 · 1 / 10（固定额外入书 1）')
    expect(section(wrapper, '法术书').text()).toContain('固定入书')
    expect(section(wrapper, '未准备法术').text()).toContain('魔法飞弹')
    expect(section(wrapper, '未写入法术书').find('button[aria-label="抄录魔法飞弹"]').exists()).toBe(false)
    expect(canCastSpellWithSlots(draft, missile)).toBe(false)
    wrapper.unmount()
  })

  it('准备或取消准备均不写入原始法术书，准备后方可消耗普通位', async () => {
    const wrapper = await openSheet(draft)
    const card = section(wrapper, '未准备法术').findAll('.expandable-option-card').find(item => item.text().includes('魔法飞弹'))!
    await card.get('.character-sheet__spell-action').trigger('click')
    const next = wrapper.emitted('changeSpellSelections')?.at(-1)?.[0] as SpellSelections
    expect(next.preparedSpellIds).toContain(missile)
    expect(next.spellbookSpellIds).toEqual([shield])
    const prepared = { ...draft, spellSelections: next }
    expect(canCastSpellWithSlots(prepared, missile)).toBe(true)
    await wrapper.setProps({ draft: prepared, derived: deriveCharacter(prepared) })
    const preparedCard = section(wrapper, '已准备').findAll('.expandable-option-card').find(item => item.text().includes('魔法飞弹'))!
    await preparedCard.get('.character-sheet__spell-action').trigger('click')
    const removed = wrapper.emitted('changeSpellSelections')?.at(-1)?.[0] as SpellSelections
    expect(removed.preparedSpellIds).not.toContain(missile)
    expect(removed.spellbookSpellIds).toEqual([shield])
    wrapper.unmount()
  })

  it('关源撤销固定项，原本手选仍保留且不会重复列出', async () => {
    const wrapper = await openSheet(draft)
    const old = { ...draft, spellSelections: { ...draft.spellSelections, spellbookSpellIds: [shield, missile] } }
    await wrapper.setProps({ draft: old, derived: deriveCharacter(old) })
    expect(section(wrapper, '法术书').findAll('.expandable-option-card').filter(item => item.text().includes('魔法飞弹'))).toHaveLength(1)
    const disabled = { ...draft, enabledSourceIds: ['source-2024-phb'] }
    await wrapper.setProps({ draft: disabled, derived: deriveCharacter(disabled) })
    expect(section(wrapper, '法术书').text()).not.toContain('魔法飞弹')
    expect(section(wrapper, '未写入法术书').find('button[aria-label="抄录魔法飞弹"]').exists()).toBe(true)
    wrapper.unmount()
  })
})
