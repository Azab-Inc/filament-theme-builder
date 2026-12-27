const CLARITY_PROJECT_ID_PATTERN: RegExp = /^[A-Za-z0-9]{6,32}$/

export function isValidClarityProjectId(value: unknown): value is string {
  return typeof value === 'string' && CLARITY_PROJECT_ID_PATTERN.test(value)
}
