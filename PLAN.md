# Load Factor — Design & Engineering Plan

A web-based airline business simulation inspired by Aerobiz Supersonic (SNES),
with the emphasis shifted further toward route building, fleet strategy, and
business management. The player runs an airline across decades: queue for
airport slots, open routes, buy and assign aircraft, set fares and service
levels, survive fuel shocks and recessions, and out-grow rival airlines to hit
a scenario objective before the clock runs out.

The entire game runs on a pure, deterministic, headless simulation core. A full
playthrough is just `(scenario, seed, commands)` — replays, saves, bot
playtesting, golden tests, and balance fuzzing are all the same mechanism.
This document is the design contract; read it before architectural changes.

---

## 1. Design pillars

1. **Load factor is the game.** The core tension is filling seats profitably:
   capacity vs demand, fare vs volume, frequency vs aircraft utilization.
   Every system should ultimately push the player to think about that ratio.
2. **Decisions, then consequences.** Turn-based quarters: the player plans
   freely with full information about their own airline, commits, and watches
   the quarter resolve. No twitch, no time pressure — a thinking game.
3. **The map is an opponent.** Geography is real: range limits, distance
   economics, and regional demand make route networks a spatial puzzle, not a
   spreadsheet.
4. **Rivals make it a race.** 1–3 AI airlines compete for the same slots and
   passengers. Market share on a city pair is contested through fares,
   service, and frequency.
5. **Deterministic to the bit.** Same scenario + seed + commands ⇒ identical
   state, on every platform, forever. Randomness exists only as seeded streams
   stored in state. This is a gameplay feature (shareable seeds, replays) and
   the foundation of the test strategy.
6. **Everything testable headless.** The UI is a thin shell. Bots can play
   entire careers in CI; the difficulty curve is an asserted contract, not a
   hope.

## 2. Game design

### 2.1 The quarter loop

One turn = one calendar quarter. A scenario spans decades (e.g. 1960–1980 =
80 turns).

**Planning phase** (player acts, nothing resolves):

- Open/close routes between cities where the airline holds slots. A new
  route must touch the airline's network — its HQ or a city it already
  serves. Airlines build networks, never disconnected cherry-picked pairs;
  slot request is therefore a directional expansion decision.
- Set each route's fare level (±2 steps around a distance-based base fare) and
  service level (1–3: no-frills → premium).
- Assign/unassign owned aircraft to routes; order new aircraft (delivered
  after a lag of 2–4 quarters) or cancel an order (the maker keeps a
  deposit); lease, buy used, refit cabins; sell old ones.
- Join an airport's waiting list for slots, leave it, or hand capacity back.
- Take or repay loans.

**Resolution phase** (`endQuarter`, fixed deterministic order — see §3.3):
waiting lists, rival AI turns, deliveries, world economy and events, route
economics for every airline, financials, victory/defeat check. The quarter's
outcomes stream back as `GameEvent`s and land in the quarterly report: per
route pax, load factor, revenue, costs, profit; fleet utilization; market
news.

### 2.2 The economic model (v1)

Integer math throughout (money in $k, distances in km, percentages in basis
points where precision matters).

- **Demand.** Each city has authored ratings (population, business, tourism,
  1–10) and a region. A city pair's base weekly demand uses a gravity-style
  formula: product of city masses, scaled by a distance-band factor (very
  short routes lose to ground transport; medium-haul is the sweet spot;
  ultra-long-haul thins). Global economy index, regional event modifiers, and
  a small per-pair noise term (stateless hash of seed+turn+pair, so draws
  never reshuffle) multiply on top.
- **Capacity & frequency.** An aircraft assigned to a route flies
  `floor(weeklyBlockMinutes / roundTripMinutes)` round trips per week;
  round-trip time comes from distance/speed plus turnaround. Weekly seat
  capacity = Σ seats × round trips × 2 legs.
- **Cabin fits.** Each airframe carries a cabin configuration — high-density
  (more seats, less appeal), standard, or premium (fewer seats, more appeal
  and higher revenue per pax). Refits cost a slice of list price. The
  hardware axis under the soft-product service level.
- **Market share.** Airlines serving the same pair split demand by
  attractiveness weight = f(frequency, cabin, service level, fare level,
  brand). Cheap fares and better service win share but cost margin.
- **Brand.** A per-quarter marketing budget (`set_marketing`, levels 0–3)
  multiplies the airline's share weight on every pair it flies. The spend
  scales with network size and lands in its own cost bucket; rivals hold a
  personality-set level while liquid and go dark when cash thins.
- **Load factor & revenue.** Pax flown = min(share of pair demand adjusted by
  fare elasticity, capacity). Load factor = pax/capacity. Revenue = pax ×
  fare (distance-based base × fare-level multiplier).
- **Seasonality.** Tourism demand peaks in a city's summer quarter and dips
  in its winter (hemisphere by latitude sign, Q3 north / Q1 south), amplitude
  scaling with the tourism rating (`SEASON_TOUR_BP_PER_POINT`). Beach towns
  breathe with the calendar; business capitals barely notice.
- **Spool-up.** A route attaches only part of its demand share for its first
  quarters flown (`ROUTE_SPOOL_BP`, monopoly or contested alike) — travelers
  have to learn it exists. Incumbency is worth something, and a raid takes
  quarters to bite.
- **Connecting traffic.** After direct demand is seated, a share of demand on
  city pairs an airline serves at both ends _without_ a direct flight will
  take a one-stop over the airline's own network: best hub by total distance,
  detour capped, riding only spare seats on both legs, each leg sold at a
  through-fare discount. Hub-and-spoke emerges from real itineraries, not a
  bonus multiplier.
- **Costs.** The airplane and its people are the expensive part; the
  marginal flight is comparatively cheap. Per flight: fuel (burn/km ×
  distance × fuel index), landing fees, flight pay by block time. Per
  aircraft: crew salaries (paid whether it flies or not), ownership or lease,
  maintenance rising with age, admin. Per airline: fixed overhead plus
  quadratic route-count overhead. Per pax: service cost by service level.
  Trimming a schedule saves fuel and fees, never the payroll — capacity
  discipline is a real decision, not a free cost dial.
- **Finance.** Loans have principal and quarterly interest tied to the
  economy; a debt ceiling scales with fleet value. Bankruptcy (cash below
  the failure floor at quarter end for two consecutive quarters) = defeat.

### 2.3 World systems

- **Economy.** A global index (basis points, ~10000 = neutral) follows a
  seeded random walk with mean reversion; fuel price index likewise, plus
  event shocks.
- **Events.** Each quarter can draw world events from an era-weighted deck:
  oil shock, recession, boom, Olympics (host-city demand spike), regional
  conflict (demand collapse), new-aircraft fanfare. Events have durations and
  modifiers; they are announced in the report.
- **Eras & fleet progression.** Aircraft are real airframes (Caravelle, 727,
  DC-8, 747, 767, MD-11…) with gameplay-tuned stats, gated by availability
  windows (piston twins → early jets → widebodies → efficient twins). Old
  types stop being sold, keep flying, and age into maintenance hogs — fleet
  renewal is a strategic drumbeat.
- **Slots.** Airports have genuinely tight capacity, and slots are **rented,
  not auctioned** (`engine/slots.ts`). You pay a one-off fee to join a city's
  waiting list; lists are served in the order they were joined, two slots at a
  time, no earlier than the following quarter. There is no bid, so the decision
  is WHEN to commit rather than how much to spend — and nobody is ever thrown
  off a list: being behind costs time, and leaving refunds the fee in full.
  Every slot held bills every quarter (the home base is exempt), so capacity
  you cannot fly is a standing cost rather than the silent confiscation
  use-it-or-lose-it used to perform; `release_slots` hands it back.
  Rival campaigns are **declared**: a carrier names the authority it will
  court (`slotInterest`) a quarter before it queues there and holds that target
  until it lands, so the map can ring the city and the player can get to the
  list first.
- **Airport building programmes.** Every airport expands on a published
  schedule — a per-city phase over a fixed cadence, derived from a stateless
  hash so the UI can read the calendar arbitrarily far ahead. A full airport is
  therefore a date to plan around, not a wall: wait for the new terminal, or go
  where nobody is queuing.

### 2.4 Scenarios & difficulty

A scenario defines: era window (start year, quarters), starting city/region
per airline, starting cash/fleet/slots, rival count and personalities,
objective, and event-deck weights. A scenario is a **race over a fixed
window**: victory is scored only when the final quarter resolves, and the
player must finish **#1 among the airlines on the scenario metric** (net
worth in scenario 1) _and_ clear an absolute qualifying floor (so limping
past weak rivals is not a win). There is no early exit; bankruptcy loses at
any time. Later scenarios can swap the metric (pax share, regional
dominance) without changing the shape.

The difficulty contract (asserted by balance tests, tuned over milestones):

- A naive bot (opens obvious routes, never adjusts fares) should _fail_ the
  first scenario's objective but survive solvency.
