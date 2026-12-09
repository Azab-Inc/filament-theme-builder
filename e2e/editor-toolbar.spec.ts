import { expect, test, type FrameLocator, type Locator, type Page } from '@playwright/test'

test('keeps toolbar actions grouped behind clear menus', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto('/')
  const toolbar: Locator = page.locator('[data-editor-header-controls]').first()
  const tools: Locator = page.locator('details').filter({ has: page.getByLabel('Theme tools', { exact: true }) })
  const exports: Locator = page.locator('details').filter({ has: page.getByLabel('Export actions', { exact: true }) })

  await expect(toolbar.getByRole('button', { name: 'Save theme' })).toBeVisible()
  await expect(toolbar.locator('[data-toolbar-menu]')).toHaveCount(2)

  await exports.locator('summary').click()
  await expect(exports.getByRole('button', { name: 'Export theme JSON' })).toBeVisible()

  await tools.locator('summary').click()
  await expect(tools.getByRole('button', { name: 'Take a tour' })).toBeVisible()
})

test('keeps the export menu visible on narrow screens', async ({ page }: { page: Page }): Promise<void> => {
  await page.setViewportSize({ width: 420, height: 800 })
  await page.goto('/')
  const exports: Locator = page.locator('details').filter({ has: page.getByLabel('Export actions', { exact: true }) })
  await exports.locator('summary').click()
  const exportButton: Locator = exports.getByRole('button', { name: 'Export theme JSON' })
  const box: Awaited<ReturnType<Locator['boundingBox']>> = await exportButton.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.x + box!.width).toBeLessThanOrEqual(420)
  expect(box!.y + box!.height).toBeLessThanOrEqual(800)
})

test('toolbar disclosures dismiss on Escape and outside pointer input and remain exclusive', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto('/')
  const exportMenu: Locator = page.locator('details').filter({ has: page.getByLabel('Export actions', { exact: true }) })
  const toolsMenu: Locator = page.locator('details').filter({ has: page.getByLabel('Theme tools', { exact: true }) })
  await exportMenu.locator('summary').click()
  await toolsMenu.locator('summary').focus()
  await page.keyboard.press('Enter')
  await expect(exportMenu).not.toHaveAttribute('open', '')
  await expect(toolsMenu).toHaveAttribute('open', '')
  await page.keyboard.press('Escape')
  await expect(toolsMenu).not.toHaveAttribute('open', '')
  await expect(toolsMenu.locator('summary')).toBeFocused()

  await exportMenu.locator('summary').click()
  await page.mouse.click(8, 8)
  await expect(exportMenu).not.toHaveAttribute('open', '')
})

test('editor tabs use one tab stop and orientation-aware arrow navigation', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto('/')
  const tabs: Locator = page.getByRole('tablist', { name: 'Editor sections' })
  const foundations: Locator = tabs.getByRole('tab', { name: 'Foundations' })
  await expect(foundations).toHaveAttribute('tabindex', '0')
  await expect(tabs.getByRole('tab', { name: 'Components' })).toHaveAttribute('tabindex', '-1')
  await foundations.focus()
  await page.keyboard.press('ArrowDown')
  await expect(tabs.getByRole('tab', { name: 'Components' })).toBeFocused()
  await expect(tabs.getByRole('tab', { name: 'Components' })).toHaveAttribute('aria-selected', 'true')
})

test('color source tabs have a single tab stop and respond to arrow keys', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Choose Primary color from Tailwind palette' }).click()
  const tabs: Locator = page.getByRole('tablist', { name: 'Primary color color source' })
  const tailwind: Locator = tabs.getByRole('tab', { name: 'Tailwind' })
  await expect(tailwind).toHaveAttribute('tabindex', '0')
  await expect(tabs.getByRole('tab', { name: 'Custom' })).toHaveAttribute('tabindex', '-1')
  await tailwind.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(tabs.getByRole('tab', { name: 'Custom' })).toBeFocused()
  await expect(tabs.getByRole('tab', { name: 'Custom' })).toHaveAttribute('aria-selected', 'true')
})

