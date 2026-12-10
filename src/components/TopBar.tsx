import React from 'react';
import {
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  GitFork,
  Columns3,
  GanttChartSquare,
  BarChart3,
  AlertTriangle,
  Cpu,
  ArrowLeft,
  DollarSign,
} from 'lucide-react';
import { ConfigSection, Factory, WorkspaceView } from '../types';

interface TopBarProps {
  selectedFactory: Factory | null;
  workspaceView: WorkspaceView;
  configSection: ConfigSection;
  onSelectWorkspaceView: (v: WorkspaceView) => void;
  onExitConfig: () => void;
  leftCollapsed: boolean;
  onToggleLeft: () => void;
  rightCollapsed: boolean;
  onToggleRight: () => void;
  pendingApprovalsCount: number;
  onJumpToApproval: () => void;
}

const VIEW_BUTTONS: Array<{ id: WorkspaceView; title: string; label: string; icon: React.ComponentType<any> }> = [
  { id: 'graph', title: 'Graph View — Agent Handoff Strategy & Paths', label: 'Graph', icon: GitFork },
  { id: 'kanban', title: 'Kanban Board — Business Process Stages', label: 'Kanban', icon: Columns3 },
  { id: 'gantt', title: 'Gantt Timeline — Session Execution Spans', label: 'Gantt', icon: GanttChartSquare },
  { id: 'kpi', title: 'Factory KPIs & arXiv:2611.22299v1 Self-Improvement', label: 'KPIs', icon: BarChart3 },
];

const CONFIG_TITLES: Record<Exclude<ConfigSection, null>, string> = {
  routers: 'System-1 Model Router & Classifiers',
  agents: 'Agents & Tooling Isolation',
  process: 'Process SOPs & Handoff Protocols',
  settings: 'Factory Settings & Budget',
  herdr: 'Herdr / Pi Multiplexer',
  ecosystem: 'Inter-Factory Ecosystem Bridges',
};

export const TopBar: React.FC<TopBarProps> = ({
  selectedFactory,
  workspaceView,
  configSection,
  onSelectWorkspaceView,
  onExitConfig,
  leftCollapsed,
  onToggleLeft,
  rightCollapsed,
  onToggleRight,
  pendingApprovalsCount,
  onJumpToApproval,
}) => {
  return (
    <header className="h-11 shrink-0 bg-[#0b0f18] border-b border-slate-800/90 px-2.5 flex items-center justify-between gap-2 select-none z-30">
      {/* Left: Sidebar Toggle + Clean Active Factory Breadcrumb */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={onToggleLeft}
          title={leftCollapsed ? 'Expand Left Panel' : 'Collapse Left Panel'}
          className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition"
        >
          {leftCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>

        <div className="flex items-center gap-1.5 pr-2 border-r border-slate-800 shrink-0">
          <div className="w-6 h-6 rounded-md bg-gradient-to-br from-cyan-500 to-indigo-600 flex items-center justify-center shadow shadow-cyan-500/20">
            <Cpu className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="text-xs font-bold tracking-wide text-slate-100 hidden sm:inline">SIAH</span>
        </div>

        {configSection ? (
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={onExitConfig}
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800/90 hover:bg-slate-700 text-xs text-slate-200 font-medium transition shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Workspace</span>
            </button>
            <span className="text-slate-600">/</span>
            <span className="text-xs font-semibold text-cyan-300 truncate">{CONFIG_TITLES[configSection]}</span>
          </div>
        ) : selectedFactory ? (
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-bold text-slate-100 truncate">{selectedFactory.name}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800/90 border border-slate-700 text-slate-300 font-mono shrink-0 hidden md:inline">
              {selectedFactory.department}
            </span>
            <span className="text-[10px] font-mono text-emerald-400 hidden lg:inline-flex items-center gap-0.5 shrink-0">
              <DollarSign className="w-3 h-3" />
              {selectedFactory.budgetSpentUsd.toFixed(2)}
              <span className="text-slate-500">/${selectedFactory.budgetMonthlyUsd}</span>
            </span>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Select or Create a Software Factory</span>
        )}
      </div>

      {/* Right: Pending Approval Badge + Compact View Switcher Icon Buttons + Right Panel Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        {pendingApprovalsCount > 0 && (
          <button
            onClick={onJumpToApproval}
            className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-amber-500/15 border border-amber-500/45 text-amber-300 text-[11px] font-semibold hover:bg-amber-500/25 transition"
          >
            <AlertTriangle className="w-3.5 h-3.5 animate-pulse" />
            <span className="hidden sm:inline">{pendingApprovalsCount} PO Approval{pendingApprovalsCount > 1 ? 's' : ''}</span>
          </button>
        )}

        {/* Top-Right Compact View Switcher Icon Buttons (Graph / Kanban / Gantt / KPI) */}
        <div className="flex items-center bg-slate-900/90 border border-slate-800 rounded-lg p-0.5">
          {VIEW_BUTTONS.map((btn) => {
            const Icon = btn.icon;
            const active = !configSection && workspaceView === btn.id;
            return (
              <button
                key={btn.id}
                title={btn.title}
                onClick={() => onSelectWorkspaceView(btn.id)}
                className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium transition ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{btn.label}</span>
              </button>
            );
          })}
        </div>

        <button
          onClick={onToggleRight}
          title={rightCollapsed ? 'Expand Right Details Panel' : 'Collapse Right Details Panel'}
          className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition"
        >
          {rightCollapsed ? <PanelRightOpen className="w-4 h-4" /> : <PanelRightClose className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
