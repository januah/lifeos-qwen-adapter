---
description: Load LifeOS context source via MCP bridge (cortex, sessions, isas, knowledge, memory)
argument-hint: <source> [--path <file>] [--query <text>] [--depth <n>]
---

# /lifeos:load — Load Context Source via Bridge

Load a LifeOS context source into the current Qwen session via the MCP bridge.

**Usage:**
```
/lifeos:load <source> [--path <file>] [--query <text>] [--depth <n>]
```

**Sources:**
- `cortex` — LifeOS knowledge base (Cortex skill)
- `sessions` — Prior conversation sessions
- `isas` — Ideal State Artifacts
- `knowledge` — Knowledge Archive (Harvest skill)
- `memory` — Working memory state
- `skills` — Available skills catalog
- `config` — LifeOS configuration

**Options:**
- `--path <file>` — Load from specific file path
- `--query <text>` — Search query for the source
- `--depth <n>` — Search depth (default: 3)
- `--format <json|markdown>` — Output format

**Examples:**
- `/lifeos:load cortex --query "authentication"` — Search knowledge base
- `/lifeos:load sessions --depth 5` — Load recent sessions
- `/lifeos:load isas --path ~/project/isa.md` — Load specific ISA
- `/lifeos:load knowledge --query "api design"` — Search harvested content
- `/lifeos:load skills` — List available skills

**Bridge:** Calls MCP bridge `load_context` tool.