import { expect as baseExpect, test, type Browser, type Frame, type Locator, type Page, type StorageState } from '@playwright/test'
import { composeBaseUrl } from './urls'
import { resourceBadges } from './support/desktop-preview'
import { createFtb056AuthState, ensureFtb056Auth, resetFtb056Preview, switchFtb056Mode, gotoFtb056Frame } from './support/ftb-056-text-fixture'

const expect: ReturnType<typeof baseExpect.configure> = baseExpect.configure({ timeout: 30_000 })
import { journeyBudget } from './support/verification-timeouts'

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

test.describe('FTB-056 text-color surfaces.spec', (): void => {
  test.skip(process.env.COMPOSE_E2E !== '1', 'requires the canonical Compose stack')
  test.describe.configure({ timeout: journeyBudget.ordinary })

  test('projects dashboard table text without changing widget backgrounds or icons', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin`)

    const widget: Locator = frame!.locator('.fi-wi-table').first()
    const tableText: Locator = widget.locator('.fi-ta-text').first()
    const widgetIcon: Locator = widget.locator('svg').first()
    await expect(tableText).toBeVisible()
    expect(await widget.getAttribute('class')).not.toContain('fi-ftb-')
    const nativeWidgetBackground: string = await widget.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    const nativeIconColor: string | null = await widgetIcon.count() > 0 ? await widgetIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color) : null
    await page.locator('#dashboard-table-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => tableText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await widget.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeWidgetBackground)
    if (nativeIconColor !== null) expect(await widgetIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color)).not.toMatch(/190, 18, 60/)
    await switchFtb056Mode(page, 'Dark')
    const nativeDarkWidgetBackground: string = await widget.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    await page.locator('#dashboard-table-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => tableText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    expect(await widget.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeDarkWidgetBackground)
    if (nativeIconColor !== null) expect(await widgetIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color)).not.toMatch(/37, 99, 235/)
    await switchFtb056Mode(page, 'Light')
    await expect.poll((): Promise<string> => tableText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
  })

  test('projects chart text through the Filament Chart.js renderer without changing series data across modes', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin`)
    const chartCanvas: Locator = frame!.locator('.fi-wi-chart canvas').first()
    await expect(chartCanvas).toBeVisible()
    const chartWidget: Locator = frame!.locator('.fi-wi-chart').first()
    const chartTextColor: Locator = frame!.locator('.fi-wi-chart-text-color').first()
    await expect(chartWidget).toBeVisible()
    await expect(chartTextColor).toHaveCount(1)
    expect(await chartWidget.getAttribute('class')).not.toContain('fi-ftb-')
    const nativeChartTextBackground: string = await chartTextColor.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    const chartIcon: Locator = chartWidget.locator('svg').first()
    const nativeChartIconColor: string | null = await chartIcon.count() > 0 ? await chartIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color) : null
    const initialChart: { color: string; datasets: Array<{ label: string; data: number[] }> } = await chartCanvas.evaluate((canvas: HTMLCanvasElement): { color: string; datasets: Array<{ label: string; data: number[] }> } => {
      const chartRoot: HTMLElement | null = canvas.closest('[x-data]')
      const alpine: { getChart: () => { options: { color: string }; data: { datasets: Array<{ label: string; data: number[] }> } } | null } | undefined = (window as Window & { Alpine?: { $data: (element: HTMLElement) => { getChart: () => { options: { color: string }; data: { datasets: Array<{ label: string; data: number[] }> } } | null } } }).Alpine?.$data(chartRoot as HTMLElement)
      const chart: { options: { color: string }; data: { datasets: Array<{ label: string; data: number[] }> } } | null = alpine?.getChart() ?? null
      if (!chart) throw new Error('Filament Chart.js instance was not available')
      return { color: chart.options.color, datasets: chart.data.datasets.map((dataset: { label: string; data: number[] }): { label: string; data: number[] } => ({ label: String(dataset.label), data: [...dataset.data] })) }
    })

    await page.locator('#dashboard-chart-text-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => chartTextColor.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await chartTextColor.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeChartTextBackground)
    if (nativeChartIconColor !== null) expect(await chartIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color)).toBe(nativeChartIconColor)
    expect(await chartCanvas.evaluate((canvas: HTMLCanvasElement): string => {
      const root: HTMLElement = canvas.closest('[x-data]') as HTMLElement
      const component: { updateChartTheme?: unknown } = (window as Window & { Alpine: { $data: (element: HTMLElement) => { updateChartTheme?: unknown } } }).Alpine.$data(root)
      return typeof component.updateChartTheme
    })).toBe('function')
    await expect.poll(async (): Promise<string> => (await chartCanvas.evaluate((canvas: HTMLCanvasElement): string => {
      const root: HTMLElement = canvas.closest('[x-data]') as HTMLElement
      const alpine: { getChart: () => { options: { color: string } } | null } = (window as Window & { Alpine: { $data: (element: HTMLElement) => { getChart: () => { options: { color: string } } | null } } }).Alpine.$data(root)
      return alpine.getChart()?.options.color ?? ''
    }))).toMatch(/190, 18, 60/)

    await switchFtb056Mode(page, 'Dark')
    await expect.poll(async (): Promise<string> => (await chartCanvas.evaluate((canvas: HTMLCanvasElement): string => {
      const root: HTMLElement = canvas.closest('[x-data]') as HTMLElement
      const alpine: { getChart: () => { options: { color: string } } | null } = (window as Window & { Alpine: { $data: (element: HTMLElement) => { getChart: () => { options: { color: string } } | null } } }).Alpine.$data(root)
      return alpine.getChart()?.options.color ?? ''
    }))).toMatch(/190, 18, 60/)
    await page.locator('#dashboard-chart-text-global-color').fill('#2563eb')
    await expect.poll(async (): Promise<string> => (await chartCanvas.evaluate((canvas: HTMLCanvasElement): string => {
      const root: HTMLElement = canvas.closest('[x-data]') as HTMLElement
      const alpine: { getChart: () => { options: { color: string } } | null } = (window as Window & { Alpine: { $data: (element: HTMLElement) => { getChart: () => { options: { color: string } } | null } } }).Alpine.$data(root)
      return alpine.getChart()?.options.color ?? ''
    }))).toMatch(/37, 99, 235/)
    expect(await chartTextColor.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeChartTextBackground)
    if (nativeChartIconColor !== null) expect(await chartIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color)).not.toMatch(/37, 99, 235/)

    const finalChart: { color: string; datasets: Array<{ label: string; data: number[] }> } = await chartCanvas.evaluate((canvas: HTMLCanvasElement): { color: string; datasets: Array<{ label: string; data: number[] }> } => {
      const root: HTMLElement = canvas.closest('[x-data]') as HTMLElement
      const alpine: { getChart: () => { options: { color: string }; data: { datasets: Array<{ label: string; data: number[] }> } } | null } = (window as Window & { Alpine: { $data: (element: HTMLElement) => { getChart: () => { options: { color: string }; data: { datasets: Array<{ label: string; data: number[] }> } } | null } } }).Alpine.$data(root)
      const chart: { options: { color: string }; data: { datasets: Array<{ label: string; data: number[] }> } } | null = alpine.getChart()
      if (!chart) throw new Error('Filament Chart.js instance was not available')
      return { color: chart.options.color, datasets: chart.data.datasets.map((dataset: { label: string; data: number[] }): { label: string; data: number[] } => ({ label: String(dataset.label), data: [...dataset.data] })) }
    })
    expect(finalChart.datasets).toEqual(initialChart.datasets)
  })

  test('projects the registry-driven action button foreground control without changing its background', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/actions-showcase`)
    const primaryButton: Locator = frame!.locator('.fi-btn.fi-color-primary').first()
    const primaryIcon: Locator = primaryButton.locator('svg').first()
    const nativeBackground: string = await primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    const nativeIconColor: string | null = await primaryIcon.count() > 0 ? await primaryIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color) : null
    expect(await primaryButton.getAttribute('class')).not.toContain('fi-ftb-')

    await page.locator('#action-button-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeBackground)
    if (nativeIconColor !== null) expect(await primaryIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color)).toBe(nativeIconColor)

    await switchFtb056Mode(page, 'Dark')
    await expect.poll((): Promise<string> => primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    const nativeDarkBackground: string = await primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    await page.locator('#action-button-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    if (nativeIconColor !== null) expect(await primaryIcon.evaluate((element: SVGElement): string => getComputedStyle(element).color)).not.toMatch(/37, 99, 235/)
    expect(await primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeDarkBackground)
    await switchFtb056Mode(page, 'Light')
    await expect.poll((): Promise<string> => primaryButton.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    await frame!.getByRole('button', { name: 'Action group', exact: true }).click()
    const dropdownItem: Locator = frame!.getByText('Grouped primary', { exact: true })
    await expect(dropdownItem).toBeVisible()
    await expect.poll((): Promise<string> => dropdownItem.evaluate((element: HTMLElement): string => getComputedStyle(element.closest('button') ?? element).color)).toMatch(/190, 18, 60/)
  })

  test('projects table and navigation badge foreground controls onto verified runtime selectors', async ({ page }: { page: Page }): Promise<void> => {
    // This journey visits multiple resources and exercises both modes and reset;
    // retain the per-assertion limits while budgeting the complete interaction.
    test.setTimeout(journeyBudget.multiSurface)
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    await page.getByRole('button', { name: 'Desktop', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()

    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/tables-showcase`)
    const tableHeader: Locator = frame!.locator('.fi-ta-header').first()
    const tableCell: Locator = frame!.locator('.fi-ta-text').first()
    await expect(tableHeader).toBeVisible({ timeout: 30000 })
    await expect(tableCell).toBeVisible({ timeout: 30000 })
    expect(await tableCell.getAttribute('class')).not.toContain('fi-ftb-')
    const nativeTableHeaderColor: string = await tableHeader.evaluate((element: HTMLElement): string => getComputedStyle(element).color)
    const nativeTableCellBackground: string = await tableCell.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    const nativeTableHeaderBackground: string = await tableHeader.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    expect(await tableHeader.getAttribute('class')).not.toContain('fi-ftb-')
    await page.locator('#table-header-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => tableHeader.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await tableCell.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeTableCellBackground)
    expect(await tableHeader.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeTableHeaderBackground)
    await switchFtb056Mode(page, 'Dark')
    await expect.poll((): Promise<string> => tableHeader.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    const nativeDarkTableCellColor: string = await tableCell.evaluate((element: HTMLElement): string => getComputedStyle(element).color)
    const nativeDarkTableCellBackground: string = await tableCell.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    await page.locator('#table-header-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => tableHeader.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    expect(await tableCell.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeDarkTableCellColor)
    expect(await tableCell.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeDarkTableCellBackground)
    await switchFtb056Mode(page, 'Light')
    await expect.poll((): Promise<string> => tableHeader.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)

    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/showcase`)
    const badge: Locator = resourceBadges(frame!).first()
    await expect(badge).toBeVisible()
    const siblingIcon: Locator = frame!.locator('.fi-sidebar-item:has(.fi-sidebar-item-badge-ctn) .fi-sidebar-item-icon').first()
    const nativeIconColor: string = await siblingIcon.evaluate((element: HTMLElement): string => getComputedStyle(element).color)
    const nativeBadgeBackground: string = await badge.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    const originalText: string = await badge.evaluate((element: HTMLElement): string => getComputedStyle(element).color)
    const reset: Locator = page.getByRole('button', { name: 'Reset Sidebar navigation badge global text color', exact: true })
    expect(await badge.getAttribute('class')).not.toContain('fi-ftb-')
    await page.locator('#navigation-sidebar-badge-global-color').fill('#16a34a')
    await expect.poll((): Promise<string> => badge.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/22, 163, 74/)
    expect(await siblingIcon.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeIconColor)
    expect(await badge.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeBadgeBackground)
    await switchFtb056Mode(page, 'Dark')
    await expect(badge).toHaveCSS('color', 'rgb(22, 163, 74)')
    const nativeDarkIconColor: string = await siblingIcon.evaluate((element: HTMLElement): string => getComputedStyle(element).color)
    const nativeDarkBadgeBackground: string = await badge.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
    await page.locator('#navigation-sidebar-badge-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => badge.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    expect(await siblingIcon.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeDarkIconColor)
    expect(await badge.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeDarkBadgeBackground)
    await reset.click()
    await expect(badge).toHaveCSS('color', 'rgb(22, 163, 74)')
    await switchFtb056Mode(page, 'Light')
    await expect.poll((): Promise<string> => badge.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/22, 163, 74/)
    await reset.click()
    await expect(badge).toHaveCSS('color', originalText)
  })

  test('projects table header-cell text onto native header labels without changing the table header container', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await expect(page.getByRole('tab', { name: 'Components', exact: true })).toBeVisible({ timeout: 30000 })
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    await page.getByRole('button', { name: 'Desktop', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/tables-showcase`)

    const headerCell: Locator = frame!.locator('.fi-ta-header-cell').filter({ hasText: 'Product' }).first()
    const headerContainer: Locator = frame!.locator('.fi-ta-header').first()
    await expect(headerCell).toBeVisible()
    await expect(headerContainer).toBeVisible()
    const nativeHeaderContainerColor: string = await headerContainer.evaluate((element: HTMLElement): string => getComputedStyle(element).color)

    await page.locator('#table-header-cell-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => headerCell.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await headerContainer.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeHeaderContainerColor)
  })

  test('projects modal footer-slot text without recoloring footer action buttons', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/actions-showcase`, { waitUntil: 'networkidle' })
    await expect(frame!.locator('body')).toBeVisible({ timeout: 30000 })

    const trigger: Locator = frame!.getByRole('button', { name: 'Open primary footer', exact: true })
    await trigger.click()
    const footerText: Locator = frame!.locator('.fi-modal-footer > :not(.fi-modal-footer-actions)').filter({ hasText: 'Primary footer slot text' }).first()
    await expect(footerText).toBeVisible()
    const unrelatedAction: Locator = frame!.getByRole('button', { name: 'Open secondary footer', exact: true })
    const nativeActionColor: string = await unrelatedAction.evaluate((element: HTMLElement): string => getComputedStyle(element).color)

    await page.locator('#modal-footer-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => footerText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await unrelatedAction.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeActionColor)

    await switchFtb056Mode(page, 'Dark')
    await page.locator('#modal-footer-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => footerText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    expect(await unrelatedAction.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).not.toMatch(/37, 99, 235/)
  })

  test('projects limited remaining image text without recoloring image or alt semantics', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/tables-showcase`)

    const remainingText: Locator = frame!.locator('.fi-ta-image-limited-remaining-text')
    await expect(remainingText.first()).toBeVisible()
    expect(await remainingText.count()).toBeGreaterThanOrEqual(2)
    const image: Locator = frame!.locator('.fi-ta-image img').first()
    const nativeImageSrc: string | null = await image.getAttribute('src')
    const nativeImageAlt: string | null = await image.getAttribute('alt')

    await page.locator('#table-cell-image-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => remainingText.first().evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await image.getAttribute('src')).toBe(nativeImageSrc)
    expect(await image.getAttribute('alt')).toBe(nativeImageAlt)

    await switchFtb056Mode(page, 'Dark')
    await page.locator('#table-cell-image-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => remainingText.nth(1).evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    expect(await image.getAttribute('src')).toBe(nativeImageSrc)
    expect(await image.getAttribute('alt')).toBe(nativeImageAlt)
  })

  test('projects raw Flex string/Htmlable children without recoloring infolist entries', async ({ page }: { page: Page }): Promise<void> => {
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/infolists-showcase`)

    const flexLayouts: Locator = frame!.locator('.fi-sc-flex')
    await expect(flexLayouts.filter({ hasText: 'Customer flex raw text' }).first()).toBeVisible()
    await expect(flexLayouts.filter({ hasText: 'Product flex raw text' }).first()).toBeVisible()
    expect(await flexLayouts.filter({ hasText: 'Customer flex raw text' }).first().locator('span').first().textContent()).toContain('Customer flex raw text')
    expect(await flexLayouts.filter({ hasText: 'Product flex raw text' }).first().locator('span').first().textContent()).toContain('Product flex raw text')
    const customerFlex: Locator = flexLayouts.filter({ hasText: 'Customer flex raw text' }).first()
    const customerChildText: Locator = customerFlex.locator('.fi-in-text').first()
    await expect(customerChildText).toBeVisible()
    expect(await customerFlex.locator('span').filter({ hasText: 'Customer flex raw text' }).count()).toBe(1)
    expect(await customerFlex.locator('.fi-in-text').count()).toBeGreaterThan(0)
    const rawText: Locator = customerFlex.locator('span').filter({ hasText: 'Customer flex raw text' }).first()
    const childText: Locator = customerFlex.locator('.fi-in-text').first()
    const nativeChildColor: string = await childText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)
    await page.locator('#infolist-layout-flex-global-color').fill('#be123c')
    await expect.poll((): Promise<string> => rawText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    expect(await childText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeChildColor)
    await switchFtb056Mode(page, 'Dark')
    const nativeDarkChildColor: string = await childText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)
    await page.locator('#infolist-layout-flex-global-color').fill('#2563eb')
    await expect.poll((): Promise<string> => rawText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    expect(await childText.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeDarkChildColor)
  })

  test('projects native color-picker, unordered-list, wizard, and section text with light/dark isolation', async ({ page }: { page: Page }): Promise<void> => {
    // Four independent controls are verified together across both modes so their
    // non-aliasing assertions remain intact rather than splitting them away.
    test.setTimeout(journeyBudget.multiSurface)
    await page.context().addCookies(authState.cookies)
    await page.goto(`${composeBaseUrl}/demo/admin`)
    await page.goto(composeBaseUrl)
    await page.getByRole('tab', { name: 'Components', exact: true }).click()
    const frame: Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(frame).toBeTruthy()
    await gotoFtb056Frame(frame!, `${composeBaseUrl}/demo/admin/forms-showcase`, { waitUntil: 'networkidle' })

    const colorPickerInput: Locator = frame!.locator('.fi-fo-color-picker .fi-input').first()
    const unorderedItem: Locator = frame!.locator('.fi-sc-unordered-list > li > .fi-sc-text').first()
    const wizardLabel: Locator = frame!.locator('.fi-sc-wizard-header-step-label').first()
    const wizardDescription: Locator = frame!.locator('.fi-sc-wizard-header-step-description').first()
    const sectionHeading: Locator = frame!.locator('.fi-section-header-heading').first()
    const sectionDescription: Locator = frame!.locator('.fi-section-header-description').first()
    const nestedInput: Locator = frame!.locator('.fi-fo-text-input .fi-input').first()
    const colorPickerPreview: Locator = frame!.locator('.fi-fo-color-picker-preview').first()
    for (const locator of [colorPickerInput, unorderedItem, wizardLabel, wizardDescription, sectionHeading, sectionDescription, nestedInput, colorPickerPreview]) await expect(locator).toBeVisible({ timeout: 30000 })
    const nativeInputColor: string = await nestedInput.evaluate((element: HTMLElement): string => getComputedStyle(element).color)
    const nativeColorPickerPreview: string = await colorPickerPreview.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)

    await page.locator('#form-control-color-picker-global-color').fill('#be123c')
    await page.locator('#form-layout-unordered-list-global-color').fill('#2563eb')
    await page.locator('#form-layout-wizard-global-color').fill('#16a34a')
    await page.locator('#form-section-global-color').fill('#7c3aed')
    await expect.poll((): Promise<string> => colorPickerInput.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    await expect.poll((): Promise<string> => unorderedItem.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    await expect.poll((): Promise<string> => wizardLabel.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/22, 163, 74/)
    await expect.poll((): Promise<string> => wizardDescription.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/22, 163, 74/)
    await expect.poll((): Promise<string> => sectionHeading.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/124, 58, 237/)
    await expect.poll((): Promise<string> => sectionDescription.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/124, 58, 237/)
    expect(await nestedInput.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeInputColor)
    expect(await colorPickerPreview.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(nativeColorPickerPreview)

    await switchFtb056Mode(page, 'Dark')
    await expect.poll((): Promise<string> => colorPickerInput.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    const nativeDarkInputColor: string = await nestedInput.evaluate((element: HTMLElement): string => getComputedStyle(element).color)
    await page.locator('#form-control-color-picker-global-color').fill('#f97316')
    await page.locator('#form-layout-unordered-list-global-color').fill('#be123c')
    await page.locator('#form-layout-wizard-global-color').fill('#2563eb')
    await page.locator('#form-section-global-color').fill('#16a34a')
    await expect.poll((): Promise<string> => colorPickerInput.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/249, 115, 22/)
    await expect.poll((): Promise<string> => unorderedItem.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)
    await expect.poll((): Promise<string> => wizardLabel.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/37, 99, 235/)
    await expect.poll((): Promise<string> => sectionHeading.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toMatch(/22, 163, 74/)
    expect(await nestedInput.evaluate((element: HTMLElement): string => getComputedStyle(element).color)).toBe(nativeDarkInputColor)
  })

})
