import { expect, test, type Page, type Request } from '@playwright/test'
import { createHash } from 'node:crypto'
import { mkdtempSync } from 'node:fs'
import { resolve } from 'node:path'
import { refreshFtb056Auth, resetFtb056Preview, switchFtb056Mode } from './support/ftb-056-text-fixture'
import { runPairedScenario } from './support/actual-ai-scenario'
import { launchActualAi, readActualAiPhaseEvents, readActualAiPreflight, writeActualAiEvidence, type ActualAiPreflightInput } from './support/actual-ai-client'
import { compileExportTailwind } from './support/theme-export-consumer'

const model: string = 'opencode-go/gpt-5.6-luna'
test.skip(process.env.FTB_RUN_ACTUAL_AI !== '1' || process.env.COMPOSE_E2E !== '1', 'Explicitly approved actual-client Compose test only')

test('Luna reads all CSS syntax/strategy combinations through paired MCP without mutating the draft', async ({ page }: { page: Page }): Promise<void> => {
  test.setTimeout(420_000)
  expect(process.env.FTB_MCP_TEST_MODEL).toBe(model)
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  await page.getByRole('tab', { name: 'Components', exact: true }).click()
  await page.getByLabel('Chart line tension', { exact: true }).fill('0.25')
  await page.getByLabel('Chart grid color', { exact: true }).fill('#123456')
  await page.getByRole('combobox', { name: 'Chart point style', exact: true }).selectOption('triangle')
  await switchFtb056Mode(page, 'Dark')
  await page.getByLabel('Chart line tension', { exact: true }).fill('0.75')
  await page.getByLabel('Chart grid color', { exact: true }).fill('#abcdef')
  await switchFtb056Mode(page, 'Light')
  const saved: () => Promise<string> = (): Promise<string> => page.evaluate((): string => localStorage.getItem(`ftb-theme:${sessionStorage.getItem('ftb-theme-active')}`) ?? '')
  await expect.poll(saved).toContain('"darkValue":0.75')
  const before: string = await saved()
  await page.getByLabel('Theme tools', { exact: true }).click()
  await page.getByRole('button', { name: 'Pair local client' }).click()
  const pairing: string = (await page.getByTestId('pairing-id').textContent())?.trim() ?? ''
  const preflight: ActualAiPreflightInput = await readActualAiPreflight(page, pairing)
  const directory: string = mkdtempSync(resolve('.git/ftb-025-client-'))
  console.log('Private evidence:', directory)
  const sources: Map<string, string> = new Map<string, string>()
  page.on('request', (request: Request): void => {
    if (!request.url().includes('/local-theme/relay/operations/') || !request.url().endsWith('/result') || request.method() !== 'POST') return
    try {
      const body: unknown = request.postDataJSON()
      if (!body || typeof body !== 'object' || !('json' in body) || typeof body.json !== 'string') return
      const parsed: unknown = JSON.parse(body.json)
      if (!parsed || typeof parsed !== 'object' || !('export' in parsed) || !parsed.export || typeof parsed.export !== 'object') return
      const result: object & Record<'syntax' | 'strategy' | 'css', unknown> = parsed.export as object & Record<'syntax' | 'strategy' | 'css', unknown>
      if (typeof result.css === 'string') sources.set(`${result.syntax}:${result.strategy}`, result.css)
    } catch { /* Non-export notices are outside this bounded receipt collection. */ }
  })
  const goal: string = 'Read canonical JSON and all four CSS syntax/strategy exports through paired MCP, without changing any theme.'
  const prompt: string = `Use only filament-theme-builder_local_theme_pair, filament-theme-builder_local_theme_export, and filament-theme-builder_local_theme_operation_status. Pair with pairing_id ${pairing}; wait for browser approval. Theme ID ${preflight.activeThemeId}. ${goal} First export canonical JSON without format or strategy. Then request exactly these format/strategy pairs, in order: vanilla/minimal, vanilla/fully-explicit, tailwind/minimal, tailwind/fully-explicit. Reuse each operation_id and poll until approved before the next request; never duplicate a pending operation. Verify every CSS result identifies the requested syntax, strategy and theme, and reports errors/warnings. Report the four source byte counts. Do not import, set, reset, edit files, delegate, or make other changes. Stop on any rejection.`
  const ai: ReturnType<typeof launchActualAi> = launchActualAi(prompt, directory, preflight, undefined, { model, maxAttempts: 1, agent: 'build', normalAgent: true, goal, scenarioId: 'ftb-025-theme-export', criterion: 'css-export-syntax-strategy-read-only' })
  try {
    const approvals: Awaited<ReturnType<typeof runPairedScenario>> = await runPairedScenario(page, ai, pairing, 'read-only')
    expect(approvals.approvedOperationIds).toEqual([])
    const phases: Record<string, unknown>[] = readActualAiPhaseEvents(ai.phasePath)
    const receipts: Record<string, unknown>[] = [...new Map(phases.filter((event: Record<string, unknown>): boolean => Boolean(event.cssExportRead)).map((event: Record<string, unknown>): [string, Record<string, unknown>] => [String(event.operationId), event.cssExportRead as Record<string, unknown>])).values()]
    const calls: unknown[] = phases.filter((event: Record<string, unknown>): boolean => event.phase === 'tool_call' && event.tool === 'filament-theme-builder_local_theme_export').map((event: Record<string, unknown>): unknown => event.args)
    expect(calls).toEqual([expect.objectContaining({ theme_id: preflight.activeThemeId }), ...['vanilla:minimal', 'vanilla:fully-explicit', 'tailwind:minimal', 'tailwind:fully-explicit'].map((key: string): unknown => expect.objectContaining({ theme_id: preflight.activeThemeId, format: key.split(':')[0], strategy: key.split(':')[1] }))])
    expect(receipts).toHaveLength(4)
    for (const receipt of receipts) {
      const key: string = `${receipt.syntax}:${receipt.strategy}`
      const css: string = sources.get(key) ?? ''
      expect(css.length).toBeGreaterThan(0)
      expect(receipt).toMatchObject({ themeId: preflight.activeThemeId, errorCount: 0, warningCount: 0, cssBytes: Buffer.byteLength(css), cssSha256: createHash('sha256').update(css).digest('hex') })
      const compiled: string = receipt.syntax === 'tailwind' ? compileExportTailwind(css) : css
      expect(compiled).toContain('--chart-line-tension: 0.25')
      expect(compiled).toContain('--chart-line-tension: 0.75')
      expect(compiled).toContain('--chart-point-style: triangle')
    }
    expect(phases.filter((event: Record<string, unknown>): boolean => event.tool === 'filament-theme-builder_local_theme_import_preview')).toEqual([])
    expect(phases.filter((event: Record<string, unknown>): boolean => event.phase === 'tool_call' && event.tool === 'filament-theme-builder_local_theme_token_operation')).toEqual([])
    expect(await saved()).toBe(before)
  } finally {
    if (ai.child.exitCode === null) ai.child.kill('SIGTERM')
    writeActualAiEvidence(directory, { model, phases: readActualAiPhaseEvents(ai.phasePath), sourceKeys: [...sources.keys()], final: await saved(), before })
  }
})
