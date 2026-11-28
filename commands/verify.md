---
description: Verification gate - run verification checks (integrity, tests, gates, deploy verification)
argument-hint: <run|gate|deploy|integrity|tests> [target] [options]
---

# /verify — Verification Gate

Run LifeOS verification checks through the Qwen bridge.

**Usage:**
```
/verify run [--suite <name>]                  # Run full verification suite
/verify gate <gate-name> [--args <json>]      # Execute specific gate
/verify deploy [--env <name>]                 # Deploy verification (Interceptor)
/verify integrity [--deep]                    # System integrity check
/verify tests [--filter <pattern>]            # Run test suite
```

**Gates:**
- `integrity` — Full system integrity (ic)
- `isa-deploy` — ISA deploy marker gate
- `isa-sync` — ISA code sync gate
- `verification` — Verification gate
- `format` — Format gate
- `model-drift` — Model drift guard

**Examples:**
- `/verify run` — Full verification
- `/verify gate integrity --deep` — Deep integrity check
- `/verify deploy --env staging` — Verify staging deploy
- `/verify tests --filter "auth*"` — Run auth tests

**Bridge:** Routes to LifeOS hooks/IntegrityCheck via MCP bridge.