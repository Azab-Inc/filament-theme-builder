import { mount } from '@vue/test-utils'
import { ref, nextTick, type Ref } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'

import { usePreviewViewport } from '@/composables/use-preview-viewport'
import type { PreviewViewportController } from '@/models/preview-viewport.model'
import {
  PREVIEW_SPLIT_MAXIMUM,
  PREVIEW_SPLIT_MINIMUM,
  PREVIEW_VIEWPORT_STORAGE_KEY,
  PREVIEW_WIDTH_MAXIMUM,
  PREVIEW_WIDTH_MINIMUM,
  PREVIEW_WIDTH_PRESETS,
} from '@/utils/preview-viewport'

type MountedViewport = {
  controller: PreviewViewportController
  stage: Ref<HTMLElement | null>
  unmount: () => void
}

function mountViewport(): MountedViewport {
  let controller: PreviewViewportController | undefined
  let stageRef: Ref<HTMLElement | null> | undefined
  const wrapper: ReturnType<typeof mount> = mount({
    setup(): Record<string, unknown> {
      stageRef = ref<HTMLElement | null>(null)
      controller = usePreviewViewport(stageRef, sessionStorage)
      return { stage: stageRef }
    },
    template: '<div ref="stage" data-test-stage />',
  })
  return {
    controller: controller as PreviewViewportController,
    stage: stageRef as Ref<HTMLElement | null>,
    unmount: (): void => wrapper.unmount(),
  }
}

beforeEach((): void => {
  sessionStorage.clear()
})

describe('responsive preview viewport', (): void => {
  it('measures a fill viewport and offers desktop, tablet, and mobile presets', (): void => {
    const mounted: MountedViewport = mountViewport()
    const element: HTMLElement = mounted.stage.value as HTMLElement
    Object.defineProperty(element, 'clientWidth', { configurable: true, value: 920 })
    mounted.controller.measure()
    expect(mounted.controller.mode.value).toBe('fill')
    expect(mounted.controller.currentWidth.value).toBe(920)

    expect(PREVIEW_WIDTH_PRESETS).toEqual({ desktop: 1280, tablet: 820, mobile: 390 })
    for (const preset of ['desktop', 'tablet', 'mobile'] as const) {
      mounted.controller.setPreset(preset)
      expect(mounted.controller.mode.value).toBe(preset)
      expect(mounted.controller.width.value).toBe(PREVIEW_WIDTH_PRESETS[preset])
      expect(mounted.controller.currentWidth.value).toBe(PREVIEW_WIDTH_PRESETS[preset])
    }
    mounted.controller.setFill()
    expect(mounted.controller.mode.value).toBe('fill')
    expect(mounted.controller.currentWidth.value).toBe(920)
    mounted.unmount()
  })

  it('clamps arbitrary preview widths and split positions to supported bounds', (): void => {
    const mounted: MountedViewport = mountViewport()
    mounted.controller.setCustomWidth(200)
    expect(mounted.controller.mode.value).toBe('custom')
    expect(mounted.controller.width.value).toBe(PREVIEW_WIDTH_MINIMUM)
    mounted.controller.setCustomWidth(PREVIEW_WIDTH_MAXIMUM + 500)
    expect(mounted.controller.width.value).toBe(PREVIEW_WIDTH_MAXIMUM)
    mounted.controller.resizeWidth(-80)
    expect(mounted.controller.width.value).toBe(PREVIEW_WIDTH_MAXIMUM - 80)
    expect(mounted.controller.mode.value).toBe('custom')

    mounted.controller.setSplit(2)
    expect(mounted.controller.split.value).toBe(PREVIEW_SPLIT_MINIMUM)
    mounted.controller.setSplit(99)
    expect(mounted.controller.split.value).toBe(PREVIEW_SPLIT_MAXIMUM)
    mounted.controller.resizeSplit(-10)
    expect(mounted.controller.split.value).toBe(PREVIEW_SPLIT_MAXIMUM - 10)
    mounted.unmount()
  })

  it('persists preset, width, split, and comparison mode for the editing session', async (): Promise<void> => {
    const first: MountedViewport = mountViewport()
    first.controller.setPreset('tablet')
    first.controller.setCustomWidth(700)
    first.controller.setSplit(36)
    first.controller.setComparison('compare')
    await nextTick()
    expect(JSON.parse(sessionStorage.getItem(PREVIEW_VIEWPORT_STORAGE_KEY) ?? 'null')).toEqual({
      mode: 'custom',
      width: 700,
      split: 36,
      comparison: 'compare',
    })
    first.unmount()

    const restored: MountedViewport = mountViewport()
    expect(restored.controller.mode.value).toBe('custom')
    expect(restored.controller.width.value).toBe(700)
    expect(restored.controller.split.value).toBe(36)
    expect(restored.controller.comparison.value).toBe('compare')
    restored.unmount()
  })

  it('falls back safely when session state is missing, malformed, or out of range', (): void => {
    sessionStorage.setItem(PREVIEW_VIEWPORT_STORAGE_KEY, '{not-json')
    const malformed: MountedViewport = mountViewport()
    expect(malformed.controller.mode.value).toBe('fill')
    expect(malformed.controller.width.value).toBe(PREVIEW_WIDTH_PRESETS.desktop)
    expect(malformed.controller.split.value).toBe(50)
    expect(malformed.controller.comparison.value).toBe('single')
    malformed.unmount()

    sessionStorage.setItem(PREVIEW_VIEWPORT_STORAGE_KEY, JSON.stringify({ mode: 'bogus', width: 'wide', split: 500, comparison: 'sideways' }))
    const invalid: MountedViewport = mountViewport()
    expect(invalid.controller.mode.value).toBe('fill')
    expect(invalid.controller.width.value).toBe(PREVIEW_WIDTH_PRESETS.desktop)
    expect(invalid.controller.split.value).toBe(PREVIEW_SPLIT_MAXIMUM)
    expect(invalid.controller.comparison.value).toBe('single')
    invalid.unmount()
  })
})
