import type { FilamentRegistry } from '@/models/theme-registry.model'
import type { MigrationFailure, MigrationResult, ImportVersion } from '@/models/theme-import.model'
import type { ThemeState, ThemeStateV1, ThemeStateV2, ThemeStateV3, ThemeStateV4, ThemeStateV5, ThemeStateV6, ThemeStateV7, ThemeStateV8, ThemeStateV9, ThemeStateV10, ThemeStateV11 } from '@/models/theme.model'
import { createDefaultThemeState } from '@/utils/foundation-defaults'
import { validateFoundationState } from '@/utils/foundation-validation'
import { validateThemeState } from '@/utils/theme-validation'
import { rebuildPalette } from '@/utils/theme-store-palettes'
import { normalizeModeLinkIdentities } from '@/utils/normalize-mode-links'
import { migrateThemeToV8 } from '@/utils/theme-schema-v8'
import { migrateThemeToV9 } from '@/utils/theme-schema-v9'

export function migrateVersionedTheme(value: ThemeState, registry?: FilamentRegistry): MigrationResult {
  try {
    const sourceVersion = value.schemaVersion as ImportVersion
    let current: ThemeState = structuredClone(value)
    const initial = validateEdge(current, registry)
    if (!initial.ok) return initial
    const migrationPath = [sourceVersion]
    const decisions: string[] = []
    if (current.schemaVersion === 1) { current = toV2(current); const edge = validateEdge(current, registry); if (!edge.ok) return edge; migrationPath.push(2); decisions.push('Created empty overrides collection') }
    if (current.schemaVersion === 2) { current = toV3(current); const edge = validateEdge(current, registry); if (!edge.ok) return edge; migrationPath.push(3); decisions.push('Applied foundation defaults and preserved legacy overrides') }
    if (current.schemaVersion === 3) { current = toV4(current); const edge = validateEdge(current, registry); if (!edge.ok) return edge; migrationPath.push(4); decisions.push('Created empty raw override collection') }
     if (current.schemaVersion === 4) { current = toV5(current); const edge = validateEdge(current, registry); if (!edge.ok) return edge; migrationPath.push(5); decisions.push('Created empty sparse padding collection') }
     if (current.schemaVersion === 5) { current = toV6(current); const edge = validateEdge(current, registry); if (!edge.ok) return edge; migrationPath.push(6); decisions.push('Added per-mode light/dark overlays') }
      if (current.schemaVersion === 6) { current = toV7(current); const edge = validateEdge(current, registry); if (!edge.ok) return edge; migrationPath.push(7); decisions.push('Added validated user color tokens and mode links') }
       if (current.schemaVersion === 7) { current = migrateThemeToV8(current); const edge = validateEdge(current, registry); if (!edge.ok) return edge; migrationPath.push(8); decisions.push('Added sparse border edge overrides') }
         if (current.schemaVersion === 8) {
          const { modeLinks: storedModeLinks, borderEdges: storedBorderEdges, uniqueElementIds: storedUniqueElementIds, ...canonicalOrder } = current as ThemeStateV8
           current = { ...canonicalOrder, modeLinks: normalizeModeLinkIdentities(storedModeLinks), borderEdges: storedBorderEdges ?? [], uniqueElementIds: storedUniqueElementIds ?? [] }
           const edge: ReturnType<typeof validateEdge> = validateEdge(current, registry); if (!edge.ok) return edge
           current = migrateThemeToV9(current as ThemeStateV8); const migratedEdge: ReturnType<typeof validateEdge> = validateEdge(current, registry); if (!migratedEdge.ok) return migratedEdge; migrationPath.push(9); decisions.push('Added inherited top-navigation setting from legacy sidebar mode')
          }
         if (current.schemaVersion === 9) {
           current = { ...current, schemaVersion: 10, locks: { version: 1, entries: [] } }
           const edge: ReturnType<typeof validateEdge> = validateEdge(current, registry); if (!edge.ok) return edge
           migrationPath.push(10); decisions.push('Added empty lock metadata; legacy theme values remain unlocked')
         }
          if (current.schemaVersion === 10 && current.branding && !Object.prototype.hasOwnProperty.call(current.branding, 'topbar')) {
            current = { ...current, branding: { ...current.branding, topbar: null } }
          }
          if (current.schemaVersion === 10) {
            const previousCharts: unknown = (current as unknown as { charts?: unknown }).charts ?? {}
            current = { ...current, schemaVersion: 11, charts: previousCharts as import('@/models/chart-theme.model').ChartThemeState }
            const edge: ReturnType<typeof validateEdge> = validateEdge(current, registry); if (!edge.ok) return edge
            migrationPath.push(11); decisions.push('Added empty chart renderer configuration')
          }
         return { ok: true, state: structuredClone({ ...(current as ThemeStateV11), charts: structuredClone((current as ThemeStateV11).charts ?? {}), modeLinks: normalizeModeLinkIdentities((current as ThemeStateV11).modeLinks ?? {}), uniqueElementIds: (current as ThemeStateV11).uniqueElementIds ?? [] }), sourceVersion, migrationPath, decisions }
  } catch (error) {
    return { ok: false, category: 'migration_failed', message: error instanceof Error ? error.message : 'Theme migration failed' }
  }
}

