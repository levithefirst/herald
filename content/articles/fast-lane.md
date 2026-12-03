---
title: A fast lane, not a wall
date: 2026-11-26
summary: Why Herald keeps the free tier for everyone and lets accountable agents pay to skip it.
---
The most common objection I got was simple. If I put Herald in front of my API, every agent without a badge gets turned away. Today that's almost every agent. So I'd be blocking my own traffic to make a point.

That's fair. So Herald isn't a wall any more. It's a fast lane.

Visitors without a badge keep whatever free tier the API already has. On my little publisher demo that's three requests an hour per IP address (it counts the visitor's connection, not a badge or an owner), and each one gets a teaser: the title and the first paragraph. After that they get a polite 429 that explains how the fast lane works.

Agents with a badge skip the API-key sign-up entirely. They knock, get asked to pay, pay with their own wallet, and get the full article. One payment buys a pass for a batch of requests, so they're not waiting for a transaction every time.

A badge that fails a check is treated worse than no badge at all. A revoked agent, a swapped card, an owner who never proved a person stands behind it, or a payment from the wrong wallet gets a 403 with the step that failed. If you show me credentials, they'd better be real.

There's also a log-only mode. It never blocks anyone. It runs the free checks on any badge it sees and records what it would have decided. An API owner can install Herald that way, watch for a week, and see what share of their agent traffic carried a valid badge before they turn anything on.

That's the honest pitch. Stop guessing which AI crawlers to block. Let the accountable ones pay you per page, and leave everyone else on your free tier.
