# Formal handoff

`npm run verify:handoff -- --stage A|B|C` is the repository-local entry point for
the shared OpenCode handoff verifier. It does not reimplement the verifier; it
resolves this repository's default paths, fails early with an actionable message,
and forwards the stage plus checkpoint and checker to the shared script.

## Scoped handoff

After approval put the focused checks first in one criteria file. Preview deadlines with `npm run verify:scoped -- --stage C --criteria-file .git/task.json --plan-only`. Run the focused scope through this adapter, then append required groups and use `--resume` on that same stage/path. Keep expensive browser groups for the final run. Use the named groups instead of a combined shell timeout. For a terminal wait use `jobs.mjs wait ID --until-terminal` with the launch receipt’s outer timeout. Generate result tables with `node scripts/verify-scoped.mjs --report --stage C --criteria-file .git/task.json`. Review and acceptance are separate decisions.

Browser failure inventories beside `timing.json` contain test name, revision, signature and next action. Compare the original execution against a matching pre-edit record through `workflow.mjs classify`; a history match alone never excuses a failure.

Run `npm run verify:diagnose -- browser-smoke browser-clarity` for immediate diagnostics against the existing Compose gateway. This executes the canonical browser commands without replacing acceptance evidence. Scoped plans run browser checks before broad units/build. Use `npm run verify:status -- --criteria-file .git/name.json --compact` for current progress. Browser `progress.json` includes the live test and named step; `timing.json` records final cases. Unit slowest-file entries include test counts and static `mount(App)` sites (a loop may execute one site many times).

### Scope changes and recovery

Keep one criteria path per task and stage. The adjacent `<criteria>.<stage>.scope.json` retains the original criteria, revisions and failed invocation IDs. `--resume` accepts additive criteria and compares each retained command's environment, revision, inputs and artifacts independently. Explicit resume can reuse successful smoke and visual groups with unchanged local Compose identity and matching all-passed timing artifacts. Stateful and provider journeys run fresh. Editing one Playwright spec does not invalidate PHP or builder unit results. Update the input map when introducing a new shared fixture dependency.

Removing an assertion, criterion or check requires an approved decision. Review the delta, then include `scopeDecision` in the criteria document with the reported `transition` digest, `approvalRef`, `reason`, and `evidence` reference. This is a local audit record, not proof of authorization. An unresolved failure still blocks handoff: restore the failed check and verify a passing run. Reuse the same files after interruption. Never replace the history to get a green result.

Legacy `browser-theme-export` criteria expand into `browser-export-ui`, `browser-export-handoff`, `browser-export-consumer`, `browser-export-mcp` and `browser-export-tabs`. Jenkins runs all five. For failures inspect the named step and effective timeout in `progress.json` before changing budgets.

`--continue-on-failure` collects independent failures serially. Any failure still rejects handoff. Full units automatically select the fast `registry` prerequisite. Browser output lives in `test-results/scoped/<session>/<attempt>/`, with paths in the manifest and timing percentiles in `timing.json`. Retain up to ten completed attempts per scoped check per session. A CLI reporter override bypasses the timing reporter.

For edits limited to the ticket/index/order or numbered verification Markdown, use `--metadata-only` instead of `--resume` on a completed browser plan. This checks local tracker parity and requires the same Compose container identities/start times, Git revision, source, environment and recorded commands. Revalidate handoff afterward. Normal resumes still run browsers freshly. Use `**Acceptance requires:**` for unmet closure dependencies distinct from `**Blocked by:**` implementation prerequisites.

Run `npm run verify:status` for the latest run or append `-- --criteria-file .git/name.json` for a scoped run. Check elapsed time, last activity, remaining IDs, and unit file count/p50/p95 before interrupting. `npm run verify:recovery` exercises interruption and resume with the installed host recorder. A partial checkpoint never passes handoff.

Use `--resume` with the original stage and criteria file. The scoped runner checks source inputs declared in `scripts/verification-policy.mjs`, configuration and lockfiles, revision, effective environment, timeout, record and log. Full-tree checks and unknown commands stay conservative. When verification starts consuming a new input, update its contract before recording. Use `trackers` for a tracker-only handoff. Avoid concurrent writers to one criteria file.

`browser-bridge-inspector`, `browser-unique-id`, `browser-topbar-relay`, `browser-pairing` and `browser-ai-harness` are independently selectable. Older criteria that covered the combined batches need all corresponding IDs. `verify:changed` also follows the explicit dependency map. Use the existing heavy-app timeout constants for production editor mounts and expensive lifecycle fixtures; inspect the slowest files before increasing limits.

`TICKETS.md` owns local status. Add `**Index summary:**` and a matching `<!-- summary:FTB-123 -->` in the scope column of an existing Phase 1 issue row to opt into `npm run trackers:sync`. `npm run check:trackers` validates the generated rows and next-candidate block without writing. Review live issue prerequisites separately. `npm run coverage:check -- --target dashboard.chart` shows a single gap; use `--verbose` or `--json` for details.

