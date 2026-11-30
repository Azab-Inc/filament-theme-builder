import type { ThemeLockMode } from '@/models/theme-lock-mode.model'

export type ThemeValueLockProps = {
  path: string
  identity?: string
  mode: ThemeLockMode
  label: string
}