export function recoverVersionedTheme(value: ThemeStateV3 | ThemeStateV4 | ThemeStateV5 | ThemeStateV6 | ThemeStateV7 | ThemeStateV8 | ThemeStateV9 | ThemeStateV10 | ThemeStateV11): import('@/models/theme.model').ThemeStateCurrent {
  if (value.schemaVersion === 11) return { ...structuredClone(value), charts: structuredClone(value.charts ?? {}), modeLinks: normalizeModeLinkIdentities(value.modeLinks ?? {}), uniqueElementIds: value.uniqueElementIds ?? [] }
  if (value.schemaVersion === 10) return { ...structuredClone(value), schemaVersion: 11, charts: {}, modeLinks: normalizeModeLinkIdentities(value.modeLinks ?? {}), uniqueElementIds: value.uniqueElementIds ?? [] }
  const result = migrateVersionedTheme(value)
  return result.ok ? result.state : { ...migrateThemeToV9({ ...migrateThemeToV8(toV7(value.schemaVersion === 3 ? toV6(toV5(toV4(value))) : value as ThemeStateV6)), uniqueElementIds: [] }), schemaVersion: 11, charts: {}, locks: { version: 1, entries: [] } }
}

function validateEdge(value: ThemeState, registry?: FilamentRegistry): MigrationFailure | { ok: true } {
  if (!registry) return { ok: true }
  if (value.schemaVersion === 1 || value.schemaVersion === 2) {
    const allowed = value.schemaVersion === 1 ? ['schemaVersion', 'colors'] : ['schemaVersion', 'colors', 'overrides']
    if (Object.keys(value).some((key) => !allowed.includes(key))) return { ok: false, category: 'invalid_theme_state', message: 'Legacy theme contains unknown fields' }
    const result = validateThemeState(value, registry)
    if (!result.valid) return { ok: false, category: 'invalid_theme_state', message: result.invalidOverrides[0]?.error ?? 'Invalid theme state' }
    return { ok: true }
  }
  const result = validateFoundationState(value, registry)
  if (!result.valid) return { ok: false, category: result.path === 'customCss' ? 'invalid_custom_css' : 'invalid_theme_state', message: result.message }
  return { ok: true }
}

function toV2(value: ThemeStateV1): ThemeStateV2 {
  return { schemaVersion: 2, colors: structuredClone(value.colors), overrides: [] }
}

function toV3(value: ThemeStateV2): ThemeStateV3 {
  const defaults = createDefaultThemeState()
  defaults.foundations.palettes.primary.base = value.colors.primary
  rebuildPalette(defaults.foundations.palettes.primary)
  const { rawOverrides: _rawOverrides, ...foundationState } = defaults
  return { ...foundationState, schemaVersion: 3, colors: structuredClone(value.colors), overrides: structuredClone(value.overrides) }
}

function toV4(value: ThemeStateV3): ThemeStateV4 {
  return { ...structuredClone(value), schemaVersion: 4, rawOverrides: [] }
}

function toV5(value: ThemeStateV4): ThemeStateV5 {
  return { ...structuredClone(value), schemaVersion: 5, padding: [] }
}

function toV6(value: ThemeStateV5): ThemeStateV6 {
  return { ...structuredClone(value), schemaVersion: 6 }
}

function toV7(value: ThemeStateV6): ThemeStateV7 {
  return { ...structuredClone(value), schemaVersion: 7, foundations: { ...structuredClone(value.foundations), userTokens: value.foundations.userTokens ?? { palettes: {}, colors: {} } }, modeLinks: value.modeLinks ?? {} }
}
