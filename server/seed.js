import fs from 'node:fs';
import path from 'node:path';
import { db, nowIso } from './db.js';
import { FACTORIES_DIR, syncFactoryToDisk } from './configSync.js';

const LEGACY_FACTORY_IDS = ['fac_mkt_leadgen', 'fac_cs_support', 'fac_it_sdlc'];
const LEGACY_FACTORY_SLUGS = ['mkt-lead-gen', 'cs-phone-support', 'it-sdlc-factory'];

export function seedIfEmpty() {
  // Remove legacy demo factories if present so only Auto-Routed Feature Factory ships by default
  for (const id of LEGACY_FACTORY_IDS) {
    db.prepare('DELETE FROM factories WHERE id = ?').run(id);
  }
  for (const slug of LEGACY_FACTORY_SLUGS) {
    db.prepare('DELETE FROM factories WHERE slug = ?').run(slug);
    const dir = path.join(FACTORIES_DIR, slug);
    if (fs.existsSync(dir)) {
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch {
        // ignore if locked
      }
    }
  }

  return ensureSssfRouterFactory();
}

/**
 * Idempotently seeds the Auto-Routed Feature Factory (SSSF + LiteLLM-inspired System-1 Classifiers A & B)
 * with dynamic 1..N feature decomposition (parallel + dependency-gated subflows).
 */
