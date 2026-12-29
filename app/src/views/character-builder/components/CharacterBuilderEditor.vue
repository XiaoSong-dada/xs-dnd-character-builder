<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import UiModal from '@/components/ui/UiModal.vue'
import CharacterPackageImportDialog from '@/features/custom-content/components/CharacterPackageImportDialog.vue'
import UiNotice from '@/components/ui/UiNotice.vue'
import CharacterDrawer from '@/features/quick-build/components/CharacterDrawer.vue'
import QuickBuildShell from '@/features/quick-build/components/QuickBuildShell.vue'
import StepHeader from '@/features/quick-build/components/StepHeader.vue'
import StickyActionBar from '@/components/ui/StickyActionBar.vue'
import AbilitiesStep from '@/views/character-builder/components/AbilitiesStep.vue'
import CharacterSheetStep from '@/views/character-builder/components/CharacterSheetStep.vue'
import ClassStep from '@/views/character-builder/components/ClassStep.vue'
import EquipmentStep from '@/views/character-builder/components/EquipmentStep.vue'
import IdentityStep from '@/views/character-builder/components/IdentityStep.vue'
import LevelAdjustModal from '@/views/character-builder/components/LevelAdjustModal.vue'
import LineageTransformationModal from '@/views/character-builder/components/LineageTransformationModal.vue'
import OriginStep from '@/views/character-builder/components/OriginStep.vue'
import SourcesStep from '@/views/character-builder/components/SourcesStep.vue'
import SetupStep from '@/views/character-builder/components/SetupStep.vue'
import SpellcastingStep from '@/views/character-builder/components/SpellcastingStep.vue'
import StartPanel from '@/views/character-builder/components/StartPanel.vue'
import TimelineStep from '@/views/character-builder/components/TimelineStep.vue'
import ValidationStep from '@/views/character-builder/components/ValidationStep.vue'
import { useCharacterBuilderPage } from '@/views/character-builder/hooks/useCharacterBuilderPage'
import type { SelectionTaskFocusHandle } from '@/views/character-builder/selection-task'
import { getClassLevelLabel } from '@/rules/multiclass-session'
import { hasBuildChoices } from '@/rules/draft-progress'
import type { AbilityMethod, CharacterDraft, DraftStep } from '@/types/character'

const {
  drafts,
  lineageTransformation,
  legacyDrafts,
  activeDraft,
  derived,
  selectedClassId,
  raceAbilityBonuses,
  raceFlexibleCount,
  raceFlexibleGroups,
  raceFlexibleAlternatives,
  excludedRaceAbilityChoices,
  derivedSummary,
  validationIssues,
  completion,
  deleteError,
  importError,
  importNotice,
  missingExportContent,
  packageContent,
  packageImport,
  openWorkshopFromExport,
  exportingFormat,
  exportNotice,
  pendingChange,
  step,
  stepMeta,
  stepNumber,
  canContinue,
  originBlockers,
  createDraft,
  defaultRuleset,
  rulesetFallbackNotice,
  rulesetRebuild,
  updateRuleset,
  confirmRulesetRebuild,
  cancelRulesetRebuild,
  openDraft,
  returnToStart,
  deleteDraft,
  importDraft,
  importPackage,
  nextStep,
  previousStep,
  setStep,
  updateSetup,
  applyClassAllocation,
  applyAllocationFromSetup: applyAllocationFromSetupAction,
  applyTotalLevel: applyTotalLevelAction,
  updateSources,
  openWorkshop,
  owlbearEmbed,
  enterSession,
  workshopReturnNotice,
  preparedFile,
  downloadInNewTab,
  selectClass,
  selectRace,
  selectSubrace,
  selectBackground,
  selectBackgroundVariant,
  saveTimelineSelection,
  updateEquipment,
  updateInventory,
  updateInfusions,
  updateAdventureGold,
  updateSpells,
  restoreInactiveSpell,
  deleteInactiveSpell,
  updateManualEdits,
  updateIdentity,
  updateAbilities,
  destinyCount,
  destinyRolls,
  destinyError,
  updateDestinyCount,
  rerollDestiny,
  updateRaceAbilityChoices,
  updateRaceAbilityBonusOption,
  exportDraft,
  exportPackage,
  exportPdf,
  exportXlsx,
  exportLegacyDraft,
  confirmPendingChange,
  cancelPendingChange,
  stagedAllocationDraft,
  stagedLevelAdjust,
  adjustStagedLevel,
  levelAdjustNotice,
  dismissLevelAdjustNotice,
  startReedit,
  updateDraft,
} = useCharacterBuilderPage()

