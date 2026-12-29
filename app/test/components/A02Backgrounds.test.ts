import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { deriveCharacter } from '@/rules/derive'
import { buildTimeline } from '@/rules/timeline'
import { validateDraft } from '@/rules/validate'
import { useSessionAssistantStore } from '@/stores/session-assistant'
import CharacterSheetStep from '@/views/character-builder/components/CharacterSheetStep.vue'
import OriginStep from '@/views/character-builder/components/OriginStep.vue'
import SessionPanel from '@/views/session-assistant/components/SessionPanel.vue'
import { draft2024, selection } from '../fixtures/draft-2024'

describe('A02 2014 背景联动', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })
  it('噩梦缠身切换考古学家后不残留技能选项或限定语言，显示两种工具', async () => {
    const wrapper = mount(OriginStep, { props: {
      languages: [], backgroundId: 'background-2014-haunted-one', enabledSourceIds: ['vrgtr-2021-index', 'toa-2017-index'],
    } })
    const open = (id: string) => wrapper.get('[data-task-id="' + id + '"]').trigger('click')
    await open('background-skills')
    const options = wrapper.findAll('.origin-step__choices button')
    expect(options).toHaveLength(4)
    await options[0]?.trigger('click')
    expect(wrapper.emitted('backgroundSkills')?.[0]).toEqual([['skill-arcana']])
    await open('background-languages')
    expect(wrapper.text()).toContain('深渊语')
    await wrapper.setProps({ backgroundId: 'background-2014-archaeologist' })
    expect(wrapper.find('[data-task-id="background-skills"]').exists()).toBe(false)
    await open('background-languages')
    expect(wrapper.text()).not.toContain('至少一门选自')
    await open('background-tools')
    const tools = wrapper.findAll('.origin-step__choices button')
    expect(tools).toHaveLength(2)
    await tools[1]?.trigger('click')
    expect(wrapper.emitted('backgroundTools')?.[0]).toEqual([['navigators-tools']])
    wrapper.unmount()
  })
  it('角色卡和跑团能力页一致展示调查员特性及工具，并检测职业技能冲突', async () => {
    const draft = draft2024({
      ruleset: '5e-2014', classId: 'class-2014-rogue', backgroundId: 'background-2014-investigator',
      enabledSourceIds: ['vrgtr-2021-index'], backgroundToolIds: ['tool-disguise-kit', 'tool-thieves-tools'],
      backgroundSkillIds: ['skill-investigation', 'skill-perception'],
    })
    const cp = buildTimeline('class-2014-rogue', draft.targetLevel, draft).find(c => c.kind === 'skills')
    if (!cp) throw new Error('缺少游荡者技能检查点')
    const issues = validateDraft({ ...draft, selections: [selection(cp.id, ['skill-investigation'])] })
    expect(issues.some(i => i.id === 'duplicate-skill-proficiency')).toBe(true)
    const card = mount(CharacterSheetStep, { props: { draft, derived: deriveCharacter(draft) } })
    await card.get('[role="tab"]:nth-child(3)').trigger('click')
    useSessionAssistantStore().setActiveTab('features')
    const session = mount(SessionPanel, { props: { draft } })
    for (const wrapper of [card, session]) {
      expect(wrapper.text()).toContain('背景特性 · 调查员')
      expect(wrapper.text()).toContain('官方调查')
      expect(wrapper.text()).toContain('背景工具熟练')
      expect(wrapper.text()).toContain('盗贼工具')
      wrapper.unmount()
    }
  })
})
