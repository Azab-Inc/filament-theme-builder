import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, type Pinia } from 'pinia'
import App from '@/App.vue'
import { useThemeStore } from '@/stores/theme'
import { HEAVY_APP_TEST_TIMEOUT } from './support/heavy-app-timeout'

async function nextTick(): Promise<void> {
  await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, 0) })
}

function handoffDialog(): HTMLDialogElement {
  const dialog: HTMLDialogElement | null = document.querySelector<HTMLDialogElement>('dialog.theme-export-handoff-dialog')
  if (!dialog) throw new Error('Export handoff dialog was not rendered')
  return dialog
}

function output(section: string): string {
  return handoffDialog().querySelector<HTMLElement>(`[data-export-handoff-output="${section}"]`)?.textContent ?? ''
}

async function openHandoff(wrapper: VueWrapper): Promise<HTMLDialogElement> {
  await wrapper.get('button[aria-label="Open export handoff"]').trigger('click')
  await nextTick()
  const dialog: HTMLDialogElement = handoffDialog()
  expect(dialog.hasAttribute('open')).toBe(true)
  return dialog
}

describe('App export handoff dialog', { timeout: HEAVY_APP_TEST_TIMEOUT }, (): void => {
  beforeEach((): void => { localStorage.clear(); sessionStorage.clear(); document.body.innerHTML = '' })

  it('defaults to snippet mode, adapts guidance to export options and theme features, and switches to the complete example', async (): Promise<void> => {
    const pinia: Pinia = createPinia()
    const wrapper: VueWrapper = mount(App, { attachTo: document.body, global: { plugins: [pinia] } })
    try {
      const dialog: HTMLDialogElement = await openHandoff(wrapper)
      const snippetRadio: HTMLInputElement = dialog.querySelector<HTMLInputElement>('input[type="radio"][value="snippet"]')!
      expect(snippetRadio.checked).toBe(true)
      expect(dialog.textContent).toContain('safer default for existing projects')
      expect(dialog.textContent).toContain('Never overwrite')
      expect(output('provider')).toContain('recommended for existing applications')
      expect(output('provider')).not.toContain('class AdminPanelProvider')
      expect(output('guidance')).toContain('Vanilla CSS')
      expect(output('guidance')).toContain('Minimal')
      expect(output('guidance')).not.toContain('Tailwind CSS 4')

      const syntax: HTMLSelectElement = dialog.querySelector<HTMLSelectElement>('select[aria-label="Export syntax"]')!
      const strategy: HTMLSelectElement = dialog.querySelector<HTMLSelectElement>('select[aria-label="Export strategy"]')!
      syntax.value = 'tailwind'
      syntax.dispatchEvent(new Event('change'))
      strategy.value = 'fully-explicit'
      strategy.dispatchEvent(new Event('change'))
      await nextTick()
      expect(dialog.querySelector<HTMLSelectElement>('select[aria-label="Export syntax"]')?.value).toBe('tailwind')
      expect(output('guidance')).toContain('Tailwind CSS 4')
      expect(output('guidance')).toContain('Fully Explicit')

      const store: ReturnType<typeof useThemeStore> = useThemeStore(pinia)
      store.setBrandingSetting('appName', 'Acme Admin')
      store.setBrandingSetting('topNavigation', false)
      store.setIconPack('solid')
      store.setCustomCss('.fi-btn { color: #123456; }')
      await nextTick()
      expect(output('provider')).toContain("->brandName('Acme Admin')")
      expect(output('provider')).toContain('->topNavigation(false)')
      expect(output('provider')).toContain('->icons([')
      expect(output('provider')).not.toContain('ftb_branding')
      expect(output('guidance')).toContain('Custom CSS')
      expect(output('guidance')).toContain('->icons(')

      const exampleRadio: HTMLInputElement = dialog.querySelector<HTMLInputElement>('input[type="radio"][value="complete-example"]')!
      exampleRadio.click()
      await nextTick()
      expect(handoffDialog().querySelector<HTMLInputElement>('input[type="radio"][value="complete-example"]')?.checked).toBe(true)
      expect(dialog.textContent).toContain('EXAMPLE ONLY')
      expect(output('provider')).toContain('class AdminPanelProvider extends PanelProvider')
      expect(output('provider')).toContain("->brandName('Acme Admin')")
      expect(output('provider')).toContain('->topNavigation(false)')
      expect(output('provider')).toContain('->icons([')
    } finally {
      wrapper.unmount()
    }
  })

  it('copies and downloads the selected provider output and installation guidance with exact filenames', async (): Promise<void> => {
    const writeText: ReturnType<typeof vi.fn<(text: string) => Promise<void>>> = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    const downloads: string[] = []
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:handoff')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation((): void => undefined)
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement): void { downloads.push(this.download) })
    const pinia: Pinia = createPinia()
    const wrapper: VueWrapper = mount(App, { attachTo: document.body, global: { plugins: [pinia] } })
    try {
      const dialog: HTMLDialogElement = await openHandoff(wrapper)
      const snippet: string = output('provider')
      const guidance: string = output('guidance')
      dialog.querySelector<HTMLButtonElement>('button[aria-label="Copy PanelProvider snippet"]')?.click()
      await nextTick()
      expect(writeText).toHaveBeenCalledWith(snippet)
      expect(dialog.querySelector('[aria-label="Export handoff status"]')?.textContent).toContain('copied to clipboard')
      dialog.querySelector<HTMLButtonElement>('button[aria-label="Download PanelProvider snippet"]')?.click()
      dialog.querySelector<HTMLButtonElement>('button[aria-label="Copy installation guidance"]')?.click()
      await nextTick()
      expect(writeText).toHaveBeenCalledWith(guidance)
      dialog.querySelector<HTMLButtonElement>('button[aria-label="Download installation guidance"]')?.click()
      const exampleRadio: HTMLInputElement = dialog.querySelector<HTMLInputElement>('input[type="radio"][value="complete-example"]')!
      exampleRadio.click()
      await nextTick()
      const example: string = output('provider')
      dialog.querySelector<HTMLButtonElement>('button[aria-label="Copy complete AdminPanelProvider example"]')?.click()
      await nextTick()
      expect(writeText).toHaveBeenCalledWith(example)
      dialog.querySelector<HTMLButtonElement>('button[aria-label="Download complete AdminPanelProvider example"]')?.click()
      expect(downloads).toEqual([
        'filament-panel-provider-snippet.php',
        'filament-theme-installation-guidance.txt',
        'filament-admin-panel-provider-example.php',
      ])
      dialog.querySelector<HTMLButtonElement>('button[aria-label="Close export handoff"]')?.click()
      await nextTick()
      expect(handoffDialog().hasAttribute('open')).toBe(false)
    } finally {
      wrapper.unmount()
    }
  })
})
