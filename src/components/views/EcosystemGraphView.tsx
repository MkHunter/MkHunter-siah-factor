import React, { useMemo, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  GitBranch,
  Play,
  Link2,
  Shield,
  AlertTriangle,
  Layers,
  UserCheck,
  Bot,
  X,
} from 'lucide-react';
import { Factory, FactoryLink, SubAgent } from '../../types';

interface EcosystemGraphViewProps {
  factories: Factory[];
  links: FactoryLink[];
  selectedFactoryId: string | null;
  selectedAgentId: string | null;
  onSelectFactory: (id: string) => void;
  onSelectAgent: (factoryId: string, agent: SubAgent) => void;
  onStartSession: (factoryId: string) => void;
  onCreateLink: (payload: {
    sourceFactoryId: string;
    targetFactoryId: string;
    protocolName: string;
    triggerCondition: string;
    description: string;
  }) => Promise<void>;
  onDeleteLink: (linkId: string) => Promise<void>;
}

const DEPT_ACCENT: Record<string, { border: string; bg: string; badge: string; stroke: string }> = {
  Marketing: {
    border: 'border-fuchsia-500/50',
    bg: 'from-fuchsia-950/40 to-slate-900/95',
    badge: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40',
    stroke: '#e879f9',
  },
  'Customer Support': {
    border: 'border-amber-500/50',
    bg: 'from-amber-950/40 to-slate-900/95',
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    stroke: '#fbbf24',
  },
  'IT & Engineering': {
    border: 'border-cyan-500/50',
    bg: 'from-cyan-950/40 to-slate-900/95',
    badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    stroke: '#22d3ee',
  },
};

