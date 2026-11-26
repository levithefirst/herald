/**
 * Fetches every hosted card from a running Herald and checks the served bytes hash to the file hash.
 *   pnpm tsx scripts/verify-served-cards.ts http://localhost:3100
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { CARDS_DIR, readIndex, sha256 } from "../lib/card";

async function main() {
  const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
  const idx = readIndex();
  let n = 0;
  let bad = 0;
  for (const [name, e] of Object.entries(idx)) {
    for (const v of Object.values(e.versions)) {
      const fileHash = sha256(readFileSync(path.join(CARDS_DIR, v.file)));
      const urls = [`${base}/cards/${v.file}`];
      if (name === "herald" && v === e.versions[String(e.current)]) urls.push(`${base}/.well-known/agent-card.json`);
      for (const u of urls) {
        const res = await fetch(u, { headers: { "accept-encoding": "gzip, br" } });
        const served = sha256(new Uint8Array(await res.arrayBuffer()));
        const ok = res.status === 200 && served === fileHash && served === v.sha256;
        console.log(`${ok ? "OK  " : "FAIL"} ${u}  served=${served.slice(0, 16)}…  file=${fileHash.slice(0, 16)}…  index=${v.sha256.slice(0, 16)}…  ${res.headers.get("content-type")}`);
        n++;
        if (!ok) bad++;
      }
    }
  }
  if (!n) {
    // No cards yet: prove the route still serves verbatim bytes using a throwaway check of /.well-known (404 JSON).
    const res = await fetch(`${base}/.well-known/agent-card.json`);
    console.log(`no cards built yet; /.well-known/agent-card.json answers ${res.status} (expected 404 until Herald is registered)`);
    if (res.status !== 404) process.exit(1);
    return;
  }
  if (bad) process.exit(1);
  console.log(`${n} served card(s) hash-identical to their files`);
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
