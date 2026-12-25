// Poster art for the campaign: one skyline per era, drawn from flat shapes in
// the same style as the departure and destination posters. Pure decoration —
// the card's text says everything the picture does.
import { useId } from 'react'

interface Poster {
  sky: readonly [string, string, string]
  sun: string
  sunAt: readonly [number, number, number]
  far: string
  farPath: string
  near: string
  nearPath: string
  lights: string
  lightPath: string
  ground: string
  jet: 'classic' | 'wide' | 'twin'
}

const POSTERS: Record<number, Poster> = {
  // New York, 1960: setbacks and spires behind a harbour.
  1960: {
    sky: ['#17465f', '#5fa3ae', '#ffd08d'], sun: '#ffe2a4', sunAt: [292, 92, 34],
    far: '#47758a', farPath: 'M0 150V104h18V88h16v16h14V72h12V58h6V42h3v16h6v14h12v28h16V84h20v20h14V66h9V52h5V38h2v14h5v14h9v38h18V92h22v14h16V78h18v28h22V94h20v14h18V84h16v24h24V96h20v54Z',
    near: '#1b4055', nearPath: 'M0 150v-26h26v-14h22v14h30v-20h18v20h34v-12h26v12h40v-18h16v18h38v-10h28v10h44v-16h20v16h58v26Z',
    lights: '#ffd98f', lightPath: 'M32 116h2v3h-2zM40 116h2v3h-2zM84 110h2v3h-2zM90 116h2v3h-2zM136 118h2v3h-2zM146 118h2v3h-2zM202 112h2v3h-2zM252 120h2v3h-2zM262 120h2v3h-2zM316 116h2v3h-2zM322 122h2v3h-2z',
    ground: '#0f2c3c', jet: 'classic',
  },
  // London, 1972: the clock tower and the bridge, under an oil-red sky.
  1972: {
    sky: ['#3a2a3c', '#a4543f', '#f0a45a'], sun: '#ffc97d', sunAt: [306, 100, 30],
    far: '#7c4540', farPath: 'M0 150v-34h40v-10h30v10h26V70l5-20 5 20v46h24v-14h44v14h30v-18h22v18h40v-12h36v12h28v-20h20v20h30v34Z',
    near: '#33202c', nearPath: 'M0 150v-18h60V92h4v-8h4v-8h2v8h4v8h4v40h52v-8h10V86h5l4-10 4 10h5v14q20 22 44 0V86h5l4-10 4 10h5v38h10v8h50v-14h30v14h64v18Z',
    lights: '#ffce86', lightPath: 'M66 98h6v6h-6zM146 96h2v4h-2zM204 96h2v4h-2zM290 122h2v3h-2zM300 122h2v3h-2zM20 138h2v3h-2zM34 138h2v3h-2z',
    ground: '#22151f', jet: 'wide',
  },
  // Los Angeles, 1985: palms in front of a striped sunset.
  1985: {
    sky: ['#2b2350', '#b04a7c', '#ffad6b'], sun: '#ffdf8a', sunAt: [262, 98, 44],
    far: '#6b3a68', farPath: 'M0 150v-30l34-14 30 8 40-20 36 16 34-8 22 6V92h12V80h10v12h8V74h12v18h10v16l44-10 40 14 38-8 26 6v40Z',
    near: '#241a3c', nearPath: 'M0 150v-14h400v14Z M58 140C60 112 58 92 66 72l3 1C62 94 64 114 63 140Z M66 72C54 62 44 64 36 74c10-4 18-4 30-2Zm0 0C62 58 50 52 40 56c12 0 18 6 26 16Zm0 0C72 58 84 54 94 60c-12-2-20 4-28 12Zm0 0C78 66 90 70 96 82c-8-8-18-10-30-10Z M104 140C105 122 104 108 109 94l3 1c-5 14-4 28-4 45Z M110 94c-8-8-16-6-22 2 8-3 14-3 22-2Zm0 0c-3-10-11-13-18-11 9 1 13 5 18 11Zm0 0c4-10 12-12 19-8-8-1-14 3-19 8Zm0 0c9-4 17-1 21 7-6-5-12-7-21-7Z',
    lights: '#ffd9a0', lightPath: 'M210 100h2v3h-2zM216 108h2v3h-2zM224 96h2v3h-2zM236 88h2v3h-2zM242 96h2v3h-2zM236 104h2v3h-2zM250 112h2v3h-2z',
    ground: '#191030', jet: 'wide',
  },
  // Singapore, 1995: glass towers and a ship-topped roofline at blue hour.
  1995: {
    sky: ['#0b2b47', '#2b7f9b', '#a8dfd6'], sun: '#eaf7dc', sunAt: [96, 58, 18],
    far: '#2f6f86', farPath: 'M0 150v-40h22V84h16v26h16V66h14v44h14V78h18v32h16V56h12v54h18V88h16v22h120v-14h26v14h24V92h20v18h28V100h24v50Z',
    near: '#0f394e', nearPath: 'M0 150v-24h40v-12h20v12h50v-18h18v18h74V88h12v38h14V88h12v38h14V88h12v38h40v-12h24v12h70v24Z M194 88q4-10 14-11h44q14 1 20 11Z',
    lights: '#bff0e6', lightPath: 'M206 96h2v3h-2zM206 106h2v3h-2zM232 96h2v3h-2zM232 110h2v3h-2zM258 102h2v3h-2zM258 114h2v3h-2zM48 120h2v3h-2zM118 114h2v3h-2zM316 120h2v3h-2zM326 120h2v3h-2z',
    ground: '#0a2839', jet: 'wide',
  },
  // Barcelona, 2005: basilica spires over a bright morning sea.
  2005: {
    sky: ['#0e4a55', '#4fb5a8', '#ffe0a6'], sun: '#fff2c4', sunAt: [320, 78, 26],
    far: '#4a8f8a', farPath: 'M0 150v-34l40-12 40 8 50-20 46 14 50-8 48 16 40-10 46 8 40-6v44Z',
    near: '#155059', nearPath: 'M0 150v-20h84v-10h20v10h26v-28q2-26 5-40 4 14 6 40v-6q2-30 6-48 4 18 6 48v-10q3-36 7-56 4 20 6 56v10q2-30 6-48 4 18 6 48v6q2-26 6-40 3 14 5 40v28h30v-12h24v12h40v-8h22v8h95v20Z',
    lights: '#ffe7b0', lightPath: 'M134 92h2v4h-2zM146 82h2v4h-2zM159 74h2v5h-2zM172 82h2v4h-2zM184 92h2v4h-2zM92 126h2v2h-2zM230 126h2v2h-2zM290 128h2v2h-2z',
    ground: '#0d3b45', jet: 'twin',
  },
  // Sydney, 2021: the arch and the sails, first light after a long night.
  2021: {
    sky: ['#2a3d6b', '#8a7fb0', '#ffc4a0'], sun: '#fff0cf', sunAt: [66, 104, 28],
    far: '#6a6a9c', farPath: 'M0 150V138H146V96h7V88h10v10q46-60 92 0V88h10v8h7v42H400V150Z M164 128V106q45-56 90 0v22h-4v-16h-4v16h-4v-20h-4v20h-4v-24h-4v24h-4v-26h-4v26h-4v-27h-4v27h-4v-27h-4v27h-4v-26h-4v26h-4v-24h-4v24h-4v-20h-4v20h-4v-16h-4v16Z',
    near: '#2b3360', nearPath: 'M0 150v-12h28v-20h14v-14h12v34h10v-28h16v28h12v-40h4v-10h4v10h4v40h16v10Z M268 150v-13h110v13Z M274 137q2-24 24-34-2 20 2 34Z M290 137q4-34 34-46-4 26 2 46Z M316 137q4-28 30-38-3 22 2 38Z M340 137q4-18 24-26-2 14 3 26Z',
    lights: '#ffe3b0', lightPath: 'M32 124h2v3h-2zM46 110h2v3h-2zM68 116h2v3h-2zM74 124h2v3h-2zM97 104h2v3h-2zM280 141h4v2h-4zM300 141h4v2h-4zM320 141h4v2h-4zM340 141h4v2h-4z',
    ground: '#1c2348', jet: 'twin',
  },
}

