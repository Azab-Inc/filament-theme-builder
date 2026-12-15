import type { ThemePresetId } from '@/models/theme-preset-id.model'
import type { ThemePresetPatch } from '@/models/theme-preset-patch.model'

export const THEME_PRESET_PATCHES_CORE: Pick<
  Record<ThemePresetId, ThemePresetPatch>,
  'default' | 'minimal' | 'soft' | 'sharp' | 'corporate'
> = {
  default: {},
  minimal: {
    palettes: { primary: { base: '#52525b' } },
    surfaces: {
      page: { light: '#ffffff', dark: '#09090b' },
      sidebar: { light: '#ffffff', dark: '#18181b' },
      topbar: { light: '#ffffff', dark: '#18181b' },
      card: { light: '#ffffff', dark: '#18181b' },
      elevated: { light: '#fafafa', dark: '#27272a' },
      input: { light: '#ffffff', dark: '#18181b' },
    },
    borders: {
      default: { light: '#e4e4e7', dark: '#27272a' },
      strong: { light: '#d4d4d8', dark: '#3f3f46' },
    },
    text: {
      primary: { light: '#18181b', dark: '#fafafa' },
      muted: { light: '#71717a', dark: '#a1a1aa' },
      disabled: { light: '#a1a1aa', dark: '#71717a' },
    },
    radius: 'none',
    shadow: 'none',
  },
  soft: {
    palettes: { primary: { base: '#f43f5e', darkBase: '#fb7185' } },
    surfaces: {
      page: { light: '#fff7f7', dark: '#1c1017' },
      sidebar: { light: '#ffffff', dark: '#241820' },
      topbar: { light: '#ffffff', dark: '#241820' },
      card: { light: '#ffffff', dark: '#241820' },
      elevated: { light: '#fff1f2', dark: '#2b1b25' },
      input: { light: '#ffffff', dark: '#241820' },
    },
    borders: {
      default: { light: '#fecdd3', dark: '#4c1d24' },
      strong: { light: '#fda4af', dark: '#7f1d1d' },
    },
    text: {
      primary: { light: '#3f1d24', dark: '#ffe4e6' },
      muted: { light: '#9f1239', dark: '#fda4af' },
      disabled: { light: '#fda4af', dark: '#9f1239' },
    },
    radius: 'lg',
    shadow: 'md',
  },
  sharp: {
    palettes: { primary: { base: '#0f766e', darkBase: '#2dd4bf' } },
    surfaces: {
      page: { light: '#ffffff', dark: '#0b0f10' },
      sidebar: { light: '#f8fafc', dark: '#15191a' },
      topbar: { light: '#f8fafc', dark: '#15191a' },
      card: { light: '#ffffff', dark: '#15191a' },
      elevated: { light: '#f1f5f9', dark: '#1f2526' },
      input: { light: '#ffffff', dark: '#15191a' },
    },
    borders: {
      default: { light: '#94a3b8', dark: '#475569' },
      strong: { light: '#0f172a', dark: '#cbd5e1' },
    },
    text: {
      primary: { light: '#020617', dark: '#f8fafc' },
      muted: { light: '#475569', dark: '#94a3b8' },
      disabled: { light: '#94a3b8', dark: '#64748b' },
    },
    radius: 'none',
    borderWidth: 2,
    shadow: 'none',
  },
  corporate: {
    palettes: { primary: { base: '#1d4ed8', darkBase: '#60a5fa' } },
    surfaces: {
      page: { light: '#f8fafc', dark: '#0f172a' },
      sidebar: { light: '#ffffff', dark: '#1e293b' },
      topbar: { light: '#ffffff', dark: '#1e293b' },
      card: { light: '#ffffff', dark: '#1e293b' },
      elevated: { light: '#f1f5f9', dark: '#334155' },
      input: { light: '#ffffff', dark: '#1e293b' },
    },
    borders: {
      default: { light: '#cbd5e1', dark: '#334155' },
      strong: { light: '#94a3b8', dark: '#475569' },
    },
    text: {
      primary: { light: '#0f172a', dark: '#f1f5f9' },
      muted: { light: '#475569', dark: '#94a3b8' },
      disabled: { light: '#94a3b8', dark: '#64748b' },
    },
    radius: 'sm',
    shadow: 'md',
  },
}
