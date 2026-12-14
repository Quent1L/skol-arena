import { challengeService } from "../services/challenge.service";

/** Closes lapsed challenge invitations and announces expired series. Run hourly by the scheduler. */
export async function challengeSweepJob(): Promise<void> {
  await challengeService.sweep();
}
