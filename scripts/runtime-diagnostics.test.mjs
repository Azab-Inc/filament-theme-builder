import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const { RuntimeDiagnosticsError, collectRuntimeDiagnostics, dockerTimeoutMs, parseArguments, selectRuntimeScope, summarizeComposeContainer } = await import('./runtime-diagnostics.mjs')

const root = '/workspace/filament-theme-builder'
const repositoryRoot = fileURLToPath(new URL('..', import.meta.url))
const cliPath = fileURLToPath(new URL('./runtime-diagnostics.mjs', import.meta.url))

function emptyDockerFixture() {
  const directory = mkdtempSync(join(tmpdir(), 'ftb-runtime-diagnostics-'))
  const executable = join(directory, 'docker')
  writeFileSync(executable, '#!/bin/sh\nif [ "$1" = "ps" ]; then exit 0; fi\necho "unexpected docker invocation: $*" >&2\nexit 1\n')
  chmodSync(executable, 0o755)
  return { directory, path: `${directory}${delimiter}${process.env.PATH ?? ''}` }
}

function runCli(args, env = process.env) {
  return spawnSync(process.execPath, [cliPath, ...args], { cwd: repositoryRoot, encoding: 'utf8', env })
}

function inspectContainer({
  id,
  name,
  project,
  service,
  workingDir = root,
  configFiles = `${root}/compose.dev.yaml`,
  state = 'running',
  health = null,
  ports = {},
  cmd = [],
  entrypoint = [],
  env = [],
  labels = {},
}) {
  return {
    Id: id,
    Name: `/${name}`,
    Config: {
      Cmd: cmd,
      Entrypoint: entrypoint,
      Env: env,
      Labels: {
        'com.docker.compose.project': project,
        'com.docker.compose.service': service,
        'com.docker.compose.project.working_dir': workingDir,
        'com.docker.compose.project.config_files': configFiles,
        ...labels,
      },
    },
    State: {
      Status: state,
      ...(health === null ? {} : { Health: { Status: health } }),
    },
    NetworkSettings: { Ports: ports },
  }
}

const devDemo = inspectContainer({
  id: 'dev-demo',
  name: 'ftb-dev-demo-php-1',
  project: 'ftb-dev',
  service: 'demo-php',
  health: 'healthy',
  ports: { '80/tcp': [{ HostIp: '127.0.0.1', HostPort: '4175' }] },
  env: ['APP_KEY=base64:secret-value', 'DB_PASSWORD=super-secret', 'FTB_LOCAL_MCP_ENABLED=true'],
})
const devGateway = inspectContainer({
  id: 'dev-gateway',
  name: 'ftb-dev-gateway-1',
  project: 'ftb-dev',
  service: 'gateway',
  ports: { '80/tcp': [{ HostIp: '127.0.0.1', HostPort: '4175' }] },
  env: ['CADDY_SECRET=do-not-leak'],
})
const prodDemo = inspectContainer({
  id: 'prod-demo',
  name: 'ftb-prod-demo-1',
  project: 'ftb-prod',
  service: 'demo',
  configFiles: `${root}/compose.prod.yaml`,
  state: 'running',
  health: 'healthy',
  ports: { '80/tcp': [{ HostIp: '0.0.0.0', HostPort: '19080' }] },
  cmd: ['php', 'artisan', 'octane:frankenphp', '--host=0.0.0.0', '--port=80', '--workers=2', '--max-requests=500'],
  entrypoint: ['/usr/local/bin/compose-production-entrypoint.sh'],
  env: ['OCTANE_SERVER=frankenphp', 'APP_KEY=base64:prod-secret', 'FTB_LOCAL_MCP_ENABLED=false'],
})
const unrelated = inspectContainer({
  id: 'unrelated',
  name: 'other-app-web-1',
  project: 'other-app',
  service: 'web',
  workingDir: '/workspace/other-app',
  configFiles: '/workspace/other-app/compose.yaml',
})

const fixtures = [devDemo, devGateway, prodDemo, unrelated]

