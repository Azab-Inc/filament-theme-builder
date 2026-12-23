<script setup lang="ts">
import type { Ref } from 'vue'
import type { ThemeExportOptions } from '@/models/theme-export-options.model'

const syntax: Ref<ThemeExportOptions['syntax']> = defineModel<ThemeExportOptions['syntax']>('syntax', { required: true })
const strategy: Ref<ThemeExportOptions['strategy']> = defineModel<ThemeExportOptions['strategy']>('strategy', { required: true })
</script>

<template>
  <div class="flex flex-col gap-2">
    <label class="flex flex-col gap-1 text-xs">Export syntax
      <select v-model="syntax" aria-label="Export syntax" class="w-full">
        <option value="vanilla">Vanilla CSS</option>
        <option value="tailwind">Tailwind @apply</option>
      </select>
    </label>
    <label class="flex flex-col gap-1 text-xs">Export strategy
      <select v-model="strategy" aria-label="Export strategy" class="w-full">
        <option value="minimal">Minimal</option>
        <option value="fully-explicit">Fully Explicit</option>
      </select>
    </label>
    <p class="max-w-xs text-xs">Minimal exports selected overrides. Fully Explicit writes resolved inheritance for selected controls; unconfigured native styles stay with Filament.</p>
    <p v-if="syntax === 'tailwind'" class="max-w-xs text-xs">Compile this source with Tailwind CSS 4 after importing your Filament theme.</p>
  </div>
</template>
