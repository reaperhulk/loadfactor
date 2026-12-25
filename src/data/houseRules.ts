// House rules: one promise made on the start screen and kept for a whole
// career. Only commands are refused. Prices, demand, rivals and scoring are
// the ordinary game, so a score under a house rule compares with any other.
export const HOUSE_RULE_IDS = ['cash', 'home', 'dozen', 'far', 'near'] as const
export type HouseRuleId = (typeof HOUSE_RULE_IDS)[number]

export const DOZEN_TAILS = 12
export const FAR_MIN_KM = 2000
export const NEAR_MAX_KM = 2500

export interface HouseRule { name: string; blurb: string; won: string; notIn?: readonly string[] }
export const HOUSE_RULES: Readonly<Record<HouseRuleId, HouseRule>> = {
  cash: { name: 'Cash on the table', blurb: 'No loans and no leases. If you fly it, you own it.', won: 'without borrowing a cent' },
  home: { name: 'All roads lead home', blurb: 'Every route starts or ends at your home airport.', won: 'with every route touching home' },
  dozen: { name: 'A dozen tails', blurb: 'Never more than twelve aircraft, counting the ones on order.', won: 'with a dozen aircraft' },
  far: { name: 'Over the horizon', blurb: 'No route shorter than 2,000 km.', won: 'without one short hop' },
  near: { name: 'Home for supper', blurb: 'No route longer than 2,500 km.', won: 'without crossing an ocean', notIn: ['jet_age', 'long_way_back'] },
}
export const isHouseRule = (v: unknown): v is HouseRuleId => HOUSE_RULE_IDS.some((id) => id === v)

// Short mandates have terms of their own, and a rule that would make an era
// hopeless is not offered there.
export function houseRuleFits(rule: HouseRuleId, scenario: { id: string; short?: boolean }): boolean {
  return !scenario.short && !HOUSE_RULES[rule].notIn?.includes(scenario.id)
}
