---
title: Building this on a phone
date: 2026-11-27
summary: What it's like to build and ship a web app when the only screen I have is a phone.
---
Most of Herald was built on a phone. Not because I wanted to make a point, but because that's the screen I had for most of the month.

The setup is simple. I talk to Claude Code running in a cloud session, it works in a fresh container with the repo checked out, and I read the diffs and the test output on my phone. The container has the tools I'd normally have on a laptop: Node, pnpm, git, a headless browser for screenshots. I don't have a terminal I can type into comfortably, so I write what I want in plain sentences and read what comes back.

What changed for me is the size of a step. On a laptop I'd make a change, run it, poke at it, make another change. On a phone that loop is painful, so I learned to ask for bigger, clearer steps: one fix, with its tests, committed and pushed, then I check it. I write the rules down once, in a prompt file in the repo, and every session reads it. That file ended up being the most useful thing I wrote.

Some things don't fit in a container. The cloud box can't reach Concordium's gRPC port, so anything that needs the chain directly runs on Vercel, and a second helper on another box handles the steps that need keys or a real wallet. I keep the secrets out of the repo and out of the chat. The repo only ever names file paths.

The hard part isn't typing. It's seeing. A phone screen is small, so I care a lot that every page works at 390 pixels wide, and the smoke test checks that no page scrolls sideways. If I can't read it on my phone, nobody else on a phone can either.

Would I do it again? Yes, for this kind of project. The writing-it-down habit made the code better. I'd still like a keyboard.
