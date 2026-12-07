# Runtime diagnostics

`node scripts/runtime-diagnostics.mjs` is a read-only host diagnostic for the
repository's Docker Compose stacks. It discovers containers from Docker Compose
labels, so it does not depend on a guessed project name or on Docker tooling
inside an application container; those images may not include the Docker CLI or
a `ps` utility.

## Usage

```sh
node scripts/runtime-diagnostics.mjs
node scripts/runtime-diagnostics.mjs --project filament-theme-builder
node scripts/runtime-diagnostics.mjs --container filament-theme-builder-demo-php-1
node scripts/runtime-diagnostics.mjs --project ftb-prod --json
```

When exactly one Compose project in the repository is running, it is selected
automatically. When several are running, the command exits with an actionable
ambiguity error listing the candidates; pass `--project <name>` or
`--container <name>` to choose one. Exited containers remain inspectable through
explicit selection.

## Reported data

For each selected service the report includes:

- Compose project, service, and container name
- container state and Docker health status
- published host endpoints such as `127.0.0.1:4175->80/tcp`
- configured worker flags found in the container command (`--workers`,
  `--max-requests`)
- `OCTANE_SERVER` when present
- relay enablement from `FTB_LOCAL_MCP_ENABLED`, with `environment` or `default`
  provenance

Only the two named environment variables above are read. The diagnostic never
prints the container environment, so application keys, database passwords, and
unrelated secrets stay out of the output.

## Failures

- Docker CLI/daemon unavailable: exits `1` and explains that the command must run
  on the host with Docker access.
- No repository Compose containers: exits `1` and names the expected Compose
  files.
- Ambiguous project or container selector: exits `1` and lists the candidates.
- Unknown argument, missing option value, or conflicting `--project`/`--container`
  selectors: exits `2`.

The diagnostic performs no writes, no `docker compose up`, and no container
execution.
