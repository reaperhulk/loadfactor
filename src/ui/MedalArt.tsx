import type { Medal } from '../data/medals'

const METAL: Record<Medal, readonly [string, string, string]> = {
  bronze: ['#e0a070', '#a8683a', '#7a4622'], silver: ['#f2f6f8', '#a9b7c0', '#6f7f8a'], gold: ['#ffe9a0', '#e3b23c', '#9a6d12'],
}
// A winged medal on a ribbon.
export function MedalArt({ medal, size = 44, title }: { medal: Medal; size?: number; title?: string }) {
  const [light, mid, dark] = METAL[medal]
  return (
    <svg className={`medal medal-${medal}`} width={size} height={size * 1.25} viewBox="0 0 64 80" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} data-testid={`medal-${medal}`}>
      <path d="M16 0H30L38 28H26Z" fill="#b8433f" /><path d="M48 0H34L26 28H38Z" fill="#d86a5b" />
      <circle cx="32" cy="52" r="26" fill={dark} /><circle cx="32" cy="51" r="25" fill={mid} /><circle cx="32" cy="51" r="20" fill={light} /><circle cx="32" cy="51" r="18.5" fill={mid} />
      <path d="M32 38l3 9h13l-9 4 1 3H24l1-3-9-4h13zM29 55h6l-3 9z" fill={light} />
      <path d="M12 42Q18 30 32 29" fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}
