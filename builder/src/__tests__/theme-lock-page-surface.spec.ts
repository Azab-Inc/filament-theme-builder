import { describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useThemeStore } from '@/stores/theme'
import { renderFoundations } from '@/utils/vanilla-css-export-foundations'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeLockOperationResult } from '@/models/theme-lock-operation-result.model'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { deserializeTheme, serializeCanonicalTheme } from '@/utils/theme-serialization'
import { createThemeRegistry } from '@/registry/theme-registry'
import { sha256Hex } from '@/utils/sha256'
import { preserveThemeLocks } from '@/utils/theme-locks'

describe('page surface locks', (): void => {
  it('uses standard SHA-256 digests for lock integrity', (): void => {
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    expect(sha256Hex('é')).toBe('4a99557e4033c3539de2eb65472017cad5f9557f7a0625a09f1c3f6e2ba69c4c')
    expect(sha256Hex('a'.repeat(1000))).toBe('41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3')
  })
  it('records truthful inherited, generated, and runtime lock provenance', async (): Promise<void> => {
    localStorage.clear(); sessionStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setFoundation('surfaces.page.light', 'var(--gray-500)')
    expect((await store.lockFoundationValue('surfaces.page', 'light')).ok).toBe(true)
    expect(store.theme.locks.entries.find(({ identity }: { identity: string }): boolean => identity === 'foundation.surfaces.page:light')?.source).toMatchObject({ kind: 'inherited', path: 'surfaces.page.light' })
    expect((await store.lockValue('foundation.palettes.primary.shades.500:light')).ok).toBe(true)
    expect(store.theme.locks.entries.find(({ identity }: { identity: string }): boolean => identity === 'foundation.palettes.primary.shades.500:light')?.source.kind).toBe('generated')
  })
  it('snapshots light and dark values independently and blocks edits, reset, and history restores', async (): Promise<void> => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const lightBefore: string = store.theme.foundations.surfaces.page.light
    const darkBefore: string = store.theme.foundations.surfaces.page.dark

    await expect(store.lockFoundationValue('surfaces.page', 'light')).resolves.toMatchObject({ ok: true })
    await expect(store.lockFoundationValue('surfaces.page', 'dark')).resolves.toMatchObject({ ok: true })
    expect(store.theme.locks.entries[0]?.integrity).toMatchObject({ algorithm: 'SHA-256', digest: expect.stringMatching(/^[a-f0-9]{64}$/) })
    expect(store.setFoundationValue('surfaces.page', '#112233', 'light')).toMatchObject({ ok: false })
    expect(store.resetFoundationValue('surfaces.page', 'light')).toMatchObject({ ok: false })
    store.undo()
    store.redo()
    expect(store.theme.locks.entries.map(({ identity }: { identity: string }): string => identity)).toEqual(['foundation.surfaces.page:light', 'foundation.surfaces.page:dark'])

    expect(store.unlockFoundationValue('surfaces.page', 'light')).toMatchObject({ ok: true })
    expect(store.setFoundationValue('surfaces.page', '#112233', 'light')).toMatchObject({ ok: true })
    expect(store.theme.foundations.surfaces.page.light).toBe('#112233')
    const frozenDark: string = String(store.theme.locks.entries.find(({ identity }: { identity: string }): boolean => identity.endsWith(':dark'))?.value)
    expect(store.theme.foundations.surfaces.page.dark).toBe(frozenDark)
    expect(lightBefore).not.toBe('#112233')
    expect(store.unlockFoundationValue('surfaces.page', 'dark')).toMatchObject({ ok: true })
    expect(store.theme.foundations.surfaces.page.dark).toBe(frozenDark)
  })

  it('keeps the frozen value across history and records explicit provenance', async (): Promise<void> => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setFoundation('surfaces.page.light', '#112233')
    await store.lockFoundationValue('surfaces.page', 'light')
    store.undo()
    expect(store.theme.foundations.surfaces.page.light).toBe('#112233')
    expect(store.theme.locks.entries[0]?.source.kind).toBe('explicit')
  })

  it('keeps the locked effective value when its raw palette dependency changes', async (): Promise<void> => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    await store.lockFoundationValue('surfaces.page', 'light')
    const frozen: string = String(store.theme.locks.entries[0]?.value)
    store.setFoundation('palettes.gray.base', '#111111')
    expect(store.theme.foundations.surfaces.page.light).toBe(frozen)
    expect(store.theme.locks.entries[0]?.value).toBe(frozen)
  })

  it('locks a registered page variable as its resolved color while retaining provenance', async (): Promise<void> => {
    localStorage.clear(); sessionStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setFoundation('surfaces.page.light', 'var(--gray-50)')
    await store.lockFoundationValue('surfaces.page', 'light')
    const entry: (typeof store.theme.locks.entries)[number] = store.theme.locks.entries[0]!
    expect(entry.value).toBe(store.theme.foundations.palettes.gray.shades[50])
    expect(entry.value).not.toBe('var(--gray-50)')
    store.setFoundation('palettes.gray.base', '#111111')
    expect(store.theme.foundations.surfaces.page.light).toBe(entry.value)
    expect(renderFoundations(JSON.parse(JSON.stringify(store.theme)) as ThemeStateCurrent, 'light')).toContain(`background-color: ${entry.value}`)
  })

  it.each([
    ['surfaces.sidebar', 'var(--gray-800)'], ['surfaces.topbar', 'var(--gray-800)'], ['surfaces.card', 'var(--gray-800)'],
    ['surfaces.elevated', 'var(--gray-700)'], ['surfaces.input', 'var(--gray-800)'], ['borders.default', 'var(--gray-700)'],
    ['borders.strong', 'var(--gray-600)'], ['text.primary', 'var(--gray-50)'], ['text.muted', 'var(--gray-400)'], ['text.disabled', 'var(--gray-500)'],
  ] as const)('freezes registered default color %s as resolved CSS in both modes', async (path: string, value: string): Promise<void> => {
    localStorage.clear(); sessionStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    for (const mode of ['light', 'dark'] as const) {
      store.setFoundation(`${path}.${mode}`, value)
      await store.lockFoundationValue(path, mode)
      const entry: { value: unknown } = store.theme.locks.entries.find(({ identity }: { identity: string }): boolean => identity === `foundation.${path}:${mode}`)!
      expect(entry.value).toMatch(/^#/)
      store.setFoundation('palettes.gray.base', mode === 'light' ? '#111111' : '#eeeeee')
      expect(renderFoundations(JSON.parse(JSON.stringify(store.theme)) as ThemeStateCurrent, mode)).toContain(String(entry.value))
    }
  })

  it('keeps primary palette base and legacy color canonical when locked', async (): Promise<void> => {
    localStorage.clear(); sessionStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setPrimaryColor('#123456')
    await store.lockFoundationValue('palettes.primary.base', 'light')
    const entry: (typeof store.theme.locks.entries)[number] = store.theme.locks.entries.find(({ identity }: (typeof store.theme.locks.entries)[number]): boolean => identity === 'foundation.palettes.primary.base:light')!
    store.setPrimaryColor('#abcdef')
    expect(store.theme.foundations.palettes.primary.base).toBe(entry.value)
    expect(store.theme.colors.primary).toBe(entry.value)
    expect(renderFoundations(JSON.parse(JSON.stringify(store.theme)) as ThemeStateCurrent, 'light')).toContain(`--ftb-palette-primary-500: ${entry.value}`)
  })

  it('restores locked values immutably without mutating the prior candidate graph', async (): Promise<void> => {
    localStorage.clear(); sessionStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    await store.lockFoundationValue('surfaces.page', 'light')
    const previous: ThemeStateCurrent = JSON.parse(JSON.stringify(store.theme)) as ThemeStateCurrent
    const candidate: ThemeStateCurrent = JSON.parse(JSON.stringify(store.theme)) as ThemeStateCurrent
    candidate.foundations.surfaces.page.light = '#000000'
    const restored: ThemeStateCurrent = preserveThemeLocks(previous, candidate, true)
    expect(candidate.foundations.surfaces.page.light).toBe('#000000')
    expect(restored.foundations.surfaces.page.light).toBe(String(previous.locks.entries[0]?.value))
  })

  it('rejects invalid values when the guarded commit cannot be accepted', (): void => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const before: string = store.theme.foundations.surfaces.page.light
    expect(store.setFoundationValue('surfaces.page', 'not-a-color', 'light')).toMatchObject({ ok: false, error: 'invalid-operation' })
    expect(store.theme.foundations.surfaces.page.light).toBe(before)
  })

  it('rejects malformed schema-10 lock metadata without accepting the draft', (): void => {
    const state: ThemeStateCurrent = createDefaultCurrentThemeState()
    const malformed: unknown = { ...state, locks: { version: 1, entries: [{ identity: 'foundation.surfaces.page:light', mode: 'dark', value: 12, valueType: 'color', compatibility: 'filament-5.9', source: { kind: 'explicit', path: 'surfaces.page.light' }, integrity: { algorithm: 'SHA-256', digest: '0'.repeat(64) }, extra: true }] } }
    expect(deserializeTheme(malformed, createThemeRegistry())).toMatchObject({ valid: false })
  })

  it('rejects prototype-shaped, unsafe, and oversized composite lock metadata', (): void => {
    const state: ThemeStateCurrent = createDefaultCurrentThemeState()
    const inherited: Record<string, unknown> = Object.create({ version: 1, entries: [] }) as Record<string, unknown>
    const oversized: Record<string, unknown> = Object.fromEntries(Array.from({ length: 257 }, (_value: unknown, index: number): [string, number] => [`key${index}`, index]))
    const malformed: unknown = { ...state, locks: { version: 1, entries: [{ identity: 'foundation.typography.body:shared', mode: 'shared', value: oversized, valueType: 'composite', compatibility: 'filament-5.9', source: { kind: 'native', path: '../unsafe' }, integrity: { algorithm: 'SHA-256', digest: '0'.repeat(64) } }] } }
    expect(deserializeTheme({ ...state, locks: inherited }, createThemeRegistry())).toMatchObject({ valid: false })
    expect(deserializeTheme(malformed, createThemeRegistry())).toMatchObject({ valid: false })
  })

  it('round-trips schema-10 lock metadata with exact canonical record keys', async (): Promise<void> => {
    localStorage.clear(); sessionStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    await store.lockFoundationValue('surfaces.page', 'light')
    const canonical: ReturnType<typeof serializeCanonicalTheme> = serializeCanonicalTheme(store.theme)
    expect(Object.keys(canonical).sort()).toEqual(['borderEdges', 'branding', 'charts', 'colors', 'customCss', 'foundations', 'icons', 'locks', 'modeLinks', 'overrides', 'padding', 'rawOverrides', 'schemaVersion', 'uniqueElementIds'].sort())
    expect(canonical.schemaVersion).toBe(11)
    expect(canonical.locks.version).toBe(1)
    expect(Object.keys(canonical.locks.entries[0]!).sort()).toEqual(['compatibility', 'identity', 'integrity', 'mode', 'source', 'value', 'valueType'].sort())
    expect(deserializeTheme(JSON.parse(JSON.stringify(canonical)), createThemeRegistry())).toMatchObject({ valid: true })
  })

  it.each(['identity', 'mode', 'valueType', 'source', 'integrity'] as const)('rejects malformed lock %s without changing the active draft', async (field: 'identity' | 'mode' | 'valueType' | 'source' | 'integrity'): Promise<void> => {
    localStorage.clear(); sessionStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore(); store.setFoundation('surfaces.page.light', '#123456'); await store.lockFoundationValue('surfaces.page', 'light')
    const before: string = JSON.stringify(store.theme); const malformed: ReturnType<typeof serializeCanonicalTheme> = serializeCanonicalTheme(store.theme); const entry: ReturnType<typeof serializeCanonicalTheme>['locks']['entries'][number] = malformed.locks.entries[0]!
    if (field === 'identity') entry.identity = 'theme.unsafe:shared'
    if (field === 'mode') entry.mode = 'dark'
    if (field === 'valueType') entry.valueType = 'boolean'
    if (field === 'source') entry.source = { kind: 'native', path: '../unsafe' }
    if (field === 'integrity') entry.integrity.digest = '0'.repeat(64)
    expect(deserializeTheme(malformed, createThemeRegistry())).toMatchObject({ valid: false })
    expect(JSON.stringify(store.theme)).toBe(before)
  })

  it('rejects identity and value-type mismatches before digest validation', (): void => {
    const state: ThemeStateCurrent = createDefaultCurrentThemeState()
    const mismatched: ThemeStateCurrent = JSON.parse(JSON.stringify(state)) as ThemeStateCurrent
    mismatched.locks.entries = [{
      identity: 'foundation.surfaces.page:light', mode: 'light', value: true, valueType: 'boolean', compatibility: 'filament-5.9',
      source: { kind: 'explicit', path: 'surfaces.page.light' }, integrity: { algorithm: 'SHA-256', digest: '0'.repeat(64) },
    }]
    expect(deserializeTheme(mismatched, createThemeRegistry())).toMatchObject({ valid: false })
  })

  it('verifies lock digests against canonical key order, not insertion order', async (): Promise<void> => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    await store.lockFoundationValue('surfaces.page', 'light')
    const entry: ThemeStateCurrent['locks']['entries'][number] = JSON.parse(JSON.stringify(store.theme.locks.entries[0])) as ThemeStateCurrent['locks']['entries'][number]
    const reordered: ThemeStateCurrent = JSON.parse(JSON.stringify(store.theme)) as ThemeStateCurrent
    reordered.locks.entries[0] = {
      integrity: entry.integrity, source: entry.source, compatibility: entry.compatibility, valueType: entry.valueType,
      value: entry.value, mode: entry.mode, identity: entry.identity,
    }
    expect(deserializeTheme(reordered, createThemeRegistry())).toMatchObject({ valid: true })
  })

  it('rejects tampered lock digests and values as a whole import', async (): Promise<void> => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    await store.lockFoundationValue('surfaces.page', 'light')
    const tampered: ThemeStateCurrent = JSON.parse(JSON.stringify(store.theme)) as ThemeStateCurrent
    tampered.locks.entries[0]!.value = '#000000'
    expect(deserializeTheme(tampered, createThemeRegistry())).toMatchObject({ valid: false })
  })

  it('does not apply an async lock after the active theme changes', async (): Promise<void> => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const pending: Promise<ThemeLockOperationResult> = store.lockFoundationValue('surfaces.page', 'light')
    store.createTheme()
    const result: ThemeLockOperationResult = await pending
    expect(result).toMatchObject({ ok: false, error: 'conflict' })
    expect(store.theme.locks.entries).toHaveLength(0)
  })

  it('reports a locked page surface as a skipped mixed-operation value', async (): Promise<void> => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()

    await expect(store.lockFoundationValue('surfaces.page', 'light')).resolves.toMatchObject({ ok: true })
    const result: ThemeLockOperationResult = store.applyFoundationValues([
      { path: 'surfaces.page', mode: 'light', value: '#112233' },
      { path: 'surfaces.sidebar', mode: 'light', value: '#223344' },
    ])

    expect(result).toMatchObject({ ok: true, skipped: [{ identity: 'foundation.surfaces.page:light', reason: 'locked' }] })
    expect(store.theme.foundations.surfaces.sidebar.light).toBe('#223344')
  })

  it('returns deterministic bulk results while skipping locked and unresolved entries', async (): Promise<void> => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    await store.lockFoundationValue('surfaces.page', 'light')
    const result: ThemeLockOperationResult = store.applyFoundationValues([
      { path: 'surfaces.page', mode: 'light', value: '#112233' },
      { path: 'surfaces.page', mode: 'dark', value: '#223344' },
      { path: 'surfaces.missing', mode: 'light', value: '#334455' },
      { path: 'surfaces.page', mode: 'light', value: '#445566' },
    ])
    expect(result).toEqual({
      ok: true,
      applied: ['foundation.surfaces.page:dark'],
      skipped: [
        { identity: 'foundation.surfaces.page:light', reason: 'locked' },
        { identity: 'foundation.surfaces.missing:light', reason: 'invalid' },
        { identity: 'foundation.surfaces.page:light', reason: 'locked' },
      ],
    })
  })

  it('persists locks through bootstrap and freezes the effective projection/export', async (): Promise<void> => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
    const first: ReturnType<typeof useThemeStore> = useThemeStore()
    await first.lockFoundationValue('surfaces.page', 'light')
    first.saveTheme()

    setActivePinia(createPinia())
    const restored: ReturnType<typeof useThemeStore> = useThemeStore()
    expect(restored.theme.locks.entries).toHaveLength(1)
    const frozen: string = String(restored.theme.locks.entries[0]?.value)
    expect(restored.previewFoundation('light').mappings.find(({ id }: { id: string }): boolean => id === 'surface.page')?.value).toBe(frozen)
    expect(renderFoundations(JSON.parse(JSON.stringify(restored.theme)) as ThemeStateCurrent, 'light')).toContain(`background-color: ${frozen}`)
  })
})
