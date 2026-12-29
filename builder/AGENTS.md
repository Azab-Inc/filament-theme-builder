# Vue builder

Adding a registry family? Use the [new family checklist](../ARCHITECTURE.md#component-edit-map) before editing.

- For Builder visual critiques, redesigns or UI changes, start with the [workspace design brief](../DESIGN.md).

- Start with the [repository workflow and mode isolation](../AGENTS.md). Use strict TypeScript, Vue `<script setup lang="ts">` followed by `<template>`, `@/` imports and the existing Tailwind utilities. Keep styling out of SFCs; follow [stylesheet rules](src/styles/AGENTS.md) for shared chrome.
- Keep `App.vue` a composition shell. Put visual controls in `src/components`, route views in `src/pages`, canonical state in `src/stores`, lifecycle and effects in `src/composables`, and pure functions in `src/utils`. New code uses these boundaries rather than `src/services`. Use `src/models/*.model.ts` for domain types and `src/dtos/*.dto.ts` only for transfer shapes.
- For registry, preview, export, reset and MCP changes follow the [component edit map](../ARCHITECTURE.md#component-edit-map). For text colors use the [coverage checklist](../docs/theme-text-controls.md). For deployment settings see the [runtime map](../ARCHITECTURE.md#deployment-configuration-map).
- Run `npm run lint:files -- builder/src/path/to/file.ts` from the root for immediate annotation and boundary feedback. After Vue changes run `npm run test:unit -- --run` and `npm run build` in `builder/`; report outstanding failures. Follow the [handoff runbook](../docs/verification/handoff.md) for browser evidence and recovery.
- During review use [builder review decisions](../CODING_STANDARDS.md) for responsibility boundaries, state ownership and test fidelity.
