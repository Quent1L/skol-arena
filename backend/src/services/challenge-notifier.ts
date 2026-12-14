import type { CreateNotification } from "@skol-arena/shared";
import { notificationService } from "./notification.service";
import { webSocketService } from "./websocket.service";
import { tournamentRepository } from "../repository/tournament.repository";
import { userRepository } from "../repository/user.repository";
import type { ChallengeRow, ParticipantRow } from "../repository/challenge.repository";
import { logger } from "../utils/logger";

export type ChallengeEvent =
  | "RECEIVED"
  | "PROPOSED"
  | "ACCEPTED_BY_ADMIN"
  | "ACCEPTED"
  | "DECLINED"
  | "LAPSED"
  | "WITHDRAWN"
  | "ADMIN_CANCELLED"
  | "COMPLETED"
  | "EXPIRED"
  | "MATCH_CANCELLED"
  | "MATCH_RESTORED";

export const challengeUrl = (c: Pick<ChallengeRow, "id" | "tournamentId">) =>
  `/tournaments/${c.tournamentId}/challenges/${c.id}`;

/**
 * Challenge notifications (spec §9.6). Only the invitation asks for something; every other
 * event is an update. Delivery never fails the action that triggered it.
 */
export const challengeNotifier = {
  async notify(
    challenge: ChallengeRow,
    recipients: string[],
    event: ChallengeEvent,
    extra: { actorId?: string } = {},
  ): Promise<void> {
    if (recipients.length === 0) return;
    try {
      const params = await this.params(challenge, extra.actorId);
      for (const userId of new Set(recipients)) {
        await notificationService.send(this.build(challenge, userId, event, params));
      }
    } catch (err) {
      logger.error({ err, challengeId: challenge.id, event }, "[Challenge] notification failed");
    }
  },

  build(challenge: ChallengeRow, userId: string, event: ChallengeEvent, params: Record<string, unknown>) {
    const invitation = event === "RECEIVED" || event === "PROPOSED";
    const row: CreateNotification = {
      userId,
      type: invitation ? "CHALLENGE_RECEIVED" : "CHALLENGE_UPDATED",
      titleKey: `notifications.CHALLENGE_${event}_TITLE`,
      messageKey: `notifications.CHALLENGE_${event}_MESSAGE`,
      translationParams: params,
      actionUrl: challengeUrl(challenge),
      requiresAction: invitation,
      challengeId: challenge.id,
    };
    return row;
  },

  async params(challenge: ChallengeRow, actorId?: string): Promise<Record<string, unknown>> {
    const [tournament, challenger, actor] = await Promise.all([
      tournamentRepository.getByIdSimple(challenge.tournamentId),
      userRepository.getById(challenge.challengerId),
      actorId ? userRepository.getById(actorId) : Promise.resolve(null),
    ]);
    return {
      tournamentName: tournament?.name ?? "",
      challengerName: challenger?.displayName ?? null,
      actorName: actor?.displayName ?? null,
      format: challenge.format.replace("bo", "Bo"),
      stake: challenge.stake,
    };
  },

  /** Lets every open Challenges view of the tournament refetch. */
  broadcast(tournamentId: string): void {
    webSocketService.broadcastToTournament(tournamentId, { event: "challenges_updated", data: { tournamentId } });
  },

  others(participants: ParticipantRow[], exceptId: string): string[] {
    return participants.map((p) => p.playerId).filter((id) => id !== exceptId);
  },
};
