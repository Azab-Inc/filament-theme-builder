<script setup lang="ts">
import { nextTick, ref, type Ref } from 'vue'
import ThemeShareDialog from '@/components/ThemeShareDialog.vue'

const trigger: Ref<HTMLButtonElement | null> = ref<HTMLButtonElement | null>(null)
const dialog: Ref<{ open: () => Promise<void> } | null> = ref<{ open: () => Promise<void> } | null>(null)

function openShare(): void {
  void dialog.value?.open()
}

function restoreFocus(): void {
  trigger.value?.focus()
  void nextTick((): void => trigger.value?.focus())
}
</script>

<template>
  <div data-theme-share-manager data-clarity-mask="true" @click.stop>
    <button ref="trigger" type="button" aria-label="Share theme" @click="openShare">Share theme</button>
    <ThemeShareDialog ref="dialog" @close="restoreFocus" />
  </div>
</template>
