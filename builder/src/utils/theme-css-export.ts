import type { ThemeStateInput } from '@/models/theme.model'
import type { ThemeCssExportResult } from '@/models/theme-css-export-result.model'
import type { ThemeExportOptions } from '@/models/theme-export-options.model'
import { parseThemeExportOptions } from '@/utils/theme-export-options-validation'
import { materializeThemeExport } from '@/utils/fully-explicit-theme-export'
import { renderTailwindCss } from '@/utils/tailwind-css-export'
import { exportVanillaCss } from '@/utils/vanilla-css-export'

export function exportThemeCss(theme: Readonly<ThemeStateInput>, options: unknown = { syntax: 'vanilla', strategy: 'minimal' }): ThemeCssExportResult {
  const selected: ThemeExportOptions = parseThemeExportOptions(options)
  const source: ReturnType<typeof exportVanillaCss> = exportVanillaCss(selected.strategy === 'fully-explicit' ? materializeThemeExport(theme) : theme)
  const warnings: string[] = source.errors.filter((error: string): boolean => /unsupported|non-css|unknown named/i.test(error))
  if (!source.css) return { ...source, warnings }
  if (selected.syntax === 'vanilla') return { ...source, warnings }
  try { return { css: renderTailwindCss(source.css), errors: source.errors, warnings } }
  catch (error: unknown) {
    const message: string = error instanceof Error ? error.message : 'unsupported_tailwind_transformation'
    return { css: '', errors: [...source.errors, message], warnings: [...warnings, `Unsupported Tailwind transformation: ${message}`] }
  }
}
