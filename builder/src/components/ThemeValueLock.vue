<script setup lang="ts">
import { toRefs, type ToRefs } from 'vue'
import type { ThemeValueLockProps } from '@/models/theme-value-lock.model'
import { useThemeValueLock } from '@/composables/use-theme-value-lock'

const props: Readonly<ThemeValueLockProps> = defineProps<ThemeValueLockProps>()
const propRefs: ToRefs<Readonly<ThemeValueLockProps>> = toRefs(props)
const lock: ReturnType<typeof useThemeValueLock> = useThemeValueLock(propRefs.path, propRefs.mode, propRefs.identity)
</script>

<template>
  <span class="theme-value-lock" :data-theme-value-lock="lock.identity.value">
    <button
      type="button"
      class="theme-value-lock__button"
      :aria-label="`${lock.locked.value ? 'Unlock' : 'Lock'} ${label}`"
      :aria-pressed="lock.locked.value"
      :aria-busy="lock.pending.value"
      :title="lock.locked.value ? 'Unlock to permit edits and related operations' : 'Lock this value to prevent edits, reset, rename, and deletion bypasses'"
      @click="lock.toggle"
    >{{ lock.locked.value ? '🔒' : '🔓' }}</button>
    <span v-if="lock.pending.value || lock.announcement.value" class="sr-only" role="status" aria-live="polite">{{ lock.pending.value ? `Updating protection for ${label}.` : lock.announcement.value }}</span>
  </span>
</template>
