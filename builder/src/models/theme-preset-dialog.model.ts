import type { ComputedRef, Ref } from 'vue'
import type { ThemePreset } from '@/models/theme-preset.model'

export type ThemePresetDialogController = {
  presets: ReadonlyArray<ThemePreset>
  pendingPreset: Ref<ThemePreset | null>
  error: Ref<string>
  warningName: ComputedRef<string>
  open: () => Promise<void>
  choosePreset: (preset: ThemePreset, event: MouseEvent) => void
  cancelWarning: () => void
  confirmWarning: () => void
  requestClose: () => void
  resetOnClose: () => void
  handleEscape: () => void
  pointerDown: (event: PointerEvent) => void
  pointerUp: (event: PointerEvent) => void
}
