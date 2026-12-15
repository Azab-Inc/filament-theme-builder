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

test.describe('FTB-056 text-color editors a.spec', (): void => {
  test.skip(process.env.COMPOSE_E2E !== '1', 'requires the canonical Compose stack')
  test.describe.configure({ timeout: 120000 })

  test('inspects Checkbox surrounding label text before promoting the checkbox target', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/forms-showcase`, { waitUntil: 'networkidle' })

    const surroundingField: Locator = frame!.getByText('Marketing consent', { exact: true }).first().locator('xpath=ancestor::*[contains(@class, "fi-fo-field")][1]')
    await expect(surroundingField).toBeVisible()
    const checkbox: Locator = surroundingField.locator('.fi-checkbox-input').first()
    await expect(checkbox).toBeVisible()
    const nativeCheckboxColor: string = await checkbox.evaluate((element: HTMLInputElement): string => getComputedStyle(element).color)
    await page.locator('#form-control-checkbox-global-color').fill('#be123c')
    const labelText: Locator = surroundingField.locator('.fi-checkbox-input + .fi-fo-field-label-content')
    await expect.poll((): Promise<string> => labelText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await checkbox.evaluate((element: HTMLInputElement): string => getComputedStyle(element).color)).toBe(nativeCheckboxColor)
    const secondField: Locator = frame!.getByText('SMS updates', { exact: true }).first().locator('xpath=ancestor::*[contains(@class, "fi-fo-field")][1]')
    await expect(secondField.locator('.fi-checkbox-input + .fi-fo-field-label-content')).toBeVisible()
    await expect.poll((): Promise<string> => secondField.locator('.fi-checkbox-input + .fi-fo-field-label-content').evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    await switchFtb056Mode(page, 'Dark')
    const nativeDarkCheckboxColor: string = await checkbox.evaluate((element: HTMLInputElement): string => getComputedStyle(element).color)
    await page.locator('#form-control-checkbox-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => labelText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    expect(await checkbox.evaluate((element: HTMLInputElement): string => getComputedStyle(element).color)).toBe(nativeDarkCheckboxColor)
    await expect.poll((): Promise<string> => secondField.locator('.fi-checkbox-input + .fi-fo-field-label-content').evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
  })

  test('projects MarkdownEditor text without changing editor chrome or surface background', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/forms-showcase`)

    const markdownEditor: Locator = frame!.locator('.fi-fo-markdown-editor').first()
    await expect(markdownEditor).toBeVisible()
    const markdownText: Locator = markdownEditor.locator('.CodeMirror-code')
    const editorChrome: Locator = markdownEditor.locator('.CodeMirror-gutters')
    const nativeChromeColor: string = await editorChrome.evaluate((element: HTMLElement): string => getComputedStyle(element).color)
    const nativeBackgroundColor: string = await markdownEditor.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    await page.locator('#form-control-markdown-editor-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => markdownText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await editorChrome.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeChromeColor)
    expect(await markdownEditor.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeBackgroundColor)
    await switchFtb056Mode(page, 'Dark')
    const nativeDarkChromeColor: string = await waitForStableComputedStyle(editorChrome, 'color')
    const nativeDarkBackgroundColor: string = await waitForStableComputedStyle(markdownEditor, 'backgroundColor')
    await page.locator('#form-control-markdown-editor-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => markdownText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    expect(await editorChrome.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeDarkChromeColor)
    expect(await markdownEditor.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeDarkBackgroundColor)
  })

  test('projects the same MarkdownEditor text selector across a second clean native consumer', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/forms-showcase`, { waitUntil: 'networkidle' })

    const editors: Locator = frame!.locator('.fi-fo-markdown-editor')
    await expect(editors).toHaveCount(2, { timeout: 30000 })
    const secondEditor: Locator = editors.nth(1)
    const secondText: Locator = secondEditor.locator('.CodeMirror-code')
    const secondChrome: Locator = secondEditor.locator('.CodeMirror-gutters')
    const nativeChromeColor: string = await secondChrome.evaluate((element: HTMLElement): string => getComputedStyle(element).color)
    await page.locator('#form-control-markdown-editor-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => secondText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await secondChrome.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeChromeColor)
    await switchFtb056Mode(page, 'Dark')
    const nativeDarkChromeColor: string = await waitForStableComputedStyle(secondChrome, 'color')
    await page.locator('#form-control-markdown-editor-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => secondText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    expect(await secondChrome.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeDarkChromeColor)
  })

  test('projects RichEditor text without changing editor chrome or surface background', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/forms-showcase`)

    const richEditor: Locator = frame!.locator('.fi-fo-rich-editor').first()
    await expect(richEditor).toBeVisible()
    const richText: Locator = richEditor.locator('.fi-fo-rich-editor-content .ProseMirror')
    const editorToolbar: Locator = richEditor.locator('.fi-fo-rich-editor-toolbar')
    const nativeToolbarColor: string = await editorToolbar.evaluate((element: HTMLElement): string => getComputedStyle(element).color)
    const nativeBackgroundColor: string = await richEditor.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    await page.locator('#form-control-rich-editor-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => richText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await editorToolbar.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeToolbarColor)
    expect(await richEditor.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeBackgroundColor)
    await switchFtb056Mode(page, 'Dark')
    const nativeDarkToolbarColor: string = await waitForStableComputedStyle(editorToolbar, 'color')
    const nativeDarkBackgroundColor: string = await waitForStableComputedStyle(richEditor, 'backgroundColor')
    await page.locator('#form-control-rich-editor-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => richText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    expect(await editorToolbar.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeDarkToolbarColor)
    expect(await richEditor.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeDarkBackgroundColor)
  })

})
