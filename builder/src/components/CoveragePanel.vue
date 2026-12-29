<script setup lang="ts">
import { computed, ref, type ComputedRef, type Ref } from 'vue'
import type { CoverageFamily } from '@/models/coverage-family.model'
import type { CoverageManifestEntry } from '@/models/coverage-manifest-entry.model'
import type { CoverageManifestResult } from '@/models/coverage-manifest-result.model'
import type { CoverageStatus } from '@/models/coverage-status.model'
import { COVERAGE_FAMILIES, COVERAGE_STATUSES } from '@/registry/coverage-manifest-catalog'

const props: { model: CoverageManifestResult } = defineProps<{ model: CoverageManifestResult }>()
const statusFilter: Ref<CoverageStatus | ''> = ref('')
const familyFilter: Ref<CoverageFamily | ''> = ref('')
const searchQuery: Ref<string> = ref('')

const familyLabels: Record<CoverageFamily, string> = {
  widgets: 'Widgets and charts',
  layouts: 'Schemas and layout',
  forms: 'Forms',
  infolists: 'Infolists',
  tables: 'Tables',
  actions: 'Actions',
  notifications: 'Notifications',
  support: 'Support primitives',
  panel: 'Panel, pages, and authentication',
}
const statusLabels: Record<CoverageStatus, string> = {
  supported: 'Supported',
  partial: 'Partial',
  missing: 'Missing',
  'not-applicable': 'Not applicable',
}

const visibleEntries: ComputedRef<readonly CoverageManifestEntry[]> = computed((): readonly CoverageManifestEntry[] => {
  const query: string = searchQuery.value.trim().toLowerCase()
  return props.model.manifest.entries.filter((entry: CoverageManifestEntry): boolean => {
    if (statusFilter.value && entry.status !== statusFilter.value) return false
    if (familyFilter.value && entry.family !== familyFilter.value) return false
    if (!query) return true
    const searchable: readonly string[] = [entry.id, entry.family, entry.status, entry.evidence, ...entry.registryRefs, ...entry.showcaseRefs]
    return searchable.some((value: string): boolean => value.toLowerCase().includes(query))
  })
})
const filtersActive: ComputedRef<boolean> = computed((): boolean => statusFilter.value !== '' || familyFilter.value !== '' || searchQuery.value.trim() !== '')

function clearFilters(): void {
  statusFilter.value = ''
  familyFilter.value = ''
  searchQuery.value = ''
}

function formatRefs(refs: readonly string[]): string {
  return refs.length > 0 ? refs.join(', ') : 'none'
}
</script>