- A competent greedy bot should win the first scenario on most seeds.
- No strategy should be able to 10× the objective (fuzzer's job to find one).

## 3. Engine architecture — a pure, deterministic core

### 3.1 The shape of the engine

- `src/engine/` — pure TypeScript. No DOM, no `Date`, no `Math.random`, no
  I/O, no scheduling (ESLint-enforced). State in, state out.
- `GameState` is plain JSON data: no classes, Maps, functions, or `undefined`
  holes. Mid-game serialize/restore is lossless (proved by tests).
- Three entry points:
  - `newGame(scenarioId, seed)` → `GameState`
  - `applyCommand(state, command)` → `{ state, events }` — validates and
    applies one player action during planning (invalid commands reject with
    an event, never throw).
  - `endQuarter(state)` → `{ state, events }` — resolves the quarter.
- A replay is `(scenarioId, seed, Command[])` where `end_quarter` is itself a
  command. Feeding the log back through the entry points reproduces the game
  bit-for-bit.
- `GameEvent`s are the only observable channel: the UI renders them, tests
  assert on them, the quarterly report is built from them.

### 3.2 Determinism rules (enforced, not aspirational)

1. All randomness flows from seeded xoshiro128** streams stored **in\*\*
   `GameState` (`src/engine/rng.ts`), one substream per subsystem (economy,
   events, rivals, offers) so adding a draw to one never reshuffles
   another. Draws return the next RNG state; nothing mutates.
2. Where per-entity noise would make draw order fragile (route demand noise),
   use stateless hashing of `(seed, turn, key)` instead of a stream.
3. Integer/fixed-point math only. No `Math.sin/cos/pow/exp/log/asin/acos` in
   engine or data — great-circle distances are precomputed into
   `src/data/distances.gen.ts` by `npm run gen:distances` (regenerate when
   cities change; the generator may use any math it likes).
4. Iteration order is stable everywhere: airlines by index, routes/fleet/
   loans by ascending id, city pairs sorted lexicographically. No object-key
   iteration in resolution paths.
5. Real time never enters the engine. Time is the turn counter; the calendar
   is derived presentation.

### 3.3 Quarter resolution order (fixed, documented, tested)

1. Rival AI: each rival (ascending index) generates commands via its policy
   (deterministic, `rivals` stream for tie-breaks) and applies them through
   the same `applyCommand` validator as the player.
2. Aircraft deliveries arrive; orders age.
3. Airport waiting lists are served in queue order while capacity lasts
   (deterministic — no RNG stream).
4. World update: economy index walk, fuel walk, event expiry, new event draw
   (`economy`/`events` streams).
5. Route economics for every airline (pure arithmetic + stateless noise):
   demand → shares → pax per pair, then connecting itineraries over spare
   seats → revenue/costs per route.
6. Financials: service costs, overheads, maintenance, loan interest,
   quarterly cash delta applied.
7. Aging (aircraft quarters), stats history append, solvency and objective
   checks.
8. Slot idle decay (use-it-or-lose-it, HQ exempt), then turn increment.

## 4. Why this architecture serves the tests

Because the engine is a pure function of `(scenario, seed, commands)`:

- any bug report is a replay file;
- golden tests pin entire careers with one hash;
- property tests can hurl thousands of random command sequences at the
  validator, asserting invariants instead of outcomes;
- balance is testable: bots play the scenario in CI and their outcomes are
  asserted as an envelope;
- a fuzzer can search strategy space for curve-breaking builds — findings
  get pinned as regression tests.

## 5. The test harness

- **Unit (Vitest)** — `src/engine/__tests__/`: rng streams, distance data
  integrity, demand model shape, command validation, slot queueing, turn
  resolution accounting (cash deltas reconcile with reported P&L).
- **Determinism (keystone)** — same seed+commands twice ⇒ identical state
  hash; JSON round-trip mid-career ⇒ identical continuation; different seeds
  ⇒ different outcomes.
- **Golden replays** — named bot careers pinned in `fixtures/goldens.json`
  (state hash + headline stats per checkpoint turn). `npm run goldens:update`
  accepts intentional balance changes; the diff must be committed and called
  out.
- **Property-based (fast-check)** — random command sequences never throw,
  never produce NaN/negative-capacity/load-factor>100%; cash ledger always
  reconciles; serialize/restore at random turns is lossless.
- **Balance envelope** — `src/harness/__tests__/balance.test.ts`: the greedy
  bot must win scenario 1 within [X, Y] net worth across the pinned seed set;
  the naive bot must survive but lose. Re-derive numbers when the curve
  intentionally moves.
- **Perf budget** — a full 80-quarter bot career must resolve under a wall
  budget (engine stays fast enough for instant replays and deep fuzzing).
- **E2E (Playwright)** — real UI: start scenario, open a route, end quarter,
  read the report; plus `window.__harness` hooks.
- **Fuzzer (milestone M4)** — seeded evolutionary search over strategy
  genomes (route aggression, fare posture, fleet mix, debt appetite) hunting
  strategies that beat the objective envelope; CI smoke sweep + scheduled
  deep hunt, past finds pinned.

## 6. UI layer

React shell over the headless engine; the UI never mutates state — it calls
`applyCommand`/`endQuarter` through a session wrapper and re-renders.

- **Map view**: SVG equirectangular world map; cities as dots sized by
  demand, routes as great-circle-ish arcs, click city-to-city to open routes.
  (Cities carry lat/lon for presentation; the engine only ever sees the
  precomputed distance table.)
- **Panels**: Routes (fares/service/assignments + last quarter's load
  factors), Fleet (orders, ages, utilization), Airports (slots, rent,
  waiting lists, build schedule), Finance (P&L, loans), Report (event log).
- **End Quarter** button resolves and presents the quarterly report.
- `window.__harness` (dev/e2e): `getState()`, `dispatch(cmd)`,
  `endQuarter()`, `newGame(scenario, seed)`, `getReplay()`, `reset()`.
- Save = `(scenario, seed, command log)` in localStorage; export/import as
  text. Replays are shareable by construction.

## 7. Repo layout

```
src/engine/       pure sim: rng, types, newGame, commands, turn, market,
                  slots, worldEvents, rivals, invariants
src/engine/__tests__/
src/data/         content as data: cities, distances.gen (generated),
                  aircraft, scenarios, events, constants
src/harness/      headless tooling: hash, bots, simulate (+ __tests__)
src/ui/           React shell, SVG map, session, window.__harness
e2e/              Playwright suite
tools/            gen-distances.mjs (authoring-time codegen)
fixtures/         goldens.json
.github/workflows ci.yml (lint+types+unit+build, then e2e), deploy.yml (Pages)
```

Scripts: `dev`, `build`, `test`/`test:unit`, `test:e2e`, `lint`, `typecheck`,
`gen:distances`, `goldens:update`, `check` (full local gate — run before
committing).

## 8. Milestones

- **M0 — Scaffold (this PR).** Toolchain, CI, deploy, purity lint, PLAN.
  Engine steel thread: `newGame` → commands → `endQuarter` with the v1
  economic model, one scenario ("Jet Age", 1960–1980), ~30 cities, 8
  aircraft types, 2 rivals with a simple greedy policy. Harness: hash, naive
  - greedy bots, simulate. Tests: rng, determinism, turn accounting,
    property, goldens. Minimal UI: map, panels, end-quarter report. E2E smoke.
- **M1 — Playable depth.** Fare elasticity tuning, service quality effects,
  slot scarcity pressure, quarterly report UI polish, save/load + replay
  viewer, balance envelope tightened.
- **M2 — Fleet strategy.** Leasing, used-aircraft market, maintenance
  schedules, delivery slots/queues, fuel hedging; era transitions with
  aircraft retirements.
- **M3 — Rivals with teeth.** Rival personalities (hub-fortress, price-war,
  premium), route-level retaliation, slot bidding wars, takeover/merger
  endgame.
- **M4 — The fuzzer.** Strategy-genome evolutionary search, CI smoke sweep,
  scheduled deep hunt, findings pinned as regressions.
- **M5 — Scenario campaign.** 4+ scenarios across eras (1960 Jet Age, 1974
  Oil Crisis, 1985 Deregulation, 2000s LCC wars), unlock chain, achievements,
  daily seed challenge.
- **M6 — Presentation.** Period styling, map polish, sound, PWA install,
  shareable replay links.

**Status:** the full M0–M6 ladder has landed. M5 runs five scenarios (Jet
Age, Oil Crisis, Deregulation, Open Skies, and the 2000s Low-Cost Wars
from Barcelona) with the unlock chain, achievements, the daily seed
challenge, and a hall of fame. M6's presentation layer is in place
(decade-tinted map with real per-era palettes, globe projection, ambient
traffic that wears its metal, sound, PWA, shareable challenge links that
carry a duel target). Systems added beyond the ladder through the
iteration loop: brand/marketing in the share battle, route spool-up with
market memory, hemisphere seasonality, world index history, three save
slots with JSON export/import (finished careers preserved as replayable
records), TSV spreadsheet exports of every comparison table, a
quarter-archive newspaper with an annual review, in-context legends for
every system plus a handbook, and modern-era world events (travel slump,
alliance boom). The §2.4 difficulty contract is asserted literally: loans
amortize, hubs pay transfer handling, and no pinned career may finish
above 10× its scenario's qualifying floor. The reference bot, the rival
personalities, and the fuzz genome all run one shared strategy brain
(src/engine/policy.ts) — personalities and genomes are dials, not forks.

## 9. Risks & mitigations

- **Economic model degenerates** (one dominant strategy). Mitigation: the
  balance envelope + fuzzer are first-class from M0/M4; distance bands,
  slot scarcity, and rival retaliation each punish monocultures.
- **Turn resolution becomes order-sensitive spaghetti.** Mitigation: §3.3 is
  a documented contract with an accounting test that reconciles every cash
  delta against reported events.
- **Integer math awkwardness** (elasticity curves, share splits). Mitigation:
  basis-point fixed point everywhere, lookup tables for any curve, generator
  scripts may use float math at authoring time.
- **Real-world data drift** (cities need retuning). Mitigation: ratings are
  data, distance table is generated, goldens make retunes explicit diffs.
- **UI scope creep.** Mitigation: the engine is the product in early
  milestones; UI stays a thin command shell until M5/M6.

## 10. Multiplayer (design — not yet built)

The engine was built for this without knowing it. Three properties do all the
heavy lifting, and each is already enforced by tests:

- **Determinism** (§3.2): a game is `(scenario, seed, commands)`; two machines
  fed the same inputs produce byte-identical states.
- **Commands are per-airline**: `applyPlanningCommand(state, airlineIdx, cmd)`
  takes a seat index, and rivals already issue their moves through the same
  entry point (`rivals.ts`). "The player" is a UI convention, not an engine
  concept — any airline slot can be a human.
- **`hashState`** (harness): a cheap per-quarter fingerprint of the full state.

### 10.1 The model: lockstep, simultaneous quarters

Nobody ever transmits game state. Each quarter, every human seat submits its
command list; every client applies all seats' commands in a fixed order and
calls `endQuarter`. Everyone simulates the identical game locally.

- **Seats** are airline indices. Empty seats stay AI (the shared policy brain
  already plays them through commands), which gives drop-in/drop-out and
  timeout handling for free: a seat that misses the deadline is played by its
  AI for that quarter.
- **Ordering**: within a quarter, seat batches apply in seat order, and the
  engine's fixed resolution order (§3.3) does the rest. Contested resources
  (slot queues, used aircraft, bidding) already resolve deterministically
  among four airlines. The within-quarter tiebreak should rotate with the
  quarter index so no seat holds a standing edge.
- **Desync and cheating are the same problem with the same answer**: exchange
  `hashState` alongside each quarter's commands. Any disagreement is
  detectable immediately, and any finished game is verifiable by replaying
  `(scenario, seed, commands)` from scratch — the replay system is the
  anti-cheat.
- **Hidden information**: there is none in `GameState` (the intel panel is a
  UI filter). Fine for friendly play. Ranked play adds commit-reveal per
  quarter — submit `hash(commands + salt)`, reveal after all seats commit —
  which removes last-mover advantage without touching the engine.
- **Career length**: multiplayer scenarios want 20–32 quarters, not 80.

### 10.2 Wire format: deltas, never history

Measured with the harness (greedy bot, jet_age): a player issues ~5–7
commands per quarter; a full 80-quarter log is 25.6KB of JSON (3.1KB
deflated). So links that carry the whole history grow without bound and are
already marginal by mid-career — the turn payload must be a **delta**:

```
{ gameId, quarter, seat, commands[], parentHash }
```

One quarter's commands deflate+base64url to roughly 150–250 bytes; with
envelope and hash a turn link stays **under ~400 characters forever**,
independent of game length. Both clients already hold the prior state — they
have been simulating all along and persist locally (the save system). The
full log exists in exactly two places: local storage, and the recovery path —
a cold rejoin or a finished-game verification uses the existing career
export/import file, not a URL.

### 10.3 Threat model (adversarial game state)

The security property everything rests on: **state is never accepted from the
wire.** A turn link carries commands, and the receiver folds them through its
own engine, which validates each one exactly as it validates the local
player's. An illegal state cannot be injected — only proposed, move by move,
to a rules engine the victim runs. The hashes are sync/integrity checks, not
authentication (FNV-1a is not cryptographic and does not need to be here: a
collision would not help an attacker, because the receiver derives state from
the commands, never from the hash).

Attacks and their answers, each with a test in `mp.test.ts`:

- **Forged authorship** — commands tagged with the opponent's seat: rejected
  at the trust boundary before the engine sees them.
- **Stale / replayed / cross-game links**: the expect-hash and gameId checks
  refuse them with distinct human-readable reasons.
- **Tampered deltas**: replaying must land on the sender's result hash.
- **Sitting-shape smuggling** — the quiet cheat hashes cannot see: a delta
  packing several `end_quarter`s would let a player resolve quarters solo
  while the opponent's airline idles, with every hash checking out.
  `validSittingShape` enforces the protocol's one legal shape: an opening
  resolves nothing; every other sitting resolves exactly one quarter; nothing
  follows a game-ending resolution; deltas are non-empty and bounded (200
  entries).
- **Unknown or malformed commands** (arbitrary JSON): the engine's command
  switch rejects unknown types (`default` case — "never throw on user input"
  includes input a hostile opponent authored), and the fold is wrapped so any
  residual throw becomes a refusal, not a crash.
- **Compression bombs**: a link-sized deflate payload can inflate to
  gigabytes; the decoder caps encoded input (64KB) and streamed inflation
  (512KB) and returns null past either.

Accepted risks, by design: the quarter's **closer sees the opener's moves**
before committing (alternates fairly; commit-reveal in MP3 removes it);
**local takebacks** before sending (symmetric — both sides can re-plan their
own sitting); **full state visibility** (there is no hidden information);
**abandonment** (no reply ever comes — needs deadlines, i.e. a server). A
modified client can also simply play badly on purpose or feed its own UI
anything it likes — that is its own machine; the protocol only guarantees it
cannot corrupt YOURS.

### 10.4 Delivery ladder

- **MP0 — Hot-seat.** Two humans, one machine, alternating planning within a
  quarter. Zero networking. Forces the one real refactor: thread a seat index
  through the UI (session, panels, map selection) instead of assuming
  airline 0. Everything later builds on this seam.
- **MP1 — Async duel by link.** Extends the existing challenge/duel links:
  each turn produces a delta URL (format above) pasted over any channel.
  Works on static hosting with no server. Two players; the UI shows "waiting
  for their quarter" state and verifies `parentHash` before applying.
- **MP2 — Relay server.** A room keyed by `(scenario, seed)`: clients POST
  their quarter's command batch, the server broadcasts when all seats are in
  (or the deadline passes and AI fills the gap). The server is a **mailbox —
  it never runs the engine**, so it is ~200 lines on any substrate (Durable
  Object, Supabase channel, one WebSocket process). Turn timers live here;
  wall-clock never enters the engine.
- **MP3 — Ranked.** Commit-reveal, server-side replay verification of final
  hashes, a ladder. Only worth building if MP2 finds an audience.

Explicitly rejected: server-authoritative real-time. It discards the
determinism asset, requires hosting the engine, and buys nothing for a
quarterly turn game.

### 10.5 Engine-side work (small, all additive)

- A `SeatConfig` on `GameState` or scenario: which airline indices are
  human. Rival AI skips human seats in `endQuarter`.
- Rotate the within-quarter seat application order by quarter index.
- An engine-level guard that a command's seat matches its author (MP2+;
  hot-seat and links trust the channel).
