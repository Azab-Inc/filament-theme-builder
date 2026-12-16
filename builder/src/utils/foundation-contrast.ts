import type { ContrastEvaluation } from '@/models/contrast-evaluation.model'
import type { ContrastGuidance } from '@/models/contrast-guidance.model'
import type { ContrastPairDefinition } from '@/models/contrast-pair-definition.model'
import type { ContrastRgb } from '@/models/contrast-rgb.model'
import type { ContrastStatus } from '@/models/contrast-status.model'
import type { ResolvedFoundation, ThemeMode } from '@/models/foundations.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import { CONTRAST_GUIDANCE_NOTICE, CONTRAST_PAIR_DEFINITIONS, CONTRAST_REQUIREMENT } from '@/registry/foundation-contrast-catalog'
import { parseContrastColor } from '@/utils/contrast-color'
import { contrastRatio } from '@/utils/contrast-ratio'
import { resolveFoundationForMode } from '@/utils/foundation-mode-resolution'

export function analyzeFoundationContrast(foundation: ResolvedFoundation, mode: ThemeMode): ContrastGuidance {
  const pairs: readonly ContrastEvaluation[] = CONTRAST_PAIR_DEFINITIONS.map((pair: ContrastPairDefinition): ContrastEvaluation => evaluatePair(pair, foundation, mode))
  return {
    mode,
    requirement: { standard: CONTRAST_REQUIREMENT.standard, minimumRatio: CONTRAST_REQUIREMENT.minimumRatio },
    notice: CONTRAST_GUIDANCE_NOTICE,
    pairs,
  }
}

export function analyzeThemeContrast(state: ThemeStateCurrent, mode: ThemeMode): ContrastGuidance {
  return analyzeFoundationContrast(resolveFoundationForMode(state, mode), mode)
}

function evaluatePair(pair: ContrastPairDefinition, foundation: ResolvedFoundation, mode: ThemeMode): ContrastEvaluation {
  const foregroundValue: string = foundation.text[pair.foreground]
  const backgroundValue: string = foundation.surfaces[pair.background]
  const foregroundRgb: ContrastRgb | null = parseContrastColor(foregroundValue, foundation, mode)
  const backgroundRgb: ContrastRgb | null = parseContrastColor(backgroundValue, foundation, mode)
  const ratio: number | null = foregroundRgb && backgroundRgb ? contrastRatio(foregroundRgb, backgroundRgb) : null
  const status: ContrastStatus = pair.treatment === 'exempt' ? 'exempt' : ratio === null ? 'cannot-evaluate' : ratio >= CONTRAST_REQUIREMENT.minimumRatio ? 'meets-guidance' : 'below-guidance'
  return {
    id: pair.id,
    foreground: { name: pair.foreground, label: pair.foregroundLabel, value: foregroundValue },
    background: { name: pair.background, label: pair.backgroundLabel, value: backgroundValue },
    ratio,
    status,
    detail: statusDetail(status, ratio),
  }
}

function statusDetail(status: ContrastStatus, ratio: number | null): string {
  if (status === 'meets-guidance') return 'Meets 4.5:1 normal-text guidance.'
  if (status === 'below-guidance') return 'Below 4.5:1 normal-text guidance.'
  if (status === 'cannot-evaluate') return 'Cannot evaluate: a transparent, alpha-blended, or unresolved color is used.'
  return ratio === null
    ? 'Disabled text is informational and exempt from normative AA failure guidance; a transparent, alpha-blended, or unresolved color prevents a ratio.'
    : 'Disabled text is informational and exempt from normative AA failure guidance.'
}
