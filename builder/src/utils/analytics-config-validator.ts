import type { AnalyticsConfig } from '@/models/analytics-config.model'
import { isValidClarityProjectId } from '@/utils/clarity-project-id'

const ANALYTICS_CONFIG_VERSION: number = 1

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseAnalyticsConfig(payload: unknown): AnalyticsConfig | null {
  if (!isRecord(payload) || payload.version !== ANALYTICS_CONFIG_VERSION) return null
  if (typeof payload.enabled !== 'boolean') return null
  if (payload.enabled) {
    return isValidClarityProjectId(payload.projectId)
      ? { enabled: true, projectId: payload.projectId }
      : null
  }
  return payload.projectId === null ? { enabled: false, projectId: null } : null
}
