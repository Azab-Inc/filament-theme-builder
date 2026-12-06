import { expect, test, type Browser, type BrowserContext, type Frame, type Locator, type Page, type Response } from '@playwright/test'
import type { StdioMcpClient } from './support/stdio-mcp-client.model'
import { builderBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'
import { composeLocalThemeCommand, startStdioMcpClient } from './support/stdio-mcp-client'
import { confirmIntent, pairLocalClient, resultStatus, waitForOperation } from './support/density-mcp'
import { bindMcpVerificationDriver, captureApprovedTopbarScreenshot, createMcpVerificationDriver } from './support/mcp-verification-driver'

test.skip(process.env.COMPOSE_E2E !== '1', 'FTB-055 MCP requires the isolated Compose gateway.')

test('MCP topbar discovery, authorization, confirmation, stale revalidation, read, set, and reset', async ({ page }: { page: Page }): Promise<void> => {
  test.setTimeout(180_000)
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    await client.initialize()
    expect(resultStatus(await client.call('local_theme_token_operation', { pairing_id: 'unauthorized', action: 'discover' }))).toEqual({ error: 'pairing_required' })
    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    await page.getByRole('tab', { name: 'Branding', exact: true }).click()
    const pairingId: string = await pairLocalClient(page, client)
    const driver: ReturnType<typeof createMcpVerificationDriver> = await bindMcpVerificationDriver(page, client, pairingId)
    await driver.phase('paired')
    const discovery: Record<string, unknown> = await driver.call({ action: 'discover' })
    expect(discovery.panel_branding_targets).toEqual(expect.arrayContaining([expect.objectContaining({ target: { kind: 'panel-branding', setting: 'topbar' }, values: [null, true, false], actions: ['read', 'preview', 'set', 'reset'] })]))
    const topbar: Locator = page.getByLabel('Filament topbar visibility', { exact: true })
    const beforePreview: string = await page.evaluate((): string => localStorage.getItem('ftb-theme') ?? '')
    await confirmIntent(page, client, { pairing_id: pairingId, action: 'preview', target: { kind: 'panel-branding', setting: 'topbar' }, value: true }, false)
    await expect(topbar).toHaveValue('inherit')
    expect(await page.evaluate((): string => localStorage.getItem('ftb-theme') ?? '')).toBe(beforePreview)
    const rejected: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'set', target: { kind: 'panel-branding', setting: 'topbar' }, value: 'false' }))
    await waitForOperation(client, String(rejected.operation_id), 'rejected')
    await confirmIntent(page, client, { pairing_id: pairingId, action: 'set', target: { kind: 'panel-branding', setting: 'topbar' }, value: false }, false)
    const operation: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'set', target: { kind: 'panel-branding', setting: 'topbar' }, value: false }))
      await driver.observePreview()
      await page.getByRole('button', { name: 'Confirm import' }).click()
      const approved: Record<string, unknown> = await driver.approve(String(operation.operation_id))
      expect(approved.operation_id).toBe(operation.operation_id)
     await expect(topbar).toHaveValue('disabled')
     const runtime: Frame | undefined = page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))
     await expect(runtime?.locator('.fi-topbar')).toBeHidden()
      await captureApprovedTopbarScreenshot(page, approved, topbar, runtime ?? page, 'test-results/ftb-055-approved-topbar.png')
     driver.transition('rendered')
     await driver.phase('rendered')
    const themeId: string = await page.evaluate((): string => localStorage.getItem('ftb-theme-active') ?? '')
    const read: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'read', target: { kind: 'panel-branding', setting: 'topbar' }, theme_id: themeId }))
    const readResult: Record<string, unknown> = await waitForOperation(client, String(read.operation_id), 'approved')
     const readEnvelope: Record<string, unknown> = readResult.result as Record<string, unknown>
     const readJson: Record<string, unknown> = JSON.parse(String(readEnvelope.json ?? '{}')) as Record<string, unknown>
     expect((readJson.read as Record<string, unknown>).effective).toBe(false)
    await confirmIntent(page, client, { pairing_id: pairingId, action: 'reset', target: { kind: 'panel-branding', setting: 'topbar' } }, true)
    await expect(topbar).toHaveValue('inherit')
    const reenable: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'set', target: { kind: 'panel-branding', setting: 'topbar' }, value: false }))
    await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeVisible({ timeout: 20_000 })
    await page.getByRole('button', { name: 'Confirm import' }).click()
    await waitForOperation(client, String(reenable.operation_id), 'approved')
    await expect(topbar).toHaveValue('disabled')
    const stale: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'set', target: { kind: 'panel-branding', setting: 'topbar' }, value: true }))
    await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeVisible({ timeout: 20_000 })
    const revisionAtDialogVisible: BrowserRevisionSnapshot = await readBrowserRevision(page)
    await expect(page.getByRole('button', { name: 'Confirm import' })).toBeEnabled({ timeout: 20_000 })
    const revisionAtPreview: BrowserRevisionSnapshot = await readBrowserRevision(page)
    let authorizeRevision: number | null = null
    page.on('request', (request: import('@playwright/test').Request): void => {
      if (!request.url().includes('authorize')) return
      console.log(`FTB055 authorize request ${request.url().replace(/\/operations\/[^/]+/, '/operations/<redacted>')}`)
      const body: Record<string, unknown> = JSON.parse(request.postData() ?? '{}') as Record<string, unknown>
      authorizeRevision = typeof body.revision === 'number' ? body.revision : null
    })
    const staleName: string = `Stale topbar edit ${Date.now()}`
    await page.getByLabel('App name', { exact: true }).evaluate((input: HTMLInputElement, value: string): void => {
      input.value = value
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }, staleName)
    await expect.poll(async (): Promise<string | undefined> => page.evaluate((): string | undefined => {
      const id: string = localStorage.getItem('ftb-theme-active') ?? ''
      const raw: string = localStorage.getItem(`ftb-theme:${id}`) ?? '{}'
      const state: { branding?: { appName?: string } } = JSON.parse(raw) as { branding?: { appName?: string } }
      return state.branding?.appName
    })).toBe(staleName)
    const revisionAfterInput: BrowserRevisionSnapshot = await readBrowserRevision(page)
    const revisionAtConfirm: BrowserRevisionSnapshot = await readBrowserRevision(page)
    await page.getByRole('button', { name: 'Confirm import' }).click()
    let staleResult: Record<string, unknown>
    try {
      staleResult = await waitForOperation(client, String(stale.operation_id), 'rejected')
    } catch (error) {
      const terminal: Record<string, unknown> = resultStatus(await client.call('local_theme_operation_status', { operation_id: stale.operation_id }))
      const diagnostics: Record<string, unknown> = { revisionAtDialogVisible, revisionAtPreview, revisionAfterInput, revisionAtConfirm, authorizeRevision, staleOperationId: String(stale.operation_id).slice(0, 64), terminal: { status: terminal.status, error_category: terminal.error_category, revisions: findRevisionValues(terminal) } }
      console.log(`FTB055 stale diagnostics ${JSON.stringify(diagnostics)}`)
      await test.info().attach('ftb055-stale-revisions.json', { body: JSON.stringify(diagnostics, null, 2), contentType: 'application/json' })
      await page.screenshot({ path: 'test-results/ftb-055-stale-assertion.png', fullPage: true })
      throw error
    }
    expect(staleResult.error_category).toBe('stale_revision')
    await expect(topbar).toHaveValue('disabled')
  } finally {
    await client.close()
  }
})

