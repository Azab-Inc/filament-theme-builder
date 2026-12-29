import { expect, test, type Frame, type FrameLocator, type Locator, type Page } from '@playwright/test'
import { demoBaseUrl } from './urls'
import { refreshFtb056Auth } from './support/ftb-056-text-fixture'
import { openNativeCharts } from './support/native-chart-fixture'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires a running Compose stack')

async function ensureUniqueIdByColor(page: Page, frame: FrameLocator, id: string, color: string, expectedCss?: string): Promise<void> {
  await expect.poll(async (): Promise<boolean> => {
    const target: Locator = frame.locator(`#${id}`)
    if (await target.count() === 1) {
      if (expectedCss === undefined) return true
      return await target.evaluate((element: HTMLElement, expected: string): boolean => getComputedStyle(element).backgroundColor === expected, expectedCss)
    }
    const input: Locator = page.locator('#raw-background-color')
    if (await input.isVisible().catch((): boolean => false)) {
      await input.fill('#fde68a')
      await input.fill(color)
    }
    return false
  }, { timeout: 15_000 }).toBe(true)
}

async function ensureUniqueIdByMode(page: Page, frame: FrameLocator, id: string): Promise<void> {
  await expect.poll(async (): Promise<number> => {
    const count: number = await frame.locator(`#${id}`).count()
    if (count === 1) return count
    const dark: Locator = page.getByRole('button', { name: 'Dark mode', exact: true })
    const light: Locator = page.getByRole('button', { name: 'Light mode', exact: true })
    if (await dark.count() > 0) {
      await dark.click()
      await light.click()
    }
    return await frame.locator(`#${id}`).count()
  }, { timeout: 15_000 }).toBe(1)
}

test('isolates a repeated Inspector target with a persisted unique ID', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => { localStorage.removeItem('ftb-theme'); localStorage.setItem('ftb-onboarding-tour', JSON.stringify({ schemaVersion: 1, completedAt: new Date().toISOString() })) })
  await page.goto('/')
  const frame = page.frameLocator('iframe[title="Filament preview"]')
  const commerce: Locator = frame.locator('.fi-section-header').filter({hasText:'Commerce overview'})
  const revenue: Locator = frame.locator('.fi-section-header').filter({hasText:'Revenue and orders'})
  await expect(commerce).toHaveCount(1)
  await expect(revenue).toHaveCount(1)
  const before: string = await commerce.evaluate((element: Element): string => getComputedStyle(element).backgroundColor)
  const bottomBefore: string = await commerce.locator('.fi-section-header-text-ctn').evaluate((element: Element): string => getComputedStyle(element).backgroundColor)
  await page.getByRole('button', { name: 'Inspector' }).click()
  await revenue.click()
  await expect(page.locator('#unique-element-id-toggle')).toBeVisible()
  await page.locator('#unique-element-id-toggle').check()
  const id = await page.locator('#unique-element-id').inputValue()
  expect(id).toMatch(/^[A-Za-z][A-Za-z0-9_-]{0,63}$/)
  await page.locator('#raw-background-color').fill('#fef3c7')
  await ensureUniqueIdByColor(page, frame, id, '#fef3c7', 'rgb(254, 243, 199)')
  await expect(commerce).toHaveCSS('background-color',before)
  await expect(commerce.locator('.fi-section-header-text-ctn')).toHaveCSS('background-color', bottomBefore)

  await page.getByRole('button', { name: 'Hover', exact: true }).click()
  await page.locator('#raw-background-color').fill('#bfdbfe')
  await ensureUniqueIdByColor(page, frame, id, '#bfdbfe', 'rgb(254, 243, 199)')
  await expect.poll(() => page.evaluate(() => Object.values(localStorage).join('\n'))).toContain(`#${id}:hover`)
  await frame.locator(`#${id}`).hover()
  await expect(frame.locator(`#${id}`)).toHaveCSS('background-color', 'rgb(191, 219, 254)')
  await page.getByRole('button', { name: 'Focus', exact: true }).click()
  await page.locator('#raw-background-color').fill('#ddd6fe')
  await ensureUniqueIdByColor(page, frame, id, '#ddd6fe', 'rgb(254, 243, 199)')
  await expect.poll(async (): Promise<boolean> => {
    const target: Locator = frame.locator(`#${id}`)
    if (await target.count() !== 1) return false
    await target.evaluate((element: HTMLElement): void => { element.setAttribute('tabindex', '0'); element.focus() })
    return await target.evaluate((element: HTMLElement): boolean => getComputedStyle(element).backgroundColor === 'rgb(221, 214, 254)')
  }, { timeout: 15_000 }).toBe(true)

  await ensureUniqueIdByColor(page, frame, id, '#ddd6fe', 'rgb(254, 243, 199)')
  await page.locator('#unique-element-id').fill('bottom-header-renamed')
  await expect(frame.locator('#bottom-header-renamed')).toHaveCount(1)
  await expect(frame.locator(`#${id}`)).toHaveCount(0)

  await page.getByLabel('Undo', { exact: true }).click()
  await expect(frame.locator(`#${id}`)).toHaveCount(1)
  await page.getByLabel('Redo', { exact: true }).click()
  await expect(frame.locator('#bottom-header-renamed')).toHaveCount(1)

  await page.locator('#unique-element-id').fill(id)
  await page.getByRole('button', { name: 'Default', exact: true }).click()
  await page.getByRole('button', { name: 'Reset raw element override', exact: true }).click()
  await expect(frame.locator(`#${id}`)).toHaveCSS('background-color', before)
  await page.locator('summary[aria-label="Export actions"]').click()
  const [jsonDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export theme JSON' }).click(),
  ])
  const jsonStream = await jsonDownload.createReadStream()
  let json = ''
  for await (const chunk of jsonStream ?? []) json += chunk.toString()
  expect(json).toContain(`"id": "${id}"`)
  await page.waitForTimeout(400)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Inspector' })).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Inspector' }).click()
  await revenue.click()
  await expect(page.locator('#unique-element-id')).toHaveValue(id)
  await expect(frame.locator(`#${id}`)).toHaveCount(1)
  await expect(commerce).toHaveCSS('background-color',before)
})

