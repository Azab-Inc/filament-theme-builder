import { expect, test, type Browser, type BrowserContext, type Download, type Frame, type Locator, type Page, type Request, type Response } from '@playwright/test'
import { builderBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'

test.skip(process.env.COMPOSE_PROD_E2E !== '1', 'FTB-055 production coverage requires the isolated production Compose gateway.')

async function previewUrl(page: Page): Promise<string> {
  await expect.poll((): string => page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))?.url() ?? '').toContain('ftb_branding=')
  return page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))?.url() ?? ''
}

async function setDraft(page: Page, topbar: 'enabled' | 'disabled', topNavigation: 'enabled' | 'disabled'): Promise<string> {
  await page.getByRole('tab', { name: 'Branding', exact: true }).click()
  await page.getByLabel('Filament topbar visibility', { exact: true }).selectOption(topbar)
  await page.getByRole('tab', { name: 'Foundations', exact: true }).click()
  await page.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation', { exact: true }).selectOption(topNavigation)
  return previewUrl(page)
}

async function assertRuntime(page: Page, expectedTopbar: boolean, expectedTopNavigation: boolean): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(page.locator('body')).toHaveClass(expectedTopbar ? /fi-body-has-topbar/ : /fi-body-has-sidebar/)
  await expect(page.locator('.fi-topbar')).toHaveCount(expectedTopbar ? 1 : 0)
  if (expectedTopbar) await expect(page.locator('.fi-topbar')).toBeVisible()
  await expect(page.locator('body')).toHaveClass(expectedTopNavigation ? /fi-body-has-navigation/ : /fi-body-has-sidebar/)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('body')).toHaveClass(expectedTopbar ? /fi-body-has-topbar/ : /fi-body-has-sidebar/)
  await expect(page.locator('.fi-topbar')).toHaveCount(expectedTopbar ? 1 : 0)
}

async function downloadProvider(page: Page): Promise<string> {
  await page.locator('summary[data-tour="exports"]').click()
  const downloadPromise: Promise<Download> = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export PanelProvider branding config' }).click()
  const download: Download = await downloadPromise
  const stream: NodeJS.ReadableStream | null = await download.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream ?? []) chunks.push(Buffer.from(chunk as Uint8Array))
  return Buffer.concat(chunks).toString('utf8')
}

async function copyProvider(page: Page): Promise<string> {
  await page.locator('summary[data-tour="exports"]').click()
  await page.getByRole('button', { name: 'Copy PanelProvider branding config' }).click()
  await expect(page.getByRole('status', { name: 'Export status' })).toContainText('PanelProvider branding config copied')
  return page.evaluate((): Promise<string> => navigator.clipboard.readText())
}

async function downloadThemeJson(page: Page): Promise<string> {
  await page.locator('summary[data-tour="exports"]').click()
  const downloadPromise: Promise<Download> = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export theme JSON' }).click()
  const download: Download = await downloadPromise
  const path: string | null = await download.path()
  if (path === null) throw new Error('Theme JSON export did not produce a readable path')
  return path
}

async function assertLivewirePropagation(page: Page, draft: string): Promise<void> {
  const livewireUrl: URL = new URL('/demo/admin/anonymous-upload', draft)
  await page.goto(livewireUrl.toString())
  const livewireScriptUrl: string = await page.locator('script[src*="/livewire-"]').first().getAttribute('src') ?? ''
  expect(livewireScriptUrl).toContain('/livewire-')
  const livewireUpdatePath: string = new URL(livewireScriptUrl, page.url()).pathname.replace(/\/livewire(?:\.min)?\.js$/, '/update')
  const livewireRequest: Promise<Request> = page.waitForRequest((request: Request): boolean => request.method() === 'POST' && request.url().includes(livewireUpdatePath))
  const livewireResponse: Promise<Response> = page.waitForResponse((response: Response): boolean => response.url().includes(livewireUpdatePath))
  await page.getByRole('button', { name: 'Save anonymous upload' }).click()
  const capturedLivewireRequest: Request = await livewireRequest
  expect((await livewireResponse).status()).toBe(200)
  expect(new URL(capturedLivewireRequest.url()).searchParams.get('ftb_branding')).toBe(livewireUrl.searchParams.get('ftb_branding'))
}

