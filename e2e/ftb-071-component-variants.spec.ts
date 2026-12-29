import { expect, test, type Frame, type Locator, type Page, type Download } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { composeBaseUrl } from './urls'
import { observeCoverage } from './support/coverage-observation'
import checkpoint from '../builder/src/registry/coverage-checkpoint.json'
import { refreshFtb056Auth, resetFtb056Preview, switchFtb056Mode, gotoFtb056Frame } from './support/ftb-056-text-fixture'
import { openFtb056McpSession, type Ftb056McpSession } from './support/ftb-056-text-mcp-fixture'
import { confirmIntent, discoverCapabilities, resultStatus, waitForOperation } from './support/density-mcp'
import type { ModeLinkTarget } from '../builder/src/models/mode-link-target.model'
import { probeBatchBForms, probeBatchBSupport, verifyAdvancedPath } from './support/batch-b'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the existing Compose gateway.')
test.setTimeout(300_000)

test('paired semantic owners paint native batch B leaves and export both modes', async ({page}: {page: Page}): Promise<void> => {
  await refreshFtb056Auth(page)
  const session: Ftb056McpSession = await openFtb056McpSession(page)
  try {
    const forms: Record<string,string> = {
      'form.control.text':'.fi-fo-text-input .fi-input:not([id="form.product_name"])',
      'form.control.textarea':'.fi-fo-textarea','form.control.select':'.fi-fo-select.fi-fo-select-native .fi-select-input',
      'form.control.checkbox':'.fi-checkbox-input + .fi-fo-field-label-content','form.control.radio':'.fi-fo-radio',
      'form.control.toggle':'.fi-fo-toggle','form.control.toggle-buttons':'.fi-fo-toggle-buttons',
      'form.control.checkbox-list':'.fi-fo-checkbox-list-option-label','form.control.slider':'.fi-fo-slider .noUi-value',
      'form.control.color-picker':'.fi-fo-color-picker .fi-input','form.control.date':'.fi-fo-date-time-picker',
      'form.control.file-upload':'.fi-fo-file-upload','form.control.key-value':'.fi-fo-key-value',
      'form.layout.repeater':'.fi-fo-repeater-item-header-label','form.control.builder':'.fi-fo-builder .fi-fo-builder-item-header-label',
      'form.control.tags-input':'.fi-fo-tags-input .fi-badge-label','form.control.code-editor':'.fi-fo-code-editor .cm-content',
      'form.control.markdown-editor':'.fi-fo-markdown-editor .CodeMirror-code','form.control.rich-editor':'.fi-fo-rich-editor-content',
      'form.control.modal-table-select':'.fi-fo-modal-table-select-placeholder','form.control.one-time-code':'.fi-one-time-code-input-digit',
      'form.field':'.fi-fo-field','form.layout.callout':'.fi-callout','form.layout.empty-state':'.fi-empty-state',
      'form.layout.fieldset':'.fi-fieldset','form.layout.grid':'div > .fi-grid.fi-sc','form.section':'.fi-section-header-heading',
      'form.layout.tabs':'.fi-tabs-item-label',
    }
    const actions: Record<string,string> = {
      'action.button':'.fi-btn','support.badge':'.fi-badge','support.link':'.fi-link','support.breadcrumbs':'.fi-breadcrumbs',
      'support.pagination':'.fi-pagination','modal.heading':'.fi-modal-open .fi-modal-heading',
    }
    const frame: Frame = page.frame({url:/\/demo\/admin/})!
    const ids: string[] = Object.keys({...forms,...actions})
    const color: (id:string,dark:boolean)=>string = (id:string,dark:boolean): string => `#${dark?'92':'14'}ac${(ids.indexOf(id)+32).toString(16)}`
    const changes: Array<{targetId:string;controlId:string;scope:string;value:string;darkValue:string}> = ids.map((targetId:string): {targetId:string;controlId:string;scope:string;value:string;darkValue:string} => ({targetId,controlId:'color',scope:'global',value:color(targetId,false),darkValue:color(targetId,true)}))
    await page.getByLabel('Export actions',{exact:true}).click()
    const source: Promise<Download> = page.waitForEvent('download')
    await page.getByRole('button',{name:'Export theme JSON'}).click()
    const canonical: Record<string, unknown> = JSON.parse(await readFile(await (await source).path(),'utf8'))
    expect(canonical.overrides).toEqual([])
    const operation: Record<string,unknown> = resultStatus(await session.client.call('local_theme_import_preview',{pairing_id:session.pairingId,filename:'filament-theme.json',proposed_name:'Batch B owners',raw_json:JSON.stringify({...canonical,overrides:changes})}))
    await expect(page.getByRole('dialog',{name:'Import preview'})).toHaveAttribute('data-operation-id',String(operation.operation_id),{timeout:20000})
    await page.getByRole('button',{name:'Confirm import'}).click({timeout:15000})
    await waitForOperation(session.client,String(operation.operation_id),'approved')
    for (const [route,targets] of Object.entries({forms,actions})) {
      await gotoFtb056Frame(frame,`${composeBaseUrl}/demo/admin/${route}-showcase`)
      if (route==='actions') await frame.getByRole('button',{name:'Open primary footer'}).click()
      for (const mode of ['Light','Dark'] as const) {
        await switchFtb056Mode(page,mode)
        for (const [id,selector] of Object.entries(targets)) {
          const leaf: Locator = frame.locator(selector).filter({visible:true}).first()
          await expect(leaf,`${route}:${mode}:${id}`).toBeVisible()
          await expect.soft(leaf,id).toHaveCSS('color',`rgb(${mode==='Dark'?146:20}, 172, ${ids.indexOf(id)+32})`)
        }
      }
    }
    await page.getByLabel('Export actions',{exact:true}).click()
    const pending: Promise<Download> = page.waitForEvent('download')
    await page.getByRole('button',{name:'Download vanilla CSS',exact:true}).click()
    const css: string = await readFile(await (await pending).path(),'utf8')
    for (const change of changes) for (const value of [change.value,change.darkValue]) expect(css.includes(value),change.targetId).toBe(true)
  } finally { await session.client.close() }
})

