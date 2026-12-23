import type { ThemeExportOptions } from '@/models/theme-export-options.model'

export function parseThemeExportOptions(value: unknown): ThemeExportOptions {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalid_export_options')
  const keys: string[] = Object.keys(value)
  if (keys.length !== 2 || !keys.includes('syntax') || !keys.includes('strategy')) throw new Error('invalid_export_options')
  const input: Record<string, unknown> = value as Record<string, unknown>
  if (input.syntax !== 'vanilla' && input.syntax !== 'tailwind') throw new Error('invalid_export_options')
  if (input.strategy !== 'minimal' && input.strategy !== 'fully-explicit') throw new Error('invalid_export_options')
  return { syntax: input.syntax, strategy: input.strategy }
}

export function parseThemeCssExportRequest(raw: string): ThemeExportOptions | null {
  if (raw.length > 1_048_576) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null
    const input: Record<string, unknown> = value as Record<string, unknown>
    if (Object.keys(input).length !== 4 || input.schemaVersion !== 1 || input.kind !== 'theme-css-export') return null
    return parseThemeExportOptions({ syntax: input.syntax, strategy: input.strategy })
  } catch { return null }
}
