/**
 * The HERALD_PUBLISHERS entry schema, client-safe so /publish validates with exactly the check the server uses.
 */
import { z } from "zod";

export const PublisherEntry = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{1,39}$/),
  name: z.string().min(1).max(80),
  origin: z.string().min(1).max(300),
  payTo: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{50}$/),
  price: z.union([z.string().regex(/^\d{1,15}$/), z.number().int().nonnegative()]).transform(String),
  mode: z.enum(["enforce", "log-only"]).default("log-only"),
  freeTier: z.number().int().nonnegative().max(10_000).default(3),
  asset: z.string().regex(/^[A-Za-z0-9.-]{1,32}$/).default("CCD"),
});


export type PublisherEntryInput = z.input<typeof PublisherEntry>;

/** An origin must be internal:<name> or https (http only for localhost, for tests and a local dev box). */
export function validOrigin(o: string): boolean {
  if (/^internal:[a-z0-9-]+$/.test(o)) return true;
  try {
    const u = new URL(o);
    if (u.search || u.hash || u.username || u.password) return false;
    return u.protocol === "https:" || (u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname));
  } catch {
    return false;
  }
}


/** Builds one entry from the /publish form. Returns the JSON to send back, or the problems to fix. Nothing is submitted. */
export function publisherEntryFromForm(f: { name: string; id: string; origin: string; payTo: string; priceCcd: string; mode?: "log-only" | "enforce"; freeTier?: string }):
  | { ok: true; entry: z.output<typeof PublisherEntry>; json: string }
  | { ok: false; errors: string[] } {
  const ccd = Number(f.priceCcd);
  const candidate = {
    id: f.id.trim().toLowerCase(),
    name: f.name.trim(),
    origin: f.origin.trim().replace(/\/$/, ""),
    payTo: f.payTo.trim(),
    price: Number.isFinite(ccd) && ccd >= 0 ? String(Math.round(ccd * 1e6)) : "x",
    mode: f.mode ?? "log-only",
    freeTier: f.freeTier === undefined || f.freeTier === "" ? 3 : Number(f.freeTier),
  };
  const r = PublisherEntry.safeParse(candidate);
  const errors: string[] = [];
  if (!r.success) {
    for (const i of r.error.issues) {
      const k = String(i.path[0]);
      errors.push(
        k === "id" ? "Slug prefix: 2 to 40 lowercase letters, digits or dashes." : k === "payTo" ? "payTo: a Concordium account address (50 characters)." : k === "price" ? "Price: a number of CCD, like 7 or 0.5." : k === "name" ? "Display name: 1 to 80 characters." : k === "freeTier" ? "Free tier: a whole number of requests an hour." : `${k}: ${i.message}`,
      );
    }
  }
  if (!validOrigin(candidate.origin)) errors.push("Origin: your site's https URL, like https://blog.example.com.");
  if (errors.length || !r.success) return { ok: false, errors: [...new Set(errors)] };
  return { ok: true, entry: r.data, json: JSON.stringify([r.data], null, 2) };
}
