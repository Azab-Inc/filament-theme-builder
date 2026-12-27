import { resolve, basename } from 'node:path'
import { atomicJson } from './verification-progress.mjs'
import { readFileSync } from 'node:fs'

export function timingSummary(files) {
  const sorted = [...files].sort((a, b) => a.ms - b.ms)
  const percentile = p => sorted[Math.ceil(sorted.length * p) - 1]?.ms ?? 0
  return { completed: sorted.length, p50Ms: percentile(.5), p95Ms: percentile(.95), slowest: sorted.slice(-5).reverse() }
}

export default class UnitProgress {
  files = []
  start = Date.now()
  last = 0
  onTestRunStart(specs) { this.total = specs.length; this.publish() }
  onTestModuleEnd(module) {
    const source = readFileSync(module.moduleId, 'utf8')
    this.files.push({ file: basename(module.moduleId), ms: Math.round(module.diagnostic().duration),
      appMountSites: source.match(/\bmount\(App\b/g)?.length ?? 0, cases: [...module.children.allTests()].length })
    this.publish()
  }
  publish() {
    const updated = Date.now()
    const summary = timingSummary(this.files)
    const id = process.env.FTB_TIMING_ID ?? 'ftb-local'
    if (!/^[\w-]+$/.test(id)) throw new Error('Invalid verification timing ID')
    atomicJson(resolve('..', '.git', `${id}-units.json`), { updated, total: this.total, ...summary })
    if (updated - this.last > 30000 || this.files.length === this.total) {
      console.log(`[units] ${summary.completed}/${this.total} files, ${Math.floor((updated - this.start) / 1000)}s, p95 ${summary.p95Ms}ms`)
      this.last = updated
    }
  }
}
