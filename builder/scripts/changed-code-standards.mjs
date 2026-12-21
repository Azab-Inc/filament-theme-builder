import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'
import ts from 'typescript'
import { parse as parseVueSfc } from '@vue/compiler-sfc'

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url))
const defaultBaseline = { identities: [] }
const hints = {
  'unannotated-declaration': 'const count: number = 0',
  'unannotated-parameter': '(input: unknown)',
  'unannotated-return': 'function show(): void {}',
  'explicit-any': 'narrow unknown before use',
  'unsafe-never': 'narrow the union before the exhaustive check',
  'one-declaration': 'move the extra type to its own file',
  'model-suffix': 'use .model.ts',
  'type-only-model-boundary': 'use import type',
  'utility-dependency': 'move reactive behavior to a composable',
}

export function validateTypeScriptSource(filename, source, options = {}) {
  if (/^\s*\/\/\s*@ts-(?:ignore|nocheck)\b/m.test(source)) throw new Error(`Changed TypeScript file uses a suppression directive: ${filename}`)
  const file = parseSourceFile(filename, source)
  if (file.parseDiagnostics.length) throw new Error(`Changed TypeScript file has syntax errors: ${filename}`)
  const violations = collectViolations(file, file.text)
  const declarations = collectTopLevelDeclarations(file)
  if (declarations.length > 1) {
    violations.identities.push({ kind: 'one-declaration', identity: `one-declaration:${declarations.length}` })
    if (!options.allowLegacy) throw new Error(`TypeScript file must contain one declaration: ${filename}`)
  }
  if (filename.includes('/src/models/') && !filename.endsWith('.model.ts')) {
    violations.identities.push({ kind: 'model-suffix', identity: 'model-suffix' })
    if (!options.allowLegacy) throw new Error(`TypeScript model files must use the .model.ts suffix: ${filename}`)
  }
  if (filename.includes('/src/models/') && hasRuntimeModelImport(file)) {
    violations.identities.push({ kind: 'type-only-model-boundary', identity: 'type-only-model-boundary' })
    if (!options.allowLegacy) throw new Error(`Type-only model boundary violated: ${filename}`)
  }
  if (isUtilityModule(filename) && importsVueOrComposable(file)) {
    violations.utilityDependencies = 1
    violations.identities.push({ kind: 'utility-dependency', identity: `utility-dependency:${utilityImportIdentity(file)}` })
  }
  return violations
}

