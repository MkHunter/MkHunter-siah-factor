import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Loader2,
  RotateCcw,
  Terminal,
  Shield,
  ArrowRight,
  ScrollText,
  Sparkles,
  GitBranch,
} from 'lucide-react';
import { Factory, FeatureBranchState, SessionDetail, SessionSummary, WorkspaceView } from '../../types';

interface SessionsMonitorViewProps {
  factory: Factory | null;
  factorySessions: SessionSummary[];
  activeSession: SessionDetail | null;
  viewMode: Exclude<WorkspaceView, 'kpi'>;
  focusedPhaseId: string | null;
  onInspectSessionStage: (sessionId: string, phaseId: string | null) => void;
  onOpenClassifierConfig?: (classifierKey: string) => void;
  onResolveApproval: (sessionId: string, phaseId: string, decision: 'approve' | 'revise' | 'reject', note: string) => Promise<void>;
}

const STATUS_BADGE: Record<string, { badge: string; ring: string; label: string }> = {
  queued: { badge: 'bg-slate-800 text-slate-300 border-slate-700', ring: 'border-slate-700', label: 'Queued' },
  running: { badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40', ring: 'border-cyan-400 shadow-cyan-500/20', label: 'Running' },
  awaiting_approval: { badge: 'bg-amber-500/20 text-amber-300 border-amber-500/50', ring: 'border-amber-400 shadow-amber-500/25', label: 'PO Approval' },
  gate_verifying: { badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40', ring: 'border-indigo-400', label: 'Code Gate' },
  completed: { badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40', ring: 'border-emerald-500/60', label: 'Completed' },
  failed: { badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40', ring: 'border-rose-500', label: 'Failed' },
  rejected: { badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40', ring: 'border-rose-500', label: 'Rejected' },
  aborted: { badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40', ring: 'border-rose-500', label: 'Aborted' },
};

function extractSessionFeatures(session: SessionDetail | null): FeatureBranchState[] {
  if (!session) return [];
  for (let i = session.phases.length - 1; i >= 0; i--) {
    const bs = session.phases[i]?.outputEnvelope?._branchStates;
    if (bs && typeof bs === 'object' && Object.keys(bs).length > 0) {
      return Object.values(bs) as FeatureBranchState[];
    }
  }
  return [];
}

function getFeatureCurrentStageKey(feat: FeatureBranchState): 'ft-builder' | 'ft-tester' | 'ft-fixer' | 'ft-committer' | '__completed__' {
  const s = feat.steps || { build: 'queued', test: 'queued', fix: 'queued', commit: 'queued' };
  if (s.commit === 'completed') return '__completed__';
  if (s.commit === 'running') return 'ft-committer';
  if (s.fix === 'running') return 'ft-fixer';
  if (s.test === 'running') return 'ft-tester';
  if (s.build === 'completed' && s.test !== 'completed') return 'ft-tester';
  return 'ft-builder';
}

export const SessionsMonitorView: React.FC<SessionsMonitorViewProps> = ({
  factory,
  factorySessions,
  activeSession,
  viewMode,
  focusedPhaseId,
  onInspectSessionStage,
  onOpenClassifierConfig,
  onResolveApproval,
}) => {
  const [inlineNote, setInlineNote] = useState('');

  if (!factory) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#07090e] text-slate-400 text-sm">
        Select a Software Factory from the top-left dropdown or create a new one with <code className="mx-1 text-fuchsia-300">/grill-me</code>.
      </div>
    );
  }

  const pendingPhase = activeSession?.phases.find((p) => p.status === 'awaiting_approval') || null;
  const activeFeatures = extractSessionFeatures(activeSession);

  return (
    <div className="w-full h-full flex flex-col overflow-hidden bg-[#07090e]">
      {/* Slim Active Session Context Bar */}
      {activeSession && (
        <div className="shrink-0 bg-[#090d16] border-b border-slate-800/80 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${(STATUS_BADGE[activeSession.status] || STATUS_BADGE.queued).badge}`}>
              {activeSession.status.toUpperCase()}
            </span>
            <span className="font-sans font-semibold text-slate-100 truncate">{activeSession.title}</span>
            {activeFeatures.length > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 text-[10px] shrink-0">
                {activeFeatures.length} feature{activeFeatures.length > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-slate-400 shrink-0">
            <span className="flex items-center gap-1 text-cyan-300">
              <Terminal className="w-3 h-3" /> {activeSession.herdrSessionName}
            </span>
            <span>{(activeSession.totalInputTokens + activeSession.totalOutputTokens).toLocaleString()} tok</span>
            <span className="text-emerald-400">${activeSession.totalCostUsd.toFixed(4)}</span>
          </div>
        </div>
      )}

      {/* Mid-Way PO Approval Inline Action Bar */}
      {pendingPhase && activeSession && (
        <div className="shrink-0 bg-amber-950/35 border-b border-amber-500/40 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-amber-200 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">
              <strong>PO Approval Gate</strong> on <strong>{activeSession.title}</strong> at stage{' '}
              <strong>{pendingPhase.agentName}</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <input
              value={inlineNote}
              onChange={(e) => setInlineNote(e.target.value)}
              placeholder="Approval / revision note..."
              className="bg-[#070a11] border border-amber-500/40 rounded px-2 py-1 text-xs text-slate-100 w-44"
            />
            <button
              onClick={async () => {
                await onResolveApproval(activeSession.id, pendingPhase.id, 'approve', inlineNote);
                setInlineNote('');
              }}
              className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Approve
            </button>
            <button
              onClick={async () => {
                await onResolveApproval(activeSession.id, pendingPhase.id, 'revise', inlineNote);
                setInlineNote('');
              }}
              className="px-2 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> Revise
            </button>
            <button
              onClick={async () => {
                await onResolveApproval(activeSession.id, pendingPhase.id, 'reject', inlineNote);
                setInlineNote('');
              }}
              className="px-2 py-1 rounded bg-rose-700 hover:bg-rose-600 text-white text-xs font-semibold flex items-center gap-1"
            >
              <XCircle className="w-3 h-3" /> Reject
            </button>
          </div>
        </div>
      )}

      {/* Main View Body */}
      <div className="flex-1 overflow-auto pb-28">
        {viewMode === 'graph' ? (
          factory.harnessConfig?.topology === 'sssf-parallel-branches' ? (
            <SssfDynamicFeatureGraphView
              factory={factory}
              activeSession={activeSession}
              features={activeFeatures}
              focusedPhaseId={focusedPhaseId}
              onInspectStage={(phaseId) => {
                if (activeSession) onInspectSessionStage(activeSession.id, phaseId);
              }}
              onOpenClassifierConfig={(key) => onOpenClassifierConfig?.(key)}
            />
          ) : (
            <FactoryHandoffGraphView
              factory={factory}
              activeSession={activeSession}
              focusedPhaseId={focusedPhaseId}
              onInspectStage={(phaseId) => {
                if (activeSession) onInspectSessionStage(activeSession.id, phaseId);
              }}
            />
          )
        ) : viewMode === 'kanban' ? (
          <BusinessStageKanbanBoard
            factory={factory}
            sessions={factorySessions}
            activeSession={activeSession}
            onClickCard={(sessionId, phaseId) => onInspectSessionStage(sessionId, phaseId)}
            onResolveApproval={onResolveApproval}
          />
        ) : (
          <FactoryGanttTimeline
            factory={factory}
            factorySessions={factorySessions}
            activeSession={activeSession}
            features={activeFeatures}
            focusedPhaseId={focusedPhaseId}
            onInspectStage={(sessionId, phaseId) => onInspectSessionStage(sessionId, phaseId)}
          />
        )}
      </div>
    </div>
  );
};

/* =========================================================================
   1A. DYNAMIC 1..N FEATURE SUBFLOW GRAPH VIEW (SSSF + Classifiers A & B)
       - Dynamically renders 1..N features returned by Planner (1 feature = 1 lane, N features = N lanes!)
       - Always reflects live configured agent models from Agents & Tooling immediately!
   ========================================================================= */
const SssfDynamicFeatureGraphView: React.FC<{
  factory: Factory;
  activeSession: SessionDetail | null;
  features: FeatureBranchState[];
  focusedPhaseId: string | null;
  onInspectStage: (phaseId: string | null) => void;
  onOpenClassifierConfig: (classifierKey: string) => void;
}> = ({ factory, activeSession, features, focusedPhaseId, onInspectStage, onOpenClassifierConfig }) => {
  const classifiers = factory.harnessConfig?.classifiers || [];
  const classifierA = classifiers.find((c: any) => c.key === 'classifier-a') || classifiers[0];
  const classifierB = classifiers.find((c: any) => c.key === 'classifier-b') || classifiers[1];

  const agentBySlug = new Map(factory.subAgents.map((a) => [a.slug, a]));
  const agPlanner = agentBySlug.get('prd-planner');
  const agBuild = agentBySlug.get('ft-builder');
  const agTest = agentBySlug.get('ft-tester');
  const agFix = agentBySlug.get('ft-fixer');
  const agCommit = agentBySlug.get('ft-committer');

  const phaseBySlug = new Map((activeSession?.phases || []).map((p) => [p.agentSlug, p]));
  const phPlanner = phaseBySlug.get('prd-planner') || null;
  const phBuild = phaseBySlug.get('ft-builder') || null;
  const phTest = phaseBySlug.get('ft-tester') || null;
  const phFix = phaseBySlug.get('ft-fixer') || null;
  const phCommit = phaseBySlug.get('ft-committer') || null;

  const plannerRouting = phPlanner?.outputEnvelope?._routing || null;
  const livePlannerModel = agPlanner ? `${agPlanner.model}` : classifierA?.defaultModel?.model || 'gemini-4-neon';
  const liveBuilderModel = agBuild ? `${agBuild.model}` : classifierB?.defaultModel?.model || 'gemini-4-neon';

  const stepTone = (st?: string) => {
    if (st === 'completed') return 'border-emerald-500/70 bg-emerald-950/20 text-emerald-100';
    if (st === 'running') return 'border-cyan-400 bg-cyan-950/30 text-cyan-100 shadow-lg shadow-cyan-500/20';
    if (st === 'skipped') return 'border-slate-700 bg-slate-900/60 text-slate-400';
    return 'border-sky-500/50 bg-[#0d1424] text-slate-100';
  };

  // Dynamic SVG trunk height matching exact number of features (1..N)
  const rowHeight = 148;
  const trunkHeight = Math.max(110, features.length * rowHeight);

  return (
    <div className="p-4 bg-dot-grid min-h-full overflow-x-auto">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <div>
          <div className="text-xs font-bold text-slate-100">
            {factory.name} — Dynamic {features.length || '1..N'} Feature Subflow Graph
          </div>
          <div className="text-[11px] text-slate-400">
            Planner decomposes the request into <strong>{features.length || '1..N'}</strong> feature{features.length === 1 ? '' : 's'} with dependencies. Click <strong className="text-amber-300">Classifier A / B</strong> to edit routing or default models; click any stage box for live SSSF traces.
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onOpenClassifierConfig('classifier-a')}
            className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-mono font-semibold transition"
          >
            Classifier A: {classifierA?.enabled ? classifierA.decisionModel : `OFF → ${livePlannerModel}`}
          </button>
          <button
            onClick={() => onOpenClassifierConfig('classifier-b')}
            className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-mono font-semibold transition"
          >
            Classifier B: {classifierB?.enabled ? classifierB.decisionModel : `OFF → ${liveBuilderModel}`}
          </button>
        </div>
      </div>

      <div className="min-w-[1160px] rounded-2xl bg-[#090d16]/90 border border-slate-800 p-5">
        <div className="grid grid-cols-[120px_82px_204px_48px_1fr] items-start gap-2">
          {/* COL 1: REQUEST */}
          <div className="pt-4 flex flex-col items-center">
            <div
              onClick={() => onInspectStage(phPlanner?.id || null)}
              className="w-full rounded-xl border-2 border-rose-500/75 bg-rose-950/25 px-3 py-4 text-center cursor-pointer hover:bg-rose-950/40 transition shadow-lg"
            >
              <div className="text-xs font-bold text-rose-300">request</div>
              <div className="text-[9.5px] text-rose-200/75 font-mono mt-1 line-clamp-3">
                {activeSession?.title || 'PO Prompt'}
              </div>
            </div>
          </div>

          {/* COL 2: CLASSIFIER A */}
          <div className="pt-3 flex flex-col items-center">
            <button
              onClick={() => onOpenClassifierConfig('classifier-a')}
              title="Configure Classifier A (System-1 Router / Disable & Default Model)"
              className="group flex flex-col items-center gap-1"
            >
              <span className="text-[10px] font-mono font-semibold text-amber-300 group-hover:text-amber-200">
                classifier A
              </span>
              <div className="relative w-12 h-12 flex items-center justify-center">
                <div
                  className={`w-9 h-9 rotate-45 rounded border-2 transition ${
                    classifierA?.enabled
                      ? 'bg-amber-500/20 border-amber-400 group-hover:bg-amber-500/35'
                      : 'bg-slate-800 border-slate-500'
                  }`}
                />
                <span className="absolute text-[9px] font-mono font-bold text-amber-200">
                  {classifierA?.enabled ? 'A' : 'OFF'}
                </span>
              </div>
              <span className="text-[9px] font-mono text-amber-200/90 max-w-[80px] truncate">
                {classifierA?.enabled ? classifierA.decisionModel : livePlannerModel}
              </span>
            </button>
          </div>

          {/* COL 3: PLANNER WRITES PRD DOCUMENTS */}
          <div className="pt-2 flex flex-col items-center gap-1.5">
            <div
              onClick={() => onInspectStage(phPlanner?.id || null)}
              className={`w-full rounded-xl border-2 p-3 cursor-pointer transition text-center ${
                focusedPhaseId === phPlanner?.id
                  ? 'border-cyan-400 ring-2 ring-cyan-500/30 bg-cyan-950/30'
                  : stepTone(phPlanner?.status)
              }`}
            >
              <div className="text-xs font-bold leading-snug">planner writes down PRD documents</div>
              {/* Always reflect live configured model from Agents & Tooling immediately! */}
              <div className="mt-1.5 text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-slate-950/90 border border-cyan-500/40 text-cyan-200 truncate">
                {classifierA?.enabled ? `default: ${livePlannerModel}` : `active: ${livePlannerModel}`}
              </div>
              {plannerRouting && (
                <div className="mt-1 text-[9px] font-mono text-amber-300/90 truncate">
                  run used: {plannerRouting.bypassed ? 'default' : plannerRouting.tier} ({plannerRouting.model})
                </div>
              )}
            </div>
            <div className="w-full rounded-lg border border-emerald-500/50 bg-emerald-950/35 px-2 py-1 text-center text-[10px] font-mono text-emerald-300">
              Envelope + gates ({features.length || 0} ft)
            </div>
          </div>

          {/* COL 4: DYNAMIC SVG FAN-OUT & DEPENDENCY CONNECTORS FOR 1..N FEATURES */}
          <div className="relative" style={{ height: trunkHeight }}>
            <svg className="w-full h-full" viewBox={`0 0 48 ${trunkHeight}`} preserveAspectRatio="none">
              <line x1="0" y1="54" x2="22" y2="54" stroke="#94a3b8" strokeWidth="2" />
              {features.length <= 1 ? (
                <line x1="22" y1="54" x2="48" y2="54" stroke="#38bdf8" strokeWidth="2" />
              ) : (
                features.map((feat, idx) => {
                  const y = 54 + idx * rowHeight;
                  const prevY = idx === 0 ? 54 : 54 + (idx - 1) * rowHeight;
                  const isDep = Boolean(feat.dependsOn);
                  return (
                    <g key={feat.id}>
                      {idx > 0 && (
                        <line
                          x1="22"
                          y1={prevY}
                          x2="22"
                          y2={y}
                          stroke={isDep ? '#fbbf24' : '#38bdf8'}
                          strokeWidth="2"
                          strokeDasharray={isDep ? '5 5' : undefined}
                        />
                      )}
                      <line
                        x1="22"
                        y1={y}
                        x2="48"
                        y2={y}
                        stroke={isDep ? '#fbbf24' : '#38bdf8'}
                        strokeWidth="2"
                        strokeDasharray={isDep ? '5 5' : undefined}
                      />
                    </g>
                  );
                })
              )}
            </svg>
          </div>

          {/* COL 5: DYNAMIC 1..N FEATURE SUBFLOWS */}
          <div className="space-y-3">
            {features.length === 0 ? (
              <div className="rounded-xl border border-dashed border-cyan-500/40 bg-cyan-950/15 p-6 text-center space-y-1.5">
                <Loader2 className="w-5 h-5 text-cyan-400 animate-spin mx-auto" />
                <div className="text-xs font-semibold text-cyan-200">
                  Planner analyzing request & decomposing 1..N features...
                </div>
                <div className="text-[11px] text-slate-400">
                  Feature subflows will appear here dynamically as soon as PRDPlanEnvelopeV1 passes its gate.
                </div>
              </div>
            ) : (
              features.map((feat) => {
                const isDep = Boolean(feat.dependsOn);
                const activeBuildModel = classifierB?.enabled
                  ? feat.classifier?.model || liveBuilderModel
                  : liveBuilderModel;

                return (
                  <div
                    key={feat.id}
                    className={`rounded-xl border p-3 ${
                      isDep
                        ? 'border-dashed border-amber-500/45 bg-amber-950/10'
                        : 'border-slate-800 bg-slate-900/40'
                    }`}
                  >
                    {/* Feature Lane Header */}
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-bold shrink-0 ${
                            isDep
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/35'
                          }`}
                        >
                          {feat.id}
                        </span>
                        <span className="text-xs font-semibold text-slate-100 truncate">{feat.title}</span>
                        <span className="text-[10px] text-slate-400 font-mono shrink-0">
                          {isDep ? `(waits for ${feat.dependsOn})` : features.length > 1 ? '(parallel)' : '(single feature)'}
                        </span>
                      </div>
                      {feat.commitSha && (
                        <span className="text-[10px] font-mono text-emerald-300 bg-emerald-500/15 border border-emerald-500/35 px-1.5 py-0.5 rounded shrink-0">
                          git:{feat.commitSha}
                        </span>
                      )}
                    </div>

                    {/* Branch Pipeline Row */}
                    <div className="relative pt-4">
                      <svg className="absolute left-[46%] top-[-4px] w-[26%] h-6 pointer-events-none" viewBox="0 0 180 26">
                        <defs>
                          <marker id={`bound-arrow-${feat.id}`} viewBox="0 0 10 10" refX="2" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                            <path d="M 10 1 L 0 5 L 10 9 z" fill="#34d399" />
                          </marker>
                        </defs>
                        <path
                          d="M 162 24 Q 90 -2 18 22"
                          fill="none"
                          stroke="#34d399"
                          strokeWidth="1.6"
                          strokeDasharray="4 4"
                          markerEnd={`url(#bound-arrow-${feat.id})`}
                        />
                        <text x="90" y="9" textAnchor="middle" fill="#6ee7b7" fontSize="9" fontFamily="JetBrains Mono, monospace">
                          bounded{feat.fixLoops > 0 ? ` (${feat.fixLoops}/${feat.maxFixLoops || 3})` : ` (≤${feat.maxFixLoops || 3})`}
                        </text>
                      </svg>

                      <div className="grid grid-cols-[90px_1fr_1fr_1fr_1fr] gap-2.5 items-start">
                        {/* Classifier B Diamond */}
                        <button
                          onClick={() => onOpenClassifierConfig('classifier-b')}
                          title="Configure Classifier B (System-1 Router / Disable & Default Model)"
                          className="group flex flex-col items-center gap-0.5"
                        >
                          <span className="text-[9.5px] font-mono text-amber-300 font-semibold">classifier B</span>
                          <div className="relative w-11 h-11 flex items-center justify-center">
                            <div
                              className={`w-8 h-8 rotate-45 rounded border-2 transition ${
                                classifierB?.enabled
                                  ? 'bg-amber-500/20 border-amber-400 group-hover:bg-amber-500/35'
                                  : 'bg-slate-800 border-slate-500'
                              }`}
                            />
                            <span className="absolute text-[9px] font-mono font-bold text-amber-200">
                              {classifierB?.enabled ? 'B' : 'OFF'}
                            </span>
                          </div>
                          <span className="text-[9px] font-mono text-cyan-200 max-w-[88px] truncate">
                            {activeBuildModel}
                          </span>
                        </button>

                        {/* BUILD */}
                        <div className="space-y-1">
                          <div
                            onClick={() => onInspectStage(phBuild?.id || null)}
                            className={`rounded-xl border-2 px-2 py-2 text-center cursor-pointer transition ${stepTone(feat.steps.build)}`}
                          >
                            <div className="text-xs font-bold">build</div>
                            <div className="text-[9px] font-mono text-cyan-200 truncate mt-0.5">
                              {classifierB?.enabled && feat.classifier
                                ? `${feat.classifier.bypassed ? 'def' : feat.classifier.tier}: ${feat.classifier.model}`
                                : `active: ${liveBuilderModel}`}
                            </div>
                          </div>
                          <div className="rounded border border-emerald-500/45 bg-emerald-950/30 px-1.5 py-0.5 text-center text-[9.5px] font-mono text-emerald-300">
                            Envelope + gates
                          </div>
                        </div>

                        {/* TEST */}
                        <div
                          onClick={() => onInspectStage(phTest?.id || null)}
                          className={`rounded-xl border-2 px-2 py-2.5 text-center cursor-pointer transition ${stepTone(feat.steps.test)}`}
                        >
                          <div className="text-xs font-bold">test</div>
                          <div className="text-[9px] font-mono text-slate-400 truncate mt-0.5">
                            {agTest?.model || feat.steps.test}
                          </div>
                        </div>

                        {/* FIX */}
                        <div className="space-y-1">
                          <div
                            onClick={() => onInspectStage(phFix?.id || null)}
                            className={`rounded-xl border-2 px-2 py-2 text-center cursor-pointer transition ${stepTone(feat.steps.fix)}`}
                          >
                            <div className="text-xs font-bold">fix</div>
                            <div className="text-[9px] font-mono text-slate-400 truncate mt-0.5">
                              {feat.fixLoops > 0 ? `fixed (${feat.fixLoops}x)` : agFix?.model || feat.steps.fix}
                            </div>
                          </div>
                          <div className="rounded border border-emerald-500/45 bg-emerald-950/30 px-1.5 py-0.5 text-center text-[9.5px] font-mono text-emerald-300">
                            Envelope + gates
                          </div>
                        </div>

                        {/* COMMIT */}
                        <div
                          onClick={() => onInspectStage(phCommit?.id || null)}
                          className={`rounded-xl border-2 px-2 py-2.5 text-center cursor-pointer transition ${stepTone(feat.steps.commit)}`}
                        >
                          <div className="text-xs font-bold">commit</div>
                          <div className="text-[9px] font-mono text-emerald-300 truncate mt-0.5">
                            {feat.commitSha || agCommit?.model || feat.steps.commit}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
   1B. GENERIC FACTORY HANDOFF GRAPH VIEW (For custom /grill-me factories)
   ========================================================================= */
const FactoryHandoffGraphView: React.FC<{
  factory: Factory;
  activeSession: SessionDetail | null;
  focusedPhaseId: string | null;
  onInspectStage: (phaseId: string | null) => void;
}> = ({ factory, activeSession, focusedPhaseId, onInspectStage }) => {
  const agents = factory.subAgents || [];
  const nodeW = 264;
  const gap = 112;
  const totalW = Math.max(1060, agents.length * (nodeW + gap) + 60);

  return (
    <div className="p-5 bg-dot-grid min-h-full">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <div>
          <div className="text-xs font-bold text-slate-100">
            Agent Handoff Strategy & Typed Protocol Graph — {factory.name}
          </div>
          <div className="text-[11px] text-slate-400">
            Click any stage node to inspect its real-time session trace log, prompts, envelopes, and gate checks in the right panel.
          </div>
        </div>
      </div>

      <div className="relative mx-auto" style={{ width: totalW, minHeight: 310 }}>
        <svg className="absolute inset-0 pointer-events-none" width={totalW} height={260}>
          <defs>
            <marker id="ho-arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#22d3ee" />
            </marker>
          </defs>
          {agents.slice(0, -1).map((agent, idx) => {
            const handoff = factory.handoffs.find((h) => h.fromAgentId === agent.id);
            const x1 = 30 + idx * (nodeW + gap) + nodeW;
            const x2 = 30 + (idx + 1) * (nodeW + gap);
            const y = 124;
            return (
              <g key={agent.id}>
                <line x1={x1} y1={y} x2={x2 - 4} y2={y} stroke="#22d3ee" strokeWidth="2" markerEnd="url(#ho-arrow-active)" />
                <text x={(x1 + x2) / 2} y={y - 10} textAnchor="middle" fill="#7dd3fc" fontSize="9" fontFamily="JetBrains Mono, monospace">
                  {handoff?.envelopeName || 'EnvelopeV1'}
                </text>
              </g>
            );
          })}
        </svg>

        {agents.map((agent, idx) => {
          const left = 30 + idx * (nodeW + gap);
          const phase = activeSession?.phases.find((p) => p.agentId === agent.id || p.agentSlug === agent.slug) || null;
          const st = phase ? STATUS_BADGE[phase.status] || STATUS_BADGE.queued : null;
          const isFocused = phase && focusedPhaseId === phase.id;
          return (
            <div
              key={agent.id}
              onClick={() => onInspectStage(phase?.id || null)}
              style={{ left, top: 24, width: nodeW }}
              className={`absolute rounded-xl bg-[#0d1320] border-2 p-3 cursor-pointer transition shadow-xl ${
                isFocused ? 'border-cyan-400 ring-2 ring-cyan-500/25' : st ? st.ring : 'border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-mono uppercase text-slate-400">Stage {idx + 1}</span>
                {st && <span className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold ${st.badge}`}>{st.label}</span>}
              </div>
              <div className="text-xs font-bold text-slate-100 mt-1.5">{agent.name}</div>
              <div className="text-[10px] font-mono text-indigo-300 mt-0.5 truncate">{agent.provider}/{agent.model}</div>
              <div className="mt-2 pt-2 border-t border-slate-800 flex items-center justify-between text-[10px] font-mono text-slate-400">
                <span className="flex items-center gap-1"><Shield className="w-3 h-3 text-emerald-400" /> {agent.allowedTools.length} tools</span>
                {phase && <span className="text-emerald-400">${phase.costUsd.toFixed(4)}</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* =========================================================================
   2. DYNAMIC FEATURE-AWARE BUSINESS-STAGE KANBAN BOARD
      - Shows 1 card when Planner produces 1 feature; X cards when Planner produces X features!
      - Clicking any card opens its Real-Time Stage Trace Log in Right Panel!
   ========================================================================= */
const BusinessStageKanbanBoard: React.FC<{
  factory: Factory;
  sessions: SessionSummary[];
  activeSession: SessionDetail | null;
  onClickCard: (sessionId: string, phaseId: string | null) => void;
  onResolveApproval: (sessionId: string, phaseId: string, decision: 'approve' | 'revise' | 'reject', note: string) => Promise<void>;
}> = ({ factory, sessions, activeSession, onClickCard, onResolveApproval }) => {
  const [scope, setScope] = useState<'focused' | 'all'>('focused');
  const isDynamicFeatureFactory = factory.harnessConfig?.topology === 'sssf-parallel-branches';

  const stageCols = [
    ...factory.subAgents.map((agent, idx) => ({
      key: agent.slug,
      stageIndex: idx,
      title: agent.name,
      subtitle: `${agent.provider}/${agent.model}`,
      approvalGate: agent.approvalRequired,
      isCompletedCol: false,
    })),
    {
      key: '__completed__',
      stageIndex: factory.subAgents.length,
      title: 'Completed',
      subtitle: 'All gates verified & committed',
      approvalGate: false,
      isCompletedCol: true,
    },
  ];

  // Build dynamic cards (per-feature for Auto-Routed Feature Factory, per-session for generic factories)
  interface KanbanCardItem {
    cardId: string;
    sessionId: string;
    sessionTitle: string;
    phaseId: string | null;
    columnKey: string;
    status: string;
    badgeLabel: string;
    title: string;
    subtitle: string;
    featureId?: string;
    dependsOn?: string | null;
    modelTag?: string;
    fixLoops?: number;
    commitSha?: string | null;
    costUsd: number;
    awaitingApproval: boolean;
  }

  const scopedSessions =
    scope === 'focused' && activeSession
      ? sessions.filter((s) => s.id === activeSession.id)
      : sessions;

  const cards: KanbanCardItem[] = [];

  for (const s of scopedSessions) {
    const featMap = s.id === activeSession?.id
      ? Object.fromEntries(extractSessionFeatures(activeSession).map((f) => [f.id, f]))
      : s.branchStates || null;
    const featList = featMap ? (Object.values(featMap) as FeatureBranchState[]) : [];

    if (isDynamicFeatureFactory && featList.length > 0) {
      for (const feat of featList) {
        const colKey = getFeatureCurrentStageKey(feat);
        const targetPhase = s.phasesSummary?.find((p) => p.agentSlug === colKey) || s.phasesSummary?.[s.phasesSummary.length - 1];
        const featStatus =
          colKey === '__completed__'
            ? 'completed'
            : feat.steps.build === 'queued' && feat.dependsOn
            ? 'queued'
            : 'running';

        cards.push({
          cardId: `${s.id}::${feat.id}`,
          sessionId: s.id,
          sessionTitle: s.title,
          phaseId: targetPhase?.id || s.currentPhaseId,
          columnKey: colKey,
          status: featStatus,
          badgeLabel: featStatus === 'completed' ? 'Committed' : feat.dependsOn && featStatus === 'queued' ? `Waits: ${feat.dependsOn}` : 'In Progress',
          title: feat.title,
          subtitle: s.title,
          featureId: feat.id,
          dependsOn: feat.dependsOn,
          modelTag: feat.classifier?.model || factory.subAgents.find((a) => a.slug === 'ft-builder')?.model,
          fixLoops: feat.fixLoops,
          commitSha: feat.commitSha,
          costUsd: s.totalCostUsd / Math.max(1, featList.length),
          awaitingApproval: false,
        });
      }
    } else {
      const colKey = s.status === 'completed' ? '__completed__' : s.currentStageSlug || factory.subAgents[0]?.slug || '__completed__';
      cards.push({
        cardId: s.id,
        sessionId: s.id,
        sessionTitle: s.title,
        phaseId: s.currentPhaseId,
        columnKey: colKey,
        status: s.status,
        badgeLabel: (STATUS_BADGE[s.status] || STATUS_BADGE.queued).label,
        title: s.title,
        subtitle: s.objective,
        costUsd: s.totalCostUsd,
        awaitingApproval: s.awaitingApproval,
      });
    }
  }

  return (
    <div className="p-3 h-full flex flex-col overflow-hidden">
      <div className="mb-2.5 px-1 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div>
          <div className="text-xs font-bold text-slate-100">
            Business Process Kanban — {factory.name}
          </div>
          <div className="text-[11px] text-slate-400">
            Displays each individual feature decomposed by Planner (1 feature → 1 card; N features → N cards). Click any card for its live stage trace log.
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-[11px]">
            <button
              onClick={() => setScope('focused')}
              className={`px-2 py-0.5 rounded font-medium transition ${
                scope === 'focused' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Active Session ({scope === 'focused' ? cards.length : extractSessionFeatures(activeSession).length || 1} ft)
            </button>
            <button
              onClick={() => setScope('all')}
              className={`px-2 py-0.5 rounded font-medium transition ${
                scope === 'all' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All Sessions ({sessions.length})
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto">
        <div
          className="grid gap-2.5 h-full"
          style={{ gridTemplateColumns: `repeat(${stageCols.length}, minmax(225px, 1fr))` }}
        >
          {stageCols.map((col, idx) => {
            const colCards = cards.filter((c) => c.columnKey === col.key);
            const borderAccent = col.isCompletedCol
              ? 'border-t-emerald-500'
              : col.approvalGate
              ? 'border-t-amber-500'
              : 'border-t-cyan-500';

            return (
              <div
                key={col.key}
                className={`rounded-xl bg-[#0b101b] border border-slate-800/90 border-t-2 ${borderAccent} flex flex-col min-h-[420px]`}
              >
                <div className="px-3 py-2.5 border-b border-slate-800/80">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="text-xs font-bold text-slate-100 truncate">
                      {col.isCompletedCol ? col.title : `${idx + 1}. ${col.title}`}
                    </div>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 shrink-0">
                      {colCards.length}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 truncate mt-1">{col.subtitle}</div>
                </div>

                <div className="p-2 space-y-2 flex-1 overflow-y-auto">
                  {colCards.map((c) => {
                    const st = STATUS_BADGE[c.status] || STATUS_BADGE.queued;
                    return (
                      <div
                        key={c.cardId}
                        onClick={() => onClickCard(c.sessionId, c.phaseId)}
                        className="rounded-xl p-3 border bg-[#111827] border-slate-800 hover:border-cyan-500/60 cursor-pointer transition space-y-2"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5">
                            {c.featureId && (
                              <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-bold ${c.dependsOn ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/35'}`}>
                                {c.featureId}
                              </span>
                            )}
                            <span className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded border font-semibold ${st.badge}`}>
                              {c.badgeLabel}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-emerald-400">${c.costUsd.toFixed(3)}</span>
                        </div>

                        <div>
                          <div className="text-xs font-bold text-slate-100 leading-snug">{c.title}</div>
                          <div className="text-[10.5px] text-slate-400 truncate mt-0.5">{c.subtitle}</div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono pt-1 border-t border-slate-800/80">
                          {c.modelTag ? (
                            <span className="text-amber-200 truncate max-w-[130px]">{c.modelTag}</span>
                          ) : (
                            <span className="text-cyan-300/80 flex items-center gap-1"><ScrollText className="w-3 h-3" /> Trace</span>
                          )}
                          {c.commitSha ? (
                            <span className="text-emerald-300">git:{c.commitSha}</span>
                          ) : c.fixLoops && c.fixLoops > 0 ? (
                            <span className="text-amber-300">fix:{c.fixLoops}x</span>
                          ) : (
                            <span className="text-slate-500">Trace →</span>
                          )}
                        </div>

                        {c.awaitingApproval && c.phaseId && (
                          <div className="pt-1 flex gap-1.5" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => onResolveApproval(c.sessionId, c.phaseId!, 'approve', 'Approved from Kanban')}
                              className="flex-1 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-semibold"
                            >
                              Approve
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {colCards.length === 0 && (
                    <div className="h-24 rounded-lg border border-dashed border-slate-800/80 flex items-center justify-center text-[10px] text-slate-600">
                      Empty
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
   3. DYNAMIC FEATURE-AWARE GANTT TIMELINE VIEW
      - Shows Planner + 1 Gantt lane per Planner-decomposed feature (1 feature = 1 lane; X features = X lanes!)
      - Visually reveals parallel execution & dependency waits!
   ========================================================================= */
const FactoryGanttTimeline: React.FC<{
  factory: Factory;
  factorySessions: SessionSummary[];
  activeSession: SessionDetail | null;
  features: FeatureBranchState[];
  focusedPhaseId: string | null;
  onInspectStage: (sessionId: string, phaseId: string | null) => void;
}> = ({ factory, factorySessions, activeSession, features, focusedPhaseId, onInspectStage }) => {
  if (!activeSession) {
    return (
      <div className="p-8 text-center text-slate-500 text-sm">
        Select a session from the left panel or type a prompt at the bottom to start a new session under {factory.name}.
      </div>
    );
  }

  const isDynamicFeatureFactory = factory.harnessConfig?.topology === 'sssf-parallel-branches' && features.length > 0;
  const phPlanner = activeSession.phases.find((p) => p.agentSlug === 'prd-planner') || activeSession.phases[0];
  const phBuild = activeSession.phases.find((p) => p.agentSlug === 'ft-builder') || activeSession.phases[1];

  const allTs = [
    ...activeSession.phases.flatMap((p) => [p.startedAt, p.completedAt]),
    ...features.flatMap((f) => [f.startedAt, f.completedAt]),
  ]
    .filter(Boolean)
    .map((t) => new Date(t as string).getTime());

  const minTs = allTs.length > 0 ? Math.min(...allTs) : Date.now() - 60000;
  const maxTs = Math.max(minTs + 10000, ...(allTs.length > 0 ? allTs : [Date.now()]), activeSession.status !== 'completed' ? Date.now() : 0);
  const spanMs = Math.max(1000, maxTs - minTs);

  return (
    <div className="p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-cyan-400" />
            Gantt Timeline — {activeSession.title}
          </div>
          <div className="text-[11px] text-slate-400">
            {isDynamicFeatureFactory
              ? `Showing Planner + ${features.length} dynamic feature subflow lane${features.length > 1 ? 's' : ''} (parallel overlaps & dependency waits). Click any lane for live trace logs.`
              : 'Click any stage bar to inspect its real-time trace log in the right panel.'}
          </div>
        </div>
        <div className="flex items-center gap-3 text-[10px] font-mono">
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-indigo-500" /> PRD Planner</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-cyan-500" /> Parallel Feature</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-amber-500" /> Dependent Feature</span>
        </div>
      </div>

      <div className="rounded-xl bg-[#0b101b] border border-slate-800 overflow-hidden">
        <div className="grid grid-cols-[260px_1fr] border-b border-slate-800 bg-[#080c14] text-[10px] font-mono text-slate-400">
          <div className="px-3 py-2 border-r border-slate-800 font-semibold">
            {isDynamicFeatureFactory ? 'Planner / Dynamic Feature Subflow' : 'Business Stage / Swimlane'}
          </div>
          <div className="px-3 py-2 flex justify-between">
            <span>0s ({new Date(minTs).toLocaleTimeString()})</span>
            <span>+{Math.round(spanMs / 4000)}s</span>
            <span>+{Math.round(spanMs / 2000)}s</span>
            <span>+{Math.round((spanMs * 3) / 4000)}s</span>
            <span>+{Math.round(spanMs / 1000)}s</span>
          </div>
        </div>

        {isDynamicFeatureFactory ? (
          <>
            {/* Row 1: PRD Planner */}
            {phPlanner && (() => {
              const sMs = phPlanner.startedAt ? new Date(phPlanner.startedAt).getTime() : minTs;
              const eMs = phPlanner.completedAt ? new Date(phPlanner.completedAt).getTime() : maxTs;
              const leftPct = Math.max(0, ((sMs - minTs) / spanMs) * 100);
              const widthPct = Math.max(6, ((eMs - sMs) / spanMs) * 100);
              return (
                <div
                  onClick={() => onInspectStage(activeSession.id, phPlanner.id)}
                  className={`grid grid-cols-[260px_1fr] border-b border-slate-800/70 cursor-pointer transition ${
                    focusedPhaseId === phPlanner.id ? 'bg-cyan-950/30' : 'hover:bg-slate-900/50'
                  }`}
                >
                  <div className="px-3 py-2.5 border-r border-slate-800">
                    <div className="text-xs font-bold text-indigo-200 truncate">Planner (PRD Documents)</div>
                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                      Emitted {features.length} feature{features.length > 1 ? 's' : ''} • {((eMs - sMs) / 1000).toFixed(1)}s
                    </div>
                  </div>
                  <div className="relative px-2 py-3 flex items-center">
                    <div className="w-full h-7 bg-slate-950/70 rounded relative overflow-hidden">
                      <div
                        style={{ left: `${Math.min(92, leftPct)}%`, width: `${Math.min(100 - leftPct, widthPct)}%` }}
                        className="absolute top-1 bottom-1 rounded border bg-indigo-600/80 border-indigo-400 px-2 flex items-center justify-between text-[10px] font-mono text-white font-semibold overflow-hidden whitespace-nowrap"
                      >
                        <span className="truncate">PRD + Envelope & Gates</span>
                        <span className="ml-2">${phPlanner.costUsd.toFixed(3)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Rows 2..N+1: One Gantt lane per dynamic feature ft-1..ft-X! */}
            {features.map((feat, idx) => {
              const sMs = feat.startedAt ? new Date(feat.startedAt).getTime() : minTs + (idx + 1) * 2000;
              const eMs = feat.completedAt ? new Date(feat.completedAt).getTime() : maxTs;
              const leftPct = Math.max(0, ((sMs - minTs) / spanMs) * 100);
              const widthPct = Math.max(7, ((eMs - sMs) / spanMs) * 100);
              const isDep = Boolean(feat.dependsOn);
              return (
                <div
                  key={feat.id}
                  onClick={() => onInspectStage(activeSession.id, phBuild?.id || null)}
                  className="grid grid-cols-[260px_1fr] border-b border-slate-800/70 last:border-0 hover:bg-slate-900/50 cursor-pointer transition"
                >
                  <div className="px-3 py-2.5 border-r border-slate-800">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[9.5px] font-mono px-1.5 py-0.2 rounded font-bold ${isDep ? 'bg-amber-500/20 text-amber-300' : 'bg-cyan-500/20 text-cyan-300'}`}>
                        {feat.id}
                      </span>
                      <span className="text-xs font-semibold text-slate-100 truncate">{feat.title}</span>
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 flex items-center justify-between mt-0.5">
                      <span className="truncate">{isDep ? `waits for ${feat.dependsOn}` : 'parallel'}</span>
                      <span>{((eMs - sMs) / 1000).toFixed(1)}s</span>
                    </div>
                  </div>
                  <div className="relative px-2 py-3 flex items-center">
                    <div className="w-full h-7 bg-slate-950/70 rounded relative overflow-hidden">
                      <div
                        style={{ left: `${Math.min(92, leftPct)}%`, width: `${Math.min(100 - leftPct, widthPct)}%` }}
                        className={`absolute top-1 bottom-1 rounded border px-2 flex items-center justify-between text-[10px] font-mono text-white font-semibold overflow-hidden whitespace-nowrap ${
                          isDep ? 'bg-amber-600/80 border-amber-300' : 'bg-cyan-600/80 border-cyan-300'
                        }`}
                      >
                        <span className="truncate flex items-center gap-1.5">
                          <GitBranch className="w-3 h-3 shrink-0" />
                          {feat.classifier?.model || 'default'} • build→test{feat.fixLoops > 0 ? `→fix(${feat.fixLoops}x)` : ''}→commit
                        </span>
                        {feat.commitSha && <span className="ml-2 opacity-90">{feat.commitSha}</span>}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        ) : (
          activeSession.phases.map((p, idx) => {
            const startMs = p.startedAt ? new Date(p.startedAt).getTime() : null;
            const endMs = p.completedAt ? new Date(p.completedAt).getTime() : startMs ? maxTs : null;
            const leftPct = startMs !== null ? Math.max(0, ((startMs - minTs) / spanMs) * 100) : idx * 22;
            const widthPct = startMs !== null && endMs !== null ? Math.max(5, ((endMs - startMs) / spanMs) * 100) : 14;
            const durationSec = startMs && endMs ? ((endMs - startMs) / 1000).toFixed(1) : '—';
            return (
              <div
                key={p.id}
                onClick={() => onInspectStage(activeSession.id, p.id)}
                className="grid grid-cols-[260px_1fr] border-b border-slate-800/70 last:border-0 hover:bg-slate-900/50 cursor-pointer transition"
              >
                <div className="px-3 py-2.5 border-r border-slate-800">
                  <div className="text-xs font-semibold text-slate-100 truncate">{idx + 1}. {p.agentName}</div>
                  <div className="text-[10px] font-mono text-slate-400 flex justify-between mt-0.5">
                    <span>{p.swimlane}</span>
                    <span>{durationSec}s</span>
                  </div>
                </div>
                <div className="relative px-2 py-3 flex items-center">
                  <div className="w-full h-7 bg-slate-950/70 rounded relative overflow-hidden">
                    <div
                      style={{ left: `${Math.min(93, leftPct)}%`, width: `${Math.min(100 - leftPct, widthPct)}%` }}
                      className="absolute top-1 bottom-1 rounded border bg-cyan-500/80 border-cyan-300 px-2 flex items-center justify-between text-[10px] font-mono text-white font-semibold"
                    >
                      <span className="truncate">{p.agentName}</span>
                      <span>${p.costUsd.toFixed(3)}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Quick Session Switcher Strip */}
      {factorySessions.length > 1 && (
        <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-3 space-y-2">
          <div className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            Compare Sessions in {factory.name}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {factorySessions.map((s) => (
              <button
                key={s.id}
                onClick={() => onInspectStage(s.id, s.currentPhaseId)}
                className={`text-left p-2.5 rounded-lg border transition ${
                  s.id === activeSession.id ? 'bg-cyan-950/30 border-cyan-500/60' : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-cyan-300 font-semibold">{s.featureCount || 1} feature{(s.featureCount || 1) > 1 ? 's' : ''}</span>
                  <span className="text-emerald-400">${s.totalCostUsd.toFixed(3)}</span>
                </div>
                <div className="text-xs font-semibold text-slate-100 truncate mt-0.5">{s.title}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
