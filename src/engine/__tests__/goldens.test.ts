// Golden careers (PLAN.md §5.3): named bot playthroughs pinned by checkpoint
// hash and headline stats. A diff here means the balance moved — run
// `npm run goldens:update`, commit the fixture, and say so in the commit.

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { runCareer } from '../../harness/simulate'
import type { BotName } from '../../harness/bots'

const FIXTURE = join(__dirname, '../../../fixtures/goldens.json')
const UPDATE = process.env.UPDATE_GOLDENS === '1'

interface Golden {
  checkpointHashes: Record<number, string>
  summary: ReturnType<typeof runCareer>['summary']
}

const CAREERS: readonly { name: string; scenario: string; seed: string; bot: BotName; quarters: number }[] = [
  { name: 'greedy-alpha', scenario: 'jet_age', seed: 'alpha', bot: 'greedy', quarters: 40 },
  { name: 'greedy-beta', scenario: 'jet_age', seed: 'beta', bot: 'greedy', quarters: 40 },
  { name: 'naive-alpha', scenario: 'jet_age', seed: 'alpha', bot: 'naive', quarters: 40 },
  { name: 'oil-crisis-greedy', scenario: 'oil_crisis', seed: 'alpha', bot: 'greedy', quarters: 40 },
  { name: 'deregulation-greedy', scenario: 'deregulation', seed: 'alpha', bot: 'greedy', quarters: 40 },
  { name: 'open-skies-greedy', scenario: 'open_skies', seed: 'alpha', bot: 'greedy', quarters: 40 },
  { name: 'lcc-wars-greedy', scenario: 'lcc_wars', seed: 'alpha', bot: 'greedy', quarters: 40 },
]

describe('golden careers', () => {
  const actual: Record<string, Golden> = {}
  for (const career of CAREERS) {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters)
    actual[career.name] = { checkpointHashes: result.checkpointHashes, summary: result.summary }
  }

  if (UPDATE) {
    it('updates the fixture', () => {
      writeFileSync(FIXTURE, JSON.stringify(actual, null, 2) + '\n')
      expect(true).toBe(true)
    })
    return
  }

  const goldens = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<string, Golden>

  for (const career of CAREERS) {
    it(`${career.name} matches its pinned outcome`, () => {
      expect(actual[career.name], `golden ${career.name} missing — run npm run goldens:update`).toBeDefined()
      expect(actual[career.name]).toEqual(goldens[career.name])
    })
  }
})

// Legacy logs remain bit-for-bit identical after new rules ship.
describe('rules 1 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v1-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 1)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})

// Rules 2 is frozen too, including its original maintenance and market units.
describe('rules 2 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v2-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 2)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})

// Rules 3 keeps its original operations and commercial behavior.
describe('rules 3 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v3-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 3)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})

// Rules 4 (earned customer preference, responsive campaigns) stays frozen.
describe('rules 4 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v4-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 4)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})

// Rules 5 (the race, the louder world, the cabin as a product) stays frozen.
describe('rules 5 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v5-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 5)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})

// Rules 6 (the fare decision, warned events, funded terminals) stays frozen:
// it shipped, and careers begun under it must replay exactly.
describe('rules 6 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v6-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 6)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})

// Rules 7 (the second review's fixes) stays frozen:
// it shipped, and careers begun under it must replay exactly.
describe('rules 7 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v7-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 7)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})

// Rules 8 (company projects) stays frozen:
// it shipped, and careers begun under it must replay exactly.
describe('rules 8 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v8-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 8)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})

// Rules 9 (deals with rivals) stays frozen:
// it shipped, and careers begun under it must replay exactly.
describe('rules 9 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v9-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 9)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})

// Rules 10 (new aircraft, launch customers, second bases) stays frozen:
// it shipped, and careers begun under it must replay exactly.
describe('rules 10 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v10-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 10)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})

// Rules 11 (mergers, more world news) stays frozen:
// it shipped, and careers begun under it must replay exactly.
describe('rules 11 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v11-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 11)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})

// Rules 12 (the management team) stays frozen:
// it shipped, and careers begun under it must replay exactly.
describe('rules 12 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v12-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 12)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})

// Rules 13 (airport shares, how hard rivals push) stays frozen:
// it shipped, and careers begun under it must replay exactly.
describe('rules 13 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v13-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 13)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})

// Rules 14 (charters) stays frozen:
// it shipped, and careers begun under it must replay exactly.
describe('rules 14 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v14-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 14)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})

// Rules 15 (titles) stays frozen:
// it shipped, and careers begun under it must replay exactly.
describe('rules 15 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v15-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 15)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})

// Rules 16 (dilemmas) stays frozen:
// it shipped, and careers begun under it must replay exactly.
describe('rules 16 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v16-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 16)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})

// Rules 17 (job offers) stays frozen:
// it shipped, and careers begun under it must replay exactly.
describe('rules 17 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v17-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 17)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})

// Rules 18 (auctions) stays frozen:
// it shipped, and careers begun under it must replay exactly.
describe('rules 18 compatibility', () => {
  const legacy = JSON.parse(readFileSync(join(__dirname, '../../../fixtures/legacy-v18-goldens.json'), 'utf8')) as Record<string, Golden>
  for (const career of CAREERS) it(`preserves ${career.name}`, () => {
    const result = runCareer(career.scenario, career.seed, career.bot, career.quarters, 18)
    expect({ checkpointHashes: result.checkpointHashes, summary: result.summary }).toEqual(legacy[career.name])
  })
})