test('editor tabs keep one matching visible panel and no horizontal overflow at desktop, 2x-width proxy, and mobile', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto('/')
  const expected: string[] = ['Foundations', 'Components', 'Branding', 'Icons']
  for (const width: number of [1280, 640, 420]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate((): number => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    const tabs: Locator = page.getByRole('tablist', { name: 'Editor sections' })
    const vertical: boolean = await page.locator('[data-editor-nav-rail]').isVisible()
    for (let index: number = 0; index < expected.length; index += 1) {
      const tab: Locator = tabs.getByRole('tab', { name: expected[index] })
      if (index === 0) await tab.click()
      else await page.keyboard.press(vertical ? 'ArrowDown' : 'ArrowRight')
      await expect(tab).toHaveAttribute('aria-selected', 'true')
      const controlledId: string | null = await tab.getAttribute('aria-controls')
      expect(controlledId).toBeTruthy()
      await expect(page.locator('[role="tabpanel"]:visible')).toHaveCount(1)
      await expect(page.locator(`#${controlledId}`)).toBeVisible()
      await expect(page.locator(`#${controlledId}`)).toHaveAttribute('aria-labelledby', await tab.getAttribute('id') ?? '')
      expect(await page.evaluate((): number => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    }
  }
})

test('Inspector evidence points to its selected visible tabpanel', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto('/')
  const frame: FrameLocator = page.frameLocator('iframe[title="Filament preview"]')
  await page.getByRole('button', { name: 'Inspector' }).click()
  await frame.locator('.fi-section:visible').first().click()
  const tab: Locator = page.getByRole('tab', { name: 'Inspector' })
  await expect(tab).toBeVisible()
  await expect(tab).toHaveAttribute('aria-selected', 'true')
  const panelId: string | null = await tab.getAttribute('aria-controls')
  expect(panelId).toBeTruthy()
  await expect(page.locator(`#${panelId}`)).toHaveCount(1)
  await expect(page.locator(`#${panelId}`)).toBeVisible()
  await expect(page.locator(`#${panelId}`)).toHaveAttribute('aria-labelledby', await tab.getAttribute('id') ?? '')
  await expect(page.locator('[role="tabpanel"]:visible')).toHaveCount(1)
})

test('visible editor fields are named and have an accessible label in each production section', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto('/')
  const labels: string[] = ['Foundations', 'Components', 'Branding', 'Icons']
  for (const label: string of labels) {
    await page.getByRole('tab', { name: label }).click()
    const panel: Locator = page.locator('[role="tabpanel"]:visible')
    if (label === 'Foundations') await panel.locator('[data-palette-header="primary"]').click()
    const missing: Array<{ tag: string; id: string; name: string }> = await panel.locator('input:visible, select:visible, textarea:visible').evaluateAll((fields: Element[]): Array<{ tag: string; id: string; name: string }> =>
      fields.filter((field: Element): boolean => {
        const control: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement = field as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
        return !control.name && !(control.getAttribute('aria-label') || control.labels?.length || control.getAttribute('aria-labelledby'))
      }).map((field: Element): { tag: string; id: string; name: string } => ({ tag: field.tagName, id: field.id, name: (field as HTMLInputElement).name })),
    )
    expect(missing, `${label} fields missing name or accessible label`).toEqual([])
  }
})

test('color popover search and invalid custom value keep field labels and error association', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto('/')
  const foundations: Locator = page.locator('#editor-panel-foundations')
  await foundations.locator('[data-palette-header="primary"]').click()
  await foundations.getByRole('button', { name: 'Choose primary palette base light from Tailwind palette' }).click()
  const popover: Locator = page.getByRole('dialog', { name: 'primary palette base light color choices' })
  const search: Locator = popover.getByRole('searchbox', { name: 'Search Tailwind colors' })
  await expect(search).toHaveAttribute('name', 'tailwind-color-search')
  await popover.getByRole('tab', { name: 'Custom' }).click()
  const custom: Locator = popover.getByRole('textbox', { name: 'primary palette base light custom color', exact: true })
  await custom.fill('not-a-color')
  await expect(custom).toHaveAttribute('aria-invalid', 'true')
  const errorId: string | null = await custom.getAttribute('aria-describedby')
  expect(errorId).toBeTruthy()
  await expect(popover.locator(`#${errorId}`)).toBeVisible()
})
