import { describe, it, expect } from "bun:test";
import {
  defaultSwissRounds,
  pairKey,
  roundRobinSchedule,
  swissPairings,
  type DrawnRound,
} from "../championship-pairing";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `e${i + 1}`);

function pairCounts(rounds: DrawnRound[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const r of rounds) for (const [a, b] of r.pairs) counts.set(pairKey(a, b), (counts.get(pairKey(a, b)) ?? 0) + 1);
  return counts;
}

function expectNobodyTwiceInARound(rounds: DrawnRound[]) {
  for (const r of rounds) {
    const seen = [...r.pairs.flat(), ...(r.bye ? [r.bye] : [])];
    expect(new Set(seen).size).toBe(seen.length);
  }
}

describe("roundRobinSchedule", () => {
  it("pairs every couple exactly once with an even count", () => {
    const rounds = roundRobinSchedule(ids(6), false);
    expect(rounds).toHaveLength(5);
    const counts = pairCounts(rounds);
    expect(counts.size).toBe(15);
    expect([...counts.values()].every((c) => c === 1)).toBe(true);
    expect(rounds.every((r) => r.bye === null && r.pairs.length === 3)).toBe(true);
    expectNobodyTwiceInARound(rounds);
  });

  it("gives everyone exactly one bye with an odd count", () => {
    const rounds = roundRobinSchedule(ids(5), false);
    expect(rounds).toHaveLength(5);
    expect(pairCounts(rounds).size).toBe(10);
    expect(new Set(rounds.map((r) => r.bye)).size).toBe(5);
    expectNobodyTwiceInARound(rounds);
  });

  it("plays the return leg with the sides swapped", () => {
    const rounds = roundRobinSchedule(ids(4), true);
    expect(rounds).toHaveLength(6);
    expect([...pairCounts(rounds).values()].every((c) => c === 2)).toBe(true);
    expect(rounds[3].pairs).toEqual(rounds[0].pairs.map(([a, b]) => [b, a]));
  });
});

describe("swissPairings", () => {
  it("pairs neighbours in the ranking", () => {
    const { pairs, bye } = swissPairings(ids(4), new Set(), new Set());
    expect(pairs).toEqual([
      ["e1", "e2"],
      ["e3", "e4"],
    ]);
    expect(bye).toBeNull();
  });

  it("avoids a rematch by backtracking", () => {
    const played = new Set([pairKey("e1", "e2"), pairKey("e3", "e4")]);
    const { pairs } = swissPairings(ids(4), played, new Set());
    expect(pairs.some(([a, b]) => played.has(pairKey(a, b)))).toBe(false);
  });

  it("gives the bye to the lowest-ranked entry without one", () => {
    expect(swissPairings(ids(5), new Set(), new Set()).bye).toBe("e5");
    expect(swissPairings(ids(5), new Set(), new Set(["e5"])).bye).toBe("e4");
  });

  it("falls back to rematches when no clean draw exists", () => {
    const played = new Set([pairKey("e1", "e2")]);
    const { pairs } = swissPairings(["e1", "e2"], played, new Set());
    expect(pairs).toEqual([["e1", "e2"]]);
  });
});

describe("defaultSwissRounds", () => {
  it("is ceil(log2 n)", () => {
    expect(defaultSwissRounds(2)).toBe(1);
    expect(defaultSwissRounds(5)).toBe(3);
    expect(defaultSwissRounds(8)).toBe(3);
    expect(defaultSwissRounds(9)).toBe(4);
  });
});
