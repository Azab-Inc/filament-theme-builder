import type { ExportCssRule } from '@/models/export-css-rule.model'
import { parseExportCss } from '@/utils/export-css-parser'
import { sha256Hex } from '@/utils/sha256'

/** Custom definitions preserve arbitrary values; generated component rules always use @apply. */
export function renderTailwindCss(css: string): string {
  const definitions: Map<string, string> = new Map<string, string>()
  const rules: string[] = parseExportCss(css).map((rule: ExportCssRule): string => {
    const ordinary: number = rule.declarations.filter((declaration: ExportCssRule['declarations'][number]): boolean => !declaration.property.startsWith('--')).length
    // @apply sorts candidates: retain ordered fallbacks/shorthands as one utility body.
    if (rule.declarations.length > 1 && (ordinary === 0 || ordinary > 1 || rule.declarations.some((declaration: ExportCssRule['declarations'][number]): boolean => declaration.property === 'all'))) {
      const body: string = rule.declarations.map((declaration: ExportCssRule['declarations'][number]): string => `  ${declaration.property}: ${declaration.value}${declaration.important ? ' !important' : ''};`).join('\n')
      const name: string = `ftb-${ordinary === 0 ? 'tokens' : 'bundle'}-${sha256Hex(body)}`
      definitions.set(name, `@utility ${name} {\n${body}\n}`)
      return `${rule.selector} { @apply ${name}; }`
    }
    const utilities: string[] = rule.declarations.map((declaration: ExportCssRule['declarations'][number]): string => {
      if (/^[^\s\[\]{}'"\\;_]+$/.test(declaration.value)) return `[${declaration.property}:${declaration.value}]${declaration.important ? '!' : ''}`
      const key: string = `${declaration.property}\0${declaration.value}`
      const name: string = `ftb-${declaration.property.replace(/^-+/, '')}-${sha256Hex(key)}`
      definitions.set(name, `@utility ${name} { ${declaration.property}: ${declaration.value}; }`)
      return `${name}${declaration.important ? '!' : ''}`
    })
    return utilities.length ? `${rule.selector} { @apply ${utilities.join(' ')}; }` : ''
  })
  return ['/* Generated with Filament Theme Builder · Tailwind CSS 4 */', '/* Compile after importing the supported Filament theme. */', '', '/* Custom value utilities */', ...definitions.values(), '', '/* Theme component rules */', ...rules.filter(Boolean), ''].join('\n')
}