test('form Inspector edits paint and export in independent modes', async ({page}: {page: Page}): Promise<void> => {
  // 23 independent selectors, two mode edits and a physical CSS download.
  test.setTimeout(480_000)
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  const frame: Frame = page.frame({url:/\/demo\/admin/})!
  await gotoFtb056Frame(frame,`${composeBaseUrl}/demo/admin/forms-showcase`)
  await verifyAdvancedPath(page,frame,'forms')
})

test('support Inspector edits paint and export in independent modes', async ({page}: {page: Page}): Promise<void> => {
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  const frame: Frame = page.frame({url:/\/demo\/admin/})!
  await gotoFtb056Frame(frame,`${composeBaseUrl}/demo/admin/actions-showcase`)
  await verifyAdvancedPath(page,frame,'support')
})

test('native form variants render independently in both modes', async ({page}: {page: Page}): Promise<void> => {
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  const frame: Frame = page.frame({url:/\/demo\/admin/})!
  await gotoFtb056Frame(frame,`${composeBaseUrl}/demo/admin/forms-showcase?coverage=variants`)
  const panel: Locator = frame.locator('[data-form-variants]')
  for (const mode of ['Light','Dark'] as const) {
    await switchFtb056Mode(page,mode)
    await expect(panel).toBeVisible()
    for (const selector of ['.fi-fo-text-input','.fi-fo-textarea','.fi-fo-select','.fi-checkbox-input','.fi-radio-input','.fi-toggle','.fi-fo-toggle-buttons','.fi-fo-checkbox-list','.fi-fo-slider','.fi-fo-color-picker','.fi-fo-date-time-picker','.fi-fo-file-upload','.fi-fo-key-value','.fi-fo-repeater','.fi-fo-builder','.fi-fo-tags-input','.fi-fo-code-editor','.fi-fo-markdown-editor','.fi-fo-rich-editor','.fi-fo-modal-table-select','.fi-one-time-code-input-ctn','.fi-fo-field']) {
      await expect(panel.locator(selector).first(),selector).toBeVisible()
    }
    const secret: Locator = panel.locator('input[type=password]').first()
    await secret.focus()
    await expect(secret).toBeFocused()
    await expect(panel.locator('.fi-input-wrp-prefix').first()).toBeVisible()
    await expect(panel.locator('.fi-input-wrp-suffix').first()).toBeVisible()
    await expect(panel.locator('.fi-checkbox-input:disabled').first()).toBeDisabled()
    await expect(panel.locator('.fi-radio-input:checked').first()).toBeChecked()
    await expect(panel.locator('.fi-toggle[aria-checked=true]').first()).toBeVisible()
    await expect(panel.locator('.fi-toggle[aria-checked=false]').first()).toBeVisible()
    await expect(panel.locator('.noUi-vertical').first()).toBeVisible()
    await expect(panel.locator('.noUi-tooltip').first()).toBeAttached()
    await expect(panel.locator('.fi-fo-table-repeater table').first()).toBeVisible()
    await expect(panel.locator('.fi-fo-checkbox-list input[type=search]').first()).toBeVisible()
    await expect(panel.locator('.fi-fo-textarea.fi-autosizable').first()).toBeVisible()
    await expect(panel.locator('.fi-fo-checkbox-list input:checked').first()).toBeChecked()
    await expect(panel.locator('.fi-fo-checkbox-list input:disabled').first()).toBeDisabled()
    await expect(panel.locator('.fi-fo-toggle-buttons input:checked').first()).toBeChecked()
    await expect(panel.locator('.fi-fo-toggle-buttons input:disabled').first()).toBeDisabled()
    await expect(panel.locator('.fi-fo-table-repeater.fi-compact tbody tr')).toHaveCount(2)
    await expect(panel.locator('.fi-fo-builder-item-preview').first()).toContainText('Preview note')
    await expect(panel.locator('.fi-fo-builder-add-between-items').first()).toBeAttached()
    await expect(panel.locator('.fi-fo-file-upload-avatar')).toBeVisible()
    await expect(panel.locator('.fi-fo-modal-table-select-multiple .fi-badge').first()).toBeVisible()
    await expect(panel.locator('.fi-fo-rich-editor-tool[aria-label="Bold"]').first()).toBeVisible()
    await expect(panel.locator('.fi-fo-key-value-add-action-ctn').first()).toBeVisible()
    await expect(panel.locator('.fi-fo-tags-input-tags-ctn .fi-badge')).toHaveCount(2)
    await expect(panel.locator('.fi-fo-slider-has-pips .noUi-value').first()).toBeVisible()
    await expect(panel.locator('.fi-fo-repeater-item-content').first()).toBeHidden()
    const picker: Locator = panel.locator('.fi-fo-color-picker .fi-input').first()
    await expect(picker).toHaveValue('')
    await picker.click()
    await expect(panel.locator('.fi-fo-color-picker-panel')).toBeVisible()
    await secret.click()
    await panel.locator('.fi-fo-date-time-picker-trigger').first().click()
    for (const part of ['month-select','year-input','calendar','time-inputs']) await expect(panel.locator(`.fi-fo-date-time-picker-${part}`).first()).toBeVisible()
    await expect(panel.locator('.fi-fo-date-time-picker-calendar-day.fi-selected').first()).toBeVisible()
    await secret.click()
    const code: Locator = panel.locator('.cm-content').first()
    await code.click()
    await expect(code.locator('.cm-activeLine')).toBeVisible()
    await panel.locator('.cm-foldGutter [title="Fold line"]:visible').first().click({timeout:5000})
    await expect(code.locator('.cm-foldPlaceholder')).toBeVisible()
    await code.locator('.cm-foldPlaceholder').click()
    await panel.locator('.fi-one-time-code-input-digit').first().focus()
    await expect(panel.locator('.fi-one-time-code-input-digit').first()).toBeFocused()
    await panel.locator('.fi-fo-modal-table-select button').first().click()
    await expect(frame.locator('.fi-modal-open .fi-ta').first()).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(frame.locator('.fi-modal-open')).toHaveCount(0)
    for (const id of ['secret','notes','stage','consent','status-draft']) {
      const input: Locator = panel.locator(`[id="form.${id}"]`).first()
      await input.focus()
      await expect(input,id).toBeFocused()
    }
    for (const selector of ['.fi-fo-text-input input','.fi-fo-select select','.fi-fo-textarea textarea','.fi-radio-input']) await expect(panel.locator(`${selector}:disabled`).first()).toBeDisabled()
    await frame.locator('form.fi-ftb-product-schema-form').evaluate((form: HTMLFormElement): void => {form.noValidate=true;form.requestSubmit()})
    for (const id of ['secret','notes','stage','consent','required_status','passcode']) await expect(panel.locator('.fi-fo-field').filter({has:frame.locator(`[id^="form.${id}"]`)}).locator('.fi-fo-field-wrp-error-message').first(),id).toBeVisible()
  }
})

