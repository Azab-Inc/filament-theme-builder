import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'
import { HEAVY_APP_TEST_TIMEOUT } from './support/heavy-app-timeout'
import { createPinia, setActivePinia } from 'pinia'
import { useThemeStore } from '@/stores/theme'
import { createDefaultThemeState } from '@/utils/foundation-defaults'

const storePath = resolve(process.cwd(), 'src/stores/theme.ts')

describe('theme store boundary', () => {
  it('keeps the Pinia façade focused and any-free', () => {
    const source = readFileSync(storePath, 'utf8')

    expect(source.split('\n').length).toBeLessThanOrEqual(101)
    expect(source).not.toMatch(/\bany\b/)
  })

  it('retains the public lifecycle and guarded action surface after orchestration extraction', { timeout: HEAVY_APP_TEST_TIMEOUT }, (): void => {
    localStorage.clear()
    setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const originalId: string = store.activeThemeId
    const created: ReturnType<typeof store.createTheme> = store.createTheme()
    expect(store.activeThemeId).toBe(created.id)
    store.setFoundation('surfaces.page.light', '#112233')
    store.undo()
    store.redo()
    const duplicated: ReturnType<typeof store.duplicateTheme> = store.duplicateTheme(originalId)
    expect(store.themes.some(({ id }: { id: string }): boolean => id === duplicated.id)).toBe(true)
    store.openTheme(originalId)
    expect(store.importFreshTheme({ operationId: 'a'.repeat(64), payloadDigest: 'b'.repeat(64), state: createDefaultThemeState(), name: 'Imported' }).ok).toBe(true)
    store.deleteTheme(duplicated.id)
    expect(store.themes.some(({ id }: { id: string }): boolean => id === duplicated.id)).toBe(false)
    expect(store.resetFoundation('surfaces.page.light')).toBeUndefined()
  })
})
