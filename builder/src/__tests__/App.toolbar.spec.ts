import { describe, it, expect } from 'vitest'
import { createPinia } from 'pinia'

import { mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import EditorToolbar from '../components/EditorToolbar.vue'

describe('App toolbar', (): void => {
  it('keeps the editor toolbar public hooks and forwards export and recovery actions', async (): Promise<void> => {
    const wrapper: VueWrapper = mount(EditorToolbar, {
      global: { plugins: [createPinia()] },
      props: {
        primaryColor: '#6366f1',
        canUndo: false,
        canRedo: true,
        inspectorEnabled: true,
        inspectorStatus: 'Product name input',
        exportStatus: 'Vanilla CSS copied to clipboard.',
        runtimeLoading: true,
        legacyRecoveryAvailable: true,
        legacyRecoveryError: 'Archive needs review',
        activeMode: 'light',
      },
    })

    const actionNames: string[] = [
      'Save theme', 'Open export handoff', 'Export theme JSON', 'Copy vanilla CSS', 'Download vanilla CSS',
      'Export PanelProvider icon config', 'Export panel branding JSON', 'Copy PanelProvider branding config',
      'Export PanelProvider branding config', 'Copy chart PHP config', 'Download chart PHP config',
      'Copy chart trait', 'Download chart trait', 'Copy chart mode-sync script', 'Download chart mode-sync script',
      'Copy chart installation guidance', 'Download chart installation guidance', 'Undo', 'Redo', 'Inspector',
      'Restore legacy customization', 'Download archived legacy JSON',
    ]
    for (const name of actionNames) {
      expect(wrapper.get(`[aria-label="${name}"]`)).toBeTruthy()
    }
    expect(wrapper.get('[data-editor-header-controls]')).toBeTruthy()
    expect(wrapper.findAll('[data-toolbar-menu]')).toHaveLength(2)
    expect(wrapper.get('[data-export-status]').text()).toBe('Vanilla CSS copied to clipboard.')
    expect(wrapper.get('[data-inspector-status]').text()).toBe('Product name input')
    expect(wrapper.get('[data-preview-loading]').text()).toBe('Refreshing runtime preview…')
    expect(wrapper.get('[role="alert"].legacy-recovery').text()).toContain('Archive needs review')
    expect((wrapper.get('[aria-label="Undo"]').element as HTMLButtonElement).disabled).toBe(true)
    expect(wrapper.get('[aria-label="Inspector"]').attributes('aria-pressed')).toBe('true')

    const actionButtons: Record<string, string> = {
        save: 'Save theme',
        exportCanonicalJson: 'Export theme JSON',
        copyVanillaThemeCss: 'Copy vanilla CSS',
        exportVanillaThemeCss: 'Download vanilla CSS',
        exportIconPhp: 'Export PanelProvider icon config',
        exportBrandingJson: 'Export panel branding JSON',
         exportBrandingPhp: 'Export PanelProvider branding config',
         copyBrandingPhp: 'Copy PanelProvider branding config',
        copyChartConfig: 'Copy chart PHP config',
        exportChartConfig: 'Download chart PHP config',
        copyChartTrait: 'Copy chart trait',
        exportChartTrait: 'Download chart trait',
        copyChartModeSync: 'Copy chart mode-sync script',
        exportChartModeSync: 'Download chart mode-sync script',
        copyChartGuidance: 'Copy chart installation guidance',
        exportChartGuidance: 'Download chart installation guidance',
        undo: 'Undo',
        redo: 'Redo',
        toggleInspector: 'Inspector',
        restoreLegacyRecovery: 'Restore legacy customization',
        downloadLegacyRecovery: 'Download archived legacy JSON',
      } as const
    await wrapper.setProps({ canUndo: true, legacyRecoveryError: undefined })
    for (const [action, accessibleName] of Object.entries(actionButtons)) {
      await wrapper.get(`[aria-label="${accessibleName}"]`).trigger('click')
      expect(wrapper.emitted(action)).toHaveLength(1)
    }

    wrapper.unmount()
  })

  it('simplifies the toolbar hierarchy and groups export actions', (): void => {
    const wrapper: VueWrapper = mount(EditorToolbar, {
      global: { plugins: [createPinia()] },
      props: {
        primaryColor: '#6366f1',
        canUndo: true,
        canRedo: true,
        inspectorEnabled: false,
        inspectorStatus: 'Inspector disabled',
        exportStatus: '',
        runtimeLoading: false,
        legacyRecoveryAvailable: false,
        legacyRecoveryError: null,
        activeMode: 'light',
      },
    })

    expect(wrapper.findAll('.toolbar-primary-action')).toHaveLength(1)
    expect(wrapper.get('[data-inspector-status]').classes()).toContain('sr-only')
    expect(wrapper.findAll('.toolbar-menu__group-label').map((label: DOMWrapper<Element>): string => label.text())).toEqual([
      'Handoff',
      'Theme',
      'Icons',
      'Branding',
      'Charts',
    ])
    const trigger: ReturnType<VueWrapper['get']> = wrapper.get('[aria-label="Choose Primary color from Tailwind palette"]')
    expect(trigger.classes()).toContain('color-field__trigger--compact')
    expect(trigger.text()).toBe('')

    wrapper.unmount()
  })
})