- Nothing else: resolution, RNG, events, and serialization are already
  multiplayer-shaped.

### Rules identity and recovery (September 2026)

Save schema (`version`) and simulation identity (`rulesVersion`, `contentVersion`)
are separate. Unversioned careers and links always use rules 1. New rule releases
must retain that deterministic path and test legacy career hashes. Both human
seats are serialized in portable replays. Undo replays the current quarter from
its immutable boundary; it never needs to resolve the career's earlier quarters.
Storage failures surface a downloadable current-career export. A passed hot-seat
and an outgoing link survive reloads.

### Rules 2: passengers, operations and focused mandates

Rules-2 careers retain this model; unversioned careers stay on rules 1. See rules 3 below for new careers. Every O/D market
has one conserved demand pool split into business, leisure and budget travelers.
Direct flights and all viable one-stop itineraries compete for that pool. Each
connecting journey consumes capacity on both legs. Route statistics count
boardings and expose segment counts and connecting revenue. Coordinated banks
increase connection appeal/willingness, cost $200k per route per quarter before
inflation, and amplify the commercial impact of poor reliability.

A shared rotation dedicates 60% of an airframe's time to its primary route and
40% to a connected secondary route. Reserve aircraft cover grounded rotations
in stable fleet order and can never be double-booked. Planned maintenance costs
twice base maintenance, grounds the aircraft for one quarter, and reduces its
failure probability by 75% for the following eight quarters. Fleet-family
commonality affects maintenance/admin. Replacement orders retire the old frame
only when a suitable replacement arrives; intervening route changes can instead
park the delivery safely.

Rivals announce four-quarter campaigns before they begin. Board offers arrive
on an eight-quarter calendar, with four quarters to decide; multiplayer offers
are addressed to the correct seat. Four 16–24-quarter mandates add turnaround,
Atlantic, fuel-crunch and established-hub challenges. Load-factor qualification
requires 1.5M passengers and three active routes, so a token schedule cannot win.

The rules-1 balance envelope and seven golden careers remain pinned. Rules 2
adds a scenario/policy/seed distribution gate, itinerary conservation tests,
operational hour/seat/replacement tests, and a reproducible balance-report CLI.
A connection-focused policy values complementary spokes as well as direct O/D
traffic; the cautious reference policy preserves a larger cash buffer.

### Player experience implementation (2026-09-05)

PlanningWorkbench stages command batches and compares company accounting with
forecastQuarter; a commit is one undo intent. RouteWhatIf resolves full itineraries
only when expanded. ManagementBrief chooses at most three actionable concerns.
Display preferences own motion, text and decorative traffic density; player
traffic is capped at 24 glyphs (8 on low), rival traffic at 12 (4 on low). SVG
animations pause on hidden tabs; reduced motion omits shuttles and zoom easing.
AudioScore composes original 96-bar arrangements across five historical palettes,
with separate music/ambience/effects buses, financial tension, bounded voices,
alert ducking and gesture-only context activation. Hidden and muted sessions
suspend the context and scheduler. These systems do not enter simulation state.

Release gate: CI runs lint, types, deterministic/balance tests, production build
and the 190 KiB eager-bundle budget. Chromium covers the complete suite; WebKit
covers planning, mobile layout, preferences and hot-seat recovery. The artifact
from the checked commit reaches Pages only after both jobs succeed. Offline
HTML is network-first; immutable app assets use a bounded 48-entry cache. Only
Load Factor cache namespaces are removed on activation.

### Persistent workspaces (2026-09-06)

The UI uses Desk, Network, Fleet and Company destinations. A bounded viewport
shell owns status, navigation and the quarter action; task pages own content
scroll. Network separates map, routes and airports. Fleet separates owned
aircraft, deliveries and the market. Company groups finances, rivals and reports.
Mounted pages preserve their local selection/filter/scroll state; inactive map
traffic pauses. Desktop inspectors sit beside their lists; mobile detail views
return to the same list position. A quarter review exposes projected profit,
loan principal and ending cash before the player resolves the simulation.
UI-REDESIGN.md tracks delivery and the viewport acceptance contract.

