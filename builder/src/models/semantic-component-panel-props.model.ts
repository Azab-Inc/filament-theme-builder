import type { SemanticComponentControlsProps } from '@/components/semantic-component-controls.model'
import type { ThemeMode } from '@/models/foundations.model'
import type { RegistryPaddingTarget } from '@/models/padding-registry.model'
import type { PaddingMutation, PaddingReadResult, PaddingContext } from '@/models/padding.model'

export type SemanticComponentPanelProps = SemanticComponentControlsProps & {
  visible?: boolean
  activeMode?: ThemeMode
  previewFrame?: HTMLIFrameElement
  paddingTargets?: readonly RegistryPaddingTarget[]
  paddingRead?: (request: { targetId: string; selectedContext: PaddingContext }) => PaddingReadResult
  paddingSet?: (mutation: PaddingMutation & { operation: 'set' }) => void
  paddingReset?: (mutation: PaddingMutation & { operation: 'reset' }) => void
}
