import { CopyButton } from "./CopyButton";

export type CodeTab = { id: string; label: string; blocks: { title: string; code: string; copy?: boolean }[] };

/**
 * A dark code panel with a language toggle and a copy button. Server-rendered, no JS for the toggle: each language
 * is a radio button and CSS (:has) shows the panel of the checked one. Every panel is in the HTML. Up to 4 tabs.
 */
export function CodeTabs({ tabs, name = "code-lang" }: { tabs: CodeTab[]; name?: string }) {
  return (
    <div className="ctabs border border-rule">
      <div role="radiogroup" aria-label="Language" className="flex border-b border-rule">
        {tabs.map((t, i) => (
          <label key={t.id} className="ctab t-label flex min-h-12 cursor-pointer items-center px-5">
            <input type="radio" name={name} value={t.id} defaultChecked={i === 0} className="sr-only" />
            {t.label}
          </label>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} className="cpanel" aria-label={t.label} role="group">
          {t.blocks.map((b) => (
            <div key={b.title} className="border-b border-rule last:border-0">
              <div className="flex min-h-12 items-center justify-between gap-3 bg-code-bg px-5 text-code-text">
                <span className="t-label opacity-70">{b.title}</span>
                {b.copy ? <CopyButton text={b.code} /> : null}
              </div>
              <pre className="code">
                <code>{b.code}</code>
              </pre>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
