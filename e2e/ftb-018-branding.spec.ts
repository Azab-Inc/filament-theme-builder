import { expect, test, type Browser, type BrowserContext, type Download, type Frame, type Locator, type Page, type Request, type Response, type Route } from '@playwright/test'
import { builderBaseUrl, demoBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'

test.beforeEach(async ({ page }: { page: Page }): Promise<void> => {
  await page.addInitScript((): void => {
    localStorage.setItem('ftb-onboarding-tour', JSON.stringify({ schemaVersion: 1, completedAt: '2026-11-19T00:00:00.000Z' }))
  })
})

test('branding controls preserve the draft while runtime preview refreshes', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto(builderBaseUrl)
  await page.getByRole('tab', { name: 'Branding', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Panel branding and runtime' })).toBeVisible()

  await page.getByRole('textbox', { name: 'App name' }).fill('Acme Admin')
  await expect(page.locator('iframe')).toHaveAttribute('src', /ftb_branding=/)
  await expect(page.getByRole('textbox', { name: 'App name' })).toHaveValue('Acme Admin')
  await page.waitForTimeout(350)
  await page.reload()
  await page.getByRole('tab', { name: 'Branding', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'App name' })).toHaveValue('Acme Admin')

  await page.getByRole('tab', { name: 'Foundations', exact: true }).click()
  await page.getByLabel('Dark mode', { exact: true }).click()
  await expect(page.getByTitle('Filament preview')).toBeVisible()
  await page.locator('summary[data-tour="exports"]').click()
  await expect(page.getByRole('button', { name: 'Export panel branding JSON' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Export PanelProvider branding config' })).toBeVisible()

  await page.getByRole('tab', { name: 'Branding', exact: true }).click()
  await page.getByLabel('Custom Google Font family', { exact: true }).fill('Source Sans 3')
  await page.getByLabel('Custom Google Font family', { exact: true }).press('Tab')
  await expect(page.locator('iframe')).toHaveAttribute('src', /ftb_branding=/)
  const preview: Frame | undefined = page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))
  await expect(preview?.locator('#ftb-brand-google-font')).toHaveAttribute('href', /Source\+Sans\+3/)
  await expect.poll(async (): Promise<string> => {
    const currentPreview: Frame | undefined = page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))
    try {
      return currentPreview ? await currentPreview.locator('body').evaluate((body: HTMLElement): string => body.style.fontFamily) : ''
    } catch {
      return ''
    }
  }).toContain('var(--ftb-brand-font-family)')
  await page.getByLabel('Content width', { exact: true }).selectOption('5xl')
  await page.getByLabel('Sidebar behavior', { exact: true }).selectOption('fully-collapsible')
  await expect(page.getByRole('textbox', { name: 'App name' })).toHaveValue('Acme Admin')
  await page.getByRole('button', { name: 'Reset panel branding' }).click()
  await expect(page.getByRole('textbox', { name: 'App name' })).toHaveValue('Filament Theme Builder')
})

test('foundations top navigation is tri-state and exports portable booleans', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto(builderBaseUrl)
  await page.getByRole('tab', { name: 'Foundations', exact: true }).click()
  const topNavigation: Locator = page.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation', { exact: true })
  await expect(topNavigation).toHaveValue('inherit')
  await topNavigation.selectOption('enabled')
  await page.locator('summary[data-tour="exports"]').click()
  const enabledDownload: Promise<Download> = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export PanelProvider branding config' }).click()
  expect(await (await enabledDownload).createReadStream()).toBeTruthy()
  await topNavigation.selectOption('disabled')
  await expect(topNavigation).toHaveValue('disabled')
  await topNavigation.selectOption('inherit')
  await expect(topNavigation).toHaveValue('inherit')
})

test('imported branding provenance remains accepted by the iframe while colors and modes render', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto(builderBaseUrl)
  await page.getByRole('tab', { name: 'Branding', exact: true }).click()
  await page.getByLabel('Filament topbar visibility', { exact: true }).selectOption('enabled')
  await page.getByRole('tab', { name: 'Foundations', exact: true }).click()
  await page.getByLabel('Primary color text', { exact: true }).fill('#22d3ee')
  await page.getByRole('button', { name: 'Dark mode' }).first().click()
  await page.getByLabel('page surface dark', { exact: true }).fill('#050510')

  const preview: Frame | undefined = page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))
  expect(preview).toBeDefined()
  await expect(preview?.locator('body')).toHaveClass(/fi-body-has-topbar/)
  await expect(preview?.locator('body')).toHaveCSS('background-color', 'rgb(5, 5, 16)')
  await expect.poll(async (): Promise<string> => preview?.locator('html').evaluate((element: HTMLElement): string => getComputedStyle(element).getPropertyValue('--ftb-primary').trim()) ?? '').toBe('#22d3ee')

  await page.reload()
  await page.getByRole('tab', { name: 'Branding', exact: true }).click()
  await expect(page.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('enabled')
  await page.getByRole('button', { name: 'Dark mode' }).first().click()
  const reloadedPreview: Frame | undefined = page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))
  await expect(reloadedPreview?.locator('body')).toHaveClass(/fi-body-has-topbar/)
  await expect(reloadedPreview?.locator('body')).toHaveCSS('background-color', 'rgb(5, 5, 16)')
})

