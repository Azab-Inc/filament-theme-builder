import { expect, type Frame, type Locator, type Page } from '@playwright/test'
import type { McpToolCallResult, StdioMcpClient } from './stdio-mcp-client.model'
import { resultStatus, waitForOperation } from './density-mcp'

export type McpVerificationBinding = {
  page: Page
  client: StdioMcpClient
  pairingId: string
  themeId: string
  processId: string
}

export type McpPhase = 'paired' | 'previewed' | 'approved' | 'rendered'

export type ApprovedScreenshot = {
  dialogName: string
  operationId: string
  persistedValue: string
  renderedSelector: string
  path: string
}

export async function captureApprovedTopbarScreenshot(page: Page, operation: Record<string, unknown>, persisted: Locator, rendered: Frame | Page, path: string): Promise<ApprovedScreenshot> {
  expect(operation.status).toBe('approved')
  expect(typeof operation.operation_id).toBe('string')
  await expect(persisted).toHaveValue('disabled')
  await expect.poll(async (): Promise<string> => page.evaluate((): string => {
    const activeId: string = localStorage.getItem('ftb-theme-active') ?? ''
    return activeId === '' ? '' : localStorage.getItem(`ftb-theme:${activeId}`) ?? ''
  })).toContain('"topbar":false')
  await expect(rendered.locator('.fi-topbar')).toHaveCount(0)
  await page.screenshot({ path })
  return { dialogName: 'Import preview', operationId: String(operation.operation_id), persistedValue: 'disabled', renderedSelector: '.fi-topbar', path }
}

export function createMcpVerificationDriver(binding: McpVerificationBinding): {
  phase: (expected: McpPhase) => Promise<void>
  transition: (next: McpPhase) => void
  observePreview: () => Promise<void>
  call: (args: Record<string, unknown>) => Promise<Record<string, unknown>>
  approve: (operationId: string) => Promise<Record<string, unknown>>
} {
  const phases: McpPhase[] = ['paired']
  let pendingApproval: boolean = false
  const phase: (expected: McpPhase) => Promise<void> = async (expected: McpPhase): Promise<void> => {
    expect(phases).toContain(expected)
  }
  const transition: (next: McpPhase) => void = (next: McpPhase): void => {
    const order: McpPhase[] = ['paired', 'previewed', 'approved', 'rendered']
    expect(order.indexOf(next)).toBe(order.indexOf(phases.at(-1) ?? 'paired') + 1)
    phases.push(next)
  }
  const observePreview: () => Promise<void> = async (): Promise<void> => {
    const dialog: Locator = binding.page.getByRole('dialog', { name: 'Import preview', exact: true })
    await expect(dialog).toBeVisible({ timeout: 20_000 })
    const actual: string = await binding.page.getByLabel('Theme name', { exact: true }).inputValue()
    expect(actual).toBe('Token operation')
    transition('previewed')
  }
  const call: (args: Record<string, unknown>) => Promise<Record<string, unknown>> = async (args: Record<string, unknown>): Promise<Record<string, unknown>> => {
    expect(binding.processId).toMatch(/^ftb-mcp-/)
    if (pendingApproval && ['set', 'reset', 'preview'].includes(String(args.action))) throw new Error('approval_overlap')
    const result: McpToolCallResult = await binding.client.call('local_theme_token_operation', { ...args, pairing_id: binding.pairingId, theme_id: binding.themeId })
    if (args.action === 'discover' && typeof resultStatus(result).operation_id === 'string') {
      const status: Record<string, unknown> = await waitForOperation(binding.client, String(resultStatus(result).operation_id), 'approved')
      const envelope: Record<string, unknown> = status.result as Record<string, unknown>
      const exportResult: Record<string, unknown> = typeof envelope.json === 'string' ? JSON.parse(envelope.json) as Record<string, unknown> : envelope
      return (exportResult.discovery as Record<string, unknown> | undefined) ?? exportResult
    }
    if (['set', 'reset', 'preview'].includes(String(args.action)) && typeof resultStatus(result).operation_id === 'string') pendingApproval = true
    return resultStatus(result)
  }
  const approve: (operationId: string) => Promise<Record<string, unknown>> = async (operationId: string): Promise<Record<string, unknown>> => {
    const result: Record<string, unknown> = await waitForOperation(binding.client, operationId, 'approved')
    pendingApproval = false
    transition('approved')
    return result
  }
  return { phase, transition, observePreview, call, approve }
}

export async function bindMcpVerificationDriver(page: Page, client: StdioMcpClient, pairingId: string): Promise<ReturnType<typeof createMcpVerificationDriver>> {
  await expect.poll(async (): Promise<string> => page.evaluate((): string => localStorage.getItem('ftb-theme-active') ?? ''), { timeout: 10_000 }).not.toBe('')
  const themeId: string = await page.evaluate((): string => localStorage.getItem('ftb-theme-active') ?? '')
  return createMcpVerificationDriver({ page, client, pairingId, themeId, processId: client.ownerId() })
}
