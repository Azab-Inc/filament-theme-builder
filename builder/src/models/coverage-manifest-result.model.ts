import type { CoverageManifest } from '@/models/coverage-manifest.model'
import type { CoverageReadiness } from '@/models/coverage-readiness.model'

export type CoverageManifestResult = CoverageReadiness & {
  manifest: CoverageManifest
}
