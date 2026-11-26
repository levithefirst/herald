/**
 * CI only: drops a sample card (bytes of a real public testnet Agent Card, recorded fixture)
 * into public/cards as "herald" v0, so CI can prove /cards/* and /.well-known serve verbatim bytes.
 * Refuses to run outside CI so the sample never lands in a commit.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";

if (!process.env.CI) {
  console.error("ci-sample-card: refusing to run outside CI (set CI=1 to force in a throwaway checkout)");
  process.exit(2);
}
const fx = JSON.parse(readFileSync("test/fixtures/card-valid.recorded.json", "utf8"));
const bytes = Buffer.from(fx.bytes_b64, "base64");
const hash = createHash("sha256").update(bytes).digest("hex");
writeFileSync("public/cards/ci-sample-v0.json", bytes);
const idxPath = "public/cards/index.json";
const idx = existsSync(idxPath) ? JSON.parse(readFileSync(idxPath, "utf8")) : {};
if (!idx.herald) idx.herald = { current: 0, versions: { "0": { file: "ci-sample-v0.json", sha256: hash, url: "ci", tokenId: null } } };
else idx["ci-sample"] = { current: 0, versions: { "0": { file: "ci-sample-v0.json", sha256: hash, url: "ci", tokenId: null } } };
writeFileSync(idxPath, JSON.stringify(idx, null, 2) + "\n");
console.log(`sample card written, sha256 ${hash}`);
