# LifeOS Qwen Code Adapter

A complete LifeOS (v8.761.0) integration for **Qwen Code** via the Qwen extension system. Provides the full LifeOS constitutional system prompt, context router, 98 skills, 10 slash commands, and an MCP bridge server mirroring the Codex Bridge.ts architecture.

---

## Overview

| Component | Status |
|-----------|--------|
| LifeOS Version | 8.761.0 |
| Core Capabilities | 11/11 live ✅ |
| Qwen Extension | Installed & linked ✅ |
| MCP Bridge | 5 tools + 4 resources ✅ |
| Interceptor (Browser) | Configured & verified ✅ |

---

## Installation

```bash
# Clone and build
git clone <this-repo>
cd lifeos-qwen-ext
npm install
npm run build

# Install extension in Qwen Code
qwen extensions link
```

---

## Architecture

### MCP Bridge Server (`src/bridge.ts` → `dist/bridge.js`)

Stdio-transport MCP server providing:

**Tools (5):**
- `load_context` — Load context sources (constitution, operations, projects, telos, architecture, skill:<Name>)
- `load_skill` — Load a specific skill's full SKILL.md
- `check_permission` — Mirror LifeOS permissions from `settings.json` (mirrors Codex `builtinPermissionCheck`)
- `get_system_prompt` — Return the LifeOS constitutional system prompt
- `run_doctor` — Execute LifeOS health check (`bun LIFEOS/TOOLS/Doctor.ts`)

**Resources (4):**
- `lifeos://system-prompt` — Full constitutional rules (v4.4.3)
- `lifeos://context-router` — Context router reference
- `lifeos://settings` — Current `settings.json` (sanitized)
- `lifeos://skills/{name}` — Individual skill documents

---

## LifeOS Configuration

### Install Root
```
~/.claude/                          # Actual LifeOS install (INSTALL_ROOT)
├── LIFEOS/
│   ├── LIFEOS_SYSTEM_PROMPT.md     # Constitutional rules
│   ├── DOCUMENTATION/
│   ├── TOOLS/Doctor.ts             # Health check
│   └── ...
├── settings.json                   # 46 hooks, permissions, env
└── skills/                         # 98 LifeOS skills
```

### User Directory (Symlink Target)
```
~/.config/LIFEOS/USER/              # USER_DIR
├── CONFIG/LIFEOS_CONFIG.toml       # Identity: Principal="Januah Daniel", DA="Echo"
├── CUSTOMIZATIONS/SKILLS/
│   └── Interceptor/preferences.env # Test profile config
├── PROJECTS.md
├── TELOS/
└── MEMORY/
```

---

## Interceptor (Browser Verification)

**CLI:** `C:\Users\ai-service\AppData\Local\Programs\Interceptor\interceptor.exe` (v2.1.15 Full)

**Extension:** Loaded unpacked from Interceptor install directory

**Test Profile:**
- Context ID: `interceptor-test`
- Chrome Profile Directory: `Profile 2`
- Profile Name: `Interceptor`
- Configured in: `~/.config/LIFEOS/USER/CUSTOMIZATIONS/SKILLS/Interceptor/preferences.env`

**Verification:**
```bash
interceptor status --verbose        # Daemon running, extension reachable
interceptor init --verbose          # Preflight passes
interceptor diagnose extension      # "loads normally in every browser profile"
```

---

## Qwen Extension Structure

```
lifeos-qwen-ext/
├── QWEN.md                          # 49KB system prompt + context router
├── package.json                     # deps: @modelcontextprotocol/sdk, zod
├── tsconfig.json                    # ES2022, NodeNext, strict
├── qwen-extension.json              # MCP server: lifeos-bridge → dist/bridge.js
├── src/
│   └── bridge.ts                    # 606 lines, MCP server implementation
├── dist/
│   ├── bridge.js                    # Compiled MCP server
│   └── bridge.d.ts
├── commands/                        # 10 slash commands
│   ├── isa.md
│   ├── skill.md
│   ├── context.md
│   ├── algorithm.md
│   ├── verify.md
│   ├── mount.md
│   ├── doctor.md
│   ├── lifeos-load.md
│   ├── lifeos-skill.md
│   └── lifeos-permission.md
├── skills/                          # 98 skill dirs with SKILL.md
└── scripts/
    └── convert-skills.ts            # Skill conversion script
```

---

## Slash Commands

| Command | Description |
|---------|-------------|
| `/isa` | ISA execution framework |
| `/skill` | Load/manage LifeOS skills |
| `/context` | Context router & loading |
| `/algorithm` | Algorithm execution |
| `/verify` | Verification & testing |
| `/mount` | USER/MEMORY mounts |
| `/doctor` | Health check |
| `/lifeos-load` | Load LifeOS context |
| `/lifeos-skill` | Load specific skill |
| `/lifeos-permission` | Check permissions |

---

## Verification

### Run Doctor (All Capabilities)
```bash
echo '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"run_doctor","arguments":{}}}' | node dist/bridge.js
```

**Expected:** 11/11 core capabilities ✅ live
- Identity placeholders rendered
- USER-data mounts (symlinks)
- Cross-vendor audit (Codex CLI)
- **Browser verification (Interceptor)** ← Fixed
- Fast filesystem search (ripgrep)
- Image inspection (ImageMagick)
- Work system of record (GitHub CLI)
- Audio/video processing (ffmpeg)
- YouTube ingestion (yt-dlp)
- Prompt patterns (fabric v1.4.585)
- JSON in shell hooks (jq)
- Hook interpreter resolution

### Test MCP Tools
```bash
# Load system prompt
echo '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_system_prompt","arguments":{}}}' | node dist/bridge.js

# Load context
echo '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"load_context","arguments":{"source":"constitution"}}}' | node dist/bridge.js

# Load skill
echo '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"load_skill","arguments":{"name":"Research"}}}' | node dist/bridge.js

# Check permission
echo '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"check_permission","arguments":{"tool":"Read","path":"C:\\Users\\ai-service\\projects\\lifeos-qwen-ext\\src\\bridge.ts"}}}' | node dist/bridge.js
```

### Test MCP Resources
```bash
echo '{"jsonrpc":"2.0","id":1,"method":"resources/read","params":{"uri":"lifeos://system-prompt"}}' | node dist/bridge.js
echo '{"jsonrpc":"2.0","id":1,"method":"resources/read","params":{"uri":"lifeos://context-router"}}' | node dist/bridge.js
echo '{"jsonrpc":"2.0","id":1,"method":"resources/read","params":{"uri":"lifeos://settings"}}' | node dist/bridge.js
echo '{"jsonrpc":"2.0","id":1,"method":"resources/read","params":{"uri":"lifeos://skills/Research"}}' | node dist/bridge.js
```

---

## Declined Capabilities (Opt-in)

| Capability | Reason |
|------------|--------|
| Orphaned memory (shadow-$HOME) | Windows `find` incompatibility |
| Scheduled cloud flows (Cloudflare) | Not needed |
| Voice notifications (Fish Audio) | No `FISH_API_KEY` configured |

To enable: `bun LIFEOS/TOOLS/Doctor.ts decline <name>` (opt-out is silent, never nagged)

---

## Requirements

- **Node.js** ≥ 20 (tested v26.12.1)
- **Bun** (for Doctor.ts)
- **Go** (for fabric)
- **Chrome** + Interceptor extension
- **CLI tools:** ImageMagick, yt-dlp, jq, ripgrep, ffmpeg, GitHub CLI

---

## License

MIT — LifeOS Qwen Adapter for Qwen Code.