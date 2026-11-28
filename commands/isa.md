---
description: ISA workflow - scaffold, discuss, align, rate, render, or upgrade an Ideal State Artifact
argument-hint: <scaffold|discuss|align|restate|rate|render|upgrade> [isa-path-or-slug] [options]
---

# /isa — ISA Workflow

Invoke the ISA skill for Ideal State Artifact operations.

**Usage:**
```
/isa scaffold <topic> [--template <name>]    # Scaffold a new ISA
/isa discuss <isa-path> [discover|align|deepen] [quick|full|deep]  # Alignment conversation
/isa align <isa-path>                       # Realign existing ISA
/isa restate <isa-path>                     # Say back the ISA in one paragraph
/isa rate <isa-path> [--criteria <file>]    # Rate ISA quality
/isa render <isa-path> [--open]             # Render ISA as HTML
/isa upgrade <isa-path>                     # Upgrade ISA to latest template
```

**Examples:**
- `/isa scaffold "new feature"` — Create new ISA
- `/isa discuss ~/project/isa.md align full` — Deep realignment
- `/isa rate isa.md --criteria criteria.md` — Quality check
- `/isa render isa.md --open` — View in browser

**Bridge:** Routes to LifeOS ISA skill via MCP bridge.