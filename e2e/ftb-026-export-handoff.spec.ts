import { expect, test, type Browser, type BrowserContext, type Download, type Locator, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { builderBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'
import { journeyBudget } from './support/verification-timeouts'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the existing Compose gateway.')
test.setTimeout(journeyBudget.multiSurface)

function handoffDialog(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Export handoff' })
}

async function resetBuilder(page: Page): Promise<void> {
  await page.goto(builderBaseUrl)
  await page.evaluate(resetBuilderStorage)
  await page.reload()
}

async function openHandoff(page: Page): Promise<Locator> {
  await page.getByLabel('Export actions', { exact: true }).click()
  await page.getByRole('button', { name: 'Open export handoff', exact: true }).click()
  const dialog: Locator = handoffDialog(page)
  await expect(dialog).toBeVisible()
  return dialog
}

async function closeHandoff(page: Page): Promise<void> {
  const dialog: Locator = handoffDialog(page)
  if (await dialog.isVisible()) await dialog.getByRole('button', { name: 'Close export handoff', exact: true }).click()
  await expect(dialog).toBeHidden()
}

async function readOutput(dialog: Locator, section: 'provider' | 'guidance'): Promise<string> {
  return (await dialog.locator(`[data-export-handoff-output="${section}"]`).textContent()) ?? ''
}

async function copyOutput(page: Page, dialog: Locator, label: string): Promise<string> {
  await dialog.getByRole('button', { name: label, exact: true }).click()
  await expect(dialog.getByRole('status', { name: 'Export handoff status' })).toContainText('copied to clipboard')
  return page.evaluate((): Promise<string> => navigator.clipboard.readText())
}

async function downloadOutput(page: Page, dialog: Locator, label: string, filename: string): Promise<string> {
  const pending: Promise<Download> = page.waitForEvent('download')
  await dialog.getByRole('button', { name: label, exact: true }).click()
  const download: Download = await pending
  expect(download.suggestedFilename()).toBe(filename)
  return readFile((await download.path())!, 'utf8')
}

async function configureDraft(page: Page, name: string, height: string, topNavigation: 'enabled' | 'disabled', pack: 'default' | 'solid' = 'solid'): Promise<void> {
  await page.getByRole('tab', { name: 'Branding', exact: true }).click()
  await page.getByLabel('App name', { exact: true }).fill(name)
  await page.getByLabel('Logo height', { exact: true }).fill(height)
  await page.getByLabel('Custom Google Font family', { exact: true }).fill('Source Sans 3')
  await page.getByLabel('Custom Google Font family', { exact: true }).press('Tab')
  await page.getByLabel('Content width', { exact: true }).selectOption('5xl')
  await page.getByLabel('Sidebar behavior', { exact: true }).selectOption('fully-collapsible')
  await page.getByLabel('Filament topbar visibility', { exact: true }).selectOption('disabled')
  await page.getByRole('tab', { name: 'Foundations', exact: true }).click()
  await page.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation', { exact: true }).selectOption(topNavigation)
  await page.getByRole('tab', { name: 'Icons', exact: true }).click()
  await page.getByLabel('Icon pack', { exact: true }).selectOption(pack)
  await page.getByLabel('Products semantic icon override', { exact: true }).selectOption('heroicon-o-cube')
}

async function configureBrandingOnly(page: Page, name: string, height: string, topNavigation: 'enabled' | 'disabled'): Promise<void> {
  await page.getByRole('tab', { name: 'Branding', exact: true }).click()
  await page.getByLabel('App name', { exact: true }).fill(name)
  await page.getByLabel('Logo height', { exact: true }).fill(height)
  await page.getByRole('tab', { name: 'Foundations', exact: true }).click()
  await page.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation', { exact: true }).selectOption(topNavigation)
}

async function openManager(page: Page): Promise<void> {
  const tools: Locator = page.locator('[data-toolbar-menu]').filter({ has: page.locator('button[aria-label="Manage themes"]') })
  if (!(await tools.getByRole('button', { name: 'Manage themes' }).isVisible())) await tools.locator('summary').click()
  await page.getByRole('button', { name: 'Manage themes' }).click()
  await expect(page.getByRole('dialog', { name: 'Manage themes' })).toBeVisible()
}

async function renameCurrent(page: Page, name: string): Promise<void> {
  await page.locator('[data-local-theme-row][aria-current="true"]').getByRole('button', { name: 'Rename Untitled' }).click()
  await page.getByRole('textbox', { name: 'Rename theme name' }).fill(name)
  await page.getByRole('button', { name: 'Save theme name' }).click()
}

test('exports per-draft snippet, complete provider, and adaptive guidance from the live Export UI', async ({ page, context }: { page: Page; context: BrowserContext }): Promise<void> => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(builderBaseUrl).origin })
  await resetBuilder(page)
  await configureDraft(page, 'UI Draft', '3rem', 'disabled')
  const saved: () => Promise<string | null> = (): Promise<string | null> => page.evaluate((): string | null => localStorage.getItem(`ftb-theme:${sessionStorage.getItem('ftb-theme-active')}`))
  await expect.poll(saved).toContain('UI Draft')
  const before: string | null = await saved()
  const dialog: Locator = await openHandoff(page)
  await expect(dialog.getByRole('radio', { name: /PanelProvider snippet/ })).toBeChecked()
  const snippet: string = await readOutput(dialog, 'provider')
  for (const fragment of [
    'recommended for existing applications',
    "->brandName('UI Draft')",
    "->brandLogoHeight('3rem')",
    '->topNavigation(false)',
    '->topbar(false)',
    '->maxContentWidth(Width::FiveExtraLarge)',
    '->icons([',
    "heroicon-o-cube",
    'https://fonts.googleapis.com/css2?family=Source+Sans+3',
    'load the selected font through your application',
  ]) expect(snippet).toContain(fragment)
  for (const absent of ['class AdminPanelProvider', 'PanelBrandingSettings', 'ftb_branding', 'preview-bridge', 'temporary-uploads']) expect(snippet).not.toContain(absent)
  const guidance: string = await readOutput(dialog, 'guidance')
  for (const fragment of [
    'Vanilla CSS',
    'Minimal',
    'public/images/branding/',
    'CSS alone does not hide the Filament topbar',
    '->topNavigation(false)',
    '->topbar(false)',
    'Source Sans 3',
    'must be loaded by your application',
    '->icons(',
    'match your own resources',
  ]) expect(guidance).toContain(fragment)
  expect(guidance).not.toContain('filament-theme-builder.php')
  expect(await copyOutput(page, dialog, 'Copy PanelProvider snippet')).toBe(snippet)
  expect(await downloadOutput(page, dialog, 'Download PanelProvider snippet', 'filament-panel-provider-snippet.php')).toBe(snippet)
  expect(await copyOutput(page, dialog, 'Copy installation guidance')).toBe(guidance)
  expect(await downloadOutput(page, dialog, 'Download installation guidance', 'filament-theme-installation-guidance.txt')).toBe(guidance)
  await dialog.getByRole('radio', { name: /Complete AdminPanelProvider example/ }).click()
  const example: string = await readOutput(dialog, 'provider')
  expect(example).toContain('class AdminPanelProvider extends PanelProvider')
  expect(example).toContain('EXAMPLE ONLY')
  expect(example).toContain("->brandName('UI Draft')")
  expect(example).toContain('->topNavigation(false)')
  expect(example).toContain('->icons([')
  expect(await copyOutput(page, dialog, 'Copy complete AdminPanelProvider example')).toBe(example)
  const downloadedExample: string = await downloadOutput(page, dialog, 'Download complete AdminPanelProvider example', 'filament-admin-panel-provider-example.php')
  expect(downloadedExample).toBe(example)
  const directory: string = mkdtempSync(join(tmpdir(), 'ftb-ui-php-'))
  try {
    const file: string = join(directory, 'AdminPanelProvider.php')
    writeFileSync(file, downloadedExample)
    expect(execFileSync('php', ['-l', file], { encoding: 'utf8' })).toContain('No syntax errors detected')
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
  await dialog.getByLabel('Export syntax', { exact: true }).selectOption('tailwind')
  await dialog.getByLabel('Export strategy', { exact: true }).selectOption('fully-explicit')
  await expect.poll(async (): Promise<string> => await readOutput(dialog, 'guidance')).toContain('Tailwind CSS 4')
  const adapted: string = await readOutput(dialog, 'guidance')
  expect(adapted).toContain('Fully Explicit')
  expect(adapted).toContain('must be compiled')
  expect(adapted).toContain('resolved inheritance')
  expect(await saved()).toBe(before)
  await closeHandoff(page)
})

