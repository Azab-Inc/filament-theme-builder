import { ref, type Ref } from 'vue'
import type { FilamentRegistry } from '@/models/theme-registry.model'
import type { ModeLinkTarget } from '@/models/mode-link-target.model'
import type { ThemeRelayIntent } from '@/models/theme-relay-intent.model'
import type { ThemeStateCurrent, ThemeValue, ThemeScope } from '@/models/theme.model'
import { PALETTE_SHADES } from '@/models/foundations.model'
import type { ThemeStoreContext } from '@/models/theme-store.model'
import { useThemeFoundationActions } from '@/composables/use-theme-foundation-actions'
import { useThemePaletteActions } from '@/composables/use-theme-palette-actions'
import { useThemeRawActions } from '@/composables/use-theme-raw-actions'
import { useThemeOverrideActions } from '@/composables/use-theme-override-actions'
import { useThemeUserTokens } from '@/composables/use-theme-user-tokens'
import { useThemeModeLinkActions } from '@/composables/use-theme-mode-link-actions'
import { useThemeBorderActions } from '@/composables/use-theme-border-actions'
import { useThemePaddingActions } from '@/composables/use-theme-padding-actions'
import { resetPanelBrandingSetting, updatePanelBrandingSetting } from '@/utils/panel-branding-validation'
import { validModeLinkTarget } from '@/utils/mode-link-target-validation'
import { modeLinkTargetIdentity } from '@/models/mode-link-target.model'
import { validateRawSelector } from '@/utils/raw-override-validation'
import { validatePaddingMutation } from '@/utils/padding-validation'
import { cloneTheme } from '@/utils/theme-store-helpers'
import { resetModeLinkTarget } from '@/utils/reset-mode-link-target'
import { ensureChanged, isContrastTarget, isCoverageTarget, isDensityTarget, isModeTarget, isPaletteShade, isPanelBrandingTarget, isSharedFoundationPath, isTokenMutationTarget, isTokenTarget, supportedTargetForAction, validDensityRelayIntent } from '@/utils/theme-relay-intent-validation'
import { createThemeLockSync } from '@/utils/theme-locks'
 import { materializeThemeLock, resolveThemeLockSnapshot } from '@/utils/theme-lock-adapters'
import type { ThemeLockValue } from '@/models/theme-lock-value.model'
import { buildThemeLockInventory } from '@/utils/theme-lock-inventory'
import { applyDensityRelayIntent } from '@/utils/theme-relay-density'
import { modeTargetLockIdentity } from '@/utils/mode-target-lock-identity'
import { validSemanticLockValue } from '@/utils/theme-semantic-lock-validation'
import { applyChartRelayIntent, isChartRelayTarget, validChartRelayIntent } from '@/utils/theme-relay-chart-intent'

const actions: readonly ThemeRelayIntent['action'][] = ['set', 'reset', 'read', 'link', 'unlink', 'create-color', 'create-palette', 'update', 'remove', 'lock', 'unlock', 'apply-values']

