import { ref, type Ref } from 'vue'
import type { ThemePreset } from '@/models/theme-preset.model'
import type { ThemePresetDialogController } from '@/models/theme-preset-dialog.model'
import type { ThemePresetDialogElementController } from '@/models/theme-preset-dialog-element.model'
import type { ThemePresetWarningController } from '@/models/theme-preset-warning.model'
import { useThemePresetDialogElement } from '@/composables/use-theme-preset-dialog-element'
import { useThemePresetWarning } from '@/composables/use-theme-preset-warning'
import { useThemeStore } from '@/stores/theme'
import { createThemePresetCatalog } from '@/utils/theme-preset-catalog'

export function useThemePresetDialog(
  dialog: Ref<HTMLDialogElement | null>,
  warning: Ref<{ focusCancel: () => void } | null>,
  onClose: () => void,
): ThemePresetDialogController {
  const store: ReturnType<typeof useThemeStore> = useThemeStore()
  const presets: ReadonlyArray<ThemePreset> = createThemePresetCatalog()
  const warningController: ThemePresetWarningController = useThemePresetWarning(warning)
  const error: Ref<string> = ref('')
  const element: ThemePresetDialogElementController = useThemePresetDialogElement(
    dialog,
    (): boolean => warningController.pendingPreset.value !== null,
    warningController.cancelWarning,
    onClose,
  )

  function choosePreset(preset: ThemePreset, event: MouseEvent): void {
    error.value = ''
    if (store.hasModifiedWork()) {
      warningController.requestWarning(preset, event.currentTarget as HTMLButtonElement)
      return
    }
    applyPreset(preset)
  }

  function applyPreset(preset: ThemePreset): void {
    const result: ReturnType<typeof store.applyThemePreset> = store.applyThemePreset(preset.id)
    warningController.pendingPreset.value = null
    if (!result.ok) {
      error.value = `The ${preset.name} preset could not be applied.`
      element.focusError()
      return
    }
    element.requestClose()
  }

  function confirmWarning(): void {
    const pending: ThemePreset | null = warningController.pendingPreset.value
    if (pending) applyPreset(pending)
  }

  function resetOnClose(): void {
    warningController.resetWarning()
    error.value = ''
    element.resetBackdrop()
    onClose()
  }

  return {
    presets,
    pendingPreset: warningController.pendingPreset,
    error,
    warningName: warningController.warningName,
    open: element.open,
    choosePreset,
    cancelWarning: warningController.cancelWarning,
    confirmWarning,
    requestClose: element.requestClose,
    resetOnClose,
    handleEscape: element.handleEscape,
    pointerDown: element.pointerDown,
    pointerUp: element.pointerUp,
  }
}
