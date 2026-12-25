// The fleet catalog: real airframes spanning the airliner generations, gated
// by availability years so fleet renewal is a strategic drumbeat across a
// scenario (PLAN.md §2.3). Stats are gameplay-tuned, not spec sheets — each
// type keeps its real-world character (role, era, relative size and legs)
// inside the game's balance envelope.

export interface AircraftType {
  id: string
  name: string
  seats: number
  rangeKm: number
  speedKmh: number
  turnaroundMin: number
  price: number // $k
  fuelPerKm: number // $ per km at fuel index 10000
  maintBase: number // $k per quarter, before age escalation
  deliveryQuarters: number
  availableFrom: number // first year on sale
  availableTo: number // last year on sale (existing airframes keep flying)
  // Rules 10 brought the catalog up to date. `since` marks the types it added
  // and `lastSoldV10` the year an older type really left the price list, now
  // that something newer replaces it. Earlier rules see neither.
  since?: number
  lastSoldV10?: number
}

export const AIRCRAFT: readonly AircraftType[] = [
  {
    id: 'cv240',
    name: 'Convair 240',
    seats: 40,
    rangeKm: 1600,
    speedKmh: 480,
    turnaroundMin: 35,
    price: 2400,
    fuelPerKm: 2,
    maintBase: 35,
    deliveryQuarters: 1,
    availableFrom: 1950,
    availableTo: 1974,
  },
  {
    id: 'caravelle',
    name: 'Sud Caravelle',
    seats: 80,
    rangeKm: 3000,
    speedKmh: 800,
    turnaroundMin: 45,
    price: 6800,
    fuelPerKm: 4,
    maintBase: 80,
    deliveryQuarters: 2,
    availableFrom: 1957,
    availableTo: 1982,
  },
  {
    id: 'b727',
    name: 'Boeing 727',
    seats: 120,
    rangeKm: 4300,
    speedKmh: 850,
    turnaroundMin: 50,
    price: 11000,
    fuelPerKm: 5,
    maintBase: 120,
    deliveryQuarters: 2,
    availableFrom: 1963,
    availableTo: 1992,
  },
  {
    id: 'b737_200',
    name: 'Boeing 737-200',
    seats: 110,
    rangeKm: 3700,
    speedKmh: 850,
    turnaroundMin: 40,
    price: 9500,
    fuelPerKm: 4,
    maintBase: 95,
    deliveryQuarters: 2,
    availableFrom: 1968,
    availableTo: 1988,
  },
  {
    id: 'dc8_62',
    name: 'DC-8 Super 62',
    seats: 160,
    rangeKm: 7200,
    speedKmh: 880,
    turnaroundMin: 55,
    price: 17000,
    fuelPerKm: 6,
    maintBase: 165,
    deliveryQuarters: 3,
    availableFrom: 1967,
    availableTo: 1998,
  },
  {
    id: 'b747_100',
    name: 'Boeing 747-100',
    seats: 320,
    rangeKm: 9800,
    speedKmh: 900,
    turnaroundMin: 75,
    price: 42000,
    fuelPerKm: 11,
    maintBase: 320,
    deliveryQuarters: 3,
    availableFrom: 1970,
    availableTo: 2010,
    lastSoldV10: 1986,
  },
  {
    id: 'dc10_30',
    name: 'DC-10-30',
    seats: 250,
    rangeKm: 9000,
    speedKmh: 890,
    turnaroundMin: 65,
    price: 30000,
    fuelPerKm: 9,
    maintBase: 250,
    deliveryQuarters: 3,
    availableFrom: 1971,
    availableTo: 1989,
  },
  {
    id: 'b747_200',
    name: 'Boeing 747-200B',
    seats: 420,
    rangeKm: 11800,
    speedKmh: 910,
    turnaroundMin: 90,
    price: 60000,
    fuelPerKm: 14,
    maintBase: 430,
    deliveryQuarters: 4,
    availableFrom: 1972,
    availableTo: 2020,
    lastSoldV10: 1990,
  },
  {
    id: 'b767',
    name: 'Boeing 767',
    seats: 180,
    rangeKm: 6800,
    speedKmh: 870,
    turnaroundMin: 50,
    price: 26000,
    fuelPerKm: 4,
    maintBase: 150,
    deliveryQuarters: 2,
    availableFrom: 1984,
    availableTo: 2035,
    lastSoldV10: 2013,
  },
  {
    // The glamour toy: twice the speed (so twice the weekly round trips),
    // tiny cabin, ferocious fuel burn. A prestige machine that only pays on
    // dense premium long-haul — exactly like the real one mostly didn't.
    id: 'concorde',
    name: 'Concorde',
    seats: 100,
    rangeKm: 7200,
    speedKmh: 2000,
    turnaroundMin: 80,
    price: 40000,
    fuelPerKm: 17,
    maintBase: 380,
    deliveryQuarters: 4,
    availableFrom: 1976,
    availableTo: 1990,
  },
  {
    id: 'b757',
    name: 'Boeing 757-200',
    seats: 200,
    rangeKm: 7200,
    speedKmh: 850,
    turnaroundMin: 45,
    price: 22000,
    fuelPerKm: 4,
    maintBase: 140,
    deliveryQuarters: 2,
    availableFrom: 1983,
    availableTo: 2004,
  },
  {
    id: 'a320',
    name: 'Airbus A320',
    seats: 150,
    rangeKm: 5600,
    speedKmh: 840,
    turnaroundMin: 40,
    price: 15500,
    fuelPerKm: 3,
    maintBase: 120,
    deliveryQuarters: 2,
    availableFrom: 1988,
    availableTo: 2035,
    lastSoldV10: 2018,
  },
  {
    id: 'md11',
    name: 'MD-11',
    seats: 260,
    rangeKm: 12500,
    speedKmh: 905,
    turnaroundMin: 70,
    price: 38000,
    fuelPerKm: 6,
    maintBase: 260,
    deliveryQuarters: 3,
    availableFrom: 1991,
    availableTo: 2035,
    lastSoldV10: 2000,
  },
  {
    id: 'a340',
    name: 'Airbus A340-300',
    seats: 295,
    rangeKm: 12400,
    speedKmh: 880,
    turnaroundMin: 75,
    price: 42000,
    fuelPerKm: 7,
    maintBase: 270,
    deliveryQuarters: 3,
    availableFrom: 1993,
    availableTo: 2011,
  },
  {
    id: 'b777',
    name: 'Boeing 777-200',
    seats: 310,
    rangeKm: 9700,
    speedKmh: 905,
    turnaroundMin: 70,
    price: 46000,
    fuelPerKm: 6,
    maintBase: 240,
    deliveryQuarters: 3,
    availableFrom: 1995,
    availableTo: 2035,
    lastSoldV10: 2009,
  },
  {
    // The Atlantic in a day, five years before the DC-8 stretches: thirsty and
    // dear for a young airline, and the first way across the ocean.
    id: 'b707',
    name: 'Boeing 707-320B',
    seats: 150,
    rangeKm: 7000,
    speedKmh: 880,
    turnaroundMin: 60,
    price: 15500,
    fuelPerKm: 7,
    maintBase: 155,
    deliveryQuarters: 2,
    availableFrom: 1962,
    availableTo: 1977,
    since: 10,
  },
  {
    // The jumbo grown up: farther, cheaper to feed, two in the cockpit.
    id: 'b747_400',
    name: 'Boeing 747-400',
    seats: 400,
    rangeKm: 13200,
    speedKmh: 910,
    turnaroundMin: 90,
    price: 64000,
    fuelPerKm: 9,
    maintBase: 390,
    deliveryQuarters: 4,
    availableFrom: 1989,
    availableTo: 2008,
    since: 10,
  },
  {
    id: 'a330',
    name: 'Airbus A330-300',
    seats: 290,
    rangeKm: 10800,
    speedKmh: 880,
    turnaroundMin: 70,
    price: 43000,
    fuelPerKm: 5,
    maintBase: 245,
    deliveryQuarters: 3,
    availableFrom: 1994,
    availableTo: 2035,
    since: 10,
  },
  {
    id: 'b737_800',
    name: 'Boeing 737-800',
    seats: 165,
    rangeKm: 5400,
    speedKmh: 850,
    turnaroundMin: 40,
    price: 17500,
    fuelPerKm: 3,
    maintBase: 125,
    deliveryQuarters: 2,
    availableFrom: 1998,
    availableTo: 2018,
    since: 10,
  },
  {
    id: 'b777_300',
    name: 'Boeing 777-300ER',
    seats: 365,
    rangeKm: 13600,
    speedKmh: 905,
    turnaroundMin: 80,
    price: 60000,
    fuelPerKm: 7,
    maintBase: 310,
    deliveryQuarters: 3,
    availableFrom: 2004,
    availableTo: 2035,
    since: 10,
  },
  {
    // The right size for a thin route, in an era of big twins.
    id: 'e190',
    name: 'Embraer 190',
    seats: 100,
    rangeKm: 4400,
    speedKmh: 830,
    turnaroundMin: 35,
    price: 9800,
    fuelPerKm: 2,
    maintBase: 80,
    deliveryQuarters: 1,
    availableFrom: 2005,
    availableTo: 2035,
    since: 10,
  },
  {
    // Magnificent, and ruinous on any pair that cannot fill it.
    id: 'a380',
    name: 'Airbus A380',
    seats: 520,
    rangeKm: 14800,
    speedKmh: 910,
    turnaroundMin: 110,
    price: 94000,
    fuelPerKm: 11,
    maintBase: 560,
    deliveryQuarters: 4,
    availableFrom: 2007,
    availableTo: 2020,
    since: 10,
  },
  {
    // Long and thin: any two cities on Earth, without a jumbo to fill.
    id: 'b787',
    name: 'Boeing 787-9',
    seats: 280,
    rangeKm: 14100,
    speedKmh: 905,
    turnaroundMin: 65,
    price: 50000,
    fuelPerKm: 4,
    maintBase: 225,
    deliveryQuarters: 3,
    availableFrom: 2011,
    availableTo: 2035,
    since: 10,
  },
  {
    id: 'a350',
    name: 'Airbus A350-900',
    seats: 315,
    rangeKm: 15000,
    speedKmh: 905,
    turnaroundMin: 70,
    price: 57000,
    fuelPerKm: 5,
    maintBase: 250,
    deliveryQuarters: 3,
    availableFrom: 2015,
    availableTo: 2035,
    since: 10,
  },
  {
    id: 'a320neo',
    name: 'Airbus A320neo',
    seats: 180,
    rangeKm: 6300,
    speedKmh: 840,
    turnaroundMin: 40,
    price: 20500,
    fuelPerKm: 3,
    maintBase: 120,
    deliveryQuarters: 2,
    availableFrom: 2016,
    availableTo: 2035,
    since: 10,
  },
  {
    // An ocean in a single aisle: thin long routes without a widebody to fill.
    id: 'a321xlr',
    name: 'Airbus A321XLR',
    seats: 215,
    rangeKm: 8700,
    speedKmh: 840,
    turnaroundMin: 45,
    price: 29000,
    fuelPerKm: 4,
    maintBase: 150,
    deliveryQuarters: 2,
    availableFrom: 2024,
    availableTo: 2045,
    since: 10,
  },
  {
    id: 'b777_9',
    name: 'Boeing 777-9',
    seats: 425,
    rangeKm: 13500,
    speedKmh: 905,
    turnaroundMin: 85,
    price: 76000,
    fuelPerKm: 7,
    maintBase: 370,
    deliveryQuarters: 4,
    availableFrom: 2027,
    availableTo: 2045,
    since: 10,
  },
  {
    // Supersonic again, for the airline that has always wanted to be early.
    // The type may never fly in our world. It does in this one.
    id: 'overture',
    name: 'Boom Overture',
    seats: 80,
    rangeKm: 7800,
    speedKmh: 1800,
    turnaroundMin: 70,
    price: 60000,
    fuelPerKm: 9,
    maintBase: 330,
    deliveryQuarters: 4,
    availableFrom: 2031,
    availableTo: 2045,
    since: 10,
  },
]

