// The people across the table. Every rival airline has a boss with a face, a
// style and something to say when it matters. Presentation only: who they are
// is a stateless hash of the career's seed and the airline's name, and what
// they say is read from public events, so replays and saves show the same
// people without the engine knowing they exist.

import { getTitle } from '../data/titles'
import { AIRPORT_LOTS } from '../data/airports'
import { getCity, pairKey, type Region } from '../data/cities'
import { landmarkInText } from '../data/landmarks'
import { getProject } from '../data/projects'
import { getScenario } from '../data/scenarios'
import type { Airline, GameEvent, GameState } from '../engine'
import { lotsHeld } from '../engine/airports'
import type { RivalCampaign } from '../engine/types'
import { objectiveScoreAt } from '../engine/queries'
import { fnv1a } from '../engine/rng'

export type Mood = 'calm' | 'smug' | 'cross' | 'warm'

export interface Look {
  skin: string
  hair: string
  style: number // 0..7, see BossPortrait
  glasses: boolean
  beard: number // 0 none, 1 moustache, 2 full
  jacket: string
  tie: string
}

export interface Boss {
  name: string
  style: string
  look: Look
}

const SKIN = ['#f3cfae', '#e6b48c', '#d59a6d', '#b97c51', '#8f5a3a', '#6d4129'] as const
const HAIR = ['#1d1a1d', '#3a2519', '#6b4326', '#a5713a', '#d5b06a', '#8d9298', '#d9dcdc', '#7c2f1d'] as const
const JACKET = ['#24394f', '#3b3347', '#2e443c', '#4b3631', '#39404a', '#5a2f3a'] as const
const TIE = ['#d87457', '#ebc588', '#6fb7c4', '#b6cf6d', '#c98bd0', '#e8e2d0'] as const

// Founding carriers, cast by hand: name, then skin, hair, style, glasses, beard.
const FOUNDERS: Record<string, readonly [string, number, number, number, boolean, number]> = {
  'Albion Airways': ['Rosalind Ashcombe', 0, 6, 4, false, 0],
  'Pacific Crown': ['Kenji Moriwaki', 1, 0, 1, true, 0],
  'Condor Sur': ['Beto Cavalcanti', 3, 0, 7, false, 1],
  'Atlantic Global': ['Hank Delacroix', 0, 4, 3, false, 1],
  'Nippon Star': ['Haruka Senda', 1, 0, 6, false, 0],
  'Liberty Air': ['Dale Rusk', 1, 5, 2, false, 1],
  'Crown Pacific': ['Naoko Ishimaru', 0, 0, 4, true, 0],
  EuroJet: ['Lucien Vauquelin', 1, 2, 0, true, 0],
  'Gulf Crown': ['Samira Al-Nuaimi', 2, 1, 5, false, 0],
  'Liberty Global': ['Marcus Whitlock', 5, 0, 1, false, 2],
  EuroConnect: ['Greta Lindqvist', 0, 4, 6, true, 0],
  'Vega Blue': ['Chip Navarro', 2, 2, 3, false, 0],
  'Archipelago Air': ['Farid Iskandar', 3, 0, 0, false, 1],
  'Falcon Gulf': ['Hessa Al-Mazrouei', 2, 0, 6, false, 0],
  'Great Lakes Air': ['Walt Brannigan', 0, 5, 2, true, 1],
  'Indus Blue': ['Vikram Rathore', 3, 0, 1, false, 2],
  'Kaiser Luft': ['Ottilie Brandt', 0, 7, 5, true, 0],
}

