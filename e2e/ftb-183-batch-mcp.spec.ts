import { expect, test, type ConsoleMessage, type Page, type Response } from '@playwright/test'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { StdioMcpClient } from './support/stdio-mcp-client.model'
import { builderBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'
import { composeLocalThemeCommand, startStdioMcpClient } from './support/stdio-mcp-client'
import { pairLocalClient, resultStatus, waitForOperation } from './support/density-mcp'
import { assertExistingThemeAcceptance, writeActualAiEvidence } from './support/actual-ai-client'

test.skip(process.env.COMPOSE_E2E !== '1', 'FTB-183 batch MCP requires the isolated Compose gateway.')
test.setTimeout(180_000)

type InventoryEntry = { identity: string; value: unknown; locked: boolean }
type InventoryResult = { themeId: string; revision: number; inventory: InventoryEntry[] }
type RelayDiagnostic = { method: string; path: string; status: number; reason: string | null }

async function activeThemeId(page: Page): Promise<string> {
  return page.evaluate((): string => sessionStorage.getItem('ftb-theme-active') ?? '')
}

async function inventory(client: StdioMcpClient, pairingId: string, themeId: string): Promise<InventoryResult> {
  const pending: Record<string, unknown> = resultStatus(await client.call('local_theme_lock_inventory', { pairing_id: pairingId, theme_id: themeId }))
  expect(String(pending.operation_id)).toMatch(/^[a-f0-9]{64}$/)
  return (await waitForOperation(client, String(pending.operation_id), 'approved')).result as InventoryResult
}

async function approveLockPreview(page: Page, client: StdioMcpClient, pairingId: string, themeId: string, revision: number, identity: string, onFailure?: (operationId: string) => Promise<void>): Promise<Record<string, unknown>> {
  const pending: Record<string, unknown> = resultStatus(await client.call('local_theme_lock_preview', { pairing_id: pairingId, theme_id: themeId, revision, action: 'lock', changes: [{ identity }] }))
  expect(String(pending.operation_id)).toMatch(/^[a-f0-9]{64}$/)
  try {
    await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeVisible({ timeout: 20_000 })
  } catch (error) {
    if (onFailure) await onFailure(String(pending.operation_id))
    throw error
  }
  await page.getByRole('button', { name: 'Confirm import' }).click()
  return waitForOperation(client, String(pending.operation_id), 'approved')
}

async function submitBatch(page: Page, client: StdioMcpClient, pairingId: string, changes: Array<{ identity: string; value: string | number }>): Promise<{ pending: Record<string, unknown>; result: Record<string, unknown> }> {
  const beforeState: string = await page.evaluate((): string => localStorage.getItem(`ftb-theme:${sessionStorage.getItem('ftb-theme-active') ?? ''}`) ?? '')
  const pending: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'apply-values', target: { kind: 'values', changes } }))
  expect(String(pending.operation_id)).toMatch(/^[a-f0-9]{64}$/)
  await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('dialog', { name: 'Import preview' })).toHaveAttribute('data-operation-id', String(pending.operation_id))
  let beforeConfirmation: Record<string, unknown> = resultStatus(await client.call('local_theme_operation_status', { operation_id: String(pending.operation_id) }))
  await expect.poll(async (): Promise<string> => {
    beforeConfirmation = resultStatus(await client.call('local_theme_operation_status', { operation_id: String(pending.operation_id) }))
    return typeof beforeConfirmation.digest === 'string' ? beforeConfirmation.digest : ''
  }, { timeout: 20_000 }).toMatch(/^[a-f0-9]{64}$/)
  expect(beforeConfirmation.status).toBe('pending')
  expect(String(beforeConfirmation.digest)).toMatch(/^[a-f0-9]{64}$/)
  expect(await page.evaluate((): string => localStorage.getItem(`ftb-theme:${sessionStorage.getItem('ftb-theme-active') ?? ''}`) ?? '')).toBe(beforeState)
  await page.getByRole('button', { name: 'Confirm import' }).click()
  return { pending: beforeConfirmation, result: await waitForOperation(client, String(pending.operation_id), 'approved') }
}

