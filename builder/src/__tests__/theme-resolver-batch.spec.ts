import { describe, expect, it } from 'vitest'
import { createThemeRegistry } from '@/registry/theme-registry'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { resolveThemeValues } from '@/utils/theme-resolver'
import type { ThemeState, ThemeStateCurrent, ResolveRequest } from '@/models/theme.model'

describe('synchronous semantic resolution batches', (): void => {
  it('retains schema-1 filtering of invalid extra overrides', (): void => {
    const state: ThemeState = { schemaVersion: 1, colors: { primary: '#123456' } }
    Object.assign(state, { overrides: [{ targetId: 'dashboard.chart', controlId: 'point-radius', scope: 'global', value: -1 }, null] })
    expect(resolveThemeValues(state, createThemeRegistry(), [{ targetId: 'dashboard.chart', controlId: 'point-radius' }])).toEqual([{ status: 'resolved', value: 2, source: 'registry-default' }])
  })

  it('revalidates each new batch and preserves request-error precedence', (): void => {
    const state: ThemeStateCurrent = createDefaultCurrentThemeState()
    const requests: ResolveRequest[] = [{ targetId: 'dashboard.chart', controlId: 'point-radius' }, { targetId: 'unknown', controlId: 'unknown' }]
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    expect(resolveThemeValues(state, registry, requests)[0]).toMatchObject({ status: 'resolved', value: 2 })
    state.overrides = [{ targetId: 'dashboard.chart', controlId: 'point-radius', scope: 'global', value: 5 }]
    expect(resolveThemeValues(state, registry, requests)[0]).toMatchObject({ status: 'resolved', value: 5 })
    state.overrides[0]!.value = -1
    expect(resolveThemeValues(state, registry, requests)).toEqual([expect.objectContaining({ status: 'invalid-state' }), expect.objectContaining({ status: 'invalid-request' })])
  })
})
