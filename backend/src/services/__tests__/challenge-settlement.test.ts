import { describe, it, expect } from "bun:test";
import { settleChallenge, type PlayerSettlement } from "../challenge-settlement";

const sum = (m: Map<string, PlayerSettlement>) =>
  [...m.values()].reduce((s, p) => s + p.challengeDelta + p.shieldDelta, 0);

describe("settleChallenge", () => {
  it("reproduces the spec's shield example: favourite wins 2-1 but nets -2, shield +7", () => {
    // Matches +8 +8 -24 = -8 for the favourite (A), +8 for the outsider; stake 6/34.
    const result = settleChallenge({
      winnerSide: "A",
      sideA: ["fav"],
      sideB: ["out"],
      stakeA: 6,
      stakeB: 34,
      shieldMinGain: 5,
      seriesDeltas: new Map([
        ["fav", -8],
        ["out", 8],
      ]),
    });
    expect(result.get("fav")).toEqual({ challengeDelta: 6, shieldDelta: 7 });
    expect(result.get("out")).toEqual({ challengeDelta: -6, shieldDelta: -7 });
  });

  it("adds no shield when the winner already nets enough", () => {
    const result = settleChallenge({
      winnerSide: "B",
      sideA: ["a"],
      sideB: ["b"],
      stakeA: 6,
      stakeB: 34,
      shieldMinGain: 5,
      seriesDeltas: new Map([
        ["a", -40],
        ["b", 40],
      ]),
    });
    expect(result.get("b")).toEqual({ challengeDelta: 34, shieldDelta: 0 });
    expect(result.get("a")).toEqual({ challengeDelta: -34, shieldDelta: 0 });
  });

  it("splits an odd 2v2 shield between losers in integers and stays zero-sum", () => {
    const result = settleChallenge({
      winnerSide: "A",
      sideA: ["a1", "a2"],
      sideB: ["b1", "b2"],
      stakeA: 3,
      stakeB: 37,
      shieldMinGain: 5,
      seriesDeltas: new Map([
        ["a1", -4], // net -1 -> shield 6
        ["a2", 0], // net 3 -> shield 2
        ["b1", 2],
        ["b2", 2],
      ]),
    });
    expect(result.get("a1")!.shieldDelta).toBe(6);
    expect(result.get("a2")!.shieldDelta).toBe(2);
    expect(result.get("b1")!.shieldDelta + result.get("b2")!.shieldDelta).toBe(-8);
    expect(sum(result)).toBe(0);
  });

  it("is zero-sum on random inputs", () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 200; i++) {
      const stakeA = Math.floor(rnd() * 50);
      const deltas = new Map([
        ["a1", Math.round(rnd() * 80 - 40)],
        ["a2", Math.round(rnd() * 80 - 40)],
        ["b1", Math.round(rnd() * 80 - 40)],
        ["b2", Math.round(rnd() * 80 - 40)],
      ]);
      const result = settleChallenge({
        winnerSide: rnd() < 0.5 ? "A" : "B",
        sideA: ["a1", "a2"],
        sideB: ["b1", "b2"],
        stakeA,
        stakeB: 50 - stakeA,
        shieldMinGain: Math.floor(rnd() * 10),
        seriesDeltas: deltas,
      });
      expect(sum(result)).toBe(0);
    }
  });
});
