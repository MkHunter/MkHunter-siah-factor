import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { db, makeId, nowIso, ROOT_DIR, safeJsonParse } from './db.js';
import { seedIfEmpty } from './seed.js';
import { loadFactoryFull, syncFactoryToDisk, loadBaseTemplate } from './configSync.js';
import { MODEL_CATALOG, DECISION_MODEL_CATALOG } from './runtime/piHarness.js';
import { routePromptWithClassifier } from './runtime/autoRouter.js';
import { getRuntimeCapabilities, listAllHerdrPanes } from './runtime/herdrMultiplexer.js';
import {
  addSseClient,
  startFactorySession,
  resolvePhaseApproval,
  getSessionDetail,
} from './runtime/sessionEngine.js';
import { listLfmSkills, handleLfmPrompt, createFactoryFromTemplate } from './lfmAgent.js';
import { runHarnessEvaluation, deployImprovementPatch, getDashboardAnalytics } from './evalEngine.js';

seedIfEmpty();

const app = express();
app.use(cors());
app.use(express.json({ limit: '4mb' }));

// =========================================================================
// LIVE SSE STREAM
// =========================================================================
app.get('/api/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, ts: nowIso() })}\n\n`);
  addSseClient(res);
});

// =========================================================================
// SYSTEM METADATA, RUNTIME CAPABILITIES, SKILLS, MODELS, BASE TEMPLATE
// =========================================================================
app.get('/api/system', (_req, res) => {
  res.json({
    runtime: getRuntimeCapabilities(),
    models: MODEL_CATALOG,
    decisionModels: DECISION_MODEL_CATALOG,
    skills: listLfmSkills(),
    baseTemplate: loadBaseTemplate(),
  });
});

// =========================================================================
// ECOSYSTEM & FACTORIES CRUD
// =========================================================================
app.get('/api/ecosystem', (_req, res) => {
  const factoryRows = db.prepare('SELECT id FROM factories ORDER BY created_at ASC').all();
  const factories = factoryRows.map((r) => {
    const full = loadFactoryFull(r.id);
    const activeSessions = db
      .prepare(`SELECT COUNT(*) as c FROM sessions WHERE factory_id = ? AND status IN ('running', 'awaiting_approval')`)
      .get(r.id).c;
    const pendingApprovals = db
      .prepare(`SELECT COUNT(*) as c FROM sessions WHERE factory_id = ? AND status = 'awaiting_approval'`)
      .get(r.id).c;
    const totalSessions = db.prepare('SELECT COUNT(*) as c FROM sessions WHERE factory_id = ?').get(r.id).c;
    const latestEval = db
      .prepare('SELECT overall_score FROM eval_runs WHERE factory_id = ? ORDER BY created_at DESC LIMIT 1')
      .get(r.id);
    return {
      ...full,
      stats: {
        activeSessions,
        pendingApprovals,
        totalSessions,
        siahScore: latestEval?.overall_score ?? null,
      },
    };
  });

  const links = db
    .prepare(`
      SELECT l.*, sf.name as source_name, sf.slug as source_slug, tf.name as target_name, tf.slug as target_slug
      FROM factory_links l
      JOIN factories sf ON l.source_factory_id = sf.id
      JOIN factories tf ON l.target_factory_id = tf.id
      ORDER BY l.created_at ASC
    `)
    .all()
    .map((l) => ({
      id: l.id,
      sourceFactoryId: l.source_factory_id,
      targetFactoryId: l.target_factory_id,
      sourceName: l.source_name,
      sourceSlug: l.source_slug,
      targetName: l.target_name,
      targetSlug: l.target_slug,
      protocolName: l.protocol_name,
      envelopeSchema: safeJsonParse(l.envelope_schema_json, {}),
      triggerCondition: l.trigger_condition,
      description: l.description,
      active: Boolean(l.active),
    }));

  res.json({ factories, links });
});

app.get('/api/factories/:id', (req, res) => {
  const f = loadFactoryFull(req.params.id);
  if (!f) return res.status(404).json({ error: 'Factory not found' });
  res.json(f);
});

