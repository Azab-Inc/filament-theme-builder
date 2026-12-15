import type { ThemePresetId } from '@/models/theme-preset-id.model'
import type { ThemePresetPatch } from '@/models/theme-preset-patch.model'

export const THEME_PRESET_PATCHES_EXPRESSIVE: Pick<
  Record<ThemePresetId, ThemePresetPatch>,
  'midnight' | 'colorful' | 'compact'
> = {
  midnight: {
    palettes: { primary: { darkBase: '#a5b4fc' } },
    surfaces: {
      page: { light: '#eef2ff', dark: '#020617' },
      sidebar: { light: '#ffffff', dark: '#0b1120' },
      topbar: { light: '#ffffff', dark: '#0b1120' },
      card: { light: '#ffffff', dark: '#0b1120' },
      elevated: { light: '#e0e7ff', dark: '#111c34' },
      input: { light: '#ffffff', dark: '#0b1120' },
    },
    borders: {
      default: { light: '#c7d2fe', dark: '#1e293b' },
      strong: { light: '#a5b4fc', dark: '#334155' },
    },
    text: {
      primary: { light: '#1e1b4b', dark: '#e0e7ff' },
      muted: { light: '#4c1d95', dark: '#94a3b8' },
      disabled: { light: '#a5b4fc', dark: '#64748b' },
    },
    shadow: 'lg',
  },
  colorful: {
    palettes: {
      primary: { base: '#d946ef', darkBase: '#e879f9' },
      success: { base: '#10b981', darkBase: '#34d399' },
      warning: { base: '#f59e0b', darkBase: '#fbbf24' },
      danger: { base: '#f43f5e', darkBase: '#fb7185' },
      info: { base: '#06b6d4', darkBase: '#22d3ee' },
      gray: { base: '#78716c', darkBase: '#a8a29e' },
    },
    surfaces: {
      page: { light: '#fdf4ff', dark: '#1a0b1f' },
      sidebar: { light: '#ffffff', dark: '#241030' },
      topbar: { light: '#ffffff', dark: '#241030' },
      card: { light: '#ffffff', dark: '#241030' },
      elevated: { light: '#fae8ff', dark: '#2d1637' },
      input: { light: '#ffffff', dark: '#241030' },
    },
    borders: {
      default: { light: '#f5d0fe', dark: '#581c87' },
      strong: { light: '#e879f9', dark: '#7e22ce' },
    },
    text: {
      primary: { light: '#3b0764', dark: '#fae8ff' },
      muted: { light: '#86198f', dark: '#e879f9' },
      disabled: { light: '#d8b4fe', dark: '#a21caf' },
    },
    radius: 'lg',
    shadow: 'md',
  },
  compact: {
    palettes: { primary: { base: '#0d9488', darkBase: '#2dd4bf' } },
    spacing: { '2': 6, '3': 8, '4': 12, '6': 18, '8': 24 },
    density: 'compact',
    radius: 'sm',
    shadow: 'sm',
  },
}
