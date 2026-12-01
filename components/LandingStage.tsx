"use client";

import { useState } from "react";
import { VerdictStage } from "./VerdictStage";
import type { StageItem } from "@/lib/stageitems";
import { STAGE_VISITORS, type VisitorId } from "@/lib/visitorsui";

/**
 * The landing page's door: the last real run of each demo visitor on testnet, replayed (always labelled REPLAY).
 * It opens on the badged visitor's verdict already in place; tapping a visitor replays that run's check lines.
 * Every item is computed on the server (lib/stageitems.ts); this only switches between them.
 */
export function LandingStage({ items, badgeless }: { items: Partial<Record<VisitorId, StageItem>>; badgeless: string }) {
  const first: VisitorId = items.badged ? "badged" : (STAGE_VISITORS.find((v) => items[v.id])?.id ?? "badged");
  const [sel, setSel] = useState<VisitorId>(first);
  const [runKey, setRunKey] = useState(0);
  const item = items[sel] ?? null;
  const v = STAGE_VISITORS.find((x) => x.id === sel)!;
  return (
    <VerdictStage
      label="REPLAY"
      who={`${v.name}. ${v.blurb}.`.replace(/\.\./g, ".")}
      lines={item?.lines ?? []}
      verdict={item ? item.verdict : sel === "stranger" ? "free" : null}
      animate={runKey > 0}
      runKey={`${sel}-${runKey}`}
      note={
        item ? (
          <>
            {item.reason ? <span className="block">{item.reason}</span> : null}
            <span className="t-label">Last real run on testnet, {item.when}</span>
          </>
        ) : sel === "stranger" ? (
          <span data-testid="badgeless-count">{badgeless}</span>
        ) : (
          <span>No real run of this visitor on the current door yet.</span>
        )
      }
    >
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Choose a visitor to replay">
        {STAGE_VISITORS.map((x) => (
          <button
            key={x.id}
            type="button"
            className="vbtn"
            aria-pressed={sel === x.id}
            onClick={() => {
              setSel(x.id);
              setRunKey((k) => k + 1);
            }}
          >
            {x.name}
          </button>
        ))}
      </div>
    </VerdictStage>
  );
}