async function createPreexistingTheme(page: Page, name: string): Promise<string> {
  const manageThemes: import('@playwright/test').Locator = page.getByRole('button', { name: 'Manage themes' })
  if (!await manageThemes.isVisible().catch((): boolean => false)) await page.getByLabel('Theme tools', { exact: true }).click()
  await manageThemes.click()
  const dialog: import('@playwright/test').Locator = page.getByRole('dialog', { name: 'Manage themes' })
  await dialog.getByRole('button', { name: 'Create theme' }).click()
  const activeTheme: import('@playwright/test').Locator = page.locator('[data-local-theme-row][aria-current="true"]')
  await activeTheme.getByRole('button', { name: /Rename/ }).click()
  const nameInput: import('@playwright/test').Locator = page.getByRole('textbox', { name: 'Rename theme name' })
  await nameInput.fill(name)
  await nameInput.press('Enter')
   await expect(page.getByLabel('Active theme', { exact: true })).toHaveText(name)
  await dialog.getByRole('button', { name: 'Close theme manager' }).click()
  await page.getByLabel('Theme tools', { exact: true }).click()
  const returnedId: string = await activeThemeId(page)
  expect(returnedId).not.toBe('')
  await expect(page.locator('[data-local-theme-row][aria-current="true"]')).toContainText(name)
  return returnedId
}

async function browserRevision(page: Page): Promise<number> {
  return page.evaluate((): number => {
    const activeId: string = sessionStorage.getItem('ftb-theme-active') ?? ''
    const collection: unknown = JSON.parse(localStorage.getItem('ftb-themes') ?? '[]')
    const activeState: unknown = JSON.parse(localStorage.getItem(`ftb-theme:${activeId}`) ?? '{}')
    const serialized: string = JSON.stringify({ collection, activeId, activeState })
    let left: number = 0x811c9dc5
    let right: number = 0x9e3779b9
    for (let index: number = 0; index < serialized.length; index += 1) {
      const code: number = serialized.charCodeAt(index)
      left = Math.imul(left ^ code, 0x01000193) >>> 0
      right = Math.imul(right ^ code, 0x85ebca6b) >>> 0
    }
    return (left & 0x1fffff) * 0x1_0000_0000 + right
  })
}

test('batch values are atomic for invalid locked entries and return bounded correlated status', async ({ page }: { page: Page }): Promise<void> => {
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    await client.initialize()
    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    const pairingId: string = await pairLocalClient(page, client)
    const themeId: string = await activeThemeId(page)
    const before: InventoryResult = await inventory(client, pairingId, themeId)
    const lightIdentity: string = 'foundation.palettes.primary.shades.500:light'
    const darkIdentity: string = 'foundation.palettes.primary.shades.500:dark'
    const lightBefore: InventoryEntry | undefined = before.inventory.find(({ identity }: InventoryEntry): boolean => identity === lightIdentity)
    const darkBefore: InventoryEntry | undefined = before.inventory.find(({ identity }: InventoryEntry): boolean => identity === darkIdentity)
    expect(lightBefore?.value).toEqual(expect.any(String))
    expect(darkBefore?.value).toEqual(expect.any(String))
    const darkValue: string = darkBefore?.value === '#123456' ? '#123abc' : '#123456'

    const locked: Record<string, unknown> = await approveLockPreview(page, client, pairingId, themeId, before.revision, lightIdentity)
    expect(locked.mutation_result).toMatchObject({ applied: [lightIdentity], skipped: [] })
    const afterLock: InventoryResult = await inventory(client, pairingId, themeId)
    expect(afterLock.inventory.find(({ identity }: InventoryEntry): boolean => identity === lightIdentity)?.locked).toBe(true)

    const invalid: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'apply-values', target: { kind: 'values', changes: [{ identity: lightIdentity, value: 'not-a-color' }, { identity: darkIdentity, value: darkValue }] } }))
    expect(String(invalid.operation_id)).toMatch(/^[a-f0-9]{64}$/)
    const invalidResult: Record<string, unknown> = await waitForOperation(client, String(invalid.operation_id), 'rejected')
    expect(invalidResult.error_category).toBe('invalid_theme')
    await expect(page.getByRole('dialog', { name: 'Import preview' })).toHaveCount(0)
    const unchanged: InventoryResult = await inventory(client, pairingId, themeId)
    expect(unchanged.inventory.find(({ identity }: InventoryEntry): boolean => identity === darkIdentity)?.value).toBe(darkBefore?.value)

    const batch: { pending: Record<string, unknown>; result: Record<string, unknown> } = await submitBatch(page, client, pairingId, [{ identity: lightIdentity, value: '#abcdef' }, { identity: darkIdentity, value: darkValue }])
    const digest: string = String(batch.pending.digest)
    expect(batch.result.digest).toBe(digest)
    expect((batch.pending.preview as Record<string, unknown>).mutationResult).toMatchObject({ persisted: false, previewStatus: 'pending', observed: false, applied: [darkIdentity], skipped: [{ identity: lightIdentity, reason: 'locked' }] })
    expect((batch.pending.preview as Record<string, unknown>).mutationResult).toHaveProperty('effectiveDiff')
    expect(batch.result.mutation_result).toMatchObject({ themeId, revision: expect.any(Number), persisted: true, previewStatus: expect.stringMatching(/^(applied|rejected|pending|unavailable)$/), observed: false, applied: [darkIdentity], skipped: [{ identity: lightIdentity, reason: 'locked' }] })
    const mutation: Record<string, unknown> = batch.result.mutation_result as Record<string, unknown>
    expect(mutation.revision).toEqual(expect.any(Number))
    expect(Array.isArray(mutation.effectiveDiff)).toBe(true)
    expect((mutation.effectiveDiff as unknown[]).length).toBeLessThanOrEqual(256)
    expect(batch.result.observed).toBeUndefined()
    expect(batch.result.previewApplied).toBeUndefined()
    expect(mutation.previewAck).toMatchObject({ themeId, revision: mutation.revision, identities: [lightIdentity, darkIdentity] })
    expect((mutation.previewAck as Record<string, unknown>).nonce).toMatch(/^[a-f0-9]{64}$/)
    expect(['light', 'dark']).toContain((mutation.previewAck as Record<string, unknown>).mode)

    const finalState: InventoryResult = await inventory(client, pairingId, themeId)
    expect(finalState.inventory.find(({ identity }: InventoryEntry): boolean => identity === lightIdentity)?.value).toBe(lightBefore?.value)
    expect(finalState.inventory.find(({ identity }: InventoryEntry): boolean => identity === darkIdentity)?.value).toBe(darkValue)
    expect(finalState.revision).toBe(mutation.revision)
  } finally {
    await client.close()
  }
})

