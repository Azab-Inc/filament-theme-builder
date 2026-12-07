import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const { buildBrandingPreviewPayload, loadAuthoritativeBranding } = await import('./branding-preview-payload.mjs')
const authoritative = await loadAuthoritativeBranding(root)

function decode(payload) {
  return JSON.parse(Buffer.from(payload, 'base64').toString('utf8'))
}

function productionAccepts(payload) {
  const directory = mkdtempSync(join(tmpdir(), 'ftb-branding-payload-'))
  const filename = join(directory, 'validate.php')
  try {
    writeFileSync(filename, `<?php
require ${JSON.stringify(join(root, 'demo/vendor/autoload.php'))};
$encoded = getenv('FTB_BRANDING_PAYLOAD');
if (! is_string($encoded)) { exit(4); }
$request = Illuminate\\Http\\Request::create('/demo/admin?ftb_branding='.rawurlencode($encoded));
exit(App\\Support\\Branding\\PanelBrandingSettings::validatedQueryPayload($request) === null ? 3 : 0);
`)
    execFileSync('php', [filename], { cwd: root, encoding: 'utf8', env: { ...process.env, FTB_BRANDING_PAYLOAD: payload } })
    return true
  } catch (error) {
    if (error.status === 3) return false
    throw error
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

test('builds a complete payload from authoritative defaults', () => {
  const result = buildBrandingPreviewPayload({}, authoritative)
  assert.equal(result.status, 'valid')
  assert.equal(result.fallback, false)
  assert.deepEqual(decode(result.payload), authoritative.defaults)
  assert.equal(productionAccepts(result.payload), true)
})

test('fills missing settings from authoritative defaults and marks provided settings explicit', () => {
  const result = buildBrandingPreviewPayload({ appName: 'Acme Admin' }, authoritative)
  assert.equal(result.status, 'valid')
  const decoded = decode(result.payload)
  assert.equal(decoded.appName, 'Acme Admin')
  assert.equal(decoded.logoHeight, authoritative.defaults.logoHeight)
  assert.equal(decoded.brandTypography.name, authoritative.defaults.brandTypography.name)
  assert.deepEqual(decoded.explicitSettings, ['appName'])
  assert.equal(productionAccepts(result.payload), true)
})

test('preserves an explicit provenance list when the caller supplies one', () => {
  const result = buildBrandingPreviewPayload({ appName: 'Acme Admin', explicitSettings: [] }, authoritative)
  assert.equal(result.status, 'valid')
  assert.deepEqual(decode(result.payload).explicitSettings, [])
})

test('distinguishes invalid input from a successful default fallback', () => {
  const result = buildBrandingPreviewPayload({ appName: '<script>alert(1)</script>' }, authoritative)
  assert.equal(result.status, 'invalid-input')
  assert.equal(result.fallback, true)
  assert.equal(result.error.path, 'appName')
  assert.match(result.error.message, /unsupported characters/)
  assert.deepEqual(decode(result.payload), authoritative.defaults)
  assert.equal(productionAccepts(result.payload), true)
})

test('does not silently drop unsupported keys', () => {
  const result = buildBrandingPreviewPayload({ appName: 'Acme Admin', unexpected: true }, authoritative)
  assert.equal(result.status, 'invalid-input')
  assert.equal(result.fallback, true)
  assert.match(result.error.message, /unsupported keys/)

  const candidate = Buffer.from(JSON.stringify({ ...authoritative.defaults, appName: 'Acme Admin', unexpected: true }), 'utf8').toString('base64')
  assert.equal(productionAccepts(candidate), false)
})

test('CLI emits a valid complete payload and exits zero', () => {
  const result = spawnSync(process.execPath, ['scripts/branding-preview-payload.mjs', '--json', '{"appName":"Acme Admin"}', '--format', 'json'], { cwd: root, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  const output = JSON.parse(result.stdout)
  assert.equal(output.status, 'valid')
  assert.equal(decode(output.payload).appName, 'Acme Admin')
  assert.equal(productionAccepts(output.payload), true)
})

test('CLI reports invalid input and default fallback with a distinct exit code', () => {
  const result = spawnSync(process.execPath, ['scripts/branding-preview-payload.mjs', '--json', '{"appName":"<script>"}', '--format', 'json'], { cwd: root, encoding: 'utf8' })
  assert.equal(result.status, 2)
  const output = JSON.parse(result.stdout)
  assert.equal(output.status, 'invalid-input')
  assert.equal(output.fallback, true)
  assert.ok(output.error)
})

test('CLI rejects missing option values instead of defaulting', () => {
  for (const args of [['--json'], ['--json='], ['--input'], ['--input='], ['--base-url'], ['--base-url='], ['--format'], ['--format=']]) {
    const result = spawnSync(process.execPath, ['scripts/branding-preview-payload.mjs', ...args], { cwd: root, encoding: 'utf8' })
    assert.equal(result.status, 2, `${args.join(' ')}: ${result.stderr}`)
    assert.match(result.stderr, /requires a value/)
  }
})

test('CLI replaces an existing ftb_branding parameter and preserves URL fragments', () => {
  const result = spawnSync(process.execPath, [
    'scripts/branding-preview-payload.mjs',
    '--json', '{}',
    '--base-url', 'https://example.test/demo/admin?ftb_branding=old&tab=theme#preview',
    '--format', 'json',
  ], { cwd: root, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  const output = JSON.parse(result.stdout)
  const url = new URL(output.url)
  assert.equal(url.searchParams.get('ftb_branding'), output.payload)
  assert.equal(url.searchParams.getAll('ftb_branding').length, 1)
  assert.equal(url.searchParams.get('tab'), 'theme')
  assert.equal(url.hash, '#preview')
})

test('CLI rejects malformed and non-http(s) base URLs', () => {
  for (const baseUrl of ['ftp://example.test/demo', 'not a url']) {
    const result = spawnSync(process.execPath, [
      'scripts/branding-preview-payload.mjs',
      '--json', '{}',
      '--base-url', baseUrl,
      '--format', 'json',
    ], { cwd: root, encoding: 'utf8' })
    assert.equal(result.status, 2, `${baseUrl}: ${result.stderr}`)
    assert.match(result.stderr, /http|https|absolute/i)
  }
})
