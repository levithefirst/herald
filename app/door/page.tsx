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
    <div className="dark min-h-dvh bg-bg text-text hallpage">
      <SiteHeader current="door" />
      <main id="main" className="wrap pt-8 pb-36 lg:pt-16 lg:pb-28">
        <div className="door-grid">
          <div className="door-head">
            <p className="t-label hero-kicker">
              <span className="kick-dot" aria-hidden="true" />
              Live · Testnet only for now
            </p>
            <h1 className="t-mega mt-6">
              Four visitors knock. <span className="text-seal">One pays.</span>
            </h1>
          </div>
          <div className="door-body">
            <p className="max-w-[52ch] text-lg leading-8 text-text-muted">
              Four visitors knock on a real article at The Herald Dispatch (my own dev log, run as a publisher so you can try the door; it&apos;s not a customer). Only the Badged one pays. The others show where Herald stops them.
            </p>
            <dl className="door-facts">
              <div>
                <dt className="t-label">Free tier</dt>
                <dd>Agents without a badge still get it. It&apos;s a fast lane, not a wall.</dd>
              </div>
              <div>
                <dt className="t-label">The pass</dt>
                <dd>Paying buys a pass, and a pass works like a ticket: bought by the registered wallet, good for 15 minutes or 50 requests, and usable by whoever holds it.</dd>
              </div>
            </dl>
          </div>
          <div className="door-art">
            <div className="doorway">
              <div className="doorway-light" aria-hidden="true" />
              <div className="doorway-stage">
                <DoorClient initialAgent={agentStatus()} />
              </div>
            </div>
          </div>
        </div>
        <div className="mt-20 grid gap-6 lg:mt-28 lg:grid-cols-12 lg:gap-8">
          <div className="station lg:col-span-7">
            <LiveTest />
          </div>
          <div className="station lg:col-span-5">
            <ByoBadge />
          </div>
          <div className="station lg:col-span-12">
            <section aria-labelledby="curl-h">
              <p className="t-label text-text-muted">From a terminal</p>
              <h2 id="curl-h" className="t-h2 mt-3">
                Or knock with curl
              </h2>
              <div className="mt-5">
                <Curl402 />
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