test('real stdio batch applies shared radius/border width and dark palette without changing light', async ({ page }: { page: Page }): Promise<void> => {
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    await client.initialize(); await page.goto(builderBaseUrl); await page.evaluate(resetBuilderStorage); await page.reload()
    let activePairingId: string = await pairLocalClient(page, client)
    const themeId: string = await activeThemeId(page)
    const before: InventoryResult = await inventory(client, activePairingId, themeId)
    const lightIdentity: string = 'foundation.palettes.primary.shades.500:light'
    const darkIdentity: string = 'foundation.palettes.primary.shades.500:dark'
    const lightBefore: unknown = before.inventory.find(({ identity }: InventoryEntry): boolean => identity === lightIdentity)?.value
    const batch: { pending: Record<string, unknown>; result: Record<string, unknown> } = await submitBatch(page, client, activePairingId, [
      { identity: 'foundation.radius:shared', value: 'lg' },
      { identity: 'foundation.borderWidth:shared', value: 2 },
      { identity: darkIdentity, value: '#dc2626' },
    ])
    expect(batch.result.mutation_result).toMatchObject({ persisted: true, applied: ['foundation.borderWidth:shared', darkIdentity, 'foundation.radius:shared'], skipped: [] })
    await expect(page.locator('#radius')).toHaveValue('lg'); await expect(page.locator('#border-width')).toHaveValue('2')
    await page.getByRole('button', { name: 'Dark mode' }).click()
    const previewFrame: import('@playwright/test').Frame | null = page.frame({ url: /\/demo\/admin/ })
    expect(await previewFrame?.locator('body').evaluate((body: HTMLElement): string => getComputedStyle(body).getPropertyValue('--ftb-palette-primary-500').trim())).toBe('#dc2626')
    await page.reload(); await expect(page.locator('#radius')).toHaveValue('lg'); await expect(page.locator('#border-width')).toHaveValue('2'); activePairingId = await pairLocalClient(page, client)
    const after: InventoryResult = await inventory(client, activePairingId, themeId)
    expect(after.inventory.find(({ identity }: InventoryEntry): boolean => identity === lightIdentity)?.value).toBe(lightBefore)
    expect(after.inventory.find(({ identity }: InventoryEntry): boolean => identity === darkIdentity)?.value).toBe('#dc2626')
  } finally { await client.close() }
})

