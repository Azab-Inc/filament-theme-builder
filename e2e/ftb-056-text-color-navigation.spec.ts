import { expect as baseExpect, test, type Browser, type Frame, type Locator, type Page, type StorageState } from '@playwright/test'
import { composeBaseUrl } from './urls'
import { createFtb056AuthState, ensureFtb056Auth, resetFtb056Preview, switchFtb056Mode, gotoFtb056Frame } from './support/ftb-056-text-fixture'

const expect: ReturnType<typeof baseExpect.configure> = baseExpect.configure({ timeout: 30_000 })

let authState: StorageState

async function waitForStableComputedStyle(locator: Locator, property: 'backgroundColor' | 'color'): Promise<string> {
  let previousValue: string = ''
  let consecutiveMatches: number = 0
  await expect.poll(async (): Promise<number> => {
    const currentValue: string = await locator.evaluate((element: HTMLElement, styleProperty: string): string => getComputedStyle(element)[styleProperty as 'backgroundColor' | 'color'], property)
    consecutiveMatches = currentValue === previousValue ? consecutiveMatches + 1 : 0
    previousValue = currentValue
    return consecutiveMatches
  }).toBeGreaterThanOrEqual(1)
  return previousValue
}

test.beforeAll(async ({ browser }: { browser: Browser }): Promise<void> => {
  authState = await createFtb056AuthState(browser)
})

test.beforeEach(async ({ page }: { page: Page }): Promise<void> => {
  authState = await ensureFtb056Auth(page, authState)
})

test.beforeEach(async ({ page }: { page: Page }): Promise<void> => {
  await resetFtb056Preview(page)
})

