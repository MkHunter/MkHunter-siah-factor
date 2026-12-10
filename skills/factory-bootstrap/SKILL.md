---
name: factory-bootstrap
description: Instantiates a new department-agnostic Software Factory from factories/base-template/factory.yaml, writes isolated per-agent Pi & MCP manifests to disk, and registers the factory in the SIAH SQLite control plane.
---

# Factory Bootstrap Skill

## Materialized Disk Layout
When a factory `<slug>` is created or updated, synchronize the following isolated directory tree under `factories/<slug>/`:

```text
factories/<slug>/
├── factory.yaml                 # Master factory blueprint, KPIs, budget, SOPs
├── handoffs.json                # Strict inter-agent typed JSON envelope protocols
├── herdr.session.json           # Herdr multiplexer workspace & pane layout spec
└── agents/
    └── <agent-slug>/
        ├── pi.config.json       # Model-agnostic Pi harness flags (--provider, --model, --tools)
        ├── mcp.json             # Strictly isolated MCP server definitions for this agent only
        ├── system-prompt.md     # Versioned, bloat-monitored system prompt
        └── skills/              # Agent-private skill modules
```
