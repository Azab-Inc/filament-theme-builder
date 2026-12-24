import { expect, type ElementHandle, type Frame, type Locator, type Page } from '@playwright/test'
import { demoBaseUrl } from '../urls'
import { gotoFtb056Frame } from './ftb-056-text-fixture'

export const CHART_FIXTURE_TYPES: readonly string[] = ['line', 'bar', 'pie', 'doughnut', 'polarArea', 'radar', 'scatter', 'bubble']
export const CHART_FIXTURE_KEYS: readonly string[] = [
  'fixture-line',
  'fixture-bar',
  'fixture-pie',
  'fixture-doughnut',
  'fixture-polar-area',
  'fixture-radar',
  'fixture-scatter',
  'fixture-bubble',
]
export const CHART_FIXTURE_LABELS: readonly string[] = ['Mon', 'Tue', 'Wed', 'Thu']

export async function currentPreviewFrame(page: Page): Promise<Frame> {
  const iframe: Locator = page.locator('iframe[title="Filament preview"]')
  await expect(iframe).toBeVisible()
  const handle: ElementHandle<SVGElement | HTMLElement> | null = await iframe.elementHandle()
  if (!handle) throw new Error('Current Filament preview unavailable')
  try {
    const frame: Frame | null = await handle.contentFrame()
    if (!frame) throw new Error('Current Filament preview unavailable')
    return frame
  } finally {
    await handle.dispose()
  }
}

export async function openChartFixtures(page: Page, state: 'default' | 'empty' | 'collapsed' | 'filtered' | 'polling' = 'default'): Promise<Frame> {
  const frame: Frame = await currentPreviewFrame(page)
  const query: string = state === 'default' ? '' : `?state=${state}`
  await gotoFtb056Frame(frame, `${demoBaseUrl}/demo/admin/chart-fixtures-showcase${query}`)
  await expect(frame.locator('[data-chart-fixture-state]')).toHaveAttribute('data-chart-fixture-state', state)
  return frame
}

export function chartSelector(type: string): string {
  return `.fi-wi-chart [data-chart-type="${type}"] canvas`
}
