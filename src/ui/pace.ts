// Where a score is heading if the last two years go on as they are. The best
// and the worst quarter are left out: a gift to a city, or an airline bought,
// happens once and would otherwise be repeated all the way to the deadline.
export function paceTo(points: readonly number[], quarters: number): number {
  const steps = points.slice(1).map((v, i) => v - points[i]!).sort((a, b) => a - b)
  const usual = steps.length > 4 ? steps.slice(1, -1) : steps
  const perQuarter = usual.length ? usual.reduce((n, v) => n + v, 0) / usual.length : 0
  return Math.max(0, Math.round((points[points.length - 1] ?? 0) + perQuarter * quarters))
}