/** 等级调整弹窗：仅由角色卡页发起，目标始终为当前活动草稿。 */
const classLabels = computed(() => Object.fromEntries(drafts.value.map((draft) => [draft.id, getClassLevelLabel(draft)])))
defineExpose({ createDraft, openDraft, deleteDraft, importDraft, importPackage, exportLegacyDraft })

const levelModalOpen = ref(false)

/** 当前步骤的聚焦句柄（第 4／8 步暴露）：吸底栏「去完成」经此切到首个未完成任务（R3-6）。 */
const activeStepRef = ref<SelectionTaskFocusHandle | null>(null)
/** 两步共用同一出口；`v-else-if` 保证同一时刻只挂载一个步骤组件。 */
const helperFocusAvailable = computed(() => step.value === 'origin' || step.value === 'spells')

function focusIncompleteTask(): void {
  activeStepRef.value?.focusFirstIncomplete()
}

/** 已有构筑选择的草稿锁定版本卡片：不原地转换（B00-04；另建流程归 B09-03）。 */
const rulesetLocked = computed(() => activeDraft.value ? hasBuildChoices(activeDraft.value) : false)

function openLevelModal(): void {
  levelModalOpen.value = true
}

function closeLevelModal(): void {
  levelModalOpen.value = false
}

/**
 * 步骤一旦离开角色卡就关闭「调整等级」弹窗。
 *
 * 该弹窗只在角色卡步骤发起，但它的遮罩是 `position: fixed; inset: 0`——如果跳转到目标步骤
 * （自动跳转或点击引导条）后弹窗仍然挂载，遮罩会盖住目标步骤，用户点击法术／检查点会**被遮罩吃掉**
 * （表现为「进入了步骤但点不动」，且第一次点击只是把弹窗关掉）。
 */
watch(step, (next) => {
  if (next !== 'sheet') levelModalOpen.value = false
})

/**
 * 角色卡弹窗提交分配（MC-E03；需求 §3，决策 D37／Q2）：与第 1／3 步共用同一份分配数据，
 * 交给 `class-allocation` 待定流程；**不再关闭「调整等级」弹窗**——确认弹窗由层级机制保证在最上层，
 * 确认后弹窗内直接显示新等级，便于连续调整。
 */
function applyAllocationFromSheet(nextDraft: CharacterDraft): void {
  applyClassAllocation(nextDraft)
}

function goToLevelAdjustStep(): void {
  const notice = levelAdjustNotice.value
  if (!notice?.step) return
  dismissLevelAdjustNotice()
  setStep(notice.step)
}

function updateLevel(value: number): void {
  if (activeDraft.value) updateSetup(value, activeDraft.value.abilityMethod)
}

/** 第 1 步的分配控件提交（决策 D6）：与第 3 步共用同一份分配数据。 */
function applyAllocationFromSetup(nextDraft: CharacterDraft): void {
  if (!activeDraft.value) return
  applyAllocationFromSetupAction(nextDraft, activeDraft.value.abilityMethod)
}

/** 第 1 步的总等级滑杆提交（需求 §3.4）：未选职业时只改目标等级。 */
function applyTotalLevelFromSetup(nextDraft: CharacterDraft): void {
  if (!activeDraft.value) return
  applyTotalLevelAction(nextDraft, activeDraft.value.abilityMethod)
}

function updateMethod(value: AbilityMethod): void {
  if (activeDraft.value) updateSetup(activeDraft.value.targetLevel, value)
}
</script>

