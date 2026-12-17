import { expect, test, type Browser, type Page, type Request, type Response } from '@playwright/test'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { builderBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'
import {
  awaitAiPhase,
  captureSanitizedFailure,
  finishActualAi,
  launchActualAi,
  readActualAiPhaseEvents,
  readActualAiPreflight,
  sanitizeTranscriptTail,
  summarizeActualAiOutput,
  writeActualAiEvidence,
  type ActualAiPreflightInput,
} from './support/actual-ai-client'

test.skip(process.env.FTB_RUN_ACTUAL_AI !== '1', 'Explicit actual-AI verification only; consumes model quota.')

type ActualAiPhaseEvent = {
  phase?: unknown
  tool?: unknown
  callId?: unknown
  operationId?: unknown
  status?: unknown
  errorCategory?: unknown
  args?: { action?: unknown; target?: Record<string, unknown>; mode?: unknown; value?: unknown; operation_id?: unknown; theme_id?: unknown }
  coverageRead?: {
    targetKind?: unknown
    mode?: unknown
    provenance?: unknown
    effectiveNull?: unknown
    schema?: unknown
    minimumSupportedFilament?: unknown
    latestTestedFilament?: unknown
    entryCount?: unknown
    uniqueEntryCount?: unknown
    counts?: { total?: unknown; supported?: unknown; partial?: unknown; missing?: unknown }
    gate?: { objectiveReady?: unknown; blockingCount?: unknown; blockingIdCount?: unknown }
  }
  mutationResult?: { applied?: unknown; skipped?: unknown; ok?: unknown }
}

const goal: string = 'Use the native Filament Theme Builder MCP tools to read the canonical coverage manifest through the paired browser, confirm its counts and blocked gate, and verify that coverage mutation is rejected without changing theme state.'

async function activeThemeId(page: Page): Promise<string> {
  return page.evaluate((): string => sessionStorage.getItem('ftb-theme-active') ?? localStorage.getItem('ftb-theme-active') ?? '')
}

async function activeThemeState(page: Page): Promise<string> {
  return page.evaluate((): string => {
    const activeId: string = sessionStorage.getItem('ftb-theme-active') ?? localStorage.getItem('ftb-theme-active') ?? ''
    return localStorage.getItem(`ftb-theme:${activeId}`) ?? ''
  })
}

function operationIdForCall(events: ReadonlyArray<ActualAiPhaseEvent>, call: ActualAiPhaseEvent): string | undefined {
  const result: ActualAiPhaseEvent | undefined = events.find((event: ActualAiPhaseEvent): boolean => event.phase === 'tool' && event.tool === call.tool && event.callId === call.callId && typeof event.operationId === 'string')
  return typeof result?.operationId === 'string' ? result.operationId : undefined
}

test('actual selected model reads the canonical coverage manifest and observes read-only mutation denial', async ({ browser }: { browser: Browser }): Promise<void> => {
  test.setTimeout(600_000)
  const runDirectory: string = mkdtempSync(resolve('.git/ftb-actual-coverage-'))
  const evidenceDirectory: string = resolve('docs/verification/ftb-032')
  mkdirSync(evidenceDirectory, { recursive: true })
  const page: Page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
  let ai: ReturnType<typeof launchActualAi> | undefined
  const startedAt: number = Date.now()
  try {
    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    await page.getByLabel('Theme tools', { exact: true }).click()
    await page.getByRole('button', { name: 'Pair local client' }).click()
    const pairingId: string = (await page.getByTestId('pairing-id').textContent())?.trim() ?? ''
    expect(pairingId).toMatch(/^[a-f0-9]{64}$/)
    const themeId: string = await activeThemeId(page)
    expect(themeId).not.toBe('')
    const beforeState: string = await activeThemeState(page)
    const preflight: ActualAiPreflightInput = await readActualAiPreflight(page, pairingId)
    const prompt: string = `Pairing ID: ${pairingId}.
Use theme_id "${themeId}" for the coverage read and rejected mutation operations.

Use only the native filament-theme-builder MCP tools, in this exact order:
1. Call filament-theme-builder_local_theme_pair with the pairing ID and wait until approved.
2. Call filament-theme-builder_local_theme_token_operation with action "discover". If the response is pending, poll filament-theme-builder_local_theme_operation_status with the exact operation_id until it is approved, then confirm coverage_manifest advertises target kind "coverage" with read-only actions only.
3. Call the same tool with action "read", theme_id "${themeId}", and target {"kind":"coverage"}. Do not pass mode. Poll filament-theme-builder_local_theme_operation_status with the exact operation_id until it is approved; report the schema, minimum and latest tested Filament versions, 134 entry count, counts, and blocked 1.0 gate.
4. Attempt one mutation with action "set", theme_id "${themeId}", target {"kind":"coverage"}, and value "#123456". Poll filament-theme-builder_local_theme_operation_status with the exact operation_id until terminal and report that the read-only coverage target was rejected. Do not approve any import or change any theme state.
5. Report only observed tool results. Do not call the task tool or any subagent/agent tool. Do not edit files, run shell commands, create themes, or change any setting.`
    ai = launchActualAi(prompt, runDirectory, preflight, undefined, { agent: 'build', goal, normalAgent: true, scenarioId: 'ftb-032-coverage-manifest', criterion: 'coverage-read-only-discovery-and-read' })
    const pendingPair: Record<string, unknown> = await awaitAiPhase(ai, (event: Record<string, unknown>): boolean => event.tool === 'filament-theme-builder_local_theme_pair' && event.status === 'pending')
    expect(pendingPair.pairingId).toBe(pairingId)
    const approvalRequest: Promise<Request> = page.waitForRequest((request: Request): boolean => request.url().endsWith(`/pairings/${pairingId}/approve`))
    const approvalResponse: Promise<Response> = page.waitForResponse((response: Response): boolean => response.url().endsWith(`/pairings/${pairingId}/approve`))
    await page.getByRole('button', { name: 'Approve pairing' }).click()
    expect((await approvalResponse).status()).toBe(200)
    expect((await approvalRequest).postDataJSON()).toMatchObject({ version: 1 })
    await expect(page.getByRole('status').filter({ hasText: 'Local client connected.' })).toBeVisible({ timeout: 30_000 })
    await awaitAiPhase(ai, (event: Record<string, unknown>): boolean => event.tool === 'filament-theme-builder_local_theme_pair' && event.status === 'approved')
    await finishActualAi(ai, 180_000)
    expect(ai.child.exitCode).toBe(0)

    const allEvents: Record<string, unknown>[] = readActualAiPhaseEvents(ai.phasePath)
    const phaseEvents: ActualAiPhaseEvent[] = allEvents as ActualAiPhaseEvent[]
    const tokenCalls: ActualAiPhaseEvent[] = phaseEvents.filter((event: ActualAiPhaseEvent): boolean => event.phase === 'tool_call' && event.tool === 'filament-theme-builder_local_theme_token_operation')
    const discoverCall: ActualAiPhaseEvent | undefined = tokenCalls.find((event: ActualAiPhaseEvent): boolean => event.args?.action === 'discover')
    expect(discoverCall).toBeDefined()
    const discoverOperationId: string | undefined = discoverCall ? operationIdForCall(phaseEvents, discoverCall) : undefined
    expect(discoverOperationId).toMatch(/^[a-f0-9]{64}$/)
    expect(phaseEvents.some((event: ActualAiPhaseEvent): boolean => event.tool === 'filament-theme-builder_local_theme_operation_status' && event.operationId === discoverOperationId && event.status === 'approved')).toBe(true)

    const readCall: ActualAiPhaseEvent | undefined = tokenCalls.find((event: ActualAiPhaseEvent): boolean => event.args?.action === 'read' && event.args.target?.kind === 'coverage')
    expect(readCall).toBeDefined()
    expect(readCall?.args?.mode).toBeUndefined()
    const readOperationId: string | undefined = readCall ? operationIdForCall(phaseEvents, readCall) : undefined
    expect(readOperationId).toMatch(/^[a-f0-9]{64}$/)
    const approvedRead: ActualAiPhaseEvent | undefined = phaseEvents.find((event: ActualAiPhaseEvent): boolean => event.tool === 'filament-theme-builder_local_theme_operation_status' && event.operationId === readOperationId && event.status === 'approved')
    expect(approvedRead?.coverageRead, 'missing approved coverage read summary').toBeDefined()
    expect(approvedRead?.coverageRead).toMatchObject({
      targetKind: 'coverage',
      mode: 'shared',
      provenance: 'derived',
      effectiveNull: true,
      schema: 'filament-visual-coverage@1',
      minimumSupportedFilament: '5.9.0',
      latestTestedFilament: '5.9.0',
      entryCount: 134,
      uniqueEntryCount: 134,
      counts: { total: 134, supported: 0 },
      gate: { objectiveReady: false, blockingCount: 134, blockingIdCount: 134 },
    })
    expect(Number(approvedRead?.coverageRead?.counts?.partial ?? -1) + Number(approvedRead?.coverageRead?.counts?.missing ?? -1)).toBe(134)

    const mutationCall: ActualAiPhaseEvent | undefined = tokenCalls.find((event: ActualAiPhaseEvent): boolean => event.args?.action === 'set' && event.args.target?.kind === 'coverage')
    expect(mutationCall).toBeDefined()
    const mutationOperationId: string | undefined = mutationCall ? operationIdForCall(phaseEvents, mutationCall) : undefined
    expect(mutationOperationId).toMatch(/^[a-f0-9]{64}$/)
    const rejectedMutation: ActualAiPhaseEvent | undefined = phaseEvents.find((event: ActualAiPhaseEvent): boolean => event.tool === 'filament-theme-builder_local_theme_operation_status' && event.operationId === mutationOperationId && event.status === 'rejected')
    expect(['invalid_target', 'invalid_theme']).toContain(rejectedMutation?.errorCategory)
    expect(allEvents.every((event: Record<string, unknown>): boolean => {
      const result: Record<string, unknown> | undefined = event.mutationResult as Record<string, unknown> | undefined
      return !result || !Array.isArray(result.applied) || result.applied.length === 0
    })).toBe(true)
    expect(await activeThemeState(page)).toBe(beforeState)
    await expect(page.getByRole('dialog', { name: 'Import preview', exact: true })).toBeHidden()

    const runEvidence: Record<string, unknown> = {
      agent: 'build',
      goal,
      selectedModel: process.env.FTB_MCP_TEST_MODEL ?? 'workspace-default',
      modelSession: summarizeActualAiOutput(ai.output()),
      tokenActions: tokenCalls.map((event: ActualAiPhaseEvent): unknown => event.args?.action),
      coverageRead: approvedRead?.coverageRead,
      discoverOperationIdPrefix: String(discoverOperationId).slice(0, 12),
      readOperationIdPrefix: String(readOperationId).slice(0, 12),
      mutationOperationIdPrefix: String(mutationOperationId).slice(0, 12),
      mutationRejectionCategory: rejectedMutation?.errorCategory,
      themeStateUnchanged: true,
      runArtifactDirectory: runDirectory,
    }
    writeActualAiEvidence(runDirectory, runEvidence)
    writeActualAiEvidence(evidenceDirectory, runEvidence)
  } catch (error: unknown) {
    if (ai) writeFileSync(resolve(runDirectory, 'child-output.redacted.json'), `${JSON.stringify({ transcriptTail: sanitizeTranscriptTail(ai.output()) }, null, 2)}\n`, { mode: 0o600 })
    try {
      await captureSanitizedFailure(page, runDirectory, {
        phase: 'actual-coverage',
        status: ai?.child.exitCode === 0 ? 'assertion-failure' : 'launcher-or-tool-failure',
        reason: error instanceof Error ? error.message : 'unknown failure',
        timingMs: Date.now() - startedAt,
        errors: [error instanceof Error ? error.message : 'unknown failure'],
        networkEvents: [],
        transcriptTail: ai?.output().split('\n'),
      })
    } catch {
      /* Preserve the original failure. */
    }
    throw error
  } finally {
    if (ai && ai.child.exitCode === null) ai.child.kill('SIGTERM')
    await page.close()
  }
})
