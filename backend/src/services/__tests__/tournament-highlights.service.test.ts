import { describe, it, expect } from "bun:test";
import { placeOf } from "../tournament-highlights.service";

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
