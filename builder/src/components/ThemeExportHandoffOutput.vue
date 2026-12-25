<script setup lang="ts">
withDefaults(defineProps<{
  title: string
  description: string
  output: string
  copyLabel: string
  downloadLabel: string
  testId: string
}>(), {})
const emit: ReturnType<typeof defineEmits> = defineEmits<{ copy: []; download: [] }>()
</script>

<template>
  <section class="theme-export-handoff-dialog__section" :aria-label="title">
    <h3>{{ title }}</h3>
    <p>{{ description }}</p>
    <pre class="theme-export-handoff-dialog__output" :data-export-handoff-output="testId" tabindex="0">{{ output }}</pre>
    <div class="theme-export-handoff-dialog__actions">
      <button type="button" :aria-label="copyLabel" @click="emit('copy')">{{ copyLabel }}</button>
      <button type="button" :aria-label="downloadLabel" @click="emit('download')">{{ downloadLabel }}</button>
    </div>
  </section>
</template>