function runnerFor(containers) {
  return (args) => {
    if (args[0] === 'ps') return containers.map((container) => container.Id).join('\n')
    if (args[0] === 'inspect') return JSON.stringify(containers.filter((container) => args.includes(container.Id)))
    throw new Error(`unexpected docker invocation: ${args.join(' ')}`)
  }
}

test('summarizes Compose containers without exposing unrelated environment values', () => {
  const summary = summarizeComposeContainer(devDemo)
  assert.equal(summary.project, 'ftb-dev')
  assert.equal(summary.service, 'demo-php')
  assert.equal(summary.state, 'running')
  assert.equal(summary.health, 'healthy')
  assert.deepEqual(summary.endpoints, ['127.0.0.1:4175->80/tcp'])
  assert.deepEqual(summary.workerFlags, [])
  assert.equal(summary.octaneServer, null)
  assert.equal(summary.relay.enabled, true)
  assert.equal(summary.relay.source, 'environment')
  assert.doesNotMatch(JSON.stringify(summary), /base64:secret-value|super-secret|do-not-leak/)
})

test('reports only Compose projects rooted in the repository', () => {
  const report = collectRuntimeDiagnostics({ root, project: 'ftb-dev', runDocker: runnerFor(fixtures) })
  assert.equal(report.project, 'ftb-dev')
  assert.deepEqual(report.services.map((service) => service.service).sort(), ['demo-php', 'gateway'])
  assert.deepEqual(report.availableProjects, ['ftb-dev', 'ftb-prod'])
})

test('reports configured worker flags and defaults relay to disabled when unset', () => {
  const container = { ...prodDemo, Config: { ...prodDemo.Config, Env: ['OCTANE_SERVER=frankenphp', 'APP_KEY=base64:prod-secret'] } }
  const summary = summarizeComposeContainer(container)
  assert.deepEqual(summary.workerFlags, ['--workers=2', '--max-requests=500'])
  assert.equal(summary.octaneServer, 'frankenphp')
  assert.equal(summary.relay.enabled, false)
  assert.equal(summary.relay.source, 'default')
})

test('selects an explicit project when the repository has multiple running Compose projects', () => {
  const scope = selectRuntimeScope(fixtures.map(summarizeComposeContainer), { project: 'ftb-prod' })
  assert.equal(scope.project, 'ftb-prod')
  assert.deepEqual(scope.services.map((service) => service.service), ['demo'])
})

test('selects a single running project automatically', () => {
  const stoppedProd = { ...prodDemo, State: { Status: 'exited' } }
  const report = collectRuntimeDiagnostics({ root, runDocker: runnerFor([devDemo, devGateway, stoppedProd]) })
  assert.equal(report.project, 'ftb-dev')
})

test('rejects ambiguous targets with an actionable selection error', () => {
  assert.throws(
    () => collectRuntimeDiagnostics({ root, runDocker: runnerFor(fixtures) }),
    (error) => {
      assert.ok(error instanceof RuntimeDiagnosticsError)
      assert.match(error.message, /Ambiguous Compose projects/)
      assert.match(error.message, /--project <name>/)
      assert.match(error.message, /ftb-dev/)
      assert.match(error.message, /ftb-prod/)
      return true
    },
  )
})

test('reports Docker unavailability with host-run guidance', () => {
  assert.throws(
    () => collectRuntimeDiagnostics({
      root,
      runDocker: () => {
        const error = new Error('spawn docker ENOENT')
        error.code = 'ENOENT'
        throw error
      },
    }),
    (error) => {
      assert.ok(error instanceof RuntimeDiagnosticsError)
      assert.match(error.message, /Docker CLI or daemon is unavailable/)
      assert.match(error.message, /host/)
      return true
    },
  )
})

test('rejects an unknown explicit project with available candidates', () => {
  assert.throws(
    () => collectRuntimeDiagnostics({ root, project: 'missing', runDocker: runnerFor(fixtures) }),
    (error) => {
      assert.ok(error instanceof RuntimeDiagnosticsError)
      assert.match(error.message, /missing/)
      assert.match(error.message, /ftb-dev/)
      assert.match(error.message, /ftb-prod/)
      return true
    },
  )
})