type BrowserRevisionSnapshot = { revision: number; appName: string; activeThemeId: string }

async function readBrowserRevision(page: Page): Promise<BrowserRevisionSnapshot> {
  return page.evaluate((): BrowserRevisionSnapshot => {
    const activeThemeId: string = localStorage.getItem('ftb-theme-active') ?? ''
    const activeState: Record<string, unknown> = JSON.parse(localStorage.getItem(`ftb-theme:${activeThemeId}`) ?? '{}') as Record<string, unknown>
    const collection: unknown = JSON.parse(localStorage.getItem('ftb-themes') ?? '[]') as unknown
    const serialized: string = JSON.stringify({ collection, activeId: activeThemeId, activeState })
    let left: number = 0x811c9dc5
    let right: number = 0x9e3779b9
    for (let index: number = 0; index < serialized.length; index += 1) {
      const code: number = serialized.charCodeAt(index)
      left = Math.imul(left ^ code, 0x01000193) >>> 0
      right = Math.imul(right ^ code, 0x85ebca6b) >>> 0
    }
    return { revision: (left & 0x1fffff) * 0x1_0000_0000 + right, appName: String(activeState.branding && (activeState.branding as Record<string, unknown>).appName || ''), activeThemeId }
  })
}

function findRevisionValues(value: unknown, path: string = '$'): Array<{ path: string; value: number }> {
  if (Array.isArray(value)) return value.flatMap((entry: unknown, index: number): Array<{ path: string; value: number }> => findRevisionValues(entry, `${path}[${index}]`))
  if (value === null || typeof value !== 'object') return []
  return Object.entries(value as Record<string, unknown>).flatMap(([key, entry]: [string, unknown]): Array<{ path: string; value: number }> => {
    const nextPath: string = `${path}.${key}`
    const own: Array<{ path: string; value: number }> = key.toLowerCase().includes('revision') && typeof entry === 'number' ? [{ path: nextPath, value: entry }] : []
    return [...own, ...findRevisionValues(entry, nextPath)]
  })
}

