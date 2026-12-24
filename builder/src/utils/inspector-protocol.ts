import type { FilamentRegistry } from '@/models/theme-registry.model'
import { hasProjection } from '@/registry/component-capability-validation'
import { SUPPORTED_PSEUDO_STATES } from '@/models/theme-registry.model'
import type { InspectorCommand } from '@/models/inspector-command.model'
import type { InspectorEvent } from '@/models/inspector-event.model'
import type { InspectorResolution } from '@/models/inspector-resolution.model'
import type { InspectorTargetEvidence } from '@/models/inspector-target-evidence.model'
import type { PreviewThemeRejection } from '@/models/preview-theme-rejection.model'
import { findEditableSameTargetMatch, findPreferredRegistryEntry, findSameTargetRegistryMatches, isEditableInspectorTarget } from '@/utils/inspector-target-matching'
import { isInspectorTargetScope } from '@/utils/inspector-target-scope-validation'
import { validateChartInspectorTargets } from '@/utils/chart-inspector-targets'
import { validateRawSelector } from '@/utils/raw-override-validation'

export type { InspectorCommand } from '@/models/inspector-command.model'
export type { InspectorEvent } from '@/models/inspector-event.model'
export type { InspectorResolution } from '@/models/inspector-resolution.model'
export type { InspectorTargetEvidence } from '@/models/inspector-target-evidence.model'
export type { PreviewThemeRejection } from '@/models/preview-theme-rejection.model'

export const INSPECTOR_PROTOCOL_VERSION = 1 as const

const pseudoStatesPattern = SUPPORTED_PSEUDO_STATES.join('|')
const selectorPartPattern: string = `\\.fi-[A-Za-z0-9_-]+(?:\\.fi-[A-Za-z0-9_-]+)*(?::(?:${pseudoStatesPattern}))?`
const selectorPattern: RegExp = new RegExp(`^(?:${selectorPartPattern}(?:\\s+${selectorPartPattern})*|(?:div|${selectorPartPattern})\\s*>\\s*${selectorPartPattern})$`)
const classPattern = /^fi-[A-Za-z0-9_-]+$/
const targetIdPattern = /^[A-Za-z][A-Za-z0-9_.-]{0,199}$/
const breadcrumbPattern = /^[^<>]{1,200}$/
const allowedTargetKeys: readonly string[] = ['candidateSelectors', 'classNames', 'targetId', 'targetSelector', 'matchIndex', 'semanticBreadcrumb', 'componentId', 'variantId', 'stateId', 'targetScope', 'surfaces', 'chartTargets']

export function isInspectorCommand(value: unknown): value is InspectorCommand {
  if (!isRecord(value) || value.protocolVersion !== INSPECTOR_PROTOCOL_VERSION) return false
  if (value.type === 'ftb:inspector:scope') return Object.keys(value).length === 3 && validateRawSelector(value.selector).valid
  if (value.type !== 'ftb:preview:handshake' && value.type !== 'ftb:inspector:enable' && value.type !== 'ftb:inspector:disable') return false
  return Object.keys(value).length === 2
}

export function isInspectorEvent(value: unknown): value is InspectorEvent {
  if (!isRecord(value) || value.protocolVersion !== INSPECTOR_PROTOCOL_VERSION || typeof value.type !== 'string') return false
  if (value.type === 'ftb:preview:ready' || value.type === 'ftb:inspector:ready' || value.type === 'ftb:inspector:clear') return Object.keys(value).length === 2
  if (value.type !== 'ftb:inspector:hover' && value.type !== 'ftb:inspector:select') return false
  return Object.keys(value).length === 3 && isInspectorTargetEvidence(value.target)
}

export function isPreviewThemeRejection(value: unknown): value is PreviewThemeRejection {
  return isRecord(value)
    && value.type === 'ftb:theme:rejected'
    && value.protocolVersion === INSPECTOR_PROTOCOL_VERSION
    && Object.keys(value).length === 3
    && typeof value.reason === 'string'
    && value.reason.length > 0
    && value.reason.length <= 200
}

