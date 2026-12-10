import { spawnSync } from 'node:child_process';
import { db, makeId, nowIso, safeJsonParse } from '../db.js';
import { detectPiBinary } from './piHarness.js';

let cachedHerdrProbe = null;
export function detectHerdrBinary() {
  if (cachedHerdrProbe) return cachedHerdrProbe;
  try {
    const res = spawnSync('herdr', ['--version'], { encoding: 'utf8', timeout: 1500, shell: false });
    if (res.status === 0) {
      cachedHerdrProbe = { installed: true, version: (res.stdout || '').trim() || 'installed' };
      return cachedHerdrProbe;
    }
  } catch {
    // not installed
  }
  cachedHerdrProbe = {
    installed: false,
    version: null,
    installHint: 'curl -fsSL https://herdr.dev/install.sh | sh && herdr integration install pi',
  };
  return cachedHerdrProbe;
}

export function getRuntimeCapabilities() {
  const pi = detectPiBinary();
  const herdr = detectHerdrBinary();
  return {
    pi,
    herdr,
    activeMode: pi.installed && herdr.installed ? 'herdr-pi-live' : 'herdr-pi-emulated',
    socketProtocol: 'json-rpc-over-unix-socket',
    integrationCommand: 'herdr integration install pi',
  };
}

export function buildHerdrCommands(herdrSessionName, paneId, piCommand) {
  return {
    attachSession: `herdr session attach ${herdrSessionName}`,
    splitPane: `herdr pane split --session ${herdrSessionName} --name ${paneId}`,
    startAgent: `herdr agent start --pane ${paneId} -- ${piCommand}`,
    listAgents: `herdr agent list --session ${herdrSessionName} --json`,
  };
}

export function registerHerdrPane({ sessionId, phaseId, agent, herdrSession, paneId, piCommand, pid, status = 'working' }) {
  const id = makeId('as');
  const ts = nowIso();
  db.prepare(`
    INSERT INTO agent_sessions (
      id, session_id, phase_id, agent_slug, herdr_session, herdr_pane_id,
      pi_command, provider, model, isolated_tools_json, isolated_mcps_json,
      status, pid, started_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    sessionId,
    phaseId,
    agent.slug,
    herdrSession,
    paneId,
    piCommand,
    agent.provider,
    agent.model,
    JSON.stringify(agent.allowedTools || []),
    JSON.stringify(agent.mcpServers || []),
    status,
    pid || null,
    ts,
    ts
  );
  return id;
}

export function updateHerdrPaneStatus(agentSessionId, status, pid = null) {
  const ts = nowIso();
  if (pid !== null) {
    db.prepare('UPDATE agent_sessions SET status = ?, pid = ?, updated_at = ? WHERE id = ?').run(status, pid, ts, agentSessionId);
  } else {
    db.prepare('UPDATE agent_sessions SET status = ?, updated_at = ? WHERE id = ?').run(status, ts, agentSessionId);
  }
}

export function listAllHerdrPanes(limit = 60) {
  const rows = db
    .prepare(`
      SELECT a.*, s.title as session_title, s.status as session_status, f.name as factory_name, f.slug as factory_slug, f.department
      FROM agent_sessions a
      LEFT JOIN sessions s ON a.session_id = s.id
      LEFT JOIN factories f ON s.factory_id = f.id
      ORDER BY a.updated_at DESC
      LIMIT ?
    `)
    .all(limit);

  return rows.map((r) => ({
    id: r.id,
    sessionId: r.session_id,
    sessionTitle: r.session_title,
    sessionStatus: r.session_status,
    factoryName: r.factory_name,
    factorySlug: r.factory_slug,
    department: r.department,
    phaseId: r.phase_id,
    agentSlug: r.agent_slug,
    herdrSession: r.herdr_session,
    herdrPaneId: r.herdr_pane_id,
    piCommand: r.pi_command,
    provider: r.provider,
    model: r.model,
    isolatedTools: safeJsonParse(r.isolated_tools_json, []),
    isolatedMcps: safeJsonParse(r.isolated_mcps_json, []),
    status: r.status,
    pid: r.pid,
    startedAt: r.started_at,
    updatedAt: r.updated_at,
    herdrCommands: buildHerdrCommands(r.herdr_session, r.herdr_pane_id, r.pi_command),
  }));
}
