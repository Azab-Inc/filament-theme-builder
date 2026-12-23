import { defineStore, type SetupStoreDefinition } from 'pinia'
import type { ThemeStoreSetup } from '@/models/theme-store-setup.model'
import type { ThemeStoreContext } from '@/models/theme-store.model'
import { createThemeRegistry } from '@/registry/theme-registry'
import { useThemeLifecycle } from '@/composables/use-theme-lifecycle'
import { useThemeFoundationActions } from '@/composables/use-theme-foundation-actions'
import { useThemePaletteActions } from '@/composables/use-theme-palette-actions'
import { useThemeOverrideActions } from '@/composables/use-theme-override-actions'
import { useThemePaddingActions } from '@/composables/use-theme-padding-actions'
import { useThemeRawActions } from '@/composables/use-theme-raw-actions'
import { useThemeCustomCssActions } from '@/composables/use-theme-custom-css-actions'
import { useThemeIconBrandingActions } from '@/composables/use-theme-icon-branding-actions'
import { useThemeProjection } from '@/composables/use-theme-projection'
import { useThemeUserTokens } from '@/composables/use-theme-user-tokens'
import { useThemeModeLinkActions } from '@/composables/use-theme-mode-link-actions'
import { useThemeRelayIntentApplication } from '@/composables/use-theme-relay-intent-application'
import { useThemeBorderActions } from '@/composables/use-theme-border-actions'
import { useThemeUniqueElementActions } from '@/composables/use-theme-unique-element-actions'
import { useThemeLocks } from '@/composables/use-theme-locks'
import { useThemePresetActions } from '@/composables/use-theme-preset-actions'
import { useThemeChartActions } from '@/composables/use-theme-chart-actions'

const storageKey: string = 'ftb-theme'
const recoveryStorageKey: string = 'ftb-theme-legacy-recovery'

const setupThemeStore: () => ThemeStoreSetup = (): ThemeStoreSetup => {
  const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
  const lifecycle: ReturnType<typeof useThemeLifecycle> = useThemeLifecycle(registry, storageKey, recoveryStorageKey)
  const context: ThemeStoreContext = lifecycle.context
  const foundationActions: ReturnType<typeof useThemeFoundationActions> = useThemeFoundationActions(context)
  const lockActions: ReturnType<typeof useThemeLocks> = useThemeLocks({
    theme: lifecycle.context.theme,
    activeThemeId: lifecycle.activeThemeId,
    revision: lifecycle.revision,
    registry,
    resetFoundation: foundationActions.resetFoundation,
    commit: lifecycle.guardedCommit,
    commitLockMetadata: lifecycle.guardedLockCommit,
    publishMutationResult: lifecycle.publishMutationResult,
  })
  return {
    ...lifecycle,
    ...foundationActions,
    ...useThemePaletteActions(context),
    ...useThemeOverrideActions(context),
    ...useThemePaddingActions(context),
    ...useThemeRawActions(context),
    ...useThemeCustomCssActions(context),
    ...useThemeUniqueElementActions(context),
    ...useThemeBorderActions(context),
    ...useThemeIconBrandingActions(context),
    ...useThemeUserTokens(context),
    ...useThemeModeLinkActions(context),
    ...useThemeRelayIntentApplication(context, registry),
    ...useThemeProjection(context),
    ...lockActions,
    ...useThemePresetActions(context),
    ...useThemeChartActions(context),
  }
}

export const useThemeStore: SetupStoreDefinition<'theme', ThemeStoreSetup> = defineStore('theme', setupThemeStore)
