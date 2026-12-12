import type { TournamentMode } from '@skol-arena/shared'

export interface ModeStyle {
  icon: string
  /** Text and icon colour on a neutral surface. */
  text: string
  /** Fill of a progress bar. */
  bar: string
  /** Pill: container background with its own text colour. */
  badge: string
}

/** The one place a tournament mode gets its icon and colour. */
export const MODE_STYLE: Record<TournamentMode, ModeStyle> = {
  championship: {
    icon: 'fa fa-trophy',
    text: 'text-mode-championship',
    bar: 'bg-mode-championship',
    badge: 'bg-mode-championship-container text-on-mode-championship-container',
  },
  bracket: {
    icon: 'fa fa-sitemap',
    text: 'text-mode-bracket',
    bar: 'bg-mode-bracket',
    badge: 'bg-mode-bracket-container text-on-mode-bracket-container',
  },
  ranked: {
    icon: 'fa fa-ranking-star',
    text: 'text-mode-ranked',
    bar: 'bg-mode-ranked',
    badge: 'bg-mode-ranked-container text-on-mode-ranked-container',
  },
}
