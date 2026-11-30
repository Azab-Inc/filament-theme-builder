# Agent environment improvements

Approved scope: retrospective items 1–6, Jenkins-only CI, and an honest FTB-182 reassessment. Base: `5a26a768ed01344e53d0b5b67fa9753c886acfa1` on `dev`.

## Repository changes

- Expanded FTB-182 assertions exposed and repaired unique state validation, state-rule rename/disable, raw mode-link identity migration, stale bridge-node cleanup, collision feedback and malformed update handling. The subsequent remaining-gap pass completed [FTB-182 acceptance](./ftb-182.md) in `48bf507`, with runtime/Composer repairs in `62e2302` (local, not pushed).
- `Jenkinsfile` installs locked dependencies and runs root contracts, a changed-TypeScript guard, builder units/type/build, demo build/Composer checks, and Compose browser checks. It uses a job-owned project/port, startup bounds, cleanup, and retained logs/artifacts. No GitHub Actions, Git hooks, deployment, or release monitoring were added. FTB-034 retains its prerequisites and full scope.
- The guard uses installed TypeScript tooling. It checks `.ts` syntax/suppressions and production-file non-regression counts for explicit `any`, `as never`, and unannotated variable declarations. It covers branch plus local changes. It is not a full Vue/template linter or enforcement of every coding standard.
- Normal builds retain safe recovery for previously blocked output. The remaining-gap pass also runs Node development processes as configured `HOST_UID`/`HOST_GID` with writable cache/dependency volumes; real container tests prove host-owned generated files, alternate-GID behavior, argv preservation and termination signals. Only the two owned Node services were restarted.

## Shared environment changes

These files are outside this repository and are not included in its commits:

- `~/.config/opencode/rules/execution.md`: criterion-to-assertion evidence is required at handoff and checked during review.
- `~/.config/opencode/rules/version-control.md`: one source of commit authority; repository auto-commit permission is honored and pushes require an explicit request.
- `~/.config/opencode/skills/subagent-driven-development/{implementer-prompt,task-reviewer-prompt}.md`: evidence and requested-stage completion criteria.
- `~/.config/opencode/skills/{check-issue,update-tasks}/SKILL.md`: defer Git authority to shared policy; filter GitHub results before returning them and narrow truncated discovery queries.

Shared Markdown changes were inspected for consistent policy references; no new automated enforcement of agent prose behavior is claimed. Restart OpenCode to load changed skill/config-time guidance in future sessions.

## Verification and limits

- Controller: standards guard checked 40 changed `.ts` files; standards/output/Jenkins Node checks passed 13/13; `git diff --check` passed.
- Owner: full builder suite 157 files / 755 tests, type-check, normal production build, demo asset build, root contracts, focused PHP bridge 9 tests / 89 assertions, and bridge/unique-ID browser 9 tests passed. Exact commands and caveats are in the linked evidence.
- Live Jenkins remains unavailable; contract tests do not prove Jenkins execution. The pipeline's first real run will also require the documented Node/PHP/Docker/Chromium agent prerequisites.
- Historical Composer Pint/PHPStan/inventory/reset blockers are resolved. Final controller `composer test`: Pint and PHPStan pass; **274 PHP tests / 2,398 assertions pass**. SQLite snapshot restore preserves existing connections/inodes using backup-in-place, refuses unsafe/missing-extension cases and preserves persistent shares.
- Final controller browser acceptance: **21 bridge/unique-ID tests passed**, with a still-valid **25 affected integration tests passed**. Full builder evidence is **756 unit tests**, type-check and normal build passing. FTB-182 is complete; no broader release gate or full Jenkins/deployment ticket is closed by this result.

## Repository-only retrospective follow-up — 2026-11-28

