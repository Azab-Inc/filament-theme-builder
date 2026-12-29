import { mkdirSync, writeFileSync, readdirSync, lstatSync, rmSync, readFileSync } from 'node:fs'
import { atomicJson } from './verification-progress.mjs'
import { basename, dirname, resolve } from 'node:path'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'

const visualDiffPattern = /toHaveScreenshot|Screenshot comparison failed|A snapshot doesn't exist at|Expected an image \d+px by \d+px|pixels \(ratio [\d.]+ of all image pixels\) are different/i

function classifyFailure(result) {
  const message = result?.error?.message ?? (Array.isArray(result?.errors) ? result.errors.map((error) => error?.message ?? '').join('\n') : '')
  if (result?.status === 'timedOut') return 'journey-timeout'
  if (visualDiffPattern.test(message)) return 'visual-diff'
  return result?.error || result?.errors?.length ? 'action-or-assertion' : undefined
}

export default class BrowserTimingReporter {
  rows = []
  onBegin(config, suite) {
    this.dir = config.projects[0].outputDir
    mkdirSync(this.dir, { recursive:true })
    this.total = suite.allTests().length
    this.revision = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
    this.failures = []
    this.history = resolve('test-results/scoped/browser-history.json')
    try { this.previous = JSON.parse(readFileSync(this.history, 'utf8')) } catch { this.previous = {} }
  }
  publish() {
    atomicJson(resolve(this.dir, 'progress.json'), { ...this.active, completed:this.rows.length,
      total:this.total, updated:Date.now(), failure:this.failure })
  }
  onTestBegin(test) {
    this.active = { title:test.title, started:Date.now(), timeout:test.timeout, previousMs:this.previous[test.id] }
    this.publish()
  }
  onStepBegin(test, result, step) {
    if (step.category !== 'test.step') return
    this.active.activeStep = step.title
    this.active.timeout = test.timeout
    this.publish()
  }
  onStepEnd(test, result, step) {
    if (step.category !== 'test.step' || step.error) return
    this.active.lastStep = step.title
    this.active.activeStep = undefined
    this.publish()
  }
  onTestEnd(test, result) {
    if (result.status === 'passed') this.previous[test.id] = result.duration
    const classification = classifyFailure(result)
    if (result.error || result.status === 'timedOut') {
      this.failure = { ...this.active, timeout:test.timeout, status:result.status, durationMs:result.duration, classification }
      const signature = createHash('sha256').update(result.error?.message ?? result.status).digest('hex')
      this.failures.push({revision:this.revision,file:basename(test.location.file),test:test.title,signature,classification:'unclassified',remediation:'Inspect trace and compare pre-edit execution using workflow classify'})
      atomicJson(resolve(this.dir,'failure-inventory.json'),this.failures)
      console.error('[browser failure]', JSON.stringify(this.failure))
    }
    const targets = result.status==='passed' ? (result.annotations??test.annotations??[]).filter(item=>item.type==='coverage-target').map(item=>JSON.parse(item.description)) : []
    this.rows.push({ file: basename(test.location.file), title:test.title, targets, line: test.location.line, durationMs: result.duration, status: result.status,
      failure: classification })
    this.active = null
    this.publish()
  }
  onEnd() {
    if (!this.dir || !this.rows.length) return
    const root = resolve('test-results/scoped')
    const parent = dirname(this.dir)
    if (dirname(parent) !== root || !/^(?:manual|ftb-scoped-[a-f0-9-]{36})$/.test(basename(parent))) return
    mkdirSync(this.dir, { recursive: true })
    atomicJson(this.history, this.previous)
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
