import assert from 'node:assert/strict'
import test from 'node:test'
import { validateFilteredCommands } from './check-e2e-wiring.mjs'

test('a registered filename alone cannot satisfy a stale grep filter', () => {
  const commands = [{ id: 'subset', args: ['playwright', 'test', 'e2e/demo-showcase.spec.ts', '--grep', 'removed scenario'] }]
  assert.throws(() => validateFilteredCommands(commands), /subset.*demo-showcase.*removed scenario/)
})
import { browserCommands } from './verification-checkpoint.mjs'
import { changedE2eSpecFiles, isE2eSpec } from './changed-e2e-specs.mjs'
import { browserCommandSpecFiles, checkE2eWiring, findUnwiredSpecs } from './check-e2e-wiring.mjs'

test('identifies only direct e2e spec files', () => {
  assert.equal(isE2eSpec('e2e/ftb-056-text-color-forms.spec.ts'), true)
  assert.equal(isE2eSpec('e2e/support/ftb-056-text-fixture.ts'), false)
  assert.equal(isE2eSpec('e2e/support/ftb-056-text-helper.spec.ts'), false)
  assert.equal(isE2eSpec('builder/e2e/example.spec.ts'), false)
})

test('reports changed or new specs that browserCommands does not reference', () => {
  const commands = [{ command: 'npx', args: ['playwright', 'test', 'e2e/covered.spec.ts'] }]
  const specs = ['e2e/covered.spec.ts', 'e2e/missing.spec.ts', 'e2e/support/helper.ts']
  assert.deepEqual(findUnwiredSpecs({ specs, commands }), ['e2e/missing.spec.ts'])
  assert.deepEqual(checkE2eWiring({ specs: ['e2e/covered.spec.ts'], commands }), {
    ok: true,
    changed: ['e2e/covered.spec.ts'],
    missing: [],
    reason: 'ok',
  })
  assert.deepEqual(checkE2eWiring({ specs, commands }), {
    ok: false,
    changed: ['e2e/covered.spec.ts', 'e2e/missing.spec.ts', 'e2e/support/helper.ts'],
    missing: ['e2e/missing.spec.ts'],
    reason: 'unwired_e2e_specs',
  })
})

test('changed spec discovery covers the base ref, working tree, staged files, and untracked specs', () => {
  const calls = []
  const git = (args) => {
    calls.push(args.join(' '))
    if (args.includes('origin/dev...HEAD')) return ['e2e/base.spec.ts', 'docs/notes.md']
    if (args.includes('--cached')) return ['e2e/staged.spec.ts']
    if (args.includes('--others')) return ['e2e/new.spec.ts', 'e2e/support/fixture.ts']
    return ['e2e/working.spec.ts', 'e2e/covered.spec.ts']
  }
  assert.deepEqual(changedE2eSpecFiles({ baseRef: 'origin/dev', cwd: '/repo', git }), [
    'e2e/base.spec.ts',
    'e2e/covered.spec.ts',
    'e2e/new.spec.ts',
    'e2e/staged.spec.ts',
    'e2e/working.spec.ts',
  ])
  assert.ok(calls.some((call) => call.includes('origin/dev...HEAD')))
  assert.ok(calls.some((call) => call.includes('--cached')))
  assert.ok(calls.some((call) => call.includes('--others')))
})

test('changed spec discovery uses the working tree when no base ref is configured', () => {
  const calls = []
  const git = (args) => {
    calls.push(args.join(' '))
    if (args.includes('--others')) return ['e2e/new.spec.ts']
    if (args.includes('--cached')) return []
    return ['e2e/working.spec.ts']
  }
  assert.deepEqual(changedE2eSpecFiles({ baseRef: '', cwd: '/repo', git }), ['e2e/new.spec.ts', 'e2e/working.spec.ts'])
  assert.ok(calls.every((call) => !call.includes('...HEAD')))
})

test('canonical browser commands reference every FTB-056 split and MCP spec', () => {
  const referenced = browserCommandSpecFiles(browserCommands())
  for (const spec of [
    'e2e/ftb-056-text-color-editors-a.spec.ts',
    'e2e/ftb-056-text-color-editors-b.spec.ts',
    'e2e/ftb-056-text-color-editors-c.spec.ts',
    'e2e/ftb-056-text-color-forms.spec.ts',
    'e2e/ftb-056-text-color-layouts.spec.ts',
    'e2e/ftb-056-text-color-navigation.spec.ts',
    'e2e/ftb-056-text-color-surfaces.spec.ts',
    'e2e/ftb-056-text-target-mcp.spec.ts',
    'e2e/ftb-056-text-target-mcp-operations.spec.ts',
  ]) {
    assert.ok(referenced.has(spec), `${spec} must be referenced by browserCommands()`)
  }
})

test('all actual AI specs must resolve through the guard registry without reservations', () => {
  const result = checkE2eWiring({ specs: [], allActualAiSpecs: ['e2e/ftb-055-actual-ai.spec.ts', 'e2e/unknown-actual-ai.spec.ts'] })
  assert.equal(result.ok, false)
  assert.deepEqual(result.actualAiWiringErrors, ['unknown actual-AI spec: e2e/unknown-actual-ai.spec.ts'])
})
