import { computed, ref, getCurrentScope, onScopeDispose, type ComputedRef, type Ref } from 'vue'
import type { AnalyticsConfig } from '@/models/analytics-config.model'
import type { AnalyticsConsent } from '@/models/analytics-consent.model'
import type { ClarityAnalyticsController } from '@/models/clarity-analytics-controller.model'
import { useClarityRuntime } from '@/composables/use-clarity-runtime'
import { parseAnalyticsConfig } from '@/utils/analytics-config-validator'
import { parseAnalyticsConsent } from '@/utils/analytics-consent-value'
import { ANALYTICS_CONFIG_ENDPOINT, ANALYTICS_CONSENT_STORAGE_KEY } from '@/utils/clarity-analytics-constants'

function consentStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

function readStoredConsent(): AnalyticsConsent | null {
  const storage: Storage | null = consentStorage()
  if (!storage) return null
  try {
    return parseAnalyticsConsent(storage.getItem(ANALYTICS_CONSENT_STORAGE_KEY))
  } catch {
    return null
  }
}

function writeConsent(value: AnalyticsConsent): void {
  const storage: Storage | null = consentStorage()
  if (!storage) return
  try {
    storage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, value)
  } catch {
    // Storage can be unavailable in privacy modes; the in-memory choice still applies.
  }
}

async function fetchAnalyticsConfig(): Promise<AnalyticsConfig | null> {
  if (typeof fetch !== 'function') return null
  try {
    const response: Response = await fetch(ANALYTICS_CONFIG_ENDPOINT, {
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) return null
    const payload: unknown = await response.json()
    return parseAnalyticsConfig(payload)
  } catch {
    return null
  }
}

export function useClarityAnalytics(): ClarityAnalyticsController {
  const config: Ref<AnalyticsConfig | null> = ref(null)
  const consent: Ref<AnalyticsConsent | null> = ref(readStoredConsent())
  const bannerVisible: ComputedRef<boolean> = computed(
    (): boolean => config.value?.enabled === true && consent.value === null,
  )
  const runtime: ReturnType<typeof useClarityRuntime> = useClarityRuntime()

  function accept(): void {
    const active: AnalyticsConfig | null = config.value
    if (!active?.enabled || active.projectId === null || consent.value === 'granted') return
    consent.value = 'granted'
    writeConsent('granted')
    runtime.activate(active.projectId)
  }

  function decline(): void {
    if (consent.value === 'denied') return
    consent.value = 'denied'
    writeConsent('denied')
    runtime.deactivate()
  }

  let disposed: boolean = false
  function synchronize(): void {
    consent.value = readStoredConsent()
    if (consent.value === 'granted' && config.value?.projectId) runtime.activate(config.value.projectId)
    else runtime.deactivate()
  }
  function changed(event: StorageEvent): void {
    if (event.key === null || event.key === ANALYTICS_CONSENT_STORAGE_KEY) synchronize()
  }
  if (getCurrentScope()) {
    window.addEventListener('storage', changed)
    window.addEventListener('pageshow', synchronize)
    onScopeDispose((): void => {
      disposed = true
      window.removeEventListener('storage', changed)
      window.removeEventListener('pageshow', synchronize)
      runtime.deactivate()
    })
  }
  void fetchAnalyticsConfig().then((loaded: AnalyticsConfig | null): void => {
    if (disposed) return
    config.value = loaded
    synchronize()
  })
  return { config, consent, bannerVisible, accept, decline }
}
