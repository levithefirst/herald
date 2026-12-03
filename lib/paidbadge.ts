/** A flat two-part SVG badge for the README: "paid admissions on testnet | N". Pure, so it can be tested. */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function paidBadgeSvg(n: number | null): string {
  const label = "paid admissions on testnet";
  const value = n === null ? "unknown" : n.toLocaleString("en");
  // Monospace-ish width estimate: 7px per character plus padding, so the text always fits.
  const lw = label.length * 7 + 20;
  const vw = value.length * 8 + 20;
  const w = lw + vw;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="24" role="img" aria-label="${esc(label)}: ${esc(value)}"><title>${esc(label)}: ${esc(value)}</title><rect width="${lw}" height="24" fill="#1a1416"/><rect x="${lw}" width="${vw}" height="24" fill="#9e1c2b"/><g fill="#f7f3ed" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="12" text-anchor="middle"><text x="${lw / 2}" y="16">${esc(label)}</text><text x="${lw + vw / 2}" y="16" font-weight="700">${esc(value)}</text></g></svg>`;
}
