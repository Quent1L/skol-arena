import { describe, it, expect } from "bun:test";
import { challengeTerms, seriesWinProbability, splitStake } from "../src/types/challenge-math";

// An MMR gap of 200 gives the favourite ~76% per match, the spec's worked example.
const FAV = [1200];
const OUT = [1000];

describe("seriesWinProbability", () => {
  it("is p for a Bo1 and 1/2 for an even match whatever the format", () => {
    expect(seriesWinProbability(0.3, "bo1")).toBe(0.3);
    for (const f of ["bo1", "bo3", "bo5"] as const) expect(seriesWinProbability(0.5, f)).toBeCloseTo(0.5, 10);
  });

  it("matches the spec: 76% per match is ~85% over a Bo3 and ~91% over a Bo5", () => {
    expect(seriesWinProbability(0.76, "bo3")).toBeCloseTo(0.855, 3);
    expect(seriesWinProbability(0.76, "bo5")).toBeCloseTo(0.907, 3);
  });

  it("is symmetric: both sides' series odds sum to 1", () => {
    for (const p of [0.1, 0.37, 0.8]) {
      for (const f of ["bo1", "bo3", "bo5"] as const) {
        expect(seriesWinProbability(p, f) + seriesWinProbability(1 - p, f)).toBeCloseTo(1, 10);
      }
    }
  });
});

describe("splitStake", () => {
  it("always sums to the stake", () => {
    for (let i = 0; i <= 100; i++) {
      const { a, b } = splitStake(40, i / 100);
      expect(a + b).toBe(40);
      expect(Number.isInteger(a)).toBe(true);
    }
  });
});

describe("challengeTerms", () => {
  it("splits evenly between equal sides", () => {
    const t = challengeTerms([1000], [1000], "bo3", 40);
    expect([t.stakeA, t.stakeB]).toEqual([20, 20]);
  });

  it("gives the spec's amounts for a 76% favourite with a stake of 40", () => {
    expect(challengeTerms(FAV, OUT, "bo3", 40)).toMatchObject({ stakeA: 6, stakeB: 34 });
    expect(challengeTerms(FAV, OUT, "bo5", 40)).toMatchObject({ stakeA: 4, stakeB: 36 });
  });

  it("prices a 2v2 on side averages", () => {
    const t = challengeTerms([1300, 1100], [1000, 1000], "bo1", 40);
    expect(t.matchProbabilityA).toBeCloseTo(0.76, 2);
  });

  it("is neutral on average: expected gain of either side is zero", () => {
    const t = challengeTerms([1350], [1080], "bo5", 50);
    const expectedA = t.winProbabilityA * t.stakeA - (1 - t.winProbabilityA) * t.stakeB;
    expect(Math.abs(expectedA)).toBeLessThan(0.5);
  });
});