The operations Desk prioritizes entity-specific decisions and upcoming deliveries
and expiries. Route controls forecast a single atomic command batch beside the
inputs. Unapplied inspector/workbench edits are UI state; quarter review explicitly
excludes them. A shared immutable-snapshot forecast cache feeds the shell and
planning surfaces. Browser density tests use a real 24-quarter bot career at
eight viewport sizes, plus 125% text, and assert viewport geometry directly.

### Graphics and rendering performance (2026-09-06)

Animated money values own their animation state in text-only components, so
650 ms balance roll-ups do not rerender every retained workspace page. Globe
coordinates live in a separate generated JSON asset fetched only on demand; the
flat map remains interactive while it loads, with visible failure/retry state.
Both outputs of gen:worldmap share the same source geometry and projection.
The flat map has a 95 KiB gzip budget alongside the 190 KiB shell budget.
Projection shortcuts only operate in the visible map outside dialogs/forms.

Map symbols now use the measured SVG-to-CSS scale, including `slice` in tall
viewports: market-sized airport dots and labels remain readable at every zoom.
The independent 28 px nearest-city tap resolver preserves touch reach. Land,
sea and globe lighting use gradients/strokes; animated aircraft and long-haul
routes no longer allocate blur filters. Memoized vector fleet portraits carry
airframe-specific proportions, engines, tails and the player's livery. Windows
and seams are batched paths, with no raster downloads or animation in the shop.

The globe loader shares successful/in-flight requests, discards failed requests,
and retries with fetch. This avoids the browser's cached failed-module imports.
The worker caches the versioned geometry URL for offline use after the first
successful load; unrelated JSON requests remain outside its scope.

### Milestones and inbox (2026-09-06)

Delivery and route-opening event batches receive a bounded 3.8-second perspective
runway scene. Skip/Escape dismisses the whole batch; display preferences can
permanently disable scenes, and reduced motion suppresses them. Events are
consumed once, including while disabled; saves and seat changes do not replay
old scenes. Deliveries precede the quarterly report. All timing remains UI-only.
Globe gestures omit both player and rival traffic until release/cancellation,
preventing paused SVG motion transforms from drifting off reprojected routes.

The inbox badge counts unseen operational items. Visiting Desk acknowledges them
without resolving or hiding the underlying work. Acknowledgements persist per
scenario/seed/seat, bounded to 12 careers and the current quarter; new issues and
new quarterly reviews can raise the badge again.

### Reversible purchase decisions

A purchase order whose delivery counter has not advanced can be withdrawn for
its full price. The Orders page quotes that refund and its quarter-end deadline.
The distinct withdraw_order command leaves historical cancel_order logs at their
original deposit penalty, preserving old cash balances, replays and multiplayer
hashes. It works in existing careers, including replacement orders and reloads.
Leases return no cash that was not paid. A withdrawal after a resolved quarter
rejects; ordinary later cancellation retains the existing refund policy.
OPERATIONS-REDESIGN.md proposes fractional downtime, automatic compatible fleet
coverage and passenger-based reliability consequences; those changes are pending.

Runway celebration aircraft use dedicated front/rear vector portraits aligned
to the scene's depth axis. Their screen-space center remains on the runway
centerline while scale and altitude change; fleet/catalog art stays side-on.
Browser tests sample both timelines at three points on desktop and mobile.


### Rules 3: fractional operations

New careers use rules 3. Rules-1 and rules-2 golden outcomes remain pinned in
separate fixtures. A rules-2 solo career may issue `upgrade_operations` during
planning. This initializes every carrier's policy and wear records without
changing the replay header: older commands still replay under their original
rules, with the transition recorded at its actual position in the log.

`operations.ts` resolves thirteen weeks of whole round trips before a single
passenger-market pass. Integer calendar intervals protect preferred flights,
then allocate recovery from compatible aircraft with spare hours and finally
standby. Type-rated crew families, range, base, a 1,000 km ferry limit, ferry
time, overlapping commitments and the 6,000-minute weekly budget constrain
substitutions. The preferred route assignment never moves. Covered trips use
the donor's real cabin capacity; smaller aircraft can displace passengers.

Default reserve hours are 5%, configurable to 0/5/10/15%. Increasing reserves
caps schedules to the new budget; reducing them frees hours without silently
adding flights. Optional paid recovery is capped at 10% of planned round trips
and bills normal flight costs plus a premium. The forecast shows known downtime
and a separately labelled three-day-repair stress case, never future defect RNG.

Wear records accumulate block minutes, cycles and check history; stored quarters
add no flight wear. Gradual age costs replace the seven-year cliff. Deterministic
per-aircraft defects usually take 4–8 hours, sometimes 1–3 days, rarely 7–21 days.
Checks take 7 days for narrowbodies and 10 for widebodies, due every eight quarters
or 480,000 block minutes / 4,000 cycles. Unbooked due checks are staggered across
the quarter. Checks can be booked in weeks 1–13, rescheduled or cancelled before
starting, charge once when work starts, and carry remaining downtime across a
quarter boundary. Completion resets check wear while preserving lifetime wear.

The market uses actual quarterly trips and capacity for rules 3; historical
rules retain weekly resolution and their original rounding. Repairs/checks bill
the maintenance bucket, recovery the fees bucket. Completed, covered, cancelled,
displaced passengers and aircraft availability appear in forecasts and reports.
Reputation responds only to uncovered passenger disruption. Rival policies keep
5–10% reserve hours, use paid recovery when disruption and cash justify it, and
replace older aircraft for operating savings while retaining them until delivery.

The operations regression suite covers overlapping repairs, incompatible crews,
remote bases, standby checks, quarter boundaries, smaller substitute aircraft,
whole-trip accounting, forecasts, replay upgrades and maintained old aircraft.
Browser tests exercise policy, maintenance, report and save continuity at desktop
and phone sizes. Quarter review/report UI is deferred then warmed after startup to preserve the existing
190 KiB eager-bundle budget; map hit targets are 24 CSS pixels / 36 for coarse pointers.

### Planning and feedback programme (2026-09-07)

Authorized: implement forecast/result reconciliation, actionable route diagnosis,
airline-aware expansion comparisons, selective network recommendations and locks;
profile and improve algorithms, committing validated stages to main.

Forecast route edits copy only mutable route records/history arrays and world
indices; commands affecting other entities retain the full engine copy boundary.
Operations index assignments by route and reverse plans by aircraft. Quarters
without blocked intervals aggregate thirteen identical weeks exactly, preserving
allocation order and wear. Timed recovery uses crew-family candidates and weekly
occupancy buckets. Itinerary attributes shared by passenger segments are computed
once. These changes preserve all three rules identities and golden outcomes.
A differential test forces the temporal path with harmless past intervals to
check the aggregate path against dispatch, including allocation order and wear.

Next stages retain approved forecast snapshots outside simulation state, explain
accounting differences without inventing causal precision, compare route actions
against the full network, and rank feasible expansion shortlists by incremental
profit or objective progress. Recommendation locks are UI preferences; the player
reviews and applies serializable commands through the existing undo boundary.

Stage 2: approved expectations persist as bounded, validated save metadata, not
commands or engine state. Hot-seat handover captures each player's own plan;
solo quarter resolution and link handover capture the active seat. Historical
careers without saved expectations show that explicitly instead of recreating
what a player supposedly approved. Profit movements reconcile revenue and all
cost buckets; routes link into inspectors. These are accounting differences,
not claims that a price change alone caused a fuel-spend difference.

Route analysis separates observable capacity, season, startup, competition and
service-gap signals from tested recommendations. Changes preview in the existing
form before applying. A comparison session shares unchanged rival dispatch and
schedule-equivalent fare/service dispatch; full passenger markets are rerun.
Archive reports and inspector analysis have separate UI chunks to keep the
existing startup budget as features grow. Engine speedups do not depend on this.

Stage 3: expansion screens network-to-world markets with demand, aircraft costs
and complementary spokes, then evaluates six feasible pairs with up to two
plane/cabin groups and three schedules. Final rankings use incremental company
profit or scenario progress, including conserved connecting traffic. Three
alternatives can be compared under headwinds; the chosen plane and frequency
carry into launch review. Unavailable slots/aircraft appear as requirements,
without a misleading profit quote. Forecasts describe standard fare/service and
first-quarter ramp-up, not a multi-quarter ROI promise.

The network adviser screens direct-market alternatives before full-network
validation, supports per-setting locks, individual selection, combined impact,
and atomic undo. Combined plans that reduce forecast company profit cannot be
applied through the adviser. Locks persist per scenario, seed, seat and airline.
Frequency search is bounded and capacity-guided; it is not a global optimizer.
If the combined schedule proposal hurts a feeder, individually profitable
prefixes are retained rather than rejecting every change.

Operations now aggregate unaffected airframes even in mixed-disruption quarters;
only potential donor weeks materialize preferred flight intervals. Weekly hours
are protected before recovery and the original first-flight allocation order is
preserved. Differential tests cover simultaneous repairs and paid-recovery caps.
Comparison sessions reuse their baseline market result and schedule-equivalent
operations. Browser release cases cover report persistence, previews, locks,
selective apply/undo and expansion presets on desktop and phone, including Safari.

Measured locally with the same warmed benchmark script and matching career
hashes, comparing 369eb5a with this implementation (milliseconds, median):

| Quarter / routes / fleet | Forecast before → after | Schedule search before → after |
| --- | --- | --- |
| 20 / 12 / 12 | 2.88 → 0.96 | 25.40 → 7.35 |
| 40 / 22 / 32 | 6.26 → 2.37 | 70.16 → 18.10 |
| 65 / 34 / 56 | 8.71 → 1.67 | 123.43 → 27.40 |

