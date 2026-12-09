import { expect, test, type FrameLocator, type Locator, type Page } from '@playwright/test'

import { builderBaseUrl } from './urls'

type BoundingBox = { x: number; y: number; width: number; height: number }

async function openPreview(page: Page): Promise<void> {
  await page.goto(builderBaseUrl)
  await expect(page.locator('[data-editor-iframe]')).toBeVisible()
}

async function enableComparison(page: Page): Promise<void> {
  const toggle: Locator = page.locator('[data-preview-compare-toggle]')
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-stock-iframe]')).toBeVisible()
}

test.describe('FTB-019 responsive preview and comparison', (): void => {
  test('offers desktop, tablet, and mobile presets with a visible current width', async ({ page }: { page: Page }): Promise<void> => {
    await openPreview(page)
    const readout: Locator = page.locator('[data-preview-width]')
    await expect(readout).toBeVisible()
    for (const [preset, width] of [['desktop', 1280], ['tablet', 820], ['mobile', 390]] as const) {
      const button: Locator = page.locator(`[data-preview-preset="${preset}"]`)
      await button.click()
      await expect(button).toHaveAttribute('aria-pressed', 'true')
      await expect(readout).toHaveText(`${width} px`)
      const frame: BoundingBox | null = await page.locator('[data-editor-iframe]').boundingBox()
      expect(frame).not.toBeNull()
      expect(Math.round(frame!.width)).toBe(width)
    }
  })

  test('drags the preview to an arbitrary supported width and updates the readout', async ({ page }: { page: Page }): Promise<void> => {
    await openPreview(page)
    await page.locator('[data-preview-preset="mobile"]').click()
    const readout: Locator = page.locator('[data-preview-width]')
    const before: BoundingBox | null = await page.locator('[data-editor-iframe]').boundingBox()
    expect(before).not.toBeNull()
    const handle: BoundingBox | null = await page.getByRole('separator', { name: 'Resize preview width' }).boundingBox()
    expect(handle).not.toBeNull()
    await page.mouse.move(handle!.x + handle!.width / 2, handle!.y + handle!.height / 2)
    await page.mouse.down()
    await page.mouse.move(handle!.x + handle!.width / 2 + 140, handle!.y + handle!.height / 2)
    await page.mouse.up()
    const after: BoundingBox | null = await page.locator('[data-editor-iframe]').boundingBox()
    expect(after).not.toBeNull()
    expect(Math.round(after!.width)).toBeGreaterThan(Math.round(before!.width) + 100)
    await expect(readout).toHaveText(`${Math.round(after!.width)} px`)
    expect(Math.round(after!.width)).toBeGreaterThan(390)
  })

  test('compares untouched stock Filament with the current theme across a draggable split', async ({ page }: { page: Page }): Promise<void> => {
    await openPreview(page)
    await page.getByRole('textbox', { name: 'Primary color text' }).fill('#0f766e')
    await enableComparison(page)
    await expect(page.locator('[data-preview-label="stock"]')).toHaveText('Stock')
    await expect(page.locator('[data-preview-label="current"]')).toHaveText('Current theme')
    await expect(page.locator('[data-preview-inspector-note]')).toContainText('Inspector works on the Current theme')

    const themed: FrameLocator = page.frameLocator('[data-editor-iframe]')
    const stock: FrameLocator = page.frameLocator('[data-stock-iframe]')
    await expect.poll(async (): Promise<number> => themed.locator('#ftb-managed-theme').count()).toBe(1)
    await expect.poll(async (): Promise<number> => stock.locator('#ftb-managed-theme').count()).toBe(0)
    const themedPrimary: string = await themed.locator('html').evaluate((html: HTMLElement): string => getComputedStyle(html).getPropertyValue('--ftb-palette-primary-500').trim())
    const stockPrimary: string = await stock.locator('html').evaluate((html: HTMLElement): string => getComputedStyle(html).getPropertyValue('--ftb-palette-primary-500').trim())
    expect(themedPrimary).not.toBe('')
    expect(stockPrimary).toBe('')

    const split: Locator = page.getByRole('separator', { name: 'Resize comparison split' })
    await expect(split).toHaveAttribute('aria-valuenow', '50')
    const splitBox: BoundingBox | null = await split.boundingBox()
    expect(splitBox).not.toBeNull()
    await page.mouse.move(splitBox!.x + splitBox!.width / 2, splitBox!.y + splitBox!.height / 2)
    await page.mouse.down()
    await page.mouse.move(splitBox!.x - 120, splitBox!.y + splitBox!.height / 2)
    await page.mouse.up()
    const splitAfter: number = Number(await split.getAttribute('aria-valuenow'))
    expect(splitAfter).toBeLessThan(50)
    expect(splitAfter).toBeGreaterThanOrEqual(10)
  })

  test('keeps Inspector targeting only the current themed iframe', async ({ page }: { page: Page }): Promise<void> => {
    await openPreview(page)
    await enableComparison(page)
    await page.getByRole('button', { name: 'Inspector' }).click()
    await expect(page.locator('[data-preview-inspector-note]')).toBeVisible()

    const stockSection: Locator = page.frameLocator('[data-stock-iframe]').locator('.fi-section:visible').first()
    const stockBox: BoundingBox | null = await stockSection.boundingBox()
    expect(stockBox).not.toBeNull()
    await stockSection.click({ position: { x: 40, y: 20 } })
    await page.waitForTimeout(250)
    await expect(page.getByRole('tab', { name: 'Inspector' })).toHaveCount(0)

    const themedSection: Locator = page.frameLocator('[data-editor-iframe]').locator('.fi-section:visible').first()
    const themedBox: BoundingBox | null = await themedSection.boundingBox()
    expect(themedBox).not.toBeNull()
    await themedSection.click({ position: { x: themedBox!.width - 40, y: 20 } })
    await expect(page.getByRole('tab', { name: 'Inspector' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Inspector' })).toHaveAttribute('aria-selected', 'true')
  })

  test('restores responsive preview state after a session reload', async ({ page }: { page: Page }): Promise<void> => {
    await openPreview(page)
    await page.locator('[data-preview-preset="tablet"]').click()
    await enableComparison(page)
    const split: Locator = page.getByRole('separator', { name: 'Resize comparison split' })
    await split.focus()
    await split.press('ArrowLeft')
    const expectedSplit: string = (await split.getAttribute('aria-valuenow')) ?? ''
    expect(Number(expectedSplit)).toBeLessThan(50)

    await page.reload()
    await expect(page.locator('[data-editor-iframe]')).toBeVisible()
    await expect(page.locator('[data-preview-preset="tablet"]')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('[data-preview-width]')).toHaveText('820 px')
    await expect(page.locator('[data-preview-compare-toggle]')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('[data-stock-iframe]')).toBeVisible()
    await expect(page.getByRole('separator', { name: 'Resize comparison split' })).toHaveAttribute('aria-valuenow', expectedSplit)
  })
})
