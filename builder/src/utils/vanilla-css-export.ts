import type { ThemeMode } from '@/models/foundations.model'
import type { ThemeStateInput, ThemeStateCurrent } from '@/models/theme.model'
import type { VanillaCssExportResult } from '@/models/vanilla-css-export-result.model'
import { renderFoundations, renderDarkFoundations } from '@/utils/vanilla-css-export-foundations'
import { renderRawOverrides } from '@/utils/vanilla-css-export-raw-overrides'
import { renderSemanticOverrides } from '@/utils/vanilla-css-export-semantic-overrides'
import { validateUserTokens } from '@/utils/user-token-validation'
import { validateCustomCss } from '@/utils/custom-css-validation'
import type { CustomCssValidationResult } from '@/models/custom-css-validation-result.model'

export function exportVanillaCss(theme: Readonly<ThemeStateInput | ThemeStateCurrent>): VanillaCssExportResult {
  const canonical = theme
  const errors: string[] = []
  if (theme.foundations.userTokens) errors.push(...validateUserTokens(theme.foundations.userTokens))
  if (errors.length) return { css: '', errors }
  const sections: string[] = [
    '/* Generated with Filament Theme Builder */',
    '',
    '/* Foundations */',
    renderFoundations(canonical, 'light'),
    renderDarkFoundations(canonical),
    '',
    '/* Semantic overrides */',
    renderSemanticOverrides(canonical, errors),
    '',
    '/* Advanced raw-element overrides */',
    renderRawOverrides(canonical, errors),
  ]
  const customCss: CustomCssValidationResult = validateCustomCss(canonical.customCss)
  if (!customCss.valid) errors.push(customCss.error)
  else if (customCss.value) sections.push('', '/* Advanced custom CSS */', customCss.value)
  sections.push('')
  return { css: sections.filter((section, index) => section !== '' || index > 0).join('\n'), errors }
}
