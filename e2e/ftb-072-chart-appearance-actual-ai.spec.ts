import { expect, test, type Frame, type Locator, type Page, type Download } from '@playwright/test'
import { mkdtempSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { ModeLinkTarget } from '../builder/src/models/mode-link-target.model'
import { runPairedScenario } from './support/actual-ai-scenario'
import { refreshFtb056Auth, resetFtb056Preview, switchFtb056Mode } from './support/ftb-056-text-fixture'
import { openNativeCharts } from './support/native-chart-fixture'
import { readNativeChartOption } from './support/chart-runtime'
import { launchActualAi, readActualAiPhaseEvents, readActualAiPreflight, summarizeActualAiOutput, writeActualAiEvidence, type ActualAiPreflightInput, type ActualAiApprovalLoopResult } from './support/actual-ai-client'

const model: string = 'opencode-go/gpt-5.6-luna'
const controls: ReadonlyArray<{ id: string; light: string | number; dark: string | number; nativePath: string[] }> = [
  { id: 'line-tension', light: 0.25, dark: 0.75, nativePath: ['tension'] },
  { id: 'grid-color', light: '#123456', dark: '#abcdef', nativePath: ['scales', 'y', 'grid', 'color'] },
  { id: 'point-style', light: 'triangle', dark: 'rect', nativePath: ['pointStyle'] },
]
const target: (controlId: string) => ModeLinkTarget = (controlId: string): ModeLinkTarget => ({ kind: 'semantic', targetId: 'dashboard.chart', controlId, scope: 'global' })
test.skip(process.env.FTB_RUN_ACTUAL_AI !== '1' || process.env.COMPOSE_E2E !== '1', 'Explicitly approved single-attempt actual-client Compose run only')

async function saved(page: Page): Promise<unknown> {
  return page.evaluate((): unknown => {
    const active: string | null = sessionStorage.getItem('ftb-theme-active')
    return JSON.parse(localStorage.getItem(`ftb-theme:${active}`) ?? '{}').overrides
  })
}

test('Luna discovers, confirms, reads and resets chart numeric/color/keyword modes', async ({ page }: { page: Page }): Promise<void> => {
  test.setTimeout(600_000)
  expect(process.env.FTB_MCP_TEST_MODEL).toBe(model)
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  const frame: Frame = await openNativeCharts(page)
  await page.getByLabel('Theme tools', { exact: true }).click()
  await page.getByRole('button', { name: 'Pair local client' }).click()
  const pairing: string = (await page.getByTestId('pairing-id').textContent())?.trim() ?? ''
  const preflight: ActualAiPreflightInput = await readActualAiPreflight(page, pairing)
  expect(await saved(page)).toEqual([])
  const directory: string = mkdtempSync(resolve('.git/ftb-072-client-'))
  console.log('Private evidence:', directory)
  const goal: string = 'Discover chart numeric/color/keyword controls, confirm separate light/dark values, read both modes, reset dark and read inheritance.'
  const instructions: string[] = controls.map((control: typeof controls[number]): string => `Target ${JSON.stringify(target(control.id))}: set light ${JSON.stringify(control.light)}; set dark ${JSON.stringify(control.dark)}; read light; read dark; reset dark; read dark.`)
  const prompt: string = `Use only filament-theme-builder_local_theme_pair with pairing_id ${pairing}, then filament-theme-builder_local_theme_token_operation and filament-theme-builder_local_theme_operation_status. Wait for pairing approval. Theme ID ${preflight.activeThemeId}. First discover chart targets and verify these IDs. Then execute in this exact order: ${instructions.join(' ')} Poll every operation_id until approved before continuing; never duplicate pending operations. Stop on unexpected rejection. Finally submit exactly one invalid set: target ${JSON.stringify(target('line-tension'))}, light value 2. Poll that operation until rejected, expect invalid_theme, and stop without retrying or correcting it. Browser owner confirms valid proposals. Report effective read values and the expected rejection. Do not edit files or other targets.`
  const ai: ReturnType<typeof launchActualAi> = launchActualAi(prompt, directory, preflight, undefined, { model, maxAttempts: 1, agent: 'build', normalAgent: true, goal, scenarioId: 'ftb-072-chart-appearance', criterion: 'chart-typed-modes-reset' })
  const snapshots: Map<string, unknown> = new Map<string, unknown>()
  const native: unknown[] = []
  const evidence: Record<string, unknown> = {}
  try {
    const dialog: Locator = page.getByRole('dialog', { name: 'Import preview', exact: true })
    const approvals: ActualAiApprovalLoopResult = await runPairedScenario(page, ai, pairing, { deadlineMs: 420_000, readDialogOperationId: async (): Promise<string | null> => {
      const id: string | null = await dialog.getAttribute('data-operation-id')
      if (!id || snapshots.has(id)) return id
      snapshots.set(id, await saved(page))
      // The confirmation dialog is modal: observe the active light chart without bypassing it.
      if (snapshots.size % 3 === 0) {
        const control: typeof controls[number] = controls[Math.floor(snapshots.size / 3) - 1]!
        const expected: string | number = control.light === '#123456' ? 'rgb(18, 52, 86)' : control.light
        await expect.poll((): Promise<unknown> => readNativeChartOption(frame, '.fi-wi-chart [data-chart-type="line"] canvas', control.nativePath)).toBe(expected)
        native.push({ control: control.id, mode: 'light', effective: expected })
      }
      return id
    } })
    const phases: Record<string, unknown>[] = readActualAiPhaseEvents(ai.phasePath)
    const reads: unknown[] = phases.filter((event: Record<string, unknown>): boolean => Boolean(event.semanticRead)).map((event: Record<string, unknown>): unknown => event.semanticRead)
    const calls: unknown[] = phases.filter((event: Record<string, unknown>): boolean => event.phase === 'tool_call' && event.tool === 'filament-theme-builder_local_theme_token_operation').map((event: Record<string, unknown>): unknown => event.args)
    Object.assign(evidence, { approvals, reads, calls })
    expect(approvals.approvedOperationIds).toHaveLength(9)
    expect(approvals.rejectedOperationIds).toHaveLength(1)
    expect(phases).toEqual(expect.arrayContaining([expect.objectContaining({ status: 'rejected', errorCategory: 'invalid_theme', operationId: approvals.rejectedOperationIds[0] })]))
    expect(reads).toEqual(controls.flatMap((control: typeof controls[number]): unknown[] => [
      expect.objectContaining({ target: target(control.id), mode: 'light', effective: control.light }),
      expect.objectContaining({ target: target(control.id), mode: 'dark', effective: control.dark }),
      expect.objectContaining({ target: target(control.id), mode: 'dark', effective: control.light }),
    ]))
    // Discovery may legitimately explore a family and then a control; edits/reads stay exact.
    const isDiscovery: (call: unknown) => boolean = (call: unknown): boolean => Boolean(call && typeof call === 'object' && 'action' in call && call.action === 'discover')
    expect(calls.filter(isDiscovery).length).toBeGreaterThan(0)
    expect(calls.filter((call: unknown): boolean => !isDiscovery(call))).toEqual([...controls.flatMap((control: typeof controls[number]): unknown[] => ['set:light', 'set:dark', 'read:light', 'read:dark', 'reset:dark', 'read:dark'].map((step: string): unknown => expect.objectContaining({ action: step.split(':')[0], mode: step.split(':')[1], target: target(control.id), ...(step.startsWith('set:') ? { value: step.endsWith('light') ? control.light : control.dark } : {}) }))), expect.objectContaining({ action: 'set', mode: 'light', target: target('line-tension'), value: 2 })])
    const expectedOverrides: Array<Record<string, unknown>> = []
    const expectedSnapshots: unknown[] = []
    for (const control of controls) {
      expectedSnapshots.push(structuredClone(expectedOverrides))
      expectedOverrides.push({ targetId: 'dashboard.chart', controlId: control.id, scope: 'global', value: control.light })
      expectedSnapshots.push(structuredClone(expectedOverrides))
      expectedSnapshots.push([...structuredClone(expectedOverrides.slice(0, -1)), { ...expectedOverrides.at(-1), darkValue: control.dark }])
    }
    expect([...snapshots.values()]).toEqual(expectedSnapshots)
    await page.reload()
    expect(await saved(page)).toEqual(expectedOverrides)
    const reloaded: Frame = await openNativeCharts(page)
    await switchFtb056Mode(page, 'Dark')
    for (const control of controls) await expect.poll((): Promise<unknown> => readNativeChartOption(reloaded, '.fi-wi-chart [data-chart-type="line"] canvas', control.nativePath)).toBe(control.light === '#123456' ? 'rgb(18, 52, 86)' : control.light)
    await page.getByLabel('Export actions', { exact: true }).click()
    const pending: Promise<Download> = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download vanilla CSS', exact: true }).click()
    const download: Download = await pending
    const css: string = await readFile((await download.path())!, 'utf8')
    expect(css).toContain('--chart-line-tension: 0.25')
    expect(css).toContain('--chart-point-style: triangle')
    expect(css).toContain('#123456')
    evidence.css = css
  } finally {
    if (ai.child.exitCode === null) ai.child.kill('SIGTERM')
    writeActualAiEvidence(directory, { ...evidence, model, session: summarizeActualAiOutput(ai.output()), phases: readActualAiPhaseEvents(ai.phasePath), snapshots: [...snapshots.values()], native, final: await saved(page) })
  }
})