const byId = new Map(AIRCRAFT.map((a) => [a.id, a]))

export function getAircraftType(id: string): AircraftType {
  const a = byId.get(id)
  if (!a) throw new Error(`unknown aircraft type ${id}`)
  return a
}

export function isAircraftType(id: string): boolean {
  return byId.has(id)
}

// The price list a career sees. Its rules version decides: careers begun
// before rules 10 keep the original fifteen types, in their original order,
// because used-market and offer draws index into this list.
const ORIGINAL: readonly AircraftType[] = AIRCRAFT.filter((a) => a.since === undefined)
const CURRENT: readonly AircraftType[] = AIRCRAFT.map((a) => (a.lastSoldV10 === undefined ? a : { ...a, availableTo: a.lastSoldV10 }))
export function catalogFor(rules: number | undefined): readonly AircraftType[] {
  return (rules ?? 1) >= 10 ? CURRENT : ORIGINAL
}

export function typesOnSale(year: number, rules: number | undefined): readonly AircraftType[] {
  return catalogFor(rules).filter((a) => year >= a.availableFrom && year <= a.availableTo)
}

// Training/spares families. Similar names alone do not imply commonality.
export function aircraftFamily(type: string): string {
  if (type.startsWith('b737')) return '737'
  if (type.startsWith('b747')) return '747'
  if (type === 'b757' || type === 'b767') return '757/767'
  if (type.startsWith('b777') || type === 'b787') return '777/787'
  if (type.startsWith('a3')) return 'Airbus flight deck'
  return getAircraftType(type).name
}

const WIDEBODIES = new Set(['b747_100', 'b747_200', 'b747_400', 'dc10_30', 'b767', 'md11', 'a340', 'a330', 'a350', 'a380', 'b777', 'b777_300', 'b777_9', 'b787'])

export const isSupersonic = (type: string): boolean => type === 'concorde' || type === 'overture'

// Visual airframe class is independent of the catalog's gameplay seat counts.
export function isWidebodyAircraft(type: string): boolean {
  return WIDEBODIES.has(type)
}
