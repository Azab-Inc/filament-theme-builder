import type { ContrastPairDefinition } from '@/models/contrast-pair-definition.model'
import type { FoundationSurfaceName, FoundationTextName } from '@/models/foundations.model'

const surfaceLabels: Record<FoundationSurfaceName, string> = {
  page: 'Page',
  sidebar: 'Sidebar',
  topbar: 'Topbar',
  card: 'Card',
  elevated: 'Elevated',
  input: 'Input',
}

const foregroundDefinitions: readonly { name: FoundationTextName; label: string; treatment: 'evaluated' | 'exempt' }[] = [
  { name: 'primary', label: 'Primary text', treatment: 'evaluated' },
  { name: 'muted', label: 'Muted text', treatment: 'evaluated' },
  { name: 'disabled', label: 'Disabled text', treatment: 'exempt' },
]

export const CONTRAST_PAIR_DEFINITIONS: readonly ContrastPairDefinition[] = Object.freeze(
  foregroundDefinitions.flatMap((foreground: { name: FoundationTextName; label: string; treatment: 'evaluated' | 'exempt' }): ContrastPairDefinition[] =>
    (Object.entries(surfaceLabels) as Array<[FoundationSurfaceName, string]>).map(([background, backgroundLabel]: [FoundationSurfaceName, string]): ContrastPairDefinition => ({
      id: `text.${foreground.name}-on-surface.${background}`,
      foreground: foreground.name,
      foregroundLabel: foreground.label,
      background,
      backgroundLabel,
      treatment: foreground.treatment,
    })),
  ),
)

export const CONTRAST_REQUIREMENT: { standard: 'wcag-aa-normal-text-guidance'; minimumRatio: 4.5 } = {
  standard: 'wcag-aa-normal-text-guidance',
  minimumRatio: 4.5,
}

export const CONTRAST_GUIDANCE_NOTICE: string = 'Foundation text and surface guidance only. AA normal-text guidance uses a 4.5:1 reference ratio. Disabled text rows are informational and exempt from normative AA failure guidance. Transparent, alpha-blended, or unresolved colors cannot be evaluated. This guidance does not certify the whole theme as accessible; semantic controls, raw overrides, custom CSS, and rendered states are excluded.'

export const CONTRAST_EXCLUSIONS: readonly ['semantic', 'raw', 'customCss', 'renderedStates'] = ['semantic', 'raw', 'customCss', 'renderedStates']
