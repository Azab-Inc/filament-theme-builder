import type { ContrastRgb } from '@/models/contrast-rgb.model'

const OKLCH_PATTERN: RegExp = /^oklch\(\s*([\d.]+)%\s+([\d.]+)\s+(none|[\d.]+)\s*\)$/i

export function parseOklchColor(value: string): ContrastRgb | null {
  const match: RegExpExecArray | null = OKLCH_PATTERN.exec(value.trim())
  if (!match) return null
  const lightness: number = Number(match[1]) / 100
  const chroma: number = Number(match[2])
  const hue: number = match[3]!.toLowerCase() === 'none' ? 0 : Number(match[3])
  if (![lightness, chroma, hue].every((part: number): boolean => Number.isFinite(part))) return null
  return oklchToRgb(lightness, chroma, hue)
}

function oklchToRgb(lightness: number, chroma: number, hue: number): ContrastRgb {
  const radians: number = (hue * Math.PI) / 180
  const a: number = chroma * Math.cos(radians)
  const b: number = chroma * Math.sin(radians)
  const lPrime: number = lightness + 0.3963377774 * a + 0.2158037573 * b
  const mPrime: number = lightness - 0.1055613458 * a - 0.0638541728 * b
  const sPrime: number = lightness - 0.0894841775 * a - 1.291485548 * b
  const l: number = lPrime ** 3
  const m: number = mPrime ** 3
  const s: number = sPrime ** 3
  const linearRed: number = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
  const linearGreen: number = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
  const linearBlue: number = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  return { r: encodeChannel(linearRed) * 255, g: encodeChannel(linearGreen) * 255, b: encodeChannel(linearBlue) * 255 }
}

function encodeChannel(value: number): number {
  const clamped: number = Math.min(1, Math.max(0, value))
  return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055
}
