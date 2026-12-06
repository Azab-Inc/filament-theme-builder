import { expect, type Locator, type Page, type Response } from '@playwright/test'
import type { McpToolCallResult, StdioMcpClient } from './stdio-mcp-client.model'

export function resultStatus(result: McpToolCallResult): Record<string, unknown> { return result.structuredContent }

export async function discoverCapabilities(client: StdioMcpClient, pairingId: string): Promise<Record<string, unknown>> {
  const operation: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'discover' }))
  const status: Record<string, unknown> = await waitForOperation(client, String(operation.operation_id), 'approved')
  const envelope: Record<string, unknown> = (status.result as Record<string, unknown> | undefined) ?? status
  const result: Record<string, unknown> = typeof envelope.json === 'string' ? JSON.parse(envelope.json) as Record<string, unknown> : envelope
  return (result.discovery as Record<string, unknown> | undefined) ?? result
}

export async function waitForOperation(client: StdioMcpClient, operationId: string, expected: string, timeoutMs: number = 30_000): Promise<Record<string, unknown>> {
  let result: Record<string, unknown> = {}
  const deadline: number = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    result = resultStatus(await client.call('local_theme_operation_status', { operation_id: operationId }))
    if (result.status === expected) return result
    if (isTerminalStatus(result.status)) throw unexpectedOperationError(operationId, expected, result)
    await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, 250) })
  }
  throw new Error(`MCP operation timed out: operation=${safeIdentifier(operationId)} expected=${safeIdentifier(expected)}`)
}

const terminalStatuses: ReadonlySet<string> = new Set(['approved', 'rejected', 'cancelled', 'failed', 'expired'])
const errorCategories: ReadonlySet<string> = new Set(['cancelled', 'confirmation_required', 'expired', 'invalid_theme', 'pairing_required', 'stale_revision', 'validation_failed'])

function isTerminalStatus(status: unknown): status is string {
  return typeof status === 'string' && terminalStatuses.has(status)
}

function unexpectedOperationError(operationId: string, expected: string, result: Record<string, unknown>): Error {
  const category: string = typeof result.error_category === 'string' && errorCategories.has(result.error_category) ? result.error_category : 'unknown'
  const details: string[] = [`operation=${safeIdentifier(operationId)}`, `expected=${safeIdentifier(expected)}`, `status=${safeStatus(result.status)}`, `error_category=${category}`]
  return new Error(`MCP operation reached an unexpected terminal status: ${details.join(' ')}`)
}

function safeIdentifier(value: unknown): string {
  return String(value).replace(/[^A-Za-z0-9_-]/g, '?').slice(0, 64)
}

function safeStatus(value: unknown): string {
  return typeof value === 'string' && terminalStatuses.has(value) ? value : 'unknown'
}

export async function pairLocalClient(page: Page, client: StdioMcpClient): Promise<string> {
  await page.getByLabel('Theme tools', { exact: true }).click()
  await page.getByRole('button', { name: 'Pair local client' }).click()
  const pairingId: string = (await page.getByTestId('pairing-id').textContent()) ?? ''
  expect(pairingId).toMatch(/^[A-Za-z0-9_-]{16,}$/)
  await client.call('local_theme_pair', { pairing_id: pairingId })
  const approvalResponse: Promise<Response> = page.waitForResponse((response: Response): boolean => response.url().endsWith(`/local-theme/relay/pairings/${pairingId}/approve`))
  await page.getByRole('button', { name: 'Approve pairing' }).click()
  expect((await approvalResponse).status()).toBe(200)
  await expect.poll(async (): Promise<unknown> => resultStatus(await client.call('local_theme_pair', { pairing_id: pairingId })).status).toBe('approved')
  return pairingId
}

export async function confirmIntent(page: Page, client: StdioMcpClient, args: Record<string, unknown>, confirm: boolean): Promise<Record<string, unknown>> {
  const operation: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', args))
  const preview: Locator = page.getByRole('dialog', { name: 'Import preview' })
  await expect(preview).toBeVisible({ timeout: 20_000 })
  if (confirm) {
    await page.getByRole('button', { name: 'Confirm import' }).click()
    return waitForOperation(client, String(operation.operation_id), 'approved')
  }
  await page.getByRole('button', { name: 'Cancel import' }).click()
  return waitForOperation(client, String(operation.operation_id), 'rejected')
}
