import { describe, expect, it } from 'vitest'
import { compile } from 'tailwindcss'
import { renderTailwindCss } from '@/utils/tailwind-css-export'
import { parseExportCss } from '@/utils/export-css-parser'
import { exportThemeCss } from '@/utils/theme-css-export'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import type { ThemeStateCurrent } from '@/models/theme.model'

describe('Tailwind utility projection fidelity', (): void => {
  it('uses native arbitrary-property utilities for simple component values', (): void => {
    const source: string = renderTailwindCss('.fi-wi-chart { --chart-line-tension: 0.25 !important; } .fi-btn { color: #123456; }')
    expect(source).toContain('@apply [--chart-line-tension:0.25]!')
    expect(source).toContain('@apply [color:#123456]')
  })

  it('preserves ordered fallback declarations rather than sorting them by utility name', async (): Promise<void> => {
    const source: string = renderTailwindCss('.fi-a { color: red; color: blue; } .fi-b { color: blue; color: red; }')
    const compiler: Awaited<ReturnType<typeof compile>> = await compile(source)
    const rules: ReturnType<typeof parseExportCss> = parseExportCss(compiler.build([]))
    expect(rules.find((rule: typeof rules[number]): boolean => rule.selector === '.fi-a')?.declarations.filter((declaration: typeof rules[number]['declarations'][number]): boolean => declaration.property === 'color').slice(-1)[0]?.value).toBe('blue')
    expect(rules.find((rule: typeof rules[number]): boolean => rule.selector === '.fi-b')?.declarations.filter((declaration: typeof rules[number]['declarations'][number]): boolean => declaration.property === 'color').slice(-1)[0]?.value).toBe('red')
  })

  it('uses explicit custom definitions for quoted or ordered value bundles', async (): Promise<void> => {
    const source: string = renderTailwindCss('.fi-a { font-family: "My Font"; } .fi-b { padding-left: 2px; padding: 8px; }')
    expect(source).toContain('@utility ftb-')
    expect(source).toContain('@apply ftb-')
    const compiler: Awaited<ReturnType<typeof compile>> = await compile(source)
    const css: string = compiler.build([])
    expect(css.indexOf('padding-left: 2px')).toBeLessThan(css.indexOf('padding: 8px'))
    expect(css).toContain('font-family: "My Font"')
  })

  it('does not turn a failed empty source export into a downloadable header-only file', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.foundations.userTokens.colors.bad = { light: 'not-a-color' }
    const result: ReturnType<typeof exportThemeCss> = exportThemeCss(theme, { syntax: 'tailwind', strategy: 'minimal' })
    expect(result.errors.length).toBeGreaterThan(0)
    expect(result.css).toBe('')
  })
})
