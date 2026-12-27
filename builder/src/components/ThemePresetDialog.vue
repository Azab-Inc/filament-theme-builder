<script setup lang="ts">
import { ref, type Ref } from 'vue'
import ThemePresetOptionList from '@/components/ThemePresetOptionList.vue'
import ThemePresetWarning from '@/components/ThemePresetWarning.vue'
import { useThemePresetDialog } from '@/composables/use-theme-preset-dialog'
import type { ThemePresetDialogController } from '@/models/theme-preset-dialog.model'

const emit: ReturnType<typeof defineEmits> = defineEmits<{ close: [] }>()
const dialog: Ref<HTMLDialogElement | null> = ref<HTMLDialogElement | null>(null)
const warning: Ref<{ focusCancel: () => void } | null> = ref<{ focusCancel: () => void } | null>(
  null,
)
const {
  presets,
  pendingPreset,
  error,
  warningName,
  open,
  choosePreset,
  cancelWarning,
  confirmWarning,
  requestClose,
  resetOnClose,
  handleEscape,
  pointerDown,
  pointerUp,
}: ThemePresetDialogController = useThemePresetDialog(dialog, warning, (): void => emit('close'))

defineExpose({ open })
</script>

<template>
  <Teleport to="body">
    <dialog
      ref="dialog"
      class="theme-preset-dialog"
      data-toolbar-menu-modal
      data-clarity-mask="true"
      aria-labelledby="theme-preset-dialog-title"
      @cancel.prevent
      @close="resetOnClose"
      @keydown.esc.prevent.stop="handleEscape"
      @pointerdown="pointerDown"
      @pointerup="pointerUp"
    >
      <div :inert="Boolean(pendingPreset)" data-theme-preset-content>
        <h2 id="theme-preset-dialog-title">Theme presets</h2>
        <p>
          Replace this theme with a starter look. Active locks and undo history are preserved; undo
          is available after applying.
        </p>
        <p v-if="error" role="alert" tabindex="-1" class="theme-preset-dialog__error">
          {{ error }}
        </p>
        <ThemePresetOptionList
          :presets="presets"
          :disabled="Boolean(pendingPreset)"
          @choose="choosePreset"
        />
        <button
          type="button"
          class="theme-preset-dialog__action"
          aria-label="Close theme presets"
          :disabled="Boolean(pendingPreset)"
          @click="requestClose"
        >
          Close
        </button>
      </div>
      <ThemePresetWarning
        v-if="pendingPreset"
        ref="warning"
        :name="warningName"
        @cancel="cancelWarning"
        @confirm="confirmWarning"
      />
    </dialog>
  </Teleport>
</template>
