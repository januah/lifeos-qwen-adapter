---
description: Load, create, validate, or manage LifeOS skills via the skill bridge
argument-hint: <load|create|validate|canonicalize|test|improve|list> [skill-name-or-path] [options]
---

# /skill — Skill Management

Manage LifeOS skills through the Qwen bridge.

**Usage:**
```
/skill load <skill-name>                    # Load a skill by name
/skill create <skill-name> [--template]     # Scaffold new skill via CreateSkill
/skill validate <skill-path>                # Validate skill structure
/skill canonicalize <skill-path>            # Canonicalize frontmatter
/skill test <skill-path>                    # Run skill tests
/skill improve <skill-path>                 # Optimize skill description
/skill list [--category]                    # List available skills
```

**Examples:**
- `/skill load ISA` — Load ISA skill
- `/skill create my-skill` — Create new skill
- `/skill validate ~/.claude/skills/ISA` — Validate skill
- `/skill list` — Show all skills

**Bridge:** Routes to LifeOS CreateSkill/SkillCatalog via MCP bridge.