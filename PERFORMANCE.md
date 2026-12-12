# Performance and gameplay validation

## Reproducible algorithm comparison

Measured in the same workspace before and after the September 2026 planning
optimizations. Both runs use rules 3, scenario `jet_age`, seed
`planning-profile-v2`, greedy policy, and identical checkpoint hashes. The
65-quarter case has 34 routes and 56 player aircraft. Timings are local Node
medians, not promises about phones or browser frame rates.

| Workload | 20 quarters, before → after | 40 quarters, before → after | 65 quarters, before → after |
| --- | --- | --- | --- |
| Company forecast | 1.03 → 1.10 ms | 1.94 → 1.76 ms | 1.65 → 1.50 ms |
| Balance schedules | 5.86 → 4.35 ms | 18.60 → 15.99 ms | 39.11 → 24.42 ms |
| Network advice | 16.46 → 8.89 ms | 59.78 → 34.09 ms | 94.50 → 64.35 ms |
| Expansion search | 17.10 → 15.57 ms | 39.32 → 36.10 ms | 39.38 → 39.62 ms |

Late-game schedule balancing improves about 38%; advice about 32%. Expansion
search is effectively unchanged. Forecast differences at this scale are noisy.
Advice option counts (18/33/49), feasible expansion counts (6), schedule profit
improvements (3411/10740/36959 $k), and all three state hashes are unchanged.

```bash
npx vite-node tools/profile-planning.ts 3
npx vite-node tools/profile-decisions.ts 3
# Use 4 to profile the current gameplay rules separately.
```

Changes that remove work:

- Build airline/hub adjacency in one pass; reuse indexed direct/connecting paths
  for comparisons on the same network. Route ownership, endpoints, ids and order
  invalidate the index; zero-capacity paths are filtered during each resolution.
- Precompute each leg's fare and demand ramp once per allocation pass. Reuse
  available-choice indices inside capped water filling instead of allocating
  nested arrays and temporary objects each round. Shared-seat allocation order
  and integer rounding remain unchanged.
- Skip the superseded direct-allocation pass for rules 2 and later.
- Reuse direct-market dispatch across fare/service candidates and unchanged rival
  schedules. Full-network checks still validate every recommended change.
- Share one comparison context across UI consumers of an immutable snapshot.
  Quotes, dispatches and topology caches are bounded; previous states have weak
  keys. Hidden outlook/calendar pages preserve controls without recalculating
  forecasts. Calendar rendering groups weeks once instead of scanning all rows
  for every aircraft.

Twenty-eight pinned careers cover current and legacy rules. Independent cached
versus uncached checks include service/fare/frequency changes, route replacement,
closures, unassigned aircraft, adverse operations, and cache eviction.

## Map rendering: the idle cost

Measured on a rules-5 65-quarter greedy career (43 routes, 80 aircraft) in
headless Chromium at 1440×900, as main-thread task time per second while the
map sits untouched, with the CDP `Performance` metrics. Before the September
2026 rendering pass the planes were SMIL `animateMotion` nodes inside the map
SVG and the negotiating rings, event halos and raid dashes were CSS animations
on SVG elements; each of those re-laid-out the SVG every frame.

| Idle map | Task ms/s | Layouts/s |
| --- | --- | --- |
| SMIL planes and SVG CSS animations | ~425 | ~350 |
| Canvas traffic, default density | 38 | 0 |
| Canvas traffic, low density | 30 | 0 |
| Reduced motion | 1 | 0 |

Traffic and those effects now draw on one frame-sized `<canvas>` over the map
layer (`src/ui/traffic.ts`, `src/ui/TrafficCanvas.tsx`): a single
`requestAnimationFrame` loop throttled to 30 fps that stops while the map tab
is off screen, the document is hidden, motion is reduced or nothing flies. It
re-projects through the SVG viewBox and the layer's gesture transform each
frame, so traffic stays on its routes through pans and zooms, and its clock
freezes during a gesture. Density caps are unchanged (24/8 player planes,
12/4 rival planes). The static SVG twins of the rings, halos and threat arcs
remain for reduced motion and for tests, which read the canvas's
`data-planes` and `data-rival-planes` counts.

Two other tab costs from the same pass: the operations calendar folds
unchanged runs of weeks into one span (about 1,000 DOM nodes at 80 aircraft,
down from 11,000), and the Routes tab defers the adviser's and workbench's
company forecasts until their disclosures open (under 100 ms to switch on
the same career, from 250–600 ms). Remaining infinite SVG animations are
transient interaction states only: the selection ring, the planning target
blink and the insolvency pulse.

