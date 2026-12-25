import { getCity } from '../data/cities'
import type { GameState } from '../engine'
import { getAircraftType } from '../data/aircraft'
import { getProject } from '../data/projects'
import { nextExpansion } from '../engine/slots'
import { yearOf, quarterOf } from '../engine/queries'
import { viewSeat } from './session'
import type { WorkspacePage } from './workspace'
import { plural } from './format'

export function DeskTimeline({ state, onTab }: { state: GameState; onTab:(page:WorkspacePage)=>void }) {
  const a=state.airlines[viewSeat()]!
  const entries:{key:string;in:number;title:string;detail:string;page:WorkspacePage}[]=[]
  for(const o of a.orders) entries.push({key:`order-${o.id}`,in:o.quartersLeft,title:`${getAircraftType(o.type).name} delivery`,detail:o.replacesAircraftId ? `Replaces aircraft #${o.replacesAircraftId}` : 'New capacity arriving',page:'orders'})
  for(const b of a.bases ?? []) if(b.opensTurn>state.turn) entries.push({key:`base-${b.city}`,in:b.opensTurn-state.turn,title:`${getCity(b.city).name} base opens`,detail:'Second head office',page:'projects'})
  if(a.projects?.building) { const b=a.projects.building;entries.push({key:'project',in:b.opensTurn-state.turn,title:`${getProject(b.id).stages[b.stage-1]!.name} opens`,detail:getProject(b.id).name,page:'projects'}) }
  for(const p of state.world.pacts ?? []) if(p.seat===a.id) entries.push({key:`pact-${p.rival}-${p.kind}`,in:Math.max(0,p.untilTurn-state.turn),title:`${p.kind==='truce' ? 'Truce' : p.kind==='codeshare' ? 'Codeshare' : 'Fare understanding'} ends`,detail:state.airlines[p.rival]!.name,page:'rivals'})
  if(a.fuelHedge) entries.push({key:'hedge',in:a.fuelHedge.quartersLeft,title:'Fuel protection ends',detail:'Review exposure before expiry',page:'finance'})
  for(const d of a.deals ?? []) entries.push({key:`deal-${d.offerId}`,in:Math.max(0,d.untilTurn-state.turn),title:d.city ? `${d.city} commitment ends` : 'Fuel contract ends',detail:'Accepted board commitment',page:'desk'})
  for(const city of new Set([...Object.keys(a.slots),...a.slotRequests.map((r)=>r.city)])) { const e=nextExpansion(state,city);if(e.quartersAway<=8) entries.push({key:`airport-${city}`,in:e.quartersAway,title:`${city} adds ${plural(e.slots, 'slot')}`,detail:'Airport capacity programme',page:'airports'}) }
  entries.sort((x,y)=>x.in-y.in || x.key.localeCompare(y.key))
  const date=(q:number)=>{const quarter=quarterOf(state)-1+q;return `${yearOf(state)+Math.floor(quarter/4)} Q${quarter%4+1}`}
  return <ol className="desk-timeline" data-testid="desk-timeline">{entries.length ? entries.slice(0,6).map((e)=><li key={e.key}><span>{e.in===0 ? 'This quarter' : date(e.in)}</span><button className="link-btn" onClick={()=>onTab(e.page)}>{e.title}</button><small>{e.detail}</small></li>) : <li><span>No scheduled deliveries or expiries</span><button className="link-btn" onClick={()=>onTab('catalog')}>Compare future fleet options →</button></li>}</ol>
}
