import { describe, it, expect } from "bun:test";
import { placeOf, rankedPlaceOf } from "../tournament-highlights.service";

const row = (id: string, matchesPlayed: number, losses = 0, inactive?: boolean) => ({
  id,
  matchesPlayed,
  losses,
  inactive,
});

describe("placeOf", () => {
  it("gives the position among the rows, with the record behind it", () => {
    const rows = [row("a", 5), row("me", 4, 1), row("b", 3)];
    expect(placeOf(rows, (r) => r.id === "me")).toEqual({ rank: 2, matchesPlayed: 4, losses: 1 });
  });

  it("gives no rank before a first match, to a player who left, or to a stranger", () => {
    expect(placeOf([row("me", 0)], (r) => r.id === "me").rank).toBeNull();
    expect(placeOf([row("a", 2), row("me", 3, 0, true)], (r) => r.id === "me").rank).toBeNull();
    expect(placeOf([row("a", 2)], (r) => r.id === "me")).toEqual({ rank: null, matchesPlayed: 0, losses: 0 });
  });
});

describe("rankedPlaceOf", () => {
  const mmr = (playerId: string, currentMmr: number, matchesPlayed = 5, inactive?: boolean) => ({
    playerId,
    currentMmr,
    matchesPlayed,
    losses: 1,
    inactive,
  });

  it("shares the place between players on the same MMR, as the leaderboard does", () => {
    const rows = [mmr("a", 1300), mmr("b", 1200), mmr("me", 1200), mmr("c", 1100)];
    expect(rankedPlaceOf(rows, 3, "me")).toEqual({ rank: 2, matchesPlayed: 5, losses: 1, mmr: 1200 });
    expect(rankedPlaceOf(rows, 3, "c").rank).toBe(4);
  });

  it("leaves out players in placement and players who left, ranked or ranking", () => {
    const rows = [mmr("rookie", 1500, 2), mmr("me", 1200), mmr("gone", 1400, 9, true)];
    expect(rankedPlaceOf(rows, 3, "me").rank).toBe(1);
    expect(rankedPlaceOf(rows, 3, "rookie")).toEqual({ rank: null, matchesPlayed: 0, losses: 0, mmr: null });
    expect(rankedPlaceOf(rows, 3, "gone").rank).toBeNull();
  });
});