export function parseThemeRelayIntent(value: string, registry?: FilamentRegistry): ThemeRelayIntent | null {
  try {
    const parsed: unknown = JSON.parse(value)
    if (!isRecord(parsed) || parsed.schemaVersion !== 1 || parsed.kind !== 'theme-intent' || !isRecord(parsed.target) || !actions.includes(parsed.action as never)) return null
     const target: ThemeRelayIntent['target'] = parsed.target as ThemeRelayIntent['target']
    if (isPanelBrandingTarget(target)) {
      if (!['set', 'reset', 'read'].includes(parsed.action as string) || (parsed.action === 'set' ? typeof parsed.value !== 'boolean' : parsed.value !== undefined)) return null
    } else if (isDensityTarget(target)) {
      if (!validDensityRelayIntent(parsed.action as ThemeRelayIntent['action'], target, parsed.value)) return null
    } else if (target.kind === 'padding') {
      if (!registry || !validPaddingRelayTarget(target, registry)) return null
      if (parsed.action !== 'read' && !validatePaddingMutation({ operation: parsed.action, context: target.context, ...(target.edges ? { edges: target.edges } : {}), ...(target.resetEdges ? { resetEdges: target.resetEdges } : {}) }, { padding: [] }, registry).valid) return null
    } else if (target.kind === 'contrast') {
      if (!isContrastTarget(target) || parsed.action !== 'read' || 'value' in parsed) return null
    } else if (target.kind === 'coverage') {
      if (!isCoverageTarget(target) || parsed.action !== 'read' || 'value' in parsed || parsed.mode !== undefined) return null
    } else if (target.kind === 'lock') {
      if (!['lock', 'unlock'].includes(parsed.action as string) || !/^.+:.+$/.test(target.identity)) return null
    } else if (target.kind === 'values') {
       if (parsed.action !== 'apply-values' || !Array.isArray(target.changes) || target.changes.length < 1 || target.changes.length > 256 || target.changes.some((change: unknown): boolean => !isRecord(change) || Object.keys(change).sort().join('|') !== 'identity|value' || typeof change.identity !== 'string' || !/^(?:foundation|theme)\.[A-Za-z0-9_.%~-]+:(?:light|dark|shared)$/.test(change.identity) || !isLockValue(change.value)) || new Set(target.changes.map((change: { identity: string }): string => change.identity)).size !== target.changes.length) return null
    } else if (target.kind === 'chart') {
      if (!isChartRelayTarget(target) || !validChartRelayIntent({ action: parsed.action, target, ...(parsed.mode !== undefined ? { mode: parsed.mode } : {}), ...(parsed.value !== undefined ? { value: parsed.value } : {}) })) return null
    } else if (!isTokenTarget(target) && !isPanelBrandingTarget(target) && registry && !validModeLinkTarget(target as ModeLinkTarget, registry)) return null
    if (!isTokenTarget(target) && target.kind === 'raw' && !validateRawSelector(target.selector).valid) return null
    if (!supportedTargetForAction(parsed.action as ThemeRelayIntent['action'], target)) return null
     if (parsed.mode !== undefined && parsed.mode !== 'light' && parsed.mode !== 'dark') return null
     if (target.kind === 'foundation' && isSharedFoundationPath(target.path) && parsed.mode !== undefined) return null
     if ('value' in parsed && !isValue(parsed.value) && !(target.kind === 'foundation' && target.path.startsWith('typography.') && isLockValue(parsed.value))) return null
    return { schemaVersion: 1, kind: 'theme-intent', action: parsed.action as ThemeRelayIntent['action'], target, ...(parsed.mode ? { mode: parsed.mode } : {}), ...(parsed.value !== undefined ? { value: parsed.value as ThemeValue } : {}) }
  } catch { return null }
}

