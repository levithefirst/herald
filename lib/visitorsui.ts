/** The four demo visitors, as the stage names them. Order is the order of the buttons (2 by 2 on phones). */
export type VisitorId = "stranger" | "borrowed" | "revoked" | "badged";

export const STAGE_VISITORS: { id: VisitorId; name: string; blurb: string }[] = [
  { id: "stranger", name: "Stranger", blurb: "No badge at all" },
  { id: "borrowed", name: "Stolen badge", blurb: "Someone else's badge, its own wallet. Never pays." },
  { id: "revoked", name: "Revoked", blurb: "Its owner pulled the badge" },
  { id: "badged", name: "Badged", blurb: "Registered, a real person behind it, the only one that pays" },
];

export const visitorName = (id: string) => STAGE_VISITORS.find((v) => v.id === id)?.name ?? id;
