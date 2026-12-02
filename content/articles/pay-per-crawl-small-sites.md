---
title: What pay-per-crawl means for a small site
date: 2026-11-27
summary: Why charging AI crawlers per page might matter more to a small blog than to a big publisher.
---
Big publishers can sign deals with AI companies. A small site can't. Its pages get read by crawlers anyway, the traffic costs the owner money, and nothing comes back.

Pay-per-crawl is a simple idea: a crawler that wants the full page pays a small amount for it, right there in the request. The web already has a status code for this, 402 Payment Required, and the x402 protocol fills in the details: the site answers with a price and where to pay, the agent pays and tries again, the site checks the payment and serves the page.

The trouble for a small site is trust. If anyone can pay, the site can't tell a careful agent from a scraper with a wallet. That's what Herald adds in front of the payment. The agent shows a badge from Concordium's agent registry, the badge's owner has proved with Concordium ID that a real person, over 18, birthday never shown, stands behind it, and the payment has to come from the wallet the badge names. The site gets paid by agents it can hold to account.

It isn't a wall. Visitors without a badge still get a free tier: a few teasers an hour, then a polite message about the fast lane. A site that isn't sure can start in log-only mode, where nothing is blocked and the owner just sees how much of the traffic carried a valid badge.

Will a few CCD a page pay a small site's bills? Probably not on its own. But it changes the default from "crawled for free" to "crawled on terms the owner set", and that's a start. The price, the free tier and the mode are all the owner's choice.

This blog is my own dev log, run as a publisher so you can try the door. It's not a customer. If you run a small site and want to try it, the door is one config entry.
