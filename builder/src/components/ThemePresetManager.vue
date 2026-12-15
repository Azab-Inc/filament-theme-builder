<script setup lang="ts">
import { nextTick, ref, type Ref } from 'vue'
import ThemePresetDialog from '@/components/ThemePresetDialog.vue'

const trigger: Ref<HTMLButtonElement | null> = ref<HTMLButtonElement | null>(null)
const dialog: Ref<{ open: () => Promise<void> } | null> = ref<{ open: () => Promise<void> } | null>(
  null,
)

function openPresets(): void {
  void dialog.value?.open()
}

function restoreFocus(): void {
  trigger.value?.focus()
  void nextTick((): void => trigger.value?.focus())
}
</script>

<template>
  <div data-theme-preset-manager @click.stop>
    <button ref="trigger" type="button" aria-label="Theme presets" @click="openPresets">
      Theme presets
    </button>
    <ThemePresetDialog ref="dialog" @close="restoreFocus" />
  </div>
</template>
