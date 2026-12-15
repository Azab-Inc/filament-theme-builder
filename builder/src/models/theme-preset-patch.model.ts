import type {
  Density,
  FoundationBorderName,
  FoundationState,
  FoundationSurfaceName,
  FoundationTextName,
  PaletteName,
} from '@/models/foundations.model'

export type ThemePresetPatch = {
  surfaces?: Partial<Record<FoundationSurfaceName, { light: string; dark: string }>>
  borders?: Partial<Record<FoundationBorderName, { light: string; dark: string }>>
  text?: Partial<Record<FoundationTextName, { light: string; dark: string }>>
  palettes?: Partial<Record<PaletteName, { base?: string; darkBase?: string }>>
  spacing?: Partial<Record<string, number>>
  density?: Density
  radius?: FoundationState['radius']
  borderWidth?: number
  shadow?: FoundationState['shadow']
}
