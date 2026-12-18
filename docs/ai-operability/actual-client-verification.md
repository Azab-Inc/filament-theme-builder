# Actual AI-client MCP verification

`npm run check:mcp` validates that `opencode.json` configures the
`filament-theme-builder` MCP server as an enabled local command. It does not
prove that an AI product client can call the tools.

Transport-level evidence from `e2e/ftb-055-topbar-mcp.spec.ts` proves the stdio
JSON-RPC boundary: discovery, authorization rejection, strict booleans,
preview/confirm/set/reset, stale-revision rejection, and client isolation. Keep
that evidence distinct from actual AI-client acceptance.

## Procedure

Before any step that launches a model, ask through OpenCode's `question` tool
which model to use and set `FTB_MCP_TEST_MODEL`. Follow
[MCP test model selection](./mcp-test-model-selection.md). The launcher starts
with DeepSeek V4.1 Flash 1214, retries only bounded transient failures, and
falls back to Luna 5.6 for unavailable access or exhausted transient retries.
It never retries deterministic failures or replays after an observed side
effect. Paid opt-in, explicit overrides/spend caps, and acceptance/repair
budgets remain separate.

The preauthorized default removes a repeated approval prompt only for the
already-approved, non-paid execution path selected by the controller. It never
authorizes a paid model launch; paid actual-client runs still require explicit
user opt-in, with their own model and spend decisions.

1. Start the development stack and confirm the demo is reachable.
2. Run `npm run check:mcp`.
3. Run `npm run check:mcp:profile` to parse the effective OpenCode config, disable
   inherited MCP servers for the probe, enforce the 15-second startup deadline,
   and confirm a live FTB MCP connection. The profile exports a sanitized
   `OPENCODE_CONFIG_CONTENT` wrapper environment for a fresh client run; it does
   not itself prove that an AI model called a tool.
4. Start a **fresh** OpenCode process from the repository root. Do not reuse an
   API-accessed conversation session that may not have loaded project MCP tools.
5. Run the configured primary OpenCode operator (or an equivalent normal native
   agent path) and ask it to call:
   - `filament-theme-builder_local_theme_pair`
   - `filament-theme-builder_local_theme_token_operation`
6. Approve the pairing request in the browser, then run discovery, read, preview, confirm, set,
   reset, and one invalid-value or stale-revision rejection through the tools.
7. Record the session ID, pairing request ID/approval, tool names, arguments,
   and observed results. Do not claim acceptance from a stdio client alone.

## Minimal startup profile

The local profile first parses the effective `opencode debug config`, then supplies
`OPENCODE_CONFIG_CONTENT` as a final merge that disables every discovered
inherited server; it is not limited to the project `opencode.json` file. To
prepare a fresh client shell, run `eval "$(node scripts/opencode-mcp-profile.mjs
--print-env)"` and then start `opencode` from the repository root. The stdio
test client uses a 10-second process-start deadline
and a 30-second request deadline. Failures expose only a correlation ID, a
bounded reason (`startup_failed`, `request_timeout`, `protocol_error`, or
`process_exit`) and the operation name; credentials and request payloads are
never written to diagnostics. A timeout or protocol failure is evidence of a
failed phase, not permission to retry indefinitely.

The project profile exposes the FTB MCP server and tools directly to the primary
operator. Use a fresh `opencode run`; delegation is not required for normal
native-tool verification.

## Production note

`compose.prod.yaml` does not enable the local relay and
`demo/config/local-theme-relay.php` defaults `enabled=false`. Production MCP
parity is therefore not applicable unless `FTB_LOCAL_MCP_ENABLED` is set for the
target stack.

## FTB-055 actual-client paths

There are two deliberately different acceptance paths:

- **Ordinary Build agent:** `e2e/ftb-055-actual-build-agent.spec.ts` launches the
  normal `build` agent with the repository's native MCP profile. It is the
  closest check to the supported user-facing Build path and must not be
  described as an isolated transport test.
- **Isolated transport/client harness:** `e2e/ftb-055-actual-ai.spec.ts` launches
  a fresh, explicitly configured OpenCode process with inherited MCP servers
  disabled. It proves the controlled client/transport wiring, not a generic
  claim about every AI client or the API conversation.

Both paths require browser-owned pairing and confirmation. The paid paths are
explicitly skipped by canonical verification; their installed TypeScript is
still checked by `npm run type-check:e2e` before any launcher reservation.

## Reviewer evidence checklist

Record these separately; do not infer one from another:

| Item | Required evidence |
| --- | --- |
| Fact | Exact command, cwd, exit code, operation IDs, browser approval, persisted end state, and sanitized artifact path. |
| Cause | The observed failing assertion, request/relay response, or process exit that explains the failure. |
| Hypothesis | A clearly labelled theory that is not counted as acceptance until reproduced or disproved. |
| Ownership | Which path owned the browser, MCP process, reservation, and final assertion; include the responsible test/artifact. |

An isolated stdio or transport result is not ordinary Build-agent evidence.
Conversely, an ordinary Build result does not prove that the isolated profile
disabled inherited servers. Keep both claims scoped to their observed path.

## FTB-055 actual model run

This controller-run check launches a fresh OpenCode process with a project-local
final config merge, disables inherited MCP servers, and installs the repository
task guard. The primary agent receives the exact goal directly; the guard
reserves a stable scenario budget independent of prompt wording, records
criterion/preflight/prior-failure evidence, and requires a one-use explicit
authorization ID plus finite added allowance after exhaustion. Replaying an
authorization ID cannot renew the budget.
It does not implicitly reset a consumed budget or guard the current API
conversation.

```sh
export FTB_MCP_TEST_MODEL='opencode-go/gpt-5.6-luna'
FTB_RUN_ACTUAL_AI=1 COMPOSE_E2E=1 COMPOSE_BASE_URL=http://127.0.0.1:4175 \
  npx playwright test e2e/ftb-055-actual-ai.spec.ts --reporter=line
```

The test owns the Playwright browser, waits for pairing, approves it in the
browser, confirms the ordinary import dialog, and records bounded, redacted
transcript tails, recent relay traffic, and screenshots under
`docs/verification/ftb-055/`. It asserts the exact `Cyberpunk Neon` name,
persisted canonical state, schema-10 import result, and computed iframe colors.
The selected model is recorded in evidence; the harness no longer assumes Luna.
Do not treat the API-session transcript or stdio suite as actual AI-client
acceptance.
