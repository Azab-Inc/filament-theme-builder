<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { ThemePairing } from '@/models/theme-import-pairing.model'

const props: Readonly<Pick<ThemePairing, 'pairingId' | 'expiresAt'>> = defineProps<Pick<ThemePairing, 'pairingId' | 'expiresAt'>>()
const now: Ref<number> = ref(Date.now())
const feedback: Ref<string> = ref('')
const copying: Ref<boolean> = ref(false)
let timer: number | undefined
const remaining: ComputedRef<number | null> = computed((): number | null => props.expiresAt === null ? null : Math.max(0, Math.ceil((props.expiresAt - now.value) / 1_000)))
const countdown: ComputedRef<string> = computed((): string => {
  if (remaining.value === null) return ''
  if (remaining.value === 0) return 'Expired'
  const hours: number = Math.floor(remaining.value / 3_600)
  const minutes: number = Math.floor((remaining.value % 3_600) / 60)
  const seconds: string = String(remaining.value % 60).padStart(2, '0')
  return `Expires in ${hours ? `${hours}:${String(minutes).padStart(2, '0')}` : minutes}:${seconds}`
})

async function copyId(): Promise<void> {
  copying.value = true
  feedback.value = ''
  try { await navigator.clipboard.writeText(props.pairingId); feedback.value = 'Copied' }
  catch { feedback.value = 'Could not copy; select the ID and copy it manually.' }
  finally { copying.value = false }
}

onMounted((): void => { timer = window.setInterval((): void => { now.value = Date.now() }, 1_000) })
watch((): number | null => props.expiresAt, (): void => { now.value = Date.now() })
onUnmounted((): void => { if (timer !== undefined) window.clearInterval(timer) })
</script>

<template>
  <div class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-2 py-1">
    <code data-testid="pairing-id" class="col-span-2 min-w-0 select-all break-all text-xs">{{ pairingId }}</code>
    <button type="button" aria-label="Copy pairing ID" :disabled="copying || remaining === 0" @click="copyId">{{ copying ? 'Copying…' : feedback === 'Copied' ? 'Copied' : 'Copy ID' }}</button>
    <span v-if="countdown" role="timer" aria-label="Pairing expiry" aria-live="off" class="text-xs tabular-nums">{{ countdown }}</span>
    <span v-if="feedback" role="status" aria-label="Pairing ID copy status" class="col-span-2 text-xs" :class="{ 'sr-only': feedback === 'Copied' }">{{ feedback }}</span>
  </div>
</template>