test('downloads consumer-owned portable PanelProvider guidance from the requesting draft', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto(builderBaseUrl)
  await page.getByRole('tab', { name: 'Branding', exact: true }).click()
  await page.getByRole('textbox', { name: 'App name' }).fill("O'Reilly Admin")
  await expect(page.getByRole('textbox', { name: 'App name' })).toHaveValue("O'Reilly Admin")
  await page.getByLabel('Logo height', { exact: true }).fill('3rem')
  await page.waitForTimeout(350)
  await page.getByRole('tab', { name: 'Foundations', exact: true }).click()
  await page.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation', { exact: true }).selectOption('disabled')
  await page.locator('summary[data-tour="exports"]').click()
  const downloadPromise: Promise<Download> = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export PanelProvider branding config' }).click()
  const download: Download = await downloadPromise
  const stream: NodeJS.ReadableStream | null = await download.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream ?? []) chunks.push(Buffer.from(chunk as Uint8Array))
  const output: string = Buffer.concat(chunks).toString('utf8')
  expect(output).toContain('use Filament\\Support\\Enums\\Width;')
  expect(output).toContain("->brandName('O\\'Reilly Admin')")
  expect(output).toContain("->brandLogoHeight('3rem')")
  expect(output).toContain('->topNavigation(false)')
  expect(output).not.toContain('maxContentWidth')
  expect(output).not.toContain('sidebarCollapsibleOnDesktop')
  expect(output).not.toContain('temporary-uploads')
  expect(output).not.toContain('storage_path')
  expect(output).not.toContain('ftb_branding')
})

test('runtime preview carries the requesting draft through same-origin navigation', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto(builderBaseUrl)
  await page.getByRole('tab', { name: 'Branding', exact: true }).click()
  await page.getByRole('textbox', { name: 'App name' }).fill('Navigation Draft')
  await expect(page.locator('iframe')).toHaveAttribute('src', /ftb_branding=/)

  const preview: Frame | undefined = page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))
  expect(preview).toBeDefined()
  await expect.poll((): string => preview?.url() ?? '').toContain('ftb_branding=')
  const navigation: Promise<Frame> = page.waitForEvent('framenavigated', (frame: Frame): boolean => frame === preview)
  await preview?.locator('a[href$="/demo/admin/showcase"]').first().evaluate((anchor: HTMLAnchorElement): void => anchor.click())
  const navigatedFrame: Frame = await navigation
  await navigatedFrame.waitForLoadState('domcontentloaded')
  await expect.poll((): Promise<string> => navigatedFrame.title()).toContain('Navigation Draft')
  await navigatedFrame.goto(navigatedFrame.url())
  await navigatedFrame.waitForLoadState('domcontentloaded')
  await expect.poll((): Promise<string> => navigatedFrame.title()).toContain('Navigation Draft')
})

