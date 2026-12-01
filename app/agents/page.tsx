import type { Metadata } from "next";
import { linkifyChainValues } from "@/lib/explorer";
import { readFileSync } from "node:fs";
import path from "node:path";
import { marked } from "marked";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = { title: "Register your agent", description: "How to register an AI agent on Concordium so Herald lets it in." };

export default function Agents() {
  // Our own repo file, rendered at build time. Not user input.
  const md = readFileSync(path.join(process.cwd(), "docs", "REGISTER.md"), "utf8");
  const html = linkifyChainValues(marked.parse(md, { async: false }));
  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap max-w-[920px]! pt-12 pb-24 lg:pt-20">
        <article className="prose-herald" dangerouslySetInnerHTML={{ __html: html }} />
      </main>
      <SiteFooter />
    </>
  );
}
