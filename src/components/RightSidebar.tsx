import React, { useEffect, useState } from 'react';
import {
  Bot,
  ScrollText,
  Sliders,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
  PanelRightOpen,
  Terminal,
  ArrowRightLeft,
  Clock,
  Cpu,
  Layers,
} from 'lucide-react';
import {
  GrillState,
  LfmMessage,
  ModelSpec,
  RightPanelMode,
  SessionDetail,
  SubAgent,
} from '../types';
import { ModelFuzzySelect, ALLOWED_AGENT_PROVIDERS } from './ModelFuzzySelect';

interface RightSidebarProps {
  collapsed: boolean;
  onExpand: () => void;
  mode: RightPanelMode;
  onSelectMode: (m: RightPanelMode) => void;
  activeSession: SessionDetail | null;
  focusedPhaseId: string | null;
  onClearPhaseFilter: () => void;
  selectedAgent: SubAgent | null;
  models: ModelSpec[];
  lfmMessages: LfmMessage[];
  grillState: GrillState | null;
  showAgentConfigTab: boolean;
  onSaveAgent: (agentId: string, patch: Partial<SubAgent>) => Promise<void>;
  onResolveApproval: (sessionId: string, phaseId: string, decision: 'approve' | 'revise' | 'reject', note: string) => Promise<void>;
  onQuickLfmPrompt: (prompt: string) => void;
}

const GRILL_STAGE_LABELS = [
  '1. Dept & Trigger',
  '2. SOP & PO Gates',
  '3. Models & Roster',
  '4. Tool/MCP Isolation',
  '5. Handoff Contracts',
  '6. Budget & KPIs',
];

