import { currentCardBytes } from "@/lib/card";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Herald's own Agent Card. Bytes served exactly as hashed: no reformatting, no compression transform. */
export function GET() {
  const card = currentCardBytes("herald");
  if (!card) {
    return Response.json({ error: "not_registered_yet", message: "Herald's card has not been built yet. See docs/REGISTER.md." }, { status: 404 });
  }
  return new Response(new Uint8Array(card.bytes), {
    status: 200,
    headers: {
      "content-type": "application/json",
      "content-length": String(card.bytes.byteLength),
      "cache-control": "public, max-age=60, no-transform",
      "x-card-sha256": card.sha256,
      "x-card-file": card.file,
      "access-control-allow-origin": "*",
    },
  });
}
