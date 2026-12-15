<script setup lang="ts">
import { ref, type Ref } from 'vue'

defineProps<{ name: string }>()
const emit: ReturnType<typeof defineEmits> = defineEmits<{ cancel: []; confirm: [] }>()
const cancelButton: Ref<HTMLButtonElement | null> = ref<HTMLButtonElement | null>(null)

function focusCancel(): void {
  cancelButton.value?.focus()
}

defineExpose({ focusCancel })
</script>

<template>
  <section
    role="alertdialog"
    aria-modal="true"
    aria-labelledby="theme-preset-warning-title"
    aria-describedby="theme-preset-warning-description"
    class="theme-preset-warning"
  >
    <h3 id="theme-preset-warning-title">Replace modified theme?</h3>
    <p id="theme-preset-warning-description">
      Applying the {{ name }} preset will replace the current theme. You can undo this after
      applying.
    </p>
    <div class="theme-preset-warning__actions">
      <button
        ref="cancelButton"
        type="button"
        class="theme-preset-dialog__action"
        aria-label="Cancel preset change"
        @click="emit('cancel')"
      >
        Cancel
      </button>
      <button
        type="button"
        class="theme-preset-dialog__action"
        :aria-label="`Confirm apply ${name} preset`"
        @click="emit('confirm')"
      >
        Apply preset
      </button>
    </div>
  </section>
</template>
