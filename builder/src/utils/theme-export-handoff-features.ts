import type { FontChoice } from '@/models/foundations.model'
import type { ThemeExportHandoffFeatures } from '@/models/theme-export-handoff-features.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import { isExplicitPath } from '@/utils/foundation-provenance'

export function detectThemeExportHandoffFeatures(theme: Readonly<ThemeStateCurrent>): ThemeExportHandoffFeatures {
  const curatedFonts: string[] = []
  const customFonts: string[] = []
  const addFont: (font: FontChoice) => void = (font: FontChoice): void => {
    if (font.kind === 'curated' && !curatedFonts.includes(font.name)) curatedFonts.push(font.name)
    if (font.kind === 'custom' && !customFonts.includes(font.family)) customFonts.push(font.family)
  }
  for (const name of ['body', 'heading', 'mono'] as const) {
    if (isExplicitPath(theme.foundations, `typography.${name}`)) addFont(theme.foundations.typography[name])
  }
  if (theme.branding.explicitSettings.includes('brandTypography')) addFont(theme.branding.brandTypography)
  return {
    customCss: theme.customCss.trim().length > 0,
    branding: theme.branding.explicitSettings.length > 0,
    icons: theme.icons.pack !== 'default' || Object.keys(theme.icons.overrides).length > 0,
    charts: Object.keys(theme.charts).length > 0,
    curatedFonts,
    customFonts,
  }
}