At quarter 65 the full adviser proposed 49 changes in 94ms median, and six
feasible expansions took 40ms with an aircraft freed for the comparison. These
are runtime-specific CPU measurements, not phone latency guarantees. Run
`npx vite-node tools/profile-planning.ts` and `tools/profile-decisions.ts` to
repeat. No simulation balance or historical golden fixtures changed.

### Next ten priorities (approved September 2026)

1. One shared, inspectable quarter draft across the Desk, map, route inspector,
   expansion planner and adviser. Quotes carry concrete aircraft/schedule inputs;
   validate the entire plan before any mutation, apply once and undo once.
2. Consistent decision hierarchy, compact comparisons, reachable mobile actions
   and desktop/phone/tablet checks including enlarged text and populated careers.
3. Advice for profit, scenario progress, passengers, connections, efficiency or
   resilience, constrained by a player-selected minimum cash reserve.
4. Four/eight-quarter capital outlook: delivery, demand ramp, check, debt, slot
   and contract timing; compare purchase/lease/replacement/wait under headwinds.
5. Map intelligence: actual passenger journeys, connecting paths, capacity
   constraints, competing carriers and unserved demand; distinguish boardings.
6. A visual operations calendar with coverage explanations and previews of check
   timing, rotations and standby location changes.
7. Rivals adapt campaigns to observed competition, finances and market losses;
   show evidence separately from predictions and preserve fair command rules.
8. Persistent customer preferences earned through consistent operating choices,
   with differentiated viable strategies rather than mandatory upgrade clicks.
9. Choice-based opening guidance, concise quiet quarters, and balance measures
   for decision repetition, race competitiveness and strategic variety.
10. Recorded browser workloads, optional frame-time diagnostics, memory/save
    measurements and algorithm improvements verified against exact references.

Ship validated stages to main. New simulation behavior uses a new rules version;
legacy careers retain their previous deterministic rules. Shared plans are UI
state, cleared at career/quarter/seat boundaries and excluded from replay until
applied. No partial application of a rejected shared plan is allowed.

Delivered stages 1–2: shared drafts preserve aircraft/schedule presets, survive
workspace navigation and validate as a batch before applying. A separate
subscriber store keeps draft edits from rerendering the entire game shell.
Adviser goals quote conserved full-network outcomes and expose profit tradeoffs;
non-profit screening includes bounded growth/contraction choices so direct-market
profit screening cannot exclude every useful feeder. Combined advice observes
the chosen cash reserve. Manual planning remains available independently.

Capital outlook calls the same quarterly pipeline with rival decisions and new
random world/repair/offer/entrant draws disabled. Known deliveries, queue grants,
event expiry, operating wear, debt payments and aging advance normally. Inputs
and RNG streams remain untouched; projection results stop at insolvency/deadline.
Purchase/lease/replacement/wait comparisons include standing costs of unassigned
deliveries and never imply that new aircraft automatically find profitable work.

Stage 3 adds optional allocation traces and dispatch calendar annotations, without
changing resolution. Flow journeys sum to the real market allocation; connecting
paths consume two boardings. Inspectors show the eight busiest planned paths,
competitors and shared seat constraints, with route highlights on the map.
The fleet calendar shows all 13 weeks and stages check/base/standby/rotation
changes through the shared plan. Gap explanations distinguish insufficient
assigned capacity, incompatible crews/range, ferry distance and calendar/hour
conflicts. Weekly completed/covered counts reconcile with dispatch summaries.

Stage 4 introduces rules 4; rules 1/2/3 golden careers remain frozen. Earned
segment preference closes one eighth of the gap to a bounded product/reliability
target each quarter, weighted by passengers actually carried. Rival campaigns
respond to public finances, losses and contested traffic, announce a quarter
in advance, and use the same paid command validator as the player. Recovery
pauses new capacity and airport expansion. Latest actual passenger paths are
retained for player seats only (top 64 plus exact totals), never accumulated in
quarterly history. Existing careers retain planned-flow inspection.

Stage 5 makes the first three quarters choice-driven: first markets expose
company cash/profit/frequency/boardings, the next quarter offers reversible fare
experiments, and the approved-plan report closes the loop. Concise quiet reports
are opt-in; no quarter advances unless the player asks (one, or the rest of the
year with `flyOn`, which stops at the first event `whyStop` names), and early quarters, new decisions,
losses, large swings and cancellations still open a full report. Strategy probes
now include premium, budget and connecting doctrines; harness telemetry records
the actual live leader each quarter (including recycled rival seats), competitive
quarters, proposed-action repetition and action variety. Proposed actions include
validator rejections and are explicitly labelled as such.

Stage 6 indexes market topology once per comparison network, precomputes leg
attributes, reuses allocation scratch arrays and direct-market dispatch, and
skips the legacy allocation pass under modern rules. Bounded shared quote caches
and weak snapshot keys prevent duplicate UI evaluations. Exact legacy/current
replays and independent uncached comparisons protect allocation semantics.
Recorded browser workloads cover a real 65-quarter rules-4 save, globe gestures,
advice, outlook, calendar, repeated navigation and save/load on desktop/mobile
and enlarged text. Optional device diagnostics retain 120 frame samples and
stop when hidden. PERFORMANCE.md records matched rules-3 timing comparisons and
the separate 108-career rules-4 strategy probe; bundle limits remain unchanged.

### Rules 5: a race, a louder world, a cabin that is a product (September 2026)

New careers use rules 5; rules 1–4 golden careers stay pinned in their own
fixtures. Everything below is gated on `rulesVersion >= 5`.

**The race.** Rival planning now expands before it assigns (an arriving
airframe opens the next market instead of flooding the first), keeps any
foothold with a pair richer than `RELEASE_KEEP_PAIR_SCORE` behind it, and
takes an opening turn inside `newGame` so quarter one already shows three
networks and three announced campaigns. A `raid` campaign names the leader's
most profitable reachable market and the airport it still needs, runs eight
quarters, queues there first, and opens the pair with an idle airframe or an
order sized to it (discount fares; premium carriers raid with service). Price
campaigns go to `PRICE_WAR_FARE_LEVEL`. Entrants arrive every four quarters
capitalized at `ENTRANT_CAPITAL_LEADER_BP` of the leader's net worth, half of
it as the era's median-seat type; a leader ahead of the runner-up by
`DOMINANT_LEAD_MULT_BP` draws a state-backed carrier at
`ENTRANT_BACKED_CAPITAL_BP`. Chapter 11 recapitalizes to
`RESTRUCTURE_LEADER_BP` of the leader's worth. With rivals flying the same
brain the reference bot lost every probe seed by sprawling: 27 routes at 87%
load factor paying three times the rivals' quadratic overhead. The shared
brain therefore gained a sprawl hurdle (`clearsSprawlHurdle`): the (n+1)th
route must be expected to contribute `SPRAWL_HURDLE_BP` of the overhead it
adds, judged by the airline's own contribution per passenger. Raids bypass
it. On five probe seeds the greedy bot now wins three Jet Age races with the
runner-up at 70–95% of its net worth; cautious and budget win fewer. Short
mandates are challenges against their own bar under rules 5 (the blurbs
never promised a race), so a rival that out-earns you in The Turnaround no
longer loses you the mandate; the long eras remain races.

**The world.** Events draw at `EVENT_DRAW_CHANCE_BP_V5`; the deck gains
`airport_works` and `currency_crisis` through a `fromRules` gate so legacy
draws never move. A type's first quarter on sale emits `aircraft_introduced`
and its seats carry `DEBUT_APPEAL_BP` for `DEBUT_APPEAL_QUARTERS`. Offers
arrive every four quarters from seven kinds: the three classics plus
`hub_strike` (settle, or a refused or ignored ballot cancels
`STRIKE_CAPACITY_BP` of trips at the hub for one quarter — `strike_hit`
reports it), `early_delivery` (list plus `EARLY_DELIVERY_PREMIUM_BP`, delivers
next quarter), `fleet_sale` (a lot of used metal at `FLEET_SALE_PRICE_BP` of
resale, decided this quarter or the richest rival that can pay takes it) and
`route_rights` (two slots and `ROUTE_RIGHTS_QUARTERS` of exclusivity on one
pair; `open_route` rejects other carriers there while it runs).

**The forecast.** `src/ui/forecastRange.ts` (presentation only) brackets the
point forecast with named drivers: half the demand noise spread plus one
economy step on revenue, one fuel step on the unhedged fuel bill, the reversal
of any event in its last quarter (world update precedes the market in §3.3),
±15% of revenue on contested pairs, and −25% of revenue on pairs named by an
active raid or price campaign. The HUD shows the range; the quarter review
lists the drivers.

**The cabin.** `CABIN_SEGMENT_APPEAL_BP` gives each passenger segment its own
view of the fit (business 70/100/120, leisure 85/100/110, budget flat) and
`CABIN_YIELD_BP_V5` prices dense seats at 92%. Before this, only business
travellers saw the cabin and a dense fit was 15% free seats — the one build
every doctrine converged on (+16% net worth alone, +27% with the budget
posture on the lever probe). After it the standard fit leads and the spread
across mainstream doctrines is about ±10%.

**The map.** `cityTier` labels majors from mass 56 (about thirty cities at
world view); the `demand` lens draws the twelve richest unflown markets from
the player's network as dashed arcs weighted by unmet demand; rival arcs are
legible at world view; an announced raid on one of the viewer's pairs is drawn
on that pair in the raider's color (`route-threat`), named on the Desk and on
the rivals page.

**The bundle gate.** The 190 KiB eager-shell budget is dropped:
`tools/check-bundle.mjs` reports the shell's gzip size and still guards the
map chunk. The simulation is eager by nature and grows with every rules
version, and the last attempt to stay under the line bought lazy twins of
small components, not a faster start, while lazily mounting an inspector
broke keyboard focus on mobile WebKit (it mounted after the Escape it was
meant to answer). Inspectors, legends, the brief, the shop and the launch
dialog are eager; the reports, panels of the Company area, the map and the
replay viewer stay lazy.

