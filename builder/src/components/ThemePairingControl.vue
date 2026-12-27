<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef, type Ref } from 'vue'
import { useThemeStore } from '@/stores/theme'
import { createThemePairingClient } from '@/composables/use-theme-pairing'
import { createThemeRelayClient, INITIAL_CLIENT_WAIT_MS, type BrowserPayload, type BrowserRelay } from '@/composables/use-theme-relay'
import PairingIdField from '@/components/PairingIdField.vue'
import { handleRelayNotices } from '@/composables/use-theme-relay-operations'
import type { OperationNoticeDto } from '@/dtos/theme-relay.dto'
import type { ThemePairing } from '@/models/theme-import-pairing.model'

const props = defineProps<{ onImportPayload?: (payload: BrowserPayload, relay: BrowserRelay) => Promise<void> }>()
const status = ref(''); const claimId = ref(''); const starting = ref(false); const paired = ref(false); const pairing = shallowRef<ThemePairing | null>(null)
const displayExpiresAt: Ref<number | null> = ref(null)
const store = useThemeStore(); let claimTimer: number | null = null; let stopRelay: (() => void) | null = null
let relay: BrowserRelay | null = null; const handling = new Set<string>(); let claimGeneration: number = 0; let ownerGeneration: number = 0
async function startPairing(): Promise<void> {
  const generation: number = ++ownerGeneration
  starting.value = true
  try {
    const created: ThemePairing = await createThemePairingClient().start()
    if (generation !== ownerGeneration) { created.tabKey.fill(0); return }
    pairing.value = created; displayExpiresAt.value = created.expiresAt; status.value = 'Pairing request created; waiting for a local MCP client.'
    await checkClaim()
    if (generation === ownerGeneration && pairing.value) claimTimer = window.setInterval(() => { void checkClaim() }, 2_000)
  } catch { if (generation === ownerGeneration) { clearPairing(); status.value = 'Local pairing is unavailable.' } }
  finally { if (generation === ownerGeneration) starting.value = false }
}
async function checkClaim(): Promise<void> {
  if (!pairing.value) return
  const generation: number = claimGeneration
  try {
    const result = await createThemePairingClient().status(pairing.value)
    if (generation !== claimGeneration) return
    if (result.status !== 'pending') { clearPairing(); status.value = result.status === 'expired' ? 'Pairing request expired.' : 'Pairing request disconnected.'; return }
    if (result.claimId) { claimId.value = result.claimId; status.value = 'A local MCP client requests access. Approve only if you initiated this pairing.' }
  } catch { if (generation === claimGeneration) { clearPairing(); status.value = 'Pairing request is no longer available.' } }
}
async function approvePairing(): Promise<void> {
  const current = pairing.value
  if (!current || !claimId.value) return
  const generation: number = ownerGeneration
  claimGeneration += 1; clearClaimTimer()
  try {
    await createThemePairingClient().approve(current, claimId.value)
    if (generation !== ownerGeneration) { await createThemeRelayClient(current).disconnect().catch(() => undefined); current.tabKey.fill(0); return }
    claimId.value = ''
    relay = createThemeRelayClient(current)
    displayExpiresAt.value = Math.min(current.expiresAt ?? Date.now(), Date.now() + INITIAL_CLIENT_WAIT_MS)
    paired.value = true
      stopRelay = relay.start((notices: OperationNoticeDto[]): void => { void handleRelayNotices(notices, relay!, store, async (payload: BrowserPayload, client: BrowserRelay): Promise<void> => {
       if (!props.onImportPayload) throw new Error('confirmation_unavailable')
       await props.onImportPayload(payload, client)
      }, handling) }, (error: Error): void => {
      if (!['process_unbound', 'session_disconnected', 'pairing_required', 'pairing_expired', 'relay_retry_exhausted'].includes(error.message)) {
        status.value = 'Local relay connection interrupted; retaining credentials and retrying.'
        return
      }
      stopRelay?.(); stopRelay = null; relay = null; paired.value = false; clearPairing(); handling.clear()
      status.value = 'Local client disconnected. Credentials were cleared; pair again to recover.'
    }, (): void => { displayExpiresAt.value = current.expiresAt; status.value = 'Local client connected.' })
    status.value = 'Pairing approved; waiting for the client connection.'
  } catch { if (generation === ownerGeneration) { clearPairing(); status.value = 'Pairing approval failed.' } }
}
async function disconnect(): Promise<void> {
  ownerGeneration += 1
  const wasPaired = relay !== null
  let confirmed = true
  try { await relay?.disconnect() } catch { confirmed = false }
  stopRelay?.(); stopRelay = null; relay = null; paired.value = false; clearPairing(); handling.clear()
  status.value = confirmed ? (wasPaired ? 'Local client disconnected.' : 'Pairing request cancelled in this tab.') : 'Local disconnect could not be confirmed; relay lease will expire.'
}
function clearClaimTimer(): void { if (claimTimer !== null) window.clearInterval(claimTimer); claimTimer = null }
function clearPairing(): void { claimGeneration += 1; clearClaimTimer(); pairing.value?.tabKey.fill(0); pairing.value = null; displayExpiresAt.value = null; claimId.value = '' }
onBeforeUnmount(() => {
  ownerGeneration += 1
  clearClaimTimer()
  if (relay) void relay.disconnect().catch(() => undefined).finally(clearPairing)
  else clearPairing()
})
</script>

<template>
  <section aria-label="Local client pairing" class="toolbar-pairing flex flex-wrap items-center gap-2" data-clarity-mask="true">
    <button v-if="!pairing" type="button" aria-label="Pair local client" :disabled="starting" @click="startPairing">Pair local client</button>
    <button v-if="claimId" type="button" aria-label="Approve pairing" @click="approvePairing">Approve pairing</button>
    <button v-if="pairing && !claimId && !paired" type="button" aria-label="Cancel pairing" @click="disconnect">Cancel pairing</button>
    <button v-if="paired" type="button" aria-label="Disconnect local client" @click="disconnect">Disconnect local client</button>
    <PairingIdField v-if="pairing" :key="pairing.pairingId" :pairing-id="pairing.pairingId" :expires-at="displayExpiresAt" />
    <p v-if="claimId" role="alert">A local MCP client requests pairing. The client label is unverified.</p>
    <p v-if="status" role="status" aria-live="polite">{{ status }}</p>
  </section>
</template>
