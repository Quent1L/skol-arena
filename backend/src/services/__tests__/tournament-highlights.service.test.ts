import { describe, it, expect } from "bun:test";
import { bracketPlaceOf, placeOf, rankedPlaceOf } from "../tournament-highlights.service";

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

describe("bracketPlaceOf", () => {
  type Match = Parameters<typeof bracketPlaceOf>[0][number];
  const match = (over: Partial<Match>): Match => ({
    status: "finalized",
    rank: 2,
    winnerToMatchId: "next",
    bracketType: "winners",
    roundName: "Round",
    roundNameKey: "ROUND",
    translationParams: { round: 1 },
    ...over,
  });

  it("has nothing to say before the draw", () => {
    expect(bracketPlaceOf([])).toBeNull();
  });

  it("keeps a player alive in the losers bracket after a first defeat", () => {
    const path = [
      match({}),
      match({ bracketType: "losers", status: "scheduled", rank: null, roundNameKey: "LOSERS_ROUND" }),
    ];
    expect(bracketPlaceOf(path)?.bracketStage).toMatchObject({
      status: "playing",
      round: { roundNameKey: "LOSERS_ROUND" },
    });
    expect(bracketPlaceOf([path[0]!, { ...path[1]!, status: "finalized", rank: 2 }])?.bracketStage?.status).toBe(
      "eliminated",
    );
  });

  it("stays in the round while its result awaits validation", () => {
    expect(bracketPlaceOf([match({ status: "reported" })])?.bracketStage?.status).toBe("playing");
  });

  it("gives third and fourth place from the bronze match", () => {
    const bronze = (rank: number) => [match({}), match({ bracketType: "bronze", winnerToMatchId: null, rank })];
    expect(bracketPlaceOf(bronze(1))).toMatchObject({ rank: 3, bracketStage: null });
    expect(bracketPlaceOf(bronze(2))).toMatchObject({ rank: 4, bracketStage: null });
  });
});
