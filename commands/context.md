---
description: Context router - search, load, or manage LifeOS context sources (Cortex, sessions, ISAs, knowledge)
argument-hint: <search|load|recall|archive|status> [topic-or-source] [options]
---

# /context — Context Router

Access LifeOS context sources through the Qwen bridge.

**Usage:**
```
/context search <topic> [--depth <n>]       # Search prior work (Cortex recall)
/context load <source> [--path <file>]      # Load context source into session
/context recall <topic> [--since <date>]    # Recall sessions/ISAs by topic
/context archive <source>                   # Archive current context
/context status                             # Show active context sources
```

**Sources:**
- `cortex` — LifeOS knowledge base
- `sessions` — Prior conversation sessions
- `isas` — Ideal State Artifacts
- `knowledge` — Knowledge Archive
- `memory` — Working memory

**Examples:**
- `/context search "authentication"` — Find prior auth work
- `/context load cortex --path ~/project/notes.md` — Load knowledge
- `/context recall "ISA" --since "last week"` — Recent ISA work
- `/context status` — Show loaded context

**Bridge:** Routes to LifeOS Cortex/Harvest skills via MCP bridge.