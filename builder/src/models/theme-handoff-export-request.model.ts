import type { ThemeExportOptions } from '@/models/theme-export-options.model'
import type { ThemeHandoffExportOutput } from '@/models/theme-handoff-export-output.model'

export type ThemeHandoffExportRequest = {
  readonly output: ThemeHandoffExportOutput
  readonly options: ThemeExportOptions
}
