/**
 * Secret scan. Runs over tracked + staged files (default) or every commit (--history).
 * Regex based, so it runs anywhere without Docker or a gitleaks binary.
 * Prints file:line and the rule name only. Never prints the matched value.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync, statSync } from "node:fs";

const RULES: { name: string; re: RegExp }[] = [
  { name: "concordium-wallet-export (signKey)", re: /"signKey"\s*:\s*"[0-9a-fA-F]{64}"/ },
  { name: "concordium-wallet-export (encryptionSecretKey)", re: /"encryptionSecretKey"\s*:\s*"[0-9a-fA-F]{40,}"/ },
  { name: "concordium-wallet-export (prfKey/idCredSec)", re: /"(prfKey|idCredSec)"\s*:\s*"[0-9a-fA-F]{40,}"/ },
  { name: "private-key-assignment (64 hex)", re: /(PRIVATE|SECRET|SIGN)_?KEY[A-Z_]*\s*[=:]\s*["']?[0-9a-fA-F]{64}\b/i },
  { name: "github-token", re: /\bghp_[A-Za-z0-9]{30,}\b/ },
  { name: "github-fine-grained-pat", re: /\bgithub_pat_[A-Za-z0-9_]{40,}\b/ },
  { name: "sk- api key", re: /\bsk-(live-|proj-|ant-)?[A-Za-z0-9_-]{24,}\b/ },
  { name: "postgres-url-with-password", re: /postgres(ql)?:\/\/[^:\s"'/]+:[^@\s"']{6,}@/ },
  { name: "pem-private-key", re: /-----BEGIN (EC |RSA |OPENSSH |)PRIVATE KEY-----/ },
  { name: "ethereum-private-key (0x + 64 hex)", re: /\b0x[0-9a-fA-F]{64}\b/ },
  { name: "bip39-phrase (12 or 24 words)", re: /^[\s"'`]*(?:[a-z]{3,8}[ \t]+){11}[a-z]{3,8}(?:(?:[ \t]+[a-z]{3,8}){12})?[\s"'`,]*$/ },
  { name: "seed/mnemonic assignment", re: /(mnemonic|seed_?phrase|seedPhrase)\s*[=:]\s*["'](?:[a-z]{3,8} ){11,23}[a-z]{3,8}["']/i },
];

// Public test fixtures and this file describe patterns, they don't contain secrets.
const ALLOW = [/^scripts\/check-secrets\.ts$/, /^test\/check-secrets\.test\.ts$/, /^pnpm-lock\.yaml$/];

function scanText(file: string, text: string, hits: string[]) {
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    // Lines carrying an explicit allow marker hold obvious dummy values (CI, tests).
    if (line.includes("check-secrets:allow")) return;
    for (const r of RULES) if (r.re.test(line)) hits.push(`${file}:${i + 1}  ${r.name}`);
  });
}

function git(args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
}

export function scanString(text: string): string[] {
  const hits: string[] = [];
  scanText("<input>", text, hits);
  return hits;
}

function main() {
  const history = process.argv.includes("--history");
  const hits: string[] = [];
  if (history) {
    const commits = git(["rev-list", "--all"]).trim().split("\n").filter(Boolean);
    for (const c of commits) {
      const files = git(["ls-tree", "-r", "--name-only", c]).trim().split("\n").filter(Boolean);
      for (const f of files) {
        if (ALLOW.some((a) => a.test(f))) continue;
        let blob: string;
        try {
          blob = git(["show", `${c}:${f}`]);
        } catch {
          continue;
        }
        if (blob.includes("\u0000")) continue;
        scanText(`${c.slice(0, 8)}:${f}`, blob, hits);
      }
    }
    console.log(`check:secrets --history: scanned ${commits.length} commits`);
  } else {
    const files = new Set(
      git(["ls-files", "--cached", "--others", "--exclude-standard"]).trim().split("\n").filter(Boolean),
    );
    for (const f of files) {
      if (ALLOW.some((a) => a.test(f)) || !existsSync(f) || statSync(f).isDirectory()) continue;
      const buf = readFileSync(f);
      if (buf.includes(0)) continue;
      scanText(f, buf.toString("utf8"), hits);
    }
    console.log(`check:secrets: scanned ${files.size} files`);
  }
  const unique = [...new Set(hits)];
  if (unique.length) {
    console.error(`check:secrets FAILED, ${unique.length} finding(s):\n` + unique.join("\n"));
    process.exit(1);
  }
  console.log("check:secrets OK, no secrets found");
}

if (process.argv[1] && process.argv[1].endsWith("check-secrets.ts")) main();
