import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { ticketStatuses } from './check-tracker-parity.mjs'

const start = '<!-- generated:next -->'
const end = '<!-- /generated:next -->'
const done = status => /^(done|closed|completed)\b/i.test(status ?? '')

export function summarize(tickets, issues, order) {
  const statuses = ticketStatuses(tickets)
  const records = new Map()
  for (const section of tickets.split(/(?=<a id="ftb-\d{3}"><\/a>)/i)) {
    const id = section.match(/^<a id="(ftb-\d{3})">/i)?.[1]?.toUpperCase()
    if (!id) continue
    const blockers = section.match(/^\*\*Blocked by:\*\* *(.*)$/m)?.[1] ?? ''
    const dependencies = [...new Set(blockers.match(/FTB-\d{3}[A-Z]?/g) ?? [])]
    const summary = section.match(/^\*\*Index summary:\*\* (.+)$/m)?.[1]
    const status = statuses.get(id)
    if (summary) {
      if (!status || summary.includes('|')) throw new Error(`Invalid summary for ${id}`)
      const marker = `<!-- summary:${id} -->`
      const row = issues.split('\n').filter(line => line.includes(marker))
      if (row.length !== 1 || !row[0].startsWith(`| [${id}]`)) throw new Error(`Missing or ambiguous issue row for ${id}`)
      const cells = row[0].split('|')
      if (cells.length !== 7) throw new Error(`Unexpected issue row for ${id}`)
      cells[3] = ` Phase 1 / ${done(status) ? 'Closed / Done' : `Open / ${status.split(' — ')[0]}`} `
      cells[4] = ` ${summary} ${marker} `
      issues = issues.replace(row[0], () => cells.join('|'))
    }
    const acceptance = section.match(/^\*\*Acceptance requires:\*\* (.+)$/m)?.[1] ?? ''
    const gates = [...new Set(acceptance.match(/FTB-\d{3}[A-Z]?/g) ?? [])]
    records.set(id, { dependencies, blockers, status, summary, gates })
  }
  for (const [id, row] of records) for (const gate of row.gates) {
    if (!statuses.has(gate)) throw new Error(`${id}: unknown acceptance dependency ${gate}`)
    if (done(row.status) && !done(statuses.get(gate))) throw new Error(`${id}: unmet acceptance dependency ${gate}`)
    const seen = new Set()
    function check(current) {
      if (current === id) throw new Error(`Acceptance dependency cycle: ${id} via ${gate}`)
      if (seen.has(current)) return
      seen.add(current)
      const target = records.get(current)
      if (target) [...target.dependencies, ...target.gates].forEach(check)
    }
    check(gate)
  }
  const sequence = order.split('## 1. ')[1]?.split('## 5. ')[0] ?? ''
  const candidates = sequence.split('\n').filter(line => /^\d+\. /.test(line)).flatMap(line => {
    const ids = [...line.matchAll(/\[(FTB-\d{3})\]\(\.\/TICKETS.md#/g)].map(match => match[1])
    return ids[0] === 'FTB-070' ? ids.slice(1) : ids.slice(0, 1)
  })
  const next = candidates.find(id => {
    const row = records.get(id)
    return row && !done(row.status) && /^(testing|ready-for-agent|in progress|todo)\b/i.test(row.status) &&
      (/^none\b/i.test(row.blockers) || (row.dependencies.length && row.dependencies.every(dep => done(statuses.get(dep)))))
  })
  const entry = records.get(next)
  const text = entry ? `**Next local Phase 1 candidate:** [${next}](./TICKETS.md#${next.toLowerCase()}) — ${entry.status.split(' — ')[0]}. ${entry.summary ?? 'Recheck live status and prerequisites before starting.'}` : '**Next local Phase 1 candidate:** No confirmed eligible ticket. Review prerequisites.'
  if (order.split(start).length !== 2 || order.split(end).length !== 2 || order.indexOf(end) < order.indexOf(start)) throw new Error('Expected one generated next-task block')
  const pending = entry?.gates.filter(id => !done(statuses.get(id))).map(id => `[${id}](./TICKETS.md#${id.toLowerCase()})`) ?? []
  const gates = pending.length ? `\nAcceptance requires: ${pending.join(', ')}.` : ''
  return { issues, order: `${order.split(start)[0]}${start}\n${text}${gates}\n${end}${order.split(end)[1]}` }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const read = path => readFileSync(path, 'utf8')
  const issues = read('ISSUES.md')
  const order = read('implementation-order.md')
  const result = summarize(read('TICKETS.md'), issues, order)
  for (const [path, original, generated] of [['ISSUES.md', issues, result.issues], ['implementation-order.md', order, result.order]]) {
    if (generated === original) continue
    if (!process.argv.includes('--write')) throw new Error(`${path}: run npm run trackers:sync`)
    if (read(path) !== original) throw new Error(`${path} changed during generation`)
    writeFileSync(path, generated)
  }
}
