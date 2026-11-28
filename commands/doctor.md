---
description: LifeOS doctor - comprehensive health check for LifeOS installation and Qwen bridge
argument-hint: [--full] [--fix] [--json] [--component <name>]
---

# /doctor — LifeOS Health Check

Run comprehensive health checks on LifeOS installation and Qwen bridge.

**Usage:**
```
/doctor [--full]                    # Standard health check
/doctor --full --fix                # Full check with auto-fix
/doctor --json                      # Machine-readable output
/doctor --component <name>          # Check specific component
```

**Components:**
- `install` — LifeOS installation integrity
- `hooks` — Hook registration and wiring
- `skills` — Skill loading and validation
- `mcp` — MCP server connectivity
- `bridge` — Qwen ↔ LifeOS bridge
- `config` — Configuration files
- `memory` — Memory system health
- `integrity` — Full integrity check (ic)

**Checks:**
- File references and version anchors
- Hook registration + wiring
- Hooks-alive (injections working)
- Carrier facts and replay corpus
- CLAUDE.md @-imports
- Skills and intents
- Gate counts, spinner tips
- Command/agent frontmatter
- MCP server status

**Examples:**
- `/doctor` — Quick health check
- `/doctor --full --fix` — Comprehensive with fixes
- `/doctor --component bridge` — Check bridge only
- `/doctor --json` — JSON output for scripting

**Bridge:** Runs LifeOS IntegrityCheck.ts via MCP bridge.