export function applyThemeRelayIntent(previous: ThemeStateCurrent, intent: ThemeRelayIntent, registry: FilamentRegistry): ThemeStateCurrent {
  if (!supportedTargetForAction(intent.action, intent.target)) throw new Error('invalid_intent')
  if (intent.target.kind === 'chart') return applyChartRelayIntent(previous, intent)
  if (intent.target.kind === 'contrast' || intent.target.kind === 'coverage') return cloneTheme(previous)
  if (isDensityTarget(intent.target)) return applyDensityRelayIntent(previous, intent, registry)
  const theme: Ref<ThemeStateCurrent> = ref<ThemeStateCurrent>(cloneTheme(previous))
  const context: ThemeStoreContext = { theme, registry, commit: (candidate: ThemeStateCurrent): void => { theme.value = candidate } }
  const foundation: ReturnType<typeof useThemeFoundationActions> = useThemeFoundationActions(context); const palette: ReturnType<typeof useThemePaletteActions> = useThemePaletteActions(context)
  const raw: ReturnType<typeof useThemeRawActions> = useThemeRawActions(context); const override: ReturnType<typeof useThemeOverrideActions> = useThemeOverrideActions(context)
  const tokens: ReturnType<typeof useThemeUserTokens> = useThemeUserTokens(context); const links: ReturnType<typeof useThemeModeLinkActions> = useThemeModeLinkActions(context); const borders: ReturnType<typeof useThemeBorderActions> = useThemeBorderActions(context); const padding: ReturnType<typeof useThemePaddingActions> = useThemePaddingActions(context)
  const mode: 'light' | 'dark' = intent.mode ?? 'light'; const target: ThemeRelayIntent['target'] = intent.target
  if (intent.action === 'lock' || intent.action === 'unlock') {
    if (target.kind !== 'lock') throw new Error('invalid_lock_intent')
    const candidate: ThemeStateCurrent = cloneTheme(theme.value)
    if (intent.action === 'lock') {
      if (candidate.locks.entries.some((entry: ThemeStateCurrent['locks']['entries'][number]): boolean => entry.identity === target.identity)) throw new Error('locked')
      const record: ReturnType<typeof createThemeLockSync> = createThemeLockSync(candidate, target.identity, registry)
      if (!record) throw new Error('unresolved')
      candidate.locks.entries = [...candidate.locks.entries, record]
    } else {
      if (!candidate.locks.entries.some((entry: ThemeStateCurrent['locks']['entries'][number]): boolean => entry.identity === target.identity)) throw new Error('invalid_operation')
      candidate.locks.entries = candidate.locks.entries.filter((entry: ThemeStateCurrent['locks']['entries'][number]): boolean => entry.identity !== target.identity)
    }
    return candidate
  }
  if (intent.action === 'apply-values') {
    if (target.kind !== 'values') throw new Error('invalid_values_intent')
    const candidate: ThemeStateCurrent = cloneTheme(theme.value)
    for (const change of target.changes) {
      if (!resolveThemeLockSnapshot(candidate, change.identity, registry) || !validLockValueForIdentity(candidate, registry, change.identity, change.value)) throw new Error('invalid_operation')
    }
    for (const change of target.changes) {
      if (candidate.locks.entries.some((entry: ThemeStateCurrent['locks']['entries'][number]): boolean => entry.identity === change.identity)) continue
      if (!materializeThemeLock(candidate, change.identity, change.value, theme.value)) throw new Error('invalid_operation')
    }
    return candidate
  }
  if (isPanelBrandingTarget(target)) {
    if (intent.action === 'read') return cloneTheme(theme.value)
     if (intent.action === 'reset') {
        theme.value = { ...theme.value, branding: resetPanelBrandingSetting(theme.value.branding, target.setting) }
       return cloneTheme(theme.value)
     }
     const value: boolean = intent.value as boolean
     const branding: ReturnType<typeof updatePanelBrandingSetting> = updatePanelBrandingSetting(theme.value.branding, target.setting, value)
    if (branding) theme.value = { ...theme.value, branding }
    else throw new Error('invalid_panel_branding_intent')
    return cloneTheme(theme.value)
  }
  if (intent.action === 'create-color' || intent.action === 'create-palette') {
    if (!isTokenTarget(target) || target.name.length === 0 || typeof intent.value !== 'string') throw new Error('invalid_intent')
    const result: ReturnType<typeof tokens.createUserColor> | ReturnType<typeof tokens.createUserPalette> = intent.action === 'create-color' ? tokens.createUserColor(target.name, intent.value) : tokens.createUserPalette(target.name, intent.value)
    if (!result.ok) throw new Error(result.error)
    return cloneTheme(theme.value)
  }
  if (intent.action === 'remove' || intent.action === 'update' || (intent.action === 'set' && isTokenMutationTarget(target))) {
    if (!isTokenMutationTarget(target) || (intent.action !== 'remove' && typeof intent.value !== 'string')) throw new Error('invalid_intent')
    const shade: typeof PALETTE_SHADES[number] | undefined = 'shade' in target && isPaletteShade(target.shade) ? target.shade : undefined
    const result: ReturnType<typeof tokens.removeUserToken> | ReturnType<typeof tokens.updateUserToken> = intent.action === 'remove' ? tokens.removeUserToken(target.name) : tokens.updateUserToken(target.name, intent.value as string, mode, shade)
    if (!result.ok) throw new Error(result.error); return cloneTheme(theme.value)
  }
  if (target.kind === 'padding') {
    if (intent.action === 'read') return cloneTheme(theme.value)
    if (intent.action === 'set' && target.edges) padding.setPadding({ operation: 'set', context: target.context, edges: target.edges })
    else if (intent.action === 'reset') padding.resetPadding({ operation: 'reset', context: target.context, resetEdges: target.resetEdges })
    else throw new Error('invalid_padding_intent')
    return cloneTheme(theme.value)
  }
  if (!isModeTarget(target) || !validModeLinkTarget(target, registry)) throw new Error('invalid_target')
  const before: string = JSON.stringify(theme.value)
  const directIdentity: string | null = modeTargetLockIdentity(theme.value, target, mode, registry)
  if ((intent.action === 'set' || intent.action === 'reset') && directIdentity !== null && theme.value.locks.entries.some((entry: ThemeStateCurrent['locks']['entries'][number]): boolean => entry.identity === directIdentity)) throw new Error('locked')
  if (intent.action === 'link') {
    if (intent.value !== undefined) setTarget(target, intent.value, mode, foundation, palette, raw, override, borders)
    const result: ReturnType<typeof links.linkModeTarget> = links.linkModeTarget(target, mode, 'replace'); if (!result.ok) throw new Error(result.error ?? 'invalid_intent'); ensureChanged(before, theme.value); return cloneTheme(theme.value)
  }
  if (intent.action === 'unlink') { links.unlinkMode(modeLinkTargetIdentity(target)); ensureChanged(before, theme.value); return cloneTheme(theme.value) }
  if (intent.action === 'reset') { resetTarget(theme.value, target, mode, foundation, palette, raw, override, borders); ensureChanged(before, theme.value); return cloneTheme(theme.value) }
  if (intent.value === undefined) throw new Error('missing_value')
  const value: ThemeValue = intent.value
  if (isTokenTarget(target)) {
    if (typeof intent.value !== 'string') throw new Error('invalid_value')
    const shade: typeof PALETTE_SHADES[number] | undefined = 'shade' in target && isPaletteShade(target.shade) ? target.shade : undefined
    const result: ReturnType<typeof tokens.updateUserToken> = tokens.updateUserToken(target.name, intent.value, mode, shade)
    if (!result.ok) throw new Error(result.error)
    return cloneTheme(theme.value)
  }
   setTarget(target, value, mode, foundation, palette, raw, override, borders)
  ensureChanged(before, theme.value)
  return cloneTheme(theme.value)
}

