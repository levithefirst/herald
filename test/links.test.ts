import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

/**
 * Public links use https://useherald.vercel.app. The old branch-preview alias may only appear in history:
 * HANDOFF, evidence, REGISTER, the fix prompts, recorded fixtures, and the versioned card files (immutable hashed bytes,
 * including the revoked agent's card, whose on-chain agent_uri can't be updated).
 */
const ALLOWED = [/^docs\/HANDOFF\.md$/, /^docs\/evidence\//, /^docs\/REGISTER\.md$/, /^docs\/FIX_PROMPT.*\.md$/, /^docs\/MASTER_PROMPT\.md$/, /^test\/fixtures\//, /^public\/cards\//, /^test\/links\.test\.ts$/];

describe("no stale preview links", () => {
  it("herald-git-/git-ccr appear only in the allowed history files", () => {
    const files = execFileSync("git", ["ls-files"], { encoding: "utf8" }).split("\n").filter(Boolean);
    const offenders = files.filter((f) => !ALLOWED.some((a) => a.test(f)) && /\.(md|ts|tsx|json|mjs|css|yml)$/.test(f)).filter((f) => /herald-git-|git-ccr/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
});
