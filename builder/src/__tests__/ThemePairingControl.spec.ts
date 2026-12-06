import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import ThemePairingControl from '@/components/ThemePairingControl.vue'

const { start, status, approve, relayStart, disconnect } = vi.hoisted(() => ({ start: vi.fn(), status: vi.fn(), approve: vi.fn(), relayStart: vi.fn(), disconnect: vi.fn() }))
vi.mock('@/composables/use-theme-pairing', () => ({
  createThemePairingClient: () => ({ start, status, approve }),
}))
vi.mock('@/composables/use-theme-relay', () => ({ INITIAL_CLIENT_WAIT_MS: 300_000, createThemeRelayClient: () => ({ start: relayStart, disconnect }) }))

describe('ThemePairingControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    start.mockReset().mockResolvedValue({ pairingId: 'pair', tabKey: new Uint8Array(32), sessionId: null, expiresAt: Date.now() + 60_000 })
    status.mockReset().mockResolvedValue({ version: 1, pairingId: 'pair', status: 'pending', expiresAt: Date.now() + 60_000 })
    approve.mockReset().mockImplementation(async (pairing) => { pairing.sessionId = 'session'; pairing.expiresAt = Date.now() + 60_000; return { status: 'approved' } })
    relayStart.mockReset().mockReturnValue(vi.fn())
    disconnect.mockReset().mockResolvedValue(undefined)
  })

  it('starts a same-origin pairing and announces that it is pending', async () => {
    const wrapper: ReturnType<typeof mount> = mount(ThemePairingControl)
    const button = wrapper.get('button')
    expect(button.attributes('disabled')).toBeUndefined()
    await button.trigger('click')
    expect(start).toHaveBeenCalledOnce()
    expect(wrapper.get('[role="status"]').text()).toContain('Pairing request created')
  })

  it('does not install a pairing after a deferred start resolves after cancellation', async (): Promise<void> => {
    let resolveStart: ((pairing: { pairingId: string; tabKey: Uint8Array; sessionId: string | null; expiresAt: number }) => void) | undefined
    start.mockReturnValue(new Promise((resolve: (pairing: { pairingId: string; tabKey: Uint8Array; sessionId: string | null; expiresAt: number }) => void): void => { resolveStart = resolve }))
    const wrapper: ReturnType<typeof mount> = mount(ThemePairingControl)
    await wrapper.get('button[aria-label="Pair local client"]').trigger('click')
    wrapper.unmount()
    const created: { pairingId: string; tabKey: Uint8Array; sessionId: string | null; expiresAt: number } = { pairingId: 'stale', tabKey: new Uint8Array(32).fill(7), sessionId: null, expiresAt: Date.now() + 60_000 }
    resolveStart?.(created)
    await flushPromises()
    expect(relayStart).not.toHaveBeenCalled()
    expect(created.tabKey.every((byte: number): boolean => byte === 0)).toBe(true)
  })

  it('shows the pending client claim and requires explicit browser approval', async () => {
    status.mockResolvedValue({ version: 1, pairingId: 'pair', status: 'pending', claimId: 'f'.repeat(64), expiresAt: Date.now() + 60_000 })
    const wrapper: ReturnType<typeof mount> = mount(ThemePairingControl)
    await wrapper.get('button[aria-label="Pair local client"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('local MCP client')
    await wrapper.get('button[aria-label="Approve pairing"]').trigger('click')
    expect(approve).toHaveBeenCalledWith(expect.objectContaining({ pairingId: 'pair' }), 'f'.repeat(64))
    expect(relayStart).toHaveBeenCalledOnce()
    expect(wrapper.get('[role="status"]').text()).toContain('waiting for the client connection')
  })

  it('announces connected only after the relay reports a successful poll and heartbeat', async (): Promise<void> => {
    let ready: (() => void) | undefined
    relayStart.mockImplementation((_onNotice: unknown, _onError: unknown, onReady: () => void): ReturnType<typeof vi.fn> => { ready = onReady; return vi.fn() })
    status.mockResolvedValue({ version: 1, pairingId: 'pair', status: 'pending', claimId: 'f'.repeat(64), expiresAt: Date.now() + 60_000 })
    const wrapper: ReturnType<typeof mount> = mount(ThemePairingControl)
    await wrapper.get('button[aria-label="Pair local client"]').trigger('click')
    await flushPromises()
    await wrapper.get('button[aria-label="Approve pairing"]').trigger('click')
    expect(wrapper.get('[role="status"]').text()).toContain('waiting for the client connection')
    ready?.()
    await flushPromises()
    expect(wrapper.get('[role="status"]').text()).toContain('connected')
  })

  it('retains credentials during a transient relay failure', async (): Promise<void> => {
    let reportError: ((error: Error) => void) | undefined
    relayStart.mockImplementation((_onNotice: unknown, onError: (error: Error) => void): ReturnType<typeof vi.fn> => { reportError = onError; return vi.fn() })
    status.mockResolvedValue({ version: 1, pairingId: 'pair', status: 'pending', claimId: 'f'.repeat(64), expiresAt: Date.now() + 60_000 })
    const wrapper: ReturnType<typeof mount> = mount(ThemePairingControl)
    await wrapper.get('button[aria-label="Pair local client"]').trigger('click')
    await flushPromises()
    await wrapper.get('button[aria-label="Approve pairing"]').trigger('click')
    expect(reportError).toBeDefined()
    reportError?.(new Error('relay_unavailable'))
    await flushPromises()
    expect(wrapper.get('[role="status"]').text()).toContain('retaining credentials')
    expect(wrapper.find('[data-testid="pairing-id"]').exists()).toBe(true)
  })

  it('keeps the pairing credentials intact while approval is in flight', async (): Promise<void> => {
    vi.useFakeTimers()
    try {
      let resolveApproval: ((value: { status: string }) => void) | undefined
      const approval: Promise<{ status: string }> = new Promise((resolve: (value: { status: string }) => void): void => { resolveApproval = resolve })
      status.mockReset()
        .mockResolvedValueOnce({ version: 1, pairingId: 'pair', status: 'pending', claimId: 'f'.repeat(64), expiresAt: Date.now() + 60_000 })
        .mockResolvedValue({ version: 1, pairingId: 'pair', status: 'approved', expiresAt: Date.now() + 60_000 })
      approve.mockReturnValue(approval)
      const wrapper: ReturnType<typeof mount> = mount(ThemePairingControl)

      await wrapper.get('button[aria-label="Pair local client"]').trigger('click')
      await flushPromises()
      const approvalClick: Promise<void> = wrapper.get('button[aria-label="Approve pairing"]').trigger('click')
      await vi.advanceTimersByTimeAsync(2_000)

      expect(wrapper.find('[data-testid="pairing-id"]').exists()).toBe(true)
      resolveApproval?.({ status: 'approved' })
      await approvalClick
      expect(relayStart).toHaveBeenCalledOnce()
    } finally {
      vi.useRealTimers()
    }
  })

  it('does not start a relay when deferred approval resolves after unmount', async (): Promise<void> => {
    let resolveApproval: ((value: { status: string }) => void) | undefined
    approve.mockReturnValue(new Promise((resolve: (value: { status: string }) => void): void => { resolveApproval = resolve }))
    status.mockResolvedValue({ version: 1, pairingId: 'pair', status: 'pending', claimId: 'f'.repeat(64), expiresAt: Date.now() + 60_000 })
    const wrapper: ReturnType<typeof mount> = mount(ThemePairingControl)
    await wrapper.get('button[aria-label="Pair local client"]').trigger('click')
    await flushPromises()
    const approvalClick: Promise<void> = wrapper.get('button[aria-label="Approve pairing"]').trigger('click')
    wrapper.unmount()
    resolveApproval?.({ status: 'approved' })
    await approvalClick
    expect(relayStart).not.toHaveBeenCalled()
  })

  it('ignores an in-flight stale claim response after browser approval owns the pairing', async (): Promise<void> => {
    vi.useFakeTimers()
    try {
    let resolveStatus: ((value: { version: number; pairingId: string; status: string; expiresAt: number }) => void) | undefined
    const delayedStatus: Promise<{ version: number; pairingId: string; status: string; expiresAt: number }> = new Promise((resolve: (value: { version: number; pairingId: string; status: string; expiresAt: number }) => void): void => { resolveStatus = resolve })
    status.mockReset().mockResolvedValueOnce({ version: 1, pairingId: 'pair', status: 'pending', claimId: 'f'.repeat(64), expiresAt: Date.now() + 60_000 }).mockReturnValueOnce(delayedStatus)
    const wrapper: ReturnType<typeof mount> = mount(ThemePairingControl)
    await wrapper.get('button[aria-label="Pair local client"]').trigger('click')
    await flushPromises()
    await vi.advanceTimersByTimeAsync(2_000)
    const approval: ReturnType<typeof wrapper.get> = wrapper.get('button[aria-label="Approve pairing"]')
    resolveStatus?.({ version: 1, pairingId: 'pair', status: 'expired', expiresAt: 0 })
    await approval.trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="status"]').text()).toContain('waiting for the client connection')
    } finally { vi.useRealTimers() }
  })

  it('disconnects an approved relay explicitly', async () => {
    status.mockResolvedValue({ version: 1, pairingId: 'pair', status: 'pending', claimId: 'f'.repeat(64), expiresAt: Date.now() + 60_000 })
    const wrapper = mount(ThemePairingControl)
    await wrapper.get('button[aria-label="Pair local client"]').trigger('click')
    await flushPromises()
    await wrapper.get('button[aria-label="Approve pairing"]').trigger('click')
    await wrapper.get('button[aria-label="Disconnect local client"]').trigger('click')
    expect(disconnect).toHaveBeenCalledOnce()
    expect(wrapper.get('[role="status"]').text()).toContain('disconnected')
  })
})
