import { computed, ref, watch, type Ref } from 'vue'
import { storeToRefs } from 'pinia'

import type { EditorNavigationMode, EditorSection } from '@/models/editor.model'
import type { ThemeMode } from '@/models/foundations.model'
import { CURATED_FONT_CHOICES, PALETTE_NAMES, PALETTE_SHADES } from '@/models/foundations.model'
import { createDefaultFoundationState } from '@/utils/foundation-defaults'
import { createThemeRegistry } from '@/registry/theme-registry'
import { proposeRawSelector } from '@/utils/raw-override-validation'
import { useThemeStore } from '@/stores/theme'
import { useRecovery } from '@/composables/use-recovery'
import { usePreviewTheme } from '@/composables/use-preview-theme'
import { useInspector } from '@/composables/use-inspector'
import { useChartPreviewInventory } from '@/composables/use-chart-preview-inventory'
import { MAX_CUSTOM_CSS_LENGTH } from '@/utils/custom-css-validation'
import type { FoundationFontChoiceOption } from '@/components/foundations-typography-layout-controls.model'
import type { ThemeExportOptions } from '@/models/theme-export-options.model'

export function useBuilderState(previewUrl: string) {
  const theme = useThemeStore()
  const { canUndo, canRedo, lastMutationResult, activeThemeId, revision }: ReturnType<typeof storeToRefs<ReturnType<typeof useThemeStore>>> = storeToRefs(theme)
  const { restoreLegacyRecovery, downloadLegacyRecovery } = useRecovery(theme)
  const iframe = ref<HTMLIFrameElement>()
  const rawSelector = ref('')
  const rawSelectorError = ref<string | undefined>()
  const uniqueElementIdError: Ref<string | undefined> = ref<string | undefined>()
  const exportStatus = ref('')
  const exportSyntax: Ref<ThemeExportOptions['syntax']> = ref('vanilla')
  const exportStrategy: Ref<ThemeExportOptions['strategy']> = ref('minimal')
  const activeMode = ref<ThemeMode>('light')
  const editorNavigationMode = ref<EditorNavigationMode>('sidebar')
  const selectedEditorSection = ref<EditorSection>('foundations')
  const foundationErrors = ref<Record<string, string>>({})
  const customCssDraft: Ref<string> = ref(theme.theme.customCss)
  const customCssError: Ref<string | undefined> = ref<string | undefined>()
  const uploadErrors = ref<Record<string, string>>({})
  const inspectorEvidence = ref<import('@/utils/inspector-protocol').InspectorTargetEvidence | null>(null)
  const inspectorRegistry = createThemeRegistry()
  const defaultFoundation = createDefaultFoundationState()
  const foundation = computed(() => theme.theme.foundations)
  const paletteNames = PALETTE_NAMES
  const paletteShades = PALETTE_SHADES
  const editorSections: ReadonlyArray<{ id: EditorSection; label: string }> = [
    { id: 'foundations', label: 'Foundations' }, { id: 'components', label: 'Components' },
    { id: 'branding', label: 'Branding' }, { id: 'icons', label: 'Icons' }, { id: 'advanced', label: 'Advanced' }, { id: 'coverage', label: 'Coverage' },
  ]
  const fontChoices: ReadonlyArray<FoundationFontChoiceOption> = [
    { value: 'system', label: 'System', font: { kind: 'system', name: 'System', family: 'ui-sans-serif, system-ui, sans-serif' } },
    { value: 'system-mono', label: 'System Mono', font: { kind: 'system', name: 'System Mono', family: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' } },
    ...CURATED_FONT_CHOICES.map((font) => ({ value: `curated:${font.name}`, label: font.name, font: { kind: 'curated' as const, ...font } })),
    { value: 'custom', label: 'Custom family' },
  ]
  const rawSelectorProposal = computed(() => inspectorEvidence.value
    ? proposeRawSelector(inspectorEvidence.value, inspectorRegistry)
    : { selector: null, quality: 'unavailable' as const })
  const chartPreview: ReturnType<typeof useChartPreviewInventory> = useChartPreviewInventory(iframe, previewUrl)
  const inspector = useInspector({ iframe, previewUrl, inspectorRegistry, selectedEditorSection, rawSelector, rawSelectorError, rawSelectorProposal, uniqueElementIdError, selectedInspectorEvidence: inspectorEvidence })
  const preview: ReturnType<typeof usePreviewTheme> = usePreviewTheme({ theme, activeMode, previewUrl, iframe, themeId: activeThemeId, revision, onPreviewLoad: inspector.onPreviewLoad })
  watch((): string => theme.theme.customCss, (value: string): void => { customCssDraft.value = value; customCssError.value = undefined })
  watch(rawSelectorProposal, (proposal) => {
    if (!rawSelector.value || rawSelectorError.value) rawSelector.value = proposal.selector ?? ''
  }, { immediate: true })
  return { theme, canUndo, canRedo, lastMutationResult, restoreLegacyRecovery, downloadLegacyRecovery, chartInventory: chartPreview.charts, clearChartInventory: chartPreview.clear, iframe, rawSelector, rawSelectorError, uniqueElementIdError, exportStatus, exportSyntax, exportStrategy, activeMode, editorNavigationMode, selectedEditorSection, foundationErrors, uploadErrors, customCssDraft, customCssError, customCssMaxLength: MAX_CUSTOM_CSS_LENGTH, inspectorEvidence, inspectorRegistry, defaultFoundation, foundation, paletteNames, paletteShades, editorSections, fontChoices, inspector, preview }
}

export type { BuilderState } from '@/models/builder-state.model'
export type { BuilderRef } from '@/models/builder-ref.model'
export type { BuilderScopeRequest } from '@/models/builder-scope-request.model'
export type { BuilderOverride } from '@/models/builder-override.model'
