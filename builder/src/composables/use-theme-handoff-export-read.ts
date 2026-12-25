import type { BrowserPayload, BrowserRelay } from '@/composables/use-theme-relay'
import type { OperationNoticeDto } from '@/dtos/theme-relay.dto'
import type { ThemeHandoffExportRequest } from '@/models/theme-handoff-export-request.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { useThemeStore } from '@/stores/theme'
import { exportPanelProviderSnippetPhp } from '@/utils/panel-provider-snippet'
import { exportPanelProviderCompleteExamplePhp } from '@/utils/panel-provider-example'
import { exportThemeInstallationGuidance } from '@/utils/theme-installation-guidance'
import {
  THEME_INSTALLATION_GUIDANCE_FILENAME,
  THEME_PANEL_PROVIDER_EXAMPLE_FILENAME,
  THEME_PANEL_PROVIDER_SNIPPET_FILENAME,
} from '@/utils/theme-export-handoff-constants'

export async function useThemeHandoffExportRead(
  payload: BrowserPayload,
  notice: OperationNoticeDto,
  relay: BrowserRelay,
  store: ReturnType<typeof useThemeStore>,
  request: ThemeHandoffExportRequest,
): Promise<void> {
  const state: ThemeStateCurrent | null = notice.themeId ? store.getThemeState(notice.themeId) : null
  if (!state) { await relay.reject(notice.operationId, 'theme_unavailable'); return }
  if (state.customCss.trim()) { await relay.reject(notice.operationId, 'unsupported_custom_css'); return }
  await relay.acknowledgePayload(payload.operationId, payload.digest)
  const result: Record<string, unknown> = handoffResult(notice.themeId!, state, request)
  const json: string = JSON.stringify({ schemaVersion: state.schemaVersion, export: result })
  if (json.length > 1_048_576 || new TextEncoder().encode(json).byteLength > 1_048_576) {
    await relay.reject(notice.operationId, 'theme_unavailable', { field: 'export', expected: 'handoff export under 1 MiB', nextStep: 'Reduce the selected configuration and request a new export.' })
    return
  }
  await relay.publishExportResult(notice.operationId, json)
}

function handoffResult(themeId: string, state: ThemeStateCurrent, request: ThemeHandoffExportRequest): Record<string, unknown> {
  if (request.output === 'snippet') {
    return { themeId, output: 'snippet', filename: THEME_PANEL_PROVIDER_SNIPPET_FILENAME, php: exportPanelProviderSnippetPhp(state) }
  }
  if (request.output === 'complete-example') {
    return { themeId, output: 'complete-example', filename: THEME_PANEL_PROVIDER_EXAMPLE_FILENAME, php: exportPanelProviderCompleteExamplePhp(state) }
  }
  return {
    themeId,
    output: 'guidance',
    filename: THEME_INSTALLATION_GUIDANCE_FILENAME,
    syntax: request.options.syntax,
    strategy: request.options.strategy,
    guidance: exportThemeInstallationGuidance(state, request.options),
  }
}
