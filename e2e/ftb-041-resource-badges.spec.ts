import { expect, test, type Frame, type Locator, type Page } from '@playwright/test'
import { authenticate, baseUrl, readCanonical } from './color-picker-acceptance.helpers'
import { switchFtb056Mode } from './support/ftb-056-text-fixture'
import { resetBuilderStorage } from './support/reset-builder-storage'

type Surface = { backgroundColor: string; color: string }

const resourceLinks: readonly { name: string; path: string }[] = [
  { name: 'Customers 2', path: '/demo/admin/customers' },
  { name: 'Orders 2', path: '/demo/admin/orders' },
  { name: 'Products 2', path: '/demo/admin/products' },
]

function resourceBadges(frame: Frame): Locator {
  return frame.locator('.fi-sidebar-item-badge-ctn .fi-badge')
}

async function openBuilder(page: Page): Promise<void> {
  await authenticate(page)
  await page.evaluate(resetBuilderStorage)
  await page.goto(baseUrl)
  await page.getByRole('button', { name: 'Desktop', exact: true }).click()
  await expect(page.getByLabel('Primary color text', { exact: true })).toBeVisible()
}

async function previewFrame(page: Page): Promise<Frame> {
  await expect(page.locator('iframe[title="Filament preview"]')).toBeVisible()
  await expect.poll((): string => page.frame({ url: /\/demo\/admin/ })?.url() ?? '').toContain('/demo/admin')
  const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
  expect(frame, 'Filament preview frame').not.toBeNull()
  return frame!
}

async function badgeSurfaces(frame: Frame): Promise<Surface[]> {
  return resourceBadges(frame).evaluateAll((badges: Element[]): Surface[] => badges.map((badge: Element): Surface => {
    const style: CSSStyleDeclaration = getComputedStyle(badge)
    return { backgroundColor: style.backgroundColor, color: style.color }
  }))
}

async function primarySurface(frame: Frame, mode: 'light' | 'dark'): Promise<Surface> {
  return frame.locator('body').evaluate((body: HTMLElement, values: { background: string; color: string }): Surface => {
    const probe: HTMLSpanElement = body.ownerDocument.createElement('span')
    probe.style.backgroundColor = values.background
    probe.style.color = values.color
    body.append(probe)
    const style: CSSStyleDeclaration = getComputedStyle(probe)
    const surface: Surface = { backgroundColor: style.backgroundColor, color: style.color }
    probe.remove()
    return surface
  }, mode === 'light'
    ? { background: 'var(--primary-50)', color: 'var(--primary-700)' }
    : { background: 'color-mix(in oklab, var(--primary-400) 10%, transparent)', color: 'var(--primary-400)' })
}

async function waitForPreviewMode(frame: Frame, mode: 'Light' | 'Dark'): Promise<void> {
  const dark: boolean = mode === 'Dark'
  await expect.poll((): Promise<boolean> => frame.locator('html').evaluate((root: HTMLElement, expectedDark: boolean): boolean => root.classList.contains('dark') === expectedDark, dark)).toBe(true)
}

async function waitForPrimaryBase(frame: Frame, value: string): Promise<void> {
  await expect.poll((): Promise<string> => frame.locator('html').evaluate((root: HTMLElement): string => getComputedStyle(root).getPropertyValue('--ftb-primary').trim())).toBe(value)
}

async function expectPrimaryBadges(frame: Frame, expected: Surface): Promise<void> {
  await expect(resourceBadges(frame)).toHaveCount(3)
  for (const resource of resourceLinks) {
    await expect(frame.getByRole('link', { name: resource.name, exact: true })).toBeVisible()
  }
  await expect.poll((): Promise<Surface[]> => badgeSurfaces(frame)).toEqual(resourceLinks.map((): Surface => expected))
  const classes: string[] = await resourceBadges(frame).evaluateAll((badges: Element[]): string[] => badges.map((badge: Element): string => badge.className))
  for (const className of classes) {
    expect(className).toContain('fi-color')
    expect(className).toContain('fi-color-primary')
    expect(className).not.toMatch(/fi-color-(?:success|info|gray)\b/)
  }
}

