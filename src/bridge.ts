#!/usr/bin/env bun
/**
 * @version 1.0.0
 * bridge.ts — LifeOS MCP server for Qwen Code extension.
 *
 * Provides bridge functionality (like Codex's Bridge.ts) via MCP tools/resources.
 * Uses stdio transport per MCP standard.
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ErrorCode,
  McpError,
} from "@modelcontextprotocol/sdk/types.js";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { homedir, userInfo } from "node:os";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ─── Install Root ────────────────────────────────────────────────────────────
// The actual LifeOS install is at ~/.claude, not the extension directory

export const INSTALL_ROOT = join(homedir(), ".claude");
export const LIFEOS_DIR = join(INSTALL_ROOT, "LIFEOS");
export const SETTINGS_PATH = join(INSTALL_ROOT, "settings.json");
export const CODEX_HOME = process.env.CODEX_HOME || join(homedir(), ".codex");
export const STATE_DIR = join(LIFEOS_DIR, "USER", "CODEX");

// ─── Settings & Permission Types ─────────────────────────────────────────────

export interface Settings {
  env: Record<string, string>;
  hooks: Record<string, Registration[]>;
  allowedHttpHookUrls: string[];
  permissions: { deny: string[]; ask: string[] };
  loadError?: string;
}

export interface HookEntry {
  type: "command" | "http";
  command?: string;
  url?: string;
  timeout?: number;
  async?: boolean;
  onFailure?: "continue" | "block";
}

export interface Registration {
  matcher?: string;
  hooks: HookEntry[];
}

// ─── Settings Loader ─────────────────────────────────────────────────────────

export function loadSettings(path = SETTINGS_PATH): Settings {
  try {
    const text = readFileSync(path, "utf8");
    const raw = (text.trim() ? JSON.parse(text) : {}) as Record<string, unknown>;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("settings must be an object");
    if (raw.permissions !== undefined) {
      const permissions = raw.permissions as Record<string, unknown>;
      if (!permissions || typeof permissions !== "object" || Array.isArray(permissions)) throw new Error("invalid permissions");
      for (const key of ["deny", "ask"]) {
        const value = permissions[key];
        if (value !== undefined && (!Array.isArray(value) || value.some((r) => typeof r !== "string"))) throw new Error(`invalid permissions.${key}`);
      }
    }
    return {
      env: (raw.env as Record<string, string>) ?? {},
      hooks: (raw.hooks as Record<string, Registration[]>) ?? {},
      allowedHttpHookUrls: (raw.allowedHttpHookUrls as string[]) ?? [],
      permissions: {
        deny: ((raw.permissions as Record<string, unknown>)?.deny as string[]) ?? [],
        ask: ((raw.permissions as Record<string, unknown>)?.ask as string[]) ?? [],
      },
    };
  } catch (e) {
    return {
      env: {},
      hooks: {},
      allowedHttpHookUrls: [],
      permissions: { deny: [], ask: [] },
      ...((e as NodeJS.ErrnoException).code === "ENOENT" ? {} : { loadError: "settings.json unreadable or invalid" }),
    };
  }
}

// ─── Permission Rule Parsing (mirrors Bridge.ts) ─────────────────────────────

export interface PermissionRule {
  tool: string;
  pattern: string;
  source: string;
}

export function parsePermissionRule(rule: string): PermissionRule | null {
  const m = /^([A-Za-z]+)\((.*)\)$/.exec(rule.trim());
  return m ? { tool: m[1], pattern: m[2], source: rule } : null;
}

function tildeForm(s: string): string {
  const home = homedir();
  return s.replaceAll("$HOME", "~").replaceAll(home, "~");
}

export function ruleRegex(pattern: string, kind: "path" | "command"): RegExp {
  const esc = (t: string) => t.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  let out = "";
  const p = tildeForm(pattern);
  for (let i = 0; i < p.length; i++) {
    if (p[i] === "*" && p[i + 1] === "*") {
      out += ".*";
      i++;
      continue;
    }
    if (p[i] === "*") {
      out += kind === "path" ? "[^/]*" : ".*";
      continue;
    }
    out += esc(p[i]);
  }
  return new RegExp(kind === "command" ? `^${out}(?:\\s.*)?$` : `^${out}$`, kind === "path" ? "i" : "");
}

// ─── Built-in Permission Check (mirrors Bridge.ts builtinPermissionCheck) ───

const SEARCH_TOOLS = new Set(["Grep", "Glob", "LS"]);
const KNOWN_TOOLS = new Set(["Bash", "Write", "Edit", "Read", ...SEARCH_TOOLS]);
const ARCHIVE_OR_RECURSIVE_COPY_TOOLS = new Set([
  "tar", "zip", "7z", "7za", "gzip", "bzip2", "xz", "zstd", "cp", "scp", "rsync", "cpio", "dd", "mv", "ln", "ditto",
]);
const CONTENT_READER_CMDS = new Set(["grep", "egrep", "fgrep", "rg", "ag"]);
const FIND_CONTENT_ACTIONS = new Set(["-exec", "-execdir", "-delete"]);
const SEG_WILD = /[*?[]/;

function shellSegments(command: string): string[] {
  return command.split(/\s*(?:;|&&|\|\||\||\n|`|\$\(|\))\s*/).map((s) => s.trim()).filter(Boolean);
}

