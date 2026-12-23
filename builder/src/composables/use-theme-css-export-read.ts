import type { BrowserPayload, BrowserRelay } from '@/composables/use-theme-relay'
import type { OperationNoticeDto } from '@/dtos/theme-relay.dto'
import type { ThemeExportOptions } from '@/models/theme-export-options.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { useThemeStore } from '@/stores/theme'
import { exportThemeCss } from '@/utils/theme-css-export'

export async function useThemeCssExportRead(payload: BrowserPayload, notice: OperationNoticeDto, relay: BrowserRelay, store: ReturnType<typeof useThemeStore>, options: ThemeExportOptions): Promise<void> {
  const state: ThemeStateCurrent | null = notice.themeId ? store.getThemeState(notice.themeId) : null
  if (!state) { await relay.reject(notice.operationId, 'theme_unavailable'); return }
  if (state.customCss.trim()) { await relay.reject(notice.operationId, 'unsupported_custom_css'); return }
  await relay.acknowledgePayload(payload.operationId, payload.digest)
  const result: ReturnType<typeof exportThemeCss> = exportThemeCss(state, options)
  const json: string = JSON.stringify({ schemaVersion: state.schemaVersion, export: { themeId: notice.themeId, ...options, ...result } })
  if (json.length > 1_048_576 || new TextEncoder().encode(json).byteLength > 1_048_576) {
    await relay.reject(notice.operationId, 'theme_unavailable', { field: 'export', expected: 'CSS export under 1 MiB', nextStep: 'Reduce the selected configuration and request a new export.' })
    return
  }
  await relay.publishExportResult(notice.operationId, json)
}
