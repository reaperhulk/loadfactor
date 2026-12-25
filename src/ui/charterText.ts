import { CHARTER_KINDS } from '../data/charters'
import { getCity } from '../data/cities'

export const fill = (text: string, leg: { from: string; to: string }): string => text.replaceAll('{from}', getCity(leg.from).name).replaceAll('{to}', getCity(leg.to).name)
export const charterTitle = (id: string): string => CHARTER_KINDS.find((k) => k.id === id)?.title ?? 'A charter'
