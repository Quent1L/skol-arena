import { describe, it, expect } from "bun:test";
import { ChallengeLedger, type LedgerChallenge, type LedgerMatch } from "../challenge-ledger";

const T0 = new Date("2026-11-01T10:00:00Z");
const at = (h: number) => new Date(T0.getTime() + h * 3_600_000);

const BO3: LedgerChallenge = {
  id: "c1",
  format: "bo3",
  stake: 40,
  shieldMinGain: 5,
  acceptedAt: at(0),
  deadline: at(24 * 14),
  sideA: ["fav"],
  sideB: ["out"],
};

/** A 1v1 of the series; `aWins` null is a draw. Position order is irrelevant to the ledger. */
const game = (id: string, h: number, aWins: boolean | null, challengeId: string | null = "c1"): LedgerMatch => ({
  id,
  challengeId,
  playedAt: at(h),
  sides: [
    { rank: aWins === false ? 2 : 1, playerIds: ["fav"] },
    { rank: aWins === true ? 2 : 1, playerIds: ["out"] },
  ],
});

const deltas = (fav: number) =>
  new Map([
    ["fav", fav],
    ["out", -fav],
  ]);

function openedLedger(challenge = BO3) {
  const ledger = new ChallengeLedger([challenge]);
  // 1200 vs 1000: the spec's 76% favourite, stake 6 / 34.
  ledger.openUpTo(at(0), (id) => (id === "fav" ? 1200 : 1000));
  return ledger;
}

describe("ChallengeLedger", () => {
  it("prices the challenge at acceptance and settles the spec's 2-1 example on the decider", () => {
    const ledger = openedLedger();
    expect(ledger.onMatch(game("m1", 1, true), deltas(8))).toBeNull();
    expect(ledger.onMatch(game("m2", 2, false), deltas(-24))).toBeNull();
    const settlement = ledger.onMatch(game("m3", 3, true), deltas(8));

    expect(settlement?.get("fav")).toEqual({ challengeDelta: 6, shieldDelta: 7 });
    expect(settlement?.get("out")).toEqual({ challengeDelta: -6, shieldDelta: -7 });
    expect(ledger.results()[0]).toMatchObject({
      winsA: 2,
      winsB: 1,
      winnerSide: "A",
      deciderMatchId: "m3",
      shieldTotal: 7,
    });
  });

  it("ignores linked matches once the series is decided, outside its window, and draws", () => {
    const ledger = openedLedger({ ...BO3, format: "bo1" });
    expect(ledger.onMatch(game("early", -1, true), deltas(8))).toBeNull();
    expect(ledger.onMatch(game("draw", 1, null), deltas(0))).toBeNull();
    expect(ledger.onMatch(game("m1", 2, false), deltas(-24))).not.toBeNull();
    expect(ledger.onMatch(game("m2", 3, true), deltas(8))).toBeNull();
    expect(ledger.results()[0]).toMatchObject({ winsA: 0, winsB: 1, winnerSide: "B", deciderMatchId: "m1" });
  });

  it("does nothing for matches of other challenges or before the challenge is priced", () => {
    const ledger = new ChallengeLedger([BO3]);
    expect(ledger.onMatch(game("m1", 1, true), deltas(8))).toBeNull();
    expect(ledger.onMatch(game("m2", 1, true, null), deltas(8))).toBeNull();
    expect(ledger.results()).toEqual([]);
  });

  it("keeps an undecided series without amounts: an expired challenge settles nothing", () => {
    const ledger = openedLedger();
    ledger.onMatch(game("m1", 1, true), deltas(8));
    expect(ledger.results()[0]).toMatchObject({ winsA: 1, winsB: 0, winnerSide: null, shieldTotal: 0 });
  });
});
