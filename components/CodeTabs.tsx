import { CopyButton } from "./CopyButton";
import { tokenizeLine } from "@/lib/highlight";

export type CodeTab = { id: string; label: string; blocks: { title: string; code: string; copy?: boolean }[] };

function Lines({ code }: { code: string }) {
  const lines = code.split("\n");
  return (
    <>
      {lines.map((line, i) => (
        <span key={i} className="ln">
          {tokenizeLine(line).map((tk, j) => (tk.t === "x" ? tk.v : <span key={j} className={`tk-${tk.t}`}>{tk.v}</span>))}
          {i < lines.length - 1 ? "\n" : ""}
        </span>
      ))}
    </>
  );
}

/**
 * A code panel for the page: a language toggle, then one framed block per snippet with its title, a copy button, line
 * numbers and light highlighting. Server-rendered, no JS for the toggle: each language is a radio button and CSS (:has)
 * shows the panel of the checked one. Every panel is in the HTML. Up to 4 tabs. The text of each block is unchanged.
 */
export function CodeTabs({ tabs, name = "code-lang" }: { tabs: CodeTab[]; name?: string }) {
  return (
    <div className="ctabs">
      <div role="radiogroup" aria-label="Language" className="ctab-bar">
        {tabs.map((t, i) => (
          <label key={t.id} className="ctab t-label">
            <input type="radio" name={name} value={t.id} defaultChecked={i === 0} className="sr-only" />
            {t.label}
          </label>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} className="cpanel" aria-label={t.label} role="group">
          {t.blocks.map((b, bi) => (
            <figure key={b.title} className="cblock">
              <figcaption className="cblock-head">
                <span className="cblock-title">
                  <span className="cblock-n tnum" aria-hidden="true">{bi + 1}</span>
                  {b.title}
                </span>
                {b.copy ? <CopyButton text={b.code} /> : null}
              </figcaption>
              <pre className="code" tabIndex={0} aria-label={b.title}>
                <code>
                  <Lines code={b.code} />
                </code>
              </pre>
            </figure>
          ))}
        </div>
      ))}
    </div>
  );
}
