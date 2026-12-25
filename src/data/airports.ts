// Airport shares (rules 13): half of every airport company is for sale, a
// tenth at a time, to airlines that fly there.
export const AIRPORT_LOTS = 5 // tenths on sale at each airport, across everyone
export const AIRPORT_LOT_BP = 1000
export const AIRPORT_MAX_CITIES = 3 // airports one airline may hold shares in
export const AIRPORT_PRICE_QUARTERS = 28 // price: this many quarters of average takings
export const AIRPORT_SCARCITY_BP = 600 // dearer for each tenth already sold
export const AIRPORT_RESALE_BP = 9000
export const AIRPORT_AVERAGE_OVER = 4 // quarters the price looks back over, roughly
export const AIRPORT_TAKINGS_PER_PAX = 5 // $ of fees, parking and coffee, in opening-year money
export const AIRPORT_LOCAL_K_PER_POINT = 12 // $k a quarter from everybody else's flights
export const STANDING_AIRPORT_LOT = 4 // what a rival thinks of you buying into its home
