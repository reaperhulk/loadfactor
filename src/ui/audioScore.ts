// Original generative score: 96-bar arrangements, six era palettes, separate
// buses, a bounded scheduler and gesture-only AudioContext creation. No assets
// or network request are needed to make the terminal feel alive.
import { getScenario } from '../data/scenarios'
import { getSession, viewSeat } from './session'
export interface AudioMix { music: number; ambience: number; effects: number }
const MIX_KEY = 'loadfactor:audio-mix:v1'
let mix: AudioMix = { music: 0.28, ambience: 0.18, effects: 0.7 }
try {
  const saved = JSON.parse(localStorage.getItem(MIX_KEY) ?? '{}') as Partial<AudioMix>
  for (const key of ['music', 'ambience', 'effects'] as const) if (typeof saved[key] === 'number' && Number.isFinite(saved[key])) mix[key] = Math.min(1, Math.max(0, saved[key]!))
} catch { /* use the authored mix */ }
// Measured at the default mix: the band averages 40 dB below full scale and a
// quarter's cue peaks at 16 dB below. The compressor catches anything louder.
const LEVEL = 1.7
let context: AudioContext | null = null
let master: GainNode | null = null
let duck: GainNode | null = null
let buses: Record<keyof AudioMix, GainNode> | null = null
let transport: ReturnType<typeof setInterval> | null = null
let nextBeat = 0, beat = 0, voices = 0, era = 0
let muted = false
let noise: AudioBuffer | null = null // brown: air, rumble
let hiss: AudioBuffer | null = null // white: brushes, flaps, jets
let lastEffect = -Infinity
let cabins = 0 // window seats taken
export function getAudioMix(): AudioMix { return mix }
export function setAudioMix(channel: keyof AudioMix, value: number): void {
  mix = { ...mix, [channel]: Math.min(1, Math.max(0, value)) }
  try { localStorage.setItem(MIX_KEY, JSON.stringify(mix)) } catch { /* session preference */ }
  if (context && buses) buses[channel].gain.setTargetAtTime(mix[channel], context.currentTime, 0.12)
}
export function muteScore(value: boolean): void {
  muted = value
  if (!context || !master) return
  master.gain.setTargetAtTime(value ? 0 : LEVEL, context.currentTime, 0.03)
  if (!value && !document.hidden) void context.resume().catch(() => {})
  if (value) setTimeout(() => { if (muted) suspendScore() }, 60)
}
// One band per era. Chords last two bars and are semitones above the root;
// bass and lead are played from the chord or from the era's own phrases, so
// every line agrees with the harmony under it.
interface Palette {
  name: string; bpm: number; root: number; tone: OscillatorType
  chords: readonly (readonly number[])[]
  bass: readonly (number | null)[] // chord tone on each beat of a bar, null for a rest
  phrases: readonly (readonly (number | null)[])[] // one note a half bar
  arp?: readonly number[] // chord tones on every beat, in place of the phrases
}
const PALETTES: readonly Palette[] = [
  { name: 'Departure Lounge · vibraphone & brushed rhythm', bpm: 84, root: 48, tone: 'sine',
    chords: [[0, 4, 7, 11], [9, 12, 16, 19], [2, 5, 9, 12], [7, 11, 14, 17], [5, 9, 12, 16], [4, 7, 11, 14], [2, 5, 9, 12], [7, 11, 14, 17]],
    bass: [0, 1, 2, 1], // a walk
    phrases: [[7, 11, 12, 16, 14, 11, 9, 7], [4, 7, 11, 9, 7, 4, 2, 0], [12, 16, 19, 16, 14, 12, 11, 7], [9, 7, 4, 2, 4, 7, 11, 12]] },
  { name: 'Night Terminal · electric keys & warm bass', bpm: 88, root: 45, tone: 'triangle',
    chords: [[0, 3, 7, 10], [5, 8, 12, 15], [-2, 2, 5, 9], [3, 7, 10, 14], [-4, 0, 3, 7], [5, 8, 12, 15], [7, 10, 14, 17], [0, 3, 7, 10]],
    bass: [0, null, 2, 0],
    phrases: [[7, 10, 12, null, 10, 7, 5, 3], [12, null, 10, 7, 5, null, 3, 0], [3, 5, 7, 10, null, 7, 5, null], [15, 12, 10, null, 12, 10, 7, 5]] },
  { name: 'Departure Board · analog arpeggios', bpm: 108, root: 48, tone: 'triangle',
    chords: [[0, 4, 7, 12], [7, 11, 14, 19], [9, 12, 16, 21], [5, 9, 12, 17], [0, 4, 7, 12], [4, 7, 11, 16], [5, 9, 12, 17], [7, 11, 14, 19]],
    bass: [0, 0, 0, 2], phrases: [], arp: [0, 2, 3, 1, 2, 3, 1, 2] },
  { name: 'Open Horizons · spacious keys & downtempo', bpm: 92, root: 50, tone: 'sine',
    chords: [[0, 4, 7, 14], [-3, 0, 4, 11], [5, 9, 12, 16], [7, 12, 14, 19], [0, 4, 7, 14], [4, 7, 11, 14], [5, 9, 12, 16], [2, 5, 9, 12]],
    bass: [0, null, null, 2],
    phrases: [[14, null, 12, null, 7, null, 9, null], [16, 14, null, 12, null, null, 7, null], [7, null, 9, 12, null, 14, null, null], [19, null, 16, null, 14, 12, null, null]] },
  { name: 'Red Eye · restrained electronic pulse', bpm: 104, root: 45, tone: 'triangle',
    chords: [[0, 3, 7, 12], [-4, 0, 3, 8], [3, 7, 10, 15], [-2, 2, 5, 10], [0, 3, 7, 12], [5, 8, 12, 17], [-4, 0, 3, 8], [-2, 2, 5, 10]],
    bass: [0, 0, 0, 0], phrases: [], arp: [0, 1, 2, 3, 2, 1, 3, 2] },
  { name: 'Golden Hour · soft keys & tape drums', bpm: 78, root: 53, tone: 'sine',
    chords: [[0, 4, 7, 11], [4, 7, 11, 14], [-3, 0, 4, 7], [2, 5, 9, 12], [5, 9, 12, 16], [4, 7, 11, 14], [2, 5, 9, 12], [7, 12, 14, 17]],
    bass: [0, null, 0, 2],
    phrases: [[11, null, 14, 12, null, 7, null, 9], [16, null, 14, null, 11, 12, null, null], [7, 9, null, 12, null, 14, 11, null], [null, 12, 11, 7, null, 4, null, 7]] },
]
function desiredEra(): number {
  const s = getSession()?.state
  const year = s ? getScenario(s.scenario).startYear + Math.floor(s.turn / 4) : 1960
  return year < 1970 ? 0 : year < 1985 ? 1 : year < 1995 ? 2 : year < 2005 ? 3 : year < 2020 ? 4 : 5
}
export function audioTheme(): string { return PALETTES[desiredEra()]!.name }
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
function tone(freq: number, at: number, duration: number, peak: number, type: OscillatorType, channel: keyof AudioMix): void {
  if (!context || !buses || voices >= 72 || mix[channel] === 0) return
  const c = context, oscillator = c.createOscillator(), envelope = c.createGain()
  voices++
  oscillator.type = type; oscillator.frequency.value = freq
  envelope.gain.setValueAtTime(0, at)
  envelope.gain.linearRampToValueAtTime(peak, at + Math.min(0.03, duration / 4))
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration)
  oscillator.connect(envelope).connect(buses[channel])
  oscillator.start(at); oscillator.stop(at + duration + 0.02)
  oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); voices = Math.max(0, voices - 1) }
}
function air(at: number, duration: number, gain: number, cutoff: number): void {
  if (!context || !buses || !noise || mix.ambience === 0) return
  const source = context.createBufferSource(), filter = context.createBiquadFilter(), envelope = context.createGain()
  source.buffer = noise; source.loop = true
  filter.type = 'lowpass'; filter.frequency.value = cutoff
  envelope.gain.setValueAtTime(0, at)
  envelope.gain.linearRampToValueAtTime(gain, at + duration / 3)
  envelope.gain.linearRampToValueAtTime(0, at + duration)
  source.connect(filter).connect(envelope).connect(buses.ambience)
  source.start(at); source.stop(at + duration)
  source.onended = () => { source.disconnect(); filter.disconnect(); envelope.disconnect() }
}
// A shaped burst of white noise through a moving band: brushes, split flaps
// and jets are all this with different numbers.
function burst(at: number, duration: number, peak: number, from: number, to: number, q: number, channel: keyof AudioMix, attack = 0.004): void {
  if (!context || !buses || !hiss || voices >= 72 || mix[channel] === 0) return
  const source = context.createBufferSource(), filter = context.createBiquadFilter(), envelope = context.createGain()
  voices++
  source.buffer = hiss; source.loop = true
  filter.type = 'bandpass'; filter.Q.value = q
  filter.frequency.setValueAtTime(from, at)
  filter.frequency.exponentialRampToValueAtTime(to, at + duration)
  envelope.gain.setValueAtTime(0, at)
  envelope.gain.linearRampToValueAtTime(peak, at + attack)
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration)
  source.connect(filter).connect(envelope).connect(buses[channel])
  source.start(at, (at * 7.3) % 1.5); source.stop(at + duration + 0.02)
  source.onended = () => { source.disconnect(); filter.disconnect(); envelope.disconnect(); voices = Math.max(0, voices - 1) }
}
// A struck bell: a fundamental with two quieter, faster-fading partials. The
// cabin chime, and the bright end of every good-news cue.
function bell(midi: number, at: number, duration: number, peak: number): void {
  tone(hz(midi), at, duration, peak, 'sine', 'effects')
  tone(hz(midi) * 2.01, at, duration * 0.5, peak * 0.3, 'sine', 'effects')
  tone(hz(midi) * 3.02, at, duration * 0.22, peak * 0.14, 'sine', 'effects')
}
function schedule(): void {
  if (!context || document.hidden || context.state !== 'running' || muted) return
  if (nextBeat < context.currentTime - 0.5) nextBeat = context.currentTime + 0.05
  while (nextBeat < context.currentTime + 0.3) {
    if (beat % 16 === 0) {
      const nextEra = desiredEra()
      if (nextEra !== era && buses) {
        buses.music.gain.setTargetAtTime(0, nextBeat, 0.12)
        buses.music.gain.setTargetAtTime(mix.music, nextBeat + 0.4, 0.6)
        era = nextEra
      }
    }
    const palette = PALETTES[era]!, step = 60 / palette.bpm
    const section = Math.floor(beat / 32) % 12, bar = Math.floor(beat / 4)
    const chord = palette.chords[(Math.floor(bar / 2) + Math.floor(section / 4)) % palette.chords.length]!
    const state = getSession()?.state, airline = state?.airlines[viewSeat()]
    const tense = Boolean(airline && (airline.cash < (airline.history.at(-1)?.costs ?? 0) || (airline.history.at(-1)?.profit ?? 0) < 0))
    const root = palette.root + (tense ? -3 : 0)
    if (beat % 8 === 0) for (const note of chord.slice(0, 3)) tone(hz(root + note + 12), nextBeat, step * 5, 0.035, 'sine', 'music')
    const low = palette.bass[beat % 4]
    // Off the first beat the bass steps back, or four to the bar would plod.
    if (low !== null && low !== undefined) tone(hz(root + chord[low]! - (root + chord[low]! < 45 ? 0 : 12)), nextBeat, step * (palette.bass[(beat + 1) % 4] === null ? 1.9 : 0.95), beat % 4 === 0 ? 0.09 : 0.06, 'triangle', 'music')
    // A breathing phrase every fourth section prevents a relentless melody.
    if (section % 4 !== 3) {
      const phrase = palette.phrases[(section + Math.floor(bar / 8)) % Math.max(1, palette.phrases.length)]
      // An arpeggio climbs an octave in every other section.
      const n = palette.arp ? chord[palette.arp[beat % palette.arp.length]!]! - (section % 2 ? 0 : 12) : beat % 2 === 0 ? phrase![Math.floor(beat / 2) % phrase!.length]! : null
      if (n !== null) {
        tone(hz(root + n + 24), nextBeat, step * (era === 0 ? 1.5 : era === 3 || era === 5 ? 2.4 : 0.8), 0.045, palette.tone, 'music')
        if (era === 0 || era === 3 || era === 5) tone(hz(root + n + 36), nextBeat, step * 0.4, 0.008, 'sine', 'music')
      }
    }
    if (era >= 2 && beat % 4 === 0) tone(55, nextBeat, 0.14, 0.12, 'sine', 'music')
    if (tense && beat % 2 === 1) tone(hz(root - 12), nextBeat, 0.15, 0.045, 'triangle', 'music')
    // Percussion by era: brushes, soft shaker, then hats on the off-beat.
    if (section > 0) {
      if (era === 0 && beat % 4 === 2) burst(nextBeat, 0.22, 0.03, 2600, 4200, 0.7, 'music', 0.05)
      if (era === 0 && beat % 4 === 3) burst(nextBeat + step * 0.66, 0.08, 0.018, 3400, 3000, 0.9, 'music', 0.01)
      if (era === 1 && beat % 2 === 1) burst(nextBeat, 0.09, 0.022, 5200, 4600, 1.2, 'music')
      if (era >= 2 && beat % 4 === 2) burst(nextBeat, 0.13, 0.04, 1900, 1500, 0.8, 'music')
      if (era >= 2 && beat % 2 === 1) burst(nextBeat + step / 2, 0.045, 0.02, 7600, 7200, 1.4, 'music')
    }
    if (beat % 32 === 0) air(nextBeat, step * 24, 0.13, 260)
    if (beat % 16 === 8) { tone(720, nextBeat, 0.018, 0.045, 'triangle', 'ambience'); tone(510, nextBeat + 0.04, 0.018, 0.03, 'triangle', 'ambience') }
    nextBeat += step; beat = (beat + 1) % 384
  }
}
export function unlockScore(): void {
  if (typeof AudioContext === 'undefined' || document.hidden || muted) return
  if (!context) {
    context = new AudioContext()
    master = context.createGain(); master.gain.value = muted ? 0 : LEVEL
    const compressor = context.createDynamicsCompressor()
    compressor.threshold.value = -16; compressor.ratio.value = 5
    master.connect(compressor).connect(context.destination)
    duck = context.createGain(); duck.connect(master)
    buses = { music: context.createGain(), ambience: context.createGain(), effects: context.createGain() }
    for (const key of ['music', 'ambience', 'effects'] as const) { buses[key].gain.value = mix[key]; buses[key].connect(key === 'music' ? duck : master) }
    // A soft, filtered echo gives the keys space without muddying alerts.
    const delay = context.createDelay(1), echo = context.createGain(), filter = context.createBiquadFilter()
    delay.delayTime.value = 0.28; echo.gain.value = 0.16; filter.frequency.value = 2000
    buses.music.connect(delay).connect(filter).connect(echo).connect(duck)
    noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
    const samples = noise.getChannelData(0); let seed = 271828, previous = 0
    for (let i = 0; i < samples.length; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; previous = 0.94 * previous + 0.06 * ((seed >>> 0) / 2147483648 - 1); samples[i] = previous }
    hiss = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
    const white = hiss.getChannelData(0)
    for (let i = 0; i < white.length; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; white[i] = (seed >>> 0) / 2147483648 - 1 }
    era = desiredEra(); nextBeat = context.currentTime + 0.05
    transport = setInterval(schedule, 150)
  }
  if (!transport) transport = setInterval(schedule, 150)
  if (!muted) void context.resume().then(schedule).catch(() => {})
}
export function suspendScore(): void {
  if (transport) clearInterval(transport)
  transport = null
  if (context) void context.suspend().catch(() => {})
}
export function disposeScore(): void {
  if (transport) clearInterval(transport)
  transport = null
  if (context) void context.close().catch(() => {})
  context = null; master = null; buses = null; duck = null; noise = null; hiss = null; voices = 0
}
// Each cue is a small gesture, written as what it sounds like. Times are
// seconds from now; every voice goes through the effects slider.
const CUES: Record<string, (at: number) => void> = {
  // One split flap line turning over.
  flap: (at) => { for (let i = 0; i < 9; i++) burst(at + i * 0.024 + (i % 3) * 0.004, 0.02, 0.075 - i * 0.005, 2400 + (i % 4) * 350, 1500, 1.6, 'effects', 0.001) },
  // Spool up, roll, and away: the quarter leaving the ground.
  takeoff: (at) => {
    burst(at, 2.8, 0.13, 260, 1500, 0.7, 'effects', 1.1)
    burst(at + 0.2, 2.4, 0.03, 1900, 3600, 5, 'effects', 0.9)
    tone(58, at, 2.2, 0.09, 'triangle', 'effects')
  },
  // The cabin chime: ding, dong.
  slots: (at) => { bell(79, at, 0.9, 0.1); bell(75, at + 0.28, 1.1, 0.1) },
  delivery: (at) => { burst(at, 0.9, 0.05, 900, 240, 0.8, 'effects', 0.25); bell(72, at + 0.35, 0.7, 0.09); bell(79, at + 0.5, 1, 0.09) },
  route: (at) => { burst(at, 0.05, 0.12, 700, 300, 0.9, 'effects', 0.001); tone(96, at, 0.12, 0.16, 'sine', 'effects'); bell(76, at + 0.12, 0.6, 0.08); bell(83, at + 0.24, 0.9, 0.08) },
  // The till: a click of the drawer and two coins.
  profit: (at) => { burst(at, 0.05, 0.08, 1200, 700, 1, 'effects', 0.001); bell(88, at + 0.06, 0.5, 0.07); bell(93, at + 0.13, 0.9, 0.07) },
  deficit: (at) => { tone(hz(50), at, 0.5, 0.12, 'triangle', 'effects'); tone(hz(46), at + 0.18, 0.8, 0.12, 'triangle', 'effects') },
  incursion: (at) => { for (const [i, n] of [55, 55, 51].entries()) { tone(hz(n), at + i * 0.15, 0.22, 0.11, 'triangle', 'effects'); tone(hz(n + 12), at + i * 0.15, 0.12, 0.04, 'sine', 'effects') } },
  loss: (at) => { bell(67, at, 0.4, 0.07); bell(62, at + 0.16, 0.7, 0.07) },
  achievement: (at) => { for (const [i, n] of [76, 81, 85, 88].entries()) bell(n, at + i * 0.09, 0.9, 0.09); burst(at + 0.3, 0.9, 0.02, 5200, 8200, 2, 'effects', 0.2) },
  victory: (at) => {
    for (const [i, chord] of [[60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79, 84]].entries()) for (const n of chord) {
      tone(hz(n), at + i * 0.26, i === 3 ? 2 : 0.34, 0.06, 'triangle', 'effects'); if (i === 3) bell(n + 12, at + 0.8, 1.8, 0.035)
    }
  },
  defeat: (at) => { for (const [i, n] of [57, 53, 50, 45].entries()) tone(hz(n), at + i * 0.3, i === 3 ? 1.8 : 0.6, 0.11, 'triangle', 'effects') },
  tap: (at) => burst(at, 0.018, 0.035, 1700, 1100, 1.4, 'effects', 0.001),
  // A broadsheet shaken open and folded back.
  paper: (at) => { for (const [i, t] of [0, 0.07, 0.19, 0.25].entries()) burst(at + t, 0.11, 0.05 - i * 0.008, 2600 + i * 500, 5200 - i * 700, 0.8, 'effects', 0.02) },
  // Two rings of a desk telephone: a pair of small bells, struck fast.
  ring: (at) => { for (const start of [0, 0.42]) for (let i = 0; i < 7; i++) tone(i % 2 ? 1320 : 1108, at + start + i * 0.04, 0.05, 0.028, 'triangle', 'effects') },
  // A spray gun across a panel.
  spray: (at) => burst(at, 0.42, 0.045, 5200, 7000, 0.9, 'effects', 0.06),
  // Two knocks of a gavel, and the room it is in.
  gavel: (at) => { for (const [d, v] of [[0, 1], [0.19, 0.8]] as const) { tone(196, at + d, 0.09, 0.22 * v, 'triangle', 'effects'); tone(392, at + d, 0.05, 0.08 * v, 'sine', 'effects'); burst(at + d, 0.04, 0.12 * v, 1400, 600, 1.2, 'effects', 0.001) } },
  // A town band as the building rises, then fireworks a long way off, on the
  // beat of the ones on screen.
  opening: (at) => {
    for (const [i, chord] of [[60, 64, 67], [62, 65, 69], [64, 67, 72], [67, 72, 76, 79]].entries()) for (const n of chord) tone(hz(n), at + 0.7 + i * 0.36, i === 3 ? 1.5 : 0.36, 0.045, 'triangle', 'effects')
    for (let i = 0; i < 7; i++) { const t = at + 2.2 + i * 0.42; burst(t, 0.5, 0.12 - (i % 3) * 0.025, 190, 70, 0.8, 'effects', 0.004); burst(t + 0.12, 0.6, 0.016, 5200, 2600, 1.4, 'effects', 0.05) }
  },
  // Ink on a signed contract.
  stamp: (at) => { tone(82, at, 0.14, 0.2, 'sine', 'effects'); burst(at, 0.05, 0.1, 500, 260, 0.9, 'effects', 0.001); burst(at + 0.22, 0.05, 0.02, 1800, 1400, 1, 'effects', 0.004) },
}
// Inside a cabin: the band goes quiet and the engines take over. Returns the
// way out.
export function holdMusic(): () => void {
  if (!context || !buses || !noise || !duck) return () => {}
  const c = context, out = duck, source = c.createBufferSource(), filter = c.createBiquadFilter(), hum = c.createGain()
  source.buffer = noise; source.loop = true
  filter.type = 'lowpass'; filter.frequency.value = 520
  hum.gain.value = 0; hum.gain.setTargetAtTime(0.5, c.currentTime, 1.2)
  source.connect(filter).connect(hum).connect(buses.ambience)
  source.start()
  cabins++
  out.gain.setTargetAtTime(0.35, c.currentTime, 0.4)
  return () => {
    cabins--
    out.gain.setTargetAtTime(1, c.currentTime, 0.5)
    hum.gain.setTargetAtTime(0, c.currentTime, 0.2)
    source.stop(c.currentTime + 1.2)
    source.onended = () => { source.disconnect(); filter.disconnect(); hum.disconnect() }
  }
}
// Texture never ducks the music or holds back the cue that follows it.
const TEXTURE = new Set(['flap', 'tap', 'paper', 'ring', 'spray', 'stamp'])
export function playCue(name: string): void {
  if (!context || context.state !== 'running' || muted || document.hidden) return
  const cue = CUES[name]
  if (!cue) return
  if (TEXTURE.has(name)) { cue(context.currentTime + 0.005); return }
  const priority = name === 'victory' || name === 'defeat' || name === 'achievement' || name === 'opening'
  if (!priority && context.currentTime - lastEffect < 0.35) return
  lastEffect = context.currentTime
  if (duck) { duck.gain.cancelScheduledValues(context.currentTime); duck.gain.setTargetAtTime(0.4, context.currentTime, 0.04); duck.gain.setTargetAtTime(cabins ? 0.35 : 1, context.currentTime + 0.6, 0.3) }
  cue(context.currentTime + 0.01)
}

export function resumeScore(): void {
  if (context && !muted && !document.hidden) {
    if (!transport) transport = setInterval(schedule, 150)
    void context.resume().then(schedule).catch(() => {})
  }
}
