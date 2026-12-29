import { describe, expect, it } from 'vitest'

import { createThemeRegistry } from '@/registry/theme-registry'
import type { FilamentRegistry, RegistryEntry } from '@/models/theme-registry.model'
import { nonRegistryTextTargetIds, nonTextTargetIds, registryCoverageTargetIds, textInventoryTargetIds } from '@/registry/theme-text-inventory'

describe('theme registry catalog', (): void => {
  it('keeps labels independent from stable semantic IDs and registers primary selectors', (): void => {
    const registry: FilamentRegistry = createThemeRegistry()
    expect(registry.entries.find((entry) => entry.id === 'button.primary')?.label).toBe('Primary button')
    expect(registry.entries.map((entry) => entry.id)).toEqual([
      'account.widget', 'action.button', 'action.group', 'button.primary', 'button.secondary', 'dashboard.chart', 'dashboard.stats', 'dashboard.stats.sparkline', 'dashboard.stats.stat', 'dashboard.table', 'filament-info.widget',
      'form.contact-phone-placeholder', 'form.control.builder', 'form.control.checkbox', 'form.control.checkbox-list', 'form.control.code-editor', 'form.control.color-picker',
      'form.control.date', 'form.control.file-upload', 'form.control.key-value', 'form.control.markdown-editor', 'form.control.modal-table-select',
      'form.control.one-time-code', 'form.control.radio', 'form.control.rich-editor', 'form.control.select', 'form.control.slider',
      'form.control.tags-input', 'form.control.text', 'form.control.textarea', 'form.control.toggle', 'form.control.toggle-buttons',
      'form.field', 'form.field.help', 'form.layout.actions', 'form.layout.callout', 'form.layout.empty-state', 'form.layout.fieldset', 'form.layout.flex', 'form.layout.form',
      'form.layout.fused-group', 'form.layout.grid', 'form.layout.icon', 'form.layout.image', 'form.layout.repeater', 'form.layout.tabs',
      'form.layout.text', 'form.layout.unordered-list', 'form.layout.wizard', 'form.product-name', 'form.product-name-label', 'form.product-reference', 'form.section', 'form.validation.error', 'global.primary',
      'infolist.entry.code', 'infolist.entry.color', 'infolist.entry.icon', 'infolist.entry.image', 'infolist.entry.key-value', 'infolist.entry.repeatable',
      'infolist.entry.text', 'infolist.layout.flex', 'modal.content', 'modal.footer', 'modal.heading', 'modal.window', 'navigation.global-search',
       'navigation.global-search.result-detail-label', 'navigation.global-search.result-detail-value', 'navigation.global-search.result-details', 'navigation.global-search.result-heading', 'navigation.login', 'navigation.profile-menu', 'navigation.sidebar', 'navigation.sidebar-badge',
       'navigation.sidebar-label', 'navigation.sidebar.group-label', 'navigation.tenant-switcher', 'navigation.topbar', 'navigation.topbar.navigation-text', 'notification.container', 'notification.item', 'notification.success.item',
       'support.avatar', 'support.badge', 'support.breadcrumbs', 'support.dropdown', 'support.icon', 'support.icon-button', 'support.input', 'support.link', 'support.loading-indicator', 'support.loading-section', 'support.pagination', 'support.tooltip',
       'table.cell.image', 'table.cell.text', 'table.container', 'table.header', 'table.header-cell', 'widget.custom',
    ])
    expect(registry.entries.find((entry) => entry.id === 'button.primary')?.selectors).toEqual(['.fi-btn.fi-color-primary'])
    expect(registry.entries.find((entry) => entry.id === 'button.secondary')?.selectors).toEqual(['.fi-btn.fi-outlined'])
  })

  it('registers unique entries with declared metadata for first-party infolist components and layouts', (): void => {
    const entries: RegistryEntry[] = createThemeRegistry().entries.filter(({ id }: RegistryEntry): boolean => id.startsWith('infolist.'))
    expect(entries.map(({ id }) => id)).toEqual(['infolist.entry.code', 'infolist.entry.color', 'infolist.entry.icon', 'infolist.entry.image', 'infolist.entry.key-value', 'infolist.entry.repeatable', 'infolist.entry.text', 'infolist.layout.flex'])
    expect(entries.filter(({ controls }: RegistryEntry): boolean => !controls.length).map(({ id }: RegistryEntry): string => id)).toEqual(['infolist.entry.color', 'infolist.entry.icon', 'infolist.entry.image'])
    expect(entries.every(({ states }: RegistryEntry): boolean => states.includes('default'))).toBe(true)
    expect(new Set(entries.flatMap(({ selectors }) => selectors)).size).toBe(entries.flatMap(({ selectors }) => selectors).length)
  })

  it('registers the verified dashboard and navigation surfaces', (): void => {
    const registry: FilamentRegistry = createThemeRegistry()
    const ids: string[] = registry.entries.map(({ id }: RegistryEntry): string => id)
    expect(ids).toEqual(expect.arrayContaining(['dashboard.chart', 'dashboard.stats', 'dashboard.table', 'navigation.sidebar', 'navigation.sidebar-badge', 'navigation.topbar', 'navigation.global-search', 'navigation.profile-menu', 'navigation.login', 'navigation.tenant-switcher']))
    expect(registry.entries.filter(({ id }) => id.startsWith('navigation.')).every(({ filamentCompatibility }) => filamentCompatibility === '5.x')).toBe(true)
  })

  it('allows selector-only surfaces without inventing controls or state metadata', (): void => {
    const entries: RegistryEntry[] = createThemeRegistry().entries.filter((entry: RegistryEntry): boolean => entry.family === 'form' && !['form.product-name', 'form.product-name-label', 'form.product-reference', 'form.contact-phone-placeholder', 'form.control.builder', 'form.control.checkbox', 'form.control.checkbox-list', 'form.control.code-editor', 'form.control.color-picker', 'form.control.date', 'form.control.file-upload', 'form.control.key-value', 'form.control.markdown-editor', 'form.control.modal-table-select', 'form.control.one-time-code', 'form.control.radio', 'form.control.rich-editor', 'form.control.select', 'form.control.slider', 'form.control.tags-input', 'form.control.text', 'form.control.textarea', 'form.control.toggle', 'form.control.toggle-buttons', 'form.field', 'form.field.help', 'form.layout.actions', 'form.layout.callout', 'form.layout.empty-state', 'form.layout.fieldset', 'form.layout.form', 'form.layout.fused-group', 'form.layout.flex', 'form.layout.grid', 'form.layout.repeater', 'form.layout.tabs', 'form.layout.text', 'form.layout.unordered-list', 'form.layout.wizard', 'form.layout.icon', 'form.layout.image', 'form.section', 'form.validation.error'].includes(entry.id))
    expect(entries.every((entry) => entry.controls.length === 0 && entry.variants.length === 0 && entry.states.length === 0)).toBe(true)
  })

  it('registers padding metadata without changing the existing core color entries', (): void => {
    const registry: FilamentRegistry = createThemeRegistry()
    expect(registry.entries.find((entry) => entry.id === 'button.primary')).toMatchObject({
      id: 'button.primary',
      variants: ['primary', 'secondary'],
    })
    expect(registry.entries.flatMap((entry) => entry.paddingTargets ?? []).map(({ id }) => id)).toEqual(expect.arrayContaining([
      'forms.input', 'forms.textarea', 'forms.select', 'forms.section', 'forms.section.header', 'forms.section.content',
      'tables.container', 'tables.header', 'tables.header-cell', 'tables.cell.text', 'tables.cell.image', 'buttons.default',
    ]))
  })

  it('fails when a registry text target is absent from the explicit coverage ledger', (): void => {
    const registry: FilamentRegistry = createThemeRegistry()
    const registryIds: string[] = registry.entries.map((entry: RegistryEntry): string => entry.id)
    const ledgerIds: string[] = [...registryCoverageTargetIds]

    expect(new Set(ledgerIds).size).toBe(ledgerIds.length)
    expect(new Set(registryCoverageTargetIds).size).toBe(ledgerIds.length)
    expect(registryIds.filter((id: string): boolean => !ledgerIds.includes(id))).toEqual([])
    expect(ledgerIds.filter((id: string): boolean => !registryIds.includes(id))).toEqual([])
  })

  it('classifies verified icon/image entries as non-text without promoting color controls', (): void => {
    const registry: FilamentRegistry = createThemeRegistry()
    expect(nonTextTargetIds).toEqual(['action.group', 'dashboard.stats.sparkline', 'global.primary', 'form.layout.image', 'form.layout.icon', 'infolist.entry.color', 'infolist.entry.icon', 'infolist.entry.image', 'modal.window', 'navigation.sidebar', 'navigation.topbar', 'notification.container', 'table.container', 'support.avatar', 'support.dropdown', 'support.icon-button', 'support.icon', 'support.loading-indicator', 'support.loading-section'])
    for (const id of nonTextTargetIds) {
      const entry: RegistryEntry | undefined = registry.entries.find((candidate: RegistryEntry): boolean => candidate.id === id)
      if (id === 'global.primary') {
        expect(entry?.controls).toEqual([expect.objectContaining({ id: 'primary', valueType: 'color' })])
      } else if (id === 'dashboard.stats.sparkline') {
        expect(entry?.controls.map((control: RegistryEntry['controls'][number]): string => control.id)).toEqual(['background', 'border-color', 'border-width', 'line-tension', 'fill'])
      } else {
        expect(entry?.controls).toEqual([])
      }
    }
    expect(textInventoryTargetIds).not.toEqual(expect.arrayContaining([...nonTextTargetIds]))
  })

  it('registers native infolist and navigation text leaves without container controls', (): void => {
    const registry: FilamentRegistry = createThemeRegistry()
    expect(registry.entries.find((entry: RegistryEntry): boolean => entry.id === 'infolist.entry.color')?.controls).toEqual([])
    expect(registry.entries.find((entry: RegistryEntry): boolean => entry.id === 'infolist.entry.key-value')).toMatchObject({ selectors: ['.fi-in-key-value th', '.fi-in-key-value td'], controls: [{ id: 'color', valueType: 'color' }] })
    expect(registry.entries.find((entry: RegistryEntry): boolean => entry.id === 'infolist.entry.repeatable')).toMatchObject({ selectors: ['.fi-in-repeatable .fi-in-text', '.fi-in-table-repeatable .fi-in-text'], controls: [{ id: 'color', valueType: 'color' }] })
    expect(registry.entries.find((entry: RegistryEntry): boolean => entry.id === 'navigation.login')).toMatchObject({ selectors: ['.fi-simple-header-heading', '.fi-simple-header-subheading'], controls: [{ id: 'color', valueType: 'color' }] })
    expect(registry.entries.find((entry: RegistryEntry): boolean => entry.id === 'navigation.profile-menu')).toMatchObject({ selectors: ['.fi-user-menu-trigger-text', '.fi-user-menu .fi-dropdown-list-item-label'], controls: [{ id: 'color', valueType: 'color' }] })
    expect(registry.entries.find((entry: RegistryEntry): boolean => entry.id === 'navigation.tenant-switcher')).toMatchObject({ selectors: ['.fi-tenant-menu-trigger-text', '.fi-tenant-menu .fi-dropdown-list-item-label'], controls: [] })
  })

  it('keeps source-audited rendered text outside the registry in the completeness ledger', (): void => {
    expect(new Set(nonRegistryTextTargetIds).size).toBe(nonRegistryTextTargetIds.length)
    expect(nonRegistryTextTargetIds.some((id: string): boolean => registryCoverageTargetIds.includes(id))).toBe(false)
  })
})
