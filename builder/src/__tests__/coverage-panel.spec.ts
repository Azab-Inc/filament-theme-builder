import { mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import CoveragePanel from '@/components/CoveragePanel.vue'
import type { CoverageManifestResult } from '@/models/coverage-manifest-result.model'
import { loadCoverageManifest } from '@/utils/coverage-manifest-source'

function mountPanel(model: CoverageManifestResult = loadCoverageManifest()): VueWrapper {
  return mount(CoveragePanel, { props: { model } })
}

function entryIds(wrapper: VueWrapper): string[] {
  return wrapper.findAll('[data-coverage-entry]').map((row: DOMWrapper<Element>): string => row.attributes('data-coverage-entry') ?? '')
}

describe('CoveragePanel', (): void => {
  it('renders the canonical manifest, versions, blocked gate, and all 134 distinguishable entries', (): void => {
    const wrapper: VueWrapper = mountPanel()
    const text: string = wrapper.text()

    expect(wrapper.get('h2').text()).toBe('Filament visual coverage')
    expect(text).toContain('Minimum supported Filament 5.9.0')
    expect(text).toContain('Latest tested Filament 5.9.0')
    expect(wrapper.get('[data-coverage-gate]').text()).toContain('Not ready for 1.0')
    expect(entryIds(wrapper)).toHaveLength(134)
    expect(wrapper.get('[data-coverage-entry="page.relation-manager"]').text()).toContain('relation-manager')
    expect(wrapper.get('[data-coverage-entry="page.relation-manager"]').text()).not.toContain('nested-resource')
    expect(wrapper.get('[data-coverage-entry="page.nested-resource"]').text()).toContain('nested-resource')
    expect(wrapper.get('[data-coverage-entry="page.relation-manager"]').attributes('data-status')).toBe('missing')
    expect(wrapper.get('[data-coverage-entry="navigation.profile"]').text()).toContain('showcase.navigation')
  })

  it('exposes machine-readable manifest summary attributes and omits eyebrow chrome', (): void => {
    const model: CoverageManifestResult = loadCoverageManifest()
    const wrapper: VueWrapper = mountPanel(model)
    const root: Omit<DOMWrapper<Element>, 'exists'> = wrapper.get('.coverage-manifest')
    const gate: Omit<DOMWrapper<Element>, 'exists'> = wrapper.get('[data-coverage-gate]')

    expect(root.attributes()).toMatchObject({
      'data-coverage-schema': 'filament-visual-coverage',
      'data-coverage-minimum-supported': '5.9.0',
      'data-coverage-latest-tested': '5.9.0',
      'data-coverage-total': '134',
      'data-coverage-supported': String(model.counts.supported),
      'data-coverage-partial': String(model.counts.partial),
      'data-coverage-missing': String(model.counts.missing),
      'data-coverage-not-applicable': String(model.counts.notApplicable),
    })
    expect(gate.attributes()).toMatchObject({
      'data-objective-ready': 'false',
      'data-blocking-count': String(model.gate.blockingCount),
    })
    expect(wrapper.find('.coverage-manifest__eyebrow').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('canonical objective ledger')
  })

  it('filters by status, family, and search and clears every filter together', async (): Promise<void> => {
    const model: CoverageManifestResult = loadCoverageManifest()
    const wrapper: VueWrapper = mountPanel(model)

    await wrapper.get('select#coverage-status-filter').setValue('missing')
    expect(wrapper.findAll('[data-coverage-entry]')).toHaveLength(model.counts.missing)
    expect(wrapper.findAll('[data-coverage-entry]').every((row: DOMWrapper<Element>): boolean => row.attributes('data-status') === 'missing')).toBe(true)
    expect(wrapper.find('[data-coverage-entry="form.product-name"]').exists()).toBe(false)

    await wrapper.get('button[data-clear-coverage-filters]').trigger('click')
    expect(wrapper.findAll('[data-coverage-entry]')).toHaveLength(134)

    await wrapper.get('select#coverage-family-filter').setValue('tables')
    expect(wrapper.findAll('[data-coverage-entry]')).toHaveLength(27)
    expect(entryIds(wrapper)).toContain('table.row')
    expect(entryIds(wrapper)).not.toContain('form.field')

    await wrapper.get('input#coverage-search').setValue('pagination')
    expect(entryIds(wrapper)).toEqual(['table.pagination'])

    await wrapper.get('button[data-clear-coverage-filters]').trigger('click')
    await wrapper.get('input#coverage-search').setValue('no-such-coverage-target')
    expect(entryIds(wrapper)).toEqual([])
    expect(wrapper.text()).toContain('No coverage entries match these filters.')
    expect(wrapper.get('[data-coverage-visible-count]').text()).toBe('0 of 134 entries')

    await wrapper.get('button[data-clear-coverage-filters]').trigger('click')
    expect(wrapper.findAll('[data-coverage-entry]')).toHaveLength(134)
  })

  it('searches references and evidence as well as IDs, and reports live visible counts', async (): Promise<void> => {
    const wrapper: VueWrapper = mountPanel()
    await wrapper.get('input#coverage-search').setValue('navigation.profile-menu')
    expect(entryIds(wrapper)).toEqual(expect.arrayContaining(['navigation.profile', 'navigation.user-menu']))
    expect(wrapper.get('[data-coverage-visible-count]').text()).not.toBe('134 of 134 entries')

    await wrapper.get('button[data-clear-coverage-filters]').trigger('click')
    await wrapper.get('input#coverage-search').setValue('pagination')
    expect(entryIds(wrapper).sort()).toEqual(['support.pagination', 'table.pagination'])
  })

  it('shows a ready gate and not-applicable filter for supported and approved non-applicable dispositions', async (): Promise<void> => {
    const ready: CoverageManifestResult = {
      manifest: {
        schema: 'filament-visual-coverage',
        minimumSupportedFilament: '5.9.0',
        latestTestedFilament: '5.9.0',
        entries: [
          { id: 'test.supported', family: 'actions', status: 'supported', registryRefs: ['action.button'], showcaseRefs: ['showcase.actions'], evidence: 'Synthetic verified evidence.' },
          { id: 'test.not-applicable', family: 'support', status: 'not-applicable', registryRefs: [], showcaseRefs: ['showcase.actions'], evidence: 'Not applicable: visually identical to action.button.' },
        ],
      },
      counts: { total: 2, supported: 1, partial: 0, missing: 0, notApplicable: 1 },
      gate: { objectiveReady: true, blockingCount: 0, blockingIds: [] },
    }
    const wrapper: VueWrapper = mountPanel(ready)
    expect(wrapper.get('[data-coverage-gate]').text()).toContain('Ready for 1.0')
    expect(wrapper.get('[data-coverage-gate]').text()).toContain('approved not applicable')
    expect(wrapper.get('[data-coverage-entry="test.supported"]').text()).toContain('Supported')
    expect(wrapper.get('[data-coverage-entry="test.not-applicable"]').text()).toContain('Not applicable')
    await wrapper.get('select#coverage-status-filter').setValue('not-applicable')
    expect(entryIds(wrapper)).toEqual(['test.not-applicable'])
  })
})
