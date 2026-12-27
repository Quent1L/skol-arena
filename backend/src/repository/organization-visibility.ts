import { eq, inArray, isNull, or, type AnyColumn, type SQL } from "drizzle-orm";
import { db } from "../config/database";
import {
  appUsers,
  organizationMembers,
  tournamentEntries,
  tournamentEntryPlayers,
  tournamentParticipants,
  tournaments,
} from "../db/schema";

/** The same rule as a SQL condition on a tournament's organization column. */
export function organizationVisibilityCondition(
  organizationColumn: AnyColumn,
  visibleOrganizationIds: string[] | null,
): SQL | undefined {
  if (visibleOrganizationIds === null) return undefined;
  return visibleOrganizationIds.length > 0
    ? or(isNull(organizationColumn), inArray(organizationColumn, visibleOrganizationIds))
    : isNull(organizationColumn);
}

/**
 * Which rows of app_users a viewer may see: themselves, anyone registered or fielded in
 * a competition open to them, and the members of their organizations.
 */
export function playerVisibilityCondition(
  viewerId: string | null,
  visibleOrganizationIds: string[] | null,
): SQL | undefined {
  if (visibleOrganizationIds === null) return undefined;

  const inVisibleTournament = organizationVisibilityCondition(tournaments.organizationId, visibleOrganizationIds);
  const registered = db
    .select({ id: tournamentParticipants.userId })
    .from(tournamentParticipants)
    .innerJoin(tournaments, eq(tournamentParticipants.tournamentId, tournaments.id))
    .where(inVisibleTournament);
  const fielded = db
    .select({ id: tournamentEntryPlayers.playerId })
    .from(tournamentEntryPlayers)
    .innerJoin(tournamentEntries, eq(tournamentEntryPlayers.entryId, tournamentEntries.id))
    .innerJoin(tournaments, eq(tournamentEntries.tournamentId, tournaments.id))
    .where(inVisibleTournament);
  const coMembers = db
    .select({ id: organizationMembers.userId })
    .from(organizationMembers)
    .where(inArray(organizationMembers.organizationId, visibleOrganizationIds));

  return or(
    viewerId ? eq(appUsers.id, viewerId) : undefined,
    inArray(appUsers.id, registered),
    inArray(appUsers.id, fielded),
    inArray(appUsers.id, coMembers),
  );
}