test('batch B native forms and support primitives have independent runtime roots', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  const frame: Frame = page.frame({ url: /\/demo\/admin/ })!
  for (const mode of ['Light', 'Dark'] as const) {
    await switchFtb056Mode(page, mode)
    await gotoFtb056Frame(frame, `${composeBaseUrl}/demo/admin/forms-showcase`)
    await probeBatchBForms(frame)
    await expect(frame.locator('.fi-input-wrp:visible').first()).toBeVisible()
    await gotoFtb056Frame(frame, `${composeBaseUrl}/demo/admin/actions-showcase`)
    await probeBatchBSupport(frame)
    await frame.locator('[data-support-tooltip-trigger]').hover()
    await expect(frame.locator('.tippy-box').first()).toBeVisible()
  }
})

test('MCP discovers verified support primitives and applies color and tooltip controls in the paired preview', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  const session: Ftb056McpSession = await openFtb056McpSession(page)
  try {
    const discovery: Record<string, unknown> = await discoverCapabilities(session.client, session.pairingId)
    expect(discovery.component_inventory).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'support.badge', acceptance: 'verified' }),
      expect.objectContaining({ id: 'support.input', acceptance: 'verified' }),
      expect.objectContaining({ id: 'support.tooltip', acceptance: 'verified' }),
    ]))
    const badgeTarget: ModeLinkTarget = { kind: 'semantic', targetId: 'support.badge', controlId: 'color', scope: 'global' }
    expect((await confirmIntent(page, session.client, { pairing_id: session.pairingId, theme_id: session.themeId, target: badgeTarget, action: 'set', mode: 'light', value: '#123456' }, true)).status).toBe('approved')
    const tooltipTarget: ModeLinkTarget = { kind: 'semantic', targetId: 'support.tooltip', controlId: 'background', scope: 'global' }
    expect((await confirmIntent(page, session.client, { pairing_id: session.pairingId, theme_id: session.themeId, target: tooltipTarget, action: 'set', mode: 'light', value: '#112233' }, true)).status).toBe('approved')
    const frame: Frame = page.frame({ url: /\/demo\/admin/ })!
    await gotoFtb056Frame(frame, `${composeBaseUrl}/demo/admin/actions-showcase`)
    const support: Locator = frame.locator('[data-surface="SupportPrimitives"]')
    await expect(support.locator('.fi-badge').first()).toHaveCSS('color', 'rgb(18, 52, 86)')
    await support.locator('[data-support-tooltip-trigger]').hover()
    const tippy: Locator = frame.locator('.tippy-box').first()
    await expect(tippy).toBeVisible()
    await expect(tippy).toHaveCSS('background-color', 'rgb(17, 34, 51)')
    await expect(tippy.locator('.tippy-arrow')).toHaveCSS('color', 'rgb(17, 34, 51)')
    observeCoverage('support.tooltip','.tippy-box','Light','paint')
    await frame.locator('body').press('Escape')
    await switchFtb056Mode(page, 'Dark')
    expect((await confirmIntent(page, session.client, { pairing_id: session.pairingId, theme_id: session.themeId, target: tooltipTarget, action: 'set', mode: 'dark', value: '#abcdef' }, true)).status).toBe('approved')
    await support.locator('[data-support-tooltip-trigger]').hover()
    await expect(tippy).toHaveCSS('background-color', 'rgb(171, 205, 239)')
    await expect(tippy.locator('.tippy-arrow')).toHaveCSS('color', 'rgb(171, 205, 239)')
    observeCoverage('support.tooltip','.tippy-box','Dark','paint')
    await page.getByLabel('Export actions',{exact:true}).click()
    const pendingCss: Promise<Download> = page.waitForEvent('download')
    await page.getByRole('button',{name:'Download vanilla CSS',exact:true}).click()
    const exported: string = await readFile(await (await pendingCss).path(),'utf8')
    for (const value of ['#112233','#abcdef']) expect(exported).toContain(`.tippy-box { --tippy-background-color: ${value} !important; }`)
    observeCoverage('support.tooltip','.tippy-box','both','export')
    await frame.locator('body').press('Escape')
    expect((await confirmIntent(page,session.client,{pairing_id:session.pairingId,theme_id:session.themeId,target:tooltipTarget,action:'reset',mode:'dark'},true)).status).toBe('approved')
    await support.locator('[data-support-tooltip-trigger]').hover()
    await expect(tippy).toHaveCSS('background-color','rgb(17, 34, 51)')
    await expect(tippy.locator('.tippy-arrow')).toHaveCSS('color','rgb(17, 34, 51)')
  } finally { await session.client.close() }
})