// A jet in silhouette, climbing left to right. Engines tell the eras apart.
function Jet({ kind, color }: { kind: Poster['jet']; color: string }) {
  return (
    <g className="era-jet">
      <path d="M-120 9H-34M-96 14H-30" stroke="#fff" strokeOpacity=".45" strokeWidth="1.2" fill="none" />
      <g fill="#fff6df">
        <path d="M-34 6L-40-10h9L-18 2H26q10 1 13 5-4 4-14 4H-26Z" />
        <path d="M8 5L-14 24h-8L-8 6Z" opacity=".85" />
        <path d="M6 1L-8-12h-5L-6 2Z" opacity=".7" />
      </g>
      <path d="M-34 6L-40-10h9L-22-1Z" fill={color} />
      <path d="M-30 7H36" stroke={color} strokeWidth="1.6" />
      {kind !== 'twin' && <path d="M-10 17h9v3h-9zM-2 11h9v3h-9z" fill="#cfd9d6" />}
      {kind === 'twin' && <path d="M-6 13h11v4h-11z" fill="#cfd9d6" />}
      {kind === 'wide' && <path d="M12 2h13q6 0 9 3H10Z" fill="#fff" />}
    </g>
  )
}

export function EraScene({ year }: { year: number }) {
  // A mandate that starts between eras borrows the picture of the one it is in.
  const era = Math.max(1960, ...Object.keys(POSTERS).map(Number).filter((y) => y <= year)), p = POSTERS[era]!
  const id = useId()
  const [cx, cy, r] = p.sunAt
  return (
    <div className="era-scene" aria-hidden="true">
      <svg viewBox="0 0 400 150" preserveAspectRatio="xMidYMax slice" focusable="false">
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor={p.sky[0]} />
            <stop offset=".58" stopColor={p.sky[1]} />
            <stop offset=".95" stopColor={p.sky[2]} />
          </linearGradient>
        </defs>
        <path fill={`url(#${id})`} d="M0 0H400V150H0Z" />
        <circle cx={cx} cy={cy} r={r} fill={p.sun} />
        {era === 1985 && <path fill={p.sky[1]} d="M210 104h104v3H210zM210 113h104v4H210zM210 123h104v5H210z" />}
        <path fill="#fff" opacity=".16" d="M18 34l110-3 34 3zM210 26l124-3 40 3zM60 50l90-2 26 2z" />
        <path fill={p.far} fillRule="evenodd" d={p.farPath} />
        <path fill={p.near} d={p.nearPath} />
        <path fill={p.lights} d={p.lightPath} />
        <path fill={p.ground} d="M0 142H400V150H0Z" />
        <g transform="translate(150 40) rotate(-9)"><Jet kind={p.jet} color={p.sky[1]} /></g>
      </svg>
      <span>{year}</span>
    </div>
  )
}
