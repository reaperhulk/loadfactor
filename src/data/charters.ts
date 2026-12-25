// Charter jobs (rules 14): somebody wants a whole aircraft for a quarter or
// three. The customer buys the fuel, so the fee is money for time.
import type { Region } from './cities'

export interface CharterKind {
  id: string
  title: string
  brief: string // {from} and {to} are filled in
  quarters: 1 | 2 | 3
  sizeBp: number // of the reference aircraft the job was written around
  payBp: number // of a full schedule at the standard fare
  cabin?: 1 | 3 // the fit they insist on
  maxAge?: number // quarters
  region?: Region // where it goes, when the job says so
  fromYear?: number
}

export const CHARTER_KINDS: readonly CharterKind[] = [
  { id: 'fans', title: 'Away supporters', brief: 'The final is in {to}, and half of {from} intends to be there.', quarters: 1, sizeBp: 9500, payBp: 4100 },
  { id: 'orchestra', title: 'An orchestra on tour', brief: 'The {from} Philharmonic plays {to} and the towns around it. The harp gets a seat.', quarters: 1, sizeBp: 7000, payBp: 4600, cabin: 3 },
  { id: 'film', title: 'A film crew on location', brief: 'They are shooting in {to}, and the star does not take the train.', quarters: 2, sizeBp: 5000, payBp: 4300 },
  { id: 'rig', title: 'Crews for the oil fields', brief: 'Two weeks on, two weeks off, {from} to {to}, whatever the weather.', quarters: 3, sizeBp: 6000, payBp: 3700, region: 'me' },
  { id: 'holiday', title: 'A tour operator', brief: 'Fourteen nights in {to}, everything included. The seats do not need to be wide.', quarters: 2, sizeBp: 10000, payBp: 4200, cabin: 1, fromYear: 1962 },
  { id: 'state', title: 'A state visit', brief: 'The President goes to {to} with the press behind. Nothing old, nothing noisy.', quarters: 1, sizeBp: 7500, payBp: 6000, cabin: 3, maxAge: 20 },
  { id: 'relief', title: 'Relief flights', brief: '{to} needs tents, doctors and blankets, and needs them this quarter.', quarters: 1, sizeBp: 8000, payBp: 3400 },
  { id: 'emigrants', title: 'A one-way crowd', brief: 'Families leaving {from} for a new start in {to}. They bring everything they own.', quarters: 2, sizeBp: 9000, payBp: 3700, region: 'oc' },
  { id: 'scientists', title: 'An expedition', brief: 'A party of scientists and one very large telescope, bound for {to}.', quarters: 1, sizeBp: 4500, payBp: 5000 },
  { id: 'students', title: 'A school year abroad', brief: 'Every seat a rucksack: students from {from} to {to}, there and back.', quarters: 1, sizeBp: 8500, payBp: 3900 },
]

export const CHARTER_POSTED = 3 // jobs on the board at once
export const CHARTER_BOARD_QUARTERS = 2 // how long a board stays up
export const CHARTER_FROM_TURN = 2
export const CHARTER_MAX = 2 // running at once
