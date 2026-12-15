import { nextTick, type Ref } from 'vue'
import type { ThemePresetDialogElementController } from '@/models/theme-preset-dialog-element.model'

export function useThemePresetDialogElement(
  dialog: Ref<HTMLDialogElement | null>,
  isWarningOpen: () => boolean,
  cancelWarning: () => void,
  onClose: () => void,
): ThemePresetDialogElementController {
  let backdropPointer: boolean = false

  async function open(): Promise<void> {
    await nextTick()
    const element: HTMLDialogElement | null = dialog.value
    if (!element || element.open) return
    if (typeof element.showModal === 'function') element.showModal()
    else element.setAttribute('open', '')
    await nextTick()
    element.querySelector<HTMLElement>('[aria-label="Apply Default preset"]')?.focus()
  }

  function requestClose(): void {
    const element: HTMLDialogElement | null = dialog.value
    if (!element) return
    if (typeof element.close === 'function' && element.open) element.close()
    else {
      element.removeAttribute('open')
      onClose()
    }
  }

  function handleEscape(): void {
    if (isWarningOpen()) {
      cancelWarning()
      return
    }
    requestClose()
  }

  function pointerDown(event: PointerEvent): void {
    backdropPointer = event.target === event.currentTarget
  }

  function pointerUp(event: PointerEvent): void {
    if (backdropPointer && event.target === event.currentTarget && !isWarningOpen()) {
      requestClose()
    }
    backdropPointer = false
  }

  function resetBackdrop(): void {
    backdropPointer = false
  }

  function focusError(): void {
    void nextTick((): void => {
      dialog.value?.querySelector<HTMLElement>('[role="alert"]')?.focus()
    })
  }

  return { open, requestClose, handleEscape, pointerDown, pointerUp, resetBackdrop, focusError }
}
