import { describe, it, expect } from "bun:test";
import { challengeFacts } from "../challenge-facts";
import type { ChallengeWithParticipants } from "../../repository/challenge.repository";

const found = (over: Partial<NonNullable<ChallengeWithParticipants["result"]>> = {}) =>
  ({
    challenge: { status: "accepted", format: "bo3", stake: 40 },
    participants: [
      { playerId: "fav", side: "A" },
      { playerId: "out", side: "B" },
    ],
    result: { deciderMatchId: "m3", winnerSide: "B", winProbabilityA: 0.85, shieldTotal: 0, ...over },
  }) as unknown as ChallengeWithParticipants;

describe("challengeFacts", () => {
  it("marks the underdog's win on the decider, with its odds", () => {
    expect(challengeFacts(found(), "m3", "out")).toMatchObject({
      isChallengeMatch: true,
      isChallengeDecider: true,
      challengeWon: true,
      challengeWinProbability: 15,
      challengeFormat: "bo3",
      challengeStake: 40,
    });
    expect(challengeFacts(found(), "m3", "fav")).toMatchObject({ challengeWon: false, challengeWinProbability: 85 });
  });

  it("is a plain challenge match before the decider", () => {
    expect(challengeFacts(found(), "m1", "out")).toMatchObject({ isChallengeDecider: false, challengeWon: false });
  });

  it("flags the shield on the decider only", () => {
    expect(challengeFacts(found({ shieldTotal: 7 }), "m3", "out").shieldApplied).toBe(true);
    expect(challengeFacts(found({ shieldTotal: 7 }), "m1", "out").shieldApplied).toBe(false);
  });

  it("is empty outside a challenge", () => {
    expect(challengeFacts(null, "m1", "out").isChallengeMatch).toBe(false);
  });
});
