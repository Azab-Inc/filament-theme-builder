import type { CoverageManifestCounts } from '@/models/coverage-manifest-counts.model'
import type { CoverageManifestGate } from '@/models/coverage-manifest-gate.model'

export type CoverageReadiness = {
  counts: CoverageManifestCounts
  gate: CoverageManifestGate
}
