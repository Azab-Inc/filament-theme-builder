import { expect, test, type Page } from '@playwright/test'
import type { StdioMcpClient } from './support/stdio-mcp-client.model'
import { builderBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'
import { composeLocalThemeCommand, startStdioMcpClient } from './support/stdio-mcp-client'
import { discoverCapabilities, pairLocalClient, resultStatus, waitForOperation } from './support/density-mcp'

test.skip(process.env.COMPOSE_E2E !== '1', 'FTB-031 MCP contrast guidance requires the isolated Compose gateway.')
test.setTimeout(120_000)

type ContrastReadEnvelope = {
  schemaVersion: number
  read: {
    mode: 'light' | 'dark'
    effective: null
    provenance: 'derived'
    target: { kind: 'contrast' }
    contrast: {
      mode: 'light' | 'dark'
      requirement: { standard: string; minimumRatio: number }
      notice: string
      pairs: Array<{ id: string; status: string; ratio: number | null; foreground: { name: string }; background: { name: string } }>
    }
  }
}

async function readContrast(client: StdioMcpClient, pairingId: string, themeId: string, mode: 'light' | 'dark'): Promise<ContrastReadEnvelope> {
  const pending: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', {
    pairing_id: pairingId,
    action: 'read',
    theme_id: themeId,
    target: { kind: 'contrast' },
    mode,
  }))
  expect(pending).toMatchObject({ kind: 'export', status: 'pending', target: { kind: 'contrast' } })
  const approved: Record<string, unknown> = await waitForOperation(client, String(pending.operation_id), 'approved')
  const result: Record<string, unknown> = approved.result as Record<string, unknown>
  const envelope: Record<string, unknown> = JSON.parse(String(result.json)) as Record<string, unknown>
  return envelope as unknown as ContrastReadEnvelope
}

test('stdio MCP contrast discovery and reads are authorized, mode-aware, and read-only', async ({ page }: { page: Page }): Promise<void> => {
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    await client.initialize()
    expect(resultStatus(await client.call('local_theme_token_operation', { pairing_id: 'not-authorized', action: 'discover' }))).toEqual({ error: 'pairing_required' })

    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    const pairingId: string = await pairLocalClient(page, client)
    const themeId: string = await page.evaluate((): string => sessionStorage.getItem('ftb-theme-active') ?? localStorage.getItem('ftb-theme-active') ?? '')
    expect(themeId).not.toBe('')

    const discovery: Record<string, unknown> = await discoverCapabilities(client, pairingId)
    expect(discovery.target_kinds).toEqual(expect.arrayContaining(['contrast']))
    const contrast: Record<string, unknown> = discovery.contrast_guidance as Record<string, unknown>
    expect(contrast).toMatchObject({
      scope: 'foundations',
      target: { kind: 'contrast' },
      actions: ['read'],
      modes: ['light', 'dark'],
      requirement: { standard: 'wcag-aa-normal-text-guidance', minimumRatio: 4.5 },
      exclusions: ['semantic', 'raw', 'customCss', 'renderedStates'],
    })
    const pairs: Array<Record<string, unknown>> = contrast.pairs as Array<Record<string, unknown>>
    expect(pairs).toHaveLength(18)
    expect(pairs.filter((pair: Record<string, unknown>): boolean => pair.treatment === 'evaluated')).toHaveLength(12)
    expect(pairs.filter((pair: Record<string, unknown>): boolean => pair.treatment === 'exempt')).toHaveLength(6)
    expect(String(contrast.notice)).toContain('does not certify the whole theme as accessible')
    expect(String(contrast.notice)).toContain('Disabled text rows are informational and exempt from normative AA failure guidance')

    expect(resultStatus(await client.call('local_theme_token_operation', {
      pairing_id: 'not-authorized', action: 'read', theme_id: themeId, target: { kind: 'contrast' }, mode: 'light',
    }))).toEqual({ error: 'pairing_required' })
    expect(resultStatus(await client.call('local_theme_token_operation', {
      pairing_id: 'not-authorized', action: 'set', theme_id: themeId, target: { kind: 'contrast' }, mode: 'light', value: '#123456',
    }))).toEqual({ error: 'pairing_required' })

    const before: string = await page.evaluate((): string => {
      const activeId: string = sessionStorage.getItem('ftb-theme-active') ?? localStorage.getItem('ftb-theme-active') ?? ''
      return localStorage.getItem(`ftb-theme:${activeId}`) ?? ''
    })
    const light: ContrastReadEnvelope = await readContrast(client, pairingId, themeId, 'light')
    const dark: ContrastReadEnvelope = await readContrast(client, pairingId, themeId, 'dark')
    expect(light.schemaVersion).toBe(10)
    expect(light.read).toMatchObject({ mode: 'light', effective: null, provenance: 'derived', target: { kind: 'contrast' } })
    expect(light.read.contrast.mode).toBe('light')
    expect(light.read.contrast.requirement).toEqual({ standard: 'wcag-aa-normal-text-guidance', minimumRatio: 4.5 })
    expect(light.read.contrast.pairs).toHaveLength(18)
    expect(light.read.contrast.pairs.filter((pair: ContrastReadEnvelope['read']['contrast']['pairs'][number]): boolean => pair.status === 'exempt')).toHaveLength(6)
    expect(light.read.contrast.pairs.filter((pair: ContrastReadEnvelope['read']['contrast']['pairs'][number]): boolean => pair.foreground.name === 'disabled').every((pair: ContrastReadEnvelope['read']['contrast']['pairs'][number]): boolean => pair.status === 'exempt')).toBe(true)
    expect(light.read.contrast.pairs.filter((pair: ContrastReadEnvelope['read']['contrast']['pairs'][number]): boolean => pair.foreground.name !== 'disabled').every((pair: ContrastReadEnvelope['read']['contrast']['pairs'][number]): boolean => pair.status === 'meets-guidance' || pair.status === 'below-guidance')).toBe(true)
    expect(dark.read.mode).toBe('dark')
    expect(dark.read.contrast.mode).toBe('dark')
    expect(dark.read.contrast.pairs).toHaveLength(18)
    expect(light.read.contrast.notice).toContain('does not certify the whole theme as accessible')

    const mutation: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', {
      pairing_id: pairingId,
      action: 'set',
      theme_id: themeId,
      target: { kind: 'contrast' },
      mode: 'light',
      value: '#123456',
    }))
    expect(mutation).toMatchObject({ kind: 'import', status: 'pending', action: 'set' })
    const rejected: Record<string, unknown> = await waitForOperation(client, String(mutation.operation_id), 'rejected')
    expect(['invalid_theme', 'invalid_target']).toContain(rejected.error_category)
    await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeHidden()
    const after: string = await page.evaluate((): string => {
      const activeId: string = sessionStorage.getItem('ftb-theme-active') ?? localStorage.getItem('ftb-theme-active') ?? ''
      return localStorage.getItem(`ftb-theme:${activeId}`) ?? ''
    })
    expect(after).toBe(before)
  } finally {
    await client.close()
  }
})
