import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { cardBytes, composeCard, currentCardBytes, ERC8004_TYPE, sha256 } from "@/lib/card";
import { badgeFromCard } from "@/lib/badge";
import { BADGE_EXTENSION_URI } from "@/lib/config";
import { fixture } from "./helpers";

const built = fixture<{ agent_card_json: string }>("build-agent-card");

describe("composeCard", () => {
  const card = composeCard(built.agent_card_json, {
    cardUrl: "https://herald.example/cards/herald-v2.json",
    serviceUrl: "https://herald.example/api/door/headline",
    tokenId: "1530",
    x402: true,
    providerOrg: "levithefirst",
    providerUrl: "https://herald.example",
  }) as Record<string, unknown> & { capabilities: { extensions: { uri: string }[] } };

  it("is both an ERC-8004 registration file and an A2A card", () => {
    expect(card.type).toBe(ERC8004_TYPE);
    expect(card.x402Support).toBe(true);
    expect(card.active).toBe(true);
    expect(card.registrations).toEqual([{ agentId: 1530, agentRegistry: "ccd:4221332d34e1694168c2a0c0b3fd0f27:12802.0" }]);
    for (const k of ["name", "description", "version", "provider", "supportedInterfaces", "capabilities", "defaultInputModes", "defaultOutputModes", "skills", "services"]) {
      expect(card).toHaveProperty(k);
    }
  });
  it("keeps the badge in capabilities.extensions, never at the top level", () => {
    expect(card.capabilities.extensions.some((e) => e.uri === BADGE_EXTENSION_URI)).toBe(true);
    expect(card).not.toHaveProperty("concordium");
  });
  it("hashes exactly the bytes it writes (no trailing newline)", () => {
    const b = cardBytes(card);
    expect(b.at(-1)).toBe("}".charCodeAt(0));
    expect(sha256(b)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("currentCardBytes", () => {
  it("returns the verbatim bytes of the current version", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "cards-"));
    const raw = Buffer.from('{\n  "a": 1\n}');
    writeFileSync(path.join(dir, "herald-v1.json"), raw);
    writeFileSync(path.join(dir, "index.json"), JSON.stringify({ herald: { current: 1, versions: { "1": { file: "herald-v1.json", sha256: sha256(raw), url: "x", tokenId: null } } } }));
    const c = currentCardBytes("herald", dir)!;
    expect(Buffer.compare(c.bytes, raw)).toBe(0);
    expect(c.sha256).toBe(sha256(raw));
  });
});

describe("pass-1 card from the registry", () => {
  it("has a badge block with tokenAddress null before minting", () => {
    expect(badgeFromCard(JSON.parse(built.agent_card_json))).toBeNull();
  });
});
