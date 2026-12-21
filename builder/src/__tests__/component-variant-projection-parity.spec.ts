import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { createThemeRegistry } from '@/registry/theme-registry'
import type { RegistryEntry } from '@/models/theme-registry.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import variantCatalog from '@/registry/filament-component-variants.json'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { renderSemanticOverrides } from '@/utils/vanilla-css-export-semantic-overrides'
import { validateThemeOverride } from '@/utils/theme-override-validation'
import { parseThemeRelayIntent } from '@/utils/theme-relay-intent'
import { resolveInspectorTarget } from '@/utils/inspector-protocol'
import type { ThemeOverride } from '@/models/theme.model'

describe('shared component variant projection catalog', (): void => {
  it('rejects declared but unprojectable combinations across writes, discovery reads, Inspector and export', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const override: ThemeOverride = { targetId: 'notification.item', componentId: 'notification', variantId: 'success', stateId: 'persistent', scope: 'state', controlId: 'color', value: '#123456' }
    const { value: _value, ...target }: ThemeOverride = override
    expect(validateThemeOverride(override, registry).valid).toBe(false)
    expect(parseThemeRelayIntent(JSON.stringify({ kind: 'theme-intent', schemaVersion: 1, action: 'read', target: { kind: 'semantic', ...target } }), registry)).toBeNull()
    expect(resolveInspectorTarget(registry, { candidateSelectors: ['.fi-no-notification'], classNames: [], variantId: 'success', stateId: 'persistent' }).status).toBe('no-match')
    const errors: string[] = []
    expect(renderSemanticOverrides({ ...createDefaultCurrentThemeState(), overrides: [override] }, errors)).not.toContain('#123456')
    expect(errors.length).toBeGreaterThan(0)
  })
  it('projects every exposed variant/state without a second selector table', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    for (const target of variantCatalog.targets) {
      expect(existsSync(resolve(process.cwd(), '..', target.source)), target.id).toBe(true)
      const entry: RegistryEntry | undefined = registry.entries.find((candidate: RegistryEntry): boolean => candidate.id === target.id)
      if (!entry) throw new Error(`Unknown variant catalog owner: ${target.id}`)
      const expectedVariants: Record<string, string> = Object.fromEntries(Object.entries(target.variantSelectors).filter((pair: [string, string | undefined]): pair is [string, string] => typeof pair[1] === 'string'))
      expect(entry.variantSelectors).toEqual(expectedVariants)
      for (const [variantId, selector] of Object.entries(expectedVariants)) {
        for (const control of entry.controls) {
          const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
          theme.overrides = [{ targetId: entry.id, controlId: control.id, scope: 'variant', componentId: entry.family, variantId, value: '#123456' }]
          const errors: string[] = []
          expect(renderSemanticOverrides(theme, errors)).toContain(`${selector} { ${control.id === 'background' ? 'background-color' : 'color'}: #123456`)
          expect(errors).toEqual([])
          for (const [stateId, suffix] of Object.entries(entry.stateSelectors ?? {})) {
            theme.overrides = [{ ...theme.overrides[0]!, scope: 'state', stateId }]
            expect(renderSemanticOverrides(theme, errors)).toContain(`${selector}${suffix} {`)
            expect(errors).toEqual([])
          }
        }
      }
    }
  })
})
