---
layout: ../../layouts/DocsLayout.astro
title: Challenges
description: Ranked challenges — a best of 1, 3 or 5 between two sides with an MMR stake split by the odds, its rules, its lifecycle and how it is settled.
---

A challenge is a series a player sends to a rival — or, with a partner, to a pair — inside a
ranked season: a **best of 1, 3 or 5** with an **MMR stake** on top of the usual rating
changes. Beating a stronger side pays more than beating a weaker one, because the stake is
split according to each side's odds.

Challenges exist only in **ranked** mode, and only in a season where the organiser has
turned them on. Every match of the series still counts for the ladder exactly as any other
match does; the challenge only adds its stake when the series is decided.

## Season settings

All of them are set on the season form, in the Challenges section, and carried over when a
season is rolled over into the next one.

| Setting                   | Default       | Effect                                                                                    |
| ------------------------- | ------------- | ----------------------------------------------------------------------------------------- |
| **Enable challenges**     | Off           | Nothing below applies while it is off.                                                    |
| **Formats**               | Bo1, Bo3, Bo5 | Which series lengths can be offered. At least one.                                        |
| **Stakes**                | 30, 40, 50    | The amounts a challenger picks from. Up to six values, each between 1 and 500.            |
| **Default stake**         | 40            | Preselected in the form. Must be one of the stakes.                                       |
| **Response delay**        | 48 hours      | How long invited players have to answer. From 1 hour to 14 days.                          |
| **Duration**              | 14 days       | How long the series can be played once accepted. From 1 to 90 days.                       |
| **Max in progress**       | 2             | Challenges a player can have under way at the same time. From 1 to 10.                    |
| **Minimum gain (shield)** | 5             | What winning a challenge always earns at least — see [Settlement](#settlement). 0 to 100. |

## Sending a challenge

A challenge is sent from the season's leaderboard or from a player's profile. The form shows,
for every format and stake allowed, what each side would win or lose — priced on the current
ratings — and the challenger can add a message of up to 140 characters.

The two sides must be **even and distinct**: one against one, or two against two with four
different players. Then every player involved must pass these rules, checked when the
challenge is sent and again at each acceptance:

| Rule                              | Blocks when…                                                                |
| --------------------------------- | --------------------------------------------------------------------------- |
| **Participant**                   | the player is not registered in the season.                                 |
| **Placement done**                | the player has played fewer matches than the season's placement matches.    |
| **Max in progress**               | the player is already committed to as many challenges as the season allows. |
| **No duplicate**                  | a pending or active challenge already opposes exactly these two sides.      |
| **One sent a week** (challenger)  | a challenge the challenger sent was already accepted this calendar week.    |
| **One pending sent** (challenger) | the challenger already has a sent challenge waiting for answers.            |

A challenge counts towards a player's maximum as soon as **they** have agreed to it — by
accepting or by sending it — even while it waits for the other players. It stops counting if
it is declined, withdrawn, cancelled or lapses.

The week starts on **Monday at 00:00 in the app's timezone**. Only the player who sends a
challenge uses their weekly one: accepting a challenge, as an opponent or as a partner, is
free. It is consumed when the challenge becomes active, not when it is sent, so a declined
invitation costs nothing. Once it is used, the Challenges tab says when it comes back.

### Setting up a challenge for other players

A tournament admin can also send a challenge **between other players**, with **Set up a
challenge for other players** in the Challenges tab. They pick the two or four players first:
the list says who has already used their weekly challenge or has one waiting for answers. Those
players can take part, but at least one player must still be able to send a challenge. The admin
then names the **challenger** — a step skipped when only one player can be — and the terms.

- **Every** player has to accept, the named challenger included. An admin who plays in the
  challenge has accepted by sending it.
- The rules above apply unchanged. The weekly challenge used is the **named challenger's**,
  once everyone has accepted: never the admin's, the partner's or the opponents'.

## Lifecycle

```
pending ──every player accepts──▶ active ──a side reaches the wins needed──▶ completed
   │                                 │
   │                                 └──── deadline passes undecided ──────▶ expired
   ├─ an invited player declines ─▶ declined
   ├─ the response delay runs out ─▶ lapsed
   └─ the challenger withdraws ────▶ withdrawn

pending or active ──a tournament admin cancels──▶ cancelled
```

- **Every** invited player must accept — both opponents in 2v2, and the challenger's partner
  too. A single refusal closes the challenge for everyone.
- The **last acceptance** makes it active: the series can be played until the deadline
  (acceptance date + duration) and the challenger's weekly challenge is used. The players'
  other invitations stay open, within the maximum in progress.
- A tournament admin can **accept on behalf** of a player who agreed in person. The action
  is logged and the player is notified.
- A tournament admin can **cancel a pending or active challenge** as long as no match of the
  series was entered — typically one sent or accepted by mistake. It does not count as the
  challenger's weekly challenge.
- Invitations wait in the notification bell, where they can be answered directly. The
  Challenges tab of **Matches** lists those to answer first, then the player's own in
  progress, everyone else's, and the finished ones.

## Which matches count

When entering a match between the two sides of an active challenge, the form offers to
count it for the challenge. A match is accepted into a series only when:

- it opposes **exactly** the two sides of the challenge, whoever is listed first;
- it was played **between the acceptance and the deadline**;
- the series is **still undecided**.

When a match recorded from a challenge is dated outside that window, the form says so. The
player can still go on: the match is entered as an ordinary ranked match.
A match already scheduled for the challenge leaves it the same way when its result is dated
outside the window, and does not come back if the date is changed again.

Only finalized matches count. A draw counts for nobody. Once a side has the wins it needs
— 1 in a Bo1, 2 in a Bo3, 3 in a Bo5 — the series is decided and later matches between the
same players are ordinary matches again.

Cancelling a match of the series notifies every participant and recomputes the series; a
tournament admin can restore a cancelled finalized match, which counts again.

## Stake and odds

The terms are **frozen when the challenge is sent**, on the ratings of that moment, and
never move afterwards — whatever happens to the ladder before the series is played.

1. The chance that side A wins **one match** is the Elo expectation on the two sides'
   average MMR, the same one the [MMR calculation](/docs/mmr#the-calculation) uses:
   `p = 1 / (1 + 10^((MMR_B − MMR_A) / 400))`.
2. That becomes the chance of winning the **series**:

   | Format | Series win probability  |
   | ------ | ----------------------- |
   | Bo1    | `p`                     |
   | Bo3    | `p² × (3 − 2p)`         |
   | Bo5    | `p³ × (10 − 15p + 6p²)` |

3. The stake is **split** by that probability: side A wins `round(stake × (1 − P))` if it
   takes the series, side B wins the rest of the stake if it does. What one side wins, the
   other loses: the split is zero-sum by construction.

A longer series favours the stronger side more — luck has less room over three or five
matches — so the favourite wins less and the underdog more as the format grows.

**Example.** Side A at 1100, side B at 1000, a Bo3 with a stake of 40. One match: `p = 0.64`.
The series: `0.64² × (3 − 1.28) ≈ 0.70`. Side A wins `round(40 × 0.30) = 12` by taking the
series and loses 28 by losing it; side B wins 28 or loses 12.

## Settlement

The stake moves on the **deciding match**, on top of that match's own rating change, and is
shown as a separate line in the MMR animation and in the history:

- every player of the winning side **gains** their side's stake;
- every player of the losing side **loses** it.

Then the **shield**: a winner whose series nets less than the season's minimum gain — their
match deltas over the series plus the stake — is topped up to it. The losers pay the sum of
those top-ups, split equally. So winning a challenge never costs rating, even a series won
2–1 by a heavy favourite.

**Example, continued.** Side A wins the Bo3 2–1 with match deltas +7, −23 and +7: −9 over the
series, +3 with the stake of 12. With a minimum gain of 5, A gets a shield of +2, paid by B.

An **expired** challenge — deadline passed, series undecided — moves no stake. Its matches
keep the rating changes they produced as ordinary matches.

## Recalculation

Challenges are settled inside the season's chronological MMR replay: each series is
rebuilt from its linked matches, in order, every time the season is recomputed. A match
finalized, cancelled, corrected or restored while an accepted challenge could be affected
triggers a **full replay** of the season rather than the usual per-player cascade, because
a settlement depends on the whole series. The result is the same as if every match had been
entered in order.

## Things to know

1. **The terms do not follow the ladder.** A challenge sent when the sides were close keeps
   its even split even if one side climbs before playing.
2. **The weekly quota only limits sending.** How many challenges a player can accept is
   limited by the maximum in progress alone.
3. **The MMR floor still applies.** A loser near the floor cannot drop below it, and the
   winners are not refunded the difference — the only case where a challenge is not
   strictly zero-sum.
4. **Turning challenges off** stops new ones from being sent or accepted; challenges already
   accepted are still settled by the replay.
