import type { ThemeMode } from '@/models/foundations.model'
import type { ModeLinkTarget } from '@/models/mode-link-target.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { FilamentRegistry } from '@/models/theme-registry.model'
import type { BorderEdgeOverride } from '@/models/border-edge.model'
import { buildThemeLockInventory } from '@/utils/theme-lock-inventory'
import { borderLockIdentity, rawSelectorDigest, semanticLockIdentity } from '@/utils/theme-lock-adapters'

export function modeTargetLockIdentity(state: ThemeStateCurrent, target: ModeLinkTarget, mode: ThemeMode, registry: FilamentRegistry): string | null {
  const identity: string = targetIdentity(target, mode)
  return buildThemeLockInventory(state, registry).some(({ identity: candidate }: { identity: string }): boolean => candidate === identity) ? identity : null
}

function targetIdentity(target: ModeLinkTarget, mode: ThemeMode): string {
  if (target.kind === 'foundation') return `foundation.${target.path}:${sharedFoundation(target.path) ? 'shared' : mode}`
  if (target.kind === 'palette-base') return `foundation.palettes.${target.name}.base:${mode}`
  if (target.kind === 'palette-shade') return `foundation.palettes.${target.name}.shades.${target.shade}:${mode}`
  if (target.kind === 'user-color') return `foundation.userTokens.colors.${target.name}:${mode}`
  if (target.kind === 'user-palette-base') return `foundation.userTokens.palettes.${target.name}.base:${mode}`
  if (target.kind === 'user-palette-shade') return `foundation.userTokens.palettes.${target.name}.shades.${target.shade}:${mode}`
  if (target.kind === 'raw') return `theme.raw.${rawSelectorDigest(target.selector)}.${target.property}:${mode}`
  if (target.kind === 'semantic') return semanticLockIdentity({ targetId: target.targetId, controlId: target.controlId, scope: target.scope, ...(target.componentId === undefined ? {} : { componentId: target.componentId }), ...(target.variantId === undefined ? {} : { variantId: target.variantId }), ...(target.stateId === undefined ? {} : { stateId: target.stateId }), mode }, mode)
  return borderLockIdentity({ ...target, controlId: 'border', value: '' } as BorderEdgeOverride, mode)
}

function sharedFoundation(path: string): boolean {
  return path === 'density' || path === 'radius' || path === 'borderWidth' || path === 'shadow' || path.startsWith('typography.') || path.startsWith('spacing.')
}