const NAMES: Record<Region, readonly [readonly string[], readonly string[]]> = {
  na: [['June', 'Walt', 'Dolores', 'Theo', 'Marguerite', 'Ray'], ['Castellan', 'Okafor', 'Brannigan', 'Tremblay', 'Holloway', 'Reyes']],
  sa: [['Inês', 'Rafael', 'Catalina', 'Tomás', 'Luz', 'Joaquim'], ['Barroso', 'Quintero', 'Echeverri', 'Montalvo', 'Prado', 'Salvatierra']],
  eu: [['Astrid', 'Fergus', 'Paola', 'Emil', 'Colette', 'Pavel'], ['Van Houten', 'Marchetti', 'Novák', 'Lindgren', 'Duchamps', 'Kovač']],
  me: [['Layla', 'Omar', 'Yasmin', 'Tariq', 'Noor', 'Kemal'], ['Haddad', 'Rahimi', 'Demirel', 'Sabbagh', 'Nasser', 'Aydın']],
  af: [['Amina', 'Kwame', 'Zanele', 'Tendai', 'Wanjiru', 'Idris'], ['Mensah', 'Dlamini', 'Odhiambo', 'Bekele', 'Diallo', 'Nkosi']],
  as: [['Mei', 'Arjun', 'Soo-jin', 'Bayani', 'Lakshmi', 'Hiro'], ['Tanaka', 'Raman', 'Seo', 'Santos', 'Wongsakul', 'Leung']],
  oc: [['Matilda', 'Angus', 'Tui', 'Bronte', 'Lachlan', 'Aroha'], ['Fairweather', 'Ngata', 'Mackellar', 'Parata', 'Carmody', 'Wilde']],
}

const STYLES: Record<string, readonly string[]> = {
  balanced: ['Reads every page of the accounts, then acts.', 'Patient, tidy, hard to surprise.'],
  price_war: ['Thinks a full plane at half price beats a half-full one.', 'Never met a fare that could not be cut.'],
  premium: ['Believes the champagne pays for itself.', 'Tastes the coffee on every inaugural flight.'],
  fortress: ['Owns the home airport and means to keep it.', 'Builds walls first, then runways.'],
}

// What each announced campaign is called on screen.
const CAMPAIGN_NAMES: Record<RivalCampaign['kind'], string> = { price: 'Price war', premium: 'Service push', defend: 'Home defence', expand: 'Expansion drive', recover: 'Belt-tightening', raid: 'Raid' }
export function campaignTitle(c: RivalCampaign): string {
  return `${CAMPAIGN_NAMES[c.kind]} ${c.pair ? `on ${c.pair.replace('-', '–')}` : `at ${c.city}`}`
}

const pick = <T,>(list: readonly T[], h: number): T => list[h % list.length]!

// The low bits of FNV track each other between similar keys: stir them, or
// every bun comes in the same brown.
const hasher = (who: string) => (key: string): number => {
  const x = fnv1a(`${who}|${key}`)
  return Math.imul(x ^ (x >>> 15), 2246822519) >>> 8
}
type Face = readonly [skin: number, hair: number, style: number, glasses: boolean, beard: number]
const faceFrom = (h: (key: string) => number): Face => [h('skin') % SKIN.length, h('hair') % HAIR.length, h('style') % 8, h('glasses') % 3 === 0, h('beard') % 5]
const lookOf = ([skin, hair, style, glasses, beard]: Face, h: (key: string) => number, cast = false): Look => ({
  skin: SKIN[skin]!, hair: HAIR[hair]!, style, glasses,
  // Only the short styles ever carry a moustache or beard.
  beard: beard <= 2 && (cast || style <= 2) ? beard : 0,
  jacket: pick(JACKET, h('jacket')), tie: pick(TIE, h('tie')),
})

export function bossOf(state: Pick<GameState, 'seed'>, airline: Pick<Airline, 'name' | 'hq' | 'personality'>): Boss {
  const h = hasher(`${state.seed}|boss|${airline.name}`)
  const [first, last] = NAMES[getCity(airline.hq).region]
  // An authored boss looks the same in every career.
  const cast = FOUNDERS[airline.name]
  const [name, skin, hair, style, glasses, beard] = cast ?? [
    `${pick(first, h('first'))} ${pick(last, h('last'))}`, ...faceFrom(h),
  ]
  return {
    name,
    style: pick(STYLES[airline.personality] ?? STYLES['balanced']!, h('line')),
    look: lookOf([skin, hair, style, glasses, beard], h, cast !== undefined),
  }
}

