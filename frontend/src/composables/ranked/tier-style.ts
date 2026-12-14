import type { ClientRankTier } from '@skol-arena/shared'

export const TIER_ICON = [
  'fa fa-seedling',
  'fa fa-shield',
  'fa fa-star',
  'fa fa-gem',
  'fa fa-crown',
]
export const TIER_TEXT_HEX = ['#94a3b8', '#5aa2ff', '#ffc42e', '#ff9420', '#ac8eff']
export const TIER_TEXT_CLASS = [
  'text-muted',
  'text-mode-championship',
  'text-gold',
  'text-tertiary',
  'text-mode-ranked',
]
export const TIER_BAR_CLASS = [
  'bg-slate-400',
  'bg-mode-championship',
  'bg-gold',
  'bg-tertiary',
  'bg-mode-ranked',
]
export const TIER_ICON_BG_CLASS = [
  'bg-slate-600',
  'bg-mode-championship-container',
  'bg-gold-container',
  'bg-tertiary-container',
  'bg-mode-ranked-container',
]
/** Icon tile of a tier: its container background under its own colour. */
export const TIER_ICON_TILE_CLASS = TIER_ICON_BG_CLASS.map(
  (bg, i) => `${bg} ${i === 0 ? 'text-highlighted' : TIER_TEXT_CLASS[i]}`,
)
/** Card that belongs to a tier: a tint of its container under an outline of its colour. */
export const TIER_CARD_CLASS = [
  'bg-surface-container-low border-outline-variant',
  'bg-mode-championship-container/45 border-mode-championship/40',
  'bg-gold-container/45 border-gold/40',
  'bg-tertiary-container/45 border-tertiary/40',
  'bg-mode-ranked-container/45 border-mode-ranked/40',
]
export const TIER_PROGRESS_BAR_CLASS = TIER_BAR_CLASS
/** Hex twins of TIER_PROGRESS_BAR_CLASS, for bars painted inline. */
export const TIER_BAR_HEX = TIER_TEXT_HEX

/**
 * Everything the styling reads off a tier. Narrower than `ClientRankTier` so a
 * rewind's frozen tier reference — which carries no thresholds — styles itself
 * through the very same table as a live one.
 */
export type StyleableTier = Pick<ClientRankTier, 'level' | 'iconClass'>

export function tierStyleIdx(tier: StyleableTier | null): number {
  if (!tier) return 0
  return Math.min(tier.level - 1, TIER_ICON.length - 1)
}

export function getTierIconClass(tier: StyleableTier | null): string {
  if (tier?.iconClass) return tier.iconClass
  return TIER_ICON[tierStyleIdx(tier)] ?? 'fa fa-circle'
}

export function getTierIconTileClass(tier: StyleableTier | null): string {
  return TIER_ICON_TILE_CLASS[tierStyleIdx(tier)] ?? 'bg-surface-container-highest text-muted'
}

export function getTierTextHex(tier: StyleableTier | null): string {
  return TIER_TEXT_HEX[tierStyleIdx(tier)] ?? '#94a3b8'
}

export function getTierBarHex(tier: StyleableTier | null): string {
  return TIER_BAR_HEX[tierStyleIdx(tier)] ?? '#94a3b8'
}

export function getTierProgressBarClass(tier: StyleableTier | null): string {
  return TIER_PROGRESS_BAR_CLASS[tierStyleIdx(tier)] ?? 'bg-slate-400'
}
