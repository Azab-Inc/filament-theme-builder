import type { CoverageManifestEntry } from '@/models/coverage-manifest-entry.model'

export type CoverageManifest = {
  schema: 'filament-visual-coverage@1'
  minimumSupportedFilament: string
  latestTestedFilament: string
  entries: readonly CoverageManifestEntry[]
}