Approved in-session after preflight on clean `dev` base `81587f226d67a3cc1f22aa9c46914975f4cd8d72`. The user selected repository fixes first and requested a list of proposed global changes. No global OpenCode files, services, dependencies, branches, or remote branches were changed for this repository-only slice. Implementation commits: `1358cb4` (pure density transformation) and `38c4ee6` (verification tooling/Jenkins); evidence/guidance is `10491d6`. None was pushed. The evidence below was captured before committing the unchanged tested implementation.

- Extended the existing TypeScript compiler-API guard to builder tests, E2E TypeScript and parsed Vue scripts. It checks explicit declarations/signatures and new utility dependencies on Vue/composables. Contextual violation identities with multiplicity retain unchanged legacy debt while rejecting new/replacement violations. Temporary Git fixtures cover tracked, staged, untracked and deleted sources. New checks exposed and repaired a false positive for unchanged legacy casts next to edited statements.
- `npm run lint:changed` runs that guard plus changed-file Pint, preserving argument boundaries, skipping deleted PHP files and propagating failures. It passes with its default settings, without baseline overrides.
- Extracted the pure density preset transformation shared by the canonical UI action and relay; focused assertions cover original-state/provenance immutability and relay parity. Existing history/reset/persistence behavior passes real browser verification.
- `npm run verify:local` sequences lint, tooling tests, full builder units with the shared 20-second test/hook timeout, type-check/build, full Composer checks and selected Inspector/table/density browser journeys. Jenkins consumes the same timeout and browser selection. Browser execution has its own 15-minute bound within the job-owned Compose stage, preserving existing cleanup/log capture. Live Jenkins execution remains unverified.
- The runner records one git-private checkpoint with fixed base, relevant tracked/untracked source/configuration/manifest/lockfile contents, deletion markers, command/cwd/exit results and end-state identity. Read-only `identity` inspection does not replace evidence; `check` requires complete successful non-stale results. Tests exercise source changes, commit stability, failed/incomplete results and concurrent edits. Documentation/output-only changes preserve source evidence.
- Repository instructions now point to authoritative tracker/gate records and executable checks; conflicting inference/size guidance was reconciled. FTB-012 records now identify actual completion commit `81587f2`, preserving the original tested base `7e471f3`.

Final controller evidence (repository root unless stated):

1. `npm run lint:changed` — exit 0; TypeScript guard and changed-file Pint passed.
2. `node --test builder/scripts/changed-code-standards.test.mjs scripts/changed-code-check.test.mjs scripts/verification-checkpoint.test.mjs scripts/jenkins-contract.test.mjs scripts/demo-first-roadmap.test.mjs` — exit 0, **32 passed**. Failing-first fixtures had exposed missing guard/checkpoint behavior before implementation; one independent read-only review identified baseline/discovery/checkpoint/budget blockers, subsequently repaired and covered.
3. `COMPOSE_BASE_URL=http://127.0.0.1:4175 npm run verify:local` — exit 0. Recorded stages: **28 tooling tests**, **158 builder files / 773 tests**, type-check and normal production build, Pint/PHPStan, **275 PHP tests / 2,414 assertions**, and **27 real browser checks** (21 Inspector, 3 tables, 1 native table-density, 1 density UI regression, 1 actual stdio MCP density journey). Existing healthy source-mounted development Compose was reused without restarts.
4. `node scripts/verification-checkpoint.mjs check` — exit 0, `complete: true`, `ok: true`; before/end/current identity all `702c66412696f52c2b2fd3fe271e642bfa69011f0ddeab14e9307feadddeb79a`. Latest evidence is stored at the path resolved by `git rev-parse --git-path ftb-verification-checkpoint.json`.
5. `git diff --check` — exit 0. No additional whole-change review or unrelated release-gate closure was performed.

## Global configuration follow-up and restart verification