export function validateStylesheetSource(filename, source, options = {}) {
  const knownTokens = options.knownTokens ?? readKnownTokens()
  const violations = []
  if (/(^|\n)\s*[^@{}]+\{[^{}]*&[^{}]*\{/s.test(source) || /&\s*[.#:[\w-]+\s*\{/.test(source)) violations.push('stylesheet nesting')
  if (/(^|\n)\s*@import\b|!important\b/.test(source)) violations.push('prohibited raw rule')
  for (const token of source.matchAll(/var\(\s*(--[\w-]+)/g)) if (!knownTokens.has(token[1])) violations.push(`unknown token ${token[1]}`)
  const arbitrary = source.match(/#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?px\b/g) ?? []
  const counts = new Map()
  for (const value of arbitrary) counts.set(value, (counts.get(value) ?? 0) + 1)
  if ([...counts.values()].some((count) => count > 1)) violations.push('repeated arbitrary design value')
  if (violations.length) throw new Error(`Stylesheet standards violation (${violations.join(', ')}): ${filename}`)
  return { identities: [] }
}

export function validateChangedStylesheet(filename, source, baseline = { identities: [] }) {
  try { return validateStylesheetSource(filename, source) } catch (error) {
    const current = stylesheetIdentities(filename, source)
    const remaining = new Map()
    for (const identity of baseline.identities ?? []) remaining.set(identity, (remaining.get(identity) ?? 0) + 1)
    const introduced = current.filter((identity) => {
      const count = remaining.get(identity) ?? 0
      if (count === 0) return true
      remaining.set(identity, count - 1)
      return false
    })
    if (introduced.length) throw error
    return { identities: current }
  }
}

export function validateChangedTypeScript(filename, source, baseline = defaultBaseline) {
  const current = validateTypeScriptSource(filename, source, { allowLegacy: true })
  if (baseline.identities) {
    const legacy = new Map()
    baseline.identities.forEach(({ identity }) => legacy.set(identity, (legacy.get(identity) ?? 0) + 1))
    const introduced = current.identities.filter(({ identity }) => {
      const count = legacy.get(identity) ?? 0
      if (count === 0) return true
      legacy.set(identity, count - 1)
      return false
    })
    if (introduced.length) throw new Error(`Changed TypeScript file introduces:\n${introduced.map(({ kind, line = 1, column = 1 }) =>
      `${filename}:${line}:${column} ${kind} — ${hints[kind]}`).join('\n')}`)
    return current
  }
  if (current.any > baseline.any) throw new Error(`Changed TypeScript file adds explicit any: ${filename}`)
  if (current.unsafeNever > baseline.unsafeNever) throw new Error(`Changed TypeScript file adds unchecked as never: ${filename}`)
  if (current.unannotatedDeclarations > baseline.unannotatedDeclarations) throw new Error(`Changed TypeScript file adds unannotated declarations: ${filename}`)
  if (current.unannotatedParameters > (baseline.unannotatedParameters ?? 0)) throw new Error(`Changed TypeScript file adds unannotated parameters: ${filename}`)
  if (current.unannotatedReturns > (baseline.unannotatedReturns ?? 0)) throw new Error(`Changed TypeScript file adds unannotated returns: ${filename}`)
  if (current.utilityDependencies > (baseline.utilityDependencies ?? 0)) throw new Error(`Changed utility module cannot depend on Vue or composables: ${filename}`)
  return current
}

export function validatePlaywrightLocators(filename, source) {
  if (!filename.startsWith('e2e/') || !filename.endsWith('.ts')) return []
  const file = parseSourceFile(filename, source)
  const violations = []
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'getByLabel') {
      const label = node.arguments[0]
      const options = node.arguments[1]
      if (label && isStaticString(label) && !hasExactOption(options)) {
        const name = ts.isStringLiteral(label) || ts.isNoSubstitutionTemplateLiteral(label) ? label.text : '<dynamic>'
        violations.push(`Changed E2E locator requires { exact: true }: getByLabel('${name}') in ${filename}`)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return violations
}

function isStaticString(node) {
  return ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)
}

function hasExactOption(node) {
  if (!node || !ts.isObjectLiteralExpression(node)) return false
  return node.properties.some((property) => ts.isPropertyAssignment(property) && propertyName(property.name) === 'exact' && property.initializer.kind === ts.SyntaxKind.TrueKeyword)
}

function propertyName(node) {
  return ts.isIdentifier(node) || ts.isStringLiteral(node) ? node.text : undefined
}

export function getChangedPaths(baseRef = process.env.FTB_BASE_REF || 'HEAD^', cwd = repositoryRoot) {
  const branchPaths = safeGitNames(['diff', '--name-only', '--diff-filter=ACMRD', `${resolveBaseRef(baseRef, cwd)}...HEAD`], cwd)
  const worktreePaths = [
    ...gitNames(['diff', '--name-only', '--diff-filter=ACMRD'], cwd),
    ...gitNames(['diff', '--cached', '--name-only', '--diff-filter=ACMRD'], cwd),
    ...gitNames(['ls-files', '--others', '--exclude-standard'], cwd),
  ]
  return [...new Set([...branchPaths, ...worktreePaths])]
    .filter((name) => ((name.startsWith('builder/src/') && (name.endsWith('.ts') || name.endsWith('.vue') || name.endsWith('.css'))) || (name.startsWith('e2e/') && name.endsWith('.ts'))) && !name.endsWith('.d.ts'))
}

export function runStandardsGuard(paths) {
  const baseRef = process.env.FTB_BASE_REF || 'HEAD^'
  const baselineRef = process.env.FTB_STANDARDS_BASELINE_REF || resolveBaseRef(baseRef)
  const names = paths === undefined ? getChangedPaths(baseRef) : [...new Set(paths)]
  if (paths && (!names.length || names.some(name => !/^(?:builder\/src\/[\w./-]+\.(?:vue|ts|css)|e2e\/[\w./-]+\.ts)$/.test(name) || name.includes('..') || !existsSync(join(repositoryRoot, name))))) throw new Error('Expected existing repository-relative builder/src or e2e source paths')
  const violations = []
  for (const filename of names) {
    if (!existsSync(join(repositoryRoot, filename))) continue
    const current = readFileSync(join(repositoryRoot, filename), 'utf8')
    const baseline = readBaseline(filename, baselineRef)
    try {
      if (filename.endsWith('.css')) validateChangedStylesheet(filename, current, baseline)
      else validateChangedTypeScript(filename, current, baseline)
    } catch (error) {
      violations.push(error instanceof Error ? error.message : String(error))
    }
    if (!filename.endsWith('.css')) violations.push(...validatePlaywrightLocators(filename, current))
  }
  if (violations.length) throw new Error(`Changed-code standards violations:\n${violations.join('\n')}`)
  console.log(`Checked ${names.length} changed builder TypeScript file(s) with the TypeScript compiler API.`)
  return names.length
}

export function resolveBaseRef(baseRef, cwd = repositoryRoot) {
  const resolved = gitNames(['rev-parse', '--verify', baseRef], cwd)[0]
  const head = gitNames(['rev-parse', 'HEAD'], cwd)[0]
  return resolved === head ? 'HEAD^' : baseRef
}

export function readBaseline(filename, baselineRef) {
  try {
    const source = execFileSync('git', ['show', `${baselineRef}:${filename}`], { cwd: repositoryRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    if (filename.endsWith('.css')) return { identities: stylesheetIdentities(filename, source) }
    const file = parseSourceFile(filename, source)
    const violations = collectViolations(file, file.text)
    violations.identities.push(...typeScriptBoundaryIdentities(filename, file))
    if (isUtilityModule(filename) && importsVueOrComposable(file)) {
      violations.utilityDependencies = 1
      violations.identities.push({ kind: 'utility-dependency', identity: `utility-dependency:${utilityImportIdentity(file)}` })
    }
    return violations
  } catch {
    return defaultBaseline
  }
}

function gitNames(argumentsList, cwd = repositoryRoot) {
  return execFileSync('git', argumentsList, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    .split('\n')
    .filter(Boolean)
}

function safeGitNames(argumentsList, cwd) {
  try { return gitNames(argumentsList, cwd) } catch { return [] }
}

function collectViolations(file, source) {
  const violations = { any: 0, unsafeNever: 0, unannotatedDeclarations: 0, unannotatedParameters: 0, unannotatedReturns: 0, utilityDependencies: 0 }
  violations.identities = []
  const record = (kind, node) => {
    const { line, character } = file.getLineAndCharacterOfPosition(node.getStart(file))
    violations.identities.push({ kind, identity: `${kind}:${nodeContext(node, file, source)}`, line: line + 1, column: character + 1 })
  }
  const visit = (node) => {
    if (node.kind === ts.SyntaxKind.AnyKeyword) { violations.any += 1; record('explicit-any', node) }
    if (ts.isAsExpression(node) && node.type.kind === ts.SyntaxKind.NeverKeyword) { violations.unsafeNever += 1; record('unsafe-never', node) }
    if (ts.isVariableDeclaration(node) && node.initializer && !node.type) { violations.unannotatedDeclarations += 1; record('unannotated-declaration', node) }
    if (ts.isParameter(node) && !node.type) { violations.unannotatedParameters += 1; record('unannotated-parameter', node) }
    if ((ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node)) && !node.type) { violations.unannotatedReturns += 1; record('unannotated-return', node) }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return violations
}

function collectTopLevelDeclarations(file) {
  return file.statements.filter((statement) => [ts.SyntaxKind.TypeAliasDeclaration, ts.SyntaxKind.InterfaceDeclaration, ts.SyntaxKind.ClassDeclaration, ts.SyntaxKind.EnumDeclaration].includes(statement.kind))
}

function typeScriptBoundaryIdentities(filename, file) {
  const identities = []
  if (collectTopLevelDeclarations(file).length > 1) identities.push({ kind: 'one-declaration', identity: `one-declaration:${collectTopLevelDeclarations(file).length}` })
  if (filename.includes('/src/models/') && !filename.endsWith('.model.ts')) identities.push({ kind: 'model-suffix', identity: 'model-suffix' })
  if (filename.includes('/src/models/') && hasRuntimeModelImport(file)) identities.push({ kind: 'type-only-model-boundary', identity: 'type-only-model-boundary' })
  return identities
}

function hasRuntimeModelImport(file) {
  return file.statements.some((statement) => ts.isImportDeclaration(statement) && !statement.importClause?.isTypeOnly)
}

function stylesheetIdentities(filename, source) {
  const identities = []
  if (/(^|\n)\s*[^@{}]+\{[^{}]*&[^{}]*\{/s.test(source) || /&\s*[.#:[\w-]+\s*\{/.test(source)) identities.push('nesting')
  if (/(^|\n)\s*@import\b|!important\b/.test(source)) identities.push('prohibited-raw-rule')
  for (const token of source.matchAll(/var\(\s*(--[\w-]+)/g)) if (!readKnownTokens().has(token[1])) identities.push(`unknown-token:${token[1]}`)
  const arbitrary = source.match(/#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?px\b/g) ?? []
  const counts = new Map()
  for (const value of arbitrary) counts.set(value, (counts.get(value) ?? 0) + 1)
  for (const [value, count] of counts) for (let duplicate = 1; duplicate < count; duplicate += 1) identities.push(`repeated-arbitrary:${value}`)
  return identities.map((identity) => `${filename}:${identity}`)
}

function readKnownTokens() {
  try { return new Set([...readFileSync(join(repositoryRoot, 'builder/src/styles/tokens.css'), 'utf8').matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1])) } catch { return new Set() }
}

function extractVueScript(source) {
  const parsed = parseVueSfc(source)
  if (parsed.errors.length) throw new Error('Changed Vue file has SFC parse errors')
  const blocks = [parsed.descriptor.script, parsed.descriptor.scriptSetup].filter(Boolean)
  let script = source.replace(/[^\r\n]/g, ' ')
  for (const block of blocks) {
    script = script.slice(0, block.loc.start.offset) + block.content + script.slice(block.loc.end.offset)
  }
  return script
}

function nodeContext(node, file, source) {
  if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node)) return functionSignature(node, file, source)
  let current = node
  while (current.parent && current.parent !== file) {
    if (ts.isFunctionDeclaration(current.parent) || ts.isMethodDeclaration(current.parent) || ts.isFunctionExpression(current.parent) || ts.isArrowFunction(current.parent)) return functionSignature(current.parent, file, source)
    if (ts.isVariableDeclaration(current.parent) || ts.isParameter(current.parent) || ts.isImportDeclaration(current.parent) || ts.isFunctionDeclaration(current.parent) || ts.isMethodDeclaration(current.parent) || ts.isExpressionStatement(current.parent)) current = current.parent
    else if (ts.isVariableDeclaration(current) || ts.isParameter(current) || ts.isImportDeclaration(current) || ts.isFunctionDeclaration(current) || ts.isMethodDeclaration(current) || ts.isExpressionStatement(current)) break
    else { current = current.parent; continue }
    if (ts.isVariableDeclaration(current) || ts.isParameter(current) || ts.isImportDeclaration(current) || ts.isFunctionDeclaration(current) || ts.isMethodDeclaration(current) || ts.isExpressionStatement(current)) break
  }
  return source.slice(current.getStart(file), current.getEnd())
}

function functionSignature(node, file, source) {
  return source.slice(node.getStart(file), node.body ? node.body.getStart(file) : node.getEnd())
}

function parseSourceFile(filename, source) {
  const parsedSource = filename.endsWith('.vue') ? extractVueScript(source) : source
  return ts.createSourceFile(filename, parsedSource, ts.ScriptTarget.Latest, true)
}

function isUtilityModule(filename) {
  return filename.includes('/src/utils/')
}

function importsVueOrComposable(file) {
  return file.statements.some((statement) => {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) return false
    const moduleName = statement.moduleSpecifier.text
    return moduleName === 'vue' || moduleName.includes('/composables/') || moduleName.startsWith('@/composables/')
  })
}

function utilityImportIdentity(file) {
  return file.statements.filter((statement) => ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)).map((statement) => statement.moduleSpecifier.text).filter((moduleName) => moduleName === 'vue' || moduleName.includes('/composables/') || moduleName.startsWith('@/composables/')).sort().join('|')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) runStandardsGuard(process.argv[2] === '--files' ? process.argv.slice(3) : undefined)
