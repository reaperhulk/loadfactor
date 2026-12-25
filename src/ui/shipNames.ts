// A name for every aircraft: drawn from the theme picked in the paint shop, or
// written on by the player. Presentation only, saved with the livery.
import { DEFAULT_NAMES, type Livery, type NameTheme } from './livery'

const LISTS: Record<Exclude<NameTheme, 'none'>, string> = {
  stars: 'Vega Altair Sirius Rigel Capella Polaris Antares Deneb Aldebaran Spica Regulus Castor Pollux Arcturus Bellatrix Mira Canopus Procyon Alcyone Electra Izar Mizar Alkaid Fomalhaut Hadar Shaula Sargas Atria Naos Adhara',
  winds: 'Mistral Sirocco Zephyr Bora Chinook Tramontana Levanter Harmattan Föhn Meltemi Pampero Khamsin Ostro Libeccio Monsoon Marin Williwaw Boreas Notus Etesian Solano Halny Simoom Brisa Kona Passat',
  birds: 'Albatross Kestrel Swift Curlew Heron Merlin Osprey Plover Tern Fulmar Gannet Lapwing Skylark Petrel Kingfisher Sandpiper Peregrine Avocet Wigeon Crane Condor Swallow Hoopoe Oriole Goshawk Pelican Teal Whimbrel',
  rivers: 'Danube Nile Mekong Tagus Zambezi Rhine Orinoco Volga Indus Hudson Loire Murray Yukon Ganges Tigris Seine Amazon Congo Douro Vistula Niger Severn Plate Yangtze Po Limpopo Shannon Dniester',
  composers: 'Mozart Verdi Chopin Dvořák Clara_Schumann Satie Handel Sibelius Grieg Bach Haydn Ravel Elgar Vivaldi Brahms Holst Puccini Smetana Hildegard Fauré Gershwin Boulanger Purcell Liszt Bizet Debussy',
}
// "a Boeing", "an Airbus", "an MD-11".
export const article = (model: string) => (/^([AEIO]|MD)/.test(model) ? 'an' : 'a')

const NUMERALS = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X']

export function shipName(livery: Livery | null, id: number): string | null {
  const own = livery?.given?.[id]
  if (own) return own
  const theme = livery?.names ?? DEFAULT_NAMES
  if (theme === 'none') return null
  // Ids are never reused, so neither is a name.
  const list = LISTS[theme].split(' '), round = Math.floor(id / list.length)
  return list[id % list.length]!.replace('_', ' ') + (NUMERALS[round] ?? ` ${round + 1}`)
}
