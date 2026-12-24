import { describe, expect, it } from 'vitest'
import {
  buildChartInspectorTargets,
  CHART_INSPECTOR_TARGET_LIMIT,
  chartInspectorTargetGroup,
  isChartInspectorTargetId,
  parseChartSeriesInspectorIndex,
  resolveChartInspectorTargetChoice,
  validateChartInspectorTargets,
} from '@/utils/chart-inspector-targets'
import { INSPECTOR_PROTOCOL_VERSION, isInspectorEvent } from '@/utils/inspector-protocol'
import type { ChartInspectorTarget } from '@/models/chart-inspector-target.model'
import type { InspectorTargetEvidence } from '@/models/inspector-target-evidence.model'

function evidence(overrides: Partial<InspectorTargetEvidence> = {}): InspectorTargetEvidence {
  return {
    candidateSelectors: ['.fi-wi-chart-canvas-ctn'],
    classNames: ['fi-wi-chart-canvas-ctn'],
    targetSelector: '.fi-wi-chart-canvas-ctn',
    targetScope: { kind: 'chart-surface' },
    ...overrides,
  }
}

describe('structured chart Inspector targets', (): void => {
  it('parses allowlisted target ids, series indices and control groups', (): void => {
    for (const id of ['chart.surface', 'chart.series.0', 'chart.series.12', 'chart.axes.x', 'chart.axes.y', 'chart.legend', 'chart.tooltip'] as const) {
      expect(isChartInspectorTargetId(id), id).toBe(true)
    }
    for (const id of ['chart', 'chart.series', 'chart.series.01', 'chart.series.32', 'chart.axes', 'chart.unknown', '.fi-wi-chart']) {
      expect(isChartInspectorTargetId(id), id).toBe(false)
    }
    expect(parseChartSeriesInspectorIndex('chart.series.7')).toBe(7)
    expect(parseChartSeriesInspectorIndex('chart.surface')).toBeUndefined()
    expect(chartInspectorTargetGroup('chart.surface')).toBe('surface')
    expect(chartInspectorTargetGroup('chart.series.3')).toBe('series')
    expect(chartInspectorTargetGroup('chart.axes.x')).toBe('axes')
    expect(chartInspectorTargetGroup('chart.axes.y')).toBe('axes')
    expect(chartInspectorTargetGroup('chart.legend')).toBe('legend')
    expect(chartInspectorTargetGroup('chart.tooltip')).toBe('tooltip')
  })

  it('builds deterministic structured targets with optional chart key and series labels', (): void => {
    const generic: readonly ChartInspectorTarget[] = buildChartInspectorTargets(undefined, [])
    expect(generic.map((target: ChartInspectorTarget): string => target.id)).toEqual(['chart.surface', 'chart.axes.x', 'chart.axes.y', 'chart.legend', 'chart.tooltip'])
    expect(generic.every((target: ChartInspectorTarget): boolean => target.chartKey === undefined)).toBe(true)

    const targets: readonly ChartInspectorTarget[] = buildChartInspectorTargets('fixture-bar', [
      { index: 0, label: 'Bar plans' },
      { index: 1, label: 'Bar actuals' },
    ])
    expect(targets.map((target: ChartInspectorTarget): string => target.id)).toEqual([
      'chart.surface', 'chart.axes.x', 'chart.axes.y', 'chart.legend', 'chart.tooltip', 'chart.series.0', 'chart.series.1',
    ])
    expect(targets.find((target: ChartInspectorTarget): boolean => target.id === 'chart.series.1')).toMatchObject({
      id: 'chart.series.1', label: 'Series 1: Bar actuals', chartKey: 'fixture-bar', seriesIndex: 1,
    })
    expect(targets.find((target: ChartInspectorTarget): boolean => target.id === 'chart.surface')).toMatchObject({ chartKey: 'fixture-bar' })
    expect(validateChartInspectorTargets(targets)).toEqual(targets)

    const bounded: readonly ChartInspectorTarget[] = buildChartInspectorTargets('fixture-bar', [
      { index: 0, label: 'x'.repeat(200) },
    ])
    expect(bounded.find((target: ChartInspectorTarget): boolean => target.id === 'chart.series.0')?.label).toBe('Series 0')
  })

  it('rejects invalid, unavailable, duplicate, unbounded or mismatched targets', (): void => {
    const valid: ChartInspectorTarget = { id: 'chart.series.0', label: 'Series 0: Bar plans', chartKey: 'fixture-bar', seriesIndex: 0 }
    expect(validateChartInspectorTargets([valid])).toEqual([valid])
    const invalid: unknown[] = [
      null,
      [null],
      [{ ...valid, id: 'chart.unknown' }],
      [{ ...valid, extra: true }],
      [{ ...valid, label: '<unsafe>' }],
      [{ ...valid, label: '' }],
      [{ ...valid, label: 'x'.repeat(121) }],
      [{ ...valid, chartKey: 'Bad Key' }],
      [{ ...valid, seriesIndex: 1 }],
      [{ ...valid, chartKey: undefined }],
      [{ id: 'chart.surface', label: 'Chart surface', chartKey: 'fixture-bar', seriesIndex: 0 }],
      [valid, valid],
      Array.from({ length: CHART_INSPECTOR_TARGET_LIMIT + 1 }, (_value: unknown, index: number): ChartInspectorTarget => ({
        id: `chart.series.${index}`, label: `Series ${index}`, chartKey: 'fixture-bar', seriesIndex: index,
      })),
    ]
    for (const candidate of invalid) expect(validateChartInspectorTargets(candidate), JSON.stringify(candidate).slice(0, 120)).toBeNull()

    const targets: readonly ChartInspectorTarget[] = buildChartInspectorTargets('fixture-bar', [{ index: 0, label: 'Bar plans' }])
    expect(resolveChartInspectorTargetChoice(targets, { id: 'chart.series.0', chartKey: 'fixture-bar' })).toMatchObject({ id: 'chart.series.0' })
    expect(resolveChartInspectorTargetChoice(targets, { id: 'chart.series.0', chartKey: 'other-chart' })).toBeNull()
    expect(resolveChartInspectorTargetChoice(targets, { id: 'chart.series.1', chartKey: 'fixture-bar' })).toBeNull()
    expect(resolveChartInspectorTargetChoice(targets, { id: 'chart.unknown' })).toBeNull()
    expect(resolveChartInspectorTargetChoice(targets, { id: 'chart.surface', extra: true })).toBeNull()
  })

  it('validates structured chart targets in Inspector events only on chart-surface scopes', (): void => {
    const chartTargets: readonly ChartInspectorTarget[] = buildChartInspectorTargets('fixture-line', [{ index: 0, label: 'Line value' }])
    const valid: unknown = { type: 'ftb:inspector:select', protocolVersion: INSPECTOR_PROTOCOL_VERSION, target: evidence({ chartTargets }) }
    expect(isInspectorEvent(valid)).toBe(true)
    expect(isInspectorEvent({ type: 'ftb:inspector:hover', protocolVersion: INSPECTOR_PROTOCOL_VERSION, target: evidence({ chartTargets }) })).toBe(true)
    expect(isInspectorEvent({ type: 'ftb:inspector:select', protocolVersion: INSPECTOR_PROTOCOL_VERSION, target: evidence({ targetScope: { kind: 'table-container' }, chartTargets }) })).toBe(false)
    expect(isInspectorEvent({ type: 'ftb:inspector:select', protocolVersion: INSPECTOR_PROTOCOL_VERSION, target: evidence({ targetScope: undefined, chartTargets }) })).toBe(false)
    expect(isInspectorEvent({ type: 'ftb:inspector:select', protocolVersion: INSPECTOR_PROTOCOL_VERSION, target: evidence() })).toBe(false)
    expect(isInspectorEvent({ type: 'ftb:inspector:select', protocolVersion: INSPECTOR_PROTOCOL_VERSION, target: { ...evidence(), chartTargets: 'nope' } })).toBe(false)
    expect(isInspectorEvent({ type: 'ftb:inspector:select', protocolVersion: INSPECTOR_PROTOCOL_VERSION, target: evidence({ chartTargets: [] }) })).toBe(false)
  })
})
