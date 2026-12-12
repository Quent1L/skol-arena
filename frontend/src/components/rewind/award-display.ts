import type { RewindAwardKey } from '@skol-arena/shared/types/index'

/**
 * Visual identity of each season award. Kept in one table so the four themed
 * cards stay consistent and adding an award is a one-line change.
 */
export const AWARD_STYLE: Record<RewindAwardKey, { icon: string; accent: string }> = {
  king: { icon: 'fa fa-crown', accent: '#ffc42e' },
  peakMmr: { icon: 'fa fa-mountain', accent: '#ac8eff' },
  progression: { icon: 'fa fa-arrow-trend-up', accent: '#1fe39a' },
  sniper: { icon: 'fa fa-crosshairs', accent: '#5aa2ff' },
  biggestUpset: { icon: 'fa fa-bolt', accent: '#ff9420' },
  giantKiller: { icon: 'fa fa-hammer', accent: '#ff7b8a' },
  leaderHunter: { icon: 'fa fa-chess-king', accent: '#ff9420' },
  rivalry: { icon: 'fa fa-fire-flame-curved', accent: '#ff7b8a' },
  nemesis: { icon: 'fa fa-skull', accent: '#94a3b8' },
  marathon: { icon: 'fa fa-person-running', accent: '#5aa2ff' },
  topOneKing: { icon: 'fa fa-trophy', accent: '#ffc42e' },
  topThreeKing: { icon: 'fa fa-medal', accent: '#ac8eff' },
  topFiveKing: { icon: 'fa fa-ranking-star', accent: '#5aa2ff' },
  longestStreak: { icon: 'fa fa-fire', accent: '#ffc42e' },
  duo: { icon: 'fa fa-people-group', accent: '#1fe39a' },
  bestPartner: { icon: 'fa fa-handshake', accent: '#1fe39a' },
  fairPlayPrize: { icon: 'fa fa-trophy', accent: '#ac8eff' },
  teamCarrier: { icon: 'fa fa-mask', accent: '#ffc42e' },
  mostInvolved: { icon: 'fa fa-check-to-slot', accent: '#5aa2ff' },
  kindest: { icon: 'fa fa-heart', accent: '#ff7b8a' },
  strictestJudge: { icon: 'fa fa-scale-balanced', accent: '#ff9420' },
  topSupporter: { icon: 'fa fa-eye', accent: '#1fe39a' },
  fairPlayWorst: { icon: 'fa fa-thumbs-down', accent: '#94a3b8' },
}