// Somebody on a management team, or hoping to be. Their id is the same for
// everyone who meets them, so a face never changes between screen and paper.
export function execPerson(state: Pick<GameState, 'seed'>, id: string): Pick<Boss, 'name' | 'look'> {
  const h = hasher(`${state.seed}|staff|${id}`)
  const [first, last] = NAMES[pick(Object.keys(NAMES) as Region[], h('from'))]
  // Two people on one year's market never share a name: the later one, by
  // place, goes by the next surname along.
  const [, year, place] = /^(\d+)-(\d)$/.exec(id) ?? []
  const taken = Array.from({ length: Number(place ?? 0) }, (_, i) => execPerson(state, `${year}-${i}`).name)
  let surname = h('last')
  const name = () => `${pick(first, h('first'))} ${pick(last, surname)}`
  while (taken.includes(name())) surname++
  return { name: name(), look: lookOf(faceFrom(h), h) }
}

export interface BossWord { airline: number; text: string; mood: Mood }

export type Topic = 'agreed' | 'betrayed' | 'sold' | 'caught' | 'asking' | 'raid' | 'moved_in' | 'price' | 'invaded' | 'overtook' | 'overtaken' | 'restructured' | 'entered' | 'bought' | 'recover' | 'built' | 'took_title' | 'lost_title' | 'poach' | 'auction_won' | 'auction_lost' | 'landmark'

