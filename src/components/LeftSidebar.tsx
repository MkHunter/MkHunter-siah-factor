import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Plus,
  Sparkles,
  Settings,
  Shield,
  GitBranch,
  Sliders,
  Terminal,
  Network,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  XCircle,
  Clock,
  Check,
  Building2,
} from 'lucide-react';
import { ConfigSection, Factory, SessionSummary } from '../types';

interface LeftSidebarProps {
  collapsed: boolean;
  factories: Factory[];
  selectedFactory: Factory | null;
  factorySessions: SessionSummary[];
  activeSessionId: string | null;
  configSection: ConfigSection;
  onSelectFactory: (factoryId: string) => void;
  onCreateNewFactory: () => void;
  onSelectSession: (sessionId: string, stagePhaseId?: string | null) => void;
  onSelectConfigSection: (section: ConfigSection) => void;
}

const DEPT_DOT: Record<string, string> = {
  Marketing: 'bg-fuchsia-400',
  'Customer Support': 'bg-amber-400',
  'IT & Engineering': 'bg-cyan-400',
  Finance: 'bg-emerald-400',
  Legal: 'bg-indigo-400',
};

const CONFIG_ITEMS: Array<{ id: Exclude<ConfigSection, null>; label: string; desc: string; icon: React.ComponentType<any> }> = [
  { id: 'routers', label: 'Model Router & Classifiers', desc: 'System-1 decision models, tiers & default bypass', icon: Sparkles },
  { id: 'agents', label: 'Agents & Tooling', desc: 'Pi models, isolated tools, MCPs, skills', icon: Shield },
  { id: 'process', label: 'Process & Handoffs', desc: 'SOPs, typed envelopes, gates & approvals', icon: GitBranch },
  { id: 'settings', label: 'Factory Settings & Budget', desc: 'Department, USD cap, KPIs, YAML sync', icon: Sliders },
  { id: 'herdr', label: 'Herdr / Pi Multiplexer', desc: 'Active panes, PIDs & CLI commands', icon: Terminal },
  { id: 'ecosystem', label: 'Inter-Factory Ecosystem', desc: 'Cross-factory interoperability bridges', icon: Network },
];

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  collapsed,
  factories,
  selectedFactory,
  factorySessions,
  activeSessionId,
  configSection,
  onSelectFactory,
  onCreateNewFactory,
  onSelectSession,
  onSelectConfigSection,
}) => {
  const [factoryMenuOpen, setFactoryMenuOpen] = useState(false);
  const [cogMenuOpen, setCogMenuOpen] = useState(false);
  const factoryMenuRef = useRef<HTMLDivElement>(null);
  const cogMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (factoryMenuRef.current && !factoryMenuRef.current.contains(e.target as Node)) {
        setFactoryMenuOpen(false);
      }
      if (cogMenuRef.current && !cogMenuRef.current.contains(e.target as Node)) {
        setCogMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  if (collapsed) {
    return (
      <aside className="w-12 shrink-0 bg-[#0a0e16] border-r border-slate-800/90 flex flex-col items-center py-2 justify-between z-30 relative">
        <div className="flex flex-col items-center gap-2">
          {/* Compact Factory Selector Trigger */}
          <div className="relative" ref={factoryMenuRef}>
            <button
              onClick={() => setFactoryMenuOpen((v) => !v)}
              title={selectedFactory ? `${selectedFactory.name} (${selectedFactory.department}) — Switch Factory` : 'Select Factory'}
              className="w-9 h-9 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-cyan-300 text-[10px] font-bold flex items-center justify-center transition"
            >
              {selectedFactory ? selectedFactory.department.slice(0, 2).toUpperCase() : 'FA'}
            </button>
            {factoryMenuOpen && (
              <div className="absolute left-12 top-0 w-64 bg-[#0d1320] border border-slate-700 rounded-xl shadow-2xl shadow-black/80 p-1.5 z-50">
                <div className="px-2 py-1 text-[10px] uppercase font-semibold text-slate-400">Select Factory</div>
                {factories.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => {
                      onSelectFactory(f.id);
                      setFactoryMenuOpen(false);
                    }}
                    className={`w-full text-left px-2 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 transition ${
                      selectedFactory?.id === f.id ? 'bg-cyan-500/15 text-cyan-200' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate font-medium">{f.name}</span>
                    <span className="text-[10px] font-mono text-slate-500 shrink-0">{f.department.slice(0, 4)}</span>
                  </button>
                ))}
                <div className="my-1 border-t border-slate-800" />
                <button
                  onClick={() => {
                    onCreateNewFactory();
                    setFactoryMenuOpen(false);
                  }}
                  className="w-full text-left px-2 py-1.5 rounded-lg text-xs font-semibold text-fuchsia-300 hover:bg-fuchsia-500/15 flex items-center gap-1.5 transition"
                >
                  <Plus className="w-3.5 h-3.5" /> Create New Factory (/grill-me)
                </button>
              </div>
            )}
          </div>

          <div className="w-6 h-px bg-slate-800" />

          {/* Session dots */}
          <div className="flex flex-col gap-1.5">
            {factorySessions.slice(0, 8).map((s) => {
              const active = activeSessionId === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => onSelectSession(s.id, s.currentPhaseId)}
                  title={`${s.title} — ${s.currentStageName} (${s.status})`}
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center transition ${
                    active ? 'bg-cyan-500/20 border-cyan-400' : 'bg-slate-900 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <SessionStatusIcon status={s.status} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom-Left Config Cog */}
        <div className="relative" ref={cogMenuRef}>
          <button
            onClick={() => setCogMenuOpen((v) => !v)}
            title="Factory Configuration (Agents / Process / Settings)"
            className={`w-9 h-9 rounded-lg border flex items-center justify-center transition ${
              configSection || cogMenuOpen
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-100 hover:border-slate-600'
            }`}
          >
            <Settings className="w-4 h-4" />
          </button>

          {cogMenuOpen && (
            <ConfigPopupMenu
              positionClass="left-12 bottom-0"
              configSection={configSection}
              onSelect={(sec) => {
                onSelectConfigSection(sec);
                setCogMenuOpen(false);
              }}
            />
          )}
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-64 shrink-0 bg-[#0a0e16] border-r border-slate-800/90 flex flex-col z-30 relative">
      {/* 1. TOP-LEFT SINGLE FACTORY SWITCHER DROPDOWN */}
      <div className="p-2.5 border-b border-slate-800/90" ref={factoryMenuRef}>
        <div className="relative">
          <button
            onClick={() => setFactoryMenuOpen((v) => !v)}
            className="w-full text-left px-2.5 py-2 rounded-xl bg-[#101725] hover:bg-[#151e30] border border-slate-700/90 hover:border-cyan-500/50 flex items-center justify-between gap-2 transition shadow-sm"
          >
            <div className="min-w-0 flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  DEPT_DOT[selectedFactory?.department || ''] || 'bg-cyan-400'
                }`}
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-100 truncate">
                  {selectedFactory ? selectedFactory.name : 'Select a Factory'}
                </div>
                <div className="text-[10px] font-mono text-slate-400 truncate">
                  {selectedFactory ? `${selectedFactory.department} • v${selectedFactory.version}` : 'No factory selected'}
                </div>
              </div>
            </div>
            <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${factoryMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Factory Dropdown Panel */}
          {factoryMenuOpen && (
            <div className="absolute left-0 right-0 top-[calc(100%+6px)] bg-[#0d1320] border border-slate-700 rounded-xl shadow-2xl shadow-black/80 p-1.5 z-50 space-y-1">
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Building2 className="w-3 h-3" /> Software Factories ({factories.length})
              </div>

              <div className="max-h-60 overflow-y-auto space-y-0.5">
                {factories.map((f) => {
                  const selected = selectedFactory?.id === f.id;
                  return (
                    <button
                      key={f.id}
                      onClick={() => {
                        onSelectFactory(f.id);
                        setFactoryMenuOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg transition flex items-start justify-between gap-2 ${
                        selected
                          ? 'bg-cyan-500/15 border border-cyan-500/40'
                          : 'hover:bg-slate-800/80 border border-transparent'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${DEPT_DOT[f.department] || 'bg-cyan-400'}`} />
                          <span className="text-xs font-semibold text-slate-100 truncate">{f.name}</span>
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 mt-0.5 pl-3.5 flex items-center gap-2">
                          <span>{f.department}</span>
                          {(f.stats?.pendingApprovals || 0) > 0 && (
                            <span className="text-amber-300 font-semibold">• {f.stats?.pendingApprovals} PO gate</span>
                          )}
                        </div>
                      </div>
                      {selected && <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />}
                    </button>
                  );
                })}
              </div>

              <div className="pt-1 border-t border-slate-800">
                <button
                  onClick={() => {
                    onCreateNewFactory();
                    setFactoryMenuOpen(false);
                  }}
                  className="w-full px-2.5 py-2 rounded-lg bg-gradient-to-r from-fuchsia-600/25 to-indigo-600/25 hover:from-fuchsia-600/40 hover:to-indigo-600/40 border border-fuchsia-500/40 text-fuchsia-200 text-xs font-semibold flex items-center gap-2 transition"
                >
                  <Sparkles className="w-3.5 h-3.5 text-fuchsia-300" />
                  <span>+ Create New Factory (/grill-me)</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. LATEST SESSIONS FOR THE SELECTED FACTORY */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Latest Sessions ({factorySessions.length})
          </span>
          {factorySessions.some((s) => s.awaitingApproval) && (
            <span className="text-[10px] font-mono text-amber-300 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" /> Approval
            </span>
          )}
        </div>

        {factorySessions.length === 0 ? (
          <div className="rounded-lg bg-slate-900/60 border border-slate-800/80 p-3 text-center space-y-1">
            <div className="text-xs text-slate-400">No sessions yet for this factory.</div>
            <div className="text-[10px] text-slate-500">
              Type an objective in the bottom prompt bar to launch a new session.
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            {factorySessions.map((s) => {
              const selected = activeSessionId === s.id && !configSection;
              return (
                <button
                  key={s.id}
                  onClick={() => onSelectSession(s.id, s.currentPhaseId)}
                  className={`w-full text-left p-2.5 rounded-xl border transition ${
                    selected
                      ? 'bg-cyan-950/35 border-cyan-500/60 shadow-sm'
                      : s.awaitingApproval
                      ? 'bg-amber-950/20 border-amber-500/40 hover:border-amber-400'
                      : 'bg-slate-900/50 border-slate-800/80 hover:border-slate-700 hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <SessionStatusIcon status={s.status} />
                      <span className="text-xs font-semibold text-slate-100 truncate">{s.title}</span>
                    </div>
                    <span className="text-[10px] font-mono text-emerald-400 shrink-0">
                      ${s.totalCostUsd.toFixed(2)}
                    </span>
                  </div>

                  {/* Business stage indicator */}
                  <div className="mt-1.5 flex items-center justify-between gap-1 text-[10px]">
                    <span
                      className={`px-1.5 py-0.5 rounded font-medium truncate ${
                        s.awaitingApproval
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : s.status === 'completed'
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-slate-800 text-cyan-300 border border-slate-700'
                      }`}
                    >
                      {s.status === 'completed'
                        ? 'Completed'
                        : `Stage ${s.currentStageIndex + 1}: ${s.currentStageName}`}
                    </span>
                    <span className="font-mono text-slate-500 shrink-0">
                      {s.phasesDone}/{s.phasesTotal}
                    </span>
                  </div>

                  {/* Mini progress bar */}
                  <div className="mt-1.5 h-1 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        s.awaitingApproval
                          ? 'bg-amber-400'
                          : s.status === 'completed'
                          ? 'bg-emerald-400'
                          : 'bg-cyan-400'
                      }`}
                      style={{ width: `${Math.max(8, (s.phasesDone / Math.max(1, s.phasesTotal)) * 100)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. BOTTOM-LEFT COG ICON WITH FACTORY CONFIGURATION DROPDOWN */}
      <div className="p-2 border-t border-slate-800/90 bg-[#080b12] relative" ref={cogMenuRef}>
        <button
          onClick={() => setCogMenuOpen((v) => !v)}
          className={`w-full px-2.5 py-2 rounded-lg border flex items-center justify-between gap-2 text-xs font-medium transition ${
            configSection || cogMenuOpen
              ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-200'
              : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:bg-slate-800/80 hover:text-white'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Settings className={`w-4 h-4 shrink-0 ${configSection ? 'text-cyan-400' : 'text-slate-400'}`} />
            <span className="truncate">
              {configSection
                ? `Config: ${CONFIG_ITEMS.find((c) => c.id === configSection)?.label}`
                : 'Factory Configuration'}
            </span>
          </span>
          <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${cogMenuOpen ? 'rotate-180' : ''}`} />
        </button>

        {cogMenuOpen && (
          <ConfigPopupMenu
            positionClass="left-2 right-2 bottom-[calc(100%+6px)]"
            configSection={configSection}
            onSelect={(sec) => {
              onSelectConfigSection(sec);
              setCogMenuOpen(false);
            }}
          />
        )}
      </div>
    </aside>
  );
};

const ConfigPopupMenu: React.FC<{
  positionClass: string;
  configSection: ConfigSection;
  onSelect: (sec: Exclude<ConfigSection, null>) => void;
}> = ({ positionClass, configSection, onSelect }) => (
  <div className={`absolute ${positionClass} w-60 bg-[#0d1320] border border-slate-700 rounded-xl shadow-2xl shadow-black/80 p-1.5 z-50 space-y-0.5`}>
    <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
      Configure Selected Factory
    </div>
    {CONFIG_ITEMS.map((item) => {
      const Icon = item.icon;
      const active = configSection === item.id;
      return (
        <button
          key={item.id}
          onClick={() => onSelect(item.id)}
          className={`w-full text-left px-2.5 py-2 rounded-lg flex items-start gap-2.5 transition ${
            active
              ? 'bg-cyan-500/15 border border-cyan-500/40 text-cyan-200'
              : 'hover:bg-slate-800/90 text-slate-200 border border-transparent'
          }`}
        >
          <Icon className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
          <div className="min-w-0">
            <div className="text-xs font-semibold leading-tight">{item.label}</div>
            <div className="text-[10px] text-slate-500 leading-snug mt-0.5">{item.desc}</div>
          </div>
        </button>
      );
    })}
  </div>
);

const SessionStatusIcon: React.FC<{ status: string }> = ({ status }) => {
  if (status === 'awaiting_approval') return <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 animate-pulse" />;
  if (status === 'running') return <Loader2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 animate-spin" />;
  if (status === 'completed') return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
  if (status === 'failed' || status === 'aborted' || status === 'rejected') return <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />;
  return <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
};
