import type { FoundationValidationResult } from '@/models/foundations.model'
import type { FilamentRegistry } from '@/models/theme-registry.model'
import { checkKeys, invalid, isRecord, isHexColor } from '@/utils/foundation-validation-shared.util'
import { validateFoundationRecord } from '@/utils/foundation-record-validation.util'
import { validateIconConfiguration } from '@/registry/icon-registry'
import { validatePanelBrandingSettings } from '@/utils/panel-branding-validation'
import { validateRawOverrides } from '@/utils/raw-override-validation'
import { overrideIdentity, validateOverride } from '@/utils/foundation-override-validation.util'
import { validatePaddingState } from '@/utils/padding-validation'
import { createThemeRegistry } from '@/registry/theme-registry'
import { validateUserTokens, hasUnknownUserReference } from '@/utils/user-token-validation'
import { validateModeLinks } from '@/utils/theme-mode-link-validation'
import { validateBorderEdges } from '@/utils/border-edge-validation'
import { validateUniqueElementIdAssignments } from '@/utils/unique-element-id-validation'
import { validateThemeLocks } from '@/utils/theme-lock-validation'
import { validateChartThemeState } from '@/utils/chart-theme-validation'
import type { CustomCssValidationResult } from '@/models/custom-css-validation-result.model'
import { validateCustomCss } from '@/utils/custom-css-validation'

export function validateFoundationState(value: unknown, registry?: FilamentRegistry): FoundationValidationResult {
  if (!isRecord(value)) return invalid('invalid-value', 'state', 'Foundation state must be an object')
  return 'foundations' in value ? validateVersionedState(value, registry) : validateFoundationRecord(value, '')
}

