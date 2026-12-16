import { describe, expect, it } from 'vitest'

import { MAX_CUSTOM_CSS_LENGTH, validateCustomCss } from '@/utils/custom-css-validation'

describe('custom CSS validation', (): void => {
  it('accepts empty and whitespace-only CSS', (): void => {
    expect(validateCustomCss('')).toEqual({ valid: true, value: '' })
    expect(validateCustomCss('   \n\t ')).toEqual({ valid: true, value: '' })
  })

  it('accepts rules, selectors, declarations, strings, functions, and comments', (): void => {
    const css: string = [
      '/* panel polish */',
      '.fi-btn, .fi-btn:hover > .fi-icon { color: var(--ftb-accent); padding: 0.5rem 1rem; }',
      '[data-test="a;b"] { content: "} still a string"; }',
      ':root { --custom-gap: calc(0.5rem + 1px); }',
      '* { box-sizing: border-box; }',
    ].join('\n')

    expect(validateCustomCss(css)).toEqual({ valid: true, value: css })
  })

  it.each<string>([
    '@import "https://example.test/x.css";',
    '@media (min-width: 1px) { .fi-btn { color: red; } }',
    '<style>.fi-btn { color: red; }</style>',
    '<script>alert(1)</script>',
    '.fi-btn { background: url(https://example.test/x.png); }',
    '.fi-btn { background: u/**/rl(https://example.test/x.png); }',
    '.fi-btn { color: expression(alert(1)); }',
    '.fi-btn { behavior: url(x.htc); }',
    '.fi-btn { -moz-binding: url(x.xml#x); }',
    '.fi-btn { background: javascript:alert(1); }',
    '.fi-btn { color: red\\; }',
    '.fi-btn { color: red;',
    '.fi-btn color: red; }',
    '.fi-btn { color: red; } }',
    '/* unclosed comment .fi-btn { color: red; }',
    '.fi-btn { color: ; }',
    '/* </style><script>alert(1)</script> */ body { color: red; }',
    '/* <script> */ body { color: red; }',
  ])('rejects unsafe or malformed CSS %s', (css: string): void => {
    expect(validateCustomCss(css)).toMatchObject({ valid: false })
  })

  it('rejects non-string values and oversized input', (): void => {
    expect(validateCustomCss(undefined)).toMatchObject({ valid: false })
    expect(validateCustomCss('a'.repeat(MAX_CUSTOM_CSS_LENGTH + 1))).toMatchObject({ valid: false })
  })
})
