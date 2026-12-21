import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import test from 'node:test'
import { classifyActualAiFailure, createModelSupervisor, resolveActualAiPolicy } from './actual-ai-launch-policy.mjs'
import { nextActualAiAttempt } from './actual-ai-launch-policy.mjs'

test('a free-only client cannot retry or switch to a paid provider', () => {
  const model = 'opencode/deepseek-v4.1-flash-free'
  const policy = resolveActualAiPolicy({ requestedModel: model })
  for (const failure of ['model_unavailable', 'rate_limit', 'timeout', 'credentials_unavailable']) {
    assert.equal(nextActualAiAttempt({ policy, attempts: [{ model }], failure }).action, 'stop')
  }
})

test('an explicitly single-attempt paid run cannot retry or fall back', () => {
  for (const model of ['opencode-go/gpt-5.6-luna', 'opencode-go/deepseek-v4.1-flash']) {
    const policy = resolveActualAiPolicy({ requestedModel: model, maxAttempts: 1 })
    for (const failure of ['model_unavailable', 'timeout', 'rate_limit']) {
      assert.equal(nextActualAiAttempt({ policy, attempts: [{ model }], failure }).action, 'stop')
    }
  }
})

test('failure classification does not treat application output or exit-zero timeout text as provider failures', () => {
  assert.equal(classifyActualAiFailure('resource not found in application', 7), 'deterministic_failure')
  assert.equal(classifyActualAiFailure('timeout', 0), 'unknown')
  assert.equal(classifyActualAiFailure('', 7, { providerFailure: 'transport' }), 'transport')
})

test('supervisor retries transient failures and exposes the final child exit', async () => {
  let launches = 0
  const policy = resolveActualAiPolicy({})
  const child = createModelSupervisor({
    spawnProcess: spawn,
    command: process.execPath,
    args: ['-e', "if (process.env.ATTEMPT === '1') { process.stderr.write('temporary transport failure'); process.exit(7) } process.stdout.write(process.env.FTB_MCP_TEST_MODEL);"],
    env: {},
    policy,
    classifyFailure: (output) => output.includes('temporary') ? 'transport' : 'unknown',
    loadEnvironment: (model) => ({ ...process.env, ATTEMPT: String(++launches), FTB_MCP_TEST_MODEL: model }),
  })
  child.stdin.end()
  const [code] = await once(child, 'close')
  assert.equal(code, 0)
  assert.equal(child.exitCode, 0)
  assert.equal(launches, 2)
})

test('supervisor stops after a side effect instead of replaying', async () => {
  let launches = 0
  const policy = resolveActualAiPolicy({})
  const child = createModelSupervisor({
    spawnProcess: spawn,
    command: process.execPath,
    args: ['-e', "process.stderr.write('temporary transport failure'); process.exit(7)"],
    env: {},
    policy,
    classifyFailure: () => 'transport',
    sideEffectObserved: () => true,
    loadEnvironment: () => { launches += 1; return process.env },
  })
  child.stdin.end()
  const [code] = await once(child, 'close')
  assert.equal(code, 7)
  assert.equal(launches, 1)
})

test('supervisor stops after any tool start before retrying', async () => {
  let launches = 0
  const policy = resolveActualAiPolicy({})
  const child = createModelSupervisor({
    spawnProcess: spawn,
    command: process.execPath,
    args: ['-e', "process.stderr.write('temporary transport failure'); process.exit(7)"],
    env: {},
    policy,
    classifyFailure: () => 'transport',
    toolPhaseState: () => ({ toolsStarted: true, malformed: false }),
    loadEnvironment: () => { launches += 1; return process.env },
  })
  child.stdin.end()
  const [code] = await once(child, 'close')
  assert.equal(code, 7)
  assert.equal(launches, 1)
})

test('supervisor fails closed on malformed phase state without retrying', async () => {
  let launches = 0
  const policy = resolveActualAiPolicy({})
  const child = createModelSupervisor({
    spawnProcess: spawn,
    command: process.execPath,
    args: ['-e', "process.stderr.write('temporary transport failure'); process.exit(7)"],
    env: {},
    policy,
    classifyFailure: () => 'transport',
    toolPhaseState: () => ({ toolsStarted: false, malformed: true }),
    loadEnvironment: () => { launches += 1; return process.env },
  })
  child.stdin.end()
  const [code] = await once(child, 'close')
  assert.equal(code, 7)
  assert.equal(launches, 1)
})

test('supervisor exposes kill and cancellation prevents retry', async () => {
  let launches = 0
  const policy = resolveActualAiPolicy({})
  const child = createModelSupervisor({
    spawnProcess: spawn,
    command: process.execPath,
    args: ['-e', 'setTimeout(() => process.exit(7), 1000)'],
    env: {},
    policy,
    classifyFailure: () => 'transport',
    loadEnvironment: () => { launches += 1; return process.env },
  })
  assert.equal(typeof child.kill, 'function')
  assert.equal(typeof child.cancel, 'function')
  child.cancel('SIGTERM')
  const [code, signal] = await once(child, 'close')
  assert.equal(launches, 1)
  assert.equal(code, 1)
  assert.equal(signal, 'SIGTERM')
})

test('supervisor evidence does not claim requested model was observed', async () => {
  const observations = []
  const policy = resolveActualAiPolicy({})
  const child = createModelSupervisor({
    spawnProcess: spawn,
    command: process.execPath,
    args: ['-e', 'process.exit(0)'],
    env: {},
    policy,
    onAttempt: (attempt) => observations.push(attempt),
  })
  child.stdin.end()
  await once(child, 'close')
  assert.equal(observations[0].observedModel, 'unknown')
})
