import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest'
import PairingIdField from '@/components/PairingIdField.vue'

afterEach((): void => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('pairing ID field', (): void => {
  it('copies only the pairing ID and announces success', async (): Promise<void> => {
    const writeText: Mock<(text: string) => Promise<void>> = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const wrapper: VueWrapper = mount(PairingIdField, { props: { pairingId: 'public-id', expiresAt: null } })
    try {
      await wrapper.get('button').trigger('click')
      await flushPromises()
      expect(writeText).toHaveBeenCalledExactlyOnceWith('public-id')
      expect(wrapper.get('button').text()).toBe('Copied')
      expect(wrapper.get('[role="status"]').text()).toBe('Copied')
    } finally { wrapper.unmount() }
  })

  it('keeps the ID selectable and reports clipboard denial honestly', async (): Promise<void> => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } })
    const wrapper: VueWrapper = mount(PairingIdField, { props: { pairingId: 'public-id', expiresAt: null } })
    try {
      await wrapper.get('button').trigger('click')
      await flushPromises()
      expect(wrapper.get('[role="status"]').text()).toContain('select the ID')
      expect(wrapper.get('[data-testid="pairing-id"]').text()).toBe('public-id')
      expect(wrapper.get('button').text()).toBe('Copy ID')
    } finally { wrapper.unmount() }
  })

  it('counts down to zero, responds to an updated expiry, and cleans up its timer', async (): Promise<void> => {
    vi.useFakeTimers()
    vi.setSystemTime(1_000_000)
    const wrapper: VueWrapper = mount(PairingIdField, { props: { pairingId: 'public-id', expiresAt: Date.now() + 2_000 } })
    expect(wrapper.get('[role="timer"]').text()).toBe('Expires in 0:02')
    await vi.advanceTimersByTimeAsync(1_000)
    expect(wrapper.get('[role="timer"]').text()).toBe('Expires in 0:01')
    await vi.advanceTimersByTimeAsync(2_000)
    expect(wrapper.get('[role="timer"]').text()).toBe('Expired')
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
    await wrapper.setProps({ expiresAt: Date.now() + 3_600_000 })
    expect(wrapper.get('[role="timer"]').text()).toBe('Expires in 1:00:00')
    expect(wrapper.get('button').attributes('disabled')).toBeUndefined()
    wrapper.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
