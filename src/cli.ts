import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildLockfile, formatCheckMarkdown, PromptLockfile, scanPromptFiles, verifyLockfile } from "./lock.js";

function usage(): string {
  return [
    "promptlock — Zero-dependency prompt-file integrity lockfile CLI",
    "",
    "Usage:",
    "  promptlock lock [dir] [--lockfile prompt.lock.json]",
    "  promptlock check [dir] [--lockfile prompt.lock.json] [--allow-added] [--format text|json|markdown]",
    "",
    "Options:",
    "  --lockfile <path>              Lockfile path (default: prompt.lock.json)",
    "  --allow-added                  Ignore newly added files during check",
    "  --format <text|json|markdown>  Output format for check (default: text)",
    "  -h, --help                     Show this help",
  ].join("\n");
}

function main(): void {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
    console.log(usage());
    return;
  }

  const cmd = args[0];
  let targetDir = ".";
  let lockfilePath = "prompt.lock.json";
  let allowAdded = false;
  let format: "text" | "json" | "markdown" = "text";

  for (let i = 1; i < args.length; i++) {
    const a = args[i];
    if (a === "--lockfile") {
      lockfilePath = args[++i];
    } else if (a === "--allow-added") {
      allowAdded = true;
    } else if (a === "--format") {
      const f = args[++i];
      if (f !== "text" && f !== "json" && f !== "markdown") {
        throw new Error(`Unsupported --format: ${f ?? "(missing)"}`);
      }
      format = f;
    } else if (a.startsWith("-")) {
      throw new Error(`Unknown flag: ${a}`);
    } else {
      targetDir = a;
    }
  }

  if (cmd === "lock") {
    const lock = buildLockfile(resolve(targetDir));
    writeFileSync(lockfilePath, JSON.stringify(lock, null, 2) + "\n", "utf8");
    console.log(`Locked ${Object.keys(lock.files).length} prompt file(s) -> ${lockfilePath}`);
    return;
  }

  if (cmd === "check") {
    const lock = JSON.parse(readFileSync(lockfilePath, "utf8")) as PromptLockfile;
    const current = scanPromptFiles(resolve(targetDir));
    const report = verifyLockfile(lock, current, { allowAdded });

    if (format === "json") {
      console.log(JSON.stringify(report, null, 2));
    } else if (format === "markdown") {
      console.log(formatCheckMarkdown(report));
    } else if (report.ok) {
      console.log(`OK: All ${report.lockedCount} locked prompt file(s) match ${lockfilePath}.`);
    } else {
      console.error(`DRIFT DETECTED (${report.drifts.length} change(s)):`);
      for (const d of report.drifts) {
        console.error(`  - [${d.kind.toUpperCase()}] ${d.path}`);
      }
    }

    if (!report.ok) process.exit(1);
    return;
  }

  throw new Error(`Unknown command "${cmd}". Use "lock" or "check".`);
}

try {
  main();
} catch (err) {
  console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
