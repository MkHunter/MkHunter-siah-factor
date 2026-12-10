# SIAH Factory — General-Purpose Software Factory Management System

A general-purpose, department-agnostic **Software Factory Management System** where the **Product Owner** directs a **Lead Factory Manager (LFM)** agent to create, grill, configure, monitor, and continuously self-improve multi-agent factories across *any* organizational department (Marketing, Customer Support, IT & Engineering, Finance, Legal, HR, Operations, etc.).

## Core Capabilities

- **Lead Factory Manager & `/grill-me` Skills (`skills/`)**:
  - `skills/lead-factory-manager/SKILL.md`, `skills/grill-me/SKILL.md`, `skills/factory-bootstrap/SKILL.md`, `skills/harness-self-improvement/SKILL.md`.
  - Factories instantiate from a department-agnostic **Base Template** (`factories/base-template/factory.yaml`) and are refined via a 6-stage `/grill-me` workflow into isolated specialist sub-agents, SOPs, inputs/outputs, model selections, tools, MCPs, handoff protocols, and KPIs.
- **Strict Sub-Agent Isolation & Handoff Contracts**:
  - Every sub-agent has isolated `allowedTools`, `mcpServers`, `skills`, `systemPrompt`, and workspace boundaries synced live to `factories/<slug>/agents/<agent-slug>/` (`pi.config.json`, `mcp.json`, `system-prompt.md`).
  - Inter-agent communication enforces typed JSON envelopes + deterministic code gates (*"Agent proposes, code disposes"*).
- **Hierarchical Interoperability Graph**:
  - Visualizes `Product Owner → Lead Factory Manager → Department Factories → Isolated Sub-Agent Teams` plus animated **Inter-Factory Interoperability Bridges** (e.g., Customer Support escalating verified defects into IT SDLC).
- **Live Session Monitoring (Graph / Kanban / Gantt) + Mid-Way PO Approvals**:
  - Switch seamlessly between **Graph View**, **Kanban Board**, and **SSSF 3-Swimlane Gantt Chart** (`Engineer`, `Agent`, `Code`) while sessions execute.
  - Approve, request revision, or reject mid-way PO Approval Gates directly from the banner, Kanban card, or Right Inspector.
- **SSSF-Style Full SQLite Trace Logging (`disler/super-simple-software-factory`)**:
  - Persists every session, phase, hierarchical event span, typed envelope, deterministic code gate result, Herdr/Pi pane, and verbatim **System Prompt, User Prompt, Inter-Agent Handoff, Assistant Output, and Raw Pi JSONL** in `data/siah-factory.db`.
- **Compounded KPIs & Self-Improving Agent Harness Evaluation (`arXiv:2611.22299v1`)**:
  - Tracks compounded budgets, spend, tokens, model breakdown, and department-specific KPIs.
  - Evaluates every factory across the paper's **4 Editable Runtime Components** (`Context & State`, `Agent Control`, `Action Interfaces`, `Verification & Recovery`) + safety boundaries (`Prompt Bloat Index`, `Benchmark Gaming Risk`, `Evaluator Tampering`, `Cross-Model Generalization`), and runs a **4-stage Diagnose → Propose → Validate → Deploy** patch loop.
- **Model-Agnostic Pi Agent Harness + Herdr Multiplexer**:
  - Supports multi-provider model selection (Anthropic, OpenAI, Google Gemini, DeepSeek, Groq, OpenRouter, Ollama).
  - Automatically detects installed `pi` and `herdr` CLIs (`herdr integration install pi`) and provides faithful Pi-JSONL + Herdr pane runtime execution when local binaries are absent.
- **Pixel-Maximizing Mission Control UI**:
  - Collapsible Left Sidebar (slim icon rail mode), collapsible Right Sidebar (Inspector + Lead Factory Manager thread), clearly positioned top navigation bar, and a floating bottom prompt input bar.

## Quick Start

```bash
# 1. Install dependencies (if using Windows over WSL UNC, pass --ignore-scripts)
npm install

# 2. Build frontend & start unified server (http://127.0.0.1:4310)
npm run build
npm start

# Or run API + Vite HMR dev server together:
npm run dev

# 3. Run automated end-to-end verification
npm run test:api
```
