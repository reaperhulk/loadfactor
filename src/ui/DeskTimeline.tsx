import { getLandmark } from '../data/landmarks'
import { getLot } from '../data/auctions'
import { careerQuarters } from '../engine/encore'
import { getCity } from '../data/cities'
import type { GameState } from '../engine'
import { getAircraftType } from '../data/aircraft'
import { EXEC_REVIEW_QUARTERS, EXEC_TERM_QUARTERS, getExecRole } from '../data/executives'
import { execPerson } from './bosses'
import { getProject } from '../data/projects'
import { nextExpansion } from '../engine/slots'
import { yearOf, quarterOf } from '../engine/queries'
import { getLivery, viewSeat } from './session'
import { shipName } from './shipNames'
import type { WorkspacePage } from './workspace'
import { plural } from './format'

export function DeskTimeline({ state, onTab }: { state: GameState; onTab:(page:WorkspacePage)=>void }) {
  const a=state.airlines[viewSeat()]!
  const entries:{key:string;in:number;title:string;detail:string;page:WorkspacePage}[]=[]
  for(const o of a.orders) entries.push({key:`order-${o.id}`,in:o.quartersLeft,title:`${getAircraftType(o.type).name} delivery`,detail:o.replacesAircraftId ? `Replaces aircraft #${o.replacesAircraftId}` : 'New capacity arriving',page:'orders'})
  for(const b of a.bases ?? []) if(b.opensTurn>state.turn) entries.push({key:`base-${b.city}`,in:b.opensTurn-state.turn,title:`${getCity(b.city).name} base opens`,detail:'Second head office',page:'projects'})
  for(const l of state.world.landmarks ?? []) if(l.giver===a.id && l.opensTurn>state.turn) entries.push({key:`landmark-${l.id}`,in:l.opensTurn-state.turn,title:`${getLandmark(l.id).name} opens`,detail:`Your gift to ${getCity(l.city).name}`,page:'projects'})
  if(a.projects?.building) { const b=a.projects.building;entries.push({key:'project',in:b.opensTurn-state.turn,title:`${getProject(b.id).stages[b.stage-1]!.name} opens`,detail:getProject(b.id).name,page:'projects'}) }
  for(const e of a.team ?? []) { const served=state.turn-e.sinceTurn,review=EXEC_REVIEW_QUARTERS-served%EXEC_REVIEW_QUARTERS,term=EXEC_TERM_QUARTERS-served;entries.push({key:`exec-${e.id}`,in:Math.min(review,term),title:`${execPerson(state,e.id).name} ${term<=review ? 'retires' : 'is due a review'}`,detail:getExecRole(e.role).title,page:'team'}) }
  for(const f of a.fleet) if(f.charter) entries.push({key:`charter-${f.id}`,in:f.charter.untilTurn-state.turn,title:`${shipName(getLivery(),f.id) ?? getAircraftType(f.type).name} is back`,detail:`Charter to ${getCity(f.charter.to).name}`,page:'charters'})
  for(const p of state.world.pacts ?? []) if(p.seat===a.id) entries.push({key:`pact-${p.rival}-${p.kind}`,in:Math.max(0,p.untilTurn-state.turn),title:`${p.kind==='truce' ? 'Truce' : p.kind==='codeshare' ? 'Codeshare' : 'Fare understanding'} ends`,detail:state.airlines[p.rival]!.name,page:'rivals'})
  for(const l of a.lots ?? []) entries.push({key:`lot-${l.lot}-${l.untilTurn}`,in:Math.max(0,l.untilTurn-state.turn),title:`${getLot(l.lot).name} ends`,detail:'Won at auction',page:'finance'})
  if(a.fuelHedge) entries.push({key:'hedge',in:a.fuelHedge.quartersLeft,title:'Fuel protection ends',detail:'Review exposure before expiry',page:'finance'})
  for(const d of a.deals ?? []) entries.push({key:`deal-${d.offerId}`,in:Math.max(0,d.untilTurn-state.turn),title:d.city ? `${d.city} commitment ends` : 'Fuel contract ends',detail:'Accepted board commitment',page:'desk'})
  const programmes=new Map<number,{city:string;slots:number}[]>()
  for(const city of new Set([...Object.keys(a.slots),...a.slotRequests.map((r)=>r.city)])) { const e=nextExpansion(state,city);if(e.quartersAway<=8) programmes.set(e.quartersAway,[...(programmes.get(e.quartersAway) ?? []),{city,slots:e.slots}]) }
  // Airports that build in the same quarter share one line.
  for(const [quarters,list] of programmes) { const names=list.map((x)=>x.city).sort();entries.push({key:`airport-${names[0]}`,in:quarters,title:list.length===1 ? `${names[0]} adds ${plural(list[0]!.slots,'slot')}` : `${names.slice(0,4).join(', ')}${names.length>4 ? ` and ${names.length-4} more` : ''} add slots`,detail:'Airport capacity programme',page:'airports'}) }
  const left=careerQuarters(state)-state.turn // nothing after the last quarter matters
  entries.splice(0,entries.length,...entries.filter((e)=>e.in<left))
  entries.sort((x,y)=>x.in-y.in || x.key.localeCompare(y.key))
  const date=(q:number)=>{const quarter=quarterOf(state)-1+q;return `${yearOf(state)+Math.floor(quarter/4)} Q${quarter%4+1}`}
  return <ol className="desk-timeline" data-testid="desk-timeline">{entries.length ? entries.slice(0,6).map((e)=><li key={e.key}><span>{e.in===0 ? 'This quarter' : date(e.in)}</span><button className="link-btn" onClick={()=>onTab(e.page)}>{e.title}</button><small>{e.detail}</small></li>) : <li><span>No scheduled deliveries or expiries</span><button className="link-btn" onClick={()=>onTab('catalog')}>Compare future fleet options →</button></li>}</ol>
}