Tests: `rivals.test.ts` (rules 5 block), `worldV5.test.ts`,
`ui/__tests__/forecastRange.test.ts`; goldens regenerated for rules 5 with
rules 4 pinned in `fixtures/legacy-v4-goldens.json`.

### Rules 6: price is a lever, the world warns, cash has a use (September 2026)

New careers use rules 6; rules 1–5 golden careers stay pinned in their own
fixtures (rules 5 in `fixtures/legacy-v5-goldens.json`). Everything below is
gated on `rulesVersion >= 6`. A project review found these problems with rules 5:
the fare decision collapsed to +2 (the profit-maximizing fare was +2 on 94%
of late-game routes), service cost more than it earned, the reference bot
won 1 Jet Age seed in 8 by expanding while a passive bot won 5, cash piled up
with nothing to buy, oil shocks landed unannounced, and a route's result
never said why.

**Price.** Below the standard ladder, a fare stimulates new leisure and
budget travellers (`FARE_STIMULATION_V6`, capped at
`FARE_STIMULATION_CAP_BP`). Above it, `FARE_ELASTICITY_V6` sheds demand
more steeply than before, and business travellers weigh price through
`BUSINESS_PRICE_DAMPING`. Service earns revenue per passenger
(`SERVICE_YIELD_BP_V6`: basic 98%, standard 100%, full 109%), billed on
revenue only: shoppers compare the ticket. On the probe the profit-maximizing
fare at year 15 is now 0/+1/+2 on 27/41/32% of routes. A doctrine raises a
full route's fare at most two steps above its posture (`fareCeilingFor`), so
a discount carrier stays one. Indexing fares to inflation was tried and
rejected: at half the cost drift it doubled late-career net worth.

**Warnings.** Every drawn event goes to `world.announced`
(`world_event_announced`) and lands one quarter later
(`EVENT_WARNING_QUARTERS_V6`). The planning forecast and the capital outlook
price announced events in. Hedges cost `HEDGE_PREMIUM_BP_OF_FUEL_V6` of last
quarter's fuel bill per quarter covered and may cover half the burn
(`HEDGE_COVER_OPTIONS_BP`). A new hedge locks halfway between today's index
and the announced one (`hedgeLockBp`), so hedging early beats hedging on the
headline. Announced demand events that touch a human network put a question
on the table (`eventOffers`, no RNG):
- `official_carrier` before a surge: appeal plus `OFFICIAL_CARRIER_DEMAND_BP_V6`
  more travel on the host's pairs;
- `airlift_contract` through a slump: `AIRLIFT_CAPACITY_BP_V6` of your trips
  there fly for the government for a fixed quarterly fee (`dealIncome`,
  reported as `airlift_flown`).

**Capital.**
- `fund_terminal` pays `terminalCost` to open a city's next programme next
  quarter. The funder takes `TERMINAL_FUNDER_SLOTS_V6` slots and the rest
  serve the list; each city allows one funded programme per half-cadence.
  The shared brain funds only when rich, locked out, and with
  `TERMINAL_MIN_HORIZON` quarters left.
- Takeovers transfer the target's cash.
- The engine enforces `ENTRANT_GRACE_QUARTERS` for every buyer.
- The brain buys only when the premium over book value is cheaper than the
  target's slots (`takeoverPaysFor`).
- New-build orders are capped at `ORDERS_PER_QUARTER_V6` per airline per
  quarter, leases included.

**Rivals.** A raid picks among the leader's top `RAID_CHOICES_V6` markets by
a stateless hash. A price war names its contested pair and cuts fares only
there.

**Mandates.** A load-factor mandate qualifies only an airline flying at
least `LF_FIELD_SCALE_BP_V6` of the median competitor's seats
(`fliesAtFieldScale`).

**Explanations.** Route results carry `lastMarket` (standard-fare demand,
carried, own nonstop, unserved, sold out) and `lastCostParts`, and so do
their `route_result` events. The route dossier turns them into sentences.

**Balance contract.** `balanceV2.test.ts` keeps survival, the runaway bound,
live rivals and the naive-bot bar. Each scenario must be winnable by at
least one of five doctrines. On Jet Age and Oil Crisis (four seeds each)
the reference bot must win most races, and every mainstream doctrine must
win some, within a spread of four. When this shipped, wins out of 8 were:

| Doctrine  | Wins |
|-----------|------|
| greedy    | 6    |
| budget    | 6    |
| connector | 5    |
| premium   | 3    |

The full matrix is `fixtures/balance-v6-report.json`
(`tools/balance-report.ts`).

Tests: `rulesV6.test.ts` checks every mechanic against rules 5;
`e2e/rules6.spec.ts` covers the UI.

### Rules 7: the second review's fixes (September 2026)

Rules 6 went live on the published site. It is frozen like every earlier
version (`fixtures/legacy-v6-goldens.json`), and new careers use rules 7.
A second review probed rules 6 and found the problems below. Each one is
fixed here and gated on `rulesVersion >= 7`.

**Products are priced by who buys them.**
- Rules 6 paid a flat service premium, which made full service the most
  profitable choice on 193 of 224 late routes; standard service was never
  best. Rules 7 bills the service yield per passenger segment
  (`SERVICE_YIELD_BY_SEGMENT_V7`): business travellers pay for full
  service, leisure travellers a little, budget travellers nothing.
- The cabin fit works the same way (`CABIN_YIELD_BY_SEGMENT_V7`). Under
  rules 6 the dense fit was the most profitable on 87% of late routes.
- On the review's Jet Age probe at quarter 60:

  | Choice  | Basic / dense | Standard | Full / premium |
  |---------|---------------|----------|----------------|
  | Service | 76            | 32       | 82             |
  | Cabin   | 61            | 66       | 53             |

- The shared brain chooses service (`serviceCommands`) and cabin
  (`cabinForRoute` via `refitCommands`) per route, within one step of its
  doctrine's posture.

**Hedges.**
- A hedge taken on an announcement locks `HEDGE_ANNOUNCED_LOCK_BP_V7`
  (70%) of the shock (`hedgeLockBpFor`). Rules 6 locked at the midpoint.
- The premium is priced at the lock, and half cover costs
  `HEDGE_HALF_COVER_PRICE_BP_V7` of full cover.
- Result: the headline hedge went from paying 5–9× its premium to a small
  edge that sometimes loses.
- A running hedge can be replaced. The bots never replace a pre-news lock,
  which was the cheaper one.

**Funded terminals.**
- A funded programme is the next scheduled one delivered early
  (`programmesOpen`, `nextUnbuilt`). Rules 6 added it on top of the
  schedule, so the funder got the capacity twice.
- The funder takes half of it, at least one slot (`terminalFunderSlots`).
- The funder pays `TERMINAL_FUNDER_PREMIUM_BP_V7` over the list fee for
  those slots.
- Each airline can fund one programme per quarter.

**Event offers.**
- An airlift charters `AIRLIFT_CAPACITY_BP_V7` of the slumped schedule for
  `AIRLIFT_FEE_BP_V7` of the slumped revenue. It is offered only when the
  slump leaves the touched routes under `AIRLIFT_OFFER_MAX_LF_BP_V7` load.
- The official-carrier deal is offered only where seats are unsold.
- In rules 6 every airlift accepted in the probe beat declining it.

**Takeovers.**
- The target's overdraft transfers to the buyer.
- The engine's size clause also needs a losing quarter, so the leader can
  no longer farm each new entrant.

**Short mandates.**
- `objectiveOf(scenario, rules)` raises the short bars to Turnaround $70M,
  Oil $90M, Atlantic 3.5M and Fortress Hub 2.8M.
- A bot that only parks aircraft won the Turnaround under rules 6; it now
  fails every short mandate.

**Smaller fixes.**
- Deal appeal ends with the deal.
- Offer events name their airline.
- Early-delivery slots count against the order line.
- Offer prose writes money as "$2.5M" and names regions in full.

**Balance.** On the contract seeds, wins out of 8:

| Doctrine  | Wins |
|-----------|------|
| greedy    | 5    |
| premium   | 5    |
| cautious  | 4    |
| budget    | 2    |
| connector | 2    |

The full matrix is `fixtures/balance-v7-report.json`.

Tests: `rulesV7.test.ts` checks each item against rules 6.

### Rules 8: company projects (December 2026)

Rules 7 is frozen (`fixtures/legacy-v7-goldens.json`), and new careers use
rules 8. By the middle of a long career the reference bot under rules 7 held
three to five quarters of revenue in cash with nothing to spend it on. Rules 8
adds something to build that is neither an aircraft nor a route.

- Six projects, three stages each (`src/data/projects.ts`). `start_project`
  pays the inflated price at once; the stage opens two to four quarters later
  (`openProjects`, last step of the turn) and lasts for the career.
- One project is under construction at a time, so the order is the decision.
  The reference bot finishes about ten of the eighteen stages in 80 quarters.
