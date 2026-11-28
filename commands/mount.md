---
description: LifeOS mount/sync - mount LifeOS into Qwen, sync configs, manage symlinks
argument-hint: <mount|unmount|sync|status|doctor> [options]
---

# /mount — LifeOS Mount & Sync

Mount LifeOS into Qwen Code environment and manage synchronization.

**Usage:**
```
/mount mount [--force]                      # Mount LifeOS (symlinks, config)
/mount unmount                              # Unmount LifeOS
/mount sync [--config] [--skills] [--hooks] # Sync specific components
/mount status                               # Show mount status
/mount doctor                               # Health check mount
```

**Components:**
- `config` — CLAUDE.md, settings.json, USER/CONFIG
- `skills` — Symlink ~/.claude/skills → Qwen skills/
- `hooks` — Hook protocol bridge registration
- `mcp` — MCP server definitions

**Examples:**
- `/mount mount --force` — Fresh mount
- `/mount sync --skills` — Update skill symlinks
- `/mount status` — Check what's mounted
- `/mount doctor` — Diagnose mount issues

**Bridge:** Uses LifeOS Mount.ts logic via MCP bridge.