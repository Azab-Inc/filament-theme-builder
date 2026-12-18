# MCP test model selection

Before running any MCP server test that launches a model, the operator must use
OpenCode's `question` tool to ask which model to use. Do not start the test
first. The effective launcher policy uses DeepSeek V4.1 Flash 1214 first, then
falls back to Luna 5.6 only for unavailable access or bounded transient
failures.

This applies to the paid actual-client Playwright paths such as
`e2e/ftb-055-actual-ai.spec.ts`, `e2e/ftb-055-actual-build-agent.spec.ts`, and
`e2e/ftb-055-topbar-actual-ai.spec.ts`, plus future actual MCP-client tests that
spawn a model. It does not apply to configuration-only checks such as
`npm run check:mcp` or `npm run check:mcp:profile`.

## Required question

Ask one question with these four OpenCode Go options. Mark Luna 5.6 as the
baseline and keep the lower-cost alternatives below it. Do not offer OpenAI or
paid OpenCode Zen models.

1. **Luna 5.6 (OpenCode Go fallback)** — `opencode-go/gpt-5.6-luna`.
   $0.20 input / $1.20 output per 1M tokens; 1M context.
2. **DeepSeek V4.1 Flash 1214 (initial)** — `opencode-go/deepseek-v4.1-flash`.
   $0.15 input / $0.60 output per 1M tokens; 1M context.
3. **Qwen3.8 Flash (low-cost)** — `opencode-go/qwen3.8-flash`.
   $0.15 input / $0.47 output per 1M tokens; 1M context.
4. **GLM-5.3 Flash (low-cost)** — `opencode-go/glm-5.3-flash`.
   $0.15 input / $0.50 output per 1M tokens; 1M context.

If a zero-token-cost run is preferred, use the OpenCode Zen free model
`opencode/deepseek-v4.1-flash-free` ($0; 200K context and 32K maximum output).
Paid execution remains opt-in. Explicit model overrides and spend caps remain
separate from durable acceptance/repair reservation limits. The launcher does
not retry deterministic failures and never replays after an observed side
effect. It records requested, catalog, and observed runtime model identity;
unknown identity is recorded explicitly.

Prices come from `opencode models --verbose` on 2026-12-09. Recheck before a
quota-sensitive run.

## After selection

Export the selected model for the test process:

```sh
export FTB_MCP_TEST_MODEL='opencode-go/deepseek-v4.1-flash'
```

The isolated MCP profile applies it to the orchestrator and delegated agent. The
ordinary Build profile applies it to the `build` agent. Record the selected model
in the run evidence.

Transient failures may retry at most three times before the Luna fallback;
unavailable access falls back immediately. Deterministic failures stop without
retry. Every attempt is sanitized in run evidence.
