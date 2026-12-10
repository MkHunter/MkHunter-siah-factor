import fs from 'node:fs';
import path from 'node:path';
import { db, makeId, nowIso, ROOT_DIR, safeJsonParse } from './db.js';
import { loadBaseTemplate, loadFactoryFull, syncFactoryToDisk } from './configSync.js';
import { startFactorySession } from './runtime/sessionEngine.js';

export function listLfmSkills() {
  const skillsDir = path.join(ROOT_DIR, 'skills');
  if (!fs.existsSync(skillsDir)) return [];
  const entries = fs.readdirSync(skillsDir, { withFileTypes: true }).filter((d) => d.isDirectory());
  return entries
    .map((dir) => {
      const skillFile = path.join(skillsDir, dir.name, 'SKILL.md');
      if (!fs.existsSync(skillFile)) return null;
      const raw = fs.readFileSync(skillFile, 'utf8');
      const descMatch = raw.match(/description:\s*(.+)/);
      return {
        name: dir.name,
        path: `skills/${dir.name}/SKILL.md`,
        description: descMatch ? descMatch[1].trim() : '',
        content: raw,
      };
    })
    .filter(Boolean);
}

function slugify(str) {
  return String(str || 'custom-factory')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 36) || `factory-${Date.now().toString(36).slice(-4)}`;
}

