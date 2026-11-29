import type { ThemeStateV8, ThemeStateV9 } from '@/models/theme.model'

export function migrateThemeToV9(state: ThemeStateV8): ThemeStateV9 {
  const topNavigation: boolean = state.branding.sidebar === 'top-navigation'
  return { ...structuredClone(state), schemaVersion: 9, branding: { ...structuredClone(state.branding), topNavigation, explicitSettings: ['appName', 'lightLogo', 'darkLogo', 'favicon', 'logoHeight', 'brandTypography', 'contentWidth', 'sidebar', 'topNavigation'] } }
}
