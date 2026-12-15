import { computed, nextTick, ref, type ComputedRef, type Ref } from 'vue'
import type { ThemePreset } from '@/models/theme-preset.model'
import type { ThemePresetWarningController } from '@/models/theme-preset-warning.model'

export function useThemePresetWarning(
  warning: Ref<{ focusCancel: () => void } | null>,
): ThemePresetWarningController {
  const pendingPreset: Ref<ThemePreset | null> = ref<ThemePreset | null>(null)
  const lastPresetButton: Ref<HTMLButtonElement | null> = ref<HTMLButtonElement | null>(null)
  const warningName: ComputedRef<string> = computed((): string => pendingPreset.value?.name ?? '')

  async function focusWarning(): Promise<void> {
    await nextTick()
    await nextTick()
    warning.value?.focusCancel()
  }

  function requestWarning(preset: ThemePreset, button: HTMLButtonElement): void {
    lastPresetButton.value = button
    pendingPreset.value = preset
    void focusWarning()
  }

  function cancelWarning(): void {
    pendingPreset.value = null
    void nextTick((): void => lastPresetButton.value?.focus())
  }

  function resetWarning(): void {
    pendingPreset.value = null
    lastPresetButton.value = null
  }

  return { pendingPreset, warningName, requestWarning, cancelWarning, resetWarning }
}
