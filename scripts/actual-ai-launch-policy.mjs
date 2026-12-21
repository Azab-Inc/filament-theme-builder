export const actualAiModels = Object.freeze({
  free: 'opencode/deepseek-v4.1-flash-free',
  deepseek: 'opencode-go/deepseek-v4.1-flash',
  luna: 'opencode-go/gpt-5.6-luna',
})

const transientFailures = new Set(['timeout', 'rate_limit', 'transport', 'provider_unavailable'])
const unavailableFailures = new Set(['model_unavailable', 'access_unavailable', 'credentials_unavailable'])

export function resolveActualAiPolicy({ requestedModel, catalogModels = Object.values(actualAiModels), maxAttempts } = {}) {
  const requested = requestedModel ?? actualAiModels.deepseek
  if (typeof requested !== 'string' || !/^\S+\/\S+$/.test(requested.trim())) throw new Error('actual_ai_model_invalid')
  if (maxAttempts !== undefined && (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 20)) throw new Error('actual_ai_attempt_limit_invalid')
  const catalog = catalogModels.filter((model) => typeof model === 'string')
  return { requestedModel: requested.trim(), catalogModel: catalog.includes(requested.trim()) ? requested.trim() : 'unknown', initialModel: requested.trim(), fallbackModel: actualAiModels.luna, ...(maxAttempts === undefined ? {} : { maxAttempts }) }
}

export function nextActualAiAttempt({ policy, attempts = [], failure, sideEffect = false, exitCode } = {}) {
  if (!policy || typeof policy.initialModel !== 'string') throw new Error('actual_ai_policy_missing')
  const observed = attempts.at(-1)?.model ?? policy.initialModel
  const evidence = { requestedModel: policy.requestedModel, catalogModel: policy.catalogModel, observedModel: observed, failure: typeof failure === 'string' ? failure : 'unknown', sideEffect: sideEffect === true }
  if (exitCode === 0 && failure === 'none') return { action: 'stop', evidence, reason: 'passed' }
  if (sideEffect) return { action: 'stop', evidence, reason: 'side_effect_observed' }
  if (policy.maxAttempts !== undefined && attempts.length >= policy.maxAttempts) return { action: 'stop', evidence, reason: 'attempt_budget_exhausted' }
  if (policy.initialModel === actualAiModels.free) return { action: 'stop', evidence, reason: 'free_only_single_attempt' }
  if (unavailableFailures.has(failure)) return observed === policy.fallbackModel ? { action: 'stop', evidence, reason: 'fallback_unavailable' } : { action: 'fallback', model: policy.fallbackModel, evidence, reason: 'unavailable_access' }
  if (!transientFailures.has(failure)) return { action: 'stop', evidence, reason: 'deterministic_failure' }
  const retries = attempts.filter(({ model }) => model === policy.initialModel).length - 1
  if (observed === policy.fallbackModel) return { action: 'stop', evidence, reason: 'fallback_transient_exhausted' }
  if (retries < 3) return { action: 'retry', model: policy.initialModel, evidence, reason: 'transient_retry' }
  return { action: 'fallback', model: policy.fallbackModel, evidence, reason: 'transient_budget_exhausted' }
}

export function sanitizeActualAiAttempt(attempt) {
  const state = ['started', 'passed', 'failed', 'timed-out', 'cancelled'].includes(attempt?.outcome) ? { outcome: attempt.outcome, replayAllowed: attempt.replayAllowed === true, attempt: attempt.attempt } : {}
  return { ...state, requestedModel: attempt?.requestedModel ?? 'unknown', catalogModel: attempt?.catalogModel ?? 'unknown', observedModel: attempt?.observedModel ?? 'unknown', failure: typeof attempt?.failure === 'string' ? attempt.failure.replace(/[^a-z0-9_-]/gi, '_').slice(0, 80) : 'unknown', sideEffect: attempt?.sideEffect === true }
}

export function classifyActualAiFailure(output, exitCode, { providerFailure, toolsStarted = false } = {}) {
  if (typeof providerFailure === 'string' && providerFailure.trim() !== '' && exitCode !== 0 && !toolsStarted) return providerFailure
  const text = typeof output === 'string' ? output : ''
  if (exitCode !== 0 && /(?:provider|model).*(?:unavailable|not found)|(?:credential|unauthorized|forbidden).*(?:provider|model)/i.test(text) && !toolsStarted) return 'access_unavailable'
  if (exitCode !== 0 && /timeout|timed out|rate limit|429|temporar|transport|network/i.test(text) && !toolsStarted) return 'timeout'
  return exitCode === 0 ? 'unknown' : 'deterministic_failure'
}

