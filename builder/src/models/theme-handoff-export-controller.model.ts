import type { ComputedRef, Ref } from 'vue'
import type { ThemeExportHandoffFeatures } from '@/models/theme-export-handoff-features.model'
import type { ThemeExportProviderMode } from '@/models/theme-export-provider-mode.model'

export type ThemeHandoffExportController = {
  readonly mode: Ref<ThemeExportProviderMode>
  readonly status: Ref<string>
  readonly features: ComputedRef<ThemeExportHandoffFeatures>
  readonly providerOutput: ComputedRef<string>
  readonly providerLabel: ComputedRef<string>
  readonly providerFilename: ComputedRef<string>
  readonly guidance: ComputedRef<string>
  readonly copyProvider: () => Promise<void>
  readonly downloadProvider: () => void
  readonly copyGuidance: () => Promise<void>
  readonly downloadGuidance: () => void
}
