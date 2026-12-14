---
title: How to run an elimination bracket on your own server
description: Set up a single or double elimination tournament bracket on your own server with Docker, from the first start to the final.
date: 2026-12-14
tag: Guide
cover:
  - ../../assets/screenshots/bracket-desktop.png
draft: true
---

This guide takes you from an empty server to a bracket your players can follow on their
phones. You need Docker and a few minutes.

## 1. Look around with the demo

The demo fills a fresh instance with a club, its players and a cup that is waiting for its
final:

```bash
curl -O https://raw.githubusercontent.com/Quent1L/skol-arena/main/docker-compose.demo.yml
docker compose -f docker-compose.demo.yml up
```

Open `http://localhost:3000/login` and sign in with the button on the page. Keep the demo on
your own machine: its passwords are public.

## 2. Start your real instance

Stop the demo, then copy the [Docker Compose file](/docs/deployment#docker-compose), replace
its two `change-me` secrets and start it. The password of the first administrator is printed
in the logs, as explained in [First boot](/docs/deployment#first-boot).

## 3. Create the tournament

Create a tournament, pick the **Bracket** mode and the discipline you play, then open it so
that players can join.

A bracket is balanced with 4, 8, 16 or 32 entrants. With any other number, the top
seeds skip the first round. The app warns you when that is about to happen.

## 4. Generate the bracket

Once everyone is in, select **Generate bracket** and make two choices.

**Single or double elimination.** In single elimination, one loss and you are out. It is
short, and a bronze match can decide third place. In double elimination, losing once sends
you to the losers bracket for a second chance. Plan for roughly twice as many matches.

**How players are seeded.** A random draw suits a one-off event. If your players have just
finished a championship in the same discipline, its standings can set the seeds. Everyone in
the bracket must have played in that championship.

![A single elimination bracket with the quarter-finals and semi-finals played](../../assets/screenshots/bracket-desktop.png)

You can generate the bracket again until a first result is confirmed. After that, it is
locked.

## 5. Let the players play

Players can report their own score, and you choose per tournament
[how a result is confirmed](/docs/matches). Winners move on to the next round by themselves.

## After the final

The results stay on each player's profile. The next bracket starts from the same accounts,
and if you run a championship in between, it can decide who meets whom.
