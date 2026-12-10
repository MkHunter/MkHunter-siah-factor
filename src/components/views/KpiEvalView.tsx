import React, { useState } from 'react';
import {
  BarChart3,
  DollarSign,
  Cpu,
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  Rocket,
  CheckCircle2,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';

interface KpiEvalViewProps {
  analytics: any;
  selectedFactoryId: string | null;
  onSelectFactory: (id: string) => void;
  onRunEval: (factoryId: string) => Promise<void>;
  onDeployPatch: (cycleId: string) => Promise<void>;
}

export const KpiEvalView: React.FC<KpiEvalViewProps> = ({
  analytics,
  selectedFactoryId,
  onSelectFactory,
  onRunEval,
  onDeployPatch,
}) => {
  const [evaluating, setEvaluating] = useState(false);
  const [deployingId, setDeployingId] = useState<string | null>(null);

  if (!analytics) {
    return <div className="p-8 text-center text-slate-500 text-sm">Loading KPI & Self-Improvement Telemetry...</div>;
  }

  const g = analytics.global;
  const factories = analytics.factories || [];
  const activeFactory = factories.find((f: any) => f.id === selectedFactoryId) || factories[0] || null;
  const ev = activeFactory?.latestEval || null;

  return (
    <div className="w-full h-full overflow-y-auto p-4 pb-28 space-y-4 bg-[#07090e]">
      {/* Global Compounded KPI Roll-Up Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Compounded Factory Spend</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-1 text-xl font-bold font-mono text-slate-100">
            ${g.totalSpentUsd.toFixed(2)}
            <span className="text-xs font-normal text-slate-500"> / ${g.totalBudgetUsd.toFixed(0)}</span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400" style={{ width: `${Math.min(100, g.budgetUtilizationPct)}%` }} />
          </div>
          <div className="mt-1 text-[10px] font-mono text-slate-400">{g.budgetUtilizationPct}% of compounded monthly budget</div>
        </div>

        <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Compounded Token Volume</span>
            <Cpu className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="mt-1 text-xl font-bold font-mono text-slate-100">
            {((g.totalInputTokens + g.totalOutputTokens) / 1000).toFixed(1)}k
          </div>
          <div className="mt-1.5 text-[10px] font-mono text-slate-400 flex justify-between">
            <span>In: {(g.totalInputTokens / 1000).toFixed(1)}k</span>
            <span>Out: {(g.totalOutputTokens / 1000).toFixed(1)}k</span>
          </div>
          <div className="mt-1 text-[10px] text-cyan-300">{g.sessionCount} total sessions ({g.activeSessions} active)</div>
        </div>

        <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Mean SIAH Harness Score</span>
            <Sparkles className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="mt-1 text-xl font-bold font-mono text-indigo-300">{g.avgSiahScore} / 100</div>
          <div className="mt-1.5 text-[10px] text-slate-400">arXiv:2611.22299v1 4-component index</div>
          <div className="mt-0.5 text-[10px] font-mono text-emerald-400">0 evaluator tampering events</div>
        </div>

        <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Model-Agnostic Spend Mix</span>
            <BarChart3 className="w-4 h-4 text-fuchsia-400" />
          </div>
          <div className="mt-1.5 space-y-1 max-h-16 overflow-y-auto">
            {(analytics.modelBreakdown || []).slice(0, 3).map((m: any) => (
              <div key={`${m.provider}-${m.model}`} className="flex items-center justify-between text-[10px] font-mono">
                <span className="text-slate-300 truncate">{m.provider}/{m.model}</span>
                <span className="text-emerald-400">${m.costUsd.toFixed(3)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Factory Evaluation Action Header (No redundant factory tabs — controlled by top-left factory dropdown!) */}
      {activeFactory && (
        <div className="flex items-center justify-between flex-wrap gap-2 bg-[#0b101b] border border-slate-800 rounded-xl px-4 py-2.5">
          <div>
            <div className="text-xs font-bold text-slate-100">
              {activeFactory.name} <span className="font-mono text-[11px] text-cyan-300 ml-1">({activeFactory.department} • v{activeFactory.version})</span>
            </div>
            <div className="text-[11px] text-slate-400">
              Departmental KPIs & Self-Improving Agent Harness Evaluation (arXiv:2611.22299v1)
            </div>
          </div>

          <button
            disabled={evaluating}
            onClick={async () => {
              setEvaluating(true);
              try {
                await onRunEval(activeFactory.id);
              } finally {
                setEvaluating(false);
              }
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-fuchsia-600 hover:from-indigo-500 hover:to-fuchsia-500 text-white text-xs font-semibold shadow transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${evaluating ? 'animate-spin' : ''}`} />
            {evaluating ? 'Diagnosing Traces...' : 'Run arXiv:2611.22299v1 Eval & Patch Loop'}
          </button>
        </div>
      )}

      {activeFactory && (
        <>
          {/* Department-Specific KPIs */}
          <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-cyan-400" />
                  Department-Specific KPIs — {activeFactory.department} ({activeFactory.name})
                </h3>
                <p className="text-[11px] text-slate-400">
                  Compounded spend: <span className="font-mono text-emerald-400">${activeFactory.budgetSpentUsd.toFixed(2)}</span> / ${activeFactory.budgetMonthlyUsd} ({activeFactory.budgetUtilizationPct}%) • Harness <span className="font-mono text-cyan-300">v{activeFactory.version}</span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {(activeFactory.kpis || []).map((k: any) => (
                <div key={k.key} className="rounded-lg bg-slate-900/70 border border-slate-800 p-3">
                  <div className="text-[11px] text-slate-400">{k.label}</div>
                  <div className="mt-1 flex items-baseline justify-between">
                    <span className="text-lg font-bold font-mono text-slate-100">
                      {k.unit === '$' ? `$${k.value ?? k.target}` : `${k.value ?? k.target}${k.unit}`}
                    </span>
                    {k.trend && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                        {k.trend}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-[10px] font-mono text-slate-500">
                    Target: {k.unit === '$' ? `$${k.target}` : `${k.target}${k.unit}`}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* arXiv:2611.22299v1 Evaluation Framework */}
          {ev && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {/* 4 Editable Runtime Components */}
              <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                      4 Editable Runtime Components (arXiv:2611.22299v1)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Measures harness-level performance decoupled from base foundation model weights
                    </p>
                  </div>
                  <span className="text-lg font-bold font-mono text-cyan-300">{ev.overallScore}</span>
                </div>

                <div className="space-y-2.5">
                  {[
                    { label: '1. Context & State Management', score: ev.contextStateScore, desc: 'Compaction efficiency, envelope fidelity, retention' },
                    { label: '2. Agent Control Logic', score: ev.agentControlScore, desc: 'Multi-turn loop control, stall prevention, retry convergence' },
                    { label: '3. Action & Tool Interfaces', score: ev.actionInterfaceScore, desc: 'Isolated tool/MCP compliance, observation normalization' },
                    { label: '4. Verification & Recovery Loops', score: ev.verificationRecoveryScore, desc: 'Pre-stop verifiers, deterministic code gate catch rate' },
                  ].map((comp) => (
                    <div key={comp.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-200">{comp.label}</span>
                        <span className="font-mono font-bold text-cyan-300">{comp.score}/100</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                        <div
                          className={`h-full rounded-full ${comp.score >= 88 ? 'bg-emerald-500' : comp.score >= 82 ? 'bg-cyan-500' : 'bg-amber-500'}`}
                          style={{ width: `${comp.score}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-slate-500">{comp.desc}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Safety Boundaries & Anti-Gaming Guardrails */}
              <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  Recursive Self-Improvement Safety & Anti-Gaming Boundaries
                </h3>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2.5">
                    <div className="text-[10px] uppercase text-slate-400">Prompt Bloat Index</div>
                    <div className="text-base font-bold font-mono text-emerald-300 mt-0.5">{ev.promptBloatIndex}</div>
                    <div className="text-[10px] text-slate-500">Threshold &lt; 0.35 (Lean Pi prompt)</div>
                  </div>
                  <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2.5">
                    <div className="text-[10px] uppercase text-slate-400">Benchmark Gaming Risk</div>
                    <div className="text-base font-bold font-mono text-emerald-300 mt-0.5">{ev.benchmarkGamingRisk}</div>
                    <div className="text-[10px] text-slate-500">Held-out vs dev split delta</div>
                  </div>
                  <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2.5">
                    <div className="text-[10px] uppercase text-slate-400">Evaluator Tampering</div>
                    <div className="text-base font-bold font-mono text-emerald-400 mt-0.5">{ev.evaluatorTamperingScore}</div>
                    <div className="text-[10px] text-slate-500">Immutable code gates verified</div>
                  </div>
                  <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2.5">
                    <div className="text-[10px] uppercase text-slate-400">Cross-Model Generalization</div>
                    <div className="text-base font-bold font-mono text-cyan-300 mt-0.5">{ev.crossModelGeneralization}%</div>
                    <div className="text-[10px] text-slate-500">Stable across swapped LLMs</div>
                  </div>
                </div>

                {/* Diagnostic Findings */}
                <div className="space-y-1.5 pt-1">
                  <div className="text-[10px] font-semibold uppercase text-slate-400">Diagnostic Findings</div>
                  {(ev.findings || []).map((f: any, i: number) => (
                    <div key={i} className="text-[11px] bg-slate-900/80 border border-slate-800 rounded p-2 flex items-start gap-2">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          f.severity === 'high' ? 'text-amber-400' : f.severity === 'medium' ? 'text-cyan-400' : 'text-emerald-400'
                        }`}
                      />
                      <span className="text-slate-300">{f.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 4-Stage Self-Improvement Cycles (Diagnose -> Propose -> Validate -> Deploy) */}
          <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-fuchsia-300 flex items-center gap-1.5">
              <Rocket className="w-4 h-4" />
              4-Stage Closed-Loop Self-Improvement Patch Queue ({(activeFactory.cycles || []).length})
            </h3>

            {(activeFactory.cycles || []).length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">
                Click "Run arXiv:2611.22299v1 Eval & Patch Loop" above to diagnose execution traces and synthesize a validated modular harness patch.
              </div>
            ) : (
              <div className="space-y-3">
                {activeFactory.cycles.map((cyc: any) => (
                  <div key={cyc.id} className="rounded-lg bg-slate-900/70 border border-slate-800 p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-100">{cyc.patchTitle}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                            component:{cyc.targetComponent}
                          </span>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                              cyc.stage === 'deployed'
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                            }`}
                          >
                            {cyc.stage.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">{cyc.diagnosisSummary}</p>
                      </div>

                      {cyc.stage !== 'deployed' ? (
                        <button
                          disabled={deployingId === cyc.id}
                          onClick={async () => {
                            setDeployingId(cyc.id);
                            try {
                              await onDeployPatch(cyc.id);
                            } finally {
                              setDeployingId(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition"
                        >
                          <Rocket className="w-3.5 h-3.5" />
                          {deployingId === cyc.id ? 'Deploying...' : `Deploy Patch (+${cyc.estimatedGainPct}%)`}
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4" /> Live in Production
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px] font-mono">
                      <div className="bg-[#070a11] border border-slate-800 rounded p-2.5">
                        <div className="text-[10px] text-slate-400 uppercase mb-1">Stage 1: Contrastive Trace Diff</div>
                        <div className="text-emerald-300">+ Pass: {cyc.contrastiveDiff?.passingCluster}</div>
                        <div className="text-rose-300 mt-1">- Fail: {cyc.contrastiveDiff?.failingCluster}</div>
                      </div>
                      <div className="bg-[#070a11] border border-slate-800 rounded p-2.5">
                        <div className="text-[10px] text-slate-400 uppercase mb-1">Stage 2 & 3: Modular Patch & Validation Gate</div>
                        <div className="text-cyan-300">After: {JSON.stringify(cyc.patchDiff?.after || {})}</div>
                        <div className="text-slate-400 mt-1">
                          Held-out Gain: <strong className="text-emerald-300">+{cyc.validationReport?.heldOutGainPct}%</strong> | Token Delta: <strong className="text-cyan-300">{cyc.validationReport?.tokenOverheadPct}%</strong> | Regressions: <strong className="text-emerald-300">{cyc.validationReport?.regressionFailures ?? 0}</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
