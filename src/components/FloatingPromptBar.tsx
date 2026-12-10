import React, { useState } from 'react';
import { Play, Send, Sparkles, X } from 'lucide-react';
import { Factory, GrillState } from '../types';

interface FloatingPromptBarProps {
  selectedFactory: Factory | null;
  grillState: GrillState | null;
  busy: boolean;
  onStartSessionFromPrompt: (prompt: string) => Promise<void>;
  onSendLfmPrompt: (prompt: string) => Promise<void>;
}

export const FloatingPromptBar: React.FC<FloatingPromptBarProps> = ({
  selectedFactory,
  grillState,
  busy,
  onStartSessionFromPrompt,
  onSendLfmPrompt,
}) => {
  const [input, setInput] = useState('');
  const isGrilling = grillState?.status === 'active';

  const handleSubmit = async () => {
    const val = input.trim();
    if (!val || busy) return;
    setInput('');

    // Route to Lead Factory Manager if actively grilling a new factory OR explicit slash command
    if (isGrilling || val.startsWith('/')) {
      await onSendLfmPrompt(val);
    } else if (selectedFactory) {
      // Primary UX flow (1.3): Start a new live session under the currently selected factory!
      await onStartSessionFromPrompt(val);
    } else {
      await onSendLfmPrompt(val);
    }
  };

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[min(740px,calc(100vw-110px))] pointer-events-none">
      <div className="pointer-events-auto">
        <div
          className={`bg-[#0d1320]/95 backdrop-blur-xl rounded-2xl shadow-2xl shadow-black/80 px-3 py-2 border transition ${
            isGrilling
              ? 'border-fuchsia-500/60 focus-within:border-fuchsia-400'
              : 'border-slate-700/90 focus-within:border-cyan-500/75'
          }`}
        >
          {/* Context Micro-Header */}
          <div className="flex items-center justify-between gap-2 mb-1.5">
            {isGrilling ? (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-fuchsia-500/20 border border-fuchsia-400/40 text-fuchsia-300 text-[10px] font-semibold">
                  <Sparkles className="w-3 h-3" />
                  Creating New Factory — /grill-me Stage {grillState?.stage}/6
                </span>
                <button
                  onClick={() => onSendLfmPrompt('fast-track')}
                  disabled={busy}
                  className="text-[10px] px-2 py-0.5 rounded-full bg-fuchsia-600/25 hover:bg-fuchsia-600/40 border border-fuchsia-400/40 text-fuchsia-200 font-medium transition"
                >
                  Fast-Track Create
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 text-[10px] font-semibold truncate">
                  <Play className="w-2.5 h-2.5" />
                  New Session in {selectedFactory ? selectedFactory.name : 'Factory'}
                </span>
                <span className="text-[10px] text-slate-500 hidden sm:inline">
                  Press Enter to launch • Type <code className="text-slate-300">/grill-me</code> for LFM
                </span>
              </div>
            )}

            {isGrilling && (
              <button
                onClick={() => onSendLfmPrompt('/cancel')}
                className="text-[10px] text-slate-400 hover:text-rose-300 flex items-center gap-0.5 transition shrink-0"
              >
                <X className="w-3 h-3" /> Cancel Grill
              </button>
            )}
          </div>

          {/* Sticky Chat / Session Input Row */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder={
                isGrilling
                  ? `Answer Lead Factory Manager (Stage ${grillState?.stage}/6) to design your new factory...`
                  : selectedFactory
                  ? `Start a new ${selectedFactory.department} session in ${selectedFactory.name} (enter objective, ticket, or task)...`
                  : 'Select a factory or type /grill-me to create one...'
              }
              className="flex-1 bg-transparent text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none py-1"
            />
            <button
              onClick={handleSubmit}
              disabled={busy || !input.trim()}
              className={`px-3.5 py-1.5 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 shadow transition shrink-0 disabled:opacity-40 ${
                isGrilling
                  ? 'bg-gradient-to-r from-fuchsia-600 to-indigo-600 hover:from-fuchsia-500 hover:to-indigo-500 shadow-fuchsia-500/20'
                  : 'bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 shadow-cyan-500/20'
              }`}
            >
              {isGrilling ? <Send className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{busy ? 'Working...' : isGrilling ? 'Reply' : 'Start Session'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