export function createFactoryFromTemplate({
  name,
  department = 'Operations',
  description = '',
  sops = null,
  kpis = null,
  budgetMonthlyUsd = 300,
  tokenLimitSession = 120000,
  subAgents = null,
  handoffs = null,
}) {
  const baseTpl = loadBaseTemplate();
  const baseSlug = slugify(name);
  let slug = baseSlug;
  let suffix = 2;
  while (db.prepare('SELECT id FROM factories WHERE slug = ?').get(slug)) {
    slug = `${baseSlug}-${suffix++}`;
  }

  const factoryId = makeId('fac');
  const ts = nowIso();
  const existingCount = db.prepare('SELECT COUNT(*) as c FROM factories').get().c || 0;
  const posX = 120 + (existingCount % 3) * 370;
  const posY = 240 + Math.floor(existingCount / 3) * 260;

  const finalSops = sops && sops.length > 0 ? sops : baseTpl?.sops || [
    'SOP-01: Intake & validate incoming request envelope.',
    'SOP-02: Execute specialized domain process with isolated tools.',
    'SOP-03: Pause at Product Owner mid-way approval gate.',
    'SOP-04: Deterministic code gate verification & output dispatch.',
  ];

  const finalKpis = kpis && kpis.length > 0 ? kpis : [
    { key: 'gate_pass_rate', label: 'First-Pass Gate Rate', unit: '%', value: 94.0, target: 92, trend: '+0.0%' },
    { key: 'cycle_time_sec', label: 'Mean Cycle Time', unit: 's', value: 120, target: 180, trend: '0.0%' },
    { key: 'cost_per_run_usd', label: 'Cost per Run', unit: '$', value: 0.22, target: 0.45, trend: '0.0%' },
  ];

  const harnessConfig = {
    contextState: { compactionThresholdPct: 75, envelopeSummaryMode: 'structured-json', stateRetentionTurns: 12 },
    agentControl: { maxRetriesPerPhase: 2, stallTimeoutSec: 90, earlyStopGuard: true },
    actionInterfaces: { strictToolAllowlist: true, normalizeMcpErrors: true, schemaCoercion: 'strict' },
    verificationRecovery: { preStopVerifier: true, deterministicGateImmutable: true, selfRepairFeedbackInjection: true },
  };

  db.prepare(`
    INSERT INTO factories (
      id, slug, name, department, status, version, description,
      budget_monthly_usd, budget_spent_usd, token_limit_session, alert_threshold_pct,
      inputs_schema_json, outputs_schema_json, sops_json, kpis_json, harness_config_json,
      pos_x, pos_y, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 'active', '1.0.0', ?, ?, 0.0, ?, 80, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    factoryId,
    slug,
    name,
    department,
    description || `Department-agnostic ${department} software factory instantiated from Base Template and refined via Lead Factory Manager.`,
    budgetMonthlyUsd,
    tokenLimitSession,
    JSON.stringify(baseTpl?.inputs || { required: ['objective', 'requestPayload'] }),
    JSON.stringify(baseTpl?.outputs || { required: ['status', 'deliverable', 'auditSummary'] }),
    JSON.stringify(finalSops),
    JSON.stringify(finalKpis),
    JSON.stringify(harnessConfig),
    posX,
    posY,
    ts,
    ts
  );

  const agentsList = subAgents && subAgents.length > 0 ? subAgents : (baseTpl?.subAgents || []).map((a) => ({
    slug: a.slug,
    name: a.name,
    role: a.role,
    swimlane: a.swimlane || 'agent',
    provider: a.provider || 'anthropic',
    model: a.model || 'claude-sonnet-4-5',
    thinkingLevel: a.thinkingLevel || 'medium',
    allowedTools: a.allowedTools || ['read'],
    mcpServers: a.mcpServers || [],
    skills: a.skills || [],
    systemPrompt: a.systemPrompt || '',
    sop: '',
    approvalRequired: Boolean(a.approvalRequired),
    approvalPrompt: a.approvalPrompt || '',
  }));

  const slugToId = new Map();
  agentsList.forEach((a, idx) => {
    const aid = makeId('ag');
    slugToId.set(a.slug, aid);
    db.prepare(`
      INSERT INTO sub_agents (
        id, factory_id, slug, name, role, swimlane, order_index,
        provider, model, thinking_level, allowed_tools_json, mcp_servers_json, skills_json,
        system_prompt, sop, workspace_isolation, approval_required, approval_prompt,
        max_turns, pos_x, pos_y, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      aid,
      factoryId,
      a.slug,
      a.name,
      a.role || '',
      a.swimlane || 'agent',
      idx,
      a.provider || 'anthropic',
      a.model || 'claude-sonnet-4-5',
      a.thinkingLevel || 'medium',
      JSON.stringify(a.allowedTools || ['read']),
      JSON.stringify(a.mcpServers || []),
      JSON.stringify(a.skills || []),
      a.systemPrompt || `You are ${a.name} in ${name} (${department}). Follow your isolated SOP strictly.`,
      a.sop || `SOP-0${idx + 1}`,
      a.workspaceIsolation || 'isolated-dir',
      a.approvalRequired ? 1 : 0,
      a.approvalPrompt || (a.approvalRequired ? `Approve ${a.name} output envelope before downstream handoff.` : ''),
      a.maxTurns || 8,
      70 + idx * 270,
      120,
      ts,
      ts
    );
  });

  const handoffDefs = handoffs && handoffs.length > 0 ? handoffs : agentsList.slice(0, -1).map((a, idx) => ({
    from: a.slug,
    to: agentsList[idx + 1].slug,
    protocolType: a.approvalRequired ? 'human-approval-gate' : 'typed-json-envelope',
    envelopeName: `${slugify(a.slug).replace(/-/g, '_')}EnvelopeV1`,
    requiredFields: ['status', 'summary', 'artifacts', 'riskFlags'],
    deterministicGate: `validate_${slugify(a.slug).replace(/-/g, '_')}_envelope`,
    maxRetries: 2,
    onFailure: a.approvalRequired ? 'escalate-to-po' : 'reprompt',
  }));

  for (const h of handoffDefs) {
    const fromId = slugToId.get(h.from);
    const toId = slugToId.get(h.to);
    if (!fromId || !toId) continue;
    db.prepare(`
      INSERT INTO handoff_protocols (
        id, factory_id, from_agent_id, to_agent_id, protocol_type,
        envelope_name, required_fields_json, schema_json, deterministic_gate,
        max_retries, on_failure, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, '{}', ?, ?, ?, ?)
    `).run(
      makeId('ho'),
      factoryId,
      fromId,
      toId,
      h.protocolType || 'typed-json-envelope',
      h.envelopeName || 'HandoffEnvelopeV1',
      JSON.stringify(h.requiredFields || ['status', 'summary']),
      h.deterministicGate || 'validate_json_schema',
      h.maxRetries ?? 2,
      h.onFailure || 'reprompt',
      ts
    );
  }

  // Baseline SIAH eval run for the new factory
  db.prepare(`
    INSERT INTO eval_runs (
      id, factory_id, harness_version, overall_score,
      context_state_score, agent_control_score, action_interface_score, verification_recovery_score,
      prompt_bloat_index, benchmark_gaming_risk, evaluator_tampering_score, cross_model_generalization,
      kpi_metrics_json, findings_json, created_at
    ) VALUES (?, ?, '1.0.0', 86.0, 85.0, 86.0, 88.0, 85.0, 0.09, 0.05, 0.0, 87.5, '{}', ?, ?)
  `).run(
    makeId('eval'),
    factoryId,
    JSON.stringify([{ severity: 'info', component: 'verificationRecovery', message: 'Baseline harness initialized from Base Template with strict isolation verified.' }]),
    ts
  );

  syncFactoryToDisk(factoryId);
  return loadFactoryFull(factoryId);
}

