import { expect, type Page, type Response } from '@playwright/test'
import { awaitAiPhase, finishActualAi, runActualAiApprovalLoop, type ActualAiApprovalLoopOptions, type ActualAiApprovalLoopResult, type launchActualAi } from './actual-ai-client'

// Approval is browser-owned. Read-only scenarios must never click a mutation dialog.
export async function runPairedScenario(page: Page, ai: ReturnType<typeof launchActualAi>, pairingId: string,
  approval: 'read-only' | ActualAiApprovalLoopOptions): Promise<ActualAiApprovalLoopResult> {
  try {
    const pair: string = 'filament-theme-builder_local_theme_pair'
    const pending: Record<string, unknown> = await awaitAiPhase(ai, (e: Record<string, unknown>): boolean => e.tool === pair && e.status === 'pending')
    expect(pending.pairingId).toBe(pairingId)
    const response: Promise<Response> = page.waitForResponse((r: Response): boolean => r.url().endsWith(`/pairings/${pairingId}/approve`))
    await page.getByRole('button', { name: 'Approve pairing' }).click()
    const approved: Response = await response
    expect(approved.status()).toBe(200)
    expect(approved.request().postDataJSON()).toMatchObject({ version: 1 })
    await expect(page.getByRole('status').filter({ hasText: 'Local client connected.' })).toBeVisible({ timeout: 30_000 })
    await awaitAiPhase(ai, (e: Record<string, unknown>): boolean => e.tool === pair && e.status === 'approved' && e.pairingId === pairingId)
    const result: ActualAiApprovalLoopResult = approval === 'read-only' ? { approvedOperationIds: [], rejectedOperationIds: [] } : await runActualAiApprovalLoop(page, ai, approval)
    await finishActualAi(ai, 180_000)
    return result
  } finally {
    if (ai.child.exitCode === null) ai.child.kill('SIGTERM')
  }
}
