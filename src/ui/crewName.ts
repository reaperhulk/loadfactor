import { getAircraftType } from '../data/aircraft'
import { crewFamily } from '../engine/operations'

// Crews trained on a type fly its whole family: "Boeing 747", or the type's
// own name where it is the only one of its kind.
export function crewName(type: string): string {
  const family = crewFamily(type)
  return family === type ? getAircraftType(type).name : `Boeing ${family}`
}