<template>
  <UiNotice v-if="workshopReturnNotice && !activeDraft" tone="warning" title="无法恢复草稿">{{ workshopReturnNotice }}</UiNotice>
  <UiNotice v-if="importError && !activeDraft" tone="error" title="导入失败">{{ importError }}</UiNotice>
  <UiNotice v-if="deleteError" tone="error" title="删除角色失败">{{ deleteError }}</UiNotice>
  <StartPanel
    v-if="!activeDraft"
    :drafts="drafts"
    :class-labels="classLabels"
    :legacy-drafts="legacyDrafts"
    :default-ruleset="defaultRuleset"
    @create="createDraft"
    @open="openDraft"
    @delete="deleteDraft"
    @import="importDraft"
    @import-package="importPackage"
    @export-legacy="exportLegacyDraft"
  />
  <QuickBuildShell v-else :has-drawer="step !== 'sheet'" :has-actions="step !== 'sheet'">
    <template #header>
      <StepHeader
        :eyebrow="stepMeta.eyebrow"
        :title="stepMeta.title"
        :current="stepNumber"
        :total="11"
        back-label="返回车卡首页"
        auto-save-label="进度已自动保存"
        @back="returnToStart"
      />
    </template>

    <UiNotice v-if="importError" tone="error" title="导入失败">{{ importError }}</UiNotice>
    <UiNotice v-if="importNotice" tone="warning" title="缺少自定义内容">{{ importNotice }}</UiNotice>
    <div
      v-if="levelAdjustNotice"
      class="builder-level-notice"
      :class="{ 'builder-level-notice--static': !levelAdjustNotice.step }"
      @click="goToLevelAdjustStep"
    >
      <UiNotice :tone="levelAdjustNotice.tone" :title="levelAdjustNotice.message">{{ levelAdjustNotice.step ? '点击前往对应步骤处理。' : '' }}</UiNotice>
    </div>
    <SetupStep
      v-if="step === 'setup'"
      :draft="activeDraft"
      :ability-method="activeDraft.abilityMethod"
      :ruleset="activeDraft.ruleset"
      :ruleset-locked="rulesetLocked"
      :ruleset-fallback="rulesetFallbackNotice"
      @level="updateLevel"
      @method="updateMethod"
      @allocation="applyAllocationFromSetup"
      @total-level="applyTotalLevelFromSetup"
      @ruleset="updateRuleset"
    />
    <SourcesStep v-else-if="step === 'sources'" :selected="activeDraft.enabledSourceIds" :ruleset="activeDraft.ruleset" @change="updateSources" @open-workshop="openWorkshop" />
    <ClassStep
      v-else-if="step === 'class'"
      :draft="activeDraft"
      :selected="selectedClassId"
      :enabled-source-ids="activeDraft.enabledSourceIds"
      :ruleset="activeDraft.ruleset"
      @select="selectClass"
      @allocation="applyClassAllocation"
      @total-level="(next) => applyTotalLevelAction(next)"
    />
    <OriginStep
      v-else-if="step === 'origin'"
      ref="activeStepRef"
      :blockers="originBlockers"
      :ruleset="activeDraft.ruleset"
      :class-id="activeDraft.classId"
      :subclass-id="activeDraft.subclassId"
      :target-level="activeDraft.targetLevel"
      :multiclass="activeDraft.multiclass"
      :race-id="activeDraft.raceId"
      :subrace-id="activeDraft.subraceId"
      :background-id="activeDraft.backgroundId"
      :background-variant-id="activeDraft.backgroundVariantId"
      :enabled-source-ids="activeDraft.enabledSourceIds"
      :languages="activeDraft.languages"
      :race-skill-choices="activeDraft.raceSkillChoices ?? []"
      :lineage-history="activeDraft.lineageHistory"
      :race-tool-choice="activeDraft.raceToolChoice"
      :race-tool-choices="activeDraft.raceToolChoices"
      :background-tool-ids="activeDraft.backgroundToolIds"
      :background-skill-ids="activeDraft.backgroundSkillIds"
      :size-choice="activeDraft.speciesSizeChoice"
      :background-abilities="activeDraft.backgroundAbilityAllocation ?? {}"
      :selections="activeDraft.selections"
      @race="selectRace"
      @subrace="selectSubrace"
      @background="selectBackground"
      @variant="selectBackgroundVariant"
      @languages="updateDraft({ languages: $event })"
      @race-skills="updateDraft({ raceSkillChoices: $event })"
      @race-tool="updateDraft({ raceToolChoice: $event })"
      @race-tools="updateDraft({ raceToolChoices: $event, raceToolChoice: undefined })"
      @background-tools="updateDraft({ backgroundToolIds: $event })"
      @background-skills="updateDraft({ backgroundSkillIds: $event })"
      @size="updateDraft({ speciesSizeChoice: $event })"
      @background-abilities="updateDraft({ backgroundAbilityAllocation: $event })"
      @background-feat="saveTimelineSelection"
    />
    <AbilitiesStep
      v-else-if="step === 'abilities'"
      :ruleset="activeDraft.ruleset"
      :scores="activeDraft.baseAbilities"
      :method="activeDraft.abilityMethod"
      :bonuses="raceAbilityBonuses"
      :flexible-count="raceFlexibleCount"
      :flexible-choices="activeDraft.raceAbilityChoices"
      :flexible-groups="raceFlexibleGroups"
      :flexible-alternatives="raceFlexibleAlternatives"
      :flexible-option-id="activeDraft.raceAbilityBonusOptionId"
      :excluded-choices="excludedRaceAbilityChoices"
      :destiny-count="destinyCount"
      :destiny-rolls="destinyRolls"
      :destiny-error="destinyError"
      @change="updateAbilities"
      @choices="updateRaceAbilityChoices"
      @option="updateRaceAbilityBonusOption"
      @destiny-count="updateDestinyCount"
      @destiny-reroll="rerollDestiny"
    />
    <TimelineStep
      v-else-if="step === 'timeline' && activeDraft.classId"
      :class-id="activeDraft.classId"
      :target-level="activeDraft.targetLevel"
      :subrace-id="activeDraft.subraceId"
      :background-skill-ids="activeDraft.backgroundSkillIds"
      :selections="activeDraft.selections"
      :draft="activeDraft"
      @select="saveTimelineSelection"
    />
    <EquipmentStep
      v-else-if="step === 'equipment'"
      :draft="activeDraft"
      @change="updateEquipment"
      @infusions="updateInfusions"
    />
    <SpellcastingStep
      v-else-if="step === 'spells'"
      ref="activeStepRef"
      :draft="activeDraft"
      @change="updateSpells"
      @restore-inactive="restoreInactiveSpell"
      @delete-inactive="deleteInactiveSpell"
    />
    <IdentityStep v-else-if="step === 'identity'" :draft="activeDraft" :name="activeDraft.name" :alignment="activeDraft.alignment" :notes="activeDraft.notes" @change="updateIdentity" @change-media="updateDraft({ media: $event })" />
    <ValidationStep v-else-if="step === 'validation'" :issues="validationIssues" :ruleset="activeDraft.ruleset" @go="setStep($event as DraftStep)" />
    <CharacterSheetStep
      v-else-if="step === 'sheet' && derived"
      :draft="activeDraft"
      :derived="derived"
      :embedded="owlbearEmbed"
      :prepared-file-name="preparedFile?.name"
      :exporting-format="exportingFormat"
      :export-notice="exportNotice"
      :missing-export-content="missingExportContent"
      :package-content="packageContent"
      @enter-session="enterSession"
      @download-in-new-tab="downloadInNewTab"
      @export="exportDraft"
      @export-package="exportPackage"
      @export-pdf="exportPdf"
      @export-xlsx="exportXlsx"
      @open-workshop-from-export="openWorkshopFromExport"
      @adjust-level="openLevelModal"
      @transform-lineage="lineageTransformation.start"
      @reedit="startReedit"
      @change-spell-selections="updateSpells"
      @change-inventory="updateInventory"
      @change-adventure-gold="updateAdventureGold"
      @change-manual-edits="updateManualEdits"
      @change-selections="updateDraft({ selections: $event })"
      @change-media="updateDraft({ media: $event })"
    />

    <template v-if="step !== 'sheet' && derivedSummary" #drawer>
      <CharacterDrawer :summary="derivedSummary" :completion="completion" />
    </template>
    <template v-if="step !== 'sheet'" #actions>
      <StickyActionBar
        :secondary-label="step === 'setup' ? '' : '上一步'"
        :primary-label="step === 'validation' ? '生成角色卡' : '继续'"
        :primary-disabled="!canContinue"
        :helper-text="!canContinue && step === 'origin' ? originBlockers[0]?.message : !canContinue && step === 'spells' ? '法术选择尚未完成，请按任务清单补齐。' : ''"
        :helper-action="!canContinue && helperFocusAvailable"
        @helper-action="focusIncompleteTask"
        @secondary="previousStep"
        @primary="nextStep"
      />
    </template>
  </QuickBuildShell>
  <UiModal
    :open="Boolean(pendingChange)"
    :title="pendingChange?.title ?? '确认修改'"
    @close="cancelPendingChange"
  >
    <section v-if="pendingChange?.summary?.length" class="builder-impact">
      <h4>本次变更</h4>
      <ul>
        <li v-for="line in pendingChange.summary" :key="line">{{ line }}</li>
      </ul>
    </section>
    <!-- 弹窗内继续 ±1（需求 §3.1.1，决策 D43）：连续调整共用一个待定变更，确认一次生效 -->
    <section v-if="stagedLevelAdjust" class="builder-impact">
      <h4>继续调整等级</h4>
      <div class="builder-level-stepper">
        <BaseButton
          variant="secondary"
          :disabled="stagedLevelAdjust.level <= stagedLevelAdjust.min"
          aria-label="降一级"
          @click="adjustStagedLevel(-1)"
        >−</BaseButton>
        <b>{{ stagedLevelAdjust.level }}级</b>
        <BaseButton
          variant="secondary"
          :disabled="stagedLevelAdjust.level >= stagedLevelAdjust.max"
          aria-label="升一级"
          @click="adjustStagedLevel(1)"
        >＋</BaseButton>
      </div>
    </section>
    <section v-if="pendingChange?.impact?.added?.length" class="builder-impact">
      <h4>待补全（新增检查点）</h4>
      <ul>
        <li v-for="item in pendingChange.impact.added" :key="item.checkpointId">{{ item.title }}</li>
      </ul>
    </section>
    <section v-if="pendingChange?.impact?.spellUpdates?.length" class="builder-impact">
      <h4>需补全（法术配置）</h4>
      <ul>
        <li v-for="item in pendingChange.impact.spellUpdates" :key="item">{{ item }}</li>
      </ul>
    </section>
    <section v-if="pendingChange?.impact?.invalidatedDetails?.length" class="builder-impact">
      <h4>将失效</h4>
      <p>以下已完成选择会保留原值，但被标记为失效，之后可逐项重新确认：</p>
      <ul>
        <li v-for="item in pendingChange.impact.invalidatedDetails" :key="item.checkpointId">{{ item.title }}</li>
      </ul>
    </section>
    <section v-if="pendingChange?.impact?.reviews?.length" class="builder-impact">
      <h4>需复查</h4>
      <ul>
        <li v-for="review in pendingChange.impact.reviews" :key="review">{{ review }}</li>
      </ul>
    </section>
    <p v-if="pendingChange && !pendingChange.impact">以下已完成选择会保留原值，但被标记为失效，之后可逐项重新确认：</p>
    <ul v-if="pendingChange && !pendingChange.impact">
      <li v-for="checkpointId in pendingChange.affected ?? []" :key="checkpointId">{{ checkpointId }}</li>
    </ul>
    <section v-if="pendingChange?.impact?.preserved?.length" class="builder-impact">
      <h4>保留</h4>
      <ul>
        <li v-for="item in pendingChange.impact.preserved" :key="item">{{ item }}</li>
      </ul>
    </section>
    <section v-if="pendingChange?.explicitAffected.length" class="builder-impact">
      <h4>将协调</h4>
      <ul>
        <li v-for="item in pendingChange.explicitAffected" :key="item">{{ item }}</li>
      </ul>
    </section>
    <template #footer>
      <BaseButton variant="secondary" @click="cancelPendingChange">取消</BaseButton>
      <BaseButton variant="danger" @click="confirmPendingChange">确认调整</BaseButton>
    </template>
  </UiModal>
  <UiModal
    :open="Boolean(rulesetRebuild)"
    title="改用另一版本？"
    @close="cancelRulesetRebuild"
  >
    <p>已有构筑的角色不会原地转换。确认后将另建一张 {{ rulesetRebuild === '5e-2024' ? '2024' : '2014' }} 角色卡：</p>
    <section class="builder-impact">
      <h4>保留</h4>
      <ul>
        <li>原角色卡（{{ activeDraft?.name || '未命名角色' }}）及其全部选择</li>
        <li>复制到新卡的资料：角色名与图片</li>
      </ul>
    </section>
    <section class="builder-impact">
      <h4>新卡从空白开始</h4>
      <ul>
        <li>等级、属性、起源、职业、法术、装备等构筑选择不复制</li>
        <li>版本相关选择不复制，需在对应步骤重新完成</li>
      </ul>
    </section>
    <template #footer>
      <BaseButton variant="secondary" @click="cancelRulesetRebuild">取消</BaseButton>
      <BaseButton @click="confirmRulesetRebuild">另建角色</BaseButton>
    </template>
  </UiModal>
  <LevelAdjustModal
    v-if="levelModalOpen && activeDraft"
    :open="levelModalOpen"
    :draft="stagedAllocationDraft ?? activeDraft"
    @close="closeLevelModal"
    @apply="applyAllocationFromSheet"
    @total-level="(next) => applyTotalLevelAction(next)"
  />
  <LineageTransformationModal :open="lineageTransformation.open.value" :target="lineageTransformation.target.value" :targets="lineageTransformation.targets.value" :retained="lineageTransformation.retained.value" :candidates="lineageTransformation.candidates.value" :preview="lineageTransformation.result.value.preview" :error="lineageTransformation.result.value.error" @close="lineageTransformation.close" @confirm="lineageTransformation.confirm" @target="lineageTransformation.target.value = $event" @toggle="lineageTransformation.toggle" />
  <CharacterPackageImportDialog
    v-bind="packageImport.dialog.value"
    @close="packageImport.close"
    @confirm="packageImport.confirm"
    @choose="packageImport.choose"
  />
</template>

<style scoped lang="scss">
.builder-level-notice {
  cursor: pointer;

  :deep(.ui-notice) {
    border-color: var(--color-primary);
  }

  // 没有目标步骤的引导条不可点击（需求 §4.1，决策 D31）：不显示提示文案、不显示手型光标，
  // 避免出现「写了『点击前往』但点了没反应」。
  &--static {
    cursor: default;

    :deep(.ui-notice) {
      border-color: var(--color-border);

      p:empty {
        display: none;
      }
    }
  }
}

.builder-impact {
  h4 {
    margin: 0 0 0.3rem;
    font-size: 0.82rem;
  }

  p {
    margin: 0 0 0.3rem;
    color: var(--color-text-muted);
    font-size: 0.78rem;
  }

  ul {
    margin: 0 0 0.8rem;
    padding-left: 1.1rem;
    color: var(--color-text-muted);
    font-size: 0.78rem;
    line-height: 1.6;
  }
}

/* 确认弹窗内的等级续调（需求 §3.1.1，决策 D43） */
.builder-level-stepper {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.8rem;

  b {
    min-width: 3rem;
    color: var(--color-primary);
    text-align: center;
    font-size: 1.05rem;
  }
}
</style>
