export type UnitType = 'worker' | 'priest' | 'infantry' | 'archer' | 'cavalry' | 'cannon' | 'transport' | 'gunboat' | 'fastboat' | 'warship' | 'destroyer' | 'armoredship' | 'carrier' | 'carrier-plane' | 'aircraft' | 'interceptor' | 'bomber' | 'b2' | 'aa-vehicle' | 'giant-mech'
/** Physical steering radii shared by live movement and trajectory forecasts. */
export const UNIT_TURN_RADIUS:Partial<Record<UnitType,number>>={
  transport:66,gunboat:48,fastboat:41,warship:98,destroyer:108,armoredship:121,carrier:156,
  aircraft:180,interceptor:180,bomber:210,b2:200,'carrier-plane':170
}

export type Point = { x: number; y: number }

export type MapId = 'strait' | 'lowland' | 'isles'

export type Landmass = { x: number; y: number; rx: number; ry: number }
export type FalloutMovementZone = Point & { radius:number }

const D = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
/** Distance from a point to a closed line segment, including degenerate segments. */
export function movementSegmentDistance(point:Point,start:Point,end:Point){
  const dx=end.x-start.x,dy=end.y-start.y
  const length=dx*dx+dy*dy
  const t=length?clamp(((point.x-start.x)*dx+(point.y-start.y)*dy)/length,0,1):0
  return D(point,{x:start.x+dx*t,y:start.y+dy*t})
}
/** Detect a forward crossing of a point while remaining inside its release corridor. */
export function segmentCrossesPoint(start:Point,end:Point,point:Point,radius:number){
  const dx=end.x-start.x,dy=end.y-start.y,lengthSq=dx*dx+dy*dy
  if(lengthSq<1e-8)return false
  const startAlong=(start.x-point.x)*dx+(start.y-point.y)*dy,endAlong=(end.x-point.x)*dx+(end.y-point.y)*dy
  // A touch at the release plane is not a flyover yet. Keep the order armed
  // until a later position is strictly past the commanded point's plane.
  // A prior tick may have ended exactly on the release plane. Treat that
  // boundary as the start of the next segment so a valid fly-through cannot
  // become permanently unarmed after touching the plane on a tick boundary.
  return startAlong<=1e-6&&endAlong>1e-6&&movementSegmentDistance(point,start,end)<=radius
}
/** Reflect a coordinate back into a closed interval without clamping its motion. */
export function movementReflectWithinBounds(value:number,min:number,max:number){
  const span=max-min,cycle=((value-min)%(span*2)+span*2)%(span*2)
  return cycle<=span?min+cycle:max-(cycle-span)
}
/** Move a heading toward a target along the shortest wrapped arc, up to maxTurn. */
export function movementSteerAngle(current:number,target:number,maxTurn:number){
  const delta=Math.atan2(Math.sin(target-current),Math.cos(target-current))
  return current+clamp(delta,-maxTurn,maxTurn)
}
/** Skip every consecutive route waypoint already inside its capture radius. */
export function movementNextWaypointIndex(position:Point,waypoints:readonly Point[],currentIndex:number,captureRadius:number){
  let index=Math.max(0,currentIndex)
  while(index<waypoints.length&&D(position,waypoints[index])<captureRadius)index++
  return index
}
/** Brake along the current heading so a unit stops inside the target circle. */
export function movementStepToward(position:Point,target:Point,targetGap:number,direction:number,maxStep:number){
  const dx=target.x-position.x,dy=target.y-position.y,forward=dx*Math.cos(direction)+dy*Math.sin(direction),lateralSquared=Math.max(0,dx*dx+dy*dy-forward*forward)
  if(forward>0&&lateralSquared<targetGap*targetGap){
    const stopDistance=forward-Math.sqrt(targetGap*targetGap-lateralSquared)
    return Math.min(maxStep,Math.max(0,stopDistance))
  }
  return maxStep
}
/** Pick the farthest forward route point the unit can safely steer toward. */
export function movementSafeLookaheadIndex(
  position:Point,
  waypoints:readonly Point[],
  currentIndex:number,
  lastCandidate:number,
  heading:number,
  lookaheadDistance:number,
  minimumForward:number,
  turnRadius:number,
  isSegmentClear:(from:Point,to:Point)=>boolean,
  maxTurnSagitta=10,
){
  const headingX=Math.cos(heading),headingY=Math.sin(heading)
  for(let candidate=Math.min(waypoints.length-1,lastCandidate);candidate>currentIndex;candidate--){
    const waypoint=waypoints[candidate],dx=waypoint.x-position.x,dy=waypoint.y-position.y
    if(Math.hypot(dx,dy)>lookaheadDistance||dx*headingX+dy*headingY<minimumForward)continue
    const bearing=Math.atan2(dy,dx),turnAngle=Math.abs(Math.atan2(Math.sin(bearing-heading),Math.cos(bearing-heading)))
    if(turnRadius*(1-Math.cos(turnAngle))>maxTurnSagitta)continue
    if(isSegmentClear(position,waypoint))return candidate
  }
  return currentIndex
}
/** Block fresh fallout entry and require net penetration loss while escaping. */
export function movementFalloutStepBlocked(start:Point,next:Point,zones:readonly FalloutMovementZone[],canTraverse:boolean){
  if(canTraverse)return false
  const containing=zones.filter(zone=>D(start,zone)<zone.radius)
  if(!containing.length)return zones.some(zone=>D(next,zone)<zone.radius)
  const startPenetration=containing.reduce((total,zone)=>total+zone.radius-D(start,zone),0)
  const nextPenetration=zones.reduce((total,zone)=>total+Math.max(0,zone.radius-D(next,zone)),0)
  const entersNewFallout=zones.some(zone=>!containing.includes(zone)&&D(next,zone)<zone.radius)
  return entersNewFallout||nextPenetration>=startPenetration-1e-4
}
export const MAP_SCALE = 1.4
export const WORLD = { width: 2200 * MAP_SCALE, height: 1400 * MAP_SCALE, seaY: 1010 * MAP_SCALE }
const MapDefinition = {} as { name: string; seaY: number; coastWave: [number, number, number, number]; starts2: Point[]; starts4: Point[]; starts8: Point[]; islands: Landmass[] }
const BASE_MAPS: Record<MapId, typeof MapDefinition> = {
  strait: { name: '海峽', seaY: 1010, coastWave: [80, .003, 24, .013], starts2: [{x:265,y:730},{x:1935,y:730}], starts4: [{x:265,y:245},{x:1935,y:245},{x:265,y:785},{x:1935,y:785}], starts8: [{x:230,y:190},{x:1970,y:190},{x:230,y:410},{x:1970,y:410},{x:230,y:630},{x:1970,y:630},{x:230,y:850},{x:1970,y:850}], islands: [] },
  lowland: { name: '大陸', seaY: 1245, coastWave: [42, .002, 18, .009], starts2: [{x:265,y:730},{x:1935,y:730}], starts4: [{x:265,y:245},{x:1935,y:245},{x:265,y:785},{x:1935,y:785}], starts8: [{x:230,y:190},{x:1970,y:190},{x:230,y:410},{x:1970,y:410},{x:230,y:630},{x:1970,y:630},{x:230,y:850},{x:1970,y:850}], islands: [] },
  isles: { name: '群島', seaY: 690, coastWave: [72, .004, 30, .013], starts2: [{x:320,y:315},{x:1880,y:315}], starts4: [{x:320,y:315},{x:1880,y:315},{x:320,y:1030},{x:1880,y:1030}], starts8: [{x:250,y:250},{x:450,y:430},{x:1750,y:250},{x:1950,y:430},{x:250,y:970},{x:450,y:1130},{x:1750,y:970},{x:1950,y:1130}], islands: [{x:350,y:330,rx:290,ry:255},{x:1850,y:330,rx:290,ry:255},{x:350,y:1050,rx:290,ry:255},{x:1850,y:1050,rx:290,ry:255}] }
}
const scalePoint = (point: Point): Point => ({ x: point.x * MAP_SCALE, y: point.y * MAP_SCALE })
export const MAPS: Record<MapId, typeof MapDefinition> = Object.fromEntries(Object.entries(BASE_MAPS).map(([id, map]) => [id, {
  ...map,
  seaY: map.seaY * MAP_SCALE,
  coastWave: [map.coastWave[0] * MAP_SCALE, map.coastWave[1] / MAP_SCALE, map.coastWave[2] * MAP_SCALE, map.coastWave[3] / MAP_SCALE],
  starts2: map.starts2.map(scalePoint), starts4: map.starts4.map(scalePoint), starts8: map.starts8.map(scalePoint),
  islands: map.islands.map(island => ({ ...scalePoint(island), rx: island.rx * MAP_SCALE, ry: island.ry * MAP_SCALE }))
}])) as Record<MapId, typeof MapDefinition>
const SHORE_STEPS=720,TAU=Math.PI*2,shoreProfiles=new WeakMap<Landmass,Float32Array>()
function shoreProfile(island:Landmass){
  let profile=shoreProfiles.get(island)
  if(profile)return profile
  const seed=island.x*.019+island.y*.017
  profile=Float32Array.from({length:SHORE_STEPS},(_,i)=>{
    const angle=i/SHORE_STEPS*TAU
    return 1+Math.sin(angle*3+seed)*.055+
      Math.sin(angle*5-seed*.73)*.04+
      Math.sin(angle*9+seed*1.31)*.028+
      Math.sin(angle*15-seed*1.87)*.02+
      Math.sin(angle*25+seed*2.23)*.014+
      Math.sin(angle*39-seed*2.71)*.009
  })
  shoreProfiles.set(island,profile)
  return profile
}
export function islandBoundaryRadius(island:Landmass,angle:number){
  const profile=shoreProfile(island),position=((angle%TAU)+TAU)%TAU/TAU*SHORE_STEPS,index=Math.floor(position),fraction=position-index
  return profile[index]+(profile[(index+1)%SHORE_STEPS]-profile[index])*fraction
}
function islandCoordinates(island:Landmass,x:number,y:number){
  const nx=(x-island.x)/island.rx,ny=(y-island.y)/island.ry
  return{nx,ny,radius:Math.hypot(nx,ny),angle:Math.atan2(ny,nx)}
}
function islandSignedCoastDistance(island:Landmass,x:number,y:number){
  const p=islandCoordinates(island,x,y)
  return (p.radius-islandBoundaryRadius(island,p.angle))*Math.min(island.rx,island.ry)
}
export function coastlineAt(mapId: MapId, x: number) {
  const [a, f, b, g] = MAPS[mapId].coastWave,centerOffset=x-WORLD.width/2
  const broad=MAPS[mapId].seaY+Math.cos(centerOffset*f)*a+Math.cos(centerOffset*g)*b
  const details=mapId==='strait'?[9,.019,5,.043,2.5,.091]:mapId==='lowland'?[7,.017,4,.051,2,.083]:[10,.022,6,.047,2,.107]
  // Small, overlapping coastal inlets break up the old smooth wave silhouette.
  const detail=MAP_SCALE*(details[0]*Math.cos(centerOffset*details[1]/MAP_SCALE)+
    details[2]*Math.cos(centerOffset*details[3]/MAP_SCALE)+
    details[4]*Math.cos(centerOffset*details[5]/MAP_SCALE))
  return broad+detail
}
export function isLandAt(mapId: MapId, x: number, y: number) {
  const islands = MAPS[mapId].islands
  return islands.length ? islands.some(island => {const p=islandCoordinates(island,x,y);return p.radius<=islandBoundaryRadius(island,p.angle)}) : y < coastlineAt(mapId,x)
}
export function landRegionAt(mapId: MapId, x: number, y: number) {
  const islands=MAPS[mapId].islands
  if(!islands.length)return isLandAt(mapId,x,y)?0:-1
  return islands.findIndex(island=>{const p=islandCoordinates(island,x,y);return p.radius<=islandBoundaryRadius(island,p.angle)})
}
export function coastDistance(mapId: MapId, x: number, y: number) {
  const islands = MAPS[mapId].islands
  if (!islands.length) {
    const x0=clamp(x,25,WORLD.width-25),left=coastlineAt(mapId,Math.max(25,x0-1)),right=coastlineAt(mapId,Math.min(WORLD.width-25,x0+1)),slope=(right-left)/Math.max(1,Math.min(WORLD.width-25,x0+1)-Math.max(25,x0-1))
    return Math.abs(y-coastlineAt(mapId,x0))/Math.hypot(1,slope)
  }
  return Math.min(...islands.map(island=>Math.abs(islandSignedCoastDistance(island,x,y))))
}
export function hasSafeSeaCorridor(mapId:MapId,from:Point,to:Point,clearance:number){
  if(coastDistance(mapId,from.x,from.y)<clearance||coastDistance(mapId,to.x,to.y)<clearance)return false
  const distance=D(from,to),steps=Math.max(1,Math.ceil(distance/32))
  for(let step=1;step<steps;step++){
    const point={x:from.x+(to.x-from.x)*step/steps,y:from.y+(to.y-from.y)*step/steps}
    if(isLandAt(mapId,point.x,point.y)||coastDistance(mapId,point.x,point.y)<clearance)return false
  }
  return true
}
export function coastNormalAt(mapId:MapId,x:number,y:number):Point {
  const islands=MAPS[mapId].islands
  if(!islands.length){
    const x0=clamp(x,25,WORLD.width-25),leftX=Math.max(25,x0-1),rightX=Math.min(WORLD.width-25,x0+1),slope=(coastlineAt(mapId,rightX)-coastlineAt(mapId,leftX))/Math.max(1,rightX-leftX),length=Math.hypot(slope,1)
    return{x:-slope/length,y:1/length}
  }
  const island=islands.reduce((best,candidate)=>{
    return Math.abs(islandSignedCoastDistance(candidate,x,y))<Math.abs(islandSignedCoastDistance(best,x,y))?candidate:best
  })
  // Island shores include sampled coves and headlands, so the smooth ellipse
  // gradient can point along the wrong normal where the actual shore bends.
  // Differentiate the same signed shore metric used by coastDistance instead.
  const sample=2,gx=islandSignedCoastDistance(island,x+sample,y)-islandSignedCoastDistance(island,x-sample,y),gy=islandSignedCoastDistance(island,x,y+sample)-islandSignedCoastDistance(island,x,y-sample),length=Math.hypot(gx,gy)
  if(length<1e-6){const {nx,ny}=islandCoordinates(island,x,y),fallbackX=nx/(island.rx*island.rx),fallbackY=ny/(island.ry*island.ry),fallbackLength=Math.hypot(fallbackX,fallbackY)||1;return{x:fallbackX/fallbackLength,y:fallbackY/fallbackLength}}
  return{x:gx/length,y:gy/length}
}
export const NAVAL_HULL_HALF_LENGTH:Partial<Record<UnitType,number>>={transport:33,gunboat:28,fastboat:24,warship:38,destroyer:43,armoredship:48,carrier:156}
export function navalHullClearance(type:UnitType,beam:number,heading:number|undefined,normal:Point){
  if(heading===undefined)return beam
  const halfLength=NAVAL_HULL_HALF_LENGTH[type]??28,along=Math.abs(Math.cos(heading)*normal.x+Math.sin(heading)*normal.y)
  return halfLength*along+beam*Math.sqrt(Math.max(0,1-along*along))
}
export function navalHullTurnClearance(type:UnitType,beam:number,fromHeading:number,toHeading:number,normal:Point){
  const delta=Math.atan2(Math.sin(toHeading-fromHeading),Math.cos(toHeading-fromHeading))
  const halfLength=NAVAL_HULL_HALF_LENGTH[type]??28,normalHeading=Math.atan2(normal.y,normal.x),endHeading=fromHeading+delta,low=Math.min(fromHeading,endHeading),high=Math.max(fromHeading,endHeading),criticalOffset=Math.atan2(beam,halfLength)
  let clearance=Math.max(navalHullClearance(type,beam,fromHeading,normal),navalHullClearance(type,beam,endHeading,normal))
  for(const offset of [-criticalOffset,criticalOffset]){
    const base=normalHeading+offset,first=Math.ceil((low-base)/Math.PI),last=Math.floor((high-base)/Math.PI)
    for(let turn=first;turn<=last;turn++)clearance=Math.max(clearance,navalHullClearance(type,beam,base+turn*Math.PI,normal))
  }
  return clearance
}
export function coastalPoint(mapId: MapId, point: Point, domain: 'land'|'sea', margin = 40): Point {
  const islands = MAPS[mapId].islands
  if (!islands.length) {
    const x=clamp(point.x,25,WORLD.width-25),left=coastlineAt(mapId,Math.max(25,x-1)),right=coastlineAt(mapId,Math.min(WORLD.width-25,x+1)),slope=(right-left)/Math.max(1,Math.min(WORLD.width-25,x+1)-Math.max(25,x-1)),normalOffset=margin*Math.hypot(1,slope)
    return{x,y:clamp(coastlineAt(mapId,x)+(domain==='land'?-normalOffset:normalOffset),25,WORLD.height-25)}
  }
  let nearest: Point|null=null, best=Infinity
  for (const island of islands) {
    let {nx,ny,angle}=islandCoordinates(island,point.x,point.y)
    let length=Math.hypot(nx,ny)
    if(length===0){nx=0;ny=1;length=1;angle=Math.PI/2}
    const boundary=islandBoundaryRadius(island,angle)
    const radius=domain==='land'?Math.max(.1,boundary-margin/Math.min(island.rx,island.ry)):boundary+margin/Math.min(island.rx,island.ry)
    const x=island.x+nx/length*island.rx*radius, y=island.y+ny/length*island.ry*radius
    const distance=Math.hypot(x-point.x,y-point.y)
    if(distance<best){best=distance;nearest={x,y}}
  }
  return nearest??point
}
export function coastalPointForIsland(mapId:MapId,region:number,toward:Point,domain:'land'|'sea',margin=40):Point|null{
  const island=MAPS[mapId].islands[region]
  if(!island)return null
  const dx=(toward.x-island.x)/island.rx,dy=(toward.y-island.y)/island.ry,baseAngle=Math.atan2(dy,dx),minimumRadius=Math.min(island.rx,island.ry)
  let best:Point|null=null,bestScore=Infinity
  // Search only this island's coast. coastalPoint() deliberately chooses the
  // globally nearest shore, which can snap a cross-island landing back home.
  for(let angleStep=-10;angleStep<=10;angleStep++){
    const angle=baseAngle+angleStep*.035,boundary=islandBoundaryRadius(island,angle)
    for(let depth=0;depth<=24;depth++){
      const clearance=margin+depth*8,radius=domain==='land'?boundary-clearance/minimumRadius:boundary+clearance/minimumRadius
      const point={x:clamp(island.x+Math.cos(angle)*island.rx*radius,25,WORLD.width-25),y:clamp(island.y+Math.sin(angle)*island.ry*radius,25,WORLD.height-25)}
      const actualRegion=landRegionAt(mapId,point.x,point.y),valid=domain==='land'?actualRegion===region&&coastDistance(mapId,point.x,point.y)>=margin:actualRegion<0&&coastDistance(mapId,point.x,point.y)>=margin
      if(!valid)continue
      const score=Math.abs(angleStep)*minimumRadius+depth*8
      if(score<bestScore){best=point;bestScore=score}
      break
    }
  }
  return best
}
export function seaMovementPoint(mapId:MapId,point:Point,margin=45):Point {
  const islands=MAPS[mapId].islands
  const safelyNavigable=!isLandAt(mapId,point.x,point.y)&&coastDistance(mapId,point.x,point.y)>=margin
  return safelyNavigable?point:coastalPoint(mapId,point,'sea',margin)
}
export function navalApproachMargin(type:UnitType){
  // Commands have no final ship heading, so leave enough shore clearance for
  // the hull's worst-case projection (bow-first toward the coast). Otherwise
  // a carrier can be given a destination that center-point routing accepts
  // but the heading-aware movement guard can never enter.
  const beam=type==='carrier'?38:15
  return Math.max(type==='carrier'?83:60,(NAVAL_HULL_HALF_LENGTH[type]??28)+beam+7)
}
export function groundPoint(mapId:MapId,point:Point,margin=40):Point {
  const x=clamp(point.x,25,WORLD.width-25)
  if(MAPS[mapId].islands.length){
    if(isLandAt(mapId,x,point.y)&&coastDistance(mapId,x,point.y)>=margin)return{x,y:clamp(point.y,25,WORLD.height-25)}
    return coastalPoint(mapId,{x,y:clamp(point.y,25,WORLD.height-25)},'land',margin)
  }
  return{x,y:clamp(point.y,25,coastlineAt(mapId,x)-margin)}
}
