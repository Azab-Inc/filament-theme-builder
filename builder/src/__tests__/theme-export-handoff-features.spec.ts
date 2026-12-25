import { describe, expect, it } from 'vitest'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { markExplicitPath } from '@/utils/foundation-provenance'
import { detectThemeExportHandoffFeatures } from '@/utils/theme-export-handoff-features'
import type { ThemeExportHandoffFeatures } from '@/models/theme-export-handoff-features.model'
import type { ThemeStateCurrent } from '@/models/theme.model'

describe('theme export handoff feature detection', (): void => {
  it('reports no configured runtime or font features for a default draft', (): void => {
    expect(detectThemeExportHandoffFeatures(createDefaultCurrentThemeState())).toEqual({
      customCss: false,
      branding: false,
      icons: false,
      charts: false,
      curatedFonts: [],
      customFonts: [],
    })
  })

  it('detects custom CSS only when it contains non-whitespace content', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.customCss = ' \n\t '
    expect(detectThemeExportHandoffFeatures(theme).customCss).toBe(false)
    theme.customCss = '.fi-btn { color: #123456; }'
    expect(detectThemeExportHandoffFeatures(theme).customCss).toBe(true)
  })

  it('detects explicit branding and non-default icon configuration', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.branding = { ...theme.branding, appName: 'Acme Admin', explicitSettings: ['appName'] }
    expect(detectThemeExportHandoffFeatures(theme).branding).toBe(true)

    const defaultIcons: ThemeStateCurrent = createDefaultCurrentThemeState()
    expect(detectThemeExportHandoffFeatures(defaultIcons).icons).toBe(false)
    defaultIcons.icons = { pack: 'solid', overrides: {} }
    expect(detectThemeExportHandoffFeatures(defaultIcons).icons).toBe(true)
    const overrideIcons: ThemeStateCurrent = createDefaultCurrentThemeState()
    overrideIcons.icons = { pack: 'default', overrides: { products: 'heroicon-o-cube' } }
    expect(detectThemeExportHandoffFeatures(overrideIcons).icons).toBe(true)
  })

  it('detects configured charts only when chart state has entries', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    expect(detectThemeExportHandoffFeatures(theme).charts).toBe(false)
    theme.charts = { 'revenue-orders': { type: 'line', series: { '0': { light: { background: '#112233' } } } } }
    expect(detectThemeExportHandoffFeatures(theme).charts).toBe(true)
  })

  it('collects explicit curated and custom foundation fonts without duplicates', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.foundations.typography = {
      body: { kind: 'curated', name: 'Inter', family: 'Inter', provider: 'google-fonts' },
      heading: { kind: 'custom', name: 'Editorial Sans', family: 'Editorial Sans' },
      mono: { kind: 'curated', name: 'Inter', family: 'Inter', provider: 'google-fonts' },
    }
    markExplicitPath(theme.foundations, 'typography.body')
    markExplicitPath(theme.foundations, 'typography.heading')
    markExplicitPath(theme.foundations, 'typography.mono')
    const features: ThemeExportHandoffFeatures = detectThemeExportHandoffFeatures(theme)
    expect(features.curatedFonts).toEqual(['Inter'])
    expect(features.customFonts).toEqual(['Editorial Sans'])
  })

  it('ignores non-explicit typography values and system fonts', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.foundations.typography = {
      body: { kind: 'curated', name: 'Roboto', family: 'Roboto', provider: 'google-fonts' },
      heading: { kind: 'custom', name: 'Unused Sans', family: 'Unused Sans' },
      mono: { kind: 'system', name: 'System Mono', family: 'ui-monospace' },
    }
    expect(detectThemeExportHandoffFeatures(theme)).toMatchObject({ curatedFonts: [], customFonts: [] })
  })

  it('includes explicit branding typography in the configured font lists', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.branding = {
      ...theme.branding,
      brandTypography: { kind: 'custom', name: 'Brand Sans', family: 'Brand Sans' },
      explicitSettings: ['brandTypography'],
    }
    const features: ThemeExportHandoffFeatures = detectThemeExportHandoffFeatures(theme)
    expect(features.customFonts).toEqual(['Brand Sans'])
    theme.branding = {
      ...theme.branding,
      brandTypography: { kind: 'curated', name: 'Inter', family: 'Inter', provider: 'google-fonts' },
    }
    expect(detectThemeExportHandoffFeatures(theme).curatedFonts).toEqual(['Inter'])
  })
})
