import type { FilamentRegistry } from '@/models/theme-registry.model'
import type { SemanticRequest } from '@/models/theme-lock-semantic-request.model'
import { semanticLockRequest } from '@/utils/theme-lock-adapters'
import { validateThemeOverride } from '@/utils/theme-override-validation'

export function validSemanticLockValue(identity: string, value: unknown, registry: FilamentRegistry): boolean {
  const request: SemanticRequest | null = semanticLockRequest(identity)
  if (!request || (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean')) return false
  return validateThemeOverride({ ...request, value }, registry).valid
}
