import { PALETTE_SHADES, type Density } from '@/models/foundations.model'
import type { ModeLinkTarget } from '@/models/mode-link-target.model'
import type { ThemeRelayIntent } from '@/models/theme-relay-intent.model'
import type { ThemeStateCurrent } from '@/models/theme.model'

export function isModeTarget(target: ThemeRelayIntent['target']): target is ModeLinkTarget { return target.kind !== 'user-palette' && target.kind !== 'contrast' && target.kind !== 'coverage' && target.kind !== 'chart' }
export function isCoverageTarget(target: ThemeRelayIntent['target']): target is Extract<ThemeRelayIntent['target'], { kind: 'coverage' }> { return target.kind === 'coverage' && Object.keys(target).length === 1 }
export function isContrastTarget(target: ThemeRelayIntent['target']): target is Extract<ThemeRelayIntent['target'], { kind: 'contrast' }> { return target.kind === 'contrast' && Object.keys(target).length === 1 }
export function isPanelBrandingTarget(target: ThemeRelayIntent['target']): target is Extract<ThemeRelayIntent['target'], { kind: 'panel-branding' }> { return target.kind === 'panel-branding' && Object.keys(target).length === 2 && (target.setting === 'topNavigation' || target.setting === 'topbar') }
export function isTokenTarget(target: ThemeRelayIntent['target']): target is Extract<ThemeRelayIntent['target'], { kind: 'user-color' | 'user-palette' }> {
  if ((target.kind !== 'user-color' && target.kind !== 'user-palette') || !/^[a-z][a-z0-9-]{0,31}$/.test(target.name)) return false
   const keys: string[] = Object.keys(target)
   if (target.kind === 'user-color') return keys.every((key: string): boolean => key === 'kind' || key === 'name')
   return keys.every((key: string): boolean => key === 'kind' || key === 'name' || key === 'shade') && (!('shade' in target) || isPaletteShade(target.shade))
}
export function isTokenMutationTarget(target: ThemeRelayIntent['target']): target is Extract<ThemeRelayIntent['target'], { kind: 'user-color' | 'user-palette' }> | Extract<ModeLinkTarget, { kind: 'user-color' | 'user-palette-base' | 'user-palette-shade' }> {
  return isTokenTarget(target) || target.kind === 'user-palette-base' || target.kind === 'user-palette-shade'
}
export function isPaletteShade(value: unknown): value is typeof PALETTE_SHADES[number] { return PALETTE_SHADES.includes(value as typeof PALETTE_SHADES[number]) }
export function supportedTargetForAction(action: ThemeRelayIntent['action'], target: ThemeRelayIntent['target']): boolean {
  if (target.kind === 'chart') return action === 'read' || action === 'set' || action === 'reset'
  if (target.kind === 'coverage') return action === 'read' && isCoverageTarget(target)
  if (target.kind === 'contrast') return action === 'read' && isContrastTarget(target)
  if (action === 'create-color') return target.kind === 'user-color' && isTokenTarget(target)
  if (action === 'create-palette') return target.kind === 'user-palette' && isTokenTarget(target) && !('shade' in target)
  if (action === 'update' || action === 'remove') return isTokenMutationTarget(target)
  if (action === 'reset' || action === 'read') return target.kind === 'padding' || target.kind === 'raw' || target.kind === 'semantic' || target.kind === 'semantic-border' || target.kind === 'foundation' || target.kind === 'palette-base' || target.kind === 'palette-shade' || target.kind === 'panel-branding'
  if (action === 'lock' || action === 'unlock') return target.kind === 'lock' && /^[^:]+\:.+$/.test(target.identity)
  if (action === 'apply-values') return target.kind === 'values' && target.changes.length > 0 && target.changes.length <= 256 && target.changes.every((change: Extract<ThemeRelayIntent['target'], { kind: 'values' }>['changes'][number]): boolean => /^[^:]+\:.+$/.test(change.identity) && isRelayValue(change.value))
  if (action === 'set') return target.kind === 'panel-branding' || target.kind !== 'user-palette'
  return target.kind !== 'user-palette'
}
function isRelayValue(value: unknown, depth: number = 0): boolean {
  if (depth > 8) return false
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true
  if (typeof value === 'number') return Number.isFinite(value)
  if (Array.isArray(value)) return value.length <= 64 && value.every((entry: unknown): boolean => isRelayValue(entry, depth + 1))
  return typeof value === 'object' && value !== null && Object.keys(value).length <= 64 && Object.values(value).every((entry: unknown): boolean => isRelayValue(entry, depth + 1))
}
export function isDensityValue(value: unknown): value is Density { return value === 'compact' || value === 'default' || value === 'spacious' }
export function isDensityTarget(target: ThemeRelayIntent['target']): target is Extract<ThemeRelayIntent['target'], { kind: 'foundation' }> { return target.kind === 'foundation' && target.path === 'density' && Object.keys(target).length === 2 }
export function isSharedFoundationPath(path: string): boolean { return path === 'density' || path === 'radius' || path === 'borderWidth' || path === 'shadow' || path.startsWith('typography.') || path.startsWith('spacing.') }
export function isDensityAction(action: ThemeRelayIntent['action']): boolean { return action === 'read' || action === 'set' || action === 'reset' }
export function validDensityRelayIntent(action: ThemeRelayIntent['action'], target: ThemeRelayIntent['target'], value: unknown): boolean {
  if (!isDensityTarget(target)) return true
  return isDensityAction(action) && (action === 'set' ? isDensityValue(value) : value === undefined)
}
export function ensureChanged(before: string, after: ThemeStateCurrent): void { if (before === JSON.stringify(after)) throw new Error('unchanged') }