function setTarget(target: ModeLinkTarget, value: ThemeValue, mode: 'light' | 'dark', foundation: ReturnType<typeof useThemeFoundationActions>, palette: ReturnType<typeof useThemePaletteActions>, raw: ReturnType<typeof useThemeRawActions>, override: ReturnType<typeof useThemeOverrideActions>, borders: ReturnType<typeof useThemeBorderActions>): void {
  if (target.kind === 'raw') return raw.setRawOverride(target.selector, target.property, String(value), mode)
  if (target.kind === 'semantic') {
    const { kind: _kind, ...semantic }: { kind: 'semantic'; targetId: string; controlId: string; scope: ThemeScope; componentId?: string; variantId?: string; stateId?: string } = target
    return override.setOverride({ ...semantic, value, ...(mode === 'dark' ? { mode: 'dark' as const } : {}) })
  }
  if (target.kind === 'semantic-border') {
    const borderValue: ThemeValue = target.property === 'width' && typeof value === 'string' && Number.isFinite(Number(value)) ? Number(value) : value
    return borders.setBorderEdge({ ...target, controlId: 'border', value: borderValue, mode })
  }
   if (target.kind === 'foundation') return foundation.setFoundation(isSharedFoundationPath(target.path) ? target.path : `${target.path}.${mode}`, value)
  if (target.kind === 'palette-base') return palette.setPaletteBase(target.name, String(value), mode)
  if (target.kind === 'palette-shade') return palette.setPaletteShadeOverride(target.name, target.shade, String(value), mode)
  throw new Error('unsupported_intent_target')
}

