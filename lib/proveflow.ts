/**
 * The /prove flow as one function, so it can be tested with a mock wallet and a fake fetch.
 * Order, which the test pins: connect the wallet, read the connected account(s), look up the badge owner, STOP if they
 * differ (the proof request is never sent), otherwise get a challenge, ask the wallet for the proof, send it to Herald.
 * The owner comparison is a courtesy only: Herald's /api/id/attest still checks on the server that the proof's
 * credential belongs to the badge's owner account.
 */
import { walletErrorMessage } from "./walleterrors";
import { checkOwner, connectedAccounts } from "./proveowner";
import type { CheckLike, StageVerdict } from "./verdictlines";

export type Wallet = {
  connect?: () => Promise<unknown>;
  requestAccounts?: () => Promise<unknown>;
  getMostRecentlySelectedAccount?: () => Promise<unknown>;
  requestVerifiablePresentation: (challenge: string, statements: unknown) => Promise<unknown>;
};

export type ProveDone = { statement: string; expiresAt: string; blockHash: string; verdict: StageVerdict | null; checks: CheckLike[]; reasons: string[] };

export type ProveResult =
  | { s: "mismatch"; owner: string; connected: string[] }
  | { s: "done"; d: ProveDone }
  | { s: "error"; message: string };

type Fetch = typeof fetch;

async function readJson(r: Response) {
  try {
    return await r.json();
  } catch {
    return { message: `Herald answered ${r.status} without JSON.` };
  }
}

/** The wallet returns an SDK object; its own toString keeps the JSON shape the server parses. */
export function toJson(vp: unknown): unknown {
  try {
    const s = String((vp as { toString(): string }).toString());
    if (s.startsWith("{")) return JSON.parse(s);
  } catch {}
  return JSON.parse(JSON.stringify(vp));
}

/** The free check after the proof: the badge's real verdict (pass reads as ADMITTED to pay). */
export async function freeCheck(badge: string, f: Fetch): Promise<Pick<ProveDone, "verdict" | "checks" | "reasons">> {
  try {
    const r = await f(`/api/check/${encodeURIComponent(badge)}`, { cache: "no-store" });
    const j = await readJson(r);
    if (!r.ok || !Array.isArray(j.checks)) return { verdict: null, checks: [], reasons: [] };
    return { verdict: j.verdict === "pass" ? "admitted" : j.verdict === "refused" ? "refused" : null, checks: j.checks as CheckLike[], reasons: Array.isArray(j.reasons) ? j.reasons : [] };
  } catch {
    return { verdict: null, checks: [], reasons: [] };
  }
}

export async function runProve(o: { wallet: Wallet; badge: string; fetch: Fetch; say: (line: string) => void }): Promise<ProveResult> {
  const { wallet, badge, say } = o;
  const f = o.fetch;
  let accounts: string[];
  try {
    // Connect first: the wallet only answers proof requests from a site the user has connected.
    say("Approve the connection in your wallet…");
    let connected: unknown;
    if (typeof wallet.connect === "function") connected = await wallet.connect();
    else if (typeof wallet.requestAccounts === "function") connected = await wallet.requestAccounts();
    const selected = typeof wallet.getMostRecentlySelectedAccount === "function" ? await wallet.getMostRecentlySelectedAccount().catch(() => undefined) : undefined;
    accounts = connectedAccounts(selected, connected);
  } catch (e) {
    // Locked, or the connection was declined: its own plain message.
    return { s: "error", message: walletErrorMessage(e) };
  }
  try {
    // Before any proof request: is the connected account the one that owns this badge? If not, say so and stop.
    say("Checking who owns this badge…");
    const o2 = await f(`/api/id/owner/${encodeURIComponent(badge)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    const owner: string | null = typeof o2?.owner === "string" ? o2.owner : null;
    if (accounts.length === 0) return { s: "error", message: "No account is connected to this site. In the wallet, choose an account for it, then press the button again." };
    if (checkOwner(accounts, owner) === "mismatch") return { s: "mismatch", owner: owner!, connected: accounts };

    say("Getting a one-time challenge from Herald…");
    const c = await f("/api/id/challenge", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ badge }) });
    const cj = await readJson(c);
    if (!c.ok) throw new Error(cj.message ?? "Herald couldn't issue a challenge.");
    say("Approve the proof in your wallet. It shows only that a real person, over 18, birthday never shown, stands behind this badge.");
    let vp: unknown;
    try {
      vp = await wallet.requestVerifiablePresentation(cj.wallet.challenge, cj.wallet.statements);
    } catch (e) {
      // Locked, declined or no identity: its own plain message, not a generic failure.
      return { s: "error", message: walletErrorMessage(e) };
    }
    say("Herald is checking the proof against the chain…");
    const a = await f("/api/id/attest", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ badge, nonce: cj.nonce, presentation: toJson(vp) }) });
    const aj = await readJson(a);
    if (!a.ok || !aj.attested) throw new Error(aj.message ?? "Herald didn't accept the proof.");
    say("Running the free checks on your badge…");
    const fc = await freeCheck(badge, f);
    return { s: "done", d: { statement: aj.statement, expiresAt: aj.expiresAt, blockHash: aj.blockHash, ...fc } };
  } catch (e) {
    return { s: "error", message: e instanceof Error ? e.message : "Something went wrong. Try again." };
  }
}
