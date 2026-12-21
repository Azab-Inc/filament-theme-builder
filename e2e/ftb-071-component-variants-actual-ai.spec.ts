import { expect, test, type Page, type Locator } from '@playwright/test'
import { mkdtempSync } from 'node:fs'
import { resolve } from 'node:path'
import { composeBaseUrl } from './urls'
import { runPairedScenario } from './support/actual-ai-scenario'
import { refreshFtb056Auth, resetFtb056Preview } from './support/ftb-056-text-fixture'
import { awaitAiPhase, finishActualAi, launchActualAi, readActualAiPhaseEvents, readActualAiPreflight, runActualAiApprovalLoop, summarizeActualAiOutput, writeActualAiEvidence, type ActualAiPreflightInput, type ActualAiApprovalLoopResult } from './support/actual-ai-client'

const model: string = process.env.FTB_MCP_TEST_MODEL ?? 'opencode/deepseek-v4.1-flash-free'
const target: Record<string, string> = { kind: 'semantic', targetId: 'button.primary', controlId: 'color', scope: 'variant', componentId: 'button', variantId: 'secondary' }
test.skip(process.env.FTB_RUN_ACTUAL_AI !== '1' || process.env.COMPOSE_E2E !== '1', 'Explicitly approved actual-client Compose run only')

async function saved(page: Page): Promise<unknown> {
  return page.evaluate((): unknown => {
    const active: string | null = sessionStorage.getItem('ftb-theme-active')
    return JSON.parse(localStorage.getItem(`ftb-theme:${active}`) ?? '{}').overrides
  })
}

test('selected model edits and resets the outlined variant through confirmed MCP', async ({ page }: { page: Page }): Promise<void> => {
  test.setTimeout(600_000)
  expect(process.env.FTB_MCP_TEST_MODEL).toBe(model)
  expect(['opencode/deepseek-v4.1-flash-free', 'opencode-go/gpt-5.6-luna', 'opencode-go/deepseek-v4.1-flash']).toContain(model)
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  await page.getByLabel('Theme tools', { exact: true }).click()
  await page.getByRole('button', { name: 'Pair local client' }).click()
  const pairing: string = (await page.getByTestId('pairing-id').textContent())?.trim() ?? ''
  const preflight: ActualAiPreflightInput = await readActualAiPreflight(page, pairing)
  expect(await saved(page)).toEqual([])
  const directory: string = mkdtempSync(resolve('.git/ftb-071-client-'))
  console.log('Private evidence:', directory)
  const goal: string = 'Discover the outlined button variant, set and read separate light/dark colors, reset dark and read inheritance.'
  const prompt: string = `Use only filament-theme-builder_local_theme_pair with pairing_id ${pairing}, then filament-theme-builder_local_theme_token_operation and filament-theme-builder_local_theme_operation_status. Wait for browser pairing approval and poll each operation_id until approved before continuing. Never duplicate a pending operation. Stop on rejection. Theme ID ${preflight.activeThemeId}. ${goal} First discover and verify target ${JSON.stringify(target)}. Use exactly this target for each following action: set light #123456; set dark #aabbcc; read light; read dark; reset dark; read dark again. Browser owner handles confirmations. Report the three effective read values. Do not edit files or other targets.`
  const ai: ReturnType<typeof launchActualAi> = launchActualAi(prompt, directory, preflight, undefined, { model, maxAttempts: 1, agent: 'build', normalAgent: true, goal, scenarioId: 'ftb-071-component-variants', criterion: 'variant-mode-reset' })
  try {
    const dialog: Locator = page.getByRole('dialog', { name: 'Import preview', exact: true })
    const snapshots: Map<string, unknown> = new Map<string, unknown>()
    const approvals: ActualAiApprovalLoopResult = await runPairedScenario(page, ai, pairing, { deadlineMs: 420_000, readDialogOperationId: async (): Promise<string | null> => {
      const id: string | null = await dialog.getAttribute('data-operation-id')
      if (id && !snapshots.has(id)) snapshots.set(id, await saved(page))
      return id
    } })
    const phases: Record<string, unknown>[] = readActualAiPhaseEvents(ai.phasePath)
    const calls: unknown[] = phases.filter((e: Record<string, unknown>): boolean => e.phase === 'tool_call' && e.tool === 'filament-theme-builder_local_theme_token_operation').map((e: Record<string, unknown>): unknown => e.args)
    const session: ReturnType<typeof summarizeActualAiOutput> = summarizeActualAiOutput(ai.output())
    const reads: unknown[] = phases.filter((e: Record<string, unknown>): boolean => Boolean(e.semanticRead)).map((e: Record<string, unknown>): unknown => e.semanticRead)
    writeActualAiEvidence(directory, { model, session, approvals, calls, reads, snapshots: [...snapshots.values()], final: await saved(page) })
    expect(approvals.approvedOperationIds).toHaveLength(3)
    expect(approvals.rejectedOperationIds).toEqual([])
    expect(reads).toEqual([expect.objectContaining({ mode: 'light', effective: '#123456' }), expect.objectContaining({ mode: 'dark', effective: '#aabbcc' }), expect.objectContaining({ mode: 'dark', effective: '#123456' })])
    expect(calls).toEqual([expect.objectContaining({ action: 'discover' }), ...['set:light', 'set:dark', 'read:light', 'read:dark', 'reset:dark', 'read:dark'].map((step: string): unknown => expect.objectContaining({ action: step.split(':')[0], mode: step.split(':')[1], target }))])
    const { kind: _kind, ...identity }: Record<string, string> = target
    const light: Record<string, string> = { ...identity, value: '#123456' }
    expect([...snapshots.values()]).toEqual([[], [light], [{ ...light, darkValue: '#aabbcc' }]])
    await page.reload()
    expect(await saved(page)).toEqual([light])
    await page.frame({ url: /\/demo\/admin/ })!.goto(`${composeBaseUrl}/demo/admin/actions-showcase`)
    await expect(page.frameLocator('iframe[title="Filament preview"]').locator('.fi-btn.fi-outlined').first()).toHaveCSS('color', 'rgb(18, 52, 86)')
  } finally {
    if (ai.child.exitCode === null) ai.child.kill('SIGTERM')
  }
})
