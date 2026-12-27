<script setup lang="ts">
defineProps<{ visible: boolean }>()

defineEmits<{
  accept: []
  decline: []
}>()
</script>

<template>
  <section
    v-if="visible"
    class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900"
    role="region"
    aria-label="Analytics consent"
    data-analytics-consent
  >
    <p class="m-0 max-w-4xl">
      Optional analytics: we use Microsoft Clarity to understand how Filament Theme Builder is used.
      Analytics is off unless you accept it. We send only fixed usage events for opening the builder,
      opening export guidance and toggling Inspector. The editor and preview are isolated and masked.
      We do not identify you or connect analytics to an account.
      <a
        class="underline"
        href="https://learn.microsoft.com/en-us/clarity/faq"
        target="_blank"
        rel="noreferrer"
      >About Microsoft Clarity</a>
    </p>
    <div class="flex items-center gap-2">
      <button type="button" class="toolbar-primary-action" data-analytics-accept @click="$emit('accept')">
        Accept analytics
      </button>
      <button type="button" data-analytics-decline @click="$emit('decline')">
        Decline analytics
      </button>
    </div>
  </section>
</template>
