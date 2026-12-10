import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, ChevronDown, Check, X } from 'lucide-react';
import { ModelSpec } from '../types';

export const ALLOWED_AGENT_PROVIDERS = ['anthropic', 'google', 'opencode', 'opencode-go'] as const;

interface ModelFuzzySelectProps {
  models: ModelSpec[];
  provider: string;
  model: string;
  allowedProviders?: readonly string[];
  disabled?: boolean;
  compact?: boolean;
  placeholder?: string;
  onChange: (provider: string, model: string, label: string) => void;
}

const PROVIDER_BADGE: Record<string, string> = {
  anthropic: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  google: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
  opencode: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40',
  'opencode-go': 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
};

/**
 * Lightweight fuzzy scorer: scores exact prefix/substring matches highest,
 * and supports subsequence fuzzy queries like "opg k31" or "gem4n" or "anth op55".
 */
function fuzzyScore(query: string, target: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const t = target.toLowerCase();

  // Multi-token AND match (e.g. "opencode-go kimi" or "goog 4")
  const tokens = q.split(/\s+/).filter(Boolean);
  let totalScore = 0;

  for (const tok of tokens) {
    const exactIdx = t.indexOf(tok);
    if (exactIdx !== -1) {
      totalScore += exactIdx === 0 ? 120 : 80 - Math.min(40, exactIdx);
      continue;
    }

    // Subsequence fuzzy match
    let ti = 0;
    let consecutive = 0;
    let subScore = 0;
    for (let qi = 0; qi < tok.length; qi++) {
      const ch = tok[qi];
      const found = t.indexOf(ch, ti);
      if (found === -1) return -1;
      if (found === ti) {
        consecutive++;
        subScore += 12 + consecutive * 4;
      } else {
        consecutive = 0;
        subScore += 5;
      }
      ti = found + 1;
    }
    totalScore += subScore;
  }

  return totalScore;
}

export const ModelFuzzySelect: React.FC<ModelFuzzySelectProps> = ({
  models,
  provider,
  model,
  allowedProviders = ALLOWED_AGENT_PROVIDERS,
  disabled = false,
  compact = false,
  placeholder = 'Search model (anthropic, google, opencode, opencode-go)...',
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState<string>('all');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scopedModels = useMemo(() => {
    const allowSet = new Set(allowedProviders);
    return models.filter((m) => allowSet.has(m.provider));
  }, [models, allowedProviders]);

  const currentSpec = useMemo(
    () =>
      models.find((m) => m.provider === provider && m.model === model) ||
      scopedModels.find((m) => m.model === model) ||
      null,
    [models, scopedModels, provider, model]
  );

  const filtered = useMemo(() => {
    const base =
      providerFilter === 'all'
        ? scopedModels
        : scopedModels.filter((m) => m.provider === providerFilter);

    if (!query.trim()) return base;

    return base
      .map((m) => {
        const hay = `${m.provider}/${m.model} ${m.label} ${m.tier}`;
        return { m, score: fuzzyScore(query, hay) };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.m);
  }, [scopedModels, providerFilter, query]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [query, providerFilter, open]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const commitSelection = (m: ModelSpec) => {
    onChange(m.provider, m.model, m.label);
    setOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[highlightIdx]) {
        commitSelection(filtered[highlightIdx]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      {/* Trigger Input / Display Box */}
      <div
        onClick={() => {
          if (disabled) return;
          setOpen(true);
          setTimeout(() => inputRef.current?.focus(), 0);
        }}
        className={`w-full rounded-lg border bg-slate-900 flex items-center gap-1.5 transition cursor-text ${
          compact ? 'px-2 py-1.5 text-xs' : 'px-2.5 py-1.5 text-xs'
        } ${
          disabled
            ? 'opacity-50 border-slate-800 cursor-not-allowed'
            : open
            ? 'border-cyan-400 ring-1 ring-cyan-500/30'
            : 'border-slate-700 hover:border-slate-500'
        }`}
      >
        <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        {open ? (
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="flex-1 min-w-0 bg-transparent text-xs text-slate-100 placeholder-slate-500 focus:outline-none"
          />
        ) : (
          <div className="flex-1 min-w-0 flex items-center gap-1.5 truncate">
            <span
              className={`text-[9.5px] font-mono px-1.5 py-0.2 rounded border shrink-0 ${
                PROVIDER_BADGE[provider] || 'bg-slate-800 text-slate-300 border-slate-700'
              }`}
            >
              {provider}
            </span>
            <span className="text-slate-100 font-medium truncate">
              {currentSpec ? currentSpec.label : model}
            </span>
            {currentSpec && !compact && (
              <span className="text-[10px] font-mono text-slate-500 shrink-0">
                (${currentSpec.inputPer1M}/1M)
              </span>
            )}
          </div>
        )}

        {open && query ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setQuery('');
              inputRef.current?.focus();
            }}
            className="text-slate-500 hover:text-slate-200 p-0.5"
          >
            <X className="w-3 h-3" />
          </button>
        ) : (
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        )}
      </div>

      {/* Fuzzy Autocomplete Dropdown */}
      {open && !disabled && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] bg-[#0b101b] border border-slate-700 rounded-xl shadow-2xl shadow-black/90 z-50 overflow-hidden">
          {/* Provider Quick Filter Pills */}
          <div className="px-2 py-1.5 border-b border-slate-800 bg-[#080c14] flex items-center gap-1 flex-wrap">
            {['all', ...allowedProviders].map((prov) => {
              const active = providerFilter === prov;
              return (
                <button
                  key={prov}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setProviderFilter(prov);
                    inputRef.current?.focus();
                  }}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition border ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200 font-semibold'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {prov}
                </button>
              );
            })}
          </div>

          {/* Matching Models List */}
          <div className="max-h-56 overflow-y-auto p-1 space-y-0.5">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-[11px] text-slate-500">
                No matching models for &ldquo;{query}&rdquo;
              </div>
            ) : (
              filtered.map((m, idx) => {
                const isSelected = m.provider === provider && m.model === model;
                const isHighlighted = idx === highlightIdx;
                return (
                  <button
                    key={`${m.provider}::${m.model}`}
                    type="button"
                    onMouseEnter={() => setHighlightIdx(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      commitSelection(m);
                    }}
                    className={`w-full text-left px-2 py-1.5 rounded-lg flex items-center justify-between gap-2 transition ${
                      isHighlighted
                        ? 'bg-cyan-500/20 text-white'
                        : isSelected
                        ? 'bg-slate-800/80 text-cyan-200'
                        : 'text-slate-200 hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[9px] font-mono px-1.5 py-0.2 rounded border shrink-0 ${
                            PROVIDER_BADGE[m.provider] || 'bg-slate-800 text-slate-300 border-slate-700'
                          }`}
                        >
                          {m.provider}
                        </span>
                        <span className="text-xs font-semibold truncate">{m.label}</span>
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
                        {m.provider}/{m.model} • {m.tier}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] font-mono text-emerald-400">${m.inputPer1M}/1M</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-cyan-400" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
