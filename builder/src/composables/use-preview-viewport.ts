import { computed, onBeforeUnmount, onMounted, ref, watch, type ComputedRef, type Ref } from 'vue'

import type {
  PreviewComparisonMode,
  PreviewViewportController,
  PreviewViewportPreset,
  PreviewViewportSizeMode,
  PreviewViewportState,
} from '@/models/preview-viewport.model'
import {
  PREVIEW_SPLIT_MAXIMUM,
  PREVIEW_SPLIT_MINIMUM,
  PREVIEW_WIDTH_MINIMUM,
  PREVIEW_WIDTH_PRESETS,
  clampPreviewSplit,
  clampPreviewWidth,
  previewWidthForPreset,
  readPreviewViewportState,
  writePreviewViewportState,
} from '@/utils/preview-viewport'

const WIDTH_STEP: number = 20
const WIDTH_LARGE_STEP: number = 100
const SPLIT_STEP: number = 5

export function usePreviewViewport(
  stage: Ref<HTMLElement | null>,
  storage: Storage = window.sessionStorage,
): PreviewViewportController {
  const initial: PreviewViewportState = readPreviewViewportState(storage)
  const mode: Ref<PreviewViewportSizeMode> = ref(initial.mode)
  const width: Ref<number> = ref(initial.width)
  const split: Ref<number> = ref(initial.split)
  const comparison: Ref<PreviewComparisonMode> = ref(initial.comparison)
  const stageWidth: Ref<number> = ref(0)
  const draggingWidth: Ref<boolean> = ref(false)
  const draggingSplit: Ref<boolean> = ref(false)
  let pointerStartX: number = 0
  let pointerStartWidth: number = 0
  let splitBounds: DOMRect | undefined
  let observer: ResizeObserver | undefined

  const currentWidth: ComputedRef<number> = computed<number>((): number => {
    if (mode.value === 'fill') return Math.max(PREVIEW_WIDTH_MINIMUM, Math.round(stageWidth.value))
    return clampPreviewWidth(width.value)
  })

  function measure(): void {
    stageWidth.value = stage.value?.clientWidth ?? 0
  }

  function setFill(): void {
    mode.value = 'fill'
  }

  function setPreset(preset: PreviewViewportPreset): void {
    mode.value = preset
    width.value = previewWidthForPreset(preset)
  }

  function setCustomWidth(nextWidth: number): void {
    mode.value = 'custom'
    width.value = clampPreviewWidth(nextWidth)
  }

  function resizeWidth(delta: number): void {
    setCustomWidth(currentWidth.value + delta)
  }

  function setSplit(nextSplit: number): void {
    split.value = clampPreviewSplit(nextSplit)
  }

  function resizeSplit(delta: number): void {
    split.value = clampPreviewSplit(split.value + delta)
  }

  function setComparison(nextComparison: PreviewComparisonMode): void {
    comparison.value = nextComparison
  }

  function startWidthDrag(event: PointerEvent): void {
    event.preventDefault()
    pointerStartX = event.clientX
    pointerStartWidth = currentWidth.value
    draggingWidth.value = true
    capturePointer(event)
    window.addEventListener('pointermove', onWidthPointerMove)
    window.addEventListener('pointerup', stopWidthDrag)
    window.addEventListener('pointercancel', stopWidthDrag)
  }

  function onWidthPointerMove(event: PointerEvent): void {
    if (!draggingWidth.value) return
    setCustomWidth(pointerStartWidth + event.clientX - pointerStartX)
  }

  function stopWidthDrag(): void {
    draggingWidth.value = false
    window.removeEventListener('pointermove', onWidthPointerMove)
    window.removeEventListener('pointerup', stopWidthDrag)
    window.removeEventListener('pointercancel', stopWidthDrag)
  }

  function startSplitDrag(event: PointerEvent): void {
    event.preventDefault()
    const handle: HTMLElement | null = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
    splitBounds = handle?.closest<HTMLElement>('[data-preview-canvas]')?.getBoundingClientRect()
    draggingSplit.value = true
    capturePointer(event)
    updateSplitFromPointer(event.clientX)
    window.addEventListener('pointermove', onSplitPointerMove)
    window.addEventListener('pointerup', stopSplitDrag)
    window.addEventListener('pointercancel', stopSplitDrag)
  }

  function onSplitPointerMove(event: PointerEvent): void {
    if (!draggingSplit.value) return
    updateSplitFromPointer(event.clientX)
  }

  function stopSplitDrag(): void {
    draggingSplit.value = false
    splitBounds = undefined
    window.removeEventListener('pointermove', onSplitPointerMove)
    window.removeEventListener('pointerup', stopSplitDrag)
    window.removeEventListener('pointercancel', stopSplitDrag)
  }

  function updateSplitFromPointer(clientX: number): void {
    if (!splitBounds || splitBounds.width <= 0) return
    setSplit(((clientX - splitBounds.left) / splitBounds.width) * 100)
  }

  function onWidthKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault()
      resizeWidth(event.shiftKey ? -WIDTH_LARGE_STEP : -WIDTH_STEP)
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault()
      resizeWidth(event.shiftKey ? WIDTH_LARGE_STEP : WIDTH_STEP)
    } else if (event.key === 'Home') {
      event.preventDefault()
      setCustomWidth(PREVIEW_WIDTH_MINIMUM)
    } else if (event.key === 'End') {
      event.preventDefault()
      setCustomWidth(PREVIEW_WIDTH_PRESETS.desktop)
    }
  }

  function onSplitKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault()
      resizeSplit(-SPLIT_STEP)
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault()
      resizeSplit(SPLIT_STEP)
    } else if (event.key === 'Home') {
      event.preventDefault()
      setSplit(PREVIEW_SPLIT_MINIMUM)
    } else if (event.key === 'End') {
      event.preventDefault()
      setSplit(PREVIEW_SPLIT_MAXIMUM)
    }
  }

  function capturePointer(event: PointerEvent): void {
    const target: HTMLElement | null = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
    target?.setPointerCapture?.(event.pointerId)
  }

  watch([mode, width, split, comparison], (): void => {
    writePreviewViewportState(storage, {
      mode: mode.value,
      width: width.value,
      split: split.value,
      comparison: comparison.value,
    })
  }, { flush: 'sync' })

  onMounted((): void => {
    measure()
    if (typeof ResizeObserver === 'undefined') return
    observer = new ResizeObserver((): void => measure())
    if (stage.value) observer.observe(stage.value)
  })

  onBeforeUnmount((): void => {
    observer?.disconnect()
    stopWidthDrag()
    stopSplitDrag()
  })

  return {
    mode,
    width,
    split,
    comparison,
    currentWidth,
    stageWidth,
    draggingWidth,
    draggingSplit,
    measure,
    setFill,
    setPreset,
    setCustomWidth,
    resizeWidth,
    setSplit,
    resizeSplit,
    setComparison,
    startWidthDrag,
    startSplitDrag,
    onWidthKeydown,
    onSplitKeydown,
  }
}
