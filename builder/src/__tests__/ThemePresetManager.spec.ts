import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import ThemePresetManager from '@/components/ThemePresetManager.vue'
import { useThemeStore } from '@/stores/theme'

let pinia: Pinia

beforeEach((): void => {
  localStorage.clear()
  sessionStorage.clear()
  pinia = createPinia()
  setActivePinia(pinia)
})

function mountManager(): VueWrapper {
  return mount(ThemePresetManager, { attachTo: document.body, global: { plugins: [pinia] } })
}

function dialog(): HTMLDialogElement {
  const element: HTMLDialogElement | null = document.body.querySelector<HTMLDialogElement>('dialog')
  if (!element) throw new Error('Expected theme preset dialog')
  return element
}

function option(name: string): HTMLButtonElement {
  const element: HTMLButtonElement | null = document.body.querySelector<HTMLButtonElement>(
    `[aria-label="Apply ${name} preset"]`,
  )
  if (!element) throw new Error(`Expected preset option: ${name}`)
  return element
}

function warningOrNull(): HTMLElement | null {
  return document.body.querySelector<HTMLElement>('[role="alertdialog"]')
}

function warning(): HTMLElement {
  const element: HTMLElement | null = warningOrNull()
  if (!element) throw new Error('Expected theme preset warning')
  return element
}

async function settle(): Promise<void> {
  await flushPromises()
  await new Promise((resolve: (value: void) => void): void => {
    setTimeout(resolve, 0)
  })
}

async function open(wrapper: VueWrapper): Promise<void> {
  await wrapper.get('[aria-label="Theme presets"]').trigger('click')
  await settle()
}

describe('ThemePresetManager', (): void => {
  it('opens from its named trigger, lists every preset, and applies Default without warning', async (): Promise<void> => {
    const wrapper: VueWrapper = mountManager()
    const trigger: HTMLButtonElement = wrapper.get<HTMLButtonElement>(
      '[aria-label="Theme presets"]',
    ).element
    const focus: MockInstance<HTMLButtonElement['focus']> = vi.spyOn(trigger, 'focus')
    await open(wrapper)

    expect(dialog().open).toBe(true)
    expect(dialog().getAttribute('aria-labelledby')).toBe('theme-preset-dialog-title')
    expect(
      document.body.querySelectorAll('[aria-label^="Apply "][aria-label$=" preset"]'),
    ).toHaveLength(8)
    expect(option('Default').textContent).toContain('Stock Filament theme.')
    expect(option('Soft').textContent).toContain('Warm rose accents')
    expect(document.activeElement).toBe(option('Default'))

    option('Default').click()
    await settle()
    expect(dialog().open).toBe(false)
    expect(warningOrNull()).toBeNull()
    expect(focus).toHaveBeenCalled()
    expect(useThemeStore(pinia).theme.foundations.surfaces.page.light).toBe('var(--gray-50)')

    await open(wrapper)
    option('Minimal').click()
    await settle()
    expect(dialog().open).toBe(false)
    expect(useThemeStore(pinia).theme.foundations.surfaces.page.light).toBe('#ffffff')
    wrapper.unmount()
  })

  it('warns before replacing modified work and applies only after explicit confirmation', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore(pinia)
    store.setFoundation('surfaces.page.light', '#010203')
    const wrapper: VueWrapper = mountManager()
    await open(wrapper)
    option('Corporate').click()
    await settle()

    const warningElement: HTMLElement = warning()
    expect(warningElement.textContent).toContain('Corporate')
    expect(warningElement.getAttribute('aria-modal')).toBe('true')
    expect(document.activeElement).toBe(
      warningElement.querySelector('[aria-label="Cancel preset change"]'),
    )
    expect(dialog().querySelector('[data-theme-preset-content]')?.hasAttribute('inert')).toBe(true)
    expect(option('Minimal').disabled).toBe(true)
    expect(store.theme.foundations.surfaces.page.light).toBe('#010203')

    const confirmButton: HTMLButtonElement | null = warningElement.querySelector<HTMLButtonElement>(
      '[aria-label="Confirm apply Corporate preset"]',
    )
    if (!confirmButton) throw new Error('Expected confirm preset button')
    confirmButton.click()
    await settle()
    expect(dialog().open).toBe(false)
    expect(store.theme.foundations.surfaces.page.light).toBe('#f8fafc')
    wrapper.unmount()
  })

  it('cancels the warning with Escape, restores preset focus, then closes the dialog', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore(pinia)
    store.setFoundation('radius', 'xl')
    const wrapper: VueWrapper = mountManager()
    const trigger: HTMLButtonElement = wrapper.get<HTMLButtonElement>(
      '[aria-label="Theme presets"]',
    ).element
    const focus: MockInstance<HTMLButtonElement['focus']> = vi.spyOn(trigger, 'focus')
    await open(wrapper)
    const corporate: HTMLButtonElement = option('Corporate')
    corporate.click()
    await settle()
    expect(warning()).not.toBeNull()

    dialog().dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )
    await settle()
    expect(warningOrNull()).toBeNull()
    expect(dialog().open).toBe(true)
    expect(document.activeElement).toBe(corporate)
    expect(store.theme.foundations.radius).toBe('xl')

    dialog().dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )
    await settle()
    expect(dialog().open).toBe(false)
    expect(focus).toHaveBeenCalled()
    wrapper.unmount()
  })
})
