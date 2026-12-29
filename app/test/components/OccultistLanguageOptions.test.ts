import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import OriginStep from '@/views/character-builder/components/OriginStep.vue'

describe('神秘学者起源语言候选', () => {
  it('展示一门稀有语言的追加额度，阻止第二门并允许移除旧稀有选择', async () => {
    const wrapper = mount(OriginStep, { props: {
      ruleset: '5e-2024', classId: 'class-2024-wizard', subclassId: 'subclass-2024-tp-cm-wizard-occultist', targetLevel: 3,
      enabledSourceIds: ['source-2024-tp-crooked-moon'], languages: ['龙语', '精灵语', '深渊语'],
    } })
    try {
      await wrapper.get('[data-task-id="background-languages"]').trigger('click')
      const buttons = () => wrapper.findAll('.origin-step__languages button')
      expect(wrapper.text()).toContain('禁忌学识额外名额可以选择一门稀有语言')
      const secondRare = buttons().find(button => button.text() === '天界语')
      expect(secondRare?.attributes('disabled')).toBeDefined()
      expect(buttons().some(button => button.text().includes('德鲁伊语'))).toBe(false)
      const abyssal = buttons().find(button => button.text().includes('深渊语'))
      expect(abyssal?.attributes('disabled')).toBeUndefined()
      await wrapper.setProps({ enabledSourceIds: [] })
      expect(buttons().some(button => button.text() === '天界语')).toBe(false)
      const stale = buttons().find(button => button.text().includes('深渊语'))
      if (!stale) throw new Error('缺少保留的旧语言选择')
      expect(stale.text()).toContain('当前不可选，点击移除')
      await stale.trigger('click')
      expect(wrapper.emitted('languages')?.[0]).toEqual([['龙语', '精灵语']])
    } finally {
      wrapper.unmount()
    }
  })
})
