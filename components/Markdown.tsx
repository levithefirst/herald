/**
 * A small Markdown renderer for Herald's own docs (headings, paragraphs, lists, tables, inline code, bold, links).
 * Only used on trusted, build-time text from the repo; it never renders HTML from the input.
 */
import type { ReactNode } from "react";
import { explorerFor } from "@/lib/explorer";
import { ExplorerLink } from "./Explorer";

function inline(text: string, key = 0, linkBase: string | null = null): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\[[^\]]+\]\([^)\s]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    const k = `${key}-${i++}`;
    if (t.startsWith("`")) {
      out.push(<code key={k} className="rounded bg-surface-2 px-1 font-mono text-[0.9em]">{t.slice(1, -1)}</code>);
      // A tx hash, account, contract or badge in code gets its explorer link.
      if (explorerFor(t.slice(1, -1))) out.push(" ", <ExplorerLink key={`${k}x`} value={t.slice(1, -1)} />);
    }
    else if (t.startsWith("**")) out.push(<strong key={k}>{inline(t.slice(2, -2), i, linkBase)}</strong>);
    else {
      const [, label, href] = t.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/)!;
      if (/^(https?:\/\/|\/|#)/.test(href!)) out.push(<a key={k} href={href}>{label}</a>);
      // A repo-relative path: a link into the repo when its URL is known, otherwise the path as code.
      else if (/^[\w./-]+$/.test(href!) && !href!.includes("..")) {
        out.push(linkBase ? <a key={k} href={`${linkBase}/${href}`}>{label}</a> : <code key={k} className="rounded bg-surface-2 px-1 font-mono text-[0.9em]">{label}</code>);
      } else out.push(<span key={k}>{label}</span>);
    }
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const cells = (row: string) => row.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

export function Markdown({ source, repoBlobBase }: { source: string; repoBlobBase?: string | null }) {
  const base = repoBlobBase ?? null;
  const inl = (t: string): ReactNode[] => inline(t, 0, base);
  const lines = source.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let k = 0;
  while (i < lines.length) {
    const l = lines[i]!;
    if (!l.trim()) {
      i++;
      continue;
    }
    const h = l.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const level = h[1]!.length;
      const cls = level === 1 ? "font-serif text-3xl font-semibold sm:text-4xl" : level === 2 ? "mt-10 font-serif text-2xl font-semibold" : "mt-6 font-serif text-lg font-semibold";
      const Tag = (`h${level}` as "h1" | "h2" | "h3" | "h4");
      blocks.push(<Tag key={k++} className={cls}>{inl(h[2]!)}</Tag>);
      i++;
      continue;
    }
    if (l.trim().startsWith("|") && lines[i + 1]?.match(/^\s*\|[\s:|-]+\|\s*$/)) {
      const head = cells(l);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i]!.trim().startsWith("|")) rows.push(cells(lines[i++]!));
      blocks.push(
        <div key={k++} className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>{head.map((c, j) => <th key={j} className="border-b border-divider py-1.5 pr-3 text-left font-semibold">{inl(c)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>{r.map((c, j) => <td key={j} className="border-b border-divider py-1.5 pr-3 align-top">{inl(c)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    const li = l.match(/^\s*(-|\d+\.)\s+/);
    if (li) {
      const ordered = li[1] !== "-";
      const items: string[] = [];
      while (i < lines.length && lines[i]!.match(/^\s*(-|\d+\.)\s+/)) items.push(lines[i++]!.replace(/^\s*(-|\d+\.)\s+/, ""));
      const List = ordered ? "ol" : "ul";
      blocks.push(
        <List key={k++} className={`mt-3 flex flex-col gap-1.5 pl-5 ${ordered ? "list-decimal" : "list-disc"}`}>
          {items.map((t, j) => <li key={j}>{inl(t)}</li>)}
        </List>,
      );
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i]!.trim() && !lines[i]!.match(/^(#{1,4}\s|\s*(-|\d+\.)\s|\s*\|)/)) para.push(lines[i++]!);
    blocks.push(<p key={k++} className="mt-3 leading-relaxed">{inl(para.join(" "))}</p>);
  }
  return <>{blocks}</>;
}
