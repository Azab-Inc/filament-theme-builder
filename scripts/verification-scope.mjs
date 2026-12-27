import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { atomicJson } from './verification-progress.mjs'
import { expandCheckId } from './verification-checkpoint.mjs'

const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')

// Approval is a controller attestation, bound to this exact transition, not a reusable CLI flag.
export function reviseScope(previous, criteria, decision) {
  const prior = previous?.current ?? criteria
  const removed = prior.filter(old => {
    const next = criteria.find(item => item.id === old.id)
    return !next || old.checks.flatMap(expandCheckId).some(id => !next.checks.includes(id)) || old.assertions.some(value => !next.assertions.includes(value))
  })
  const revisions = [...(previous?.revisions ?? [])]
  if (removed.length) {
    const transition = digest([prior, criteria])
    if (decision?.transition !== transition || !['approvalRef','reason','evidence'].every(key => typeof decision[key] === 'string' && decision[key].trim())) {
      throw new Error(`Missing scope decision for ${removed.map(c => c.id).join(', ')}; transition ${transition}`)
    }
    revisions.push({ transition, removed, approvalRef: decision.approvalRef, reason: decision.reason, evidence: decision.evidence })
  }
  return { original: previous?.original ?? criteria, current: criteria, revisions,
    failures: previous?.failures ?? [], unresolved: previous?.unresolved ?? [] }
}

export function openScope(options, plan, document) {
  const path = `${options.criteriaFile}.${options.stage}.scope.json`
  const read = file => JSON.parse(readFileSync(file, 'utf8'))
  const manifest = existsSync(options.manifest) ? read(options.manifest) : null
  const matching = manifest?.stage === options.stage && manifest.criteriaFile === options.criteriaFile
  if (matching && manifest.scopeHash && !existsSync(path)) throw new Error('Missing scoped history')
  let prior = existsSync(path) ? read(path) : null
  if (matching && manifest.scopeHash && digest(prior) !== manifest.scopeHash) throw new Error('Scope history mismatch; reconcile before resuming')
  if (!prior && matching) {
    prior = reviseScope(null, manifest.criteria.map(c => ({...c, checks:c.checks.flatMap(expandCheckId)})))
    for (const command of read(options.checkpoint).commands) {
      if (command.exit !== 0) recordOutcome(prior, command)
    }
  }
  const history = reviseScope(prior, plan.criteria, document.scopeDecision)
  // Keep the last committed history until the new invocation actually records an outcome.
  if (!existsSync(path)) atomicJson(path, history)
  return { history, persist(record) {
    if (record) recordOutcome(history, record)
    atomicJson(path, history)
    return digest(history)
  } }
}

function recordOutcome(history, record) {
  const id = record.checkID ?? record.id
  history.unresolved = history.unresolved.filter(item => item !== id)
  if (record.exit !== 0) {
    history.failures.push({ id, session: record.sessionID, invocation: record.invocationID, exit: record.exit })
    history.unresolved = [...new Set([...history.unresolved, ...expandCheckId(id)])]
  }
}

export function validateScope(options, manifest, plan) {
  const history = JSON.parse(readFileSync(`${options.criteriaFile}.${options.stage}.scope.json`, 'utf8'))
  if (digest(history) !== manifest.scopeHash || digest(history.current) !== digest(plan.criteria)) throw new Error('Scope history mismatch')
  if (history.unresolved.length) throw new Error(`Unresolved failures: ${history.unresolved.join(', ')}`)
}
