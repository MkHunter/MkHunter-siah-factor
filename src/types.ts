export type WorkspaceView = 'graph' | 'kanban' | 'gantt' | 'kpi';
export type ConfigSection = null | 'routers' | 'agents' | 'process' | 'settings' | 'herdr' | 'ecosystem';
export type RightPanelMode = 'trace' | 'grill' | 'agent-config';

export interface DecisionModelSpec {
  id: string;
  label: string;
  provider: string;
  latencyMs: number;
  costPer1M: number;
  description: string;
}

export interface ClassifierTier {
  key: string;
  label: string;
  subtitle?: string;
  color: 'emerald' | 'blue' | 'rose' | 'amber';
  provider: string;
  model: string;
  thinkingLevel: string;
  modelLabel?: string;
}

export interface DecisionClassifierConfig {
  key: string;
  name: string;
  placement?: string;
  targetAgentSlug?: string;
  enabled: boolean;
  decisionModel: string;
  defaultModel: {
    provider: string;
    model: string;
    thinkingLevel: string;
    label?: string;
  };
  tiers: ClassifierTier[];
  guards?: {
    enableContextEscalation?: boolean;
    contextEscalationTokens?: number;
    sessionAffinity?: boolean;
    keywordOverrides?: Array<{ keyword: string; tierKey: string }>;
  };
}

export interface ModelSpec {
  provider: string;
  model: string;
  label: string;
  inputPer1M: number;
  outputPer1M: number;
  tier: string;
}

export interface LfmSkill {
  name: string;
  path: string;
  description: string;
  content: string;
}

export interface FactoryKpi {
  key: string;
  label: string;
  unit: string;
  value?: number;
  target: number;
  trend?: string;
}

export interface SubAgent {
  id: string;
  factoryId: string;
  slug: string;
  name: string;
  role: string;
  swimlane: 'agent' | 'code' | 'engineer';
  orderIndex: number;
  provider: string;
  model: string;
  thinkingLevel: string;
  allowedTools: string[];
  mcpServers: string[];
  skills: string[];
  systemPrompt: string;
  sop: string;
  workspaceIsolation: string;
  approvalRequired: boolean;
  approvalPrompt: string;
  maxTurns: number;
  posX: number;
  posY: number;
}

export interface HandoffProtocol {
  id: string;
  factoryId: string;
  fromAgentId: string;
  toAgentId: string;
  protocolType: string;
  envelopeName: string;
  requiredFields: string[];
  schema: Record<string, unknown>;
  deterministicGate: string;
  maxRetries: number;
  onFailure: string;
}

export interface Factory {
  id: string;
  slug: string;
  name: string;
  department: string;
  status: string;
  version: string;
  description: string;
  budgetMonthlyUsd: number;
  budgetSpentUsd: number;
  tokenLimitSession: number;
  alertThresholdPct: number;
  inputsSchema: Record<string, unknown>;
  outputsSchema: Record<string, unknown>;
  sops: string[];
  kpis: FactoryKpi[];
  harnessConfig: Record<string, any>;
  posX: number;
  posY: number;
  subAgents: SubAgent[];
  handoffs: HandoffProtocol[];
  stats?: {
    activeSessions: number;
    pendingApprovals: number;
    totalSessions: number;
    siahScore: number | null;
  };
}

export interface FactoryLink {
  id: string;
  sourceFactoryId: string;
  targetFactoryId: string;
  sourceName: string;
  sourceSlug: string;
  targetName: string;
  targetSlug: string;
  protocolName: string;
  envelopeSchema: Record<string, unknown>;
  triggerCondition: string;
  description: string;
  active: boolean;
}