test('support aliases resolve to the intended rendered surface in both modes', async ({page}: {page: Page}): Promise<void> => {
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  const frame: Frame = page.frame({url:/\/demo\/admin/})!
  for (const mode of ['Light','Dark'] as const) {
    await switchFtb056Mode(page,mode)
    for (const route of ['forms','actions']) {
      await gotoFtb056Frame(frame,`${composeBaseUrl}/demo/admin/${route}-showcase`)
      if (route === 'actions') await frame.getByRole('button',{name:'Open primary footer'}).click()
      const consumers: Record<string,string> = {
        'support.grid': '.fi-ftb-product-grid', 'support.section': '.fi-section-header-heading',
        'support.tabs': '.fi-tabs-item-label', 'support.toggle': '.fi-ftb-product-available .fi-toggle, .fi-ftb-product-available.fi-toggle',
        'support.callout': '.fi-ftb-product-callout', 'support.empty-state': '.fi-ftb-product-empty-state',
        'support.fieldset': '.fi-ftb-product-fieldset', 'support.button': '.foundation-palette-primary',
        'support.modal': '.fi-modal-open .fi-modal-heading',
      }
      for (const [id,[owner,selector]] of Object.entries(checkpoint.candidates)) {
        if (owner!.startsWith('form.') !== (route === 'forms')) continue
        const consumer: Locator = frame.locator(consumers[id]!).first()
        await expect(consumer,id).toBeVisible()
        const surface: Locator = ['support.grid','support.empty-state'].includes(id)
          ? consumer.locator(`:scope > ${selector}`)
          : consumer.locator(`xpath=ancestor-or-self::*[contains(concat(' ',normalize-space(@class),' '),' ${selector!.slice(1)} ')][1]`)
        await expect(surface,id).toHaveCount(1)
        await expect(surface,id).toHaveCSS('visibility','visible')
        const probe: import('@playwright/test').ElementHandle<HTMLStyleElement> = await frame.addStyleTag({content:`${selector} { outline: 3px solid rgb(1, 23, 45) !important; }`})
        await expect(surface,id).toHaveCSS('outline-color','rgb(1, 23, 45)')
        observeCoverage(id,selector!,mode,'alias')
        await probe.evaluate((node: HTMLStyleElement): void => node.remove())
      }
    }
  }
})

