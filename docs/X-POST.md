# X post (draft only, levithefirst posts)

## Launch post (under 280 characters)

I built Herald for @ConcordiumNet: a doorman for AI agents. It checks a real person stands behind an agent, then lets it pay 1 CCD to get in. Copy someone's badge and you're stopped at the till.

Made at @encodeclub's Trusted Agents hackathon: [demo link]

<!-- 267 characters, counting the link as 23 (X shortens every link to 23). -->

## Optional thread

1/ Most APIs can't tell one AI agent from another. It's a key or an IP. If it misbehaves, there's nobody to go back to. I wanted a door that asks "who's accountable for you?" before it opens.

2/ On Concordium every account comes from an identity an Identity Provider checked. Herald reads the agent's badge from the Agent Registry, re-hashes its card, and shows which Identity Provider vouched for the owner. Never who the owner is.

3/ A badge is public, so anyone can copy it. That's why Herald makes the agent pay with x402, and only settles if the payment is signed by the wallet the badge's owner registered. A copied badge fails before any money moves.

4/ Four agents, live on testnet: a stranger, a revoked one, one with a borrowed badge, and a real one that pays and gets in. Code, demo and the go-live plan: [repo link] @ConcordiumNet @encodeclub
