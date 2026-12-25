import { expect, it } from 'vitest'
import { applyCommand, newGame, endQuarter } from '../../engine'
import { needsFullReport, whyStop } from '../quarterPacing'
it('keeps quiet reports concise but never hides first quarters, losses, disruptions or decisions', () => {
  let state=newGame('hub_defense','pacing')
  state=endQuarter(state).state
  expect(needsFullReport(state,[],0)).toBe(true)
  state.turn=6
  const stats=state.airlines[0]!.history[0]!
  stats.profit=1000; stats.cash=10000; if(stats.operations)stats.operations.cancelledTrips=0
  state.airlines[0]!.history=[{...stats,turn:4},{...stats,turn:5}];state.world.offers=[]
  expect(needsFullReport(state,[],0)).toBe(false)
  expect(needsFullReport(state,[{type:'offer_made',offerId:1,kind:'fuel_contract',headline:'New choice',expiresTurn:7}],0)).toBe(true)
  expect(needsFullReport(state,[{type:'aircraft_delivered',airline:0,aircraftId:1,aircraftType:'dc8'}],0)).toBe(true)
  state.airlines[0]!.history[1]!.profit=-1
  expect(needsFullReport(state,[],0)).toBe(true)
})

it('flies on through quiet quarters and says why it came back', () => {
  let state=newGame('jet_age','pacing')
  const me=()=>state.airlines[0]!
  state=applyCommand(state,{type:'open_route',from:me().hq,to:'MIA',aircraftId:me().fleet[0]!.id,frequency:10}).state
  for(let q=0;q<4;q++)state=endQuarter(state).state
  const stats={...me().history[0]!,profit:1000,cash:10000,operations:undefined}
  me().history=[{...stats,turn:2},{...stats,turn:3}] as typeof stats[] as never
  state.world.offers=[]
  expect(whyStop(state,[],0)).toBeNull()
  // News only counts where it can touch the network.
  expect(whyStop(state,[{type:'world_event_started',eventId:'hit_film',city:'SYD',region:null}],0)).toBeNull()
  expect(whyStop(state,[{type:'world_event_started',eventId:'hit_film',city:'MIA',region:null}],0)).toContain('news')
  expect(whyStop(state,[{type:'aircraft_delivered',airline:1,aircraftId:1,aircraftType:'dc8_62'}],0)).toBeNull()
  // A replacement already at work needs nobody. A parked aircraft does.
  const flying=me().fleet.find(a=>a.routeId!==null)!, parked={...flying,id:900,routeId:null}
  me().fleet.push(parked)
  expect(whyStop(state,[{type:'aircraft_delivered',airline:0,aircraftId:flying.id,aircraftType:'dc8_62'}],0)).toBeNull()
  expect(whyStop(state,[{type:'aircraft_delivered',airline:0,aircraftId:parked.id,aircraftType:'dc8_62'}],0)).toContain('DC-8')
  expect(whyStop(state,[{type:'route_opened',airline:1,routeId:9,from:'JFK',to:'MIA'}] as never,0)).toContain('against you')
  me().history[1]!.profit=700
  expect(whyStop(state,[],0)).toBeNull()
  me().history[1]!.profit=-1
  expect(whyStop(state,[],0)).toBe('the quarter lost money')
})
