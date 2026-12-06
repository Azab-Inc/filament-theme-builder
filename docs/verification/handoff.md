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

## Preconditions

1. `npm run verify:local` has produced `.git/ftb-verification-checkpoint.json`.
2. The controller has written the required-check definition to
   `.git/ftb-controller-required-checks.json` for the accepted scope.
3. The shared verifier exists at the default path or `FTB_VERIFY_HANDOFF`.

The wrapper exits `2` when a path is missing and forwards the verifier's exit
code otherwise. Candidate artifacts such as `.git/ftb-055-candidate-checkpoint.json`
are not automatically promoted; the controller still owns the required-check
definition and the human reviewer still judges assertion coverage.
