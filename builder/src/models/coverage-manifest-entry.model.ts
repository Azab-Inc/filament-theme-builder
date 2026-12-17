import type { CoverageFamily } from '@/models/coverage-family.model'
import type { CoverageStatus } from '@/models/coverage-status.model'

export type CoverageManifestEntry = {
  id: string
  family: CoverageFamily
  status: CoverageStatus
  registryRefs: readonly string[]
  showcaseRefs: readonly string[]
  evidence: string
}
