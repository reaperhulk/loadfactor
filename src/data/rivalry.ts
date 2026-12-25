// How hard the other airlines push (rules 13). On fierce the player's
// own economics are untouched, so scores compare. Gentle helps a little too,
// and its wins stop at bronze. Not with opening cash: bots given half as much
// again bought aircraft faster than routes and went broke in 7 careers of 16.
export type Rivalry = 'gentle' | 'fierce' // absent: as each era was written

export interface RivalryDef {
  name: string
  blurb: string
  rivalCashBp: number // what they, and later entrants, start with
  rivalRevenueBp: number // added to every ticket they sell
  rivalDemandBp: number // extra travellers on routes only they fly
  playerDemandBp: number // extra travellers on the player's routes
}
export const RIVALRY: Readonly<Record<Rivalry, RivalryDef>> = {
  gentle: { name: 'Gentle', blurb: 'Poorer rivals with emptier planes, and 6% more travellers for you. Reach the target and you win, whoever is ahead. A win earns bronze.', rivalCashBp: 6000, rivalRevenueBp: -300, rivalDemandBp: -900, playerDemandBp: 600 },
  fierce: { name: 'Fierce', blurb: 'Richer rivals with fuller planes and better prices. Win one and the medal says so.', rivalCashBp: 15000, rivalRevenueBp: 300, rivalDemandBp: 300, playerDemandBp: 0 },
}
export const isRivalry = (v: unknown): v is Rivalry => v === 'gentle' || v === 'fierce'
