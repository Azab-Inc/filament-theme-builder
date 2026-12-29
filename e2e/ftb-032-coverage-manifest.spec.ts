import { expect, test, type Locator, type Page } from '@playwright/test'

import { builderBaseUrl } from './urls'
import checkpoint from '../builder/src/registry/coverage-checkpoint.json'
import { captureAcceptanceScreenshot } from './support/acceptance-screenshot'
import { assertEditorNavigationFixture } from './support/editor-navigation-fixture'

test.describe('FTB-032 coverage manifest', (): void => {
  test.setTimeout(90_000)

  test('renders the canonical coverage manifest as an interactive builder page', async ({ page }: { page: Page }): Promise<void> => {
    await page.goto(builderBaseUrl)
    await page.getByRole('tab', { name: 'Coverage' }).click()
    await assertEditorNavigationFixture(page, 'sidebar')

    const panel: Locator = page.locator('[data-editor-section="coverage"]')
    await expect(panel).toBeVisible()
    await expect(panel.getByRole('heading', { name: 'Filament visual coverage' })).toBeVisible()
    await expect(panel.getByText('Minimum supported Filament 5.9.0')).toBeVisible()
    await expect(panel.getByText('Latest tested Filament 5.9.0')).toBeVisible()
    await expect(panel.locator('[data-coverage-gate]')).toContainText('Not ready for 1.0')
    await expect(panel.locator('[data-coverage-entry]')).toHaveCount(134)

    const relationManagers: Locator = panel.locator('[data-coverage-entry="page.relation-manager"]')
    const nestedResources: Locator = panel.locator('[data-coverage-entry="page.nested-resource"]')
    await expect(relationManagers).toContainText('Missing')
    await expect(relationManagers).toContainText('relation-manager')
    await expect(nestedResources).toContainText('Missing')
    await expect(nestedResources).toContainText('nested-resource')
    await expect(relationManagers).not.toHaveAttribute('data-coverage-entry', 'page.nested-resource')

    await expect(panel.locator('[data-coverage-entry="navigation.profile"]')).toContainText('showcase.navigation')
    await expect(panel.locator('[data-coverage-entry="navigation.login"]')).toBeVisible()
    await expect(panel.locator('[data-coverage-entry="navigation.tenant-menu"]')).toBeVisible()

    await panel.getByLabel('Status', { exact: true }).selectOption('missing')
    await expect(panel.locator('[data-coverage-entry]')).not.toHaveCount(134)
    await expect(panel.locator('[data-coverage-entry]').first()).toHaveAttribute('data-status', 'missing')
    await expect(relationManagers).toBeVisible()
    await expect(panel.locator('[data-coverage-entry="form.product-name"]')).toHaveCount(0)

    await panel.getByRole('button', { name: 'Clear filters' }).click()
    await expect(panel.locator('[data-coverage-entry]')).toHaveCount(134)

    await panel.getByLabel('Family', { exact: true }).selectOption('tables')
    await expect(panel.locator('[data-coverage-entry]')).toHaveCount(27)
    await panel.getByLabel('Search coverage', { exact: true }).fill('pagination')
    await expect(panel.locator('[data-coverage-entry]')).toHaveCount(1)
    await expect(panel.locator('[data-coverage-entry="table.pagination"]')).toBeVisible()

    await panel.getByRole('button', { name: 'Clear filters' }).click()
    await panel.getByLabel('Search coverage', { exact: true }).fill('no-such-coverage-target')
    await expect(panel.locator('[data-coverage-entry]')).toHaveCount(0)
    await expect(panel.getByText('No coverage entries match these filters.')).toBeVisible()
  })

  const responsiveViewports: ReadonlyArray<{ name: 'desktop' | 'mobile'; width: number; height: number }> = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'mobile', width: 390, height: 844 },
  ]

  for (const viewport of responsiveViewports) {
    test(`supports keyboard filters and a contained layout with a ${viewport.name} screenshot`, async ({ page }: { page: Page }): Promise<void> => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      await page.goto(builderBaseUrl)
      await assertEditorNavigationFixture(page, 'sidebar')
      const coverageTab: Locator = page.getByRole('tab', { name: 'Coverage', exact: true })
      await coverageTab.focus()
      await page.keyboard.press('Enter')
      await expect(coverageTab).toHaveAttribute('aria-selected', 'true')

      const panel: Locator = page.locator('[data-editor-section="coverage"]')
      const root: Locator = panel.locator('.coverage-manifest')
      await expect(panel).toBeVisible()
      await expect(root).toHaveAttribute('data-coverage-schema', 'filament-visual-coverage')
      await expect(root).toHaveAttribute('data-coverage-minimum-supported', '5.9.0')
      await expect(root).toHaveAttribute('data-coverage-latest-tested', '5.9.0')
      await expect(root).toHaveAttribute('data-coverage-total', '134')
      const missingCount: number = Number(await root.getAttribute('data-coverage-missing'))
      expect(Number(await root.getAttribute('data-coverage-not-applicable'))).toBe(checkpoint.counts.notApplicable)
      expect(missingCount).toBeGreaterThan(0)
      const gate: Locator = root.locator('[data-coverage-gate]')
      await expect(gate).toContainText('Not ready for 1.0')
      await expect(gate).toHaveAttribute('data-objective-ready', 'false')
      await expect(gate).toHaveAttribute('data-blocking-count', String(checkpoint.blocking))
      await expect(root.getByText('canonical objective ledger')).toHaveCount(0)

      const statusFilter: Locator = root.getByLabel('Status', { exact: true })
      const familyFilter: Locator = root.getByLabel('Family', { exact: true })
      const search: Locator = root.getByLabel('Search coverage', { exact: true })
      const clear: Locator = root.getByRole('button', { name: 'Clear filters', exact: true })
      const tableRegion: Locator = root.getByRole('region', { name: 'Coverage manifest entries', exact: true })

      await statusFilter.focus()
      await expect(statusFilter).toBeFocused()
      await page.keyboard.press('End')
      await expect(statusFilter).toHaveValue('missing')
      await expect(root.locator('[data-coverage-entry]')).toHaveCount(missingCount)
      await page.keyboard.press('Tab')
      await expect(familyFilter).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(search).toBeFocused()
      await page.keyboard.type('pagination')
      await expect(root.locator('[data-coverage-entry="table.pagination"]')).toBeVisible()
      await page.keyboard.press('Tab')
      await expect(clear).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(tableRegion).toBeFocused()
      await expect(tableRegion).toHaveCSS('outline-style', 'solid')
      await page.keyboard.press('Shift+Tab')
      await expect(clear).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(root.locator('[data-coverage-entry]')).toHaveCount(134)
      await expect(statusFilter).toHaveValue('')

      const layout: {
        viewportWidth: number
        documentScrollWidth: number
        panelLeft: number
        panelRight: number
        regionLeft: number
        regionRight: number
        regionClientWidth: number
        regionScrollWidth: number
        rootOverflowX: string
        filtersOverflowX: string
        filtersScrollWidth: number
        filtersClientWidth: number
        tableOverflowX: string
      } = await page.evaluate((): {
        viewportWidth: number
        documentScrollWidth: number
        panelLeft: number
        panelRight: number
        regionLeft: number
        regionRight: number
        regionClientWidth: number
        regionScrollWidth: number
        rootOverflowX: string
        filtersOverflowX: string
        filtersScrollWidth: number
        filtersClientWidth: number
        tableOverflowX: string
      } => {
        const panelElement: HTMLElement = document.querySelector<HTMLElement>('[data-editor-section="coverage"]')!
        const rootElement: HTMLElement = panelElement.querySelector<HTMLElement>('.coverage-manifest')!
        const filtersElement: HTMLElement = panelElement.querySelector<HTMLElement>('.coverage-filters')!
        const regionElement: HTMLElement = panelElement.querySelector<HTMLElement>('.coverage-table-scroll')!
        const tableElement: HTMLElement = panelElement.querySelector<HTMLElement>('.coverage-table')!
        const panelRect: DOMRect = panelElement.getBoundingClientRect()
        const regionRect: DOMRect = regionElement.getBoundingClientRect()
        return {
          viewportWidth: document.documentElement.clientWidth,
          documentScrollWidth: document.documentElement.scrollWidth,
          panelLeft: panelRect.left,
          panelRight: panelRect.right,
          regionLeft: regionRect.left,
          regionRight: regionRect.right,
          regionClientWidth: regionElement.clientWidth,
          regionScrollWidth: regionElement.scrollWidth,
          rootOverflowX: getComputedStyle(rootElement).overflowX,
          filtersOverflowX: getComputedStyle(filtersElement).overflowX,
          filtersScrollWidth: filtersElement.scrollWidth,
          filtersClientWidth: filtersElement.clientWidth,
          tableOverflowX: getComputedStyle(tableElement).overflowX,
        }
      })
      expect(layout.documentScrollWidth).toBeLessThanOrEqual(layout.viewportWidth)
      expect(layout.panelLeft).toBeGreaterThanOrEqual(0)
      expect(layout.panelRight).toBeLessThanOrEqual(layout.viewportWidth + 1)
      expect(layout.regionLeft).toBeGreaterThanOrEqual(layout.panelLeft)
      expect(layout.regionRight).toBeLessThanOrEqual(layout.panelRight + 1)
      expect(layout.regionScrollWidth).toBeGreaterThan(layout.regionClientWidth)
      expect(['hidden', 'clip']).toContain(layout.rootOverflowX)
      expect(layout.filtersScrollWidth).toBeLessThanOrEqual(layout.filtersClientWidth)
      expect(layout.filtersOverflowX).toBe('visible')
      expect(layout.tableOverflowX).toBe('visible')

      for (const control of [statusFilter, familyFilter, search, clear]) {
        const box: { x: number; y: number; width: number; height: number } | null = await control.boundingBox()
        expect(box).not.toBeNull()
        expect(box!.x).toBeGreaterThanOrEqual(0)
        expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1)
      }

      await root.evaluate((element: Element): void => { element.scrollIntoView({ block: 'start' }) })
      await captureAcceptanceScreenshot(page, { issue: 'FTB-032', viewport: viewport.name, mode: 'light', sourceIdentity: 'coverage-manifest-filtered-pagination' })
    })
  }
})
