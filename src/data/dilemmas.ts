// Dilemmas (rules 16): somebody from the airline comes to the desk with a
// question no spreadsheet answers. Every answer pleases somebody and costs
// something, and leaving it alone is allowed.
//
// {city} is a city the airline flies to, {hub} its home.

// Basis points throughout: `cash` of last quarter's ticket sales, the three
// kinds of passenger of their regard for the airline (it fades like any other
// habit; `everyone` is all three), `trust` of a reputation that can only be lost.
// `rivals` is points of standing.
export interface DilemmaEffects { cash?: number; business?: number; leisure?: number; budget?: number; everyone?: number; trust?: number; rivals?: number }
export interface DilemmaAnswer extends DilemmaEffects {
  label: string
  after: string
  // Instead of a sure thing: the chance it goes well, and what each way means.
  gamble?: { chanceBp: number; good: DilemmaEffects; bad: DilemmaEffects; badAfter: string }
}
export interface Dilemma { id: string; from: string; title: string; text: string; answers: readonly [DilemmaAnswer, DilemmaAnswer] }

export const DILEMMA_FROM_TURN = 5
export const DILEMMA_EVERY = 4 // one in each year of the career, on a quarter that varies
export const DILEMMA_OPEN_QUARTERS = 2

export const DILEMMAS: readonly Dilemma[] = [
  { id: 'cat', from: 'Cabin crew', title: 'The cat from {city}', text: 'A cat stowed away from {city} and the crew have made her First Officer. The health inspector would like a word with whoever is in charge.', answers: [
    { label: 'Put her on the posters', leisure: 350, business: -150, after: 'She now gets more post than you do. Most of it is fish.' },
    { label: 'Find her a home with a captain', business: 150, everyone: 50, after: 'The captain reports that she runs the house. The inspector left with a photograph.' }] },
  { id: 'uniforms', from: 'Cabin crew', title: 'A question of trousers', text: 'The uniforms are nine years old and so is the joke about them. A designer in {city} has sent sketches. So has a firm that makes overalls.', answers: [
    { label: 'Hire the designer', cash: -100, business: 400, leisure: 100, after: 'There is a queue at the gate, and some of the people in it are not even flying.' },
    { label: 'Order the hard-wearing ones', cash: -30, budget: 300, business: -100, after: 'They cannot be creased, stained or, it turns out, set on fire.' }] },
  { id: 'piano', from: 'Reservations', title: 'One singer, one piano', text: 'A singer you have certainly heard of wants to fly to {city} with a grand piano, and does not want to be parted from it.', answers: [
    { label: 'Load the piano', cash: -60, leisure: 400, after: 'Somewhere over the coast there was a concert. Row 30 threw flowers. Nobody knows where they got flowers.' },
    { label: 'One seat, like everybody else', budget: 300, business: -100, after: 'The singer flew in 23B, shared a sandwich, and wrote a song about it.' }] },
  { id: 'cello', from: 'Lost property', title: 'The missing cello', text: 'A famous cellist landed in {city}. The cello did not. The concert is on Friday, and the newspapers have the story.', answers: [
    { label: 'Send an aircraft to look for it', cash: -80, everyone: 120, business: 200, after: 'It was in the hold of a crop duster. The cellist played an encore for your baggage handlers.' },
    { label: 'Trust the system', after: 'It was on the next flight all along. You look very wise.', gamble: { chanceBp: 5000, good: { business: 250, leisure: 100 }, bad: { business: -300, trust: -200 }, badAfter: 'The system sent it to {hub}, then to {city}, then to a zoo. The concert was for solo triangle.' } }] },
  { id: 'chef', from: 'Catering', title: 'The chef will see you now', text: 'A chef from {city} with two stars and no patience would like to rewrite the menu. The current menu is a roll.', answers: [
    { label: 'Give the chef the kitchen', cash: -90, business: 450, budget: -150, after: 'Passengers have asked whether the flight could take the long way round.' },
    { label: 'Make it a very good roll', cash: -20, budget: 250, leisure: 100, after: 'It is warm now. There is butter. Grown adults have written to say thank you.' }] },
  { id: 'rest', from: 'The pilots', title: 'One more night in {city}', text: 'The crews want an extra night of rest in {city} before they turn round. They look like people who want an extra night of rest.', answers: [
    { label: 'Give them the night', cash: -70, everyone: 200, after: 'Everybody is on time, awake and slightly sunburnt.' },
    { label: 'Throw them a party instead', cash: -20, after: 'It was a very good party. Morale is the highest anyone has measured.', gamble: { chanceBp: 5000, good: { everyone: 120, leisure: 100 }, bad: { trust: -350 }, badAfter: 'It was a very good party. Nobody was fit to fly until Tuesday.' } }] },
  { id: 'reporter', from: 'The press office', title: 'A reporter in the jump seat', text: 'A reporter wants to spend a week behind the scenes and write down whatever happens. Things do happen.', answers: [
    { label: 'Open every door', after: 'Four pages, with pictures, and the word “lovely” twice.', gamble: { chanceBp: 6000, good: { business: 250, leisure: 250, budget: 250 }, bad: { business: -200, leisure: -200, budget: -100 }, badAfter: 'Four pages, with pictures, mostly of the lost luggage room.' } },
    { label: 'Lunch, and a tour of the lobby', cash: -10, business: 120, after: 'A short, polite piece. It praises the lobby.' }] },
  { id: 'hospital', from: 'A children’s ward', title: 'Forty children and the sea', text: 'A hospital in {hub} has forty children who have never seen the sea, and asks if you know anybody with an aeroplane.', answers: [
    { label: 'Fly them, and tell nobody', cash: -40, everyone: 150, leisure: 100, after: 'The crew came back with sand in everything. Somebody told somebody, as somebody always does.' },
    { label: 'Fly them, and bring photographers', cash: -40, leisure: 400, business: -150, after: 'The pictures went everywhere. The children thought the photographers were very funny.' }] },
  { id: 'misprint', from: 'Reservations', title: 'A decimal point went missing', text: 'This morning’s newspapers offer your seats to {city} at a tenth of the price. The telephones have been ringing since six.', answers: [
    { label: 'Honour every ticket', cash: -120, budget: 500, leisure: 200, after: 'They will tell their grandchildren. More to the point, they will tell their neighbours.' },
    { label: 'Apologise, and offer half price', cash: -40, budget: 150, business: 100, after: 'Sensible, fair and quickly forgotten. The proofreader has been moved to a window seat.' }] },
  { id: 'dinner', from: 'Your diary', title: 'The owners’ dinner', text: 'It is your turn to host the other owners. They will come. They always come. They are hoping for the good wine.', answers: [
    { label: 'Open the good wine', cash: -50, rivals: 10, after: 'By midnight three of them had their arms round each other, and one of them had your hat.' },
    { label: 'Make a speech about their fares', budget: 350, rivals: -8, after: 'The public loved it. The dessert was eaten in silence.' }] },
  { id: 'scent', from: 'Marketing', title: 'What should we smell of?', text: 'Marketing would like every cabin to smell of something. They have a consultant, and the consultant has a small wooden box.', answers: [
    { label: 'Open the box', cash: -20, after: 'Cedar and rain. People ask what it is and then buy another ticket to be sure.', gamble: { chanceBp: 5500, good: { business: 300, leisure: 200 }, bad: { business: -200, leisure: -250 }, badAfter: 'It was meant to be “alpine meadow”. The word the passengers use is “goat”.' } },
    { label: 'Open a window', everyone: 50, budget: 100, after: 'Engineering has asked you, kindly, never to say that again. Fresh filters have been fitted.' }] },
  { id: 'tower', from: 'Your oldest captain', title: 'One last fly-past', text: 'After thirty-one years your oldest captain lands for the last time on Sunday, and has asked to go past the tower rather low.', answers: [
    { label: 'Look the other way', leisure: 400, trust: -250, after: 'The tower lost its hat, its coffee and its composure. The whole town was on the roof to see it.' },
    { label: 'A gold watch and a brass band', cash: -20, everyone: 100, after: 'The band could hardly play for crying. Nor could the captain, who does not play.' }] },
  { id: 'storm', from: 'The night desk', title: 'Snowed in at {city}', text: 'Three hundred people are asleep on their coats in {city} and nothing will fly before morning.', answers: [
    { label: 'Hotels for all of them', cash: -70, everyone: 120, business: 250, after: 'One guest has asked if the airline would consider being snowed in again next year.' },
    { label: 'Blankets, soup and a guitar', cash: -10, leisure: 300, business: -200, after: 'Two engagements and a choir. The businessmen would have liked a hotel.' }] },
  { id: 'film', from: 'A film company', title: 'Quiet in the terminal, please', text: 'A film company would like your terminal in {hub} for a month. In the script, the airline is not very good.', answers: [
    { label: 'Take the money', cash: 90, business: -250, after: 'It is a hit. Strangers now ask you whether the wing thing really happened.' },
    { label: 'Ask them to make it a romance', leisure: 300, after: 'They meet at gate four. Couples come from {city} to stand at gate four.' }] },
  { id: 'name', from: 'The office in {city}', title: 'About our name', text: 'It has come to light what the airline’s name means in the slang of {city}. Ticket sales there are up. Nobody can keep a straight face.', answers: [
    { label: 'Repaint everything there', cash: -80, business: 350, after: 'Dignity is restored, at a price per letter you would rather not discuss.' },
    { label: 'Print it on the T-shirts', leisure: 350, budget: 150, business: -250, after: 'The T-shirts sold out in a day. Your mother has asked for an explanation.' }] },
  { id: 'quiet', from: 'Two petitions', title: 'The quiet cabin', text: 'Forty business travellers want a cabin without children. Forty parents would like to meet the forty business travellers.', answers: [
    { label: 'Hang up the curtain', business: 400, leisure: -300, after: 'It is very quiet behind the curtain. In front of it somebody has learned to whistle.' },
    { label: 'Colouring books for everyone', cash: -20, leisure: 350, after: 'The best picture this month is by a bank director, aged 58.' }] },
  { id: 'bingo', from: 'Cabin crew', title: 'Eyes down over the ocean', text: 'A purser has been running bingo on the {city} flight. It is against at least two rules, and it is always full.', answers: [
    { label: 'Bingo on every flight', budget: 400, business: -250, after: 'The record is a full house, two false calls and a proposal.' },
    { label: 'Headphones and a good film', cash: -50, business: 150, leisure: 150, after: 'Everyone laughs at slightly different times. It is rather pleasant to walk through.' }] },
  { id: 'oversold', from: 'The gate at {city}', title: 'Nine tickets too many', text: 'Someone has sold the same nine seats twice, and all eighteen owners are standing at the gate.', answers: [
    { label: 'Pay nine people handsomely', cash: -50, everyone: 150, after: 'There was very nearly a fight over who could stay behind.' },
    { label: 'Draw lots', after: 'It turned into a sort of game show. The losers asked for a rematch.', gamble: { chanceBp: 5000, good: { budget: 300, leisure: 150 }, bad: { trust: -250, business: -150 }, badAfter: 'One of the losers was a judge.' } }] },
]
export const getDilemma = (id: string): Dilemma | undefined => DILEMMAS.find((d) => d.id === id)
