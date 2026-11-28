#!/usr/bin/env bun
/**
 * Converts LifeOS skills to Qwen skill format.
 * Pattern: Keep frontmatter, replace description with compact catalogSummary (72 chars),
 * append "## Full skill description" with original description.
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const LIFEOS_SKILLS_DIR = "C:\\Users\\ai-service\\.claude\\skills";
const QWEN_SKILLS_DIR = join(__dirname, "..", "skills");

const CATALOG_SUMMARY_MAX_CHARS = 72;

function catalogSummary(summary: string): string {
  if (summary.length <= CATALOG_SUMMARY_MAX_CHARS) return summary;
  const cut = summary.lastIndexOf(" ", CATALOG_SUMMARY_MAX_CHARS - 1);
  return `${summary.slice(0, cut > 24 ? cut : CATALOG_SUMMARY_MAX_CHARS - 1)}…`;
}

function skillMetadata(md: string): { description: string; summary?: string } {
  const fm = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(md);
  if (!fm) return { description: "" };
  
  // Normalize legacy description format
  const normalized = fm[1].replace(/^description:[ \t]+([^\r\n]+)$/m, (line, value: string) => {
    if (/^["'|>{\[]/.test(value) || !value.includes(": ")) return line;
    return `description: ${JSON.stringify(value)}`;
  });
  
  const data = JSON.parse(JSON.stringify({})); // We'll parse manually
  // Simple YAML-like parsing for our known fields
  const descMatch = normalized.match(/^description:\s*(.+)$/m);
  const summaryMatch = normalized.match(/^\s+short-description:\s*(.+)$/m);
  
  return {
    description: descMatch ? descMatch[1].trim() : "",
    summary: summaryMatch ? summaryMatch[1].trim().replace(/^["']|["']$/g, '') : undefined,
  };
}

function renderSkillView(md: string): string {
  const { description, summary } = skillMetadata(md);
  if (summary === undefined) return md;
  
  const fmMatch = /^(---\r?\n[\s\S]*?\r?\n---)(?:\r?\n|$)/.exec(md);
  if (!fmMatch) return md;
  
  const fm = fmMatch[1];
  const field = /^description:[^\r\n]*(?:\r?\n(?:[ \t]+[^\r\n]*|(?=\r?\n)))*/m;
  
  const projected = fm.replace(field, () => `description: ${JSON.stringify(catalogSummary(summary))}`);
  
  return projected + `\n## Full skill description\n\n${description}\n` + md.slice(fmMatch[0].length);
}

function main() {
  console.log("Scanning LifeOS skills...");
  
  const skillDirs = readdirSync(LIFEOS_SKILLS_DIR, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => d.name);
  
  console.log(`Found ${skillDirs.length} skill directories`);
  
  let converted = 0;
  const skillNames: string[] = [];
  
  for (const skillName of skillDirs) {
    const skillPath = join(LIFEOS_SKILLS_DIR, skillName);
    const skillFile = join(skillPath, "SKILL.md");
    
    if (!existsSync(skillFile)) {
      console.log(`  Skipping ${skillName}: no SKILL.md`);
      continue;
    }
    
    const content = readFileSync(skillFile, "utf-8");
    const convertedContent = renderSkillView(content);
    
    const targetDir = join(QWEN_SKILLS_DIR, skillName);
    if (!existsSync(targetDir)) {
      mkdirSync(targetDir, { recursive: true });
    }
    
    const targetFile = join(targetDir, "SKILL.md");
    writeFileSync(targetFile, convertedContent);
    
    skillNames.push(skillName);
    converted++;
    
    if (converted % 10 === 0) {
      console.log(`  Converted ${converted} skills...`);
    }
  }
  
  console.log(`\n✅ Converted ${converted} skills to Qwen format`);
  console.log("\nSkill names:");
  for (const name of skillNames.sort()) {
    console.log(`  - ${name}`);
  }
}

main();