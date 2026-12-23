import { describe, expect, it } from 'vitest'
import { parseExportCss } from '@/utils/export-css-parser'

describe('bounded export CSS tokenizer', (): void => {
  it('preserves quoted delimiters and comment-looking string contents', (): void => {
    expect(parseExportCss('/* header */ .fi-x[data-label="a:b;c"] { content: "a;b:c /* literal */"; color: var(--color, #123456) !important; }')).toEqual([
      { selector: '.fi-x[data-label="a:b;c"]', declarations: [{ property: 'content', value: '"a;b:c /* literal */"', important: false }, { property: 'color', value: 'var(--color, #123456)', important: true }] },
    ])
  })

  it('bounds total declarations across rules, not just each individual rule', (): void => {
    const declarations: string = Array.from({ length: 4_500 }, (_value: unknown, index: number): string => `--value-${index}: 0;`).join('')
    expect((): void => { parseExportCss(`.fi-a {${declarations}} .fi-b {${declarations}}`) }).toThrow('export_too_many_declarations')
  })

  it('refuses unsupported nested/at-rules and malformed values instead of dropping them', (): void => {
    for (const css of ['@media screen { .fi-a { color: red; } }', '.fi-a { .fi-b { color: red; } }', '.fi-a { color: var(--open; }', '.fi-a { content: "open; }']) {
      expect((): void => { parseExportCss(css) }).toThrow()
    }
  })

  it('enforces the UTF-8 byte limit before parsing', (): void => {
    expect((): void => { parseExportCss(`.fi-a { content: "${'😀'.repeat(300_000)}"; }`) }).toThrow('export_too_large')
  })
})
