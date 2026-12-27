<script setup lang="ts">
import { ref, watch, type Ref } from 'vue'
import AnalyticsConsentBanner from '@/components/AnalyticsConsentBanner.vue'
import AnalyticsPrivacyDialog from '@/components/AnalyticsPrivacyDialog.vue'
import { useClarityAnalytics } from '@/composables/use-clarity-analytics'

const emit: (event: 'enabled', enabled: boolean) => void = defineEmits<{
  enabled: [enabled: boolean]
}>()

const analyticsController: ReturnType<typeof useClarityAnalytics> = useClarityAnalytics()
const bannerVisible: typeof analyticsController.bannerVisible = analyticsController.bannerVisible
const consent: typeof analyticsController.consent = analyticsController.consent
const acceptAnalytics: typeof analyticsController.accept = analyticsController.accept
const declineAnalytics: typeof analyticsController.decline = analyticsController.decline
const settingsOpen: Ref<boolean> = ref(false)

watch(
  (): boolean => analyticsController.config.value?.enabled === true,
  (enabled: boolean): void => {
    emit('enabled', enabled)
  },
  { immediate: true },
)

function openSettings(): void {
  settingsOpen.value = true
}

function closeSettings(): void {
  settingsOpen.value = false
}

defineExpose({ openSettings })
</script>

<template>
  <AnalyticsConsentBanner
    :visible="bannerVisible"
    @accept="acceptAnalytics"
    @decline="declineAnalytics"
  />
  <AnalyticsPrivacyDialog
    :open="settingsOpen"
    :consent="consent"
    @accept="acceptAnalytics"
    @decline="declineAnalytics"
    @close="closeSettings"
  />
</template>
