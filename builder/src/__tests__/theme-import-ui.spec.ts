import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useThemeStore } from '@/stores/theme'
import { useThemeImport } from '@/composables/use-theme-import'

const json: string = '{"schemaVersion":1,"colors":{"primary":"#123456"}}'
const file: (name: string, text?: string) => File = (name: string, text: string = json): File => new File([text], name, { type: 'application/json' })

describe('theme import UI flow', () => {
  beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })
  afterEach(() => vi.restoreAllMocks())

  it('rejects oversized files before reading their contents', async () => {
    const model: ReturnType<typeof useThemeImport> = useThemeImport(useThemeStore())
    const large: File = { name: 'large.json', size: 1_048_577, arrayBuffer: vi.fn() } as unknown as File
    await model.chooseFile(large)
    expect(large.arrayBuffer).not.toHaveBeenCalled()
    expect(model.state.error).toContain('1 MiB')
  })

  it('reads a file exactly at the 1 MiB limit', async () => {
    const model: ReturnType<typeof useThemeImport> = useThemeImport(useThemeStore())
    const bytes: Uint8Array = new TextEncoder().encode(json)
    const exact: File = { name: 'exact.json', size: 1_048_576, arrayBuffer: vi.fn(async (): Promise<ArrayBuffer> => bytes.buffer as ArrayBuffer) } as unknown as File
    await model.chooseFile(exact)
    expect(exact.arrayBuffer).toHaveBeenCalledOnce()
    expect(model.state.preview?.byteLength).toBe(bytes.byteLength)
  })

  it('does not mutate themes when preview is cancelled', async () => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const initial: number = store.themes.length
    const model: ReturnType<typeof useThemeImport> = useThemeImport(store)
    await model.chooseFile(file('legacy.json'))
    expect(model.state.preview?.migrationPath).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    expect(store.themes).toHaveLength(initial)
    model.cancel()
    expect(store.themes).toHaveLength(initial)
    expect(model.state.preview).toBeNull()
  })

  it('shows the canonical v9 target in the visible import summary for legacy and current documents', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const model: ReturnType<typeof useThemeImport> = useThemeImport(store)
    await model.chooseFile(file('legacy.json'))
    expect(model.state.preview?.summary[0]).toBe('Imported schema v1 as v11')
    model.cancel()
    await model.chooseFile(file('current.json', JSON.stringify(store.theme)))
    expect(model.state.preview?.summary[0]).toBe('Imported schema v11 as v11')
  })

  it.each([
    ['malformed JSON', '{'],
    ['migration failure', '{"schemaVersion":9,"colors":{"primary":"#123456"}}'],
  ])('reports a safe %s error without mutating themes', async (_label, contents) => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const initial: number = store.themes.length
    const model: ReturnType<typeof useThemeImport> = useThemeImport(store)
    await model.chooseFile(file('invalid.json', contents))
    expect(model.state.error).toBeTruthy()
    expect(model.state.preview).toBeNull()
    expect(store.themes).toHaveLength(initial)
  })

  it('requires confirmation to create and open a fresh theme', async () => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const model: ReturnType<typeof useThemeImport> = useThemeImport(store)
    await model.chooseFile(file('legacy.json'))
    model.setName('Imported theme')
    const result: Awaited<ReturnType<typeof model.confirm>> = await model.confirm()
    expect(result).toMatchObject({ ok: true, record: { name: 'Imported theme' } })
    expect(store.activeThemeName).toBe('Imported theme')
  })
})
