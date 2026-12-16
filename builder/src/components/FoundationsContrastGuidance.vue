<script setup lang="ts">
import type { ContrastEvaluation } from '@/models/contrast-evaluation.model'
import type { ContrastGuidance } from '@/models/contrast-guidance.model'
import type { ContrastStatus } from '@/models/contrast-status.model'

defineProps<{ guidance: ContrastGuidance }>()

function statusLabel(status: ContrastStatus): string {
  if (status === 'meets-guidance') return 'Meets 4.5:1 guidance'
  if (status === 'below-guidance') return 'Below 4.5:1 guidance'
  if (status === 'exempt') return 'Exempt (disabled text)'
  return 'Cannot evaluate'
}

function ratioLabel(pair: ContrastEvaluation): string {
  if (pair.ratio === null) return 'Unavailable'
  const formatted: string = `${pair.ratio.toFixed(2)}:1`
  return pair.status === 'exempt' ? `${formatted} (informational)` : formatted
}

function showDetail(pair: ContrastEvaluation): boolean {
  return pair.status === 'cannot-evaluate' || pair.status === 'exempt'
}
</script>

<template>
  <fieldset class="contrast-guidance" data-contrast-guidance :data-contrast-mode="guidance.mode" aria-describedby="contrast-guidance-notice">
    <legend>Contrast guidance</legend>
    <p id="contrast-guidance-notice" class="contrast-guidance__notice">{{ guidance.notice }}</p>
    <ul class="contrast-guidance__pairs" :aria-label="`Foundation contrast guidance for ${guidance.mode} mode`">
      <li v-for="pair in guidance.pairs" :key="pair.id" class="contrast-guidance__pair" :data-contrast-pair="pair.id" :data-contrast-status="pair.status">
        <div class="contrast-guidance__pair-head">
          <span class="contrast-guidance__pair-label"><strong>{{ pair.foreground.label }}</strong> on {{ pair.background.label }}</span>
          <span class="contrast-guidance__outcome"><span class="contrast-guidance__ratio">{{ ratioLabel(pair) }}</span> · {{ statusLabel(pair.status) }}</span>
        </div>
        <code class="contrast-guidance__value">{{ pair.foreground.value }} on {{ pair.background.value }}</code>
        <p v-if="showDetail(pair)" class="contrast-guidance__detail">{{ pair.detail }}</p>
      </li>
    </ul>
  </fieldset>
</template>