async function assertNativeNotification(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Show success notification' }).click()
  const notification: Locator = page.locator('.fi-no-notification.fi-status-success').filter({ hasText: 'Success notification' }).last()
  await expect(notification).toBeVisible()
  await expect(notification).toContainText('A successful local fixture event.')
  await notification.getByRole('button', { name: /close/i }).click()
  await expect(notification).toHaveCount(0)
}

async function openThemeManager(page: Page): Promise<void> {
  const tools: Locator = page.locator('[data-toolbar-menu]').filter({ has: page.locator('button[aria-label="Manage themes"]') })
  if (!(await tools.getByRole('button', { name: 'Manage themes' }).isVisible())) await tools.locator('summary').click()
  await page.getByRole('button', { name: 'Manage themes' }).click()
  await expect(page.getByRole('dialog', { name: 'Manage themes' })).toBeVisible()
}

async function renameCurrentTheme(page: Page, name: string): Promise<void> {
  await page.locator('[data-local-theme-row][aria-current="true"]').getByRole('button', { name: /Rename/ }).click()
  await page.getByRole('textbox', { name: 'Rename theme name' }).fill(name)
  await page.getByRole('button', { name: 'Save theme name' }).click()
}

test('production runtime preserves independent topbar/top-navigation behavior across desktop, mobile, navigation, Livewire, reload, and worker reuse', async ({ browser }: { browser: Browser }): Promise<void> => {
  test.setTimeout(180_000)
  const contextA: BrowserContext = await browser.newContext()
  const contextB: BrowserContext = await browser.newContext()
  await contextA.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(builderBaseUrl).origin })
  const builderA: Page = await contextA.newPage()
  const builderB: Page = await contextB.newPage()
  try {
    for (const page of [builderA, builderB]) {
      await page.goto(builderBaseUrl)
      await page.evaluate(resetBuilderStorage)
      await page.reload()
    }
    const draftA: string = await setDraft(builderA, 'disabled', 'enabled')
    const draftB: string = await setDraft(builderB, 'enabled', 'enabled')
    const exportA: string = await downloadProvider(builderA)
    const exportB: string = await downloadProvider(builderB)
    expect(exportA).toContain('->topbar(false)')
    expect(exportB).toContain('->topbar(true)')
    expect(await copyProvider(builderA)).toContain('->topbar(false)')
    await builderA.getByRole('tab', { name: 'Branding', exact: true }).click()
    await builderA.getByRole('button', { name: 'Reset panel branding' }).click()
    await expect(builderA.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('inherit')
    const inheritedExport: string = await downloadProvider(builderA)
    expect(inheritedExport).not.toContain('->topbar(')
    expect(inheritedExport).not.toMatch(/(?:fi-topbar|display\s*:\s*none)/i)
    await builderA.keyboard.press('Control+z')
    await expect(builderA.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('disabled')
    const importPath: string = await downloadThemeJson(builderA)
    await builderB.locator('summary[data-tour="tools"]').click()
    await builderB.getByRole('button', { name: 'Import theme' }).click()
    await builderB.getByLabel('Theme JSON file', { exact: true }).setInputFiles(importPath)
    await expect(builderB.getByRole('dialog', { name: 'Import preview' })).toBeVisible()
    await builderB.getByRole('button', { name: 'Confirm import' }).click()
    await builderB.getByRole('tab', { name: 'Branding', exact: true }).click()
    await expect(builderB.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('disabled')
    const runtimeA: Page = await contextA.newPage()
    const runtimeB: Page = await contextB.newPage()
    await runtimeA.goto(draftA)
    await runtimeB.goto(draftB)
    await assertRuntime(runtimeA, false, true)
    await assertRuntime(runtimeB, true, true)
    await runtimeA.setViewportSize({ width: 1440, height: 900 })
    await runtimeB.setViewportSize({ width: 1440, height: 900 })
    await runtimeA.locator('a[href*="/demo/admin/showcase"]').first().click()
    await runtimeB.locator('a[href*="/demo/admin/showcase"]').first().click()
    await expect(runtimeA).toHaveURL(/\/demo\/admin\/showcase/)
    await expect(runtimeB).toHaveURL(/\/demo\/admin\/showcase/)
    for (const runtime: Page of [runtimeA, runtimeB]) {
      await expect(runtime.getByRole('region', { name: 'Showcase navigation surfaces' })).toBeVisible()
      await expect(runtime.getByLabel('Global search surface', { exact: true })).toBeVisible()
      await expect(runtime.getByLabel('Profile menu surface', { exact: true })).toBeVisible()
      await expect(runtime.getByLabel('Sidebar navigation surface', { exact: true })).toBeVisible()
    }
    await expect(runtimeB.getByRole('navigation', { name: 'Topbar' })).toBeVisible()
    const search: ReturnType<Page['getByRole']> = runtimeB.getByRole('searchbox', { name: 'Global search' })
    await expect(search).toBeVisible()
    await search.fill('Products')
    await expect(search).toHaveValue('Products')
    await expect(runtimeB.getByRole('navigation', { name: 'Sidebar navigation' })).toBeVisible()
    const sidebarCollapse: ReturnType<Page['getByRole']> = runtimeB.getByRole('button', { name: 'Collapse sidebar' }).first()
    await expect(sidebarCollapse).toBeVisible()
    await sidebarCollapse.click()
    const sidebarExpand: ReturnType<Page['getByRole']> = runtimeB.getByRole('button', { name: 'Expand sidebar' }).first()
    await expect(sidebarExpand).toBeVisible()
    await expect(sidebarExpand).toHaveAttribute('aria-expanded', 'false')
    await sidebarExpand.click()
    await expect(runtimeB.getByRole('button', { name: 'Collapse sidebar' }).first()).toHaveAttribute('aria-expanded', 'true')
    await runtimeB.setViewportSize({ width: 390, height: 844 })
    const mobileSidebarToggle: Locator = runtimeB.locator('button[aria-label="Collapse sidebar"]:visible, button[aria-label="Expand sidebar"]:visible').first()
    await expect(mobileSidebarToggle).toBeVisible()
    const mobileExpanded: string | null = await mobileSidebarToggle.getAttribute('aria-expanded')
    await mobileSidebarToggle.evaluate((button: HTMLButtonElement): void => button.click())
    const mobileOppositeToggle: Locator = runtimeB.locator('button[aria-label="Collapse sidebar"]:visible, button[aria-label="Expand sidebar"]:visible').first()
    await expect(mobileOppositeToggle).toHaveAttribute('aria-expanded', mobileExpanded === 'true' ? 'false' : 'true')
    await mobileOppositeToggle.evaluate((button: HTMLButtonElement): void => button.click())
    const livewirePageA: Page = await contextA.newPage()
    const livewirePageB: Page = await contextB.newPage()
    await Promise.all([assertLivewirePropagation(livewirePageA, draftA), assertLivewirePropagation(livewirePageB, draftB)])
    await expect(runtimeA.locator('body')).toHaveClass(/fi-body-has-sidebar/)
    await expect(runtimeB.locator('body')).toHaveClass(/fi-body-has-topbar/)
    await runtimeA.reload()
    await runtimeB.reload()
    await expect(runtimeA.locator('body')).toHaveClass(/fi-body-has-sidebar/)
    await expect(runtimeB.locator('body')).toHaveClass(/fi-body-has-topbar/)
    const sameTabA: Page = await contextA.newPage()
    const sameTabB: Page = await contextA.newPage()
    await sameTabA.goto(draftA)
    await sameTabB.goto(draftB)
    await expect(sameTabA.locator('body')).toHaveClass(/fi-body-has-sidebar/)
    await expect(sameTabB.locator('body')).toHaveClass(/fi-body-has-topbar/)
    await sameTabA.reload()
    await sameTabB.reload()
    await expect(sameTabA.locator('body')).toHaveClass(/fi-body-has-sidebar/)
    await expect(sameTabB.locator('body')).toHaveClass(/fi-body-has-topbar/)
  } finally {
    await contextA.close()
    await contextB.close()
  }
})

test('production topbar visibility preserves the native authenticated profile menu when enabled and hides only topbar-owned controls when disabled', async ({ page }: { page: Page }): Promise<void> => {
  test.setTimeout(120_000)
  await page.goto(builderBaseUrl)
  await page.evaluate(resetBuilderStorage)
  await page.reload()

  const enabledDraft: string = await setDraft(page, 'enabled', 'disabled')
  const enabledPreview: URL = new URL(enabledDraft)
  await page.goto(new URL('/demo/admin/login', enabledPreview).toString())
  await page.getByLabel(/username/i).fill('user')
  await page.getByRole('textbox', { name: /password/i }).fill('password')
  await page.getByRole('button', { name: /sign in/i }).click()
  await expect(page).toHaveURL(/\/demo\/admin(?:\?|$)/)
  const authenticatedEnabledUrl: URL = new URL('/demo/admin/showcase', enabledPreview)
  authenticatedEnabledUrl.search = enabledPreview.search
  await page.goto(authenticatedEnabledUrl.toString())
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(page.locator('.fi-topbar')).toBeVisible()
  await expect(page.getByRole('searchbox', { name: 'Global search' })).toBeVisible()
  await expect(page.getByRole('button', { name: /user menu|demo user|user/i }).first()).toBeVisible()
  await page.getByRole('button', { name: /user menu|demo user|user/i }).first().click()
  await expect(page.getByRole('link', { name: 'Profile', exact: true })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Topbar' }).getByRole('button', { name: 'Sign out', exact: true })).toBeVisible()
  const enabledNotifications: URL = new URL('/demo/admin/notifications-showcase', enabledPreview)
  enabledNotifications.search = enabledPreview.search
  await page.goto(enabledNotifications.toString())
  await expect(page.locator('.fi-topbar')).toBeVisible()
  await assertNativeNotification(page)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await expect(page.locator('.fi-topbar')).toBeVisible()
  await expect(page.getByRole('button', { name: /user menu|demo user|user/i }).first()).toBeVisible()
  await assertNativeNotification(page)

  await page.goto(builderBaseUrl)
  await page.getByRole('tab', { name: 'Branding', exact: true }).click()
  await page.getByLabel('Filament topbar visibility', { exact: true }).selectOption('disabled')
  await expect.poll((): string => page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))?.url() ?? '').not.toBe(enabledDraft)
  const disabledDraft: string = await previewUrl(page)
  const disabledPreview: URL = new URL(disabledDraft)
  const disabledShowcaseUrl: URL = new URL('/demo/admin/showcase', disabledPreview)
  disabledShowcaseUrl.search = disabledPreview.search
  const disabledNotifications: URL = new URL('/demo/admin/notifications-showcase', disabledPreview)
  disabledNotifications.search = disabledPreview.search
  await page.goto(disabledNotifications.toString())
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(page.locator('.fi-topbar')).toHaveCount(0)
  await assertNativeNotification(page)
  await page.goto(disabledShowcaseUrl.toString())
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(page.locator('.fi-topbar')).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Sidebar navigation' })).toBeVisible()
  const sidebarUserMenu: Locator = page.getByRole('button', { name: /demo user/i }).first()
  await expect(sidebarUserMenu).toBeVisible()
  await sidebarUserMenu.click()
  await expect(page.getByRole('link', { name: 'Profile', exact: true })).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await expect(page.locator('.fi-topbar')).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Sidebar navigation' })).toBeVisible()
  await expect(page.getByRole('button', { name: /demo user/i }).first()).toBeVisible()
  await page.goto(disabledNotifications.toString())
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.fi-topbar')).toHaveCount(0)
  await assertNativeNotification(page)
})

