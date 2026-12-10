import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 4319;
process.env.PORT = String(PORT);
const BASE = `http://127.0.0.1:${PORT}/api`;

async function waitForServer(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${BASE}/system`);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Server did not start in time');
}

async function req(p, init) {
  const r = await fetch(`${BASE}${p}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  assert.equal(r.ok, true, `Expected 2xx for ${p}, got ${r.status}`);
  return r.json();
}

await import('../server/index.js');

try {
  await waitForServer();

  // 1. Verify system capabilities, skills, models, base template
  const sys = await req('/system');
  assert.ok(sys.models.length >= 10, 'Model-agnostic catalog loaded');
  assert.ok(sys.skills.some((s) => s.name === 'grill-me'), '/grill-me skill loaded');
  assert.ok(sys.skills.some((s) => s.name === 'lead-factory-manager'), 'LFM skill loaded');
  assert.ok(sys.baseTemplate?.slug === 'base-template', 'Base template loaded');

  // 2. Verify ONLY Auto-Routed Feature Factory is seeded by default
  const eco = await req('/ecosystem');
  assert.equal(eco.factories.length, 1, 'Only Auto-Routed Feature Factory seeded by default');
  assert.equal(eco.factories[0].slug, 'sssf-auto-routed');
  assert.ok(fs.existsSync(path.join(process.cwd(), 'factories', 'sssf-auto-routed', 'classifiers.json')), 'Disk sync verified');

  // 3. Test /grill-me multi-stage workflow -> creates new department factory on disk + SQLite
  const g1 = await req('/lfm/prompt', { method: 'POST', body: JSON.stringify({ message: '/grill-me Legal NDA Contract Review' }) });
  assert.equal(g1.skillInvoked, 'grill-me');
  assert.equal(g1.grillState?.stage, 1);

  const g2 = await req('/lfm/prompt', { method: 'POST', body: JSON.stringify({ message: 'Legal department NDA review triggered by inbound PDF contract, output is redlined summary' }) });
  assert.equal(g2.grillState?.stage, 2);

  const gDone = await req('/lfm/prompt', { method: 'POST', body: JSON.stringify({ message: 'fast-track' }) });
  assert.ok(gDone.actions?.createdFactoryId, 'Fast-track /grill-me created factory');
  const createdId = gDone.actions.createdFactoryId;

  // 4. Launch a live multiplexed session on the newly grilled factory -> pauses at PO Approval Gate -> approve -> completes!
  const ses = await req('/sessions', {
    method: 'POST',
    body: JSON.stringify({
      factoryId: createdId,
      title: 'Verification NDA Test Run',
      objective: 'Review Acme Mutual NDA v2 for indemnity clauses',
    }),
  });
  assert.ok(ses.id, 'Session created');

  // Wait until paused at mid-way PO Approval Gate
  let detail = null;
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 300));
    detail = await req(`/sessions/${ses.id}`);
    if (detail.status === 'awaiting_approval' || detail.status === 'completed') break;
  }
  assert.equal(detail.status, 'awaiting_approval', `Expected awaiting_approval, got ${detail.status}`);
  const pendingPhase = detail.phases.find((p) => p.status === 'awaiting_approval');
  assert.ok(pendingPhase, 'Found phase awaiting PO approval');

  // Approve & resume!
  await req(`/sessions/${ses.id}/phases/${pendingPhase.id}/approval`, {
    method: 'POST',
    body: JSON.stringify({ decision: 'approve', note: 'Verified by automated PO check' }),
  });

  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 300));
    detail = await req(`/sessions/${ses.id}`);
    if (detail.status === 'completed') break;
  }
  assert.equal(detail.status, 'completed', 'Session completed after PO approval');
  assert.ok(detail.promptLogs.length >= 3, 'All sub-agent system/user prompts logged (SSSF style)');
  assert.ok(detail.envelopes.length >= 3, 'Typed handoff envelopes persisted');
  assert.ok(detail.gateResults.length >= 2, 'Deterministic code gates executed');

  // 5. Run arXiv:2611.22299v1 Evaluation & Deploy Modular Patch
  const evRes = await req(`/factories/${createdId}/evaluate`, { method: 'POST' });
  assert.ok(evRes.evalRun.overallScore > 0, 'Evaluation scored');
  assert.ok(evRes.cycle.id, 'Self-improvement patch cycle created');

  const depRes = await req(`/self-improvement/${evRes.cycle.id}/deploy`, { method: 'POST' });
  assert.equal(depRes.deployed, true, 'Patch deployed cleanly');

  // 6. Verify SSSF Auto-Routed Parallel Feature-Branch Factory + Classifiers A & B + Disable/Default Bypass + Parallel/Dependency Run!
  const sssfFac = eco.factories.find((f) => f.slug === 'sssf-auto-routed');
  assert.ok(sssfFac, 'SSSF Auto-Routed Feature Factory seeded');
  assert.equal(sssfFac.harnessConfig.topology, 'sssf-parallel-branches');
  const clsA = sssfFac.harnessConfig.classifiers.find((c) => c.key === 'classifier-a');
  const clsB = sssfFac.harnessConfig.classifiers.find((c) => c.key === 'classifier-b');
  assert.equal(clsA.decisionModel, 'gemini-decision-1');
  assert.equal(clsA.tiers[0].model, 'glm-5.3-flash');
  assert.equal(clsA.tiers[1].model, 'gemini-4-hydrogen');
  assert.equal(clsA.tiers[2].model, 'gemini-4-neon');
  assert.equal(clsA.tiers[3].model, 'claude-fable-5-2');
  assert.equal(clsB.tiers[0].model, 'deepseek-v4.1-flash');
  assert.equal(clsB.tiers[1].model, 'kimi-k3.1-pro');
  assert.equal(clsB.tiers[2].model, 'gemini-4-neon');
  assert.equal(clsB.tiers[3].model, 'claude-opus-5-5');

  // Test live Classifier A routing (enabled)
  const routeEnabled = await req(`/factories/${sssfFac.id}/classifiers/classifier-a/test`, {
    method: 'POST',
    body: JSON.stringify({ promptText: 'Design distributed multi-tenant architecture migration with race condition proof' }),
  });
  assert.equal(routeEnabled.bypassed, false);
  assert.equal(routeEnabled.selectedTierKey, 'reasoning');
  assert.equal(routeEnabled.model, 'claude-fable-5-2');

  // Test Disabling Classifier A + custom defaultModel for next agent
  await req(`/factories/${sssfFac.id}/classifiers/classifier-a`, {
    method: 'PUT',
    body: JSON.stringify({
      ...clsA,
      enabled: false,
      defaultModel: { provider: 'opencode-go', model: 'kimi-k3.1-pro', thinkingLevel: 'medium', label: 'Kimi K3.1 Pro' },
    }),
  });
  const routeDisabled = await req(`/factories/${sssfFac.id}/classifiers/classifier-a/test`, {
    method: 'POST',
    body: JSON.stringify({ promptText: 'Design distributed architecture' }),
  });
  assert.equal(routeDisabled.bypassed, true);
  assert.equal(routeDisabled.model, 'kimi-k3.1-pro');

  // Test Two-Way Sync: Changing Planner model in Agents & Tooling syncs Classifier A's defaultModel!
  const plannerAgent = sssfFac.subAgents.find((a) => a.slug === 'prd-planner');
  const updatedFac = await req(`/agents/${plannerAgent.id}`, {
    method: 'PUT',
    body: JSON.stringify({ provider: 'anthropic', model: 'claude-opus-5-5', thinkingLevel: 'high' }),
  });
  const syncedClsA = updatedFac.harnessConfig.classifiers.find((c) => c.key === 'classifier-a');
  assert.equal(syncedClsA.defaultModel.model, 'claude-opus-5-5', 'Agents & Tooling model change synced to Classifier A defaultModel');

  // Restore Classifier A & Planner default
  await req(`/factories/${sssfFac.id}/classifiers/classifier-a`, {
    method: 'PUT',
    body: JSON.stringify(clsA),
  });

  // Launch a SINGLE-FEATURE session -> must produce exactly 1 feature (ft-1)!
  const singleSes = await req('/sessions', {
    method: 'POST',
    body: JSON.stringify({
      factoryId: sssfFac.id,
      title: 'Single Feature: Dark Mode Toggle',
      objective: 'Add a simple dark mode toggle button to the header',
    }),
  });
  let singleDetail = null;
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 250));
    singleDetail = await req(`/sessions/${singleSes.id}`);
    if (singleDetail.status === 'completed') break;
  }
  assert.equal(singleDetail.status, 'completed', 'Single-feature session completed');
  const singleBranches = Object.keys(singleDetail.phases[singleDetail.phases.length - 1].outputEnvelope._branchStates || {});
  assert.equal(singleBranches.length, 1, `Expected exactly 1 feature for single-feature request, got ${singleBranches.length}`);

  // Launch a MULTI-FEATURE session -> must produce 3 features with ft-3 waiting on ft-2!
  const sssfSes = await req('/sessions', {
    method: 'POST',
    body: JSON.stringify({
      factoryId: sssfFac.id,
      title: 'E2E Multi-Feature DAG Test',
      objective: 'Build Auth Token Middleware, Distributed Rate Limiter Core, and Gateway Integration depending on ft-2',
    }),
  });
  let sssfDetail = null;
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 300));
    sssfDetail = await req(`/sessions/${sssfSes.id}`);
    if (sssfDetail.status === 'completed') break;
  }
  assert.equal(sssfDetail.status, 'completed', 'Multi-feature SSSF session completed');
  const multiBranches = Object.keys(sssfDetail.phases[sssfDetail.phases.length - 1].outputEnvelope._branchStates || {});
  assert.equal(multiBranches.length, 3, `Expected 3 features for multi-feature request, got ${multiBranches.length}`);
  assert.ok(sssfDetail.events.some((e) => e.eventType === 'classifier_decision'), 'Classifier decisions logged');
  assert.ok(sssfDetail.events.some((e) => e.summary.includes('Dependency satisfied: ft-2')), 'ft-3 waited for ft-2 completion');
  assert.ok(sssfDetail.events.some((e) => e.summary.includes('bounded fix→test loop')), 'Bounded fix->test loop executed');

  // 7. Clean up temporary test factory so DB stays clean for the user
  await req(`/factories/${createdId}`, { method: 'DELETE' });
  const slugDir = path.join(process.cwd(), 'factories', 'legal-department-nda-review-triggered-by');
  if (fs.existsSync(slugDir)) fs.rmSync(slugDir, { recursive: true, force: true });

  // 7. Verify production static HTML served cleanly
  const htmlRes = await fetch(`http://127.0.0.1:${PORT}/`);
  assert.equal(htmlRes.status, 200, 'Frontend index.html served');

  console.log('ALL END-TO-END VERIFICATION CHECKS PASSED ✓');
  process.exit(0);
} catch (err) {
  console.error(err);
  process.exit(1);
}