## Browser workload and device diagnostics

`e2e/performance.spec.ts` restores a genuine rules-4 65-quarter replay with 34
routes and 58 aircraft. It records save loading, globe rotation, advice, capital
outlook, operations calendar, repeated navigation and save/reload fidelity.
Desktop, phone, tablet and enlarged-text layouts check reachable controls and
horizontal overflow. Chromium and WebKit execute the workloads; the phone also
runs in the mobile WebKit project.

Each run attaches `workload.json` and screenshots to the Playwright report.
Measurements include frame-interval p95, long tasks where supported, DOM counts,
heap before/after collection where supported, save bytes and command-save time.
Gates prevent accumulated DOM copies, excessive retained heap and multi-second
adviser stalls. Frame samples are recorded rather than imposing a hardware-
dependent 60 fps assertion on shared CI hosts.

```bash
npx playwright test e2e/performance.spec.ts
npx vite-node tools/browser-workload.ts # regenerate after intentional rule changes
```

Settings → Display → **Map performance diagnostics** shows recent FPS, frame
p95, frames over 50 ms and approximate JS heap when the device exposes it. The
isolated sampler retains at most 120 intervals and stops in hidden tabs.

### Globe frame times

Run `npm run build && node tools/bench-globe.mjs` with Chromium installed
through Playwright or set `PW_CHROMIUM_PATH` to a local Chromium executable.
The benchmark serves the production build and restores the same 65-quarter
career at four viewport sizes. After WebGL becomes ready, it measures three
seconds of stationary traffic and daylight, then six 36-step drags including
release. The final two samples move one pixel per animation frame for 120
frames at 1× and 1.5× zoom and report the initial and moving buffer widths.
Rotation starts at the resting resolution (up to 1024 pixels). Three frame
intervals above 25 ms in a block of 24 draws trigger a single reduction to
448 pixels for the rest of that drag on larger buffers. Each line reports the number of animation frame intervals, p95 in
milliseconds and the count above 25 ms. At 60 Hz, a single refresh takes about
16.7 ms. These timings measure browser frame scheduling. Use the mixed
workload above to include first opening the globe and switching workspaces.

Daylight completes a circuit every four minutes independently of game time.
A visible globe samples the light twice per second while stationary and
updates it with the camera during rotation. Reduced motion fixes the sun.
Hidden views stop the timer and catch up when shown again.

## Hosted browser results

The full 172-test browser run for commit `d06a7c2` passed on September 7,
2026, including all nine large-save workloads and offline planning panels.
These timings include automation/browser scheduling overhead and combine globe
gestures with planning/navigation; they do not isolate map-rendering FPS.

| Metric | Chromium, four layouts | WebKit, five desktop/mobile runs |
| --- | --- | --- |
| Restore 65-quarter save | 1.30–1.46 s | 1.61–2.14 s |
| Request and display advice | 306–499 ms | 445–612 ms |
| Mixed-workload frame p95 | 33–50 ms | 185–320 ms |
| DOM nodes after repeated navigation | Unchanged in every layout | Unchanged in every layout |
| JS heap after collection | Unchanged (coarse browser estimates) | Not exposed |
| Replay save size | 16,061 bytes | 16,061 bytes |

WebKit remains the renderer to investigate next: its mixed-workload long frames
are materially higher even though planning, save fidelity, controls and offline
checks pass. Diagnose individual gesture/paint/layout segments on real devices
before attributing all of this to engine work. The deterministic Node comparison
above isolates the algorithm improvements more directly.

## Strategy and pacing coverage

The rules-4 release probe runs 108 careers: nine scenarios, two independent
`validation-v4` seeds, and naive/greedy/cautious/premium/budget/connector policies.
The existing CI matrix separately requires survival, viable wins, live rivals
and bounded growth; those gates were not relaxed. Commercial doctrine tests
prove distinct earned preferences and viable networks.

```bash
npx vite-node tools/balance-report.ts validation-v4 2 /tmp/balance-v4.json
```

The report includes actual leader changes, quarters within 60% of the leader,
action variety, proposed actions per quarter and repeated proposals. Proposal
counts include rejected bot commands; they measure automation repetition, not
human click counts. These measurements expose remaining balance and pacing work
without pretending that a small seed sample establishes universal fairness.
