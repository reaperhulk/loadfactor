# Load Factor

An airline business simulation inspired by Aerobiz Supersonic. Build a connected
network, choose your fleet, compete for passengers and keep the treasury healthy
through fuel shocks, recessions and changing aviation eras.

[Play Load Factor](https://langui.sh/loadfactor/).

The simulation is deterministic and runs without a browser. A career records its
scenario, seed, rules/content versions and commands. Saves, replays, multiplayer
turn links, bot playtesting and golden tests all use that same record. Existing
unversioned careers keep their original rules; new careers use rules 18. Rules 1 to 17 retain their original deterministic behavior. Rules-2 solo careers can opt into improved operations in Fleet policy.

## Playing

```bash
npm ci
npm run dev     # http://localhost:5173
```

- **Start your first flight.** The starter card launches The Jet Age, and the
  empty map points to two launch comparisons on your Desk.
- **Found an airline.** Choose a name, livery and home airport. Play solo, pass
  the device among two to four players, or exchange turn links in a duel.
- **Learn the first three quarters.** The operations desk proposes a first
  market, flags financial or fleet problems, and points to decisions you can make.
- **Understand the result.** Approved forecasts survive save/load. Quarterly reports explain revenue and cost differences, and route analysis identifies capacity, season, startup and service issues with changes to preview.
- **Plan before committing.** Compare aircraft and schedules when opening a
  route. The Routes workbench stages multiple fare, service and frequency changes,
  previews full company profit and cash, and commits them as one undoable action.
  A shared plan tray carries drafts across the Desk, map, adviser, route inspector
  and expansion tools; invalid batches never apply partially.
  Its stress test adds 20% to the fuel index and reduces the demand index by 10%.
  The Network adviser proposes individual improvements, respects locked fares, service and frequencies, and recalculates combined effects before one undoable apply. Expansion comparisons rank feasible launches by company profit or the scenario objective, include connecting traffic, and carry the selected aircraft and schedule into launch review.
- **Plan around commitments.** Company → Outlook compares buying, leasing,
  replacement or waiting over four/eight quarters, with known deliveries, checks,
  debt, contract expiry and a headwind case. Advice supports the scenario goal,
  profit, passenger growth, connections, efficiency or resilience and a cash floor.
- **See the network working.** Route and city inspectors expose passenger paths,
  competing carriers, constrained legs and uncarried potential demand. Highlight
  a journey on the map; rules-4 careers also retain actual last-quarter paths.
  Fleet → Operations shows a 13-week calendar and previews check timing,
  standby bases and shared rotations before staging the change.
- **Compete for passengers.** Business, leisure and budget passengers weigh
  price, service and schedule differently. Direct flights and viable one-stop
  itineraries compete for the same origin/destination demand across airlines.
  Route dossiers compare fare, service and closure choices with connecting
  traffic included. Passenger totals count boardings; a connection uses two legs.
- **Build a useful hub.** Every route must touch your existing network. Airport
  slots are rented, with a queue and published expansion programmes. Coordinated
  arrival banks improve connections but add costs and depend on reliability.
- **Fly the new types first.** The catalog runs from the Convair 240 to the
  Boom Overture, with something new every few years in every era. A year before each
  type enters service its maker looks for a launch customer: pay now, 10% under
  list, to be first in the world with it, and accept that one programme in
  three runs late.
- **Read the post.** One passenger writes each quarter, and what they say about
  the fares, the seats, the delays or the cheese is true of the route they flew.
- **Open a second home.** When one head office cannot run it all, found a base
  in a city where you have built a real hub: it shares the management load and
  wins over the locals.
- **Manage the metal.** Order, lease or buy used aircraft; choose cabins, share
  an airframe between two routes, keep standby cover and book preventive
  maintenance. Repairs now remove hours or days, with reserve hours and compatible standby aircraft covering disrupted flights. Book 7–10-day checks, choose reserve hours and optional paid recovery in Fleet policy and aircraft details. Fleet commonality changes upkeep. Replacement plans preview costs
  and keep the old aircraft working until its successor arrives.
- **Race a field that fights back.** Rules-5 rivals are already flying when you
  arrive, open new markets as their fleets grow, keep the footholds their
  networks can use, and raid your most profitable route: a raid names the pair
  and the airport it still needs a quarter ahead, then queues there and opens
  it at a discount. A rival that stumbles is recapitalized against the field,
  an empty seat draws an entrant sized to the leader, and a dominant leader
  draws a state-backed carrier. Price wars go to the fare floor. An announced
  raid on your market is named on the Desk and drawn on the map. Everyone's
  brain now counts the overhead of one more route before opening it.
- **Answer the world.** Every four quarters something asks a question: settle a
  ground-crew strike or lose a quarter of flights at your hub, buy a production
  slot that delivers next quarter, take a liquidation lot of used aircraft
  before your strongest rival does, or sign bilateral rights that keep rivals
  off one pair for two years. World events land about twice as often, runway
  works and currency crises join the deck, and every new aircraft type is
  announced on the day it goes on sale: its seats carry extra appeal for its
  first two years.
- **Price for the route, and hear the news first.** A discount below the
  standard fare brings new leisure and budget travellers into a market, and the
  top fare sheds real demand, so the right fare depends on the route. Business
  travellers pay for full service and a premium cabin; beach and budget
  routes do not, so service and cabin are per-route decisions too. Every world
  event is announced a quarter before it lands, and the plan is priced with it.
  Hedge before the news (the fuel desk prices most of an announced shock into
  a new contract), cover half your burn or all of it, or take the question the
  news puts on your desk: an official-carrier deal before the Games where you
  have seats to sell, or a government airlift through a regional crisis.
- **Spend the treasury.** Pay an airport to bring its next building programme
  forward to next quarter and take half of it. A takeover buys the rival's
  cash and its overdraft, but new carriers are protected for two years from
  everyone, and a small rival is for sale only while it is losing money. The
  aircraft lines take four new-build orders a quarter. Every route result now
  says why: how many wanted the pair, your share, who took the rest, whether
  travellers were turned away for lack of seats, and the largest flying cost.
- **Know what could move the number.** The planned profit shows a likely range
  beside the point forecast: one step of the fuel and demand walks, events
  ending before the quarter flies, rivals on your pairs and announced campaigns
  aimed at your markets, each named in the quarter review.
- **Choose a cabin, not a seat count.** A high-density fit sells cheaper seats
  and loses the business and leisure travellers who notice; a premium fit wins
  them and, under rules 7, their fares. Dense pays on budget routes, premium on
  business routes.
- **Paint your fleet.** The paint shop sets a colour, trim, scheme and tail
  emblem that your aircraft wear everywhere. Rivals have liveries of their own,
  and aircraft on order move down the maker's line until they get your paint.
  Every aircraft carries a name from the theme you pick, or one you write.
- **Coast when it is quiet.** From the second year, fly one plan to the year's
  end. The game hands back the controls for any offer, delivery, rival move,
  loss or news that touches your network.
- **Rent out an aircraft.** Orchestras, away supporters, film crews and oil
  crews post three charter jobs every half year. Send an aircraft that fits and
  it earns a fixed fee, fuel paid, until the job is done.
- **Hold a title.** Longest route, most cities, most passengers, busiest route,
  youngest fleet: one airline at a time holds each, keeps it until it is
  beaten, and charges a little more for every ticket while it does.
- **Answer the door.** Once a year somebody has a question: a cat in the cockpit,
  a misprinted fare, a singer with a piano. Every answer pleases somebody.
- **Hang on to your people.** A rival may offer one of your team a better job.
  Match it, or let them go for a fee and some goodwill.
- **Seal an envelope.** Every year and a half the mail contract, an air fair or a
  film’s product placement goes to auction: one bid each, unseen, against rival
  bosses who want some lots more than others.
- **Leave something behind.** Give a city a landmark, from a botanical garden to
  the tallest tower in the world. It draws visitors for good, and costs a fortune.
- **Keep the airline.** When an era ends and the score is settled, a solvent
  airline can fly on, five years at a time. The verdict stands either way.
- **Set yourself a house rule.** No loans and no leases, twelve aircraft at most,
  every route home: one promise for a whole career, with a badge for winning it.
- **Take the window seat.** Ride along on any route, from its page:
  the real terrain below, the sun where it would be, your paint on the wing, and
  a captain who knows what is out of the left-hand side.
- **Fill your passport.** Every city any of your airlines lands in adds an ink
  stamp to the passport on the start screen, and it carries over between careers.
- **Print your route map.** Postcards and the end of a career both offer the
  network as a ticket-office poster, saved as a picture.
- **Play for a medal.** Beating the target and finishing first is bronze. Silver
  and gold ask for more, and the goal bar aims at the next one all career.
- **Read all about it.** Each quarter closes with a newspaper front page written
  from what actually happened, above the result and what moved it.
- **Talk to your rivals.** Every rival boss has an opinion of you. Call one to
  agree a truce, a codeshare or a risky understanding on fares, or to buy
  airport slots it does not use. Win one over and you can buy the whole airline.
  Break your word and they remember.
- **Build the company.** Six projects of three stages each (an engineering
  base, a crew academy, a home terminal, a cargo division, a reservations
  computer, a flyers' club) turn idle cash into lower bills, more travellers or
  new income. One is under construction at a time, each opens for good, and the
  home airfield on the Projects page grows with them. Rivals build as well.
- **Pick your fight.** Rivals come standard, gentle or fierce. Gentle ones are
  poorer, and reaching the target is enough to win, for a bronze medal. Fierce
  ones are richer and fly fuller, and beating them marks the medal.
- **Own the airport.** Once you fly somewhere, its city will sell you up to half
  of the airport, a tenth at a time. Shares pay from what every airline and
  passenger spends there, rise and fall with the traffic, and put your slot
  requests first when you own half. Buy into a rival's home and they mind.
- **Hire the people who run it.** Three seats at your table and nine jobs that
  want one: a fuel buyer, a chief engineer, a network planner, a head of
  partnerships and more. Four new people look for work each year, the page says
  what each would be worth to your network, and they improve, ask for more and
  retire as the years pass.
- **See the world at once.** Thirty major cities are labeled at world view, and
  the map's "Unserved demand" lens draws the richest markets nobody flies from
  your network, thicker where more demand goes unmet.
- **Read the competition.** Rivals announce sustained campaigns that respond to
  cash pressure, repeated losses and contested markets. Dossiers distinguish
  observed evidence from announced intent. Customer preference grows gradually
  from the price, service, schedule and reliability passengers actually experience. The planning
  calendar shows upcoming opportunities, aircraft introductions, airport
  programmes and deliveries. Board offers have decision deadlines and continuing
  obligations; declining is a valid choice.
- **Read the whole ledger.** Route contribution excludes company fixed costs.
  Reports reconcile it with airline profit, while forecasts also show cash after
  debt payments. Forecasts hold current world conditions and rival schedules fixed;
  future deliveries, disruptions and competitor moves can change the outcome.

Six long careers follow the Jet Age, Oil Crisis, Deregulation, Open Skies,
Low-Cost Wars and The Long Way Back. Their objectives are net worth, cumulative
profit, passenger boardings, connecting boardings, lifetime load factor and
distance flown (in passenger-kilometres) respectively. Load-factor
careers also require 1.5 million boardings and three active routes to qualify;
from rules 6 they also need at least half the seats of the median competitor.

Ten shorter mandates use the full simulation. Under rules 5 a mandate is won
on its own bar; the long eras are races against the field. Rules 7 raised the
bars (a bot that only parked aircraft could clear the Turnaround):

| Mandate | Length | Challenge |
| --- | --- | --- |
| The Turnaround | 16 quarters | Restore profitability with an aging fleet and debt |
| Atlantic Crossing | 20 quarters | Build a long-haul operation from London |
| Sixteen Quarters of Oil | 16 quarters | Earn profits with fuel starting at 160% |
| Fortress Hub | 24 quarters | Grow connecting traffic through an established hub |
| Faster Than the Sun | 20 quarters | Make two Concordes pay from Paris |
| Island Time | 20 quarters | Tie the islands together from Manila |
| Full House | 16 quarters | Sell 80% of every seat against three discounters |
| Queen of the Skies | 20 quarters | Fly two retired jumbos as far as they will go |
| Over the Andes | 20 quarters | Build something worth $150M from Bogota |
| Savanna Star | 20 quarters | Make Nairobi the place to change planes |

The daily challenge is one of these a day, on a seed everyone shares. The start
screen keeps your best flight of each day and a week's log in your browser, and
copies a one-line result to share.

Concise quiet-quarter reports are optional in Display settings. The first three
quarters, decisions, disruptions, losses and large swings still show the full
report. No quarter advances automatically. Optional map diagnostics report the
actual device's frame intervals; see [performance and validation](PERFORMANCE.md)
for reproducible algorithm and browser workloads.

## Your workspace

Four persistent destinations keep navigation, cash, objectives and quarter review
on screen: **Desk** for prioritized decisions and upcoming commitments,
**Network** for the map, routes, airports and postcards, **Fleet** for owned aircraft,
orders and the market, and **Company** for finance, rivals and reports.

Routes and aircraft use compact comparison lists with focused inspectors. Search by
aircraft, airport code or city name, clear empty searches, and pin route names while
scrolling expanded metrics. Route
fare, service and frequency edits show company profit and ending cash before one
undoable apply. Quarter review warns about unapplied drafts. New routes show
“Not flown yet”; actual results and next-quarter forecasts are labeled separately.
Desktop uses a navigation rail and adjacent inspectors; mobile uses bottom
navigation, full-width inspectors and catalog cards. List filters, scroll and
map position survive workspace navigation. Landscape phones use a compact rail, and
touch tablets get the same generous targets as phones. Review, launch and report
actions remain visible while their content scrolls.

Every workspace shares one quarter draft. The plan tray previews combined profit
and cash, removes individual changes, and applies a validated batch with one undo.
The adviser can target scenario progress, passengers, connections, efficiency or
reliability while retaining a chosen cash reserve. Company → Outlook compares
four/eight quarters of known commitments, including replacement deliveries and
debt payments, under baseline and adverse conditions; it never predicts hidden
random draws or future rival decisions.

Every one of the 164 cities has its own travel poster, drawn from shapes in
`src/ui/posterArt.ts` and specified in one line each in `src/ui/posters.ts`. It
heads the route planner and the airport inspector, and the first flight to a city
adds its postcard to Network → Postcards, stamped with the quarter.

## Sound, display and controls

Original generative music follows six era palettes and responds to financial
pressure. **Sound mix** controls music, terminal ambience and effects separately;
Mute silences everything. Audio starts after a gesture and suspends when hidden.

**Display** offers larger text, reduced motion and lower map traffic density.
Motion follows the device preference by default. Map colors directly select
ownership, load factor, route margin or season; metric lines also use patterns.
Reports and launch dialogs support keyboard focus and Escape. On phones, city
and route inspectors fill the workspace and keep their own scrolling area.

Space or E opens quarter review; 1–6 selects a panel; Escape closes the current overlay
or selection; Ctrl/Cmd+Z undoes a planning action. Shortcuts stay out of form
controls. Saves are automatic, with export/import and visible recovery when
browser storage is unavailable. One visit online is enough
to play every page offline: the game downloads the rest of itself in the
background a few seconds after it opens.

## Testing and profiling

```bash
npx playwright install --with-deps chromium webkit
npm test                   # Vitest watch mode
npm run test:unit          # engine, replay, accounting, balance and offline contracts
npm run test:e2e           # Chromium plus desktop/mobile WebKit coverage
npm run check              # lint, types, unit tests, build and startup-size budget
npm run ci                 # complete local gate, including browser tests
npm run goldens:update     # accept an intentional current-rules balance change
npx vite-node tools/profile-planning.ts
npx vite-node tools/profile-decisions.ts
npx vite-node tools/balance-report.ts experiment 6 /tmp/balance.json
```

The rules-11 release matrix is in
[fixtures/balance-v11-report.json](fixtures/balance-v11-report.json) (earlier:
[rules 10](fixtures/balance-v10-report.json),
[rules 9](fixtures/balance-v9-report.json),
[rules 8](fixtures/balance-v8-report.json),
[rules 7](fixtures/balance-v7-report.json),
[rules 6](fixtures/balance-v6-report.json)): fourteen
scenarios, four held-out seeds and six policies. Independent CI seeds guard
survival, winnability, runaway growth and the doctrine race: the reference bot
wins most Jet Age and Oil Crisis seeds and every mainstream doctrine wins some.
The historical rules-2 matrix remains in
[fixtures/balance-v2-report.json](fixtures/balance-v2-report.json), and the
rules-1 to rules-6 golden fixtures remain separate.

The browser's developer harness is `window.__harness`: `getState()`,
`dispatch(command)`, `endQuarter()`, `newGame(scenario, seed)`, `getReplay()` and
`reset()`. See [CLAUDE.md](CLAUDE.md) for architecture rules and
[PLAN.md](PLAN.md) for the design. [IMPLEMENTATION.md](IMPLEMENTATION.md) tracks
the improvement programme and its validation.

## Deploying

CI checks each push and pull request. The build reports the eager JavaScript
bundle's gzip size and guards the map chunk; the shell itself is not gated.
Chromium covers the complete browser suite; WebKit covers planning,
responsive layouts, preferences and hot-seat recovery, with separate phone runs.
On `main`, Pages receives the exact checked build artifact only after all checks
and browser tests pass. Enable GitHub Pages with GitHub Actions as its source.