test('support variants and interaction states render in both modes', async ({page}: {page: Page}): Promise<void> => {
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  const frame: Frame = page.frame({url:/\/demo\/admin/})!
  for (const mode of ['Light','Dark'] as const) {
    await switchFtb056Mode(page,mode)
    await gotoFtb056Frame(frame,`${composeBaseUrl}/demo/admin/actions-showcase`)
    const root: Locator = frame.locator('[data-support-fixtures]')
    await expect(root.locator('.fi-avatar.fi-circular.fi-size-lg')).toBeVisible()
    await expect(root.locator('.fi-avatar.fi-size-sm:not(.fi-circular)')).toBeVisible()
    await expect(root.locator('.fi-badge.fi-disabled')).toBeVisible()
    await expect(root.locator('.fi-badge-delete-btn')).toBeVisible()
    await expect(root.locator('.fi-badge .fi-icon').first()).toBeVisible()
    await expect(root.locator('.fi-loading-section[aria-busy=true]')).toBeVisible()
    await expect(root.locator('.fi-loading-indicator').first()).toBeVisible()
    await expect(root.locator('.fi-icon-btn:disabled')).toBeVisible()
    await expect(root.locator('.fi-link[aria-disabled=true]')).toBeVisible()
    for (const selector of ['.fi-link','.fi-icon-btn']) {
      const control: Locator = root.locator(selector).first()
      await control.hover()
      await expect(root.locator(`${selector}:hover`)).toHaveCount(1)
    }
    for (const direction of ['ltr','rtl']) await expect(root.locator(`[dir=${direction}] .fi-breadcrumbs-item-label`).first()).toHaveCSS('direction',direction)
    const dropdown: Locator = root.locator('.fi-dropdown-panel.fi-scrollable')
    await expect(dropdown).toBeHidden()
    await root.locator('[data-support-dropdown-trigger]').click()
    await expect(dropdown).toBeVisible()
    await expect(dropdown).toContainText('Dropdown fixture item')
    await page.keyboard.press('Escape')
    await expect(dropdown).toBeHidden()
  }
})

