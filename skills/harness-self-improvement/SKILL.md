---
name: harness-self-improvement
description: Implements the Self-Improving Agent Harness evaluation and 4-stage closed-loop optimization framework from arXiv:2611.22299v1 (Harnesses That Improve Themselves).
---

# Self-Improving Agent Harness Evaluation Skill (`arXiv:2611.22299v1`)

## Four Editable Runtime Components
1. **Context & State Management** — Context compaction, sliding-window retention, envelope summarization, state persistence across turns.
2. **Agent Control Logic** — Multi-turn loop control, stop conditions, retry backoff, escalation routing, deadlock/stall detection.
3. **Action & Tool Interfaces** — Tool schema clarity, isolated MCP error normalization, structured observation formatting.
4. **Verification & Recovery Loops** — Pre-stop deterministic verifiers, schema validation gates, targeted self-repair feedback injection.

## Four-Stage Self-Improvement Loop
1. **Diagnose Failures**: Cluster errors across SQLite execution traces, run contrastive diffs (passing vs. failing rollouts), and separate *harness runtime bugs* from *base model limitations*.
2. **Propose Modular Patch**: Generate a minimal, targeted edit to one of the 4 editable runtime components (prefer deterministic runtime guards over global system prompt bloat).
3. **Validate & Filter**: Gate the candidate patch against regression suites, held-out tasks, token efficiency budgets, and anti-gaming safety checks.
4. **Deploy & Route**: Promote validated patches to production with version tagging and instant rollback.

## Mandatory Safety & Anti-Gaming Boundaries
- **Prompt Bloat Guard**: Reject patches that inflate system prompt tokens without proportional accuracy gains.
- **Overfitting / Benchmark Gaming Guard**: Enforce held-out generalization delta within threshold.
- **Evaluator Tampering Guard**: Verification code gates and scoring rubrics remain strictly immutable to optimizing agents.
- **Cross-Model Generalization**: Confirm harness improvements transfer across multiple LLM providers/models.
