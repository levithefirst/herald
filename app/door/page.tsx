import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { DoorClient } from "./DoorClient";
import { agentStatus } from "@/lib/firstpaint";

// The agent's ready / live-model state depends on this deployment's env, so the HTML is rendered per request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "The door", description: "Watch four AI agents knock on Herald's door on Concordium testnet." };

export default function Door() {
  return (
    <div className="dark min-h-dvh bg-bg text-text">
      <SiteHeader dark />
      <main id="main" className="mx-auto max-w-2xl px-4 pt-8 pb-16">
        <h1 className="font-serif text-3xl font-semibold sm:text-4xl">The door</h1>
        <p className="mt-2 text-text-2">
          Four crawlers knock on a real article at The Herald Dispatch (my own dev log, run as a publisher so you can try the door; it&apos;s not a customer). Only the Badged crawler pays. The others show where Herald stops them. Every run is live on Concordium testnet.
        </p>
        <p className="mt-2 text-sm text-text-2">
          It&apos;s a fast lane, not a wall: agents without a badge still get the free tier, badged agents pay to skip it.
        </p>
        <DoorClient initialAgent={agentStatus()} />
      </main>
    </div>
  );
}
