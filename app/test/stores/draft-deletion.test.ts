import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

import { loadDraftSummaries, STORAGE_KEY, PREVIOUS_DRAFT_KEYS } from '@/services/draft-records'
import { CharacterMediaStorageService } from '@/services/character-media-storage'
import { SessionStateStorageService } from '@/services/session-state-storage'
import { useCharacterDraftsStore } from '@/stores/character-drafts'
import { useSessionAssistantStore } from '@/stores/session-assistant'

const [v9, v8] = PREVIOUS_DRAFT_KEYS
const avatar = { mediaId: 'shared', mimeType: 'image/webp', width: 64, height: 64 } as const
const state = (draftId: string) => ({ draftId, currentHp: 3, usedSpellSlots: {}, exhaustionLevel: 0, debuffs: [], updatedAt: '' })

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

async function seed() {
  const store = useCharacterDraftsStore()
  const first = store.createDraft('5e-2014')
  store.updateDraft({ name: 'vv', media: { avatar } })
  const second = store.createDraft('5e-2024')
  store.updateDraft({ name: 'vv', media: { avatar } })
  await nextTick()
  const [a, b] = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
  setActivePinia(createPinia())
  return { a, b, id: first.id, keep: second.id }
}

it('当前键重复 ID 删除后不能继续预览，保留同名角色及共享头像', async () => {
  const { a, b, id, keep } = await seed()
  localStorage.setItem(STORAGE_KEY, JSON.stringify([a, a, b]))
  const store = useCharacterDraftsStore()
  const view = useSessionAssistantStore()
  view.selectDraft(id)
  await nextTick()
  const remove = vi.spyOn(CharacterMediaStorageService, 'removeMany').mockResolvedValue(undefined)
  try {
    expect(store.deleteDraft(id)).toBe(true)
    await nextTick()
    expect(view.selectedDraft).toBeUndefined()
    expect(view.selectedDraftId).toBeUndefined()
    expect(store.drafts.map(d => d.id)).toEqual([keep])
    expect(remove.mock.calls.flat(2)).not.toContain('shared')
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')).toEqual([b])
  } finally { remove.mockRestore() }
})

it.each([true, false])('历史角色删除后首页和重载均不可恢复，当前键有副本 %s', async (current) => {
  const { a, b, id, keep } = await seed()
  const other = { ...b, extension: '保留原始数据' }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(current ? [a, other] : [other]))
  localStorage.setItem(v9, JSON.stringify([{ ...a, schemaVersion: 9 }, { unknown: 1 }]))
  localStorage.setItem(v8, JSON.stringify([{ ...a, schemaVersion: 8 }]))
  SessionStateStorageService.save(state(id))
  SessionStateStorageService.save(state(keep))
  const store = useCharacterDraftsStore()
  expect(store.deleteDraft(id)).toBe(true)
  await nextTick()
  expect(loadDraftSummaries().map(d => d.id)).toEqual([keep])
  setActivePinia(createPinia())
  expect(useCharacterDraftsStore().drafts.map(d => d.id)).toEqual([keep])
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')).toEqual([other])
  expect(JSON.parse(localStorage.getItem(v9) ?? '[]')).toEqual([{ unknown: 1 }])
  expect(SessionStateStorageService.loadAll()).toEqual([state(keep)])
})

it('写入失败时保留角色、历史副本和选择', async () => {
  const { a, id } = await seed()
  const history = JSON.stringify([{ ...a, schemaVersion: 9 }])
  localStorage.setItem(v9, history)
  const store = useCharacterDraftsStore()
  store.activateDraft(id)
  const write = localStorage.setItem.bind(localStorage)
  const spy = vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
    if (key === STORAGE_KEY) throw new Error('quota')
    write(key, value)
  })
  try {
    expect(store.deleteDraft(id)).toBe(false)
    expect(store.activeDraft?.id).toBe(id)
    expect(localStorage.getItem(v9)).toBe(history)
  } finally { spy.mockRestore() }
})

it('同一轮修改其他角色再删除，刷新后保留修改', async () => {
  const { id, keep } = await seed()
  const store = useCharacterDraftsStore()
  store.updateDraftById(keep, { name: '保留修改' })
  expect(store.deleteDraft(id)).toBe(true)
  await nextTick()
  setActivePinia(createPinia())
  expect(useCharacterDraftsStore().drafts).toMatchObject([{ id: keep, name: '保留修改' }])
})

it('清理旧副本独有的媒体，同时保护其他角色历史副本引用的图片', async () => {
  const { a, b, id } = await seed()
  const old = (mediaId: string) => ({ ...avatar, mediaId })
  localStorage.setItem(v9, JSON.stringify([
    { ...a, schemaVersion: 9, media: { avatar: old('own'), portrait: old('retained') } },
    { ...b, schemaVersion: 9, media: { avatar: old('retained') } },
  ]))
  const remove = vi.spyOn(CharacterMediaStorageService, 'removeMany').mockResolvedValue(undefined)
  try {
    expect(useCharacterDraftsStore().deleteDraft(id)).toBe(true)
    expect(remove.mock.calls).toEqual([[['own']]])
  } finally { remove.mockRestore() }
})
