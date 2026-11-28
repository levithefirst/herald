import { CopyButton } from "./CopyButton";

export const CURL_402 = `curl -si -H "X-Agent-Badge: JyP9YVUwEXJHHMVD1FZNJ" \\
  https://useherald.vercel.app/api/crawl/payer-binding`;

export const CURL_402_DECODE = `curl -s -o /dev/null -D - -H "X-Agent-Badge: JyP9YVUwEXJHHMVD1FZNJ" \\
  https://useherald.vercel.app/api/crawl/payer-binding \\
  | grep -i '^payment-required' | cut -d' ' -f2 | tr -d '\\r' | base64 -d`;

/** Captured from the live door, 28 Nov 2026 (headers trimmed; the PAYMENT-REQUIRED header decoded below). */
const RAW_402 = `HTTP/2 402
content-type: application/json
cache-control: no-store
x-herald-lane: payment_required
x-herald-mode: enforce
payment-required: eyJ4NDAyVmVyc2lvbiI6MiwicmVzb3VyY2UiOnsidXJsIjoiaHR0cHM6Ly91c2VoZXJhbGQudmVy…

{"verdict":"payment_required","checks":[{"step":1,"id":"badge","status":"pass"},
 {"step":2,"id":"registry","status":"pass","evidence":{"contract":"<12802,0>"}}, … ],
 "x402":{ … the same terms as the header … }}`;

const DECODED = `{
  "x402Version": 2,
  "resource": {
    "url": "https://useherald.vercel.app/api/crawl/payer-binding",
    "description": "The Herald Dispatch: \\"A badge is public, so paying is the proof\\" (360 words)"
  },
  "accepts": [{
    "scheme": "exact",
    "network": "ccd:4221332d34e1694168c2a0c0b3fd0f27",
    "amount": "7000000",
    "asset": "CCD",
    "payTo": "4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6",
    "maxTimeoutSeconds": 300,
    "extra": { "feePayer": "3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X" }
  }]
}`;

function Block({ title, code, copy }: { title: string; code: string; copy?: boolean }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-sm border border-divider bg-surface">
      <p className="flex items-center justify-between gap-2 border-b border-divider px-4 py-2.5 font-mono text-xs tracking-[0.12em] text-text-2 uppercase">
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-seal" aria-hidden="true" />
          {title}
        </span>
        {copy ? <CopyButton text={code} /> : null}
      </p>
      <pre className="overflow-x-auto bg-[#1A1416] p-4 font-mono text-[12.5px] leading-6 text-[#F6F1EC]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

/** Copy-paste curl that hits the live door and shows the raw 402, with what it returns. */
export function Curl402() {
  return (
    <div className="grid gap-4" data-testid="curl-402">
      <p className="max-w-2xl text-text-2">
        Paste this into a terminal. It knocks on the live door with the Badged crawler&apos;s badge and no payment, so Herald runs the badge checks and answers with a real x402 <code className="font-mono">402 Payment Required</code>. Nothing is signed or paid.
      </p>
      <Block title="Knock (raw 402)" code={CURL_402} copy />
      <Block title="What comes back (captured 28 Nov 2026, trimmed)" code={RAW_402} />
      <Block title="Decode the PAYMENT-REQUIRED header" code={CURL_402_DECODE} copy />
      <Block title="The payment terms" code={DECODED} />
    </div>
  );
}
