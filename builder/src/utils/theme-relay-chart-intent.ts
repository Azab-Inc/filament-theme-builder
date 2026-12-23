import type { ThemeMode } from '@/models/foundations.model'
import type { ChartRendererType, ChartSeriesColorField } from '@/models/chart-theme.model'
import type { ThemeRelayIntent } from '@/models/theme-relay-intent.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import { CHART_LIMITS } from '@/utils/chart-theme-constants'
import { isChartKey, isChartSeriesColorValue, isChartType } from '@/utils/chart-theme-validation'
import {
  applyChartSeriesColorMutation,
  applyChartTypeMutation,
  clearChartSeriesColorMutation,
  clearChartTypeMutation,
} from '@/utils/chart-theme-mutations'
import { cloneTheme } from '@/utils/theme-store-helpers'

export type ChartRelayTarget =
  | { kind: 'chart'; chartKey: string; property: 'type' }
  | { kind: 'chart'; chartKey: string; property: 'series'; seriesIndex: number; field: ChartSeriesColorField }

const colorFields: readonly ChartSeriesColorField[] = ['background', 'border', 'pointBackground', 'pointBorder', 'hoverBackground', 'hoverBorder']
const actions: readonly string[] = ['read', 'set', 'reset']

export function isChartRelayTarget(target: unknown): target is ChartRelayTarget {
  if (!isRecord(target) || target.kind !== 'chart' || !isChartKey(target.chartKey)) return false
  if (target.property === 'type') return Object.keys(target).sort().join('|') === 'chartKey|kind|property'
  if (target.property !== 'series') return false
  return Object.keys(target).sort().join('|') === 'chartKey|field|kind|property|seriesIndex'
    && Number.isInteger(target.seriesIndex) && (target.seriesIndex as number) >= 0 && (target.seriesIndex as number) < CHART_LIMITS.maxSeries
    && typeof target.field === 'string' && colorFields.includes(target.field as ChartSeriesColorField)
}

export function validChartRelayIntent(intent: { action?: unknown; target: ChartRelayTarget; mode?: unknown; value?: unknown }): boolean {
  if (!isChartRelayTarget(intent.target) || typeof intent.action !== 'string' || !actions.includes(intent.action)) return false
  if (intent.mode !== undefined && intent.mode !== 'light' && intent.mode !== 'dark') return false
  if (intent.target.property === 'type') {
    if (intent.mode !== undefined) return false
    if (intent.action === 'set') return isChartType(intent.value)
    return intent.value === undefined
  }
  if (intent.action === 'set') return isChartSeriesColorValue(intent.value)
  return intent.value === undefined
}

export function applyChartRelayIntent(previous: ThemeStateCurrent, intent: ThemeRelayIntent): ThemeStateCurrent {
  if (intent.target.kind !== 'chart' || !isChartRelayTarget(intent.target)) throw new Error('invalid_chart_intent')
  if (intent.action === 'read') return cloneTheme(previous)
  const target: ChartRelayTarget = intent.target
  if (target.property === 'type') {
    const next: ThemeStateCurrent | null = intent.action === 'set'
      ? applyChartTypeMutation(previous, target.chartKey, intent.value as ChartRendererType)
      : clearChartTypeMutation(previous, target.chartKey)
    if (next === null) throw new Error(intent.action === 'set' ? 'invalid_chart_intent' : 'unchanged')
    return next
  }
  const mode: ThemeMode = (intent.mode ?? 'light') as ThemeMode
  const next: ThemeStateCurrent | null = intent.action === 'set'
    ? applyChartSeriesColorMutation(previous, {
        chartKey: target.chartKey,
        seriesIndex: target.seriesIndex,
        field: target.field,
        mode,
        value: intent.value as string,
      })
    : clearChartSeriesColorMutation(previous, {
        chartKey: target.chartKey,
        seriesIndex: target.seriesIndex,
        field: target.field,
        mode,
      })
  if (next === null) throw new Error(intent.action === 'set' ? 'invalid_chart_intent' : 'unchanged')
  return next
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
