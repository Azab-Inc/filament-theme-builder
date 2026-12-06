import { expect, test } from '@playwright/test'

const baseUrl: string = process.env.COMPOSE_BASE_URL ?? 'http://127.0.0.1:4175'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires a running Compose stack')

test('preview acknowledgement is correlated to the current iframe update', async ({ page }: { page: import('@playwright/test').Page }): Promise<void> => {
  await page.goto(baseUrl)
  await expect(page.locator('iframe[title="Filament preview"]')).toBeVisible()
  const resultPromise: Promise<Array<Record<string, unknown>>> = page.evaluate(async (): Promise<Array<Record<string, unknown>>> => {
    const iframe: HTMLIFrameElement = document.querySelector<HTMLIFrameElement>('iframe[title="Filament preview"]')!
    const source: Window = iframe.contentWindow!
    const events: Array<Record<string, unknown>> = []
    const listener: (event: MessageEvent) => void = (event: MessageEvent): void => {
      if (event.source === source && event.data?.type === 'ftb:preview:ack') events.push(event.data as Record<string, unknown>)
    }
    window.addEventListener('message', listener)
    await new Promise<void>((resolve: () => void): void => { window.setTimeout(resolve, 1500) })
    window.removeEventListener('message', listener)
    return events
  })
  await page.getByRole('button', { name: 'Dark mode' }).click()
  const result: Array<Record<string, unknown>> = await resultPromise
  expect(result.length).toBeGreaterThan(0)
  for (const event of result) {
    expect(event).toMatchObject({ type: 'ftb:preview:ack', protocolVersion: 1, applied: true })
    expect(event.nonce).toMatch(/^[a-f0-9]{64}$/)
    expect(['light', 'dark']).toContain(event.activeMode)
  }
})
