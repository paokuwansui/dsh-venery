/** Reusable boundary schemas. */

import { arr, int, num, obj, oneOf, str, stringArray, bool, openObject } from '../validation/v.js'

export const AgentSpecSchema = obj({
  name: str({ max: 80 }).default(''),
  prompt: str({ max: 4000 }).default(''),
  skills: arr(str({ max: 80 }), { max: 40 }).default([]),
  mcp: arr(str({ max: 80 }), { max: 20 }).default([]),
  tier: str({ max: 80 }).default(''),
})

export const TaskBudgetSchema = obj({
  maxSteps: int({ min: 1, max: 1000 }).default(100),
  maxMinutes: int({ min: 1, max: 2880 }).default(240),
  maxCommands: int({ min: 1, max: 2000 }).default(500),
  maxTokens: int({ min: 1000, max: 5_000_000 }).default(500_000),
})

export const TaskEvidenceSchema = obj({
  commandIds: stringArray().default([]),
  sourceTaskIds: stringArray().default([]),
  nodeIds: stringArray().default([]),
  vulnIds: stringArray().default([]),
  paths: stringArray().default([]),
})

export const TaskCreateSchema = obj({
  missionId: str({ min: 1 }).optional(),
  title: str({ min: 1, max: 160 }),
  goal: str({ min: 1, max: 4000 }),
  acceptance: str({ min: 1, max: 4000 }),
  role: str({ min: 1, max: 40 }),
  dependsOn: stringArray().default([]),
  assetIds: stringArray().default([]),
  explorationEdgeId: str({ max: 120 }).default(''),
  agent: AgentSpecSchema.default({ name: '', prompt: '', skills: [], mcp: [], tier: '' }),
  priority: int({ min: 0, max: 100 }).default(50),
  budget: TaskBudgetSchema.default({ maxSteps: 100, maxMinutes: 240, maxCommands: 500, maxTokens: 500_000 }),
})

export const SeveritySchema = oneOf(['critical', 'high', 'medium', 'low', 'info'] as const)

export const FindingStatusSchema = oneOf(['open', 'verified', 'false-positive', 'fixed'] as const)

export const TaskStatusSchema = oneOf([
  'proposed', 'approved', 'ready', 'running', 'review', 'passed', 'failed', 'blocked', 'canceled',
] as const)

export const BoardKindSchema = oneOf([
  'plan', 'decision', 'finding', 'fact', 'technique', 'blocker', 'handoff', 'question', 'answer', 'meeting', 'note',
] as const)

export const TraceKindSchema = oneOf(['decision', 'execution', 'discovery', 'qa', 'exception', 'system'] as const)

export const BoardRefsSchema = obj({
  nodeIds: stringArray().default([]),
  vulnIds: stringArray().default([]),
  commandIds: stringArray().default([]),
  taskIds: stringArray().default([]),
  traceIds: stringArray().default([]),
})

export const AutomationRuleSchema = obj({
  id: str({ min: 1, max: 80 }).default(''),
  enabled: bool().default(true),
  eventType: oneOf(['node.created', 'node.updated', 'vuln.created', 'command.finished', 'interval.tick'] as const),
  filters: obj({
    kind: str({ max: 80 }).default(''),
    valuePattern: str({ max: 300 }).default(''),
    tag: str({ max: 80 }).default(''),
    status: str({ max: 80 }).default(''),
    minSeverity: str({ max: 20 }).default(''),
  }).default({ kind: '', valuePattern: '', tag: '', status: '', minSeverity: '' }),
  role: str({ min: 1, max: 40 }).default('web'),
  taskTemplate: obj({
    titleTemplate: str({ min: 1, max: 200 }),
    goalTemplate: str({ min: 1, max: 2000 }),
    acceptanceTemplate: str({ min: 1, max: 2000 }),
  }),
  agentSpec: AgentSpecSchema.optional(),
  modelTier: str({ max: 40 }).default(''),
  skills: stringArray({ max: 40 }).default([]),
  mcp: stringArray({ max: 20 }).default([]),
  cooldownMs: int({ min: 0, max: 86_400_000 }).default(45_000),
  intervalMs: int({ min: 1_000, max: 86_400_000 }).default(60_000),
  dedupeKey: str({ max: 200 }).default(''),
  requiresApproval: bool().default(true),
  maxAutomationDepth: int({ min: 0, max: 10 }).default(2),
  riskLevel: int({ min: 0, max: 5 }).default(2),
})

const CustomModelInputSchema = obj({
  id: str({ max: 80 }).default(''),
  name: str({ min: 1, max: 80 }),
  baseURL: str({ min: 1, max: 500 }),
  protocol: str({ max: 40 }).default('openai-completions'),
  model: str({ min: 1, max: 160 }),
  reasoning: str({ max: 20 }).default('medium'),
  apiKey: str({ max: 500 }).optional(),
  provider: str({ max: 100 }).default(''),
  keyRef: str({ max: 100 }).default(''),
})

export const SettingsPatchSchema = obj({
  modelTiers: openObject().optional(),
  roleTiers: openObject().optional(),
  customModels: arr(CustomModelInputSchema, { max: 100 }).optional(),
  replaceModelRoutes: bool().optional(),
  rolePrompts: openObject().optional(),
  commonPrompt: str({ max: 8000 }).optional(),
  prompts: openObject().optional(),
  replacePrompts: bool().optional(),
  capability: openObject().optional(),
  wechat: openObject().optional(),
  mcpDefinition: openObject().optional(),
  board: obj({ limit: int({ min: 50, max: 1000 }) }).optional(),
  appearance: openObject().optional(),
  operator: openObject().optional(),
  agents: openObject().optional(),
  security: openObject().optional(),
  exploration: openObject().optional(),
  environment: openObject().optional(),
  memory: openObject().optional(),
  report: openObject().optional(),
  agentDefaults: openObject().optional(),
  expectedRevision: int({ min: 0 }).optional(),
})

export const MemoryAddSchema = obj({
  title: str({ min: 1, max: 200 }),
  content: str({ min: 1, max: 8000 }),
  tags: stringArray({ max: 30 }).default([]),
  scope: str({ max: 200 }).default('project'),
  source: str({ min: 1, max: 500 }),
  confidence: num({ min: 0, max: 1 }).default(0.6),
  expiresAt: int({ min: 0 }).optional(),
})

export const MemorySearchSchema = obj({
  missionId: str({ min: 1 }).optional(),
  q: str({ max: 500 }).default(''),
  role: str({ max: 40 }).default(''),
  taskId: str({ min: 1 }).optional(),
  assetIds: stringArray().default([]),
  limit: int({ min: 1, max: 50 }).default(8),
})

export const PaginationSchema = obj({
  limit: int({ min: 1, max: 500 }).default(200),
  cursor: str({ max: 100 }).default(''),
})

export const EmptySchema = obj({})
