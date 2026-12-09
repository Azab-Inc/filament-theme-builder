import type { ComputedRef, Ref } from 'vue'

export type PreviewViewportPreset = 'desktop' | 'tablet' | 'mobile'
export type PreviewViewportSizeMode = 'fill' | PreviewViewportPreset | 'custom'
export type PreviewComparisonMode = 'single' | 'compare'

export type PreviewViewportState = {
  mode: PreviewViewportSizeMode
  width: number
  split: number
  comparison: PreviewComparisonMode
}

export type PreviewViewportController = {
  mode: Ref<PreviewViewportSizeMode>
  width: Ref<number>
  split: Ref<number>
  comparison: Ref<PreviewComparisonMode>
  currentWidth: ComputedRef<number>
  stageWidth: Ref<number>
  draggingWidth: Ref<boolean>
  draggingSplit: Ref<boolean>
  measure: () => void
  setFill: () => void
  setPreset: (preset: PreviewViewportPreset) => void
  setCustomWidth: (width: number) => void
  resizeWidth: (delta: number) => void
  setSplit: (split: number) => void
  resizeSplit: (delta: number) => void
  setComparison: (mode: PreviewComparisonMode) => void
  startWidthDrag: (event: PointerEvent) => void
  startSplitDrag: (event: PointerEvent) => void
  onWidthKeydown: (event: KeyboardEvent) => void
  onSplitKeydown: (event: KeyboardEvent) => void
}

export type PreviewViewportProps = {
  iframeSrc: string
  stockIframeSrc: string
  setIframe: (element: HTMLIFrameElement | null) => void
  onPreviewLoad: () => void
  onPreviewError: () => void
}
