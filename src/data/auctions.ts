// Auctions (rules 18): every year and a half one thing everybody wants goes
// under the hammer. One sealed bid each, the highest pays what it wrote.
export type LotEffect = 'income' | 'home' | 'everywhere' | 'fuel' | 'fares'
export type LotId = 'mail' | 'fair' | 'film' | 'tanks' | 'chef'
export interface LotDef {
  id: LotId
  name: string
  blurb: string
  effect: LotEffect
  bp: number // of the matching figure, every quarter; `income` is of the field's average ticket sales
  quarters: number
  likes: 'balanced' | 'price_war' | 'premium' | 'fortress' // the kind of rival that wants it most
}

export const AUCTION_FROM_TURN = 6
export const AUCTION_EVERY = 6
export const AUCTION_MIN_QUARTERS = 3 // nobody bids on something with no time left to run
export const AUCTION_RESERVE_BP = 2500 // of what the field thinks it is worth
// A traveller who would not have flown is worth this much of the ticket: some
// find the flight full, and the rest still have to be flown.
export const LOT_DEMAND_WORTH_BP = 3500
// Rivals write down this much of what it is worth to them, more for a favourite.
export const RIVAL_BID_LEAST_BP = 5000
export const RIVAL_BID_SPREAD_BP = 3500
export const RIVAL_BID_FAVOURITE_BP = 1500
export const RIVAL_BID_CASH_BP = 3000 // and never more than this share of the treasury

export const LOTS: readonly LotDef[] = [
  { id: 'mail', name: 'The mail contract', blurb: 'The post office picks one airline to carry the airmail, and pays it a fixed sum every quarter.', effect: 'income', bp: 350, quarters: 8, likes: 'balanced' },
  { id: 'fair', name: 'The World Air Fair', blurb: 'One city hosts the fair and the whole world pays to be there. The winner’s home gets it.', effect: 'home', bp: 400, quarters: 6, likes: 'fortress' },
  { id: 'film', name: 'A major motion picture', blurb: 'The hero runs through an airport to stop somebody leaving. Whose tail is behind them is for sale.', effect: 'everywhere', bp: 600, quarters: 4, likes: 'balanced' },
  { id: 'tanks', name: 'The harbour tank farm', blurb: 'An oil company is moving out. Whoever holds the lease buys fuel by the shipload.', effect: 'fuel', bp: 900, quarters: 8, likes: 'price_war' },
  { id: 'chef', name: 'The three-star chef', blurb: 'She will cook for one airline only, and people will pay to sit where she is served.', effect: 'fares', bp: 150, quarters: 8, likes: 'premium' },
]
export const getLot = (id: LotId): LotDef => LOTS.find((l) => l.id === id)!
// The same name in the middle of a sentence: “won the mail contract”.
export const lotInText = (id: LotId): string => getLot(id).name.replace(/^(The|A) /, (w) => w.toLowerCase())
