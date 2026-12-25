// What each job on the management team does, in a sentence.
import { getExecRole, type ExecRole, type ExecSkill } from '../data/executives'

const pct = (bp: number) => `${bp % 100 === 0 ? bp / 100 : (bp / 100).toFixed(1)}%`
export function execEffect(role: ExecRole, skill: ExecSkill): string {
  const value = getExecRole(role).values[skill - 1]!
  switch (role) {
    case 'fuel': return `Buys fuel ${pct(value)} cheaper`
    case 'engineering': return `Cuts maintenance bills by ${pct(value)}`
    case 'crews': return `Rosters that cost ${pct(value)} less in crew salaries`
    case 'airports': return `Talks landing fees down by ${pct(value)}`
    case 'office': return `Runs your offices for ${pct(value)} less`
    case 'fares': return `Earns ${pct(value)} more from every ticket`
    case 'sales': return `Finds ${pct(value)} more travellers on every route`
    case 'launches': return `New routes start ${pct(value)} fuller while word gets around`
    case 'relations': return `Rivals sign with you at ${value} standing less`
  }
}
