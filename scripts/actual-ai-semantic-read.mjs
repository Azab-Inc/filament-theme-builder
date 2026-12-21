// Bounded diagnostics for schema-validated semantic color read envelopes.
export function findSemanticRead(value, depth = 0) {
  if (depth > 8) return undefined
  if (typeof value === 'string') {
    if (value.length > 1_500_000) return undefined
    try { return findSemanticRead(JSON.parse(value), depth + 1) } catch { return undefined }
  }
  if (!value || typeof value !== 'object') return undefined
  const read = value.read
  if (read?.target?.kind === 'semantic' && ['light', 'dark'].includes(read.mode) && typeof read.effective === 'string' && /^#[\da-f]{6}$/i.test(read.effective)) {
    const target = {}
    for (const key of ['kind', 'targetId', 'controlId', 'scope', 'componentId', 'variantId', 'stateId']) {
      if (typeof read.target[key] === 'string' && /^[a-zA-Z0-9_.-]{1,120}$/.test(read.target[key])) target[key] = read.target[key]
    }
    return { target, mode: read.mode, effective: read.effective, provenance: ['explicit', 'inherited', 'registry-default'].includes(read.provenance) ? read.provenance : 'unknown' }
  }
  for (const entry of Object.values(value).slice(0, 256)) {
    const result = findSemanticRead(entry, depth + 1)
    if (result) return result
  }
  return undefined
}
