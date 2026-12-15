import { execFileSync } from 'node:child_process'

const e2eSpecPattern = /^e2e\/[^/]+\.spec\.ts$/
const paidActualAiSpecPattern = /actual-(?:ai|build-agent)\.spec\.ts$/

export function isE2eSpec(path) {
  return e2eSpecPattern.test(path) && !paidActualAiSpecPattern.test(path)
}

export function changedE2eSpecFiles({ baseRef = process.env.FTB_BASE_REF, cwd = process.cwd(), git = gitNames } = {}) {
  const paths = [
    ...(baseRef ? git(['diff', '--name-only', '--diff-filter=ACMR', `${baseRef}...HEAD`], cwd) : []),
    ...git(['diff', '--name-only', '--diff-filter=ACMR'], cwd),
    ...git(['diff', '--cached', '--name-only', '--diff-filter=ACMR'], cwd),
    ...git(['ls-files', '--others', '--exclude-standard'], cwd),
  ]
  return [...new Set(paths.filter(isE2eSpec))].sort()
}

function gitNames(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).split('\n').filter(Boolean)
}