test('variant editor isolates modes, reset, inheritance and portable CSS', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  await page.getByRole('tab', { name: 'Components', exact: true }).click()
  const component: Locator = page.getByLabel('Variant component', { exact: true })
  await expect(component).toBeVisible()
  await component.selectOption('button.primary')
  await page.getByLabel('Component variant', { exact: true }).selectOption('secondary')
  const input: Locator = page.getByLabel('Selected variant color', { exact: true })
  await expect(page.getByTestId('variant-value-source')).toContainText('Inherit')
  const frame: Frame = page.frame({ url: /\/demo\/admin/ })!
  await gotoFtb056Frame(frame, `${composeBaseUrl}/demo/admin/actions-showcase`)
  const outlined: Locator = frame.locator('.fi-btn.fi-outlined').first()
  const primary: Locator = frame.locator('.fi-btn.fi-color-primary:not(.fi-outlined)').first()
  await expect(outlined).toBeVisible()
  await expect(primary).toBeVisible()
  const nativePrimary: string = await primary.evaluate((element: Element): string => getComputedStyle(element).color)
  await input.fill('#123456')
  await expect(outlined).toHaveCSS('color', 'rgb(18, 52, 86)')
  await expect(primary).toHaveCSS('color', nativePrimary)
  await switchFtb056Mode(page, 'Dark')
  await expect(input).toHaveValue('#123456')
  await input.fill('#aabbcc')
  await expect(outlined).toHaveCSS('color', 'rgb(170, 187, 204)')
  await switchFtb056Mode(page, 'Light')
  await expect(input).toHaveValue('#123456')
  await expect(outlined).toHaveCSS('color', 'rgb(18, 52, 86)')
  await switchFtb056Mode(page, 'Dark')
  await page.getByRole('button', { name: 'Reset selected variant value', exact: true }).click()
  await expect(input).toHaveValue('#123456')
  await expect(page.getByTestId('variant-value-source')).toContainText('Inherit')
  await expect(outlined).toHaveCSS('color', 'rgb(18, 52, 86)')
  await page.getByLabel('Component variant', { exact: true }).selectOption('primary')
  await expect(input).not.toHaveValue('#123456')
  await input.fill('#112233')
  await expect(primary).toHaveCSS('color', 'rgb(17, 34, 51)')
  await expect(outlined).toHaveCSS('color', 'rgb(18, 52, 86)')
  await page.getByLabel('Component variant', { exact: true }).selectOption('secondary')
  await expect(input).toHaveValue('#123456')
  await page.getByLabel('Export actions', { exact: true }).click()
  const pendingDownload: Promise<Download> = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download vanilla CSS', exact: true }).click()
  const download: Download = await pendingDownload
  const css: string = await readFile((await download.path())!, 'utf8')
  expect(css).toContain('.fi-btn.fi-outlined { color: #123456 !important; }')
  expect(css).toContain('.fi-btn.fi-color-primary:not(.fi-outlined) { color: #112233 !important; }')
  expect(css).not.toMatch(/chart-type|dataset/)
  await component.scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'test-results/ftb-071-variant-editor.png', fullPage: true })
  expect((await input.boundingBox())!.width).toBeGreaterThan(80)
  await page.setViewportSize({ width: 390, height: 844 })
  await input.scrollIntoViewIfNeeded()
  expect((await input.boundingBox())!.width).toBeGreaterThan(80)
  await page.screenshot({ path: 'test-results/ftb-071-variant-editor-mobile.png', fullPage: true })
})

