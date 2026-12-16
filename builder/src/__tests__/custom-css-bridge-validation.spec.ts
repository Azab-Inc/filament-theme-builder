import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { validateCustomCss } from '@/utils/custom-css-validation'

const bridgePath: string = resolve(process.cwd(), '../demo/resources/views/filament/preview-bridge.blade.php')

function bridgeValidator(): (value: unknown) => boolean {
  const source: string = readFileSync(bridgePath, 'utf8')
  const start: number = source.indexOf('const isSafeCustomCss =')
  const end: number = source.indexOf('const isSafeRawSelector =', start)
  if (start < 0 || end < 0) throw new Error('Bridge custom CSS validator was not found')
  const factory: () => (value: unknown) => boolean = new Function(`${source.slice(start, end)}; return isSafeCustomCss`) as () => (value: unknown) => boolean
  return factory()
}

describe('preview bridge custom CSS parity', (): void => {
  it('matches builder validation for safe and unsafe custom CSS', (): void => {
    const isSafe: (value: unknown) => boolean = bridgeValidator()
    const samples: readonly unknown[] = [
      '',
      '   ',
      '/* panel polish */ .fi-btn { color: red; }',
      '.fi-btn { color: red; }',
      '.fi-btn:hover > .fi-icon { color: var(--ftb-accent); }',
      '[data-test="a;b"] { content: "} still a string"; }',
      '@import "https://example.test/x.css";',
      '@media (min-width: 1px) { .fi-btn { color: red; } }',
      '<style>.fi-btn { color: red; }</style>',
      '.fi-btn { background: url(https://example.test/x.png); }',
      '.fi-btn { background: u/**/rl(https://example.test/x.png); }',
      '.fi-btn { color: expression(alert(1)); }',
      '.fi-btn { behavior: url(x.htc); }',
      '.fi-btn { -moz-binding: url(x.xml#x); }',
      '.fi-btn { color: red\\; }',
      '.fi-btn { color: red;',
      '.fi-btn { color: ; }',
      '/* </style><script>alert(1)</script> */ body { color: red; }',
      '/* <script> */ body { color: red; }',
      undefined,
      123,
    ]

    for (const sample of samples) {
      expect(isSafe(sample), String(sample)).toBe(validateCustomCss(sample).valid)
    }
  })

  it('rejects style and script markers inside comments', (): void => {
    const isSafe: (value: unknown) => boolean = bridgeValidator()
    expect(isSafe('/* </style><script>alert(1)</script> */ body { color: red; }')).toBe(false)
    expect(isSafe('/* <script> */ body { color: red; }')).toBe(false)
  })
})
