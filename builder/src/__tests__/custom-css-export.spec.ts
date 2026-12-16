import { describe, expect, it } from 'vitest'

import { createDefaultThemeState } from '@/utils/foundation-defaults'
import { exportVanillaCss } from '@/utils/vanilla-css-export'

describe('vanilla CSS custom stylesheet export', (): void => {
  it('appends validated custom CSS after generated, semantic, and raw override rules', (): void => {
    const theme: ReturnType<typeof createDefaultThemeState> = createDefaultThemeState()
    theme.colors.primary = '#0f766e'
    theme.foundations.palettes.primary.base = '#0f766e'
    theme.foundations.explicitPaths = ['palettes.primary.base']
    theme.rawOverrides = [{ selector: '.fi-btn', properties: { color: '#ffffff' } }]
    theme.customCss = '.fi-btn { color: red; }'

    const { css, errors }: ReturnType<typeof exportVanillaCss> = exportVanillaCss(theme)

    expect(errors).toEqual([])
    expect(css).toContain('/* Advanced custom CSS */')
    expect(css).toContain('.fi-btn { color: red; }')
    expect(css.indexOf('/* Advanced raw-element overrides */')).toBeLessThan(css.indexOf('/* Advanced custom CSS */'))
    expect(css.indexOf('.fi-btn { color: #ffffff; }')).toBeLessThan(css.indexOf('.fi-btn { color: red; }'))
  })

  it('omits unsafe custom CSS from exported output while preserving generated rules', (): void => {
    const theme: ReturnType<typeof createDefaultThemeState> = createDefaultThemeState()
    theme.rawOverrides = [{ selector: '.fi-btn', properties: { color: '#ffffff' } }]
    theme.customCss = '/* </style><script>alert(1)</script> */ body { color: rgb(9, 9, 9); }'

    const { css, errors }: ReturnType<typeof exportVanillaCss> = exportVanillaCss(theme)

    expect(errors).toContain('Custom CSS contains unsafe content')
    expect(css).toContain('/* Advanced raw-element overrides */')
    expect(css).toContain('color: #ffffff;')
    expect(css).not.toContain('/* Advanced custom CSS */')
    expect(css).not.toContain('</style>')
    expect(css).not.toContain('<script>')
  })

  it('reports non-string custom CSS without throwing or emitting a block', (): void => {
    const theme: ReturnType<typeof createDefaultThemeState> = createDefaultThemeState()
    theme.customCss = 42 as unknown as string

    expect((): void => { exportVanillaCss(theme) }).not.toThrow()
    expect(exportVanillaCss(theme).errors).toContain('Custom CSS must be a string')
    expect(exportVanillaCss(theme).css).not.toContain('/* Advanced custom CSS */')
  })

  it('omits the custom CSS block when no custom CSS is set', (): void => {
    expect(exportVanillaCss(createDefaultThemeState()).css).not.toContain('/* Advanced custom CSS */')
  })
})