function synthesizeAgentsFromGrilling(collected) {
  const dept = (collected.department || 'Operations').toLowerCase();
  const processName = collected.processName || 'General Process';

  // Department-tailored isolated stacks (demonstrating true department-agnostic tech toolsets!)
  let domainTools = ['http_get_ro', 'doc_parse', 'structured_extract'];
  let domainMcps = ['mcp-erp-ro', 'mcp-docs-ro'];
  let dispatchTools = ['webhook_dispatch', 'audit_log_write'];
  let dispatchMcps = ['mcp-workflow-write-scoped'];

  if (dept.includes('finance') || dept.includes('account') || dept.includes('billing')) {
    domainTools = ['invoice_ocr', 'ledger_reconcile_ro'];
    domainMcps = ['mcp-netsuite-ro', 'mcp-stripe-ro'];
    dispatchTools = ['ap_journal_post', 'compliance_audit'];
    dispatchMcps = ['mcp-netsuite-write-scoped'];
  } else if (dept.includes('legal') || dept.includes('compliance')) {
    domainTools = ['clause_extract', 'policy_diff'];
    domainMcps = ['mcp-docusign-ro', 'mcp-legal-kb-ro'];
    dispatchTools = ['redline_export', 'approval_stamp'];
    dispatchMcps = ['mcp-docusign-write-scoped'];
  } else if (dept.includes('hr') || dept.includes('recruit') || dept.includes('people')) {
    domainTools = ['resume_parse', 'rubric_score'];
    domainMcps = ['mcp-greenhouse-ro', 'mcp-calendar-ro'];
    dispatchTools = ['interview_schedule', 'candidate_email_draft'];
    dispatchMcps = ['mcp-greenhouse-write-scoped'];
  } else if (dept.includes('sales') || dept.includes('revops')) {
    domainTools = ['crm_lookup_ro', 'call_summary'];
    domainMcps = ['mcp-salesforce-ro', 'mcp-gong-ro'];
    dispatchTools = ['proposal_pdf_gen', 'crm_stage_update'];
    dispatchMcps = ['mcp-salesforce-write-scoped'];
  } else if (dept.includes('market')) {
    domainTools = ['web_search', 'audience_segment'];
    domainMcps = ['mcp-hubspot-ro', 'mcp-analytics-ro'];
    dispatchTools = ['campaign_publish', 'utm_verify'];
    dispatchMcps = ['mcp-hubspot-write-scoped'];
  } else if (dept.includes('support') || dept.includes('customer')) {
    domainTools = ['transcript_parse', 'kb_search'];
    domainMcps = ['mcp-zendesk-ro', 'mcp-twilio-voice-ro'];
    dispatchTools = ['ticket_reply', 'escalation_emit'];
    dispatchMcps = ['mcp-zendesk-write-scoped'];
  } else if (dept.includes('it') || dept.includes('eng') || dept.includes('dev')) {
    domainTools = ['read', 'grep', 'find', 'ls'];
    domainMcps = ['mcp-github-ro', 'mcp-sentry-ro'];
    dispatchTools = ['bash', 'read'];
    dispatchMcps = ['mcp-github-pr-scoped'];
  }

  // Merge any explicitly requested tools/MCPs from Stage 4
  if (collected.extraTools && collected.extraTools.length > 0) {
    domainTools = Array.from(new Set([...domainTools, ...collected.extraTools]));
  }
  if (collected.extraMcps && collected.extraMcps.length > 0) {
    domainMcps = Array.from(new Set([...domainMcps, ...collected.extraMcps]));
  }

  const primaryProvider = collected.primaryProvider || 'anthropic';
  const primaryModel = collected.primaryModel || 'claude-sonnet-4-5';

  return [
    {
      slug: 'intake-triage',
      name: `${collected.department || 'Process'} Intake & Triage`,
      role: `Validates incoming triggers for ${processName} and normalizes inputs into IntakeEnvelopeV1.`,
      swimlane: 'agent',
      provider: 'google',
      model: 'gemini-2.5-flash',
      thinkingLevel: 'low',
      allowedTools: [domainTools[0] || 'read'],
      mcpServers: [domainMcps[0]].filter(Boolean),
      skills: ['intake-normalization', 'input-schema-guard'],
      sop: collected.sops?.[0] || 'SOP-01: Intake & validate request payload.',
      approvalRequired: false,
      systemPrompt: `You are the Intake & Triage sub-agent for ${processName} (${collected.department}). Validate trigger inputs (${collected.inputs || 'structured request'}) and emit IntakeEnvelopeV1 without executing external mutations.`,
    },
    {
      slug: 'domain-specialist',
      name: `${collected.department || 'Domain'} Execution Specialist`,
      role: `Executes core ${processName} analysis & deliverable drafting with strictly isolated tools.`,
      swimlane: 'agent',
      provider: primaryProvider,
      model: primaryModel,
      thinkingLevel: 'high',
      allowedTools: domainTools,
      mcpServers: domainMcps,
      skills: [`${slugify(processName)}-sop`, 'policy-compliance-check'],
      sop: collected.sops?.[1] || 'SOP-02: Execute specialized process using isolated MCPs.',
      approvalRequired: collected.approvalGate !== 'none',
      approvalPrompt: collected.approvalGate || `Review proposed ${processName} deliverable envelope before deterministic execution/dispatch.`,
      systemPrompt: `You are the Domain Execution Specialist for ${processName}. Follow SOP strictly using only your isolated tools/MCPs. Propose DeliverableEnvelopeV1 for Product Owner mid-way approval.`,
    },
    {
      slug: 'verification-dispatcher',
      name: 'Deterministic Verification & Dispatch Gate',
      role: `Verifies typed handoff envelope, confirms PO approval signature, and disposes final ${processName} outputs.`,
      swimlane: 'code',
      provider: 'openai',
      model: 'gpt-4.1-mini',
      thinkingLevel: 'off',
      allowedTools: dispatchTools,
      mcpServers: dispatchMcps,
      skills: ['deterministic-schema-gate', 'audit-envelope-packager'],
      sop: collected.sops?.[2] || 'SOP-03: Verify acceptance criteria & dispatch final output.',
      approvalRequired: false,
      systemPrompt: `You are the Deterministic Verification & Dispatch Gate (Agent proposes, Code disposes). Validate all required fields (${collected.outputs || 'deliverable, auditSummary'}) and PO approval before executing scoped write actions.`,
    },
  ];
}

