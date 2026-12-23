---
paths:
  - '**/*'
---

# General

## Try in-session review recovery first
For review/checkpoint blockers, first try the supported dispatch-recover-review tool from the current repository/session; stale or replaced checkpoints do not by themselves require switching sessions.
If the recovered delta omits existing dirty work, supply the full HEAD-to-worktree diff, new-file diffs, and tracked/untracked inventory, and require the reviewer to confirm complete scope.
Preserve saved baselines and guards. Ask for another workspace only when a concrete capability/access restriction still blocks the task after supported recovery—not merely because shared tooling lives elsewhere.
