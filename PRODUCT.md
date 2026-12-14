# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two surfaces, two audiences:

- **The app (`frontend/`) is built for players.** Members of a community that keeps
  competing (office ladder, campus league, club night, esports team scrims) who create,
  report, confirm, contest and cancel their own matches, mostly from their phone, often
  right after playing. Once a competition is set up, the organizer has little left to do:
  player comfort is the design priority of the app.
- **Tournament admins** set up championships, brackets and ranked seasons, then step back.
  They keep every override (edit, finalize, delete any match) but are not the daily user.
- **The docs site (`docs/`) targets organizers and self-hosters**: people deciding whether
  to run a competition on Skol Arena, and people installing it on their own
  infrastructure.

Role names used in the product: players, tournament admins (and co-admins), super admins,
self-hosters.

## Product Purpose

A platform for persistent competitive communities. Championships, ranked ladders and
elimination brackets share one player base, while profiles, match history, standings and
statistics survive from one event to the next. Success: the competition keeps moving
without waiting on an organizer, and "who's actually good" stays answerable over months.

## Positioning

Most tournament tools are built around one event whose history resets. Skol Arena is
built for the group that keeps competing, and it is player-driven: the players in a match
run it themselves, with guardrails (per-tournament validation mode, a trust score for
reporters, championship fairness limits) that keep self-reported results credible.

## Operating Context

- Players use the app on phones, between or right after matches; every screen must work
  at phone width.
- Matches are reported asynchronously, players play when available; disputes are settled
  in a discussion on the match itself.
- Real-time updates (WebSocket), notifications, activity feed, ranked MMR feedback after
  every match.
- Login is native or OpenID Connect SSO.
- Ships as a single Docker image (API + web app + migrations); the self-hoster brings a
  PostgreSQL database.

## Capabilities and Constraints

- Three competition modes, runnable side by side: **Championship** (persistent standings,
  configurable scoring, fairness limits), **Bracket** (single/double elimination, losers
  bracket, bronze match, seeding from a championship), **Ranked** (continuous Elo-derived
  MMR ladder, dynamic tiers, seasons that reset or carry over).
- Flex teams and static teams; N-way matches; game rules per tournament; player stats,
  comparison and head-to-head; badges and contextual messages; fair-play and MVP votes;
  challenges in ranked.
- App UI is bilingual (French and English); docs content is authored in English.
- The app is dark-only.
- Open source under AGPL-3.0, self-hostable.

## Brand Commitments

- Name: **Skol Arena**. "Skol" stands for **Skill Or Luck?**; keep that meaning.
- Voice in user-facing notes: plain language, no technical vocabulary, say what the
  person can now do or see.

## Evidence on Hand

- Real app screenshots, generated from a seeded instance (`seed-showcase.ts` pipeline),
  desktop and mobile. Showcase visuals must come from that pipeline, never mockups.
- Showcase copy in `docs/src/content/showcase/`; functional release notes on `/changelog`.
- **No testimonials, customer logos, usage figures or named deployments exist.** Never
  fabricate any.

## Product Principles

1. **Players first in the app.** Every app decision is judged by the player's comfort on
   a phone, not the organizer's convenience.
2. **The competition never waits on one person.** Players act directly; admins override,
   they don't gatekeep.
3. **History persists.** Records, ratings and standings outlive any single event.
4. **Freedom with guardrails.** Self-reporting stays credible through validation, trust
   and fairness limits, not through bottlenecks.
5. **Your data, your infrastructure.** Self-hosting is a first-class path, not an
   afterthought.
