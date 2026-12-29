import type { CoverageManifestEntry } from '@/models/coverage-manifest-entry.model'

export type CoverageManifest = {
  schema: 'filament-visual-coverage'
  minimumSupportedFilament: string
  latestTestedFilament: string
  entries: readonly CoverageManifestEntry[]
}
