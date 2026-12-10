import React, { useEffect, useState } from 'react';
import {
  GitFork,
  Save,
  Play,
  Power,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Cpu,
  Sliders,
} from 'lucide-react';
import {
  DecisionClassifierConfig,
  DecisionModelSpec,
  Factory,
  ModelSpec,
} from '../../types';
import { ModelFuzzySelect, ALLOWED_AGENT_PROVIDERS } from '../ModelFuzzySelect';

interface ClassifierRouterViewProps {
  factory: Factory | null;
  models: ModelSpec[];
  decisionModels: DecisionModelSpec[];
  initialClassifierKey?: string | null;
  onSaveClassifier: (factoryId: string, classifierKey: string, patch: DecisionClassifierConfig) => Promise<void>;
  onTestClassifier: (factoryId: string, classifierKey: string, promptText: string, contextTokens: number) => Promise<any>;
}

const TIER_STYLES: Record<string, { border: string; bg: string; title: string; badge: string }> = {
  emerald: {
    border: 'border-emerald-500/60',
    bg: 'bg-emerald-950/25',
    title: 'text-emerald-300',
    badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40',
  },
  blue: {
    border: 'border-sky-500/60',
    bg: 'bg-sky-950/25',
    title: 'text-sky-300',
    badge: 'bg-sky-500/20 text-sky-200 border-sky-500/40',
  },
  rose: {
    border: 'border-rose-500/60',
    bg: 'bg-rose-950/25',
    title: 'text-rose-300',
    badge: 'bg-rose-500/20 text-rose-200 border-rose-500/40',
  },
  amber: {
    border: 'border-amber-500/65',
    bg: 'bg-amber-950/25',
    title: 'text-amber-300',
    badge: 'bg-amber-500/20 text-amber-200 border-amber-500/40',
  },
};

const QUICK_TEST_PROMPTS = [
  'Fix a small typo in the README label',
  'Add pagination endpoint and unit tests to the billing API',
  'Design distributed multi-tenant architecture with zero-downtime database migration and race condition proof',
];

