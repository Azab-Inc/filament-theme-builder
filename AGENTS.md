# Repository Guidelines

## Application Runtime

Compose starts both the [Vue builder](./builder/AGENTS.md) and [Filament demo](./demo/AGENTS.md) without separate host commands. Use `compose.dev.yaml` for hot reload and `compose.prod.yaml` for production builds and runtime settings. Obtain approval before adding dependencies or services. The nearest application guide takes precedence.

## Development Workflow

Follow shared execution and Git policy. Use failing-first tests for features and fixes, including real Compose Playwright regressions for visible changes. See [browser registration and fixtures](./ARCHITECTURE.md#verification-and-local-mcp-navigation).

For review/checkpoint blockers, follow [in-session review recovery](./demo/.ai/rules/general.md#try-in-session-review-recovery-first) before asking to change sessions or workspaces.

## Theme mode isolation

Treat light and dark mode values as independent theme-context values with inheritance. When a user changes a value in the light theme, the dark theme may inherit that value until the user explicitly changes the same value in dark mode. At that point, persist and render separate light and dark values. Verify this behavior for semantic controls, Inspector/raw overrides, state variants, exports, reset, and undo/redo; never overwrite the other mode when editing the active mode.

### Demo-first implementation gate

Feature sequencing, capability inventory, and gate status are maintained in [TICKETS.md](./TICKETS.md) and [implementation-order.md](./implementation-order.md); consult those authoritative records before planning feature work. Preserve TDD and Playwright requirements above for all feature work.

Verification navigation, MCP capability boundaries, paid-test policy, and handoff commands are maintained in [ARCHITECTURE.md#verification-and-local-mcp-navigation](./ARCHITECTURE.md#verification-and-local-mcp-navigation), [actual-client-verification.md](./docs/ai-operability/actual-client-verification.md), and the [handoff runbook](./docs/verification/handoff.md). Use those documents rather than duplicating command matrices here.
