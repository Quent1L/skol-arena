import { z } from "zod";
import { rankedSeasonRepository } from "../repository/ranked-season.repository";
import { visibleOrganizationIdsFor } from "../services/visibility";
import { ErrorCode, NotFoundError } from "../types/errors";

const DEFAULT_SEASONS = 3;

export const seasonIdsInput = z
  .array(z.uuid())
  .min(1)
  .max(20)
  .optional()
  .describe(`Ranked season ids. Leave out for the ${DEFAULT_SEASONS} latest ones; the answer lists the others.`);

export const disciplineIdInput = z.uuid().optional().describe("Only the seasons of this discipline.");

/** Ranked seasons the user may see in the app, latest first. A draft is nobody's business yet. */
async function listVisibleSeasons(userId: string, disciplineId?: string) {
  const visibleOrganizationIds = await visibleOrganizationIdsFor(userId);
  const seasons = await rankedSeasonRepository.listSeasons({ disciplineId, visibleOrganizationIds });
  return seasons
    .filter((season) => season.status !== "draft")
    .map(({ id, name, status, startDate, endDate, discipline }) => ({
      id,
      name,
      status,
      startDate,
      endDate,
      discipline: discipline && { id: discipline.id, name: discipline.name },
    }));
}

/**
 * The seasons a tool answers about, next to every one it could. An id the user may not
 * see is refused like one that does not exist: the answer must not tell them apart.
 */
export async function pickSeasons(userId: string, input: { seasonIds?: string[]; disciplineId?: string }) {
  const available = await listVisibleSeasons(userId, input.disciplineId);
  const ids = input.seasonIds ?? available.slice(0, DEFAULT_SEASONS).map((season) => season.id);
  const known = new Set(available.map((season) => season.id));
  if (ids.some((id) => !known.has(id))) throw new NotFoundError(ErrorCode.TOURNAMENT_NOT_FOUND);
  return { ids: [...new Set(ids)], available };
}
