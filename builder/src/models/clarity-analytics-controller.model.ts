import type { ComputedRef, Ref } from 'vue'
import type { AnalyticsConfig } from '@/models/analytics-config.model'
import type { AnalyticsConsent } from '@/models/analytics-consent.model'

export type ClarityAnalyticsController = {
  readonly config: Ref<AnalyticsConfig | null>
  readonly consent: Ref<AnalyticsConsent | null>
  readonly bannerVisible: ComputedRef<boolean>
  readonly accept: () => void
  readonly decline: () => void
}
