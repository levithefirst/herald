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

/** Always the hall (dark). Built for one hand at 412px: the stage up top, visitors under the thumb, the live test docked at the bottom. */
export default function Door() {
  return (
    <div className="dark min-h-dvh bg-bg text-text">
      <SiteHeader current="door" />
      <main id="main" className="wrap max-w-[880px]! pt-8 pb-36 lg:pt-16 lg:pb-24">
        <p className="t-label text-text-muted">Live on testnet</p>
        <h1 className="font-serif-text mt-3 text-[clamp(2.6rem,6vw+1rem,5rem)] leading-[1] tracking-[-0.02em]">Four visitors knock. <span className="text-seal">One pays.</span></h1>
        <p className="mt-3 max-w-[60ch] text-base leading-7 text-text-muted">
          Four visitors knock on a real article at The Herald Dispatch (my own dev log, run as a publisher so you can try the door; it&apos;s not a customer). Only the Badged one pays. The others show where Herald stops them. It&apos;s a fast lane, not a wall: agents without a badge still get the free tier. Paying buys a pass, and a pass works like a ticket: 15 minutes or 50 requests, from the registered wallet.
        </p>
        <div className="mt-8">
          <DoorClient initialAgent={agentStatus()} />
        </div>
        <div className="mt-16 flex flex-col gap-16">
          <LiveTest />
          <ByoBadge />
          <section aria-labelledby="curl-h" className="border-t border-rule pt-10">
            <p className="t-label text-text-muted">From a terminal</p>
            <h2 id="curl-h" className="t-h2 mt-3">
              Or knock with curl
            </h2>
            <div className="mt-5">
              <Curl402 />
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
