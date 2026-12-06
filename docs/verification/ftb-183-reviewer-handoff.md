# FTB-183 reviewer handoff

This project-local checklist covers verification infrastructure only; it does not authorize model calls or typed theme-editing work.

- Confirm launcher reservation occurs before any AI process spawn; task hooks are an additional guard, not the only guard.
- Confirm stable scenario IDs retain historical consumption across renamed prompts, finite authorizations cannot be replenished by replay, corrupt ledgers fail closed, and rejected launches never spawn a model.
- Confirm preflight rejects missing pairing/session/theme/mode/target/storage/confirmation state and accepts escaped structured tool output without logging secrets.
- Confirm failure artifacts are bounded and sanitized; generated summaries are never labeled authentic session captures.
- Confirm scoped resume reuses only proven-independent checks, retains exact argv/cwd/runtime/environment/scope-version/artifact checks, and preserves whole-worktree end-state staleness.
- Confirm browser integration is always rerun in the canonical selection and paid actual-AI tests remain explicitly excluded.
- Required evidence maps to focused Node tests, preflight Playwright, affected browser selection, and the final handoff checker; unresolved criteria must remain listed rather than inferred from counts.

## Harness regression evidence

- `scripts/repair-budget.test.mjs` and `scripts/actual-ai-task-guard.test.mjs`: historical-budget migration, renamed goals, exhausted allowances, replay and corruption.
- `scripts/actual-ai-task-plugin.test.mjs`: real target shapes, call-ID correlation inputs and bounded secret-safe diagnostics.
- `e2e/actual-ai-harness-preflight.spec.ts`: no-spawn preflight failures, simulated sequential/replaced/rejected dialogs, disabled-button rejection, terminal status handling and artifact capture.
- `e2e/ftb-183-batch-mcp.spec.ts`: real stdio/browser current-theme mutation invokes the same reload, persistence and light/dark CSS acceptance function as the paid Build test, then writes and reads evidence. Run this affected suite alongside the canonical browser selection when changing that shared acceptance function.
- `npm run type-check:e2e`: includes both paid harnesses even when their tests are skipped; the launcher runs it before reserving quota.

Report the observed failure separately from its diagnosed cause and any remaining hypothesis. Excluding a failure as unrelated requires ownership and diff evidence; a passing retry alone does not establish flakiness.

### Local retrospective verification checkpoint

Commands below ran from the repository root against patch identity `2c8ceac2ced8f9779168951faf278e935160e7ca3f12c153e6854c6180b14592`:

- `COMPOSE_BASE_URL=http://127.0.0.1:4175 npm run verify:local -- --resume`: final exit 0; 123 root contracts, 931 builder units, builder/harness type-checks, production build, 301 PHP tests / 2,778 assertions, and 55 canonical browser tests passed. The first integrated attempt timed out awaiting approval of the density reset at `ftb-012-density-mcp.spec.ts:143`; a focused run and the resumed canonical browser stage subsequently passed without code changes. Cause remains undiagnosed; this is not evidence that the failure was flaky.
- `COMPOSE_E2E=1 COMPOSE_BASE_URL=http://127.0.0.1:4175 npx playwright test e2e/ftb-183-batch-mcp.spec.ts --reporter=line --workers=1`: exit 0, four passed, including shared existing-theme acceptance and evidence writing.
- `COMPOSE_BASE_URL=http://127.0.0.1:4175 npm run verify:handoff -- --stage C --checker .git/ftb-retro-required-checks.json`: exit 0, eight required checks validated against the current identity. The checker validates recorded evidence; assertion coverage remains a review responsibility.

No paid model journey ran for the retrospective changes themselves. The subsequently authorized single ordinary Build locked-value acceptance run passed, followed by fresh integrated checks and final Stage C handoff; see [final acceptance and criterion map](./ftb-183.md#current-acceptance-checkpoint-after-the-retrospective). The earlier deterministic results alone did not establish that actual-agent outcome.