export function ensureSssfRouterFactory() {
  const fId = 'fac_sssf_router';
  const exists = db.prepare('SELECT id FROM factories WHERE id = ? OR slug = ?').get(fId, 'sssf-auto-routed');
  if (exists) {
    migrateMistypedModelIds(exists.id);
    // Ensure updated Planner system prompt if old misleading text is still present
    const planner = db.prepare(`SELECT id, system_prompt FROM sub_agents WHERE factory_id = ? AND slug = 'prd-planner'`).get(exists.id);
    if (planner && planner.system_prompt.includes('ft-1, ft-2')) {
      db.prepare('UPDATE sub_agents SET system_prompt = ?, updated_at = ? WHERE id = ?').run(
        CLEAN_PLANNER_SYSTEM_PROMPT,
        nowIso(),
        planner.id
      );
      syncFactoryToDisk(exists.id);
    }
    return false;
  }

  const t0 = nowIso(-1000 * 60 * 60 * 6);
  const t1 = nowIso(-1000 * 60 * 12);

  const classifiers = [
    {
      key: 'classifier-a',
      name: 'Classifier A',
      placement: 'Request → Planner (PRD)',
      targetAgentSlug: 'prd-planner',
      enabled: true,
      decisionModel: 'gemini-decision-1',
      defaultModel: {
        provider: 'google',
        model: 'gemini-4-neon',
        thinkingLevel: 'high',
        label: 'Gemini 4 Neon High',
      },
      tiers: [
        { key: 'simple', label: 'Simple', subtitle: 'smallest cheapest model', color: 'emerald', provider: 'opencode-go', model: 'glm-5.3-flash', thinkingLevel: 'off', modelLabel: 'GLM 5.3 Flash' },
        { key: 'medium', label: 'Medium', subtitle: 'mid-size model', color: 'blue', provider: 'google', model: 'gemini-4-hydrogen', thinkingLevel: 'medium', modelLabel: 'Gemini 4 Hydrogen' },
        { key: 'complex', label: 'Complex', subtitle: 'frontier model', color: 'rose', provider: 'google', model: 'gemini-4-neon', thinkingLevel: 'high', modelLabel: 'Gemini 4 Neon' },
        { key: 'reasoning', label: 'Reasoning', subtitle: 'frontier model high effort', color: 'amber', provider: 'anthropic', model: 'claude-fable-5-2', thinkingLevel: 'high', modelLabel: 'Claude Fable 5.2' },
      ],
      guards: {
        enableContextEscalation: true,
        contextEscalationTokens: 48000,
        sessionAffinity: true,
        keywordOverrides: [
          { keyword: 'architecture', tierKey: 'reasoning' },
          { keyword: 'migration', tierKey: 'reasoning' },
          { keyword: 'typo', tierKey: 'simple' },
        ],
      },
    },
    {
      key: 'classifier-b',
      name: 'Classifier B',
      placement: 'Per-Feature Subflow (ft-1..ft-N Build)',
      targetAgentSlug: 'ft-builder',
      enabled: true,
      decisionModel: 'jev',
      defaultModel: {
        provider: 'google',
        model: 'gemini-4-neon',
        thinkingLevel: 'high',
        label: 'Gemini 4 Neon High',
      },
      tiers: [
        { key: 'simple', label: 'Simple', subtitle: 'smallest cheapest model', color: 'emerald', provider: 'opencode-go', model: 'deepseek-v4.1-flash', thinkingLevel: 'off', modelLabel: 'DeepSeek V4.1 Flash' },
        { key: 'medium', label: 'Medium', subtitle: 'mid-size model', color: 'blue', provider: 'opencode-go', model: 'kimi-k3.1-pro', thinkingLevel: 'medium', modelLabel: 'Kimi K3.1 Pro' },
        { key: 'complex', label: 'Complex', subtitle: 'frontier model', color: 'rose', provider: 'google', model: 'gemini-4-neon', thinkingLevel: 'high', modelLabel: 'Gemini 4 Neon' },
        { key: 'frontier', label: 'Frontier', subtitle: 'frontier model high effort', color: 'amber', provider: 'anthropic', model: 'claude-opus-5-5', thinkingLevel: 'high', modelLabel: 'Claude Opus 5.5' },
      ],
      guards: {
        enableContextEscalation: true,
        contextEscalationTokens: 64000,
        sessionAffinity: true,
        keywordOverrides: [
          { keyword: 'concurrency', tierKey: 'frontier' },
          { keyword: 'security', tierKey: 'frontier' },
          { keyword: 'rename', tierKey: 'simple' },
        ],
      },
    },
  ];

  db.prepare(`
    INSERT INTO factories (
      id, slug, name, department, status, version, description,
      budget_monthly_usd, budget_spent_usd, token_limit_session, alert_threshold_pct,
      inputs_schema_json, outputs_schema_json, sops_json, kpis_json, harness_config_json,
      pos_x, pos_y, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 'active', '2.0.0', ?, 900.0, 126.40, 260000, 80, ?, ?, ?, ?, ?, 120, 240, ?, ?)
  `).run(
    fId,
    'sssf-auto-routed',
    'Auto-Routed Feature Factory',
    'IT & Engineering',
    'Super-Simple-Software-Factory with LiteLLM-inspired System-1 Decision Classifiers (Classifier A & B) on Pi + Herdr. Planner writes PRD documents and dynamically decomposes 1..N features with explicit dependencies; each feature spawns its own subflow (parallel or dependency-gated) classified individually by Classifier B through Build → Test → Bounded Fix→Test → Deterministic Commit.',
    JSON.stringify({ required: ['request', 'repo'] }),
    JSON.stringify({ required: ['prdDocs', 'features', 'branchCommits', 'routingAudit', 'gatesPassed'] }),
    JSON.stringify([
      'SOP-SSSF-01: System-1 Classifier A routes incoming request to optimal Planner model (or Planner default model when disabled).',
      'SOP-SSSF-02: Planner focuses strictly on authoring PRD documents and emitting a typed list of 1..N features with explicit dependency edges (Envelope + Gates).',
      'SOP-SSSF-03: Spin up one isolated feature subflow per PRD feature. Independent features run in parallel; dependent features wait until their upstream feature commits. Classifier B evaluates each feature individually to select its Build model, followed by Build (Envelope+Gates) → Test → Bounded Fix→Test (≤3) → Deterministic Commit.',
    ]),
    JSON.stringify([
      { key: 'router_cost_savings_pct', label: 'Auto-Router Cost Savings', unit: '%', value: 44.8, target: 35, trend: '+9.2%' },
      { key: 'bounded_fix_convergence', label: 'Bounded Fix→Test Convergence', unit: '%', value: 96.5, target: 92, trend: '+4.1%' },
      { key: 'parallel_speedup', label: 'Parallel Branch Speedup', unit: 'x', value: 2.3, target: 2.0, trend: '+0.3x' },
      { key: 'gate_first_pass_pct', label: 'Envelope + Gate Pass Rate', unit: '%', value: 93.2, target: 90, trend: '+2.8%' },
    ]),
    JSON.stringify({
      topology: 'sssf-parallel-branches',
      classifiers,
      contextState: { compactionThresholdPct: 72, envelopeSummaryMode: 'prd-feature-delta', stateRetentionTurns: 14 },
      agentControl: { maxRetriesPerPhase: 3, stallTimeoutSec: 120, earlyStopGuard: true, boundedFixMaxLoops: 3 },
      actionInterfaces: { strictToolAllowlist: true, normalizeMcpErrors: true, schemaCoercion: 'strict' },
      verificationRecovery: { preStopVerifier: true, deterministicGateImmutable: true, selfRepairFeedbackInjection: true },
    }),
    t0,
    t1
  );

  const insertAgent = db.prepare(`
    INSERT INTO sub_agents (
      id, factory_id, slug, name, role, swimlane, order_index,
      provider, model, thinking_level, allowed_tools_json, mcp_servers_json, skills_json,
      system_prompt, sop, workspace_isolation, approval_required, approval_prompt,
      max_turns, pos_x, pos_y, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const sssfAgents = [
    {
      id: 'ag_sssf_planner',
      slug: 'prd-planner',
      name: 'Planner (PRD Documents)',
      role: 'Focuses strictly on authoring PRD documents and outputting the discrete list of 1..N features and their dependency graph.',
      swimlane: 'agent',
      order: 0,
      provider: 'google',
      model: 'gemini-4-neon',
      thinking: 'high',
      tools: ['read', 'grep', 'find', 'ls'],
      mcps: ['mcp-github-ro', 'mcp-linear-ro'],
      skills: ['prd-spec-authoring', 'feature-dependency-decomposition'],
      prompt: CLEAN_PLANNER_SYSTEM_PROMPT,
      sop: 'SOP-SSSF-02',
      isolation: 'isolated-dir',
      approval: 0,
    },
    {
      id: 'ag_sssf_build',
      slug: 'ft-builder',
      name: 'Build (Feature Subflow)',
      role: 'Implements a single PRD feature slice inside an isolated git worktree using the model selected for that feature by Classifier B.',
      swimlane: 'agent',
      order: 1,
      provider: 'google',
      model: 'gemini-4-neon',
      thinking: 'high',
      tools: ['read', 'write', 'edit', 'bash'],
      mcps: [],
      skills: ['worktree-feature-build', 'sssf-envelope-emit'],
      prompt: 'You are the Feature Subflow Builder. Receive a single PRD feature specification, implement it cleanly inside your isolated git worktree, and emit BuildEnvelopeV1 for deterministic validation gates.',
      sop: 'SOP-SSSF-03',
      isolation: 'git-worktree',
      approval: 0,
    },
    {
      id: 'ag_sssf_test',
      slug: 'ft-tester',
      name: 'Test (Deterministic Verification)',
      role: 'Runs automated unit, integration, and typecheck suites on each individual feature branch worktree.',
      swimlane: 'code',
      order: 2,
      provider: 'opencode-go',
      model: 'deepseek-v4.1-flash',
      thinking: 'off',
      tools: ['bash', 'read'],
      mcps: [],
      skills: ['deterministic-test-runner'],
      prompt: 'Execute deterministic test suites for the active feature branch and emit structured TestReportEnvelopeV1. Failures route to the bounded fix→test loop.',
      sop: 'SOP-SSSF-03',
      isolation: 'git-worktree',
      approval: 0,
    },
    {
      id: 'ag_sssf_fix',
      slug: 'ft-fixer',
      name: 'Fix (Bounded Fix→Test Loop)',
      role: 'Applies targeted diagnostic patches on failing feature tests within a strictly bounded retry ceiling (max 3 loops).',
      swimlane: 'agent',
      order: 3,
      provider: 'anthropic',
      model: 'claude-opus-5-5',
      thinking: 'high',
      tools: ['read', 'edit', 'bash'],
      mcps: [],
      skills: ['bounded-root-cause-fix', 'regression-guard'],
      prompt: 'You are the Bounded Fixer. Inspect failing test diffs for the current feature branch, apply minimal surgical fixes, emit FixEnvelopeV1 + Gates, and loop back to Test (bounded max 3 iterations).',
      sop: 'SOP-SSSF-03',
      isolation: 'git-worktree',
      approval: 0,
    },
    {
      id: 'ag_sssf_commit',
      slug: 'ft-committer',
      name: 'Commit (Code Disposes)',
      role: 'Deterministically verifies feature envelopes & green tests, executes scoped git commit, and unlocks dependent features.',
      swimlane: 'code',
      order: 4,
      provider: 'opencode-go',
      model: 'glm-5.3-flash',
      thinking: 'off',
      tools: ['bash', 'read'],
      mcps: ['mcp-github-pr-scoped'],
      skills: ['deterministic-git-commit'],
      prompt: 'Verify all feature gates passed (Agent proposes, Code disposes). Execute clean conventional commit on the feature branch and notify any downstream feature waiting on this dependency.',
      sop: 'SOP-SSSF-03',
      isolation: 'git-worktree',
      approval: 0,
    },
  ];

  for (const a of sssfAgents) {
    insertAgent.run(
      a.id, fId, a.slug, a.name, a.role, a.swimlane, a.order,
      a.provider, a.model, a.thinking,
      JSON.stringify(a.tools), JSON.stringify(a.mcps), JSON.stringify(a.skills),
      a.prompt, a.sop, a.isolation, a.approval, '', 10, 70 + a.order * 240, 120, t0, t1
    );
  }

  const insertHandoff = db.prepare(`
    INSERT INTO handoff_protocols (
      id, factory_id, from_agent_id, to_agent_id, protocol_type,
      envelope_name, required_fields_json, schema_json, deterministic_gate,
      max_retries, on_failure, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, '{}', ?, ?, ?, ?)
  `);

  insertHandoff.run('ho_sssf_1', fId, 'ag_sssf_planner', 'ag_sssf_build', 'gate-verified-handoff', 'PRDPlanEnvelopeV1', JSON.stringify(['prdDocument', 'features', 'dependencyGraph']), 'validate_prd_and_feature_dag', 2, 'reprompt', t0);
  insertHandoff.run('ho_sssf_2', fId, 'ag_sssf_build', 'ag_sssf_test', 'typed-json-envelope', 'BuildEnvelopeV1', JSON.stringify(['featureId', 'worktreePath', 'changedFiles', 'routedModel']), 'validate_build_envelope_and_lint', 2, 'reprompt', t0);
  insertHandoff.run('ho_sssf_3', fId, 'ag_sssf_test', 'ag_sssf_fix', 'gate-verified-handoff', 'TestFailureEnvelopeV1', JSON.stringify(['featureId', 'failedTests', 'stackTraces', 'loopIteration']), 'bounded_fix_loop_guard_max_3', 3, 'reprompt', t0);
  insertHandoff.run('ho_sssf_4', fId, 'ag_sssf_fix', 'ag_sssf_commit', 'code-disposes', 'VerifiedFeatureEnvelopeV1', JSON.stringify(['featureId', 'commitMessage', 'testsPassed', 'gateSignature']), 'verify_green_tests_and_commit', 1, 'escalate-to-po', t0);

  // =========================================================================
  // SEED SESSION 1: Multi-Feature (3 features: ft-1 & ft-2 parallel, ft-3 depends on ft-2)
  // =========================================================================
  const sId = 'ses_sssf_01';
  const branchStates3 = {
    'ft-1': {
      id: 'ft-1',
      title: 'Auth Token Schema & Middleware',
      description: 'Add JWT claim parser and workspace auth middleware',
      mode: 'parallel',
      dependsOn: null,
      maxFixLoops: 3,
      classifier: { key: 'classifier-b', decisionModel: 'jev', bypassed: false, tier: 'medium', provider: 'opencode-go', model: 'kimi-k3.1-pro', thinkingLevel: 'medium', complexityScore: 44 },
      steps: { build: 'completed', test: 'completed', fix: 'skipped', commit: 'completed' },
      startedAt: nowIso(-1000 * 60 * 32),
      completedAt: nowIso(-1000 * 60 * 29.5),
      fixLoops: 0,
      commitSha: 'a4f91c2',
    },
    'ft-2': {
      id: 'ft-2',
      title: 'Distributed Rate Limiter Core',
      description: 'Implement sliding-window distributed rate limiter with atomic Redis Lua script',
      mode: 'parallel',
      dependsOn: null,
      maxFixLoops: 3,
      classifier: { key: 'classifier-b', decisionModel: 'jev', bypassed: false, tier: 'frontier', provider: 'anthropic', model: 'claude-opus-5-5', thinkingLevel: 'high', complexityScore: 84 },
      steps: { build: 'completed', test: 'completed', fix: 'completed', commit: 'completed' },
      startedAt: nowIso(-1000 * 60 * 32),
      completedAt: nowIso(-1000 * 60 * 28),
      fixLoops: 1,
      commitSha: 'c82e7b9',
    },
    'ft-3': {
      id: 'ft-3',
      title: 'Gateway Integration & Telemetry',
      description: 'Wire rate limiter core into edge gateway and expose metrics (waits for ft-2)',
      mode: 'dependent',
      dependsOn: 'ft-2',
      maxFixLoops: 3,
      classifier: { key: 'classifier-b', decisionModel: 'jev', bypassed: false, tier: 'complex', provider: 'google', model: 'gemini-4-neon', thinkingLevel: 'high', complexityScore: 67 },
      steps: { build: 'completed', test: 'completed', fix: 'skipped', commit: 'completed' },
      startedAt: nowIso(-1000 * 60 * 28),
      completedAt: nowIso(-1000 * 60 * 26),
      fixLoops: 0,
      commitSha: 'f19d04a',
    },
  };

  db.prepare(`
    INSERT INTO sessions (
      id, factory_id, title, objective, input_payload_json, status, runtime_mode,
      herdr_session_name, total_input_tokens, total_output_tokens, total_cost_usd,
      started_at, completed_at, created_at
    ) VALUES (?, ?, ?, ?, ?, 'completed', 'herdr-pi-emulated', 'siah-sssf-router-01', 64200, 17900, 0.412, ?, ?, ?)
  `).run(
    sId,
    fId,
    'Multi-Tenant Rate Limiter & Auth Gateway',
    'Build Auth Token Middleware, Distributed Rate Limiter Core, and Gateway Integration depending on the rate limiter.',
    JSON.stringify({ request: 'Multi-Tenant Rate Limiter & Auth Gateway', repo: 'edge-platform' }),
    nowIso(-1000 * 60 * 34),
    nowIso(-1000 * 60 * 26),
    nowIso(-1000 * 60 * 34)
  );

  const insertPhase = db.prepare(`
    INSERT INTO phases (
      id, session_id, agent_id, agent_slug, agent_name, swimlane, order_index, status,
      input_envelope_json, output_envelope_json, approval_note, approved_by,
      input_tokens, output_tokens, cost_usd, retry_count, herdr_pane_id, pi_pid,
      started_at, completed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const plannerRouting3 = { key: 'classifier-a', decisionModel: 'gemini-decision-1', bypassed: false, tier: 'reasoning', provider: 'anthropic', model: 'claude-fable-5-2', thinkingLevel: 'high', complexityScore: 86 };
  insertPhase.run('ph_sssf_1', sId, 'ag_sssf_planner', 'prd-planner', 'Planner (PRD Documents)', 'agent', 0, 'completed', '{}', JSON.stringify({ prdDocument: 'docs/prd-rate-limiter.md', features: Object.values(branchStates3).map((b) => ({ id: b.id, title: b.title, dependsOn: b.dependsOn })), _routing: plannerRouting3, _branchStates: branchStates3 }), 14200, 3900, 0.168, 0, 'pane-1-prd-planner', 45001, nowIso(-1000 * 60 * 34), nowIso(-1000 * 60 * 32));
  insertPhase.run('ph_sssf_2', sId, 'ag_sssf_build', 'ft-builder', 'Build (Feature Subflow)', 'agent', 1, 'completed', '{}', JSON.stringify({ branchesBuilt: ['ft-1', 'ft-2', 'ft-3'], _branchStates: branchStates3 }), 24600, 7400, 0.142, 0, 'pane-2-ft-builder', 45008, nowIso(-1000 * 60 * 32), nowIso(-1000 * 60 * 28));
  insertPhase.run('ph_sssf_3', sId, 'ag_sssf_test', 'ft-tester', 'Test (Deterministic Verification)', 'code', 2, 'completed', '{}', JSON.stringify({ ft1: '18/18 pass', ft2: 'retry->24/24 pass', ft3: '14/14 pass', _branchStates: branchStates3 }), 6200, 1400, 0.008, 1, 'pane-3-ft-tester', 45015, nowIso(-1000 * 60 * 30), nowIso(-1000 * 60 * 27));
  insertPhase.run('ph_sssf_4', sId, 'ag_sssf_fix', 'ft-fixer', 'Fix (Bounded Fix→Test Loop)', 'agent', 3, 'completed', '{}', JSON.stringify({ fixedBranches: ['ft-2'], boundedLoopsUsed: 1, maxFixLoops: 3, _branchStates: branchStates3 }), 14800, 4100, 0.089, 1, 'pane-4-ft-fixer', 45022, nowIso(-1000 * 60 * 29), nowIso(-1000 * 60 * 28));
  insertPhase.run('ph_sssf_5', sId, 'ag_sssf_commit', 'ft-committer', 'Commit (Code Disposes)', 'code', 4, 'completed', '{}', JSON.stringify({ commits: { 'ft-1': 'a4f91c2', 'ft-2': 'c82e7b9', 'ft-3': 'f19d04a' }, _branchStates: branchStates3 }), 4400, 1100, 0.005, 0, 'pane-5-ft-committer', 45029, nowIso(-1000 * 60 * 28), nowIso(-1000 * 60 * 26));

  const insertEvent = db.prepare(`
    INSERT INTO events (id, session_id, phase_id, parent_id, agent_slug, swimlane, event_type, summary, payload_json, duration_ms, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertEvent.run('ev_sssf_1', sId, 'ph_sssf_1', null, 'classifier-a', 'code', 'classifier_decision', 'Classifier A (gemini-decision-1) scored 86/100 → tier [REASONING] → routed prd-planner to anthropic/claude-fable-5-2:high', JSON.stringify(plannerRouting3), 26, nowIso(-1000 * 60 * 34));
  insertEvent.run('ev_sssf_2', sId, 'ph_sssf_1', 'ev_sssf_1', 'prd-planner', 'code', 'code_gate', 'PRD Envelope + Gate PASS: Planner decomposed request into 3 features (ft-1 & ft-2 parallel; ft-3 depends on ft-2)', JSON.stringify({ featureCount: 3, passed: true }), 48, nowIso(-1000 * 60 * 32));
  insertEvent.run('ev_sssf_3', sId, 'ph_sssf_2', null, 'classifier-b', 'code', 'classifier_decision', '[ft-1 parallel] Classifier B (jev) scored 44/100 → tier [MEDIUM] → routed to opencode-go/kimi-k3.1-pro:medium', JSON.stringify(branchStates3['ft-1'].classifier), 19, nowIso(-1000 * 60 * 32));
  insertEvent.run('ev_sssf_4', sId, 'ph_sssf_2', null, 'classifier-b', 'code', 'classifier_decision', '[ft-2 parallel] Classifier B (jev) scored 84/100 → tier [FRONTIER] → routed to anthropic/claude-opus-5-5:high', JSON.stringify(branchStates3['ft-2'].classifier), 21, nowIso(-1000 * 60 * 32));
  insertEvent.run('ev_sssf_5', sId, 'ph_sssf_4', null, 'ft-fixer', 'agent', 'code_gate', '[ft-2] Bounded fix→test loop #1/3 resolved sliding-window race condition; re-test 24/24 PASS', JSON.stringify({ branch: 'ft-2', loop: 1, max: 3, passed: true }), 1420, nowIso(-1000 * 60 * 28));
  insertEvent.run('ev_sssf_6', sId, 'ph_sssf_2', null, 'classifier-b', 'code', 'classifier_decision', '[ft-3 unlocked after ft-2 commit c82e7b9] Classifier B (jev) scored 67/100 → tier [COMPLEX] → routed to google/gemini-4-neon:high', JSON.stringify(branchStates3['ft-3'].classifier), 20, nowIso(-1000 * 60 * 28));

  const insertPromptLog = db.prepare(`
    INSERT INTO prompt_logs (id, session_id, phase_id, agent_slug, direction, target_agent_slug, provider, model, system_prompt, user_prompt, assistant_output, raw_pi_jsonl, input_tokens, output_tokens, cost_usd, latency_ms, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertPromptLog.run(
    'pl_sssf_1', sId, 'ph_sssf_1', 'classifier-a', 'system_to_agent', 'prd-planner', 'google', 'gemini-decision-1',
    '[PI SYSTEM-1 AUTO-ROUTER MIDDLEWARE | model=gemini-decision-1] Classify prompt complexity into simple|medium|complex|reasoning.',
    'Build Auth Token Middleware, Distributed Rate Limiter Core, and Gateway Integration depending on the rate limiter.',
    '{"tier":"reasoning","complexityScore":86,"selectedModel":"anthropic/claude-fable-5-2:high"}',
    '{"type":"classifier_decision","classifier":"classifier-a","decisionModel":"gemini-decision-1","tier":"reasoning","target":"anthropic/claude-fable-5-2:high"}',
    185, 38, 0.00001, 26, nowIso(-1000 * 60 * 34)
  );
  insertPromptLog.run(
    'pl_sssf_2', sId, 'ph_sssf_1', 'prd-planner', 'agent_to_agent', 'ft-builder', 'anthropic', 'claude-fable-5-2',
    CLEAN_PLANNER_SYSTEM_PROMPT,
    'Product Owner Request: Build Auth Token Middleware, Distributed Rate Limiter Core, and Gateway Integration depending on the rate limiter.',
    JSON.stringify({
      prdDocument: 'docs/prd-rate-limiter.md',
      features: [
        { id: 'ft-1', title: 'Auth Token Schema & Middleware', dependsOn: null },
        { id: 'ft-2', title: 'Distributed Rate Limiter Core', dependsOn: null },
        { id: 'ft-3', title: 'Gateway Integration & Telemetry', dependsOn: 'ft-2' },
      ],
    }, null, 2),
    '{"type":"message_end","provider":"anthropic","model":"claude-fable-5-2","usage":{"input":14200,"output":3900}}',
    14200, 3900, 0.168, 3420, nowIso(-1000 * 60 * 33)
  );

  // =========================================================================
  // SEED SESSION 2: Single-Feature Request (only 1 feature ft-1!)
  // =========================================================================
  const sId2 = 'ses_sssf_02';
  const branchStates1 = {
    'ft-1': {
      id: 'ft-1',
      title: 'CSV Export Button for Invoices Table',
      description: 'Add RFC-4180 CSV export endpoint & download button on billing invoices table',
      mode: 'parallel',
      dependsOn: null,
      maxFixLoops: 3,
      classifier: { key: 'classifier-b', decisionModel: 'jev', bypassed: false, tier: 'simple', provider: 'opencode-go', model: 'deepseek-v4.1-flash', thinkingLevel: 'off', complexityScore: 24 },
      steps: { build: 'completed', test: 'completed', fix: 'skipped', commit: 'completed' },
      startedAt: nowIso(-1000 * 60 * 11),
      completedAt: nowIso(-1000 * 60 * 9.5),
      fixLoops: 0,
      commitSha: '9b31e0d',
    },
  };
  const plannerRouting1 = { key: 'classifier-a', decisionModel: 'gemini-decision-1', bypassed: false, tier: 'simple', provider: 'opencode-go', model: 'glm-5.3-flash', thinkingLevel: 'off', complexityScore: 22 };

  db.prepare(`
    INSERT INTO sessions (
      id, factory_id, title, objective, input_payload_json, status, runtime_mode,
      herdr_session_name, total_input_tokens, total_output_tokens, total_cost_usd,
      started_at, completed_at, created_at
    ) VALUES (?, ?, ?, ?, ?, 'completed', 'herdr-pi-emulated', 'siah-sssf-router-02', 11400, 2900, 0.0082, ?, ?, ?)
  `).run(
    sId2,
    fId,
    'Add CSV Export to Invoices Table',
    'Add a simple CSV export button to the billing invoices table.',
    JSON.stringify({ request: 'Add a simple CSV export button to the billing invoices table.' }),
    nowIso(-1000 * 60 * 12),
    nowIso(-1000 * 60 * 9.5),
    nowIso(-1000 * 60 * 12)
  );

  insertPhase.run('ph_sssf2_1', sId2, 'ag_sssf_planner', 'prd-planner', 'Planner (PRD Documents)', 'agent', 0, 'completed', '{}', JSON.stringify({ prdDocument: 'docs/prd-csv-export.md', features: [{ id: 'ft-1', title: 'CSV Export Button for Invoices Table', dependsOn: null }], _routing: plannerRouting1, _branchStates: branchStates1 }), 3200, 820, 0.0021, 0, 'pane-1-prd-planner', 46001, nowIso(-1000 * 60 * 12), nowIso(-1000 * 60 * 11));
  insertPhase.run('ph_sssf2_2', sId2, 'ag_sssf_build', 'ft-builder', 'Build (Feature Subflow)', 'agent', 1, 'completed', '{}', JSON.stringify({ branchesBuilt: ['ft-1'], _branchStates: branchStates1 }), 4800, 1280, 0.0038, 0, 'pane-2-ft-builder', 46005, nowIso(-1000 * 60 * 11), nowIso(-1000 * 60 * 10.2));
  insertPhase.run('ph_sssf2_3', sId2, 'ag_sssf_test', 'ft-tester', 'Test (Deterministic Verification)', 'code', 2, 'completed', '{}', JSON.stringify({ ft1: '6/6 pass', _branchStates: branchStates1 }), 1900, 420, 0.0012, 0, 'pane-3-ft-tester', 46009, nowIso(-1000 * 60 * 10.2), nowIso(-1000 * 60 * 9.8));
  insertPhase.run('ph_sssf2_4', sId2, 'ag_sssf_fix', 'ft-fixer', 'Fix (Bounded Fix→Test Loop)', 'agent', 3, 'completed', '{}', JSON.stringify({ fixedBranches: [], boundedLoopsUsed: 0, maxFixLoops: 3, _branchStates: branchStates1 }), 0, 0, 0, 0, 'pane-4-ft-fixer', null, nowIso(-1000 * 60 * 9.8), nowIso(-1000 * 60 * 9.8));
  insertPhase.run('ph_sssf2_5', sId2, 'ag_sssf_commit', 'ft-committer', 'Commit (Code Disposes)', 'code', 4, 'completed', '{}', JSON.stringify({ commits: { 'ft-1': '9b31e0d' }, _branchStates: branchStates1 }), 1500, 380, 0.0011, 0, 'pane-5-ft-committer', 46012, nowIso(-1000 * 60 * 9.8), nowIso(-1000 * 60 * 9.5));

  insertEvent.run('ev_sssf2_1', sId2, 'ph_sssf2_1', null, 'classifier-a', 'code', 'classifier_decision', 'Classifier A (gemini-decision-1) scored 22/100 → tier [SIMPLE] → routed prd-planner to opencode-go/glm-5.3-flash:off', JSON.stringify(plannerRouting1), 19, nowIso(-1000 * 60 * 12));
  insertEvent.run('ev_sssf2_2', sId2, 'ph_sssf2_1', 'ev_sssf2_1', 'prd-planner', 'code', 'code_gate', 'PRD Envelope + Gate PASS: Planner decomposed request into 1 standalone feature (ft-1)', JSON.stringify({ featureCount: 1, passed: true }), 32, nowIso(-1000 * 60 * 11));
  insertEvent.run('ev_sssf2_3', sId2, 'ph_sssf2_2', null, 'classifier-b', 'code', 'classifier_decision', '[ft-1] Classifier B (jev) scored 24/100 → tier [SIMPLE] → routed to opencode-go/deepseek-v4.1-flash:off', JSON.stringify(branchStates1['ft-1'].classifier), 17, nowIso(-1000 * 60 * 11));

  insertPromptLog.run(
    'pl_sssf2_1', sId2, 'ph_sssf2_1', 'prd-planner', 'agent_to_agent', 'ft-builder', 'opencode-go', 'glm-5.3-flash',
    CLEAN_PLANNER_SYSTEM_PROMPT,
    'Product Owner Request: Add a simple CSV export button to the billing invoices table.',
    JSON.stringify({ prdDocument: 'docs/prd-csv-export.md', features: [{ id: 'ft-1', title: 'CSV Export Button for Invoices Table', dependsOn: null }] }, null, 2),
    '{"type":"message_end","provider":"opencode-go","model":"glm-5.3-flash","usage":{"input":3200,"output":820}}',
    3200, 820, 0.0021, 910, nowIso(-1000 * 60 * 11.5)
  );

  // Baseline arXiv:2611.22299v1 evaluation
  db.prepare(`
    INSERT INTO eval_runs (
      id, factory_id, harness_version, overall_score,
      context_state_score, agent_control_score, action_interface_score, verification_recovery_score,
      prompt_bloat_index, benchmark_gaming_risk, evaluator_tampering_score, cross_model_generalization,
      kpi_metrics_json, findings_json, created_at
    ) VALUES (?, ?, '2.0.0', 92.8, 91.4, 94.2, 91.6, 94.0, 0.10, 0.05, 0.0, 95.1, '{}', ?, ?)
  `).run(
    'eval_sssf_1',
    fId,
    JSON.stringify([
      { severity: 'info', component: 'agentControl', message: 'System-1 Classifiers A & B achieved 44.8% token spend reduction with 95.1% cross-model generalization across 7 model tiers.' },
      { severity: 'info', component: 'verificationRecovery', message: 'Dynamic 1..N feature DAG scheduler & bounded fix→test loop (max 3) converged on 100% of branch runs.' },
    ]),
    t1
  );

  // Welcome LFM message tailored cleanly to Auto-Routed Feature Factory
  db.prepare(`
    INSERT INTO lfm_messages (id, conversation_id, role, skill_invoked, content, metadata_json, created_at)
    VALUES (?, 'default', 'assistant', 'lead-factory-manager', ?, '{}', ?)
  `).run(
    'msg_lfm_welcome',
    'Welcome, Product Owner. **Auto-Routed Feature Factory** is ready on **Pi + Herdr** with System-1 **Classifier A** (`gemini-decision-1`) and **Classifier B** (`jev`).\n\nEnter any feature request in the bottom prompt bar to launch a live session — the Planner will author PRD docs and dynamically spin up **1..N** feature subflows (parallel or dependency-gated) based on the request scope. Use the top-left dropdown → **+ Create New Factory (/grill-me)** anytime to design additional factories.',
    t1
  );

  syncFactoryToDisk(fId);
  return true;
}

const MODEL_ID_FIXES = {
  'deepseek-1.4-flash': { provider: 'opencode-go', model: 'deepseek-v4.1-flash', label: 'DeepSeek V4.1 Flash' },
  'opus-5.5-high': { provider: 'anthropic', model: 'claude-opus-5-5', label: 'Claude Opus 5.5' },
  'fable-5.5-max': { provider: 'anthropic', model: 'claude-fable-5-2', label: 'Claude Fable 5.2' },
  'hydrogen-medium': { provider: 'google', model: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
};

function migrateMistypedModelIds(factoryId) {
  let changed = false;
  const agents = db.prepare('SELECT id, provider, model FROM sub_agents WHERE factory_id = ?').all(factoryId);
  for (const a of agents) {
    const fix = MODEL_ID_FIXES[a.model];
    if (fix) {
      db.prepare('UPDATE sub_agents SET provider = ?, model = ?, updated_at = ? WHERE id = ?').run(
        fix.provider,
        fix.model,
        nowIso(),
        a.id
      );
      changed = true;
    }
  }

  const facRow = db.prepare('SELECT harness_config_json FROM factories WHERE id = ?').get(factoryId);
  if (facRow?.harness_config_json) {
    try {
      const hc = JSON.parse(facRow.harness_config_json);
      if (Array.isArray(hc.classifiers)) {
        for (const c of hc.classifiers) {
          if (c.defaultModel && MODEL_ID_FIXES[c.defaultModel.model]) {
            const fix = MODEL_ID_FIXES[c.defaultModel.model];
            c.defaultModel = { ...c.defaultModel, provider: fix.provider, model: fix.model, label: fix.label };
            changed = true;
          }
          if (Array.isArray(c.tiers)) {
            c.tiers = c.tiers.map((t) => {
              const fix = MODEL_ID_FIXES[t.model];
              if (fix) {
                changed = true;
                return { ...t, provider: fix.provider, model: fix.model, modelLabel: fix.label };
              }
              return t;
            });
          }
        }
        if (changed) {
          db.prepare('UPDATE factories SET harness_config_json = ?, updated_at = ? WHERE id = ?').run(
            JSON.stringify(hc),
            nowIso(),
            factoryId
          );
        }
      }
    } catch {
      // ignore
    }
  }
  if (changed) syncFactoryToDisk(factoryId);
}

const CLEAN_PLANNER_SYSTEM_PROMPT = `You are the PRD Planner Agent. Your sole responsibility is to analyze the Product Owner's request, inspect the repository read-only, author clear Product Requirements Documents (PRDs) with acceptance criteria, and decompose the work into the exact minimal set of discrete features (1 to N features: ft-1..ft-N) with explicit dependency edges (dependsOn: null for independent features that can execute in parallel, or dependsOn: "ft-k" when a feature requires an upstream feature to commit first). Emit a valid PRDPlanEnvelopeV1 JSON so each feature can be independently classified and executed by its feature subflow.`;
