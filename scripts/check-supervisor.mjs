import { spawn } from 'node:child_process'
import { writeFileSync, appendFileSync } from 'node:fs'
import { checkEnvironment } from './verification-policy.mjs'

const spec = JSON.parse(process.argv[2])
const group = process.platform !== 'win32'
const child = spawn(spec.command, spec.args, { cwd: spec.cwd, detached: group, env: checkEnvironment(), stdio: ['ignore', 'pipe', 'pipe'] })
const sizes = { stdout: 0, stderr: 0 }
let visible = 0
let failure = null
let escalation
function signal(name) {
  if (!child.pid) return
  try { group ? process.kill(-child.pid, name) : child.kill(name) } catch (error) { if (error.code !== 'ESRCH') throw error }
}
function stop(code) {
  if (failure !== null) return
  failure = code
  signal('SIGTERM')
  escalation = setTimeout(() => signal('SIGKILL'), 2000)
}
const timer = setTimeout(() => stop(124), spec.timeout)
process.on('SIGINT', () => stop(130))
process.on('SIGTERM', () => stop(143))
for (const name of ['stdout', 'stderr']) {
  if (spec[name]) writeFileSync(spec[name], '', { mode: 0o600 })
  child[name].on('data', chunk => {
    const bytes = chunk.subarray(0, spec.limit - sizes[name])
    if (spec[name] && bytes.length) appendFileSync(spec[name], bytes)
    sizes[name] += bytes.length
    const shown = chunk.subarray(0, spec.limit - visible)
    if (shown.length) process[name].write(shown)
    visible += shown.length
  })
}
child.on('error', () => { failure ??= 1 })
child.on('close', (code, signalName) => {
  clearTimeout(timer)
  clearTimeout(escalation)
  if (failure && group) signal('SIGKILL')
  const result = { code: failure ?? code, signal: signalName, sizes, timedOut: failure === 124 }
  if (spec.status) writeFileSync(spec.status, JSON.stringify(result))
  process.exitCode = result.code ?? 1
})
