import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'

const tracker = /^(?:TICKETS\.md|ISSUES\.md|implementation-order\.md|docs\/verification\/ftb-\d{3}\.md)$/

export function metadataDelta(before, after, previousRuntime, runtime) {
  if (!before || !after || !runtime || previousRuntime !== runtime) return false
  const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(path => before[path] !== after[path])
  return changed.length > 0 && changed.every(path => tracker.test(path))
}

// Only the local, managed Compose gateway can attest its own runtime identity.
export function runtimeIdentity() {
  if (process.env.COMPOSE_BASE_URL && process.env.COMPOSE_BASE_URL !== 'http://127.0.0.1:4175') return null
  try {
    const docker = args => execFileSync('docker', args, { timeout: 10000, encoding: 'utf8', stdio: ['ignore','pipe','ignore'] }).trim()
    const ids = docker(['compose','-f','compose.dev.yaml','ps','-q']).split(/\s+/).sort()
    if (ids.length < 4 || !ids.every(id => /^[a-f0-9]{64}$/.test(id))) return null
    const state = docker(['inspect','--format','{{.Id}} {{.Image}} {{.State.Running}} {{.State.StartedAt}}', ...ids])
    if (!state.split('\n').every(line => line.includes(' true '))) return null
    return createHash('sha256').update(state).digest('hex')
  } catch { return null }
}

export function runSequence(entries, keepGoing, run) {
  const failed = []
  for (const entry of entries) {
    if (run(entry)) continue
    failed.push(entry)
    if (!keepGoing) break
  }
  return failed
}
