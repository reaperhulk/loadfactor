// What a win is worth. The target alone is bronze; silver and gold are scores
// to come back for, set from the balance report so that silver is a good win
// and gold is a rare one (medals.test.ts keeps them there).
import type { Rivalry } from './rivalry'

export type Medal = 'bronze' | 'silver' | 'gold'
export const MEDALS: readonly Medal[] = ['bronze', 'silver', 'gold']

const MARKS: Record<string, { silver: number; gold: number }> = {
  jet_age: { silver: 3_500_000, gold: 5_000_000 },
  oil_crisis: { silver: 3_200_000, gold: 4_200_000 },
  deregulation: { silver: 29_000_000, gold: 39_000_000 },
  open_skies: { silver: 9_500_000, gold: 11_000_000 },
  lcc_wars: { silver: 8250, gold: 8600 },
  long_way_back: { silver: 113_000, gold: 135_000 },
  rescue: { silver: 150_000, gold: 220_000 },
  atlantic: { silver: 4_200_000, gold: 4_750_000 },
  fuel_crunch: { silver: 180_000, gold: 235_000 },
  hub_defense: { silver: 3_750_000, gold: 4_500_000 },
  supersonic: { silver: 160_000, gold: 210_000 },
  island_time: { silver: 2_100_000, gold: 3_050_000 },
  full_house: { silver: 8110, gold: 8500 },
  queen_of_the_skies: { silver: 21_000, gold: 23_650 },
  over_the_andes: { silver: 250_000, gold: 335_000 },
  savanna_star: { silver: 825_000, gold: 950_000 },
}

export function marksOf(scenario: string, target: number): Record<Medal, number> {
  return { bronze: target, ...(MARKS[scenario] ?? { silver: target * 2, gold: target * 3 }) }
}
// The best medal this score would take home, if the career is won.
export function medalFor(scenario: string, target: number, score: number): Medal | null {
  const marks = marksOf(scenario, target)
  return score >= marks.gold ? 'gold' : score >= marks.silver ? 'silver' : score >= marks.bronze ? 'bronze' : null
}
// Against gentle rivals (rules 13) every win is worth bronze.
export function medalWon(scenario: string, target: number, score: number, rivalry?: Rivalry): Medal {
  return rivalry === 'gentle' ? 'bronze' : medalFor(scenario, target, score) ?? 'bronze'
}
export function nextMark(scenario: string, target: number, score: number): { medal: Medal; at: number } | null {
  const marks = marksOf(scenario, target), medal = MEDALS.find((m) => score < marks[m])
  return medal ? { medal, at: marks[medal] } : null
}
