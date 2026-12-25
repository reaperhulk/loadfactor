// The post: one letter a quarter from someone who flew. Every complaint and
// compliment is about something true of the route it names, so the letter is
// also a hint. Words are picked by a stateless hash; a reload brings the same
// envelope.
import { getAircraftType } from '../data/aircraft'
import { distanceKm, getCity } from '../data/cities'
import type { GameState, Route } from '../engine'
import { fnv1a } from '../engine/rng'

export interface Letter { kind: string; routeId: number; happy: boolean; text: string; from: string; city: string; cityId: string }

const NAMES: Record<string, readonly string[]> = {
  na: ['R. Whitaker', 'D. Okafor', 'L. Castellano', 'J. Tremblay', 'M. Yazzie', 'C. Delgado'],
  sa: ['A. Figueiredo', 'V. Quispe', 'L. Aranda', 'C. Restrepo', 'M. Bianchi'],
  eu: ['A. Moreau', 'H. Lindqvist', 'P. Kowalska', 'G. Ferrante', 'S. Vogel', 'T. Ashworth'],
  af: ['N. Mensah', 'K. Dlamini', 'F. El-Sayed', 'W. Kamau', 'O. Adeyemi'],
  me: ['L. Haddad', 'R. Farahani', 'Y. Demir', 'S. Al-Mansoori', 'N. Peretz'],
  as: ['K. Tanaka', 'P. Raman', 'H. Nguyen', 'W. Chan', 'S. Park', 'A. Santoso'],
  oc: ['B. Fraser', 'T. Ngata', 'E. Papadakis', 'J. Whelan'],
}

const LINES: Record<string, { happy: boolean; weight: number; text: readonly string[] }> = {
  cancelled: { happy: false, weight: 9, text: [
    'My flight to {there} was cancelled. The one after it was also cancelled. I am writing from the terminal, where I now know everyone by name.',
    'I was told an aircraft for {there} was “on its way”. So, I am told, is spring.',
    'Kindly keep a spare aeroplane somewhere near {here}. I should be happy to help you look for one.'] },
  soldout: { happy: false, weight: 6, text: [
    'I have tried for three weeks to buy a seat to {there}. Please either fly more often or tell me who I have to marry.',
    'Every flight to {there} is full. My sister has had the baby, and it is walking.',
    'The gentleman at your desk laughed when I asked for a seat to {there}. Not unkindly.'] },
  empty: { happy: true, weight: 6, text: [
    'I had the row to myself all the way to {there}, and the one in front, and the one behind. Delightful. Are you quite all right?',
    'There were more crew than passengers on the {there} flight. I was offered lunch four times and accepted three.'] },
  dear: { happy: false, weight: 5, text: [
    'For what you charge to {there} I expected at least to be allowed to steer.',
    'The view on the way to {there} was very fine. At that price I looked at all of it.'] },
  cheap: { happy: true, weight: 4, text: [
    'I paid less to fly to {there} than to park at {here}. I do not understand your business and I hope nobody explains it to you.',
    'At these fares I now visit my mother in {there} every month. She has asked me to ask you to put them up.'] },
  squeezed: { happy: false, weight: 5, text: [
    'It is a long way to {there} with one’s knees behind one’s ears. Your cabin was designed by someone who posts letters for a living.',
    'By the time we reached {there} the person beside me and I were engaged, there being no other explanation for our position.'] },
  spartan: { happy: false, weight: 4, text: [
    'The meal service to {there} was a biscuit. I kept the wrapper as a souvenir. It was the better half.',
    'I asked for a blanket somewhere over the way to {there} and was given an encouraging look.'] },
  luxury: { happy: true, weight: 4, text: [
    'I have stayed in worse hotels than your cabin to {there}. I tried to extend my booking and had to be helped off.',
    'The cheese trolley came round twice before {there}. Please thank whoever fought for the second trolley.'] },
  tired: { happy: false, weight: 5, text: [
    'The aeroplane to {there} was older than my son, who is at university. It has better manners, but it rattles more.',
    'There is an ashtray on your {type} that I believe I last used myself. Do consider a newer one.'] },
  shiny: { happy: true, weight: 5, text: [
    'I took your new {type} to {there} and spent the flight pressing buttons. Several of them did things.',
    'My daughter would like you to know that the new {type} is “the best one”, and that she has seen eleven.'] },
  transfer: { happy: true, weight: 3, text: [
    'I changed planes at {here} with nine minutes to spare. My suitcase did it in eight. My compliments to the suitcase people.',
    'Two flights, one ticket, and a passable sandwich at {here} between them. I shall come this way again.'] },
  regular: { happy: true, weight: 2, text: [
    'I left my hat on the {there} flight. Your crew posted it back with a card signed by everybody. It is a very ordinary hat.',
    'Your captain pointed out the lights of {there} as we came in, and the whole cabin leaned over to see. I had forgotten to be frightened.',
    'I proposed somewhere on the way to {there}. The answer was yes. The bubbly was warm, but one cannot have everything.'] },
}

