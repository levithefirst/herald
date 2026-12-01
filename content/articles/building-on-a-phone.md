---
title: Building this on a phone
date: 2026-11-27
summary: How Herald gets built from a Pixel 7 with cloud tools.
---
Herald is built from a Pixel 7, with the actual work done by cloud tools.

The setup is simple. I talk to Claude Code running in a cloud session. It works in a fresh container with the repo checked out, and that container has the tools a laptop would: Node, pnpm, git, a headless browser for screenshots. I write what I want in plain sentences, and it comes back as a fix with its tests, committed and pushed.

The rules live in one place: a prompt file in the repo that every session reads. That way each step starts from the same instructions instead of a long chat. Work is broken into numbered fixes, each with its own commit, so it's easy to see what changed and to check one thing at a time. Continuous integration runs the type check, the copy lint, the secret scan and the full test suite on every push, and a fix doesn't count until that run is green and the preview deployment has picked it up.

Some things don't fit in that container. It can't reach Concordium's gRPC port, so anything that needs the chain directly runs on Vercel, and a second helper on another box handles the steps that need keys or a real wallet. Secrets stay out of the repo and out of the chat. The repo only ever names file paths.

Because the work is checked on a phone, every page has to work at 390 pixels wide, and the smoke test checks that no page scrolls sideways. If it can't be read on a phone, it isn't done.
