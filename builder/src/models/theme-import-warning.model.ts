export type ThemeImportWarning = {
  code: 'missing-explicit-path' | 'derived-palette-shade'
  mode: 'light' | 'dark' | 'shared'
  path: string
  message: string
}
