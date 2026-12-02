/**
 * A tiny, dependency-free highlighter for the code panels (curl, JSON, TypeScript). Server-side, one line at a time,
 * so the HTML stays plain text with a few spans. It only colours: the text of every line is returned unchanged.
 */
export type Tok = { t: "c" | "s" | "k" | "n" | "f" | "p" | "x"; v: string };

const RE = new RegExp(
  [
    String.raw`(?<c>(?:^|(?<=\s))\/\/.*$|^\s*#.*$)`,
    String.raw`(?<s>"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\`(?:[^\`\\]|\\.)*\`)`,
    String.raw`(?<k>\b(?:const|import|from|return|if|await|new|next|async|function|export)\b)`,
    String.raw`(?<f>(?<=\s)--?[A-Za-z][\w-]*|^curl\b)`,
    String.raw`(?<n>\b\d[\d_.]*\b)`,
    String.raw`(?<p>\||=>|→)`,
  ].join("|"),
  "g",
);

export function tokenizeLine(line: string): Tok[] {
  const out: Tok[] = [];
  let at = 0;
  for (const m of line.matchAll(RE)) {
    const i = m.index ?? 0;
    if (i > at) out.push({ t: "x", v: line.slice(at, i) });
    const g = m.groups ?? {};
    const kind = (["c", "s", "k", "f", "n", "p"] as const).find((k) => g[k] !== undefined) ?? "x";
    const v = m[0];
    // A string that is followed by a colon is a JSON key.
    if (kind === "s" && /^\s*:/.test(line.slice(i + v.length))) out.push({ t: "f", v });
    else out.push({ t: kind, v });
    at = i + v.length;
  }
  if (at < line.length) out.push({ t: "x", v: line.slice(at) });
  return out;
}
