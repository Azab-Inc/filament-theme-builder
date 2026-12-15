export type ThemePresetDialogElementController = {
  open: () => Promise<void>
  requestClose: () => void
  handleEscape: () => void
  pointerDown: (event: PointerEvent) => void
  pointerUp: (event: PointerEvent) => void
  resetBackdrop: () => void
  focusError: () => void
}