test('isolated browser contexts export only their own conflicting drafts', async ({ browser }: { browser: Browser }): Promise<void> => {
  const contextA: BrowserContext = await browser.newContext()
  const contextB: BrowserContext = await browser.newContext()
  const pageA: Page = await contextA.newPage()
  const pageB: Page = await contextB.newPage()
  await contextA.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(builderBaseUrl).origin })
  await contextB.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(builderBaseUrl).origin })
  try {
    await resetBuilder(pageA)
    await configureDraft(pageA, 'Visitor A', '2rem', 'disabled', 'default')
    await resetBuilder(pageB)
    await configureDraft(pageB, 'Visitor B', '3rem', 'enabled', 'solid')
    const dialogA: Locator = await openHandoff(pageA)
    const dialogB: Locator = await openHandoff(pageB)
    const snippetA: string = await readOutput(dialogA, 'provider')
    const snippetB: string = await readOutput(dialogB, 'provider')
    expect(snippetA).toContain("->brandName('Visitor A')")
    expect(snippetA).toContain("->brandLogoHeight('2rem')")
    expect(snippetA).toContain('->topNavigation(false)')
    expect(snippetA).not.toContain('Visitor B')
    expect(snippetB).toContain("->brandName('Visitor B')")
    expect(snippetB).toContain("->brandLogoHeight('3rem')")
    expect(snippetB).toContain('->topNavigation(true)')
    expect(snippetB).not.toContain('Visitor A')
    expect(await copyOutput(pageA, dialogA, 'Copy PanelProvider snippet')).toBe(snippetA)
    expect(await downloadOutput(pageA, dialogA, 'Download PanelProvider snippet', 'filament-panel-provider-snippet.php')).toBe(snippetA)
    expect(await copyOutput(pageB, dialogB, 'Copy PanelProvider snippet')).toBe(snippetB)
    const guidanceA: string = await readOutput(dialogA, 'guidance')
    const guidanceB: string = await readOutput(dialogB, 'guidance')
    expect(guidanceA).toContain('->topNavigation(false)')
    expect(guidanceA).not.toContain('->topNavigation(true)')
    expect(guidanceB).toContain('->topNavigation(true)')
    expect(guidanceB).not.toContain('->topNavigation(false)')
  } finally {
    await contextA.close()
    await contextB.close()
  }
})