test('supports keyboard ID enable, edit, disable, and visible Inspector status', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('ftb-onboarding-tour', JSON.stringify({ schemaVersion: 1, completedAt: new Date().toISOString() })) })
  await page.goto('/')
  const frame = page.frameLocator('iframe[title="Filament preview"]')
  const inspector = page.getByRole('button', { name: 'Inspector' })
  await inspector.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-inspector-status]')).toContainText('Inspector enabled')
  await frame.locator('.fi-section-header').nth(1).click()
  const toggle = page.locator('#unique-element-id-toggle')
  await toggle.focus()
  await page.keyboard.press('Space')
  await expect(toggle).toBeChecked()
  const input = page.locator('#unique-element-id')
  await input.focus()
  await page.keyboard.type('keyboard-header')
  await expect(input).toHaveValue(/keyboard-header$/)
  await input.focus()
  await toggle.focus()
  await page.keyboard.press('Space')
  await expect(toggle).not.toBeChecked()
  await expect(input).toBeDisabled()
  await expect(page.locator('[data-inspector-status]')).toContainText('fi-section-header')
})

test('inherits a light unique value into dark mode until dark is explicitly edited', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('ftb-onboarding-tour', JSON.stringify({ schemaVersion: 1, completedAt: new Date().toISOString() })) })
  await page.goto('/')
  const frame = page.frameLocator('iframe[title="Filament preview"]')
  await page.getByRole('button', { name: 'Inspector' }).click()
  await frame.locator('.fi-section-header').nth(1).click()
  await page.locator('#unique-element-id-toggle').check()
  const id = await page.locator('#unique-element-id').inputValue()
  await page.locator('#raw-background-color').fill('#fef3c7')
  await expect(frame.locator(`#${id}`)).toHaveCSS('background-color', 'rgb(254, 243, 199)')
  await page.getByRole('button', { name: 'Dark mode' }).click()
  await ensureUniqueIdByColor(page, frame, id, '#fef3c7', 'rgb(254, 243, 199)')
  await expect(frame.locator(`#${id}`)).toHaveCSS('background-color', 'rgb(254, 243, 199)')
  await page.locator('#raw-background-color').fill('#1e3a8a')
  await ensureUniqueIdByColor(page, frame, id, '#1e3a8a', 'rgb(30, 58, 138)')
  await expect(frame.locator(`#${id}`)).toHaveCSS('background-color', 'rgb(30, 58, 138)')
  await page.getByRole('button', { name: 'Light mode' }).click()
  await ensureUniqueIdByColor(page, frame, id, '#fef3c7', 'rgb(254, 243, 199)')
  await expect(frame.locator(`#${id}`)).toHaveCSS('background-color', 'rgb(254, 243, 199)')
})

test('exports a unique rule that matches the same ID in a clean fixture', async ({ page, context }) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('ftb-onboarding-tour', JSON.stringify({ schemaVersion: 1, completedAt: new Date().toISOString() })) })
  await page.goto('/')
  const frame = page.frameLocator('iframe[title="Filament preview"]')
  await page.getByRole('button', { name: 'Inspector' }).click()
  await frame.locator('.fi-section-header').nth(1).click()
  await page.locator('#unique-element-id-toggle').check()
  const id = await page.locator('#unique-element-id').inputValue()
  await page.locator('#raw-background-color').fill('#fef3c7')
  await ensureUniqueIdByColor(page, frame, id, '#fef3c7', 'rgb(254, 243, 199)')
  const previewColor = await frame.locator(`#${id}`).evaluate((element) => getComputedStyle(element).backgroundColor)

  await page.locator('summary[aria-label="Export actions"]').click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download vanilla CSS' }).click(),
  ])
  const stream = await download.createReadStream()
  let css = ''
  for await (const chunk of stream ?? []) css += chunk.toString()
  expect(css).toContain(`#${id} {`)

  const clean = await context.newPage()
  await clean.goto(`${demoBaseUrl}/demo/admin`)
  await clean.locator('.fi-section-header-text-ctn').nth(1).evaluate((element, value) => { element.id = value as string }, id)
  await clean.addStyleTag({ content: css })
  await expect(clean.locator(`#${id}`)).toHaveCSS('background-color', previewColor)
  await clean.close()
})

