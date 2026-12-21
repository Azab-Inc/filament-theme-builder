import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { deadlines } from './verification-policy.mjs'

const jenkinsfile = readFileSync(new URL('../Jenkinsfile', import.meta.url), 'utf8')

test('Jenkins installs locked dependencies before source checks', () => {
  const installStage = jenkinsfile.indexOf("stage('Install locked dependencies')")
  const standardsStage = jenkinsfile.indexOf("stage('Changed-code standards guard')")
  assert.ok(installStage >= 0 && installStage < standardsStage)
  assert.match(jenkinsfile.slice(installStage, standardsStage), /npm ci/)
  assert.match(jenkinsfile.slice(installStage, standardsStage), /composer --working-dir=demo install --no-interaction --prefer-dist --no-progress/)
})

test('Jenkins declares bounded, isolated, and archived browser execution', () => {
  assert.match(jenkinsfile, /disableConcurrentBuilds\(\)/)
  const stageMinutes = Number(jenkinsfile.split("stage('Compose browser verification')")[1].match(/timeout\(time: (\d+), unit: 'MINUTES'/)[1])
  const browserMinutes = Number(jenkinsfile.match(/timeout (\d+)m sh -c [^\n]*verification-checkpoint\.mjs browser/)[1])
  assert.ok(stageMinutes > 12 + 2 + browserMinutes)
  assert.match(jenkinsfile, /archiveArtifacts artifacts: 'artifacts\/\*\*,playwright-report\/\*\*,test-results\/\*\*'/)
  assert.match(jenkinsfile, /COMPOSE_PROJECT_NAME/)
  assert.match(jenkinsfile, /timeout\s+12m/)
  assert.match(jenkinsfile, /node scripts\/run-unit-tests\.mjs/)
  assert.match(jenkinsfile, /node scripts\/root-contracts\.mjs/)
  assert.match(jenkinsfile, /FTB_BASE_REF="origin\/\$\{CHANGE_TARGET:-dev\}" npm run check:trackers/)
  assert.doesNotMatch(jenkinsfile, /--testTimeout=20000|--hookTimeout=20000/)
  assert.ok(browserMinutes * 60000 > deadlines.browser + deadlines.supervisorGrace)
  assert.match(jenkinsfile, /npm run --silent inventory:check/)
  assert.doesNotMatch(jenkinsfile, /playwright test e2e\/demo-showcase\.spec\.ts e2e\/theme-foundations\.spec\.ts/)
})