export function isInspectorTargetEvidence(value: unknown): value is InspectorTargetEvidence {
  if (!isRecord(value) || !Array.isArray(value.candidateSelectors) || !Array.isArray(value.classNames)) return false
  if (Object.keys(value).some((key) => !(allowedTargetKeys as readonly string[]).includes(key))) return false
  if (value.candidateSelectors.length > 20 || value.classNames.length > 30) return false
  if (value.candidateSelectors.some((selector) => typeof selector !== 'string' || !selectorPattern.test(selector))) return false
  if (value.classNames.some((className) => typeof className !== 'string' || !classPattern.test(className))) return false
  if (value.targetSelector !== undefined && value.targetSelector !== null && (typeof value.targetSelector !== 'string' || !selectorPattern.test(value.targetSelector) || !value.candidateSelectors.includes(value.targetSelector))) return false
  if (value.matchIndex !== undefined && (typeof value.matchIndex !== 'number' || !Number.isSafeInteger(value.matchIndex) || value.matchIndex < 0 || value.matchIndex > 999)) return false
  if (value.targetId !== undefined && (typeof value.targetId !== 'string' || !targetIdPattern.test(value.targetId))) return false
  for (const key of ['componentId', 'variantId', 'stateId'] as const) {
    if (value[key] !== undefined && (typeof value[key] !== 'string' || !classPattern.test(value[key]))) return false
  }
  if (value.targetScope !== undefined && !isInspectorTargetScope(value.targetScope)) return false
  const chartScope: boolean = isRecord(value.targetScope) && value.targetScope.kind === 'chart-surface'
  if (value.chartTargets !== undefined && (!chartScope || validateChartInspectorTargets(value.chartTargets) === null)) return false
  if (chartScope && validateChartInspectorTargets(value.chartTargets) === null) return false
  if (value.surfaces !== undefined && (!Array.isArray(value.surfaces) || value.surfaces.length > 8 || value.surfaces.some((surface) => !isRecord(surface) || Object.keys(surface).length !== 2 || typeof surface.label !== 'string' || !breadcrumbPattern.test(surface.label) || typeof surface.selector !== 'string' || !selectorPattern.test(surface.selector)))) return false
  return value.semanticBreadcrumb === undefined || (typeof value.semanticBreadcrumb === 'string' && breadcrumbPattern.test(value.semanticBreadcrumb))
}

export function resolveInspectorTarget(registry: FilamentRegistry, evidence: InspectorTargetEvidence): InspectorResolution {
  if (evidence.variantId || evidence.stateId) registry = { ...registry, entries: registry.entries.filter((entry: FilamentRegistry['entries'][number]): boolean => hasProjection(entry, evidence.variantId, evidence.stateId)) }
  if (evidence.targetSelector === null) return { status: 'no-match', breadcrumb: evidence.semanticBreadcrumb ?? 'Detected preview element' }
  if (evidence.targetSelector) {
    const targetEntry: FilamentRegistry['entries'][number] | undefined = findPreferredRegistryEntry(registry, evidence.targetSelector, evidence.targetId)
    const sameTargetMatches = findSameTargetRegistryMatches(registry, evidence)
    const editableMatch = findEditableSameTargetMatch(registry, evidence)
    if (editableMatch) return { status: 'editable', entry: editableMatch.entry, editorTarget: editableMatch.entry.id, breadcrumb: editableMatch.entry.label }
    if (targetEntry) {
      if (isEditableInspectorTarget(targetEntry)) {
        return { status: 'editable', entry: targetEntry, editorTarget: targetEntry.id, breadcrumb: targetEntry.label }
      }
      return { status: 'selector-only', entry: targetEntry, breadcrumb: evidence.semanticBreadcrumb ?? targetEntry.label }
    }
    const sameTargetMatch = sameTargetMatches[0]
    return sameTargetMatch
      ? { status: 'selector-only', entry: sameTargetMatch.entry, breadcrumb: evidence.semanticBreadcrumb ?? sameTargetMatch.entry.label }
      : { status: 'no-match', breadcrumb: evidence.semanticBreadcrumb ?? 'Detected preview element' }
  }
  for (const selector of evidence.candidateSelectors) {
    const result: FilamentRegistry['entries'][number] | undefined = findPreferredRegistryEntry(registry, selector, evidence.targetId)
    if (!result) continue
    if (isEditableInspectorTarget(result)) {
      return { status: 'editable', entry: result, editorTarget: result.id, breadcrumb: result.label }
    }
    return { status: 'selector-only', entry: result, breadcrumb: evidence.semanticBreadcrumb ?? result.label }
  }
  return { status: 'no-match', breadcrumb: evidence.semanticBreadcrumb ?? 'Detected preview element' }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