const LINES: Record<Topic, Record<string, readonly string[]>> = {
  raid: {
    balanced: ['Your {pair} numbers are public, you know. We ran them twice. We are coming.'],
    price_war: ['{pair}? Lovely route. It will be lovelier at half the fare.', 'Enjoy {pair} while it lasts. Our tickets go on sale soon.'],
    premium: ['{pair} deserves better than what you serve on it. We intend to help.'],
    fortress: ['We rarely leave home. For {pair}, we will make an exception.'],
  },
  moved_in: {
    balanced: ['There is room for two on {pair}. For now.', 'We start flying {pair} today. May the better timetable win.'],
    price_war: ['First flight on {pair} went out full. Yours?', 'Good news for {pair}: competition. Good news for travellers, anyway.'],
    premium: ['Our first {pair} service left on time, with linen.', 'We have brought proper seats to {pair}. Do drop by.'],
    fortress: ['{pair} belongs in our network. We are only correcting the map.'],
  },
  price: {
    balanced: ['We would rather not fight over {pair}. But we will.'],
    price_war: ['Every {pair} fare is coming down. Tell your accountants to sit.', 'I had the {pair} price list reprinted. Smaller numbers.'],
    premium: ['Even we can discount {pair} when provoked.'],
    fortress: ['You came for {pair}. The fares there are about to hurt.'],
  },
  took_title: {
    balanced: ['{pair}. We had it circled in the plan, and here it is.', '{pair} suits us, I think. Thank you for looking after it.'],
    price_war: ['{pair} is mine now. I am having it painted on everything.', 'Heard about {pair}? Of course you did.'],
    premium: ['{pair} has come to a good home. It will want a better frame.'],
    fortress: ['{pair} goes over our front door. Come and look, if they let you in.'],
  },
  lost_title: {
    balanced: ['Enjoy {pair}. My board has asked when we get it back.'],
    price_war: ['You took {pair}? I had only just ordered the hats.', 'Keep {pair} warm for me.'],
    premium: ['{pair}, to you. How the standards have slipped.'],
    fortress: ['There is a pale patch on our wall where {pair} hung. I look at it every day.'],
  },
  invaded: {
    balanced: ['So you want {pair} too. Noted.'],
    price_war: ['You, on {pair}? Brave. I admire brave.', 'Welcome to {pair}. Mind the fares, they bite.'],
    premium: ['Your aeroplane parked next to ours on {pair}. Ours looked better.'],
    fortress: ['{pair} is ours. You will find that out one quarter at a time.'],
  },
  overtook: {
    balanced: ['We passed you this quarter. Nothing personal, just arithmetic.'],
    price_war: ['Check the table. That is us, above you.', 'They said cheap could not win. They were looking at your side of the table.'],
    premium: ['The view from above you is charming.'],
    fortress: ['Slow and steady, and now ahead of you.'],
  },
  overtaken: {
    balanced: ['Well flown. We will be checking your sums.'],
    price_war: ['Ahead of us? Enjoy it. I am sharpening the pencil.'],
    premium: ['A good quarter for you. One must be gracious. Once.'],
    fortress: ['You have the lead. We have the patience.'],
  },
  restructured: {
    balanced: ['The creditors were understanding. We are still flying.'],
    price_war: ['A little bankruptcy never hurt anyone. Seats from tomorrow, cheaper than ever.'],
    premium: ['A smaller airline, and a better one. We are not finished.'],
    fortress: ['We have pulled back to the walls. Come and try them.'],
  },
  entered: {
    balanced: ['New airline, old ambitions. Pleased to meet you.', 'We are small today. Look again in a year.'],
    price_war: ['Hello! We will be charging less than you.', 'New here. Big plans, tiny fares.'],
    premium: ['We noticed nobody was doing this properly.'],
    fortress: ['We are starting with one airport. All of it.'],
  },
  bought: {
    balanced: ['A fair price. Look after my crews.'],
    price_war: ["Sold! Don't you dare raise the fares."],
    premium: ['Keep the china. It was never yours to break.'],
    fortress: ['You bought the walls. I hope you like the draught.'],
  },
  built: {
    balanced: ['We opened our {pair} today, on budget. Do come and see how it is done.'],
    price_war: ['Our {pair} is open. It paid for itself in cheaper seats, or it will.'],
    premium: ['Our {pair} opened this morning. There was a string quartet.'],
    fortress: ['Our {pair} is finished. One more reason not to try us at home.'],
  },
  agreed: {
    balanced: ['Good. I will have it typed up before you change your mind.', 'Agreed. It is a pleasure when the sums work for both of us.'],
    price_war: ['Done. Do not tell my drivers I was reasonable.', 'You have a deal. I am as surprised as you are.'],
    premium: ['Agreed. I shall have someone send flowers.', 'Splendid. We must do this over dinner next time.'],
    fortress: ['Very well. The gate is open, for you.', 'Agreed. My word is as good as my walls.'],
  },
  betrayed: {
    balanced: ['I see. I will remember this, and so will my board.'],
    price_war: ['Ha! And they call me ruthless. You will pay for that one.'],
    premium: ['How very disappointing. Do not call again for a while.'],
    fortress: ['You gave your word. We do not forget that here.'],
  },
  sold: {
    balanced: ['They are yours from today. We were not using them well.'],
    price_war: ['Sold. That is a lot of cheap seats you just paid for.'],
    premium: ['Take them, with our compliments. And your cheque, naturally.'],
    fortress: ['A long way from home, those. You are welcome to them.'],
  },
  caught: {
    balanced: ['My lawyers advise me never to have met you.'],
    price_war: ['Who kept the minutes? Who keeps MINUTES?'],
    premium: ['We shall say it was a wine tasting. Are you writing this down? Do not write this down.'],
    fortress: ['I told you to talk outside. Walls I trust. Yours have ears.'],
  },
  asking: {
    balanced: ['I have a proposal, and the arithmetic to go with it.', 'Hear me out. This is good for both of us.'],
    price_war: ['Do not laugh. I am here to make peace, or something like it.', 'You and me, five minutes, no lawyers.'],
    premium: ['I thought we might come to a civilised arrangement.', 'I was just saying what a shame it is that we never talk.'],
    fortress: ['I do not often leave home. Let us make it worth the trip.', 'You have been a decent neighbour. Let us put it in writing.'],
  },
  // Here {pair} is the first name of whoever they are after.
  poach: {
    balanced: ['I have offered {pair} a job. I thought you should hear it from me, and not from the empty desk.', 'We costed {pair}. Then we costed not having {pair}. So here I am.'],
    price_war: ['I never overpay for anything. For {pair}, I am making an exception.', '{pair} has seen my offer. I had it written on a ticket.'],
    premium: ['{pair} dined with us on Thursday. We talked about everything except you.', 'One hears that {pair} is wasted where {pair} is.'],
    fortress: ['We do not hire outsiders. {pair} would be the first.', 'There is a desk by the window with the name {pair} on it already.'],
  },
  auction_won: {
    balanced: ['We paid what it was worth. I checked twice.', 'A fair price, fairly won. You should try it.'],
    price_war: ['I spent money. Me. I need to sit down.', 'Most expensive thing I ever bought, and I own an airline.'],
    premium: ['Good things go to those who can afford them.', 'You were bidding too? How sweet.'],
    fortress: ['It was always coming home.', 'Next time, bring a bigger envelope.'],
  },
  auction_lost: {
    balanced: ['Our model said nobody would go that high. We are replacing the model.', 'Congratulations. I hope it was worth it. I have a chart that says otherwise.'],
    price_war: ['You overpaid! Tell me you overpaid.', 'I would have gone higher, but I was not going to.'],
    premium: ['I let you have it. That is what I am telling people.', 'Enjoy it. We would have done it with better curtains.'],
    fortress: ['I will remember this one.', 'You have it. For now.'],
  },
  // Here {pair} is what the player has given a city: "an opera house".
  landmark: {
    balanced: ['I went to see it. I took my hat off, and I do not know why.', 'You spent all that on {pair}, and it earns you nothing on paper. I have started to doubt the paper.'],
    price_war: ['You gave away {pair}. For free. I need you to explain it to me slowly.', 'I hear it is lovely. I hear it cost more than my fleet.'],
    premium: ['We flew over for the opening. I wept a little. Tell nobody.', 'So you have taste after all. One had wondered.'],
    fortress: ['A person who builds {pair} means to stay. I understand that.', 'My grandchildren will ask who built it. I will have to tell them.'],
  },
  recover: {
    balanced: ['We are tightening belts. It will not last.'],
    price_war: ['Fine. Perhaps some of those fares were a little low.'],
    premium: ['We are resting. Do not mistake it for retreat.'],
    fortress: ['Drawbridge up. We will wait this out.'],
  },
}
const MOODS: Record<Topic, Mood> = { agreed: 'warm', betrayed: 'cross', sold: 'calm', caught: 'cross', asking: 'calm', raid: 'smug', moved_in: 'smug', price: 'cross', invaded: 'cross', overtook: 'smug', overtaken: 'cross', restructured: 'cross', entered: 'calm', bought: 'cross', recover: 'cross', built: 'smug', took_title: 'smug', lost_title: 'cross', poach: 'smug', auction_won: 'smug', auction_lost: 'cross', landmark: 'warm' }

