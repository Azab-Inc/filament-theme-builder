import type { CustomCssValidationResult } from '@/models/custom-css-validation-result.model'

export const MAX_CUSTOM_CSS_LENGTH: number = 65_536

const controlCharacters: RegExp = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/
const unsafeTokens: readonly string[] = ['<', '\\', 'url(', 'expression(', 'javascript:', '-moz-binding', 'behavior:']
const propertyPattern: RegExp = /^(?:--[A-Za-z0-9_-]+|-?[A-Za-z][A-Za-z0-9-]*)$/

export function validateCustomCss(value: unknown): CustomCssValidationResult {
  if (typeof value !== 'string') return invalid('Custom CSS must be a string')
  const css: string = value.trim()
  if (css.length > MAX_CUSTOM_CSS_LENGTH) return invalid('Custom CSS exceeds the 64 KiB limit')
  if (css === '') return { valid: true, value: '' }
  if (controlCharacters.test(css)) return invalid('Custom CSS contains unsupported control characters')

  const sanitized: CustomCssValidationResult = stripComments(css)
  if (!sanitized.valid) return invalid(sanitized.error)
  const rawCompact: string = css.replace(/\s+/g, '').toLowerCase()
  const compact: string = sanitized.value.replace(/\s+/g, '').toLowerCase()
  if (compact.includes('@')) return invalid('Custom CSS contains an unsupported at-rule')
  if (unsafeTokens.some((token: string): boolean => rawCompact.includes(token) || compact.includes(token))) return invalid('Custom CSS contains unsafe content')

  const balanceError: string | null = checkBalance(sanitized.value)
  if (balanceError) return invalid(balanceError)
  const parseError: string | null = parseRules(sanitized.value)
  if (parseError) return invalid(parseError)
  return { valid: true, value: css }
}

function invalid(error: string): CustomCssValidationResult {
  return { valid: false, error }
}

function stripComments(css: string): CustomCssValidationResult {
  let output: string = ''
  let index: number = 0
  while (index < css.length) {
    const character: string = css[index]!
    if (character === '/' && css[index + 1] === '*') {
      const end: number = css.indexOf('*/', index + 2)
      if (end < 0) return { valid: false, error: 'Custom CSS contains an unclosed comment' }
      output += ' '
      index = end + 2
      continue
    }
    if (character === '"' || character === "'") {
      const end: number = closingQuote(css, index)
      if (end < 0) return { valid: false, error: 'Custom CSS contains an unclosed string' }
      output += css.slice(index, end + 1)
      index = end + 1
      continue
    }
    output += character
    index += 1
  }
  return { valid: true, value: output }
}

function closingQuote(css: string, start: number): number {
  const quote: string = css[start]!
  for (let index: number = start + 1; index < css.length; index += 1) {
    if (css[index] === '\\') return -1
    if (css[index] === quote) return index
  }
  return -1
}

function checkBalance(css: string): string | null {
  const stack: string[] = []
  for (let index: number = 0; index < css.length; index += 1) {
    const character: string = css[index]!
    if (character === '"' || character === "'") {
      const end: number = closingQuote(css, index)
      if (end < 0) return 'Custom CSS contains an unclosed string'
      index = end
      continue
    }
    if (character === '(' || character === '[' || character === '{') {
      stack.push(character)
      continue
    }
    if (character === ')' || character === ']' || character === '}') {
      const expected: string = character === ')' ? '(' : character === ']' ? '[' : '{'
      if (stack.pop() !== expected) return 'Custom CSS has unbalanced braces, brackets, parentheses, or quotes'
    }
  }
  return stack.length === 0 ? null : 'Custom CSS has unbalanced braces, brackets, parentheses, or quotes'
}

function parseRules(css: string): string | null {
  let index: number = 0
  while (true) {
    index = skipWhitespace(css, index)
    if (index >= css.length) return null
    if (css[index] === '}') return 'Custom CSS contains an unexpected closing brace'

    const selectorStart: number = index
    const selectorEnd: number = scanUntil(css, index, '{;}')
    if (selectorEnd < 0) return 'Custom CSS must contain complete CSS rules'
    if (css[selectorEnd] !== '{') return 'Custom CSS contains an invalid selector'
    const selector: string = css.slice(selectorStart, selectorEnd).trim()
    if (!selector) return 'Custom CSS contains an empty selector'
    index = selectorEnd + 1

    while (true) {
      index = skipWhitespace(css, index)
      if (index >= css.length) return 'Custom CSS contains an unclosed rule'
      if (css[index] === '}') {
        index += 1
        break
      }
      if (css[index] === ';') {
        index += 1
        continue
      }
      const declarationStart: number = index
      const colon: number = scanUntil(css, declarationStart, ':;{}')
      if (colon < 0 || css[colon] !== ':') return 'Custom CSS contains an invalid declaration'
      const property: string = css.slice(declarationStart, colon).trim()
      if (!propertyPattern.test(property)) return 'Custom CSS contains an invalid declaration'

      const valueStart: number = colon + 1
      const valueEnd: number = scanDeclarationValue(css, valueStart)
      if (valueEnd < 0) return 'Custom CSS contains an unclosed declaration'
      const value: string = css.slice(valueStart, valueEnd).trim()
      if (!value) return 'Custom CSS contains an empty declaration value'
      if (css[valueEnd] === '}') {
        index = valueEnd + 1
        break
      }
      index = valueEnd + 1
    }
  }
}

function skipWhitespace(css: string, start: number): number {
  let index: number = start
  while (index < css.length && /\s/.test(css[index]!)) index += 1
  return index
}

function scanUntil(css: string, start: number, stops: string): number {
  let depth: number = 0
  for (let index: number = start; index < css.length; index += 1) {
    const character: string = css[index]!
    if (character === '"' || character === "'") {
      const end: number = closingQuote(css, index)
      if (end < 0) return -1
      index = end
      continue
    }
    if (character === '(' || character === '[') {
      depth += 1
      continue
    }
    if (character === ')' || character === ']') {
      depth -= 1
      if (depth < 0) return -1
      continue
    }
    if (depth === 0 && stops.includes(character)) return index
  }
  return -1
}

function scanDeclarationValue(css: string, start: number): number {
  let depth: number = 0
  for (let index: number = start; index < css.length; index += 1) {
    const character: string = css[index]!
    if (character === '"' || character === "'") {
      const end: number = closingQuote(css, index)
      if (end < 0) return -1
      index = end
      continue
    }
    if (character === '(' || character === '[') {
      depth += 1
      continue
    }
    if (character === ')' || character === ']') {
      depth -= 1
      if (depth < 0) return -1
      continue
    }
    if (depth === 0 && (character === ';' || character === '}')) return index
    if (depth === 0 && character === '{') return -1
  }
  return -1
}
