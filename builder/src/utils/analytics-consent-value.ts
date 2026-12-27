import type { AnalyticsConsent } from '@/models/analytics-consent.model'

export function parseAnalyticsConsent(value: unknown): AnalyticsConsent | null {
  return value === 'granted' || value === 'denied' ? value : null
}
