<script setup lang="ts">
import { nextTick, ref, type Ref } from 'vue'
import { useThemeStore } from '@/stores/theme'
import { serializeCanonicalTheme } from '@/utils/theme-serialization'
import { createThemeShare, shareUrl } from '@/utils/theme-share'

const emit: ReturnType<typeof defineEmits> = defineEmits<{ close: [] }>()
const dialog: Ref<HTMLDialogElement | null> = ref<HTMLDialogElement | null>(null)
const link: Ref<string> = ref('')
const status: Ref<string> = ref('')
const error: Ref<string> = ref('')
const sharing: Ref<boolean> = ref(false)
let generation: number = 0
const store: ReturnType<typeof useThemeStore> = useThemeStore()

async function open(): Promise<void> {
  const current: number = ++generation
  link.value = ''
  status.value = ''
  error.value = ''
  sharing.value = true
  await nextTick()
  const element: HTMLDialogElement | null = dialog.value
  if (element && !element.open) {
    if (typeof element.showModal === 'function') element.showModal()
    else element.setAttribute('open', '')
  }
  try {
    const theme: Record<string, unknown> = serializeCanonicalTheme(store.theme) as unknown as Record<string, unknown>
    const result: Awaited<ReturnType<typeof createThemeShare>> = await createThemeShare(theme)
    if (current !== generation) return
    if (!result.ok) {
      error.value = result.error === 'invalid_theme'
        ? 'This theme could not be shared because it is invalid.'
        : 'This theme could not be shared. Try again.'
      return
    }
    link.value = shareUrl(window.location.origin, result.value.publicId)
    status.value = 'Share link ready. It expires in 5 days.'
  } catch {
    if (current === generation) error.value = 'This theme could not be shared. Try again.'
  } finally {
    if (current === generation) sharing.value = false
  }
}

async function copyLink(): Promise<void> {
  if (!link.value) return
  try {
    await navigator.clipboard.writeText(link.value)
    status.value = 'Share link copied to clipboard.'
  } catch {
    status.value = 'Copy failed. Select and copy the share link manually.'
  }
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
  generation += 1
  sharing.value = false
  emit('close')
}

defineExpose({ open })
</script>

<template>
  <Teleport to="body">
    <dialog
      data-clarity-mask="true"
      ref="dialog"
      class="theme-share-dialog"
      data-toolbar-menu-modal
      aria-labelledby="theme-share-dialog-title"
      @cancel.prevent="close"
      @close="resetOnClose"
    >
      <h2 id="theme-share-dialog-title">Share theme</h2>
      <p>
        Anyone with this link can preview this theme. Opening the link does not replace a local
        theme until the preview is confirmed. The link expires in 5 days.
      </p>
      <p v-if="sharing" role="status" aria-live="polite">Creating share link…</p>
      <p v-if="error" role="alert" tabindex="-1">{{ error }}</p>
      <template v-if="link">
        <label>
          Share link
          <input :value="link" aria-label="Share link" readonly />
        </label>
        <button type="button" aria-label="Copy share link" @click="copyLink">Copy link</button>
      </template>
      <p v-if="status" role="status" aria-live="polite" aria-label="Share status">{{ status }}</p>
      <button type="button" aria-label="Close share theme" @click="close">Close</button>
    </dialog>
  </Teleport>
</template>
