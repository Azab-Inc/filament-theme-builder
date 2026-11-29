import { expect, test, type Browser, type BrowserContext, type Download, type Page } from '@playwright/test'
import { builderBaseUrl } from './urls'

async function openManager(page: Page): Promise<void> {
  const tools: ReturnType<Page['locator']> = page.locator('[data-toolbar-menu]').filter({ has: page.locator('button[aria-label="Manage themes"]') })
  if (!(await tools.getByRole('button', { name: 'Manage themes' }).isVisible())) await tools.locator('summary').click()
  await page.getByRole('button', { name: 'Manage themes' }).click()
  await expect(page.getByRole('dialog', { name: 'Manage themes' })).toBeVisible()
}

async function renameCurrent(page: Page, name: string): Promise<void> {
  await page.locator('[data-local-theme-row][aria-current="true"]').getByRole('button', { name: 'Rename Untitled' }).click()
  await page.getByRole('textbox', { name: 'Rename theme name' }).fill(name)
  await page.getByRole('button', { name: 'Save theme name' }).click()
}

async function openExport(page: Page): Promise<void> {
  await page.locator('summary[data-tour="exports"]').click()
}

async function exportBranding(page: Page): Promise<string> {
  await openExport(page)
  const downloadPromise: Promise<Download> = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export PanelProvider branding config' }).click()
  const download: Download = await downloadPromise
  const stream: NodeJS.ReadableStream | null = await download.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream ?? []) chunks.push(Buffer.from(chunk as Uint8Array))
  return Buffer.concat(chunks).toString('utf8')
}

async function copyBranding(page: Page): Promise<string> {
  await openExport(page)
  await page.getByRole('button', { name: 'Copy PanelProvider branding config' }).click()
  await expect(page.getByRole('status', { name: 'Export status' })).toContainText('PanelProvider branding config copied')
  return page.evaluate((): Promise<string> => navigator.clipboard.readText())
}

test('two Builder tabs retain distinct active themes after reload', async ({ browser }: { browser: Browser }): Promise<void> => {
  const context: BrowserContext = await browser.newContext()
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(builderBaseUrl).origin })
  const pageA: Page = await context.newPage()
  await pageA.addInitScript((): void => {
    if (sessionStorage.getItem('tab-local-test-initialized') === null) {
      localStorage.clear(); sessionStorage.clear()
      sessionStorage.setItem('tab-local-test-initialized', '1')
      localStorage.setItem('ftb-onboarding-tour', JSON.stringify({ schemaVersion: 1, completedAt: new Date().toISOString() }))
    }
  })
  await pageA.goto(builderBaseUrl)
  await pageA.keyboard.press('Escape')
  await openManager(pageA)
  await renameCurrent(pageA, 'Tab A')
  await pageA.keyboard.press('Escape')

  const pageB: Page = await context.newPage()
  await pageB.goto(builderBaseUrl)
  await pageB.keyboard.press('Escape')
  await openManager(pageB)
  await pageB.getByRole('button', { name: 'Create theme' }).click()
  await renameCurrent(pageB, 'Tab B')
  await pageB.keyboard.press('Escape')

  await pageA.reload()
  await pageB.reload()
  await expect(pageA.getByLabel('Active theme')).toHaveText('Tab A')
  await expect(pageB.getByLabel('Active theme')).toHaveText('Tab B')

  await pageA.getByRole('tab', { name: 'Branding', exact: true }).click()
  await pageA.getByLabel('App name').fill('Tab A Brand')
  await pageA.getByLabel('Logo height').fill('2rem')
  await pageA.getByRole('tab', { name: 'Foundations', exact: true }).click()
  await expect(pageA.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation')).toHaveValue('inherit')
  await pageA.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation').selectOption('disabled')
  await pageB.getByRole('tab', { name: 'Branding', exact: true }).click()
  await pageB.getByLabel('App name').fill('Tab B Brand')
  await pageB.getByLabel('Logo height').fill('3rem')
  await pageB.getByRole('tab', { name: 'Foundations', exact: true }).click()
  await expect(pageB.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation')).toHaveValue('inherit')
  await pageB.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation').selectOption('enabled')

  for (const [page, expectedName, expectedHeight] of [[pageA, 'Tab A Brand', '2rem'], [pageB, 'Tab B Brand', '3rem']] as const) {
    const copied: string = await copyBranding(page)
    expect(copied).toContain(`->brandName('${expectedName}')`)
    expect(copied).toContain(`->brandLogoHeight('${expectedHeight}')`)
    expect(copied).not.toContain(expectedName === 'Tab A Brand' ? 'Tab B Brand' : 'Tab A Brand')
    expect(copied).not.toContain(expectedHeight === '2rem' ? "->brandLogoHeight('3rem')" : "->brandLogoHeight('2rem')")
    const output: string = await exportBranding(page)
    expect(output).toContain(`->brandName('${expectedName}')`)
    expect(output).toContain(`->brandLogoHeight('${expectedHeight}')`)
  }

  await pageA.getByRole('tab', { name: 'Branding', exact: true }).click()
  await pageA.getByLabel('App name').fill('Tab A History')
  await pageA.getByRole('button', { name: 'Undo' }).click()
  await expect(pageA.getByLabel('App name')).toHaveValue('Tab A Brand')
  await pageA.getByRole('button', { name: 'Redo' }).click()
  await expect(pageA.getByLabel('App name')).toHaveValue('Tab A History')
  await pageA.getByRole('button', { name: 'Reset panel branding' }).click()
  await expect(pageA.getByLabel('App name')).toHaveValue('Filament Theme Builder')

  await openExport(pageA)
  const importDownloadPromise: Promise<Download> = pageA.waitForEvent('download')
  await pageA.getByRole('button', { name: 'Export theme JSON' }).click()
  const importDownload: Download = await importDownloadPromise
  const importPath: string | null = await importDownload.path()
  expect(importPath).toBeTruthy()
  await pageB.locator('summary[data-tour="tools"]').click()
  await pageB.getByRole('button', { name: 'Import theme' }).click()
  await pageB.getByLabel('Theme JSON file').setInputFiles(importPath!)
  await expect(pageB.getByRole('dialog', { name: 'Import preview' })).toBeVisible()
  await pageB.getByLabel('Theme name').fill('Imported B')
  await pageB.getByRole('button', { name: 'Confirm import' }).click()
  await expect(pageB.getByLabel('Active theme')).toHaveText('Imported B')
  await pageA.reload()
  await pageB.reload()
  await expect(pageA.getByLabel('Active theme')).toHaveText('Tab A')
  await expect(pageB.getByLabel('Active theme')).toHaveText('Imported B')
  await context.close()
})
