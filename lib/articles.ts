/** The Herald Dispatch's articles, compiled in at build time (lib/articles.generated.ts). No runtime file reads. */
import { ARTICLE_SOURCES } from "./articles.generated";

export interface Article {
  slug: string;
  title: string;
  date: string;
  summary: string;
  body: string;
  paragraphs: string[];
  wordCount: number;
}

export function parseArticle(slug: string, raw: string): Article {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`article ${slug} has no front matter`);
  const meta = Object.fromEntries(
    m[1]!.split("\n").map((l) => {
      const i = l.indexOf(":");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
  );
  const body = m[2]!.trim();
  const paragraphs = body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return { slug, title: meta.title ?? slug, date: meta.date ?? "", summary: meta.summary ?? "", body, paragraphs, wordCount: body.split(/\s+/).filter(Boolean).length };
}

let cache: Article[] | undefined;
export function articles(): Article[] {
  cache ??= Object.keys(ARTICLE_SOURCES)
    .sort()
    .map((slug) => parseArticle(slug, ARTICLE_SOURCES[slug]!));
  return cache;
}

export function article(slug: string): Article | null {
  if (!/^[a-z0-9-]{1,64}$/.test(slug)) return null;
  return articles().find((a) => a.slug === slug) ?? null;
}