test('rejects missing and empty option values', () => {
  for (const args of [['--project'], ['--project='], ['--container'], ['--container='], ['--root'], ['--root='], ['--project', '--json']]) {
    assert.throws(
      () => parseArguments(args),
      (error) => {
        assert.ok(error instanceof RuntimeDiagnosticsError)
        assert.match(error.message, /requires a value/)
        return true
      },
      args.join(' '),
    )
  }
})

test('rejects conflicting project and container selectors', () => {
  assert.throws(
    () => parseArguments(['--project', 'ftb-dev', '--container', 'ftb-dev-demo-php-1']),
    /cannot be used together|only one/i,
  )
  assert.throws(
    () => selectRuntimeScope(fixtures.map(summarizeComposeContainer), { project: 'ftb-dev', container: 'ftb-dev-demo-php-1' }),
    /cannot be used together|only one/i,
  )
})

test('retains separated worker flag values', () => {
  const container = {
    ...prodDemo,
    Config: {
      ...prodDemo.Config,
      Cmd: ['php', 'artisan', 'octane:frankenphp', '--workers', '2', '--max-requests', '500'],
    },
  }
  assert.deepEqual(summarizeComposeContainer(container).workerFlags, ['--workers 2', '--max-requests 500'])
})

test('defines a finite Docker timeout', () => {
  assert.ok(Number.isFinite(dockerTimeoutMs))
  assert.ok(dockerTimeoutMs > 0)
  assert.ok(dockerTimeoutMs <= 60_000)
})

test('fails when no repository Compose containers exist, including explicit selectors', () => {
  for (const selector of [{}, { project: 'ftb-dev' }, { container: 'ftb-dev-demo-php-1' }]) {
    assert.throws(
      () => collectRuntimeDiagnostics({ root, runDocker: runnerFor([]), ...selector }),
      (error) => {
        assert.ok(error instanceof RuntimeDiagnosticsError)
        assert.match(error.message, /No repository Compose containers were found/)
        assert.match(error.message, /compose\.dev\.yaml/)
        if (selector.project) assert.match(error.message, /ftb-dev/)
        if (selector.container) assert.match(error.message, /ftb-dev-demo-php-1/)
        return true
      },
    )
  }
})

test('CLI rejects missing option values and conflicting selectors as usage errors', () => {
  const fake = emptyDockerFixture()
  try {
    const env = { ...process.env, PATH: fake.path }
    for (const args of [['--project'], ['--project='], ['--container'], ['--root'], ['--project', '--json']]) {
      const result = runCli(args, env)
      assert.equal(result.status, 2, `${args.join(' ')}: ${result.stderr}`)
      assert.match(result.stderr, /requires a value/)
    }
    const conflict = runCli(['--project', 'ftb-dev', '--container', 'ftb-dev-demo-php-1'], env)
    assert.equal(conflict.status, 2, conflict.stderr)
    assert.match(conflict.stderr, /cannot be used together|only one/i)
  } finally {
    rmSync(fake.directory, { recursive: true, force: true })
  }
})

test('CLI exits nonzero when no repository Compose containers exist, even with an explicit selector', () => {
  const fake = emptyDockerFixture()
  try {
    const env = { ...process.env, PATH: fake.path }
    for (const args of [[], ['--project', 'ftb-dev'], ['--container', 'ftb-dev-demo-php-1']]) {
      const result = runCli(args, env)
      assert.equal(result.status, 1, `${args.join(' ')}: ${result.stderr}`)
      assert.match(result.stderr, /No repository Compose containers were found/)
      assert.match(result.stderr, /compose\.dev\.yaml|compose\.prod\.yaml/)
      if (args.length > 0) assert.match(result.stderr, new RegExp(args[1]))
    }
  } finally {
    rmSync(fake.directory, { recursive: true, force: true })
  }
})