export function bossLine(state: Pick<GameState, 'seed' | 'turn'>, airline: Pick<Airline, 'id' | 'name' | 'personality'>, topic: Topic, pair = ''): BossWord {
  const lines = LINES[topic][airline.personality] ?? LINES[topic]['balanced']!
  const text = pick(lines, fnv1a(`${state.seed}|word|${state.turn}|${airline.name}|${topic}`))
  return { airline: airline.id, text: text.replaceAll('{pair}', pair.replace('-', '–')), mood: MOODS[topic] }
}

// The one thing a rival would say about the quarter that just resolved, or
// null: most quarters nobody calls, which is why it lands when they do.
export function wordOfTheQuarter(state: GameState, events: readonly GameEvent[], seat: number): BossWord | null {
  const me = state.airlines[seat]
  if (!me) return null
  const rival = (id: number) => (id !== seat && state.airlines[id]?.controller === 'rival' ? state.airlines[id]! : null)
  const mine = new Set(me.routes.map((r) => pairKey(r.from, r.to)))
  const say = (id: number, topic: Topic, pair?: string): BossWord | null => {
    const airline = rival(id)
    return airline ? bossLine(state, airline, topic, pair) : null
  }
  for (const e of events) if (e.type === 'rival_acquired' && e.airline === seat) {
    const word = say(e.target, 'bought')
    if (word) return word
  }
  for (const e of events) if (e.type === 'cartel_fined' && e.airline === seat) {
    const word = say(e.rival, 'caught')
    if (word) return word
  }
  for (const e of events) if (e.type === 'route_opened' && mine.has(pairKey(e.from, e.to))) {
    const word = say(e.airline, 'moved_in', `${e.from}-${e.to}`)
    if (word) return word
  }
  // A landmark opens a handful of times in a career. Whoever flies there says so.
  for (const e of events) if (e.type === 'landmark_opened' && e.airline === seat) {
    const others = state.airlines.filter((a) => rival(a.id) && !a.bankrupt)
    const local = others.find((a) => a.routes.some((r) => r.from === e.city || r.to === e.city))
    const word = local ? say(local.id, 'landmark', landmarkInText(e.landmark)) : null
    if (word) return word
  }
  const running = events.some((e) => e.type === 'quarter_report')
  if (!running) return null
  // Campaigns named this quarter start on the turn now being planned.
  for (const topic of ['raid', 'price'] as const) for (const a of state.airlines) {
    const c = a.campaign
    if (a.bankrupt || !c || c.kind !== topic || c.fromTurn !== state.turn || !c.pair || !mine.has(c.pair)) continue
    const word = say(a.id, topic, c.pair)
    if (word) return word
  }
  for (const e of events) if (e.type === 'airline_entered') {
    const word = say(e.airline, 'entered')
    if (word) return word
  }
  for (const e of events) if (e.type === 'airline_restructured') {
    const word = say(e.airline, 'restructured')
    if (word) return word
  }
  // The race: only a change of order between the two of you is worth a call.
  const objective = getScenario(state.scenario).objective
  if (me.history.length > 4) for (const a of state.airlines) {
    if (a.bankrupt || !rival(a.id) || a.history.length < 5) continue
    const gap = (back: number) => objectiveScoreAt(a, objective.kind, a.history.length - back) - objectiveScoreAt(me, objective.kind, me.history.length - back)
    const now = gap(0), before = gap(1)
    if (now > 0 && before <= 0) return say(a.id, 'overtook')
    if (now < 0 && before >= 0) return say(a.id, 'overtaken')
  }
  for (const e of events) if (e.type === 'title_won' && (e.from === seat || (e.airline === seat && e.from !== undefined))) {
    const word = e.from === seat ? say(e.airline, 'took_title', getTitle(e.title).name) : say(e.from!, 'lost_title', getTitle(e.title).name)
    if (word) return word
  }
  for (const a of state.airlines) {
    if (!a.bankrupt && a.campaign?.kind === 'recover' && a.campaign.fromTurn === state.turn) {
      const word = say(a.id, 'recover')
      if (word) return word
    }
  }
  // An overhaul shop is worth a phone call; a first shed is not.
  for (const e of events) if (e.type === 'project_opened' && e.stage > 1) {
    const word = say(e.airline, 'built', getProject(e.project).stages[e.stage - 1]!.name.toLowerCase())
    if (word) return word
  }
  return null
}

