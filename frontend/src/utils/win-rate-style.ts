/** Text colour of a win rate: the value decides, never the list it is shown in. */
export function winRateClass(rate: number): string {
  if (rate >= 60) return 'text-match-win'
  if (rate >= 40) return 'text-gold'
  return 'text-match-loss'
}
