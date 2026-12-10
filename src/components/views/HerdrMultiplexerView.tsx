import React, { useState } from 'react';
import { Terminal, Cpu, Shield, Copy, Check, RefreshCw } from 'lucide-react';
import { HerdrPane } from '../../types';

interface HerdrMultiplexerViewProps {
  runtime: any;
  panes: HerdrPane[];
  onRefresh: () => void;
}

const PANE_STATUS: Record<string, string> = {
  working: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
  blocked: 'bg-amber-500/20 text-amber-300 border-amber-500/50',
  done: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  idle: 'bg-slate-800 text-slate-400 border-slate-700',
  error: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
};

export const HerdrMultiplexerView: React.FC<HerdrMultiplexerViewProps> = ({ runtime, panes, onRefresh }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="w-full h-full overflow-y-auto p-4 pb-28 space-y-4 bg-[#07090e]">
      {/* Runtime Probe Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
            <span className="flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-cyan-400" /> Pi Agent Harness
            </span>
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${runtime?.pi?.installed ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'}`}>
              {runtime?.pi?.installed ? `LIVE (${runtime.pi.version})` : 'EMULATED HARNESS'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">
            Model-agnostic bounded agent runtime (`--mode json`, `--provider`, `--model`, `--tools`, `--system-prompt`).
          </p>
          {!runtime?.pi?.installed && (
            <div className="mt-2 font-mono text-[10px] bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-400 truncate">
              {runtime?.pi?.installHint}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
            <span className="flex items-center gap-1.5">
              <Terminal className="w-4 h-4 text-indigo-400" /> Herdr Session Multiplexer
            </span>
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${runtime?.herdr?.installed ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' : 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'}`}>
              {runtime?.herdr?.installed ? `LIVE (${runtime.herdr.version})` : 'EMULATED MUX'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">
            Tracks live agent pane states (`working`, `blocked`, `idle`, `done`) over persistent background sessions.
          </p>
          <div className="mt-2 font-mono text-[10px] bg-slate-950 border border-slate-800 rounded p-1.5 text-indigo-300 truncate">
            herdr integration install pi
          </div>
        </div>

        <div className="rounded-xl bg-[#0b101b] border border-slate-800 p-3.5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-200 flex items-center justify-between">
              <span>Multiplexed Pi Panes</span>
              <button onClick={onRefresh} className="text-slate-400 hover:text-cyan-300">
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-2 flex items-center gap-3 font-mono text-xs">
              <span className="text-cyan-300">working: {panes.filter((p) => p.status === 'working').length}</span>
              <span className="text-amber-300">blocked: {panes.filter((p) => p.status === 'blocked').length}</span>
              <span className="text-emerald-300">done: {panes.filter((p) => p.status === 'done').length}</span>
            </div>
          </div>
          <div className="text-[10px] font-mono text-slate-500 mt-2">
            Socket Protocol: {runtime?.socketProtocol || 'json-rpc-over-unix-socket'}
          </div>
        </div>
      </div>

      {/* Live Multiplexed Panes Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        {panes.map((pane) => (
          <div key={pane.id} className="rounded-xl bg-[#0b101b] border border-slate-800 p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-cyan-300">{pane.herdrPaneId}</span>
                  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border uppercase ${PANE_STATUS[pane.status] || PANE_STATUS.idle}`}>
                    {pane.status}
                  </span>
                  {pane.pid && <span className="text-[10px] font-mono text-slate-500">PID {pane.pid}</span>}
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">
                  {pane.factoryName} ({pane.department}) — <span className="text-slate-400">{pane.sessionTitle}</span>
                </div>
              </div>
              <span className="font-mono text-[10px] text-indigo-300 bg-indigo-500/15 border border-indigo-500/30 px-2 py-0.5 rounded">
                {pane.provider}/{pane.model}
              </span>
            </div>

            <div className="rounded-lg bg-[#06080d] border border-slate-800 p-2 font-mono text-[10.5px] text-slate-300 space-y-1">
              <div className="flex items-center justify-between text-slate-500 text-[9.5px]">
                <span>HERDR + PI COMMAND</span>
                <button
                  onClick={() => copyText(pane.id, `${pane.herdrCommands.attachSession} && ${pane.herdrCommands.startAgent}`)}
                  className="flex items-center gap-1 text-cyan-400 hover:text-cyan-300"
                >
                  {copiedId === pane.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedId === pane.id ? 'Copied' : 'Copy CLI'}
                </button>
              </div>
              <div className="text-indigo-300 break-all">$ {pane.herdrCommands.attachSession}</div>
              <div className="text-cyan-200 break-all">$ {pane.piCommand}</div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
              <span className="text-emerald-400 flex items-center gap-1">
                <Shield className="w-3 h-3" /> Isolated:
              </span>
              {pane.isolatedTools.map((t) => (
                <span key={t} className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-cyan-200">
                  tool:{t}
                </span>
              ))}
              {pane.isolatedMcps.map((m) => (
                <span key={m} className="px-1.5 py-0.5 rounded bg-slate-900 border border-fuchsia-500/30 text-fuchsia-200">
                  {m}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
