# MCP test model selection

Before running any MCP server test that launches a model, the operator must use
OpenCode's `question` tool to ask which model to use. Do not default silently and
do not start the test first.

This applies to the paid actual-client Playwright paths such as
`e2e/ftb-055-actual-ai.spec.ts`, `e2e/ftb-055-actual-build-agent.spec.ts`, and
`e2e/ftb-055-topbar-actual-ai.spec.ts`, plus future actual MCP-client tests that
spawn a model. It does not apply to configuration-only checks such as
`npm run check:mcp` or `npm run check:mcp:profile`.

## Required question

Ask one question with these four options. Mark Luna 5.6 as the baseline and keep
the lower-cost alternatives below it.

1. **Luna 5.6 (baseline)** — `openai/gpt-5.6-luna`. Current OAuth/Plus default;
   zero incremental token cost on that path. 400K context.
2. **DeepSeek V4.1 Flash Free (lowest cost)** — `opencode/deepseek-v4.1-flash-free`.
   $0; 200K context and 32K maximum output. Quota fallback may continue on
   OpenCode Go, which can incur Go pricing.
3. **Claude Haiku 5.5 (low-cost tool use)** — `opencode/claude-haiku-5-5`.
   $0.10 input / $0.50 output per 1M tokens; 1M context.
4. **Qwen3.8 Flash (low-cost long context)** — `opencode/qwen3.8-flash`.
   $0.15 input / $0.47 output per 1M tokens; 1M context.

Prices come from `opencode models --verbose` on 2026-12-08. Recheck before a
quota-sensitive run. If Luna is provided through OpenCode Zen instead of OAuth,
the equivalent model is `opencode/gpt-5.6-luna` at $0.20 input / $1.20 output
per 1M tokens.

## After selection

Export the selected model for the test process:

```sh
export FTB_MCP_TEST_MODEL='opencode/deepseek-v4.1-flash-free'
```

The isolated MCP profile applies it to the orchestrator and delegated agent. The
ordinary Build profile applies it to the `build` agent. Record the selected model
in the run evidence.

If the selected model fails because of quota, unavailable access, or missing
tool-call behavior, stop and ask again. Do not silently switch models or claim a
passing run from a different model.
