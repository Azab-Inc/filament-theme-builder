import { createHash } from 'node:crypto'

export function findCssExportRead(value, depth = 0) {
  if (depth > 8) return undefined
  if (typeof value === 'string') {
    if (value.length > 1_500_000) return undefined
    try { return findCssExportRead(JSON.parse(value), depth + 1) } catch { return undefined }
  }
  if (!value || typeof value !== 'object') return undefined
  const result = value.export
  if (result && typeof result === 'object' && typeof result.themeId === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(result.themeId)
    && ['vanilla', 'tailwind'].includes(result.syntax) && ['minimal', 'fully-explicit'].includes(result.strategy)
    && typeof result.css === 'string' && result.css.length <= 1_048_576 && Array.isArray(result.errors) && Array.isArray(result.warnings)) {
    const bytes = Buffer.byteLength(result.css)
    if (bytes > 1_048_576) return undefined
    return { themeId: result.themeId, syntax: result.syntax, strategy: result.strategy, cssBytes: bytes, cssSha256: createHash('sha256').update(result.css).digest('hex'), errorCount: result.errors.length, warningCount: result.warnings.length }
  }
  for (const entry of Object.values(value).slice(0, 256)) {
    const result = findCssExportRead(entry, depth + 1)
    if (result) return result
  }
  return undefined
}
