import { existsSync, readFileSync, writeFileSync, renameSync, statSync, unlinkSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export function atomicJson(path, data) {
  const temporary = `${path}.${randomUUID()}.tmp`
  try {
    writeFileSync(temporary, `${JSON.stringify(data)}\n`, { flag: 'wx', mode: 0o600, flush: true })
    renameSync(temporary, path)
  } finally { if (existsSync(temporary)) unlinkSync(temporary) }
}

export function progressPath(criteria) {
  return criteria ? resolve(criteria).replace(/(?:\.json)?$/, '.progress.json') : resolve('.git/ftb-verification-progress.json')
}

export function status(path) {
  const state = JSON.parse(readFileSync(path, 'utf8'))
  const now = Date.now()
  let running = state.status === 'running'
  if (running) {
    try { process.kill(state.pid, 0) } catch (error) { if (error.code === 'ESRCH') running = false }
  }
  const lastActivity = state.log && existsSync(state.log) ? statSync(state.log).mtimeMs : state.updated
  const timing = state.timing && existsSync(state.timing) ? JSON.parse(readFileSync(state.timing, 'utf8')) : null
  if (state.browserProgress && existsSync(state.browserProgress)) {
    const inventory = resolve(state.browserProgress,'../failure-inventory.json')
    if (existsSync(inventory)) state.failures = JSON.parse(readFileSync(inventory,'utf8')).slice(-10)
    state.browser = JSON.parse(readFileSync(state.browserProgress, 'utf8'))
    if (state.browser.started) state.browser.elapsedSeconds = Math.floor((now - state.browser.started) / 1000)
  }
  return { ...state, status: state.status === 'running' && !running ? 'interrupted' : state.status,
    elapsedSeconds: Math.floor(((running ? now : state.updated) - state.started) / 1000),
    lastActivity: new Date(Math.max(lastActivity, timing?.updated ?? 0, state.browser?.updated ?? 0)).toISOString(),
    ...(timing ? { files: timing.completed, totalFiles: timing.total, p50Ms: timing.p50Ms, p95Ms: timing.p95Ms, slowest: timing.slowest } : {}) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const index = process.argv.indexOf('--criteria-file')
  const path = progressPath(index < 0 ? undefined : process.argv[index + 1])
  const result = existsSync(path) ? status(path) : { status:'no-run' }
  if (process.argv.includes('--compact') && result.completed) {
    const {status,current,elapsedSeconds,completed,remaining,failed,unresolved,browser,files,totalFiles} = result
    console.log(JSON.stringify({status,current,elapsedSeconds,completed:completed.length,remaining:remaining.length,failed,unresolved,browser,files,totalFiles}))
  } else console.log(JSON.stringify(result, null, 2))
}
