import type { ThemeStoreContext } from '@/models/theme-store.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { CustomCssActions } from '@/models/custom-css-actions.model'
import type { CustomCssValidationResult } from '@/models/custom-css-validation-result.model'
import { validateCustomCss } from '@/utils/custom-css-validation'
import { cloneTheme } from '@/utils/theme-store-helpers'

export function useThemeCustomCssActions(context: ThemeStoreContext): CustomCssActions {
  const commit: (candidate: ThemeStateCurrent) => void = context.commit ?? ((candidate: ThemeStateCurrent): void => { context.theme.value = candidate })

  function setCustomCss(value: string): CustomCssValidationResult {
    const validation: CustomCssValidationResult = validateCustomCss(value)
    if (!validation.valid || validation.value === context.theme.value.customCss) return validation
    commit({ ...cloneTheme(context.theme.value), customCss: validation.value })
    return validation
  }

  function resetCustomCss(): void {
    if (context.theme.value.customCss === '') return
    commit({ ...cloneTheme(context.theme.value), customCss: '' })
  }

  return { setCustomCss, resetCustomCss }
}
