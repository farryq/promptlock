import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildLockfile, formatCheckMarkdown, scanPromptFiles, verifyLockfile } from "../src/index.js";

describe("promptlock", () => {
  it("locks CRLF-normalized hashes and detects modified/added/removed prompts", () => {
    const dir = mkdtempSync(join(tmpdir(), "promptlock-test-"));
    try {
      writeFileSync(join(dir, "system.md"), "Line 1\r\nLine 2\r\n");
      const lock = buildLockfile(dir);

      // Identical content with LF only should pass
      writeFileSync(join(dir, "system.md"), "Line 1\nLine 2\n");
      expect(verifyLockfile(lock, scanPromptFiles(dir)).ok).toBe(true);

      // Modified + added should fail
      writeFileSync(join(dir, "system.md"), "Line 1\nLine 2 modified\n");
      writeFileSync(join(dir, "extra.md"), "Extra prompt");
      const drift = verifyLockfile(lock, scanPromptFiles(dir));
      expect(drift.ok).toBe(false);
      expect(drift.drifts.map((d) => d.kind)).toEqual(["added", "modified"]);
      expect(formatCheckMarkdown(drift)).toContain("DRIFT DETECTED");

      // allowAdded skips added file
      const onlyMod = verifyLockfile(lock, scanPromptFiles(dir), { allowAdded: true });
      expect(onlyMod.drifts.map((d) => d.kind)).toEqual(["modified"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
