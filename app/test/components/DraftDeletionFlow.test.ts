import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { expect, it, vi } from 'vitest'

import { routes } from '@/router/router'
import { PREVIOUS_DRAFT_KEYS } from '@/services/draft-records'
import { useCharacterDraftsStore } from '@/stores/character-drafts'

it('首页确认删除后进入跑团助手预览其他角色，再返回首页不会恢复已删角色', async () => {
  localStorage.clear()
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useCharacterDraftsStore()
  store.createDraft('5e-2014')
  store.updateDraft({ name: '待删除' })
  localStorage.setItem(PREVIOUS_DRAFT_KEYS[0], JSON.stringify([{ ...store.activeDraft, schemaVersion: 9 }]))
  store.createDraft('5e-2014')
  store.updateDraft({ name: '保留角色', classId: 'class-2014-wizard' })
  store.closeActiveDraft()
  await nextTick()
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push({ name: 'character-builder' })
  const wrapper = mount(RouterView, { attachTo: document.body, global: { plugins: [pinia, router] } })
  try {
    await nextTick()
    await wrapper.get('[aria-label="删除角色 待删除"]').trigger('click')
    const confirm = Array.from(document.body.querySelectorAll('button')).find(b => b.textContent?.trim() === '确认删除')
    expect(confirm).toBeDefined()
    confirm?.click()
    await vi.dynamicImportSettled()
    await vi.waitFor(() => expect(store.drafts).toHaveLength(1))
    await router.push({ name: 'session-assistant' })
    await nextTick()
    expect(wrapper.findAll('.session-assistant__card')).toHaveLength(1)
    expect(wrapper.text()).not.toContain('待删除')
    await wrapper.get('.session-assistant__card').trigger('click')
    expect(wrapper.text()).toContain('返回列表')
    await router.push({ name: 'character-builder' })
    await nextTick()
    expect(wrapper.text()).toContain('保留角色')
    expect(wrapper.text()).not.toContain('待删除')
  } finally {
    wrapper.unmount()
  }
}, 30000)
