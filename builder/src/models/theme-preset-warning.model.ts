import type { ComputedRef, Ref } from 'vue'
import type { ThemePreset } from '@/models/theme-preset.model'

export type ThemePresetWarningController = {
  pendingPreset: Ref<ThemePreset | null>
  warningName: ComputedRef<string>
  requestWarning: (preset: ThemePreset, button: HTMLButtonElement) => void
  cancelWarning: () => void
  resetWarning: () => void
}