async function expectSidebarBadgeTextOverride(frame: Frame): Promise<void> {
  await expect.poll(async (): Promise<boolean> => {
    const colors: string[] = await frame.locator('.fi-sidebar-item-badge-ctn').evaluateAll((containers: Element[]): string[] => containers.map((container: Element): string => getComputedStyle(container).color))
    return colors.length === 3 && colors.every((color: string): boolean => color === 'rgb(22, 163, 74)')
  }).toBe(true)
}

async function openResource(frame: Frame, resource: { name: string; path: string }): Promise<void> {
  await frame.getByRole('link', { name: resource.name, exact: true }).click()
  await expect.poll((): string => new URL(frame.url()).pathname).toBe(resource.path)
  await expect(resourceBadges(frame)).toHaveCount(3)
}

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the canonical Compose stack')
test.use({ viewport: { width: 1920, height: 1080 } })
test.setTimeout(90000)

test('resource navigation badges use primary across light and dark edits, navigation, and reload', async ({ page }: { page: Page }): Promise<void> => {
  await openBuilder(page)
  let frame: Frame = await previewFrame(page)

  const nativeLight: Surface = await primarySurface(frame, 'light')
  await expectPrimaryBadges(frame, nativeLight)

  await switchFtb056Mode(page, 'Dark')
  await waitForPreviewMode(frame, 'Dark')
  const nativeDark: Surface = await primarySurface(frame, 'dark')
  expect(nativeDark).not.toEqual(nativeLight)
  await expectPrimaryBadges(frame, nativeDark)

  await switchFtb056Mode(page, 'Light')
  await waitForPreviewMode(frame, 'Light')
  await page.getByRole('tab', { name: 'Components', exact: true }).click()
  await page.getByRole('button', { name: 'Desktop', exact: true }).click()
  await page.locator('#navigation-sidebar-badge-global-color').fill('#16a34a')
  await expectSidebarBadgeTextOverride(frame)

  const primary: Locator = page.getByLabel('Primary color text', { exact: true })
  await primary.fill('#123456')
  await waitForPrimaryBase(frame, '#123456')
  await expect.poll(async (): Promise<string | undefined> => (await readCanonical(page))?.foundations?.palettes?.primary?.base).toBe('#123456')
  let canonical: Awaited<ReturnType<typeof readCanonical>> = await readCanonical(page)
  expect(canonical.foundations.palettes.primary.dark?.base).toBeUndefined()
  expect(canonical.foundations.explicitPaths).not.toContain('palettes.primary.dark.base')
  const editedLight: Surface = await primarySurface(frame, 'light')
  expect(editedLight).not.toEqual(nativeLight)
  await expectPrimaryBadges(frame, editedLight)
  await expectSidebarBadgeTextOverride(frame)

  for (const resource of resourceLinks) {
    await openResource(frame, resource)
    await waitForPrimaryBase(frame, '#123456')
    await expectPrimaryBadges(frame, editedLight)
    await expectSidebarBadgeTextOverride(frame)
  }

  await switchFtb056Mode(page, 'Dark')
  await waitForPreviewMode(frame, 'Dark')
  await waitForPrimaryBase(frame, '#123456')
  const inheritedDark: Surface = await primarySurface(frame, 'dark')
  expect(inheritedDark).not.toEqual(nativeDark)
  await expectPrimaryBadges(frame, inheritedDark)

  await primary.fill('#654321')
  await waitForPrimaryBase(frame, '#654321')
  await expect.poll(async (): Promise<string | undefined> => (await readCanonical(page))?.foundations?.palettes?.primary?.dark?.base).toBe('#654321')
  canonical = await readCanonical(page)
  expect(canonical.foundations.palettes.primary.base).toBe('#123456')
  const editedDark: Surface = await primarySurface(frame, 'dark')
  expect(editedDark).not.toEqual(inheritedDark)
  await expectPrimaryBadges(frame, editedDark)

  await openResource(frame, resourceLinks[1]!)
  const navigation: Promise<Frame> = page.waitForEvent('framenavigated', (candidate: Frame): boolean => candidate === frame)
  await frame.evaluate((): void => location.reload())
  await navigation
  await frame.waitForLoadState('load')
  await waitForPreviewMode(frame, 'Dark')
  await waitForPrimaryBase(frame, '#654321')
  await expectPrimaryBadges(frame, editedDark)

  await switchFtb056Mode(page, 'Light')
  await waitForPreviewMode(frame, 'Light')
  await waitForPrimaryBase(frame, '#123456')
  await expect(primary).toHaveValue('#123456')
  await expectPrimaryBadges(frame, editedLight)
  await expectSidebarBadgeTextOverride(frame)

  await page.reload()
  frame = await previewFrame(page)
  await expect(page.getByRole('button', { name: 'Light mode', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await waitForPreviewMode(frame, 'Light')
  await waitForPrimaryBase(frame, '#123456')
  await expectPrimaryBadges(frame, editedLight)
  await expectSidebarBadgeTextOverride(frame)
  canonical = await readCanonical(page)
  expect(canonical.foundations.palettes.primary.base).toBe('#123456')
  expect(canonical.foundations.palettes.primary.dark.base).toBe('#654321')
  expect(canonical.foundations.explicitPaths).toEqual(expect.arrayContaining(['palettes.primary.base', 'palettes.primary.dark.base']))

  await openResource(frame, { name: 'Orders 2', path: '/demo/admin/orders' })
  await waitForPrimaryBase(frame, '#123456')
  await expectPrimaryBadges(frame, editedLight)
  await expectSidebarBadgeTextOverride(frame)

  await switchFtb056Mode(page, 'Dark')
  await waitForPreviewMode(frame, 'Dark')
  await waitForPrimaryBase(frame, '#654321')
  await expectPrimaryBadges(frame, editedDark)
})

test('resource badge primary edits preserve Inspector sidebar text overrides', async ({ page }: { page: Page }): Promise<void> => {
  await openBuilder(page)
  let frame: Frame = await previewFrame(page)
  await expect(resourceBadges(frame)).toHaveCount(3)

  const productsLabel: Locator = frame.getByRole('link', { name: 'Products 2', exact: true }).locator('.fi-sidebar-item-label')
  await expect(productsLabel).toBeVisible()
  await page.getByRole('button', { name: 'Inspector', exact: true }).click()
  await productsLabel.click()
  await expect(page.locator('[data-advanced-inspector]')).toBeVisible()
  await expect(page.getByLabel('Raw element selector', { exact: true })).toHaveValue('.fi-sidebar-item-label')
  await page.getByLabel('Raw color', { exact: true }).fill('#dc2626')
  await expect.poll((): Promise<string> => productsLabel.evaluate((label: Element): string => getComputedStyle(label).color)).toBe('rgb(220, 38, 38)')

  await page.getByLabel('Primary color text', { exact: true }).fill('#123456')
  await waitForPrimaryBase(frame, '#123456')
  const editedLight: Surface = await primarySurface(frame, 'light')
  await expectPrimaryBadges(frame, editedLight)
  await expect.poll((): Promise<string> => productsLabel.evaluate((label: Element): string => getComputedStyle(label).color)).toBe('rgb(220, 38, 38)')

  await page.reload()
  frame = await previewFrame(page)
  await waitForPreviewMode(frame, 'Light')
  await waitForPrimaryBase(frame, '#123456')
  const reloadedProductsLabel: Locator = frame.getByRole('link', { name: 'Products 2', exact: true }).locator('.fi-sidebar-item-label')
  await expect(reloadedProductsLabel).toBeVisible()
  await expect.poll((): Promise<string> => reloadedProductsLabel.evaluate((label: Element): string => getComputedStyle(label).color)).toBe('rgb(220, 38, 38)')
  await expectPrimaryBadges(frame, editedLight)
  await expect.poll(async (): Promise<boolean> => {
    const theme: Awaited<ReturnType<typeof readCanonical>> = await readCanonical(page)
    return theme.rawOverrides.some((override: { selector: string; properties?: Record<string, string> }): boolean => override.selector === '.fi-sidebar-item-label' && override.properties?.color === '#dc2626')
  }).toBe(true)
})
