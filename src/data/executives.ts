// The management team (rules 12): people an airline hires to run a part of it.
// Three seats for nine jobs, so who to go without is the decision. Each job
// moves one number by an amount that depends on how good its holder is.

export type ExecRole = 'fuel' | 'engineering' | 'crews' | 'airports' | 'office' | 'fares' | 'sales' | 'launches' | 'relations'
export type ExecSkill = 1 | 2 | 3

export interface ExecRoleDef {
  id: ExecRole
  title: string
  values: readonly [number, number, number] // by skill: basis points, or points of standing for relations
}

export const EXEC_ROLES: readonly ExecRoleDef[] = [
  { id: 'fuel', title: 'Fuel buyer', values: [150, 250, 350] },
  { id: 'engineering', title: 'Chief engineer', values: [2000, 3500, 5000] },
  { id: 'crews', title: 'Crew chief', values: [800, 1300, 1800] },
  { id: 'airports', title: 'Airports manager', values: [2000, 3500, 5000] },
  { id: 'office', title: 'Chief of staff', values: [1000, 1700, 2400] },
  { id: 'fares', title: 'Head of fares', values: [50, 90, 130] },
  { id: 'sales', title: 'Sales director', values: [120, 200, 280] },
  { id: 'launches', title: 'Network planner', values: [1000, 1800, 2600] },
  { id: 'relations', title: 'Head of partnerships', values: [4, 8, 12] },
]
export const SKILL_NAMES = ['Promising', 'Seasoned', 'Renowned'] as const

export const EXEC_SEATS = 3
export const EXEC_CANDIDATES = 4 // on the market each year, never two for one job
// Pay a quarter is agreed on the day: a floor in opening-year $k plus a cut
// of last quarter's ticket sales. It stays put while the airline grows, until
// the next review.
export const EXEC_PAY_FLOOR_K = [25, 50, 90] as const
export const EXEC_PAY_REVENUE_BP = [15, 30, 50] as const
export const EXEC_REVIEW_QUARTERS = 12 // one step better, and pay agreed afresh
export const EXEC_TERM_QUARTERS = 40 // then they retire
export const EXEC_SEVERANCE_QUARTERS = 2

// Rules 17: a rival with cash and no agreement with you may ask one of yours
// to join them. Match it, or release them for a fee and some goodwill. Left
// alone, they go for nothing when the quarter is flown.
export const POACH_FROM_SERVED = 4
export const POACH_CHANCE = 5 // in a hundred, each quarter, for each seasoned or renowned person
export const POACH_REST_QUARTERS = 8 // between one offer and the next
export const POACH_RAISE_BP = 13000
export const POACH_FEE_QUARTERS = 4 // of today's pay
export const POACH_GOODWILL = 8

export const isExecRole = (id: unknown): id is ExecRole => EXEC_ROLES.some((r) => r.id === id)
export const getExecRole = (id: ExecRole): ExecRoleDef => EXEC_ROLES.find((r) => r.id === id)!
