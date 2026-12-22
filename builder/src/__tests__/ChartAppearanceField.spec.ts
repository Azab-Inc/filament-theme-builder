import { describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChartAppearanceField from '@/components/ChartAppearanceField.vue'
import { CHART_APPEARANCE_CONTROLS } from '@/registry/chart-appearance-catalog'
import type { ChartAppearanceControl } from '@/models/chart-appearance-control.model'
import { createThemeState, resetThemeStateTest } from './theme-state-test-helpers'

describe('chart appearance field UI', (): void => {
  resetThemeStateTest()
  it('rejects invalid numeric drafts and resets validation when mode changes', async (): Promise<void> => {
    const store: ReturnType<typeof createThemeState> = createThemeState()
    const control: ChartAppearanceControl = CHART_APPEARANCE_CONTROLS.find((candidate: ChartAppearanceControl): boolean => candidate.targetId === 'dashboard.chart' && candidate.id === 'line-tension')!
    const wrapper: VueWrapper = mount(ChartAppearanceField, { props: { control, activeMode: 'light', chartType: 'line' } })
    try {
      await wrapper.get('input[type="number"]').setValue('2')
      expect(store.theme.overrides).toHaveLength(0)
      expect(wrapper.get('[role="status"]').text()).toContain('Enter a number from 0 to 1')
      await wrapper.setProps({ activeMode: 'dark' })
      expect(wrapper.get('[role="status"]').text()).not.toContain('Enter a number')
      await wrapper.get('input[type="number"]').setValue('0.5')
      expect(store.theme.overrides[0]).toMatchObject({ darkValue: 0.5 })
      await wrapper.setProps({ chartType: 'bar' })
      expect(wrapper.get('input').attributes('disabled')).toBeDefined()
      expect(wrapper.get('[role="status"]').text()).toContain('Applies to line, radar, scatter')
    } finally { wrapper.unmount() }
  })
})
