<script setup lang="ts">
import { computed, ref, type ComputedRef, type CSSProperties, type Ref } from 'vue'
import type { ComponentPublicInstance } from 'vue'

import { usePreviewViewport } from '@/composables/use-preview-viewport'
import type { PreviewViewportController, PreviewViewportProps } from '@/models/preview-viewport.model'
import {
  PREVIEW_SPLIT_MAXIMUM,
  PREVIEW_SPLIT_MINIMUM,
  PREVIEW_WIDTH_MAXIMUM,
  PREVIEW_WIDTH_MINIMUM,
} from '@/utils/preview-viewport'

const props: PreviewViewportProps = defineProps<PreviewViewportProps>()
const stage: Ref<HTMLElement | null> = ref<HTMLElement | null>(null)
const viewport: PreviewViewportController = usePreviewViewport(stage)
const comparing: ComputedRef<boolean> = computed<boolean>((): boolean => viewport.comparison.value === 'compare')
const canvasStyle: ComputedRef<CSSProperties> = computed<CSSProperties>((): CSSProperties => ({
  width: `${viewport.currentWidth.value}px`,
  '--preview-split': `${viewport.split.value}%`,
}))
const stockLayerStyle: ComputedRef<CSSProperties> = computed<CSSProperties>((): CSSProperties => ({
  clipPath: `inset(0 ${100 - viewport.split.value}% 0 0)`,
}))
const currentFrameStyle: ComputedRef<CSSProperties | undefined> = computed<CSSProperties | undefined>((): CSSProperties | undefined =>
  comparing.value ? { clipPath: `inset(0 0 0 ${viewport.split.value}%)` } : undefined,
)

function setIframeRef(element: Element | ComponentPublicInstance | null): void {
  props.setIframe(element instanceof HTMLIFrameElement ? element : null)
}
</script>

<template>
  <section class="preview-stage" data-preview-stage aria-label="Theme preview">
    <div class="preview-viewport" role="toolbar" aria-label="Preview viewport">
      <div class="preview-viewport__presets" role="group" aria-label="Preview width presets">
        <button type="button" data-preview-preset="fill" :aria-pressed="viewport.mode.value === 'fill'" @click="viewport.setFill()">Fit</button>
        <button type="button" data-preview-preset="desktop" :aria-pressed="viewport.mode.value === 'desktop'" @click="viewport.setPreset('desktop')">Desktop</button>
        <button type="button" data-preview-preset="tablet" :aria-pressed="viewport.mode.value === 'tablet'" @click="viewport.setPreset('tablet')">Tablet</button>
        <button type="button" data-preview-preset="mobile" :aria-pressed="viewport.mode.value === 'mobile'" @click="viewport.setPreset('mobile')">Mobile</button>
      </div>
      <output class="preview-viewport__width" data-preview-width aria-live="polite">{{ viewport.currentWidth.value }} px</output>
      <button
        type="button"
        class="preview-viewport__compare"
        data-preview-compare-toggle
        :aria-pressed="comparing"
        @click="viewport.setComparison(comparing ? 'single' : 'compare')"
      >Before / after</button>
    </div>
    <p v-if="comparing" class="preview-viewport__note" data-preview-inspector-note>Inspector works on the Current theme preview only.</p>
    <div ref="stage" class="preview-stage__viewport" data-preview-viewport data-clarity-mask="true">
      <div class="preview-canvas" data-preview-canvas :style="canvasStyle">
        <div v-if="comparing" class="preview-stock" data-preview-stock-layer :style="stockLayerStyle">
          <iframe
            :src="stockIframeSrc"
            title="Stock Filament preview"
            data-stock-iframe
            class="preview-shell__frame"
            tabindex="-1"
          />
          <span class="preview-canvas__label preview-canvas__label--stock" data-preview-label="stock">Stock</span>
        </div>
        <iframe
          :ref="setIframeRef"
          :src="iframeSrc"
          title="Filament preview"
          data-editor-iframe
          class="preview-shell__frame preview-shell__frame--current"
          :style="currentFrameStyle"
          @load="onPreviewLoad"
          @error="onPreviewError"
        />
        <span v-if="comparing" class="preview-canvas__label preview-canvas__label--current" data-preview-label="current">Current theme</span>
        <button
          v-if="comparing"
          type="button"
          role="separator"
          class="preview-split-handle"
          aria-label="Resize comparison split"
          aria-orientation="vertical"
          :aria-valuemin="PREVIEW_SPLIT_MINIMUM"
          :aria-valuemax="PREVIEW_SPLIT_MAXIMUM"
          :aria-valuenow="viewport.split.value"
          :aria-valuetext="`${viewport.split.value} percent stock comparison`"
          :class="{ 'is-dragging': viewport.draggingSplit.value }"
          @pointerdown="viewport.startSplitDrag"
          @keydown="viewport.onSplitKeydown"
        ><span aria-hidden="true" /></button>
        <button
          type="button"
          role="separator"
          class="preview-width-handle"
          aria-label="Resize preview width"
          aria-orientation="vertical"
          :aria-valuemin="PREVIEW_WIDTH_MINIMUM"
          :aria-valuemax="PREVIEW_WIDTH_MAXIMUM"
          :aria-valuenow="viewport.currentWidth.value"
          :aria-valuetext="`${viewport.currentWidth.value} pixels preview width`"
          :class="{ 'is-dragging': viewport.draggingWidth.value }"
          @pointerdown="viewport.startWidthDrag"
          @keydown="viewport.onWidthKeydown"
        ><span aria-hidden="true" /></button>
      </div>
    </div>
  </section>
</template>
