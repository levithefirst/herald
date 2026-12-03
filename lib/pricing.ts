import { FEE } from "./fee";

/**
 * Herald's price. One payment buys a pass: 15 minutes, up to 50 requests on that resource family.
 * Default 7 CCD, above the measured sponsored fee (see lib/fee.ts, the one source of truth for it).
 * Guard: a CCD price below HERALD_FEE_FLOOR_MICROCCD x 1.2 refuses to run the paid door.
 * Stablecoin switch: HERALD_PRICE_ASSET=EURR|USDR with HERALD_PRICE_ATOMIC (protocol-level token, decimals read
 * from chain by the client). CCD stays live until a Herald account holds test EURR.
 */
export const MEASURED_SPONSOR_FEE_MICROCCD = String(FEE.microCcd);
export const MEASURED_FEE_TX = FEE.tx;
/** The price guard's floor: the larger of the two measured fees (5.197665 CCD, lib/fee.ts), rounded up to 5.2 CCD. */
const DEFAULT_FEE_FLOOR_MICROCCD = "5200000";
export const PASS_MINUTES = 15;
export const PASS_MAX_USES = 50;

/** HTUSD: Herald Test Dollar, a testnet-only PLT Herald has asked Concordium to issue (metadata in public/plt/htusd.json). */
export type PriceAsset = "CCD" | "EURR" | "USDR" | "HTUSD";

export interface Pricing {
  asset: PriceAsset;
  atomic: string;
  display: string;
  feeFloorMicroCcd: string;
  ok: boolean;
  error?: string;
  pass: { minutes: number; maxUses: number };
  perRequestDisplay: string;
}

function fmt(atomic: bigint, asset: PriceAsset) {
  const whole = Number(atomic) / 1e6;
  return `${Number.isInteger(whole) ? whole : whole.toFixed(2)} ${asset}`;
}

export function pricing(env: Record<string, string | undefined> = process.env): Pricing {
  const asset = (env.HERALD_PRICE_ASSET || "CCD").toUpperCase() as PriceAsset;
  const floor = BigInt(env.HERALD_FEE_FLOOR_MICROCCD || DEFAULT_FEE_FLOOR_MICROCCD);
  const pass = { minutes: PASS_MINUTES, maxUses: PASS_MAX_USES };
  if (!["CCD", "EURR", "USDR", "HTUSD"].includes(asset)) {
    return { asset: "CCD", atomic: "0", display: "n/a", feeFloorMicroCcd: floor.toString(), ok: false, error: `HERALD_PRICE_ASSET must be CCD, EURR, USDR or HTUSD, not ${asset}`, pass, perRequestDisplay: "n/a" };
  }
  const raw = env.HERALD_PRICE_ATOMIC || (asset === "CCD" ? env.HERALD_PRICE_MICROCCD || "7000000" : "");
  if (!/^\d+$/.test(raw)) {
    return { asset, atomic: "0", display: "n/a", feeFloorMicroCcd: floor.toString(), ok: false, error: `Set HERALD_PRICE_ATOMIC for ${asset} (atomic units, 6 decimals)`, pass, perRequestDisplay: "n/a" };
  }
  const atomic = BigInt(raw);
  const base = { asset, atomic: atomic.toString(), display: fmt(atomic, asset), feeFloorMicroCcd: floor.toString(), pass, perRequestDisplay: `${(Number(atomic) / 1e6 / PASS_MAX_USES).toFixed(2)} ${asset}` };
  if (asset === "CCD" && atomic * 10n < floor * 12n) {
    return {
      ...base,
      ok: false,
      error: `Price ${fmt(atomic, "CCD")} is below the sponsored-fee floor (${fmt(floor, "CCD")} x 1.2). Every paid request would lose money. Raise HERALD_PRICE_MICROCCD.`,
    };
  }
  return { ...base, ok: true };
}

/**
 * "Paid 7 CCD · fee Herald sponsored 5.14 CCD · net to publisher 7 CCD, net cost to Herald 5.14 CCD", from the settle
 * result. If the chain can't be read for the fee, it says so instead of guessing.
 */
/** A sponsored fee we can show. Missing, non-numeric or zero means "not readable": a sponsored transfer is never free. */
export function readableFee(microCcd: string | null | undefined): string | null {
  return microCcd && /^\d+$/.test(microCcd) && BigInt(microCcd) > 0n ? microCcd : null;
}

export function spreadLine(p: { priceAtomic: string; asset: string; sponsorFeeMicroCcd: string | null; payee?: string }) {
  const price = `${trim(Number(p.priceAtomic) / 1e6)} ${p.asset}`;
  p = { ...p, sponsorFeeMicroCcd: readableFee(p.sponsorFeeMicroCcd) };
  if (!p.sponsorFeeMicroCcd) return `Paid ${price} · fee Herald sponsored: not readable yet · net to ${p.payee ?? "publisher"} ${price}`;
  const fee = `${(Number(p.sponsorFeeMicroCcd) / 1e6).toFixed(2)} CCD`;
  return `Paid ${price} · fee Herald sponsored ${fee} · net to ${p.payee ?? "publisher"} ${price}, net cost to Herald ${fee}`;
}

function trim(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

/** "Paid 7 CCD; the fee Herald sponsored was 5.08 CCD (measured); this pass covers 50 articles." */
export function paidLine(p: { priceAtomic: string; asset: string; sponsorFeeMicroCcd: string | null; measured: boolean; maxUses: number; unit?: string }) {
  const price = `${Number(p.priceAtomic) / 1e6} ${p.asset}`;
  p = { ...p, sponsorFeeMicroCcd: readableFee(p.sponsorFeeMicroCcd) };
  const fee = p.sponsorFeeMicroCcd ? `${(Number(p.sponsorFeeMicroCcd) / 1e6).toFixed(2)} CCD${p.measured ? " (measured)" : ""}` : "not readable";
  return `Paid ${price}; the fee Herald sponsored was ${fee}; this pass covers ${p.maxUses} ${p.unit ?? "requests"}.`;
}