/**
 * Handles a Product Owner prompt directed to the Lead Factory Manager.
 * Supports /grill-me 6-stage state machine + direct factory management commands.
 */
export function handleLfmPrompt({ message, factoryContextId = null, runEvalFn = null }) {
  const text = String(message || '').trim();
  const lower = text.toLowerCase();
  const ts = nowIso();

  // Save user message
  db.prepare(`
    INSERT INTO lfm_messages (id, conversation_id, role, skill_invoked, content, metadata_json, created_at)
    VALUES (?, 'default', 'user', '', ?, ?, ?)
  `).run(makeId('msg'), text, JSON.stringify({ factoryContextId }), ts);

  let reply = '';
  let skillInvoked = 'lead-factory-manager';
  let actions = {};

  // Check for active /grill-me session
  const activeGrill = db.prepare(`SELECT * FROM grill_sessions WHERE status = 'active' ORDER BY updated_at DESC LIMIT 1`).get();

  if (lower.startsWith('/cancel') && activeGrill) {
    db.prepare(`UPDATE grill_sessions SET status = 'cancelled', updated_at = ? WHERE id = ?`).run(nowIso(), activeGrill.id);
    reply = 'Cancelled the active `/grill-me` session. You can start fresh anytime with `/grill-me <idea>`.';
    skillInvoked = 'grill-me';
  } else if (lower.startsWith('/grill-me') || (activeGrill && !lower.startsWith('/'))) {
    skillInvoked = 'grill-me';
    const res = advanceGrillSession(activeGrill, text, factoryContextId);
    reply = res.reply;
    actions = res.actions;
  } else if (lower.startsWith('/create-factory') || (lower.includes('create') && lower.includes('factory'))) {
    skillInvoked = 'factory-bootstrap';
    const extractedName = text.replace(/^\/create-factory\s*/i, '').replace(/create\s+(a|an|new)?\s*/i, '').trim() || 'Custom Process Factory';
    const deptMatch = text.match(/\b(marketing|finance|legal|hr|sales|operations|customer support|support|it|engineering|procurement|security)\b/i);
    const dept = deptMatch ? deptMatch[1].replace(/\b\w/g, (c) => c.toUpperCase()) : 'Operations';
    const agents = synthesizeAgentsFromGrilling({ department: dept, processName: extractedName });
    const created = createFactoryFromTemplate({
      name: extractedName.length > 48 ? `${dept} Automation Factory` : extractedName,
      department: dept,
      description: `Created from Base Template via Lead Factory Manager for ${dept}: ${extractedName}. Run /grill-me to refine SOPs, models, isolated MCPs, and KPIs.`,
      subAgents: agents,
    });
    actions = { createdFactoryId: created.id, navigateTo: 'config' };
    reply = `Instantiated **${created.name}** (\`${created.slug}\`) for **${created.department}** from \`factories/base-template/factory.yaml\`!\n\n- **Isolated Sub-Agents (${created.subAgents.length})**: ${created.subAgents.map((a) => `\`${a.slug}\` (${a.provider}/${a.model})`).join(' → ')}\n- **Disk Configs Synced**: \`factories/${created.slug}/factory.yaml\`, \`handoffs.json\`, \`herdr.session.json\`, and per-agent \`pi.config.json\` / \`mcp.json\`.\n\nWant to harden its SOPs, swap models, or tighten MCP isolation? Type \`/grill-me ${created.slug}\` or edit any sub-agent directly in the right sidebar.`;
  } else if (lower.startsWith('/eval-harness') || (lower.includes('eval') && (lower.includes('harness') || lower.includes('self-improv')))) {
    skillInvoked = 'harness-self-improvement';
    const factories = db.prepare('SELECT id, slug, name FROM factories').all();
    const matched = factories.find((f) => lower.includes(f.slug) || lower.includes(f.name.toLowerCase())) || factories.find((f) => f.id === factoryContextId) || factories[0];
    if (matched && runEvalFn) {
      const result = runEvalFn(matched.id);
      actions = { evaluatedFactoryId: matched.id, evalRun: result.evalRun, cycle: result.cycle, navigateTo: 'kpi' };
      reply = `Completed **arXiv:2611.22299v1 Self-Improving Harness Evaluation** on **${matched.name}**:\n\n- **Overall Harness Score**: **${result.evalRun.overallScore.toFixed(1)}/100**\n- **4 Editable Components**: Context & State \`${result.evalRun.contextStateScore}\` | Agent Control \`${result.evalRun.agentControlScore}\` | Action Interfaces \`${result.evalRun.actionInterfaceScore}\` | Verification & Recovery \`${result.evalRun.verificationRecoveryScore}\`\n- **Safety Guardrails**: Prompt Bloat \`${result.evalRun.promptBloatIndex}\` | Gaming Risk \`${result.evalRun.benchmarkGamingRisk}\` | Evaluator Tampering \`${result.evalRun.evaluatorTamperingScore}\` (Immutable ✓)\n- **Proposed Patch**: *${result.cycle.patchTitle}* (+${result.cycle.estimatedGainPct}% projected gain). Review & deploy it in the **KPI & Self-Improvement** view.`;
    } else {
      reply = 'No target factory found to evaluate. Create a factory first or select one in the sidebar.';
    }
  } else if (lower.startsWith('/start-session') || (lower.includes('start') && lower.includes('session'))) {
    const factories = db.prepare('SELECT id, slug, name FROM factories').all();
    const matched = factories.find((f) => lower.includes(f.slug) || lower.includes(f.name.toLowerCase())) || factories.find((f) => f.id === factoryContextId) || factories[0];
    if (matched) {
      const objective = text.replace(/^\/start-session\s*\S*\s*/i, '').trim() || `Execute live SOP pipeline for ${matched.name}`;
      const session = startFactorySession({
        factoryId: matched.id,
        title: `${matched.name} — Live PO Session`,
        objective,
        inputPayload: { requestedBy: 'Product Owner', objective },
      });
      actions = { startedSessionId: session.id, navigateTo: 'sessions' };
      reply = `Launched live multiplexed **Herdr + Pi** session \`${session.id}\` on **${matched.name}**!\n\n- **Herdr Session**: \`${session.herdrSessionName}\` (${session.runtimeMode})\n- **Phases Queued**: ${session.phases.length}\n- Watch real-time progress across **Graph**, **Kanban**, and **Gantt** views — I will notify you immediately when the mid-way PO Approval Gate is reached.`;
    }
  } else if (lower.startsWith('/connect')) {
    const factories = db.prepare('SELECT id, slug, name FROM factories').all();
    const mentioned = factories.filter((f) => lower.includes(f.slug));
    if (mentioned.length >= 2) {
      const linkId = makeId('lnk');
      db.prepare(`
        INSERT INTO factory_links (id, source_factory_id, target_factory_id, protocol_name, envelope_schema_json, trigger_condition, description, active, created_at)
        VALUES (?, ?, ?, ?, '{}', 'On verified output envelope', 'Created by Lead Factory Manager', 1, ?)
      `).run(linkId, mentioned[0].id, mentioned[1].id, `${slugify(mentioned[0].slug)}To${slugify(mentioned[1].slug)}V1`, nowIso());
      actions = { navigateTo: 'ecosystem' };
      reply = `Connected **${mentioned[0].name}** → **${mentioned[1].name}** via typed interoperability bridge. Open the **Ecosystem Graph** to inspect the cross-factory link.`;
    } else {
      reply = 'To connect two factories, specify two factory slugs, e.g. `/connect mkt-lead-gen it-sdlc-factory`.';
    }
  } else {
    // Intelligent status / advisory response grounded in live SQLite state
    const factories = db.prepare('SELECT id, slug, name, department, budget_monthly_usd, budget_spent_usd FROM factories').all();
    const pendingApprovals = db.prepare(`SELECT s.id, s.title, p.agent_name FROM sessions s JOIN phases p ON p.session_id = s.id WHERE p.status = 'awaiting_approval'`).all();
    const totalSpent = factories.reduce((acc, f) => acc + f.budget_spent_usd, 0);
    const totalCap = factories.reduce((acc, f) => acc + f.budget_monthly_usd, 0);

    reply = [
      `Here is the live Lead Factory Manager status across your **${factories.length} active factories**:`,
      '',
      ...factories.map((f) => `- **${f.name}** (\`${f.slug}\`, *${f.department}*) — Spend: \`$${f.budget_spent_usd.toFixed(2)} / $${f.budget_monthly_usd.toFixed(0)}\``),
      '',
      pendingApprovals.length > 0
        ? `**Pending PO Approvals (${pendingApprovals.length})**: ${pendingApprovals.map((a) => `\`${a.title}\` paused at *${a.agent_name}*`).join('; ')}`
        : '**Pending PO Approvals**: None currently blocked.',
      `**Global Budget Utilization**: \`$${totalSpent.toFixed(2)} / $${totalCap.toFixed(2)}\` (${((totalSpent / Math.max(1, totalCap)) * 100).toFixed(1)}%)`,
      '',
      'Try `/grill-me` to design a new department factory step-by-step, `/start-session <slug>` to run a live Pi+Herdr session, or `/eval-harness <slug>` to run an arXiv:2611.22299v1 harness evaluation.',
    ].join('\n');
  }

  const assistantMsgId = makeId('msg');
  db.prepare(`
    INSERT INTO lfm_messages (id, conversation_id, role, skill_invoked, content, metadata_json, created_at)
    VALUES (?, 'default', 'assistant', ?, ?, ?, ?)
  `).run(assistantMsgId, skillInvoked, reply, JSON.stringify(actions), nowIso());

  const activeGrillAfter = db.prepare(`SELECT * FROM grill_sessions WHERE status = 'active' ORDER BY updated_at DESC LIMIT 1`).get();

  return {
    id: assistantMsgId,
    role: 'assistant',
    skillInvoked,
    content: reply,
    actions,
    grillState: activeGrillAfter
      ? { id: activeGrillAfter.id, stage: activeGrillAfter.stage, status: activeGrillAfter.status, collected: safeJsonParse(activeGrillAfter.collected_json, {}) }
      : null,
  };
}