export const ClassifierRouterView: React.FC<ClassifierRouterViewProps> = ({
  factory,
  models,
  decisionModels,
  initialClassifierKey,
  onSaveClassifier,
  onTestClassifier,
}) => {
  const classifiers: DecisionClassifierConfig[] = factory?.harnessConfig?.classifiers || [];
  const [selectedKey, setSelectedKey] = useState<string>(
    initialClassifierKey || classifiers[0]?.key || ''
  );
  const [draft, setDraft] = useState<DecisionClassifierConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [testPrompt, setTestPrompt] = useState(QUICK_TEST_PROMPTS[2]);
  const [testTokens, setTestTokens] = useState(4200);
  const [testResult, setTestResult] = useState<any>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (initialClassifierKey && classifiers.some((c) => c.key === initialClassifierKey)) {
      setSelectedKey(initialClassifierKey);
    } else if (classifiers.length > 0 && !classifiers.some((c) => c.key === selectedKey)) {
      setSelectedKey(classifiers[0].key);
    }
  }, [factory?.id, initialClassifierKey, classifiers.length]);

  useEffect(() => {
    const found = classifiers.find((c) => c.key === selectedKey) || classifiers[0] || null;
    if (found) {
      setDraft(JSON.parse(JSON.stringify(found)));
      setTestResult(null);
    } else {
      setDraft(null);
    }
  }, [factory?.id, selectedKey, JSON.stringify(classifiers)]);

  if (!factory) return null;

  const createDefaultClassifierForFactory = async () => {
    const nextNum = classifiers.length + 1;
    const key = `classifier-${String.fromCharCode(96 + nextNum)}`;
    const newCfg: DecisionClassifierConfig = {
      key,
      name: `Classifier ${String.fromCharCode(64 + nextNum)}`,
      placement: `Pre-Stage Middleware (${factory.subAgents[0]?.name || 'Agent'})`,
      targetAgentSlug: factory.subAgents[0]?.slug || 'agent',
      enabled: true,
      decisionModel: 'jev',
      defaultModel: {
        provider: 'google',
        model: 'gemini-4-neon',
        thinkingLevel: 'high',
        label: 'Gemini 4 Neon High',
      },
      tiers: [
        { key: 'simple', label: 'Simple', subtitle: 'smallest cheapest model', color: 'emerald', provider: 'opencode-go', model: 'glm-5.3-flash', thinkingLevel: 'off', modelLabel: 'GLM 5.3 Flash' },
        { key: 'medium', label: 'Medium', subtitle: 'mid-size model', color: 'blue', provider: 'google', model: 'gemini-4-hydrogen', thinkingLevel: 'medium', modelLabel: 'Gemini 4 Hydrogen' },
        { key: 'complex', label: 'Complex', subtitle: 'frontier model', color: 'rose', provider: 'google', model: 'gemini-4-neon', thinkingLevel: 'high', modelLabel: 'Gemini 4 Neon' },
        { key: 'reasoning', label: 'Reasoning', subtitle: 'frontier model high effort', color: 'amber', provider: 'anthropic', model: 'claude-fable-5-2', thinkingLevel: 'high', modelLabel: 'Claude Fable 5.2' },
      ],
      guards: {
        enableContextEscalation: true,
        contextEscalationTokens: 48000,
        sessionAffinity: true,
        keywordOverrides: [],
      },
    };
    await onSaveClassifier(factory.id, key, newCfg);
    setSelectedKey(key);
  };

  if (!draft) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#07090e] p-6 text-center space-y-3">
        <GitFork className="w-8 h-8 text-amber-400" />
        <div className="text-sm font-bold text-slate-100">No System-1 Decision Classifiers Configured on {factory.name}</div>
        <p className="text-xs text-slate-400 max-w-md">
          Attach a LiteLLM-inspired Pi System-1 prompt routing middleware classifier (e.g., <code className="text-amber-300">jev</code> or <code className="text-amber-300">gemini-decision-1</code>) to dynamically route prompts across simple/medium/complex/reasoning tiers.
        </p>
        <button
          onClick={createDefaultClassifierForFactory}
          className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold transition"
        >
          + Add Decision Classifier A
        </button>
      </div>
    );
  }

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveClassifier(factory.id, draft.key, draft);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (promptOverride?: string) => {
    setTesting(true);
    try {
      // Persist latest draft first so the test reflects live edits immediately
      await onSaveClassifier(factory.id, draft.key, draft);
      const res = await onTestClassifier(factory.id, draft.key, promptOverride ?? testPrompt, testTokens);
      setTestResult(res);
    } finally {
      setTesting(false);
    }
  };

  const findModelLabel = (provider: string, model: string) =>
    models.find((m) => m.provider === provider && m.model === model)?.label || `${provider}/${model}`;

  return (
    <div className="w-full h-full overflow-y-auto p-4 pb-28 space-y-4 bg-[#07090e]">
      {/* Classifier Switcher & Enable/Disable Header */}
      <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {classifiers.map((c) => {
            const active = c.key === draft.key;
            return (
              <button
                key={c.key}
                onClick={() => setSelectedKey(c.key)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-2 transition ${
                  active
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-100'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${c.enabled ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                <span>{c.name}</span>
                <span className="text-[10px] font-mono opacity-75">
                  ({c.enabled ? c.decisionModel : 'DISABLED'})
                </span>
              </button>
            );
          })}
          <button
            onClick={createDefaultClassifierForFactory}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-dashed border-slate-700 text-xs text-slate-400 hover:text-cyan-300 transition"
          >
            + Add Classifier
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* Enable / Disable Classifier Toggle */}
          <button
            onClick={() => setDraft({ ...draft, enabled: !draft.enabled })}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition ${
              draft.enabled
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/30'
                : 'bg-rose-500/20 border-rose-500/50 text-rose-300 hover:bg-rose-500/30'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {draft.enabled ? 'Classifier Enabled (Auto-Routing)' : 'Classifier Disabled (Default Model)'}
          </button>

          <button
            onClick={handleSave}
            disabled={saving}
            className="px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Syncing...' : savedNotice ? 'Saved to Disk ✓' : 'Save Router'}
          </button>
        </div>
      </div>

      {/* DISABLED BYPASS DEFAULT MODEL PANEL (Always visible & highlighted when disabled!) */}
      <div
        className={`rounded-xl p-4 border transition ${
          !draft.enabled
            ? 'bg-amber-950/30 border-amber-400/70 shadow-lg shadow-amber-500/10'
            : 'bg-[#0b101b] border-slate-800'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-slate-100 flex items-center gap-2">
              <Cpu className={`w-4 h-4 ${!draft.enabled ? 'text-amber-400' : 'text-slate-400'}`} />
              <span>Default Next-Agent Model (Used When {draft.name} Is Disabled)</span>
              {!draft.enabled && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/25 text-amber-200 border border-amber-400/50">
                  ACTIVE BYPASS
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              When {draft.name} is toggled OFF, the middleware is bypassed and the next agent (<code className="text-cyan-300">{draft.targetAgentSlug || 'downstream'}</code>) executes directly on this model.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="w-72">
              <ModelFuzzySelect
                models={models}
                provider={draft.defaultModel.provider}
                model={draft.defaultModel.model}
                allowedProviders={ALLOWED_AGENT_PROVIDERS}
                compact
                onChange={(provider, model, label) =>
                  setDraft({
                    ...draft,
                    defaultModel: { ...draft.defaultModel, provider, model, label },
                  })
                }
              />
            </div>

            <select
              value={draft.defaultModel.thinkingLevel}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  defaultModel: { ...draft.defaultModel, thinkingLevel: e.target.value },
                })
              }
              className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono text-cyan-300"
            >
              <option value="off">effort: off</option>
              <option value="low">effort: low</option>
              <option value="medium">effort: medium</option>
              <option value="high">effort: high</option>
            </select>
          </div>
        </div>
      </div>

      {/* DIAGRAM 1 VISUAL FLOW: System-1 Classifier Diamond -> 4 Complexity Tiers -> Continue With Chosen Model */}
      <div
        className={`rounded-2xl bg-[#0b101b] border border-slate-800 p-5 bg-dot-grid transition ${
          !draft.enabled ? 'opacity-55' : ''
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-xs font-bold text-slate-100">
              {draft.name} — System-1 Prompt Routing Middleware ({draft.placement})
            </div>
            <div className="text-[11px] text-slate-400">
              Swap the System-1 decision model anytime and customize each tier's model & reasoning effort (LiteLLM Auto-Router architecture on Pi).
            </div>
          </div>
          <span className="text-[10px] font-mono px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-300">
            Synced to factories/{factory.slug}/classifiers.json
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr_210px] gap-4 items-center">
          {/* LEFT: Orange Classifier Diamond + Swappable System-1 Decision Model Picker */}
          <div className="rounded-xl bg-[#0d1424]/95 border border-amber-500/40 p-4 flex flex-col items-center text-center space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              {draft.name}
            </div>

            {/* Diamond SVG */}
            <div className="relative w-20 h-20 flex items-center justify-center">
              <div className="w-14 h-14 rotate-45 rounded-md bg-amber-500/15 border-2 border-amber-400 shadow-lg shadow-amber-500/20" />
              <span className="absolute text-[10px] font-mono font-bold text-amber-200">
                {draft.enabled ? 'SYS-1' : 'OFF'}
              </span>
            </div>

            <div className="w-full text-left space-y-1.5">
              <label className="text-[10px] uppercase font-semibold text-slate-400">
                Swappable Decision Model
              </label>
              <select
                value={draft.decisionModel}
                disabled={!draft.enabled}
                onChange={(e) => setDraft({ ...draft, decisionModel: e.target.value })}
                className="w-full bg-slate-950 border border-amber-500/40 rounded-lg px-2.5 py-1.5 text-xs font-mono text-amber-200 disabled:opacity-50"
              >
                {decisionModels.map((dm) => (
                  <option key={dm.id} value={dm.id}>
                    {dm.label} (~{dm.latencyMs}ms)
                  </option>
                ))}
              </select>
              <div className="space-y-0.5 pt-1 text-[10px] font-mono text-slate-400">
                {decisionModels.map((dm) => (
                  <div
                    key={dm.id}
                    onClick={() => draft.enabled && setDraft({ ...draft, decisionModel: dm.id })}
                    className={`px-2 py-0.5 rounded cursor-pointer transition ${
                      draft.decisionModel === dm.id
                        ? 'bg-amber-500/20 text-amber-200 font-semibold'
                        : 'hover:bg-slate-800/70'
                    }`}
                  >
                    • {dm.label}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* CENTER: 4 Editable Capability / Reasoning Tiers (matching Diagram 1 colors!) */}
          <div className="space-y-2.5">
            {draft.tiers.map((tier, idx) => {
              const st = TIER_STYLES[tier.color] || TIER_STYLES.blue;
              const isWinner = testResult && !testResult.bypassed && testResult.selectedTierKey === tier.key;
              return (
                <div
                  key={`${tier.key}-${idx}`}
                  className={`rounded-xl border-2 p-3 transition ${st.border} ${st.bg} ${
                    isWinner ? 'ring-2 ring-cyan-400 shadow-lg shadow-cyan-500/20 scale-[1.01]' : ''
                  }`}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-[155px_1fr_115px] gap-2 items-center">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <input
                          value={tier.key}
                          onChange={(e) => {
                            const nextTiers = [...draft.tiers];
                            nextTiers[idx] = { ...tier, key: e.target.value, label: e.target.value };
                            setDraft({ ...draft, tiers: nextTiers });
                          }}
                          className={`w-24 bg-transparent font-bold text-xs uppercase tracking-wide focus:outline-none border-b border-transparent focus:border-slate-500 ${st.title}`}
                        />
                        {isWinner && (
                          <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-cyan-500/30 text-cyan-100 border border-cyan-400">
                            ROUTED
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{tier.subtitle}</div>
                    </div>

                    <ModelFuzzySelect
                      models={models}
                      provider={tier.provider}
                      model={tier.model}
                      allowedProviders={ALLOWED_AGENT_PROVIDERS}
                      disabled={!draft.enabled}
                      compact
                      onChange={(provider, model, label) => {
                        const nextTiers = [...draft.tiers];
                        nextTiers[idx] = { ...tier, provider, model, modelLabel: label };
                        setDraft({ ...draft, tiers: nextTiers });
                      }}
                    />

                    <select
                      value={tier.thinkingLevel}
                      disabled={!draft.enabled}
                      onChange={(e) => {
                        const nextTiers = [...draft.tiers];
                        nextTiers[idx] = { ...tier, thinkingLevel: e.target.value };
                        setDraft({ ...draft, tiers: nextTiers });
                      }}
                      className="bg-[#090d16] border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] font-mono text-slate-200"
                    >
                      <option value="off">effort: off</option>
                      <option value="low">effort: low</option>
                      <option value="medium">effort: medium</option>
                      <option value="high">effort: high</option>
                    </select>
                  </div>
                </div>
              );
            })}
          </div>

          {/* RIGHT: Continue With Chosen Model */}
          <div className="rounded-xl bg-[#0d1424]/95 border-2 border-sky-500/50 p-4 flex flex-col items-center text-center space-y-2.5">
            <ArrowRight className="w-5 h-5 text-sky-400" />
            <div className="text-xs font-bold text-sky-200">Continue With Chosen Model</div>
            <div className="text-[10px] font-mono text-slate-400">
              Next Pi Agent: <span className="text-cyan-300">{draft.targetAgentSlug || 'downstream'}</span>
            </div>
            {testResult ? (
              <div className="w-full rounded-lg bg-slate-950 border border-cyan-500/40 p-2 text-left font-mono text-[10px] space-y-1">
                <div className="text-cyan-300 font-bold truncate">{testResult.modelLabel}</div>
                <div className="text-slate-400">
                  {testResult.bypassed
                    ? 'Bypassed → Default'
                    : `Tier: ${testResult.selectedTierKey.toUpperCase()} (${testResult.complexityScore}/100)`}
                </div>
                <div className="text-emerald-400">{testResult.latencyMs}ms</div>
              </div>
            ) : (
              <div className="text-[10px] text-slate-500">
                {draft.enabled
                  ? 'Dispatches chosen provider/model + effort flag to Pi CLI'
                  : `Fixed default: ${draft.defaultModel.provider}/${draft.defaultModel.model}`}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* BOTTOM ROW: LiteLLM Auto-Router Guardrails + Live Prompt Routing Sandbox */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* LiteLLM Auto-Router Guardrails */}
        <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
            <Sliders className="w-4 h-4" />
            LiteLLM Auto-Router Guards & Escalation Rules
          </h3>
          <div className="space-y-2.5 text-xs">
            <label className="flex items-center justify-between bg-slate-900/70 border border-slate-800 rounded-lg px-3 py-2 cursor-pointer">
              <div>
                <div className="font-semibold text-slate-200">Context-Window Escalation Guard</div>
                <div className="text-[10px] text-slate-400">Auto-escalate to Complex/Frontier if prompt tokens exceed threshold</div>
              </div>
              <input
                type="checkbox"
                checked={draft.guards?.enableContextEscalation !== false}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    guards: { ...(draft.guards || {}), enableContextEscalation: e.target.checked },
                  })
                }
                className="rounded border-slate-600 bg-slate-950 text-cyan-500"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-2.5">
                <label className="text-[10px] uppercase text-slate-400 font-semibold">Escalation Threshold (Tokens)</label>
                <input
                  type="number"
                  value={draft.guards?.contextEscalationTokens ?? 48000}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      guards: { ...(draft.guards || {}), contextEscalationTokens: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono text-cyan-200"
                />
              </div>

              <label className="bg-slate-900/70 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between cursor-pointer">
                <div>
                  <div className="text-[11px] font-semibold text-slate-200">Session Affinity</div>
                  <div className="text-[10px] text-slate-400">Pin model per branch turn for KV cache</div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.guards?.sessionAffinity !== false}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      guards: { ...(draft.guards || {}), sessionAffinity: e.target.checked },
                    })
                  }
                  className="rounded border-slate-600 bg-slate-950 text-cyan-500"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Live Prompt Routing Sandbox */}
        <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              Test {draft.name} Routing Middleware Live
            </h3>
            <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400">
              <span>Context:</span>
              <input
                type="number"
                value={testTokens}
                onChange={(e) => setTestTokens(Number(e.target.value))}
                className="w-20 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-cyan-200"
              />
              <span>tok</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_TEST_PROMPTS.map((qp, i) => (
              <button
                key={i}
                onClick={() => {
                  setTestPrompt(qp);
                  handleTest(qp);
                }}
                className="text-[10px] px-2 py-0.5 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 truncate max-w-[230px]"
              >
                Sample {i + 1}: {qp}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              value={testPrompt}
              onChange={(e) => setTestPrompt(e.target.value)}
              placeholder="Enter any prompt to test System-1 classification..."
              className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
            />
            <button
              onClick={() => handleTest()}
              disabled={testing}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              {testing ? 'Routing...' : 'Test Route'}
            </button>
          </div>

          {testResult && (
            <div className="rounded-lg bg-[#070a11] border border-cyan-500/35 p-2.5 text-[11px] font-mono space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-emerald-300 font-bold flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {testResult.provider}/{testResult.model}:{testResult.thinkingLevel}
                </span>
                <span className="text-slate-400">{testResult.latencyMs}ms</span>
              </div>
              <div className="text-slate-300 font-sans text-[11px]">{testResult.reason}</div>
              <div className="flex flex-wrap gap-1 pt-0.5">
                {(testResult.signals || []).map((sig: string, idx: number) => (
                  <span key={idx} className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[9.5px] text-cyan-200">
                    {sig}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
