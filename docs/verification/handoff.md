# Formal handoff

`npm run verify:handoff -- --stage A|B|C` is the repository-local entry point for
the shared OpenCode handoff verifier. It does not reimplement the verifier; it
resolves this repository's default paths, fails early with an actionable message,
and forwards the stage plus checkpoint and checker to the shared script.

## Defaults

| Purpose | Default |
| --- | --- |
| Shared verifier | `~/.config/opencode/bin/verify-handoff.mjs` |
| Handoff checkpoint | `.git/ftb-verification-checkpoint.json` |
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

Stages follow the shared execution policy: focused checks (A), affected
integration and provider checks (B), and one justified broad plus browser check
(C). Run only the stages warranted by the change.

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
2. The controller has written the required-check definition to
   `.git/ftb-controller-required-checks.json` for the accepted scope.
3. The shared verifier exists at the default path or `FTB_VERIFY_HANDOFF`.

The wrapper exits `2` when a path is missing and forwards the verifier's exit
code otherwise. Candidate artifacts such as `.git/ftb-055-candidate-checkpoint.json`
are not automatically promoted; the controller still owns the required-check
definition and the human reviewer still judges assertion coverage.