export interface PhaseSummary {
  id: string;
  agentId: string;
  agentSlug: string;
  agentName: string;
  swimlane: 'agent' | 'code' | 'engineer';
  orderIndex: number;
  status: string;
  costUsd: number;
  tokens: number;
  herdrPaneId: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface FeatureBranchState {
  id: string;
  title: string;
  description?: string;
  mode: 'parallel' | 'dependent';
  dependsOn: string | null;
  maxFixLoops?: number;
  classifier: {
    key: string;
    decisionModel: string | null;
    bypassed: boolean;
    tier: string;
    provider: string;
    model: string;
    thinkingLevel: string;
    complexityScore: number | null;
  } | null;
  steps: {
    build: string;
    test: string;
    fix: string;
    commit: string;
  };
  startedAt?: string | null;
  completedAt?: string | null;
  fixLoops: number;
  commitSha: string | null;
}

export interface SessionSummary {
  id: string;
  factoryId: string;
  factoryName: string;
  factorySlug: string;
  department: string;
  title: string;
  objective: string;
  status: string;
  runtimeMode: string;
  herdrSessionName: string;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCostUsd: number;
  phasesTotal: number;
  phasesDone: number;
  awaitingApproval: boolean;
  currentStageIndex: number;
  currentPhaseId: string | null;
  currentStageSlug: string;
  currentStageName: string;
  featureCount?: number;
  branchStates?: Record<string, FeatureBranchState> | null;
  phasesSummary: PhaseSummary[];
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface SessionPhase {
  id: string;
  sessionId: string;
  agentId: string;
  agentSlug: string;
  agentName: string;
  swimlane: 'agent' | 'code' | 'engineer';
  orderIndex: number;
  status: 'queued' | 'running' | 'awaiting_approval' | 'gate_verifying' | 'completed' | 'failed' | 'rejected';
  inputEnvelope: Record<string, any>;
  outputEnvelope: Record<string, any>;
  approvalNote: string;
  approvedBy: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  retryCount: number;
  herdrPaneId: string;
  piPid: number | null;
  startedAt: string | null;
  completedAt: string | null;
}

export interface TraceEvent {
  id: string;
  sessionId: string;
  sessionTitle?: string;
  factoryName?: string;
  phaseId: string | null;
  parentId: string | null;
  agentSlug: string;
  swimlane: string;
  eventType: string;
  summary: string;
  payload: Record<string, any>;
  durationMs: number;
  createdAt: string;
}

export interface PromptLog {
  id: string;
  sessionId: string;
  sessionTitle?: string;
  factoryName?: string;
  department?: string;
  phaseId: string | null;
  agentSlug: string;
  direction: string;
  targetAgentSlug: string;
  provider: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  assistantOutput: string;
  rawPiJsonl: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
  createdAt: string;
}

export interface SessionDetail extends SessionSummary {
  inputPayload: Record<string, any>;
  phases: SessionPhase[];
  events: TraceEvent[];
  envelopes: Array<{
    id: string;
    phaseId: string;
    fromAgentSlug: string;
    toAgentSlug: string;
    envelopeName: string;
    payload: Record<string, any>;
    valid: boolean;
    createdAt: string;
  }>;
  gateResults: Array<{
    id: string;
    phaseId: string;
    gateName: string;
    passed: boolean;
    checks: Array<{ check: string; ok: boolean }>;
    errorMessage: string;
    durationMs: number;
    createdAt: string;
  }>;
  promptLogs: PromptLog[];
  handoffs: HandoffProtocol[];
  subAgents: SubAgent[];
}

export interface LfmMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  skillInvoked: string;
  content: string;
  metadata: Record<string, any>;
  createdAt: string;
}

export interface GrillState {
  id: string;
  stage: number;
  status: string;
  collected: Record<string, any>;
}

export interface HerdrPane {
  id: string;
  sessionId: string;
  sessionTitle: string;
  sessionStatus: string;
  factoryName: string;
  factorySlug: string;
  department: string;
  phaseId: string;
  agentSlug: string;
  herdrSession: string;
  herdrPaneId: string;
  piCommand: string;
  provider: string;
  model: string;
  isolatedTools: string[];
  isolatedMcps: string[];
  status: string;
  pid: number | null;
  startedAt: string;
  updatedAt: string;
  herdrCommands: {
    attachSession: string;
    splitPane: string;
    startAgent: string;
    listAgents: string;
  };
}
