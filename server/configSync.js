import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { db, ROOT_DIR, safeJsonParse, ensureDir } from './db.js';

export const FACTORIES_DIR = path.join(ROOT_DIR, 'factories');

export function loadFactoryFull(factoryId) {
  const f = db.prepare('SELECT * FROM factories WHERE id = ?').get(factoryId);
  if (!f) return null;

  const subAgents = db
    .prepare('SELECT * FROM sub_agents WHERE factory_id = ? ORDER BY order_index ASC')
    .all(factoryId)
    .map((a) => ({
      id: a.id,
      factoryId: a.factory_id,
      slug: a.slug,
      name: a.name,
      role: a.role,
      swimlane: a.swimlane,
      orderIndex: a.order_index,
      provider: a.provider,
      model: a.model,
      thinkingLevel: a.thinking_level,
      allowedTools: safeJsonParse(a.allowed_tools_json, []),
      mcpServers: safeJsonParse(a.mcp_servers_json, []),
      skills: safeJsonParse(a.skills_json, []),
      systemPrompt: a.system_prompt,
      sop: a.sop,
      workspaceIsolation: a.workspace_isolation,
      approvalRequired: Boolean(a.approval_required),
      approvalPrompt: a.approval_prompt,
      maxTurns: a.max_turns,
      posX: a.pos_x,
      posY: a.pos_y,
      createdAt: a.created_at,
      updatedAt: a.updated_at,
    }));

  const handoffs = db
    .prepare('SELECT * FROM handoff_protocols WHERE factory_id = ?')
    .all(factoryId)
    .map((h) => ({
      id: h.id,
      factoryId: h.factory_id,
      fromAgentId: h.from_agent_id,
      toAgentId: h.to_agent_id,
      protocolType: h.protocol_type,
      envelopeName: h.envelope_name,
      requiredFields: safeJsonParse(h.required_fields_json, []),
      schema: safeJsonParse(h.schema_json, {}),
      deterministicGate: h.deterministic_gate,
      maxRetries: h.max_retries,
      onFailure: h.on_failure,
      createdAt: h.created_at,
    }));

  return {
    id: f.id,
    slug: f.slug,
    name: f.name,
    department: f.department,
    status: f.status,
    version: f.version,
    description: f.description,
    budgetMonthlyUsd: f.budget_monthly_usd,
    budgetSpentUsd: f.budget_spent_usd,
    tokenLimitSession: f.token_limit_session,
    alertThresholdPct: f.alert_threshold_pct,
    inputsSchema: safeJsonParse(f.inputs_schema_json, {}),
    outputsSchema: safeJsonParse(f.outputs_schema_json, {}),
    sops: safeJsonParse(f.sops_json, []),
    kpis: safeJsonParse(f.kpis_json, []),
    harnessConfig: safeJsonParse(f.harness_config_json, {}),
    posX: f.pos_x,
    posY: f.pos_y,
    createdAt: f.created_at,
    updatedAt: f.updated_at,
    subAgents,
    handoffs,
  };
}

/**
 * Materializes isolated on-disk configuration artifacts for a factory:
 * - factories/<slug>/factory.yaml
 * - factories/<slug>/handoffs.json
 * - factories/<slug>/herdr.session.json
 * - factories/<slug>/agents/<agent-slug>/pi.config.json
 * - factories/<slug>/agents/<agent-slug>/mcp.json
 * - factories/<slug>/agents/<agent-slug>/system-prompt.md
 */
