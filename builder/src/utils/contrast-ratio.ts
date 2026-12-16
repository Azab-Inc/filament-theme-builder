import type { ContrastRgb } from '@/models/contrast-rgb.model'

export function contrastRatio(foreground: ContrastRgb, background: ContrastRgb): number {
  const foregroundLuminance: number = relativeLuminance(foreground)
  const backgroundLuminance: number = relativeLuminance(background)
  return (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05)
}

function relativeLuminance(color: ContrastRgb): number {
  return 0.2126 * linearChannel(color.r) + 0.7152 * linearChannel(color.g) + 0.0722 * linearChannel(color.b)
}

function linearChannel(channel: number): number {
  const value: number = channel / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}
