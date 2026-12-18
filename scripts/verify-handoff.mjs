import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { formatPreflightIssue, preflightHandoff } from './handoff-preflight.mjs'

const repositoryRoot = fileURLToPath(new URL('..', import.meta.url))
const scopedVerifierPath = resolve(repositoryRoot, 'scripts/verify-scoped.mjs')
const stages = ['A', 'B', 'C']

export function resolveHandoffOptions({ argv = process.argv.slice(2), env = process.env, cwd = process.cwd() } = {}) {
  const options = {
    verifier: env.FTB_VERIFY_HANDOFF || resolve(homedir(), '.config/opencode/bin/verify-handoff.mjs'),
    checkpoint: env.FTB_HANDOFF_CHECKPOINT || resolve(cwd, '.git/ftb-verification-checkpoint.json'),
    checker: env.FTB_HANDOFF_CHECKER || resolve(cwd, '.git/ftb-controller-required-checks.json'),
    criteriaFile: env.FTB_HANDOFF_CRITERIA ? resolve(cwd, env.FTB_HANDOFF_CRITERIA) : undefined,
    executionRecords: env.FTB_HANDOFF_EXECUTION_RECORDS ? env.FTB_HANDOFF_EXECUTION_RECORDS.split(',').filter(Boolean).map((path) => resolve(cwd, path)) : [],
    stage: env.FTB_HANDOFF_STAGE,
    cwd,
    help: false,
  }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    const value = () => {
      if (index + 1 >= argv.length) throw new Error(`Missing value for ${arg}`)
      index += 1
      return argv[index]
    }
    if (arg === '--stage') options.stage = value()
    else if (arg === '--checkpoint') options.checkpoint = resolve(cwd, value())
    else if (arg === '--checker') options.checker = resolve(cwd, value())
    else if (arg === '--criteria-file') options.criteriaFile = resolve(cwd, value())
    else if (arg === '--execution-record') options.executionRecords.push(resolve(cwd, value()))
    else if (arg === '--help' || arg === '-h') options.help = true
    else throw new Error(`Unknown argument: ${arg}`)
  }
  options.verifier = resolve(cwd, options.verifier)
  options.checkpoint = resolve(cwd, options.checkpoint)
  options.checker = resolve(cwd, options.checker)
  if (options.criteriaFile) options.criteriaFile = resolve(cwd, options.criteriaFile)
  if (!options.help && !stages.includes(options.stage)) throw new Error('Pass --stage A, --stage B, or --stage C.')
  return options
}

export function handoffArgs(options, checker = options.checker) {
  return [options.verifier, '--checkpoint', options.checkpoint, '--checker', checker, '--stage', options.stage, ...(options.executionRecords ?? []).flatMap((path) => ['--execution-record', path])]
}

export function handoffReadiness(options) {
  return [
    ['shared handoff verifier', options.verifier],
    ['handoff checkpoint', options.checkpoint],
    ['controller required-check definition', options.checker],
    ...(options.executionRecords ?? []).map((file) => ['execution record', file]),
  ]
    .filter(([, file]) => !existsSync(file))
    .map(([label, file]) => `${label} not found: ${file}`)
}

export function handoffHelp() {
  return [
    'Usage: npm run verify:handoff -- --stage A|B|C [--checkpoint <path>] [--checker <path>] [--execution-record <path> ...]',
    '       npm run verify:handoff -- --stage A --criteria-file <path> [--checkpoint <path>] [--checker <path>] [--execution-record <path> ...]',
    '',
    'Wraps the shared OpenCode handoff verifier with this repository defaults.',
    '',
    'Environment:',
    '  FTB_VERIFY_HANDOFF     shared verifier path',
    '  FTB_HANDOFF_CHECKPOINT handoff checkpoint path',
    '  FTB_HANDOFF_CHECKER    controller required-check path',
    '  FTB_HANDOFF_STAGE      stage A, B, or C',
    '  FTB_HANDOFF_CRITERIA   concise controller criteria file',
    '  FTB_HANDOFF_EXECUTION_RECORDS comma-separated recorded execution paths',
  ].join('\n')
}

export function runHandoff(options, checker = options.checker) {
  return new Promise((resolveRun) => {
    const child = spawn(process.execPath, handoffArgs(options, checker), { cwd: options.cwd, stdio: 'inherit' })
    child.on('error', (error) => {
      console.error(`verify:handoff: unable to start shared verifier (${error.code ?? 'unknown error'})`)
      resolveRun(2)
    })
    child.on('exit', (code, signal) => {
      const exitCode = code ?? (signal ? 1 : 0)
      if (exitCode !== 0) console.error(`verify:handoff: shared verifier rejected the handoff (exit ${exitCode}).`)
      resolveRun(exitCode)
    })
  })
}

export function runScopedHandoff(options) {
  return new Promise((resolveRun) => {
    const child = spawn(process.execPath, [scopedVerifierPath, '--handoff', '--stage', options.stage, '--criteria-file', options.criteriaFile], { cwd: options.cwd, stdio: 'inherit', env: { ...process.env, ...(options.verifier ? { FTB_VERIFY_HANDOFF: options.verifier } : {}) } })
    child.on('error', () => resolveRun(2))
    child.on('exit', (code, signal) => resolveRun(code ?? (signal ? 1 : 0)))
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const options = resolveHandoffOptions()
    if (options.help) {
      console.log(handoffHelp())
      process.exitCode = 0
    } else if (options.criteriaFile) {
      process.exitCode = await runScopedHandoff(options)
    } else {
      const missing = handoffReadiness(options)
      if (missing.length > 0) {
        for (const issue of missing) console.error(`verify:handoff: ${issue}`)
        console.error('verify:handoff: run `npm run verify:local` to create the local checkpoint, or set the FTB_HANDOFF_* variables.')
        process.exitCode = 2
      } else {
        const preflight = preflightHandoff({ checkpointPath: options.checkpoint, checkerPath: options.checker, stage: options.stage, projectRoot: options.cwd })
        if (!preflight.ok) {
          for (const issue of preflight.issues) console.error(`verify:handoff: preflight: ${formatPreflightIssue(issue)}`)
          process.exitCode = 2
        } else {
          process.exitCode = await runHandoff(options)
        }
      }
    }
  } catch (error) {
    console.error(`verify:handoff: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 2
  }
}