test('preview context is isolated, validated, and preserved for Livewire transport', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto(builderBaseUrl)
  await page.getByRole('tab', { name: 'Branding', exact: true }).click()
  await page.getByRole('textbox', { name: 'App name' }).fill('Draft A')
  await expect(page.locator('iframe')).toHaveAttribute('src', /ftb_branding=/)
  const firstFrame: Frame | undefined = page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))
  expect(firstFrame).toBeDefined()
  const draftAContext: string | null = new URL(await page.locator('iframe').getAttribute('src') ?? '', builderBaseUrl).searchParams.get('ftb_branding')
  expect(JSON.parse(Buffer.from(draftAContext ?? '', 'base64').toString('utf8')).appName).toBe('Draft A')

  await page.getByRole('textbox', { name: 'App name' }).fill('Draft B')
  await expect(page.locator('iframe')).toHaveAttribute('src', /ftb_branding=/)
  const draftBContext: string | null = new URL(await page.locator('iframe').getAttribute('src') ?? '', builderBaseUrl).searchParams.get('ftb_branding')
  expect(JSON.parse(Buffer.from(draftBContext ?? '', 'base64').toString('utf8')).appName).toBe('Draft B')
  expect(draftBContext).not.toBe(draftAContext)

  const context: string | null = new URL(await page.locator('iframe').getAttribute('src') ?? '', builderBaseUrl).searchParams.get('ftb_branding')
  expect(context).toBeTruthy()
  const liveFrame: Frame | undefined = page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))
  expect(liveFrame).toBeDefined()
  await expect.poll((): string => liveFrame?.url() ?? '').toContain('ftb_branding=')
  const livewireScriptUrl: string = await liveFrame?.locator('script[src*="/livewire-"]').first().getAttribute('src') ?? ''
  const livewireUpdateUrl: string = new URL(livewireScriptUrl, demoBaseUrl).pathname.replace(/\/livewire(?:\.min)?\.js$/, '/update')
  const livewireRequest: Promise<Request> = page.waitForRequest((request: Request): boolean => request.method() === 'POST' && request.url().includes(livewireUpdateUrl))
  const livewireResponse: Promise<Response> = page.waitForResponse((response: Response): boolean => response.url().includes(livewireUpdateUrl))
  await liveFrame?.goto(`${demoBaseUrl}/demo/admin/anonymous-upload?ftb_branding=${encodeURIComponent(context ?? '')}`)
  await liveFrame?.getByRole('button', { name: 'Save anonymous upload' }).click()
  const captured: Request = await livewireRequest
  const response: Response = await livewireResponse
  expect(response.status()).toBe(200)
  expect(new URL(captured.url()).searchParams.get('ftb_branding')).toBe(context)
  expect(captured.postData()).toContain('components')
  await expect.poll((): Promise<string> => liveFrame?.title() ?? Promise.resolve('')).toContain('Draft B')

  const xhrRequest: Promise<Request> = page.waitForRequest((request: Request): boolean => request.method() === 'POST' && request.url().includes(livewireUpdateUrl))
  await liveFrame?.evaluate((endpoint: string): Promise<void> => new Promise((resolve: () => void): void => {
    const xhr: XMLHttpRequest = new XMLHttpRequest()
    xhr.open('POST', endpoint)
    xhr.setRequestHeader('content-type', 'application/json')
    xhr.setRequestHeader('x-ftb-test', 'preserved')
    xhr.addEventListener('loadend', (): void => resolve())
    xhr.send('{"xhr":true}')
  }), livewireUpdateUrl)
  const xhrCaptured: Request = await xhrRequest
  expect(new URL(xhrCaptured.url()).searchParams.get('ftb_branding')).toBe(context)
  expect(xhrCaptured.postData()).toBe('{"xhr":true}')
  expect(xhrCaptured.headers()['x-ftb-test']).toBe('preserved')

  const urlObjectRequest: Promise<Request> = page.waitForRequest((request: Request): boolean => request.method() === 'GET' && request.url().includes('/demo/admin/showcase'))
  await liveFrame?.evaluate((): Promise<void> => {
    const request: Request = new Request('/demo/admin/showcase', { headers: { 'x-ftb-test': 'request-object' } })
    return fetch(request).then((): void => undefined).catch((): void => undefined)
  })
  const capturedUrlObjectRequest: Request = await urlObjectRequest
  expect(new URL(capturedUrlObjectRequest.url()).searchParams.get('ftb_branding')).toBe(context)
  expect(capturedUrlObjectRequest.headers()['x-ftb-test']).toBe('request-object')

  const outsideRequest: Promise<Request> = page.waitForRequest((request: Request): boolean => request.url().includes('/demo/administrator'))
  await liveFrame?.evaluate((): Promise<void> => fetch('/demo/administrator').then((): void => undefined).catch((): void => undefined))
  expect((await outsideRequest).url()).not.toContain('ftb_branding')
  await page.route('https://example.com/', (route: Route): Promise<void> => route.fulfill({ status: 204, body: 'intercepted' }))
  const externalRequest: Promise<Request> = page.waitForRequest((request: Request): boolean => request.url() === 'https://example.com/')
  const externalResponse: Promise<Response> = page.waitForResponse((response: Response): boolean => response.url() === 'https://example.com/')
  await liveFrame?.evaluate((): Promise<void> => fetch('https://example.com/').then((): void => undefined).catch((): void => undefined))
  expect((await externalRequest).url()).toBe('https://example.com/')
  expect((await externalResponse).status()).toBe(204)
  await page.unroute('https://example.com/')

})

test('malformed preview context is rejected instead of propagated', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto(`${new URL(builderBaseUrl).origin}/demo/admin/showcase?ftb_branding=not-valid`)
  await expect(page.locator('body')).toContainText('Filament Theme Builder')
  await page.locator('a[href$="/demo/admin/showcase"]').first().evaluate((anchor: HTMLAnchorElement): void => anchor.click())
  await expect(page).not.toHaveURL(/ftb_branding=/)
})