The user subsequently approved global items 1–3, explicitly requested edits on `main`, and selected automatic scoped commits after verification. They excluded Laravel Boost library modifications. These changes belong to the separate [realazaber/opencode-config repository](https://github.com/realazaber/opencode-config), committed locally as `e38c0a8`; they are not application changes or completion of FTB-034. No global issue/task index was established for this work, and no new tracking files were created. Existing unrelated global WIP was preserved; nothing was pushed.

- Added the handoff validator and integrated it into the existing execution adapter. It validates recorded required commands/results, current native project checkpoint output or scoped-file hashes, and criterion-to-assertion references. File-identical commits retain validity; human review still judges assertion coverage.
- Consolidated automatic scoped commits after VERIFIED work, explicit no-commit precedence, and separate push authorization.
- Normalized file-scoped Grep using the plugin's workspace directory and a literal filename constraint. Tested through OpenCode's actual ripgrep runtime, including bracket/backslash filenames; conflicting include arguments fail without widening.
- Before editing, backed up affected files including their dirty originals under `~/.config/opencode/.git/agent-environment-backups/2026-11-28T13-22-56.446Z/`. Fixture tests prove byte/mode restoration, scoped-new-file removal, unrelated-file preservation, and hash/path/symlink rejection. The real backup was not restored. One-command file restore: `node "$HOME/.config/opencode/.git/agent-environment-backups/2026-11-28T13-22-56.446Z/restore.mjs"`.
- In `~/.config/opencode`, `OPENCODE_BIN=/home/swagoverlord/.opencode/bin/opencode node --test --test-skip-pattern='^native Ubuntu Town Hall profile hides the real marketing pack' tests/agent-environment-backup.test.mjs tests/codex-migration.test.mjs tests/execution-policy.test.mjs tests/grep-path.test.mjs tests/manual-skills.test.mjs tests/portability.test.mjs tests/runtime-contract.test.mjs tests/session-recovery.test.mjs tests/verification-evidence.test.mjs` passed (exit 0, 45 tests). The initial unfiltered run exposed an unrelated runtime case requiring the absent sibling Town Hall repository; that case was explicitly excluded, not repaired or claimed passing.
- The native-project handoff CLI validated the application's existing seven-check checkpoint at Stage C (exit 0); the global scoped checkpoint also validated before and after commit (exit 0), with unchanged file contents despite the new HEAD.
- After the user's restart, `node --test tests/execution-policy.test.mjs tests/verification-evidence.test.mjs tests/grep-path.test.mjs tests/agent-environment-backup.test.mjs` passed again (exit 0, 21 tests, no skips). A live file-scoped Grep request was normalized to its exact filename, and the loaded policy contained the new handoff/automatic-commit rules. No edits were made during the restart check.

Compact Laravel discovery remains excluded by the user; no library code under `vendor/` or `node_modules/` was edited. Live Jenkins and the separate full FTB-034 scope remain outstanding.

## Project-only speed and evidence follow-up — 2026-11-30

Approved after the current-session retrospective and a repository-only preflight on `dev` at `cbdb339`. This slice modifies project tooling, PHP test configuration, browser test helpers and navigation documentation. No global OpenCode adapter/configuration, package, service, branch or remote was changed; `session-ses_ddd3.md` was preserved.

Committed locally as `5809aac` (not pushed). This completed tooling slice does not authorize FTB-055 implementation; that issue's subsequent read-only readiness inspection was paused by the user before baseline checks or a completed readiness decision.

### Delivered behavior

- The existing verification runner now atomically saves progress before and after each command, with exact argv/cwd, safe environment display, an effective-environment fingerprint, Node runtime identity, output artifact/hash/size and current source identity. Interrupted/incomplete evidence cannot claim success. Legacy command/cwd/exit records remain readable.
- `npm run verify:local -- --resume` reuses only successful matching checks with intact bounded artifacts. Changed inputs, semantic environment settings, missing/tampered/unsafe artifacts and interrupted commands invalidate reuse. Browser checks always rerun because external endpoint state is not established by source hashes.
- Child output is streamed with a bound and drained after the capture limit; noisy successful commands do not fail from `execFileSync` output buffering. Artifacts are bounded, and stderr diagnostics remain available. Real child exit/signal tests cover failure and interruption.
- The shared MCP polling helper immediately rejects unexpected terminal statuses with bounded identifiers and allowlisted error categories, preserves expected success/cancellation, and reports timeout without dumping payloads or credentials.
- PHPUnit forces the fixture's `http://localhost:8000` URL and disabled relay regardless of inherited host values. A hostile-environment subprocess regression proves isolation; the running Compose configuration is unchanged.
- `ARCHITECTURE.md#verification-and-local-mcp-navigation` maps theme schema/migrations/serialization to the preview bridge and relay. `AGENTS.md` points to the existing runner and consistent npm invocation.

### Verification

All commands below use repository root unless a different cwd is given. Existing healthy source-mounted Compose at `http://127.0.0.1:4175` was reused without restart.

| Command | Result |
| --- | --- |
| `node --test scripts/verification-checkpoint.test.mjs` | Exit 0; 18 focused tests, including real subprocess output/interruption, resume, fingerprints and artifact integrity |
| `APP_URL=http://hostile.example FTB_LOCAL_MCP_ENABLED=true vendor/bin/phpunit --filter ServeLocalThemeMcpTest` in `demo/` | Exit 0; 6 tests / 62 assertions; host values do not leak into fixture configuration |
| `COMPOSE_BASE_URL=http://127.0.0.1:4175 npm run verify:local` | First six stages passed: lint, 38 tooling tests, 883 builder tests, type-check/build, Pint/PHPStan and 284 PHP tests / 2,516 assertions; browser group initially failed one unique-ID assertion |
| `COMPOSE_BASE_URL=http://127.0.0.1:4175 npm run verify:local -- --resume` | Exit 0; indices `[0,1,2,3,4,5]` reused; browser index `6` reran and all 28 checks passed, including actual stdio density MCP and the polling-helper regression |
| `COMPOSE_BASE_URL=http://127.0.0.1:4175 npm run verify:local -- check` | Exit 0; complete/successful/current evidence and artifact hashes validated |
| `COMPOSE_BASE_URL=http://127.0.0.1:4175 node "$HOME/.config/opencode/bin/verify-handoff.mjs" --checkpoint .git/ftb-verification-checkpoint.json --checker .git/ftb-controller-required-checks.json --stage C` | Exit 0; 7 required checks accepted using a bounded current-state checker that parses the npm command's JSON result |
| `git diff --check` | Exit 0 |

Native evidence is machine-recorded in `.git/ftb-verification-checkpoint.json` and `.git/verification-output-0.log` through `-6.log`; final identity is `b5c8a68ed5a7714910f9838c10e44d39a1ac15babbd24bfc2485e4727ba10e46` against base `81587f226d67a3cc1f22aa9c46914975f4cd8d72`. Documentation-only edits preserve that identity.

One independent read-only review identified fingerprint omissions, insufficient environment matching, missing artifact-integrity checks and unbounded capture; focused repairs and regressions settled those findings. Failing-first runs also exposed PHP host-environment contamination. An existing capability-inventory contract caught the padlock row's missing operation/auth/MCP wording; the documentation was corrected without weakening assertions, and full PHP then passed.

Earlier broad runs observed a duplicate relay-confirmation assertion failure and a unique-ID browser assertion failure. Their causes were not established or labeled flaky; no product behavior was changed to make them pass. The final full unit run and resumed browser run passed, while the failed runs remain disclosed here.

### Invocation boundary

Record, check and resume with the same npm invocation/environment. A switch from npm to direct Node introduced npm configuration differences and correctly caused conservative reruns; matching npm invocations subsequently demonstrated six actual skips. No quantified token reduction is claimed. The demonstrated speed benefit is avoiding six already-successful verification stages when resuming a failed browser stage. Live Jenkins and unrelated release gates remain unverified.
