# Redesign 3: what changed

UI and copy tone only. No API route, check, payment step, price or fact changed. Rules, tokens, type and motion are in `docs/BRAND.md`; the reasoning is decision 77 in `docs/DECISIONS.md`.

## Measured (local production build, same machine, same data)

First-load JS is every script the page's HTML references, summed (the browser total also counts Next's link prefetch, which depends on which links are on screen).

| Page | Before (raw / gzip) | After (raw / gzip) |
|---|---|---|
| `/` | 582.2 / 179.8 KB | 579.4 / 178.9 KB |
| `/door` | 599.3 / 184.3 KB | 600.9 / 185.0 KB |
| `/receipts` | 565.2 / 173.7 KB | 565.2 / 173.7 KB |
| `/agents` | 565.2 / 173.7 KB | 565.2 / 173.7 KB |

Lighthouse mobile (performance, accessibility, best practices, SEO):

| Page | Before | After |
|---|---|---|
| `/` | 97, 93, 100, 100 | 99, 100, 100, 100 |
| `/door` | 98, 100, 100, 100 | 97 to 99, 100, 100, 100 (performance varies run to run) |
| `/receipts` | 99, 95, 100, 100 | 100, 100, 100, 100 |

No horizontal scroll on any page at 412 or 1440px.

## Copy edits (old, then new)

Landing page:

| Where | Old | New |
|---|---|---|
| Hero kicker | Concordium testnet · Trusted Agents Hackathon | Testnet. Concordium. |
| Hero button | Watch the door → | Watch the door |
| Under the hero | ✓ Badge checked on chain / ✓ A person stands behind it / ✓ Paid 7 CCD, zero gas | Concordium ID proof / Agent Registry / x402 / Sponsored fees (mono labels) |
| Visitor names | Anonymous scraper / Borrowed badge / Revoked crawler / Badged crawler | Stranger / Stolen badge / Revoked / Badged |
| Empty replay | No run on the current door yet | No real run of this visitor on the current door yet. |
| Problem (new section; the second sentence is the README's) | (none) | An AI agent is knocking on your API, and you can't tell if a real person answers for it. Right now an agent is just an API key or an IP address. If it scrapes you, spams you or runs up a bill, there's nobody to go back to. |
| Step numbers | i. ii. iii. | 01 02 03 |
| Step 1 body | ...compares it with the hash pinned on chain. | ...compares it with the hash pinned on chain. Then it checks the owner's Concordium ID proof. |
| Step captions | Agent Registry + Verified by Concordium badge / ... / Finalized on chain, receipts with explorer links | replaced by terminal snippets of the same facts (registry, token 1524, card hash, 402 terms, the live test tx) |
| Never sees kicker | V. What Herald never sees | What Herald never sees |
| Never sees heading (new) | (none) | Someone answers for the agent. Herald never learns who. |
| Never sees list | Their name / Their documents / Their birthday / Their country | Name / Documents / Birthday / Country, each "never sent to Herald" |
| Proof section (new) | (none) | Check it yourself. Links: a live testnet run on CCDExplorer, the Agent Registry contract, Herald's own badge (when set), every decision at the door, the herald-door package, the source (when set) |
| Door tonight (new heading) | (counter line under the old tiles) | The last badged run, step by step. "N agents admitted, M refused, all on Concordium testnet." |
| API heading | Put Herald in front of your API | Put Herald in front of your API. |
| API sub-heading | See the 402 yourself | folded into the paragraph: "Or paste the curl below: it knocks on the live door with a badge and no payment, and Herald answers with a real x402 402. Nothing is signed or paid." |
| Why I built it | I built Herald for @ConcordiumNet, and the idea is pretty simple: what if every AI agent that knocked on your API had to show you that a real, accountable person stands behind it, before it could pay to get in? On Concordium every account comes from an identity an Identity Provider checked, and the owner can prove that in zero knowledge, without showing anything personal. Herald asks for that proof, then makes the agent pay from its own wallet. You learn that someone is accountable. You never learn who. | I built Herald for Concordium. Every account there comes from an identity an Identity Provider checked, and the owner can prove that in zero knowledge. Herald asks for that proof, then makes the agent pay from its own wallet. You learn that someone is accountable. You never learn who. |

Header and footer:

| Where | Old | New |
|---|---|---|
| Nav | Door, Dispatch, Receipts, Register, Publish | Check a badge, Receipts, Agents, then quieter Dispatch and Publish, and the button Watch the door |
| Footer line (new, from the brief) | (none) | Herald checks the person behind the agent, never who they are. |
| Footer note | Built by levithefirst for the Concordium Trusted Agents Hackathon. Testnet only. | Concordium testnet. Built by levithefirst for the Concordium Trusted Agents Hackathon. |
| Footer links | Going live: the plan to mainnet / Source on GitHub · MIT licence | Going live / Source (MIT) |

`/door`:

| Where | Old | New |
|---|---|---|
| Kicker | ● Live on testnet | Live on testnet |
| Intro | Four crawlers knock on a real article at The Herald Dispatch (...). Only the Badged crawler pays. The others show where Herald stops them. Every run is live on Concordium testnet. It's a fast lane, not a wall: agents without a badge still get the free tier, badged agents pay to skip it. | Four visitors knock on a real article at The Herald Dispatch (...). Only the Badged one pays. The others show where Herald stops them. It's a fast lane, not a wall: agents without a badge still get the free tier. |
| Empty stage (new) | Waiting for a knock | Visitor: Nobody yet. Pick a visitor below. / Waiting for a knock |
| Full check list toggle (new) | (always open) | All ten checks |
| Balances | Badged crawler: X testnet CCD | Badged: X testnet CCD |
| Setup note | The Anonymous scraper works now | The Stranger works now |
| Terminal section | Or from a terminal | From a terminal / Or knock with curl |
| Live test, signing line | Signing from the Badged crawler's own pre-funded testnet wallet… | Signing from the Badged visitor's own pre-funded testnet wallet… |
| curl note | ...with the Badged crawler's badge... | ...with the Badged visitor's badge... |
| Step marks | ✓ / ✕ / 1 2 3 4 | yes / no / 01 02 03 04 |

Shared: every check list now ends each step in a mono word (yes, no, skip) instead of a tick or cross icon. `/receipts` and `/agents` kept their text; `/agents` numbers its sections 01, 02, 03 from the markdown headings.
