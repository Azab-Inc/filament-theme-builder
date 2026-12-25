import type { ThemeStateCurrent } from '@/models/theme.model'
import { detectThemeExportHandoffFeatures } from '@/utils/theme-export-handoff-features'
import { panelBrandingFontCommentLines, panelBrandingNeedsWidthEnum, panelBrandingProviderCalls } from '@/utils/panel-branding-export'
import { panelProviderIconCallLines } from '@/utils/icon-export'

const HEADER: string[] = [
  '// Filament Theme Builder — PanelProvider snippet (recommended for existing applications)',
  '// Add required imports at the top of your panel provider file, then paste the method calls into your existing panel(Panel $panel): Panel chain.',
  '// Keep unrelated provider configuration. Omitted options remain inherited; explicit booleans are intentional.',
  '// Copy referenced branding assets into public/images/branding/ and load the selected font through your application\'s own font pipeline before using this snippet.',
]

export function exportPanelProviderSnippetPhp(theme: Readonly<ThemeStateCurrent>): string {
  const features: ReturnType<typeof detectThemeExportHandoffFeatures> = detectThemeExportHandoffFeatures(theme)
  const brandingCalls: string[] = panelBrandingProviderCalls(theme.branding)
  const iconCalls: string[] = features.icons ? panelProviderIconCallLines(theme.icons) : []
  const fontComments: string[] = panelBrandingFontCommentLines(theme.branding)
  const hasMethodCalls: boolean = brandingCalls.length > 0 || iconCalls.length > 0
  if (!hasMethodCalls && fontComments.length === 0) {
    return `${[
      HEADER[0],
      '// No PanelProvider method changes are required for this draft. Export theme CSS and follow the installation guidance.',
    ].join('\n')}\n`
  }
  const lines: string[] = [...HEADER, '']
  if (hasMethodCalls && panelBrandingNeedsWidthEnum(theme.branding)) lines.push('use Filament\\Support\\Enums\\Width;', '')
  if (hasMethodCalls) lines.push('// Add any imports above that your panel provider does not already have.')
  if (fontComments.length > 0) lines.push(...fontComments)
  lines.push(...brandingCalls, ...iconCalls)
  return `${lines.join('\n')}\n`
}