export function letterOf(state: GameState, seat: number): Letter | null {
  const me = state.airlines[seat]!, last = me.history.at(-1)
  if (!last) return null
  const roll = (key: string, n: number) => fnv1a(`${state.seed}|post|${last.turn}|${key}`) % n
  const found: { kind: string; route: Route; type: string }[] = []
  for (const route of me.routes) {
    if (route.lastPax <= 0) continue
    const km = distanceKm(route.from, route.to), craft = me.fleet.filter((a) => a.routeId === route.id)
    const type = craft[0] ? getAircraftType(craft[0].type).name : 'aeroplane'
    const add = (kind: string) => found.push({ kind, route, type })
    const ops = last.operations?.routes.find((r) => r.routeId === route.id)
    if (ops && ops.cancelled * 20 > ops.scheduled) add('cancelled')
    if (route.lastMarket?.full && route.lastMarket.unserved * 10 > route.lastPax) add('soldout')
    if (route.lastLoadFactorBp < 5000 && route.history.length > 2) add('empty')
    if (route.fareLevel > 0) add('dear')
    if (route.fareLevel < 0) add('cheap')
    if (km > 3500 && craft.some((a) => a.cabin === 1)) add('squeezed')
    if (km > 2500 && route.serviceLevel === 1) add('spartan')
    if (route.serviceLevel === 3) add('luxury')
    if (craft.some((a) => a.ageQuarters >= 72)) add('tired')
    if (craft.length > 0 && craft.every((a) => a.ageQuarters <= 3) && route.history.length > 1) add('shiny')
    if (route.lastTransferPax * 5 > route.lastPax && (route.from === me.hq || route.to === me.hq)) add('transfer')
    add('regular')
  }
  if (!found.length) return null
  // First what the letter is about, by weight, then who has cause to write it.
  const kinds = [...new Set(found.map((f) => f.kind))].sort()
  let at = roll('kind', kinds.reduce((sum, k) => sum + LINES[k]!.weight, 0))
  const kind = kinds.find((k) => (at -= LINES[k]!.weight) < 0)!
  const cause = found.filter((f) => f.kind === kind), { route, type } = cause[roll('route', cause.length)]!
  // Transfers are always written from the hub they changed at.
  const flip = kind === 'transfer' ? route.to === me.hq : roll('end', 2) === 1
  const here = getCity(flip ? route.to : route.from), there = getCity(flip ? route.from : route.to), line = LINES[kind]!
  // The writer lives at one end of the route.
  const home = roll('home', 2) ? here : there, names = NAMES[home.region] ?? NAMES['eu']!
  return {
    kind, routeId: route.id, happy: line.happy, from: names[roll('name', names.length)]!, city: home.name, cityId: home.id,
    text: line.text[roll('text', line.text.length)]!.replaceAll('{here}', here.name).replaceAll('{there}', there.name).replaceAll('{type}', type),
  }
}
