"use client";
import { useState } from "react";
import { publisherEntryFromForm } from "@/lib/publisherschema";

const field = "mt-1 block w-full min-w-0 rounded-md border border-border bg-surface px-3 py-2 font-mono text-sm text-text";

/** Browser-only: builds the HERALD_PUBLISHERS entry with the same schema the server checks. Nothing is submitted. */
export function PublishForm() {
  const [f, setF] = useState({ name: "", id: "", origin: "", payTo: "", priceCcd: "7" });
  const [out, setOut] = useState<ReturnType<typeof publisherEntryFromForm> | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <form
      className="mt-4 flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setOut(publisherEntryFromForm({ ...f, mode: "log-only" }));
      }}
    >
      <label className="text-sm">
        Display name
        <input className={field} value={f.name} onChange={set("name")} placeholder="My Blog" />
      </label>
      <label className="text-sm">
        Slug prefix (your door is /api/p/&lt;slug&gt;/…)
        <input className={field} value={f.id} onChange={set("id")} placeholder="my-blog" />
      </label>
      <label className="text-sm">
        Your site&apos;s address
        <input className={field} value={f.origin} onChange={set("origin")} placeholder="https://blog.example.com" />
      </label>
      <label className="text-sm">
        payTo (your Concordium testnet account)
        <input className={field} value={f.payTo} onChange={set("payTo")} placeholder="4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6" />
      </label>
      <label className="text-sm">
        Price per pass, in testnet CCD
        <input className={field} value={f.priceCcd} onChange={set("priceCcd")} inputMode="decimal" />
      </label>
      <button type="submit" className="self-start btn-press rounded-full bg-seal px-5 py-2.5 text-sm font-medium text-on-seal hover:bg-seal-hover">
        Make my entry
      </button>
      {out && !out.ok ? (
        <ul className="list-disc pl-5 text-sm text-no" data-testid="publish-errors">
          {out.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      ) : null}
      {out && out.ok ? (
        <div data-testid="publish-entry">
          <p className="text-sm">Your entry, in log-only mode with 3 free requests an hour. Send it to me; it goes in <code className="font-mono">HERALD_PUBLISHERS</code>.</p>
          <pre className="mt-2 overflow-x-auto rounded-md bg-surface-2 p-3 font-mono text-xs">{out.json}</pre>
        </div>
      ) : null}
    </form>
  );
}
