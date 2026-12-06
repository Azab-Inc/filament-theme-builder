import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useThemeStore } from '@/stores/theme'
import type { ThemeStateCurrent } from '@/models/theme.model'
import { createThemeRegistry } from '@/registry/theme-registry'
import { guardThemeMutation } from '@/utils/theme-locks'

describe('central theme mutation result owner', (): void => {
  beforeEach((): void => { localStorage.clear(); setActivePinia(createPinia()) })

  it('reports a fully blocked direct edit and leaves the frozen effective value unchanged', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    expect((await store.lockValue('foundation.surfaces.page:light')).ok).toBe(true)
    const before: string = store.theme.foundations.surfaces.page.light
    store.setFoundation('surfaces.page.light', '#010203')
    expect(store.lastMutationResult.ok).toBe(false)
    expect(store.lastMutationResult.applied).toEqual([])
    expect(store.lastMutationResult.skipped).toEqual([{ identity: 'foundation.surfaces.page:light', reason: 'locked' }])
    expect(store.theme.foundations.surfaces.page.light).toBe(before)
  })

  it('reports deterministic mixed skips while applying unlocked group values', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    expect((await store.lockValue('foundation.surfaces.page:light')).ok).toBe(true)
    const result: ReturnType<typeof store.applyFoundationValues> = store.applyFoundationValues([
      { path: 'surfaces.page', mode: 'light', value: '#010203' },
      { path: 'surfaces.card', mode: 'light', value: '#040506' },
    ])
    expect(result.ok).toBe(true)
    expect(result.skipped).toEqual([{ identity: 'foundation.surfaces.page:light', reason: 'locked' }])
    expect(result.applied).toContain('foundation.surfaces.card:light')
    expect(store.lastMutationResult).toEqual(result)
  })

  it('counts a locked shade as skipped while base and unlocked derived peers apply', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    expect((await store.lockValue('foundation.palettes.primary.shades.500:light')).ok).toBe(true)
    store.setFoundation('palettes.primary.base', '#010203')
    expect(store.lastMutationResult.skipped).toContainEqual({ identity: 'foundation.palettes.primary.shades.500:light', reason: 'locked' })
    expect(store.lastMutationResult.applied).toContain('foundation.palettes.primary.base:light')
    expect(store.theme.foundations.palettes.primary.shades[500]).not.toBe('#010203')
  })

  it('reports locked deletion/reset attempts as fully skipped even when candidate inventory removes the field', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    expect(store.createUserColor('accent', '#123456').ok).toBe(true)
    expect((await store.lockValue('foundation.userTokens.colors.accent:light')).ok).toBe(true)
    const candidate: ThemeStateCurrent = JSON.parse(JSON.stringify(store.theme)) as ThemeStateCurrent
    delete candidate.foundations.userTokens.colors.accent
    const result: ReturnType<typeof guardThemeMutation> = guardThemeMutation(store.theme as unknown as ThemeStateCurrent, candidate, createThemeRegistry(), true)
    expect(result.result.ok).toBe(false)
    expect(result.result.skipped).toContainEqual({ identity: 'foundation.userTokens.colors.accent:light', reason: 'locked' })
    expect(candidate.foundations.userTokens.colors.accent).toBeUndefined()
  })

  it('snapshots resolved user-token values rather than their live reference expressions', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    expect(store.createUserColor('accent', '#123456').ok).toBe(true)
    store.setFoundation('surfaces.page.light', 'user.color.accent')
    const identity: string = 'foundation.surfaces.page:light'
    expect((await store.lockValue(identity)).ok).toBe(true)
    const entry: (typeof store.theme.locks.entries)[number] | undefined = store.theme.locks.entries.find(({ identity: candidate }: { identity: string }): boolean => candidate === identity)
    expect(entry?.value).toBe('#123456')
  })

  it('applies an unlocked dark palette shade while a light shade is locked', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    expect((await store.lockValue('foundation.palettes.primary.shades.500:light')).ok).toBe(true)
    const result: ReturnType<typeof store.applyRelayIntent> = store.applyRelayIntent({ schemaVersion: 1, kind: 'theme-intent', action: 'apply-values', target: { kind: 'values', changes: [{ identity: 'foundation.palettes.primary.shades.500:light', value: '#abcdef' }, { identity: 'foundation.palettes.primary.shades.500:dark', value: '#123456' }] } })
    expect(result.ok).toBe(true)
    expect(store.lastMutationResult.applied).toContain('foundation.palettes.primary.shades.500:dark')
  })
})