app.post('/api/factories', (req, res) => {
  try {
    const created = createFactoryFromTemplate(req.body || {});
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/factories/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM factories WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Factory not found' });

  const b = req.body || {};
  db.prepare(`
    UPDATE factories SET
      name = ?, department = ?, status = ?, description = ?,
      budget_monthly_usd = ?, token_limit_session = ?, alert_threshold_pct = ?,
      sops_json = ?, kpis_json = ?, harness_config_json = ?,
      pos_x = ?, pos_y = ?, updated_at = ?
    WHERE id = ?
  `).run(
    b.name ?? existing.name,
    b.department ?? existing.department,
    b.status ?? existing.status,
    b.description ?? existing.description,
    b.budgetMonthlyUsd ?? existing.budget_monthly_usd,
    b.tokenLimitSession ?? existing.token_limit_session,
    b.alertThresholdPct ?? existing.alert_threshold_pct,
    b.sops ? JSON.stringify(b.sops) : existing.sops_json,
    b.kpis ? JSON.stringify(b.kpis) : existing.kpis_json,
    b.harnessConfig ? JSON.stringify(b.harnessConfig) : existing.harness_config_json,
    b.posX ?? existing.pos_x,
    b.posY ?? existing.pos_y,
    nowIso(),
    req.params.id
  );

  syncFactoryToDisk(req.params.id);
  res.json(loadFactoryFull(req.params.id));
});

app.delete('/api/factories/:id', (req, res) => {
  db.prepare('DELETE FROM factories WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

// System-1 Decision Classifier Middleware Configuration & Live Routing Test
app.put('/api/factories/:id/classifiers/:classifierKey', (req, res) => {
  const factory = loadFactoryFull(req.params.id);
  if (!factory) return res.status(404).json({ error: 'Factory not found' });

  const patch = req.body || {};
  const hc = { ...(factory.harnessConfig || {}) };
  const classifiers = Array.isArray(hc.classifiers) ? [...hc.classifiers] : [];
  const idx = classifiers.findIndex((c) => c.key === req.params.classifierKey);

  if (idx >= 0) {
    classifiers[idx] = { ...classifiers[idx], ...patch, key: req.params.classifierKey };
  } else {
    classifiers.push({ key: req.params.classifierKey, ...patch });
  }
  hc.classifiers = classifiers;

  db.prepare('UPDATE factories SET harness_config_json = ?, updated_at = ? WHERE id = ?').run(
    JSON.stringify(hc),
    nowIso(),
    req.params.id
  );

  // Two-way sync: Keep target sub-agent's default model in sync with classifier's defaultModel!
  const savedClassifier = classifiers.find((c) => c.key === req.params.classifierKey);
  if (savedClassifier?.targetAgentSlug && savedClassifier?.defaultModel) {
    db.prepare(`
      UPDATE sub_agents SET provider = ?, model = ?, thinking_level = ?, updated_at = ?
      WHERE factory_id = ? AND slug = ?
    `).run(
      savedClassifier.defaultModel.provider,
      savedClassifier.defaultModel.model,
      savedClassifier.defaultModel.thinkingLevel || 'medium',
      nowIso(),
      req.params.id,
      savedClassifier.targetAgentSlug
    );
  }

  syncFactoryToDisk(req.params.id);
  res.json(loadFactoryFull(req.params.id));
});

app.post('/api/factories/:id/classifiers/:classifierKey/test', (req, res) => {
  const factory = loadFactoryFull(req.params.id);
  if (!factory) return res.status(404).json({ error: 'Factory not found' });

  const classifiers = factory.harnessConfig?.classifiers || [];
  const classifier = classifiers.find((c) => c.key === req.params.classifierKey);
  if (!classifier) return res.status(404).json({ error: 'Classifier not found on factory' });

  const { promptText, contextTokens } = req.body || {};
  const decision = routePromptWithClassifier({
    classifier,
    promptText: promptText || 'Implement distributed rate limiter with zero-downtime migration',
    contextTokens: Number(contextTokens || 4200),
    targetAgentSlug: classifier.targetAgentSlug || 'downstream-agent',
  });
  res.json(decision);
});

// Inter-factory interoperability links
app.post('/api/factory-links', (req, res) => {
  const { sourceFactoryId, targetFactoryId, protocolName, triggerCondition, description } = req.body || {};
  if (!sourceFactoryId || !targetFactoryId) return res.status(400).json({ error: 'sourceFactoryId and targetFactoryId required' });
  const id = makeId('lnk');
  db.prepare(`
    INSERT INTO factory_links (id, source_factory_id, target_factory_id, protocol_name, envelope_schema_json, trigger_condition, description, active, created_at)
    VALUES (?, ?, ?, ?, '{}', ?, ?, 1, ?)
  `).run(id, sourceFactoryId, targetFactoryId, protocolName || 'InterFactoryEnvelopeV1', triggerCondition || 'On verified completion', description || '', nowIso());
  res.status(201).json({ id, ok: true });
});

app.delete('/api/factory-links/:id', (req, res) => {
  db.prepare('DELETE FROM factory_links WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

// =========================================================================
// SUB-AGENTS & HANDOFF PROTOCOLS CRUD (ISOLATION & MODEL CONFIG)
// =========================================================================
app.post('/api/factories/:factoryId/agents', (req, res) => {
  const factory = db.prepare('SELECT id FROM factories WHERE id = ?').get(req.params.factoryId);
  if (!factory) return res.status(404).json({ error: 'Factory not found' });

  const b = req.body || {};
  const count = db.prepare('SELECT COUNT(*) as c FROM sub_agents WHERE factory_id = ?').get(req.params.factoryId).c;
  const id = makeId('ag');
  const slug = (b.slug || b.name || `agent-${count + 1}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const ts = nowIso();

  db.prepare(`
    INSERT INTO sub_agents (
      id, factory_id, slug, name, role, swimlane, order_index,
      provider, model, thinking_level, allowed_tools_json, mcp_servers_json, skills_json,
      system_prompt, sop, workspace_isolation, approval_required, approval_prompt,
      max_turns, pos_x, pos_y, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    req.params.factoryId,
    slug,
    b.name || 'New Specialist Agent',
    b.role || 'Isolated specialist sub-agent',
    b.swimlane || 'agent',
    b.orderIndex ?? count,
    b.provider || 'anthropic',
    b.model || 'claude-sonnet-4-5',
    b.thinkingLevel || 'medium',
    JSON.stringify(b.allowedTools || ['read']),
    JSON.stringify(b.mcpServers || []),
    JSON.stringify(b.skills || []),
    b.systemPrompt || 'You are an isolated specialist sub-agent. Follow your SOP strictly.',
    b.sop || `SOP-0${count + 1}`,
    b.workspaceIsolation || 'isolated-dir',
    b.approvalRequired ? 1 : 0,
    b.approvalPrompt || '',
    b.maxTurns || 8,
    70 + count * 270,
    120,
    ts,
    ts
  );

  // Auto-link from previous last agent if present
  const prev = db
    .prepare('SELECT id FROM sub_agents WHERE factory_id = ? AND id != ? ORDER BY order_index DESC LIMIT 1')
    .get(req.params.factoryId, id);
  if (prev) {
    db.prepare(`
      INSERT INTO handoff_protocols (id, factory_id, from_agent_id, to_agent_id, protocol_type, envelope_name, required_fields_json, schema_json, deterministic_gate, max_retries, on_failure, created_at)
      VALUES (?, ?, ?, ?, 'typed-json-envelope', ?, '["status","summary","artifacts"]', '{}', 'validate_json_schema', 2, 'reprompt', ?)
    `).run(makeId('ho'), req.params.factoryId, prev.id, id, `${slug.replace(/-/g, '_')}InputV1`, ts);
  }

  syncFactoryToDisk(req.params.factoryId);
  res.status(201).json(loadFactoryFull(req.params.factoryId));
});

app.put('/api/agents/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM sub_agents WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Sub-agent not found' });

  const b = req.body || {};
  db.prepare(`
    UPDATE sub_agents SET
      name = ?, role = ?, swimlane = ?, provider = ?, model = ?, thinking_level = ?,
      allowed_tools_json = ?, mcp_servers_json = ?, skills_json = ?,
      system_prompt = ?, sop = ?, workspace_isolation = ?,
      approval_required = ?, approval_prompt = ?, max_turns = ?, updated_at = ?
    WHERE id = ?
  `).run(
    b.name ?? existing.name,
    b.role ?? existing.role,
    b.swimlane ?? existing.swimlane,
    b.provider ?? existing.provider,
    b.model ?? existing.model,
    b.thinkingLevel ?? existing.thinking_level,
    b.allowedTools ? JSON.stringify(b.allowedTools) : existing.allowed_tools_json,
    b.mcpServers ? JSON.stringify(b.mcpServers) : existing.mcp_servers_json,
    b.skills ? JSON.stringify(b.skills) : existing.skills_json,
    b.systemPrompt ?? existing.system_prompt,
    b.sop ?? existing.sop,
    b.workspaceIsolation ?? existing.workspace_isolation,
    b.approvalRequired !== undefined ? (b.approvalRequired ? 1 : 0) : existing.approval_required,
    b.approvalPrompt ?? existing.approval_prompt,
    b.maxTurns ?? existing.max_turns,
    nowIso(),
    req.params.id
  );

  // Two-way sync: If this sub-agent is the target of a System-1 classifier, update that classifier's defaultModel too!
  if (b.provider || b.model || b.thinkingLevel) {
    const fac = loadFactoryFull(existing.factory_id);
    const classifiers = fac?.harnessConfig?.classifiers;
    if (Array.isArray(classifiers)) {
      const nextProvider = b.provider ?? existing.provider;
      const nextModel = b.model ?? existing.model;
      const nextThinking = b.thinkingLevel ?? existing.thinking_level;
      const modelLabel =
        MODEL_CATALOG.find((m) => m.provider === nextProvider && m.model === nextModel)?.label ||
        `${nextProvider}/${nextModel}`;

      let changed = false;
      const updatedClassifiers = classifiers.map((c) => {
        if (c.targetAgentSlug === existing.slug) {
          changed = true;
          return {
            ...c,
            defaultModel: {
              provider: nextProvider,
              model: nextModel,
              thinkingLevel: nextThinking,
              label: modelLabel,
            },
          };
        }
        return c;
      });

      if (changed) {
        const nextHc = { ...fac.harnessConfig, classifiers: updatedClassifiers };
        db.prepare('UPDATE factories SET harness_config_json = ?, updated_at = ? WHERE id = ?').run(
          JSON.stringify(nextHc),
          nowIso(),
          existing.factory_id
        );
      }
    }
  }

  syncFactoryToDisk(existing.factory_id);
  res.json(loadFactoryFull(existing.factory_id));
});

app.delete('/api/agents/:id', (req, res) => {
  const existing = db.prepare('SELECT factory_id FROM sub_agents WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Sub-agent not found' });
  db.prepare('DELETE FROM sub_agents WHERE id = ?').run(req.params.id);
  syncFactoryToDisk(existing.factory_id);
  res.json(loadFactoryFull(existing.factory_id));
});

app.put('/api/handoffs/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM handoff_protocols WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Handoff protocol not found' });

  const b = req.body || {};
  db.prepare(`
    UPDATE handoff_protocols SET
      protocol_type = ?, envelope_name = ?, required_fields_json = ?,
      deterministic_gate = ?, max_retries = ?, on_failure = ?
    WHERE id = ?
  `).run(
    b.protocolType ?? existing.protocol_type,
    b.envelopeName ?? existing.envelope_name,
    b.requiredFields ? JSON.stringify(b.requiredFields) : existing.required_fields_json,
    b.deterministicGate ?? existing.deterministic_gate,
    b.maxRetries ?? existing.max_retries,
    b.onFailure ?? existing.on_failure,
    req.params.id
  );

  syncFactoryToDisk(existing.factory_id);
  res.json(loadFactoryFull(existing.factory_id));
});

// =========================================================================
// SESSIONS, APPROVAL GATES & SSSF TRACE LOGS
// =========================================================================
app.get('/api/sessions', (req, res) => {
  const factoryId = req.query.factoryId;
  const rows = factoryId
    ? db
        .prepare(`
          SELECT s.*, f.name as factory_name, f.slug as factory_slug, f.department
          FROM sessions s JOIN factories f ON s.factory_id = f.id
          WHERE s.factory_id = ?
          ORDER BY s.created_at DESC
        `)
        .all(factoryId)
    : db
        .prepare(`
          SELECT s.*, f.name as factory_name, f.slug as factory_slug, f.department
          FROM sessions s JOIN factories f ON s.factory_id = f.id
          ORDER BY s.created_at DESC
        `)
        .all();

  const list = rows.map((s) => {
    const phaseRows = db
      .prepare('SELECT id, agent_id, agent_slug, agent_name, swimlane, order_index, status, output_envelope_json, input_tokens, output_tokens, cost_usd, herdr_pane_id, started_at, completed_at FROM phases WHERE session_id = ? ORDER BY order_index ASC')
      .all(s.id);
    const done = phaseRows.filter((p) => p.status === 'completed').length;
    const awaiting = phaseRows.some((p) => p.status === 'awaiting_approval');
    const activePhase =
      phaseRows.find((p) => p.status === 'awaiting_approval') ||
      phaseRows.find((p) => p.status === 'running' || p.status === 'gate_verifying') ||
      phaseRows.find((p) => p.status === 'failed' || p.status === 'rejected') ||
      phaseRows.find((p) => p.status === 'queued') ||
      phaseRows[phaseRows.length - 1] ||
      null;

    // Extract latest dynamic 1..N feature states emitted by Planner & feature subflows
    let branchStates = null;
    for (let i = phaseRows.length - 1; i >= 0; i--) {
      const env = safeJsonParse(phaseRows[i].output_envelope_json, {});
      if (env && env._branchStates && Object.keys(env._branchStates).length > 0) {
        branchStates = env._branchStates;
        break;
      }
    }

    return {
      id: s.id,
      factoryId: s.factory_id,
      factoryName: s.factory_name,
      factorySlug: s.factory_slug,
      department: s.department,
      title: s.title,
      objective: s.objective,
      status: s.status,
      runtimeMode: s.runtime_mode,
      herdrSessionName: s.herdr_session_name,
      totalInputTokens: s.total_input_tokens,
      totalOutputTokens: s.total_output_tokens,
      totalCostUsd: s.total_cost_usd,
      phasesTotal: phaseRows.length,
      phasesDone: done,
      awaitingApproval: awaiting,
      currentStageIndex: s.status === 'completed' ? phaseRows.length : (activePhase?.order_index ?? 0),
      currentPhaseId: activePhase?.id || null,
      currentStageSlug: s.status === 'completed' ? 'completed' : (activePhase?.agent_slug || ''),
      currentStageName: s.status === 'completed' ? 'Completed' : (activePhase?.agent_name || 'Queued'),
      featureCount: branchStates ? Object.keys(branchStates).length : 0,
      branchStates,
      phasesSummary: phaseRows.map((p) => ({
        id: p.id,
        agentId: p.agent_id,
        agentSlug: p.agent_slug,
        agentName: p.agent_name,
        swimlane: p.swimlane,
        orderIndex: p.order_index,
        status: p.status,
        costUsd: p.cost_usd,
        tokens: (p.input_tokens || 0) + (p.output_tokens || 0),
        herdrPaneId: p.herdr_pane_id,
        startedAt: p.started_at,
        completedAt: p.completed_at,
      })),
      startedAt: s.started_at,
      completedAt: s.completed_at,
      createdAt: s.created_at,
    };
  });

  res.json({ sessions: list });
});

app.get('/api/sessions/:id', (req, res) => {
  const detail = getSessionDetail(req.params.id);
  if (!detail) return res.status(404).json({ error: 'Session not found' });
  res.json(detail);
});

app.post('/api/sessions', (req, res) => {
  try {
    const { factoryId, title, objective, inputPayload, runtimeMode } = req.body || {};
    const detail = startFactorySession({ factoryId, title, objective, inputPayload, runtimeMode });
    res.status(201).json(detail);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/sessions/:id/phases/:phaseId/approval', (req, res) => {
  try {
    const { decision, note, approver } = req.body || {};
    if (!['approve', 'revise', 'reject'].includes(decision)) {
      return res.status(400).json({ error: 'decision must be approve | revise | reject' });
    }
    const updated = resolvePhaseApproval({
      sessionId: req.params.id,
      phaseId: req.params.phaseId,
      decision,
      note,
      approver,
    });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Global SSSF Trace & Prompt Log Explorer
app.get('/api/traces', (req, res) => {
  const sessionId = req.query.sessionId || null;
  const promptLogs = sessionId
    ? db
        .prepare(`
          SELECT pl.*, s.title as session_title, f.name as factory_name, f.department
          FROM prompt_logs pl
          JOIN sessions s ON pl.session_id = s.id
          JOIN factories f ON s.factory_id = f.id
          WHERE pl.session_id = ?
          ORDER BY pl.created_at DESC
        `)
        .all(sessionId)
    : db
        .prepare(`
          SELECT pl.*, s.title as session_title, f.name as factory_name, f.department
          FROM prompt_logs pl
          JOIN sessions s ON pl.session_id = s.id
          JOIN factories f ON s.factory_id = f.id
          ORDER BY pl.created_at DESC
          LIMIT 100
        `)
        .all();

  const events = sessionId
    ? db
        .prepare(`
          SELECT e.*, s.title as session_title, f.name as factory_name
          FROM events e
          JOIN sessions s ON e.session_id = s.id
          JOIN factories f ON s.factory_id = f.id
          WHERE e.session_id = ?
          ORDER BY e.created_at DESC
        `)
        .all(sessionId)
    : db
        .prepare(`
          SELECT e.*, s.title as session_title, f.name as factory_name
          FROM events e
          JOIN sessions s ON e.session_id = s.id
          JOIN factories f ON s.factory_id = f.id
          ORDER BY e.created_at DESC
          LIMIT 150
        `)
        .all();

  res.json({
    promptLogs: promptLogs.map((p) => ({
      id: p.id,
      sessionId: p.session_id,
      sessionTitle: p.session_title,
      factoryName: p.factory_name,
      department: p.department,
      phaseId: p.phase_id,
      agentSlug: p.agent_slug,
      direction: p.direction,
      targetAgentSlug: p.target_agent_slug,
      provider: p.provider,
      model: p.model,
      systemPrompt: p.system_prompt,
      userPrompt: p.user_prompt,
      assistantOutput: p.assistant_output,
      rawPiJsonl: p.raw_pi_jsonl,
      inputTokens: p.input_tokens,
      outputTokens: p.output_tokens,
      costUsd: p.cost_usd,
      latencyMs: p.latency_ms,
      createdAt: p.created_at,
    })),
    events: events.map((e) => ({
      id: e.id,
      sessionId: e.session_id,
      sessionTitle: e.session_title,
      factoryName: e.factory_name,
      phaseId: e.phase_id,
      parentId: e.parent_id,
      agentSlug: e.agent_slug,
      swimlane: e.swimlane,
      eventType: e.event_type,
      summary: e.summary,
      payload: safeJsonParse(e.payload_json, {}),
      durationMs: e.duration_ms,
      createdAt: e.created_at,
    })),
  });
});

// =========================================================================
// HERDR MULTIPLEXER & PI PANES INSPECTOR
// =========================================================================
app.get('/api/herdr/panes', (_req, res) => {
  res.json({
    runtime: getRuntimeCapabilities(),
    panes: listAllHerdrPanes(80),
  });
});

// =========================================================================
// KPI DASHBOARD & arXiv:2611.22299v1 SELF-IMPROVEMENT EVALUATIONS
// =========================================================================
app.get('/api/analytics', (_req, res) => {
  res.json(getDashboardAnalytics());
});

app.post('/api/factories/:id/evaluate', (req, res) => {
  try {
    const result = runHarnessEvaluation(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/self-improvement/:cycleId/deploy', (req, res) => {
  try {
    const result = deployImprovementPatch(req.params.cycleId);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// =========================================================================
// LEAD FACTORY MANAGER CHAT & /grill-me STATE
// =========================================================================
app.get('/api/lfm/messages', (_req, res) => {
  const messages = db
    .prepare('SELECT * FROM lfm_messages ORDER BY created_at ASC LIMIT 120')
    .all()
    .map((m) => ({
      id: m.id,
      role: m.role,
      skillInvoked: m.skill_invoked,
      content: m.content,
      metadata: safeJsonParse(m.metadata_json, {}),
      createdAt: m.created_at,
    }));

  const activeGrill = db
    .prepare(`SELECT * FROM grill_sessions WHERE status = 'active' ORDER BY updated_at DESC LIMIT 1`)
    .get();

  res.json({
    messages,
    grillState: activeGrill
      ? {
          id: activeGrill.id,
          stage: activeGrill.stage,
          status: activeGrill.status,
          collected: safeJsonParse(activeGrill.collected_json, {}),
        }
      : null,
  });
});

app.post('/api/lfm/prompt', (req, res) => {
  try {
    const { message, factoryContextId } = req.body || {};
    if (!message || !String(message).trim()) return res.status(400).json({ error: 'message is required' });
    const result = handleLfmPrompt({
      message,
      factoryContextId,
      runEvalFn: runHarnessEvaluation,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================================
// SERVE BUILT REACT FRONTEND IN PRODUCTION
// =========================================================================
const distDir = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT || 4310);
app.listen(PORT, '127.0.0.1', () => {
  console.log(`[SIAH Factory API] listening on http://127.0.0.1:${PORT}`);
});