test('current-theme typed batch reports applied and locked values without changing the other mode', async ({ page }: { page: Page }): Promise<void> => {
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  const relayDiagnostics: RelayDiagnostic[] = []
  const consoleDiagnostics: string[] = []
   page.on('response', (response: Response): void => {
    const url: URL = new URL(response.url())
    if (!url.pathname.includes('/local-theme/relay/')) return
    relayDiagnostics.push({ method: response.request().method(), path: url.pathname, status: response.status(), reason: response.headers()['x-ftb-relay-reason'] ?? null })
  })
   page.on('console', (message: ConsoleMessage): void => { if (message.type() === 'error' || message.type() === 'warning') consoleDiagnostics.push(`${message.type()}: ${message.text().slice(0, 500)}`) })
  try {
    await client.initialize()
    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    let pairingId: string = await pairLocalClient(page, client)
    const initialThemeId: string = await activeThemeId(page)
    const themeId: string = await createPreexistingTheme(page, 'Existing Batch Draft')
    expect(themeId).not.toBe(initialThemeId)
    await page.getByRole('button', { name: 'Save theme' }).click()
    await page.waitForTimeout(100)
    const revisionBeforeInventory: number = await browserRevision(page)
    const before: InventoryResult = await inventory(client, pairingId, themeId)
    const revisionAfterInventory: number = await browserRevision(page)
    const lockedIdentity: string = 'foundation.palettes.primary.shades.500:light'
    const editableIdentity: string = 'foundation.palettes.primary.shades.500:dark'
    const lockedBefore: InventoryEntry | undefined = before.inventory.find(({ identity }: InventoryEntry): boolean => identity === lockedIdentity)
    const editableBefore: InventoryEntry | undefined = before.inventory.find(({ identity }: InventoryEntry): boolean => identity === editableIdentity)
    expect(lockedBefore?.value).toEqual(expect.any(String))
    expect(editableBefore?.value).toEqual(expect.any(String))
    const nextDark: string = editableBefore?.value === '#22d3ee' ? '#0891b2' : '#22d3ee'
    const revisionAtLockRequest: number = await browserRevision(page)
    const locked: Record<string, unknown> = await approveLockPreview(page, client, pairingId, themeId, before.revision, lockedIdentity, async (operationId: string): Promise<void> => {
      const operation: Record<string, unknown> = resultStatus(await client.call('local_theme_operation_status', { operation_id: operationId }))
      const browserState: Record<string, unknown> = await page.evaluate((): Record<string, unknown> => {
        const activeId: string = sessionStorage.getItem('ftb-theme-active') ?? ''
        const raw: string = localStorage.getItem(`ftb-theme:${activeId}`) ?? '{}'
        const state: Record<string, unknown> = JSON.parse(raw) as Record<string, unknown>
        const collection: unknown = JSON.parse(localStorage.getItem('ftb-themes') ?? '[]')
        const serialized: string = JSON.stringify({ collection, activeId, activeState: state })
        let left: number = 0x811c9dc5
        let right: number = 0x9e3779b9
        for (let index: number = 0; index < serialized.length; index += 1) {
          const code: number = serialized.charCodeAt(index)
          left = Math.imul(left ^ code, 0x01000193) >>> 0
          right = Math.imul(right ^ code, 0x85ebca6b) >>> 0
        }
        const dialogs: string[] = Array.from(document.querySelectorAll('[role="dialog"]')).map((dialog: Element): string => dialog.getAttribute('aria-label') ?? dialog.textContent?.trim().slice(0, 120) ?? '')
        return { activeId, stateRevision: state.revision ?? null, computedRevision: (left & 0x1fffff) * 0x1_0000_0000 + right, dialogs, toolsMenu: document.querySelector('[aria-label="Theme tools"]')?.getAttribute('aria-expanded') ?? null }
      })
      const artifactDirectory: string = resolve('test-results/ftb-183-current-theme-lock-preview-diagnostics')
      mkdirSync(artifactDirectory, { recursive: true })
      await page.screenshot({ path: resolve(artifactDirectory, 'failure.png'), fullPage: true })
      writeFileSync(resolve(artifactDirectory, 'failure.json'), `${JSON.stringify({ classification: 'undetermined', operationId, requested: { themeId, revision: before.revision, revisionBeforeInventory, revisionAfterInventory, revisionAtLockRequest, identity: lockedIdentity }, operation: { status: operation.status ?? null, error_category: operation.error_category ?? null, reason: operation.reason ?? null, keys: Object.keys(operation).sort() }, browserState, relayDiagnostics, consoleDiagnostics }, null, 2)}\n`, { mode: 0o600 })
    })
    expect(locked.mutation_result).toMatchObject({ applied: [lockedIdentity], skipped: [] })

    const invalid: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'apply-values', target: { kind: 'values', changes: [{ identity: editableIdentity, value: 'not-a-color' }, { identity: lockedIdentity, value: '#abcdef' }] } }))
    const invalidResult: Record<string, unknown> = await waitForOperation(client, String(invalid.operation_id), 'rejected')
    expect(invalidResult.error_category).toBe('invalid_theme')
    const afterInvalid: InventoryResult = await inventory(client, pairingId, themeId)
    expect(afterInvalid.inventory.find(({ identity }: InventoryEntry): boolean => identity === lockedIdentity)?.value).toBe(lockedBefore?.value)
    expect(afterInvalid.inventory.find(({ identity }: InventoryEntry): boolean => identity === editableIdentity)?.value).toBe(editableBefore?.value)

    const batch: { pending: Record<string, unknown>; result: Record<string, unknown> } = await submitBatch(page, client, pairingId, [{ identity: lockedIdentity, value: '#abcdef' }, { identity: editableIdentity, value: nextDark }])
    expect(batch.result.status).toBe('approved')
    const mutation: Record<string, unknown> = batch.result.mutation_result as Record<string, unknown>
    expect(mutation).toMatchObject({ themeId, persisted: true, previewStatus: 'applied', observed: false, applied: [editableIdentity], skipped: [{ identity: lockedIdentity, reason: 'locked' }] })
    expect(Array.isArray(mutation.effectiveDiff)).toBe(true)
    expect((mutation.effectiveDiff as unknown[]).length).toBeGreaterThan(0)
    expect(mutation.previewAck).toMatchObject({ themeId, revision: mutation.revision, identities: [lockedIdentity, editableIdentity] })
    await assertExistingThemeAcceptance(page, [{ tool: 'filament-theme-builder_local_theme_token_operation', args: { action: 'apply-values' }, mutationResult: mutation }], { themeId, lightBefore: String(lockedBefore?.value), darkIdentity: editableIdentity, lockedLightIdentity: lockedIdentity, darkValue: nextDark })
    const evidenceDirectory: string = mkdtempSync(resolve('.git/ftb-183-current-theme-evidence-'))
    try {
      writeActualAiEvidence(evidenceDirectory, { scenarioId: 'ftb-183-current-theme-batch', operationId: String(batch.pending.operation_id), mutationResult: mutation })
      expect(readFileSync(resolve(evidenceDirectory, 'evidence.json'), 'utf8')).toContain('ftb-183-current-theme-batch')
    } finally { rmSync(evidenceDirectory, { recursive: true, force: true }) }
    pairingId = await pairLocalClient(page, client)
    const finalState: InventoryResult = await inventory(client, pairingId, themeId)
    expect(finalState.inventory.find(({ identity }: InventoryEntry): boolean => identity === lockedIdentity)?.value).toBe(lockedBefore?.value)
    expect(finalState.inventory.find(({ identity }: InventoryEntry): boolean => identity === editableIdentity)?.value).toBe(nextDark)
    expect(finalState.revision).toBe(mutation.revision)
  } finally {
    await client.close()
  }
})