export const RightSidebar: React.FC<RightSidebarProps> = ({
  collapsed,
  onExpand,
  mode,
  onSelectMode,
  activeSession,
  focusedPhaseId,
  onClearPhaseFilter,
  selectedAgent,
  models,
  lfmMessages,
  grillState,
  showAgentConfigTab,
  onSaveAgent,
  onResolveApproval,
  onQuickLfmPrompt,
}) => {
  const [traceSubTab, setTraceSubTab] = useState<'events' | 'prompts' | 'envelopes'>('events');
  const [approvalNote, setApprovalNote] = useState('');
  const [saving, setSaving] = useState(false);

  const [draft, setDraft] = useState<{
    name: string;
    role: string;
    provider: string;
    model: string;
    thinkingLevel: string;
    allowedTools: string;
    mcpServers: string;
    skills: string;
    systemPrompt: string;
    approvalRequired: boolean;
    approvalPrompt: string;
  } | null>(null);

  useEffect(() => {
    if (selectedAgent) {
      setDraft({
        name: selectedAgent.name,
        role: selectedAgent.role,
        provider: selectedAgent.provider,
        model: selectedAgent.model,
        thinkingLevel: selectedAgent.thinkingLevel,
        allowedTools: (selectedAgent.allowedTools || []).join(', '),
        mcpServers: (selectedAgent.mcpServers || []).join(', '),
        skills: (selectedAgent.skills || []).join(', '),
        systemPrompt: selectedAgent.systemPrompt,
        approvalRequired: selectedAgent.approvalRequired,
        approvalPrompt: selectedAgent.approvalPrompt || '',
      });
    } else {
      setDraft(null);
    }
  }, [selectedAgent]);

  if (collapsed) {
    return (
      <button
        onClick={onExpand}
        title="Expand Right Details Panel"
        className="fixed right-0 top-1/2 -translate-y-1/2 z-30 bg-[#0d1320] hover:bg-slate-800 border border-r-0 border-slate-700/80 rounded-l-lg px-1.5 py-3 text-slate-400 hover:text-cyan-300 shadow-lg transition"
      >
        <PanelRightOpen className="w-4 h-4" />
      </button>
    );
  }

  const focusedPhase =
    (focusedPhaseId && activeSession?.phases.find((p) => p.id === focusedPhaseId)) || null;

  const pendingPhase =
    focusedPhase?.status === 'awaiting_approval'
      ? focusedPhase
      : activeSession?.phases.find((p) => p.status === 'awaiting_approval') || null;

  const filteredEvents = activeSession
    ? focusedPhaseId
      ? activeSession.events.filter((e) => e.phaseId === focusedPhaseId || !e.phaseId)
      : activeSession.events
    : [];

  const filteredPrompts = activeSession
    ? focusedPhaseId
      ? activeSession.promptLogs.filter((p) => p.phaseId === focusedPhaseId)
      : activeSession.promptLogs
    : [];

  const filteredEnvelopes = activeSession
    ? focusedPhaseId
      ? activeSession.envelopes.filter((e) => e.phaseId === focusedPhaseId)
      : activeSession.envelopes
    : [];

  const filteredGates = activeSession
    ? focusedPhaseId
      ? activeSession.gateResults.filter((g) => g.phaseId === focusedPhaseId)
      : activeSession.gateResults
    : [];

  const handleSave = async () => {
    if (!selectedAgent || !draft) return;
    setSaving(true);
    try {
      await onSaveAgent(selectedAgent.id, {
        name: draft.name,
        role: draft.role,
        provider: draft.provider,
        model: draft.model,
        thinkingLevel: draft.thinkingLevel,
        allowedTools: draft.allowedTools.split(',').map((s) => s.trim()).filter(Boolean),
        mcpServers: draft.mcpServers.split(',').map((s) => s.trim()).filter(Boolean),
        skills: draft.skills.split(',').map((s) => s.trim()).filter(Boolean),
        systemPrompt: draft.systemPrompt,
        approvalRequired: draft.approvalRequired,
        approvalPrompt: draft.approvalPrompt,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <aside className="w-[380px] shrink-0 bg-[#0a0e16] border-l border-slate-800/90 flex flex-col overflow-hidden z-20">
      {/* Right Details Header Tabs */}
      <div className="h-9 shrink-0 border-b border-slate-800/90 flex items-center px-1.5 gap-1 bg-[#080b12]">
        <button
          onClick={() => onSelectMode('trace')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1 rounded text-xs font-medium transition ${
            mode === 'trace' ? 'bg-slate-800 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ScrollText className="w-3.5 h-3.5" />
          <span>Live Trace</span>
        </button>

        <button
          onClick={() => onSelectMode('grill')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1 rounded text-xs font-medium transition ${
            mode === 'grill' ? 'bg-slate-800 text-fuchsia-300' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Bot className="w-3.5 h-3.5" />
          <span>LFM / Grill</span>
          {grillState?.status === 'active' && (
            <span className="px-1 py-0.2 rounded bg-fuchsia-500/25 text-fuchsia-300 text-[9px] font-mono">
              {grillState.stage}/6
            </span>
          )}
        </button>

        {showAgentConfigTab && (
          <button
            onClick={() => onSelectMode('agent-config')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1 rounded text-xs font-medium transition ${
              mode === 'agent-config' ? 'bg-slate-800 text-indigo-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Agent</span>
          </button>
        )}
      </div>

      {/* MODE 1: REAL-TIME SESSION & STAGE TRACE LOG */}
      {mode === 'trace' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {!activeSession ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Click any session card in the Kanban board, Gantt bar, Graph stage, or Left Panel to inspect its real-time trace log.
            </div>
          ) : (
            <>
              {/* Active Session + Focused Stage Banner */}
              <div className="p-3 border-b border-slate-800/80 bg-[#090d16] space-y-2 shrink-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-100 truncate">{activeSession.title}</div>
                    <div className="text-[10px] font-mono text-slate-400 mt-0.5 flex items-center gap-2">
                      <span>{activeSession.herdrSessionName}</span>
                      <span>•</span>
                      <span className="text-emerald-400">${activeSession.totalCostUsd.toFixed(4)}</span>
                    </div>
                  </div>
                  <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 shrink-0 uppercase">
                    {activeSession.status}
                  </span>
                </div>

                {/* Stage Scope Filter Pill */}
                <div className="flex items-center justify-between gap-2">
                  {focusedPhase ? (
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/40 text-cyan-200 truncate">
                        Stage {focusedPhase.orderIndex + 1}: {focusedPhase.agentName}
                      </span>
                      <button
                        onClick={onClearPhaseFilter}
                        className="text-[10px] text-slate-400 hover:text-white underline shrink-0"
                      >
                        Show all stages
                      </button>
                    </div>
                  ) : (
                    <span className="text-[10px] font-mono text-slate-400">
                      Showing full session trace ({activeSession.phases.length} stages)
                    </span>
                  )}
                </div>

                {/* Sub-tabs: Events | Prompts | Envelopes & Gates */}
                <div className="grid grid-cols-3 gap-1 bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-[11px]">
                  <button
                    onClick={() => setTraceSubTab('events')}
                    className={`py-1 rounded font-medium transition ${
                      traceSubTab === 'events' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Events ({filteredEvents.length})
                  </button>
                  <button
                    onClick={() => setTraceSubTab('prompts')}
                    className={`py-1 rounded font-medium transition ${
                      traceSubTab === 'prompts' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Prompts ({filteredPrompts.length})
                  </button>
                  <button
                    onClick={() => setTraceSubTab('envelopes')}
                    className={`py-1 rounded font-medium transition ${
                      traceSubTab === 'envelopes' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Gates ({filteredEnvelopes.length + filteredGates.length})
                  </button>
                </div>
              </div>

              {/* Scrollable Trace Body */}
              <div className="flex-1 overflow-y-auto p-3 space-y-3 pb-24">
                {/* Inline Mid-Way Approval Card if Paused */}
                {pendingPhase && (
                  <div className="rounded-xl bg-amber-950/30 border border-amber-500/50 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-amber-300 uppercase">Mid-Way PO Approval Gate</span>
                      <span className="text-[10px] font-mono text-amber-200/80">{pendingPhase.agentName}</span>
                    </div>
                    <pre className="text-[10px] font-mono bg-[#06080d] border border-amber-500/25 rounded p-2 overflow-x-auto max-h-32 text-amber-100/90">
                      {JSON.stringify(pendingPhase.outputEnvelope, null, 2)}
                    </pre>
                    <textarea
                      value={approvalNote}
                      onChange={(e) => setApprovalNote(e.target.value)}
                      placeholder="Optional PO approval or revision feedback..."
                      rows={2}
                      className="w-full bg-[#070a11] border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                    />
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        onClick={async () => {
                          await onResolveApproval(activeSession.id, pendingPhase.id, 'approve', approvalNote);
                          setApprovalNote('');
                        }}
                        className="flex items-center justify-center gap-1 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        onClick={async () => {
                          await onResolveApproval(activeSession.id, pendingPhase.id, 'revise', approvalNote);
                          setApprovalNote('');
                        }}
                        className="flex items-center justify-center gap-1 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-semibold"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Revise
                      </button>
                      <button
                        onClick={async () => {
                          await onResolveApproval(activeSession.id, pendingPhase.id, 'reject', approvalNote);
                          setApprovalNote('');
                        }}
                        className="flex items-center justify-center gap-1 py-1.5 rounded bg-rose-700 hover:bg-rose-600 text-white text-[11px] font-semibold"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                )}

                {/* SUB-TAB 1: REAL-TIME EVENTS STREAM */}
                {traceSubTab === 'events' && (
                  <div className="space-y-1.5">
                    {filteredEvents.length === 0 ? (
                      <div className="text-xs text-slate-500 text-center py-6">
                        No trace events logged yet for this stage.
                      </div>
                    ) : (
                      filteredEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="rounded-lg bg-slate-900/75 border border-slate-800 p-2.5 space-y-1 text-[11px]"
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className={`px-1.5 py-0.2 rounded ${
                                  ev.swimlane === 'code'
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : ev.swimlane === 'engineer'
                                    ? 'bg-amber-500/15 text-amber-300'
                                    : 'bg-cyan-500/15 text-cyan-300'
                                }`}
                              >
                                {ev.eventType}
                              </span>
                              <span className="text-slate-300 truncate">{ev.agentSlug}</span>
                            </div>
                            <span className="text-slate-500 shrink-0">
                              {new Date(ev.createdAt).toLocaleTimeString()}
                            </span>
                          </div>
                          <div className="text-slate-200 leading-snug">{ev.summary}</div>
                          {ev.durationMs > 0 && (
                            <div className="text-[10px] font-mono text-slate-500 flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5" /> {ev.durationMs}ms
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* SUB-TAB 2: VERBATIM SYSTEM/USER PROMPTS & RAW PI JSONL */}
                {traceSubTab === 'prompts' && (
                  <div className="space-y-3">
                    {filteredPrompts.length === 0 ? (
                      <div className="text-xs text-slate-500 text-center py-6">
                        No LLM prompt calls recorded for this stage yet.
                      </div>
                    ) : (
                      filteredPrompts.map((pl) => (
                        <div key={pl.id} className="rounded-xl bg-[#0d1320] border border-slate-800 overflow-hidden space-y-2 p-2.5">
                          <div className="flex items-center justify-between gap-1 text-[10px] font-mono border-b border-slate-800 pb-1.5">
                            <span className="text-cyan-300 font-semibold flex items-center gap-1">
                              <ArrowRightLeft className="w-3 h-3" /> {pl.agentSlug}
                            </span>
                            <span className="text-indigo-300">{pl.provider}/{pl.model}</span>
                          </div>
                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                            <span className="flex items-center gap-1">
                              <Cpu className="w-3 h-3 text-cyan-400" /> {pl.inputTokens} in / {pl.outputTokens} out
                            </span>
                            <span>{pl.latencyMs}ms • <strong className="text-emerald-400">${pl.costUsd.toFixed(4)}</strong></span>
                          </div>

                          <div>
                            <div className="text-[9.5px] font-mono uppercase text-indigo-300 mb-0.5">System Prompt</div>
                            <pre className="text-[10.5px] font-mono bg-[#06080d] border border-slate-800 rounded p-2 whitespace-pre-wrap text-slate-300 max-h-28 overflow-y-auto">
                              {pl.systemPrompt}
                            </pre>
                          </div>

                          <div>
                            <div className="text-[9.5px] font-mono uppercase text-cyan-300 mb-0.5">User / Handoff Prompt</div>
                            <pre className="text-[10.5px] font-mono bg-[#06080d] border border-slate-800 rounded p-2 whitespace-pre-wrap text-slate-200 max-h-28 overflow-y-auto">
                              {pl.userPrompt}
                            </pre>
                          </div>

                          <div>
                            <div className="text-[9.5px] font-mono uppercase text-emerald-300 mb-0.5">Assistant Envelope Output</div>
                            <pre className="text-[10.5px] font-mono bg-[#06080d] border border-emerald-500/20 rounded p-2 whitespace-pre-wrap text-emerald-100 max-h-32 overflow-y-auto">
                              {pl.assistantOutput}
                            </pre>
                          </div>

                          <details className="text-[10px] font-mono text-slate-400">
                            <summary className="cursor-pointer hover:text-slate-200 flex items-center gap-1">
                              <Terminal className="w-3 h-3" /> Raw Pi JSONL Stream
                            </summary>
                            <pre className="mt-1 bg-[#05070c] border border-slate-800 rounded p-2 whitespace-pre-wrap text-[9.5px] text-slate-400 overflow-x-auto">
                              {pl.rawPiJsonl}
                            </pre>
                          </details>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* SUB-TAB 3: TYPED ENVELOPES & DETERMINISTIC CODE GATES */}
                {traceSubTab === 'envelopes' && (
                  <div className="space-y-3">
                    {filteredGates.map((g) => (
                      <div key={g.id} className="rounded-lg bg-slate-900/80 border border-slate-800 p-2.5 space-y-1.5 text-[11px]">
                        <div className="flex items-center justify-between font-mono">
                          <span className="font-semibold text-slate-100">{g.gateName}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded ${g.passed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                            {g.passed ? 'PASS' : 'FAIL'} ({g.durationMs}ms)
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {g.checks.map((c, idx) => (
                            <span
                              key={idx}
                              className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded ${c.ok ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30' : 'bg-rose-950/60 text-rose-300 border border-rose-500/30'}`}
                            >
                              {c.ok ? '✓' : '✗'} {c.check}
                            </span>
                          ))}
                        </div>
                        {g.errorMessage && <div className="text-[10px] text-rose-300 font-mono">{g.errorMessage}</div>}
                      </div>
                    ))}

                    {filteredEnvelopes.map((env) => (
                      <div key={env.id} className="rounded-lg bg-slate-900/80 border border-slate-800 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-mono">
                          <span className="text-cyan-300 font-semibold flex items-center gap-1">
                            <Layers className="w-3 h-3" /> {env.envelopeName}
                          </span>
                          <span className="text-slate-400">
                            {env.fromAgentSlug} → {env.toAgentSlug}
                          </span>
                        </div>
                        <pre className="text-[10px] font-mono bg-[#06080d] border border-slate-800 rounded p-2 overflow-x-auto max-h-40 text-slate-200">
                          {JSON.stringify(env.payload, null, 2)}
                        </pre>
                      </div>
                    ))}

                    {filteredGates.length === 0 && filteredEnvelopes.length === 0 && (
                      <div className="text-xs text-slate-500 text-center py-6">
                        No typed envelopes or deterministic code gate checks yet for this stage.
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* MODE 2: LEAD FACTORY MANAGER & /grill-me CHAT WINDOW */}
      {mode === 'grill' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {grillState?.status === 'active' ? (
            <div className="p-2.5 bg-fuchsia-950/30 border-b border-fuchsia-500/35 shrink-0">
              <div className="flex items-center justify-between text-[11px] font-semibold text-fuchsia-300 mb-1.5">
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  Creating New Factory — /grill-me {grillState.stage}/6
                </span>
                <button
                  onClick={() => onQuickLfmPrompt('fast-track')}
                  className="text-[10px] px-2 py-0.5 rounded bg-fuchsia-500/25 hover:bg-fuchsia-500/40 border border-fuchsia-400/50 text-fuchsia-100"
                >
                  Fast-Track Build
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {GRILL_STAGE_LABELS.map((lbl, idx) => {
                  const s = idx + 1;
                  const done = s < grillState.stage;
                  const cur = s === grillState.stage;
                  return (
                    <div
                      key={lbl}
                      className={`text-[9px] px-1.5 py-0.5 rounded border truncate ${
                        cur
                          ? 'bg-fuchsia-500/25 border-fuchsia-400 text-fuchsia-100 font-semibold'
                          : done
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                          : 'bg-slate-900/60 border-slate-800 text-slate-500'
                      }`}
                    >
                      {lbl}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="p-2.5 bg-slate-900/70 border-b border-slate-800 flex items-center justify-between text-[11px] shrink-0">
              <span className="text-slate-300 font-medium">Lead Factory Manager Agent</span>
              <button
                onClick={() => onQuickLfmPrompt('/grill-me')}
                className="px-2 py-0.5 rounded bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border border-fuchsia-500/40 text-fuchsia-300 text-[10px] font-semibold"
              >
                Start /grill-me
              </button>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 pb-24">
            {lfmMessages.map((m) => (
              <div
                key={m.id}
                className={`rounded-xl p-2.5 text-xs leading-relaxed border ${
                  m.role === 'user'
                    ? 'bg-cyan-950/35 border-cyan-500/30 text-cyan-50 ml-4'
                    : 'bg-slate-900/85 border-slate-800 text-slate-200 mr-2'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] mb-1">
                  <span className={m.role === 'user' ? 'text-cyan-400 font-semibold' : 'text-fuchsia-300 font-semibold'}>
                    {m.role === 'user' ? 'Product Owner' : 'Lead Factory Manager'}
                  </span>
                  {m.skillInvoked && (
                    <span className="font-mono text-[9px] px-1.5 py-0.2 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                      /{m.skillInvoked}
                    </span>
                  )}
                </div>
                <div className="whitespace-pre-wrap break-words text-[11.5px]">{m.content}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODE 3: PI AGENT CONFIG EDITOR (Only accessed from Bottom-Left Cog -> Agents & Tooling) */}
      {mode === 'agent-config' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3 pb-24">
          {selectedAgent && draft ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <div>
                  <div className="text-[10px] font-mono uppercase text-cyan-400 flex items-center gap-1">
                    <Shield className="w-3 h-3" /> Isolated Pi Sub-Agent Config
                  </div>
                  <div className="text-sm font-bold text-slate-100">{selectedAgent.name}</div>
                </div>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition disabled:opacity-50"
                >
                  <Save className="w-3 h-3" />
                  {saving ? 'Syncing...' : 'Save'}
                </button>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <label className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">
                    Model Selection (anthropic, google, opencode, opencode-go)
                  </label>
                  <ModelFuzzySelect
                    models={models}
                    provider={draft.provider}
                    model={draft.model}
                    allowedProviders={ALLOWED_AGENT_PROVIDERS}
                    onChange={(provider, model) => setDraft({ ...draft, provider, model })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-400 uppercase font-semibold">Thinking Level</label>
                    <select
                      value={draft.thinkingLevel}
                      onChange={(e) => setDraft({ ...draft, thinkingLevel: e.target.value })}
                      className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-100"
                    >
                      <option value="off">off</option>
                      <option value="low">low</option>
                      <option value="medium">medium</option>
                      <option value="high">high</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 uppercase font-semibold">Isolation</label>
                    <div className="mt-1 px-2 py-1.5 rounded bg-slate-900/70 border border-slate-800 font-mono text-[11px] text-emerald-400 truncate">
                      {selectedAgent.workspaceIsolation}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 uppercase font-semibold">Isolated Pi Tools (--tools)</label>
                  <input
                    value={draft.allowedTools}
                    onChange={(e) => setDraft({ ...draft, allowedTools: e.target.value })}
                    className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 font-mono text-[11px] text-cyan-200"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 uppercase font-semibold">Isolated MCP Servers (mcp.json)</label>
                  <input
                    value={draft.mcpServers}
                    onChange={(e) => setDraft({ ...draft, mcpServers: e.target.value })}
                    className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 font-mono text-[11px] text-fuchsia-200"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 uppercase font-semibold">Isolated Skills</label>
                  <input
                    value={draft.skills}
                    onChange={(e) => setDraft({ ...draft, skills: e.target.value })}
                    className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 font-mono text-[11px] text-emerald-200"
                  />
                </div>

                <label className="flex items-center gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.approvalRequired}
                    onChange={(e) => setDraft({ ...draft, approvalRequired: e.target.checked })}
                    className="rounded border-slate-600 bg-slate-900 text-amber-500"
                  />
                  <span className="text-xs text-amber-300 font-medium">Require Mid-Way PO Approval Gate</span>
                </label>

                <div>
                  <label className="text-[10px] text-slate-400 uppercase font-semibold">System Prompt (system-prompt.md)</label>
                  <textarea
                    rows={5}
                    value={draft.systemPrompt}
                    onChange={(e) => setDraft({ ...draft, systemPrompt: e.target.value })}
                    className="mt-1 w-full bg-slate-900 border border-slate-700 rounded p-2 font-mono text-[11px] text-slate-200 leading-relaxed"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500 text-center py-8">
              Select a sub-agent from the Agents & Tooling table to edit its Pi harness configuration.
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