Selected checks run in cost order and stop at the first failure. Original execution records stay bound to the same session; fresh attempts get new invocation IDs. Missing or invalid evidence forces a fresh check. Always validate the resulting handoff separately.

Controllers can write a concise criteria file containing only stable check IDs
and the assertions they cover. Command argv and cwd are always derived from the
canonical plan:

```json
{
  "version": 1,
  "criteria": [
    { "id": "checkpoint-contract", "assertions": ["contracts pass"], "checks": ["tooling"] }
  ]
}
```

```sh
npm run verify:scoped -- --stage A --criteria-file .git/ftb-stage-a-criteria.json
npm run verify:handoff -- --stage A --criteria-file .git/ftb-stage-a-criteria.json
```

The scoped command derives canonical argv/cwd from the criteria file, executes
each selected check through the installed `record-execution.mjs`, and writes
criteria-adjacent checkpoint, checker, and manifest files. The handoff command
revalidates the criteria hash, generated checker identity, checkpoint identity,
and real execution-record bindings before invoking the shared verifier. Use
`--stage A`, `--stage B`, or `--stage C`; the stage is recorded and must match
at handoff. No default controller/checkpoint files are read for scoped runs.
Duplicate or unknown selections fail closed. Browser checks use semantic IDs such
as `browser-topbar-relay`, never positional `browser-1` names.

The supported criteria fields are `version: 1` and `criteria[]` entries with
`id`, nonempty `assertions`, and nonempty canonical `checks`. Optional
`supplementalEvidence[]` entries provide `criterionId`, `argv`, `cwd`, an
`artifact` path, and `inputs` paths; the scoped runner pins their byte counts and
SHA-256 hashes at recording and the shared verifier rechecks them.

The padding catalog is generated from the builder source with
`npm run padding:sync` and checked with `npm run padding:check`. The check runs
in the staged pre-commit hook and the CI root-contract stage; it rejects symlink
packaging and byte drift.

## Defaults

| Purpose | Default |
| --- | --- |
| Shared verifier | `~/.config/opencode/bin/verify-handoff.mjs` |
| Handoff checkpoint | `.git/ftb-verification-checkpoint.json` |
| Changed local checkpoint | `.git/ftb-verification-checkpoint-changed.json` |
| Controller required checks | `.git/ftb-controller-required-checks.json` |

Override with `--checkpoint`, `--checker`, `FTB_VERIFY_HANDOFF`,
`FTB_HANDOFF_CHECKPOINT`, `FTB_HANDOFF_CHECKER`, or `FTB_HANDOFF_STAGE`.

## Usage

```sh
npm run verify:local
npm run verify:handoff -- --stage A
npm run verify:handoff -- --stage B
npm run verify:handoff -- --stage C
```

For a fast scoped local gate run `npm run verify:changed`. It always runs lint
and tooling, adds builder type-check and changed-unit tests for builder or
shared changes, e2e type-check for e2e changes, only the changed Playwright
specs, PHP tests for demo changes, and a builder build for builder changes. It
does not run the full unit suite or full browser list and writes the separate
changed checkpoint above. It is not a handoff checkpoint.

Stages follow the shared execution policy: focused checks (A), affected
integration and provider checks (B), and one justified broad plus browser check
(C). Run only the stages warranted by the change.

Inspect the canonical command plan and the current checkpoint without writing:

```sh
npm run verify:local -- plan
npm run verify:local -- status
```

`verify:handoff` runs a project-local preflight before the shared verifier. The
preflight rejects stage/checker drift, non-canonical check IDs, an argv/cwd that
does not match the canonical plan, an incomplete acceptance inventory or
`criteriaManifest`, and missing, failed, stale or tampered evidence. It prints sanitized diagnostics and
exits `2`; it does not invoke the shared verifier when preflight fails. A
non-zero shared-verifier exit is preserved and summarized. Run
`npm run check:trackers` for the local verification-record/tracker check; it
does not verify remote GitHub or Project state.

## Checker criteria and supplemental evidence

The checker must list every acceptance criterion in `acceptanceCriteria` and
provide exactly one matching `criteriaManifest` entry. `criteria` is the shared
verifier's criterion map: every value must be a nonempty array of required check
IDs. Do not add supplemental or `not_applicable` criteria to `criteria`; those
belong only in the acceptance inventory and manifest. Omitting an acceptance
criterion fails preflight even when every required check is referenced.

This is a schema fragment, not a standalone checker: merge it with the canonical
`requiredChecks`, `projectRoot`, and `currentStateChecker`, and replace the
placeholder hashes and sizes with the real artifact and input values.

