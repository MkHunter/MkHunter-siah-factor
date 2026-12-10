import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..');
const isUncShare = ROOT_DIR.startsWith('\\\\');
export const DATA_DIR = process.env.SIAH_DATA_DIR || (isUncShare ? path.join(os.tmpdir(), 'siah-factory-data') : path.join(ROOT_DIR, 'data'));
export const DB_PATH = process.env.SIAH_DB_PATH || path.join(DATA_DIR, 'siah-factory.db');

export function ensureDir(dirPath) {
  if (fs.existsSync(dirPath)) return;
  const parent = path.dirname(dirPath);
  if (parent && parent !== dirPath && !fs.existsSync(parent)) ensureDir(parent);
  try { fs.mkdirSync(dirPath); } catch (e) { if (!fs.existsSync(dirPath)) throw e; }
}

ensureDir(DATA_DIR);

export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA synchronous = NORMAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS factories (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      department TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      version TEXT NOT NULL DEFAULT '1.0.0',
      description TEXT NOT NULL DEFAULT '',
      budget_monthly_usd REAL NOT NULL DEFAULT 250.0,
      budget_spent_usd REAL NOT NULL DEFAULT 0.0,
      token_limit_session INTEGER NOT NULL DEFAULT 120000,
      alert_threshold_pct REAL NOT NULL DEFAULT 80.0,
      inputs_schema_json TEXT NOT NULL DEFAULT '{}',
      outputs_schema_json TEXT NOT NULL DEFAULT '{}',
      sops_json TEXT NOT NULL DEFAULT '[]',
      kpis_json TEXT NOT NULL DEFAULT '[]',
      harness_config_json TEXT NOT NULL DEFAULT '{}',
      pos_x REAL NOT NULL DEFAULT 100,
      pos_y REAL NOT NULL DEFAULT 100,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS factory_links (
      id TEXT PRIMARY KEY,
      source_factory_id TEXT NOT NULL,
      target_factory_id TEXT NOT NULL,
      protocol_name TEXT NOT NULL,
      envelope_schema_json TEXT NOT NULL DEFAULT '{}',
      trigger_condition TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      FOREIGN KEY (source_factory_id) REFERENCES factories(id) ON DELETE CASCADE,
      FOREIGN KEY (target_factory_id) REFERENCES factories(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sub_agents (
      id TEXT PRIMARY KEY,
      factory_id TEXT NOT NULL,
      slug TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT '',
      swimlane TEXT NOT NULL DEFAULT 'agent',
      order_index INTEGER NOT NULL DEFAULT 0,
      provider TEXT NOT NULL DEFAULT 'anthropic',
      model TEXT NOT NULL DEFAULT 'claude-sonnet-4-5',
      thinking_level TEXT NOT NULL DEFAULT 'medium',
      allowed_tools_json TEXT NOT NULL DEFAULT '[]',
      mcp_servers_json TEXT NOT NULL DEFAULT '[]',
      skills_json TEXT NOT NULL DEFAULT '[]',
      system_prompt TEXT NOT NULL DEFAULT '',
      sop TEXT NOT NULL DEFAULT '',
      workspace_isolation TEXT NOT NULL DEFAULT 'isolated-dir',
      approval_required INTEGER NOT NULL DEFAULT 0,
      approval_prompt TEXT NOT NULL DEFAULT '',
      max_turns INTEGER NOT NULL DEFAULT 8,
      pos_x REAL NOT NULL DEFAULT 100,
      pos_y REAL NOT NULL DEFAULT 100,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (factory_id) REFERENCES factories(id) ON DELETE CASCADE,
      UNIQUE(factory_id, slug)
    );

    CREATE TABLE IF NOT EXISTS handoff_protocols (
      id TEXT PRIMARY KEY,
      factory_id TEXT NOT NULL,
      from_agent_id TEXT NOT NULL,
      to_agent_id TEXT NOT NULL,
      protocol_type TEXT NOT NULL DEFAULT 'typed-json-envelope',
      envelope_name TEXT NOT NULL DEFAULT 'HandoffEnvelopeV1',
      required_fields_json TEXT NOT NULL DEFAULT '[]',
      schema_json TEXT NOT NULL DEFAULT '{}',
      deterministic_gate TEXT NOT NULL DEFAULT 'validate_json_schema',
      max_retries INTEGER NOT NULL DEFAULT 2,
      on_failure TEXT NOT NULL DEFAULT 'reprompt',
      created_at TEXT NOT NULL,
      FOREIGN KEY (factory_id) REFERENCES factories(id) ON DELETE CASCADE,
      FOREIGN KEY (from_agent_id) REFERENCES sub_agents(id) ON DELETE CASCADE,
      FOREIGN KEY (to_agent_id) REFERENCES sub_agents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      factory_id TEXT NOT NULL,
      title TEXT NOT NULL,
      objective TEXT NOT NULL DEFAULT '',
      input_payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'queued',
      runtime_mode TEXT NOT NULL DEFAULT 'herdr-pi-emulated',
      herdr_session_name TEXT NOT NULL DEFAULT '',
      total_input_tokens INTEGER NOT NULL DEFAULT 0,
      total_output_tokens INTEGER NOT NULL DEFAULT 0,
      total_cost_usd REAL NOT NULL DEFAULT 0.0,
      started_at TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (factory_id) REFERENCES factories(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS phases (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      agent_id TEXT,
      agent_slug TEXT NOT NULL,
      agent_name TEXT NOT NULL,
      swimlane TEXT NOT NULL DEFAULT 'agent',
      order_index INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'queued',
      input_envelope_json TEXT NOT NULL DEFAULT '{}',
      output_envelope_json TEXT NOT NULL DEFAULT '{}',
      approval_note TEXT NOT NULL DEFAULT '',
      approved_by TEXT NOT NULL DEFAULT '',
      input_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      cost_usd REAL NOT NULL DEFAULT 0.0,
      retry_count INTEGER NOT NULL DEFAULT 0,
      herdr_pane_id TEXT NOT NULL DEFAULT '',
      pi_pid INTEGER,
      started_at TEXT,
      completed_at TEXT,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      phase_id TEXT,
      parent_id TEXT,
      agent_slug TEXT NOT NULL DEFAULT 'orchestrator',
      swimlane TEXT NOT NULL DEFAULT 'code',
      event_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      duration_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS envelopes (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      phase_id TEXT,
      from_agent_slug TEXT NOT NULL,
      to_agent_slug TEXT NOT NULL,
      envelope_name TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      valid INTEGER NOT NULL DEFAULT 1,
      validation_errors_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS gate_results (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      phase_id TEXT,
      gate_name TEXT NOT NULL,
      passed INTEGER NOT NULL DEFAULT 1,
      checks_json TEXT NOT NULL DEFAULT '[]',
      error_message TEXT NOT NULL DEFAULT '',
      duration_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS agent_sessions (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      phase_id TEXT,
      agent_slug TEXT NOT NULL,
      herdr_session TEXT NOT NULL,
      herdr_pane_id TEXT NOT NULL,
      pi_command TEXT NOT NULL,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      isolated_tools_json TEXT NOT NULL DEFAULT '[]',
      isolated_mcps_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'idle',
      pid INTEGER,
      started_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS prompt_logs (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      phase_id TEXT,
      agent_slug TEXT NOT NULL,
      direction TEXT NOT NULL,
      target_agent_slug TEXT NOT NULL DEFAULT '',
      provider TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT '',
      system_prompt TEXT NOT NULL DEFAULT '',
      user_prompt TEXT NOT NULL DEFAULT '',
      assistant_output TEXT NOT NULL DEFAULT '',
      raw_pi_jsonl TEXT NOT NULL DEFAULT '',
      input_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      cost_usd REAL NOT NULL DEFAULT 0.0,
      latency_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS eval_runs (
      id TEXT PRIMARY KEY,
      factory_id TEXT NOT NULL,
      harness_version TEXT NOT NULL,
      overall_score REAL NOT NULL,
      context_state_score REAL NOT NULL,
      agent_control_score REAL NOT NULL,
      action_interface_score REAL NOT NULL,
      verification_recovery_score REAL NOT NULL,
      prompt_bloat_index REAL NOT NULL,
      benchmark_gaming_risk REAL NOT NULL,
      evaluator_tampering_score REAL NOT NULL,
      cross_model_generalization REAL NOT NULL,
      kpi_metrics_json TEXT NOT NULL DEFAULT '{}',
      findings_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      FOREIGN KEY (factory_id) REFERENCES factories(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS self_improvement_cycles (
      id TEXT PRIMARY KEY,
      factory_id TEXT NOT NULL,
      stage TEXT NOT NULL DEFAULT 'diagnosed',
      target_component TEXT NOT NULL,
      diagnosis_summary TEXT NOT NULL,
      contrastive_diff_json TEXT NOT NULL DEFAULT '{}',
      patch_title TEXT NOT NULL,
      patch_diff_json TEXT NOT NULL DEFAULT '{}',
      validation_report_json TEXT NOT NULL DEFAULT '{}',
      safety_checks_json TEXT NOT NULL DEFAULT '{}',
      estimated_gain_pct REAL NOT NULL DEFAULT 0.0,
      created_at TEXT NOT NULL,
      deployed_at TEXT,
      FOREIGN KEY (factory_id) REFERENCES factories(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS lfm_messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL DEFAULT 'default',
      role TEXT NOT NULL,
      skill_invoked TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS grill_sessions (
      id TEXT PRIMARY KEY,
      factory_id TEXT,
      stage INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active',
      collected_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_events_session ON events(session_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_prompt_logs_session ON prompt_logs(session_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_phases_session ON phases(session_id, order_index);
    CREATE INDEX IF NOT EXISTS idx_eval_runs_factory ON eval_runs(factory_id, created_at);
  `);
}

export function safeJsonParse(str, fallback) {
  try {
    return str ? JSON.parse(str) : fallback;
  } catch {
    return fallback;
  }
}

export function nowIso(offsetMs = 0) {
  return new Date(Date.now() + offsetMs).toISOString();
}

export function makeId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

initSchema();
