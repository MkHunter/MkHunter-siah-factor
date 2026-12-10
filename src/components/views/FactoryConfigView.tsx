import React, { useState } from 'react';
import { Sliders, Shield, Plus, Trash2, ArrowRight, Save, FileCode2, GitBranch } from 'lucide-react';
import { Factory, ModelSpec, SubAgent } from '../../types';
import { ModelFuzzySelect, ALLOWED_AGENT_PROVIDERS } from '../ModelFuzzySelect';

interface FactoryConfigViewProps {
  section: 'agents' | 'process' | 'settings';
  factory: Factory | null;
  models: ModelSpec[];
  onSelectAgent: (agent: SubAgent) => void;
  onAddAgent: (factoryId: string, agent: any) => Promise<void>;
  onDeleteAgent: (agentId: string) => Promise<void>;
  onUpdateFactory: (factoryId: string, patch: any) => Promise<void>;
  onUpdateHandoff: (handoffId: string, patch: any) => Promise<void>;
}

export const FactoryConfigView: React.FC<FactoryConfigViewProps> = ({
  section,
  factory,
  models,
  onSelectAgent,
  onAddAgent,
  onDeleteAgent,
  onUpdateFactory,
  onUpdateHandoff,
}) => {
  const [newAgentName, setNewAgentName] = useState('');
  const [newAgentRole, setNewAgentRole] = useState('');
  const [newAgentTools, setNewAgentTools] = useState('read');
  const [newAgentMcps, setNewAgentMcps] = useState('');
  const [newAgentModel, setNewAgentModel] = useState({ provider: 'anthropic', model: 'claude-sonnet-5-5' });

  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [deptDraft, setDeptDraft] = useState<string | null>(null);
  const [descDraft, setDescDraft] = useState<string | null>(null);
  const [budgetDraft, setBudgetDraft] = useState<string | null>(null);
  const [tokenLimitDraft, setTokenLimitDraft] = useState<string | null>(null);
  const [sopsDraft, setSopsDraft] = useState<string | null>(null);

  if (!factory) return null;

  const agentById = new Map(factory.subAgents.map((a) => [a.id, a]));

  return (
    <div className="w-full h-full overflow-y-auto p-4 pb-28 space-y-4 bg-[#07090e]">
      {/* SECTION: AGENTS & ISOLATED TOOLING */}
      {section === 'agents' && (
        <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-4 space-y-3">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-emerald-400" />
              Agents & Tooling Isolation — {factory.name}
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Click any sub-agent row to open its full Pi model, isolated tools, MCP servers, skills, and system prompt editor in the right details panel.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-900/90 text-[10px] uppercase font-mono text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-3 py-2">Stage / Sub-Agent</th>
                  <th className="px-3 py-2">Model (Pi)</th>
                  <th className="px-3 py-2">Isolated Tools (--tools)</th>
                  <th className="px-3 py-2">Isolated MCPs</th>
                  <th className="px-3 py-2">Isolated Skills</th>
                  <th className="px-3 py-2">PO Gate</th>
                  <th className="px-3 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {factory.subAgents.map((a, idx) => (
                  <tr
                    key={a.id}
                    onClick={() => onSelectAgent(a)}
                    className="hover:bg-slate-900/60 cursor-pointer transition"
                  >
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-100">
                        {idx + 1}. {a.name}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">
                        {a.slug} • {a.workspaceIsolation}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-indigo-300">
                      {a.provider}/{a.model}
                      <div className="text-[10px] text-slate-500">thinking: {a.thinkingLevel}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {a.allowedTools.map((t) => (
                          <span key={t} className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 font-mono text-[10px] text-cyan-200">
                            {t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {a.mcpServers.length > 0 ? (
                          a.mcpServers.map((m) => (
                            <span key={m} className="px-1.5 py-0.5 rounded bg-fuchsia-500/15 border border-fuchsia-500/30 font-mono text-[10px] text-fuchsia-200">
                              {m}
                            </span>
                          ))
                        ) : (
                          <span className="text-[10px] font-mono text-slate-600">none</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {a.skills.map((s) => (
                          <span key={s} className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 font-mono text-[10px] text-emerald-200">
                            {s}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      {a.approvalRequired ? (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-semibold">
                          Required
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-500">Auto</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => onDeleteAgent(a.id)}
                        className="p-1 text-slate-500 hover:text-rose-400 transition"
                        title="Delete Sub-Agent"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Add New Isolated Sub-Agent */}
          <div className="pt-2 border-t border-slate-800 grid grid-cols-1 md:grid-cols-6 gap-2 text-xs">
            <input
              value={newAgentName}
              onChange={(e) => setNewAgentName(e.target.value)}
              placeholder="New Stage / Agent Name"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-slate-100"
            />
            <input
              value={newAgentRole}
              onChange={(e) => setNewAgentRole(e.target.value)}
              placeholder="Responsibility / SOP Role"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-slate-100"
            />
            <ModelFuzzySelect
              models={models}
              provider={newAgentModel.provider}
              model={newAgentModel.model}
              allowedProviders={ALLOWED_AGENT_PROVIDERS}
              compact
              onChange={(provider, model) => setNewAgentModel({ provider, model })}
            />
            <input
              value={newAgentTools}
              onChange={(e) => setNewAgentTools(e.target.value)}
              placeholder="Isolated tools (csv)"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 font-mono text-cyan-200"
            />
            <input
              value={newAgentMcps}
              onChange={(e) => setNewAgentMcps(e.target.value)}
              placeholder="Isolated MCPs (csv)"
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 font-mono text-fuchsia-200"
            />
            <button
              onClick={async () => {
                if (!newAgentName.trim()) return;
                await onAddAgent(factory.id, {
                  name: newAgentName.trim(),
                  role: newAgentRole.trim() || 'Specialized bounded sub-agent',
                  provider: newAgentModel.provider,
                  model: newAgentModel.model,
                  allowedTools: newAgentTools.split(',').map((s) => s.trim()).filter(Boolean),
                  mcpServers: newAgentMcps.split(',').map((s) => s.trim()).filter(Boolean),
                  skills: ['isolated-sop-skill'],
                });
                setNewAgentName('');
                setNewAgentRole('');
                setNewAgentMcps('');
              }}
              className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Stage Agent
            </button>
          </div>
        </div>
      )}

      {/* SECTION: PROCESS SOPS & HANDOFF PROTOCOLS */}
      {section === 'process' && (
        <>
          <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                <GitBranch className="w-4 h-4" />
                Inter-Agent Handoff Communication Protocols ({factory.handoffs.length})
              </h3>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {factory.handoffs.map((h) => {
                const fromA = agentById.get(h.fromAgentId);
                const toA = agentById.get(h.toAgentId);
                return (
                  <div key={h.id} className="rounded-lg bg-slate-900/70 border border-slate-800 p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-100">
                        <span>{fromA?.name || h.fromAgentId}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span>{toA?.name || h.toAgentId}</span>
                      </div>
                      <select
                        value={h.protocolType}
                        onChange={(e) => onUpdateHandoff(h.id, { protocolType: e.target.value })}
                        className="bg-slate-950 border border-slate-700 rounded px-2 py-0.5 font-mono text-[10px] text-cyan-300"
                      >
                        <option value="typed-json-envelope">typed-json-envelope</option>
                        <option value="human-approval-gate">human-approval-gate</option>
                        <option value="code-disposes">code-disposes</option>
                        <option value="gate-verified-handoff">gate-verified-handoff</option>
                      </select>
                    </div>
                    <div className="font-mono text-[11px] text-indigo-300">
                      Envelope: <strong>{h.envelopeName}</strong> | Gate: <span className="text-emerald-300">{h.deterministicGate}</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {h.requiredFields.map((rf) => (
                        <span key={rf} className="px-1.5 py-0.5 rounded bg-slate-800 font-mono text-[10px] text-slate-300">
                          {rf}
                        </span>
                      ))}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500">
                      Max Retries: {h.maxRetries} • On Failure: {h.onFailure}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                Standard Operating Procedures (SOPs)
              </h3>
              <button
                onClick={async () => {
                  if (sopsDraft !== null) {
                    const parsed = sopsDraft.split('\n').map((l) => l.trim()).filter(Boolean);
                    await onUpdateFactory(factory.id, { sops: parsed });
                    setSopsDraft(null);
                  }
                }}
                className="px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1"
              >
                <Save className="w-3 h-3" /> Save SOPs
              </button>
            </div>
            <textarea
              rows={6}
              value={sopsDraft !== null ? sopsDraft : factory.sops.join('\n')}
              onChange={(e) => setSopsDraft(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 font-mono text-xs text-slate-200 leading-relaxed"
            />
          </div>
        </>
      )}

      {/* SECTION: FACTORY SETTINGS, BUDGET & SYNCED DISK MANIFESTS */}
      {section === 'settings' && (
        <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Sliders className="w-4 h-4" />
              Factory Settings, Budget & Disk Config Sync — {factory.slug}
            </h3>
            <button
              onClick={async () => {
                await onUpdateFactory(factory.id, {
                  name: nameDraft ?? factory.name,
                  department: deptDraft ?? factory.department,
                  description: descDraft ?? factory.description,
                  budgetMonthlyUsd: budgetDraft !== null ? Number(budgetDraft) : factory.budgetMonthlyUsd,
                  tokenLimitSession: tokenLimitDraft !== null ? Number(tokenLimitDraft) : factory.tokenLimitSession,
                });
                setNameDraft(null);
                setDeptDraft(null);
                setDescDraft(null);
                setBudgetDraft(null);
                setTokenLimitDraft(null);
              }}
              className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" /> Save & Sync to Disk
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-[10px] uppercase text-slate-400 font-semibold">Factory Name</label>
              <input
                value={nameDraft ?? factory.name}
                onChange={(e) => setNameDraft(e.target.value)}
                className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase text-slate-400 font-semibold">Department</label>
              <input
                value={deptDraft ?? factory.department}
                onChange={(e) => setDeptDraft(e.target.value)}
                className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase text-slate-400 font-semibold">Monthly Budget Cap (USD)</label>
              <input
                type="number"
                value={budgetDraft ?? factory.budgetMonthlyUsd}
                onChange={(e) => setBudgetDraft(e.target.value)}
                className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 font-mono text-emerald-300"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase text-slate-400 font-semibold">Per-Session Token Ceiling</label>
              <input
                type="number"
                value={tokenLimitDraft ?? factory.tokenLimitSession}
                onChange={(e) => setTokenLimitDraft(e.target.value)}
                className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 font-mono text-cyan-300"
              />
            </div>
            <div className="md:col-span-2">
              <label className="text-[10px] uppercase text-slate-400 font-semibold">Description & Mandate</label>
              <textarea
                rows={3}
                value={descDraft ?? factory.description}
                onChange={(e) => setDescDraft(e.target.value)}
                className="mt-1 w-full bg-slate-900 border border-slate-700 rounded p-2.5 text-slate-200"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800">
            <div className="text-[10px] font-semibold uppercase text-slate-400 mb-1.5 flex items-center gap-1">
              <FileCode2 className="w-3.5 h-3.5" /> Auto-Synced Disk Artifacts
            </div>
            <div className="font-mono text-[11px] text-slate-400 bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1">
              <div>factories/{factory.slug}/factory.yaml</div>
              <div>factories/{factory.slug}/handoffs.json</div>
              <div>factories/{factory.slug}/herdr.session.json</div>
              <div>factories/{factory.slug}/agents/&lt;agent-slug&gt;/pi.config.json</div>
              <div>factories/{factory.slug}/agents/&lt;agent-slug&gt;/mcp.json</div>
              <div>factories/{factory.slug}/agents/&lt;agent-slug&gt;/system-prompt.md</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