test('MCP discovers verified variants and confirms isolated edits and reset through the canonical domain', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  const session: Ftb056McpSession = await openFtb056McpSession(page)
  const target: ModeLinkTarget = { kind: 'semantic', targetId: 'button.primary', controlId: 'color', scope: 'variant', componentId: 'button', variantId: 'secondary' }
  try {
    expect(resultStatus(await session.client.call('local_theme_token_operation', { pairing_id: 'not-paired', action: 'discover' }))).toEqual({ error: 'pairing_required' })
    const discovery: Record<string, unknown> = await discoverCapabilities(session.client, session.pairingId)
    expect(discovery.component_inventory).toEqual(expect.arrayContaining([expect.objectContaining({ id: 'dashboard.chart.series', coverageStatus: 'partial', selectors: ['.fi-wi-chart'], acceptance: 'verified' })]))
    expect(discovery.semantic_targets).toEqual(expect.arrayContaining([expect.objectContaining({ target })]))
    const args: Record<string, unknown> = { pairing_id: session.pairingId, theme_id: session.themeId, target }
    expect((await confirmIntent(page, session.client, { ...args, action: 'set', mode: 'light', value: '#123456' }, false)).status).toBe('rejected')
    expect((await confirmIntent(page, session.client, { ...args, action: 'set', mode: 'light', value: '#123456' }, true)).status).toBe('approved')
    expect((await confirmIntent(page, session.client, { ...args, action: 'set', mode: 'dark', value: '#aabbcc' }, true)).status).toBe('approved')
    async function read(mode: 'light' | 'dark'): Promise<Record<string, unknown>> {
      const pending: Record<string, unknown> = resultStatus(await session.client.call('local_theme_token_operation', { ...args, action: 'read', mode }))
      const status: Record<string, unknown> = await waitForOperation(session.client, String(pending.operation_id), 'approved')
      const result: Record<string, unknown> = status.result as Record<string, unknown>
      return typeof result.json === 'string' ? JSON.parse(result.json) as Record<string, unknown> : result
    }
    expect(await read('light')).toMatchObject({ read: { effective: '#123456', mode: 'light' } })
    expect(await read('dark')).toMatchObject({ read: { effective: '#aabbcc', mode: 'dark' } })
    expect((await confirmIntent(page, session.client, { ...args, action: 'reset', mode: 'dark' }, true)).status).toBe('approved')
    expect(await read('dark')).toMatchObject({ read: { effective: '#123456', mode: 'dark' } })
    expect(await read('light')).toMatchObject({ read: { effective: '#123456', mode: 'light' } })
  } finally { await session.client.close() }
})
