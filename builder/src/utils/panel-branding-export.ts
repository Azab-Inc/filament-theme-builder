import type { PanelBrandingSettings } from '@/models/panel-branding.model'

export function exportPanelBrandingJson(settings: PanelBrandingSettings): string {
  return `${JSON.stringify({ schemaVersion: 1, branding: settings }, null, 2)}\n`
}

export function exportPanelProviderBrandingPhp(settings: PanelBrandingSettings): string {
  const lines: string[] = [
    'use Filament\\Support\\Enums\\Width;',
    '',
    '// Installation: copy referenced files into public/images/branding/ using the paths below.',
    '// Load the selected font through your application\'s own font pipeline before using this snippet.',
    ...panelBrandingFontCommentLines(settings),
    ...panelBrandingProviderCalls(settings),
  ]
  return `${lines.join('\n')}\n`
}

export function panelBrandingProviderCalls(settings: PanelBrandingSettings): string[] {
  const lines: string[] = []
  if (settings.explicitSettings.includes('appName')) lines.push(`->brandName(${phpString(settings.appName)})`)
  if (settings.explicitSettings.includes('lightLogo')) lines.push(`->brandLogo(${assetExpression(settings.lightLogo)})`)
  if (settings.explicitSettings.includes('darkLogo')) lines.push(`->darkModeBrandLogo(${assetExpression(settings.darkLogo)})`)
  if (settings.explicitSettings.includes('logoHeight')) lines.push(`->brandLogoHeight(${phpString(settings.logoHeight)})`)
  if (settings.explicitSettings.includes('favicon')) lines.push(`->favicon(${assetExpression(settings.favicon)})`)
  if (settings.explicitSettings.includes('contentWidth')) lines.push(`->maxContentWidth(Width::${widthEnum(settings.contentWidth)})`)
  if (settings.explicitSettings.includes('sidebar')) {
    lines.push(`->sidebarCollapsibleOnDesktop(${settings.sidebar === 'collapsible' ? 'true' : 'false'})`)
    lines.push(`->sidebarFullyCollapsibleOnDesktop(${settings.sidebar === 'fully-collapsible' ? 'true' : 'false'})`)
  }
  if (settings.explicitSettings.includes('topNavigation') && settings.topNavigation !== null) lines.push(`->topNavigation(${settings.topNavigation ? 'true' : 'false'})`)
  if (settings.explicitSettings.includes('topbar') && settings.topbar !== null) lines.push(`->topbar(${settings.topbar ? 'true' : 'false'})`)
  return lines
}

export function panelBrandingFontCommentLines(settings: PanelBrandingSettings): string[] {
  if (!settings.explicitSettings.includes('brandTypography') || settings.brandTypography.kind === 'system') return []
  const family: string = phpComment(settings.brandTypography.family)
  const fontUrl: string = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(settings.brandTypography.family).replace(/%20/g, '+')}&display=swap`
  return [
    `// Load this stylesheet before rendering the Filament panel: ${fontUrl}`,
    `// Or host and load '${family}' through your application's own font pipeline.`,
    `// Then apply '${family}' to the panel body in your application CSS.`,
  ]
}

export function panelBrandingNeedsWidthEnum(settings: PanelBrandingSettings): boolean {
  return settings.explicitSettings.includes('contentWidth')
}

function assetExpression(asset: string | null): string {
  return asset === null ? 'null' : `asset(${phpString(`images/branding/${asset}`)})`
}

function phpString(value: string): string {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
}

function phpComment(value: string): string {
  return value.replace(/[\r\n]/g, ' ')
}

function widthEnum(value: PanelBrandingSettings['contentWidth']): string {
  const names: Record<PanelBrandingSettings['contentWidth'], string> = {
    sm: 'Small', md: 'Medium', lg: 'Large', xl: 'ExtraLarge', '2xl': 'TwoExtraLarge', '3xl': 'ThreeExtraLarge',
    '4xl': 'FourExtraLarge', '5xl': 'FiveExtraLarge', '6xl': 'SixExtraLarge', '7xl': 'SevenExtraLarge', full: 'Full',
  }
  return names[value]
}
