// What a win is worth. The target alone is bronze; silver and gold are scores
// to come back for, set from the balance report so that silver is a good win
// and gold is a rare one (medals.test.ts keeps them there).
export type Medal = 'bronze' | 'silver' | 'gold'
export const MEDALS: readonly Medal[] = ['bronze', 'silver', 'gold']

const MARKS: Record<string, { silver: number; gold: number }> = {
  jet_age: { silver: 3_300_000, gold: 3_750_000 },
  oil_crisis: { silver: 3_200_000, gold: 4_200_000 },
  deregulation: { silver: 30_000_000, gold: 38_000_000 },
  open_skies: { silver: 9_500_000, gold: 11_000_000 },
  lcc_wars: { silver: 8250, gold: 8750 },
  rescue: { silver: 150_000, gold: 220_000 },
  atlantic: { silver: 4_200_000, gold: 4_750_000 },
  fuel_crunch: { silver: 180_000, gold: 235_000 },
  hub_defense: { silver: 3_750_000, gold: 4_500_000 },
}

export function marksOf(scenario: string, target: number): Record<Medal, number> {
  return { bronze: target, ...(MARKS[scenario] ?? { silver: target * 2, gold: target * 3 }) }
}
// The best medal this score would take home, if the career is won.
export function medalFor(scenario: string, target: number, score: number): Medal | null {
  const marks = marksOf(scenario, target)
  return score >= marks.gold ? 'gold' : score >= marks.silver ? 'silver' : score >= marks.bronze ? 'bronze' : null
}
export function nextMark(scenario: string, target: number, score: number): { medal: Medal; at: number } | null {
  const marks = marksOf(scenario, target), medal = MEDALS.find((m) => score < marks[m])
  return medal ? { medal, at: marks[medal] } : null
}
