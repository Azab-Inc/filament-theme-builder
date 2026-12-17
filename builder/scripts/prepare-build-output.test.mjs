import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, existsSync, rmSync, chmodSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { prepareBuildOutput } from './prepare-build-output.mjs'

test('fails closed before build output changes when the canonical coverage copy is stale or missing', () => {
  for (const generated of ['# Stale generated copy\n', null]) {
    const root = mkdtempSync(join(tmpdir(), 'ftb-build-output-stale-coverage-'))
    const output = join(root, 'dist')
    try {
      mkdirSync(join(root, 'builder', 'src', 'registry'), { recursive: true })
      writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'filament-theme-builder-workspace' }))
      writeFileSync(join(root, 'COVERAGE.md'), '# Canonical coverage copy\n')
      if (generated !== null) writeFileSync(join(root, 'builder', 'src', 'registry', 'coverage-manifest.md'), generated)
      mkdirSync(output)
      writeFileSync(join(output, 'index.html'), 'old')

      assert.throws(() => prepareBuildOutput(output, { repositoryRoot: root }), /Coverage manifest copy is out of date/)

      assert.equal(existsSync(output), true)
      assert.equal(existsSync(join(output, 'index.html')), true)
      assert.equal(existsSync(`${output}.previous-${process.pid}`), false)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }
})

test('supports packaged builder-only builds with a local generated coverage artifact and no upstream canonical', () => {
  const repositoryRoot = mkdtempSync(join(tmpdir(), 'ftb-build-output-package-root-'))
  const builderRoot = join(repositoryRoot, 'app')
  const output = join(builderRoot, 'dist')
  try {
    mkdirSync(join(builderRoot, 'src', 'registry'), { recursive: true })
    writeFileSync(join(builderRoot, 'package.json'), JSON.stringify({ name: 'builder' }))
    writeFileSync(join(builderRoot, 'src', 'registry', 'coverage-manifest.md'), '# Generated coverage copy\n')
    mkdirSync(output)
    writeFileSync(join(output, 'index.html'), 'old')

    prepareBuildOutput(output, { repositoryRoot, builderRoot })

    assert.equal(existsSync(output), true)
    assert.equal(existsSync(join(output, 'index.html')), true)
    assert.equal(existsSync(`${output}.previous-${process.pid}`), false)
  } finally {
    rmSync(repositoryRoot, { recursive: true, force: true })
  }
})

test('requires the local generated coverage artifact in packaged builder-only builds', () => {
  const repositoryRoot = mkdtempSync(join(tmpdir(), 'ftb-build-output-package-missing-'))
  const builderRoot = join(repositoryRoot, 'app')
  const output = join(builderRoot, 'dist')
  try {
    mkdirSync(builderRoot, { recursive: true })
    writeFileSync(join(builderRoot, 'package.json'), JSON.stringify({ name: 'builder' }))
    mkdirSync(output)

    assert.throws(() => prepareBuildOutput(output, { repositoryRoot, builderRoot }), /Missing generated coverage manifest/)
    assert.equal(existsSync(output), true)
  } finally {
    rmSync(repositoryRoot, { recursive: true, force: true })
  }
})

test('does not skip a missing canonical manifest when the workspace root marker exists', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-build-output-workspace-missing-canonical-'))
  const output = join(root, 'builder', 'dist')
  try {
    mkdirSync(join(root, 'builder', 'src', 'registry'), { recursive: true })
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'filament-theme-builder-workspace' }))
    writeFileSync(join(root, 'builder', 'src', 'registry', 'coverage-manifest.md'), '# Generated coverage copy\n')
    mkdirSync(output)

    assert.throws(() => prepareBuildOutput(output, { repositoryRoot: root }), /Missing canonical manifest/)
    assert.equal(existsSync(output), true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('preserves a writable build directory for Vite to clean', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-build-output-'))
  const output = join(root, 'dist')
  mkdirSync(output)
  writeFileSync(join(output, 'index.html'), 'old')

  prepareBuildOutput(output)

  assert.equal(existsSync(output), true)
  assert.equal(existsSync(join(output, 'index.html')), true)
  rmSync(root, { recursive: true, force: true })
})

test('moves a directory only when a nested output directory is blocked', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-build-output-blocked-'))
  const output = join(root, 'dist')
  const blocked = join(output, 'assets')
  mkdirSync(blocked, { recursive: true })
  chmodSync(blocked, 0o555)

  prepareBuildOutput(output)

  assert.equal(existsSync(output), false)
  assert.equal(existsSync(`${output}.previous-${process.pid}`), true)
  rmSync(root, { recursive: true, force: true })
})

test('fails closed for a symlinked build output', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-build-output-link-'))
  const target = join(root, 'target')
  const output = join(root, 'dist')
  mkdirSync(target)
  symlinkSync(target, output)

  assert.throws(() => prepareBuildOutput(output), /real directory/)
  assert.equal(existsSync(output), true)
  rmSync(root, { recursive: true, force: true })
})

test('fails closed for nested symlinks before any output relocation', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-build-output-nested-link-'))
  const output = join(root, 'dist')
  const target = join(root, 'target')
  mkdirSync(output)
  mkdirSync(target)
  symlinkSync(target, join(output, 'assets'))

  assert.throws(() => prepareBuildOutput(output), /unsafe symlink/)
  assert.equal(existsSync(output), true)
  rmSync(root, { recursive: true, force: true })
})

test('does not inspect dist when an alternate outDir is supplied', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-build-output-alternate-'))
  const output = join(root, 'dist')
  const target = join(root, 'target')
  mkdirSync(output)
  mkdirSync(target)
  symlinkSync(target, join(output, 'assets'))

  const script = fileURLToPath(new URL('./prepare-build-output.mjs', import.meta.url))
  const result = spawnSync(process.execPath, [script, '--outDir=/tmp/ftb-alternate'], { cwd: root, encoding: 'utf8' })

  assert.equal(result.status, 0)
  assert.equal(existsSync(output), true)
  rmSync(root, { recursive: true, force: true })
})
