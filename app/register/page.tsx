import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { RegisterClient } from "./RegisterClient";

export const metadata: Metadata = {
  title: "Register a badge for your agent",
  description: "Connect the Concordium Browser Wallet, register a badge owned by your own account, then prove that a real person, over 18, birthday never shown, stands behind it.",
};

const STEPS = [
  { t: "Connect", d: "Connect the Concordium Browser Wallet and choose the testnet account that will own the badge. It needs a little testnet CCD for the fees." },
  { t: "Register", d: "Approve step 1 of 2. It registers your agent in the CIS-8004 Agent Registry, with a card Herald hosts for you." },
  { t: "Pin the card", d: "Approve step 2 of 2. It pins the card that names your badge, so the registry can check it." },
  { t: "Prove it", d: "I take you to the prove page for your badge. Your own Concordium ID proof is what makes it pass." },
];

export default function Register() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap pt-12 pb-24 lg:pt-20">
        <p className="t-label text-text-muted">Concordium testnet</p>
        <h1 className="t-display mt-4 max-w-[14ch]">Register a badge for your agent.</h1>
        <p className="t-body mt-6 text-text-muted">
          Your wallet&apos;s account becomes the owner of the badge. You sign two transactions and pay their testnet fees yourself. In the first real run the two fees were 22.80 and 17.94 testnet CCD, so the account needs about 40. Herald never holds your keys and pays nothing for you here. Testnet only for now.
        </p>
        <RegisterClient />
        <ol className="mt-16 border-t border-text">
          {STEPS.map((s, i) => (
            <li key={s.t} className="grid gap-3 border-b border-rule py-8 lg:grid-cols-12 lg:gap-10">
              <p className="t-label text-text-muted tnum lg:col-span-1">{String(i + 1).padStart(2, "0")}</p>
              <h2 className="t-h3 lg:col-span-4">{s.t}</h2>
              <p className="t-body text-text-muted lg:col-span-7">{s.d}</p>
            </li>
          ))}
        </ol>
      </main>
      <SiteFooter />
    </>
  );
}
