import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import {
  ConfigSection,
  DecisionClassifierConfig,
  DecisionModelSpec,
  Factory,
  FactoryLink,
  GrillState,
  HerdrPane,
  LfmMessage,
  ModelSpec,
  RightPanelMode,
  SessionDetail,
  SessionSummary,
  SubAgent,
  WorkspaceView,
} from './types';
import { TopBar } from './components/TopBar';
import { LeftSidebar } from './components/LeftSidebar';
import { RightSidebar } from './components/RightSidebar';
import { FloatingPromptBar } from './components/FloatingPromptBar';
import { SessionsMonitorView } from './components/views/SessionsMonitorView';
import { KpiEvalView } from './components/views/KpiEvalView';
import { FactoryConfigView } from './components/views/FactoryConfigView';
import { HerdrMultiplexerView } from './components/views/HerdrMultiplexerView';
import { EcosystemGraphView } from './components/views/EcosystemGraphView';
import { ClassifierRouterView } from './components/views/ClassifierRouterView';

export default function App() {
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>('kanban');
  const [configSection, setConfigSection] = useState<ConfigSection>(null);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [rightMode, setRightMode] = useState<RightPanelMode>('trace');

  const [runtime, setRuntime] = useState<any>(null);
  const [models, setModels] = useState<ModelSpec[]>([]);
  const [decisionModels, setDecisionModels] = useState<DecisionModelSpec[]>([]);
  const [selectedClassifierKey, setSelectedClassifierKey] = useState<string | null>(null);

  const [factories, setFactories] = useState<Factory[]>([]);
  const [links, setLinks] = useState<FactoryLink[]>([]);
  const [selectedFactoryId, setSelectedFactoryId] = useState<string | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);

  const [allSessions, setAllSessions] = useState<SessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<SessionDetail | null>(null);
  const [focusedPhaseId, setFocusedPhaseId] = useState<string | null>(null);

  const [herdrPanes, setHerdrPanes] = useState<HerdrPane[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);

  const [lfmMessages, setLfmMessages] = useState<LfmMessage[]>([]);
  const [grillState, setGrillState] = useState<GrillState | null>(null);
  const [promptBusy, setPromptBusy] = useState(false);

  const refreshCore = useCallback(async () => {
    const [sys, eco, sesList, an, lfm, panesRes] = await Promise.all([
      api.getSystem(),
      api.getEcosystem(),
      api.listSessions(),
      api.getAnalytics(),
      api.getLfmMessages(),
      api.getHerdrPanes(),
    ]);
    setRuntime(sys.runtime);
    setModels(sys.models || []);
    setDecisionModels(sys.decisionModels || []);
    setFactories(eco.factories || []);
    setLinks(eco.links || []);
    setAllSessions(sesList.sessions || []);
    setAnalytics(an);
    setLfmMessages(lfm.messages || []);
    setGrillState(lfm.grillState || null);
    setHerdrPanes(panesRes.panes || []);

    setSelectedFactoryId((prev) => {
      if (prev && (eco.factories || []).some((f: Factory) => f.id === prev)) return prev;
      return eco.factories?.[0]?.id || null;
    });
  }, []);

  const refreshActiveSession = useCallback(async (id: string | null) => {
    if (!id) {
      setActiveSession(null);
      return;
    }
    try {
      const detail = await api.getSession(id);
      setActiveSession(detail);
    } catch {
      setActiveSession(null);
    }
  }, []);

  useEffect(() => {
    refreshCore();
  }, [refreshCore]);

  const selectedFactory = useMemo(
    () => factories.find((f) => f.id === selectedFactoryId) || factories[0] || null,
    [factories, selectedFactoryId]
  );

  // Filter sessions strictly to the currently selected factory!
  const factorySessions = useMemo(
    () => (selectedFactory ? allSessions.filter((s) => s.factoryId === selectedFactory.id) : []),
    [allSessions, selectedFactory]
  );

  // Ensure activeSessionId always belongs to the selected factory
  useEffect(() => {
    if (!selectedFactory) return;
    const belongs = factorySessions.some((s) => s.id === activeSessionId);
    if (!belongs) {
      const awaiting = factorySessions.find((s) => s.awaitingApproval);
      const next = awaiting || factorySessions[0] || null;
      setActiveSessionId(next?.id || null);
      setFocusedPhaseId(next?.currentPhaseId || null);
    }
  }, [selectedFactory, factorySessions, activeSessionId]);

  useEffect(() => {
    refreshActiveSession(activeSessionId);
  }, [activeSessionId, refreshActiveSession]);

  // Real-time SSE updates
  useEffect(() => {
    const es = new EventSource('/api/stream');
    const onLiveUpdate = () => {
      refreshCore();
      if (activeSessionId) refreshActiveSession(activeSessionId);
    };
    es.addEventListener('session_update', onLiveUpdate);
    es.addEventListener('approval_needed', onLiveUpdate);
    es.addEventListener('trace_event', () => {
      if (activeSessionId) refreshActiveSession(activeSessionId);
    });
    return () => es.close();
  }, [activeSessionId, refreshCore, refreshActiveSession]);

  const selectedAgent = useMemo(() => {
    if (!selectedAgentId) return null;
    for (const f of factories) {
      const found = f.subAgents.find((a) => a.id === selectedAgentId);
      if (found) return found;
    }
    return null;
  }, [factories, selectedAgentId]);

  const factoryPendingApprovals = useMemo(
    () => factorySessions.filter((s) => s.awaitingApproval).length,
    [factorySessions]
  );

  // 1.1 Select Existing Factory from Top-Left Dropdown
  const handleSelectFactory = (factoryId: string) => {
    setSelectedFactoryId(factoryId);
    setSelectedAgentId(null);
    setConfigSection(null);
    const matching = allSessions.filter((s) => s.factoryId === factoryId);
    const awaiting = matching.find((s) => s.awaitingApproval);
    const pick = awaiting || matching[0] || null;
    setActiveSessionId(pick?.id || null);
    setFocusedPhaseId(pick?.currentPhaseId || null);
    setRightMode('trace');
  };

  // 1.0 Click "+ Create New Factory (/grill-me)" -> Open Grill Session with Lead Factory Manager
  const handleCreateNewFactory = async () => {
    setRightCollapsed(false);
    setRightMode('grill');
    await handleSendLfm('/grill-me');
  };

  // 1.2 Click Session in Left Sidebar, Card in Business Kanban, Bar in Gantt, or Stage in Graph
  // -> Open Real-Time Trace Log of that session at that stage in Right Panel!
  const handleInspectSessionStage = (sessionId: string, phaseId: string | null = null) => {
    setConfigSection(null);
    setActiveSessionId(sessionId);
    setFocusedPhaseId(phaseId);
    setRightCollapsed(false);
    setRightMode('trace');
  };

  // 1.3 Floating Sticky Chat Input -> Start New Live Session under Selected Factory
  const handleStartSessionFromPrompt = async (prompt: string) => {
    if (!selectedFactory) return;
    setPromptBusy(true);
    try {
      const shortTitle = prompt.length > 52 ? `${prompt.slice(0, 52)}...` : prompt;
      const created = await api.startSession({
        factoryId: selectedFactory.id,
        title: shortTitle,
        objective: prompt,
      });
      setConfigSection(null);
      setActiveSessionId(created.id);
      setActiveSession(created);
      setFocusedPhaseId(created.phases?.[0]?.id || null);
      setRightCollapsed(false);
      setRightMode('trace');
      await refreshCore();
    } finally {
      setPromptBusy(false);
    }
  };

  // Lead Factory Manager prompt (used during /grill-me or explicit /commands)
  const handleSendLfm = async (message: string) => {
    setPromptBusy(true);
    try {
      const res = await api.sendLfmPrompt({ message, factoryContextId: selectedFactoryId });
      await refreshCore();

      if (res.actions?.createdFactoryId) {
        setSelectedFactoryId(res.actions.createdFactoryId);
        setConfigSection(null);
        setWorkspaceView('graph');
        setRightMode('grill');
      } else if (res.actions?.startedSessionId) {
        setConfigSection(null);
        setActiveSessionId(res.actions.startedSessionId);
        setRightMode('trace');
      } else if (res.actions?.evaluatedFactoryId) {
        setConfigSection(null);
        setWorkspaceView('kpi');
      }

      if (res.grillState?.status === 'active') {
        setRightCollapsed(false);
        setRightMode('grill');
      }
    } finally {
      setPromptBusy(false);
    }
  };

  const handleResolveApproval = async (
    sessionId: string,
    phaseId: string,
    decision: 'approve' | 'revise' | 'reject',
    note: string
  ) => {
    const updated = await api.resolveApproval(sessionId, phaseId, { decision, note });
    setActiveSession(updated);
    await refreshCore();
  };

  const handleJumpToApproval = () => {
    const awaiting = factorySessions.find((s) => s.awaitingApproval) || allSessions.find((s) => s.awaitingApproval);
    if (awaiting) {
      if (awaiting.factoryId !== selectedFactory?.id) {
        setSelectedFactoryId(awaiting.factoryId);
      }
      setConfigSection(null);
      setActiveSessionId(awaiting.id);
      setFocusedPhaseId(awaiting.currentPhaseId);
      setRightCollapsed(false);
      setRightMode('trace');
    }
  };

  const filteredHerdrPanes = useMemo(
    () => (selectedFactory ? herdrPanes.filter((p) => p.factorySlug === selectedFactory.slug) : herdrPanes),
    [herdrPanes, selectedFactory]
  );

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#07090e] text-slate-100">
      <TopBar
        selectedFactory={selectedFactory}
        workspaceView={workspaceView}
        configSection={configSection}
        onSelectWorkspaceView={(v) => {
          setConfigSection(null);
          setWorkspaceView(v);
        }}
        onExitConfig={() => {
          setConfigSection(null);
          setRightMode('trace');
        }}
        leftCollapsed={leftCollapsed}
        onToggleLeft={() => setLeftCollapsed((v) => !v)}
        rightCollapsed={rightCollapsed}
        onToggleRight={() => setRightCollapsed((v) => !v)}
        pendingApprovalsCount={factoryPendingApprovals}
        onJumpToApproval={handleJumpToApproval}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* FOCUSED LEFT PANEL: Factory Dropdown -> Latest Sessions -> Bottom-Left Config Cog */}
        <LeftSidebar
          collapsed={leftCollapsed}
          factories={factories}
          selectedFactory={selectedFactory}
          factorySessions={factorySessions}
          activeSessionId={activeSessionId}
          configSection={configSection}
          onSelectFactory={handleSelectFactory}
          onCreateNewFactory={handleCreateNewFactory}
          onSelectSession={(sid, phaseId) => handleInspectSessionStage(sid, phaseId || null)}
          onSelectConfigSection={(sec) => {
            setConfigSection(sec);
            if (sec === 'agents' && selectedFactory?.subAgents?.[0]) {
              setSelectedAgentId(selectedFactory.subAgents[0].id);
              setRightCollapsed(false);
              setRightMode('agent-config');
            }
          }}
        />

        {/* MAIN CONSOLIDATED CANVAS */}
        <main className="flex-1 min-w-0 min-h-0 relative overflow-hidden">
          {configSection === 'routers' ? (
            <ClassifierRouterView
              factory={selectedFactory}
              models={models}
              decisionModels={decisionModels}
              initialClassifierKey={selectedClassifierKey}
              onSaveClassifier={async (factoryId: string, classifierKey: string, patch: DecisionClassifierConfig) => {
                await api.updateClassifier(factoryId, classifierKey, patch);
                await refreshCore();
              }}
              onTestClassifier={async (factoryId: string, classifierKey: string, promptText: string, contextTokens: number) =>
                api.testClassifier(factoryId, classifierKey, { promptText, contextTokens })
              }
            />
          ) : configSection === 'agents' || configSection === 'process' || configSection === 'settings' ? (
            <FactoryConfigView
              section={configSection}
              factory={selectedFactory}
              models={models}
              onSelectAgent={(agent: SubAgent) => {
                setSelectedAgentId(agent.id);
                setRightCollapsed(false);
                setRightMode('agent-config');
              }}
              onAddAgent={async (factoryId, agent) => {
                await api.addAgent(factoryId, agent);
                await refreshCore();
              }}
              onDeleteAgent={async (agentId) => {
                await api.deleteAgent(agentId);
                if (selectedAgentId === agentId) setSelectedAgentId(null);
                await refreshCore();
              }}
              onUpdateFactory={async (factoryId, patch) => {
                await api.updateFactory(factoryId, patch);
                await refreshCore();
              }}
              onUpdateHandoff={async (handoffId, patch) => {
                await api.updateHandoff(handoffId, patch);
                await refreshCore();
              }}
            />
          ) : configSection === 'herdr' ? (
            <HerdrMultiplexerView
              runtime={runtime}
              panes={filteredHerdrPanes.length > 0 ? filteredHerdrPanes : herdrPanes}
              onRefresh={refreshCore}
            />
          ) : configSection === 'ecosystem' ? (
            <EcosystemGraphView
              factories={factories}
              links={links}
              selectedFactoryId={selectedFactory?.id || null}
              selectedAgentId={selectedAgentId}
              onSelectFactory={handleSelectFactory}
              onSelectAgent={(factoryId, agent) => {
                setSelectedFactoryId(factoryId);
                setSelectedAgentId(agent.id);
                setRightCollapsed(false);
                setRightMode('agent-config');
              }}
              onStartSession={(factoryId) => {
                handleSelectFactory(factoryId);
                const f = factories.find((x) => x.id === factoryId);
                if (f) handleStartSessionFromPrompt(`Execute ${f.department} SOP workflow for ${f.name}`);
              }}
              onCreateLink={async (payload) => {
                await api.createFactoryLink(payload);
                await refreshCore();
              }}
              onDeleteLink={async (linkId) => {
                await api.deleteFactoryLink(linkId);
                await refreshCore();
              }}
            />
          ) : workspaceView === 'kpi' ? (
            <KpiEvalView
              analytics={analytics}
              selectedFactoryId={selectedFactory?.id || null}
              onSelectFactory={handleSelectFactory}
              onRunEval={async (factoryId) => {
                await api.runEvaluation(factoryId);
                await refreshCore();
              }}
              onDeployPatch={async (cycleId) => {
                await api.deployPatch(cycleId);
                await refreshCore();
              }}
            />
          ) : (
            <SessionsMonitorView
              factory={selectedFactory}
              factorySessions={factorySessions}
              activeSession={activeSession}
              viewMode={workspaceView}
              focusedPhaseId={focusedPhaseId}
              onInspectSessionStage={handleInspectSessionStage}
              onOpenClassifierConfig={(classifierKey) => {
                setSelectedClassifierKey(classifierKey);
                setConfigSection('routers');
              }}
              onResolveApproval={handleResolveApproval}
            />
          )}
        </main>

        {/* RIGHT DETAILS PANEL: Live Stage Trace Log | /grill-me LFM Chat | Agent Config (when in Config) */}
        <RightSidebar
          collapsed={rightCollapsed}
          onExpand={() => setRightCollapsed(false)}
          mode={rightMode}
          onSelectMode={setRightMode}
          activeSession={activeSession}
          focusedPhaseId={focusedPhaseId}
          onClearPhaseFilter={() => setFocusedPhaseId(null)}
          selectedAgent={selectedAgent}
          models={models}
          lfmMessages={lfmMessages}
          grillState={grillState}
          showAgentConfigTab={configSection === 'agents' || configSection === 'ecosystem'}
          onSaveAgent={async (agentId, patch) => {
            await api.updateAgent(agentId, patch);
            await refreshCore();
          }}
          onResolveApproval={handleResolveApproval}
          onQuickLfmPrompt={(p) => handleSendLfm(p)}
        />
      </div>

      {/* FLOATING STICKY BOTTOM PROMPT: Starts a New Session under Selected Factory (or /grill-me when creating) */}
      <FloatingPromptBar
        selectedFactory={selectedFactory}
        grillState={grillState}
        busy={promptBusy}
        onStartSessionFromPrompt={handleStartSessionFromPrompt}
        onSendLfmPrompt={handleSendLfm}
      />
    </div>
  );
}
