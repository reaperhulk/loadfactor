// Landmarks (rules 19): what a rich airline can leave behind. A gift to a city
// it flies to, paid for up front and gone from the books for good. Each stands
// once in the world, and people travel to see it for the rest of the career.
//
// Costs are $k in opening-year money and inflate with the era. The small ones
// can repay a busy network; the great ones hardly ever will, which is the point:
// a late treasury used to have nothing left worth deciding about.

export type LandmarkId = 'garden' | 'observatory' | 'opera' | 'museum' | 'bridge' | 'tower'
export interface LandmarkDef {
  id: LandmarkId
  name: string
  text: string
  costK: number
  quarters: number
  drawBp: number // more travellers on every route that touches the city, whoever flies it
}

export const LANDMARKS: readonly LandmarkDef[] = [
  { id: 'garden', name: 'Botanical garden', text: 'Palms under glass, and one flower that opens every nine years.', costK: 30_000, quarters: 2, drawBp: 600 },
  { id: 'observatory', name: 'Observatory', text: 'A white dome on the hill. Children may stay up for it.', costK: 70_000, quarters: 3, drawBp: 1000 },
  { id: 'opera', name: 'Opera house', text: 'Two thousand seats, and somebody always coughs in the quiet part.', costK: 140_000, quarters: 4, drawBp: 1500 },
  { id: 'museum', name: 'Museum of flight', text: 'Your first aircraft hangs from the ceiling. People look up.', costK: 260_000, quarters: 4, drawBp: 2000 },
  { id: 'bridge', name: 'Great bridge', text: 'Painted all year round, from one end to the other and back.', costK: 450_000, quarters: 5, drawBp: 2500 },
  { id: 'tower', name: 'Tallest tower', text: 'On a clear day you can see your own aircraft from above.', costK: 750_000, quarters: 6, drawBp: 3000 },
]
export const isLandmark = (id: unknown): id is LandmarkId => LANDMARKS.some((l) => l.id === id)
export const getLandmark = (id: LandmarkId): LandmarkDef => LANDMARKS.find((l) => l.id === id)!
// "an opera house", for the middle of a sentence.
export const landmarkInText = (id: LandmarkId): string => {
  const name = getLandmark(id).name.toLowerCase()
  return `${id === 'tower' || id === 'bridge' ? 'the' : /^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`
}
