<script setup lang="ts">
import { computed, nextTick, ref, type ComputedRef, type Ref } from 'vue'

import ThemeExportOptionsControls from '@/components/ThemeExportOptionsControls.vue'
import ThemeExportHandoffOutput from '@/components/ThemeExportHandoffOutput.vue'
import { useThemeHandoffExport } from '@/composables/use-theme-handoff-export'
import type { ThemeExportOptions } from '@/models/theme-export-options.model'
import type { ThemeExportProviderMode } from '@/models/theme-export-provider-mode.model'

const props: { syntax: ThemeExportOptions['syntax']; strategy: ThemeExportOptions['strategy'] } = withDefaults(defineProps<{
  syntax: ThemeExportOptions['syntax']
  strategy: ThemeExportOptions['strategy']
}>(), { syntax: 'vanilla', strategy: 'minimal' })
const emit: ReturnType<typeof defineEmits> = defineEmits<{
  'update:syntax': [syntax: ThemeExportOptions['syntax']]
  'update:strategy': [strategy: ThemeExportOptions['strategy']]
  close: []
}>()
const dialog: Ref<HTMLDialogElement | null> = ref<HTMLDialogElement | null>(null)
const syntax: Ref<ThemeExportOptions['syntax']> = computed({
  get: (): ThemeExportOptions['syntax'] => props.syntax,
  set: (value: ThemeExportOptions['syntax']): void => emit('update:syntax', value),
})
const strategy: Ref<ThemeExportOptions['strategy']> = computed({
  get: (): ThemeExportOptions['strategy'] => props.strategy,
  set: (value: ThemeExportOptions['strategy']): void => emit('update:strategy', value),
})
const handoff: ReturnType<typeof useThemeHandoffExport> = useThemeHandoffExport(syntax, strategy)
const mode: Ref<ThemeExportProviderMode> = handoff.mode
const status: Ref<string> = handoff.status
const providerOutput: ComputedRef<string> = handoff.providerOutput
const guidance: ComputedRef<string> = handoff.guidance
const copyProvider: () => Promise<void> = handoff.copyProvider
const downloadProvider: () => void = handoff.downloadProvider
const copyGuidance: () => Promise<void> = handoff.copyGuidance
const downloadGuidance: () => void = handoff.downloadGuidance
const providerDescription: ComputedRef<string> = computed((): string => mode.value === 'snippet'
  ? 'Copy only these imports and method calls into your existing panel provider. Snippet mode is the safer default for existing projects; omitted options remain inherited.'
  : 'Standalone AdminPanelProvider example. EXAMPLE ONLY — do not overwrite an existing provider; keep your existing routes, middleware, and configuration.')

function open(): void {
  status.value = ''
  const element: HTMLDialogElement | null = dialog.value
  if (element && !element.open) {
    if (typeof element.showModal === 'function') element.showModal()
    else element.setAttribute('open', '')
  }
  void nextTick((): void => dialog.value?.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.focus())
}

function close(): void {
  const element: HTMLDialogElement | null = dialog.value
  if (!element) return
  if (typeof element.close === 'function' && element.open) element.close()
  else {
    element.removeAttribute('open')
    resetOnClose()
  }
}

function resetOnClose(): void {
  status.value = ''
  emit('close')
}

defineExpose({ open })
</script>

<template>
  <Teleport to="body">
    <dialog
      ref="dialog"
      class="theme-export-handoff-dialog"
      data-toolbar-menu-modal
      aria-label="Export handoff"
      data-clarity-mask="true"
      @cancel.prevent="close"
      @close="resetOnClose"
    >
      <h2>Export handoff and installation guidance</h2>
      <p>Snippet mode is the safer default for existing projects. Never overwrite your AdminPanelProvider or other application files; output uses this tab's current draft only.</p>
      <ThemeExportOptionsControls :syntax="syntax" :strategy="strategy" @update:syntax="emit('update:syntax', $event)" @update:strategy="emit('update:strategy', $event)" />
      <fieldset>
        <legend>PanelProvider output</legend>
        <label><input v-model="mode" type="radio" name="provider-mode" value="snippet" /> PanelProvider snippet (recommended for existing applications)</label>
        <label><input v-model="mode" type="radio" name="provider-mode" value="complete-example" /> Complete AdminPanelProvider example (optional)</label>
      </fieldset>
      <ThemeExportHandoffOutput
        :title="mode === 'snippet' ? 'PanelProvider snippet' : 'Complete AdminPanelProvider example'"
        :description="providerDescription"
        :output="providerOutput"
        :copy-label="mode === 'snippet' ? 'Copy PanelProvider snippet' : 'Copy complete AdminPanelProvider example'"
        :download-label="mode === 'snippet' ? 'Download PanelProvider snippet' : 'Download complete AdminPanelProvider example'"
        test-id="provider"
        @copy="copyProvider"
        @download="downloadProvider"
      />
      <ThemeExportHandoffOutput
        title="Installation guidance"
        description="Tailored to the selected CSS options and the runtime features configured in this draft."
        :output="guidance"
        copy-label="Copy installation guidance"
        download-label="Download installation guidance"
        test-id="guidance"
        @copy="copyGuidance"
        @download="downloadGuidance"
      />
      <p v-if="status" role="status" aria-label="Export handoff status" aria-live="polite">{{ status }}</p>
      <button type="button" aria-label="Close export handoff" @click="close">Close</button>
    </dialog>
  </Teleport>
</template>
