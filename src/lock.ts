import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";

export interface PromptLockEntry {
  sha256: string;
  tokens: number;
  bytes: number;
}

export interface PromptLockfile {
  version: 1;
  files: Record<string, PromptLockEntry>;
}

export interface DriftItem {
  path: string;
  kind: "modified" | "added" | "removed";
  beforeTokens?: number;
  afterTokens?: number;
}

export interface CheckReport {
  ok: boolean;
  lockedCount: number;
  currentCount: number;
  drifts: DriftItem[];
}

const PROMPT_EXTS = new Set([".md", ".prompt", ".txt", ".yml", ".yaml", ".xml"]);

function hashNormalized(text: string): string {
  const normalized = text.replace(/\r\n?/g, "\n");
  return createHash("sha256").update(normalized, "utf8").digest("hex");
}

function estTokens(text: string): number {
  return Math.max(0, Math.ceil(text.length / 4));
}

export function scanPromptFiles(rootDir: string): Record<string, PromptLockEntry> {
  const out: Record<string, PromptLockEntry> = {};

  function walk(dir: string): void {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, item.name);
      if (item.isDirectory()) {
        if (item.name === ".git" || item.name === "node_modules" || item.name === "dist") continue;
        walk(full);
      } else if (item.isFile()) {
        const ext = extname(item.name).toLowerCase();
        if (!PROMPT_EXTS.has(ext)) continue;
        const raw = readFileSync(full, "utf8");
        const rel = relative(rootDir, full).split(sep).join("/");
        out[rel] = {
          sha256: hashNormalized(raw),
          tokens: estTokens(raw),
          bytes: statSync(full).size,
        };
      }
    }
  }

  walk(rootDir);
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}

export function buildLockfile(rootDir: string): PromptLockfile {
  return {
    version: 1,
    files: scanPromptFiles(rootDir),
  };
}

export function verifyLockfile(
  lock: PromptLockfile,
  current: Record<string, PromptLockEntry>,
  options: { allowAdded?: boolean } = {},
): CheckReport {
  const drifts: DriftItem[] = [];
  const allKeys = new Set([...Object.keys(lock.files), ...Object.keys(current)]);

  for (const key of Array.from(allKeys).sort()) {
    const expected = lock.files[key];
    const actual = current[key];

    if (expected && !actual) {
      drifts.push({ path: key, kind: "removed", beforeTokens: expected.tokens });
    } else if (!expected && actual) {
      if (!options.allowAdded) {
        drifts.push({ path: key, kind: "added", afterTokens: actual.tokens });
      }
    } else if (expected && actual && expected.sha256 !== actual.sha256) {
      drifts.push({
        path: key,
        kind: "modified",
        beforeTokens: expected.tokens,
        afterTokens: actual.tokens,
      });
    }
  }

  return {
    ok: drifts.length === 0,
    lockedCount: Object.keys(lock.files).length,
    currentCount: Object.keys(current).length,
    drifts,
  };
}

export function formatCheckMarkdown(report: CheckReport): string {
  const status = report.ok ? "PASS" : "DRIFT DETECTED";
  const lines: string[] = [];
  lines.push(`### promptlock Check — **${status}**`);
  lines.push("");
  lines.push(`Locked: **${report.lockedCount}** files · Current: **${report.currentCount}** files · Drifts: **${report.drifts.length}**`);
  if (report.drifts.length > 0) {
    lines.push("");
    lines.push("| Status | File | Token Delta |");
    lines.push("| --- | --- | --- |");
    for (const d of report.drifts) {
      const delta =
        d.kind === "modified"
          ? `${d.beforeTokens} -> ${d.afterTokens}`
          : d.kind === "added"
            ? `+${d.afterTokens}`
            : `-${d.beforeTokens}`;
      lines.push(`| **${d.kind}** | \`${d.path}\` | ${delta} |`);
    }
  }
  return lines.join("\n");
}
