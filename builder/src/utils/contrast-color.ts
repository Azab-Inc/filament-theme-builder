import type { ContrastRgb } from '@/models/contrast-rgb.model'
import type { PaletteName, PaletteShade, ResolvedFoundation, ThemeMode } from '@/models/foundations.model'
import { PALETTE_SHADES } from '@/models/foundations.model'
import { resolveTrustedColorReference } from '@/registry/tailwind-color-catalog'
import { parseOklchColor } from '@/utils/oklch-color'
import { resolvePaletteShade } from '@/utils/theme-store-palettes'

const PALETTE_REFERENCE: RegExp = /^var\(--(?:ftb-palette-)?(primary|success|warning|danger|info|gray)-(50|100|200|300|400|500|600|700|800|900|950)\)$/

export function parseContrastColor(value: string, foundation: ResolvedFoundation, mode: ThemeMode): ContrastRgb | null {
  return parseColorValue(value.trim(), foundation, mode, 0)
}

function parseColorValue(value: string, foundation: ResolvedFoundation, mode: ThemeMode, depth: number): ContrastRgb | null {
  if (depth > 2) return null
  if (value.toLowerCase() === 'transparent') return null
  const hex: RegExpExecArray | null = /^#([\da-f]{6})([\da-f]{2})?$/i.exec(value)
  if (hex) {
    if (hex[2] !== undefined && hex[2].toLowerCase() !== 'ff') return null
    return {
      r: Number.parseInt(hex[1]!.slice(0, 2), 16),
      g: Number.parseInt(hex[1]!.slice(2, 4), 16),
      b: Number.parseInt(hex[1]!.slice(4, 6), 16),
    }
  }
  if (value.toLowerCase().startsWith('oklch(')) return parseOklchColor(value)
  const paletteReference: RegExpExecArray | null = PALETTE_REFERENCE.exec(value)
  if (paletteReference) {
    const name: PaletteName = paletteReference[1] as PaletteName
    const shade: number = Number(paletteReference[2])
    if (!PALETTE_SHADES.includes(shade as PaletteShade)) return null
    const resolved: string = resolvePaletteShade(foundation.palettes[name], shade as PaletteShade, mode)
    return parseColorValue(resolved, foundation, mode, depth + 1)
  }
  const trusted: string | null = resolveTrustedColorReference(value)
  if (trusted && trusted !== value) return parseColorValue(trusted, foundation, mode, depth + 1)
  return null
}