function resetTarget(state: ThemeStateCurrent, target: ModeLinkTarget, mode: 'light' | 'dark', foundation: ReturnType<typeof useThemeFoundationActions>, palette: ReturnType<typeof useThemePaletteActions>, raw: ReturnType<typeof useThemeRawActions>, override: ReturnType<typeof useThemeOverrideActions>, borders: ReturnType<typeof useThemeBorderActions>): void {
  const identity: string = modeLinkTargetIdentity(target)
  if (state.modeLinks?.[identity]?.linked) { resetModeLinkTarget(state, target); delete state.modeLinks[identity]; return }
  if (target.kind === 'raw') raw.resetRawProperty(target.selector, target.property, mode)
  else if (target.kind === 'semantic') override.resetOverride({ ...target, mode })
  else if (target.kind === 'semantic-border') borders.resetBorderEdge({ ...target, controlId: 'border', mode })
   else if (target.kind === 'foundation') foundation.resetFoundation(isSharedFoundationPath(target.path) ? target.path : `${target.path}.${mode}`)
  else if (target.kind === 'palette-base') foundation.resetFoundation(`palettes.${target.name}.${mode === 'dark' ? 'dark.' : ''}base`)
  else if (target.kind === 'palette-shade') palette.resetPaletteShade(target.name, target.shade, mode)
  else throw new Error('unsupported_intent_target')
}

function isValue(value: unknown): value is ThemeValue { return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' }
function isLockValue(value: unknown): boolean { return value === null || isValue(value) || (isRecord(value) && Object.keys(value).length <= 64 && Object.values(value).every(isLockValue)) || (Array.isArray(value) && value.length <= 64 && value.every(isLockValue)) }
function validLockValueForIdentity(state: ThemeStateCurrent, registry: FilamentRegistry, identity: string, value: ThemeLockValue): boolean {
  const descriptor: ReturnType<typeof buildThemeLockInventory>[number] | undefined = buildThemeLockInventory(state, registry).find((entry: ReturnType<typeof buildThemeLockInventory>[number]): boolean => entry.identity === identity)
  if (!descriptor) return false
  if (descriptor.category === 'semantic') return validSemanticLockValue(identity, value, registry)
  if (descriptor.valueType === 'color') return value === null || (typeof value === 'string' && (/^#[\da-f]{6,8}$/i.test(value) || value === 'transparent' || value.startsWith('user.') || value.startsWith('var(')))
  if (descriptor.valueType === 'number') return value === null || (typeof value === 'number' && Number.isFinite(value))
  if (descriptor.valueType === 'boolean') return value === null || typeof value === 'boolean'
  if (descriptor.valueType === 'composite') {
    if (!isRecord(value) || typeof value.name !== 'string' || typeof value.family !== 'string' || value.name !== value.family) return false
  }
  return value === null || typeof value === 'string' || (descriptor.valueType === 'composite' && isRecord(value))
}
function isRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === 'object' && !Array.isArray(value) }

function validPaddingRelayTarget(target: Extract<import('@/models/theme-relay-intent.model').ThemeRelayIntent['target'], { kind: 'padding' }>, registry: FilamentRegistry): boolean {
  const keys: string[] = Object.keys(target).sort()
   if (!keys.every((key: string): boolean => ['kind', 'targetId', 'context', 'edges', 'resetEdges'].includes(key)) || typeof target.targetId !== 'string' || !isRecord(target.context)) return false
  const contextKeys: string[] = Object.keys(target.context)
  if (target.context.scope === 'global') return contextKeys.length === 1
  if (target.context.scope === 'section') return contextKeys.length === 2 && typeof target.context.sectionId === 'string'
  if (!('targetId' in target.context) || typeof target.context.targetId !== 'string') return false
  const targetId: string = target.context.targetId
   return registry.entries.flatMap((entry: FilamentRegistry['entries'][number]): NonNullable<FilamentRegistry['entries'][number]['paddingTargets']> => entry.paddingTargets ?? []).some((item: NonNullable<FilamentRegistry['entries'][number]['paddingTargets']>[number]): boolean => item.id === targetId && item.status === 'supported')
}
