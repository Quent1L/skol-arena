---
title: 'Self-hosted, open-source tournament software: how to choose'
description: Skol Arena, Bracket and Bracketeer compared on formats, hosting and who enters the scores, including the cases where Skol Arena is the wrong pick.
date: 2026-12-14
tag: Guide
cover:
  - ../../assets/screenshots/tournaments-desktop.png
draft: true
---

You want to run a tournament without handing your players' data to someone else's service.
Several open-source projects let you do that, and they do not solve the same problem. We
make one of them, so read this with that in mind: we also say when to use another.

## Host it yourself, or use a hosted service?

A hosted service such as Challonge has nothing to install: you open an account and create
your event. For a single evening, that is often the sensible choice.

Hosting your own makes sense when you want to keep the data, need accounts limited to your
club or company, or plan to run competitions for years. In return, you look after a server,
its updates and its backups.

## Three open-source options

|                    | Skol Arena            | [Bracket](https://github.com/evroon/bracket) | [Bracketeer](https://github.com/maxgfr/bracketeer) |
| ------------------ | --------------------- | -------------------------------------------- | -------------------------------------------------- |
| Single elimination | Yes                   | Yes                                          | Yes                                                |
| Double elimination | Yes                   | Not mentioned                                | Yes                                                |
| Swiss              | No                    | Yes                                          | Yes                                                |
| Round robin        | No                    | Yes                                          | Yes                                                |
| Ranked ladder      | Yes, with MMR seasons | Not mentioned                                | Yes                                                |
| Who enters scores  | Players or organizers | Organizers                                   | Anyone with the organizer link                     |
| What it needs      | Docker and PostgreSQL | Docker, or a manual install, and PostgreSQL  | A browser                                          |
| License            | AGPL-3.0              | AGPL-3.0                                     | MIT                                                |

The two other columns come from each project's own README and documentation, read in December 2026. "Not mentioned" means we did not find it there, not that it is impossible.

## Which one fits

**Choose Bracket** if you run events with Swiss rounds or round-robin groups, possibly over
several stages, and an organizer enters the results.

**Choose Bracketeer** if you want a bracket right now with no account, no server and no
database.

**Choose Skol Arena** if the same people compete again and again. Players report their own
results and their opponents confirm them. Profiles, head-to-head records and statistics carry
over from one event to the next, and a finished championship can seed the final bracket.

## When Skol Arena is the wrong choice

- You need Swiss rounds or a full round robin. Neither exists in Skol Arena today.
  Championships let players meet freely, within limits you set.
- You run one event and will never see the players again. Accounts and history would only
  slow you down.
- You do not want to look after a server.

## Try it before deciding

The [demo](/docs) starts with two commands and comes with players, competitions and matches
already filled in. You can also read the [full feature list](/features).