export function syncFactoryToDisk(factoryId) {
  const factory = loadFactoryFull(factoryId);
  if (!factory) return null;

  const dir = path.join(FACTORIES_DIR, factory.slug);
  const agentsDir = path.join(dir, 'agents');
  ensureDir(agentsDir);

  const idToSlug = new Map(factory.subAgents.map((a) => [a.id, a.slug]));

  const factoryYamlObj = {
    id: factory.id,
    slug: factory.slug,
    name: factory.name,
    department: factory.department,
    version: factory.version,
    status: factory.status,
    description: factory.description,
    runtime: {
      harness: 'pi',
      multiplexer: 'herdr',
      executionMode: 'bounded-phase-dag',
    },
    budget: {
      monthlyCapUsd: factory.budgetMonthlyUsd,
      spentUsd: factory.budgetSpentUsd,
      sessionTokenLimit: factory.tokenLimitSession,
      alertThresholdPct: factory.alertThresholdPct,
    },
    harnessComponents: factory.harnessConfig,
    inputs: factory.inputsSchema,
    outputs: factory.outputsSchema,
    sops: factory.sops,
    kpis: factory.kpis,
    subAgents: factory.subAgents.map((a) => ({
      slug: a.slug,
      name: a.name,
      role: a.role,
      swimlane: a.swimlane,
      provider: a.provider,
      model: a.model,
      thinkingLevel: a.thinkingLevel,
      workspaceIsolation: a.workspaceIsolation,
      allowedTools: a.allowedTools,
      mcpServers: a.mcpServers,
      skills: a.skills,
      approvalRequired: a.approvalRequired,
      maxTurns: a.maxTurns,
    })),
  };

  fs.writeFileSync(path.join(dir, 'factory.yaml'), yaml.dump(factoryYamlObj, { lineWidth: 110 }), 'utf8');

  const handoffsPayload = factory.handoffs.map((h) => ({
    id: h.id,
    from: idToSlug.get(h.fromAgentId) || h.fromAgentId,
    to: idToSlug.get(h.toAgentId) || h.toAgentId,
    protocolType: h.protocolType,
    envelopeName: h.envelopeName,
    requiredFields: h.requiredFields,
    deterministicGate: h.deterministicGate,
    maxRetries: h.maxRetries,
    onFailure: h.onFailure,
  }));
  fs.writeFileSync(path.join(dir, 'handoffs.json'), JSON.stringify(handoffsPayload, null, 2), 'utf8');

  if (factory.harnessConfig?.classifiers) {
    fs.writeFileSync(
      path.join(dir, 'classifiers.json'),
      JSON.stringify(
        {
          topology: factory.harnessConfig.topology || 'standard',
          branches: factory.harnessConfig.branches || [],
          classifiers: factory.harnessConfig.classifiers,
        },
        null,
        2
      ),
      'utf8'
    );
  }

  const herdrSpec = {
    sessionName: `siah-${factory.slug}`,
    integration: 'pi',
    panes: factory.subAgents.map((a, idx) => ({
      paneId: `pane-${idx + 1}-${a.slug}`,
      agentSlug: a.slug,
      workdir: `factories/${factory.slug}/agents/${a.slug}`,
      command: `pi --mode json --provider ${a.provider} --model ${a.model}:${a.thinkingLevel} --tools ${a.allowedTools.join(',') || 'read'} --system-prompt ./system-prompt.md`,
    })),
  };
  fs.writeFileSync(path.join(dir, 'herdr.session.json'), JSON.stringify(herdrSpec, null, 2), 'utf8');

  for (const agent of factory.subAgents) {
    const aDir = path.join(agentsDir, agent.slug);
    ensureDir(path.join(aDir, 'skills'));

    const piConfig = {
      harness: 'pi',
      agentSlug: agent.slug,
      provider: agent.provider,
      model: agent.model,
      thinkingLevel: agent.thinkingLevel,
      mode: 'json',
      tools: agent.allowedTools,
      maxTurns: agent.maxTurns,
      workspaceIsolation: agent.workspaceIsolation,
      skills: agent.skills,
      isolationBoundary: {
        allowCrossAgentMcp: false,
        allowCrossAgentTools: false,
        envelopeOnlyHandoff: true,
      },
    };
    fs.writeFileSync(path.join(aDir, 'pi.config.json'), JSON.stringify(piConfig, null, 2), 'utf8');

    const mcpManifest = {
      isolatedForAgent: agent.slug,
      mcpServers: Object.fromEntries(
        agent.mcpServers.map((srv) => [
          srv,
          {
            transport: 'stdio',
            scope: 'isolated-agent-only',
            readOnly: srv.includes('-ro') || srv.includes('read'),
          },
        ])
      ),
    };
    fs.writeFileSync(path.join(aDir, 'mcp.json'), JSON.stringify(mcpManifest, null, 2), 'utf8');
    fs.writeFileSync(path.join(aDir, 'system-prompt.md'), agent.systemPrompt || `# ${agent.name}\n${agent.role}\n`, 'utf8');
  }

  return dir;
}

export function loadBaseTemplate() {
  const tplPath = path.join(FACTORIES_DIR, 'base-template', 'factory.yaml');
  if (!fs.existsSync(tplPath)) return null;
  return yaml.load(fs.readFileSync(tplPath, 'utf8'));
}
