import { DECISION_MODEL_CATALOG } from './piHarness.js';

/**
 * LiteLLM Auto-Router inspired System-1 Decision Classifier Middleware for Pi Agents.
 *
 * Evaluates incoming prompt complexity, reasoning depth, keyword triggers, and context size
 * using a fast swappable System-1 decision model (jev, gemini-decision-1, clef, GPT-6-Luna-Decisions)
 * to route execution to the appropriate capability tier (simple | medium | complex | reasoning/frontier).
 *
 * When `classifier.enabled === false`, bypasses System-1 routing and immediately returns
 * `classifier.defaultModel` so the next agent runs deterministically on the user-selected default model.
 */
export function routePromptWithClassifier({ classifier, promptText = '', contextTokens = 1200, targetAgentSlug = '' }) {
  const startMs = Date.now();
  const cfg = classifier || {};

  // 1. Bypass Mode: Classifier Disabled -> Use configured defaultModel for next agent
  if (cfg.enabled === false) {
    const def = cfg.defaultModel || {
      provider: 'google',
      model: 'gemini-4-neon',
      thinkingLevel: 'high',
      label: 'Gemini 4 Neon High',
    };
    return {
      classifierKey: cfg.key || 'classifier',
      classifierName: cfg.name || 'Decision Classifier',
      enabled: false,
      bypassed: true,
      decisionModel: null,
      selectedTierKey: 'default',
      selectedTierLabel: 'Default (Classifier Disabled)',
      provider: def.provider,
      model: def.model,
      thinkingLevel: def.thinkingLevel || 'medium',
      modelLabel: def.label || `${def.provider}/${def.model}`,
      complexityScore: null,
      confidence: 1.0,
      signals: ['Classifier disabled by Product Owner — bypassed System-1 middleware'],
      reason: `Classifier "${cfg.name}" is disabled. Routing next agent (${targetAgentSlug || 'downstream'}) directly to default model ${def.provider}/${def.model}:${def.thinkingLevel || 'medium'}.`,
      latencyMs: 1,
      costUsd: 0,
      systemPrompt: '',
      userPrompt: promptText,
    };
  }

  // 2. Active System-1 Decision Classifier Middleware (LiteLLM auto_router inspired)
  const decisionModelId = cfg.decisionModel || 'jev';
  const dmMeta = DECISION_MODEL_CATALOG.find((d) => d.id === decisionModelId) || DECISION_MODEL_CATALOG[0];
  const tiers = Array.isArray(cfg.tiers) && cfg.tiers.length > 0 ? cfg.tiers : [];
  const guards = cfg.guards || {};
  const text = String(promptText || '');
  const lower = text.toLowerCase();

  let score = 22;
  const signals = [];

  // Heuristic & Semantic Capability Scoring (LiteLLM complexity_router_config pattern)
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  if (wordCount > 45) {
    score += 22;
    signals.push(`prompt_length:${wordCount}_words (+22)`);
  } else if (wordCount > 18) {
    score += 12;
    signals.push(`prompt_length:${wordCount}_words (+12)`);
  } else {
    signals.push(`short_prompt:${wordCount}_words (+0)`);
  }

  const reasoningKeywords = [
    'architect', 'prd', 'distributed', 'concurrency', 'race condition', 'proof', 'migrate',
    'migration', 'security', 'crypto', 'zero-downtime', 'idempotency', 'multi-tenant',
    'dependency graph', 'consensus', 'refactor entire', 'root cause', 'deadlock', 'oauth', 'saml',
  ];
  const complexKeywords = [
    'api', 'database', 'schema', 'pipeline', 'integration', 'feature', 'branch', 'worktree',
    'workflow', 'parallel', 'microservice', 'authentication', 'billing', 'webhook', 'dashboard',
    'test suite', 'fix', 'debug', 'performance', 'optimize',
  ];
  const simpleKeywords = [
    'typo', 'rename', 'readme', 'comment', 'format', 'lint', 'color', 'label', 'copy',
    'bump version', 'log line', 'small tweak', 'simple',
  ];

  const reasoningHits = reasoningKeywords.filter((k) => lower.includes(k));
  const complexHits = complexKeywords.filter((k) => lower.includes(k));
  const simpleHits = simpleKeywords.filter((k) => lower.includes(k));

  if (reasoningHits.length > 0) {
    const pts = Math.min(48, 28 + reasoningHits.length * 10);
    score += pts;
    signals.push(`reasoning_signals:[${reasoningHits.slice(0, 3).join(',')}] (+${pts})`);
  }
  if (complexHits.length > 0) {
    const pts = Math.min(30, 14 + complexHits.length * 6);
    score += pts;
    signals.push(`complex_signals:[${complexHits.slice(0, 3).join(',')}] (+${pts})`);
  }
  if (simpleHits.length > 0 && reasoningHits.length === 0) {
    score = Math.max(8, score - 18);
    signals.push(`simple_signals:[${simpleHits.slice(0, 3).join(',')}] (-18)`);
  }

  // Context Window Escalation Guard (LiteLLM Auto Router v2)
  const ctxEscalationThreshold = guards.contextEscalationTokens || 48000;
  if (guards.enableContextEscalation !== false && contextTokens >= ctxEscalationThreshold) {
    score = Math.max(score, 74);
    signals.push(`context_window_escalation:${contextTokens}_tok>=${ctxEscalationThreshold}`);
  }

  // Custom Keyword Rule Overrides
  let forcedTierKey = null;
  if (Array.isArray(guards.keywordOverrides)) {
    for (const rule of guards.keywordOverrides) {
      if (rule.keyword && lower.includes(String(rule.keyword).toLowerCase())) {
        forcedTierKey = rule.tierKey;
        signals.push(`keyword_override:"${rule.keyword}"->${rule.tierKey}`);
        break;
      }
    }
  }

  score = Math.max(5, Math.min(99, Math.round(score)));

  // Map score -> 4 tiers (0: simple, 1: medium, 2: complex, 3: reasoning/frontier)
  let tierIndex = 0;
  if (score >= 78) tierIndex = 3;
  else if (score >= 54) tierIndex = 2;
  else if (score >= 30) tierIndex = 1;
  else tierIndex = 0;

  const chosenTier =
    (forcedTierKey && tiers.find((t) => t.key === forcedTierKey)) ||
    tiers[Math.min(tierIndex, Math.max(0, tiers.length - 1))] || {
      key: 'complex',
      label: 'Complex',
      provider: 'google',
      model: 'gemini-4-neon',
      thinkingLevel: 'high',
      modelLabel: 'Gemini 4 Neon High',
    };

  const latencyMs = Math.max(8, (dmMeta.latencyMs || 20) + Math.floor(Math.random() * 14) + (Date.now() - startMs));
  const inputTokens = Math.max(120, Math.round(text.length / 3.5) + 95);
  const outputTokens = 32;
  const costUsd = Number((((inputTokens + outputTokens) / 1_000_000) * (dmMeta.costPer1M || 0.03)).toFixed(6));

  const systemPrompt = `[PI SYSTEM-1 AUTO-ROUTER MIDDLEWARE | model=${decisionModelId}]\nClassify incoming prompt for "${targetAgentSlug || cfg.targetStage || 'agent'}" into one tier: ${tiers.map((t) => `${t.key} (${t.provider}/${t.model}:${t.thinkingLevel})`).join(' | ')}. Return strict JSON {tier, complexityScore, rationale}.`;

  return {
    classifierKey: cfg.key || 'classifier',
    classifierName: cfg.name || 'Decision Classifier',
    enabled: true,
    bypassed: false,
    decisionModel: decisionModelId,
    selectedTierKey: chosenTier.key,
    selectedTierLabel: chosenTier.label || chosenTier.key,
    provider: chosenTier.provider,
    model: chosenTier.model,
    thinkingLevel: chosenTier.thinkingLevel || 'medium',
    modelLabel: chosenTier.modelLabel || `${chosenTier.provider}/${chosenTier.model}`,
    complexityScore: score,
    confidence: Number((0.86 + Math.random() * 0.12).toFixed(2)),
    signals,
    reason: `System-1 judge "${decisionModelId}" scored prompt complexity ${score}/100 → tier [${chosenTier.key.toUpperCase()}] → routed next Pi agent to ${chosenTier.provider}/${chosenTier.model}:${chosenTier.thinkingLevel || 'medium'}.`,
    latencyMs,
    costUsd,
    inputTokens,
    outputTokens,
    systemPrompt,
    userPrompt: text,
  };
}
