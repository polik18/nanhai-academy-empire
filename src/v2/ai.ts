export type AiDifficulty = 'easy' | 'standard' | 'hard'
export type AiMapId = 'strait' | 'lowland' | 'isles'
export type AiResource = 'food' | 'wood' | 'stone' | 'metal' | 'fuel'

export const AI_NUCLEAR_B2_FLEET_TARGET = 2
export const NUCLEAR_DEFENSE_RESERVATION_SECONDS = 10
export const NUCLEAR_DEFENSE_REVALIDATION_SECONDS = 1

export function aiShouldAssault(era:number,time:number,difficulty:AiDifficulty,mapId:AiMapId){
  // Isles need a longer transport staging window; other maps retain the
  // established conventional assault schedule.
  const assaultTimes:Record<AiDifficulty,number>=mapId==='isles'?{easy:1200,standard:840,hard:780}:{easy:1200,standard:720,hard:480}
  return era>=1&&time>assaultTimes[difficulty]
}

export function aiShouldNavalSortie(era:number,time:number,difficulty:AiDifficulty){
  return era>=1&&time>(difficulty==='easy'?660:difficulty==='hard'?240:360)
}

export function aiShouldAirSortie(era:number,time:number,difficulty:AiDifficulty){
  return era>=3&&time>(difficulty==='easy'?900:360)
}

export function aiShouldLandOnIsles(mapId:AiMapId,era:number,time:number,difficulty:AiDifficulty,nuclearEraEnabled:boolean){
  return mapId==='isles'&&era>=1&&time>(difficulty==='easy'?720:difficulty==='hard'?180:nuclearEraEnabled?300:200)
}

/** Keep an era-three airfield's full cost reserved until a live scaffold owns it. */
export function aiShouldReserveAirfield(era:number,maxEra:number,hasLiveAirfield:boolean){
  return era>=2&&maxEra>=3&&!hasLiveAirfield
}

/** Keep emergency airfield scaffolding ahead of lower-priority unfinished sites. */
export function aiPrioritizeUnfinishedBuildings<T extends string>(types:readonly T[],emergencyAirfieldIncomplete:boolean):T[]{
  const priority=(type:string)=>type==='airfield'&&emergencyAirfieldIncomplete?0:type==='nuclear-plant'?1:type==='mech-yard'?2:type==='outpost'?3:type==='dock'?4:5
  return [...new Set(types)].sort((a,b)=>priority(a)-priority(b))
}

/** Deterministically spread urgent interceptor production across eligible AI seats. */
export function aiInterceptorProductionPlan(eligibleTeams:readonly number[],currentCounts:ReadonlyMap<number,number>,targetTotal:number){
  const teams=[...new Set(eligibleTeams)].sort((a,b)=>a-b)
  const planned=new Map<number,number>(teams.map(team=>[team,currentCounts.get(team)??0]))
  const remaining=Math.max(0,targetTotal-[...currentCounts.values()].reduce((sum,count)=>sum+count,0))
  for(let slot=0;slot<remaining;slot++){
    const producer=teams.reduce<number|undefined>((best,candidate)=>{
      if(best===undefined)return candidate
      const candidateCount=planned.get(candidate)??0,bestCount=planned.get(best)??0
      return candidateCount<bestCount||candidateCount===bestCount&&candidate<best?candidate:best
    },undefined)
    if(producer===undefined)break
    planned.set(producer,(planned.get(producer)??0)+1)
  }
  return planned
}

/** Aggregate strategic goals and preserve the stable, normalized harvest priority. */
export function aiResourceGoalPlan<Resource extends string>(
  resourceOrder:readonly Resource[],
  inventory:Readonly<Record<Resource,number>>,
  ...goals:(Readonly<Partial<Record<Resource,number>>>|null|undefined)[]
):{goal:Record<Resource,number>;deficit:Record<Resource,number>;harvestResource:Resource|undefined}{
  const goal=Object.fromEntries(resourceOrder.map(resource=>[resource,0])) as Record<Resource,number>
  for(const candidate of goals)if(candidate)for(const resource of resourceOrder)goal[resource]+=candidate[resource]??0
  const deficit=Object.fromEntries(resourceOrder.map(resource=>[resource,Math.max(0,goal[resource]-inventory[resource])/Math.max(1,goal[resource])])) as Record<Resource,number>
  const harvestResource=resourceOrder.filter(resource=>deficit[resource]>0).sort((a,b)=>deficit[b]-deficit[a]||resourceOrder.indexOf(a)-resourceOrder.indexOf(b))[0]
  return {goal,deficit,harvestResource}
}

/** Keep the existing deterministic base assignment for AI worker gather roles. */
export function aiWorkerBaseResourceForRole(
  era:number,
  role:number,
  workerCount:number,
  prioritizeWoodGoal:boolean,
  needsGoalFuel:boolean,
  prepareNuclearFuel:boolean,
  needsFoodIncome:boolean,
  foodInventory:number,
):AiResource{
  if(era>=3){
    if(role===0)return 'food'
    if(role===1||role===2&&prioritizeWoodGoal)return 'wood'
    if(role===2)return 'stone'
    if(role===3&&(needsGoalFuel||prepareNuclearFuel))return 'fuel'
    if(role===workerCount-1)return 'fuel'
    if(role===workerCount-2&&needsFoodIncome)return 'food'
    if(role===workerCount-3&&foodInventory<240&&workerCount>=8)return 'food'
    return 'metal'
  }
  if(era>=2&&role===workerCount-1)return 'fuel'
  if(role<2)return 'food'
  if(role===2)return 'wood'
  if(role===3)return 'stone'
  return 'metal'
}

/** Pick the largest deterministic worker roster accepted by a placement rule. */
export function aiChooseConstructionRoster<T>(
  pool:readonly T[],
  maxWorkers:number,
  compare:(a:T,b:T)=>number,
  canAssign:(roster:readonly T[])=>boolean,
):T[]{
  for(let count=Math.min(Math.max(0,maxWorkers),pool.length);count>0;count--){
    const choose=(start:number,selection:T[]):T[]|null=>{
      if(selection.length===count){
        const proposed=[...selection].sort(compare)
        return canAssign(proposed)?proposed:null
      }
      for(let index=start;index<=pool.length-(count-selection.length);index++){
        const result=choose(index+1,[...selection,pool[index]])
        if(result)return result
      }
      return null
    }
    const roster=choose(0,[])
    if(roster)return roster
  }
  return []
}

/** Choose a reachable harvest node while spreading workers with a stable tie break. */
export function aiChooseHarvestNode<T extends {id:number}>(
  candidates:readonly T[],
  plannedHarvesters:ReadonlyMap<number,number>,
  distance:(node:T)=>number,
  competitionPenalty:number,
):T|undefined{
  return [...candidates].sort((a,b)=>
    distance(a)+(plannedHarvesters.get(a.id)??0)*competitionPenalty-
    distance(b)-(plannedHarvesters.get(b.id)??0)*competitionPenalty||a.id-b.id,
  )[0]
}
