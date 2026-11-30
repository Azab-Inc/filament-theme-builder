export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value))
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((entry: unknown): unknown => canonicalize(entry))
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).sort(([left]: [string, unknown], [right]: [string, unknown]): number => left.localeCompare(right)).map(([key, entry]: [string, unknown]): [string, unknown] => [key, canonicalize(entry)]))
  }
  return value
}
