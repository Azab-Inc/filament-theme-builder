<script setup lang="ts">
import type { ThemeMutationResult } from '@/models/theme-mutation-result.model'

defineProps<{ result: ThemeMutationResult }>()
</script>

<template>
  <div v-if="result.skipped.length || result.applied.length" class="theme-mutation-status" role="status" aria-live="polite" data-theme-mutation-status>
    <span v-if="result.applied.length">Applied: {{ result.applied.join(', ') }}.</span>
    <span v-if="result.skipped.length">Skipped: {{ result.skipped.map((entry) => `${entry.identity} (${entry.reason})`).join(', ') }}.</span>
    <span v-if="!result.ok">Operation blocked; no fully-locked change was committed.</span>
  </div>
</template>
