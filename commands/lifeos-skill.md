---
description: Load LifeOS skill via MCP bridge into Qwen session
argument-hint: <skill-name> [--intent <name>] [--args <json>]
---

# /lifeos:skill — Load Skill via Bridge

Load and invoke a LifeOS skill through the MCP bridge.

**Usage:**
```
/lifeos:skill <skill-name> [--intent <name>] [--args <json>]
```

**Common Skills:**
- `ISA` — Ideal State Artifact workflow
- `Cortex` — Memory, recall, knowledge base
- `Harvest` — Mine content for LifeOS
- `CreateSkill` — Scaffold/validate skills
- `Algorithm` — Algorithm loop execution
- `Errata` — Feedback/complaint ledger
- `Verify` — Verification gates
- `Mount` — Mount/sync operations
- `Doctor` — Health checks
- `Interview` — TELOS/context refresh
- `Telos` — Goals and strategies
- `Upgrade` — System upgrades
- `Research` — Web research
- `Visualize` — Visualization
- `Art` — Diagrams and images
- `Webdesign` — UI/UX design

**Options:**
- `--intent <name>` — Specific skill intent (default: main)
- `--args <json>` — Arguments as JSON object
- `--async` — Run asynchronously

**Examples:**
- `/lifeos:skill ISA --intent discuss --args '{"topic": "auth"}'` — ISA discuss
- `/lifeos:skill Cortex --intent recall --args '{"query": "api"}'` — Recall context
- `/lifeos:skill Harvest --args '{"input": "https://example.com"}'` — Harvest URL
- `/lifeos:skill CreateSkill --intent create --args '{"name": "my-skill"}'` — Create skill
- `/lifeos:skill Verify --intent run --args '{"suite": "full"}'` — Run verification

**Bridge:** Calls MCP bridge `invoke_skill` tool.