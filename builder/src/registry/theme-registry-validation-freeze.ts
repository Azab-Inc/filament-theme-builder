import type { RegistryEntry, RegistryControl } from '@/models/theme-registry.model'

export function freezeEntry(entry: RegistryEntry): RegistryEntry {
  const controls: readonly RegistryControl[] = entry.controls.map((control) =>
    Object.freeze({
      ...control,
      projection: control.projection ? Object.freeze([...control.projection]) : undefined,
      constraints: control.constraints
        ? Object.freeze({
            ...control.constraints,
            pattern: control.constraints.pattern
              ? Object.freeze({
                  source: control.constraints.pattern.source,
                  flags: control.constraints.pattern.flags,
                })
              : undefined,
          })
        : undefined,
    }),
  )
  return Object.freeze({
    ...entry,
    selectors: Object.freeze([...entry.selectors]),
    controls: Object.freeze(controls),
    variants: Object.freeze([...entry.variants]),
    states: Object.freeze([...entry.states]),
    variantSelectors: entry.variantSelectors ? Object.freeze({ ...entry.variantSelectors }) : undefined,
    stateSelectors: entry.stateSelectors ? Object.freeze({ ...entry.stateSelectors }) : undefined,
    selectorAliases: entry.selectorAliases ? Object.freeze({ ...entry.selectorAliases }) : undefined,
    paddingTargets: entry.paddingTargets
      ? Object.freeze(entry.paddingTargets.map((target) => Object.freeze({
          ...target,
          selectors: Object.freeze([...target.selectors]),
          units: Object.freeze([...target.units]),
          variants: Object.freeze([...target.variants]),
          states: Object.freeze([...target.states]),
          variantSelectors: Object.freeze(Object.fromEntries(Object.entries(target.variantSelectors).map(([id, selectors]) => [id, Object.freeze([...selectors])]))),
          stateSelectors: Object.freeze(Object.fromEntries(Object.entries(target.stateSelectors).map(([id, selectors]) => [id, Object.freeze([...selectors])]))),
          evidence: Object.freeze(target.evidence.map((evidence) => Object.freeze({
            ...evidence,
            values: evidence.values ? Object.freeze({ ...evidence.values }) : undefined,
          }))),
        })))
      : undefined,
  })
}
