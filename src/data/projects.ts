// Company projects (rules 8): what an airline builds that is not an aircraft
// or a route. Six programmes of three stages each. A stage is paid for up
// front, takes a few quarters, and then works for the rest of the career.
// Only one can be under construction at a time, so the order is the decision.
//
// Costs are $k in opening-year money and inflate with the era. They are sized
// so a stage repays itself in roughly ten to fifteen quarters on the network
// that would sensibly be buying it, and never on a much smaller one.

export type ProjectId = 'engineering' | 'academy' | 'reservations' | 'cargo' | 'terminal' | 'club'
export type ProjectEffect = 'maintenance' | 'salaries' | 'revenue' | 'cargo' | 'homeDemand' | 'demand'

export interface ProjectDef {
  id: ProjectId
  name: string
  effect: ProjectEffect
  availableFrom: number // calendar year the idea exists
  stages: readonly {
    name: string // what opens
    costK: number
    quarters: number
    value: number // total effect once built (not added to the stage before)
  }[]
}

export const PROJECTS: readonly ProjectDef[] = [
  { id: 'engineering', name: 'Engineering base', effect: 'maintenance', availableFrom: 1950, stages: [
    { name: 'Line hangar', costK: 6000, quarters: 2, value: 1800 },
    { name: 'Overhaul shop', costK: 16000, quarters: 3, value: 3200 },
    { name: 'Engine works', costK: 32000, quarters: 4, value: 4500 },
  ] },
  { id: 'academy', name: 'Crew academy', effect: 'salaries', availableFrom: 1950, stages: [
    { name: 'Classrooms', costK: 8000, quarters: 2, value: 900 },
    { name: 'Simulator hall', costK: 20000, quarters: 3, value: 1600 },
    { name: 'Flight college', costK: 40000, quarters: 4, value: 2200 },
  ] },
  { id: 'terminal', name: 'Home terminal', effect: 'homeDemand', availableFrom: 1950, stages: [
    { name: 'New check-in hall', costK: 11000, quarters: 2, value: 500 },
    { name: 'Glass concourse', costK: 28000, quarters: 3, value: 1300 },
    { name: 'Flagship terminal', costK: 55000, quarters: 4, value: 2300 },
  ] },
  { id: 'cargo', name: 'Cargo division', effect: 'cargo', availableFrom: 1950, stages: [
    { name: 'Freight shed', costK: 13000, quarters: 2, value: 4 },
    { name: 'Sorting hall', costK: 26000, quarters: 3, value: 7 },
    { name: 'Freight centre', costK: 48000, quarters: 4, value: 9 },
  ] },
  { id: 'reservations', name: 'Reservations computer', effect: 'revenue', availableFrom: 1964, stages: [
    { name: 'Punch-card room', costK: 13000, quarters: 2, value: 80 },
    { name: 'Booking mainframe', costK: 32000, quarters: 3, value: 160 },
    { name: 'Global booking network', costK: 65000, quarters: 4, value: 240 },
  ] },
  { id: 'club', name: 'Flyers’ club', effect: 'demand', availableFrom: 1972, stages: [
    { name: 'Members’ lounge', costK: 15000, quarters: 2, value: 250 },
    { name: 'Mileage scheme', costK: 30000, quarters: 3, value: 600 },
    { name: 'Worldwide alliance desk', costK: 55000, quarters: 4, value: 1000 },
  ] },
]
export const isProject = (id: unknown): id is ProjectId => PROJECTS.some((p) => p.id === id)
export const getProject = (id: ProjectId): ProjectDef => PROJECTS.find((p) => p.id === id)!
