import { getCity } from '../data/cities'
export const dilemmaWords = (text: string, city: string, hub: string): string => text.replaceAll('{city}', getCity(city).name).replaceAll('{hub}', getCity(hub).name)
