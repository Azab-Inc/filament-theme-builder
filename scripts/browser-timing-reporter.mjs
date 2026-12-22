import { mkdirSync, writeFileSync, readdirSync, lstatSync, rmSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'

export default class BrowserTimingReporter {
  rows = []
  onBegin(config) { this.dir = config.projects[0].outputDir }
  onTestEnd(test, result) {
    this.rows.push({ file: basename(test.location.file), line: test.location.line, durationMs: result.duration, status: result.status,
      failure: result.status === 'timedOut' ? 'journey-timeout' : result.error ? 'action-or-assertion' : undefined })
  }
  onEnd() {
    if (!this.dir || !this.rows.length) return
    const root = resolve('test-results/scoped')
    const parent = dirname(this.dir)
    if (dirname(parent) !== root || !/^(?:manual|ftb-scoped-[a-f0-9-]{36})$/.test(basename(parent))) return
    mkdirSync(this.dir, { recursive: true })
    const times = this.rows.map(row => row.durationMs).sort((a,b) => a-b)
    const percentile = fraction => times[Math.ceil(times.length * fraction) - 1]
    const summary = { p50Ms: percentile(.5), p95Ms: percentile(.95), cases: this.rows }
    writeFileSync(resolve(this.dir, 'timing.json'), JSON.stringify(summary))
    // Only prune finished attempts in this runner's namespace, never arbitrary --output paths.
    if ([dirname(root), root, parent].some(path => lstatSync(path).isSymbolicLink())) return
    const prefix = basename(this.dir).slice(0, -36)
    if (prefix && !/^browser-[a-z0-9-]+-$/.test(prefix)) return
    const attempts = readdirSync(parent, { withFileTypes: true }).filter(item => item.isDirectory() && item.name.slice(0,-36) === prefix && /^[a-f0-9-]{36}$/.test(item.name.slice(-36)))
      .map(item => ({ path: resolve(parent,item.name), time: lstatSync(resolve(parent,item.name,'timing.json'), { throwIfNoEntry:false })?.mtimeMs }))
      .filter(item => item.time).sort((a,b) => b.time - a.time)
    for (const old of attempts.slice(10)) rmSync(old.path, { recursive:true, force:true })
  }
}
