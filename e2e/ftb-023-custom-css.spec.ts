import { expect, test, type Download, type FrameLocator, type Locator, type Page } from '@playwright/test'
import { resetBuilderStorageOnce } from './support/reset-builder-storage'
import { builderBaseUrl } from './urls'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the canonical Compose stack')
test.use({ acceptDownloads: true })

const customCss: string = ':root { --ftb-palette-primary-500: rgb(1, 2, 3); }'
const alternateCss: string = ':root { --ftb-palette-primary-500: rgb(4, 5, 6); }'
const unsafeCss: string = '/* </style><script>alert(1)</script> */ body { color: rgb(9, 9, 9); }'

function preview(page: Page): FrameLocator {
  return page.frameLocator('iframe[title="Filament preview"]')
}

function customCssEditor(page: Page): Locator {
  return page.locator('#advanced-custom-css')
}

async function computedPrimaryShade(page: Page): Promise<string> {
  return preview(page)
    .locator('body')
    .evaluate((): string => getComputedStyle(document.documentElement).getPropertyValue('--ftb-palette-primary-500').trim())
}

async function managedStyleText(page: Page): Promise<string> {
  return preview(page)
    .locator('body')
    .evaluate((): string => document.getElementById('ftb-managed-theme')?.textContent ?? '')
}

async function openExportMenu(page: Page): Promise<void> {
  const summary: Locator = page.locator('summary[aria-label="Export actions"]')
  if (!(await summary.evaluate((element: Element): boolean => element.parentElement?.hasAttribute('open') ?? false))) await summary.click()
}

async function openTools(page: Page): Promise<void> {
  const summary: Locator = page.locator('summary[data-tour="tools"]')
  if (!(await page.getByRole('button', { name: 'Import theme' }).isVisible())) await summary.click()
}

async function readDownload(download: Download): Promise<string> {
  const stream: Awaited<ReturnType<Download['createReadStream']>> = await download.createReadStream()
  let text: string = ''
  for await (const chunk of stream ?? []) text += chunk.toString()
  return text
}

test.describe('FTB-023 advanced custom CSS', (): void => {
  test.beforeEach(async ({ page }: { page: Page }): Promise<void> => {
    await page.addInitScript(resetBuilderStorageOnce)
    await page.goto(builderBaseUrl)
    await page.getByRole('tab', { name: 'Advanced' }).click()
  })

  test('applies ordered custom CSS live, preserves the last valid preview, persists, exports, and imports it', async ({
    page,
  }: {
    page: Page
  }): Promise<void> => {
    test.setTimeout(120_000)
    const editor: Locator = customCssEditor(page)
    await expect(editor).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Advanced custom CSS escape hatch' })).toBeVisible()
    await expect(page.locator('[data-editor-section="advanced"]')).toContainText('only when the visual controls cannot express the change')

    await editor.fill(customCss)
    await expect.poll(async (): Promise<string> => computedPrimaryShade(page)).toBe('rgb(1, 2, 3)')
    const orderedStyle: string = await managedStyleText(page)
    expect(orderedStyle).toContain(customCss)
    expect(orderedStyle.indexOf('--ftb-palette-primary-500')).toBeLessThan(orderedStyle.indexOf(customCss))

    await page.getByRole('button', { name: 'Undo', exact: true }).click()
    await expect(editor).toHaveValue('')
    await expect.poll(async (): Promise<string> => computedPrimaryShade(page)).not.toBe('rgb(1, 2, 3)')
    await page.getByRole('button', { name: 'Redo', exact: true }).click()
    await expect(editor).toHaveValue(customCss)
    await expect.poll(async (): Promise<string> => computedPrimaryShade(page)).toBe('rgb(1, 2, 3)')

    await editor.fill(unsafeCss)
    await expect(page.getByRole('alert')).toContainText('unsafe content')
    await expect.poll(async (): Promise<string> => computedPrimaryShade(page)).toBe('rgb(1, 2, 3)')

    await editor.fill(alternateCss)
    await expect.poll(async (): Promise<string> => computedPrimaryShade(page)).toBe('rgb(4, 5, 6)')
    await expect.poll(async (): Promise<boolean> => page.evaluate((): boolean => Object.values(localStorage).some((value: string): boolean => value.includes('rgb(4, 5, 6)')))).toBe(true)

    await page.reload()
    await page.getByRole('tab', { name: 'Advanced' }).click()
    await expect(customCssEditor(page)).toHaveValue(alternateCss)
    await expect.poll(async (): Promise<string> => computedPrimaryShade(page)).toBe('rgb(4, 5, 6)')

    await openExportMenu(page)
    const jsonDownloadPromise: Promise<Download> = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export theme JSON' }).click()
    const jsonDownload: Download = await jsonDownloadPromise
    const json: { customCss?: string } = JSON.parse(await readDownload(jsonDownload)) as { customCss?: string }
    expect(json.customCss).toBe(alternateCss)
    const jsonPath: string | null = await jsonDownload.path()
    expect(jsonPath).toBeTruthy()

    await openExportMenu(page)
    const cssDownloadPromise: Promise<Download> = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download vanilla CSS' }).click()
    const css: string = await readDownload(await cssDownloadPromise)
    expect(css).toContain('/* Advanced custom CSS */')
    expect(css).toContain(alternateCss)
    expect(css.indexOf('/* Advanced raw-element overrides */')).toBeLessThan(css.indexOf('/* Advanced custom CSS */'))

    await openTools(page)
    await page.getByRole('button', { name: 'Import theme' }).click()
    await page.getByLabel('Theme JSON file', { exact: true }).setInputFiles(jsonPath!)
    await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeVisible()
    await page.getByRole('textbox', { name: 'Theme name' }).fill('Custom CSS import')
    await page.getByRole('button', { name: 'Confirm import' }).click()
    await expect(page.locator('[data-active-theme-name]')).toHaveText('Custom CSS import')
    await page.getByRole('tab', { name: 'Advanced' }).click()
    await expect(customCssEditor(page)).toHaveValue(alternateCss)
    await expect.poll(async (): Promise<string> => computedPrimaryShade(page)).toBe('rgb(4, 5, 6)')

    await page.getByRole('button', { name: 'Reset custom CSS' }).click()
    await expect(customCssEditor(page)).toHaveValue('')
    await expect.poll(async (): Promise<string> => computedPrimaryShade(page)).not.toBe('rgb(4, 5, 6)')
  })
})
