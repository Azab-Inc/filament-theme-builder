<script setup lang="ts">
import { computed, type ComputedRef } from 'vue'
import type { ChartInventoryEntry } from '@/models/chart-theme.model'
import type { ThemeMode } from '@/models/foundations.model'
import fixtures from '@/registry/filament-chart-fixtures.json'
import ChartTypeControl from '@/components/ChartTypeControl.vue'
import ChartSeriesControls from '@/components/ChartSeriesControls.vue'

type FixtureChart = { label?: string; type?: string; series?: readonly string[] }
const fixtureCharts: Record<string, FixtureChart> = fixtures.charts as Record<string, FixtureChart>
const props: { readonly inventory?: readonly ChartInventoryEntry[]; readonly activeMode: ThemeMode } = defineProps<{ inventory?: readonly ChartInventoryEntry[]; activeMode: ThemeMode }>()
const charts: ComputedRef<readonly ChartInventoryEntry[]> = computed((): readonly ChartInventoryEntry[] => props.inventory ?? [])
function chartLabel(key: string): string { return fixtureCharts[key]?.label ?? key }
</script>

<template>
  <section class="editor-control-surface grid min-w-0 gap-4" aria-labelledby="chart-renderer-heading">
    <h3 id="chart-renderer-heading">Series and chart type</h3>
    <p data-chart-renderer-note>Requires generated chart integration (PHP chart config and mode-sync asset; see export guidance). These controls are renderer-backed: CSS export excludes series colors and chart types, while canonical JSON round-trips them.</p>
    <p v-if="charts.length === 0" role="status">Open the Filament preview to discover chart series and chart types.</p>
    <section v-for="chart in charts" :key="chart.key" class="grid min-w-0 gap-3" :aria-labelledby="`chart-renderer-${chart.key}`" :data-chart-inventory-key="chart.key">
      <h4 :id="`chart-renderer-${chart.key}`">{{ chartLabel(chart.key) }} <code>{{ chart.key }}</code></h4>
      <ChartTypeControl :chart="chart" />
      <ChartSeriesControls :chart="chart" :active-mode="activeMode" />
    </section>
  </section>
</template>