test('direct locked intent returns actionable locked status without preview or mutation', async ({ page }: { page: Page }): Promise<void> => {
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    await client.initialize()
    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    const pairingId: string = await pairLocalClient(page, client)
    const themeId: string = await createPreexistingTheme(page, 'Locked Direct Draft')
    await page.getByRole('button', { name: 'Save theme' }).click()
    const before: InventoryResult = await inventory(client, pairingId, themeId)
    const identity: string = 'foundation.surfaces.page:light'
    const beforeValue: unknown = before.inventory.find(({ identity: entryIdentity }: InventoryEntry): boolean => entryIdentity === identity)?.value
    const locked: Record<string, unknown> = await approveLockPreview(page, client, pairingId, themeId, before.revision, identity)
    expect(locked.mutation_result).toMatchObject({ applied: [identity], skipped: [] })
    const beforeState: string = await page.evaluate((): string => localStorage.getItem(`ftb-theme:${sessionStorage.getItem('ftb-theme-active') ?? ''}`) ?? '')
    const pending: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'set', target: { kind: 'foundation', path: 'surfaces.page' }, mode: 'light', value: '#010203' }))
    const rejected: Record<string, unknown> = await waitForOperation(client, String(pending.operation_id), 'rejected')
    expect(rejected.error_category).toBe('locked')
    expect(rejected.error_details).toMatchObject({ field: 'target', expected: 'unlocked target', nextStep: expect.stringContaining('typed batch') })
    await expect(page.getByRole('dialog', { name: 'Import preview' })).toHaveCount(0)
    const afterState: string = await page.evaluate((): string => localStorage.getItem(`ftb-theme:${sessionStorage.getItem('ftb-theme-active') ?? ''}`) ?? '')
    expect(afterState).toBe(beforeState)
    expect(beforeValue).toEqual(expect.any(String))
  } finally {
    await client.close()
  }
})