export const EcosystemGraphView: React.FC<EcosystemGraphViewProps> = ({
  factories,
  links,
  selectedFactoryId,
  selectedAgentId,
  onSelectFactory,
  onSelectAgent,
  onStartSession,
  onCreateLink,
  onDeleteLink,
}) => {
  const [zoom, setZoom] = useState(0.95);
  const [showSubAgents, setShowSubAgents] = useState(true);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkForm, setLinkForm] = useState({
    sourceFactoryId: factories[0]?.id || '',
    targetFactoryId: factories[1]?.id || '',
    protocolName: 'CrossDeptEnvelopeV1',
    triggerCondition: 'On verified final output envelope',
    description: 'Typed inter-factory handoff bridge',
  });

  // Compute clean hierarchical layout coordinates
  const layout = useMemo(() => {
    const colWidth = 360;
    const totalW = Math.max(1140, factories.length * colWidth + 100);
    const centerX = totalW / 2;
    const poPos = { x: centerX - 110, y: 24, w: 220, h: 56 };
    const lfmPos = { x: centerX - 150, y: 118, w: 300, h: 68 };

    const startX = centerX - ((factories.length - 1) * colWidth) / 2 - 155;
    const factoryBoxes = factories.map((f, idx) => {
      const x = Math.max(40, startX + idx * colWidth);
      const y = 248;
      const w = 310;
      const h = showSubAgents ? 156 + f.subAgents.length * 60 : 148;
      return { factory: f, x, y, w, h };
    });

    const maxH = Math.max(660, ...factoryBoxes.map((b) => b.y + b.h + 120));
    return { totalW, maxH, poPos, lfmPos, factoryBoxes };
  }, [factories, showSubAgents]);

  const boxById = new Map(layout.factoryBoxes.map((b) => [b.factory.id, b]));

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden bg-dot-grid">
      {/* Compact Floating Toolbar inside Canvas */}
      <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5 bg-[#0b101b]/90 backdrop-blur border border-slate-800 rounded-lg px-2 py-1.5 shadow-lg">
        <span className="text-[11px] font-semibold text-slate-200 px-1.5 flex items-center gap-1.5">
          <GitBranch className="w-3.5 h-3.5 text-cyan-400" />
          Hierarchical Factory Interoperability Graph
        </span>
        <span className="text-slate-700">|</span>
        <button
          onClick={() => setShowSubAgents((v) => !v)}
          className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition ${
            showSubAgents
              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <Layers className="w-3 h-3" />
          Sub-Agents {showSubAgents ? 'Expanded' : 'Collapsed'}
        </button>
        <button
          onClick={() => {
            setLinkForm((prev) => ({
              ...prev,
              sourceFactoryId: factories[0]?.id || '',
              targetFactoryId: factories[1]?.id || factories[0]?.id || '',
            }));
            setShowLinkModal(true);
          }}
          className="flex items-center gap-1 px-2 py-1 rounded bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/40 text-indigo-300 text-[11px] font-medium transition"
        >
          <Link2 className="w-3 h-3" />
          Connect Factories
        </button>
      </div>

      {/* Zoom Controls */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1 bg-[#0b101b]/90 backdrop-blur border border-slate-800 rounded-lg p-1 shadow-lg">
        <button onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.1).toFixed(2))))} className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800">
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="text-[10px] font-mono text-slate-300 w-10 text-center">{Math.round(zoom * 100)}%</span>
        <button onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))} className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800">
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => setZoom(0.95)} className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800" title="Reset Zoom">
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Scrollable Interactive Canvas */}
      <div className="flex-1 overflow-auto p-6 pb-28">
        <div
          className="relative mx-auto origin-top"
          style={{
            width: layout.totalW,
            height: layout.maxH,
            transform: `scale(${zoom})`,
          }}
        >
          {/* SVG Edges Layer */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none" width={layout.totalW} height={layout.maxH}>
            <defs>
              <marker id="arrow-cyan" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
              </marker>
              <marker id="arrow-indigo" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#818cf8" />
              </marker>
            </defs>

            {/* PO -> LFM */}
            <line
              x1={layout.poPos.x + layout.poPos.w / 2}
              y1={layout.poPos.y + layout.poPos.h}
              x2={layout.lfmPos.x + layout.lfmPos.w / 2}
              y2={layout.lfmPos.y}
              stroke="#38bdf8"
              strokeWidth="2"
              markerEnd="url(#arrow-cyan)"
            />

            {/* LFM -> Each Factory */}
            {layout.factoryBoxes.map((b) => {
              const x1 = layout.lfmPos.x + layout.lfmPos.w / 2;
              const y1 = layout.lfmPos.y + layout.lfmPos.h;
              const x2 = b.x + b.w / 2;
              const y2 = b.y;
              const midY = (y1 + y2) / 2;
              return (
                <path
                  key={`lfm-${b.factory.id}`}
                  d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                  fill="none"
                  stroke="#334155"
                  strokeWidth="1.75"
                  markerEnd="url(#arrow-cyan)"
                />
              );
            })}

            {/* Inter-Factory Interoperability Bridges */}
            {links.map((lnk, idx) => {
              const src = boxById.get(lnk.sourceFactoryId);
              const dst = boxById.get(lnk.targetFactoryId);
              if (!src || !dst) return null;
              const x1 = src.x + src.w;
              const y1 = src.y + 62 + idx * 14;
              const x2 = dst.x;
              const y2 = dst.y + 62 + idx * 14;
              const goingRight = x2 >= x1;
              const d = goingRight
                ? `M ${x1} ${y1} C ${x1 + 45} ${y1 - 36}, ${x2 - 45} ${y2 - 36}, ${x2} ${y2}`
                : `M ${src.x + src.w / 2} ${src.y + src.h} C ${src.x + src.w / 2} ${src.y + src.h + 55}, ${dst.x + dst.w / 2} ${dst.y + dst.h + 55}, ${dst.x + dst.w / 2} ${dst.y + dst.h}`;
              const labelX = goingRight ? (x1 + x2) / 2 : (src.x + dst.x + src.w) / 2;
              const labelY = goingRight ? Math.min(y1, y2) - 24 : Math.max(src.y + src.h, dst.y + dst.h) + 46;

              return (
                <g key={lnk.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke="#818cf8"
                    strokeWidth="2.2"
                    className="edge-animated"
                    markerEnd="url(#arrow-indigo)"
                  />
                  <rect x={labelX - 88} y={labelY - 11} width="176" height="20" rx="6" fill="#1e1b4b" stroke="#6366f1" strokeWidth="1" />
                  <text x={labelX} y={labelY + 2} textAnchor="middle" fill="#c7d2fe" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                    {lnk.protocolName}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Tier 0: Product Owner Node */}
          <div
            style={{ left: layout.poPos.x, top: layout.poPos.y, width: layout.poPos.w, height: layout.poPos.h }}
            className="absolute rounded-xl bg-gradient-to-r from-cyan-950/90 to-slate-900 border border-cyan-400/60 shadow-lg shadow-cyan-500/10 px-3 py-2 flex items-center gap-2.5"
          >
            <div className="w-8 h-8 rounded-lg bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center">
              <UserCheck className="w-4 h-4 text-cyan-300" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-100">Product Owner (You)</div>
              <div className="text-[10px] text-cyan-300/80 font-mono">Approvals • KPIs • /grill-me</div>
            </div>
          </div>

          {/* Tier 1: Lead Factory Manager Node */}
          <div
            style={{ left: layout.lfmPos.x, top: layout.lfmPos.y, width: layout.lfmPos.w, height: layout.lfmPos.h }}
            className="absolute rounded-xl bg-gradient-to-r from-indigo-950/90 via-slate-900 to-slate-900 border border-indigo-400/60 shadow-xl shadow-indigo-500/15 px-3.5 py-2.5 flex items-center gap-3"
          >
            <div className="w-9 h-9 rounded-lg bg-indigo-500/25 border border-indigo-400/40 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5 text-indigo-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-white truncate">Lead Factory Manager</span>
                <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-indigo-500/25 text-indigo-200 border border-indigo-400/30">
                  HERDR + PI
                </span>
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                Skills: /grill-me • /factory-bootstrap • /harness-self-improvement
              </div>
            </div>
          </div>

          {/* Tier 2: Department Factories + Nested Isolated Sub-Agent DAGs */}
          {layout.factoryBoxes.map(({ factory, x, y, w }) => {
            const accent = DEPT_ACCENT[factory.department] || {
              border: 'border-emerald-500/45',
              bg: 'from-emerald-950/35 to-slate-900/95',
              badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
              stroke: '#34d399',
            };
            const isSelected = selectedFactoryId === factory.id;
            return (
              <div
                key={factory.id}
                onClick={() => onSelectFactory(factory.id)}
                style={{ left: x, top: y, width: w }}
                className={`absolute rounded-xl bg-gradient-to-b ${accent.bg} border-2 transition cursor-pointer shadow-2xl shadow-black/50 ${
                  isSelected ? 'border-cyan-400 ring-2 ring-cyan-500/25' : accent.border
                }`}
              >
                {/* Factory Header */}
                <div className="p-3 border-b border-slate-800/80">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${accent.badge}`}>
                          {factory.department}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">v{factory.version}</span>
                        {factory.stats?.siahScore && (
                          <span className="text-[10px] font-mono text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 rounded">
                            SIAH {factory.stats.siahScore}
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-bold text-slate-100 mt-1.5 leading-tight">{factory.name}</div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onStartSession(factory.id);
                      }}
                      title="Start Live Session"
                      className="p-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/40 text-cyan-300 shrink-0 transition"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Quick Spend & Status Bar */}
                  <div className="mt-2 flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span>
                      Spend: <strong className="text-slate-200">${factory.budgetSpentUsd.toFixed(2)}</strong> / ${factory.budgetMonthlyUsd}
                    </span>
                    {(factory.stats?.pendingApprovals || 0) > 0 ? (
                      <span className="text-amber-300 flex items-center gap-1 font-semibold">
                        <AlertTriangle className="w-3 h-3" /> Approval Needed
                      </span>
                    ) : (
                      <span className="text-slate-400">{factory.stats?.totalSessions || 0} runs</span>
                    )}
                  </div>
                </div>

                {/* Nested Sub-Agent Team & Handoff Protocol Chain */}
                {showSubAgents && (
                  <div className="p-2.5 space-y-1.5">
                    {factory.subAgents.map((agent, aIdx) => {
                      const agSelected = selectedAgentId === agent.id;
                      const outHandoff = factory.handoffs.find((h) => h.fromAgentId === agent.id);
                      return (
                        <div key={agent.id}>
                          <div
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectAgent(factory.id, agent);
                            }}
                            className={`rounded-lg p-2 border transition ${
                              agSelected
                                ? 'bg-cyan-950/60 border-cyan-400'
                                : 'bg-[#090d16]/90 border-slate-800 hover:border-slate-600'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                    agent.swimlane === 'code' ? 'bg-emerald-400' : 'bg-cyan-400'
                                  }`}
                                />
                                <span className="text-[11px] font-semibold text-slate-100 truncate">{agent.name}</span>
                              </div>
                              {agent.approvalRequired && (
                                <span className="text-[9px] px-1 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
                                  PO Gate
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex items-center justify-between gap-1 text-[9.5px] font-mono">
                              <span className="text-indigo-300 truncate">
                                {agent.provider}/{agent.model}
                              </span>
                              <span className="text-slate-500 flex items-center gap-1 shrink-0">
                                <Shield className="w-2.5 h-2.5 text-emerald-400" />
                                {agent.allowedTools.length}t • {agent.mcpServers.length}mcp
                              </span>
                            </div>
                          </div>

                          {outHandoff && aIdx < factory.subAgents.length - 1 && (
                            <div className="flex items-center justify-center my-0.5">
                              <span className="text-[9px] font-mono text-slate-500 bg-slate-950/90 border border-slate-800/80 px-1.5 py-0.2 rounded">
                                ↓ {outHandoff.envelopeName} ({outHandoff.protocolType})
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Inter-Factory Links Legend Strip (bottom-left above floating bar) */}
      {links.length > 0 && (
        <div className="absolute bottom-24 left-3 z-20 bg-[#0b101b]/90 backdrop-blur border border-slate-800 rounded-lg p-2 max-w-xs space-y-1">
          <div className="text-[10px] font-semibold uppercase text-indigo-300 flex items-center gap-1">
            <Link2 className="w-3 h-3" /> Active Inter-Factory Bridges ({links.length})
          </div>
          {links.map((l) => (
            <div key={l.id} className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-300">
              <span className="truncate">
                {l.sourceSlug} → {l.targetSlug} ({l.protocolName})
              </span>
              <button
                onClick={() => onDeleteLink(l.id)}
                className="text-slate-500 hover:text-rose-400"
                title="Remove Bridge"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Connect Factories Modal */}
      {showLinkModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0d1320] border border-slate-700 rounded-xl w-full max-w-md p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-100">Create Inter-Factory Interoperability Bridge</h3>
              <button onClick={() => setShowLinkModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="text-[10px] uppercase text-slate-400 font-semibold">Source Factory</label>
                <select
                  value={linkForm.sourceFactoryId}
                  onChange={(e) => setLinkForm({ ...linkForm, sourceFactoryId: e.target.value })}
                  className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                >
                  {factories.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.department})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase text-slate-400 font-semibold">Target Factory</label>
                <select
                  value={linkForm.targetFactoryId}
                  onChange={(e) => setLinkForm({ ...linkForm, targetFactoryId: e.target.value })}
                  className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                >
                  {factories.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.department})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase text-slate-400 font-semibold">Typed Envelope Protocol Name</label>
                <input
                  value={linkForm.protocolName}
                  onChange={(e) => setLinkForm({ ...linkForm, protocolName: e.target.value })}
                  className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 font-mono text-cyan-200"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase text-slate-400 font-semibold">Trigger Condition</label>
                <input
                  value={linkForm.triggerCondition}
                  onChange={(e) => setLinkForm({ ...linkForm, triggerCondition: e.target.value })}
                  className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setShowLinkModal(false)} className="px-3 py-1.5 rounded bg-slate-800 text-xs text-slate-300">
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (linkForm.sourceFactoryId && linkForm.targetFactoryId && linkForm.sourceFactoryId !== linkForm.targetFactoryId) {
                    await onCreateLink(linkForm);
                    setShowLinkModal(false);
                  }
                }}
                className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
              >
                Create Bridge
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
