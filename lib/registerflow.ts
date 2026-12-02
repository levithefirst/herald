/**
 * The /register flow in the browser, as plain functions so it can be tested with a mock wallet and a fake fetch.
 *
 * connectWallet: detect nothing here, take a wallet, connect, read the account, make sure it is on testnet.
 * runRegister:   look up where the account stands, then (only what is still missing) ask the wallet to sign
 *                step 1 (register) and step 2 (pin the card that names the badge), waiting for the registry to
 *                show each one. Safe to run again at any point: it resumes where the chain says it is.
 *
 * The wallet signs and the visitor's own account pays the testnet fee. Herald signs nothing and pays nothing.
 */
import { walletErrorMessage } from "./walleterrors";
import { connectedAccounts } from "./proveowner";
import { sendRegistryUpdate, type SendingWallet } from "./walletupdate";
import type { Finish, Status, Step } from "./registertypes";

export type RegisterWallet = SendingWallet & {
  connect?: () => Promise<unknown>;
  requestAccounts?: () => Promise<unknown>;
  getMostRecentlySelectedAccount?: () => Promise<unknown>;
  getSelectedChain?: () => Promise<unknown>;
};

/** The first 16 bytes of Concordium testnet's genesis block hash, as used in `ccd:` chain ids. */
export const TESTNET_GENESIS_PREFIX = "4221332d34e1694168c2a0c0b3fd0f27";

export function isTestnetChain(chain: unknown): boolean {
  if (typeof chain !== "string") return false;
  return chain.trim().toLowerCase().replace(/^ccd:/, "").replace(/^0x/, "").startsWith(TESTNET_GENESIS_PREFIX);
}

export type Connected = { ok: true; account: string } | { ok: false; message: string };

export async function connectWallet(wallet: RegisterWallet): Promise<Connected> {
  let accounts: string[];
  try {
    let connected: unknown;
    if (typeof wallet.connect === "function") connected = await wallet.connect();
    else if (typeof wallet.requestAccounts === "function") connected = await wallet.requestAccounts();
    const selected = typeof wallet.getMostRecentlySelectedAccount === "function" ? await wallet.getMostRecentlySelectedAccount().catch(() => undefined) : undefined;
    accounts = connectedAccounts(selected, connected);
  } catch (e) {
    return { ok: false, message: walletErrorMessage(e) };
  }
  if (accounts.length === 0) return { ok: false, message: "No account is connected to this site. In the wallet, choose an account for it, then press the button again." };
  if (typeof wallet.getSelectedChain === "function") {
    const chain = await wallet.getSelectedChain().catch(() => undefined);
    if (chain === undefined) return { ok: false, message: "The wallet is locked or has no network selected. Unlock it, then press the button again." };
    if (!isTestnetChain(chain)) return { ok: false, message: "The wallet is on a different network. Switch it to Concordium testnet, then press the button again." };
  }
  return { ok: true, account: accounts[0]! };
}

export interface PendingStore {
  get(owner: string): { txHash: string; at: number } | null;
  set(owner: string, p: { txHash: string; at: number } | null): void;
}

export type RegisterOutcome = { s: "ready"; badge: string } | { s: "error"; message: string };

export interface RegisterOptions {
  wallet: RegisterWallet;
  account: string;
  name?: string;
  fetch: typeof fetch;
  say: (line: string) => void;
  /** Called with each real transaction hash the wallet returns. */
  txSent?: (txHash: string, what: string) => void;
  pending?: PendingStore;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  pollEveryMs?: number;
  waitMs?: number;
}

class Stop extends Error {}

async function api<T>(f: typeof fetch, url: string, init?: RequestInit): Promise<T> {
  const r = await f(url, { cache: "no-store", ...init });
  const j = (await r.json().catch(() => ({}))) as { message?: string };
  if (!r.ok) throw new Stop(j.message ?? `Herald answered ${r.status}.`);
  return j as T;
}

const post = (body: unknown): RequestInit => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export async function runRegister(o: RegisterOptions): Promise<RegisterOutcome> {
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const now = o.now ?? Date.now;
  const every = o.pollEveryMs ?? 3000;
  const waitMs = o.waitMs ?? 150_000;
  const statusUrl = `/api/register/status?owner=${encodeURIComponent(o.account)}`;
  const getStatus = () => api<Status>(o.fetch, statusUrl);

  /** Polls until the registry shows `done`, or says how long it waited. */
  async function waitFor(done: (s: Status) => boolean, line: string): Promise<Status> {
    o.say(line);
    const until = now() + waitMs;
    for (;;) {
      const s = await getStatus();
      if (done(s)) return s;
      if (now() > until) throw new Stop("The registry hasn't shown it yet. This can take a minute. Press the button again and it will pick up where it left off.");
      await sleep(every);
    }
  }

  async function sign(step: Step, what: string, label: string) {
    o.say(label);
    let hash: string;
    try {
      hash = await sendRegistryUpdate(o.wallet, o.account, step.tx);
    } catch (e) {
      // Declined, locked, not enough testnet CCD for the fee: the wallet's own words.
      throw new Stop(walletErrorMessage(e));
    }
    o.pending?.set(o.account, { txHash: hash, at: now() });
    o.txSent?.(hash, what);
  }

  try {
    let s = await getStatus();

    if (s.stage === "none") {
      const p = o.pending?.get(o.account);
      if (p && now() - p.at < 10 * 60_000) {
        // A first transaction was sent a moment ago and the registry hasn't shown it yet: wait, don't register twice.
        s = await waitFor((x) => x.stage !== "none", "Your first transaction was sent a moment ago. Waiting for the registry to show your badge…");
      } else {
        const step = await api<Step>(o.fetch, "/api/register/prepare", post({ owner: o.account, name: o.name }));
        await sign(step, "register", "Approve step 1 of 2 in your wallet. It registers your badge, and you pay the testnet fee from your account.");
        s = await waitFor((x) => x.stage !== "none", "Waiting for the registry to show your new badge. This can take a minute…");
      }
    }

    if (s.stage === "registered") {
      const f = await api<Finish>(o.fetch, "/api/register/finish", post({ owner: o.account, tokenId: s.tokenId }));
      if ("step" in f) {
        await sign(f, "pin", "Approve step 2 of 2 in your wallet. It pins your badge's card, and you pay the testnet fee from your account.");
        s = await waitFor((x) => x.stage === "ready", "Waiting for the registry to show your badge's card. This can take a minute…");
      } else {
        s = { stage: "ready", tokenId: f.tokenId, badge: f.badge };
      }
    }

    if (s.stage !== "ready") throw new Stop("The registry didn't show a finished badge. Press the button again.");
    o.pending?.set(o.account, null);
    return { s: "ready", badge: s.badge };
  } catch (e) {
    if (e instanceof Stop) return { s: "error", message: e.message };
    return { s: "error", message: e instanceof Error ? e.message : "Something went wrong. Try again." };
  }
}