test.describe('FTB-056 text-color navigation.spec', (): void => {
  test.skip(process.env.COMPOSE_E2E !== '1', 'requires the canonical Compose stack')
  test.describe.configure({ timeout: 60000 })

  test('projects native infolist key-value and repeatable text while keeping ColorEntry non-text', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/infolists-showcase`)

    const keyCell: Locator = frame!.locator('.fi-in-key-value td').first()
    const repeatableText: Locator = frame!.locator('.fi-in-repeatable .fi-in-text').first()
    const tableRepeatableText: Locator = frame!.locator('.fi-in-table-repeatable .fi-in-text').first()
    const colorItem: Locator = frame!.locator('.fi-in-color-item').first()
    await expect(keyCell).toBeVisible()
    await expect(repeatableText).toBeVisible()
    await expect(tableRepeatableText).toBeVisible()
    await expect(colorItem).toBeVisible()
    expect((await colorItem.textContent())?.trim()).toBe('')
    expect(await colorItem.getAttribute('aria-label')).toBe('#16a34a')
    const nativeColorItemColor: string = await colorItem.evaluate((element: HTMLElement): string => getComputedStyle(element).color)
    await page.locator('#infolist-entry-key-value-global-color').fill('#be123c')
    await page.locator('#infolist-entry-repeatable-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => keyCell.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    await expect.poll((): Promise<string> => repeatableText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    await expect.poll((): Promise<string> => tableRepeatableText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    expect(await colorItem.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeColorItemColor)

    await switchFtb056Mode(page, 'Dark')
    await expect.poll((): Promise<string> => keyCell.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    await page.locator('#infolist-entry-key-value-global-color').fill('#16a34a')
    await page.locator('#infolist-entry-repeatable-global-color').fill('#f97316')
    await expect.poll((): Promise<string> => keyCell.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/22, 163, 74/)
    await expect.poll((): Promise<string> => repeatableText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/249, 115, 22/)
  })

  test('projects native login header text without recoloring the login form', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().clearCookies()
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/login`, { waitUntil: 'networkidle' })
    const heading: Locator = frame!.locator('.fi-simple-header-heading').first()
    const username: Locator = frame!.getByLabel(/username/i).first()
    await expect(heading).toBeVisible({ timeout: 30000 })
    await expect(username).toBeVisible({ timeout: 30000 })
    const nativeInputColor: string = await username.evaluate((element: HTMLElement): string => getComputedStyle(element).color)
    await page.locator('#navigation-login-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => heading.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await username.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeInputColor)
    await switchFtb056Mode(page, 'Dark')
    await expect.poll((): Promise<string> => heading.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    await page.locator('#navigation-login-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => heading.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
  })

  test('projects profile trigger and open-menu labels without recoloring the avatar or menu icons', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/showcase`, { waitUntil: 'networkidle' })
      const trigger: Locator = frame!.locator('.fi-user-menu-trigger').first()
      const triggerIcon: Locator = frame!.locator('.fi-user-menu-trigger svg').first()
      await expect(trigger).toBeVisible()
      expect(await frame!.locator('.fi-user-menu-trigger-text').count()).toBe(0)
    const nativeTriggerIconColor: string | null = await triggerIcon.count() > 0 ? await triggerIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color) : null
    if (nativeTriggerIconColor !== null) expect(await triggerIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color)).toBe(nativeTriggerIconColor)
    await trigger.click()
    const menuLabel: Locator = frame!.locator('.fi-dropdown-list-item-label').first()
    await expect(menuLabel).toBeVisible()
    await page.locator('#navigation-profile-menu-global-color').fill('#be123c')
    const nativeMenuIcon: Locator = frame!.locator('.fi-dropdown-list-item svg').first()
    const nativeMenuIconColor: string | null = await nativeMenuIcon.count() > 0 ? await nativeMenuIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color) : null
    await expect.poll((): Promise<string> => menuLabel.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    if (nativeMenuIconColor !== null) expect(await nativeMenuIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color)).toBe(nativeMenuIconColor)
    await switchFtb056Mode(page, 'Dark')
    await page.locator('#navigation-profile-menu-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => menuLabel.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    await page.locator('#navigation-profile-menu-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => menuLabel.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
  })

  test('preserves semantic text colors through reset, undo/redo, mode separation, and reload', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/actions-showcase`)
    const primaryButton: Locator = frame!.locator('.fi-btn.fi-color-primary').first()

    await page.locator('#action-button-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    await switchFtb056Mode(page, 'Dark')
    await expect.poll((): Promise<string> => primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    await page.locator('#action-button-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect.poll((): Promise<string> => primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    await page.getByRole('button', { name: 'Redo' }).click()
    await expect.poll((): Promise<string> => primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    await page.getByRole('button', { name: 'Reset Action button global text color', exact: true }).click()
    await expect.poll((): Promise<string> => primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    await switchFtb056Mode(page, 'Light')
    await expect.poll((): Promise<string> => primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    await page.reload()
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const reloadedFrame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(reloadedFrame).toBeTruthy()
    await reloadedFrame!.goto(`${composeBaseUrl}/demo/admin/actions-showcase`)
    await expect.poll((): Promise<string> => reloadedFrame!.locator('.fi-btn.fi-color-primary').first().evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
  })

  test('projects verified primary-button variant and hover-state foreground controls without background spillover', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/actions-showcase`)
    const primaryButton: Locator = frame!.locator('.fi-btn.fi-color-primary').first()
    const primaryIcon: Locator = primaryButton.locator('svg').first()
    const nativeBackground: string = await primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    const nativeIconColor: string | null = await primaryIcon.count() > 0 ? await primaryIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color) : null
    expect(await primaryButton.getAttribute('class')).not.toContain('fi-ftb-')

    await page.locator('#button-primary-variant-color').fill('#2563eb')
    await expect.poll((): Promise<string> => primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    expect(await primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeBackground)
    if (nativeIconColor !== null) expect(await primaryIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color)).not.toMatch(/37, 99, 235/)
    await switchFtb056Mode(page, 'Dark')
    await expect.poll((): Promise<string> => primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    const nativeDarkBackground: string = await primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    await page.locator('#button-primary-variant-color').fill('#be123c')
    await expect.poll((): Promise<string> => primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeDarkBackground)
    if (nativeIconColor !== null) expect(await primaryIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color)).not.toMatch(/190, 18, 60/)
    await switchFtb056Mode(page, 'Light')
    await expect.poll((): Promise<string> => primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    await page.locator('#button-primary-state-color').fill('#be123c')
    await primaryButton.hover()
    await expect.poll((): Promise<string> => primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    await page.mouse.move(10, 10)
    await expect.poll((): Promise<string> => primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
  })

  test('projects verified secondary-button variant and hover-state foreground controls without background spillover', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/actions-showcase`)
    const secondaryButton: Locator = frame!.locator('.fi-btn.fi-outlined').first()
    const secondaryIcon: Locator = secondaryButton.locator('svg').first()
    await expect(secondaryButton).toBeVisible({ timeout: 30000 })
    const nativeBackground: string = await secondaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    const nativeIconColor: string | null = await secondaryIcon.count() > 0 ? await secondaryIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color) : null
    expect(await secondaryButton.getAttribute('class')).not.toContain('fi-ftb-')

    await page.locator('#button-secondary-variant-color').fill('#2563eb')
    await expect.poll((): Promise<string> => secondaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    expect(await secondaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeBackground)
    if (nativeIconColor !== null) expect(await secondaryIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color)).not.toMatch(/37, 99, 235/)
    await switchFtb056Mode(page, 'Dark')
    await expect.poll((): Promise<string> => secondaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    const nativeDarkBackground: string = await secondaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    await page.locator('#button-secondary-variant-color').fill('#be123c')
    await expect.poll((): Promise<string> => secondaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await secondaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeDarkBackground)
    if (nativeIconColor !== null) expect(await secondaryIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color)).not.toMatch(/190, 18, 60/)
    await switchFtb056Mode(page, 'Light')
    await expect.poll((): Promise<string> => secondaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    await page.locator('#button-secondary-state-color').fill('#be123c')
    await secondaryButton.hover()
    await expect.poll((): Promise<string> => secondaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    await page.mouse.move(10, 10)
    await expect.poll((): Promise<string> => secondaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
  })})
