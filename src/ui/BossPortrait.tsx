import { memo, useId } from 'react'
import type { Look, Mood } from './bosses'

// A boss in flat poster shapes, like the aircraft and skyline art: one face,
// eight hairstyles, four moods. `ring` is the airline's map color.
const HAIR_BACK: Record<number, string> = {
  5: 'M25 40C22 14 74 12 73 42L77 70C70 76 62 74 62 60H36C36 74 28 76 21 70Z', // long
  6: 'M26 44C24 15 74 15 72 44C78 50 74 60 67 56H31C24 60 20 50 26 44Z', // bob
  7: 'M23 42C16 34 24 22 30 24 34 12 48 12 52 17 62 10 74 20 72 29 82 34 78 48 72 50L64 58H34L26 52C18 52 18 46 23 42Z', // curls
}
const HAIR_FRONT: Record<number, string> = {
  0: 'M29 40C26 20 44 15 56 18 70 20 72 32 69 41 66 33 62 30 54 30 44 31 36 29 33 32 31 34 30 37 29 40Z', // side part
  1: 'M29 39C27 18 70 16 69 39 66 29 60 26 49 26 38 26 32 29 29 39Z', // slicked back
  2: 'M28 46C26 38 27 33 30 31 31 36 30 42 31 47ZM70 46C72 38 71 33 68 31 67 36 68 42 67 47Z', // bald, with sides
  3: 'M29 40C25 24 38 13 54 13 66 12 74 22 69 39 68 32 64 29 60 27 50 32 36 28 29 40Z', // quiff
  4: 'M42 15C42 6 57 6 57 15 68 18 72 28 69 40 66 30 60 27 49 27 38 27 32 30 29 40 26 28 31 18 42 15Z', // bun
  5: 'M29 42C27 22 40 17 50 20 62 16 72 24 69 42 66 34 60 31 51 25 44 31 33 33 29 42Z',
  6: 'M29 41C27 20 71 20 69 41 64 33 36 33 29 41Z',
  7: 'M29 38C29 24 38 20 48 23 58 18 70 24 69 38 63 31 56 33 50 30 42 34 34 31 29 38Z',
}

export const BossPortrait = memo(function BossPortrait({ look, ring, mood = 'calm', size = 64, label }: {
  look: Look; ring: string; mood?: Mood; size?: number; label?: string
}) {
  const id = useId()
  const dark = '#00000030'
  const brow = mood === 'cross' ? ['M35 39L45 42', 'M63 39L53 42'] : mood === 'smug' ? ['M35 40Q40 37 45 39', 'M53 38Q58 34 63 37'] : mood === 'warm' ? ['M35 38Q40 34 45 37', 'M53 37Q58 34 63 38'] : ['M35 39Q40 36 45 38', 'M53 38Q58 36 63 39']
  const mouth = mood === 'cross' ? 'M42 62Q49 58 56 62' : mood === 'smug' ? 'M41 60Q50 65 58 57' : mood === 'warm' ? 'M40 58Q49 69 58 58' : 'M42 60Q49 64 56 60'
  return (
    <svg className="boss-portrait" width={size} height={size} viewBox="0 0 98 98" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false">
      <defs><clipPath id={`${id}-c`}><circle cx="49" cy="49" r="45" /></clipPath></defs>
      <circle cx="49" cy="49" r="47" fill={ring} />
      <g clipPath={`url(#${id}-c)`}>
        <path fill="#1f4353" d="M0 0H98V98H0Z" />
        <path fill={ring} opacity=".28" d="M0 98L98 18V98Z" />
        {HAIR_BACK[look.style] && <path fill={look.hair} d={HAIR_BACK[look.style]} />}
        <path fill={look.jacket} d="M8 98C10 80 28 74 40 72H58C70 74 88 80 90 98Z" />
        <path fill="#f4efe2" d="M39 72L49 90 59 72Z" />
        <path fill={look.tie} d="M46 78H52L51 82 54 98H44L47 82Z" />
        <path fill={look.skin} d="M41 60H57V74Q49 82 41 74Z" />
        <path fill={dark} d="M41 68Q49 74 57 68V72Q49 78 41 72Z" />
        <circle cx="29" cy="47" r="4.5" fill={look.skin} /><circle cx="69" cy="47" r="4.5" fill={look.skin} />
        <path fill={look.skin} d="M30 38C30 20 68 20 68 38V50C68 64 58 72 49 72 40 72 30 64 30 50Z" />
        <path fill={dark} d="M58 24C68 28 68 34 68 38V50C68 64 58 72 49 72 60 66 63 56 63 44Z" opacity=".55" />
        {look.beard === 2 && <path fill={look.hair} d="M30 50C32 58 38 56 42 56H56C60 56 66 58 68 50V54C68 66 58 74 49 74 40 74 30 66 30 54Z" />}
        {look.beard >= 1 && <path fill={look.hair} d="M39 58Q44 53 49 56 54 53 59 58 54 59 49 58.5 44 59 39 58Z" />}
        <path fill={look.hair} d={HAIR_FRONT[look.style]!} />
        <g fill="none" stroke="#2a1c18" strokeWidth="2.2" strokeLinecap="round">{brow.map((d) => <path key={d} d={d} />)}</g>
        <g fill="#231a1c"><ellipse cx="40.5" cy="45" rx="2" ry="2.5" /><ellipse cx="57.5" cy="45" rx="2" ry="2.5" /></g>
        <path d="M49 46L47 53H50" fill="none" stroke="#00000040" strokeWidth="1.8" strokeLinejoin="round" />
        <path d={mouth} fill="none" stroke={look.beard === 2 ? '#f0c9b4' : '#7b3a32'} strokeWidth="2.2" strokeLinecap="round" />
        {look.glasses && <g fill="#ffffff22" stroke="#20272c" strokeWidth="1.8"><rect x="33.5" y="40" width="13.5" height="10.5" rx="4" /><rect x="51" y="40" width="13.5" height="10.5" rx="4" /><path d="M47 44h4M33.5 43l-4 1M64.5 43l4 1" /></g>}
      </g>
    </svg>
  )
})

export function BossQuote({ name, airline, look, ring, mood, text, testId, size = 60 }: {
  name: string; airline: string; look: Look; ring: string; mood: Mood; text: string; testId?: string; size?: number
}) {
  return (
    <figure className="boss-quote" data-testid={testId} style={{ '--ring': ring } as React.CSSProperties}>
      <BossPortrait look={look} ring={ring} mood={mood} size={size} />
      <div>
        <blockquote>“{text}”</blockquote>
        <figcaption>{name} · {airline}</figcaption>
      </div>
    </figure>
  )
}