```json
{
  "stage": "C",
  "acceptanceCriteria": ["Canonical source checks", "Actual AI topbar journey", "Production topbar journey"],
  "criteria": {
    "Canonical source checks": ["lint", "tooling"]
  },
  "criteriaManifest": [
    { "id": "Canonical source checks", "disposition": "evidenced", "checks": ["lint", "tooling"], "assertionRefs": ["lint:changed passed"] },
    { "id": "Actual AI topbar journey", "disposition": "evidenced", "checks": [], "assertionRefs": ["discover, set, read, reset; mutation ok/persisted"] },
    { "id": "Production topbar journey", "disposition": "evidenced", "checks": [], "assertionRefs": ["desktop/mobile .fi-topbar count and notification close"] }
  ],
  "supplementalEvidence": [
    {
      "criterionId": "Actual AI topbar journey",
      "disposition": "evidenced",
      "argv": ["npx", "playwright", "test", "e2e/ftb-055-topbar-actual-ai.spec.ts", "--reporter=line"],
      "cwd": ".",
      "exit": 0,
      "artifact": { "path": "docs/verification/ftb-055/actual-ai.log", "sha256": "<64 lowercase hex>", "bytes": 1234 },
      "inputs": [{ "path": "e2e/ftb-055-topbar-actual-ai.spec.ts", "sha256": "<64 lowercase hex>" }]
    },
    {
      "criterionId": "Production topbar journey",
      "disposition": "evidenced",
      "argv": ["npx", "playwright", "test", "e2e/ftb-055-production.spec.ts", "--reporter=line"],
      "cwd": ".",
      "exit": 0,
      "artifact": { "path": "docs/verification/ftb-055/production.log", "sha256": "<64 lowercase hex>", "bytes": 2345 },
      "inputs": [{ "path": "e2e/ftb-055-production.spec.ts", "sha256": "<64 lowercase hex>" }]
    }
  ]
}
```

Supplemental records stay checker-side. The shared verifier checkpoint keeps its
eight command records unchanged. Each record names one acceptance criterion ID,
repeats its `evidenced` disposition, and records the observed argv, cwd, exit,
artifact hash/size, and relevant input hashes. Paths resolve under the project
root; the project root itself may be a symlink and is resolved once, but any
nested symlink component or lexical escape is rejected. Artifacts and inputs
are bounded to 1 MiB. A non-zero exit is failed, an input hash mismatch is stale,
and an artifact hash/size mismatch is tampered. `not_applicable` entries require
a rationale and must not have supplemental records.

### Migration from historical metadata

- A checker with `criteria` but no `criteriaManifest` must first add an
  `acceptanceCriteria` inventory containing every shared, supplemental, and
  `not_applicable` criterion, then add one manifest entry per inventory ID.
  Keep shared-check criteria in `criteria`/`checks` with nonempty check arrays;
  use `supplementalEvidence` for actual AI, production, or other non-shared
  runs. Never represent supplemental or N/A criteria with empty `criteria`
  arrays.
- Historical checkpoints remain eight-record inputs; do not add supplemental
  records to `.git/ftb-verification-checkpoint.json`.
- Checkpoint records that predate per-command `argv`, `inputFingerprint`,
  `fingerprint`, or output artifacts cannot satisfy current preflight and must
  be regenerated with the current runner. Historical prose or counts alone are
  not current evidence.

## Criterion → assertion → artifact/runtime mapping

Record one row per acceptance criterion. A passing count or an existing test
filename is not a mapping; name the assertion and the artifact or runtime result
that demonstrates it.

| Criterion | Assertion or observed result | Artifact / runtime |
| --- | --- | --- |
| Scoped behavior A | Exact assertion text or observed response/state | `path/to/artifact` or `command` in `cwd` with exit result |
| Isolation/regression B | Negative case proving an unaffected target stays unchanged | Browser trace/screenshot or log excerpt |
| Operational boundary C | Runtime identity, endpoint, health, or persisted end state | Deployed URL/revision or checkpoint record |

Keep the table short. Link to long logs rather than pasting them, and keep
secret values out of artifacts.

## Current status vs historical evidence

Keep exactly one current status/evidence block per handoff. Label earlier status
or evidence as historical, and do not mix historical results into the current
block.

Acceptance uses the **current** checkpoint's required checks, command/cwd/exit
records, and current code/config/dependency hashes. Historical evidence remains
useful context but does not satisfy a current criterion when the relevant code,
dependencies, configuration, or runtime state changed.

- Re-run checks invalidated by edits; unrelated checks may be reused only while
  their fingerprints still match.
- Generate artifacts after the tested revision and keep failure-state evidence
  separate from post-cleanup evidence.
- Do not promote candidate checkpoints or treat an earlier green run as the
  current result.
- Report local checks, live smoke checks (with URL/revision), and remote CI (run
  ID/result) separately.

## Preconditions

1. `npm run verify:local` has produced `.git/ftb-verification-checkpoint.json`.
2. The controller has written the required-check definition and
   `criteriaManifest` to `.git/ftb-controller-required-checks.json` for the
   accepted scope.
3. The shared verifier exists at the default path or `FTB_VERIFY_HANDOFF`.

The wrapper exits `2` when a path is missing and forwards the verifier's exit
code otherwise. Candidate artifacts such as `.git/ftb-055-candidate-checkpoint.json`
are not automatically promoted; the controller still owns the required-check
definition and the human reviewer still judges assertion coverage.
