import type {
  PreviewComparisonMode,
  PreviewViewportPreset,
  PreviewViewportSizeMode,
  PreviewViewportState,
} from '@/models/preview-viewport.model'

export const PREVIEW_WIDTH_MINIMUM: number = 320
export const PREVIEW_WIDTH_MAXIMUM: number = 1600
export const PREVIEW_WIDTH_PRESETS: Record<PreviewViewportPreset, number> = {
  desktop: 1280,
  tablet: 820,
  mobile: 390,
}
export const PREVIEW_SPLIT_MINIMUM: number = 10
export const PREVIEW_SPLIT_MAXIMUM: number = 90
export const PREVIEW_SPLIT_DEFAULT: number = 50
export const PREVIEW_VIEWPORT_STORAGE_KEY: string = 'ftb-preview-viewport'

const sizeModes: ReadonlyArray<PreviewViewportSizeMode> = ['fill', 'desktop', 'tablet', 'mobile', 'custom']
const comparisonModes: ReadonlyArray<PreviewComparisonMode> = ['single', 'compare']

export const DEFAULT_PREVIEW_VIEWPORT_STATE: PreviewViewportState = {
  mode: 'fill',
  width: PREVIEW_WIDTH_PRESETS.desktop,
  split: PREVIEW_SPLIT_DEFAULT,
  comparison: 'single',
}

export function clampPreviewWidth(width: number): number {
  const value: number = Number.isFinite(width) ? width : PREVIEW_WIDTH_MINIMUM
  return Math.min(Math.max(Math.round(value), PREVIEW_WIDTH_MINIMUM), PREVIEW_WIDTH_MAXIMUM)
}

export function previewWidthForPreset(preset: PreviewViewportPreset): number {
  return PREVIEW_WIDTH_PRESETS[preset]
}

export function clampPreviewSplit(split: number): number {
  const value: number = Number.isFinite(split) ? split : PREVIEW_SPLIT_DEFAULT
  return Math.min(Math.max(Math.round(value), PREVIEW_SPLIT_MINIMUM), PREVIEW_SPLIT_MAXIMUM)
}

export function readPreviewViewportState(storage: Storage): PreviewViewportState {
  try {
    const raw: string | null = storage.getItem(PREVIEW_VIEWPORT_STORAGE_KEY)
    if (raw === null) return { ...DEFAULT_PREVIEW_VIEWPORT_STATE }
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) return { ...DEFAULT_PREVIEW_VIEWPORT_STATE }
    return {
      mode: sizeModes.includes(parsed.mode as PreviewViewportSizeMode) ? parsed.mode as PreviewViewportSizeMode : DEFAULT_PREVIEW_VIEWPORT_STATE.mode,
      width: typeof parsed.width === 'number' ? clampPreviewWidth(parsed.width) : DEFAULT_PREVIEW_VIEWPORT_STATE.width,
      split: typeof parsed.split === 'number' ? clampPreviewSplit(parsed.split) : DEFAULT_PREVIEW_VIEWPORT_STATE.split,
      comparison: comparisonModes.includes(parsed.comparison as PreviewComparisonMode) ? parsed.comparison as PreviewComparisonMode : DEFAULT_PREVIEW_VIEWPORT_STATE.comparison,
    }
  } catch {
    return { ...DEFAULT_PREVIEW_VIEWPORT_STATE }
  }
}

export function writePreviewViewportState(storage: Storage, state: PreviewViewportState): void {
  try {
    storage.setItem(PREVIEW_VIEWPORT_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Session storage can be unavailable in restricted browser contexts; state remains in memory.
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