test('production same-session builder tabs keep conflicting topbar drafts independent through PHP export, history, reset, and import', async ({ browser }: { browser: Browser }): Promise<void> => {
  test.setTimeout(180_000)
  const context: BrowserContext = await browser.newContext()
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(builderBaseUrl).origin })
  const pageA: Page = await context.newPage()
  await pageA.addInitScript((): void => {
    if (sessionStorage.getItem('ftb-055-builder-tabs-initialized') === null) {
      localStorage.clear()
      sessionStorage.clear()
      sessionStorage.setItem('ftb-055-builder-tabs-initialized', '1')
      localStorage.setItem('ftb-onboarding-tour', JSON.stringify({ schemaVersion: 1, completedAt: '2026-11-19T00:00:00.000Z' }))
    }
  })
  const pageB: Page = await context.newPage()
  try {
    await test.step('create independent same-session themes', async (): Promise<void> => {
      await pageA.goto(builderBaseUrl)
      await openThemeManager(pageA)
      await renameCurrentTheme(pageA, 'FTB-055 A')
      await pageA.keyboard.press('Escape')

      await pageB.goto(builderBaseUrl)
      await openThemeManager(pageB)
      await pageB.getByRole('button', { name: 'Create theme' }).click()
      await renameCurrentTheme(pageB, 'FTB-055 B')
      await pageB.keyboard.press('Escape')
    }, { timeout: 30_000 })

    await test.step('set conflicting drafts and verify independent PHP output', async (): Promise<void> => {
      await pageA.keyboard.press('Escape')
      await pageB.keyboard.press('Escape')
      await pageA.getByRole('tab', { name: 'Branding', exact: true }).click()
      await pageA.getByLabel('Filament topbar visibility', { exact: true }).selectOption('disabled')
      await pageB.getByRole('tab', { name: 'Branding', exact: true }).click()
      await pageB.getByLabel('Filament topbar visibility', { exact: true }).selectOption('enabled')
      await expect(pageA.getByLabel('Active theme', { exact: true })).toHaveText('FTB-055 A')
      await expect(pageB.getByLabel('Active theme', { exact: true })).toHaveText('FTB-055 B')
      await expect(pageA.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('disabled')
      await expect(pageB.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('enabled')

      const copiedA: string = await copyProvider(pageA)
      const copiedB: string = await copyProvider(pageB)
      expect(copiedA).toContain('->topbar(false)')
      expect(copiedA).not.toContain('->topbar(true)')
      expect(copiedB).toContain('->topbar(true)')
      expect(copiedB).not.toContain('->topbar(false)')
      const downloadedA: string = await downloadProvider(pageA)
      const downloadedB: string = await downloadProvider(pageB)
      expect(downloadedA).toContain('->topbar(false)')
      expect(downloadedB).toContain('->topbar(true)')
    }, { timeout: 60_000 })

    await test.step('verify history and reset do not cross tabs', async (): Promise<void> => {
      await pageA.getByLabel('Filament topbar visibility', { exact: true }).selectOption('enabled')
      await pageA.getByRole('button', { name: 'Undo' }).click()
      await expect(pageA.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('disabled')
      await pageA.getByRole('button', { name: 'Redo' }).click()
      await expect(pageA.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('enabled')
      await pageA.getByRole('button', { name: 'Reset panel branding' }).click()
      await expect(pageA.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('inherit')
      await expect(pageB.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('enabled')
    }, { timeout: 30_000 })

    await test.step('verify imported false value remains isolated from reset', async (): Promise<void> => {
      await pageA.getByLabel('Filament topbar visibility', { exact: true }).selectOption('disabled')
      const importPath: string = await downloadThemeJson(pageA)
      await pageB.locator('summary[data-tour="tools"]').click()
      await pageB.getByRole('button', { name: 'Import theme' }).click()
      await pageB.getByLabel('Theme JSON file', { exact: true }).setInputFiles(importPath)
      await expect(pageB.getByRole('dialog', { name: 'Import preview' })).toBeVisible()
      await pageB.getByLabel('Theme name', { exact: true }).fill('FTB-055 Imported')
      await pageB.getByRole('button', { name: 'Confirm import' }).click()
      await expect(pageB.getByLabel('Active theme', { exact: true })).toHaveText('FTB-055 Imported')
      await pageB.getByRole('tab', { name: 'Branding', exact: true }).click()
      await expect(pageB.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('disabled')
      expect(await copyProvider(pageB)).toContain('->topbar(false)')

      await pageA.getByRole('button', { name: 'Reset panel branding' }).click()
      await expect(pageA.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('inherit')
      await expect(pageB.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('disabled')
    }, { timeout: 60_000 })
  } finally {
    await context.close()
  }
})
