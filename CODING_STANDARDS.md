# Builder review decisions

- **Cohesion:** For a component near 100 lines, identify whether the new behavior has a separate owner or lifecycle. Extract that responsibility when it makes the flow easier to follow. Preserve a cohesive shell rather than splitting markup for line count alone.
- **State ownership:** Check that reusable controls coordinate with the canonical Pinia state rather than copying the draft. Check mode isolation and inherited/reset behavior at the consuming surfaces.
- **Reuse:** Before extracting a helper, identify the shared rule and its callers. Keep independent trust boundaries independently validated even when their shapes look similar.
- **Privacy:** Distinguish visible masking, actual script access and external service behavior. Match user-facing claims to the strongest evidence available.
- **Test fidelity:** Share mounts only for read-only assertions. Keep independent instances for mutation, disposal and reload. Ask whether each affected check would catch the reported failure.
