import type { RewindAwardKey } from '@skol-arena/shared/types/index'

/**
 * Visual identity of each season award. Kept in one table so the four themed
 * cards stay consistent and adding an award is a one-line change.
 */
export const AWARD_STYLE: Record<RewindAwardKey, { icon: string; accent: string }> = {
  king: { icon: 'fa fa-crown', accent: '#fbbf24' },
  peakMmr: { icon: 'fa fa-mountain', accent: '#a78bfa' },
  progression: { icon: 'fa fa-arrow-trend-up', accent: '#34d399' },
  sniper: { icon: 'fa fa-crosshairs', accent: '#60a5fa' },
  biggestUpset: { icon: 'fa fa-bolt', accent: '#f59e0b' },
  giantKiller: { icon: 'fa fa-hammer', accent: '#fca5a5' },
  leaderHunter: { icon: 'fa fa-chess-king', accent: '#f59e0b' },
  rivalry: { icon: 'fa fa-fire-flame-curved', accent: '#fca5a5' },
  nemesis: { icon: 'fa fa-skull', accent: '#94a3b8' },
  marathon: { icon: 'fa fa-person-running', accent: '#60a5fa' },
  topOneKing: { icon: 'fa fa-trophy', accent: '#fbbf24' },
  topThreeKing: { icon: 'fa fa-medal', accent: '#a78bfa' },
  topFiveKing: { icon: 'fa fa-ranking-star', accent: '#60a5fa' },
  longestStreak: { icon: 'fa fa-fire', accent: '#fbbf24' },
  duo: { icon: 'fa fa-people-group', accent: '#34d399' },
  bestPartner: { icon: 'fa fa-handshake', accent: '#34d399' },
  fairPlayPrize: { icon: 'fa fa-trophy', accent: '#a78bfa' },
  teamCarrier: { icon: 'fa fa-mask', accent: '#fbbf24' },
  mostInvolved: { icon: 'fa fa-check-to-slot', accent: '#60a5fa' },
  kindest: { icon: 'fa fa-heart', accent: '#fca5a5' },
  strictestJudge: { icon: 'fa fa-scale-balanced', accent: '#f59e0b' },
  topSupporter: { icon: 'fa fa-eye', accent: '#34d399' },
  fairPlayWorst: { icon: 'fa fa-thumbs-down', accent: '#94a3b8' },
}
