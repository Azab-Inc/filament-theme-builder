import { reserveAcceptanceAttempt } from './repair-budget.mjs'
const reservedDispatches = new Set()
export const actualAiSpecRegistry = Object.freeze({
  'e2e/ftb-055-actual-build-agent.spec.ts': 'ftb-055-build-existing-theme',
  'e2e/ftb-071-component-variants-actual-ai.spec.ts': 'ftb-071-component-variants',
  'e2e/ftb-072-chart-appearance-actual-ai.spec.ts': 'ftb-072-chart-appearance',
  'e2e/ftb-025-theme-export-actual-ai.spec.ts': 'ftb-025-theme-export',
  'e2e/ftb-026-export-handoff-actual-ai.spec.ts': 'ftb-026-export-handoff',
  'e2e/ftb-055-actual-ai.spec.ts': 'ftb-055-cyberpunk-neon',
  'e2e/ftb-055-topbar-actual-ai.spec.ts': 'ftb-055-topbar-visibility',
  'e2e/ftb-056-text-actual-ai.spec.ts': 'ftb-056-text-color',
  'e2e/ftb-031-contrast-guidance-actual-ai.spec.ts': 'ftb-031-contrast-guidance',
  'e2e/ftb-032-coverage-manifest-actual-ai.spec.ts': 'ftb-032-coverage-manifest',
})
const knownScenarioIds = new Set(Object.values(actualAiSpecRegistry))
const historicalGoalAliases = {
  'ftb-055-cyberpunk-neon': ['Create a new theme named Cyberpunk Neon exactly through the native Filament Theme Builder tools, using cyan #22d3ee and dark page #050510; the user reviews the browser proposal and the test handles approval, then prove it persisted and rendered.'],
  'ftb-055-build-existing-theme': ['Use the native Filament Theme Builder MCP tools to create one theme with cyan, dark page, radius, and border-width values; the user reviews each browser proposal before confirmation, then verify persistence and rendering.', 'Edit the existing active theme with a precise dark color change while respecting a locked light value; the user reviews each browser proposal before confirmation, then verify persistence and rendering.'],
}

export function reserveTaskAttempt({ statePath, goal = process.env.FTB_ACTUAL_AI_GOAL, scenarioId = process.env.FTB_ACTUAL_AI_SCENARIO_ID, failure = 'dispatch', decision = '', criterion = process.env.FTB_ACTUAL_AI_CRITERION ?? '', preflight = process.env.FTB_ACTUAL_AI_PREFLIGHT ?? '', priorFailure = process.env.FTB_ACTUAL_AI_PRIOR_FAILURE ?? '', authorizationId = process.env.FTB_ACTUAL_AI_AUTHORIZATION_ID ?? '', addedAllowance = Number(process.env.FTB_ACTUAL_AI_ADDED_ALLOWANCE ?? 0), legacyScopes = [] }) {
  if (!goal || typeof goal !== 'string') throw new Error('actual_ai_task_goal_missing')
  if (!scenarioId || typeof scenarioId !== 'string') throw new Error('actual_ai_task_scenario_missing')
  if (!knownScenarioIds.has(scenarioId)) throw new Error('actual_ai_task_scenario_unknown')
  const aliases = [...(historicalGoalAliases[scenarioId] ?? []), ...legacyScopes, goal]
  const result = reserveAcceptanceAttempt({ statePath, scenarioId, initialAllowance: ['ftb-072-chart-appearance', 'ftb-025-theme-export', 'ftb-026-export-handoff'].includes(scenarioId) ? 1 : undefined, legacyScopes: [...new Set(aliases)], authorizationId, addedAllowance, allowance: decision, criterion, preflight, priorFailure: priorFailure || failure })
  if (result.reason === 'repair_budget_corrupt') throw new Error('actual_ai_task_guard_corrupt')
  return { ...result, reason: result.reason.startsWith('acceptance_') || result.reason === 'explicit_allowance' ? `task_${result.reason}` : result.reason, goal, scenarioId }
}

export function createActualAiGuard({ statePath = process.env.FTB_ACTUAL_AI_GUARD_PATH ?? '.git/ftb-actual-ai-task-budget.json' } = {}) {
  return async () => ({
    'tool.execute.before': async ({ tool, sessionID, callID }, output) => {
      if (tool !== 'task') return
       const subagent = String(output.args?.subagent_type ?? output.args?.subagent ?? '')
       if (subagent !== 'luna56' || !process.env.FTB_ACTUAL_AI_GOAL) return
      const dispatchKey = callID ? `${sessionID}:${callID}` : undefined
      if (dispatchKey && reservedDispatches.has(dispatchKey)) return
      const decision = process.env.FTB_ACTUAL_AI_GUARD_DECISION ?? ''
       const result = reserveTaskAttempt({ statePath, goal: process.env.FTB_ACTUAL_AI_GOAL, decision })
      if (!result.allowed) throw new Error(`actual_ai_task_guard:${result.reason}`)
      if (dispatchKey) reservedDispatches.add(dispatchKey)
    },
  })
}

export default createActualAiGuard
