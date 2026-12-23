import type { ThemeStoreLifecycle } from '@/models/theme-store-lifecycle.model'
import type { useThemeFoundationActions } from '@/composables/use-theme-foundation-actions'
import type { useThemePaletteActions } from '@/composables/use-theme-palette-actions'
import type { useThemeOverrideActions } from '@/composables/use-theme-override-actions'
import type { useThemePaddingActions } from '@/composables/use-theme-padding-actions'
import type { useThemeRawActions } from '@/composables/use-theme-raw-actions'
import type { useThemeCustomCssActions } from '@/composables/use-theme-custom-css-actions'
import type { useThemeIconBrandingActions } from '@/composables/use-theme-icon-branding-actions'
import type { useThemeProjection } from '@/composables/use-theme-projection'
import type { useThemeRecovery } from '@/composables/use-theme-recovery'
import type { useThemeUserTokens } from '@/composables/use-theme-user-tokens'
import type { useThemeModeLinkActions } from '@/composables/use-theme-mode-link-actions'
import type { useThemeBorderActions } from '@/composables/use-theme-border-actions'
import type { useThemeUniqueElementActions } from '@/composables/use-theme-unique-element-actions'
import type { useThemeLocks } from '@/composables/use-theme-locks'
import type { useThemePresetActions } from '@/composables/use-theme-preset-actions'
import type { useThemeRelayIntentApplication } from '@/composables/use-theme-relay-intent-application'
import type { useThemeChartActions } from '@/composables/use-theme-chart-actions'

export type ThemeStoreSetup = ThemeStoreLifecycle
  & ReturnType<typeof useThemeFoundationActions>
  & ReturnType<typeof useThemePaletteActions>
  & ReturnType<typeof useThemeOverrideActions>
  & ReturnType<typeof useThemePaddingActions>
  & ReturnType<typeof useThemeRawActions>
  & ReturnType<typeof useThemeCustomCssActions>
  & ReturnType<typeof useThemeIconBrandingActions>
  & ReturnType<typeof useThemeProjection>
  & ReturnType<typeof useThemeRecovery>
  & ReturnType<typeof useThemeUserTokens>
  & ReturnType<typeof useThemeModeLinkActions>
  & ReturnType<typeof useThemeBorderActions>
  & ReturnType<typeof useThemeUniqueElementActions>
  & ReturnType<typeof useThemeLocks>
  & ReturnType<typeof useThemePresetActions>
  & ReturnType<typeof useThemeRelayIntentApplication>
  & ReturnType<typeof useThemeChartActions>