// How they pick up the phone, by how they feel about you.
const HELLOS: Record<'cold' | 'polite' | 'warm', Record<string, readonly string[]>> = {
  cold: {
    balanced: ['You have two minutes. The meeting is about you.'],
    price_war: ['Calling to surrender? No? Then be quick.'],
    premium: ['Ah. You. I had hoped it was the florist.'],
    fortress: ['We have nothing to discuss while you are on our routes.'],
  },
  polite: {
    balanced: ['Good morning. What can we do for each other?', 'I have your numbers in front of me. Go on.'],
    price_war: ['Talk fast, long distance is expensive.', 'You again. What is it going to cost me?'],
    premium: ['How good of you to call. Tea is on its way.', 'I can give you until the soup.'],
    fortress: ['This is unusual. Speak plainly and we will get along.', 'You found our number. That took some doing.'],
  },
  warm: {
    balanced: ['Always glad when it is you. What are we building today?'],
    price_war: ['My favourite competitor! What do you need?'],
    premium: ['I was hoping you would ring. How is the family?'],
    fortress: ['For you, the door is open. What is on your mind?'],
  },
}
// ...unless you own part of their home airport, which comes up first.
const LANDLORD: Record<'share' | 'half', Record<string, readonly string[]>> = {
  share: {
    balanced: ['I see you own a piece of {city} now. My landing fees send their regards.'],
    price_war: ['So part of what I pay in {city} goes to you? Enjoy it. It is not much.'],
    premium: ['A shareholder in {city}. Perhaps you could do something about the carpets.'],
    fortress: ['You bought into {city}. That is my front door you are standing in.'],
  },
  half: {
    balanced: ['Half of {city} is yours, so I suppose I am calling my landlord. What is it?'],
    price_war: ['You own half my airport and you want something else?'],
    premium: ['My landlord, on the telephone. {city} was quieter before you.'],
    fortress: ['I built my house in {city} and you bought the ground under it. Speak.'],
  },
}
export function callLine(state: Pick<GameState, 'seed' | 'turn' | 'airlines'>, airline: Airline, seat: number): BossWord {
  const standing = airline.standing?.[seat] ?? 0, key = standing < -8 ? 'cold' : standing < 25 ? 'polite' : 'warm'
  const home = airline.hq, caller = state.airlines[seat], lots = caller ? lotsHeld(caller, home) : 0
  const lines = lots === 0 ? HELLOS[key] : LANDLORD[lots >= AIRPORT_LOTS ? 'half' : 'share']
  const text = pick(lines[airline.personality] ?? lines['balanced']!, fnv1a(`${state.seed}|call|${state.turn}|${airline.name}`))
  return { airline: airline.id, text: text.replaceAll('{city}', getCity(home).name), mood: key === 'cold' ? 'cross' : key === 'warm' ? 'warm' : 'calm' }
}

