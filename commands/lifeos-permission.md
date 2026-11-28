---
description: Check LifeOS permission mirror via MCP bridge for tool/path access
argument-hint: <tool> <path> [--user <id>] [--reason <text>]
---

# /lifeos:permission — Check Permission Mirror

Check if a tool/path access is permitted via the LifeOS permission mirror through the MCP bridge.

**Usage:**
```
/lifeos:permission <tool> <path> [--user <id>] [--reason <text>]
```

**Tools:**
- `read` — File read access
- `write` — File write access
- `execute` — Command execution
- `mcp` — MCP tool invocation
- `skill` — Skill invocation
- `hook` — Hook registration
- `network` — Network requests

**Options:**
- `--user <id>` — User identity (default: current)
- `--reason <text>` — Reason for access request
- `--mode <allow|deny|ask>` — Override mode

**Examples:**
- `/lifeos:permission read ~/.claude/skills/ISA/SKILL.md` — Check read access
- `/lifeos:permission write ~/project/new-file.ts` — Check write access
- `/lifeos:permission execute "bun test"` — Check command execution
- `/lifeos:permission mcp "factory-files" --reason "deploy factory"` — Check MCP tool
- `/lifeos:permission skill ISA --reason "discuss alignment"` — Check skill access

**Bridge:** Calls MCP bridge `check_permission` tool. Mirrors LifeOS hooks permission system.