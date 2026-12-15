import { validate } from "../api/validator";
import { describe } from "../api/describe";
import { z } from "zod";
import { championshipRoundService } from "../services/championship-round.service";
import { tournamentService } from "../services/tournament.service";
import { requireAuth, resolveOptionalViewer } from "../middleware/auth";
import { createAppHono } from "../types/hono";
import { championshipRoundsResponseSchema } from "@skol-arena/shared/types/index";

/** Rounds of a round-robin or Swiss championship. Mounted under /tournaments. */
const championshipRounds = createAppHono();

const TAGS = ["Championship rounds"];
const tournamentIdParam = validate("param", z.object({ id: z.uuid() }));

// GET /tournaments/:id/rounds
championshipRounds.get(
  "/:id/rounds",
  describe({
    tags: TAGS,
    summary: "List a championship's drawn rounds",
    role: true,
    notFound: true,
    success: { description: "Rounds, byes and what can be done next", schema: championshipRoundsResponseSchema },
  }),
  tournamentIdParam,
  async (c) => {
    const tournamentId = c.req.param("id")!;
    await tournamentService.assertCanAccess(tournamentId, await resolveOptionalViewer(c));
    return c.json(await championshipRoundService.list(tournamentId));
  },
);

// POST /tournaments/:id/rounds — the whole schedule (round robin) or the next round (Swiss)
championshipRounds.post(
  "/:id/rounds",
  requireAuth,
  describe({
    tags: TAGS,
    summary: "Draw the next round",
    description: "A round robin draws its whole schedule at once, a Swiss system one round at a time.",
    auth: true,
    role: true,
    notFound: true,
    conflict: true,
    success: { status: 201, description: "The rounds after the draw", schema: championshipRoundsResponseSchema },
  }),
  tournamentIdParam,
  async (c) => {
    const tournamentId = c.req.param("id")!;
    await championshipRoundService.generate(tournamentId, c.get("appUserId")!);
    return c.json(await championshipRoundService.list(tournamentId), 201);
  },
);

// DELETE /tournaments/:id/rounds — only while no result has been entered
championshipRounds.delete(
  "/:id/rounds",
  requireAuth,
  describe({
    tags: TAGS,
    summary: "Reset the drawn rounds",
    auth: true,
    role: true,
    notFound: true,
    conflict: true,
    success: { description: "The rounds after the reset", schema: championshipRoundsResponseSchema },
  }),
  tournamentIdParam,
  async (c) => {
    const tournamentId = c.req.param("id")!;
    await championshipRoundService.reset(tournamentId, c.get("appUserId")!);
    return c.json(await championshipRoundService.list(tournamentId));
  },
);

export default championshipRounds;
