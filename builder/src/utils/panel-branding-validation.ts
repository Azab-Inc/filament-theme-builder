import type { FontChoice } from '@/models/foundations.model'
import type { PanelBrandingSetting, PanelBrandingSettings, PanelContentWidth, PanelSidebarMode, PanelBrandingMapping } from '@/models/panel-branding.model'

const CONTENT_WIDTHS: readonly PanelContentWidth[] = ['sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl', 'full']
const SIDEBAR_MODES: readonly PanelSidebarMode[] = ['collapsible', 'fully-collapsible', 'top-navigation']
const SYSTEM_MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace'
const SAFE_ASSET = /^[a-f0-9]{64}\/[a-f0-9]{40}\.(?:jpg|jpeg|png|webp)$/i
const SAFE_TEXT = /^[\p{L}\p{N} .,_&'’()\-]{1,100}$/u
const SAFE_LENGTH = /^(?:0|[1-9]\d?)(?:\.\d+)?(?:px|rem|em|vh|vw|%)$/

export function createDefaultPanelBrandingSettings(): PanelBrandingSettings {
  return {
    appName: 'Filament Theme Builder',
    lightLogo: null,
    darkLogo: null,
    favicon: null,
    logoHeight: '2.5rem',
    brandTypography: { kind: 'system', name: 'System', family: 'ui-sans-serif, system-ui, sans-serif' },
    contentWidth: '7xl',
    sidebar: 'collapsible',
    topNavigation: null,
    topbar: null,
    explicitSettings: [],
  }
}

export function validatePanelBrandingSettings(value: unknown, allowLegacyTopNavigation: boolean = false): { valid: true; settings: PanelBrandingSettings } | { valid: false; path: string; message: string } {
  if (!isRecord(value)) return invalid('', 'Branding settings must be an object.')
  const keys: string[] = ['appName', 'lightLogo', 'darkLogo', 'favicon', 'logoHeight', 'brandTypography', 'contentWidth', 'sidebar', 'topNavigation', 'topbar', 'explicitSettings']
  const expectedKeys: string[] = allowLegacyTopNavigation ? keys.filter((key: string): boolean => !['topNavigation', 'explicitSettings'].includes(key)) : keys
  const actualKeys: string[] = Object.keys(value)
  const legacyTopbarMissing: boolean = !actualKeys.includes('topbar')
  if (actualKeys.some((key: string): boolean => !expectedKeys.includes(key)) || expectedKeys.some((key: string): boolean => !actualKeys.includes(key) && !(key === 'topbar' && legacyTopbarMissing))) return invalid('', 'Branding settings contain unsupported keys.')
  if (typeof value.appName !== 'string' || !SAFE_TEXT.test(value.appName)) return invalid('appName', 'App name contains unsupported characters.')
  for (const key of ['lightLogo', 'darkLogo', 'favicon']) {
    const asset: unknown = value[key]
    if (asset !== null && (typeof asset !== 'string' || !SAFE_ASSET.test(asset))) return invalid(key, 'Asset reference is unsafe.')
  }
  if (typeof value.logoHeight !== 'string' || !SAFE_LENGTH.test(value.logoHeight)) return invalid('logoHeight', 'Logo height must be a CSS length.')
  if (!validateFont(value.brandTypography)) return invalid('brandTypography', 'Typography is unsupported.')
  if (typeof value.contentWidth !== 'string' || !CONTENT_WIDTHS.includes(value.contentWidth as PanelContentWidth)) return invalid('contentWidth', 'Content width is unsupported.')
  if (typeof value.sidebar !== 'string' || !SIDEBAR_MODES.includes(value.sidebar as PanelSidebarMode)) return invalid('sidebar', 'Sidebar mode is unsupported.')
  if (!allowLegacyTopNavigation && value.topNavigation !== null && typeof value.topNavigation !== 'boolean') return invalid('topNavigation', 'Top navigation must be inherited, enabled, or disabled.')
  if (allowLegacyTopNavigation && value.topbar !== undefined && value.topbar !== null) return invalid('topbar', 'Legacy themes may only inherit topbar visibility.')
  if (!allowLegacyTopNavigation && value.topbar !== undefined && value.topbar !== null && typeof value.topbar !== 'boolean') return invalid('topbar', 'Topbar visibility must be inherited, enabled, or disabled.')
  const explicitSettings: unknown = allowLegacyTopNavigation ? [] : value.explicitSettings
  if (!Array.isArray(explicitSettings) || new Set(explicitSettings).size !== explicitSettings.length || explicitSettings.some((setting: unknown): boolean => typeof setting !== 'string' || setting === 'explicitSettings' || !keys.includes(setting))) return invalid('explicitSettings', 'Branding provenance contains an unknown setting.')
  return { valid: true, settings: JSON.parse(JSON.stringify({ ...value, topNavigation: value.topNavigation ?? null, topbar: value.topbar ?? null, explicitSettings })) as PanelBrandingSettings }
}

export function classifyPanelBrandingSetting(setting: PanelBrandingSetting): PanelBrandingMapping {
  if (setting === 'logoHeight') return 'css-previewable'
  if (setting === 'favicon') return 'export-only'
  return 'runtime-refresh'
}

export function panelBrandingWarnings(settings: PanelBrandingSettings): readonly string[] {
  if (settings.topbar === false && (settings.topNavigation === true || settings.sidebar === 'top-navigation')) return ['Top navigation may be unavailable while the Filament topbar is hidden.']
  return []
}

export function updatePanelBrandingSetting(settings: PanelBrandingSettings, setting: PanelBrandingSetting, value: PanelBrandingSettings[PanelBrandingSetting]): PanelBrandingSettings | null {
  const validation: ReturnType<typeof validatePanelBrandingSettings> = validatePanelBrandingSettings({ ...settings, [setting]: value })
  if (!validation.valid) return null
  return { ...validation.settings, explicitSettings: [...new Set([...validation.settings.explicitSettings, setting])] }
}

export function resetPanelBrandingSetting(settings: PanelBrandingSettings, setting: PanelBrandingSetting): PanelBrandingSettings {
  const defaults: PanelBrandingSettings = createDefaultPanelBrandingSettings()
  return { ...settings, [setting]: defaults[setting], explicitSettings: settings.explicitSettings.filter((candidate: PanelBrandingSetting): boolean => candidate !== setting) }
}

function validateFont(value: unknown): value is FontChoice {
  if (!isRecord(value) || !['system', 'curated', 'custom'].includes(String(value.kind)) || typeof value.name !== 'string' || typeof value.family !== 'string') return false
  if (value.family !== SYSTEM_MONO && !/^[A-Za-z0-9][A-Za-z0-9 .,_'"-]{0,99}$/.test(value.family)) return false
  if (value.kind === 'curated') return value.provider === 'google-fonts' && ['Inter', 'Roboto'].includes(value.name) && value.name === value.family
  return value.kind === 'custom' ? value.name === value.family : value.name === 'System' || value.name === 'System Mono'
}

function invalid(path: string, message: string): { valid: false; path: string; message: string } {
  return { valid: false, path, message }
}

function isRecord(value: unknown): value is Record<string, any> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
