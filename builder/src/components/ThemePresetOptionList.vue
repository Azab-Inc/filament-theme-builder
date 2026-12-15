<script setup lang="ts">
import type { ThemePreset } from '@/models/theme-preset.model'

defineProps<{ presets: ReadonlyArray<ThemePreset>; disabled: boolean }>()
const emit: ReturnType<typeof defineEmits> = defineEmits<{
  choose: [preset: ThemePreset, event: MouseEvent]
}>()
</script>

<template>
  <ul aria-label="Theme presets">
    <li v-for="preset in presets" :key="preset.id">
      <button
        type="button"
        class="theme-preset-dialog__option"
        :aria-label="`Apply ${preset.name} preset`"
        :disabled="disabled"
        @click="emit('choose', preset, $event)"
      >
        <strong>{{ preset.name }}</strong>
        <span>{{ preset.description }}</span>
      </button>
    </li>
  </ul>
</template>
