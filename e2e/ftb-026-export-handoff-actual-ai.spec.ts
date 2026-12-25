import { expect, test, type Page, type Request } from '@playwright/test'
import { createHash } from 'node:crypto'
import { mkdtempSync } from 'node:fs'
import { resolve } from 'node:path'
import { refreshFtb056Auth, resetFtb056Preview } from './support/ftb-056-text-fixture'
import { runPairedScenario } from './support/actual-ai-scenario'
import { launchActualAi, readActualAiPhaseEvents, readActualAiPreflight, writeActualAiEvidence, type ActualAiPreflightInput } from './support/actual-ai-client'

const model: string = process.env.FTB_MCP_TEST_MODEL ?? ''
test.skip(process.env.FTB_RUN_ACTUAL_AI !== '1' || process.env.COMPOSE_E2E !== '1', 'Explicitly approved actual-client Compose test only')

test('the approved model reads all export handoff formats through paired MCP without mutating the draft', async ({ page }: { page: Page }): Promise<void> => {
  test.setTimeout(420_000)
  expect(model).toMatch(/^(?:opencode|opencode-go)\/[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}$/)
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  await page.getByRole('tab', { name: 'Branding', exact: true }).click()
  await page.getByLabel('App name', { exact: true }).fill('MCP AI Draft')
  await page.getByLabel('Logo height', { exact: true }).fill('3rem')
  await page.getByLabel('Content width', { exact: true }).selectOption('5xl')
  await page.getByLabel('Sidebar behavior', { exact: true }).selectOption('fully-collapsible')
  await page.getByLabel('Filament topbar visibility', { exact: true }).selectOption('disabled')
  await page.getByRole('tab', { name: 'Foundations', exact: true }).click()
  await page.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation', { exact: true }).selectOption('disabled')
  await page.getByRole('tab', { name: 'Icons', exact: true }).click()
  await page.getByLabel('Icon pack', { exact: true }).selectOption('solid')
  await page.getByLabel('Products semantic icon override', { exact: true }).selectOption('heroicon-o-cube')
  const saved: () => Promise<string> = (): Promise<string> => page.evaluate((): string => localStorage.getItem(`ftb-theme:${sessionStorage.getItem('ftb-theme-active')}`) ?? '')
  await expect.poll(saved).toContain('MCP AI Draft')
  const before: string = await saved()
  await page.getByLabel('Theme tools', { exact: true }).click()
  await page.getByRole('button', { name: 'Pair local client' }).click()
  const pairing: string = (await page.getByTestId('pairing-id').textContent())?.trim() ?? ''
  const preflight: ActualAiPreflightInput = await readActualAiPreflight(page, pairing)
  const directory: string = mkdtempSync(resolve('.git/ftb-026-client-'))
  console.log('Private evidence:', directory)
  const sources: Map<string, string> = new Map<string, string>()
  page.on('request', (request: Request): void => {
    if (!request.url().includes('/local-theme/relay/operations/') || !request.url().endsWith('/result') || request.method() !== 'POST') return
    try {
      const body: unknown = request.postDataJSON()
      if (!body || typeof body !== 'object' || !('json' in body) || typeof body.json !== 'string') return
      const parsed: unknown = JSON.parse(body.json)
      if (!parsed || typeof parsed !== 'object' || !('export' in parsed) || !parsed.export || typeof parsed.export !== 'object') return
      const result: Record<string, unknown> = parsed.export as Record<string, unknown>
      const text: unknown = result.output === 'guidance' ? result.guidance : result.php
      if (typeof result.output !== 'string' || typeof text !== 'string') return
      const key: string = result.output === 'guidance' ? `guidance:${String(result.syntax)}:${String(result.strategy)}` : result.output
      sources.set(key, text)
    } catch { /* Non-handoff notices are outside this bounded receipt collection. */ }
  })
  const goal: string = 'Read all export handoff formats through paired MCP without changing any theme.'
  const prompt: string = `Use only filament-theme-builder_local_theme_pair, filament-theme-builder_local_theme_export, and filament-theme-builder_local_theme_operation_status. Pair with pairing_id ${pairing}; wait for browser approval. Theme ID ${preflight.activeThemeId}. ${goal} Request exactly these exports in order: format panel-provider-snippet; format panel-provider-example; format installation-guidance with no syntax or strategy; format installation-guidance with syntax tailwind and strategy fully-explicit. Reuse each operation_id and poll until approved before the next request; never duplicate a pending operation. Verify every result reports the requested output, theme and filename, and report the text byte counts. Do not import, set, reset, edit files, delegate, or make other changes. Stop on any rejection.`
  const ai: ReturnType<typeof launchActualAi> = launchActualAi(prompt, directory, preflight, undefined, { model, maxAttempts: 1, agent: 'build', normalAgent: true, goal, scenarioId: 'ftb-026-export-handoff', criterion: 'export-handoff-mcp-read-only' })
  try {
    const approvals: Awaited<ReturnType<typeof runPairedScenario>> = await runPairedScenario(page, ai, pairing, 'read-only')
    expect(approvals.approvedOperationIds).toEqual([])
    const phases: Record<string, unknown>[] = readActualAiPhaseEvents(ai.phasePath)
    const receipts: Record<string, unknown>[] = [...new Map(phases.filter((event: Record<string, unknown>): boolean => Boolean(event.handoffExportRead)).map((event: Record<string, unknown>): [string, Record<string, unknown>] => [String(event.operationId), event.handoffExportRead as Record<string, unknown>])).values()]
    const calls: unknown[] = phases.filter((event: Record<string, unknown>): boolean => event.phase === 'tool_call' && event.tool === 'filament-theme-builder_local_theme_export').map((event: Record<string, unknown>): unknown => event.args)
    expect(calls).toEqual([
      expect.objectContaining({ theme_id: preflight.activeThemeId, format: 'panel-provider-snippet' }),
      expect.objectContaining({ theme_id: preflight.activeThemeId, format: 'panel-provider-example' }),
      expect.objectContaining({ theme_id: preflight.activeThemeId, format: 'installation-guidance' }),
      expect.objectContaining({ theme_id: preflight.activeThemeId, format: 'installation-guidance', syntax: 'tailwind', strategy: 'fully-explicit' }),
    ])
    expect([...sources.keys()].sort()).toEqual(['complete-example', 'guidance:tailwind:fully-explicit', 'guidance:vanilla:minimal', 'snippet'])
    expect(receipts.length).toBeGreaterThanOrEqual(3)
    for (const receipt of receipts) {
      const key: string = receipt.output === 'guidance' ? `guidance:${String(receipt.syntax)}:${String(receipt.strategy)}` : String(receipt.output)
      const text: string = sources.get(key) ?? ''
      expect(text.length).toBeGreaterThan(0)
      expect(receipt).toMatchObject({ themeId: preflight.activeThemeId, output: receipt.output, textBytes: Buffer.byteLength(text), textSha256: createHash('sha256').update(text).digest('hex') })
    }
    const snippet: string = sources.get('snippet') ?? ''
    expect(snippet).toContain("->brandName('MCP AI Draft')")
    expect(snippet).toContain('->topNavigation(false)')
    expect(snippet).toContain('->topbar(false)')
    expect(snippet).toContain('->icons([')
    expect(snippet).not.toContain('ftb_branding')
    const example: string = sources.get('complete-example') ?? ''
    expect(example).toContain('class AdminPanelProvider extends PanelProvider')
    expect(example).toContain('EXAMPLE ONLY')
    expect(example).toContain("->brandName('MCP AI Draft')")
    const guidance: string = sources.get('guidance:vanilla:minimal') ?? ''
    expect(guidance).toContain('Vanilla CSS')
    expect(guidance).toContain('public/images/branding/')
    expect(guidance).toContain('->topNavigation(false)')
    const tailwind: string = sources.get('guidance:tailwind:fully-explicit') ?? ''
    expect(tailwind).toContain('Tailwind CSS 4')
    expect(tailwind).toContain('Fully Explicit')
    expect(phases.filter((event: Record<string, unknown>): boolean => event.tool === 'filament-theme-builder_local_theme_import_preview')).toEqual([])
    expect(phases.filter((event: Record<string, unknown>): boolean => event.phase === 'tool_call' && event.tool === 'filament-theme-builder_local_theme_token_operation')).toEqual([])
    expect(await saved()).toBe(before)
  } finally {
    if (ai.child.exitCode === null) ai.child.kill('SIGTERM')
    writeActualAiEvidence(directory, { model, phases: readActualAiPhaseEvents(ai.phasePath), sourceKeys: [...sources.keys()], final: await saved(), before })
  }
})