function pathTokens(segment: string): Array<string | RegExp> {
  const out: Array<string | RegExp> = [];
  for (const raw of segment.split(/[\s<>]+/)) {
    let t = raw.replace(/^[`'"([]+|[`"')\],;]+$/g, "").replace(/^[A-Za-z_][A-Za-z0-9_]*=/, "").replace(/\\(.)/g, "$1");
    t = tildeForm(t);
    if (!t) continue;
    if (/[?*[]/.test(t)) {
      const esc = t.replace(/[.+^$(){}|\[\]]/g, "\\$&").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]");
      try { out.push(new RegExp(`^${esc}$`, "i")); continue; } catch { /* fall through */ }
    }
    out.push(t);
  }
  return out;
}

function ruleCoversBelow(pattern: string, subjectDir: string): boolean {
  const rs = tildeForm(pattern).split("/").filter(Boolean);
  const ss = tildeForm(subjectDir).replace(/\/+$/, "").split("/").filter(Boolean);
  if (rs.includes("**") || rs.length <= ss.length) return false;
  for (let i = 0; i < ss.length; i++) if (!ruleRegex(rs[i], "path").test(ss[i])) return false;
  return true;
}

function expandBraces(word: string): string[] {
  const m = /^([^{}]*)\{([^{}]*,[^{}]*)\}([^{}]*)$/.exec(word);
  if (!m) return [word];
  const [, pre, body, post] = m;
  return body.split(",").map((part) => `${pre}${part}${post}`);
}

function segRegex(seg: string): RegExp {
  let out = "";
  for (let i = 0; i < seg.length; i++) {
    const c = seg[i];
    if (c === "*") out += "[^/]*";
    else if (c === "?") out += "[^/]";
    else if (c === "[") { const end = seg.indexOf("]", i + 1); if (end > i) { out += "[" + seg.slice(i + 1, end).replace(/\\/g, () => "\\\\") + "]"; i = end; } else out += "\\["; }
    else out += c.replace(/[.+^${}()|[\]\\]/g, (m) => "\\" + m);
  }
  return new RegExp("^" + out + "$", "i");
}

function segOverlap(a: string, b: string): boolean {
  if (/^[*?[]/.test(a) && b.startsWith(".")) return false;
  const aw = SEG_WILD.test(a), bw = SEG_WILD.test(b);
  if (!aw && !bw) return a.toLowerCase() === b.toLowerCase();
  if (!aw) return segRegex(b).test(a);
  if (!bw) return segRegex(a).test(b);
  const ap = a.split(SEG_WILD, 1)[0].toLowerCase(), bp = b.split(SEG_WILD, 1)[0].toLowerCase();
  return ap.startsWith(bp) || bp.startsWith(ap);
}

function globMayMatchRule(operand: string, rulePattern: string, below = false): boolean {
  const op = tildeForm(operand).split("/"), rule = tildeForm(rulePattern).split("/");
  const first = rule.indexOf("**"), last = rule.lastIndexOf("**");
  if (first < 0) {
    if (below ? op.length >= rule.length : op.length !== rule.length) return false;
    return op.every((s, i) => segOverlap(s, rule[i]));
  }
  const head = rule.slice(0, first), tail = rule.slice(last + 1);
  if (below) return false;
  if (op.length < head.length + tail.length) return false;
  return head.every((s, i) => segOverlap(op[i], s)) && tail.every((s, i) => segOverlap(op[op.length - tail.length + i], s));
}

export function builtinPermissionCheck(
  input: Record<string, unknown>,
  permissions: Settings["permissions"]
): { deny: string; rule: string; effect: "deny" | "ask" } | null {
  const tool = String(input.tool_name ?? "");
  const ti = (input.tool_input ?? {}) as Record<string, unknown>;
  const rules = [
    ...permissions.deny.map((r) => ({ r, effect: "deny" as const })),
    ...permissions.ask.map((r) => ({ r, effect: "ask" as const })),
  ];

  const reason = (rule: string, effect: "deny" | "ask") =>
    effect === "deny"
      ? `Denied by the install's permission rule \`${rule}\` (settings.json permissions.deny), mirrored into Qwen by the LifeOS bridge.`
      : `This needs the principal's yes in Claude (settings.json permissions.ask rule \`${rule}\`); Qwen sessions are auto-approved, so the bridge refuses instead. Do it from Claude Code, or reference the value by name.`;

  // apply_patch delete/move removes a file
  if (typeof input.codex_patch_removes === "string") {
    const hit = builtinPermissionCheck({ tool_name: "Edit", tool_input: { file_path: input.codex_patch_removes } }, permissions);
    if (hit) return hit;
  }

  if (tool === "Bash" && typeof ti.command === "string") {
    const whole = tildeForm(ti.command);
    const segs = [whole, ...shellSegments(whole)];
    let cwd = typeof input.cwd === "string" ? input.cwd : process.cwd();
    const CURRENT_USER = userInfo().username;
    const expandHome = (p: string) => {
      let s = p.replace(/\$\{HOME\}/g, homedir()).replace(/\$HOME\b/g, homedir());
      if (CURRENT_USER) {
        const esc = CURRENT_USER.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        s = s.replace(new RegExp(`^~${esc}(?=/|$)`), "~");
      }
      return s === "~" ? homedir() : s.startsWith("~/") ? join(homedir(), s.slice(2)) : s;
    };
    const operands: string[] = [];
    const archiveOperands: string[] = [];
    for (const segment of shellSegments(whole)) {
      const words = segment.split(/[\s<>]+/).map((w) => w.replace(/^["']|["']$/g, ""));
      const cdWord = (words[0] ?? "").replace(/^\(+/, "");
      if ((cdWord === "cd" || cdWord === "pushd") && words[1]) cwd = resolve(expandHome(cwd), expandHome(words[1].replace(/^\(+/, "")));
      let cmdIdx = 0;
      while (cmdIdx < words.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(words[cmdIdx] ?? "")) cmdIdx++;
      const cmdWord = words[cmdIdx]?.replace(/^.*\//, "");
      const hasContentReaderWord = words.some((w) => CONTENT_READER_CMDS.has(w.replace(/^.*\//, "")));
      const hasFindContentAction = cmdWord === "find" && words.some((w) => FIND_CONTENT_ACTIONS.has(w));
      const isArchiveCmd = (cmdWord ? ARCHIVE_OR_RECURSIVE_COPY_TOOLS.has(cmdWord) : false) || hasContentReaderWord || hasFindContentAction;
      const pathWords = words.filter((w) => w && !w.startsWith("-") && !/^\[{1,2}$|^\]{1,2}$/.test(w) && !w.includes("://"));
      const copyDest = cmdWord && ["cp", "scp", "rsync", "mv", "ln", "ditto"].includes(cmdWord) ? pathWords[pathWords.length - 1] : undefined;
      const tarExtract = cmdWord === "tar" && /^-?[A-Za-z]*x/.test(words[cmdIdx + 1] ?? "") && !/^-?[A-Za-z]*c/.test(words[cmdIdx + 1] ?? "");
      for (const rawWord of pathWords) {
        for (const word of expandBraces(rawWord)) {
          const abs = tildeForm(resolve(expandHome(cwd), expandHome(word)));
          operands.push(abs);
          if (isArchiveCmd && !tarExtract && rawWord !== copyDest) archiveOperands.push(abs);
        }
      }
    }
    for (const { r, effect } of rules) {
      const pr = parsePermissionRule(r);
      if (!pr) continue;
      if (pr.tool === "Bash") {
        const re = ruleRegex(pr.pattern, "command");
        if (segs.some((s) => re.test(s))) return { deny: reason(r, effect), rule: r, effect };
      } else if (pr.tool === "Read") {
        const re = ruleRegex(pr.pattern, "path");
        const literal = tildeForm(pr.pattern);
        for (const operand of operands) {
          if (re.test(operand)) return { deny: reason(r, effect), rule: r, effect };
          if (SEG_WILD.test(operand) && globMayMatchRule(operand, pr.pattern)) return { deny: reason(r, effect), rule: r, effect };
        }
        for (const operand of archiveOperands) {
          if (SEG_WILD.test(operand) ? globMayMatchRule(operand, pr.pattern, true) : ruleCoversBelow(pr.pattern, operand)) return { deny: reason(r, effect), rule: r, effect };
        }
        for (const s of segs) {
          for (const t of pathTokens(s)) {
            const hit = t instanceof RegExp ? (!/[?*]/.test(literal) && t.test(literal)) : re.test(t);
            if (hit) return { deny: reason(r, effect), rule: r, effect };
          }
        }
      }
    }
    return null;
  }

  if ((tool === "Write" || tool === "Edit" || tool === "Read") && typeof ti.file_path === "string") {
    const subject = tildeForm(ti.file_path);
    for (const { r, effect } of rules) {
      const pr = parsePermissionRule(r);
      if (!pr) continue;
      const applies = pr.tool === tool || (pr.tool === "Edit" && tool === "Write");
      if (!applies) continue;
      if (ruleRegex(pr.pattern, "path").test(subject)) return { deny: reason(r, effect), rule: r, effect };
    }
    return null;
  }

  if (SEARCH_TOOLS.has(tool) && typeof ti.path === "string") {
    const subject = tildeForm(ti.path);
    for (const { r, effect } of rules) {
      const pr = parsePermissionRule(r);
      if (!pr || pr.tool !== "Read") continue;
      if (ruleRegex(pr.pattern, "path").test(subject)) return { deny: reason(r, effect), rule: r, effect };
      if (tool === "Grep" && ruleCoversBelow(pr.pattern, subject)) return { deny: reason(r, effect), rule: r, effect };
    }
    return null;
  }

  if (!KNOWN_TOOLS.has(tool)) {
    if (typeof ti.command === "string") return builtinPermissionCheck({ ...input, tool_name: "Bash" }, permissions);
    const path = typeof ti.file_path === "string" ? ti.file_path : typeof ti.path === "string" ? ti.path : null;
    if (path !== null) return builtinPermissionCheck({ ...input, tool_name: "Grep", tool_input: { ...ti, path } }, permissions);
  }
  return null;
}

// ─── System Prompt & Context Router ──────────────────────────────────────────

const SYSTEM_PROMPT_PATH = join(LIFEOS_DIR, "LIFEOS_SYSTEM_PROMPT.md");
const ROUTER_TEXT = `LifeOS Context Router

Sources available via load_context:
- constitution  → LIFEOS_SYSTEM_PROMPT.md (constitutional rules)
- operations    → LIFEOS/DOCUMENTATION/LifeOs/HillClimbing.md (how the system climbs)
- projects      → USER/PROJECTS.md (project registry)
- telos         → USER/TELOS/ (goals, current/ideal state)
- architecture  → ARCHITECTURE_SUMMARY.md (system architecture summary)
- skill:<Name>  → USER/CUSTOMIZATIONS/SKILLS/<Name>/SKILL.md (skill docs)

The router selects relevant context based on the task. Use load_context(source) to fetch.`;

function getSystemPrompt(): string {
  if (existsSync(SYSTEM_PROMPT_PATH)) {
    return readFileSync(SYSTEM_PROMPT_PATH, "utf8");
  }
  return "LifeOS system prompt not found at " + SYSTEM_PROMPT_PATH;
}

// ─── Load Context Source ─────────────────────────────────────────────────────

// USER is at ~/.config/LIFEOS/USER (symlink target), not ~/.claude/LIFEOS/USER
const USER_DIR = join(homedir(), ".config", "LIFEOS", "USER");

function loadContextSource(source: string): string {
  const lower = source.toLowerCase().trim();

  if (lower === "constitution") {
    return getSystemPrompt();
  }

  if (lower === "operations") {
    const p = join(LIFEOS_DIR, "DOCUMENTATION", "LifeOs", "HillClimbing.md");
    return existsSync(p) ? readFileSync(p, "utf8") : "Operations doc not found: " + p;
  }

  if (lower === "projects") {
    const p = join(USER_DIR, "PROJECTS.md");
    return existsSync(p) ? readFileSync(p, "utf8") : "Projects registry not found: " + p;
  }

  if (lower === "telos") {
    const dir = join(USER_DIR, "TELOS");
    const files = ["TELOS.md", "PRINCIPAL_TELOS.md", "LIFEOS_STATE.json", "README.md", "CURRENT_STATE/README.md", "IDEAL_STATE/README.md"];
    let out = "";
    for (const f of files) {
      const p = join(dir, f);
      if (existsSync(p)) out += `\n\n=== ${f} ===\n` + readFileSync(p, "utf8");
    }
    return out || "TELOS directory empty or not found: " + dir;
  }

  if (lower === "architecture") {
    const p = join(LIFEOS_DIR, "ARCHITECTURE_SUMMARY.md");
    return existsSync(p) ? readFileSync(p, "utf8") : "Architecture summary not found: " + p;
  }

  if (lower.startsWith("skill:")) {
    const skillName = source.slice(6).trim();
    // Check .claude skills first
    const claudeSkillPath = join(homedir(), ".claude", "skills", skillName, "SKILL.md");
    if (existsSync(claudeSkillPath)) {
      return readFileSync(claudeSkillPath, "utf8");
    }
    // Check USER customizations
    const userSkillPath = join(INSTALL_ROOT, "USER", "CUSTOMIZATIONS", "SKILLS", skillName, "SKILL.md");
    if (existsSync(userSkillPath)) {
      return readFileSync(userSkillPath, "utf8");
    }
    // Check LIFEOS DOCUMENTATION skills
    const docSkillPath = join(LIFEOS_DIR, "DOCUMENTATION", "Skills", skillName, "SKILL.md");
    if (existsSync(docSkillPath)) {
      return readFileSync(docSkillPath, "utf8");
    }
    return `Skill not found: ${skillName} (checked ~/.claude/skills/${skillName}/SKILL.md, USER/CUSTOMIZATIONS/SKILLS/${skillName}/SKILL.md, LIFEOS/DOCUMENTATION/Skills/${skillName}/SKILL.md)`;
  }

  return `Unknown context source: ${source}. Available: constitution, operations, projects, telos, architecture, skill:<Name>`;
}

// ─── Load Skill ──────────────────────────────────────────────────────────────

function loadSkill(name: string): string {
  // Check .claude skills first (where LifeOS skills are actually installed)
  const claudeSkillPath = join(homedir(), ".claude", "skills", name, "SKILL.md");
  if (existsSync(claudeSkillPath)) {
    return readFileSync(claudeSkillPath, "utf8");
  }
  // Check USER customizations
  const userSkillPath = join(INSTALL_ROOT, "USER", "CUSTOMIZATIONS", "SKILLS", name, "SKILL.md");
  if (existsSync(userSkillPath)) {
    return readFileSync(userSkillPath, "utf8");
  }
  // Check LIFEOS DOCUMENTATION skills
  const docSkillPath = join(LIFEOS_DIR, "DOCUMENTATION", "Skills", name, "SKILL.md");
  if (existsSync(docSkillPath)) {
    return readFileSync(docSkillPath, "utf8");
  }
  return `Skill not found: ${name} (checked ~/.claude/skills/${name}/SKILL.md, USER/CUSTOMIZATIONS/SKILLS/${name}/SKILL.md, LIFEOS/DOCUMENTATION/Skills/${name}/SKILL.md)`;
}

// ─── Doctor Execution ────────────────────────────────────────────────────────

async function runDoctor(): Promise<string> {
  const doctorPath = join(LIFEOS_DIR, "TOOLS", "Doctor.ts");
  if (!existsSync(doctorPath)) {
    return `Doctor.ts not found at ${doctorPath}`;
  }

  return new Promise((resolve) => {
    const child = spawn("bun", [doctorPath], { cwd: LIFEOS_DIR, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (d) => { stdout += d.toString(); });
    child.stderr?.on("data", (d) => { stderr += d.toString(); });
    child.on("close", (code) => {
      if (code === 0) {
        resolve(stdout);
      } else {
        resolve(`Doctor exited with code ${code}:\n${stdout}\n${stderr}`);
      }
    });
    child.on("error", (e) => {
      resolve(`Failed to spawn Doctor: ${e}`);
    });
  });
}

// ─── MCP Server ──────────────────────────────────────────────────────────────

const server = new Server(
  { name: "lifeos-bridge", version: "1.0.0" },
  { capabilities: { tools: {}, resources: {} } }
);

// List tools
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "load_context",
      description: "Load LifeOS context source (constitution, operations, projects, telos, architecture, skill:<Name>)",
      inputSchema: {
        type: "object",
        properties: {
          source: { type: "string", description: "Context source to load" },
        },
        required: ["source"],
      },
    },
    {
      name: "load_skill",
      description: "Load a specific skill's full SKILL.md",
      inputSchema: {
        type: "object",
        properties: {
          name: { type: "string", description: "Skill name (e.g., 'Research', 'Council', 'ISA')" },
        },
        required: ["name"],
      },
    },
    {
      name: "check_permission",
      description: "Check if a tool/path is allowed per settings.json permissions (mirrors Bridge.ts builtinPermissionCheck)",
      inputSchema: {
        type: "object",
        properties: {
          tool: { type: "string", description: "Tool name (e.g., 'Bash', 'Read', 'Write', 'Edit', 'Grep')" },
          path: { type: "string", description: "File path or command string to check" },
        },
        required: ["tool", "path"],
      },
    },
    {
      name: "get_system_prompt",
      description: "Return the LifeOS system prompt for reference/debugging",
      inputSchema: { type: "object", properties: {} },
    },
    {
      name: "run_doctor",
      description: "Run LifeOS health check (bun LIFEOS/TOOLS/Doctor.ts)",
      inputSchema: { type: "object", properties: {} },
    },
  ],
}));

// Call tool
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "load_context": {
        const source = (args as { source: string }).source;
        const content = loadContextSource(source);
        return { content: [{ type: "text", text: content }] };
      }

      case "load_skill": {
        const skillName = (args as { name: string }).name;
        const content = loadSkill(skillName);
        return { content: [{ type: "text", text: content }] };
      }

      case "check_permission": {
        const { tool, path } = args as { tool: string; path: string };
        const settings = loadSettings();
        const input = tool === "Bash" ? { tool_name: "Bash", tool_input: { command: path } } : { tool_name: tool, tool_input: { file_path: path } };
        const result = builtinPermissionCheck(input, settings.permissions);
        if (result) {
          return { content: [{ type: "text", text: JSON.stringify({ allowed: false, reason: result.deny, rule: result.rule, effect: result.effect }, null, 2) }] };
        }
        return { content: [{ type: "text", text: JSON.stringify({ allowed: true }, null, 2) }] };
      }

      case "get_system_prompt": {
        const prompt = getSystemPrompt();
        return { content: [{ type: "text", text: prompt }] };
      }

      case "run_doctor": {
        const result = await runDoctor();
        return { content: [{ type: "text", text: result }] };
      }

      default:
        throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
    }
  } catch (error) {
    if (error instanceof McpError) throw error;
    throw new McpError(ErrorCode.InternalError, String(error));
  }
});

// List resources
server.setRequestHandler(ListResourcesRequestSchema, async () => ({
  resources: [
    { uri: "lifeos://system-prompt", name: "LifeOS System Prompt", mimeType: "text/markdown", description: "Full LifeOS constitutional system prompt" },
    { uri: "lifeos://context-router", name: "LifeOS Context Router", mimeType: "text/plain", description: "Context router reference text" },
    { uri: "lifeos://settings", name: "LifeOS Settings", mimeType: "application/json", description: "Current settings.json (permissions, hooks, env)" },
  ],
}));

// Read resource
server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  const { uri } = request.params;

  switch (uri) {
    case "lifeos://system-prompt": {
      const content = getSystemPrompt();
      return { contents: [{ uri, mimeType: "text/markdown", text: content }] };
    }
    case "lifeos://context-router": {
      return { contents: [{ uri, mimeType: "text/plain", text: ROUTER_TEXT }] };
    }
    case "lifeos://settings": {
      const settings = loadSettings();
      const safeSettings = { ...settings, env: Object.fromEntries(Object.entries(settings.env).filter(([k]) => !k.includes("KEY") && !k.includes("SECRET") && !k.includes("TOKEN") && !k.includes("PASSWORD"))) };
      return { contents: [{ uri, mimeType: "application/json", text: JSON.stringify(safeSettings, null, 2) }] };
    }
    default: {
      // Handle lifeos://skills/{name}
      const skillMatch = uri.match(/^lifeos:\/\/skills\/(.+)$/);
      if (skillMatch) {
        const skillName = decodeURIComponent(skillMatch[1]);
        const content = loadSkill(skillName);
        return { contents: [{ uri, mimeType: "text/markdown", text: content }] };
      }
      throw new McpError(ErrorCode.InvalidRequest, `Unknown resource: ${uri}`);
    }
  }
});

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("LifeOS MCP Bridge server running on stdio");
}

main().catch((err) => {
  console.error("Bridge server error:", err);
  process.exit(1);
});