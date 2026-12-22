import { describe, expect, it } from 'vitest'
import { createThemeRegistry } from '@/registry/theme-registry'
import { nonTextTargetIds, registryCoverageTargetIds, textCoverageStatusById, textInventoryTargetIds } from '@/registry/theme-text-inventory'
import type { RegistryEntry, RegistryControl } from '@/models/theme-registry.model'

describe('sparkline coverage classification', (): void => {
  it('classifies the canvas target as non-text without removing its five appearance controls', (): void => {
    const target: string = 'dashboard.stats.sparkline'
    const entry: RegistryEntry | undefined = createThemeRegistry().entries.find((candidate: RegistryEntry): boolean => candidate.id === target)
    expect(entry?.selectors).toEqual(['.fi-wi-stats-overview-stat-chart'])
    expect(entry?.controls.map((control: RegistryControl): string => control.id)).toEqual(['background', 'border-color', 'border-width', 'line-tension', 'fill'])
    expect(registryCoverageTargetIds.filter((id: string): boolean => id === target)).toEqual([target])
    expect(nonTextTargetIds).toContain(target)
    expect(textInventoryTargetIds).not.toContain(target)
    expect(textCoverageStatusById[target]).toBe('non-text')
  })
})
