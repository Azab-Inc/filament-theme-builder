import { expect, type Frame, type Locator, type Page, type Download } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { switchFtb056Mode } from './ftb-056-text-fixture'
import { observeCoverage } from './coverage-observation'

type BatchBProbe = {
  id: string
  selector: string
}

const formProbes: readonly BatchBProbe[] = [
  { id: 'form.control.text', selector: '.fi-fo-text-input .fi-input' },
  { id: 'form.control.textarea', selector: '.fi-fo-textarea' },
  { id: 'form.control.select', selector: '.fi-select-input' },
  { id: 'form.control.checkbox', selector: '.fi-checkbox-input' },
  { id: 'form.control.radio', selector: '.fi-radio-input' },
  { id: 'form.control.toggle', selector: '.fi-toggle' },
  { id: 'form.control.toggle-buttons', selector: '.fi-fo-toggle-buttons' },
  { id: 'form.control.checkbox-list', selector: '.fi-fo-checkbox-list' },
  { id: 'form.control.slider', selector: '.fi-fo-slider' },
  { id: 'form.control.color-picker', selector: '.fi-fo-color-picker .fi-input' },
  { id: 'form.control.date', selector: '.fi-fo-date-time-picker' },
  { id: 'form.control.file-upload', selector: '.fi-fo-file-upload' },
  { id: 'form.control.key-value', selector: '.fi-fo-key-value' },
  { id: 'form.control.repeater', selector: '.fi-fo-repeater' },
  { id: 'form.control.builder', selector: '.fi-fo-builder' },
  { id: 'form.control.tags-input', selector: '.fi-fo-tags-input' },
  { id: 'form.control.code-editor', selector: '.fi-fo-code-editor' },
  { id: 'form.control.markdown-editor', selector: '.fi-fo-markdown-editor' },
  { id: 'form.control.rich-editor', selector: '.fi-fo-rich-editor' },
  { id: 'form.control.modal-table-select', selector: '.fi-fo-modal-table-select' },
  { id: 'form.control.one-time-code', selector: '.fi-one-time-code-input-ctn' },
  { id: 'form.field', selector: '.fi-fo-field' },
]

const supportProbes: readonly BatchBProbe[] = [
  { id: 'support.avatar', selector: '.fi-avatar' },
  { id: 'support.badge', selector: '.fi-badge' },
  { id: 'support.breadcrumbs', selector: '.fi-breadcrumbs' },
  { id: 'support.icon-button', selector: '.fi-icon-btn' },
  { id: 'support.icon', selector: '.fi-icon' },
  { id: 'support.link', selector: '.fi-link' },
  { id: 'support.dropdown', selector: '.fi-dropdown' },
  { id: 'support.loading-indicator', selector: '.fi-loading-indicator' },
  { id: 'support.loading-section', selector: '.fi-loading-section' },
  { id: 'support.pagination', selector: '.fi-pagination' },
  { id: 'support.tooltip', selector: '.tippy-box' },
]

export async function probeBatchBForms(frame: Frame): Promise<void> {
  for (const probe of formProbes) {
    const root: Locator = frame.locator(probe.selector).first()
    await expect(root, probe.id).toBeAttached()
    await root.scrollIntoViewIfNeeded()
    await expect(root, probe.id).toBeVisible()
  }
}

export async function probeBatchBSupport(frame: Frame): Promise<void> {
  for (const probe of supportProbes) {
    const root: Locator = frame.locator('[data-support-fixtures]').locator(probe.selector).first()
    if (probe.id === 'support.tooltip') continue
    await expect(root, probe.id).toBeAttached()
    await expect(root, probe.id).toBeVisible()
  }
}

export async function verifyAdvancedPath(page: Page, frame: Frame, family: 'forms' | 'support'): Promise<void> {
  const targets: readonly BatchBProbe[] = family === 'forms'
    ? [{id:'support.input',selector:'.fi-input-wrp'},...formProbes]
    : supportProbes.filter((item: BatchBProbe): boolean => item.id !== 'support.tooltip')
  await page.getByRole('button',{name:'Inspector',exact:true}).click()
  await frame.locator('.fi-section:visible').first().dispatchEvent('click')
  const selector: Locator = page.getByLabel('Raw element selector',{exact:true})
  const field: Locator = page.locator('#raw-background-color')
  for (const [mode,hex,rgb] of [['Light','#185da1','rgb(24, 93, 161)'],['Dark','#83519e','rgb(131, 81, 158)']] as const) {
    await switchFtb056Mode(page,mode)
    for (const item of targets) {
      const root: Locator = family === 'forms' ? frame.locator(item.selector).first() : frame.locator('[data-support-fixtures]').locator(item.selector).first()
      await selector.fill(item.selector)
      await field.fill(hex)
      await expect(root,item.id).toHaveCSS('background-color',rgb)
      observeCoverage(item.id,item.selector,mode,'paint')
    }
  }
  await switchFtb056Mode(page,'Light')
  await page.getByLabel('Export actions',{exact:true}).click()
  const pending: Promise<Download> = page.waitForEvent('download')
  await page.getByRole('button',{name:'Download vanilla CSS',exact:true}).click()
  const download: Download = await pending
  const css: string = await readFile(await download.path(),'utf8')
  for (const item of targets) {
    const root: Locator = family === 'forms' ? frame.locator(item.selector).first() : frame.locator('[data-support-fixtures]').locator(item.selector).first()
    await expect(root,item.id).toHaveCSS('background-color','rgb(24, 93, 161)')
    const rules: string[] = css.split('}').filter((rule: string): boolean => rule.includes(`${item.selector} {`))
    for (const value of ['#185da1','#83519e']) expect(rules.some((rule: string): boolean => rule.includes(value)),`${item.id} ${value}`).toBe(true)
    observeCoverage(item.id,item.selector,'both','export')
  }
}
