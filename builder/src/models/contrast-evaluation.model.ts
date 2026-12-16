import type { ContrastStatus } from '@/models/contrast-status.model'
import type { FoundationSurfaceName, FoundationTextName } from '@/models/foundations.model'

export type ContrastEvaluation = {
  id: string
  foreground: { name: FoundationTextName; label: string; value: string }
  background: { name: FoundationSurfaceName; label: string; value: string }
  ratio: number | null
  status: ContrastStatus
  detail: string
}
