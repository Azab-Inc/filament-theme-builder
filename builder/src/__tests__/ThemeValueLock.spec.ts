import { createPinia, setActivePinia } from 'pinia'
import { mount, type VueWrapper } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import ThemeValueLock from '@/components/ThemeValueLock.vue'
import { useThemeStore } from '@/stores/theme'

describe('ThemeValueLock reactive identity binding', (): void => {
  beforeEach((): void => { localStorage.clear(); setActivePinia(createPinia()) })

  it('switches mode after mount and only locks the current identity', async (): Promise<void> => {
    const wrapper: VueWrapper = mount(ThemeValueLock, { props: { path: 'palettes.primary.shades.500', mode: 'light', label: 'primary shade 500' } })
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    expect(wrapper.attributes('data-theme-value-lock')).toBe('foundation.palettes.primary.shades.500:light')
    await wrapper.setProps({ mode: 'dark' })
    expect(wrapper.attributes('data-theme-value-lock')).toBe('foundation.palettes.primary.shades.500:dark')
    await wrapper.get('button').trigger('click')
    await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, 0) })
    expect(store.theme.locks.entries.some(({ identity }: { identity: string }): boolean => identity === 'foundation.palettes.primary.shades.500:dark')).toBe(true)
    expect(store.theme.locks.entries.some(({ identity }: { identity: string }): boolean => identity === 'foundation.palettes.primary.shades.500:light')).toBe(false)
  })

  it('switches explicit target after mount without retaining the previous lock target', async (): Promise<void> => {
    const wrapper: VueWrapper = mount(ThemeValueLock, { props: { path: '', identity: 'theme.icons.pack:shared', mode: 'shared', label: 'icon pack' } })
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    await wrapper.get('button').trigger('click')
    await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, 0) })
    await wrapper.setProps({ identity: 'theme.icons.overrides.navigation:shared' })
    expect(wrapper.attributes('data-theme-value-lock')).toBe('theme.icons.overrides.navigation:shared')
    expect(store.theme.locks.entries.some(({ identity }: { identity: string }): boolean => identity === 'theme.icons.pack:shared')).toBe(true)
    expect(store.theme.locks.entries.some(({ identity }: { identity: string }): boolean => identity === 'theme.icons.overrides.navigation:shared')).toBe(false)
  })

  it('exposes protection help and announces blocked protection state on the native keyboard-accessible button', async (): Promise<void> => {
    const wrapper: VueWrapper = mount(ThemeValueLock, { props: { path: 'palettes.primary.shades.500', mode: 'light', label: 'primary shade 500' } })
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const button: ReturnType<typeof wrapper.get> = wrapper.get('button')
    expect(button.attributes('title')).toContain('prevent edits')
    await button.trigger('click')
    await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, 0) })
    expect(button.attributes('aria-pressed')).toBe('true')
    expect(store.setFoundationValue('palettes.primary.shades.500', '#000000', 'light').ok).toBe(false)
    expect(wrapper.get('[role="status"]').attributes('aria-live')).toBe('polite')
    await button.trigger('click')
    await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, 0) })
    expect(button.attributes('aria-pressed')).toBe('false')
  })
})
