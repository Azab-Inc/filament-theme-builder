import type { ThemeMode } from '@/models/foundations.model'
import type { ModeLinkTarget } from '@/models/mode-link-target.model'
import type { ThemeValue, ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeLockValue } from '@/models/theme-lock-value.model'
import type { PaddingContext, PaddingEdges, PaddingEdge } from '@/models/padding.model'
import type { ChartSeriesColorField } from '@/models/chart-theme.model'

export type ThemeRelayIntent = {
  schemaVersion: 1
  kind: 'theme-intent'
  action: 'set' | 'reset' | 'read' | 'link' | 'unlink' | 'create-color' | 'create-palette' | 'update' | 'remove' | 'lock' | 'unlock' | 'apply-values'
  target: ModeLinkTarget | { kind: 'chart'; chartKey: string; property: 'type' } | { kind: 'chart'; chartKey: string; property: 'series'; seriesIndex: number; field: ChartSeriesColorField } | { kind: 'padding'; targetId: string; context: PaddingContext; edges?: PaddingEdges; resetEdges?: PaddingEdge[] } | { kind: 'user-color' | 'user-palette'; name: string; shade?: import('@/models/foundations.model').PaletteShade } | { kind: 'panel-branding'; setting: 'topNavigation' | 'topbar' } | { kind: 'lock'; identity: string } | { kind: 'values'; changes: Array<{ identity: string; value: ThemeLockValue }> } | { kind: 'contrast' } | { kind: 'coverage' }
  mode?: ThemeMode
  value?: ThemeValue
}

export type ThemeRelayIntentState = ThemeStateCurrent
