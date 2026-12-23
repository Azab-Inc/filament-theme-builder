import { onMounted, onUnmounted, ref, toRaw, watch, type Ref } from 'vue'

import type { UsePreviewThemeOptions } from '@/models/use-preview-theme-options.model'
import { createThemeRegistry } from '@/registry/theme-registry'
import { projectPadding } from '@/utils/padding-projection'
import { projectBorderEdges } from '@/utils/border-edge-projection'
import { deriveChartProjection } from '@/utils/chart-projection'
import { publishPreviewAck } from '@/utils/preview-ack-channel'

const registry = createThemeRegistry()
type PreviewThemeEffects = { iframeSrc: Ref<string>; stockIframeSrc: Ref<string>; runtimeLoading: Ref<boolean>; postTheme: () => void; refreshRuntimePreview: () => void; onPreviewLoad: () => void }

export function usePreviewTheme({
  theme,
  activeMode,
  previewUrl,
  iframe,
  themeId,
  revision,
  onPreviewLoad,
  onPreviewStatus,
}: UsePreviewThemeOptions): PreviewThemeEffects {
  const iframeSrc = ref(previewUrl)
  const stockIframeSrc: Ref<string> = ref(previewUrl)
  const runtimeLoading = ref(false)
  const targetOrigin = new URL(previewUrl, window.location.href).origin
  let pendingNonce: string | null = null
  let postScheduleHandle: ReturnType<typeof setTimeout> | undefined
  let disposed: boolean = false

  function previewMessage(event: MessageEvent): void {
    const target: Window | null | undefined = iframe.value?.contentWindow
    if (!target || event.source !== target || event.origin !== targetOrigin || !isRecord(event.data) || event.data.protocolVersion !== 1 || typeof event.data.type !== 'string' || event.data.nonce !== pendingNonce || !/^[a-f0-9]{64}$/.test(String(event.data.nonce))) return
    if (event.data.activeMode !== activeMode.value) return
    if (event.data.type === 'ftb:preview:ack' && event.data.applied === true) {
      const nonce: string = String(event.data.nonce)
      pendingNonce = null
      publishVerifiedPreviewAck('applied', nonce)
      onPreviewStatus?.('applied')
    } else if (event.data.type === 'ftb:preview:rejected' && typeof event.data.reason === 'string') {
      const nonce: string = String(event.data.nonce)
      pendingNonce = null
      publishVerifiedPreviewAck('rejected', nonce, sanitizePreviewReason(event.data.reason))
      onPreviewStatus?.('rejected', sanitizePreviewReason(event.data.reason))
    }
  }

  function postTheme(): void {
    if (postScheduleHandle !== undefined) {
      clearTimeout(postScheduleHandle)
      postScheduleHandle = undefined
    }
    const target = iframe.value?.contentWindow
    if (!target) return
    const nonce: string = createPreviewNonce()
    pendingNonce = nonce
    target.postMessage(
      {
        type: 'ftb:theme:update',
        schemaVersion: 1,
        protocolVersion: 1,
        nonce,
        activeMode: activeMode.value,
         theme: structuredClone(JSON.parse(JSON.stringify(toRaw(theme.theme)))),
         projection: theme.previewFoundation(activeMode.value),
          paddingProjection: projectPadding(theme.theme as unknown as import('@/models/theme.model').ThemeStateCurrent, registry),
          borderProjection: { schemaVersion: 1, mode: activeMode.value, rules: projectBorderEdges(theme.theme as unknown as import('@/models/theme.model').ThemeStateCurrent, activeMode.value) },
          chartProjection: deriveChartProjection(theme.theme.charts, activeMode.value),
      },
      targetOrigin,
    )
  }

  function schedulePostTheme(): void {
    if (disposed || postScheduleHandle !== undefined) return
    postScheduleHandle = setTimeout((): void => { postScheduleHandle = undefined; if (!disposed) postTheme() }, 0)
  }

  function refreshRuntimePreview(): void {
    runtimeLoading.value = true
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(theme.theme.branding))))
    const separator = previewUrl.includes('?') ? '&' : '?'
    iframeSrc.value = `${previewUrl}${separator}ftb_branding=${encodeURIComponent(encoded)}`
  }

  function handlePreviewLoad(): void {
    runtimeLoading.value = false
    if (pendingNonce !== null) {
      publishVerifiedPreviewAck('stale', pendingNonce ?? undefined)
      pendingNonce = null
      onPreviewStatus?.('stale')
    }
    postTheme()
    onPreviewLoad?.()
  }

  watch((): typeof theme.theme => theme.theme, schedulePostTheme, { deep: true })
  watch(activeMode, schedulePostTheme)
  watch(() => theme.theme.branding.logoHeight, postTheme)
  watch(
    () =>
      JSON.stringify([
        theme.theme.branding.appName,
        theme.theme.branding.lightLogo,
        theme.theme.branding.darkLogo,
        theme.theme.branding.brandTypography,
         theme.theme.branding.contentWidth,
         theme.theme.branding.sidebar,
         theme.theme.branding.topNavigation,
         theme.theme.branding.topbar,
       ]),
    refreshRuntimePreview,
  )

  onMounted((): void => { window.addEventListener('message', previewMessage); postTheme() })
  onUnmounted((): void => { disposed = true; if (postScheduleHandle !== undefined) clearTimeout(postScheduleHandle); postScheduleHandle = undefined; window.removeEventListener('message', previewMessage); pendingNonce = null })

  return {
    iframeSrc,
    stockIframeSrc,
    runtimeLoading,
    postTheme,
    refreshRuntimePreview,
    onPreviewLoad: handlePreviewLoad,
  }

  function publishVerifiedPreviewAck(status: 'applied' | 'rejected' | 'stale', nonce?: string, reason?: string): void {
    if (themeId === undefined || revision === undefined) return
    publishPreviewAck({ status, ...(nonce ? { nonce } : {}), themeId: typeof themeId === 'string' ? themeId : themeId.value, revision: typeof revision === 'number' ? revision : revision.value, mode: activeMode.value, ...(reason ? { reason } : {}) })
  }
}

function createPreviewNonce(): string {
  const bytes: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(32))
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte: number): string => byte.toString(16).padStart(2, '0')).join('')
}

function sanitizePreviewReason(reason: string): string {
  return ['invalid_theme', 'invalid_target', 'locked', 'stale_revision', 'unsupported_custom_css', 'preview_unavailable'].includes(reason) ? reason : 'preview_rejected'
}

function isRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === 'object' && !Array.isArray(value) }
