import type { Point } from './movement.ts'
import type { BattleEvent, Team } from './sim.ts'

/** Shared per-seat delivery policy for checkpoint events and replicated audio. */
export function canReceiveBattleEvent(
  event:Partial<BattleEvent>,
  team:Team,
  isVisible:(point:Point)=>boolean,
  isAlly:(otherTeam:Team)=>boolean
){
  if(event.type==='nuclear-global-alert')return true
  if(event.type==='nuclear-warning'||event.type==='nuclear-detected')return event.team!==undefined&&isAlly(event.team)
  if(event.type==='nuclear-explosion'&&event.team===team)return true
  if(Number.isFinite(event.x)&&Number.isFinite(event.y))return isVisible({x:event.x!,y:event.y!})
  return event.team===team
}
