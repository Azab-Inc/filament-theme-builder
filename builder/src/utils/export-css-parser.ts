import type { ExportCssRule } from '@/models/export-css-rule.model'

const MAX_EXPORT_BYTES: number = 1_048_576
const MAX_EXPORT_RULES: number = 4_096

export function parseExportCss(css: string): ExportCssRule[] {
  if (css.length > MAX_EXPORT_BYTES || new TextEncoder().encode(css).byteLength > MAX_EXPORT_BYTES) throw new Error('export_too_large')
  const source: string = withoutComments(css)
  const rules: ExportCssRule[] = []
  let offset: number = 0
  let declarationCount: number = 0
  while (source.slice(offset).trim()) {
    if (rules.length >= MAX_EXPORT_RULES) throw new Error('export_too_many_rules')
    const open: number = delimiter(source, offset, '{')
    if (open < 0) throw new Error('unsupported_css_rule')
    const selector: string = source.slice(offset, open).trim()
    if (!selector || selector.includes('@')) throw new Error('unsupported_css_at_rule')
    const close: number = delimiter(source, open + 1, '{}')
    if (close < 0 || source[close] !== '}') throw new Error('unsupported_nested_css')
    const declarations: ExportCssRule['declarations'] = []
    let position: number = open + 1
    while (source.slice(position, close).trim()) {
      const end: number = delimiter(source, position, ';}')
      if (end < 0 || end > close) throw new Error('invalid_export_declaration')
      const declaration: string = source.slice(position, end).trim()
      position = end + 1
      if (!declaration) continue
      const colon: number = delimiter(declaration, 0, ':')
      const property: string = declaration.slice(0, colon).trim()
      const raw: string = declaration.slice(colon + 1).trim()
      if (colon < 1 || !/^(?:--[A-Za-z0-9_-]+|-?[A-Za-z][A-Za-z0-9-]*)$/.test(property) || !raw) throw new Error('invalid_export_declaration')
      const important: boolean = /!important\s*$/i.test(raw)
      declarations.push({ property, value: raw.replace(/\s*!important\s*$/i, '').trim(), important })
      declarationCount += 1
      if (declarationCount > 8_192) throw new Error('export_too_many_declarations')
    }
    rules.push({ selector, declarations })
    offset = close + 1
  }
  return rules
}

function delimiter(source: string, start: number, stops: string): number {
  let quote: string | null = null
  let depth: number = 0
  for (let index: number = start; index < source.length; index += 1) {
    const character: string = source[index]!
    if (character === '\\') { index += 1; continue }
    if (quote) { if (character === quote) quote = null; continue }
    if (character === '"' || character === "'") { quote = character; continue }
    if (character === '(' || character === '[') { depth += 1; continue }
    if (character === ')' || character === ']') { depth -= 1; if (depth < 0) throw new Error('invalid_export_balance'); continue }
    if (depth === 0 && stops.includes(character)) return index
  }
  if (quote || depth !== 0) throw new Error('invalid_export_balance')
  return -1
}

function withoutComments(source: string): string {
  let output: string = ''
  let quote: string | null = null
  for (let index: number = 0; index < source.length; index += 1) {
    const character: string = source[index]!
    if (character === '\\') { output += source.slice(index, index + 2); index += 1; continue }
    if (quote) { output += character; if (character === quote) quote = null; continue }
    if (character === '"' || character === "'") { quote = character; output += character; continue }
    if (character === '/' && source[index + 1] === '*') {
      const end: number = source.indexOf('*/', index + 2)
      if (end < 0) throw new Error('invalid_export_comment')
      output += ' '
      index = end + 1
    } else output += character
  }
  return output
}
