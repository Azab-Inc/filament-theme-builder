import { expect, type Browser, type BrowserContext, type Frame, type Locator, type Page } from '@playwright/test'
import { composeBaseUrl, demoBaseUrl } from '../urls'
import type { BrowserStorageState } from './browser-storage-state.model'
import { resetBuilderStorage } from './reset-builder-storage'

export async function createFtb056AuthState(browser: Browser): Promise<BrowserStorageState> {
  const context: BrowserContext = await browser.newContext()
  const page: Page = await context.newPage()
  try {
    return await refreshFtb056Auth(page)
  } finally {
    await context.close()
  }
}

export async function refreshFtb056Auth(page: Page): Promise<BrowserStorageState> {
  await page.setExtraHTTPHeaders({ 'X-FTB-Test-Login': 'local' })
  await page.goto(`${demoBaseUrl}/demo/__ftb-test-login?test_login=local&redirect=${encodeURIComponent('/demo/admin')}`, { waitUntil: 'networkidle' })
  await expect(page).toHaveURL(`${demoBaseUrl}/demo/admin`, { timeout: 30_000 })
  return page.context().storageState()
}

export async function ensureFtb056Auth(page: Page, authState: BrowserStorageState): Promise<BrowserStorageState> {
  await page.context().addCookies(authState.cookies)
  await page.goto(`${demoBaseUrl}/demo/admin`)
  if (page.url().includes('/login')) return refreshFtb056Auth(page)
  return authState
}

export async function switchFtb056Mode(page: Page, mode: 'Light' | 'Dark'): Promise<void> {
  const button: Locator = page.getByRole('button', { name: `${mode} mode`, exact: true })
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
}

export async function gotoFtb056Frame(frame: Frame, url: string, options?: Parameters<Frame['goto']>[1]): Promise<void> {
  await frame.goto(url, options)
  const target: URL = new URL(url, demoBaseUrl)
  if (target.pathname.endsWith('/login')) return
  if (!frame.url().includes('/login')) return
  await frame.goto(`${demoBaseUrl}/demo/__ftb-test-login?test_login=local&redirect=${encodeURIComponent(`${target.pathname}${target.search}`)}`, { waitUntil: 'networkidle' })
}

export async function resetFtb056Preview(page: Page): Promise<void> {
  await page.goto(composeBaseUrl)
  await page.evaluate(resetBuilderStorage)
  await page.reload()
  await page.locator('[role=dialog]').evaluateAll((dialogs: Element[]): void => {
    for (const dialog of dialogs) dialog.remove()
  })
}
