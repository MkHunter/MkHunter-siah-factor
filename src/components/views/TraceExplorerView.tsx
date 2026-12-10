import React, { useMemo, useState } from 'react';
import { ScrollText, Search, ArrowRightLeft, Terminal, Cpu, Clock } from 'lucide-react';
import { PromptLog, SessionSummary, TraceEvent } from '../../types';

interface TraceExplorerViewProps {
  sessions: SessionSummary[];
  promptLogs: PromptLog[];
  events: TraceEvent[];
  selectedSessionId: string;
  onFilterSession: (sessionId: string) => void;
}

export const TraceExplorerView: React.FC<TraceExplorerViewProps> = ({
  sessions,
  promptLogs,
  events,
  selectedSessionId,
  onFilterSession,
}) => {
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState<'prompts' | 'events'>('prompts');
  const [selectedPromptId, setSelectedPromptId] = useState<string | null>(null);

  const filteredPrompts = useMemo(() => {
    const q = search.toLowerCase();
    return promptLogs.filter(
      (p) =>
        !q ||
        p.agentSlug.toLowerCase().includes(q) ||
        p.model.toLowerCase().includes(q) ||
        p.systemPrompt.toLowerCase().includes(q) ||
        p.userPrompt.toLowerCase().includes(q) ||
        p.assistantOutput.toLowerCase().includes(q)
    );
  }, [promptLogs, search]);

  const filteredEvents = useMemo(() => {
    const q = search.toLowerCase();
    return events.filter(
      (e) =>
        !q ||
        e.agentSlug.toLowerCase().includes(q) ||
        e.eventType.toLowerCase().includes(q) ||
        e.summary.toLowerCase().includes(q)
    );
  }, [events, search]);

  const activePrompt = filteredPrompts.find((p) => p.id === selectedPromptId) || filteredPrompts[0] || null;

  return (
    <div className="w-full h-full flex flex-col overflow-hidden bg-[#07090e]">
      {/* Filter Header */}
      <div className="shrink-0 bg-[#0b0f18] border-b border-slate-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ScrollText className="w-4 h-4 text-cyan-400" />
          <span className="text-xs font-bold text-slate-100">SSSF Full Prompt & Trace Ledger (SQLite)</span>
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-md p-0.5 ml-2">
            <button
              onClick={() => setMode('prompts')}
              className={`px-2 py-0.5 rounded text-[11px] font-medium ${mode === 'prompts' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'}`}
            >
              Prompts & Handoffs ({filteredPrompts.length})
            </button>
            <button
              onClick={() => setMode('events')}
              className={`px-2 py-0.5 rounded text-[11px] font-medium ${mode === 'events' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'}`}
            >
              Hierarchical Events ({filteredEvents.length})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedSessionId}
            onChange={(e) => onFilterSession(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 max-w-xs"
          >
            <option value="">All Sessions</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.factoryName}: {s.title}
              </option>
            ))}
          </select>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search prompts, tools, models..."
              className="bg-slate-900 border border-slate-700 rounded pl-8 pr-2.5 py-1 text-xs text-slate-100 w-56"
            />
          </div>
        </div>
      </div>

      {/* Main Split View */}
      {mode === 'prompts' ? (
        <div className="flex-1 grid grid-cols-[340px_1fr] overflow-hidden pb-20">
          {/* Prompt List */}
          <div className="border-r border-slate-800 overflow-y-auto p-2 space-y-1.5 bg-[#090d16]">
            {filteredPrompts.map((pl) => {
              const selected = activePrompt?.id === pl.id;
              return (
                <button
                  key={pl.id}
                  onClick={() => setSelectedPromptId(pl.id)}
                  className={`w-full text-left p-2.5 rounded-lg border transition ${
                    selected
                      ? 'bg-cyan-950/40 border-cyan-500/60'
                      : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-cyan-300 font-semibold flex items-center gap-1">
                      <ArrowRightLeft className="w-3 h-3" />
                      {pl.agentSlug}
                    </span>
                    <span className="text-emerald-400">${pl.costUsd.toFixed(4)}</span>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-1 truncate">{pl.sessionTitle || pl.sessionId}</div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono text-slate-500">
                    <span>{pl.provider}/{pl.model}</span>
                    <span>{pl.inputTokens}→{pl.outputTokens} tok</span>
                  </div>
                </button>
              );
            })}
            {filteredPrompts.length === 0 && (
              <div className="text-xs text-slate-500 text-center py-10">No matching prompt logs.</div>
            )}
          </div>

          {/* Verbatim Inspector */}
          <div className="overflow-y-auto p-4 space-y-3">
            {activePrompt ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                  <div>
                    <div className="text-sm font-bold text-slate-100 flex items-center gap-2">
                      <span>{activePrompt.agentSlug}</span>
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                        {activePrompt.direction}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-slate-400 mt-0.5">
                      {activePrompt.factoryName} • {activePrompt.provider}/{activePrompt.model}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-mono text-slate-300">
                    <span className="flex items-center gap-1"><Cpu className="w-3.5 h-3.5 text-cyan-400" /> {activePrompt.inputTokens} in / {activePrompt.outputTokens} out</span>
                    <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-slate-400" /> {activePrompt.latencyMs}ms</span>
                    <span className="text-emerald-400 font-semibold">${activePrompt.costUsd.toFixed(4)}</span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="rounded-lg bg-[#0b101b] border border-indigo-500/30 overflow-hidden">
                    <div className="px-3 py-1.5 bg-indigo-950/40 border-b border-indigo-500/20 text-[10px] font-mono font-semibold uppercase text-indigo-300">
                      Compiled System Prompt (Verbatim)
                    </div>
                    <pre className="p-3 text-xs font-mono text-slate-200 whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto">
                      {activePrompt.systemPrompt}
                    </pre>
                  </div>

                  <div className="rounded-lg bg-[#0b101b] border border-cyan-500/30 overflow-hidden">
                    <div className="px-3 py-1.5 bg-cyan-950/40 border-b border-cyan-500/20 text-[10px] font-mono font-semibold uppercase text-cyan-300">
                      User / Inter-Agent Handoff Prompt
                    </div>
                    <pre className="p-3 text-xs font-mono text-slate-200 whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto">
                      {activePrompt.userPrompt}
                    </pre>
                  </div>

                  <div className="rounded-lg bg-[#0b101b] border border-emerald-500/30 overflow-hidden">
                    <div className="px-3 py-1.5 bg-emerald-950/40 border-b border-emerald-500/20 text-[10px] font-mono font-semibold uppercase text-emerald-300">
                      Agent Output / Typed Envelope Proposal
                    </div>
                    <pre className="p-3 text-xs font-mono text-emerald-100 whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
                      {activePrompt.assistantOutput}
                    </pre>
                  </div>

                  <div className="rounded-lg bg-[#0b101b] border border-slate-800 overflow-hidden">
                    <div className="px-3 py-1.5 bg-slate-900 border-b border-slate-800 text-[10px] font-mono font-semibold uppercase text-slate-400 flex items-center gap-1.5">
                      <Terminal className="w-3 h-3" /> Raw Pi JSONL Event Stream (--mode json)
                    </div>
                    <pre className="p-3 text-[11px] font-mono text-slate-400 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
                      {activePrompt.rawPiJsonl}
                    </pre>
                  </div>
                </div>
              </>
            ) : (
              <div className="text-sm text-slate-500 text-center py-12">Select a prompt log entry to inspect verbatim payloads.</div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 pb-28">
          <div className="rounded-xl bg-[#0b101b] border border-slate-800 overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-900/90 text-[10px] uppercase font-mono text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-3 py-2">Time</th>
                  <th className="px-3 py-2">Swimlane</th>
                  <th className="px-3 py-2">Agent / Span</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">Summary</th>
                  <th className="px-3 py-2 text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono text-[11px]">
                {filteredEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-900/50">
                    <td className="px-3 py-2 text-slate-500 whitespace-nowrap">{new Date(ev.createdAt).toLocaleTimeString()}</td>
                    <td className="px-3 py-2">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] ${ev.swimlane === 'code' ? 'bg-emerald-500/15 text-emerald-300' : ev.swimlane === 'engineer' ? 'bg-amber-500/15 text-amber-300' : 'bg-cyan-500/15 text-cyan-300'}`}>
                        {ev.swimlane}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-slate-200 whitespace-nowrap">
                      {ev.parentId ? '└─ ' : ''}
                      {ev.agentSlug}
                    </td>
                    <td className="px-3 py-2 text-indigo-300 whitespace-nowrap">{ev.eventType}</td>
                    <td className="px-3 py-2 text-slate-300 font-sans">{ev.summary}</td>
                    <td className="px-3 py-2 text-right text-slate-400 whitespace-nowrap">{ev.durationMs}ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
