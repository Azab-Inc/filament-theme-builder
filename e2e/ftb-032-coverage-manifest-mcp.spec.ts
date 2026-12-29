import { expect, test, type Locator, type Page } from '@playwright/test'
import type { StdioMcpClient } from './support/stdio-mcp-client.model'
import { builderBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'
import { composeLocalThemeCommand, startStdioMcpClient } from './support/stdio-mcp-client'
import { discoverCapabilities, pairLocalClient, resultStatus, waitForOperation } from './support/density-mcp'
import { beginCoverageRead, completeCoverageRead, readCoverageUiSnapshot } from './support/coverage-manifest'
import type { CoverageUiSnapshot } from './support/coverage-manifest-ui.model'
import type { CoverageReadEnvelope } from './support/coverage-manifest-read.model'

test.skip(process.env.COMPOSE_E2E !== '1', 'FTB-032 MCP coverage requires the isolated Compose gateway.')
test.setTimeout(180_000)

type ThemePersistenceSnapshot = {
  local: Record<string, string | null>
  session: Record<string, string | null>
  undoDisabled: boolean
  redoDisabled: boolean
}

async function themeStorageSnapshot(page: Page): Promise<ThemePersistenceSnapshot> {
  const storage: { local: Record<string, string | null>; session: Record<string, string | null> } = await page.evaluate((): { local: Record<string, string | null>; session: Record<string, string | null> } => {
    const collect: (area: Storage) => Record<string, string | null> = (area: Storage): Record<string, string | null> => Object.fromEntries(Object.keys(area).filter((key: string): boolean => key.startsWith('ftb-theme')).sort().map((key: string): [string, string | null] => [key, area.getItem(key)]))
    return { local: collect(localStorage), session: collect(sessionStorage) }
  })
  return {
    ...storage,
    undoDisabled: await page.getByRole('button', { name: 'Undo', exact: true }).isDisabled(),
    redoDisabled: await page.getByRole('button', { name: 'Redo', exact: true }).isDisabled(),
  }
}

async function activeMode(page: Page): Promise<'light' | 'dark'> {
  return page.locator('[aria-label="Dark mode"]').first().evaluate((element: Element): 'light' | 'dark' => element.getAttribute('aria-pressed') === 'true' || element.getAttribute('aria-checked') === 'true' ? 'dark' : 'light')
}

test('stdio MCP coverage discovery and reads are authorized, UI-parity, read-only, and preserve theme history', async ({ page }: { page: Page }): Promise<void> => {
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  const secondClient: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    await client.initialize()
    await secondClient.initialize()
    expect(resultStatus(await client.call('local_theme_token_operation', { pairing_id: 'not-authorized', action: 'discover' }))).toEqual({ error: 'pairing_required' })

    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    const pairingId: string = await pairLocalClient(page, client)
    const themeId: string = await page.evaluate((): string => sessionStorage.getItem('ftb-theme-active') ?? localStorage.getItem('ftb-theme-active') ?? '')
    expect(themeId).not.toBe('')
    await page.getByRole('tab', { name: 'Coverage', exact: true }).click()
    const ui: CoverageUiSnapshot = await readCoverageUiSnapshot(page)
    expect(ui.schema).toBe('filament-visual-coverage')
    expect(ui.ids).toHaveLength(134)
    expect(new Set(ui.ids).size).toBe(134)
    expect(ui.statuses).toHaveLength(134)

    const beforeTheme: ThemePersistenceSnapshot = await themeStorageSnapshot(page)
    const beforeMode: 'light' | 'dark' = await activeMode(page)
    expect(beforeMode).toBe('light')

    const discovery: Record<string, unknown> = await discoverCapabilities(client, pairingId)
    expect(discovery.target_kinds).toEqual(expect.arrayContaining(['coverage']))
    const discoveryCoverage: Record<string, unknown> = discovery.coverage_manifest as Record<string, unknown>
    expect(discoveryCoverage).toMatchObject({
      scope: 'builder',
      target: { kind: 'coverage' },
      modes: ['shared'],
      actions: ['read'],
      schema: 'filament-visual-coverage',
      minimumSupportedFilament: ui.minimumSupported,
      latestTestedFilament: ui.latestTested,
      entryCount: ui.counts.total,
      counts: ui.counts,
      gate: { objectiveReady: ui.gate.objectiveReady, blockingCount: ui.gate.blockingCount },
    })

    expect(resultStatus(await client.call('local_theme_token_operation', {
      pairing_id: 'not-authorized', action: 'read', theme_id: themeId, target: { kind: 'coverage' },
    }))).toEqual({ error: 'pairing_required' })
    expect(resultStatus(await secondClient.call('local_theme_token_operation', {
      pairing_id: pairingId, action: 'discover',
    }))).toEqual({ error: 'pairing_required' })
    expect(resultStatus(await secondClient.call('local_theme_token_operation', {
      pairing_id: pairingId, action: 'read', theme_id: themeId, target: { kind: 'coverage' },
    }))).toEqual({ error: 'pairing_required' })

    const readOperationId: string = await beginCoverageRead(client, pairingId, themeId)
    expect(resultStatus(await secondClient.call('local_theme_operation_status', { operation_id: readOperationId }))).toEqual({ error: 'pairing_required' })
    const envelope: CoverageReadEnvelope = await completeCoverageRead(client, readOperationId)
    expect(envelope.schemaVersion).toBe(11)
    expect(envelope.read).toMatchObject({
      themeId,
      mode: 'shared',
      target: { kind: 'coverage' },
      effective: null,
      provenance: 'derived',
    })
    const coverage: CoverageReadEnvelope['read']['coverage'] = envelope.read.coverage
    expect(coverage.manifest.schema).toBe(ui.schema)
    expect(coverage.manifest.minimumSupportedFilament).toBe(ui.minimumSupported)
    expect(coverage.manifest.latestTestedFilament).toBe(ui.latestTested)
    expect(coverage.manifest.entries.map((entry: CoverageReadEnvelope['read']['coverage']['manifest']['entries'][number]): string => entry.id)).toEqual(ui.ids)
    expect(coverage.manifest.entries.map((entry: CoverageReadEnvelope['read']['coverage']['manifest']['entries'][number]): string => entry.status)).toEqual(ui.statuses)
    expect(new Set(coverage.manifest.entries.map((entry: CoverageReadEnvelope['read']['coverage']['manifest']['entries'][number]): string => entry.id)).size).toBe(134)
    expect(coverage.counts).toEqual(ui.counts)
    expect(coverage.gate.objectiveReady).toBe(ui.gate.objectiveReady)
    expect(coverage.gate.blockingCount).toBe(ui.gate.blockingCount)
    expect(coverage.gate.blockingIds).toHaveLength(ui.gate.blockingCount)
    expect(discoveryCoverage.counts).toEqual(coverage.counts)
    expect(discoveryCoverage.gate).toEqual(coverage.gate)
    expect(discoveryCoverage.schema).toBe(coverage.manifest.schema)

    expect(await themeStorageSnapshot(page)).toEqual(beforeTheme)
    expect(await activeMode(page)).toBe(beforeMode)

    const panel: Locator = page.locator('[data-editor-section="coverage"]')
    await panel.getByLabel('Status', { exact: true }).selectOption('missing')
    await expect(panel.locator('[data-coverage-entry]')).toHaveCount(ui.counts.missing)
    await panel.getByLabel('Search coverage', { exact: true }).fill('pagination')
    await expect(panel.locator('[data-coverage-entry="table.pagination"]')).toBeVisible()
    await panel.getByRole('button', { name: 'Clear filters', exact: true }).click()
    await page.getByRole('tab', { name: 'Foundations', exact: true }).click()
    await expect(page.locator('[data-editor-section="foundations"]')).toBeVisible()
    await page.getByRole('tab', { name: 'Coverage', exact: true }).click()
    await expect(panel).toBeVisible()
    expect(await themeStorageSnapshot(page)).toEqual(beforeTheme)
    expect(await activeMode(page)).toBe(beforeMode)

    await page.getByRole('button', { name: 'Dark mode', exact: true }).first().click()
    await expect.poll(async (): Promise<'light' | 'dark'> => activeMode(page)).toBe('dark')
    expect(await themeStorageSnapshot(page)).toEqual(beforeTheme)
    await page.getByRole('button', { name: 'Light mode', exact: true }).first().click()
    await expect.poll(async (): Promise<'light' | 'dark'> => activeMode(page)).toBe('light')
    expect(await themeStorageSnapshot(page)).toEqual(beforeTheme)

    const pendingMutation: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', {
      pairing_id: pairingId,
      action: 'set',
      theme_id: themeId,
      target: { kind: 'coverage' },
      value: '#123456',
    }))
    expect(pendingMutation).toMatchObject({ kind: 'import', status: 'pending', action: 'set' })
    const rejected: Record<string, unknown> = await waitForOperation(client, String(pendingMutation.operation_id), 'rejected')
    expect(['invalid_target', 'invalid_theme']).toContain(rejected.error_category)
    await expect(page.getByRole('dialog', { name: 'Import preview', exact: true })).toBeHidden()
    expect(await themeStorageSnapshot(page)).toEqual(beforeTheme)
    expect(await activeMode(page)).toBe(beforeMode)
  } finally {
    await secondClient.close()
    await client.close()
  }
})
