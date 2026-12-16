import type { CustomCssValidationResult } from '@/models/custom-css-validation-result.model'

export type CustomCssActions = {
  setCustomCss: (value: string) => CustomCssValidationResult
  resetCustomCss: () => void
}
