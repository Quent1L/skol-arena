import {
  challengeAvailabilitySchema,
  challengeDetailSchema,
  challengeEligibilityQuerySchema,
  challengeEligibilitySchema,
  challengeListQuerySchema,
  challengeSummarySchema,
  createChallengeSchema,
  paginatedChallengesSchema,
} from "@skol-arena/shared/types/index";
import { z } from "zod";
import { validate } from "../api/validator";
import { describe } from "../api/describe";
import { requireAuth } from "../middleware/auth";
import { challengeService } from "../services/challenge.service";
import { createAppHono } from "../types/hono";

/**
 * Ranked challenges. Mounted at the version root: /tournaments/:id/challenges… for the season's
 * challenges, /challenges/:id… for one of them.
 */
const challenges = createAppHono();

const idParam = validate("param", z.object({ id: z.uuid() }));
const participantParam = validate("param", z.object({ id: z.uuid(), playerId: z.uuid() }));

const TAGS = ["Challenges"];
const DETAIL = { description: "The challenge, its participants, terms and series", schema: challengeDetailSchema };
const WRITE = { tags: TAGS, auth: true, role: true, notFound: true, conflict: true, success: DETAIL };

challenges.get(
  "/tournaments/:id/challenges/summary",
  requireAuth,
  idParam,
  describe({
    tags: TAGS,
    summary: "My challenge state in a season: invitations to answer and what blocks a new challenge",
    auth: true,
    success: { description: "Summary", schema: challengeSummarySchema },
  }),
  async (c) => c.json(await challengeService.getSummary(c.req.param("id")!, c.get("appUserId"))),
);

challenges.get(
  "/tournaments/:id/challenges/availability",
  requireAuth,
  idParam,
  describe({
    tags: TAGS,
    summary: "Participants who cannot be in a new challenge right now, and why",
    auth: true,
    success: { description: "Blocked participants", schema: challengeAvailabilitySchema },
  }),
  async (c) => c.json(await challengeService.getAvailability(c.req.param("id")!, c.get("appUserId"))),
);

challenges.get(
  "/tournaments/:id/challenges/eligibility",
  requireAuth,
  idParam,
  describe({
    tags: TAGS,
    summary: "Check a challenge before sending it, and price it for every format and stake",
    auth: true,
    conflict: true,
    success: { description: "Blockers and terms", schema: challengeEligibilitySchema },
  }),
  validate("query", challengeEligibilityQuerySchema),
  async (c) => {
    const { opponents, partner, challenger } = c.req.valid("query");
    const opponentIds = (opponents ?? "").split(",").filter(Boolean);
    return c.json(
      await challengeService.getEligibility(c.req.param("id")!, c.get("appUserId"), opponentIds, partner, challenger),
    );
  },
);

challenges.get(
  "/tournaments/:id/challenges",
  requireAuth,
  idParam,
  describe({
    tags: TAGS,
    summary: "Challenges of a season, by section of the Challenges view",
    auth: true,
    success: { description: "One page of challenges", schema: paginatedChallengesSchema },
  }),
  validate("query", challengeListQuerySchema),
  async (c) => c.json(await challengeService.list(c.req.param("id")!, c.get("appUserId"), c.req.valid("query"))),
);

challenges.post(
  "/tournaments/:id/challenges",
  requireAuth,
  idParam,
  describe({ ...WRITE, summary: "Send a challenge, or propose one between other players (tournament admin)" }),
  validate("json", createChallengeSchema),
  async (c) => c.json(await challengeService.create(c.req.param("id")!, c.get("appUserId"), c.req.valid("json")), 201),
);

challenges.get(
  "/challenges/:id",
  requireAuth,
  idParam,
  describe({ tags: TAGS, summary: "A challenge", auth: true, notFound: true, success: DETAIL }),
  async (c) => c.json(await challengeService.getDetail(c.req.param("id")!, c.get("appUserId"))),
);

challenges.post(
  "/challenges/:id/accept",
  requireAuth,
  idParam,
  describe({ ...WRITE, summary: "Accept a challenge" }),
  async (c) => c.json(await challengeService.accept(c.req.param("id")!, c.get("appUserId"))),
);

challenges.post(
  "/challenges/:id/decline",
  requireAuth,
  idParam,
  describe({ ...WRITE, summary: "Decline a challenge" }),
  async (c) => c.json(await challengeService.decline(c.req.param("id")!, c.get("appUserId"))),
);

challenges.post(
  "/challenges/:id/withdraw",
  requireAuth,
  idParam,
  describe({ ...WRITE, summary: "Withdraw a challenge I sent, while it is pending" }),
  async (c) => c.json(await challengeService.withdraw(c.req.param("id")!, c.get("appUserId"))),
);

challenges.post(
  "/challenges/:id/participants/:playerId/accept",
  requireAuth,
  participantParam,
  describe({ ...WRITE, summary: "Accept on behalf of a participant (tournament admin)" }),
  async (c) => {
    const { id, playerId } = c.req.param();
    return c.json(await challengeService.acceptOnBehalf(id, c.get("appUserId"), playerId));
  },
);

challenges.post(
  "/challenges/:id/cancel",
  requireAuth,
  idParam,
  describe({ ...WRITE, summary: "Cancel a pending or accepted challenge with no match entered (tournament admin)" }),
  async (c) => c.json(await challengeService.adminCancel(c.req.param("id")!, c.get("appUserId"))),
);

export default challenges;
