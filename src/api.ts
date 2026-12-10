const BASE = '/api';

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  getSystem: () => req<any>('/system'),
  getEcosystem: () => req<{ factories: any[]; links: any[] }>('/ecosystem'),
  createFactory: (body: any) => req<any>('/factories', { method: 'POST', body: JSON.stringify(body) }),
  updateFactory: (id: string, body: any) => req<any>(`/factories/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteFactory: (id: string) => req<any>(`/factories/${id}`, { method: 'DELETE' }),
  createFactoryLink: (body: any) => req<any>('/factory-links', { method: 'POST', body: JSON.stringify(body) }),
  deleteFactoryLink: (id: string) => req<any>(`/factory-links/${id}`, { method: 'DELETE' }),
  addAgent: (factoryId: string, body: any) => req<any>(`/factories/${factoryId}/agents`, { method: 'POST', body: JSON.stringify(body) }),
  updateAgent: (agentId: string, body: any) => req<any>(`/agents/${agentId}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteAgent: (agentId: string) => req<any>(`/agents/${agentId}`, { method: 'DELETE' }),
  updateHandoff: (handoffId: string, body: any) => req<any>(`/handoffs/${handoffId}`, { method: 'PUT', body: JSON.stringify(body) }),
  updateClassifier: (factoryId: string, classifierKey: string, body: any) =>
    req<any>(`/factories/${factoryId}/classifiers/${classifierKey}`, { method: 'PUT', body: JSON.stringify(body) }),
  testClassifier: (factoryId: string, classifierKey: string, body: { promptText: string; contextTokens?: number }) =>
    req<any>(`/factories/${factoryId}/classifiers/${classifierKey}/test`, { method: 'POST', body: JSON.stringify(body) }),

  listSessions: (factoryId?: string) => req<{ sessions: any[] }>(factoryId ? `/sessions?factoryId=${factoryId}` : '/sessions'),
  getSession: (id: string) => req<any>(`/sessions/${id}`),
  startSession: (body: any) => req<any>('/sessions', { method: 'POST', body: JSON.stringify(body) }),
  resolveApproval: (sessionId: string, phaseId: string, body: { decision: 'approve' | 'revise' | 'reject'; note?: string }) =>
    req<any>(`/sessions/${sessionId}/phases/${phaseId}/approval`, { method: 'POST', body: JSON.stringify(body) }),

  getTraces: (sessionId?: string) => req<{ promptLogs: any[]; events: any[] }>(sessionId ? `/traces?sessionId=${sessionId}` : '/traces'),
  getHerdrPanes: () => req<{ runtime: any; panes: any[] }>('/herdr/panes'),

  getAnalytics: () => req<any>('/analytics'),
  runEvaluation: (factoryId: string) => req<any>(`/factories/${factoryId}/evaluate`, { method: 'POST' }),
  deployPatch: (cycleId: string) => req<any>(`/self-improvement/${cycleId}/deploy`, { method: 'POST' }),

  getLfmMessages: () => req<{ messages: any[]; grillState: any }>('/lfm/messages'),
  sendLfmPrompt: (body: { message: string; factoryContextId?: string | null }) =>
    req<any>('/lfm/prompt', { method: 'POST', body: JSON.stringify(body) }),
};
