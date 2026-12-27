<script setup lang="ts">
import { computed, type ComputedRef } from 'vue'
import type { AnalyticsConsent } from '@/models/analytics-consent.model'

const props: { open: boolean; consent: AnalyticsConsent | null } = defineProps<{
  open: boolean
  consent: AnalyticsConsent | null
}>()

defineEmits<{
  accept: []
  decline: []
  close: []
}>()

const statusText: ComputedRef<string> = computed((): string => {
  if (props.consent === 'granted') {
    return 'Analytics is on. Theme editor content and custom CSS stay masked. You can stop analytics by turning it off below. This closes the isolated analytics frame.'
  }
  if (props.consent === 'denied') {
    return 'Analytics is off. You previously declined analytics; you can accept it again below. Theme editor content and custom CSS stay masked.'
  }
  return 'Analytics is off. Choose whether optional Microsoft Clarity analytics may load. Theme editor content and custom CSS stay masked, and analytics does not identify you.'
})

const declineLabel: ComputedRef<string> = computed((): string =>
  props.consent === 'granted' ? 'Turn off analytics' : 'Decline analytics',
)
</script>

<template>
  <dialog
    v-if="open"
    open
    role="dialog"
    aria-modal="true"
    aria-label="Privacy settings"
    class="fixed inset-0 z-50 m-auto h-fit w-[min(32rem,calc(100%-2rem))] rounded-lg border border-slate-300 bg-white p-6 text-slate-900 shadow-xl"
    data-analytics-privacy-settings
    @cancel.prevent="$emit('close')"
  >
    <h2>Privacy settings</h2>
    <p role="status">{{ statusText }}</p>
    <div class="flex items-center gap-2">
      <button
        v-if="consent !== 'granted'"
        type="button"
        class="toolbar-primary-action"
        data-analytics-accept
        @click="$emit('accept')"
      >
        Accept analytics
      </button>
      <button type="button" data-analytics-decline @click="$emit('decline')">{{ declineLabel }}</button>
      <button type="button" data-analytics-close aria-label="Close privacy settings" @click="$emit('close')">
        Close
      </button>
    </div>
    <p class="mt-3 text-xs text-slate-600">
      Analytics uses Microsoft Clarity only. It never links to an account or demo login, and the
      theme/custom CSS editor, preview, and generated export output are masked.
    </p>
  </dialog>
</template>
