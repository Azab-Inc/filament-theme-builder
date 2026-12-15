import type { Page } from '@playwright/test'
import { builderBaseUrl } from '../urls'
import type { StdioMcpClient } from './stdio-mcp-client.model'
import { composeLocalThemeCommand, startStdioMcpClient } from './stdio-mcp-client'
import { pairLocalClient } from './density-mcp'
import { resetBuilderStorage } from './reset-builder-storage'

export type Ftb056McpSession = {
  client: StdioMcpClient
  pairingId: string
  themeId: string
}

export async function openFtb056McpSession(page: Page): Promise<Ftb056McpSession> {
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  await client.initialize()
  await page.goto(builderBaseUrl)
  await page.evaluate(resetBuilderStorage)
  await page.reload()
  const pairingId: string = await pairLocalClient(page, client)
  const themeId: string = await page.evaluate((): string => sessionStorage.getItem('ftb-theme-active') ?? '')
  await page.getByRole('tab', { name: 'Components', exact: true }).click()
  return { client, pairingId, themeId }
}
