export type WorkspacePage = 'desk' | 'map' | 'routes' | 'airports' | 'postcards' | 'fleet' | 'operations' | 'orders' | 'catalog' | 'finance' | 'projects' | 'outlook' | 'rivals' | 'report'
export type WorkspaceArea = 'desk' | 'network' | 'fleet' | 'company'

export const AREA_PAGES: Record<WorkspaceArea, readonly WorkspacePage[]> = {
  desk: ['desk'], network: ['map', 'routes', 'airports', 'postcards'],
  fleet: ['fleet', 'operations', 'orders', 'catalog'], company: ['finance', 'projects', 'outlook', 'rivals', 'report'],
}
export const PAGE_LABELS: Record<WorkspacePage, string> = {
  desk: 'Operations desk', map: 'Map', routes: 'Routes', airports: 'Airports', postcards: 'Postcards',
  fleet: 'Owned aircraft', operations: 'Operations', orders: 'Orders', catalog: 'Aircraft market',
  finance: 'Finances', projects: 'Projects', outlook: 'Outlook', rivals: 'Rivals', report: 'Reports',
}
// Phone tab strips show a shorter word; the full label stays the button's
// accessible name, and each short label is contained in its long one.
export const PAGE_SHORT_LABELS: Partial<Record<WorkspacePage, string>> = {
  desk: 'Desk', fleet: 'Owned', catalog: 'Market',
}
export function areaFor(page: WorkspacePage): WorkspaceArea {
  return (Object.keys(AREA_PAGES) as WorkspaceArea[]).find((area) => AREA_PAGES[area].includes(page))!
}
