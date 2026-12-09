<script setup lang="ts">
import { computed, inject, shallowRef, toRef, watch, type ComputedRef, type Ref } from 'vue'
import ModeValueLink from './ModeValueLink.vue'
import ColorPopover from '@/components/ColorPopover.vue'
import ToolbarIcon from '@/components/ToolbarIcon.vue'
import { useColorField } from '@/composables/use-color-field'
import type { ColorFieldProps, ColorFieldEmits } from '@/models/color-field.model'
import { isColorFieldValueValid } from '@/utils/color-field-validation'
import ModeLinkControl from '@/components/ModeLinkControl.vue'
import { colorReferenceOptions, legacyPaletteReferenceLabel } from '@/utils/color-reference-options'
import type { ColorReferenceOption } from '@/models/color-reference-option.model'

const props: ColorFieldProps = withDefaults(defineProps<ColorFieldProps>(), { textLabel: undefined, visibleLabel: undefined, nativeLabel: undefined, nativeId: undefined, statusId: undefined, errorId: undefined, error: undefined, externalError: false, resetKey: undefined, nativePrimary: false, compactTrigger: false, property: undefined })
const emit: (event: 'input', payload: Event) => void = defineEmits<ColorFieldEmits>()
const providedTokens: Ref<readonly string[]> | null = inject<Ref<readonly string[]> | null>('user-token-options', null)
const providedColors: Ref<Record<string, string>> | null = inject<Ref<Record<string, string>> | null>('theme-color-values', null)
const tokenOptions: ComputedRef<readonly string[]> = computed((): readonly string[] => props.userTokenOptions ?? providedTokens?.value ?? [])
const referencesCompatible: ComputedRef<boolean> = computed((): boolean => props.profile !== 'hex68' && !props.nativePrimary && (props.profile !== 'raw' || ['color', 'background-color', 'border-color'].includes(props.property ?? '')))
const referenceOptions: ComputedRef<ColorReferenceOption[]> = computed((): ColorReferenceOption[] => referencesCompatible.value ? colorReferenceOptions(tokenOptions.value, providedColors?.value) : [])
const popoverReferences: ComputedRef<ColorReferenceOption[]> = computed((): ColorReferenceOption[] => props.nativePrimary ? colorReferenceOptions(tokenOptions.value, providedColors?.value).filter((option: ColorReferenceOption): boolean => /^#[\da-f]{6}$/i.test(option.color ?? '')) : referenceOptions.value)
const legacyReferenceLabel: ComputedRef<string | null> = computed((): string | null => legacyPaletteReferenceLabel(props.value))
const selectedReferenceValue: ComputedRef<string> = computed((): string => legacyReferenceLabel.value || referenceOptions.value.some((option: ColorReferenceOption): boolean => option.value === props.value) ? props.value : '')
const referenceGroups: ComputedRef<Array<{ name: string; options: ColorReferenceOption[] }>> = computed((): Array<{ name: string; options: ColorReferenceOption[] }> => [...new Set(referenceOptions.value.map((option: ColorReferenceOption): string => option.group ?? 'Colors'))].map((name: string): { name: string; options: ColorReferenceOption[] } => ({ name, options: referenceOptions.value.filter((option: ColorReferenceOption): boolean => (option.group ?? 'Colors') === name) })))
const nativeInput: Ref<HTMLInputElement | null> = shallowRef<HTMLInputElement | null>(null)
const textInput: Ref<HTMLInputElement | null> = shallowRef<HTMLInputElement | null>(null)
const trigger: Ref<HTMLButtonElement | null> = shallowRef<HTMLButtonElement | null>(null)
const value: Ref<string> = toRef(props, 'value')
const profile: Ref<ColorFieldProps['profile']> = toRef(props, 'profile')
const contextKey: Ref<string> = toRef(props, 'contextKey')
const resetKey: Ref<string | number | undefined> = toRef(props, 'resetKey')
const { draft, open }: { draft: Ref<string>; open: Ref<boolean> } = useColorField(value, profile, contextKey, resetKey)
const nativeSupported: ComputedRef<boolean> = computed((): boolean => /^#[\da-f]{6}$/i.test(props.value) || (!props.value && /^#[\da-f]{6}$/i.test(props.effectiveValue)))
const nativeValue: ComputedRef<string> = computed((): string => {
  if (nativeSupported.value) return props.value || props.effectiveValue
  const effective: string = providedColors?.value[props.value] ?? props.effectiveValue
  return /^#[\da-f]{6}$/i.test(effective) ? effective : '#000000'
})
const describedBy: ComputedRef<string | undefined> = computed((): string | undefined => [props.statusId, props.error ? props.errorId : undefined].filter(Boolean).join(' ') || undefined)
const nativeDescribedBy: ComputedRef<string> = computed((): string => [`${props.id}-label`, describedBy.value].filter(Boolean).join(' '))
watch((): string => props.value, (next: string): void => { if (next === '' || isColorFieldValueValid(next, props.profile, props.property)) draft.value = next })
function forwardValue(next: string): void {
  if (!textInput.value) return
  textInput.value.value = next
  textInput.value.dispatchEvent(new Event('input', { bubbles: true }))
}
function onInput(event: Event): void { draft.value = (event.target as HTMLInputElement).value; emit('input', event) }
function select(value: string): void { open.value = false; forwardValue(props.nativePrimary ? popoverReferences.value.find((option: ColorReferenceOption): boolean => option.value === value)?.color ?? value : value) }
function toggle(): void { open.value = !open.value }
function chooseToken(event: Event): void { const select: HTMLSelectElement = event.target as HTMLSelectElement; if (select.value) forwardValue(select.value); else select.value = selectedReferenceValue.value }
</script>

<template>
  <div class="color-field" :data-color-field="id">
    <label :id="`${id}-label`" class="color-field__text-label" :for="id">{{ visibleLabel || textLabel || label }}</label>
    <div class="color-field__controls">
      <ModeLinkControl v-if="modeLink" :binding="modeLink" />
      <ModeValueLink v-else :target="modeTarget" />
      <label class="sr-only" :for="nativeId || `${id}-native`">{{ nativeLabel || `${label} native color picker` }}</label>
      <input :id="nativeId || `${id}-native`" :name="nativeId || `${id}-native`" autocomplete="off" ref="nativeInput" class="color-field__native" :class="{ 'color-field__native--primary': nativePrimary }" type="color" :value="nativeValue" :aria-label="nativeLabel || `${label} native color picker`" :aria-describedby="nativeDescribedBy" @input="onInput" />
      <input :id="id" ref="textInput" v-model="draft" class="color-field__text" :name="id" autocomplete="off" spellcheck="false" type="text" :aria-label="textLabel || label" :aria-describedby="describedBy" :aria-invalid="error ? 'true' : undefined" @input="onInput" />
       <button :id="`${id}-palette-trigger`" ref="trigger" class="color-field__trigger" :class="{ 'color-field__trigger--compact': compactTrigger }" type="button" :aria-label="`Choose ${label} from Tailwind palette`" :aria-expanded="open" :aria-controls="open ? `${id}-color-popover` : undefined" @click="toggle"><ToolbarIcon v-if="compactTrigger" name="palette" /><span v-else>Choose color</span></button>
      <select v-if="referencesCompatible" class="color-field__token-select" :aria-label="`${label} named token`" :value="selectedReferenceValue" data-user-token-select @change="chooseToken"><option value="">Palette or token</option><option v-if="legacyReferenceLabel" :value="value">{{ legacyReferenceLabel }}</option><optgroup v-for="group in referenceGroups" :key="group.name" :label="group.name"><option v-for="option in group.options" :key="option.value" :value="option.value">{{ option.label }}</option></optgroup></select>
    </div>
    <span v-if="!nativeSupported" class="color-field__native-help" role="status">Choosing a native color replaces the current value.</span>
    <span v-if="error && !externalError" :id="errorId" class="color-field__error" role="alert">{{ error }}</span>
    <ColorPopover :id="id" :label="label" :open="open" :value="draft" :effective-value="nativeValue" :profile="profile" :trigger-element="trigger" :property="property" :native-primary="nativePrimary" :reference-options="popoverReferences" @close="open = false" @select="select($event.value)" @apply="select" />
  </div>
</template>
