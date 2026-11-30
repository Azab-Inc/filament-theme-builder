import { expect, type Download, type Locator, type Page } from '@playwright/test'

export function lockButton(page: Page, identity: string): Locator {
  return page.locator(`[data-theme-value-lock="${identity}"] button`)
}

export async function expectLockContract(page: Page, identity: string, label: string): Promise<void> {
  const lock: Locator = lockButton(page, identity)
  await expect(lock).toBeVisible()
  await expect(lock).toHaveAttribute('aria-label', new RegExp(`Lock ${label}`, 'i'))
  await expect(lock).toHaveAttribute('aria-pressed', 'false')
  await expect(lock).toHaveAttribute('title', /Lock this value/)
}

export async function toggleLock(page: Page, identity: string): Promise<void> {
  const lock: Locator = lockButton(page, identity)
  await lock.click()
  await expect(lock).toHaveAttribute('aria-pressed', 'true')
}

export async function readDownload(download: Download): Promise<string> {
  const stream: Awaited<ReturnType<Download['createReadStream']>> = await download.createReadStream()
  let content: string = ''
  for await (const chunk of stream ?? []) content += chunk.toString()
  return content
}

export async function openEditorSection(page: Page, name: string): Promise<void> {
  await page.getByRole('tab', { name, exact: true }).click()
}
