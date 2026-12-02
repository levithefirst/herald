import { idStore } from "@/lib/idstore";
import { parseBadge } from "@/lib/badge";
import { parsePresentation, verifyOnChain } from "@/lib/idproof";
import { grpc } from "@/lib/chain";
import { apiLimit, limited } from "@/lib/ratelimit";
import { withJsonErrors } from "@/lib/jsonerrors";
import { isLegacyPresentation, parseLegacy, verifyLegacyOnChain } from "@/lib/idlegacy";
import { anchorText } from "@/lib/anchor";
import { explorerTx } from "@/lib/explorer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** The stored proof for a badge, re-verified against the chain right now. Public: it reveals nothing but the statement. */
async function handleGET(req: Request, ctx: { params: Promise<{ badge: string }> }) {
  const lim = await apiLimit(req, "id");
  if (!lim.ok) return limited(lim);
  const { badge } = await ctx.params;
  let short: string;
  try {
    short = parseBadge(decodeURIComponent(badge)).short;
  } catch {
    return Response.json({ error: "bad_badge", message: "That isn't a valid badge." }, { status: 400 });
  }
  const a = await idStore().getAttestation(short);
  if (!a) return Response.json({ error: "not_found", message: "Nobody has proved that a real person, over 18, birthday never shown, stands behind this badge yet." }, { status: 404 });
  let reverified: boolean | null = null;
  let reverifyError: string | undefined;
  try {
    const r =
      a.format === "web3id-v0" || isLegacyPresentation(a.presentation)
        ? await verifyLegacyOnChain(parseLegacy(a.presentation).vp, grpc())
        : await verifyOnChain(parsePresentation(a.presentation).vp, grpc());
    reverified = r.ok;
    if (!r.ok) reverifyError = r.error;
  } catch (e) {
    reverifyError = e instanceof Error ? e.message.slice(0, 160) : "unknown";
  }
  return Response.json(
    {
      badge: a.badge,
      statement: a.statement,
      meaning: "A real person, over 18, birthday never shown, stands behind this badge: its owner proved it with a zero-knowledge Concordium ID check. Nothing personal was revealed.",
      verifiedAt: a.verifiedAt,
      expiresAt: a.expiresAt,
      blockHash: a.blockHash,
      format: a.format ?? "vp-v1",
      anchorTx: a.anchorTx,
      anchor: a.anchorTx
        ? { status: "anchored", explorer: explorerTx(a.anchorTx).ccdexplorer, data: anchorText(a.badge, a.presentation) }
        : { status: "pending", data: anchorText(a.badge, a.presentation) },
      reverified,
      ...(reverifyError ? { reverifyError } : {}),
      presentation: a.presentation,
    },
    { headers: { "cache-control": "no-store", "access-control-allow-origin": "*" } },
  );
}

export const GET = withJsonErrors(handleGET, "/api/id/attestation/[badge]");