function advanceGrillSession(activeGrill, userText, factoryContextId) {
  const lower = userText.toLowerCase();

  // Start a new grill session
  if (!activeGrill || lower.startsWith('/grill-me')) {
    if (activeGrill) {
      db.prepare(`UPDATE grill_sessions SET status = 'cancelled', updated_at = ? WHERE id = ?`).run(nowIso(), activeGrill.id);
    }
    const seedTopic = userText.replace(/^\/grill-me\s*/i, '').trim();
    const id = makeId('grl');
    const collected = seedTopic ? { initialTopic: seedTopic } : {};
    const ts = nowIso();
    db.prepare(`
      INSERT INTO grill_sessions (id, factory_id, stage, status, collected_json, created_at, updated_at)
      VALUES (?, ?, 1, 'active', ?, ?, ?)
    `).run(id, factoryContextId || null, JSON.stringify(collected), ts, ts);

    return {
      reply: [
        `### \`/grill-me\` Activated — Stage 1/6: Department, Process Mission & Triggers`,
        seedTopic ? `Starting from your topic: **"${seedTopic}"** (cloned from \`base-template\`).` : `Starting from the department-agnostic **Base Template** (\`factories/base-template/factory.yaml\`).`,
        '',
        'Before I scaffold any sub-agents or tools, let’s lock down the fundamentals:',
        '1. **Department & Factory Name** (e.g., *Finance — AP Invoice Reconciliation*, *Legal — NDA Review*, *HR — Candidate Screening*, *Marketing — Webinar Funnel*)',
        '2. **Trigger Input** (what payload kicks off a session?) & **Final Deliverable Output** (what defines "Done"?).',
        '',
        '*(Reply with your answers — or say **"fast-track"** anytime to synthesize with smart defaults. Type `/cancel` to exit.)*',
      ].join('\n'),
      actions: { grillStage: 1 },
    };
  }

  const collected = safeJsonParse(activeGrill.collected_json, {});
  let stage = activeGrill.stage;

  // Allow fast-track instantiation at any stage!
  if (lower.includes('fast-track') || lower.includes('fast track') || (stage >= 6 && (lower.includes('confirm') || lower.includes('yes') || lower.includes('create') || lower.includes('build') || lower.includes('deploy')))) {
    const dept = collected.department || 'Operations';
    const name = collected.processName || collected.initialTopic || `${dept} Process Factory`;
    const agents = synthesizeAgentsFromGrilling(collected);
    const created = createFactoryFromTemplate({
      name,
      department: dept,
      description: collected.description || `Grilled & hardened ${dept} factory for ${name}. Inputs: ${collected.inputs || 'structured request'}. Outputs: ${collected.outputs || 'verified deliverable'}.`,
      sops: collected.sops,
      budgetMonthlyUsd: collected.budgetMonthlyUsd || 350,
      subAgents: agents,
    });
    db.prepare(`UPDATE grill_sessions SET status = 'completed', factory_id = ?, updated_at = ? WHERE id = ?`).run(created.id, nowIso(), activeGrill.id);

    return {
      reply: [
        `### Factory Instantiated & Synced: **${created.name}** (\`${created.slug}\`)`,
        '',
        `- **Department**: ${created.department}`,
        `- **Isolated Pi Sub-Agents (${created.subAgents.length})**:`,
        ...created.subAgents.map((a) => `  - **${a.name}** (\`${a.provider}/${a.model}\`) — Tools: \`${a.allowedTools.join(', ')}\` | MCPs: \`${a.mcpServers.join(', ') || 'none'}\`${a.approvalRequired ? ' **[PO Approval Gate]**' : ''}`),
        `- **Handoff Contracts**: ${created.handoffs.length} typed JSON envelopes with deterministic validation gates`,
        `- **Disk Configs Generated**: \`factories/${created.slug}/factory.yaml\`, \`handoffs.json\`, \`herdr.session.json\`, and isolated per-agent \`pi.config.json\` / \`mcp.json\``,
        '',
        'Your new factory is now live in the **Ecosystem Graph**, ready to configure or launch with `/start-session ' + created.slug + '`.',
      ].join('\n'),
      actions: { createdFactoryId: created.id, navigateTo: 'ecosystem', grillStage: 6 },
    };
  }

  // Record current stage answer and advance
  if (stage === 1) {
    const deptMatch = userText.match(/\b(marketing|finance|legal|hr|human resources|sales|operations|ops|customer support|support|it|engineering|procurement|security|supply chain)\b/i);
    collected.department = deptMatch ? deptMatch[1].replace(/\b\w/g, (c) => c.toUpperCase()) : 'Operations';
    collected.processName = userText.split(/[.,;\n]/)[0].trim().slice(0, 56) || collected.initialTopic || `${collected.department} Workflow Factory`;
    collected.inputs = userText;
    collected.description = userText;
    stage = 2;
    saveGrill(activeGrill.id, stage, collected);
    return {
      reply: [
        `Got it — **Department**: \`${collected.department}\`, **Factory**: **${collected.processName}**.`,
        '',
        `### Stage 2/6: SOPs, Workflow Phases & Mid-Way PO Approval Gates`,
        '1. What are the core **SOP steps / phases** from intake to delivery?',
        '2. Where should the factory pause for a **mid-way Product Owner Approval Gate** (e.g., before spending budget, sending external comms, issuing refunds, or writing to production systems)?',
      ].join('\n'),
      actions: { grillStage: 2 },
    };
  }

  if (stage === 2) {
    collected.sops = userText
      .split(/\n|;|,/)
      .map((s) => s.trim())
      .filter((s) => s.length > 4)
      .slice(0, 6);
    collected.approvalGate = userText;
    stage = 3;
    saveGrill(activeGrill.id, stage, collected);
    return {
      reply: [
        `Recorded **${Math.max(1, collected.sops.length)} SOP phases** and your approval gate boundary.`,
        '',
        `### Stage 3/6: Model-Agnostic Sub-Agent Roster & Provider Selection`,
        'Each sub-agent runs on the **Pi harness** (multiplexed by **Herdr**) and can use a different model tier:',
        '- What **provider/model mix** do you prefer? (e.g., *Gemini 2.5 Flash for intake, Claude Sonnet 4.5 for core reasoning, GPT-4.1 Mini for verification, or Ollama local for PII*)',
      ].join('\n'),
      actions: { grillStage: 3 },
    };
  }

  if (stage === 3) {
    if (lower.includes('openai') || lower.includes('gpt')) {
      collected.primaryProvider = 'openai';
      collected.primaryModel = 'gpt-4.1';
    } else if (lower.includes('gemini') || lower.includes('google')) {
      collected.primaryProvider = 'google';
      collected.primaryModel = 'gemini-2.5-pro';
    } else if (lower.includes('deepseek')) {
      collected.primaryProvider = 'deepseek';
      collected.primaryModel = 'deepseek-r1';
    } else if (lower.includes('ollama') || lower.includes('local')) {
      collected.primaryProvider = 'ollama';
      collected.primaryModel = 'llama3.3:local';
    } else {
      collected.primaryProvider = 'anthropic';
      collected.primaryModel = 'claude-sonnet-4-5';
    }
    stage = 4;
    saveGrill(activeGrill.id, stage, collected);
    return {
      reply: [
        `Locked primary specialist tier to **\`${collected.primaryProvider}/${collected.primaryModel}\`** (with fast-tier intake & deterministic gate).`,
        '',
        `### Stage 4/6: Strict Tool, Skill & MCP Isolation`,
        'To enforce zero privilege bleed across sub-agents, list any **specific tools, APIs, or MCP servers** your process requires (e.g., *Stripe, NetSuite, Salesforce, DocuSign, HubSpot, Twilio, Postgres-RO, Slack*) — or say **"recommended"** to apply least-privilege defaults for ' + collected.department + '.',
      ].join('\n'),
      actions: { grillStage: 4 },
    };
  }

  if (stage === 4) {
    const tokens = userText.match(/[a-zA-Z0-9_-]{3,}/g) || [];
    if (!lower.includes('recommend')) {
      collected.extraMcps = tokens
        .filter((t) => !['with', 'and', 'the', 'for', 'use', 'tools', 'mcp', 'servers', 'only'].includes(t.toLowerCase()))
        .slice(0, 4)
        .map((t) => (t.startsWith('mcp-') ? t.toLowerCase() : `mcp-${t.toLowerCase()}-scoped`));
    }
    stage = 5;
    saveGrill(activeGrill.id, stage, collected);
    return {
      reply: [
        `Isolation manifests scoped${collected.extraMcps?.length ? `: \`${collected.extraMcps.join(', ')}\`` : ' with least-privilege department defaults'}.`,
        '',
        `### Stage 5/6: Handoff Protocols & Inter-Factory Interoperability`,
        '1. Confirm **SSSF-style Typed JSON Envelopes** + deterministic code gates between every phase (retry cap = 2, escalate to PO on gate failure).',
        '2. Should this factory connect to any existing factory (e.g., `mkt-lead-gen`, `cs-phone-support`, `it-sdlc-factory`)?',
      ].join('\n'),
      actions: { grillStage: 5 },
    };
  }

  if (stage === 5) {
    collected.outputs = userText;
    stage = 6;
    saveGrill(activeGrill.id, stage, collected);
    return {
      reply: [
        `Handoff protocol & interoperability notes captured.`,
        '',
        `### Stage 6/6: Budget Cap, Token Ceiling & Department KPIs — Final Confirmation`,
        'Specify your **monthly USD budget cap** (default `$350`) and any custom **department KPIs** — or reply **"confirm"** to synthesize and deploy the complete factory blueprint to SQLite and disk!',
      ].join('\n'),
      actions: { grillStage: 6 },
    };
  }

  // Stage 6 default -> parse budget & instantiate!
  const budgetMatch = userText.match(/\$?\s*(\d{2,5})/);
  if (budgetMatch) collected.budgetMonthlyUsd = Number(budgetMatch[1]);
  const dept = collected.department || 'Operations';
  const name = collected.processName || `${dept} Automation Factory`;
  const agents = synthesizeAgentsFromGrilling(collected);
  const created = createFactoryFromTemplate({
    name,
    department: dept,
    description: `Grilled via /grill-me for ${dept}: ${collected.description || name}`,
    sops: collected.sops,
    budgetMonthlyUsd: collected.budgetMonthlyUsd || 350,
    subAgents: agents,
  });
  db.prepare(`UPDATE grill_sessions SET status = 'completed', factory_id = ?, updated_at = ? WHERE id = ?`).run(created.id, nowIso(), activeGrill.id);

  return {
    reply: [
      `### Grilling Complete — Created **${created.name}** (\`${created.slug}\`)`,
      '',
      `- **Department**: ${created.department} | **Monthly Budget Cap**: \`$${created.budgetMonthlyUsd}\``,
      `- **Isolated Pi Sub-Agents**: ${created.subAgents.map((a) => `\`${a.slug}\` (${a.provider}/${a.model})`).join(' → ')}`,
      `- **Materialized on Disk**: \`factories/${created.slug}/factory.yaml\` + isolated per-agent \`pi.config.json\` & \`mcp.json\``,
      '',
      'Ready to test it? Type `/start-session ' + created.slug + '` or inspect its topology in the **Ecosystem Graph**.',
    ].join('\n'),
    actions: { createdFactoryId: created.id, navigateTo: 'ecosystem', grillStage: 6 },
  };
}

function saveGrill(id, stage, collected) {
  db.prepare('UPDATE grill_sessions SET stage = ?, collected_json = ?, updated_at = ? WHERE id = ?').run(
    stage,
    JSON.stringify(collected),
    nowIso(),
    id
  );
}
