import type { ContrastEvaluation } from '@/models/contrast-evaluation.model'
import type { ThemeMode } from '@/models/foundations.model'

export type ContrastGuidance = {
  mode: ThemeMode
  requirement: { standard: 'wcag-aa-normal-text-guidance'; minimumRatio: 4.5 }
  notice: string
  pairs: readonly ContrastEvaluation[]
}
