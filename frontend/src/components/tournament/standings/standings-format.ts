export function formatRatio(ratio: number): string {
  if (!Number.isFinite(ratio)) return '∞'
  return ratio.toFixed(2)
}

export function formatPercent(rate: number): string {
  return `${Math.round(rate * 100)}%`
}

export function formatSigned(value: number): string {
  const rounded = Math.round(value)
  return rounded > 0 ? `+${rounded}` : `${rounded}`
}
