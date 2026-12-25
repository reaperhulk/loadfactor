// Seeds people can read aloud: "copper-meridian-42" is easier to share than a
// date or a hex string. Presentation only — any text is a valid seed, and the
// engine never calls this.
const FIRST = ['amber', 'arctic', 'bright', 'cobalt', 'copper', 'coral', 'dawn', 'distant', 'golden', 'granite', 'indigo', 'ivory', 'jade', 'lunar', 'midnight', 'northern', 'pacific', 'polar', 'quiet', 'royal', 'scarlet', 'silver', 'solar', 'southern', 'swift', 'velvet', 'violet', 'western'] as const
const SECOND = ['altitude', 'apron', 'beacon', 'charter', 'compass', 'contrail', 'departure', 'falcon', 'harbour', 'heading', 'horizon', 'jetstream', 'layover', 'meridian', 'monsoon', 'pelican', 'runway', 'skyline', 'swallow', 'tailwind', 'terminal', 'throttle', 'vector', 'voyager'] as const

export function randomSeed(random: () => number = Math.random): string {
  const pick = <T,>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(random() * list.length))]!
  return `${pick(FIRST)}-${pick(SECOND)}-${10 + Math.min(89, Math.floor(random() * 90))}`
}
