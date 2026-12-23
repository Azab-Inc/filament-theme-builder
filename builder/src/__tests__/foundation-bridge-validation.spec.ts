import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { PALETTE_NAMES, PALETTE_SHADES, type FoundationState } from '@/models/foundations.model'
import { createDefaultFoundationState } from '@/utils/foundation-defaults'

describe('foundation preview bridge validation', (): void => {
  it('keeps the bridge explicit-path allowlist in parity with the TypeScript validator', (): void => {
    const bridge: string = readFileSync(resolve(process.cwd(), '../demo/resources/views/filament/preview-bridge.blade.php'), 'utf8')
    const bridgeAllowlist: string | undefined = bridge.match(/const isSafeExplicitPath = \(path\) => (\/.*\/\.test\(path\));/)?.[1]
    expect(bridgeAllowlist).toBeDefined()
    const isBridgePathAllowed = new Function('path', `return ${bridgeAllowlist}`) as (path: string) => boolean
    const state: FoundationState = createDefaultFoundationState()
    const allowedPaths: string[] = [
      ...PALETTE_NAMES.flatMap((name) => [`palettes.${name}.base`, ...PALETTE_SHADES.map((shade) => `palettes.${name}.overrides.${shade}`)]),
      ...['surfaces.page', 'surfaces.sidebar', 'surfaces.topbar', 'surfaces.card', 'surfaces.elevated', 'surfaces.input', 'borders.default', 'borders.strong', 'text.primary', 'text.muted', 'text.disabled'].flatMap((path) => [`${path}.light`, `${path}.dark`]),
      ...['body', 'heading', 'mono'].map((name) => `typography.${name}`),
      ...Object.keys(state.spacing).map((key) => `spacing.${key}`),
      'density', 'radius', 'borderWidth', 'shadow',
    ]
    const paths: string[] = [...allowedPaths, 'palettes.primary.overrides.49', 'spacing.9', 'untrusted.path']

    for (const path of paths) {
      expect(isBridgePathAllowed(path), `bridge allowlist for ${path}`).toBe(allowedPaths.includes(path))
    }
  })

  it('accepts the current schema version emitted by the builder', (): void => {
    const bridge: string = readFileSync(resolve(process.cwd(), '../demo/resources/views/filament/preview-bridge.blade.php'), 'utf8')
    expect(bridge).toMatch(/\[5, 6, 7, 8, 9, 10, 11\]\.includes\(message\.theme\.schemaVersion\)/)
    expect(bridge).toContain("'uniqueElementIds', 'locks', 'charts'")
  })

  it('keeps preview branding provenance in parity with the accepted branding contract', (): void => {
    const bridge: string = readFileSync(resolve(process.cwd(), '../demo/resources/views/filament/preview-bridge.blade.php'), 'utf8')
    const explicitSettingsAllowlist: string | undefined = bridge.match(/branding\.explicitSettings\.every\(\(setting\) => (\[[^\]]+\]\.includes\(setting\))\)/)?.[1]
    expect(explicitSettingsAllowlist).toBeDefined()
    const isBridgeSettingAllowed: (setting: string) => boolean = new Function('setting', `return ${explicitSettingsAllowlist}`) as (setting: string) => boolean
    const supportedSettings: string[] = ['appName', 'lightLogo', 'darkLogo', 'favicon', 'logoHeight', 'brandTypography', 'contentWidth', 'sidebar', 'topNavigation', 'topbar']

    for (const setting of supportedSettings) expect(isBridgeSettingAllowed(setting), `bridge branding provenance for ${setting}`).toBe(true)
    expect(isBridgeSettingAllowed('explicitSettings')).toBe(false)
    expect(isBridgeSettingAllowed('unknown')).toBe(false)
  })
})
