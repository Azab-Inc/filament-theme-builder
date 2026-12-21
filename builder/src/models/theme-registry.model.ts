import type { ThemeValue } from '@/models/theme.model'
import type { RegistryPaddingTarget } from '@/models/padding-registry.model'
import type { RegistryControlKind } from '@/models/registry-control-kind.model'
import type { RegistryCoverageStatus } from '@/models/registry-coverage-status.model'
import type { ComponentInventoryEntry } from '@/models/component-inventory-entry.model'

export type RegistryValueType = 'color' | 'string' | 'number' | 'boolean'

export const SUPPORTED_PSEUDO_STATES = ['hover', 'focus'] as const

export type RegistryControlConstraints = {
  pattern?: RegExp | { source: string; flags: string }
  min?: number
  max?: number
}

export type RegistryControl = {
  id: string
  valueType: RegistryValueType
  constraints?: RegistryControlConstraints
  defaultValue?: ThemeValue
  globalValue?: 'primary'
  controlKind?: RegistryControlKind
  supportLevel?: 'verified' | 'unverified'
  projection?: readonly ('preview-css' | 'preview-renderer' | 'export-css' | 'export-php' | 'export-js')[]
}

export type RegistryEntry = {
  id: string
  label: string
  family: string
  selectors: readonly string[]
  controls: readonly RegistryControl[]
  variants: readonly string[]
  states: readonly string[]
  filamentCompatibility: string
  requiredTargetId?: string
  paddingTargets?: readonly RegistryPaddingTarget[]
  coverageStatus?: RegistryCoverageStatus
  variantSelectors?: Readonly<Record<string, string>>
  stateSelectors?: Readonly<Record<string, string>>
  variantAxis?: 'color' | 'size' | 'layout' | 'chart-type' | 'state' | 'custom'
  selectorAliases?: Readonly<Record<string, string>>
}

export type FilamentRegistry = {
  entries: readonly RegistryEntry[]
  inventory?: readonly ComponentInventoryEntry[]
}

export type RegistryLookupEvidence = {
  selectors: string[]
  filamentVersion: string
}

export type RegistryLookupResult =
  | { status: 'matched'; entry: RegistryEntry }
  | { status: 'no-match' }
  | { status: 'ambiguous'; candidateIds: string[] }
  | { status: 'incompatible'; required: string }
