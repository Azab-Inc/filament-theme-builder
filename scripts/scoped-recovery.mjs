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

// Only deterministic, read-only browser fixtures may survive an explicit resume.
const replayable = new Set(['browser-visual-regression','browser-smoke'])
export function canResumeBrowser(saved,resume,runtime,timingHash) {
  return Boolean(resume && saved?.completed === true && saved.exit === 0 && replayable.has(saved.id)
    && runtime && saved.runtimeIdentity === runtime && timingHash && saved.timingHash === timingHash)
}

export function validateTargetEvidence(checkpoint,cases) {
  for (const [id,proof] of Object.entries({...checkpoint.supported,...checkpoint.aliases})) {
    const titles=new Set([proof.assertion,...(proof.requiredAssertions??[])])
    const rows=cases.filter(row=>row.file===proof.spec.split('/').at(-1)&&titles.has(row.title)&&row.status==='passed')
    const events=rows.flatMap(row=>row.targets??[]).filter(event=>event.id===id)
    const kind=checkpoint.aliases[id]?'alias':'paint'
    const required=[[kind,'Light'],[kind,'Dark']]
    if(kind==='paint')required.push(['export','both'])
    for(const [operation,mode] of required){
      const observed=events.filter(event=>event.mode===mode&&event.kind===operation&&event.projection===proof.projection)
      if(observed.length!==1)throw new Error(`Missing or duplicate runtime evidence for ${id}: ${operation} ${mode}`)
    }
  }
}
