# Contributing

Thanks for helping improve Filament Theme Builder. Read this guide together with
[ARCHITECTURE.md](./ARCHITECTURE.md), [SPECS.md](./SPECS.md),
[TICKETS.md](./TICKETS.md), and [COVERAGE.md](./COVERAGE.md).

## Contribution workflow

- Work on a feature branch from `dev` (for example `feature/<short-name>`).
  Before 1.0, feature branches merge into `dev`; `dev` is the active integration
  and Alpha/Beta deployment branch, while `main` is reserved for the stable
  line. See [SPECS.md §38](./SPECS.md#38-branch-and-release-model).
- Keep changes focused on one ticket or coherent fix. Preserve existing user
  work and unrelated files.
- Follow the light/dark isolation rule in [AGENTS.md](./AGENTS.md): treat light
  and dark mode values as independent theme-context values with inheritance.
  Editing one mode must never overwrite the other mode.
- Use failing-first tests for behavior changes. Visible changes require real
  Compose Playwright coverage where applicable. MCP-facing changes also require
  the authorization, confirmation, and actual-client verification described by
  their ticket.
- Run the relevant checks before opening a pull request. `npm test` covers root
  contracts, builder unit/type checks, and demo Composer tests; `npm run build`
  builds both applications; `npm run verify:local` runs the canonical local
  checkpoint. Browser checks require a running Compose stack and Playwright
  Chromium as described in [README.md](./README.md). See
  [ARCHITECTURE.md](./ARCHITECTURE.md#verification-and-local-mcp-navigation) and
  the [handoff runbook](./docs/verification/handoff.md) for scoped handoff and
  recovery details.
- Do not add dependencies, services, workflows, or branches needed by a ticket
  without explicit approval.

## Adding theme-control coverage

[COVERAGE.md](./COVERAGE.md) is the public source of truth for first-party
Filament 5 visual coverage, and the builder exposes the same manifest
interactively. New UI theming support is not complete when only an editor
control exists. Normally it must include all of the following:

1. **Semantic registry support** — add a version-aware entry in
   `builder/src/registry/` with a stable semantic ID, selector or rendering
   mechanism, variant/state metadata, supported controls, compatibility
   metadata, and Inspector matching information. Prefer stable Filament
   semantic classes over structural selectors. Canvas or renderer-backed targets
   need their real rendering mechanism, not a guessed DOM selector.
2. **Real demo showcase fixture** — render a deterministic native consumer in
   the demo with the relevant state, mode, and isolation behavior. Reuse the
   existing showcase and fixture patterns.
3. **Preview, export, and runtime parity** — project the value through the
   preview bridge, CSS export, and portable PanelProvider export where
   applicable. Keep CSS-addressable appearance separate from renderer-backed
   chart configuration.
4. **Coverage manifest evidence** — update [COVERAGE.md](./COVERAGE.md) with the
   target's Supported/Partial/Missing/Not applicable status and verified or justified evidence, then keep
   the generated builder copy in sync. The approved inventory is fixed;
   additions require explicit approval. See
   [SPECS.md §34](./SPECS.md#34-coverage-manifest).
5. **Tests** — add unit/state/export tests and focused real-browser Playwright
   tests for rendering, light/dark inheritance and reset, and
   unrelated-property isolation. Where the capability is exposed through MCP,
   add discovery/read/preview/confirm/reset authorization coverage and the
   ticket's required actual-client verification.
6. **Documentation** — update the relevant contract or checklist (for example
   [theme text controls](./docs/theme-text-controls.md) or
   [theme chart controls](./docs/theme-chart-controls.md)), the architecture
   edit maps when a seam changes, and the ticket's verification record.

Useful repository checks:

```sh
npm run inventory:sync   # regenerate component/variant/chart copies from the approved inventory
npm run inventory:check  # verify registry/inventory parity
npm run coverage:sync    # sync COVERAGE.md to the builder manifest copy
npm run coverage:check   # verify coverage manifest sync and evidence
npm run check:registry   # focused registry/coverage unit checks
```

A representative fixture is not a substitute for the coverage manifest, and
support for arbitrary third-party Filament plugins is out of scope.

## CI/CD and documentation policy

- CI/CD uses **Jenkins** (`Jenkinsfile`). GitHub Actions are not used; do not
  add GitHub Actions workflows or configuration.
- Keep the required documentation set aligned as behavior lands:
  [README.md](./README.md), [PRD.md](./PRD.md), [SPECS.md](./SPECS.md),
  [TICKETS.md](./TICKETS.md), [CONTRIBUTING.md](./CONTRIBUTING.md),
  [ARCHITECTURE.md](./ARCHITECTURE.md), and [COVERAGE.md](./COVERAGE.md).
  Status and evidence belong in [TICKETS.md](./TICKETS.md); stable concepts
  belong in [ARCHITECTURE.md](./ARCHITECTURE.md); the implementation contract
  remains [SPECS.md](./SPECS.md).
- A full documentation website is out of scope for this repository. It will
  live in a separate future docs-site repository.