export function createModelSupervisor({ spawnProcess, command, args, env, policy, classifyFailure = classifyActualAiFailure, sideEffectObserved = () => false, toolPhaseState = () => ({ toolsStarted: false, malformed: false }), loadEnvironment = (model) => ({ ...env, FTB_MCP_TEST_MODEL: model }), onAttempt = () => {}, maxOutputBytes = 262_144 }) {
  const supervisor = new EventEmitter()
  const stdin = new PassThrough()
  const stdout = new PassThrough()
  const stderr = new PassThrough()
  const attempts = []
  let active
  let finalExitCode = null
  let finalSignal = null
  let output = ''
  let started = false
  let cancelled = false
  let finished = false
  let toolsStarted = false
  const kill = (signal = 'SIGTERM') => {
    cancelled = true
    if (active && typeof active.kill === 'function') return active.kill(signal)
    return false
  }
  const cancel = (signal = 'SIGTERM') => kill(signal)
  const start = (model) => {
    if (cancelled || finished) return
    const attempt = { model }
    attempts.push(attempt)
    onAttempt(sanitizeActualAiAttempt({ requestedModel: policy.requestedModel, catalogModel: policy.catalogModel, observedModel: 'unknown', outcome: 'started', attempt: attempts.length }))
    active = spawnProcess(command, args, { env: loadEnvironment(model), stdio: ['pipe', 'pipe', 'pipe'] })
    active.stdout.on('data', (chunk) => { output = (output + chunk.toString()).slice(-maxOutputBytes); stdout.write(chunk) })
    active.stderr.on('data', (chunk) => { output = (output + chunk.toString()).slice(-maxOutputBytes); stderr.write(chunk) })
    active.on('error', (error) => { output = (output + error.message).slice(-maxOutputBytes) })
    active.on('close', (code, signal) => {
      if (finished) return
      const providerFailure = active.providerFailure
      let phaseState = { toolsStarted: false, malformed: false }
      try { phaseState = toolPhaseState() ?? phaseState } catch { phaseState = { toolsStarted: false, malformed: true } }
      const observedToolsStarted = toolsStarted || phaseState.toolsStarted === true
      const failure = phaseState.malformed ? 'malformed_phase' : code === 0 && !providerFailure ? 'none' : observedToolsStarted ? 'deterministic_failure' : classifyFailure(output, code, { providerFailure, toolsStarted: observedToolsStarted })
      const sideEffect = sideEffectObserved()
      const decision = cancelled ? { action: 'stop', reason: 'cancelled' } : phaseState.malformed ? { action: 'stop', reason: 'malformed_phase' } : nextActualAiAttempt({ policy, attempts, failure, sideEffect, exitCode: code })
      const outcome = cancelled ? 'cancelled' : failure === 'timeout' ? 'timed-out' : failure === 'none' ? 'passed' : 'failed'
      onAttempt(sanitizeActualAiAttempt({ requestedModel: policy.requestedModel, catalogModel: policy.catalogModel, observedModel: active.observedModel ?? 'unknown', failure, sideEffect, outcome, replayAllowed: decision.action !== 'stop', attempt: attempts.length }))
      if (!cancelled && (decision.action === 'retry' || decision.action === 'fallback')) { output = ''; toolsStarted = false; start(decision.model); return }
      finished = true
      finalExitCode = code ?? (signal ? 1 : 0)
      finalSignal = signal ?? null
      stdout.end(); stderr.end()
      supervisor.emit('close', finalExitCode, finalSignal)
      supervisor.emit('exit', finalExitCode, finalSignal)
    })
    if (started) active.stdin.end()
  }
  stdin.on('data', (chunk) => { if (active?.stdin.writable) active.stdin.write(chunk) })
  stdin.on('end', () => { if (active?.stdin.writable) active.stdin.end(); started = true })
  Object.defineProperty(supervisor, 'stdin', { value: stdin })
  Object.defineProperty(supervisor, 'stdout', { value: stdout })
  Object.defineProperty(supervisor, 'stderr', { value: stderr })
  Object.defineProperty(supervisor, 'exitCode', { get: () => finalExitCode })
  Object.defineProperty(supervisor, 'signalCode', { get: () => finalSignal })
  Object.defineProperty(supervisor, 'kill', { value: kill })
  Object.defineProperty(supervisor, 'cancel', { value: cancel })
  Object.defineProperty(supervisor, 'toolsStarted', { get: () => toolsStarted, set: (value) => { toolsStarted = value === true } })
  start(policy.initialModel)
  return supervisor
}
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
