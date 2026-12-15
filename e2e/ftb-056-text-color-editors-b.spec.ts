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

test.describe('FTB-056 text-color editors b.spec', (): void => {
  test.skip(process.env.COMPOSE_E2E !== '1', 'requires the canonical Compose stack')
  test.describe.configure({ timeout: 120000 })

  test('projects the same RichEditor text selector across a second clean native consumer', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/forms-showcase`, { waitUntil: 'networkidle' })

    const editors: Locator = frame!.locator('.fi-fo-rich-editor')
    await expect(editors.first()).toBeVisible({ timeout: 30000 })
    await expect(editors).toHaveCount(2, { timeout: 30000 })
    const secondEditor: Locator = editors.nth(1)
    const secondText: Locator = secondEditor.locator('.fi-fo-rich-editor-content')
    const secondToolbar: Locator = secondEditor.locator('.fi-fo-rich-editor-toolbar')
    const nativeToolbarColor: string = await secondToolbar.evaluate((element: HTMLElement): string => getComputedStyle(element).color)
    await page.locator('#form-control-rich-editor-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => secondText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await secondToolbar.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeToolbarColor)
    await switchFtb056Mode(page, 'Dark')
    const nativeDarkToolbarColor: string = await waitForStableComputedStyle(secondToolbar, 'color')
    await page.locator('#form-control-rich-editor-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => secondText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    expect(await secondToolbar.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeDarkToolbarColor)
  })

  test('projects one-time-code digit text without changing its surface background or neighboring input', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/forms-showcase`)

    const codeInput: Locator = frame!.locator('.fi-one-time-code-input-ctn').first()
    await expect(codeInput).toBeVisible({ timeout: 30000 })
    const digit: Locator = codeInput.locator('.fi-one-time-code-input-digit').first()
    const neighboringInput: Locator = frame!.getByRole('textbox', { name: 'Contact email*' })
    const nativeNeighborColor: string = await neighboringInput.evaluate((element: HTMLInputElement): string => getComputedStyle(element).color)
    const nativeBackgroundColor: string = await codeInput.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    await page.locator('#form-control-one-time-code-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => digit.evaluate((element: HTMLInputElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await neighboringInput.evaluate((element: HTMLInputElement): string => getComputedStyle(element).color)).toBe(nativeNeighborColor)
    expect(await codeInput.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeBackgroundColor)
    await switchFtb056Mode(page, 'Dark')
    const nativeDarkNeighborColor: string = await waitForStableComputedStyle(neighboringInput, 'color')
    const nativeDarkBackgroundColor: string = await waitForStableComputedStyle(codeInput, 'backgroundColor')
    await page.locator('#form-control-one-time-code-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => digit.evaluate((element: HTMLInputElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    expect(await neighboringInput.evaluate((element: HTMLInputElement): string => getComputedStyle(element).color)).toBe(nativeDarkNeighborColor)
    expect(await codeInput.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeDarkBackgroundColor)
  })

  test('projects the same one-time-code digit selector across a second clean native consumer', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/forms-showcase`)

    const codeInputs: Locator = frame!.locator('.fi-one-time-code-input-ctn')
    await expect(codeInputs).toHaveCount(2)
    const secondCodeInput: Locator = codeInputs.nth(1)
    const secondDigit: Locator = secondCodeInput.locator('.fi-one-time-code-input-digit').first()
    const nativeBackgroundColor: string = await secondCodeInput.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    await page.locator('#form-control-one-time-code-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => secondDigit.evaluate((element: HTMLInputElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await secondCodeInput.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeBackgroundColor)
    await switchFtb056Mode(page, 'Dark')
    const nativeDarkBackgroundColor: string = await secondCodeInput.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    await page.locator('#form-control-one-time-code-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => secondDigit.evaluate((element: HTMLInputElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    expect(await secondCodeInput.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeDarkBackgroundColor)
  })

  test('projects ModalTableSelect placeholder text without changing its action or surface background', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/forms-showcase`, { waitUntil: 'networkidle' })

    const tableSelect: Locator = frame!.locator('.fi-fo-modal-table-select').first()
    await expect(tableSelect).toBeVisible()
    const tableSelects: Locator = frame!.locator('.fi-fo-modal-table-select')
    await expect(tableSelects).toHaveCount(2)
    await expect(tableSelects.nth(1).getByText('Choose a preferred inventory item', { exact: true })).toBeVisible()
    const placeholder: Locator = tableSelect.locator('.fi-fo-modal-table-select-placeholder')
    const secondPlaceholder: Locator = tableSelects.nth(1).locator('.fi-fo-modal-table-select-placeholder')
    const action: Locator = tableSelect.locator('button').first()
    const nativeActionColor: string = await action.evaluate((element: HTMLElement): string => getComputedStyle(element).color)
    const nativeBackgroundColor: string = await tableSelect.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    await page.locator('#form-control-modal-table-select-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => placeholder.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    await expect.poll((): Promise<string> => secondPlaceholder.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await action.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeActionColor)
    expect(await tableSelect.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeBackgroundColor)
    await switchFtb056Mode(page, 'Dark')
    const nativeDarkActionColor: string = await action.evaluate((element: HTMLElement): string => getComputedStyle(element).color)
    const nativeDarkBackgroundColor: string = await tableSelect.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    await page.locator('#form-control-modal-table-select-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => placeholder.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    await expect.poll((): Promise<string> => secondPlaceholder.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    expect(await action.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeDarkActionColor)
    expect(await tableSelect.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeDarkBackgroundColor)
  })

})