// The last word of a career, from the best of the rivals: gracious or not.
const ENDINGS: Record<'beaten' | 'winner', Record<string, readonly string[]>> = {
  beaten: {
    balanced: ['We ran the numbers three times. You won. Congratulations.'],
    price_war: ['You beat us, and you charged more. I will never understand it.'],
    premium: ['Well played. I am sending a case of something good. Do let it breathe.'],
    fortress: ['Our walls held. You simply built a bigger city outside them.'],
  },
  winner: {
    balanced: ['A good race. We kept better books, that is all.'],
    price_war: ['Told you. A full plane at half price. Come and work for me.'],
    premium: ['You were a worthy opponent. Your coffee was not.'],
    fortress: ['We never left home, and home turned out to be enough.'],
  },
}
export function endingWord(state: Pick<GameState, 'seed'>, airline: Pick<Airline, 'id' | 'name' | 'personality'>, won: boolean): BossWord {
  const lines = ENDINGS[won ? 'beaten' : 'winner']
  return { airline: airline.id, text: pick(lines[airline.personality] ?? lines['balanced']!, fnv1a(`${state.seed}|ending|${airline.name}`)), mood: won ? 'cross' : 'smug' }
}

// What a rival's boss would tell you if you rang today — the standing line on
// their card, read from their current public campaign.
export function standingWord(state: GameState, airline: Airline, seat: number): BossWord | null {
  if (airline.bankrupt) return null
  const c = airline.campaign
  const pair = c?.pair
  const shared = pair !== undefined && state.airlines[seat]!.routes.some((r) => pairKey(r.from, r.to) === pair)
  const steady = { turn: c?.fromTurn ?? 0, seed: state.seed }
  if (c?.kind === 'raid' && shared) return bossLine(steady, airline, 'raid', pair)
  if (c?.kind === 'price' && shared) return bossLine(steady, airline, 'price', pair)
  if (c?.kind === 'recover') return bossLine(steady, airline, 'recover')
  return null
}
