import { describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import AnalyticsConsentBanner from '@/components/AnalyticsConsentBanner.vue'
import AnalyticsPrivacyDialog from '@/components/AnalyticsPrivacyDialog.vue'

describe('analytics privacy controls', (): void => {
  it('renders the disclosure and emits an explicit accept or decline decision', async (): Promise<void> => {
    const wrapper: VueWrapper = mount(AnalyticsConsentBanner, {
      props: { visible: true },
    })

    const region: ReturnType<VueWrapper['get']> = wrapper.get('[role="region"][aria-label="Analytics consent"]')
    expect(region.text()).toContain('Microsoft Clarity')
    expect(region.text()).toContain('off unless you accept')
    expect(region.text()).toContain('masked')
    expect(region.text()).toContain('do not identify you')

    await wrapper.get('button[data-analytics-accept]').trigger('click')
    await wrapper.get('button[data-analytics-decline]').trigger('click')

    expect(wrapper.emitted('accept')).toHaveLength(1)
    expect(wrapper.emitted('decline')).toHaveLength(1)
    wrapper.unmount()
  })

  it('hides the banner when it is not visible', (): void => {
    const wrapper: VueWrapper = mount(AnalyticsConsentBanner, {
      props: { visible: false },
    })

    expect(wrapper.find('[data-analytics-consent]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('shows the current privacy choice and supports changing it from settings', async (): Promise<void> => {
    const wrapper: VueWrapper = mount(AnalyticsPrivacyDialog, {
      props: { open: true, consent: 'granted' },
    })

    const dialog: ReturnType<VueWrapper['get']> = wrapper.get('[role="dialog"][aria-label="Privacy settings"]')
    expect(dialog.text()).toContain('Analytics is on')
    expect(dialog.text()).toContain('masked')
    expect(dialog.text()).toContain('turning it off')

    await wrapper.get('button[data-analytics-decline]').trigger('click')
    await wrapper.get('button[data-analytics-close]').trigger('click')

    expect(wrapper.emitted('decline')).toHaveLength(1)
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()

    const undecided: VueWrapper = mount(AnalyticsPrivacyDialog, {
      props: { open: true, consent: null },
    })
    expect(undecided.get('[role="dialog"]').text()).toContain('Analytics is off')
    expect(undecided.get('button[data-analytics-accept]').text()).toContain('Accept analytics')
    undecided.unmount()
  })
})
