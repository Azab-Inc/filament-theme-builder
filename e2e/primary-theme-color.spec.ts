import { expect, test, type Locator, type Page } from '@playwright/test'
import { authenticate, baseUrl } from './color-picker-acceptance.helpers'
import { resetBuilderStorage } from './support/reset-builder-storage'

test('primary color chooser offers theme swatches without changing the other mode', async ({ page }: { page: Page }): Promise<void> => {
  test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the canonical Compose stack')
  await authenticate(page)
  await page.evaluate(resetBuilderStorage)
  await page.goto(baseUrl)
  const primary: Locator = page.getByLabel('Primary color text', { exact: true })
  await primary.fill('#123456')
  await page.getByRole('button', { name: 'Dark mode', exact: true }).click()
  await primary.fill('#654321')
  await page.getByRole('button', { name: 'Choose Primary color from Tailwind palette' }).click()
  const dialog: Locator = page.getByRole('dialog', { name: 'Primary color color choices' })
  await dialog.getByRole('tab', { name: 'Theme', exact: true }).click()
  const choice: Locator = dialog.getByRole('button', { name: 'success 500', exact: true })
  const swatch: string = await choice.locator('[data-theme-color-swatch]').evaluate((node: HTMLElement): string => getComputedStyle(node).backgroundColor)
  await choice.click()
  await expect(primary).not.toHaveValue('#654321')
  const selected: string = await primary.inputValue()
  expect(selected).toMatch(/^#[\da-f]{6}$/i)
  expect(swatch).toBe(`rgb(${parseInt(selected.slice(1, 3), 16)}, ${parseInt(selected.slice(3, 5), 16)}, ${parseInt(selected.slice(5, 7), 16)})`)
  await page.getByRole('button', { name: 'Light mode', exact: true }).click()
  await expect(primary).toHaveValue('#123456')
  await page.getByRole('button', { name: 'Dark mode', exact: true }).click()
  await expect(primary).toHaveValue(selected)
})