test('conflicting preview drafts remain isolated across browser contexts', async ({ browser }: { browser: Browser }): Promise<void> => {
  const contextA: BrowserContext = await browser.newContext()
  const contextB: BrowserContext = await browser.newContext()
  const pageA: Page = await contextA.newPage()
  const pageB: Page = await contextB.newPage()
  await contextA.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(builderBaseUrl).origin })
  await contextB.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(builderBaseUrl).origin })

  await pageA.goto(builderBaseUrl)
  await pageA.evaluate(resetBuilderStorage)
  await pageA.reload()
  await pageA.getByRole('tab', { name: 'Branding', exact: true }).click()
  await pageA.getByRole('textbox', { name: 'App name' }).fill('Visitor A')
  await pageA.getByLabel('Logo height', { exact: true }).fill('2rem')
  await expect(pageA.locator('iframe')).toHaveAttribute('src', /ftb_branding=/)
  await expect.poll((): string => pageA.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))?.url() ?? '').toContain('ftb_branding=')
  const urlA: string = pageA.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))?.url() ?? ''

  await pageB.goto(builderBaseUrl)
  await pageB.evaluate((): void => localStorage.setItem('ftb-onboarding-tour', JSON.stringify({ schemaVersion: 1, completedAt: '2026-11-19T00:00:00.000Z' })))
  await pageB.reload()
  await pageB.getByRole('tab', { name: 'Branding', exact: true }).click()
  await pageB.getByRole('textbox', { name: 'App name' }).fill('Visitor B')
  await pageB.getByLabel('Logo height', { exact: true }).fill('3rem')
  await pageB.getByRole('tab', { name: 'Foundations', exact: true }).click()
  await pageB.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation', { exact: true }).selectOption('enabled')
  await expect(pageB.locator('iframe')).toHaveAttribute('src', /ftb_branding=/)
  await expect.poll((): string => pageB.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))?.url() ?? '').toContain('ftb_branding=')
  const urlB: string = pageB.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))?.url() ?? ''

  expect(urlA).toContain('ftb_branding=')
  expect(urlB).toContain('ftb_branding=')
  expect(urlA).not.toBe(urlB)
  for (const [page, expectedHeight, expectedName] of [[pageA, '2rem', 'Visitor A'], [pageB, '3rem', 'Visitor B']] as const) {
    await page.locator('summary[data-tour="exports"]').click()
    await page.getByRole('button', { name: 'Copy vanilla CSS' }).click()
    await expect.poll((): Promise<number> => page.evaluate((): Promise<number> => navigator.clipboard.readText().then((value: string): number => value.length))).toBeGreaterThan(100)
    await expect(page.getByRole('status', { name: 'Export status' })).toContainText('copied to clipboard')
    await page.locator('summary[data-tour="exports"]').click()
    const downloadPromise: Promise<Download> = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export PanelProvider branding config' }).click()
    const download: Download = await downloadPromise
    const stream: NodeJS.ReadableStream | null = await download.createReadStream()
    const chunks: Buffer[] = []
    for await (const chunk of stream ?? []) chunks.push(Buffer.from(chunk as Uint8Array))
    const output: string = Buffer.concat(chunks).toString('utf8')
    expect(output).toContain(`->brandName('${expectedName}')`)
    expect(output).toContain(`->brandLogoHeight('${expectedHeight}')`)
  }
  const sameSessionTabA: Page = await contextA.newPage()
  const sameSessionTabB: Page = await contextA.newPage()
  await sameSessionTabA.goto(urlA)
  await sameSessionTabB.goto(urlB)
  await sameSessionTabA.waitForLoadState('domcontentloaded')
  await sameSessionTabB.waitForLoadState('domcontentloaded')
  await expect(sameSessionTabA).toHaveTitle(/Visitor A/)
  await expect(sameSessionTabB).toHaveTitle(/Visitor B/)
  await expect(sameSessionTabA.locator('body')).toHaveClass(/fi-body-has-sidebar-collapsible-on-desktop/)
  await expect(sameSessionTabB.locator('body')).toHaveClass(/fi-body-has-topbar/)
  await sameSessionTabA.locator('a[href$="/demo/admin/showcase"]').first().click()
  await sameSessionTabB.locator('a[href$="/demo/admin/showcase"]').first().click()
  await expect(sameSessionTabA).toHaveTitle(/Visitor A/)
  await expect(sameSessionTabB).toHaveTitle(/Visitor B/)
  await expect(sameSessionTabA.locator('body')).toHaveClass(/fi-body-has-sidebar-collapsible-on-desktop/)
  await expect(sameSessionTabB.locator('body')).toHaveClass(/fi-body-has-topbar/)
  await sameSessionTabA.reload()
  await sameSessionTabB.reload()
  await expect(sameSessionTabA).toHaveTitle(/Visitor A/)
  await expect(sameSessionTabB).toHaveTitle(/Visitor B/)
  await expect(sameSessionTabA.locator('body')).toHaveClass(/fi-body-has-sidebar-collapsible-on-desktop/)
  await expect(sameSessionTabB.locator('body')).toHaveClass(/fi-body-has-topbar/)
  await contextA.close()
  await contextB.close()
})
