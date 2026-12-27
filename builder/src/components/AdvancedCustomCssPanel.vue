<script setup lang="ts">
defineProps<{
  active: boolean
  value: string
  error?: string
  maxLength: number
}>()

defineEmits<{
  input: [value: string]
  reset: []
}>()
</script>

<template>
  <section
    v-show="active"
    id="editor-panel-advanced"
    class="advanced-custom-css grid gap-4"
    role="tabpanel"
    tabindex="0"
    aria-labelledby="editor-tab-advanced"
    data-editor-section="advanced"
    data-clarity-mask="true"
  >
    <h2 id="advanced-custom-css-heading">Advanced custom CSS escape hatch</h2>
    <p>
      Use this advanced escape hatch only when the visual controls cannot express the change.
      Custom CSS is applied after generated foundations, semantic overrides, and advanced
      raw-element overrides. Rules and declarations are allowed; at-rules, URLs, escapes, and HTML
      are blocked.
    </p>
    <label for="advanced-custom-css">Custom CSS</label>
    <textarea
      id="advanced-custom-css"
      name="advanced-custom-css"
      autocomplete="off"
      spellcheck="false"
      :value="value"
      :maxlength="maxLength"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="error ? 'advanced-custom-css-error' : 'advanced-custom-css-status'"
      @input="$emit('input', ($event.target as HTMLTextAreaElement).value)"
    ></textarea>
    <p v-if="error" id="advanced-custom-css-error" role="alert">{{ error }}</p>
    <p v-else id="advanced-custom-css-status" role="status">
      {{ value.trim() ? 'Custom CSS is valid.' : 'No custom CSS.' }}
    </p>
    <div class="flex items-center gap-2">
      <button type="button" data-reset-custom-css @click="$emit('reset')">Reset custom CSS</button>
      <span>{{ value.length }} / {{ maxLength }} characters</span>
    </div>
    <p>Exported after generated and advanced raw-element overrides.</p>
  </section>
</template>
