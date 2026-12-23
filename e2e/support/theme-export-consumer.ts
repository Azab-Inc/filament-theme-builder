import { expect, type Browser, type BrowserContext, type Page, type Route, type StorageState } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { demoBaseUrl } from '../urls'

export function compileExportTailwind(source: string): string {
  return execFileSync(process.execPath, ['--input-type=module', '-e', 'import {compile} from "tailwindcss"; let source=""; for await (const chunk of process.stdin) source+=chunk; process.stdout.write((await compile(source)).build([]));'], { cwd: resolve('builder'), input: source, encoding: 'utf8', timeout: 30_000, maxBuffer: 2_097_152 })
}

/** A separate cookie-authenticated consumer, not the builder's accepted-theme iframe. */
export async function openExportConsumer(browser: Browser, state: StorageState, css: string, mode: 'light' | 'dark'): Promise<{ context: BrowserContext; page: Page }> {
  const context: BrowserContext = await browser.newContext({ storageState: state })
  const page: Page = await context.newPage()
  try {
    await page.addInitScript((selected: 'light' | 'dark'): void => { localStorage.setItem('theme', selected) }, mode)
    await page.route('**/__ftb-export-consumer.css', async (route: Route): Promise<void> => { await route.fulfill({ contentType: 'text/css', body: css }) })
    await page.route('**/demo/admin/chart-appearance-showcase', async (route: Route): Promise<void> => {
      const response: Awaited<ReturnType<Route['fetch']>> = await route.fetch()
      const body: string = (await response.text()).replace('</head>', '<link rel="stylesheet" href="/__ftb-export-consumer.css"></head>')
      await route.fulfill({ response, body })
    })
    await page.goto(`${demoBaseUrl}/demo/admin/chart-appearance-showcase`)
    await expect(page.locator('.fi-wi-chart [data-chart-type="line"] canvas')).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('html')).toHaveClass(mode === 'dark' ? /dark/ : /^(?!.*\bdark\b)/)
    return { context, page }
  } catch (error: unknown) { await context.close(); throw error }
}
