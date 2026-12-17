import type { CoverageManifestResult } from '@/models/coverage-manifest-result.model'
import type { FilamentRegistry } from '@/models/theme-registry.model'
import coverageManifestMarkdown from '@/registry/coverage-manifest.md?raw'
import { createThemeRegistry } from '@/registry/theme-registry'
import { buildCoverageManifestResult, parseCoverageManifest } from '@/utils/coverage-manifest'

export function loadCoverageManifest(): CoverageManifestResult {
  const registry: FilamentRegistry = createThemeRegistry()
  return buildCoverageManifestResult(parseCoverageManifest(coverageManifestMarkdown), registry)
}
