import { createHash } from 'node:crypto'

const outputs = Object.freeze({
  snippet: 'filament-panel-provider-snippet.php',
  'complete-example': 'filament-admin-panel-provider-example.php',
  guidance: 'filament-theme-installation-guidance.txt',
})

export function findHandoffExportRead(value, depth = 0) {
  if (depth > 8) return undefined
  if (typeof value === 'string') {
    if (value.length > 1_500_000) return undefined
    try { return findHandoffExportRead(JSON.parse(value), depth + 1) } catch { return undefined }
  }
  if (!value || typeof value !== 'object') return undefined
  const result = value.export
  if (result && typeof result === 'object'
    && typeof result.themeId === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(result.themeId)
    && typeof result.output === 'string' && Object.hasOwn(outputs, result.output)
    && result.filename === outputs[result.output]) {
    const isGuidance = result.output === 'guidance'
    const text = isGuidance ? result.guidance : result.php
    const optionsValid = !isGuidance || (['vanilla', 'tailwind'].includes(result.syntax) && ['minimal', 'fully-explicit'].includes(result.strategy))
    if (optionsValid && typeof text === 'string' && text.length <= 1_048_576) {
      const bytes = Buffer.byteLength(text)
      if (bytes <= 1_048_576) {
        return {
          themeId: result.themeId,
          output: result.output,
          filename: result.filename,
          ...(isGuidance ? { syntax: result.syntax, strategy: result.strategy } : {}),
          textBytes: bytes,
          textSha256: createHash('sha256').update(text).digest('hex'),
        }
      }
    }
  }
  for (const entry of Object.values(value).slice(0, 256)) {
    const found = findHandoffExportRead(entry, depth + 1)
    if (found) return found
  }
  return undefined
}
