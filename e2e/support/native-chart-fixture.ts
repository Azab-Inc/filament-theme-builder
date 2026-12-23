import { expect, type Frame, type Page } from '@playwright/test'
import { demoBaseUrl } from '../urls'
import { gotoFtb056Frame } from './ftb-056-text-fixture'

/** After refreshFtb056Auth and builder navigation: two non-polling chart widgets. */
export async function openNativeCharts(page: Page): Promise<Frame> {
  const frame: Frame | null = await page.locator('iframe[title="Filament preview"]').evaluateHandle((element: Element): Element => element)
    .then(async (handle: import('@playwright/test').ElementHandle<Element>): Promise<Frame | null> => {
      try { return await handle.contentFrame() } finally { await handle.dispose() }
    })
  if (!frame) throw new Error('Current Filament preview unavailable')
  await gotoFtb056Frame(frame, `${demoBaseUrl}/demo/admin/chart-appearance-showcase`)
  await expect(frame.locator('.fi-wi-chart .fi-section-header')).toHaveCount(3)
  return frame
}