<template>
  <section
    class="coverage-manifest"
    aria-labelledby="coverage-manifest-title"
    :data-coverage-schema="props.model.manifest.schema"
    :data-coverage-minimum-supported="props.model.manifest.minimumSupportedFilament"
    :data-coverage-latest-tested="props.model.manifest.latestTestedFilament"
    :data-coverage-total="props.model.counts.total"
    :data-coverage-supported="props.model.counts.supported"
    :data-coverage-partial="props.model.counts.partial"
    :data-coverage-missing="props.model.counts.missing"
    :data-coverage-not-applicable="props.model.counts.notApplicable"
  >
    <header class="coverage-manifest__header">
      <h2 id="coverage-manifest-title">Filament visual coverage</h2>
      <p class="coverage-manifest__intro">A conservative, source-controlled inventory of Filament visual surfaces. Nothing is marked supported until its selectors, variants, states, and controls are fully verified.</p>
      <div class="coverage-manifest__meta">
        <p>Minimum supported Filament <strong>{{ props.model.manifest.minimumSupportedFilament }}</strong></p>
        <p>Latest tested Filament <strong>{{ props.model.manifest.latestTestedFilament }}</strong></p>
        <p>Manifest schema <code>{{ props.model.manifest.schema }}</code></p>
      </div>
      <div class="coverage-manifest__gate-row">
        <div
          class="coverage-gate"
          :class="props.model.gate.objectiveReady ? 'coverage-gate--ready' : 'coverage-gate--blocked'"
          data-coverage-gate
          :data-objective-ready="props.model.gate.objectiveReady ? 'true' : 'false'"
          :data-blocking-count="props.model.gate.blockingCount"
          role="status"
        >
          <strong>{{ props.model.gate.objectiveReady ? 'Ready for 1.0' : 'Not ready for 1.0' }}</strong>
          <span>{{ props.model.gate.objectiveReady ? 'Every manifest entry is supported or approved not applicable.' : `${props.model.gate.blockingCount} entries block the objective gate.` }}</span>
        </div>
        <p class="coverage-manifest__counts">{{ props.model.counts.total }} entries · {{ props.model.counts.supported }} supported · {{ props.model.counts.partial }} partial · {{ props.model.counts.missing }} missing · {{ props.model.counts.notApplicable }} not applicable</p>
      </div>
    </header>

    <div class="coverage-filters" role="search" aria-label="Filter coverage manifest">
      <div class="coverage-filters__field">
        <label for="coverage-status-filter">Status</label>
        <select id="coverage-status-filter" v-model="statusFilter">
          <option value="">All statuses</option>
          <option v-for="status in COVERAGE_STATUSES" :key="status" :value="status">{{ statusLabels[status] }}</option>
        </select>
      </div>
      <div class="coverage-filters__field">
        <label for="coverage-family-filter">Family</label>
        <select id="coverage-family-filter" v-model="familyFilter">
          <option value="">All families</option>
          <option v-for="family in COVERAGE_FAMILIES" :key="family" :value="family">{{ familyLabels[family] }}</option>
        </select>
      </div>
      <div class="coverage-filters__field coverage-filters__field--search">
        <label for="coverage-search">Search coverage</label>
        <input id="coverage-search" v-model="searchQuery" type="search" placeholder="ID, selector, showcase, or evidence" autocomplete="off" spellcheck="false" />
      </div>
      <button type="button" class="coverage-filters__clear" data-clear-coverage-filters :disabled="!filtersActive" @click="clearFilters">Clear filters</button>
      <p class="coverage-filters__count" aria-live="polite"><span data-coverage-visible-count>{{ visibleEntries.length }} of {{ props.model.counts.total }} entries</span></p>
    </div>

    <div class="coverage-table-scroll" role="region" aria-label="Coverage manifest entries" tabindex="0">
      <table class="coverage-table">
        <caption class="sr-only">Filament visual coverage manifest entries</caption>
        <thead>
          <tr>
            <th scope="col">Coverage ID</th>
            <th scope="col">Family</th>
            <th scope="col">Status</th>
            <th scope="col">Registry references</th>
            <th scope="col">Showcase references</th>
            <th scope="col">Evidence / gap</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="entry in visibleEntries" :key="entry.id" :data-coverage-entry="entry.id" :data-status="entry.status">
            <th scope="row"><code>{{ entry.id }}</code></th>
            <td>{{ familyLabels[entry.family] }}</td>
            <td><span class="coverage-status" :class="`coverage-status--${entry.status}`">{{ statusLabels[entry.status] }}</span></td>
            <td><code v-if="entry.registryRefs.length > 0" class="coverage-refs">{{ formatRefs(entry.registryRefs) }}</code><span v-else class="coverage-refs coverage-refs--empty">none</span></td>
            <td><code class="coverage-refs">{{ formatRefs(entry.showcaseRefs) }}</code></td>
            <td class="coverage-evidence">{{ entry.evidence }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="visibleEntries.length === 0" class="coverage-empty" role="status">No coverage entries match these filters.</p>

    <footer class="coverage-manifest__footer">
      <p><strong>Supported</strong> requires verified complete selectors, variants, states, and controls. <strong>Partial</strong> means at least one real registry entry exists. <strong>Missing</strong> has no registry entry and never claims one. <strong>Not applicable</strong> is an approved non-themable or visually identical disposition with explicit justification.</p>
    </footer>
  </section>
</template>
