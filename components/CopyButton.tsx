"use client";
import { useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(
          () => {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          },
          () => undefined,
        );
      }}
      className="rounded-sm border border-divider px-2 py-0.5 normal-case tracking-normal text-text hover:bg-surface-2"
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}
