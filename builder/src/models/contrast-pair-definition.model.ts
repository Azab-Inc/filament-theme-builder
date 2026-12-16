import type { FoundationSurfaceName, FoundationTextName } from '@/models/foundations.model'

export type ContrastPairDefinition = {
  id: string
  foreground: FoundationTextName
  foregroundLabel: string
  background: FoundationSurfaceName
  backgroundLabel: string
  treatment: 'evaluated' | 'exempt'
}
