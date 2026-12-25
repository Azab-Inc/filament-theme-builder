import type { ThemeHandoffExportRequest } from '@/models/theme-handoff-export-request.model'
import type { ThemeHandoffExportOutput } from '@/models/theme-handoff-export-output.model'
import type { ThemeExportOptions } from '@/models/theme-export-options.model'
import { parseThemeExportOptions } from '@/utils/theme-export-options-validation'

const OUTPUTS: readonly ThemeHandoffExportOutput[] = ['snippet', 'complete-example', 'guidance']
const DEFAULT_OPTIONS: ThemeExportOptions = { syntax: 'vanilla', strategy: 'minimal' }

export function parseThemeHandoffExportRequest(raw: string): ThemeHandoffExportRequest | null {
  if (raw.length > 1_048_576) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null
    const input: Record<string, unknown> = value as Record<string, unknown>
    if (input.schemaVersion !== 1 || input.kind !== 'theme-handoff-export' || typeof input.output !== 'string' || !OUTPUTS.includes(input.output as ThemeHandoffExportOutput)) return null
    const output: ThemeHandoffExportOutput = input.output as ThemeHandoffExportOutput
    const keys: string[] = Object.keys(input)
    if (output !== 'guidance') {
      return keys.length === 3 ? { output, options: { ...DEFAULT_OPTIONS } } : null
    }
    const allowed: string[] = ['schemaVersion', 'kind', 'output', 'syntax', 'strategy']
    if (keys.some((key: string): boolean => !allowed.includes(key))) return null
    const options: ThemeExportOptions = parseThemeExportOptions({
      syntax: input.syntax === undefined ? 'vanilla' : input.syntax,
      strategy: input.strategy === undefined ? 'minimal' : input.strategy,
    })
    return { output, options }
  } catch {
    return null
  }
}
