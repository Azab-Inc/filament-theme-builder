# Theme text controls checklist

For `navigation.sidebar-badge`, the registry identifies the container. Preview and vanilla CSS target the **visible number** (`.fi-sidebar-item-badge-ctn .fi-badge`). Check foreground on that element, preserve the primary background and adjacent icon, and verify dark reset inherits light before light reset restores native primary. See `e2e/ftb-056-text-color-surfaces.spec.ts`.

This checklist is the implementation boundary for component text-color controls. A target
is not complete because an editor row exists; the same target must be traceable through all
eight seams:

1. **Registry** — declare the target, verified selector/rendering mechanism, scope, states,
   and coverage level.
2. **Editor** — expose the semantic color control with sparse light/dark inheritance and
   explicit source/effective-value behavior.
3. **Preview bridge** — relay validated changes to the real preview iframe without a full
   reload or network mutation.
4. **CSS export** — emit the target's verified selector or renderer configuration, while
   preserving native values and unrelated properties.
5. **Demo fixture** — render a deterministic native consumer on the configured showcase
   route, including the relevant state and nested-slot isolation.
6. **MCP inventory** — expose discovery/read/preview/set/reset through the same registry,
   resolver, validation, authorization, and apply-time revision checks.
7. **Tests** — cover unit/state/export behavior and focused browser/MCP assertions for
   computed foreground color, mode separation, reset, and non-text isolation.
8. **Verification docs** — record selector evidence, route, coverage level, exact commands,
   and remaining gaps in the inventory/checkpoint documentation.

## Acceptance-level definitions

- **`component-verified`** — selector and behavior are intentionally scoped to one product
  fixture component; this does not establish application-wide coverage.
- **`fixture-verified`** — a real deterministic demo consumer is covered, including the
  target's relevant state/mode and unrelated-property isolation.
- **`application-wide-verified`** — the registry mapping is reusable across representative
  native consumers beyond one fixture, with preview/export and applicable MCP evidence.
- **`non-text`** — the target owns no independent visible text; child text or accessibility
  metadata is covered by another target and must not receive a text control.
- **`not-applicable`** — the configured demo cannot render the native target; it remains
  catalogued and is excluded explicitly from the open coverage count.

These levels are recorded in `builder/src/registry/theme-text-inventory.ts` and reconciled
in [the FTB-056 inventory](./verification/ftb-056-inventory.md).
