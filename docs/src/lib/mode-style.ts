export type Mode = 'championship' | 'bracket' | 'ranked'

/** Icon and colour of a competition mode, the same pair as the app's utils/mode-style.ts. */
export const MODE_STYLE: Record<Mode, { icon: string; text: string }> = {
  championship: { icon: 'trophy', text: 'text-mode-championship' },
  bracket: { icon: 'bracket', text: 'text-mode-bracket' },
  ranked: { icon: 'ranking', text: 'text-mode-ranked' },
}