test('independent same-session tabs export their own draft across reset, history, and import', async ({ browser }: { browser: Browser }): Promise<void> => {
  const context: BrowserContext = await browser.newContext()
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(builderBaseUrl).origin })
  const pageA: Page = await context.newPage()
  try {
    await resetBuilder(pageA)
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
    await configureBrandingOnly(pageA, 'Tab A Brand', '2rem', 'disabled')
    await configureBrandingOnly(pageB, 'Tab B Brand', '3rem', 'enabled')
    await expect(pageA.getByLabel('Active theme', { exact: true })).toHaveText('Tab A')
    await expect(pageB.getByLabel('Active theme', { exact: true })).toHaveText('Tab B')

    const dialogA: Locator = await openHandoff(pageA)
    const snippetA: string = await readOutput(dialogA, 'provider')
    expect(snippetA).toContain("->brandName('Tab A Brand')")
    expect(snippetA).toContain('->topNavigation(false)')
    expect(snippetA).not.toContain('Tab B Brand')
    await closeHandoff(pageA)
    const dialogB: Locator = await openHandoff(pageB)
    const snippetB: string = await readOutput(dialogB, 'provider')
    expect(snippetB).toContain("->brandName('Tab B Brand')")
    expect(snippetB).toContain('->topNavigation(true)')
    expect(snippetB).not.toContain('Tab A Brand')
    await closeHandoff(pageB)

    await pageA.getByRole('tab', { name: 'Branding', exact: true }).click()
    await pageA.getByLabel('App name', { exact: true }).fill('Tab A History')
    await pageA.getByRole('button', { name: 'Undo', exact: true }).click()
    await expect(pageA.getByLabel('App name', { exact: true })).toHaveValue('Tab A Brand')
    let dialog: Locator = await openHandoff(pageA)
    expect(await readOutput(dialog, 'provider')).toContain("->brandName('Tab A Brand')")
    await closeHandoff(pageA)
    await pageA.getByRole('button', { name: 'Redo', exact: true }).click()
    await expect(pageA.getByLabel('App name', { exact: true })).toHaveValue('Tab A History')
    dialog = await openHandoff(pageA)
    expect(await readOutput(dialog, 'provider')).toContain("->brandName('Tab A History')")
    await closeHandoff(pageA)

    await pageA.getByRole('tab', { name: 'Branding', exact: true }).click()
    await pageA.getByRole('button', { name: 'Reset panel branding', exact: true }).click()
    await expect(pageA.getByLabel('App name', { exact: true })).toHaveValue('Filament Theme Builder')
    dialog = await openHandoff(pageA)
    const resetSnippet: string = await readOutput(dialog, 'provider')
    expect(resetSnippet).toContain('No PanelProvider method changes are required')
    expect(resetSnippet).not.toContain('->brandName(')
    expect(resetSnippet).not.toContain('->topNavigation(')
    const resetGuidance: string = await readOutput(dialog, 'guidance')
    expect(resetGuidance).not.toContain('->topNavigation(')
    await closeHandoff(pageA)

    await pageA.getByRole('tab', { name: 'Branding', exact: true }).click()
    await pageA.getByLabel('App name', { exact: true }).fill('Imported Source')
    await pageA.waitForTimeout(350)
    await pageA.getByLabel('Export actions', { exact: true }).click()
    const importDownloadPromise: Promise<Download> = pageA.waitForEvent('download')
    await pageA.getByRole('button', { name: 'Export theme JSON', exact: true }).click()
    const importDownload: Download = await importDownloadPromise
    const importPath: string | null = await importDownload.path()
    expect(importPath).toBeTruthy()
    await pageB.locator('summary[data-tour="tools"]').click()
    await pageB.getByRole('button', { name: 'Import theme' }).click()
    await pageB.getByLabel('Theme JSON file', { exact: true }).setInputFiles(importPath!)
    await expect(pageB.getByRole('dialog', { name: 'Import preview' })).toBeVisible()
    await pageB.getByLabel('Theme name', { exact: true }).fill('Imported B')
    await pageB.getByRole('button', { name: 'Confirm import' }).click()
    await expect(pageB.getByLabel('Active theme', { exact: true })).toHaveText('Imported B')
    await pageB.keyboard.press('Escape')
    const importedDialog: Locator = await openHandoff(pageB)
    const importedSnippet: string = await readOutput(importedDialog, 'provider')
    expect(importedSnippet).toContain("->brandName('Imported Source')")
    expect(importedSnippet).not.toContain('Tab B Brand')
    expect(importedSnippet).not.toContain('->topNavigation(')
    const importedGuidance: string = await readOutput(importedDialog, 'guidance')
    expect(importedGuidance).not.toContain('->topNavigation(')
    await closeHandoff(pageB)
    await pageA.reload()
    await pageB.reload()
    await expect(pageA.getByLabel('Active theme', { exact: true })).toHaveText('Tab A')
    await expect(pageB.getByLabel('Active theme', { exact: true })).toHaveText('Imported B')
  } finally {
    await context.close()
  }
})