function validateVersionedState(value: Record<string, unknown>, registry?: FilamentRegistry): FoundationValidationResult {
  const topLevel: FoundationValidationResult | undefined = checkKeys(value, ['schemaVersion', 'colors', 'foundations', 'overrides', 'rawOverrides', 'customCss', 'icons', 'branding', 'padding', 'modeLinks', 'borderEdges', 'uniqueElementIds', 'locks', 'charts'], ['schemaVersion', 'colors', 'foundations', 'overrides', 'customCss'], '')
  if (topLevel) return topLevel
     if (![3, 4, 5, 6, 7, 8, 9, 10, 11].includes(value.schemaVersion as number)) return invalid('invalid-value', 'schemaVersion', 'Unsupported foundation schema version')
      if ([5, 6, 7, 8, 9, 10, 11].includes(value.schemaVersion as number) && !('padding' in value)) return invalid('invalid-value', 'padding', 'Padding is required in schema version 5 or later')
      if (![5, 6, 7, 8, 9, 10, 11].includes(value.schemaVersion as number) && 'padding' in value) return invalid('invalid-value', 'padding', 'Padding is unsupported before schema version 5')
      if ([4, 5, 6, 7, 8, 9, 10, 11].includes(value.schemaVersion as number)) {
    const rawResult = validateRawOverrides(value.rawOverrides)
    if (!rawResult.valid) return invalid('invalid-value', 'rawOverrides', rawResult.error)
  }
      if ([5, 6, 7, 8, 9, 10, 11].includes(value.schemaVersion as number)) {
    if (!Array.isArray(value.padding)) return invalid('invalid-value', 'padding', 'Padding must be an array')
    const padding = validatePaddingState(value.padding, registry ?? createThemeRegistry())
    if (!padding.valid) return invalid('invalid-value', padding.path, padding.message)
  }
  if (!isRecord(value.colors)) return invalid('invalid-value', 'colors', 'Colors must be an object')
  const colorKeys = checkKeys(value.colors, ['primary'], ['primary'], 'colors')
  if (colorKeys) return colorKeys
  if (!isHexColor(value.colors.primary)) return invalid('invalid-value', 'colors.primary', 'Primary color must be a six- or eight-digit hex color')
  if (!Array.isArray(value.overrides)) return invalid('invalid-value', 'overrides', 'Overrides must be an array')
  const identities = new Set<string>()
  for (const [index, valueOverride] of value.overrides.entries()) {
    const path = `overrides[${index}]`
    const result = validateOverride(valueOverride, path, registry)
    if (!result.valid) return result
    const identity = overrideIdentity(result.override)
    if (identities.has(identity)) return invalid('duplicate-override', path, 'Override identity is duplicated')
    identities.add(identity)
  }
  const customCss: CustomCssValidationResult = validateCustomCss(value.customCss)
  if (!customCss.valid) return invalid('invalid-value', 'customCss', customCss.error)
  const namedTokens = isRecord(value.foundations) ? value.foundations.userTokens : undefined
  const refs = (value.overrides as Array<{ value?: unknown; darkValue?: unknown }>).flatMap((override) => [override.value, override.darkValue])
  if (Array.isArray(value.rawOverrides)) for (const override of value.rawOverrides) refs.push(...Object.values(override.properties ?? {}), ...Object.values(override.darkProperties ?? {}))
     if (value.schemaVersion === 8 || value.schemaVersion === 9 || value.schemaVersion === 10 || value.schemaVersion === 11) {
    const borderResult = validateBorderEdges(value.borderEdges, registry ?? createThemeRegistry())
    if (!borderResult.valid) return invalid('invalid-value', 'borderEdges', borderResult.message)
  }
    if ((value.schemaVersion === 8 || value.schemaVersion === 9 || value.schemaVersion === 10 || value.schemaVersion === 11) && value.uniqueElementIds !== undefined) {
    const uniqueResult: ReturnType<typeof validateUniqueElementIdAssignments> = validateUniqueElementIdAssignments(value.uniqueElementIds)
    if (!uniqueResult.valid) return invalid('invalid-value', 'uniqueElementIds', uniqueResult.error)
    const assignedIds: Set<string> = new Set(uniqueResult.value.map((assignment) => `#${assignment.id}`))
     if (Array.isArray(value.rawOverrides) && value.rawOverrides.some((override) => {
       const match: RegExpExecArray | null = /^#([A-Za-z][A-Za-z0-9_-]{0,63})(?::(?:hover|focus))?$/.exec(override.selector)
       return match !== null && !assignedIds.has(`#${match[1]}`)
     })) return invalid('invalid-value', 'rawOverrides', 'Unique raw selectors require a matching element ID assignment')
  }
  if (hasUnknownUserReference(namedTokens as import('@/models/user-tokens.model').UserTokens | undefined, refs)) return invalid('invalid-value', 'overrides', 'Unknown named color reference')
  if (value.icons !== undefined) {
    const result = validateIconConfiguration(value.icons)
    if (!result.valid) return invalid('invalid-value', 'icons', result.error)
  }
  if (value.branding !== undefined) {
    const result: ReturnType<typeof validatePanelBrandingSettings> = validatePanelBrandingSettings(value.branding, typeof value.schemaVersion === 'number' && value.schemaVersion < 9)
    if (!result.valid) return invalid('invalid-value', `branding.${result.path}`, result.message)
  }
  const foundationResult = validateFoundationRecord(value.foundations, 'foundations')
  if (!foundationResult.valid) return foundationResult
  const foundations = isRecord(value.foundations) ? value.foundations : null
  if (foundations?.userTokens !== undefined) {
    const errors = validateUserTokens(foundations.userTokens as never)
    if (errors.length) return invalid('invalid-value', 'foundations.userTokens', errors[0]!)
  }
    if ((value.schemaVersion === 7 || value.schemaVersion === 8 || value.schemaVersion === 9 || value.schemaVersion === 10 || value.schemaVersion === 11) && foundations?.userTokens === undefined) return invalid('invalid-value', 'foundations.userTokens', `Schema ${value.schemaVersion} requires user tokens`)
    if ((value.schemaVersion === 7 || value.schemaVersion === 8 || value.schemaVersion === 9 || value.schemaVersion === 10 || value.schemaVersion === 11) && value.modeLinks === undefined) return invalid('invalid-value', 'modeLinks', `Schema ${value.schemaVersion} requires mode links`)
    if ((value.schemaVersion === 10 || value.schemaVersion === 11) && value.locks === undefined) return invalid('invalid-value', 'locks', `Schema ${value.schemaVersion} requires lock metadata`)
  if (value.schemaVersion === 11 && value.charts === undefined) return invalid('invalid-value', 'charts', 'Schema 11 requires chart renderer configuration')
  if (value.charts !== undefined) { const chartResult: ReturnType<typeof validateChartThemeState> = validateChartThemeState(value.charts); if (!chartResult.valid) return invalid('invalid-value', 'charts', chartResult.error) }
   if (value.locks !== undefined) { const lockError: string | null = validateThemeLocks(value.locks, value as unknown as import('@/models/theme.model').ThemeStateCurrent, registry ?? createThemeRegistry()); if (lockError) return invalid('invalid-value', 'locks', lockError) }
  const linkError = value.modeLinks === undefined ? null : validateModeLinks(value.modeLinks, foundations?.userTokens as never, value as unknown as import('@/models/theme.model').ThemeStateCurrent)
  if (linkError) return invalid('invalid-value', 'modeLinks', linkError)
  return foundationResult
}
