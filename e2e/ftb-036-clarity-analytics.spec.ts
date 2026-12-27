import { expect, test, type Response, type FrameLocator, type Locator, type Page, type Request, type Route } from '@playwright/test'
import { resetBuilderStorageOnce } from './support/reset-builder-storage'
import { builderBaseUrl, composeBaseUrl } from './urls'
import { openHandoff, openToolbarMenu } from './support/toolbar'
import { journeyBudget } from './support/verification-timeouts'

test.setTimeout(journeyBudget.multiSurface)

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the canonical Compose stack')

const projectId: string = 'abc123def4'
const consentKey: string = 'ftb-analytics-consent'

async function mockEnabledConfig(page: Page): Promise<void> {
  await page.route('**/api/analytics-config', (route: Route): Promise<void> => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ version: 1, enabled: true, projectId }),
  }))
}

async function mockClarity(page: Page): Promise<string[]> {
  const requests: string[] = []
  page.on('request', (request: Request): void => {
    if (request.url().includes('clarity.ms')) requests.push(request.url())
  })
  await page.route('https://**.clarity.ms/**', (route: Route): Promise<void> => route.fulfill({
    status: 200,
    contentType: 'application/javascript',
    body: `(() => {
      const queued = window.clarity.q.map(args => Array.from(args));
      window.probe = [document.referrer, location.href, document.body?.textContent];
      for (const read of [() => parent.document, () => parent.frames[0].document, () => parent.location.href, () => localStorage.length, () => document.cookie]) {
        try { read(); window.probe.push('ACCESSIBLE') } catch { window.probe.push('blocked') }
      }
      window.__clarityCalls = queued;
      window.clarity = (...args) => { window.__clarityCalls.push(args); };
    })();`,
  }))
  return requests
}

