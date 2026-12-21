import type { RegistryControlKind } from '@/models/registry-control-kind.model'
import type { RegistryCoverageStatus } from '@/models/registry-coverage-status.model'

export type ComponentInventoryEntry = {
  id: string
  registryRefs: readonly string[]
  selectors: readonly string[]
  coverageStatus: RegistryCoverageStatus
  acceptance: 'verified' | 'open' | 'blocked' | 'not-applicable'
  mechanism: readonly RegistryControlKind[]
  declaredRoots: string
  variantAxes: string
  declaredStates: readonly string[]
  source: string
  gap: string
}
