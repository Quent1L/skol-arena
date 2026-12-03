import { describe, it, expect } from "bun:test";
import { createChallengeSchema, CHALLENGE_MESSAGE_MAX, defaultStakePredicate } from "../src/types/challenge";
import { updateRankedSeasonFormSchema } from "../src/types/ranked";

const OPP = "11111111-1111-4111-8111-111111111111";
const valid = { opponentIds: [OPP], format: "bo3", stake: 40 };

describe("createChallengeSchema", () => {
  it("takes one or two opponents, a known format and a short message", () => {
    expect(createChallengeSchema.safeParse(valid).success).toBe(true);
    expect(createChallengeSchema.safeParse({ ...valid, opponentIds: [] }).success).toBe(false);
    expect(createChallengeSchema.safeParse({ ...valid, opponentIds: [OPP, OPP, OPP] }).success).toBe(false);
    expect(createChallengeSchema.safeParse({ ...valid, format: "bo7" }).success).toBe(false);
    const message = "x".repeat(CHALLENGE_MESSAGE_MAX + 1);
    expect(createChallengeSchema.safeParse({ ...valid, message }).success).toBe(false);
  });

  it("trims the message before measuring it", () => {
    const message = ` ${"x".repeat(CHALLENGE_MESSAGE_MAX)} `;
    expect(createChallengeSchema.parse({ ...valid, message }).message).toHaveLength(CHALLENGE_MESSAGE_MAX);
  });
});

describe("challenge settings of a season", () => {
  it("needs the default stake among the stakes, when both are sent", () => {
    expect(defaultStakePredicate({ challengeStakes: [20, 40], challengeDefaultStake: 40 })).toBe(true);
    expect(defaultStakePredicate({ challengeStakes: [20, 40], challengeDefaultStake: 60 })).toBe(false);
    // Only one of them sent: the server checks it against what is stored.
    expect(defaultStakePredicate({ challengeDefaultStake: 60 })).toBe(true);
  });

  it("refuses a form whose default stake is not offered", () => {
    const result = updateRankedSeasonFormSchema.safeParse({ challengeStakes: [20], challengeDefaultStake: 40 });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(["challengeDefaultStake"]);
  });
});
