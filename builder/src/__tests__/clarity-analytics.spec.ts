import { flushPromises } from '@vue/test-utils'
import { effectScope, type EffectScope } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useClarityAnalytics } from '@/composables/use-clarity-analytics'
import type { ClarityAnalyticsController } from '@/models/clarity-analytics-controller.model'
import { ANALYTICS_CONSENT_STORAGE_KEY } from '@/utils/clarity-analytics-constants'

const PROJECT_ID: string = 'abc123def4'
const ENABLED_CONFIG: unknown = { version: 1, enabled: true, projectId: PROJECT_ID }
const DISABLED_CONFIG: unknown = { version: 1, enabled: false, projectId: null }

function jsonResponse(body: unknown, status: number = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const frameSelector: string = 'iframe[data-ftb-clarity]'

function resetClarityGlobals(): void {
  document.querySelectorAll('[data-ftb-clarity]').forEach((script: Element): void => script.remove())
  delete (window as Window & { clarity?: unknown }).clarity
}

async function load(config: unknown): Promise<ClarityAnalyticsController> {
  vi.stubGlobal('fetch', vi.fn(async (): Promise<Response> => jsonResponse(config)))
  const controller: ClarityAnalyticsController = useClarityAnalytics()
  await flushPromises()
  return controller
}

describe('Clarity analytics consent controller', (): void => {
  beforeEach((): void => {
    localStorage.clear()
    resetClarityGlobals()
  })

  afterEach((): void => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    localStorage.clear()
    resetClarityGlobals()
  })

  it('stays disabled and loads nothing when deployment configuration is absent', async (): Promise<void> => {
    const fetchMock: ReturnType<typeof vi.fn> = vi.fn(async (): Promise<Response> => jsonResponse(DISABLED_CONFIG))
    vi.stubGlobal('fetch', fetchMock)

    const controller: ClarityAnalyticsController = useClarityAnalytics()
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledWith('/api/analytics-config', expect.objectContaining({ cache: 'no-store' }))
    expect(controller.config.value).toEqual({ enabled: false, projectId: null })
    expect(controller.bannerVisible.value).toBe(false)
    expect(document.querySelector('script[data-ftb-clarity]')).toBeNull()
    expect((window as Window & { clarity?: unknown }).clarity).toBeUndefined()

    controller.accept()
    expect(document.querySelector('script[data-ftb-clarity]')).toBeNull()
  })

  it('fails closed when the configuration request fails or is malformed', async (): Promise<void> => {
    vi.stubGlobal('fetch', vi.fn(async (): Promise<Response> => { throw new Error('offline') }))
    const offline: ClarityAnalyticsController = useClarityAnalytics()
    await flushPromises()
    expect(offline.config.value).toBeNull()
    expect(offline.bannerVisible.value).toBe(false)

    const malformed: ClarityAnalyticsController = await load({ version: 1, enabled: true, projectId: '../evil' })
    expect(malformed.config.value).toBeNull()
    expect(malformed.bannerVisible.value).toBe(false)
    expect(document.querySelector('script[data-ftb-clarity]')).toBeNull()

    vi.stubGlobal('fetch', vi.fn(async (): Promise<Response> => new Response('nope', { status: 500 })))
    const serverError: ClarityAnalyticsController = useClarityAnalytics()
    await flushPromises()
    expect(serverError.config.value).toBeNull()
  })

  it('shows disclosure first and loads no Clarity script until analytics is accepted', async (): Promise<void> => {
    const controller: ClarityAnalyticsController = await load(ENABLED_CONFIG)

    expect(controller.bannerVisible.value).toBe(true)
    expect(controller.consent.value).toBeNull()
    expect(document.querySelector('script[data-ftb-clarity]')).toBeNull()
    expect((window as Window & { clarity?: unknown }).clarity).toBeUndefined()

    controller.decline()

    expect(controller.consent.value).toBe('denied')
    expect(controller.bannerVisible.value).toBe(false)
    expect(localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY)).toBe('denied')
    expect(document.querySelector('script[data-ftb-clarity]')).toBeNull()
    expect((window as Window & { clarity?: unknown }).clarity).toBeUndefined()
  })

  it('remembers a declined choice and still loads nothing on the next visit', async (): Promise<void> => {
    localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, 'denied')
    const controller: ClarityAnalyticsController = await load(ENABLED_CONFIG)

    expect(controller.consent.value).toBe('denied')
    expect(controller.bannerVisible.value).toBe(false)
    expect(document.querySelector('script[data-ftb-clarity]')).toBeNull()
  })

  it('loads one Clarity tag with denied ad storage and granted analytics after explicit acceptance', async (): Promise<void> => {
    const controller: ClarityAnalyticsController = await load(ENABLED_CONFIG)

    controller.accept()
    controller.accept()

    expect(controller.consent.value).toBe('granted')
    expect(controller.bannerVisible.value).toBe(false)
    expect(localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY)).toBe('granted')
    expect(document.querySelectorAll(frameSelector)).toHaveLength(1)
    expect(document.querySelector(frameSelector)?.getAttribute('sandbox')).toBe('allow-scripts')
    expect(document.querySelector(frameSelector)?.getAttribute('referrerpolicy')).toBe('no-referrer')
    expect(window).not.toHaveProperty('clarity')
  })

  it('restores a previously granted choice and signals consent on load', async (): Promise<void> => {
    localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, 'granted')

    const controller: ClarityAnalyticsController = await load(ENABLED_CONFIG)

    expect(controller.consent.value).toBe('granted')
    expect(controller.bannerVisible.value).toBe(false)
    expect(document.querySelectorAll(frameSelector)).toHaveLength(1)
  })

  it('destroys the isolated runtime on withdrawal', async (): Promise<void> => {
    const controller: ClarityAnalyticsController = await load(ENABLED_CONFIG)
    controller.accept()

    controller.decline()

    expect(controller.consent.value).toBe('denied')
    expect(localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY)).toBe('denied')
    expect(document.querySelector(frameSelector)).toBeNull()
  })

  it('ignores tampered stored consent values and asks again', async (): Promise<void> => {
    localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, 'always')

    const controller: ClarityAnalyticsController = await load(ENABLED_CONFIG)

    expect(controller.consent.value).toBeNull()
    expect(controller.bannerVisible.value).toBe(true)
    expect(document.querySelector('script[data-ftb-clarity]')).toBeNull()
  })

  it('rechecks consent after delayed configuration and stops listening on disposal', async (): Promise<void> => {
    localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, 'granted')
    vi.stubGlobal('fetch', vi.fn(async (): Promise<Response> => jsonResponse(ENABLED_CONFIG)))
    const scope: EffectScope = effectScope()
    const controller: ClarityAnalyticsController | undefined = scope.run(useClarityAnalytics)
    localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, 'denied')
    await flushPromises()
    expect(controller?.consent.value).toBe('denied')
    expect(document.querySelector(frameSelector)).toBeNull()
    scope.stop()
    localStorage.clear()
    window.dispatchEvent(new StorageEvent('storage'))
    expect(controller?.consent.value).toBe('denied')
  })
})
