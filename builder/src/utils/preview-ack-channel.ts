export type PreviewAckEvent = {
  status: 'applied' | 'rejected' | 'stale' | 'pending' | 'unavailable'
  nonce?: string
  themeId: string
  revision: number
  mode: 'light' | 'dark'
  reason?: string
}

const EVENT_NAME: string = 'ftb:preview-status'
let latestPreviewAck: PreviewAckEvent | null = null

export function publishPreviewAck(event: PreviewAckEvent): void {
  latestPreviewAck = event
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<PreviewAckEvent>(EVENT_NAME, { detail: event }))
}

export function waitForPreviewAck(expected: { themeId: string; revision: number; mode?: 'light' | 'dark' }, timeoutMs: number = 1_500): Promise<PreviewAckEvent> {
  if (typeof window === 'undefined') return Promise.resolve({ status: 'unavailable', themeId: expected.themeId, revision: expected.revision, mode: expected.mode ?? 'light' })
  if (latestPreviewAck !== null && matchesPreviewAck(latestPreviewAck, expected)) return Promise.resolve(latestPreviewAck)
  return new Promise<PreviewAckEvent>((resolve: (event: PreviewAckEvent) => void): void => {
    let settled: boolean = false
  const finish: (event: PreviewAckEvent) => void = (event: PreviewAckEvent): void => {
      if (settled) return
      settled = true
      window.removeEventListener(EVENT_NAME, listener as EventListener)
      window.clearTimeout(timer)
      resolve(event)
    }
  const listener: (raw: Event) => void = (raw: Event): void => {
      const event: PreviewAckEvent = (raw as CustomEvent<PreviewAckEvent>).detail
      if (event.themeId !== expected.themeId || event.revision !== expected.revision || (expected.mode !== undefined && event.mode !== expected.mode)) return
      finish(event)
    }
    const timer: number = window.setTimeout((): void => finish({ status: 'unavailable', themeId: expected.themeId, revision: expected.revision, mode: expected.mode ?? 'light' }), timeoutMs)
    window.addEventListener(EVENT_NAME, listener as EventListener)
  })
}

function matchesPreviewAck(event: PreviewAckEvent, expected: { themeId: string; revision: number; mode?: 'light' | 'dark' }): boolean {
  return event.themeId === expected.themeId && event.revision === expected.revision && (expected.mode === undefined || event.mode === expected.mode)
}
