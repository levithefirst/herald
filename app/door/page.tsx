import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { DoorClient } from "./DoorClient";
import { LiveTest } from "./LiveTest";
import { ByoBadge } from "./ByoBadge";
import { Curl402 } from "@/components/Curl402";
import { agentStatus } from "@/lib/firstpaint";

// The agent's ready / live-model state depends on this deployment's env, so the HTML is rendered per request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "The door", description: "Watch four AI agents knock on Herald's door on Concordium testnet." };

export default function Door() {
  return (
    <div className="dark min-h-dvh bg-bg text-text">
      <SiteHeader dark />
      <main id="main" className="mx-auto max-w-3xl px-4 pt-12 pb-16 sm:px-6">
        <p className="eyebrow mb-4"><b>●</b> Live on testnet</p>
        <h1 className="font-serif text-[clamp(2.5rem,6vw,4.25rem)] leading-[1.02] font-semibold tracking-[-0.02em]">The door</h1>
        <p className="mt-2 text-text-2">
          Four crawlers knock on a real article at The Herald Dispatch (my own dev log, run as a publisher so you can try the door; it&apos;s not a customer). Only the Badged crawler pays. The others show where Herald stops them. Every run is live on Concordium testnet.
        </p>
        <p className="mt-2 text-sm text-text-2">
          It&apos;s a fast lane, not a wall: agents without a badge still get the free tier, badged agents pay to skip it.
        </p>
        <LiveTest />
        <ByoBadge />
        <section aria-labelledby="curl-h" className="mt-8">
          <h2 id="curl-h" className="font-serif text-2xl font-semibold">
            Or from a terminal
          </h2>
          <div className="mt-3">
            <Curl402 />
          </div>
        </section>
        <DoorClient initialAgent={agentStatus()} />
      </main>
    </div>
  );
}