test.describe('FTB-036 Microsoft Clarity privacy controls', (): void => {
  test('stays off by default on the local Compose stack', async ({ page }: { page: Page }): Promise<void> => {
    await page.addInitScript(resetBuilderStorageOnce)
    const requests: string[] = []
    page.on('request', (request: Request): void => {
      if (request.url().includes('clarity.ms')) requests.push(request.url())
    })
    const configRequest: Promise<Response> = page.waitForResponse(`${composeBaseUrl}/api/analytics-config`)
    await page.goto(builderBaseUrl)
    const config: Response = await configRequest
    expect(config.frame()).toBe(page.mainFrame())
    expect(config.ok()).toBeTruthy()
    expect(await config.json()).toEqual({ version: 1, enabled: false, projectId: null })

    await expect(page.getByRole('heading', { name: 'Filament Theme Builder' })).toBeVisible()
    await expect(page.locator('[data-analytics-consent]')).toHaveCount(0)
    await expect(page.locator('script[data-ftb-clarity]')).toHaveCount(0)
    expect(await page.evaluate((): unknown => (window as Window & { clarity?: unknown }).clarity)).toBeUndefined()
    expect(requests).toEqual([])
    await expect(page.locator('iframe[data-ftb-clarity]')).toHaveCount(0)
  })

  test('discloses analytics before loading, honors decline across visits, and masks editor content', async ({ page }: { page: Page }): Promise<void> => {
    await page.addInitScript(resetBuilderStorageOnce)
    await mockEnabledConfig(page)
    const requests: string[] = await mockClarity(page)

    await page.goto(builderBaseUrl)
    const banner: Locator = page.locator('[data-analytics-consent]')
    await expect(banner).toBeVisible()
    await expect(banner).toContainText('Microsoft Clarity')
    await expect(banner).toContainText('off unless you accept')
    await expect(banner).toContainText('masked')
    await expect(page.locator('script[data-ftb-clarity]')).toHaveCount(0)
    expect(requests).toEqual([])

    await page.getByRole('button', { name: 'Decline analytics' }).click()
    await expect(banner).toHaveCount(0)
    expect(await page.evaluate((key: string): string | null => localStorage.getItem(key), consentKey)).toBe('denied')
    expect(requests).toEqual([])

    await page.reload()
    await expect(page.getByRole('heading', { name: 'Filament Theme Builder' })).toBeVisible()
    await expect(page.locator('[data-analytics-consent]')).toHaveCount(0)
    expect(requests).toEqual([])

    await page.getByRole('tab', { name: 'Advanced' }).click()
    await page.locator('#advanced-custom-css').fill(':root { --ftb-palette-primary-500: rgb(7, 8, 9); }')
    await expect(page.locator('[data-editor-content]')).toHaveAttribute('data-clarity-mask', 'true')
    await expect(page.locator('#editor-panel-advanced')).toHaveAttribute('data-clarity-mask', 'true')
    await expect(page.locator('[data-preview-viewport]')).toHaveAttribute('data-clarity-mask', 'true')
    await expect(page.locator('iframe[title="Filament preview"]').locator('xpath=ancestor::*[@data-clarity-mask="true"]').first()).toBeVisible()
    const frame: FrameLocator = page.frameLocator('iframe[title="Filament preview"]')
    await expect.poll(async (): Promise<string | null> => frame.locator('html').getAttribute('data-clarity-mask')).toBe('true')
  })

  test('loads one Clarity tag only after acceptance, masks generated export output, and allows withdrawal', async ({ page }: { page: Page }): Promise<void> => {
    await page.addInitScript(resetBuilderStorageOnce)
    await mockEnabledConfig(page)
    const requests: string[] = await mockClarity(page)

    await page.goto(`${builderBaseUrl}/?preview=sentinel-url`)
    await expect(page.locator('[data-analytics-consent]')).toBeVisible()
    await page.getByRole('tab', {name:'Advanced'}).click()
    await page.locator('#advanced-custom-css').fill('.sentinel-css { color: red; }')
    await expect.poll((): Promise<string | null> => page.frameLocator('[data-editor-iframe]').locator('#ftb-managed-theme').textContent()).toContain('sentinel-css')
    await page.evaluate((): void => {
      document.body.append('sentinel-name sentinel-share sentinel-pair')
      localStorage.setItem('test-secret','sentinel-storage')
    })
    await page.getByRole('button', { name: 'Accept analytics' }).click()

    await expect.poll((): number => requests.length).toBe(1)
    expect(requests[0]).toBe(`https://www.clarity.ms/tag/${projectId}`)
    const isolated: Locator = page.frameLocator('iframe[data-ftb-clarity]').locator('html')
    await expect.poll((): Promise<boolean> => isolated.evaluate((): boolean => 'probe' in window)).toBe(true)
    const probe: string[] = await isolated.evaluate((): string[] => (window as Window & {probe:string[]}).probe)
    expect(probe[0]).toBe('')
    expect(probe.slice(3)).toEqual(Array(5).fill('blocked'))
    expect(JSON.stringify(probe)).not.toContain('sentinel-')
    expect(await page.evaluate((): boolean => 'clarity' in window)).toBe(false)
    expect(await page.evaluate((key: string): string | null => localStorage.getItem(key), consentKey)).toBe('granted')
    await test.step('Only allowlisted events enter the sandbox', async (): Promise<void> => {
      await openHandoff(page)
      await expect.poll(async (): Promise<unknown> => isolated.evaluate((): unknown => (window as Window & {__clarityCalls:unknown}).__clarityCalls))
        .toEqual([['consentv2',{ad_Storage:'denied', analytics_Storage:'granted'}],['event','builder_open'],['event','export_open']])
    })
    await expect(page.locator('dialog.theme-export-handoff-dialog')).toHaveAttribute('data-clarity-mask', 'true')
    await page.getByRole('button', { name: 'Close export handoff' }).click()

    const other: Page = await page.context().newPage()
    await mockEnabledConfig(other)
    await mockClarity(other)
    await other.goto(builderBaseUrl)
    await expect(other.locator('iframe[data-ftb-clarity]')).toHaveCount(1)
    await openToolbarMenu(page, 'Theme tools')
    await page.getByRole('button', { name: 'Privacy settings' }).click()
    const settings: Locator = page.locator('[role="dialog"][aria-label="Privacy settings"]')
    await expect(settings).toContainText('Analytics is on')
    await settings.getByRole('button', { name: 'Turn off analytics' }).click()
    await expect(other.locator('iframe[data-ftb-clarity]')).toHaveCount(0)
    await other.close()
    await expect(page.locator('iframe[data-ftb-clarity]')).toHaveCount(0)
    expect(await page.evaluate((key: string): string | null => localStorage.getItem(key), consentKey)).toBe('denied')

    await page.reload()
    await expect(page.getByRole('heading', { name: 'Filament Theme Builder' })).toBeVisible()
    await expect(page.locator('[data-analytics-consent]')).toHaveCount(0)
    await expect(page.locator('script[data-ftb-clarity]')).toHaveCount(0)
    expect(requests).toHaveLength(1)
  })
})
