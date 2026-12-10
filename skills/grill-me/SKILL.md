---
name: grill-me
description: Structured 6-stage requirements interrogation protocol used by the Lead Factory Manager to drill down department-agnostic Software Factory specifications, SOPs, inputs/outputs, isolated sub-agents, model/tool selection, handoff protocols, and KPIs with the Product Owner.
---

# `/grill-me` — Factory Requirements Grilling Protocol

## Purpose
Transform a high-level Product Owner idea (or an existing base-template factory) into a concrete, hardened, execution-ready Software Factory configuration without guesswork or hidden assumptions.

## Grilling Stages (Execute Sequentially — One Focused Stage Per Turn)

### Stage 1: Department, Process Mission & Trigger Inputs
- Which department owns this factory (e.g., Marketing, Customer Support, IT, Finance, Operations, Legal)?
- What concrete business process does it automate, and what exact trigger/input payload kicks off a session?
- What is the final deliverable/output envelope that defines "Done"?

### Stage 2: SOPs, Workflow Phases & Human-in-the-Loop Approval Gates
- Break down the Standard Operating Procedure (SOP) into discrete sequential or parallel phases.
- Which phases are **autonomous agent phases**, which are **deterministic code gates**, and which require a **mid-way Product Owner Approval Gate** before proceeding (e.g., budget commitment, external email send, refund > threshold, production deploy)?

### Stage 3: Specialized Sub-Agent Roster & Model Selection
- Define each bounded specialist sub-agent (Role, single responsibility, max turns, failure behavior).
- Assign model-agnostic `provider` + `model` + `thinkingLevel` per agent based on cost/reasoning trade-offs (e.g., fast/cheap tier for triage/routing, high-reasoning tier for synthesis/architecture, local Ollama for PII-sensitive steps).

### Stage 4: Strict Tool, Skill & MCP Isolation
- For each sub-agent, lock down the exact allowlist:
  - Isolated **Skills** (e.g., `icp-scoring`, `refund-policy-v2`, `sql-read-only`)
  - Isolated **MCP Servers** (e.g., `mcp-hubspot`, `mcp-twilio`, `mcp-zendesk`, `mcp-postgres-ro`)
  - Isolated **Pi Tools** (e.g., `read,grep` vs `bash,write,edit` vs domain API tools)
- Confirm least-privilege isolation so no downstream mutation tool leaks into an intake/triage agent.

### Stage 5: Handoff Communication Protocols & Deterministic Code Gates
- Define the exact **Typed JSON Envelope Schema** passed across every edge (`from_agent -> to_agent`).
- Specify the **Deterministic Code Gate** verifying each handoff ("Agent proposes, code disposes"), retry limits, and escalation policy (`reprompt`, `escalate-to-po`, `abort`).
- Identify any **Inter-Factory Interoperability Bridges** (upstream/downstream factories this factory communicates with).

### Stage 6: Budgeting, Token Ceilings & Department KPIs
- Set monthly budget cap ($), per-session token ceiling, and cost alert threshold.
- Define 3–5 **Department-Specific KPIs** (e.g., MQL conversion rate, First-Contact Resolution %, Cycle Time, Compliance Accuracy) alongside standard harness health metrics.
- Present the complete synthesized blueprint and instantiate/update the factory on confirmation.
