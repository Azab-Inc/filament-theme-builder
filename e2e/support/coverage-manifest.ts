import { expect, type Locator, type Page } from '@playwright/test'
import type { StdioMcpClient } from './stdio-mcp-client.model'
import type { CoverageUiSnapshot } from './coverage-manifest-ui.model'
import type { CoverageReadEnvelope } from './coverage-manifest-read.model'
import { resultStatus, waitForOperation } from './density-mcp'

export async function readCoverageUiSnapshot(page: Page): Promise<CoverageUiSnapshot> {
  const panel: Locator = page.locator('[data-editor-section="coverage"] .coverage-manifest')
  await expect(panel).toBeVisible()
  return panel.evaluate((root: Element): CoverageUiSnapshot => {
    const numberAttribute: (name: string) => number = (name: string): number => {
      const value: string | null = root.getAttribute(name)
      if (value === null || !/^\d+$/.test(value)) throw new Error(`Missing numeric coverage attribute ${name}.`)
      return Number(value)
    }
    const gate: Element | null = root.querySelector('[data-coverage-gate]')
    const rows: Element[] = Array.from(root.querySelectorAll('[data-coverage-entry]'))
    return {
      schema: root.getAttribute('data-coverage-schema'),
      minimumSupported: root.getAttribute('data-coverage-minimum-supported'),
      latestTested: root.getAttribute('data-coverage-latest-tested'),
      counts: {
        total: numberAttribute('data-coverage-total'),
        supported: numberAttribute('data-coverage-supported'),
        partial: numberAttribute('data-coverage-partial'),
        missing: numberAttribute('data-coverage-missing'),
        notApplicable: numberAttribute('data-coverage-not-applicable'),
      },
      gate: {
        objectiveReady: gate?.getAttribute('data-objective-ready') === 'true',
        blockingCount: Number(gate?.getAttribute('data-blocking-count') ?? 'NaN'),
      },
      ids: rows.map((row: Element): string => row.getAttribute('data-coverage-entry') ?? ''),
      statuses: rows.map((row: Element): string => row.getAttribute('data-status') ?? ''),
    }
  })
}

export async function beginCoverageRead(client: StdioMcpClient, pairingId: string, themeId: string): Promise<string> {
  const pending: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', {
    pairing_id: pairingId,
    action: 'read',
    theme_id: themeId,
    target: { kind: 'coverage' },
  }))
  expect(pending).toMatchObject({ kind: 'export', status: 'pending', target: { kind: 'coverage' } })
  return String(pending.operation_id)
}

export async function completeCoverageRead(client: StdioMcpClient, operationId: string): Promise<CoverageReadEnvelope> {
  const approved: Record<string, unknown> = await waitForOperation(client, operationId, 'approved')
  const result: Record<string, unknown> = approved.result as Record<string, unknown>
  const envelope: Record<string, unknown> = JSON.parse(String(result.json)) as Record<string, unknown>
  return envelope as unknown as CoverageReadEnvelope
}
