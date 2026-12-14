---
title: 'Skol Arena 2.7: new look, challenges and matches with more than two sides'
description: Every player screen has been redrawn, you can now challenge a rival with points at stake, and a match can oppose up to eight sides. The short tour, with before and after pictures.
date: 2026-12-14
tag: Release
cover:
  - ../../assets/blog/2-7/challenge.png
  - ../../assets/blog/2-7/tournaments-now.png
  - ../../assets/blog/2-7/kart-match.png
version: 2.7.0
---

This is the biggest update since Skol Arena went open source.

## A new look

Calmer surfaces, brighter results, text you can read without squinting. Each kind of event
has its own colour, and on a phone the menu now floats at the bottom, next to the
**+ Match** button.

The home screen does more, too. What is waiting for you comes first: results to check,
challenges to answer. Below, each of your events shows where you stand.

<div class="not-prose mx-auto my-8 grid max-w-xl grid-cols-2 gap-3 text-center text-sm text-slate-400 sm:gap-6 [&_img]:mt-2 [&_img]:rounded-xl [&_img]:border [&_img]:border-outline-variant">
<div>

Before

![The old home screen: a list of large event cards with their dates](../../assets/blog/2-7/tournaments-before.png)

</div>
<div>

Now

![The new home screen: a challenge to accept and a result to check, above the player's events](../../assets/blog/2-7/tournaments-now.png)

</div>
</div>

## Challenge a rival

Someone just above you in the ranking? Challenge them to a best of 1, 3 or 5, alone or in
pairs, with rating points at stake. You see what you could win or lose before sending it,
and beating a stronger opponent pays more.

You can send one challenge a week. Accepting them is free. The organiser turns challenges on
in the season settings.

<div class="not-prose mx-auto my-8 max-w-[300px] [&_img]:rounded-xl [&_img]:border [&_img]:border-outline-variant">

![A best of three challenge between Theo and Ilyas, one win each, with what each of them stands to win or lose](../../assets/blog/2-7/challenge.png)

</div>

[How challenges work →](/docs/challenges)

## More than two sides

Kart races, three-way pétanque, free-for-alls: a match can now oppose up to eight sides,
solo or in teams. Enter the scores or put everyone in finishing order, and the standings and
ratings follow.

It works in championships and ranked seasons. The organiser sets the maximum number of
sides; until then, every match stays a duel.

<div class="not-prose mx-auto my-8 max-w-[300px] [&_img]:rounded-xl [&_img]:border [&_img]:border-outline-variant">

![A kart race between four drivers, ranked from first to fourth with their score and rating change](../../assets/blog/2-7/kart-match.png)

</div>

[Setting up these matches →](/docs/matches#matches-of-three-sides-or-more) ·
[How ratings move →](/docs/mmr#matches-of-three-sides-or-more)

## Fewer taps per match

The winner and the score now live in the same place: tap a side, type its score, save.

<div class="not-prose mx-auto my-8 grid max-w-xl grid-cols-2 gap-3 text-center text-sm text-slate-400 sm:gap-6 [&_img]:mt-2 [&_img]:rounded-xl [&_img]:border [&_img]:border-outline-variant">
<div>

Before

![The old result form: winner at the top, scores in separate fields at the bottom](../../assets/blog/2-7/create-match-before.png)

</div>
<div>

Now

![The new result form: each player's card holds their score](../../assets/blog/2-7/create-match-now.png)

</div>
</div>

On the other side of the table, your opponent no longer scrolls to find the button. Accept
and Dispute stay at the bottom of the screen, and accepting is a slide: no window to confirm,
no accidental tap.

<div class="not-prose mx-auto my-8 grid max-w-xl grid-cols-2 gap-3 text-center text-sm text-slate-400 sm:gap-6 [&_img]:mt-2 [&_img]:rounded-xl [&_img]:border [&_img]:border-outline-variant">
<div>

Before

![The old match page: the question about the result sits at the very bottom, its buttons off screen](../../assets/blog/2-7/match-before.png)

</div>
<div>

Now

![The new match page: Dispute and Slide to accept are pinned to the bottom of the screen](../../assets/blog/2-7/match-now.png)

</div>
</div>

[How results get confirmed →](/docs/matches#player-driven-match-workflow)

## Rankings that move

Standings open on **Live**, which counts results still waiting to be confirmed. **Official**
is one tap away. Every tiebreaker is on the row, so you can see why someone is ahead of you.
And when a result comes in, players slide to their new place in front of you.

<div class="not-prose mx-auto my-8 grid max-w-xl grid-cols-2 gap-3 text-center text-sm text-slate-400 sm:gap-6 [&_img]:mt-2 [&_img]:rounded-xl [&_img]:border [&_img]:border-outline-variant">
<div>

Before

![The old standings, opened on the official ranking](../../assets/blog/2-7/standings-before.png)

</div>
<div>

Now

![The new standings, opened on the live ranking, with the tiebreakers of each player](../../assets/blog/2-7/standings-now.png)

</div>
</div>

## Brackets, one round at a time

A bracket opens on the round being played, and you swipe from one to the next. First names
replace the three-letter codes. On a large screen, one button fits the whole bracket in view.

<div class="not-prose mx-auto my-8 grid max-w-xl grid-cols-2 gap-3 text-center text-sm text-slate-400 sm:gap-6 [&_img]:mt-2 [&_img]:rounded-xl [&_img]:border [&_img]:border-outline-variant">
<div>

Before

![The old bracket: three quarter-finals on screen, players shown as three-letter codes](../../assets/blog/2-7/bracket-before.png)

</div>
<div>

Now

![The new bracket: all four quarter-finals on screen, with first names](../../assets/blog/2-7/bracket-now.png)

</div>
</div>

## For organisers

- **Restore a cancelled match.** Points and rankings are recalculated as if nothing happened.
- **Set up a challenge for other players**, even in a season you do not play in.
  [See how →](/docs/challenges#setting-up-a-challenge-for-other-players)
- **Automatic closing and chaining** chosen while creating a season are now saved.

## Also fixed

- Changing the players of a match when you edit it now works.
- A scheduled match no longer shows 0-0.
- A match always counts with the end-of-match type you picked: the list now shows only the
  types of the competition. A super admin can add a new type to a competition already under
  way by applying the discipline's changes to it.
- A bracket follows the result you just entered, and no longer loads forever.
- The bottom bar no longer hides the end of the page in a phone browser.
- A tournament past its last day says it has ended.
- Signing out clears everything, so the next player starts clean.
- When a super admin applies a discipline's changes, the message now names any competition
  that could not be updated.

## Running your own instance?

[Back up your database](/docs/deployment#back-up-the-database-first), then upgrade as usual.
The [demo data](/docs/deployment#demo-data) now includes challenges and a kart season, if you
want to try both before your players do.

If scrolling stutters on an older phone, **Settings › Appearance** lets you turn off the glass
effect of the bottom bar.