test('rejects an application-owned or duplicate ID without changing accepted preview state', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('ftb-onboarding-tour', JSON.stringify({ schemaVersion: 1, completedAt: new Date().toISOString() })) })
  await page.goto('/')
  const frame = page.frameLocator('iframe[title="Filament preview"]')
  await page.getByRole('button', { name: 'Inspector' }).click()
  await frame.locator('.fi-section-header').nth(0).click()
  await page.locator('#unique-element-id-toggle').check()
  const firstId = await page.locator('#unique-element-id').inputValue()
  await frame.locator('.fi-section-header').nth(1).click()
  await page.locator('#unique-element-id-toggle').check()
  const secondId = await page.locator('#unique-element-id').inputValue()
  await page.locator('#unique-element-id').fill(firstId)
  await expect(page.locator('#unique-element-id-error')).toContainText('already assigned')
  await expect(page.locator('#unique-element-id')).toHaveValue(secondId)
  await ensureUniqueIdByMode(page, frame, firstId)
  await ensureUniqueIdByMode(page, frame, secondId)
  await expect(frame.locator(`#${firstId}`)).toHaveCount(1)
  await expect(frame.locator(`#${secondId}`)).toHaveCount(1)
})

test('fails closed when an application-owned ID collides with the accepted assignment', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('ftb-onboarding-tour', JSON.stringify({ schemaVersion: 1, completedAt: new Date().toISOString() })) })
  await refreshFtb056Auth(page)
  await page.goto('/')
  const frame = page.frameLocator('iframe[title="Filament preview"]')
  await expect(frame.locator('.fi-section-header').filter({hasText:'Revenue and orders'})).toBeVisible()
  // The host-owned ID must survive the assertion window. Dashboard widgets poll
  // and replace their server-rendered headers; these existing fixtures do not.
  await openNativeCharts(page)
  const headers: Locator = frame.locator('.fi-wi-chart .fi-section-header-text-ctn')
  await page.getByRole('button', { name: 'Inspector' }).click()
  // Select this container exactly; physical hit testing is covered separately.
  await headers.nth(1).dispatchEvent('click')
  await page.locator('#unique-element-id-toggle').check()
  const id = await page.locator('#unique-element-id').inputValue()
  await expect(headers.nth(1)).toHaveAttribute('id', id)
  await expect(headers.nth(1)).toHaveAttribute('data-ftb-unique-id', 'true')
  await expect(headers.first()).not.toHaveAttribute('data-ftb-unique-id', 'true')
  // Reproduce a morph with a cloned managed node, without racing a server poll
  // that would also replace the independently simulated application-owned node.
  await headers.nth(1).evaluate((element: Element): void => { element.replaceWith(element.cloneNode(true)) })
  await headers.first().evaluate((element: Element, value: string): void => { element.id = value }, id)
  await page.locator('#raw-background-color').fill('#fef3c7')
  await expect(headers.first()).toHaveAttribute('id', id)
  await expect(headers.nth(1)).not.toHaveAttribute('id', id)
  await expect(headers.first()).not.toHaveCSS('background-color', 'rgb(254, 243, 199)')
  await expect.poll(() => page.evaluate(() => Object.values(localStorage).join('\n'))).toContain(`"id":"${id}"`)
  await headers.first().evaluate((element: Element): void => { element.removeAttribute('id') })
  await expect(headers.nth(1)).toHaveAttribute('id', id)
  await expect(headers.nth(1)).toHaveAttribute('data-ftb-unique-id', 'true')
  await expect(frame.locator(`#${id}`)).toHaveCount(1)
})

test('retries an accepted assignment after preview navigation away and back', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('ftb-onboarding-tour', JSON.stringify({ schemaVersion: 1, completedAt: new Date().toISOString() })) })
  await page.goto('/')
  const frame = page.frameLocator('iframe[title="Filament preview"]')
  await page.getByRole('button', { name: 'Inspector' }).click()
  await frame.locator('.fi-section-header').nth(1).click()
  await page.locator('#unique-element-id-toggle').check()
  const id = await page.locator('#unique-element-id').inputValue()
  await page.getByRole('button', { name: 'Inspector' }).click()
  await page.frames().find((candidate) => candidate !== page.mainFrame())?.evaluate(() => { window.location.href = '/demo/admin/showcase' })
  await expect.poll(() => page.frames().find((candidate) => candidate !== page.mainFrame())?.url() ?? '').toContain('/showcase')
  await page.frames().find((candidate) => candidate !== page.mainFrame())?.evaluate(() => { window.location.href = '/demo/admin' })
  await expect.poll(() => page.frames().find((candidate) => candidate !== page.mainFrame())?.url() ?? '').toMatch(/\/demo\/admin$/)
  await expect(frame.locator(`#${id}`)).toHaveCount(1)
})