- Effects stay where they can be read: maintenance and crew salaries fall in
  their own cost buckets (`projectSaving`); freight and booking income join
  revenue and are recorded as `QuarterStats.projectIncome`; the home terminal
  and the club create travellers on the pairs they touch (`projectDemandBp`,
  the best seller's draw, not the sum). Extra *appeal* was tried first and was
  worth nothing on the many pairs with a single carrier.
- Rivals and bots choose by payback (`projectCommands`). The player's page
  shows the real forecast of the same network with the stage open
  (`forecastProject`).
- Restructuring stops work under way and keeps what is open; a takeover does
  not transfer projects.
- Not permitted if the stage would open after the career is scored.

**Balance.** On the contract seeds, wins out of 8 went from greedy 5,
premium 5, budget 2, connector 2 to greedy 7, premium 7, connector 6,
budget 3, and final net worth rose by a fifth to two fifths for the whole
field. The full matrix is `fixtures/balance-v8-report.json`.

Tests: `rulesV8.test.ts`; `e2e/projects.spec.ts` covers the page.

### Rules 9: agreements with rivals (December 2026)

Rules 8 is frozen (`fixtures/legacy-v8-goldens.json`), and new careers use
rules 9. Until now a rival could only be fought or bought. Rules 9 lets the
player, and the bots, talk to them.

- Every rival has a standing toward each seat, from -100 to 100
  (`Airline.standing`). Shared pairs lower it to a floor set by how many there
  are; keeping apart raises it to 20 and no more; opening on its pair,
  leaving one, answering its proposals and keeping an agreement move it too.
- Three agreements (`src/data/pacts.ts`), each asking a standing that depends
  on temperament: a truce, a codeshare (more travellers for both on pairs
  touching a shared city, and a truce) and an understanding on fares (9% more
  revenue on shared pairs, with a 12% chance a quarter of a fine). Money can
  cover the last 20 points of standing.
- A truce binds both sides: `open_route` rejects, and rival planning skips,
  pairs the partner already flies. An existing raid is called off.
- Rivals sell slots they do not use, at three times the authority's fee,
  without the wait.
- Rivals propose agreements themselves, through the ordinary offers inbox.
- The page shows the forecast difference an agreement would make
  (`forecastPact`), with the same model that resolves the quarter.
- Not changed: rivals do not sign with one another, and nobody shares cash or
  aircraft.

**Balance.** Over 216 careers the result is the same as rules 8 within one or
two wins per policy. Agreements change who you fight, not how much the game
pays. The full matrix is `fixtures/balance-v9-report.json`.

Tests: `rulesV9.test.ts`; `e2e/pacts.spec.ts` covers the call.

### Rules 10: the catalog keeps up

The last three eras used to run on aircraft designed before they began: nothing
entered service after 1995, and a new 747-200B was still on the price list in
2020. Fleet renewal is meant to be the drumbeat of a career (§2.3), so:

- Ten types join (`since: 10` in `src/data/aircraft.ts`): 707-320B, 747-400,
  A330-300, 737-800, 777-300ER, Embraer 190, A380, 787-9, A350-900 and A320neo.
  No two types share an introduction year.
- Types with a successor leave the price list on `lastSoldV10`. They stay on the
  used market for ten years, as before.
- `catalogFor(rules)` is the only way engine code reads the list. Careers from
  rules 9 and earlier keep the original fifteen in their original order, because
  used-market and offer draws index into it.
- **Launch customers** (`launchOffers`). On the first morning of the year before
  a type enters service, each human airline that can afford it is offered one to
  three at 10% under list, paid at once, delivered as the type goes on sale. The
  discount is smaller than a new airframe's resale loss, so signing and selling
  never pays. One programme in three (`launchSlips`, hashed from the seed) runs
  two quarters late and refunds 10%. The outlook preview never reveals a slip.
- **Second bases** (`src/engine/bases.ts`, `found_base`). Long careers ended with
  hundreds of millions idle, because management cost grows with the square of
  the route count and nothing on sale changed that. An airline may now open up to
  two head offices beyond home, each in a city at least 1,500 km from the others
  that at least three of its routes touch. A route is run by an office it
  touches, shared ones by the less busy, the rest by home; the quadratic charge
  is then summed per office. Four percent more travellers fly on pairs touching
  a base, and a home terminal counts there too. It rewards building a real
  second hub: a point-to-point network has no city that qualifies. Rivals open
  them on the same terms.
- Price-war rivals buy nothing over 200 seats (`FLEET_TASTE`). One rule for all
  had discounters flying A380s. It makes them slightly stronger, not weaker.
- Not changed: rivals and the reference bots never sign as launch customers, and
  launch orders do not count against the quarterly order line.

**Balance.** 112 wins in 216 careers against 113 under rules 9, with the
connecting-hub policy winning less and the premium one more. Net worth runs
higher in long eras, so three medal marks and the runaway cap (10 to 11 times
the reference worth) moved.
A bot that signs every launch offer finished ahead in 11 of 16 careers and
behind in 5. The full matrix is `fixtures/balance-v10-report.json`.

Tests: `rulesV10.test.ts`; `e2e/launch.spec.ts` covers signing and the bases page.

### A sixth era, eight mandates and a daily worth flying

Content and presentation on top of rules 10; no earlier career changes.

- **The Long Way Back** (2021 to 2036, Sydney) is scored on a sixth objective,
  `distance`: passenger-kilometres, in millions. `history.pkmM` records it, and
  only in scenarios that ask for it, so other careers hash as before. It opens
  mid-slump (`startingEvents`). Rivals start with less cash than the player
  because their home markets are much larger than Sydney.
- Three types carry the catalog past 2021: A321XLR (2024), 777-9 (2027) and
  Overture (2031). No other career runs long enough to buy one.
- Four mandates join: Faster Than the Sun, Island Time, Full House and Queen of
  the Skies. Two Concordes are meant to be a gamble: signing off a quarter with
  both parked costs about $25M.
- The daily challenge rotates through the mandates (`src/ui/daily.ts`). An
  80-quarter career was never going to be flown daily; 16 to 24 quarters can be.
  Adding a mandate changes which one past dates pointed to, so medals in the
  week's log can shift for up to seven days after a release.
- Balance: the new era is won by 9 of 24 reference careers, the new mandates by
  8 to 12 of 24. Rows are appended to `fixtures/balance-v10-report.json`.

Tests: `scenarios.test.ts`, `daily.test.ts`, `balanceV2.test.ts` (every scenario).

### Rules 11: buying a friend, and five more kinds of news

- **Mergers** (`src/engine/takeover.ts`). `acquire_rival` used to accept only
  rivals in distress. A healthy, smaller rival now sells too, if its owner likes
  the buyer enough (`MERGER_TERMS`: 30 to 60 by temperament). The price is net
  worth plus twelve quarters of average profit, times a premium. The pair may
  carry at most half of all passengers, a buyer needs twelve quarters between
  mergers, nobody sells in the last four quarters, and every other rival's
  regard drops by 10. `takeoverQuote` answers for the engine and every button;
  before, the button offered profitable rivals the engine then refused.
- The buyer keeps the rival's home as a base when it could have founded one
  there. The rival's agreements, offers and campaign end with it. `soldTo` on
  the bought airline says who owns it, for the newspaper and the history.
- Goodwill leaves net worth on the day, so a merger is an investment that has to
  earn its price back. The call dialog says how much.
- **World news** (`fromRules: 11`): ash cloud, controllers' strike, hit film,
  world cup and oil glut. The Oil Crisis never draws a glut.
- Not changed: reference bots never merge, and rivals do not buy each other.

**Balance.** 159 wins in 336 careers against 157 under rules 10, no scenario
moving by more than four. The matrix is `fixtures/balance-v11-report.json`;
medal marks are checked against both versions together. In 24 careers of a bot
that signs deals and buys whoever will sell, only 3 healthy rivals were ever
bought, and its net worth stayed close to the same bot without purchases.

Tests: `rulesV11.test.ts`; `e2e/pacts.spec.ts` buys a rival from the call.

### Rules 12: the management team

- **Three seats, nine jobs** (`src/data/executives.ts`, `src/engine/executives.ts`).
  Each job moves one number by its holder's skill (1 to 3): fuel, maintenance,
  salaries, landing fees, office overhead, ticket revenue, demand, the start of
  a new route, or the standing rivals want before they sign. One person to a job.
- **Who is available** is a stateless hash of seed and year: four people, four
  different jobs. `hire_exec` and `dismiss_exec` are ordinary commands, so Undo,
  replays and shared seats work without anything new.
- **Pay** is a floor plus a cut of last quarter's revenue, agreed on the day and
  charged in overhead. Every 12 quarters skill rises by one and pay is agreed
  again, never downwards. After 40 quarters they retire. Letting someone go
  costs two quarters' pay, or nothing in the quarter they were hired. A head of
  partnerships persuades nobody until the quarter after, or one afternoon's
  hire would buy every pact.
- Names and faces come from `execPerson` in `src/ui/bosses.ts`; the engine only
  knows an id.
- Rivals and reference bots hire nobody, so medal marks and every bot career are
  unchanged from rules 11 (a test compares them; the goldens differ only in the
  version they carry).

**Balance.** At skill 2 most jobs are worth 20 to 80 basis points of revenue
after pay, depending on the airline. The greedy bot filling its seats with
whatever the forecast liked best, against itself without a team, in 64 careers
over four eras: total net worth up 4.5%, median career up about 5%, better in
47 of 64. Single careers swing far more either way, because a different second
year leads to a different network.

Tests: `rulesV12.test.ts`, `e2e/team.spec.ts`.

### Rules 13: airport shares

A good late career sat on a treasury with nothing to buy: orders, slots and
projects are all rationed. Shares give the money somewhere to go that is still
a decision.

- **Takings** (`src/engine/airports.ts`). Once a quarter has flown, every airport
  anyone uses books $5 per boarding or arriving passenger (inflated), its slot
  rents, and a flat sum for everybody else's flights. `world.airports` keeps the
  last quarter and a rolling average.
- **Shares** (`buy_airport`, `sell_airport`). Five tenths of each airport are for
  sale, across everyone, to airlines with a route there; an airline may hold
  shares in three. A tenth costs 28 quarters of its part of the average, 6% more
  for each tenth already sold, and sells back at 90% of the plain price.
- A share pays its part of the *previous* quarter's takings, so the income is
  known when the plan is made and every forecast includes it. Because the price
  follows the average, the shares to own are where traffic is about to grow.
- Shares count in net worth at resale value, marked before the quarter's result
  is written, so the ledger and the screen agree.
- Owning half an airport puts your slot requests at the front of its line. Each
  tenth bought at a rival's home costs 4 points of standing.
- Rivals and reference bots buy none, so bot careers, medal marks and balance
  reports carry over from rules 12 (a test compares them).

**Balance.** The greedy bot buying at its three busiest airports whenever it had
cash to spare, against itself without, in 32 careers over four eras: total net
worth up 5%. Shares were 2 to 3% of its net worth and 3 to 5% of its profit at
the end. Single careers swing much further, both ways, for the usual reason.

Tests: `rulesV13.test.ts`, `e2e/airports.spec.ts`.

**Rivalry** (`src/data/rivalry.ts`, part of rules 13). A career can be started
against gentle or fierce rivals. The choice is in `PlayerSetup`, so saves,
replays and challenge links carry it, and `state.rivalry` is absent on standard.
It scales what rivals open with, adds to or takes from their ticket revenue and
the demand on routes only they fly. Fierce leaves the player's economics alone,
so scores compare. Gentle adds 6% demand to the player's routes and wins on the
target alone; its wins are worth bronze (`medalWon`). The daily flight is always
standard. Two bots over eight seeds won 15 or 16 of 16 gentle careers in most
eras (14 in the two hardest). On fierce they won 10 in the Jet Age and the Oil
Crisis, against 13 on standard, and 1 against 6 in Deregulation; Low-Cost
Wars stayed at 3 of 16, because load factor rewards poor rivals as much as rich ones.

### Rules 14: charters

A parked aircraft used to be a mistake to fix. Now it can be the reason to say
yes: from the third quarter each airline has a board of three charter jobs,
replaced every half year, in Fleet → Charters.

- **A job is written around an aircraft of the day** (`engine/charters.ts`):
  the board is a stateless hash of seed, airline and half-year that first picks
  a type on sale, then a flight within its range and a share of its seats. So
  somebody could always fly it, in every era, and nobody has to hold it.
- **The fee is for time.** It is a share of a full schedule at the standard
  fare with no fuel, slots or route overhead to pay. Over four eras a job pays
  between half and all of what a median aircraft brings in on its route: more
  than an idle or a weak one, less than a good one. A bigger aircraft than the
  job needs earns nothing extra. Some jobs insist on a cabin or a young
  airframe.
- **The aircraft is gone.** `OwnedAircraft.charter` is set along with `reserve`,
  so every planner already leaves it alone; it covers nobody, and every command
  that names it is refused until it is back. Two may be out at once.
- Forecasts and reports include the fee (`charterIncome`, inside revenue).
  Charter cities count for postcards and the passport. Bots and rivals do not
  take charters, so goldens changed only in their rules number.

### Rules 15: titles

Most of what a player builds is compared with rivals only at the end. Titles
(`data/titles.ts`, `engine/titles.ts`) compare it every quarter: The Long Haul
(longest route), The Grand Network (cities), The People’s Airline (passengers),
The Air Bridge (busiest route) and The Newest Wings (youngest fleet of four or
more).

- **Judged on the quarter just flown**, after the books close, from the end of
  the first year. So the plan on screen always knows what its titles are worth.
- **A holder has to be beaten, not matched.** Counts of passengers and fleet age
  need a clear 2%, or two equal airlines would swap a pennant every quarter.
- **Two of the five suit a small airline**: one long route, or four new
  aircraft, will do it. Across four eras and three seeds a bot career sees 23 to
  32 changes of hands and holds between one and three at a time.
- **Each adds 0.3% to ticket sales** (`titleIncome`, inside revenue), for rivals
  as well. At 0.5% the leader ran away: the oil-crisis envelope broke at $5.1B
  against a bound of $4.4B. At 0.3% every bound holds unchanged.
- Rules 14 goldens are pinned in `fixtures/legacy-v14-goldens.json`.

### Rules 16: dilemmas

Regard among business, leisure and budget travellers used to move only with
fares, service and schedule. Once a year somebody now brings the desk a question
(`data/dilemmas.ts`, `engine/dilemmas.ts`) whose two answers trade money, regard,
reputation or the goodwill of rivals.

- **Which, when and where** hash from the seed and the year. None repeats until
  all eighteen have been heard. The question is stored on the airline, since the
  city it names must still make sense next quarter.
- **Silence is an answer.** Unanswered, a question leaves after two quarters and
  nothing changes, so nobody is punished for skipping it.
- **Gambles show their odds and both outcomes**, and hash from the career too, so
  undo does not roll again.
- Effects are small (a tenth of a percent to 1.2% of one quarter's ticket sales; 1 to 5
  points of regard) and regard fades by an eighth of the gap each quarter, as it
  always has. Bots, rivals and so the balance envelope never see them; goldens
  changed only in their hashes. Rules 15 goldens are pinned.

### Rules 17: job offers

A team was the safest money in the game: hired once, never lost. From rules 17
a rival may bid for a seasoned or renowned member (`poachTeams` in
`engine/executives.ts`).

- **Who and when** hash from the seed and the turn: 5% a quarter for each person,
  a year in at the earliest, and two years between one offer and the next. Bot
  careers with full teams met 3 to 5 in a career.
- **The offer** is 30% over what the market pays today, at most twice what they
  earn. The rival needs the cash and a chair, or a holder of the same job to replace.
- **Three outcomes.** Match it; release them for four quarters' pay and 8 points
  of standing; or say nothing and lose them for no fee. Lost people work for the
  rival, with the same effect they had for you.
- **Rivals with any agreement do not ask,** which gives a truce something more to do.
- Outlooks include a waiting offer but never predict a new one. Bots hire nobody,
  so goldens changed only in their hashes. Rules 16 goldens are pinned.

### Rules 18: auctions

Careers end with far more cash than reasons to spend it, and nothing let a
player beat a rival boss face to face. From rules 18 a lot goes under the
hammer every six quarters from turn 6 (`data/auctions.ts`, `engine/auctions.ts`).

- **Five lots,** each once before any repeats: a mail contract (fixed income),
  an air fair (4% on tickets touching home), a film (6% more travellers), a tank
  farm (9% off fuel) and a chef (1.5% on every ticket), for 4 to 8 quarters.
- **First-price, sealed.** `place_bid` leaves the money in the bank until the
  quarter closes. A bid the airline can no longer cover does not count.
- **Rivals** value a lot halfway between what it would do for them and what it
  would do for whoever gains most, and bid 50 to 85% of that, 15 points more for
  the lot their kind of boss likes, at most 30% of their cash. Valued on their
  own networks alone, a leader bought everything cheaply and ended 17% richer.
  The card says who wants it and who is short, never what they wrote. Every
  envelope is shown the quarter after.
- **What it is worth** on the card is a real forecast with the lot held, not the
  engine's estimate, which only rivals and bots use.
- **Balance.** Rivals winning unopposed cost the reference bots about one win in
  sixteen over 96 careers, so the bots now bid 70% of worth, as a competent
  operator would; wins then match rules 17. Goldens were regenerated, and rules
  17 goldens are pinned.

### Rules 19: landmarks

Measured with the reference bot, 80 to 92% of an airline's worth is idle cash
from the middle of a career on. Funding a terminal every quarter for twenty
years costs under a tenth of it. From rules 19 a player can give a city a
landmark (`data/landmarks.ts`, `engine/landmarks.ts`).

- **Six gifts,** $30M to $750M in opening-year money, inflating with the era.
  One of each in the world, one to a city, one at a time for each giver, and
  only to a city it flies to. None can start that would open after the end.
- **The money is gone.** A landmark is not an asset, so it comes off net worth
  on the day. In exchange it draws 6 to 30% more travellers to every pair that
  touches the city, for every airline that flies there, for good.
- **Priced as a slope.** In mid-career at the best city, the garden repays in
  roughly 13 to 32 quarters, the opera house in 30 to 60, and the tower not
  within a career. Each card says which, from a real forecast.
- **Found.** Once a year, until the first gift, the desk suggests one to an
  airline with several times its price to spare.
- **Legacy.** The ending shows what was left behind, and three gifts change what
  the airline is remembered as.
- **Balance.** Rivals and the reference bots do not give, so their careers are
  the ones rules 18 played. Goldens were regenerated for the new version number,
  and rules 18 goldens are pinned.

### Two more mandates, and a daily that never rewrites itself

**Over the Andes** (Bogota, 1970, net worth) and **Savanna Star** (Nairobi, 1995,
connecting boardings) put South America and Africa on the start screen. Both
open with three routes flying, because home demand is thin. Over 40 careers by
the five competent reference styles they are each won 29 times
(`fixtures/balance-v18-report.json`), never by the naive one. The daily takes
them in from 27 December 2026; earlier days keep the mandate they were flown with.

### Flying on after the score

A solo career is scored once, when its era ends. `fly_on` (`engine/encore.ts`)
then adds five years at a time to an airline that is still solvent, up to 160
quarters or 2046. `state.encore` holds the added quarters and the verdict,
which nothing later can change: no second medal, fame entry, daily score or
winning achievement. `careerQuarters(state)` is the only answer to "when does
this career end"; do not read `scenario.quarters` for that. The command only
works on a finished career, where every command used to be refused, so it
needs no new rules version and works for careers of any age.

### House rules

`data/houseRules.ts` holds five promises a solo player can make on the start
screen: no loans or leases, every route touching home, twelve aircraft at most,
no route under 2,000 km, none over 2,500 km. `PlayerSetup.house` carries the
choice, so it is part of the replay. `houseBlocks` refuses commands and does
nothing else: prices, demand, rivals and scoring are untouched, which is why it
needs no rules version and why scores still compare. The planner must not
suggest what the rule forbids (`routeBreaksHouse`). Short mandates ignore house
rules, and `notIn` lists eras where one would be hopeless: greedy and cautious
bots reached 131% of the Jet Age target at best with short hops only, against
rivals near 1,000%, and lost the airline in both runs from Sydney.
