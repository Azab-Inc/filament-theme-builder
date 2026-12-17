import type { ContrastGuidance } from '@/models/contrast-guidance.model'
import type { CoverageManifestResult } from '@/models/coverage-manifest-result.model'
import type { ThemeMode } from '@/models/foundations.model'
import type { ThemeRelayIntent } from '@/models/theme-relay-intent.model'
import type { ThemeValue } from '@/models/theme.model'

export type ThemeRelayReadResult = {
  themeId: string
  revision: number
  mode: ThemeMode | 'shared'
  target: ThemeRelayIntent['target']
  effective: ThemeValue | null
  provenance: 'explicit' | 'inherited' | 'registry-default' | 'unresolved' | 'derived'
  contrast?: ContrastGuidance
  coverage?: CoverageManifestResult
}