test('MCP clients keep sequentially paired browser contexts isolated', async ({ browser }: { browser: Browser }): Promise<void> => {
  test.setTimeout(180_000)
  const contextA: BrowserContext = await browser.newContext()
  const contextB: BrowserContext = await browser.newContext()
  const pageA: Page = await contextA.newPage()
  const pageB: Page = await contextB.newPage()
  const clientA: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  const clientB: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    await clientA.initialize()
    await clientB.initialize()
    await pageA.goto(builderBaseUrl)
    await pageA.evaluate(resetBuilderStorage)
    await pageA.reload()
    await pageA.getByRole('tab', { name: 'Branding', exact: true }).click()
    const pairingA: string = await pairLocalClient(pageA, clientA)
    await confirmIntent(pageA, clientA, { pairing_id: pairingA, action: 'set', target: { kind: 'panel-branding', setting: 'topbar' }, value: false }, true)
    await expect(pageA.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('disabled')

    await pageB.goto(builderBaseUrl)
    await pageB.evaluate(resetBuilderStorage)
    await pageB.reload()
    await pageB.getByRole('tab', { name: 'Branding', exact: true }).click()
    const pairingB: string = await pairLocalClient(pageB, clientB)
    await confirmIntent(pageB, clientB, { pairing_id: pairingB, action: 'set', target: { kind: 'panel-branding', setting: 'topbar' }, value: true }, true)
    await expect(pageB.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('enabled')
    await expect(pageA.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('disabled')
  } finally {
    await clientA.close()
    await clientB.close()
    await contextA.close()
    await contextB.close()
  }
})

test('MCP driver rejects approval overlap and binds a delayed active theme before mutation', async ({ page }: { page: Page }): Promise<void> => {
  test.setTimeout(180_000)
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    await client.initialize()
    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    await page.getByLabel('Theme tools', { exact: true }).click()
    await page.getByRole('button', { name: 'Pair local client' }).click()
    const pairingId: string = (await page.getByTestId('pairing-id').textContent()) ?? ''
    expect(pairingId).toMatch(/^[A-Za-z0-9_-]{16,}$/)
    const approvalResponse: Promise<Response> = page.waitForResponse((response: Response): boolean => response.url().endsWith(`/local-theme/relay/pairings/${pairingId}/approve`))
    const unboundPoll: Promise<Response> = page.waitForResponse((response: Response): boolean => response.url().endsWith('/local-theme/relay/sessions/poll') && response.status() === 404 && response.headers()['x-ftb-relay-reason'] === 'process_unbound')
    await page.getByRole('button', { name: 'Approve pairing' }).click()
    expect((await approvalResponse).status()).toBe(200)
    await unboundPoll
    const successfulPoll: Promise<Response> = page.waitForResponse((response: Response): boolean => response.url().endsWith('/local-theme/relay/sessions/poll') && response.status() === 200)
    await expect.poll(async (): Promise<unknown> => resultStatus(await client.call('local_theme_pair', { pairing_id: pairingId })).status).toBe('approved')
    expect((await successfulPoll).status()).toBe(200)
    const driver: ReturnType<typeof createMcpVerificationDriver> = await bindMcpVerificationDriver(page, client, pairingId)
    const first: Record<string, unknown> = await driver.call({ action: 'set', target: { kind: 'panel-branding', setting: 'topbar' }, value: false })
    await expect(driver.call({ action: 'set', target: { kind: 'panel-branding', setting: 'topbar' }, value: true })).rejects.toThrow('approval_overlap')
    await page.getByRole('button', { name: 'Cancel import' }).click()
    await waitForOperation(client, String(first.operation_id), 'rejected')
  } finally {
    await client.close()
  }
})
