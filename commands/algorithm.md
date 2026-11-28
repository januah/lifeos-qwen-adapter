---
description: Algorithm loop - run the LifeOS Algorithm (OBSERVE → ORIENT → DECIDE → ACT → LEARN)
argument-hint: <run|step|status|pause|resume> [phase] [options]
---

# /algorithm — Algorithm Loop

Execute the LifeOS Algorithm cycle through the Qwen bridge.

**Usage:**
```
/algorithm run [--cycles <n>] [--goal <text>]  # Run full algorithm cycles
/algorithm step <phase>                        # Execute single phase
/algorithm status                              # Show current algorithm state
/algorithm pause                               # Pause algorithm execution
/algorithm resume                              # Resume from pause
```

**Phases:**
- `observe` — Load context, check state, gather evidence
- `orient` — Analyze, map situation, update mental models
- `decide` — Choose action, set intention, create plan
- `act` — Execute, delegate, produce output
- `learn` — Capture outcome, update knowledge, refine

**Examples:**
- `/algorithm run --cycles 3 --goal "improve auth"` — Run 3 cycles
- `/algorithm step orient` — Execute orient phase only
- `/algorithm status` — Show where in cycle we are
- `/algorithm pause` — Halt execution

**Bridge:** Routes to LifeOS Algorithm orchestration via MCP bridge.