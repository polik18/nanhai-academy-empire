export type Faction = 'jianguo' | 'guoyu' | 'shiyou'
export type Team = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
export type Resource = 'food' | 'wood' | 'stone' | 'metal' | 'fuel'
export type Wallet = Record<Resource, number>
export type Domain = 'land' | 'sea' | 'air'
export type UnitType = 'worker' | 'priest' | 'infantry' | 'archer' | 'cavalry' | 'cannon' | 'transport' | 'gunboat' | 'fastboat' | 'warship' | 'destroyer' | 'armoredship' | 'carrier' | 'carrier-plane' | 'aircraft' | 'interceptor' | 'bomber' | 'b2' | 'aa-vehicle' | 'giant-mech'
export type BuildingType = 'hq' | 'barracks' | 'range' | 'stable' | 'forge' | 'dock' | 'airfield' | 'house' | 'farm' | 'mine' | 'quarry' | 'church' | 'outpost' | 'tower' | 'windfarm' | 'shelter' | 'nuclear-plant' | 'mech-yard' | 'wall' | 'gate'
export type Point = { x: number; y: number }
export type AIDifficulty = 'easy' | 'standard' | 'hard'
export type MapId = 'strait' | 'lowland' | 'isles'
export const NATURAL_RESOURCE_REGROWTH:Record<MapId,Partial<Record<Resource,number>>>= {
  strait:{wood:2.5,fuel:1.5},
  lowland:{wood:2.5,fuel:1.5},
  isles:{food:6,wood:34,stone:2,metal:2,fuel:1.5}
}
export function naturalResourceRegrowthRate(mapId:MapId,resource:Resource,playerCount=2){
  const rate=NATURAL_RESOURCE_REGROWTH[mapId][resource]??0
  return mapId==='isles'&&resource==='wood'&&playerCount>4?rate*2:rate
}
export type TechId = 'logistics' | 'weapons' | 'fortress' | 'naval' | 'aviation' | 'ironwall' | 'swiftcavalry' | 'tidewing' | 'deepmining' | 'recycling' | 'renewables' | 'trade' | 'nuclear-engineering' | 'giant-mech-engineering' | 'strategic-nuclear-weapons'
export type TradeDeal = 'food-metal' | 'wood-energy' | 'metal-food' | 'metal-wood' | 'food-wood'
export type Landmass = { x: number; y: number; rx: number; ry: number }
const REPLAY_ACTION_LOG_LIMIT=512*1024
const MAP_SCALE = 1.4
export const WORLD = { width: 2200 * MAP_SCALE, height: 1400 * MAP_SCALE, seaY: 1010 * MAP_SCALE }
export const NUCLEAR_SHOCK_RADIUS = 1200
export const NUCLEAR_SHOCK_DURATION = 30
export const NUCLEAR_SHOCK_EFFICIENCY = .5
export const NUCLEAR_LETHAL_RADIUS = 260
export const NUCLEAR_FALLOUT_RADIUS = 150
export const NUCLEAR_BLAST_DURATION_SECONDS = 7.2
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
function coastNormalAt(mapId:MapId,x:number,y:number):Point {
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
const NAVAL_HULL_HALF_LENGTH:Partial<Record<UnitType,number>>={transport:33,gunboat:28,fastboat:24,warship:38,destroyer:43,armoredship:48,carrier:156}
function navalHullClearance(type:UnitType,beam:number,heading:number|undefined,normal:Point){
  if(heading===undefined)return beam
  const halfLength=NAVAL_HULL_HALF_LENGTH[type]??28,along=Math.abs(Math.cos(heading)*normal.x+Math.sin(heading)*normal.y)
  return halfLength*along+beam*Math.sqrt(Math.max(0,1-along*along))
}
function navalHullTurnClearance(type:UnitType,beam:number,fromHeading:number,toHeading:number,normal:Point){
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
function seaMovementPoint(mapId:MapId,point:Point,margin=45):Point {
  const islands=MAPS[mapId].islands
  const safelyNavigable=!isLandAt(mapId,point.x,point.y)&&coastDistance(mapId,point.x,point.y)>=margin
  return safelyNavigable?point:coastalPoint(mapId,point,'sea',margin)
}
function navalApproachMargin(type:UnitType){
  // Commands have no final ship heading, so leave enough shore clearance for
  // the hull's worst-case projection (bow-first toward the coast). Otherwise
  // a carrier can be given a destination that center-point routing accepts
  // but the heading-aware movement guard can never enter.
  const beam=type==='carrier'?38:15
  return Math.max(type==='carrier'?83:60,(NAVAL_HULL_HALF_LENGTH[type]??28)+beam+7)
}
function groundPoint(mapId:MapId,point:Point,margin=40):Point {
  const x=clamp(point.x,25,WORLD.width-25)
  if(MAPS[mapId].islands.length){
    if(isLandAt(mapId,x,point.y)&&coastDistance(mapId,x,point.y)>=margin)return{x,y:clamp(point.y,25,WORLD.height-25)}
    return coastalPoint(mapId,{x,y:clamp(point.y,25,WORLD.height-25)},'land',margin)
  }
  return{x,y:clamp(point.y,25,coastlineAt(mapId,x)-margin)}
}

export const TRANSPORT_CAPACITY = 4
export const GIANT_MECH_WADING_DEPTH = 120
export const GIANT_MECH_COLLISION_RADIUS = 40
export const GIANT_MECH_SELECTION_RADIUS = 108
export const ERAS = ['拓荒時代', '工業時代', '現代時代', '新能源時代', '核能時代'] as const
export const FACTIONS: Record<Faction, { name: string; color: string; slogan: string; gather: number; strategicGather: number; armor: number; mobility: number; naval: number }> = {
  jianguo: { name: '健國中學', color: '#60b8e8', slogan: '重裝防線 · 建築與部隊護甲 +10%', gather: 1, strategicGather: 1, armor: 1.10, mobility: 1, naval: 1 },
  guoyu: { name: '國語時小', color: '#e6b16b', slogan: '機動擴張 · 部隊移動速度 +4%', gather: 1, strategicGather: 1, armor: 1, mobility: 1.04, naval: 1 },
  shiyou: { name: '國語實幼', color: '#b99ae8', slogan: '採集 +8% · 金屬燃料 +30% · 海空傷害 +15%', gather: 1.08, strategicGather: 1.2, armor: 1, mobility: 1, naval: 1.15 }
}
export const RESOURCE_NAMES: Record<Resource, string> = { food: '食物', wood: '木材', stone: '石材', metal: '金屬', fuel: '能源' }
export const UNIT_NAMES: Record<UnitType, string> = { worker: '拓荒者', priest: '神父', infantry: '步兵', archer: '弓箭兵', cavalry: '騎兵', cannon: '野戰炮', transport: '運輸船', gunboat: '武裝帆船', fastboat: '魚雷艇', warship: '戰艦', destroyer: '防空驅逐艦', armoredship: '鐵甲戰艦', carrier: '航空母艦', 'carrier-plane': '艦載機', aircraft: '偵察機', interceptor: '截擊機', bomber: '轟炸機', b2: 'B-2 核轟炸機', 'aa-vehicle': '防空砲車', 'giant-mech': '巨神兵' }
export const BUILDING_NAMES: Record<BuildingType, string> = { hq: '主城', barracks: '兵營', range: '靶場', stable: '馬廄', forge: '鑄造所', dock: '港口', airfield: '機場', house: '民居', farm: '農田', mine: '礦坑', quarry: '石礦', church: '教堂', outpost: '前哨', tower: '防禦塔', windfarm: '風力發電站', shelter: '防空洞', 'nuclear-plant': '核電廠', 'mech-yard': '機甲工坊', wall: '城牆', gate: '城門' }
const empty = (): Wallet => ({ food: 0, wood: 0, stone: 0, metal: 0, fuel: 0 })
const cost = (data: Partial<Wallet>): Wallet => ({ ...empty(), ...data })
const NUCLEAR_BOMB_COST = cost({ metal: 320, fuel: 360 })
const AI_NUCLEAR_B2_FLEET_TARGET = 2
const NUCLEAR_INTERCEPT_SPEED_MULTIPLIER = 1.4
export const UNIT: Record<UnitType, { era: number; domain: Domain; home: BuildingType; cost: Wallet; hp: number; damage: number; range: number; speed: number; cooldown: number; pop: number }> = {
  worker: { era: 0, domain: 'land', home: 'hq', cost: cost({ food: 45 }), hp: 65, damage: 4, range: 22, speed: 72, cooldown: 1.2, pop: 1 },
  priest: { era: 0, domain: 'land', home: 'church', cost: cost({}), hp: 72, damage: 0, range: 0, speed: 72, cooldown: 1, pop: 0 },
  infantry: { era: 0, domain: 'land', home: 'barracks', cost: cost({ food: 55, wood: 15 }), hp: 115, damage: 14, range: 24, speed: 78, cooldown: .9, pop: 1 },
  archer: { era: 0, domain: 'land', home: 'range', cost: cost({ food: 45, wood: 45 }), hp: 75, damage: 12, range: 180, speed: 76, cooldown: 1.2, pop: 1 },
  cavalry: { era: 1, domain: 'land', home: 'stable', cost: cost({ food: 100, wood: 25, metal: 20 }), hp: 170, damage: 23, range: 30, speed: 122, cooldown: 1, pop: 2 },
  cannon: { era: 2, domain: 'land', home: 'forge', cost: cost({ wood: 120, metal: 165 }), hp: 205, damage: 82, range: 270, speed: 38, cooldown: 3.1, pop: 4 },
  transport: { era: 0, domain: 'sea', home: 'dock', cost: cost({ food: 60, wood: 120 }), hp: 260, damage: 7, range: 28, speed: 70, cooldown: 1.4, pop: 4 },
  gunboat: { era: 1, domain: 'sea', home: 'dock', cost: cost({ food: 55, wood: 105, metal: 35 }), hp: 245, damage: 22, range: 190, speed: 88, cooldown: 1.3, pop: 3 },
  fastboat: { era: 1, domain: 'sea', home: 'dock', cost: cost({ food: 45, wood: 90, metal: 50 }), hp: 200, damage: 24, range: 175, speed: 142, cooldown: 1.1, pop: 2 },
  warship: { era: 2, domain: 'sea', home: 'dock', cost: cost({ wood: 160, metal: 95 }), hp: 350, damage: 37, range: 310, speed: 83, cooldown: 2, pop: 4 },
  destroyer: { era: 3, domain: 'sea', home: 'dock', cost: cost({ wood: 140, metal: 180, fuel: 120 }), hp: 520, damage: 40, range: 290, speed: 72, cooldown: 1.4, pop: 5 },
  armoredship: { era: 3, domain: 'sea', home: 'dock', cost: cost({ wood: 320, metal: 360, fuel: 250 }), hp: 980, damage: 88, range: 365, speed: 47, cooldown: 2.25, pop: 8 },
  carrier: { era: 4, domain: 'sea', home: 'dock', cost: cost({ food: 520, wood: 820, stone: 260, metal: 1180, fuel: 860 }), hp: 1900, damage: 190, range: 560, speed: 32, cooldown: 5, pop: 15 },
  // v1.788（20 項）：艦載機是航母的編隊單位，不可手動訓練（見
  // trainFailureReason），也不佔人口（人口已算在航母的 15 人上）。
  // 單機傷害 12、冷卻 2 秒，七機齊射約 42／秒，與航母舊有的抽象
  // 投射物（190／5 秒 ≈ 38／秒）接近，不另做平衡調整。
  'carrier-plane': { era: 4, domain: 'air', home: 'dock', cost: cost({}), hp: 90, damage: 12, range: 260, speed: 190, cooldown: 2, pop: 0 },
  aircraft: { era: 3, domain: 'air', home: 'airfield', cost: cost({ metal: 110, fuel: 60 }), hp: 125, damage: 9, range: 180, speed: 215, cooldown: 1.5, pop: 2 },
  interceptor: { era: 3, domain: 'air', home: 'airfield', cost: cost({ metal: 120, fuel: 70 }), hp: 145, damage: 24, range: 240, speed: 210, cooldown: .9, pop: 3 },
  bomber: { era: 3, domain: 'air', home: 'airfield', cost: cost({ metal: 185, fuel: 135 }), hp: 230, damage: 52, range: 220, speed: 128, cooldown: 3, pop: 5 },
  'aa-vehicle': { era: 2, domain: 'land', home: 'forge', cost: cost({ wood: 45, metal: 115, fuel: 35 }), hp: 175, damage: 32, range: 205, speed: 52, cooldown: 1.1, pop: 2 },
  'giant-mech': { era: 4, domain: 'land', home: 'mech-yard', cost: cost({ food: 560, stone: 240, metal: 820, fuel: 520 }), hp: 1760, damage: 148, range: 62, speed: 30, cooldown: 2.35, pop: 12 },
  b2: { era: 4, domain: 'air', home: 'airfield', cost: cost({ metal: 720, fuel: 620 }), hp: 840, damage: 0, range: 320, speed: 110, cooldown: 1, pop: 11 }
}
const NAVAL_COMBAT_TYPES: UnitType[] = ['gunboat', 'fastboat', 'warship', 'destroyer', 'armoredship', 'carrier']
const LAND_ANTI_AIR_TYPES:ReadonlySet<UnitType>=new Set(['aa-vehicle'])
const UNIT_TURN_RADIUS:Partial<Record<UnitType,number>>={
  // Smaller craft answer the helm more closely; large hulls retain a wider
  // but reduced arc so swept-hull shore and building guards remain effective.
  transport:66,gunboat:48,fastboat:41,warship:98,destroyer:108,armoredship:121,carrier:156,
  aircraft:180,interceptor:180,bomber:210,b2:200,'carrier-plane':170
}
export const AIR_SORTIE_SECONDS:Partial<Record<UnitType,number>>={aircraft:72,interceptor:58,bomber:48,b2:108,'carrier-plane':42}
// v1.788（20 項）：航母七機編隊。待命／整補中的艦載機不是單位，
// 只記在航母身上的待命數與整補佇列裡（不會被誤打、不用額外快照
// 欄位）；出動後才成為真實單位。返艦整補 6 秒，戰損後重建 30 秒。
export const CARRIER_WING_SIZE=7
export const CARRIER_WING_SERVICE_SECONDS=6
export const CARRIER_WING_REBUILD_SECONDS=30
const AIRFIELD_SERVICE_SECONDS=12
export const MECH_REPAIR_RATE=24
export const WORKER_DEMOLISH_RATE=24
export const TRAIN_TIME: Record<UnitType,number> = { worker:3, priest:0, infantry:5, archer:5, cavalry:5, cannon:5, transport:5, gunboat:5, fastboat:6, warship:9, destroyer:9, armoredship:13, carrier:58, 'carrier-plane':0, aircraft:9, interceptor:5, bomber:5, b2:42, 'aa-vehicle':10, 'giant-mech':42 }
export const RESEARCH_TIME: Record<TechId, number> = { logistics: 8, weapons: 10, fortress: 10, naval: 12, aviation: 14, ironwall: 12, swiftcavalry: 12, tidewing: 14, deepmining: 12, recycling: 12, renewables: 14, trade: 10, 'nuclear-engineering': 22, 'giant-mech-engineering': 24, 'strategic-nuclear-weapons': 30 }
export const ERA_TIME: Record<number, number> = { 1: 14, 2: 20, 3: 26, 4: 36 }
export const BUILDING: Record<BuildingType, { era: number; cost: Wallet; hp: number; radius: number; buildTime: number }> = {
  hq: { era: 0, cost: cost({ wood: 350, stone: 200 }), hp: 1200, radius: 58, buildTime: 20 },
  barracks: { era: 0, cost: cost({ wood: 130, stone: 45 }), hp: 430, radius: 35, buildTime: 8 },
  range: { era: 0, cost: cost({ wood: 150 }), hp: 350, radius: 35, buildTime: 8 },
  stable: { era: 1, cost: cost({ wood: 170, stone: 90 }), hp: 420, radius: 38, buildTime: 10 },
  forge: { era: 2, cost: cost({ wood: 160, stone: 140, metal: 90 }), hp: 470, radius: 40, buildTime: 13 },
  dock: { era: 0, cost: cost({ wood: 180, stone: 80 }), hp: 390, radius: 42, buildTime: 11 },
  airfield: { era: 3, cost: cost({ wood: 220, stone: 120, metal: 180 }), hp: 430, radius: 45, buildTime: 15 },
  house: { era: 0, cost: cost({ wood: 75 }), hp: 200, radius: 29, buildTime: 5 },
  farm: { era: 0, cost: cost({ wood: 95 }), hp: 250, radius: 32, buildTime: 7 },
  mine: { era: 0, cost: cost({ wood: 150, stone: 80, metal: 35 }), hp: 340, radius: 35, buildTime: 12 },
  quarry: { era: 0, cost: cost({ wood: 110, stone: 65 }), hp: 330, radius: 35, buildTime: 10 },
  church: { era: 0, cost: cost({ wood: 190, stone: 140 }), hp: 420, radius: 39, buildTime: 13 },
  outpost: { era: 0, cost: cost({ wood: 90, stone: 50 }), hp: 290, radius: 27, buildTime: 7 },
  tower: { era: 1, cost: cost({ wood: 80, stone: 120 }), hp: 380, radius: 29, buildTime: 9 },
  windfarm: { era: 2, cost: cost({ wood: 170, stone: 90, metal: 120 }), hp: 320, radius: 36, buildTime: 16 },
  shelter: { era: 1, cost: cost({ wood: 180, stone: 160, metal: 60 }), hp: 720, radius: 38, buildTime: 22 },
  'nuclear-plant': { era: 4, cost: cost({ wood: 240, stone: 320, metal: 520, fuel: 260 }), hp: 900, radius: 48, buildTime: 30 },
  'mech-yard': { era: 4, cost: cost({ wood: 120, stone: 240, metal: 540, fuel: 180 }), hp: 860, radius: 50, buildTime: 32 },
  wall: { era: 0, cost: cost({ wood: 18, stone: 34 }), hp: 560, radius: 18, buildTime: 4 },
  gate: { era: 0, cost: cost({ wood: 42, stone: 58, metal: 12 }), hp: 680, radius: 23, buildTime: 6 }
}
// v1.781（A-11）：牆線段數的唯一算法。預覽（render.ts ghost）與實際
// 落點（main.ts runBuildAt）共用同一函數，預覽不再保留 64 段硬上限——
// 地圖最長斜線約 3651 單位、牆段間距 46，需 81 段，舊預覽只畫 65 段且
// 以全長均分，落點與實際最多差 730 單位。段數只由起終點距離與牆／門
// 半徑決定，地圖邊界限制線長，不需任意截斷。
export function wallLineSegments(type:'wall'|'gate',length:number){
  const spacing=BUILDING[type].radius*2+10
  const steps=length<1?0:Math.ceil(length/spacing)
  return{spacing,steps,segments:steps===0?1:steps+1}
}
function buildingCommandPickRadius(type:BuildingType){
  const radius=BUILDING[type].radius
  const width=type==='mine'||type==='quarry'?130:type==='church'?Math.max(112,Math.min(156,radius*3.2)):type==='mech-yard'?Math.max(150,Math.min(200,radius*3.6)):type==='wall'?radius*3:type==='gate'?radius*3.35:Math.max(82,Math.min(190,radius*2.7))
  return Math.max(radius+18,width/2+12)
}
// v1.768（A-9）／v1.773（A-10）：點選要對齊建築圖像。圖像以建築中心為錨點向上繪製
// （圖集／專用圖的錨點為高度 0.88 處、礦坑／石礦／防空洞為 0.78 處），
// 只按寬度算的圓形半徑蓋得住水平外緣，卻蓋不住圖像頂部：實測圖像頂部
// 中央可見像素距中心 60–123 單位、7–24% 可見像素落在圓外，點屋頂就
// 命令失敗。本函數回傳與 render.ts 同一幾何的圖像矩形（半寬／頂部／
// 底部，皆含 12 單位邊界），拆除（A-9）與工坊返修（A-10）分支皆以
// 「圓內或矩形內」判定。城牆／城門圖像繞連接軸旋轉、軸對齊矩形無法表
// 達，且實測圓形已蓋住其可見像素（最大可見距離 27.5／42.0，小於半徑
// 39／50.5），故不另設矩形。機甲工坊與核電廠另取專用圖與圖集備援（專
// 用圖下載中畫圖集格）兩者中較大的矩形；專用圖高寬比取自素材檔（教堂
// 702/768、機甲工坊／核電廠 512/768）。
function buildingImagePickRect(type:BuildingType):{halfWidth:number;top:number;bottom:number}|undefined{
  if(type==='wall'||type==='gate')return undefined
  const radius=BUILDING[type].radius,margin=12
  const size=Math.max(82,Math.min(190,radius*2.7))
  if(type==='mine'||type==='quarry')return{halfWidth:65+margin,top:130*.78+margin,bottom:130*.22+margin}
  if(type==='shelter')return{halfWidth:56+margin,top:112*.78+margin,bottom:112*.22+margin}
  let width=size,height=size
  if(type==='church'){width=Math.max(112,Math.min(156,radius*3.2));height=width*702/768}
  else if(type==='mech-yard'){width=Math.max(150,Math.min(200,radius*3.6));height=width*512/768}
  else if(type==='nuclear-plant'){height=size*512/768}
  const tall=Math.max(height,size)
  return{halfWidth:Math.max(width,size)/2+margin,top:tall*.88+margin,bottom:tall*.12+margin}
}
function demolishPickHit(building:{x:number;y:number;type:BuildingType},x:number,y:number){
  const rect=buildingImagePickRect(building.type)
  if(!rect)return false
  return Math.abs(x-building.x)<=rect.halfWidth&&building.y-y<=rect.top&&y-building.y<=rect.bottom
}
// v1.773（A-10）：工坊返修點選與拆除共用同一圖像矩形。機甲工坊圖像
// 寬 180、矩形頂部 130.8，但舊圓形半徑只有 102，點圖像上緣側邊
// （如 dx+81、dy-65，距中心 103.9）會落到圓外、變成一般移動。
function repairPickHit(building:{x:number;y:number;type:BuildingType},x:number,y:number){
  return demolishPickHit(building,x,y)
}
export const ERA_COST: Wallet[] = [empty(), cost({ food: 320, wood: 200 }), cost({ food: 440, stone: 200, metal: 130 }), cost({ food: 530, metal: 350, fuel: 120 }), cost({ food: 720, stone: 260, metal: 480, fuel: 420 })]
export const TECHNOLOGIES: Record<TechId, { name: string; era: number; building: BuildingType; cost: Wallet; description: string; faction?: Faction }> = {
  logistics: { name: '補給網', era: 0, building: 'hq', cost: cost({ food: 65, wood: 45 }), description: '拓荒者採集效率 +20%' },
  weapons: { name: '鍛刃工藝', era: 1, building: 'barracks', cost: cost({ food: 100, metal: 70 }), description: '陸軍傷害 +15%' },
  fortress: { name: '堡壘結構', era: 1, building: 'hq', cost: cost({ stone: 150, wood: 70 }), description: '建築承傷降低 15%' },
  naval: { name: '船體加固', era: 2, building: 'dock', cost: cost({ wood: 100, metal: 90 }), description: '武裝艦艇生命與航速 +20%' },
  aviation: { name: '升力翼型', era: 3, building: 'airfield', cost: cost({ metal: 120, fuel: 65 }), description: '空軍生命與傷害 +18%' },
  ironwall: { name: '鐵壁衛隊', era: 1, building: 'barracks', cost: cost({ stone: 110, metal: 70 }), description: '健國中學專屬：步兵承受傷害 -20%', faction: 'jianguo' },
  swiftcavalry: { name: '疾風騎隊', era: 1, building: 'stable', cost: cost({ food: 100, metal: 65 }), description: '國語時小專屬：騎兵移動速度 +25%', faction: 'guoyu' },
  tidewing: { name: '潮翼偵察', era: 2, building: 'dock', cost: cost({ metal: 135, fuel: 60 }), description: '國語實幼專屬：海空射程 +15%、偵察機視野 +35%', faction: 'shiyou' },
  deepmining: { name: '深層採礦', era: 2, building: 'forge', cost: cost({ food: 90, metal: 100 }), description: '金屬與能源採集效率 +30%' },
  recycling: { name: '戰場回收', era: 2, building: 'forge', cost: cost({ wood: 100, metal: 80 }), description: '建築廢墟可回收的材料提高至 40%' },
  renewables: { name: '再生能源', era: 2, building: 'forge', cost: cost({ wood: 100, stone: 70, metal: 75 }), description: '解鎖風力發電站；每座每秒生產 0.4 能源' },
  trade: { name: '區域貿易', era: 2, building: 'forge', cost: cost({ food: 90, wood: 90, stone: 45 }), description: '解鎖資源交換市場；木材短缺時可用金屬補充船隻與建築材料，群島另有未研發也可使用的高成本應急採購' },
  'nuclear-engineering': { name: '核工程', era: 4, building: 'forge', cost: cost({ food: 260, stone: 180, metal: 320, fuel: 180 }), description: '解鎖核電廠；每座每秒生產 1.2 能源' },
  'giant-mech-engineering': { name: '巨神兵工程', era: 4, building: 'nuclear-plant', cost: cost({ food: 320, stone: 220, metal: 420, fuel: 240 }), description: '解鎖機甲工坊與巨神兵；巨神兵可近身攻擊單位與建築，並在淺水涉行' },
  'strategic-nuclear-weapons': { name: '戰略核武', era: 4, building: 'nuclear-plant', cost: cost({ food: 440, stone: 280, metal: 620, fuel: 520 }), description: '解鎖 B-2 核轟炸機與核彈製造；核彈有裝載、預警、攔截和返航補給流程' }
}
export const COUNTERS: Record<UnitType | 'tower', Partial<Record<UnitType | BuildingType, number>>> = {
  worker: {},
  priest: {},
  infantry: { cavalry: 1.25 },
  archer: { infantry: 1.35, worker: 1.15 },
  cavalry: { archer: 1.45, cannon: 1.45 },
  cannon: { hq: 1.8, barracks: 1.8, range: 1.8, stable: 1.8, forge: 1.8, dock: 1.8, airfield: 1.8, house: 1.8, outpost: 1.8, tower: 1.8 },
  transport: {},
  gunboat: { transport: 1.5, fastboat: .8, warship: 1.15 },
  fastboat: { transport: 1.65, gunboat: 1.25, warship: .65, destroyer: .5, armoredship: .45, carrier: .35 },
  warship: { transport: 1.25, fastboat: 1.3, gunboat: 1.2, carrier: .7, hq: 1.2, barracks: 1.2, range: 1.2, stable: 1.2, forge: 1.2, dock: 1.2, airfield: 1.2, house: 1.2, outpost: 1.2, tower: 1.2 },
  destroyer: { aircraft: 1.5, interceptor: 1.3, bomber: 1.5, b2: 1.5, 'carrier-plane': 1.5, carrier: 1.1, transport: .85, fastboat: .75, gunboat: .9, warship: .9, armoredship: .85 },
  armoredship: { transport: 1.4, gunboat: 1.3, warship: 1.35, carrier: .72, hq: 1.55, barracks: 1.45, range: 1.45, stable: 1.45, forge: 1.45, dock: 1.45, airfield: 1.45, house: 1.45, outpost: 1.45, tower: 1.45 },
  carrier: { transport: 1.8, gunboat: 1.35, fastboat: .7, warship: 1.25, destroyer: .9, armoredship: 1.35, aircraft: .55, interceptor: .55, bomber: .7, b2: .6, 'carrier-plane': .55, hq: 1.25, dock: 1.35, airfield: 1.35, tower: 1.25 },
  // v1.788（20 項）：艦載機的相剋與轟炸機相近，但以艦艇與建築為主
  // （戰艦／驅逐艦／鐵甲艦／航母 1.2–1.35），所以自動出動時會先打船
  // 與設施，而不是先追步兵。
  'carrier-plane': { hq: 1.2, tower: 1.1, warship: 1.25, gunboat: 1.15, destroyer: 1.3, armoredship: 1.35, carrier: 1.2, transport: 1.1 },
  aircraft: { tower: .45 },
  interceptor: { aircraft: 1.5, bomber: 1.4, b2: 1.5, 'carrier-plane': 1.4, destroyer: .6 },
  bomber: { hq: 1.6, tower: 1.35, warship: 1.25, gunboat: 1.2, destroyer: 1.4, armoredship: 1.55, carrier: 1.25 },
  'aa-vehicle': { aircraft: 1.25, interceptor: .9, bomber: 1.5, b2: 1.5, 'carrier-plane': 1.5, infantry: .35, archer: .35, cavalry: .35, cannon: .35, 'giant-mech': 1 },
  'giant-mech': { infantry: 1.6, archer: 1.45, cavalry: 1.35, cannon: .8, 'aa-vehicle': 1.35, aircraft: 1.2, interceptor: .8, bomber: 1.25, b2: 1.25, gunboat: 1.2, fastboat: 1.2, warship: .9, destroyer: .85, armoredship: .8, carrier: .65 },
  b2: { hq: 1, tower: 1 },
  tower: { aircraft: 1.5, interceptor: 1.5, bomber: 1.5, b2: 1.5, 'carrier-plane': 1.5 }
}
export type PatrolOrder = { origin: Point; destination: Point; towardDestination: boolean }
export type CombatBehavior = 'attack' | 'defense' | 'patrol'
export type UnitState = Point & { id: number; type: UnitType; team: Team; hp: number; maxHp: number; heading?: number; target: Point | null; targetId: number | null; harvestId: number | null; attackTimer: number; carrying: number; carryResource: Resource | null; embarkedOn: number | null; boardTargetId: number | null; buildingId?: number; shelteredIn?: number; healer?: boolean; aiResourceTarget?: Resource; healingTargetId?: number; aiRecoveryBuildingId?: number; repairBuildingId?: number; behavior?: CombatBehavior; demolishTarget?: boolean; aiArmyTransport?: boolean; aiTransportDestinationRegion?: number; attackMove?: boolean; patrol?: PatrolOrder; guardPoint?: Point; airFlightRemaining?: number; airReturning?: boolean; airServiceRemaining?: number; airReturnTarget?: Point | null; airReturnTargetId?: number | null; airHoldPoint?: Point; nuclearBombLoaded?: boolean; nuclearReloadRemaining?: number; nuclearReloadTotal?: number; nuclearCountdown?: number; nuclearTargetTeam?: Team; nuclearAim?: Point; nuclearDefenseGroupCommitted?: boolean; carrierId?: number; carrierSlot?: number; carrierState?: 'sortie' | 'returning'; carrierWingReady?: number; carrierWingServicing?: Array<{ slot: number; remaining: number }> }
export type BuildingState = Point & { id: number; type: BuildingType; team: Team; hp: number; maxHp: number; progress: number; queue: Array<{ type: UnitType; remaining: number; nuclearBombLoaded?: boolean }>; rallyPoint?: Point; demolishStartHp?: number; demolishWork?: number }
export type ResourceNode = Point & { id: number; type: Resource; amount: number; maxAmount: number; regrowthRate?: number; sourceBuildingId?: number; starterFor?: Team; ruinId?: number; ruinBuildingType?: BuildingType }
export type NuclearShockZone = Point & { radius: number; remaining: number; duration: number }
export type Effect = Point & { type: 'hit' | 'blast' | 'dust' | 'splash' | 'build' | 'damage' | 'heal'; time: number; maxTime: number; color: string; size: number; label?: string }
export type Projectile = Point & { targetId: number; fromTeam: Team; damage: number; speed: number; type: UnitType | 'tower'; color: string; height?:number; demolish?:boolean }
export type BattleEvent = { type: 'hit' | 'blast' | 'build' | 'heal' | 'air-raid' | 'air-raid-clear' | 'train' | 'advance' | 'research' | 'warning' | 'nuclear-warning' | 'nuclear-global-alert' | 'nuclear-explosion' | 'win' | 'work' | 'shot' | 'hoof' | 'recycle'; x?: number; y?: number; team?: Team; message?: string; countdownSeconds?: number; tech?: TechId; unitType?: UnitType | 'tower'; targetDomain?: Domain; producerId?: number; workKind?: 'build' | 'gather' }
export type GameSnapshot = {
  factions: Faction[]
  playerNames?: string[]
  alliances: number[]
  mapId: MapId
  technologies: TechId[][]
  researchQueue?: Array<{ tech: TechId; remaining: number; total: number } | null>
  eraQueue?: Array<{ target: number; remaining: number; total: number } | null>
  era: number[]
  nuclearEraEnabled?: boolean
  nuclearWarheads?: number[]
  nuclearBombQueue?: Array<{ remaining: number; total: number } | null>
  falloutZones?: Array<Point & { radius: number }>
  nuclearShockZones?: NuclearShockZone[]
  // v1.816（A-25）：移動路徑表。move() 的 A* 航線、停滯追蹤、重試
  // 視窗與沿岸脫困方向只存在這四張表裡，快照漏掉它們時，中途還原
  // 的船艦會直接朝目標直航、不再沿原航線走（實測：戰艦航線進行中
  // 還原，還原後第一個 tick 即與原局分歧，航向差約 0.12 弧度；追打
  // 它的轟炸機因盤旋中心跟著戰艦走，也同步分歧）。四表只在非空時
  // 寫入快照（與 nuclearWarheads 等選填欄位同一做法），無航線的局
  // 雜湊不變；陣列以單位 id 排序，往返雜湊穩定。還原時原樣帶回，
  // 舊版無此欄位的快照視為空表，仍可還原。
  movementRoutes?: Array<{ id: number; goal: Point; waypoints: Point[]; index: number; bypassObstacleId?: number; bypassDirection?: 1 | -1; openWaterDetour?: boolean }>
  movementProgress?: Array<{ id: number; goal: Point; bestDistance: number; lastProgressTick: number; bypassObstacleId?: number; bypassBearing?: number; bypassArcProgress?: number }>
  movementRetryAt?: Array<{ id: number; goal: Point; tick: number }>
  movementCoastEscape?: Array<{ id: number; heading: number; tick: number }>
  wallets: Wallet[]
  units: UnitState[]
  buildings: BuildingState[]
  nodes: ResourceNode[]
  effects: Effect[]
  projectiles: Projectile[]
  events: BattleEvent[]
  selected: number[]
  tick: number
  time: number
  winner: Team | null
  draw?: boolean
  id: number
  aiClock: number
  aiDifficulty?: AIDifficulty
  alarmClock?: number
  alarmClearClock?: number
  airRaidActive?: boolean
  airRaidTeams?: Team[]
  // v1.787（26 項）：多人一致停戰。只由權威端以確定性 tick 區間設定；
  // 停戰期間 damage() 與核爆都不造成傷害，核打擊倒數凍結，到 tick 即恢復。
  ceasefire?: { startTick: number; endTick: number; durationSeconds: number; proposer: Team }
  aiLostBuildings?: string[]
  aiEnabled: boolean
  aiTeams: Team[]
  warnings: string[]
}
export type GameCheckpoint = { version: 8 | 9; hash: string; state: GameSnapshot }
export type GameCheckpointDelta = {
  version: 9
  baseHash: string
  hash: string
  fields: Record<string, unknown>
  entities: Partial<Record<'units' | 'buildings' | 'nodes', { remove: number[]; upsert: Array<{ id: number; full: boolean; values: Record<string, unknown> }> }>>
}
export type GameCheckpointTransfer =
  | { kind: 'full'; state: GameCheckpoint }
  | { kind: 'delta'; delta: GameCheckpointDelta }
const ENTITY_KEYS = ['units', 'buildings', 'nodes'] as const
// v1.816（A-25）：快照裡的移動表欄位。快照只在表非空時寫入，所以航線
// 生滅會改變欄位集合；差量把「缺欄位」視為空表，才能以差量傳送航線
// 出現／消失，否則每次航線生滅都退回完整快照（航母編隊測試即因此
// 拿不到差量）。套用差量時，空陣列代表刪欄位、非空陣列代表寫入。
const MOVEMENT_SNAPSHOT_KEYS = ['movementRoutes', 'movementProgress', 'movementRetryAt', 'movementCoastEscape'] as const
export function diffCheckpoint(previous: GameCheckpoint, next: GameCheckpoint): GameCheckpointDelta | null {
  if (previous.version !== 9 || next.version !== 9) return null
  const previousFields = Object.keys(previous.state).filter(key => !(ENTITY_KEYS as readonly string[]).includes(key)).sort()
  const nextFields = Object.keys(next.state).filter(key => !(ENTITY_KEYS as readonly string[]).includes(key)).sort()
  const fieldDiff = [...previousFields.filter(key => !nextFields.includes(key)), ...nextFields.filter(key => !previousFields.includes(key))]
  if (fieldDiff.some(key => !(MOVEMENT_SNAPSHOT_KEYS as readonly string[]).includes(key))) return null
  const fields: Record<string, unknown> = {}
  for (const key of [...new Set([...Object.keys(previous.state), ...Object.keys(next.state)])] as Array<keyof GameSnapshot>) {
    if ((ENTITY_KEYS as readonly string[]).includes(key)) continue
    const isMovement = (MOVEMENT_SNAPSHOT_KEYS as readonly string[]).includes(key)
    const previousValue = previous.state[key] === undefined && isMovement ? [] : previous.state[key]
    const nextValue = next.state[key] === undefined && isMovement ? [] : next.state[key]
    if (stableStringify(previousValue) !== stableStringify(nextValue)) fields[key] = structuredClone(nextValue)
  }
  const entities: GameCheckpointDelta['entities'] = {}
  for (const key of ENTITY_KEYS) {
    const oldEntities = new Map(previous.state[key].map(entity => [entity.id, entity]))
    const newEntities = new Map(next.state[key].map(entity => [entity.id, entity]))
    const remove = [...oldEntities.keys()].filter(id => !newEntities.has(id))
    const upsert: Array<{ id: number; full: boolean; values: Record<string, unknown> }> = []
    for (const [id, entity] of newEntities) {
      const old = oldEntities.get(id)
      if (!old) { upsert.push({ id, full: true, values: structuredClone(entity) as unknown as Record<string, unknown> }); continue }
      if (Object.keys(old).some(field => !Object.prototype.hasOwnProperty.call(entity, field))) {
        upsert.push({ id, full: true, values: structuredClone(entity) as unknown as Record<string, unknown> })
        continue
      }
      const values: Record<string, unknown> = {}
      for (const field of Object.keys(entity) as Array<keyof typeof entity>)
        if (stableStringify(old[field]) !== stableStringify(entity[field])) values[field] = structuredClone(entity[field])
      if (Object.keys(values).length) upsert.push({ id, full: false, values })
    }
    if (remove.length || upsert.length) entities[key] = { remove, upsert }
  }
  if (!Object.keys(fields).length && !Object.keys(entities).length && previous.hash === next.hash) return null
  const delta = { version: 9 as const, baseHash: previous.hash, hash: next.hash, fields, entities }
  return applyCheckpointDelta(previous, delta) ? delta : null
}
export function checkpointTransfer(previous: GameCheckpoint | undefined, next: GameCheckpoint, forceFull = false): GameCheckpointTransfer | null {
  if (forceFull || !previous) return { kind: 'full', state: next }
  if (previous.hash === next.hash) return null
  const delta = diffCheckpoint(previous, next)
  return delta ? { kind: 'delta', delta } : { kind: 'full', state: next }
}
export function applyCheckpointDelta(previous: GameCheckpoint, input: unknown): GameCheckpoint | null {
  if (!input || typeof input !== 'object') return null
  const delta = input as Partial<GameCheckpointDelta>
  if (delta.version !== 9 || delta.baseHash !== previous.hash || typeof delta.hash !== 'string' || !delta.fields || typeof delta.fields !== 'object' || !delta.entities || typeof delta.entities !== 'object') return null
  const state = structuredClone(previous.state)
  for (const [key, value] of Object.entries(delta.fields)) {
    if ((ENTITY_KEYS as readonly string[]).includes(key)) return null
    if (key === 'draw') {
      if (typeof value !== 'boolean') return null
      if (value) state.draw = true
      else delete state.draw
      continue
    }
    // v1.816（A-25）：移動表欄位可由差量新增或刪除（空陣列＝刪欄位，
    // 與快照「非空才寫入」對齊）。其他欄位仍不接受憑空新增，沿用舊
    // 規則；最終雜湊會再驗證整份狀態，形狀不合法的差量在還原時拒絕。
    if ((MOVEMENT_SNAPSHOT_KEYS as readonly string[]).includes(key)) {
      if (!Array.isArray(value)) return null
      if (value.length) (state as unknown as Record<string, unknown>)[key] = structuredClone(value)
      else delete (state as unknown as Record<string, unknown>)[key]
      continue
    }
    if (!Object.prototype.hasOwnProperty.call(state, key)) return null
    ;(state as unknown as Record<string, unknown>)[key] = structuredClone(value)
  }
  for (const key of ENTITY_KEYS) {
    const changes = delta.entities[key]
    if (!changes) continue
    if (!Array.isArray(changes.remove) || !Array.isArray(changes.upsert)) return null
    const entities = new Map(state[key].map(entity => [entity.id, entity]))
    for (const id of changes.remove) {
      if (!Number.isInteger(id)) return null
      entities.delete(id)
    }
    for (const change of changes.upsert) {
      if (!change || !Number.isInteger(change.id) || !change.values || typeof change.values !== 'object') return null
      if (change.full) {
        if (change.values.id !== change.id) return null
        entities.set(change.id, structuredClone(change.values) as unknown as typeof state[typeof key][number])
      } else {
        const entity = entities.get(change.id)
        if (!entity || Object.prototype.hasOwnProperty.call(change.values, '__proto__')) return null
        Object.assign(entity, structuredClone(change.values))
      }
    }
    ;(state as unknown as Record<string, unknown>)[key] = [...entities.values()]
  }
  if (hashText(stableStringify(state)) !== delta.hash) return null
  return { version: 9, hash: delta.hash, state }
}
type ReplayCommand =
  | { kind: 'command'; x: number; y: number; team: Team; ids: number[]; mode?: 'move' | 'attack-move' | 'patrol' | 'guard' | 'rally' | 'behavior-attack' | 'behavior-defense' | 'demolish' }
  | { kind: 'train'; unit: UnitType; team: Team; producerId?: number }
  | { kind: 'cancel-training'; producerId: number; queueIndex: number; team: Team }
  | { kind: 'advance'; team: Team }
  | { kind: 'build'; building: BuildingType; x: number; y: number; team: Team; ids: number[] }
  | { kind: 'cancel-construction'; buildingId: number; team: Team }
  | { kind: 'cancel-nuclear-bomb'; team: Team }
  | { kind: 'cancel-b2-reload'; unitId: number; team: Team }
  | { kind: 'research'; tech: TechId; team: Team }
  | { kind: 'cancel-research'; team: Team }
  | { kind: 'trade'; deal: TradeDeal; team: Team }
  | { kind: 'surrender'; team: Team }
  | { kind: 'shelter'; buildingId:number; ids:number[]; team:Team; enter:boolean }
  | { kind: 'manufacture-nuclear-bomb'; team: Team }
  | { kind: 'ceasefire'; team: Team; durationSeconds: number }
  | { kind: 'set-ai-teams'; team: Team; teams: Team[] }
export type ReplayAction = ReplayCommand & { tick: number }
export type GameReplay = { version: 1 | 2; initial: GameCheckpoint; endTick: number; actions: ReplayAction[]; finalHash: string }
const D = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
// v1.766（A-14）：牆／門連接軸的唯一算法。渲染（render.ts building()）與
// 模擬碰撞（structureAxes／structureDistance／structureNormal，逐步碰撞與
// A* 尋路皆走這兩者）共用同一鄰段集合與同一軸向計算。A-13 只收斂了渲染
// 側（一步直連），模擬仍取 90 內所有鄰段：轉角相鄰段會把另一臂首段
// （對角約 65 處）當成連接方向，多出一條 45° 幽靈軸，碰撞擋住渲染上是
// 開口的對角缺口（實測 (944,830) sim 距 8.2、渲染距 30.0）；城門主軸
// 也會被對角鄰段拉偏約 12°（78° vs 90°）。一步直連門檻與 A-13 相同：
// 兩段拼接間距＋8（牆 54、門 64），一步 46／56 在內、對角二階 65.1／
// 79.2 在外；間距 82 的斜線段（浮點進位致步數多一格、接點跳段）兩側
// 皆視為無鄰段、軸向一致回落 0°，不另修落點邏輯。
export function fortificationDirectNeighbors(buildings: BuildingState[], building: BuildingState): BuildingState[] {
  if (building.type !== 'wall' && building.type !== 'gate') return []
  return buildings.filter(other => other.id !== building.id && other.team === building.team && (other.type === 'wall' || other.type === 'gate') && D(other, building) <= Math.max(BUILDING[building.type].radius, BUILDING[other.type].radius) * 2 + 18).sort((a, b) => a.id - b.id)
}
export function fortificationAxes(building: { x: number; y: number }, neighbors: Array<{ id: number; x: number; y: number }>): { dominant: number; connections: number[] } {
  const axis = neighbors.reduce((sum, other) => { const angle = Math.atan2(other.y - building.y, other.x - building.x); return { x: sum.x + Math.cos(2 * angle), y: sum.y + Math.sin(2 * angle) } }, { x: 0, y: 0 })
  const nearest = [...neighbors].sort((a, b) => a.id - b.id)[0]
  const fallback = nearest ? Math.atan2(nearest.y - building.y, nearest.x - building.x) : 0
  const dominant = Math.hypot(axis.x, axis.y) > .01 ? Math.atan2(axis.y, axis.x) / 2 : fallback
  const connections: number[] = []
  for (const neighbor of neighbors) { const direction = Math.atan2(neighbor.y - building.y, neighbor.x - building.x), candidate = ((direction % Math.PI) + Math.PI) % Math.PI; if (!connections.some(existing => Math.abs(Math.sin(candidate - existing)) < .22)) connections.push(candidate) }
  return { dominant, connections }
}
// v1.787（26 項）：停戰秒數與 tick 換算（每秒 20 tick）。數值與
// src/v2/ceasefire.ts 的 CEASEFIRE_DURATIONS 相同；sim.ts 不直接 import
// ceasefire.ts，因為專案的 extensionless import 在 Node 類型剝離跑測試時
// 無法解析、tsc 也不允許寫 .ts 副檔名，tests/ceasefire.test.mjs 會驗證
// 兩邊接受的秒數一致。
const CEASEFIRE_TICKS_PER_SECOND = 20
const CEASEFIRE_DURATIONS = [30, 60, 120, 300] as const
function isValidCeasefireDuration(value: unknown): value is (typeof CEASEFIRE_DURATIONS)[number] {
  return typeof value === 'number' && Number.isInteger(value) && (CEASEFIRE_DURATIONS as readonly number[]).includes(value)
}
function ceasefireEndTick(startTick: number, durationSeconds: number): number {
  return startTick + Math.max(0, Math.trunc(durationSeconds)) * CEASEFIRE_TICKS_PER_SECOND
}
function ceasefireRemainingSeconds(startTick: number, endTick: number, currentTick: number): number {
  if (!Number.isInteger(startTick) || !Number.isInteger(endTick) || !Number.isInteger(currentTick)) return 0
  return Math.max(0, Math.ceil((endTick - currentTick) / CEASEFIRE_TICKS_PER_SECOND))
}
function segmentDistance(point: Point, start: Point, end: Point) {
  const dx = end.x - start.x, dy = end.y - start.y
  const length = dx * dx + dy * dy
  const t = length ? clamp(((point.x - start.x) * dx + (point.y - start.y) * dy) / length, 0, 1) : 0
  return D(point, { x: start.x + dx * t, y: start.y + dy * t })
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const reflectWithinBounds=(value:number,min:number,max:number)=>{const span=max-min,cycle=((value-min)%(span*2)+span*2)%(span*2);return cycle<=span?min+cycle:max-(cycle-span)}
const alive = (v: { hp: number }) => v.hp > 0

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    return `{${Object.keys(record).filter(key => record[key] !== undefined).sort().map(key => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}
// Checkpoint v8 was the four-seat snapshot schema before optional fields were added.
const CHECKPOINT_V8_FIELDS=new Set(['factions','alliances','mapId','technologies','era','wallets','units','buildings','nodes','effects','projectiles','events','selected','tick','time','winner','id','aiClock','aiEnabled','aiTeams','warnings'])

function hashText(value: string): string {
  let hash = 0x811c9dc5
  for (const byte of new TextEncoder().encode(value)) {
    hash ^= byte
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export class RTSGame {
  factions: Faction[]
  playerNames: string[]
  alliances: number[]
  mapId: MapId
  technologies: TechId[][]
  researchQueue: Array<{ tech: TechId; remaining: number; total: number } | null>
  eraQueue: Array<{ target: number; remaining: number; total: number } | null>
  era: number[]
  nuclearEraEnabled = false
  nuclearWarheads: number[] = []
  nuclearBombQueue: Array<{ remaining: number; total: number } | null> = []
  falloutZones: Array<Point & { radius: number }> = []
  nuclearShockZones: NuclearShockZone[] = []
  wallets: Wallet[]
  units: UnitState[] = []
  buildings: BuildingState[] = []
  nodes: ResourceNode[] = []
  effects: Effect[] = []
  projectiles: Projectile[] = []
  events: BattleEvent[] = []
  selected = new Set<number>()
  tick = 0
  time = 0
  winner: Team | null = null
  draw = false
  private id = 1
  private aiClock = 0
  private alarmClock = 0
  private alarmClearClock = 0
  private airRaidActive = false
  private airRaidTeams = new Set<Team>()
  // v1.787（26 項）：進行中的停戰（null＝未停戰）。只存確定性的 tick 區間，
  // 所以快照、差量同步與重播都能原樣還原剩餘秒數。
  private ceasefire: { startTick: number; endTick: number; durationSeconds: number; proposer: Team } | null = null
  private aiEnabled: boolean
  private aiTeams: Team[]
  private aiLostBuildings = new Set<string>()
  private movementRoutes = new Map<number,{goal:Point;waypoints:Point[];index:number;bypassObstacleId?:number;bypassDirection?:1|-1;openWaterDetour?:boolean}>()
  private movementProgress = new Map<number,{goal:Point;bestDistance:number;lastProgressTick:number;bypassObstacleId?:number;bypassBearing?:number;bypassArcProgress?:number}>()
  private movementRetryAt = new Map<number,{goal:Point;tick:number}>()
  // v1.789（21 項）：沿岸脫困方向。船艦在近岸死鎖時以原地迴轉轉向與岸線平行的方向，
  // 之後每 tick 改朝此方向轉向，直到駛出深水或逾時，否則迴轉爭取到的船頭會被下一
  // tick 的前進步伐重設回死鎖角度。
  private movementCoastEscape = new Map<number,{heading:number;tick:number}>()
  aiDifficulty: AIDifficulty = 'easy'
  private warnings = new Set<string>()
  private replayStart: GameCheckpoint | null = null
  private replayActions: ReplayAction[] = []
  private replayActionBytes = 0
  private replayRecordingOverflow = false
  private replayPlayback: { actions: ReplayAction[]; index: number; endTick: number; finalHash: string } | null = null
  private replaySource: { initial: GameCheckpoint; actions: ReplayAction[]; endTick: number; finalHash: string } | null = null
  replayComplete = false
  replayVerified: boolean | null = null
  get replayEndTick() { return this.replayPlayback?.endTick ?? this.replaySource?.endTick ?? this.tick }
  get replayStartTick() { return this.replaySource?.initial.state.tick ?? this.replayStart?.state.tick ?? 0 }
  private pendingReplayHash: string | null = null
  private runningAi = false
  private suppressReplayRecord = false
  private unitBuckets = new Map<string, UnitState[]>()
  private buildingBuckets = new Map<string, BuildingState[]>()
  private readonly bucketSize = 64
  private spatialBucketEpoch = -1
  get maxEra() { return this.nuclearEraEnabled ? 4 : 3 }

  private fairOrder<T>(items:T[]):T[]{return this.tick%2===0?[...items].reverse():items}

  constructor(faction: Faction, enemy: Faction = 'jianguo', aiEnabled = true, playerCount = 2, aiTeams?: Team[], alliances?: number[], mapId: MapId = 'strait', aiDifficulty: AIDifficulty = 'easy', nuclearEraEnabled = false) {
    const count = Math.max(2, Math.min(8, Number.isFinite(playerCount) ? Math.trunc(playerCount) : 2))
    this.mapId = mapId in MAPS ? mapId : 'strait'
    this.nuclearEraEnabled = nuclearEraEnabled === true
    this.factions = [faction, enemy, ...Array.from({ length: count - 2 }, () => 'jianguo' as Faction)]
    this.playerNames = Array.from({ length: count }, (_, team) => team === 0 ? '玩家' : `玩家 ${team + 1}`)
    this.alliances = alliances?.length === count ? [...alliances] : Array.from({ length: count }, (_, team) => team)
    this.era = Array.from({ length: count }, () => 0)
    this.nuclearWarheads = Array.from({ length: count }, () => 0)
    this.nuclearBombQueue = Array.from({ length: count }, () => null)
    this.wallets = Array.from({ length: count }, () => ({ food: 420, wood: 480, stone: 240, metal: 220, fuel: 0 }))
    this.technologies = Array.from({ length: count }, () => [])
    this.researchQueue = Array.from({ length: count }, () => null)
    this.eraQueue = Array.from({ length: count }, () => null)
    this.aiEnabled = aiEnabled
    this.aiDifficulty = ['easy','standard','hard'].includes(aiDifficulty)?aiDifficulty:'easy'
    this.aiTeams = (aiTeams ?? (aiEnabled ? Array.from({ length: count - 1 }, (_, i) => (i + 1) as Team) : [])).filter(team => team >= 0 && team < count)
    const starts = count === 2 ? MAPS[this.mapId].starts2 : count <= 4 ? MAPS[this.mapId].starts4 : MAPS[this.mapId].starts8
    for (let team = 0; team < count; team++) {
      const start = starts[team], direction = start.x < WORLD.width / 2 ? 1 : -1
      this.spawnBuilding(team as Team, 'hq', start.x, start.y, true)
      this.spawnBuilding(team as Team, 'barracks', start.x + direction * 165, start.y - 115, true)
      this.spawnBuilding(team as Team, 'range', start.x + direction * 155, start.y + 105, true)
      for (let i = 0; i < 4; i++) this.spawnUnit(team as Team, 'worker', start.x + direction * (65 + i * 27), start.y - 50 + i * 18)
      this.spawnUnit(team as Team, 'infantry', start.x + direction * 215, start.y - 40)
      this.spawnUnit(team as Team, 'archer', start.x + direction * 205, start.y + 5)
    }
    const islesResources: Array<[Resource,number,number,number]> = BASE_MAPS.isles.islands.flatMap((island,index)=>(['food','wood','stone','metal','fuel'] as Resource[]).map((type,resourceIndex):[Resource,number,number,number]=>{
      const baseAngle=[-2.5,-1.1,.25,1.55,2.75][resourceIndex]
      const angle=index===0?baseAngle:index===1?Math.PI-baseAngle:index===2?-baseAngle:Math.PI+baseAngle,radius=.48
      const amount=type==='food'?2100:type==='wood'?1600:type==='stone'?1100:type==='metal'?1300:800
      return [type,island.x+Math.cos(angle)*island.rx*radius,island.y+Math.sin(angle)*island.ry*radius,amount]
    }))
    const islesWoodReserves:Array<[Resource,number,number,number]>=BASE_MAPS.isles.islands.map((island,index)=>{
      const baseAngle=-.38,angle=index===0?baseAngle:index===1?Math.PI-baseAngle:index===2?-baseAngle:Math.PI+baseAngle,radius=.72
      return ['wood',island.x+Math.cos(angle)*island.rx*radius,island.y+Math.sin(angle)*island.ry*radius,1100] as [Resource,number,number,number]
    })
    const islesWoodSupplies:Array<[Resource,number,number,number]>=BASE_MAPS.isles.islands.map((island,index)=>{
      const baseAngle=-.38,angle=index===0?baseAngle:index===1?Math.PI-baseAngle:index===2?-baseAngle:Math.PI+baseAngle,radius=.42
      return ['wood',island.x+Math.cos(angle)*island.rx*radius,island.y+Math.sin(angle)*island.ry*radius,1200] as [Resource,number,number,number]
    })
    const mapResources=this.mapId==='isles'?[...islesResources,...islesWoodReserves,...islesWoodSupplies]:[]
    for (let i=0;i<mapResources.length;i++) {
      const [type,baseX,baseY,amount] = mapResources[i]
      const x = baseX * MAP_SCALE, y = (this.mapId === 'lowland' ? 105 + baseY * .82 : baseY) * MAP_SCALE
      const regrowthRate=naturalResourceRegrowthRate(this.mapId,type,count)
      this.nodes.push({ id: this.id++, type, x, y, amount, maxAmount: amount, ...(regrowthRate===undefined?{}:{regrowthRate}) })
    }
    if(this.mapId!=='isles'&&count>=2){
      // Give every mainland spawn reachable local deposits. Keep the two-player
      // total close to its previous map budget while placing each player's
      // bootstrap metal within base reach.
      const starts=count===2?MAPS[this.mapId].starts2:count===4?MAPS[this.mapId].starts4:MAPS[this.mapId].starts8.slice(0,count)
      const resourceSites:Array<[Resource,number,number,number]>=count===2
        ?[['food',330,-130,1000],['wood',290,-570,1275],['stone',355,110,700],['metal',490,55,700],['fuel',280,-220,587.5]]
        :[['food',330,-130,1000],['wood',415,-40,1275],['stone',355,110,700],['metal',490,55,700],['fuel',280,-220,587.5]]
      const amountScale=count===2?2:1
      for(let owner=0;owner<starts.length;owner++){
        const start=starts[owner],inward=start.x<WORLD.width/2?1:-1
        for(const [type,offsetX,offsetY,amount] of resourceSites){
          const x=start.x+inward*offsetX,y=start.y+offsetY
          const regrowthRate=NATURAL_RESOURCE_REGROWTH[this.mapId][type]
          const localAmount=amount*amountScale
          this.nodes.push({id:this.id++,type,x,y,amount:localAmount,maxAmount:localAmount,starterFor:owner as Team,...(regrowthRate===undefined?{}:{regrowthRate})})
        }
      }
    }
    this.replayStart = this.checkpoint()
  }
  private recordReplay(action: ReplayCommand) {
    if(this.runningAi||this.suppressReplayRecord||this.replayRecordingOverflow)return
    const size=JSON.stringify(action).length+32
    if(this.replayActionBytes+size>REPLAY_ACTION_LOG_LIMIT){this.replayRecordingOverflow=true;this.replayActions=[];this.replayActionBytes=0;return}
    this.replayActionBytes+=size
    this.replayActions.push({ ...structuredClone(action), tick: this.tick } as ReplayAction)
  }
  get replayRecordingOverflowed(){return this.replayRecordingOverflow}
  disableReplayRecording() { this.replayStart = null; this.replayActions = []; this.replayActionBytes=0;this.replayRecordingOverflow=false;this.suppressReplayRecord = true }
  enableReplayRecording() { this.suppressReplayRecord = false; this.replayStart = this.checkpoint(); this.replayActions = [];this.replayActionBytes=0;this.replayRecordingOverflow=false }
  replayData(): GameReplay | null {
    if (!this.replayStart || this.replayPlayback || this.replayRecordingOverflow) return null
    return { version: 2, initial: structuredClone(this.replayStart), endTick: this.tick, actions: structuredClone(this.replayActions), finalHash: this.replayHash() }
  }
  private replayHash() { const state = this.snapshotState(); state.selected = []; return hashText(stableStringify(state)) }
  beginReplay(actions: ReplayAction[], endTick: number, finalHash: string) {
    this.replayActions = []
    this.replayActionBytes=0;this.replayRecordingOverflow=false
    const copy = structuredClone(actions)
    this.replaySource = { initial: structuredClone(this.replayStart ?? this.checkpoint()), actions: copy, endTick, finalHash }
    this.replayPlayback = { actions: copy, index: 0, endTick, finalHash }
    this.suppressReplayRecord = true
    this.replayComplete = false
    this.replayVerified = null
    this.pendingReplayHash = null
  }
  seekReplay(targetTick: number) {
    const source = this.replaySource
    if (!source || !Number.isFinite(targetTick)) return false
    const target = clamp(Math.trunc(targetTick), source.initial.state.tick, source.endTick)
    if (!this.restoreCheckpoint(source.initial, true)) return false
    this.replaySource = source
    this.beginReplay(source.actions, source.endTick, source.finalHash)
    this.replaySource = source
    let steps = 0
    while (this.tick < target && !this.replayComplete && this.winner === null && !this.draw && steps < source.endTick - source.initial.state.tick + 1) {
      this.update(.05)
      this.drainEvents()
      steps++
    }
    if (this.tick >= source.endTick && !this.replayComplete) {
      this.update(.05)
      this.drainEvents()
    }
    return true
  }
  async seekReplayAsync(targetTick: number, cancelled: () => boolean = () => false, batchSize = 400): Promise<boolean> {
    const source = this.replaySource
    if (!source || !Number.isFinite(targetTick) || !Number.isInteger(batchSize) || batchSize < 1) return false
    const target = clamp(Math.trunc(targetTick), source.initial.state.tick, source.endTick)
    if (!this.restoreCheckpoint(source.initial, true)) return false
    this.replaySource = source
    this.beginReplay(source.actions, source.endTick, source.finalHash)
    this.replaySource = source
    let steps = 0
    const maxSteps = source.endTick - source.initial.state.tick + 1
    while (this.tick < target && !this.replayComplete && this.winner === null && !this.draw && steps < maxSteps) {
      if (cancelled()) return false
      this.update(.05)
      this.drainEvents()
      steps++
      if (steps % batchSize === 0) {
        await new Promise<void>(resolve => setTimeout(resolve, 0))
        if (cancelled()) return false
      }
    }
    if (this.tick >= source.endTick && !this.replayComplete) {
      this.update(.05)
      this.drainEvents()
    }
    return !cancelled()
  }
  private snapshotState(): GameSnapshot {
    const state: GameSnapshot = {
      factions: [...this.factions], playerNames: [...this.playerNames], alliances: [...this.alliances], mapId: this.mapId, technologies: structuredClone(this.technologies), researchQueue: structuredClone(this.researchQueue), eraQueue: structuredClone(this.eraQueue), era: [...this.era], wallets: structuredClone(this.wallets),
      units: structuredClone(this.units), buildings: structuredClone(this.buildings), nodes: structuredClone(this.nodes),
      effects: structuredClone(this.effects), projectiles: structuredClone(this.projectiles), events: structuredClone(this.events),
      selected: [...this.selected].sort((a, b) => a - b), tick: this.tick, time: this.time, winner: this.winner,
      id: this.id, aiClock: this.aiClock, aiEnabled: this.aiEnabled, aiTeams: [...this.aiTeams].sort(), warnings: [...this.warnings].sort()
    }
    if(this.aiDifficulty!=='standard')state.aiDifficulty=this.aiDifficulty
    if(this.nuclearEraEnabled)state.nuclearEraEnabled=true
    if(this.nuclearWarheads.some(count=>count>0))state.nuclearWarheads=[...this.nuclearWarheads]
    if(this.nuclearBombQueue.some(queue=>queue!==null))state.nuclearBombQueue=structuredClone(this.nuclearBombQueue)
    if(this.falloutZones.length)state.falloutZones=structuredClone(this.falloutZones)
    if(this.nuclearShockZones.length)state.nuclearShockZones=structuredClone(this.nuclearShockZones)
    if(this.alarmClock)state.alarmClock=this.alarmClock
    if(this.alarmClearClock)state.alarmClearClock=this.alarmClearClock
    if(this.airRaidActive)state.airRaidActive=true
    if(this.airRaidTeams.size)state.airRaidTeams=[...this.airRaidTeams].sort()
    if(this.ceasefire)state.ceasefire=structuredClone(this.ceasefire)
    if(this.aiLostBuildings.size)state.aiLostBuildings=[...this.aiLostBuildings].sort()
    // v1.816（A-25）：移動表以 id 排序寫入快照，還原後逐 tick 行為與原局一致。
    if(this.movementRoutes.size)state.movementRoutes=[...this.movementRoutes.entries()].sort((a,b)=>a[0]-b[0]).map(([id,route])=>({id,goal:{x:route.goal.x,y:route.goal.y},waypoints:route.waypoints.map(point=>({...point})),index:route.index,...(route.bypassObstacleId!==undefined?{bypassObstacleId:route.bypassObstacleId}:{}),...(route.bypassDirection!==undefined?{bypassDirection:route.bypassDirection}:{}),...(route.openWaterDetour!==undefined?{openWaterDetour:route.openWaterDetour}:{})}))
    if(this.movementProgress.size)state.movementProgress=[...this.movementProgress.entries()].sort((a,b)=>a[0]-b[0]).map(([id,progress])=>({id,goal:{x:progress.goal.x,y:progress.goal.y},bestDistance:progress.bestDistance,lastProgressTick:progress.lastProgressTick,...(progress.bypassObstacleId!==undefined?{bypassObstacleId:progress.bypassObstacleId}:{}),...(progress.bypassBearing!==undefined?{bypassBearing:progress.bypassBearing}:{}),...(progress.bypassArcProgress!==undefined?{bypassArcProgress:progress.bypassArcProgress}:{})}))
    if(this.movementRetryAt.size)state.movementRetryAt=[...this.movementRetryAt.entries()].sort((a,b)=>a[0]-b[0]).map(([id,retry])=>({id,goal:{x:retry.goal.x,y:retry.goal.y},tick:retry.tick}))
    if(this.movementCoastEscape.size)state.movementCoastEscape=[...this.movementCoastEscape.entries()].sort((a,b)=>a[0]-b[0]).map(([id,escape])=>({id,heading:escape.heading,tick:escape.tick}))
    if (this.draw) state.draw = true
    return state
  }
  checkpoint(): GameCheckpoint {
    const state = this.snapshotState()
    return { version: 9, hash: hashText(stableStringify(state)), state }
  }
  checkpointFor(team: Team): GameCheckpoint {
    const state = this.snapshotState()
    state.units = state.units.filter(unit => this.isAlly(team, unit.team) || this.isVisible(team, unit) || unit.type==='b2'&&unit.nuclearCountdown!==undefined&&unit.nuclearTargetTeam!==undefined&&this.isAlly(team,unit.nuclearTargetTeam))
    // v1.816（A-25）：分席快照的移動表只留己方單位——航線目標與
    // 脫困方向會洩漏敵艦去向。己方航線照常帶回，還原後己方船艦不
    // 會因失去航線而改道；可見敵艦的航線不帶（與既有做法一致：分席
    // 快照本就不保證敵方行為完整重現，只保證己方狀態可還原）。
    {
      const alliedIds = new Set(state.units.filter(unit => this.isAlly(team, unit.team)).map(unit => unit.id))
      if (state.movementRoutes) state.movementRoutes = state.movementRoutes.filter(entry => alliedIds.has(entry.id))
      if (state.movementProgress) state.movementProgress = state.movementProgress.filter(entry => alliedIds.has(entry.id))
      if (state.movementRetryAt) state.movementRetryAt = state.movementRetryAt.filter(entry => alliedIds.has(entry.id))
      if (state.movementCoastEscape) state.movementCoastEscape = state.movementCoastEscape.filter(entry => alliedIds.has(entry.id))
      if (state.movementRoutes?.length === 0) delete state.movementRoutes
      if (state.movementProgress?.length === 0) delete state.movementProgress
      if (state.movementRetryAt?.length === 0) delete state.movementRetryAt
      if (state.movementCoastEscape?.length === 0) delete state.movementCoastEscape
    }
    for(const unit of state.units)if(!this.isAlly(team,unit.team)){delete unit.aiResourceTarget;if(unit.nuclearTargetTeam===undefined||!this.isAlly(team,unit.nuclearTargetTeam))delete unit.nuclearTargetTeam}
    state.buildings = state.buildings.filter(building => this.isAlly(team, building.team) || this.isVisible(team, building))
    state.nodes = state.nodes.filter(node => this.isVisible(team, node))
    state.effects = state.effects.filter(effect => this.isVisible(team, effect))
    state.projectiles = state.projectiles.filter(projectile => projectile.fromTeam === team || this.isVisible(team, projectile))
    state.events = state.events.filter(event => {
      if (event.type === 'nuclear-global-alert') return true
      if (event.type === 'nuclear-warning') return event.team !== undefined && this.isAlly(team, event.team)
      return event.team === team || (Number.isFinite(event.x) && Number.isFinite(event.y) && this.isVisible(team, { x: event.x!, y: event.y! }))
    })
    state.wallets = state.wallets.map((wallet, index) => index === team ? wallet : empty())
    state.era = state.era.map((era, index) => index === team ? era : 0)
    state.technologies = state.technologies.map((techs, index) => index === team ? techs : [])
    state.researchQueue = state.researchQueue?.map((queue, index) => index === team ? queue : null)
    state.eraQueue = state.eraQueue?.map((queue, index) => index === team ? queue : null)
    state.nuclearWarheads = state.nuclearWarheads?.map((count,index)=>index===team?count:0)
    state.nuclearBombQueue = state.nuclearBombQueue?.map((queue,index)=>index===team?queue:null)
    state.selected = []
    state.airRaidTeams=state.airRaidTeams?.filter(value=>this.isAlly(team,value))
    state.aiEnabled = false
    state.aiTeams = []
    return { version: 9, hash: hashText(stableStringify(state)), state }
  }
  restoreCheckpoint(value: unknown, preserveReplaySource = false): boolean {
    if (!value || typeof value !== 'object') return false
    const checkpoint = value as Partial<GameCheckpoint>
    if ((checkpoint.version !== 8&&checkpoint.version !== 9) || typeof checkpoint.hash !== 'string' || !checkpoint.state || typeof checkpoint.state !== 'object') return false
    const state = checkpoint.state as GameSnapshot
    if(checkpoint.version===8&&Object.keys(state).some(key=>!CHECKPOINT_V8_FIELDS.has(key)))return false
    if(checkpoint.version===8&&Array.isArray(state.factions)&&state.factions.length>4)return false
    const owns = (table: object, key: unknown) => typeof key === 'string' && Object.hasOwn(table, key)
    if (!Array.isArray(state.factions) || state.factions.length < 2 || state.factions.length > 8 || state.factions.some(f => !owns(FACTIONS, f))) return false
    if (state.playerNames !== undefined && (!Array.isArray(state.playerNames) || state.playerNames.length !== state.factions.length || state.playerNames.some(name => typeof name !== 'string' || name.length > 16))) return false
    if (!owns(MAPS, state.mapId)) return false
    if (!Array.isArray(state.alliances) || state.alliances.length !== state.factions.length || state.alliances.some(v => !Number.isInteger(v) || v < 0 || v >= state.factions.length)) return false
    if (!Array.isArray(state.technologies) || state.technologies.length !== state.factions.length || state.technologies.some(techs => !Array.isArray(techs) || techs.some(tech => !owns(TECHNOLOGIES, tech)))) return false
    if (state.researchQueue !== undefined && (!Array.isArray(state.researchQueue) || state.researchQueue.length !== state.factions.length || state.researchQueue.some(queue => queue !== null && (!queue || !owns(TECHNOLOGIES, queue.tech) || !Number.isFinite(queue.remaining) || !Number.isFinite(queue.total) || queue.remaining < 0 || queue.total <= 0 || queue.remaining > queue.total)))) return false
    if (state.nuclearEraEnabled !== undefined && typeof state.nuclearEraEnabled !== 'boolean') return false
    if (state.nuclearWarheads !== undefined && (!Array.isArray(state.nuclearWarheads) || state.nuclearWarheads.length !== state.factions.length || state.nuclearWarheads.some(value=>!Number.isInteger(value)||value<0||value>99))) return false
    if (state.nuclearBombQueue !== undefined && (!Array.isArray(state.nuclearBombQueue) || state.nuclearBombQueue.length !== state.factions.length || state.nuclearBombQueue.some(queue=>queue!==null&&(!queue||!Number.isFinite(queue.remaining)||!Number.isFinite(queue.total)||queue.remaining<0||queue.total<=0||queue.remaining>queue.total)))) return false
    if(state.falloutZones!==undefined&&(!Array.isArray(state.falloutZones)||state.falloutZones.length>64||state.falloutZones.some(zone=>!zone||!Number.isFinite(zone.x)||!Number.isFinite(zone.y)||zone.x<0||zone.x>WORLD.width||zone.y<0||zone.y>WORLD.height||!Number.isFinite(zone.radius)||zone.radius<40||zone.radius>400)))return false
    if(state.nuclearShockZones!==undefined&&(!Array.isArray(state.nuclearShockZones)||state.nuclearShockZones.length>64||state.nuclearShockZones.some(zone=>!zone||!Number.isFinite(zone.x)||!Number.isFinite(zone.y)||zone.x<0||zone.x>WORLD.width||zone.y<0||zone.y>WORLD.height||zone.radius!==NUCLEAR_SHOCK_RADIUS||zone.duration!==NUCLEAR_SHOCK_DURATION||!Number.isFinite(zone.remaining)||zone.remaining<=0||zone.remaining>zone.duration)))return false
    const maxEra=state.nuclearEraEnabled===true?4:3
    if (state.eraQueue !== undefined && (!Array.isArray(state.eraQueue) || state.eraQueue.length !== state.factions.length || state.eraQueue.some(queue => queue !== null && (!queue || !Number.isInteger(queue.target) || queue.target < 1 || queue.target > maxEra || !Number.isFinite(queue.remaining) || !Number.isFinite(queue.total) || queue.remaining < 0 || queue.total <= 0 || queue.remaining > queue.total)))) return false
    if (!Array.isArray(state.era) || state.era.length !== state.factions.length || state.era.some(v => !Number.isInteger(v) || v < 0 || v > maxEra)) return false
    if(state.airRaidTeams!==undefined&&(!Array.isArray(state.airRaidTeams)||state.airRaidTeams.some(team=>!Number.isInteger(team)||team<0||team>=state.factions.length)||new Set(state.airRaidTeams).size!==state.airRaidTeams.length))return false
    if (!Array.isArray(state.wallets) || state.wallets.length !== state.factions.length || !Array.isArray(state.units) || !Array.isArray(state.buildings) || !Array.isArray(state.nodes) || !Array.isArray(state.effects) || !Array.isArray(state.projectiles) || !Array.isArray(state.events) || !Array.isArray(state.selected) || !Array.isArray(state.aiTeams) || !Array.isArray(state.warnings)) return false
    if (state.units.some(unit => !unit || !Number.isInteger(unit.id) || unit.id < 1 || !owns(UNIT, unit.type) || (unit.healer !== undefined && (typeof unit.healer !== 'boolean' || unit.type !== 'worker')) || (unit.healingTargetId !== undefined && (!Number.isInteger(unit.healingTargetId) || unit.healer !== true && unit.type !== 'priest')) || !Number.isInteger(unit.team) || unit.team < 0 || unit.team >= state.factions.length || !Number.isFinite(unit.x) || !Number.isFinite(unit.y) || !Number.isFinite(unit.hp) || !Number.isFinite(unit.maxHp) || unit.maxHp <= 0 || unit.hp > unit.maxHp || (unit.heading !== undefined && (!Number.isFinite(unit.heading) || Math.abs(unit.heading) > Math.PI * 1000)) || (unit.aiResourceTarget !== undefined && !owns(RESOURCE_NAMES, unit.aiResourceTarget)) || (unit.aiRecoveryBuildingId !== undefined && !Number.isInteger(unit.aiRecoveryBuildingId)) || !Number.isFinite(unit.carrying) || unit.carrying < 0 || (unit.embarkedOn !== null && !Number.isInteger(unit.embarkedOn)) || (unit.boardTargetId !== null && !Number.isInteger(unit.boardTargetId)) || (unit.buildingId !== undefined && !Number.isInteger(unit.buildingId)))) return false
    if (state.buildings.some(building => !building || !Number.isInteger(building.id) || building.id < 1 || !owns(BUILDING, building.type) || !Number.isInteger(building.team) || building.team < 0 || building.team >= state.factions.length || !Number.isFinite(building.x) || !Number.isFinite(building.y) || !Number.isFinite(building.hp) || !Number.isFinite(building.maxHp) || building.maxHp <= 0 || building.hp > building.maxHp || (building.demolishStartHp !== undefined && (!Number.isFinite(building.demolishStartHp) || building.demolishStartHp <= 0 || building.demolishStartHp > building.maxHp || !Number.isFinite(building.demolishWork) || building.demolishWork! < 0 || building.demolishWork! > building.demolishStartHp)) || (building.demolishWork !== undefined && building.demolishStartHp === undefined) || !Number.isFinite(building.progress) || building.progress < 0 || building.progress > 1 || !Array.isArray(building.queue) || building.queue.some(item => !item || !owns(UNIT, item.type) || !Number.isFinite(item.remaining) || item.remaining < 0 || (item.nuclearBombLoaded !== undefined && typeof item.nuclearBombLoaded !== 'boolean')))) return false
    if (state.units.some(unit => (unit.nuclearBombLoaded !== undefined && typeof unit.nuclearBombLoaded !== 'boolean') || (unit.nuclearDefenseGroupCommitted!==undefined&&(typeof unit.nuclearDefenseGroupCommitted!=='boolean'||unit.type!=='b2')) || ((unit.nuclearReloadRemaining !== undefined || unit.nuclearReloadTotal !== undefined) && (!Number.isFinite(unit.nuclearReloadRemaining) || !Number.isFinite(unit.nuclearReloadTotal) || unit.nuclearReloadTotal! <= 0 || unit.nuclearReloadRemaining! < 0 || unit.nuclearReloadRemaining! > unit.nuclearReloadTotal! || unit.type !== 'b2' || unit.nuclearBombLoaded === true)) || (unit.nuclearCountdown !== undefined && (!Number.isFinite(unit.nuclearCountdown) || unit.nuclearCountdown < 0 || unit.nuclearCountdown > 10)) || (unit.nuclearTargetTeam!==undefined&&(!Number.isInteger(unit.nuclearTargetTeam)||unit.nuclearTargetTeam<0||unit.nuclearTargetTeam>=state.factions.length)) || (unit.nuclearAim!==undefined&&(!unit.nuclearAim||!Number.isFinite(unit.nuclearAim.x)||!Number.isFinite(unit.nuclearAim.y))))) return false
    if(state.units.some(unit=>{
      const duration=AIR_SORTIE_SECONDS[unit.type]
      return (unit.airFlightRemaining!==undefined&&(duration===undefined||!Number.isFinite(unit.airFlightRemaining)||unit.airFlightRemaining>duration||unit.airFlightRemaining< -30))||
        (unit.airReturning!==undefined&&(duration===undefined||typeof unit.airReturning!=='boolean'))||
        (unit.airServiceRemaining!==undefined&&(duration===undefined||!Number.isFinite(unit.airServiceRemaining)||unit.airServiceRemaining<0||unit.airServiceRemaining>AIRFIELD_SERVICE_SECONDS||unit.airReturning!==true))||
        (unit.airReturnTarget!==undefined&&(duration===undefined||unit.airReturnTarget!==null&&(!Number.isFinite(unit.airReturnTarget.x)||!Number.isFinite(unit.airReturnTarget.y))))||
        (unit.airReturnTargetId!==undefined&&(duration===undefined||unit.airReturnTargetId!==null&&(!Number.isInteger(unit.airReturnTargetId)||unit.airReturnTargetId<1)))||
        (unit.airHoldPoint!==undefined&&(duration===undefined||!unit.airHoldPoint||!Number.isFinite(unit.airHoldPoint.x)||!Number.isFinite(unit.airHoldPoint.y)||unit.airHoldPoint.x<0||unit.airHoldPoint.x>WORLD.width||unit.airHoldPoint.y<0||unit.airHoldPoint.y>WORLD.height))
    }))return false
    // v1.788（20 項）：艦載機編隊欄位。艦載機必須掛在同隊航母名下，
    // 席位 0–6 每艘航母唯一；航母的待命數與整補佇列只在航母身上，
    // 整補／重建剩餘秒數不超過 30 秒；三者相加不超過七架。
    if(state.units.some(unit=>{
      const plane=unit.type==='carrier-plane',carrier=unit.type==='carrier'
      return (unit.carrierId!==undefined&&(!plane||!Number.isInteger(unit.carrierId)||unit.carrierId<1))||
        (unit.carrierSlot!==undefined&&(!plane||!Number.isInteger(unit.carrierSlot)||unit.carrierSlot<0||unit.carrierSlot>CARRIER_WING_SIZE-1))||
        (unit.carrierState!==undefined&&(!plane||(unit.carrierState!=='sortie'&&unit.carrierState!=='returning')))||
        (unit.carrierWingReady!==undefined&&(!carrier||!Number.isInteger(unit.carrierWingReady)||unit.carrierWingReady<0||unit.carrierWingReady>CARRIER_WING_SIZE))||
        (unit.carrierWingServicing!==undefined&&(!carrier||!Array.isArray(unit.carrierWingServicing)||unit.carrierWingServicing.some(entry=>!entry||!Number.isInteger(entry.slot)||entry.slot<0||entry.slot>CARRIER_WING_SIZE-1||!Number.isFinite(entry.remaining)||entry.remaining<0||entry.remaining>CARRIER_WING_REBUILD_SECONDS)||new Set(unit.carrierWingServicing.map(entry=>entry.slot)).size!==unit.carrierWingServicing.length))
    }))return false
    if(state.units.some(unit=>unit.type==='carrier-plane'&&unit.carrierId!==undefined&&!state.units.some(carrier=>carrier.id===unit.carrierId&&carrier.type==='carrier'&&carrier.team===unit.team)))return false
    if(state.units.some(unit=>unit.type==='carrier-plane'&&unit.carrierId!==undefined&&state.units.some(other=>other!==unit&&other.type==='carrier-plane'&&other.carrierId===unit.carrierId&&other.carrierSlot===unit.carrierSlot)))return false
    for(const carrier of state.units.filter(unit=>unit.type==='carrier')){
      const total=(carrier.carrierWingReady??0)+(carrier.carrierWingServicing?.length??0)+state.units.filter(unit=>unit.type==='carrier-plane'&&unit.carrierId===carrier.id).length
      if(total>CARRIER_WING_SIZE)return false
    }
    if(state.units.some(unit=>unit.repairBuildingId!==undefined&&(!Number.isInteger(unit.repairBuildingId)||unit.repairBuildingId<1||unit.type!=='giant-mech')))return false
    if (state.units.some(unit=>unit.aiTransportDestinationRegion!==undefined&&(!Number.isInteger(unit.aiTransportDestinationRegion)||unit.aiTransportDestinationRegion<0||unit.aiTransportDestinationRegion>=MAPS.isles.islands.length||state.mapId!=='isles'||unit.type!=='transport'))) return false
    if (state.nodes.some(node => !node || !Number.isInteger(node.id) || node.id < 1 || !['food','wood','stone','metal','fuel'].includes(node.type) || !Number.isFinite(node.x) || !Number.isFinite(node.y) || !Number.isFinite(node.amount) || node.amount < 0 || !Number.isFinite(node.maxAmount) || node.maxAmount <= 0 || node.maxAmount < node.amount || (node.regrowthRate !== undefined && (!Number.isFinite(node.regrowthRate) || node.regrowthRate < 0)))) return false
    if (state.effects.some(effect => !effect || !['hit','blast','dust','splash','build','damage','heal'].includes(effect.type) || !Number.isFinite(effect.x) || !Number.isFinite(effect.y) || !Number.isFinite(effect.time) || !Number.isFinite(effect.maxTime) || effect.maxTime <= 0 || !Number.isFinite(effect.size) || effect.size < 0 || typeof effect.color !== 'string' || (effect.label !== undefined && typeof effect.label !== 'string'))) return false
    if (state.projectiles.some(projectile => !projectile || !Number.isInteger(projectile.targetId) || projectile.targetId < 1 || !Number.isInteger(projectile.fromTeam) || projectile.fromTeam < 0 || projectile.fromTeam >= state.factions.length || !Number.isFinite(projectile.x) || !Number.isFinite(projectile.y) || !Number.isFinite(projectile.damage) || !Number.isFinite(projectile.speed) || projectile.speed <= 0 || !(projectile.type === 'tower' || owns(UNIT, projectile.type)) || typeof projectile.color !== 'string' || (projectile.height !== undefined && (!Number.isFinite(projectile.height) || projectile.height < 0 || projectile.height > 10000)))) return false
    const eventTypes = ['hit','blast','build','heal','air-raid','air-raid-clear','train','advance','research','warning','nuclear-warning','nuclear-global-alert','nuclear-explosion','win','work','shot','hoof','recycle']
    if (state.events.some(event => !event || !eventTypes.includes(event.type) || (event.x !== undefined && !Number.isFinite(event.x)) || (event.y !== undefined && !Number.isFinite(event.y)) || (event.team !== undefined && (!Number.isInteger(event.team) || event.team < 0 || event.team >= state.factions.length)) || (event.message !== undefined && typeof event.message !== 'string') || (event.countdownSeconds !== undefined && (!Number.isInteger(event.countdownSeconds) || event.countdownSeconds < 0 || event.countdownSeconds > 10 || event.type !== 'nuclear-global-alert')) || (event.tech !== undefined && !owns(TECHNOLOGIES, event.tech)) || (event.unitType !== undefined && event.unitType !== 'tower' && !owns(UNIT, event.unitType)) || (event.targetDomain !== undefined && !['land','sea','air'].includes(event.targetDomain)) || (event.producerId !== undefined && (!Number.isInteger(event.producerId) || event.producerId < 1)) || (event.workKind !== undefined && !['build','gather'].includes(event.workKind)))) return false
    const allIds = [...state.units, ...state.buildings, ...state.nodes].map(entity => entity.id)
    if (new Set(allIds).size !== allIds.length) return false
    if (state.units.some(unit => unit.embarkedOn !== null && !state.units.some(ship => ship.id === unit.embarkedOn && ship.type === 'transport' && ship.team === unit.team && ship.embarkedOn === null))) return false
    const sheltered=state.units.filter(unit=>unit.shelteredIn!==undefined)
    if(sheltered.some(unit=>!Number.isInteger(unit.shelteredIn)||!state.buildings.some(building=>building.id===unit.shelteredIn&&building.type==='shelter'&&building.team===unit.team))||new Set(sheltered.map(unit=>unit.shelteredIn)).size!==sheltered.length&&sheltered.some(unit=>state.units.filter(other=>other.shelteredIn===unit.shelteredIn).length>8))return false
    const resourceKeys: Resource[] = ['food', 'wood', 'stone', 'metal', 'fuel']
    if (state.wallets.some(wallet => !wallet || resourceKeys.some(key => !Number.isFinite(wallet[key]) || wallet[key] < 0))) return false
    if (state.selected.some(id => !Number.isInteger(id) || id < 1) || state.warnings.some(key => typeof key !== 'string')) return false
    if(state.aiLostBuildings!==undefined&&(!Array.isArray(state.aiLostBuildings)||state.aiLostBuildings.some(key=>{if(typeof key!=='string'||!/^\d+:[a-z-]+$/.test(key))return true;const [team,type]=key.split(':');return Number(team)>=state.factions.length||!owns(BUILDING,type)})))return false
    if (state.aiDifficulty !== undefined && !['easy','standard','hard'].includes(state.aiDifficulty)) return false
    if (state.aiTeams.some(team => !Number.isInteger(team) || team < 0 || team >= state.factions.length) || new Set(state.aiTeams).size !== state.aiTeams.length) return false
    if ((state.alarmClock !== undefined && (!Number.isFinite(state.alarmClock) || state.alarmClock < 0)) || (state.alarmClearClock !== undefined && (!Number.isFinite(state.alarmClearClock) || state.alarmClearClock < 0)) || (state.airRaidActive !== undefined && typeof state.airRaidActive !== 'boolean')) return false
    if (state.draw !== undefined && typeof state.draw !== 'boolean') return false
    if (!Number.isInteger(state.tick) || state.tick < 0 || !Number.isFinite(state.time) || state.time < 0 || !Number.isInteger(state.id) || state.id < 1 || !Number.isFinite(state.aiClock) || typeof state.aiEnabled !== 'boolean' || (state.winner !== null && (!Number.isInteger(state.winner) || state.winner < 0 || state.winner >= state.factions.length))) return false
    // v1.787（26 項）：停戰區間必須自洽（結束 tick ＝ 開始 tick ＋ 秒數×20），否則拒絕快照。
    if (state.ceasefire !== undefined && (!state.ceasefire || !Number.isInteger(state.ceasefire.startTick) || state.ceasefire.startTick < 0 || !Number.isInteger(state.ceasefire.endTick) || state.ceasefire.endTick <= state.ceasefire.startTick || !isValidCeasefireDuration(state.ceasefire.durationSeconds) || state.ceasefire.endTick !== ceasefireEndTick(state.ceasefire.startTick, state.ceasefire.durationSeconds) || !Number.isInteger(state.ceasefire.proposer) || state.ceasefire.proposer < 0 || state.ceasefire.proposer >= state.factions.length)) return false
    // v1.816（A-25）：移動表驗證。只驗形狀與範圍，不要求 id 仍在
    // 單位列——陣亡單位的殘留航線在原局本就存在，還原時須原樣帶回，
    // 否則還原後重算的雜湊會與快照雜湊不符而被拒；move() 只會以單位
    // id 查表，殘留項目本身不影響行為。
    {
      const inWorld = (point: unknown): point is Point => !!point && typeof point === 'object' && Number.isFinite((point as Point).x) && Number.isFinite((point as Point).y) && (point as Point).x >= 0 && (point as Point).x <= WORLD.width && (point as Point).y >= 0 && (point as Point).y <= WORLD.height
      const noDupIds = (entries: Array<{ id: number }>): boolean => new Set(entries.map(entry => entry.id)).size === entries.length
      if (state.movementRoutes !== undefined && (!Array.isArray(state.movementRoutes) || !noDupIds(state.movementRoutes) || state.movementRoutes.some(entry => !entry || !Number.isInteger(entry.id) || entry.id < 1 || !inWorld(entry.goal) || !Array.isArray(entry.waypoints) || entry.waypoints.some(point => !inWorld(point)) || !Number.isInteger(entry.index) || entry.index < 0 || entry.index > entry.waypoints.length || (entry.bypassObstacleId !== undefined && (!Number.isInteger(entry.bypassObstacleId) || entry.bypassObstacleId < 1)) || (entry.bypassDirection !== undefined && entry.bypassDirection !== 1 && entry.bypassDirection !== -1) || (entry.openWaterDetour !== undefined && typeof entry.openWaterDetour !== 'boolean')))) return false
      if (state.movementProgress !== undefined && (!Array.isArray(state.movementProgress) || !noDupIds(state.movementProgress) || state.movementProgress.some(entry => !entry || !Number.isInteger(entry.id) || entry.id < 1 || !inWorld(entry.goal) || !Number.isFinite(entry.bestDistance) || entry.bestDistance < 0 || !Number.isInteger(entry.lastProgressTick) || entry.lastProgressTick < 0 || entry.lastProgressTick > state.tick || (entry.bypassObstacleId !== undefined && (!Number.isInteger(entry.bypassObstacleId) || entry.bypassObstacleId < 1)) || (entry.bypassBearing !== undefined && !Number.isFinite(entry.bypassBearing)) || (entry.bypassArcProgress !== undefined && (!Number.isFinite(entry.bypassArcProgress) || entry.bypassArcProgress < 0))))) return false
      if (state.movementRetryAt !== undefined && (!Array.isArray(state.movementRetryAt) || !noDupIds(state.movementRetryAt) || state.movementRetryAt.some(entry => !entry || !Number.isInteger(entry.id) || entry.id < 1 || !inWorld(entry.goal) || !Number.isInteger(entry.tick) || entry.tick < 0))) return false
      if (state.movementCoastEscape !== undefined && (!Array.isArray(state.movementCoastEscape) || !noDupIds(state.movementCoastEscape) || state.movementCoastEscape.some(entry => !entry || !Number.isInteger(entry.id) || entry.id < 1 || !Number.isFinite(entry.heading) || !Number.isInteger(entry.tick) || entry.tick < 0 || entry.tick > state.tick))) return false
    }
    if (hashText(stableStringify(state)) !== checkpoint.hash) return false

    const candidate = Object.assign(Object.create(Object.getPrototypeOf(this)), this) as RTSGame
    candidate.unitBuckets = new Map(this.unitBuckets)
    candidate.buildingBuckets = new Map(this.buildingBuckets)
    // v1.816（A-25）：移動表原樣帶回。舊版快照無此欄位時為空表；
    // 沿岸脫困表舊寫法未清掉（沿用還原前遊戲的殘留表），一併改為
    // 由快照決定，否則舊船的脫困方向會套到新局同 id 單位身上。
    candidate.movementRoutes = new Map((state.movementRoutes ?? []).map(entry => [entry.id, { goal:{x:entry.goal.x,y:entry.goal.y}, waypoints: entry.waypoints.map(point => ({ ...point })), index: entry.index, ...(entry.bypassObstacleId !== undefined ? { bypassObstacleId: entry.bypassObstacleId } : {}), ...(entry.bypassDirection !== undefined ? { bypassDirection: entry.bypassDirection } : {}), ...(entry.openWaterDetour !== undefined ? { openWaterDetour: entry.openWaterDetour } : {}) }]))
    candidate.movementProgress = new Map((state.movementProgress ?? []).map(entry => [entry.id, { goal:{x:entry.goal.x,y:entry.goal.y}, bestDistance: entry.bestDistance, lastProgressTick: entry.lastProgressTick, ...(entry.bypassObstacleId !== undefined ? { bypassObstacleId: entry.bypassObstacleId } : {}), ...(entry.bypassBearing !== undefined ? { bypassBearing: entry.bypassBearing } : {}), ...(entry.bypassArcProgress !== undefined ? { bypassArcProgress: entry.bypassArcProgress } : {}) }]))
    candidate.movementRetryAt = new Map((state.movementRetryAt ?? []).map(entry => [entry.id, { goal:{x:entry.goal.x,y:entry.goal.y}, tick: entry.tick }]))
    candidate.movementCoastEscape = new Map((state.movementCoastEscape ?? []).map(entry => [entry.id, { heading: entry.heading, tick: entry.tick }]))
    candidate.factions = [...state.factions]
    candidate.playerNames = state.playerNames ? [...state.playerNames] : candidate.factions.map((_, team) => team === 0 ? '玩家' : `玩家 ${team + 1}`)
    candidate.alliances = [...state.alliances]
    candidate.mapId = state.mapId
    candidate.nuclearEraEnabled=state.nuclearEraEnabled===true
    candidate.technologies = structuredClone(state.technologies)
    candidate.researchQueue = structuredClone(state.researchQueue ?? candidate.factions.map(() => null))
    candidate.eraQueue = structuredClone(state.eraQueue ?? candidate.factions.map(() => null))
    candidate.era = [...state.era]
    candidate.nuclearWarheads = state.nuclearWarheads ? [...state.nuclearWarheads] : candidate.factions.map(()=>0)
    candidate.nuclearBombQueue = structuredClone(state.nuclearBombQueue ?? candidate.factions.map(()=>null))
    candidate.falloutZones = structuredClone(state.falloutZones ?? [])
    candidate.nuclearShockZones = structuredClone(state.nuclearShockZones ?? [])
    candidate.wallets = structuredClone(state.wallets)
    candidate.units = structuredClone(state.units)
    candidate.buildings = structuredClone(state.buildings)
    candidate.unitBuckets.clear()
    candidate.buildingBuckets.clear()
    candidate.spatialBucketEpoch = -1
    candidate.nodes = structuredClone(state.nodes)
    candidate.effects = structuredClone(state.effects)
    candidate.projectiles = structuredClone(state.projectiles)
    candidate.events = structuredClone(state.events)
    candidate.selected = new Set(state.selected)
    candidate.tick = state.tick
    candidate.time = state.time
    candidate.winner = state.winner
    candidate.draw = state.draw === true
    candidate.id = state.id
    candidate.aiClock = state.aiClock
    candidate.aiDifficulty = state.aiDifficulty ?? 'standard'
    candidate.alarmClock=state.alarmClock??0;candidate.alarmClearClock=state.alarmClearClock??0;candidate.airRaidActive=state.airRaidActive??false;candidate.airRaidTeams=new Set(state.airRaidTeams??[])
    candidate.ceasefire=state.ceasefire?structuredClone(state.ceasefire):null
    candidate.aiEnabled = state.aiEnabled
    candidate.aiTeams = [...state.aiTeams]
    candidate.aiLostBuildings = new Set(state.aiLostBuildings??[])
    candidate.warnings = new Set(state.warnings)
    const migratedHash=candidate.stateHash()
    if(checkpoint.version===8?hashText(stableStringify(state))!==checkpoint.hash:migratedHash!==checkpoint.hash)return false
    if(!preserveReplaySource)candidate.replaySource=null
    candidate.replayStart={version:9,hash:migratedHash,state:candidate.snapshotState()}
    candidate.replayActions=[]
    candidate.replayActionBytes=0
    candidate.replayRecordingOverflow=false
    candidate.replayPlayback=null
    candidate.suppressReplayRecord=false
    candidate.replayComplete=false
    candidate.replayVerified=null
    candidate.pendingReplayHash=null
    Object.assign(this,candidate)
    return true
  }
  setAiTeams(teams: Team[]) {
    const next = [...new Set(teams.filter(team => team >= 0 && team < this.factions.length))].sort((a,b)=>a-b)
    if(next.length===this.aiTeams.length&&next.every((team,index)=>team===this.aiTeams[index]))return
    this.aiTeams = next
    this.aiEnabled = this.aiTeams.length > 0
    this.recordReplay({kind:'set-ai-teams',team:0,teams:[...next]})
  }
  setAlliances(alliances: number[]) {
    if (this.tick !== 0 || alliances.length !== this.factions.length || alliances.some(value => !Number.isInteger(value) || value < 0 || value >= this.factions.length)) return false
    this.alliances = [...alliances]
    return true
  }
  hasTech(team: Team, tech: TechId) { return this.technologies[team]?.includes(tech) ?? false }
  researchFailureReason(tech:TechId,team:Team=0){
    const spec=TECHNOLOGIES[tech]
    if(!spec)return '找不到這項科技。'
    if(this.winner!==null||this.draw)return '戰局已結束，不能開始研究。'
    if(this.hasTech(team,tech))return `「${spec.name}」已研發完成。`
    if(spec.faction&&spec.faction!==this.factions[team])return `「${spec.name}」僅限指定勢力研究。`
    if(this.era[team]<spec.era)return `需要進入${ERAS[spec.era]}才能研究「${spec.name}」。`
    if(this.eraQueue[team])return `請等待${ERAS[this.eraQueue[team]!.target]}升級完成。`
    if(this.researchQueue[team])return `請等待「${TECHNOLOGIES[this.researchQueue[team]!.tech].name}」研究完成。`
    const site=this.buildings.find(building=>building.team===team&&building.type===spec.building&&building.hp>0)
    if(!site)return `需要先建造${BUILDING_NAMES[spec.building]}。`
    if(site.progress<1)return `${BUILDING_NAMES[spec.building]}尚未完工，暫時不能研究。`
    return this.resourceShortfall(team,spec.cost)
  }
  research(tech: TechId, team: Team = 0) {
    const spec = TECHNOLOGIES[tech]
    const reason=this.researchFailureReason(tech,team)
    if(reason){this.alertOnce(`research:${reason}`,reason);return false}
    if (!spec || !this.pay(team, spec.cost)) return false
    this.researchQueue[team] = { tech, remaining: RESEARCH_TIME[tech], total: RESEARCH_TIME[tech] }
    this.recordReplay({ kind: 'research', tech, team })
    return true
  }
  cancelResearch(team:Team=0){
    if(this.winner!==null||this.draw){this.alertOnce('cancel-research-finished','戰局已結束，不能取消研究。');return false}
    const queue=this.researchQueue[team]
    if(!queue){this.alertOnce('cancel-research-invalid','目前沒有進行中的研究。');return false}
    const cost=TECHNOLOGIES[queue.tech].cost,ratio=clamp(queue.remaining/queue.total,0,1)
    let refund=0
    for(const resource of Object.keys(cost) as Resource[]){const amount=Math.floor(cost[resource]*ratio*.75);this.wallets[team][resource]+=amount;refund+=amount}
    this.researchQueue[team]=null
    this.events.push({type:'warning',team,message:`已取消研究，未完成材料返還 ${refund} 單位。`})
    this.recordReplay({kind:'cancel-research',team})
    return true
  }
  tradeFailureReason(deal:TradeDeal,team:Team=0){
    if(this.winner!==null||this.draw)return '戰局已結束，不能交易。'
    if(!this.hasTech(team,'trade')&&!(this.mapId==='isles'&&(deal==='metal-wood'||deal==='food-wood')))return '需要先研發「區域貿易」才能交易。'
    const terms:Record<TradeDeal,{from:Resource;amount:number}>={
      'food-metal':{from:'food',amount:180},
      'wood-energy':{from:'wood',amount:180},
      'metal-food':{from:'metal',amount:70},
      'metal-wood':{from:'metal',amount:this.hasTech(team,'trade')?160:240},
      'food-wood':{from:'food',amount:this.hasTech(team,'trade')?300:500}
    }
    const offer=terms[deal]
    if(!offer)return '找不到這項交易。'
    return this.resourceShortfall(team,cost({[offer.from]:offer.amount}))
  }
  trade(deal: TradeDeal, team: Team = 0) {
    const reason=this.tradeFailureReason(deal,team)
    if(reason){this.alertOnce(`trade:${reason}`,reason);return false}
    const terms: Record<TradeDeal, { from: Resource; amount: number; to: Resource; receive: number }> = {
      'food-metal': { from: 'food', amount: 180, to: 'metal', receive: 60 },
      'wood-energy': { from: 'wood', amount: 180, to: 'fuel', receive: 45 },
      'metal-food': { from: 'metal', amount: 70, to: 'food', receive: 170 },
      'metal-wood': { from: 'metal', amount: this.hasTech(team,'trade')?160:240, to: 'wood', receive: this.hasTech(team,'trade')?100:120 },
      'food-wood': { from: 'food', amount: this.hasTech(team,'trade')?300:500, to: 'wood', receive: 100 }
    }
    const offer = terms[deal]
    if (!offer) return false
    this.wallets[team][offer.from] -= offer.amount
    this.wallets[team][offer.to] += offer.receive
    this.recordReplay({ kind: 'trade', deal, team })
    return true
  }
  private upgradeExistingUnits(team: Team, type: UnitType, multiplier: number) {
    for (const unit of this.units.filter(item => item.team === team && item.type === type)) {
      const extra = unit.maxHp * (multiplier - 1)
      unit.maxHp += extra
      unit.hp += extra
    }
  }
  isAlly(a: Team, b: Team) { return this.alliances[a] === this.alliances[b] }
  private nuclearShockFactor(point:Point,timeOffset=0) { return this.nuclearShockZones.some(zone=>zone.remaining>timeOffset&&D(zone,point)<=zone.radius)?NUCLEAR_SHOCK_EFFICIENCY:1 }
  didWin(team: Team) { return !this.draw && this.winner !== null && this.isAlly(team, this.winner) }
  surrender(team: Team) {
    if (this.winner !== null || this.draw || !Number.isInteger(team) || team < 0 || team >= this.factions.length) return false
    for (const hq of this.buildings) if (hq.type === 'hq' && this.isAlly(team, hq.team)) hq.hp = 0
    this.recordReplay({ kind: 'surrender', team })
    return true
  }
  // v1.787（26 項）：只有權威端在全員同意後呼叫。startTick 以目前 tick 為準，
  // 所以房主與各客端的快照／差量同步算出同一個 endTick，倒數是確定性的。
  // 停戰期間移動、採集、生產、訓練、升級、聊天都照常；只有傷害被擋下。
  startCeasefire(proposer: Team, durationSeconds: number): boolean {
    if (this.winner !== null || this.draw || this.ceasefire !== null) return false
    if (!Number.isInteger(proposer) || proposer < 0 || proposer >= this.factions.length) return false
    if (!isValidCeasefireDuration(durationSeconds)) return false
    const startTick = this.tick
    this.ceasefire = { startTick, endTick: ceasefireEndTick(startTick, durationSeconds), durationSeconds, proposer }
    this.events.push({ type: 'warning', team: proposer, message: `停戰開始：${durationSeconds} 秒內雙方不能造成傷害或摧毀建築，可以移動、採集、生產與聊天；到時自動恢復交戰。` })
    this.recordReplay({ kind: 'ceasefire', team: proposer, durationSeconds })
    return true
  }
  isCeasefireActive(): boolean {
    return this.ceasefire !== null && this.tick >= this.ceasefire.startTick && this.tick < this.ceasefire.endTick
  }
  ceasefireState(): { startTick: number; endTick: number; durationSeconds: number; proposer: Team } | null {
    return this.ceasefire ? structuredClone(this.ceasefire) : null
  }
  ceasefireRemainingSeconds(): number {
    if (!this.ceasefire) return 0
    return ceasefireRemainingSeconds(this.ceasefire.startTick, this.ceasefire.endTick, this.tick)
  }
  setFaction(team: Team, faction: Faction) {
    if (this.tick !== 0 || team < 0 || team >= this.factions.length || !(faction in FACTIONS)) return false
    this.factions[team] = faction
    for (const unit of this.units.filter(item => item.team === team)) {
      unit.maxHp = UNIT[unit.type].hp * this.faction(team).armor
      unit.hp = unit.maxHp
    }
    for (const building of this.buildings.filter(item => item.team === team)) {
      building.maxHp = BUILDING[building.type].hp * this.faction(team).armor
      building.hp = building.maxHp
    }
    return true
  }
  setPlayerName(team: Team, name: string) {
    if (this.tick !== 0 || team < 0 || team >= this.playerNames.length || typeof name !== 'string') return false
    const clean = name.trim().replace(/[<>]/g, '').slice(0, 16) || `玩家 ${team + 1}`
    this.playerNames[team] = clean
    this.replayStart = this.checkpoint()
    this.replayActions = []
    this.replayActionBytes=0;this.replayRecordingOverflow=false
    return true
  }
  /** Stable digest for replay checkpoints and future peer desync diagnostics. */
  stateHash() {
    return hashText(stableStringify(this.snapshotState()))
  }
  isVisible(team: Team, point: Point) {
    for (const unit of this.units) {
      if (!this.isAlly(team, unit.team) || unit.embarkedOn !== null) continue
      const radius = unit.type === 'aircraft' ? 480 * (this.factions[team] === 'shiyou' && this.hasTech(team, 'tidewing') ? 1.35 : 1) : UNIT[unit.type].domain === 'air' ? 360 : unit.type === 'archer' ? 260 : NAVAL_COMBAT_TYPES.includes(unit.type) ? 280 : unit.type === 'worker' ? 190 : 220
      if (D(unit, point) <= radius) return true
    }
    for (const building of this.buildings) {
      if (!this.isAlly(team, building.team) || building.progress < 1) continue
      const radius = building.type === 'hq' ? 380 : building.type === 'outpost' ? 300 : building.type === 'tower' ? 260 : 160
      if (D(building, point) <= radius) return true
    }
    return false
  }
  private faction(team: Team) { return FACTIONS[this.factions[team]] }
  private inFallout(point:Point){return this.falloutZones.some(zone=>D(zone,point)<zone.radius)}
  isInFallout(point:Point){return this.inFallout(point)}
  naturalNodeRegrowthRate(node:ResourceNode){
    if(node.sourceBuildingId!==undefined||node.ruinId!==undefined)return 0
    if(node.regrowthRate!==undefined)return node.regrowthRate>0?node.regrowthRate:0
    return naturalResourceRegrowthRate(this.mapId,node.type,this.factions.length)
  }
  private isNaturalRegrowthNode(node:ResourceNode){return this.naturalNodeRegrowthRate(node)>0&&node.sourceBuildingId===undefined}
  naturalResourceRegrowthRate(resource:Resource){
    const rates=this.nodes.filter(node=>node.type===resource&&this.isNaturalRegrowthNode(node)).map(node=>this.naturalNodeRegrowthRate(node))
    return rates.length?rates.reduce((sum,rate)=>sum+rate,0)/rates.length:naturalResourceRegrowthRate(this.mapId,resource,this.factions.length)
  }
  private nearestResourceDepot(worker:UnitState){
    const region=landRegionAt(this.mapId,worker.x,worker.y)
    return this.buildings.filter(building=>building.team===worker.team&&building.progress>=1&&(building.type==='hq'||building.type==='outpost')&&(!MAPS[this.mapId].islands.length||landRegionAt(this.mapId,building.x,building.y)===region)).sort((a,b)=>D(worker,a)-D(worker,b)||a.id-b.id)[0]
  }
  private bucketKey(x:number,y:number) { return `${Math.floor(x/this.bucketSize)},${Math.floor(y/this.bucketSize)}` }
  private rebuildUnitBuckets() {
    const epoch=Math.floor(this.tick/2)
    if(epoch===this.spatialBucketEpoch)return
    this.spatialBucketEpoch=epoch
    this.unitBuckets.clear()
    for (const unit of this.units) {
      if (unit.embarkedOn !== null) continue
      const key = this.bucketKey(unit.x, unit.y), bucket = this.unitBuckets.get(key) ?? []
      bucket.push(unit); this.unitBuckets.set(key, bucket)
    }
    this.buildingBuckets.clear()
    for (const building of this.buildings) {
      if (building.progress < 1) continue
      const key=this.bucketKey(building.x,building.y),bucket=this.buildingBuckets.get(key)??[]
      bucket.push(building);this.buildingBuckets.set(key,bucket)
    }
  }
  private crowding(point:Point,unit:UnitState) {
    const radius=this.collisionRadius(unit),searchRadius=radius+40
    const minX=Math.floor((point.x-searchRadius)/this.bucketSize),maxX=Math.floor((point.x+searchRadius)/this.bucketSize)
    const minY=Math.floor((point.y-searchRadius)/this.bucketSize),maxY=Math.floor((point.y+searchRadius)/this.bucketSize)
    let score=0
    for(let x=minX;x<=maxX;x++)for(let y=minY;y<=maxY;y++)for(const other of this.unitBuckets.get(`${x},${y}`)??[]){
      if(other.id===unit.id)continue
      const xDistance=Math.abs(point.x-other.x),yDistance=Math.abs(point.y-other.y)
      const separation=radius+this.collisionRadius(other)
      if(xDistance>=separation||yDistance>=separation)continue
      const distance=Math.hypot(xDistance,yDistance)
      if(distance<separation)score+=(separation-distance)/separation
    }
    return score
  }
  private collisionRadius(unit:UnitState|undefined){return unit?.type==='giant-mech'?GIANT_MECH_COLLISION_RADIUS:unit?.type==='carrier'?38:15}
  private structureAxes(building:BuildingState):number[]{
    if(building.type!=='wall'&&building.type!=='gate')return[0]
    const {dominant,connections}=fortificationAxes(building,fortificationDirectNeighbors(this.buildings,building))
    if(building.type==='gate')return[dominant]
    return connections.length>1?connections:[dominant]
  }
  private structureDistance(building:BuildingState,point:Point){
    if(building.type!=='wall'&&building.type!=='gate')return D(point,building)
    const halfLength=BUILDING[building.type].radius*1.9
    return Math.min(...this.structureAxes(building).map(angle=>{const axisX=Math.cos(angle),axisY=Math.sin(angle),along=(point.x-building.x)*axisX+(point.y-building.y)*axisY,nearestAlong=clamp(along,-halfLength,halfLength),dx=point.x-(building.x+axisX*nearestAlong),dy=point.y-(building.y+axisY*nearestAlong);return Math.hypot(dx,dy)}))
  }
  private structureNormal(building:BuildingState,point:Point,heading?:number):Point{
    let nearest={x:building.x,y:building.y}
    if(building.type==='wall'||building.type==='gate'){
      const halfLength=BUILDING[building.type].radius*1.9
      nearest=this.structureAxes(building).map(angle=>{const axisX=Math.cos(angle),axisY=Math.sin(angle),along=(point.x-building.x)*axisX+(point.y-building.y)*axisY,nearestAlong=clamp(along,-halfLength,halfLength);return{x:building.x+axisX*nearestAlong,y:building.y+axisY*nearestAlong}}).sort((a,b)=>D(point,a)-D(point,b))[0]
    }
    const dx=point.x-nearest.x,dy=point.y-nearest.y,length=Math.hypot(dx,dy)
    return length>.001?{x:dx/length,y:dy/length}:{x:Math.cos(heading??0),y:Math.sin(heading??0)}
  }
  private structureHalfThickness(building:BuildingState){return building.type==='wall'||building.type==='gate'?BUILDING[building.type].radius*.53:BUILDING[building.type].radius}
  private unitObstacleClearance(unit:UnitState,building:BuildingState,point:Point,heading?:number){
    const radius=UNIT[unit.type].domain==='sea'?navalHullClearance(unit.type,this.collisionRadius(unit),heading,this.structureNormal(building,point,heading)):this.collisionRadius(unit)
    return this.structureHalfThickness(building)+radius
  }
  private selectionRadius(unit:UnitState){return unit.type==='giant-mech'?GIANT_MECH_SELECTION_RADIUS:unit.type==='carrier'?72:24}
  private selectionHit(unit:UnitState,point:Point){
    if(unit.type==='giant-mech')return Math.abs(point.x-unit.x)<=108&&point.y>=unit.y-210&&point.y<=unit.y+38
    return D(unit,point)<this.selectionRadius(unit)
  }
  private selectionIntersectsRect(unit:UnitState,a:Point,b:Point){
    const left=Math.min(a.x,b.x),right=Math.max(a.x,b.x),top=Math.min(a.y,b.y),bottom=Math.max(a.y,b.y)
    if(unit.type==='giant-mech')return unit.x+108>=left&&unit.x-108<=right&&unit.y+38>=top&&unit.y-210<=bottom
    return unit.x>=left&&unit.x<=right&&unit.y>=top&&unit.y<=bottom
  }
  private emit(type: BattleEvent['type'], x?: number, y?: number, team?: Team) { this.events.push({ type, x, y, team }) }
  drainEvents() { const e = this.events; this.events = []; if (this.pendingReplayHash) { this.replayVerified = this.replayHash() === this.pendingReplayHash; this.pendingReplayHash = null } return e }
  private safeSpawnPoint(type:UnitType,origin:Point):Point{
    if(!this.inFallout(origin))return origin
    const domain=UNIT[type].domain,hasIslands=MAPS[this.mapId].islands.length>0,shipClearance=navalApproachMargin(type)
    const valid=(point:Point)=>{
      if(point.x<20||point.x>WORLD.width-20||point.y<20||point.y>WORLD.height-20||this.inFallout(point))return false
      if(domain==='air')return true
      if(domain==='sea')return !isLandAt(this.mapId,point.x,point.y)&&coastDistance(this.mapId,point.x,point.y)>=shipClearance
      if(type==='giant-mech')return isLandAt(this.mapId,point.x,point.y)||coastDistance(this.mapId,point.x,point.y)<=GIANT_MECH_WADING_DEPTH
      return hasIslands?isLandAt(this.mapId,point.x,point.y)&&coastDistance(this.mapId,point.x,point.y)>=37:point.y<=coastlineAt(this.mapId,point.x)-37
    }
    for(let radius=24;radius<=Math.max(WORLD.width,WORLD.height);radius+=24)for(let spoke=0;spoke<32;spoke++){
      const angle=spoke*Math.PI/16,point={x:origin.x+Math.cos(angle)*radius,y:origin.y+Math.sin(angle)*radius}
      if(valid(point))return point
    }
    for(let y=40;y<WORLD.height;y+=40)for(let x=40;x<WORLD.width;x+=40){const point={x,y};if(valid(point))return point}
    return origin
  }
  private spawnUnit(team: Team, type: UnitType, x: number, y: number) {
    const stat = UNIT[type], hp = stat.hp * this.faction(team).armor * (NAVAL_COMBAT_TYPES.includes(type) && this.hasTech(team, 'naval') ? 1.2 : stat.domain === 'air' && this.hasTech(team, 'aviation') ? 1.18 : 1)
    const spawn=this.safeSpawnPoint(type,{x,y})
    const inward = Math.atan2(WORLD.height / 2 - spawn.y, WORLD.width / 2 - spawn.x)
    const initialHeading=stat.domain==='sea'&&!MAPS[this.mapId].islands.length?Math.PI/2:inward
    const unit: UnitState = { id: this.id++, type, team, x:spawn.x, y:spawn.y, hp, maxHp: hp, heading: initialHeading, target: null, targetId: null, harvestId: null, attackTimer: 0, carrying: 0, carryResource: null, embarkedOn: null, boardTargetId: null, behavior: 'attack', attackMove: false,...(AIR_SORTIE_SECONDS[type]?{airFlightRemaining:AIR_SORTIE_SECONDS[type]}:{}) }
    this.units.push(unit); return unit
  }
  private spawnBuilding(team: Team, type: BuildingType, x: number, y: number, ready = false) {
    const stat = BUILDING[type], hp = stat.hp * this.faction(team).armor
    const building: BuildingState = { id: this.id++, type, team, x, y, hp, maxHp: hp, progress: ready ? 1 : 0, queue: [] }
    this.buildings.push(building)
    if(type==='farm')this.nodes.push({id:this.id++,type:'food',x,y,amount:500,maxAmount:900,regrowthRate:20,sourceBuildingId:building.id})
    if(type==='mine')this.nodes.push({id:this.id++,type:'metal',x,y,amount:280,maxAmount:900,regrowthRate:3.4,sourceBuildingId:building.id})
    if(type==='quarry')this.nodes.push({id:this.id++,type:'stone',x,y,amount:260,maxAmount:900,regrowthRate:2.2,sourceBuildingId:building.id})
    return building
  }
  population(team: Team) { return this.units.filter(u => u.team === team&&u.type!=='priest'&&!u.healer).reduce((sum, u) => sum + UNIT[u.type].pop, 0) }
  populationCap(team: Team) { return 14 + this.buildings.filter(b => b.team === team && b.progress >= 1 && b.type === 'house').length * 8 + this.buildings.filter(b => b.team === team && b.progress >= 1 && b.type === 'hq').length * 6 }
  canAfford(team: Team, wallet: Wallet) { return (Object.keys(wallet) as Resource[]).every(k => this.wallets[team][k] >= wallet[k]) }
  private resourceShortfall(team:Team,price:Wallet){
    const missing=(Object.keys(price) as Resource[]).filter(resource=>this.wallets[team][resource]<price[resource])
    return missing.length?`資源不足：${missing.map(resource=>`${RESOURCE_NAMES[resource]}需 ${price[resource]}（目前 ${Math.floor(this.wallets[team][resource])}）`).join('、')}。`:''
  }
  private pay(team: Team, wallet: Wallet) { if (!this.canAfford(team,wallet)) return false; for(const k of Object.keys(wallet) as Resource[]) this.wallets[team][k]-=wallet[k]; return true }
  private alertOnce(key: string, message?: string) { if (!this.warnings.has(key)) { this.warnings.add(key); this.events.push({ type: 'warning', message }) } }
  advanceFailureReason(team:Team=0){
    if(this.winner!==null||this.draw)return '戰局已結束，不能升級時代。'
    if(this.era[team]>=this.maxEra)return this.nuclearEraEnabled?'已達最高時代。':'已達目前規則開放的最高時代。'
    if(this.eraQueue[team])return `正在升級至${ERAS[this.eraQueue[team]!.target]}，請等待完成。`
    if(this.researchQueue[team])return `請等待「${TECHNOLOGIES[this.researchQueue[team]!.tech].name}」研究完成後再升級時代。`
    return this.resourceShortfall(team,ERA_COST[this.era[team]+1])
  }
  advance(team: Team = 0) {
    const reason=this.advanceFailureReason(team)
    if(reason){this.alertOnce(`era:${reason}`,reason);return false}
    const next = this.era[team] + 1
    if (!this.pay(team, ERA_COST[next])) return false
    this.eraQueue[team] = { target: next, remaining: ERA_TIME[next], total: ERA_TIME[next] }
    this.recordReplay({ kind: 'advance', team })
    return true
  }
  train(type: UnitType, team: Team = 0, producerId?: number) {
    const reason=this.trainFailureReason(type,team,producerId)
    if(reason){this.alertOnce(`train:${reason}`,reason);return false}
    const b = this.buildings.find(v => v.team === team && v.type === UNIT[type].home && v.progress >= 1 && (producerId === undefined || v.id === producerId))
    if (!b || type==='b2'&&this.nuclearWarheads[team]<1 || !this.pay(team, UNIT[type].cost)) return false
    if(type==='b2')this.nuclearWarheads[team]--
    b.queue.push({ type, remaining: TRAIN_TIME[type], ...(type==='b2'?{nuclearBombLoaded:true}:{}) })
    this.recordReplay({ kind: 'train', unit: type, team, ...(producerId === undefined ? {} : { producerId }) })
    return true
  }
  cancelTraining(producerId:number,queueIndex:number,team:Team=0){
    if(this.winner!==null||this.draw){this.alertOnce('cancel-training-finished','戰局已結束，不能取消訓練。');return false}
    const building=this.buildings.find(item=>item.id===producerId&&item.team===team&&item.progress>=1)
    const queued=building?.queue[queueIndex]
    if(!building||!queued){this.alertOnce('cancel-training-invalid','找不到這個己方訓練項目。');return false}
    const ratio=clamp(queued.remaining/TRAIN_TIME[queued.type],0,1),cost=UNIT[queued.type].cost
    for(const resource of Object.keys(cost) as Resource[])this.wallets[team][resource]+=Math.floor(cost[resource]*ratio*.75)
    if(queued.type==='b2'&&queued.nuclearBombLoaded)this.nuclearWarheads[team]=Math.min(9,this.nuclearWarheads[team]+1)
    building.queue.splice(queueIndex,1)
    this.events.push({type:'warning',team,message:queued.type==='b2'?'已取消 B-2 訓練，未完成材料返還 75%，預留核彈已返還。':'已取消訓練，按剩餘進度返還未完成材料的 75%。'})
    this.recordReplay({kind:'cancel-training',producerId,queueIndex,team})
    return true
  }
  trainFailureReason(type: UnitType, team: Team = 0, producerId?: number) {
    if (this.winner !== null || this.draw) return '戰局已結束，不能再訓練部隊。'
    if (type === 'priest') return '神父由教會在有傷兵需要治療時派出，不需手動訓練。'
    if (type === 'carrier-plane') return '艦載機由航母攜帶，不需手動訓練。'
    if (this.era[team] < UNIT[type].era) return `需要進入${ERAS[UNIT[type].era]}才能訓練${UNIT_NAMES[type]}。`
    if (type === 'giant-mech' && !this.hasTech(team, 'giant-mech-engineering')) return '需要先完成「巨神兵工程」研究。'
    if (type === 'b2' && !this.hasTech(team, 'strategic-nuclear-weapons')) return '需要先完成「戰略核武」研究。'
    if (type === 'b2' && this.nuclearWarheads[team]<1) return '沒有可用核彈；請先在機場製造核彈。'
    if (!this.buildings.some(building => building.team === team && building.type === UNIT[type].home && building.progress >= 1 && (producerId === undefined || building.id === producerId))) return producerId === undefined ? `需要先建造${BUILDING_NAMES[UNIT[type].home]}。` : `所選建築不是可訓練${UNIT_NAMES[type]}的${BUILDING_NAMES[UNIT[type].home]}。`
    if (this.population(team) + this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.reduce((queued,item)=>queued+UNIT[item.type].pop,0),0) + UNIT[type].pop > this.populationCap(team)) return '人口上限不足，請先建造民居或等待部隊減少。'
    return this.resourceShortfall(team,UNIT[type].cost)
  }
  nuclearBombFailureReason(team:Team=0){
    if(this.winner!==null||this.draw)return '戰局已結束，不能製造核彈。'
    if(!this.hasTech(team,'strategic-nuclear-weapons'))return '需要先完成「戰略核武」研究。'
    if(this.nuclearBombQueue[team])return '核彈正在製造中，請等待完成。'
    if(this.nuclearWarheads[team]>=9)return '核彈庫存已滿（9 枚）。'
    const airfield=this.buildings.find(building=>building.team===team&&building.type==='airfield'&&building.hp>0)
    if(!airfield)return '需要先建造機場。'
    if(airfield.progress<1)return '機場尚未完工，暫時不能製造核彈。'
    return this.resourceShortfall(team,NUCLEAR_BOMB_COST)
  }
  manufactureNuclearBomb(team: Team = 0) {
    const reason=this.nuclearBombFailureReason(team)
    if(reason){this.alertOnce(`nuclear-bomb:${reason}`,reason);return false}
    if(!this.pay(team,NUCLEAR_BOMB_COST))return false
    this.nuclearBombQueue[team]={remaining:32,total:32}
    this.recordReplay({kind:'manufacture-nuclear-bomb',team})
    return true
  }
  cancelNuclearBomb(team:Team=0){
    if(this.winner!==null||this.draw){this.alertOnce('cancel-nuclear-bomb-finished','戰局已結束，不能取消核彈製造。');return false}
    const queue=this.nuclearBombQueue[team]
    if(!queue){this.alertOnce('cancel-nuclear-bomb-invalid','目前沒有進行中的核彈製造。');return false}
    const refund=this.refundNuclearBombMaterials(team,queue)
    this.nuclearBombQueue[team]=null
    this.events.push({type:'warning',team,message:`已取消核彈製造，未完成材料返還 ${refund} 單位。`})
    this.recordReplay({kind:'cancel-nuclear-bomb',team})
    return true
  }
  cancelB2Reload(unitId:number,team:Team=0){
    if(this.winner!==null||this.draw){this.alertOnce('cancel-b2-reload-finished','戰局已結束，不能取消 B-2 補彈。');return false}
    const unit=this.units.find(item=>item.id===unitId&&item.team===team&&item.type==='b2'&&item.nuclearReloadRemaining!==undefined)
    if(!unit){this.alertOnce('cancel-b2-reload-invalid','這架 B-2 目前沒有進行中的補彈。');return false}
    this.nuclearWarheads[team]=Math.min(9,this.nuclearWarheads[team]+1)
    delete unit.nuclearReloadRemaining;delete unit.nuclearReloadTotal
    this.events.push({type:'warning',team,message:'已取消 B-2 補彈，預留核彈已返還庫存。'})
    this.recordReplay({kind:'cancel-b2-reload',unitId,team})
    return true
  }
  private refundNuclearBombMaterials(team:Team,queue:{remaining:number;total:number}){
    const remainingRatio=clamp(queue.remaining/queue.total,0,1)
    let refund=0
    for(const resource of Object.keys(NUCLEAR_BOMB_COST) as Resource[]){
      const amount=Math.floor(NUCLEAR_BOMB_COST[resource]*remainingRatio*.75)
      this.wallets[team][resource]+=amount;refund+=amount
    }
    return refund
  }
  buildFailureReason(type: BuildingType, x: number, y: number, team: Team = 0, workerIds: number[] = [...this.selected]) {
    if (this.winner !== null || this.draw) return '戰局已結束，不能再建造。'
    if (type === 'hq') return '主城不能在遊戲中建造。'
    if (type === 'windfarm' && !this.hasTech(team, 'renewables')) return '需要先研發「再生能源」才能建造風力發電站。'
    if (type === 'nuclear-plant' && !this.hasTech(team, 'nuclear-engineering')) return '需要先研發「核工程」才能建造核電廠。'
    if (type === 'mech-yard' && !this.hasTech(team, 'giant-mech-engineering')) return '需要先完成「巨神兵工程」研究才能建造機甲工坊。'
    if(type!=='dock'&&this.falloutZones.some(zone=>D(zone,{x,y})<zone.radius+BUILDING[type].radius))return '此處位於永久核災焦土範圍，無法建造。'
    if (this.era[team] < BUILDING[type].era) return `需要進入${ERAS[BUILDING[type].era]}才能建造${BUILDING_NAMES[type]}。`
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 45 || x > WORLD.width-45 || y < 45 || y > WORLD.height-45) return '建造位置超出地圖範圍。'
    if (type === 'dock' ? coastDistance(this.mapId,x,y)>60 : !isLandAt(this.mapId,x,y)||coastDistance(this.mapId,x,y)<45) return type==='dock'?'港口必須建在海岸邊。':'建築必須建在離海岸至少 45 單位的陸地上。'
    if (this.buildings.some(building => {
      const fortification=type==='wall'||type==='gate'||building.type==='wall'||building.type==='gate'
      const minimum=fortification?BUILDING[type].radius+BUILDING[building.type].radius+8:building.type==='hq'?105:75
      return D(building,{x,y})<minimum
    })) return '這個位置被其他建築擋住，請換一個位置。'
    const fortification=type==='wall'||type==='gate'
    const workers=this.units.filter(unit=>{if(unit.team!==team||unit.type!=='worker'||unit.healer||!workerIds.includes(unit.id)||unit.embarkedOn!==null)return false;if(unit.buildingId===undefined)return true;if(!fortification)return false;const current=this.buildings.find(building=>building.id===unit.buildingId&&building.team===team);return current?.type==='wall'||current?.type==='gate'})
    const region=landRegionAt(this.mapId,x,y)
    const landedOutpost=type==='outpost'&&region>=0&&workers.some(worker=>landRegionAt(this.mapId,worker.x,worker.y)===region&&D(worker,{x,y})<=180)&&!this.buildings.some(building=>building.type==='hq'&&!this.isAlly(team,building.team)&&landRegionAt(this.mapId,building.x,building.y)===region)
    const connectedFortification=fortification&&this.buildings.some(building=>building.team===team&&building.hp>0&&(building.type==='wall'||building.type==='gate')&&D(building,{x,y})<=BUILDING[type].radius+BUILDING[building.type].radius+24)
    const owned=landedOutpost||connectedFortification||this.buildings.some(building=>building.team===team&&building.progress>=1&&D(building,{x,y})<(building.type==='outpost'?320:building.type==='hq'?420:240))
    if(!owned)return '位置超出我方領土範圍；請靠近主城或前哨。'
    if(!workers.length)return '請先選取可用拓荒者，或正在施工的相連牆段拓荒者。'
    const missing=(Object.keys(BUILDING[type].cost) as Resource[]).filter(resource=>this.wallets[team][resource]<BUILDING[type].cost[resource])
    if(missing.length)return `資源不足：${missing.map(resource=>`${RESOURCE_NAMES[resource]}需 ${BUILDING[type].cost[resource]}（目前 ${Math.floor(this.wallets[team][resource])}）`).join('、')}。`
    if(type==='mine'&&!this.nodes.some(node=>node.type==='metal'&&node.sourceBuildingId===undefined&&node.ruinId===undefined&&D(node,{x,y})<=180))return '礦坑必須蓋在金屬礦脈附近（180 單位內），完工後會慢慢補充金屬。'
    if(type==='quarry'&&!this.nodes.some(node=>node.type==='stone'&&node.sourceBuildingId===undefined&&node.ruinId===undefined&&D(node,{x,y})<=180))return '石礦必須蓋在石堆附近（180 單位內），完工後會慢慢補充石材。'
    return ''
  }
  // v1.765（A-13）：牆線段位是否已落在既有己方牆／門上。轉角／分叉的接點本就有一段牆，
  // 拉線經過該點不應視為重疊失敗——main.ts runBuildAt 遇此跳過續建（多人權威端逐段獨立處理亦同）。
  // 門檻與 buildFailureReason 的重疊判定一致（兩半徑＋8）；敵方牆段或非牆建築不算已銜接。
  fortificationJoined(type:BuildingType,x:number,y:number,team:Team){return this.buildings.some(building=>building.team===team&&(building.type==='wall'||building.type==='gate')&&D(building,{x,y})<BUILDING[type].radius+BUILDING[building.type].radius+8)}
  build(type: BuildingType, x: number, y: number, team: Team = 0, workerIds: number[] = [...this.selected]) {
    const reason=this.buildFailureReason(type,x,y,team,workerIds)
    if(reason){this.alertOnce(`build:${reason}`,reason);return false}
    if (!this.pay(team,BUILDING[type].cost)) return false
    const building=this.spawnBuilding(team,type,x,y)
    const workers=this.units.filter(unit=>unit.team===team&&unit.type==='worker'&&workerIds.includes(unit.id)&&!unit.buildingId&&unit.embarkedOn===null)
    for(const worker of workers){worker.buildingId=building.id;worker.target=null;worker.targetId=null;worker.harvestId=null;worker.boardTargetId=null;delete worker.patrol;delete worker.guardPoint}
    this.effects.push({ x,y,type:'build',time:1,maxTime:1,color:'#d9c693',size:45 })
    this.emit('build',x,y,team)
    this.recordReplay({ kind: 'build', building: type, x, y, team, ids: [...workerIds] })
    return true
  }
  cancelConstruction(buildingId:number,team:Team=0){
    const index=this.buildings.findIndex(building=>building.id===buildingId&&building.team===team&&building.progress<1&&building.type!=='hq')
    if(index<0){this.alertOnce('cancel-construction-invalid','只能取消尚未完工的己方建築。');return false}
    const building=this.buildings[index]
    const refund=(Object.keys(BUILDING[building.type].cost) as Resource[]).reduce((sum,resource)=>{
      const amount=Math.floor(BUILDING[building.type].cost[resource]*(1-building.progress)*.75)
      this.wallets[team][resource]+=amount
      return sum+amount
    },0)
    this.buildings.splice(index,1)
    for(const unit of this.units)if(unit.buildingId===buildingId)delete unit.buildingId
    this.selected.delete(buildingId)
    this.events.push({type:'warning',message:`已取消${BUILDING_NAMES[building.type]}施工，未施工材料返還 ${refund} 單位。`})
    this.recordReplay({kind:'cancel-construction',buildingId,team})
    return true
  }
  shelterWorkers(buildingId: number, unitIds: number[], team: Team = 0) {
    const shelter=this.buildings.find(building=>building.id===buildingId&&building.team===team&&building.type==='shelter'&&building.progress>=1)
    if(!shelter)return false
    const occupants=this.units.filter(unit=>unit.shelteredIn===shelter.id)
    const workers=this.units.filter(unit=>unitIds.includes(unit.id)&&unit.team===team&&unit.type==='worker'&&unit.embarkedOn===null&&!unit.buildingId&&!unit.shelteredIn)
    if(!workers.length||occupants.length+workers.length>8)return false
    for(const unit of workers){unit.shelteredIn=shelter.id;unit.x=shelter.x;unit.y=shelter.y;unit.target=null;unit.targetId=null;unit.harvestId=null;unit.carrying=0;unit.carryResource=null;this.selected.delete(unit.id)}
    this.recordReplay({kind:'shelter',buildingId,ids:workers.map(unit=>unit.id),team,enter:true});return true
  }
  evacuateShelter(buildingId:number,team:Team=0){
    const shelter=this.buildings.find(building=>building.id===buildingId&&building.team===team&&building.type==='shelter')
    if(!shelter)return false
    const occupants=this.units.filter(unit=>unit.shelteredIn===shelter.id);if(!occupants.length)return false
    for(const [index,unit] of occupants.entries()){delete unit.shelteredIn;const angle=index/occupants.length*Math.PI*2;unit.x=shelter.x+Math.cos(angle)*(BUILDING.shelter.radius+28);unit.y=shelter.y+Math.sin(angle)*(BUILDING.shelter.radius+28);this.selected.add(unit.id)}
    this.recordReplay({kind:'shelter',buildingId,ids:occupants.map(unit=>unit.id),team,enter:false});return true
  }
  select(x: number, y: number, add = false, team: Team = 0) {
    if (!add) this.selected.clear()
    const u=this.selectableUnitAt(x,y,team)
    if (u) { this.selected.add(u.id); return }
    const b = [...this.buildings].reverse().find(v => v.team === team && D(v,{x,y})<BUILDING[v.type].radius+9)
    if (b) this.selected.add(b.id)
  }
  selectableUnitAt(x:number,y:number,team:Team=0){
    // Share the authoritative hit region with mouse, touch, and double-tap
    // selection so tall units remain selectable across their full silhouette.
    const point={x,y}
    return this.units.map((unit,index)=>({unit,index,distance:D(unit,point)})).filter(hit=>hit.unit.team===team&&hit.unit.type!=='priest'&&!hit.unit.healer&&hit.unit.embarkedOn===null&&hit.unit.shelteredIn===undefined&&this.selectionHit(hit.unit,point)).sort((a,b)=>b.index-a.index||a.distance-b.distance)[0]?.unit
  }
  selectSameTypeVisible(x: number, y: number, team: Team, view: { left: number; top: number; right: number; bottom: number }) {
    const clicked=this.selectableUnitAt(x,y,team)
    if (!clicked) return 0
    const ids = this.units.filter(unit => unit.team === team && unit.type!=='priest' && !unit.healer && unit.type === clicked.type && unit.embarkedOn === null && unit.shelteredIn===undefined && this.selectionIntersectsRect(unit,{x:view.left,y:view.top},{x:view.right,y:view.bottom}) && this.isVisible(team, unit)).map(unit => unit.id)
    this.selected = new Set(ids)
    return ids.length
  }
  selectRect(a: Point,b: Point,add=false,team:Team=0) { if(!add)this.selected.clear(); for(const u of this.units) if(u.team===team&&u.type!=='priest'&&!u.healer&&u.embarkedOn===null&&u.shelteredIn===undefined&&this.selectionIntersectsRect(u,a,b))this.selected.add(u.id) }
  selectAll(team:Team=0) { this.selected=new Set(this.units.filter(u=>u.team===team&&u.embarkedOn===null&&u.shelteredIn===undefined&&u.type!=='worker').map(u=>u.id)) }
  unfinishedBuildingAt(x:number,y:number,team:Team=0){
    return this.buildings.filter(building=>building.team===team&&building.hp>0&&building.progress<1&&D(building,{x,y})<BUILDING[building.type].radius+12).sort((a,b)=>D(a,{x,y})-D(b,{x,y}))[0]
  }
  command(x: number,y: number,team:Team=0,unitIds:number[]=[...this.selected],mode:'move'|'attack-move'|'patrol'|'guard'|'rally'|'behavior-attack'|'behavior-defense'|'demolish'='move') {
    if(this.winner!==null||this.draw||!Number.isFinite(x)||!Number.isFinite(y))return false
    if(mode!=='behavior-attack'&&mode!=='behavior-defense'&&this.inFallout({x,y})){this.alertOnce('command-fallout','永久核災焦土是禁區，部隊無法進入。');return false}
    if(mode==='rally'){
      const producers=this.buildings.filter(building=>building.team===team&&building.progress>=1&&unitIds.includes(building.id))
      if(!producers.length)return false
      const point={x:clamp(x,0,WORLD.width),y:clamp(y,0,WORLD.height)}
      for(const building of producers)building.rallyPoint={...point}
      this.recordReplay({kind:'command',x:point.x,y:point.y,team,ids:producers.map(building=>building.id),mode:'rally'})
      return true
    }
    const validIds = unitIds.filter(id => this.units.some(unit => unit.id === id && unit.team === team && unit.type!=='priest'&&!unit.healer&&unit.embarkedOn === null && !unit.buildingId))
    if(!validIds.length){if(unitIds.some(id=>this.units.some(unit=>unit.id===id&&unit.team===team&&unit.buildingId!==undefined)))this.alertOnce('builder-working','拓荒者正在施工，建築完成後才能下達其他命令。');return false}
    // A fresh player order owns the route immediately, even when its target is
    // within the old route's 48-unit tolerance or a stall retry is pending.
    // Otherwise ships can keep following a stale A* corner after the player
    // has redirected them to a nearby safe point.
    for(const id of validIds){this.movementRoutes.delete(id);this.movementProgress.delete(id);this.movementRetryAt.delete(id);this.movementCoastEscape.delete(id);const unit=this.units.find(value=>value.id===id);if(unit&&AIR_SORTIE_SECONDS[unit.type])delete unit.airHoldPoint}
    if(mode==='demolish'){
      const nearestOwnedBuilding=this.buildings.filter(value=>value.team===team).map(value=>({building:value,distance:D(value,{x,y})})).filter(value=>value.distance<=buildingCommandPickRadius(value.building.type)||demolishPickHit(value.building,x,y)).sort((a,b)=>a.distance-b.distance||a.building.id-b.building.id)[0]?.building
      const building=nearestOwnedBuilding?.type==='hq'?undefined:nearestOwnedBuilding
      const attackers=this.units.filter(unit=>validIds.includes(unit.id)&&unit.type!=='transport')
      // v1.771（A-7）：核倒數中的 B-2 已鎖定核打擊，拆除令不可能生效；
      // 直接排除，不讓它掛上拆除旗標——倒數結束後旗標殘留（targetId
      // 已清空）會擋住無彈 B-2 的返場補彈判斷。其他部隊照常執行拆除。
      const countdownBombers=attackers.filter(unit=>unit.type==='b2'&&unit.nuclearCountdown!==undefined)
      if(countdownBombers.length)this.alertOnce('demolish-countdown','B-2 核打擊倒數中，無法改派拆除任務。')
      const effectiveAttackers=attackers.filter(unit=>!(unit.type==='b2'&&unit.nuclearCountdown!==undefined))
      if(!building||!effectiveAttackers.length){if(countdownBombers.length&&building)this.alertOnce('demolish-countdown','B-2 核打擊倒數中，無法改派拆除任務。');else if(nearestOwnedBuilding?.type==='hq')this.alertOnce('demolish-hq','拆除模式只能指定非主城的己方建築。');else this.alertOnce('demolish-invalid','拆除模式需選取拓荒者或作戰部隊，再指定一座非主城的己方建築。');this.recordReplay({kind:'command',x,y,team,ids:validIds.filter(id=>this.units.some(unit=>unit.id===id&&unit.type!=='transport')),mode});return false}
      if(!this.units.some(unit=>unit.demolishTarget&&(unit.targetId===building.id||unit.airReturnTargetId===building.id))){building.demolishStartHp=building.hp;building.demolishWork=0}
      for(const unit of effectiveAttackers){unit.targetId=building.id;unit.target=null;unit.harvestId=null;unit.demolishTarget=true;unit.attackMove=false;if(unit.airReturning){unit.airReturnTarget=null;unit.airReturnTargetId=building.id;unit.targetId=null}this.clearStandingOrder(unit)}
      this.recordReplay({kind:'command',x,y,team,ids:effectiveAttackers.map(unit=>unit.id),mode})
      return true
    }
    if(mode==='behavior-attack'||mode==='behavior-defense'){
      for(const unit of this.units.filter(value=>validIds.includes(value.id)&&value.team===team&&value.type!=='worker'&&value.type!=='transport')){
        unit.behavior=mode==='behavior-defense'?'defense':'attack';unit.targetId=null;unit.target=null;unit.attackMove=false;delete unit.demolishTarget;if(unit.airReturning){unit.airReturnTarget=null;unit.airReturnTargetId=null}delete unit.patrol
        if(unit.behavior==='defense')unit.guardPoint={x:unit.x,y:unit.y};else delete unit.guardPoint
      }
      this.recordReplay({kind:'command',x,y,team,ids:validIds,mode})
      return true
    }
    const selectedShips=this.units.filter(unit=>validIds.includes(unit.id)&&unit.type==='transport')
    if(selectedShips.length&&isLandAt(this.mapId,x,y)){
      for(const ship of selectedShips){ship.behavior='attack';ship.attackMove=false;delete ship.patrol;delete ship.guardPoint;const cargo=this.units.filter(unit=>unit.embarkedOn===ship.id);if(cargo.length&&D(ship,{x,y})<=220)this.unloadTransport(ship.id,x,y,team);else ship.target=seaMovementPoint(this.mapId,{x,y},navalApproachMargin(ship.type))}
      this.recordReplay({kind:'command',x,y,team,ids:validIds});return true
    }
    const friendlyTransport=this.units.find(unit=>unit.team===team&&unit.type==='transport'&&unit.embarkedOn===null&&D(unit,{x,y})<38)
    const target=this.units.find(u=>u.embarkedOn===null&&!this.isAlly(u.team,team)&&D(u,{x,y})<28)??this.buildings.find(b=>!this.isAlly(b.team,team)&&D(b,{x,y})<BUILDING[b.type].radius+12)
    const repairYard=mode==='move'?this.buildings.filter(building=>building.team===team&&building.type==='mech-yard'&&building.hp>0&&building.progress>=1&&(D(building,{x,y})<=buildingCommandPickRadius(building.type)||repairPickHit(building,x,y))).sort((a,b)=>D(a,{x,y})-D(b,{x,y})||a.id-b.id)[0]:undefined
    const airAttackWarning=this.commandAirAttackWarning(x,y,team,validIds)
    const unfinished=mode==='move'&&!friendlyTransport?this.unfinishedBuildingAt(x,y,team):undefined
    const node=this.nodes.find(n=>(n.amount>0||this.isNaturalRegrowthNode(n))&&!this.inFallout(n)&&D(n,{x,y})<(n.type==='stone'?58:42))
    if(!unfinished&&node?.type==='fuel'&&this.era[team]<2){for(const id of validIds){const worker=this.units.find(unit=>unit.id===id&&unit.type==='worker');if(worker)worker.harvestId=null}this.events.push({type:'warning',message:'能源採集需要先進入現代時代；目前不能採油。'});return false}
    const columns=Math.ceil(Math.sqrt(validIds.length)),rows=Math.ceil(validIds.length/columns)
    let formationIndex=0
    for(const u of this.units){ if(!validIds.includes(u.id)||u.team!==team)continue
      if(unfinished&&u.type==='worker'&&!u.shelteredIn&&u.hp>0){
        u.buildingId=unfinished.id;u.target=null;u.targetId=null;u.harvestId=null;u.boardTargetId=null;u.attackMove=false
        delete u.patrol;delete u.guardPoint
        continue
      }
      if(repairYard&&u.type==='giant-mech'&&u.hp<u.maxHp){u.repairBuildingId=repairYard.id;u.target=null;u.targetId=null;u.harvestId=null;u.attackMove=false;this.clearStandingOrder(u);continue}
      if(friendlyTransport&&u.type!=='transport'&&UNIT[u.type].domain==='land'){
        u.behavior='attack';u.attackMove=false;delete u.patrol;delete u.guardPoint;u.boardTargetId=friendlyTransport.id;u.targetId=null;u.harvestId=null;u.target=null;continue
      }
      delete u.repairBuildingId
      delete u.demolishTarget
      // v1.788（20 項）：玩家直接對返艦中的艦載機下令時，取消返艦，
      // 改以出擊狀態執行新命令；續航照常走，到時仍會返艦。
      if(u.type==='carrier-plane'&&u.carrierState==='returning'){u.carrierState='sortie';delete u.airHoldPoint}
      u.boardTargetId=null
      if(u.type!=='worker'&&u.type!=='transport')u.behavior=mode==='patrol'?'patrol':mode==='guard'?'defense':'attack'
      const attackTarget=target&&('queue'in target||this.canAttackUnit(u.type,target.type))?target:undefined
      u.targetId=attackTarget?.id??null
      u.harvestId=!target&&node&&u.type==='worker'?node.id:null
      u.attackMove=mode==='attack-move'&&u.type!=='worker'&&u.type!=='transport'
      const column=formationIndex%columns,row=Math.floor(formationIndex/columns);formationIndex++
      const formationPoint={x:x+(column-(columns-1)/2)*36,y:y+(row-(rows-1)/2)*36}
      const destination=attackTarget?{x:attackTarget.x,y:attackTarget.y}:formationPoint
      const landGoal=(point:Point)=>u.type==='giant-mech'&&(isLandAt(this.mapId,point.x,point.y)||coastDistance(this.mapId,point.x,point.y)<=GIANT_MECH_WADING_DEPTH)?point:groundPoint(this.mapId,point,40)
      const goal=UNIT[u.type].domain==='sea'?seaMovementPoint(this.mapId,destination,navalApproachMargin(u.type)):UNIT[u.type].domain==='land'?landGoal(destination):destination
      if(mode==='patrol'&&u.type!=='worker'&&u.type!=='transport')u.patrol={origin:{x:u.x,y:u.y},destination:goal,towardDestination:true};else delete u.patrol
      if(mode==='guard'&&u.type!=='worker'&&u.type!=='transport')u.guardPoint={...goal};else if(mode!=='guard')delete u.guardPoint
      u.target=u.patrol?{...goal}:u.guardPoint?{...goal}:u.attackMove?{...goal}:!target&&!u.harvestId?UNIT[u.type].domain==='sea'?seaMovementPoint(this.mapId,formationPoint,navalApproachMargin(u.type)):UNIT[u.type].domain==='land'?landGoal(formationPoint):formationPoint:null
      if(u.airReturning){u.airReturnTarget=u.target?{...u.target}:null;u.airReturnTargetId=u.targetId;u.targetId=null}
    }
    if(airAttackWarning)this.events.push({type:'warning',team,message:airAttackWarning})
    if (validIds.length) this.recordReplay({ kind: 'command', x, y, team, ids: validIds, ...(mode!=='move'?{mode}: {}) })
    return true
  }
  unloadTransport(transportId:number,x:number,y:number,team:Team){
    const ship=this.units.find(unit=>unit.id===transportId&&unit.type==='transport'&&unit.team===team&&unit.embarkedOn===null)
    const passengers=this.units.filter(unit=>unit.embarkedOn===transportId&&unit.team===team)
    if(!ship||!passengers.length||!Number.isFinite(x)||!Number.isFinite(y)||D(ship,{x,y})>220||!isLandAt(this.mapId,x,y)||coastDistance(this.mapId,x,y)<35)return false
    if(this.inFallout({x,y})){this.alertOnce('unload-fallout','永久核災焦土不可進入，無法在此登陸。');return false}
    const offsets:Point[]=[{x:-24,y:0},{x:24,y:0},{x:0,y:25},{x:0,y:-25}]
    const landings:Point[]=[]
    for(let index=0;index<passengers.length;index++){
      const offset=offsets[index%offsets.length],base={x:clamp(x+offset.x,25,WORLD.width-25),y:clamp(y+offset.y,25,WORLD.height-25)},fallback=coastalPoint(this.mapId,base,'land',40),candidates=[base,fallback]
      for(let ring=1;ring<=5;ring++)for(let spoke=0;spoke<8;spoke++){const angle=spoke*Math.PI/4,distance=ring*12;candidates.push({x:clamp(base.x+Math.cos(angle)*distance,25,WORLD.width-25),y:clamp(base.y+Math.sin(angle)*distance,25,WORLD.height-25)})}
      const landing=candidates.find(point=>isLandAt(this.mapId,point.x,point.y)&&coastDistance(this.mapId,point.x,point.y)>=35&&!this.inFallout(point)&&landings.every(other=>D(other,point)>=18))
      if(!landing){this.alertOnce('unload-fallout','永久核災焦土不可進入，無法在此登陸。');return false}
      landings.push(landing)
    }
    passengers.forEach((unit,index)=>{const landing=landings[index];unit.x=landing.x;unit.y=landing.y;unit.embarkedOn=null;unit.boardTargetId=null;unit.target=null;unit.targetId=null;unit.harvestId=null})
    ship.target=null
    return true
  }
  // A fixed-wing orbit is only flyable when its radius is at least the
  // aircraft's minimum turn radius: following a tighter moving orbit point
  // needs a turn rate above the steering limit, so the aircraft chases it
  // forever in a wide, erratic swing instead of settling on the orbit.
  // The regular bomber (turn radius 210) could never track the designed
  // 126-unit hold orbit or its ~136-unit attack orbit, so from the moment
  // it was produced it circled endlessly and only rarely reached a firing
  // position. v1.795（A-4）：量測確認偵察機（180）、截擊機（180）、
  // B-2（200）同病——待命 20–40 秒半徑標準差仍 54–64、擺動 88–281，
  // 核倒數撤離盤旋標準差約 100、拆除目標消失後待命標準差約 125；
  // 下限改為全部固定翼都取轉彎半徑 ×1.15（偵察機／截擊機 207、
  // B-2 230），艦載機與轟炸機沿用舊值。B-2 撤離盤旋亦同。
  private airOrbitRadius(u:UnitState,baseRadius:number){
    return Math.max(baseRadius,(UNIT_TURN_RADIUS[u.type]??230)*1.15)
  }
  // A fixed-wing aircraft joins its orbit by aiming at a point a fixed lead
  // ahead of its own angle around the orbit centre, instead of chasing a
  // point whose phase is set by the global clock. The clock-phased point
  // could sit anywhere relative to a freshly produced aircraft, so it spent
  // ~30s swinging through the hold point before settling on a stable circle;
  // the relative phase puts it on a stable circle (radius = design radius
  // * cos(lead), ~226 for the bomber) within a few seconds. v1.795
  // （A-4）：偵察機／截擊機／B-2 的時鐘相位盤旋點同樣與剛生產或剛失去
  // 目標的飛機位置無關，待命與守點盤旋 20–40 秒仍大幅擺動；全部固定翼
  // 改以自身相對盤旋中心角度＋固定前置角決定盤旋點，艦載機與轟炸機
  // 沿用舊做法，B-2 撤離盤旋亦同。
  private airOrbitAngle(u:UnitState,centre:Point,direction:number,baseAngle:number){
    const lead=.35
    const angle=Math.hypot(u.x-centre.x,u.y-centre.y)>1?Math.atan2(u.y-centre.y,u.x-centre.x):(u.heading??0)
    return angle+direction*lead
  }
  // v1.797（A-6）：倒數期間的撤離軌道角。B-2 若在軌道圓內（例如機場在
  // 倒數中段被毀、待命中心設在當下位置，B-2 正好在圓心），相對相位
  // 軌道點會讓它從圓心向外螺旋、繞出約 400 半徑的大弧切進爆心（實
  // 測 P1：圓心距爆心 587、軌道本身近側 357 安全，但 B-2 螺旋到 194
  // 而被自己的核爆炸死；P3 D=350：倒數開始距圓心 218，螺旋到距爆
  // 心 165 而炸死）。圓內時改用遠離爆心側的軌道角（圓心→遠離爆心
  // 方向），先飛到遠側再接正常盤旋；只在倒數最後 5 秒（nuclearCountdown
  // ≤ 5）生效——前段倒數與停戰凍結（倒數凍在 8 秒以上）完全不受影
  // 響，正常盤旋相位不被打亂（整圓觸發若全程生效，會在 30 秒停戰盤
  // 旋中反覆打斷軌道、打亂進場相位，S6 迴歸引爆時 175 而炸死）；最
  // 後 5 秒若還在圓內，才是真正需要緊急遠離的時刻。只在倒數期間
  // （nuclearAim 存在）生效。逐 tick 由現有位置確定性算出，不新增
  // 狀態欄位，快照／重播不用改。
  private nuclearEgressOrbitAngle(u:UnitState,centre:Point,orbitRadius:number,direction:number,baseAngle:number){
    const angle=this.airOrbitAngle(u,centre,direction,baseAngle)
    const aim=u.nuclearAim
    if(!aim)return angle
    if(u.nuclearCountdown===undefined||u.nuclearCountdown>5)return angle
    if(Math.hypot(u.x-centre.x,u.y-centre.y)>=orbitRadius)return angle
    const d=D(centre,aim)
    if(d<1)return angle
    const farAngle=Math.atan2(centre.y-aim.y,centre.x-aim.x)
    const uAngle=Math.hypot(u.x-centre.x,u.y-centre.y)>1?Math.atan2(u.y-centre.y,u.x-centre.x):(u.heading??0)
    // 已在遠側（圓心角與遠離爆心方向差 <0.6）時交回正常盤旋、繼續飛
    // 行：遠側點是固定點，B-2 到了會卡在 move() 到達容差內不動（實測
    // 無機場 r=150：最後 2.7 秒零位移），交回相對相位後軌道點隨位置
    // 移動，B-2 繼續繞圈不停駐。
    if(Math.abs(Math.atan2(Math.sin(farAngle-uAngle),Math.cos(farAngle-uAngle)))<.6)return angle
    return farAngle
  }
  // v1.794（A-3）：重型固定翼返航進場。轟炸機／B-2 轉彎半徑 200–210，
  // 從近處以未對準的航向直飛固定整補點時，move() 會追著該點落入半徑
  // 約一圈轉彎半徑的穩定繞圈：實測 8 個進場角度裡，轟炸機 4 個、B-2
  // 3 個角度永遠進不了整補，最接近機場中心 129–147（整補半徑 90），
  // 返航任務就此凍結。改飛標準進場：跑道軸線是機場中心到整補點的
  // 方向；未對準或還沒越過進場點時，先飛到整補點外 500 處的進場點
  // （夠遠，轉一圈也能對準），再沿軸線直飛整補點。已對準、已越過
  // 進場點、或離整補點 700 以上時直接飛整補點，遠處進場行為不變。
  // 只看當下幾何，不新增狀態欄位，所以快照／重播不用改。
  private airServiceApproachPoint(u:UnitState,airfield:BuildingState,servicePoint:Point):Point{
    const dx=servicePoint.x-airfield.x,dy=servicePoint.y-airfield.y,len=Math.hypot(dx,dy)||1,ax=dx/len,ay=dy/len
    const along=(u.x-servicePoint.x)*ax+(u.y-servicePoint.y)*ay
    const bearing=Math.atan2(servicePoint.y-u.y,servicePoint.x-u.x),heading=u.heading??bearing
    const aligned=Math.abs(Math.atan2(Math.sin(bearing-heading),Math.cos(bearing-heading)))<.8
    if(along>400||(along>0&&aligned)||D(u,servicePoint)>700)return servicePoint
    const fix={x:servicePoint.x+ax*500,y:servicePoint.y+ay*500}
    // 進場點必須可達：出界、在永久核災焦土內、或去路穿過焦土時
    // move() 會在地圖邊界／焦土邊緣把飛機永遠卡住（實測：B-2 核爆後
    // 返航，進場點落在爆心 23 處，飛機卡在焦土邊緣 152 處不動，
    // 連整補都進不了；見 tests/v2.test.mjs:802 戰略核武測試），
    // 改回直飛整補點（舊行為）。去路以 100 單位取樣並留 100 餘裕，
    // 因飛機轉彎時的實際路徑會偏離直線約一個轉彎半徑。
    const nearFallout=(p:Point,margin:number)=>this.falloutZones.some(zone=>D(zone,p)<zone.radius+margin)
    // v1.795（A-4）：倒數期間焦土尚未生成，但落點已定（nuclearAim）；
    // 東側進場點若在落點附近，引爆後會落在焦土裡。把待爆落點視為
    // 虛擬焦土（半徑 NUCLEAR_FALLOUT_RADIUS），否則 B-2 末段會朝爆
    // 心方向的東側點飛、引爆時停在爆心旁，返航還要從焦土邊緣轉向
    // （實測：引爆時距機場 407、距爆心 246，返航在焦土邊緣卡死）。
    const pendingBlast=u.nuclearBombLoaded&&u.nuclearAim?{x:u.nuclearAim.x,y:u.nuclearAim.y,radius:NUCLEAR_FALLOUT_RADIUS}:null
    const nearFalloutOrBlast=(p:Point,margin:number)=>(pendingBlast?D(pendingBlast,p)<pendingBlast.radius+margin:false)||nearFallout(p,margin)
    const fixUsable=(p:Point):boolean=>{
      if(p.x<20||p.x>WORLD.width-20||p.y<20||p.y>WORLD.height-20||nearFalloutOrBlast(p,100))return false
      const dist=D(u,p),steps=Math.max(1,Math.ceil(dist/100))
      for(let i=1;i<steps;i++){if(nearFalloutOrBlast({x:u.x+(p.x-u.x)*i/steps,y:u.y+(p.y-u.y)*i/steps},100))return false}
      return true
    }
    if(fixUsable(fix))return fix
    // v1.795（A-4）：東側進場點不可用（焦土／出界）時，改用西側
    // 進場點（整補點反向 250）分段進場：先飛到西側點，再沿跑道
    // 軸線直飛整補點。否則近處未對準的直飛會以轉彎半徑繞著整補
    // 點打轉（實測距機場 123–277、35 秒進不了整補）。西側點只在
    // 未對準時回傳（對準時直飛即可），且到點後（15 內）改回整補
    // 點——這兩個條件讓它在飛往西側點途中不跳變：飛往西側點時
    // 航向朝西、與整補點方位差約 π，始終未對準；到點後改直飛，
    // 沿軸線向東正是對準方向。上一版 `along<-400 即改直飛` 會在
    // 距西側點 100 處翻回直飛、再翻回西側點，兩次大迴圈多花 12 秒。
    // 距離取 250 而非東側的 500：西側點只是掉頭分段，不必留整段
    // 進場跑道；500 時 B-2 要多飛 250 才掉頭，掉頭半圓又衝過頭
    // 290，整補在引爆後 10 秒才開始、裝回核彈要 35.1 秒（超標
    // 0.1 秒）；250 時倒數內即可完成掉頭並對準東飛。
    const westFix={x:servicePoint.x-ax*250,y:servicePoint.y-ay*250}
    if(!aligned&&D(u,westFix)>15&&fixUsable(westFix))return westFix
    return servicePoint
  }
  // v1.788（20 項）：航母七機編隊管理。只由 update() 每 tick 呼叫
  // 一次，全部用 tick／距離／id 等確定性輸入，不用隨機與時間，
  // 所以存檔、重播與多人快照與一般單位一致。
  private carrierWingTarget(carrier:UnitState){
    const range=this.attackRange(carrier)
    // 玩家（或 AI）給航母的指定目標優先：只要目標還活著就只打它，
    // 即使還在射程外也不改打別的，等航母靠近到射程內再出動。
    const ordered=this.units.find(v=>v.id===carrier.targetId&&v.embarkedOn===null&&!this.isAlly(v.team,carrier.team)&&this.canAttackUnit('carrier',v.type))??this.buildings.find(v=>v.id===carrier.targetId&&!this.isAlly(v.team,carrier.team))
    if(ordered)return D(ordered,carrier)<=range?ordered:undefined
    const candidates=[...this.units.filter(v=>v.embarkedOn===null&&!this.isAlly(v.team,carrier.team)&&this.canAttackUnit('carrier',v.type)&&this.isVisible(carrier.team,v)&&D(v,carrier)<=range),...this.buildings.filter(b=>!this.isAlly(b.team,carrier.team)&&this.isVisible(carrier.team,b)&&D(b,carrier)<=range)]
    // 依射程與目標類型：COUNTERS 越高越優先（艦艇／建築在前），
    // 同分以距離、id 決定，結果確定。
    return candidates.sort((a,b)=>D(carrier,a)/(COUNTERS.carrier[a.type]??1)-D(carrier,b)/(COUNTERS.carrier[b.type]??1)||a.id-b.id)[0]
  }
  private updateCarrierWings(dt:number){
    for(const carrier of this.units.filter(unit=>unit.type==='carrier'&&unit.hp>0).sort((a,b)=>a.id-b.id)){
      const airborne=this.units.filter(unit=>unit.type==='carrier-plane'&&unit.carrierId===carrier.id)
      // 舊存檔／手動建立的航母沒有編隊欄位：第一次見到就補滿七架
      // 待命；已有出動機或整補中的不補（戰損不立即重生，見下段）。
      if(carrier.carrierWingReady===undefined)carrier.carrierWingReady=Math.max(0,CARRIER_WING_SIZE-airborne.length-(carrier.carrierWingServicing?.length??0))
      if(carrier.carrierWingServicing===undefined)carrier.carrierWingServicing=[]
      if(carrier.carrierWingServicing.length){
        for(const entry of carrier.carrierWingServicing)entry.remaining=Math.max(0,entry.remaining-dt)
        const done=carrier.carrierWingServicing.filter(entry=>entry.remaining<=0)
        if(done.length){carrier.carrierWingReady=Math.min(CARRIER_WING_SIZE,carrier.carrierWingReady+done.length);carrier.carrierWingServicing=carrier.carrierWingServicing.filter(entry=>entry.remaining>0)}
      }
      const focus=this.carrierWingTarget(carrier)
      if(focus&&carrier.carrierWingReady>0){
        const usedSlots=new Set([...airborne.map(unit=>unit.carrierSlot),...carrier.carrierWingServicing.map(entry=>entry.slot)])
        let launched=0
        while(carrier.carrierWingReady>0){
          const slot=[0,1,2,3,4,5,6].find(value=>!usedSlots.has(value))
          if(slot===undefined)break
          usedSlots.add(slot)
          const angle=slot/CARRIER_WING_SIZE*Math.PI*2,plane=this.spawnUnit(carrier.team,'carrier-plane',carrier.x+Math.cos(angle)*48,carrier.y+Math.sin(angle)*48)
          plane.carrierId=carrier.id;plane.carrierSlot=slot;plane.carrierState='sortie';plane.airFlightRemaining=AIR_SORTIE_SECONDS['carrier-plane'];plane.targetId=focus.id;plane.target=null;plane.attackMove=false;delete plane.airHoldPoint
          carrier.carrierWingReady--;launched++
        }
        if(launched>0)this.events.push({type:'warning',team:carrier.team,message:`航空母艦出動 ${launched} 架艦載機。`})
      }
      // 集火：航母改打新目標時，出動中的艦載機一律跟著換目標。
      if(focus)for(const plane of this.units.filter(unit=>unit.type==='carrier-plane'&&unit.carrierId===carrier.id&&unit.carrierState==='sortie'&&unit.hp>0)){
        if(plane.targetId!==focus.id){plane.targetId=focus.id;plane.target=null;delete plane.airHoldPoint}
      }
    }
  }
  private movementSpeed(u:UnitState,speedMultiplier=1,timeOffset=0){
    const stat=UNIT[u.type],wading=u.type==='giant-mech'&&!isLandAt(this.mapId,u.x,u.y),shockFactor=this.nuclearShockFactor(u,timeOffset),urgentShockCompensation=speedMultiplier>1?speedMultiplier/shockFactor:speedMultiplier
    return stat.speed*MAP_SCALE*this.faction(u.team).mobility*(NAVAL_COMBAT_TYPES.includes(u.type)&&this.hasTech(u.team,'naval')?1.2:1)*(u.type==='cavalry'&&this.factions[u.team]==='guoyu'&&this.hasTech(u.team,'swiftcavalry')?1.25:1)*urgentShockCompensation*(wading?.48:1)*shockFactor
  }
  private move(u: UnitState,p:Point,dt:number,gap:number,speedMultiplier=1) {
    const outsideWorld=p.x<20||p.x>WORLD.width-20||p.y<20||p.y>WORLD.height-20
    if(outsideWorld){
      p={x:clamp(p.x,20,WORLD.width-20),y:clamp(p.y,20,WORLD.height-20)}
      if(D(u,p)<=gap)return false
    }
    const destinationDistance=D(u,p),stat=UNIT[u.type],speed=this.movementSpeed(u,speedMultiplier),turnRadius=UNIT_TURN_RADIUS[u.type]??(stat.domain==='sea'?190:230),arrivalGap=stat.domain==='sea'?gap+(gap<60?Math.min(34,Math.max(20,this.collisionRadius(u)*.9)):1):gap+1
    if(destinationDistance<=arrivalGap){this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id);return true}
    const start={x:u.x,y:u.y}
    const approachBuildingId=this.buildings.find(building=>building.type!=='wall'&&building.type!=='gate'&&D(building,p)<=gap+this.collisionRadius(u)+1)?.id
    const hasIslands=MAPS[this.mapId].islands.length>0
    const obstacleSearchReach=stat.domain==='sea'?(NAVAL_HULL_HALF_LENGTH[u.type]??28)+this.collisionRadius(u)+Math.max(...Object.values(BUILDING).map(building=>building.radius*1.9))+10:78
    const blockedByFallout=(point:Point)=>{
      const containing=this.falloutZones.filter(zone=>D(start,zone)<zone.radius)
      if(!containing.length)return this.inFallout(point)
      const startPenetration=containing.reduce((total,zone)=>total+zone.radius-D(start,zone),0)
      const nextPenetration=this.falloutZones.reduce((total,zone)=>total+Math.max(0,zone.radius-D(point,zone)),0)
      const entersNewFallout=this.falloutZones.some(zone=>!containing.includes(zone)&&D(point,zone)<zone.radius)
      // In overlapping blast zones, escaping one center can briefly move
      // closer to another. Require total fallout penetration to decrease so
      // surviving units can leave the combined crater without entering a
      // fresh zone or making net progress deeper into the hazard.
      return entersNewFallout||nextPenetration>=startPenetration-1e-4
    }
    const validTerrain=(point:Point,heading?:number)=>{
      if(point.x<20||point.x>WORLD.width-20||point.y<20||point.y>WORLD.height-20)return false
      if(blockedByFallout(point))return false
      if(stat.domain==='land'){
        if(u.type==='giant-mech')return isLandAt(this.mapId,point.x,point.y)||coastDistance(this.mapId,point.x,point.y)<=GIANT_MECH_WADING_DEPTH
        return hasIslands?isLandAt(this.mapId,point.x,point.y)&&coastDistance(this.mapId,point.x,point.y)>=37:point.y<=coastlineAt(this.mapId,point.x)-37
      }
      if(stat.domain==='sea'){
        const shoreNormal=coastNormalAt(this.mapId,point.x,point.y),localStep=D(start,point)<=Math.max(1,speed*dt*1.05),clearance=(localStep&&heading!==undefined?navalHullTurnClearance(u.type,this.collisionRadius(u),u.heading??heading,heading,shoreNormal):navalHullClearance(u.type,this.collisionRadius(u),heading,shoreNormal))+7
        if(isLandAt(this.mapId,point.x,point.y))return false
        const shoreGap=coastDistance(this.mapId,point.x,point.y)-clearance
        // v1.789（21 項）：岸距檢查留 5 單位寬容。clearance 已含 7 單位安全餘裕，
        // 寬容 5 後船體掃掠邊緣仍離岸至少 2 單位、船身中心仍在水中（isLandAt 另
        // 行檢查），不會觸岸或上岸。需要寬容是因為海岸細節波浪會讓掃掠淨距在
        // 一步之內擺動數十單位：嚴格的 >=0 會把明明可以通行的淺水切成一堵牆，
        // 船在岸距 110 的水域每步都差 2–4 單位而被判不合法，只能前進一格、倒退
        // 兩格地蠕行；A* 鄰格也因此全數被封，連航線都建不出來。
        if(shoreGap>=-5)return true
        // A ship can be left inside its own shore-clearance envelope after a
        // tight turn or a route correction. Requiring the next hull pose to be
        // fully clear makes every small steering step fail, so allow only
        // monotonic movement back toward open water until normal clearance is
        // restored. The center must remain in water throughout the recovery.
        if(isLandAt(this.mapId,start.x,start.y))return false
        const startHeading=u.heading??heading
        const startGap=coastDistance(this.mapId,start.x,start.y)-navalHullClearance(u.type,this.collisionRadius(u),startHeading,coastNormalAt(this.mapId,start.x,start.y))-7
        return startGap<0&&shoreGap>startGap+1e-4
      }
      return true
    }
    const blockingBuilding=(from:Point,point:Point,hullHeading?:number):BuildingState|null=>{
      // Air units keep a direct flight path over structures and ground formations.
      if(stat.domain==='air')return null
      const movementHeading=stat.domain==='sea'?(hullHeading??(D(from,point)>.001?Math.atan2(point.y-from.y,point.x-from.x):u.heading)):u.heading
      const midpoint={x:(from.x+point.x)/2,y:(from.y+point.y)/2}
      const minX=Math.floor((midpoint.x-obstacleSearchReach)/this.bucketSize),maxX=Math.floor((midpoint.x+obstacleSearchReach)/this.bucketSize)
      const minY=Math.floor((midpoint.y-obstacleSearchReach)/this.bucketSize),maxY=Math.floor((midpoint.y+obstacleSearchReach)/this.bucketSize)
      for(let x=minX;x<=maxX;x++)for(let y=minY;y<=maxY;y++)for(const building of this.buildingBuckets.get(`${x},${y}`)??[]){
        if(u.type==='giant-mech'&&(building.type==='wall'||building.type==='gate'))continue
        if(building.type==='gate'&&this.isAlly(u.team,building.team))continue
        const fromClearance=this.unitObstacleClearance(u,building,from,movementHeading),toClearance=this.unitObstacleClearance(u,building,point,movementHeading)
        const fromDistance=this.structureDistance(building,from),toDistance=this.structureDistance(building,point)
        if(building.id===u.targetId&&fromDistance<=fromClearance+gap&&toDistance<=toClearance+gap)continue
        // Resource delivery and construction pass an approach point plus a
        // stopping gap; they do not set targetId. Let units enter the final
        // clearance ring only for the structure that contains that requested
        // destination, while preserving collision checks for every other one.
        if(building.id===approachBuildingId&&toDistance<toClearance&&D(point,p)<D(from,p))continue
        if(fromDistance<fromClearance&&toDistance>fromDistance)continue
        if(toDistance<toClearance)return building
      }
      return null
    }
    const blockedByBuilding=(point:Point,from=start,hullHeading?:number)=>blockingBuilding(from,point,hullHeading)!==null
    const clearDirectSegment=(from:Point,to:Point)=>{
      const distance=D(from,to),samples=Math.max(1,Math.ceil(distance/(stat.domain==='sea'?12:24)))
      let previous=from
      for(let sample=1;sample<=samples;sample++){
        const ratio=sample/samples,point={x:from.x+(to.x-from.x)*ratio,y:from.y+(to.y-from.y)*ratio}
        if(!validTerrain(point,Math.atan2(to.y-from.y,to.x-from.x))||blockedByFallout(point)||blockedByBuilding(point,previous))return false
        previous=point
      }
      return true
    }
    const shipProbeDistance=turnRadius+this.collisionRadius(u)+24,shipProbeHeading=u.heading??Math.atan2(p.y-u.y,p.x-u.x)
    const shipProbe={x:start.x+Math.cos(shipProbeHeading)*shipProbeDistance,y:start.y+Math.sin(shipProbeHeading)*shipProbeDistance}
    const seaObstacleAhead=stat.domain==='sea'&&(!validTerrain(shipProbe,shipProbeHeading)||blockedByBuilding(shipProbe)||blockedByFallout(shipProbe))
    let route=this.movementRoutes.get(u.id)
    if(route&&D(route.goal,p)>48){this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id);route=undefined}
    // v1.816（A-25）：航線目標只取純座標。move() 的目的地常是單位／
    // 建築物件本身（帶 hp、targetId 等全部欄位），舊寫法 {...p} 會把
    // 整份單位快照拷進航線目標；目標只用 x／y 比對距離，其餘欄位
    // 從未被讀取，卻會隨單位移動而過時、撐大快照。以下各處同理。
    else if(route)route.goal={x:p.x,y:p.y}
    const routeCaptureRadius=stat.domain==='sea'?Math.max(24,Math.min(56,turnRadius*.16)):18
    if(route){
      while(route.index<route.waypoints.length&&D(u,route.waypoints[route.index])<routeCaptureRadius)route.index++
      if(route.index>=route.waypoints.length){this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id);route=undefined}
      else if(stat.domain==='sea'){
        // Ships need room to turn. Advance along a safe, clear lookahead segment
        // instead of orbiting a tight A* corner waypoint they can no longer hit.
        const lookaheadDistance=Math.max(routeCaptureRadius*2,Math.min(turnRadius*2.2,560))
        const heading=u.heading??Math.atan2(route.waypoints[route.index].y-u.y,route.waypoints[route.index].x-u.x)
        const headingX=Math.cos(heading),headingY=Math.sin(heading)
        let lookaheadIndex=route.index
        const lastCandidate=Math.min(route.waypoints.length-1,route.index+24)
        for(let candidate=lastCandidate;candidate>route.index;candidate--){
          const waypoint=route.waypoints[candidate],dx=waypoint.x-u.x,dy=waypoint.y-u.y
          if(Math.hypot(dx,dy)>lookaheadDistance||dx*headingX+dy*headingY<routeCaptureRadius)continue
          const bearing=Math.atan2(dy,dx),turnAngle=Math.abs(Math.atan2(Math.sin(bearing-heading),Math.cos(bearing-heading)))
          if(turnRadius*(1-Math.cos(turnAngle))>10)continue
          if(clearDirectSegment(start,waypoint)){lookaheadIndex=candidate;break}
        }
        route.index=lookaheadIndex
      }
    }
    if(route&&stat.domain==='sea'){
      let routeDistance=D(u,route.waypoints[route.index])
      for(let index=route.index;index<route.waypoints.length-1;index++)routeDistance+=D(route.waypoints[index],route.waypoints[index+1])
      const progress=this.movementProgress.get(u.id)
      const bypassObstacle=route.bypassObstacleId===undefined?undefined:this.buildings.find(building=>building.id===route!.bypassObstacleId)
      const bypassBearing=bypassObstacle?Math.atan2(u.y-bypassObstacle.y,u.x-bypassObstacle.x):undefined
      if(!progress||D(progress.goal,p)>48){
        this.movementProgress.set(u.id,{goal:{x:p.x,y:p.y},bestDistance:routeDistance,lastProgressTick:this.tick})
      }else if(bypassObstacle&&bypassBearing!==undefined&&route.bypassDirection!==undefined){
        if(progress.bypassObstacleId!==bypassObstacle.id||progress.bypassBearing===undefined){
          progress.bypassObstacleId=bypassObstacle.id;progress.bypassBearing=bypassBearing;progress.bypassArcProgress=0;progress.lastProgressTick=this.tick
        }else{
          const bearingDelta=Math.atan2(Math.sin(bypassBearing-progress.bypassBearing),Math.cos(bypassBearing-progress.bypassBearing))
          if(bearingDelta*route.bypassDirection>.002||routeDistance<progress.bestDistance-5){
            progress.bestDistance=Math.min(progress.bestDistance,routeDistance);progress.lastProgressTick=this.tick
          }
          progress.bypassArcProgress=(progress.bypassArcProgress??0)+Math.max(0,bearingDelta*route.bypassDirection)
          progress.bypassBearing=bypassBearing
        }
        if(this.tick-progress.lastProgressTick>=60||(progress.bypassArcProgress??0)>Math.PI*1.5){
          // Tangential ship motion can keep its distance from a waypoint flat
          // while turning around an obstruction. Count angular progress, but
          // cap the bypass arc so a hull cannot circle the same obstacle forever.
          this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.set(u.id,{goal:{x:p.x,y:p.y},tick:this.tick+10});route=undefined
        }
      }else if(routeDistance<progress.bestDistance-5){
        progress.bestDistance=routeDistance;progress.lastProgressTick=this.tick;delete progress.bypassObstacleId;delete progress.bypassBearing;delete progress.bypassArcProgress
      }else if(this.tick-progress.lastProgressTick>=60){
        // v1.789（21 項）：A nominal A* path can still fail to make headway when a hull cannot
        // reach its next corner under the turn-radius constraint. If the hull is
        // inside its own near-shore approach margin, rebuilding the same route
        // from the same pocket only replays the same trap: the probe fires
        // again, the first waypoint is a short hop, and the ship creeps back
        // to the same blocked step. Detour first to deep water for this hull,
        // where the ship actually has room to complete its turn; the original
        // goal resumes from there with a fresh route. A detour route that
        // stalls again falls back to the plain discard below instead of
        // detouring forever. The deep-water point is scanned along the ship's
        // current heading, not straight offshore: reaching a point due south
        // would itself require the turn the ship cannot make yet, while the
        // water ahead along the hull is reachable without turning at all.
        const insideApproachMargin=coastDistance(this.mapId,u.x,u.y)<navalApproachMargin(u.type)
        let deepWater:Point|null=null
        if(insideApproachMargin){
          const scanHeading=u.heading??0,margin=navalApproachMargin(u.type)
          for(let distance=24;distance<=600;distance+=24){
            const candidate={x:u.x+Math.cos(scanHeading)*distance,y:u.y+Math.sin(scanHeading)*distance}
            if(candidate.x<25||candidate.x>WORLD.width-25||candidate.y<25||candidate.y>WORLD.height-25)break
            if(coastDistance(this.mapId,candidate.x,candidate.y)>=margin){deepWater=candidate;break}
          }
          deepWater??=coastalPoint(this.mapId,u,'sea',margin)
        }
        if(deepWater&&D(u,deepWater)>routeCaptureRadius&&!route.openWaterDetour){
          route={goal:{x:p.x,y:p.y},waypoints:[deepWater],index:0,openWaterDetour:true};this.movementRoutes.set(u.id,route);this.movementProgress.set(u.id,{goal:{x:p.x,y:p.y},bestDistance:D(u,deepWater),lastProgressTick:this.tick});this.movementRetryAt.delete(u.id)
        }else{
          // Discard this local route promptly and let the normal blocker probe build a fresh
          // path from the ship's actual position instead of leaving it in an
          // orbit for several more seconds.
          this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.set(u.id,{goal:{x:p.x,y:p.y},tick:this.tick+10});route=undefined
        }
      }
    }else if(!route)this.movementProgress.delete(u.id)
    let movementTarget=route?.waypoints[route.index]??p
    let d=D(u,movementTarget), desiredAngle=Math.atan2(movementTarget.y-u.y,movementTarget.x-u.x), angle=desiredAngle
    const steered=stat.domain==='sea'||stat.domain==='air'
    const previousHeading=u.heading??desiredAngle,navigationDistance=destinationDistance,navigationGap=route?routeCaptureRadius:arrivalGap,approachSpan=Math.max(72,turnRadius*1.25),approachFactor=stat.domain==='sea'?clamp((navigationDistance-navigationGap)/approachSpan,.28,1):1,stepSpeed=speed*approachFactor,
    // v1.789（21 項）：接近路點的減速只縮短每步前進距離，不應同時壓低轉舵率——
    // 減速中的船轉得更慢，靠近 A* 路點時幾乎轉不動，只能以 28% 速度蠕行還追不上
    // 路點。轉舵預算改以未減速的船速計算（與 v1.688 倒退脫困同理），減速時實際
    // 轉彎半徑反而縮小，慢船轉得更緊；接近最終目標的減速與到達判定仍照常。
    // 靠近中途路點不再減速：減速依據改為到最終目標的距離，經過路點時保持全速。
    turnBudget=steered?Math.min(Math.PI,speed/turnRadius*dt):0
    // v1.789（21 項）：船體迴轉受岸距限制。船頭與岸線法線的夾角決定船體掃掠
    // 需要的岸距：沿岸平行時只需船寬，橫對岸線時需要整個半船長。淺水裡若照
    // 目標方向一直轉向，船尾會先掃到岸，之後前進步伐永遠不合法、只能原地
    // 來回。限制轉向：用與 validTerrain 局部步伐同一條公式（轉向掃掠淨距＋7）
    // 檢查轉向後的船頭，其需求不得超過現有岸距；往岸距需求較小的方向轉
    // （回正、沿岸）永遠允許，那是脫困方向。船沿岸開到水深處，限制自然放
    // 寬，再繼續轉向；在深水（岸距大於半船長＋船寬）時限制恆成立，不影響
    // 正常迴轉。只限轉舵角，不原地轉向、不放寬任何碰撞或岸距檢查。倒退脫困
    // 選船頭時也用同一條，否則船頭會經由 reverseHeading 繞過這道限制往南蠕動。
    const shoreBeam=this.collisionRadius(u),shoreNormal=coastNormalAt(this.mapId,start.x,start.y),shoreCoast=coastDistance(this.mapId,start.x,start.y),shoreClearanceAt=(heading:number)=>navalHullTurnClearance(u.type,shoreBeam,previousHeading,heading,shoreNormal)+7,shoreCurrentClearance=shoreClearanceAt(previousHeading),shoreTurnAllowed=(heading:number)=>stat.domain!=='sea'||shoreClearanceAt(heading)<=shoreCoast||shoreClearanceAt(heading)<=shoreCurrentClearance
    const steerToward=(targetAngle:number,chooseTurnSide=false)=>{
      const delta=Math.atan2(Math.sin(targetAngle-previousHeading),Math.cos(targetAngle-previousHeading))
      if(chooseTurnSide&&stat.domain==='sea'&&Math.abs(delta)>2.6){
        // v1.789（21 項）：近 180° 掉頭時，最短角度永遠是同一個方向（+π，畫面座標
        // 為向南），南側沒有迴轉空間（世界邊緣或岸線）時船會把船頭頂進死角再也
        // 轉不出來。兩側各試一步，只選船體實際能走的那側；兩側都可行時選迴轉
        // 後岸距較大的一側。只影響掉頭方向，不改轉舵率、不原地轉向。
        const stepLength=Math.max(.1,stepSpeed*dt)
        const sides=[turnBudget,-turnBudget].map(sign=>{
          const candidateAngle=previousHeading+sign,candidate={x:start.x+Math.cos(candidateAngle)*stepLength,y:start.y+Math.sin(candidateAngle)*stepLength}
          return{sign,valid:validTerrain(candidate,candidateAngle)&&!blockedByBuilding(candidate,start,candidateAngle),coast:coastDistance(this.mapId,candidate.x,candidate.y)}
        })
        const feasible=sides.filter(side=>side.valid)
        if(feasible.length===1){angle=previousHeading+feasible[0].sign;return}
        if(feasible.length===2){const better=feasible[0].coast>=feasible[1].coast?feasible[0]:feasible[1];angle=previousHeading+better.sign;return}
      }
      // v1.796（A-5）：倒數期間待爆落點已定，近 180° 掉頭時短邊一側
      // 可能是爆心方向。待爆落點在致死包絡內時，改走長邊（繞開爆
      // 心）掉頭：實測停戰後末段進場，短邊掉頭弧最南到爆心 67 處，
      // 引爆時 B-2 距爆心 245、致死半徑 260，當場炸死；而且撤離盤
      // 旋直飛整補點也是同一個 180° 掉頭，光擋進場翻轉不夠，掉頭側
      // 本身必須改。落點只在 B-2 倒數期間存在（nuclearAim），其他
      // 單位沒有待爆落點，不受影響。掉頭側由落點相對航向決定（落
      // 點在航向的正角側時往反方向轉），逐 tick 重算；轉過北側後
      // 短邊方向自然改為北側，方向一致、不會來回擺動。只改掉頭方
      // 向，不改轉舵率、不原地轉向。
      if(chooseTurnSide&&stat.domain==='air'&&Math.abs(delta)>2.6&&u.nuclearAim&&D(u,u.nuclearAim)<=NUCLEAR_LETHAL_RADIUS+(UNIT_TURN_RADIUS[u.type]??230)*2+40){
        const blastBearing=Math.atan2(u.nuclearAim.y-u.y,u.nuclearAim.x-u.x),blastSide=Math.atan2(Math.sin(blastBearing-previousHeading),Math.cos(blastBearing-previousHeading))
        angle=previousHeading+(blastSide>0?-turnBudget:turnBudget)
        return
      }
      angle=previousHeading+Math.max(-turnBudget,Math.min(turnBudget,delta))
      if(angle!==previousHeading&&!shoreTurnAllowed(angle)){
        let lo=0,hi=1
        for(let attempt=0;attempt<10;attempt++){const mid=(lo+hi)/2,candidate=previousHeading+(angle-previousHeading)*mid;if(shoreTurnAllowed(candidate))lo=mid;else hi=mid}
        angle=previousHeading+(angle-previousHeading)*lo
      }
    }
    const stepToward=(target:Point,targetGap:number,direction:number)=>{
      const maxStep=stepSpeed*dt,dx=target.x-u.x,dy=target.y-u.y,forward=dx*Math.cos(direction)+dy*Math.sin(direction),lateralSquared=Math.max(0,dx*dx+dy*dy-forward*forward)
      if(forward>0&&lateralSquared<targetGap*targetGap){
        const stopDistance=forward-Math.sqrt(targetGap*targetGap-lateralSquared)
        return Math.min(maxStep,Math.max(0,stopDistance))
      }
      return maxStep
    }
    let reversing=false,reverseHeading=previousHeading
    const reverseEscape=()=>{
      if(stat.domain!=='sea')return null
      // Waypoint approach braking must not also cripple a hull's emergency
      // reverse thrust; otherwise a carrier near a tight corner backs up only
      // a fraction of a pixel per tick and cannot clear its shore envelope.
      const distance=Math.max(.1,speed*dt*.45),headings=[angle,previousHeading+turnBudget,previousHeading-turnBudget,previousHeading+turnBudget*.5,previousHeading-turnBudget*.5]
      const startShoreGap=coastDistance(this.mapId,start.x,start.y)-navalHullClearance(u.type,this.collisionRadius(u),previousHeading,coastNormalAt(this.mapId,start.x,start.y))-7
      let best:Point|null=null,bestScore=Infinity
      for(const heading of headings){
        if(!shoreTurnAllowed(heading))continue
        const candidate={x:start.x-Math.cos(heading)*distance,y:start.y-Math.sin(heading)*distance}
        if(!validTerrain(candidate,heading)||blockedByBuilding(candidate,start,heading))continue
        const candidateShoreGap=coastDistance(this.mapId,candidate.x,candidate.y)-navalHullClearance(u.type,this.collisionRadius(u),heading,coastNormalAt(this.mapId,candidate.x,candidate.y))-7
        const shoreRelief=startShoreGap<0?Math.max(0,candidateShoreGap-startShoreGap)/distance:0
        const turnCost=Math.abs(Math.atan2(Math.sin(heading-angle),Math.cos(heading-angle))),score=turnCost+this.crowding(candidate,u)*.2-shoreRelief*.65
        if(score<bestScore){best=candidate;bestScore=score;reverseHeading=heading}
      }
      if(!best)return null
      reversing=true
      return best
    }
    if(steered){
      steerToward(desiredAngle,true)
    }
    let step=stepToward(movementTarget,movementTarget===p?gap:4,angle)
    let next={x:u.x+Math.cos(angle)*step,y:u.y+Math.sin(angle)*step}
    if(route&&stat.domain==='sea'&&(blockedByBuilding(next)||!validTerrain(next,angle))){
      // Keep the A* route while a ship clears a local obstruction. Turning
      // toward the route waypoint can point straight back into the obstacle,
      // leaving the hull unable to rotate or make progress.
      const buildingBlocked=blockedByBuilding(next)
      let escapeAngle=previousHeading
      if(buildingBlocked){
        const obstruction=blockingBuilding(start,next)
        if(obstruction){
          const dx=start.x-obstruction.x,dy=start.y-obstruction.y
          const awayAngle=Math.hypot(dx,dy)>.1?Math.atan2(dy,dx):previousHeading+Math.PI
          const clearance=this.unitObstacleClearance(u,obstruction,start,previousHeading)
          if(D(start,obstruction)>=clearance){
            const preferredSide=route.bypassObstacleId===obstruction.id?route.bypassDirection:undefined
            const tangent=([-1,1] as const)
              .map(side=>({side,angle:awayAngle+side*Math.PI/2,point:{x:start.x+Math.cos(awayAngle+side*Math.PI/2)*stepSpeed*dt,y:start.y+Math.sin(awayAngle+side*Math.PI/2)*stepSpeed*dt}}))
              .filter(candidate=>validTerrain(candidate.point,candidate.angle)&&!blockedByBuilding(candidate.point))
              .sort((a,b)=>Number(b.side===preferredSide)-Number(a.side===preferredSide)||Math.abs(Math.atan2(Math.sin(a.angle-previousHeading),Math.cos(a.angle-previousHeading)))-Math.abs(Math.atan2(Math.sin(b.angle-previousHeading),Math.cos(b.angle-previousHeading)))||D(a.point,p)-D(b.point,p))
            if(tangent[0]){escapeAngle=tangent[0].angle;route.bypassObstacleId=obstruction.id;route.bypassDirection=tangent[0].side}
            else{delete route.bypassObstacleId;delete route.bypassDirection;escapeAngle=awayAngle}
          }else{delete route.bypassObstacleId;delete route.bypassDirection;escapeAngle=awayAngle}
        }
      }else{
        delete route.bypassObstacleId;delete route.bypassDirection
        const safeWater=coastalPoint(this.mapId,start,'sea',navalApproachMargin(u.type))
        let dx=safeWater.x-start.x,dy=safeWater.y-start.y
        if(Math.hypot(dx,dy)<1){dx=start.x-next.x;dy=start.y-next.y}
        if(Math.hypot(dx,dy)>.1)escapeAngle=Math.atan2(dy,dx)
      }
      steerToward(escapeAngle)
      step=stepSpeed*dt
      next={x:u.x+Math.cos(angle)*step,y:u.y+Math.sin(angle)*step}
      if(!validTerrain(next,angle)||blockedByBuilding(next)){
        // v1.789（21 項）：轉向後的脫困步伐若仍撞上船體包絡，不能直接停住——
        // 停住時船頭凍結（v1.687：船頭只跟隨實際位移），下一 tick 會算出完全相同
        // 的失敗步伐，永遠原地循環；而且尾段的倒退備援只在 next 本身不合法時
        // 才跑，next 被重設回起點後它永遠不會觸發。先試倒退脫困：倒退 1 步會
        // 實際移動船身，船頭可隨倒退方向微調，下一 tick 才有新的轉向幾何；
        // 真的連倒退都不合法，才停在原地等航線重建／深水脫困接手。
        const reversed=reverseEscape()
        if(reversed){next=reversed}
        else{step=0;next={...start}}
      }
    }else if(route&&(blockedByBuilding(next)||blockedByFallout(next))){this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);route=undefined;movementTarget=p;d=D(u,p);desiredAngle=Math.atan2(p.y-u.y,p.x-u.x);if(steered)steerToward(desiredAngle,true);else angle=desiredAngle;step=stepToward(p,gap,angle);next={x:u.x+Math.cos(angle)*step,y:u.y+Math.sin(angle)*step}}
    else if(route&&stat.domain==='sea'&&route.bypassObstacleId!==undefined){
      // Keep the chosen side until the whole turning arc has cleared this
      // obstacle. A single safe step beside a building is not enough: dropping
      // the side there can send the next steering step back into the hull.
      const bypassObstacle=this.buildings.find(building=>building.id===route!.bypassObstacleId)
      const cleared=!bypassObstacle||D(start,bypassObstacle)>this.unitObstacleClearance(u,bypassObstacle,start,previousHeading)+turnRadius+routeCaptureRadius
      if(cleared){
        delete route.bypassObstacleId;delete route.bypassDirection
        const progress=this.movementProgress.get(u.id)
        if(progress){progress.lastProgressTick=this.tick;delete progress.bypassObstacleId;delete progress.bypassBearing;delete progress.bypassArcProgress}
      }
    }
    const retry=this.movementRetryAt.get(u.id),retryBlocked=retry&&D(retry.goal,p)<=48&&this.tick<retry.tick
    if(!route&&!retryBlocked&&(blockedByBuilding(next)||blockedByFallout(next)||((stat.domain==='sea'||u.type==='giant-mech')&&!validTerrain(next,angle))||seaObstacleAhead)){
      const grid=stat.domain==='sea'?24:36,columns=Math.ceil(WORLD.width/grid),rows=Math.ceil(WORLD.height/grid),total=columns*rows,centerColumn=(columns-1)/2
      const cellPoint=(id:number):Point=>({x:WORLD.width/2+((id%columns)-centerColumn)*grid,y:Math.floor(id/columns)*grid+grid/2})
      const cellAt=(point:Point)=>Math.max(0,Math.min(rows-1,Math.floor(point.y/grid)))*columns+Math.max(0,Math.min(columns-1,Math.round((point.x-WORLD.width/2)/grid+centerColumn)))
      const startCell=cellAt(start), costs=new Float64Array(total), previous=new Int32Array(total), closed=new Uint8Array(total)
      const bucketReach=Math.ceil(obstacleSearchReach/this.bucketSize)
      costs.fill(Infinity);previous.fill(-1);costs[startCell]=0
      const heapIds:number[]=[],heapScores:number[]=[],goalOnRight=p.x>=WORLD.width/2
      const tieRank=(id:number)=>{const column=id%columns,row=Math.floor(id/columns),canonicalColumn=goalOnRight?columns-1-column:column;return row*columns+canonicalColumn}
      const before=(scoreA:number,idA:number,scoreB:number,idB:number)=>scoreA<scoreB||scoreA===scoreB&&tieRank(idA)<tieRank(idB)
      const push=(id:number,rawScore:number)=>{const score=Math.round(rawScore*1e9)/1e9;let index=heapIds.length;heapIds.push(id);heapScores.push(score);while(index>0){const parent=(index-1)>>1;if(!before(score,id,heapScores[parent],heapIds[parent]))break;heapIds[index]=heapIds[parent];heapScores[index]=heapScores[parent];index=parent}heapIds[index]=id;heapScores[index]=score}
      const pop=()=>{const id=heapIds[0],lastId=heapIds.pop()!,lastScore=heapScores.pop()!;if(heapIds.length){let index=0;while(true){const left=index*2+1,right=left+1;if(left>=heapIds.length)break;const child=right<heapIds.length&&before(heapScores[right],heapIds[right],heapScores[left],heapIds[left])?right:left;if(!before(heapScores[child],heapIds[child],lastScore,lastId))break;heapIds[index]=heapIds[child];heapScores[index]=heapScores[child];index=child}heapIds[index]=lastId;heapScores[index]=lastScore}return id}
      const canOccupy=(id:number,fromId=startCell)=>{
        if(id===startCell)return true
        const point=cellPoint(id),from=fromId===startCell?start:cellPoint(fromId),heading=Math.atan2(point.y-from.y,point.x-from.x)
        if(!validTerrain(point,heading))return false
        if(stat.domain==='air')return true
        const bx=Math.floor(point.x/this.bucketSize),by=Math.floor(point.y/this.bucketSize)
        for(let x=bx-bucketReach;x<=bx+bucketReach;x++)for(let y=by-bucketReach;y<=by+bucketReach;y++)for(const building of this.buildingBuckets.get(`${x},${y}`)??[]){
          const clearance=this.unitObstacleClearance(u,building,point,heading)+10,pointDistance=this.structureDistance(building,point),startDistance=this.structureDistance(building,start)
          if((building.id===u.targetId||building.id===approachBuildingId)&&D(point,p)<=gap+grid*.65)continue
          if(pointDistance<clearance&&!(startDistance<clearance&&pointDistance>startDistance))return false
        }
        return true
      }
      const heuristic=(id:number)=>Math.max(0,D(cellPoint(id),p)-gap)/grid
      push(startCell,heuristic(startCell));let reached=-1,expansions=0
      while(heapIds.length&&expansions++<Math.min(total,stat.domain==='sea'?1800:1200)){
        const current=pop();if(closed[current])continue;closed[current]=1
        if(D(cellPoint(current),p)<=gap+grid*.65){reached=current;break}
        const currentPoint=cellPoint(current),cx=current%columns,cy=Math.floor(current/columns)
        const xDirection=p.x>=currentPoint.x?1:-1,xOffsets=xDirection===1?[1,0,-1]:[-1,0,1]
        for(let oy=-1;oy<=1;oy++)for(const ox of xOffsets){
          if(!ox&&!oy)continue
          const nx=cx+ox,ny=cy+oy;if(nx<0||nx>=columns||ny<0||ny>=rows)continue
          const id=ny*columns+nx;if(closed[id]||!canOccupy(id,current))continue
          // The first A* edge must pass the same swept-hull check as every
          // later edge. `validTerrain` and `blockingBuilding` already allow
          // monotonic escape when the ship starts inside a clearance envelope;
          // skipping this edge can seed a route straight through the shore or
          // a structure and leave local steering rejecting every next step.
          if(!clearDirectSegment(currentPoint,cellPoint(id)))continue
          if(ox&&oy&&(!canOccupy(current+ox,current)||!canOccupy(current+oy*columns,current)))continue
          const cost=costs[current]+(ox&&oy?Math.SQRT2:1)
          if(cost>=costs[id])continue
          costs[id]=cost;previous[id]=current;push(id,cost+heuristic(id))
        }
      }
      if(reached>=0&&reached!==startCell){
        const reversed:number[]=[];let current=reached
        while(current!==startCell&&previous[current]>=0){reversed.push(current);current=previous[current]}
        if(current===startCell){
          const rawWaypoints=reversed.reverse().map(cellPoint),waypoints:Point[]=[]
          let anchor=start,index=0
          while(index<rawWaypoints.length){
            const last=Math.min(rawWaypoints.length-1,index+24)
            let chosen=index
            for(let candidate=last;candidate>index;candidate--)if(clearDirectSegment(anchor,rawWaypoints[candidate])){chosen=candidate;break}
            waypoints.push(rawWaypoints[chosen]);anchor=rawWaypoints[chosen];index=chosen+1
          }
          // v1.789（21 項）：停滯追蹤的基準必須是整條航線的剩餘長度，不是只到第一個
          // 路點的距離。舊寫法把 bestDistance 設為 D(u, waypoints[0])（常只有幾十
          // 單位），之後每 tick 算出的整條航線長度永遠比它大，進展判定永遠不成立，
          // 於是每條海軍航線不論有沒有前進，60 tick 後一律被當成停滯丟棄重建——
          // 航母這種慢船根本走不完一條航線，永遠在重建同一條航線的循環裡。
          route={goal:{x:p.x,y:p.y},waypoints,index:0};this.movementRoutes.set(u.id,route);this.movementRetryAt.delete(u.id);this.movementProgress.set(u.id,{goal:{x:p.x,y:p.y},bestDistance:waypoints.reduce((total,point,waypointIndex)=>total+D(waypointIndex===0?u:waypoints[waypointIndex-1],point),0),lastProgressTick:this.tick})
          movementTarget=route.waypoints[0];d=D(u,movementTarget);desiredAngle=Math.atan2(movementTarget.y-u.y,movementTarget.x-u.x);if(steered)steerToward(desiredAngle,true);else angle=desiredAngle;step=stepToward(movementTarget,4,angle);next={x:u.x+Math.cos(angle)*step,y:u.y+Math.sin(angle)*step}
        }
      }
      if(!route)this.movementRetryAt.set(u.id,{goal:{x:p.x,y:p.y},tick:this.tick+20})
    }
    // v1.789（21 項）補完：沿岸脫困期間，船頭改朝脫困方向（與岸線平行、往深水走），
    // 不再每 tick 被拉回目標方位——否則原地迴轉爭取到的船頭會被下一 tick 的前進步伐
    // 重設回死鎖角度，船永遠在原地來回。脫困方向只在近岸區間內有效，駛出深水或
    // 逾時（900 tick）即恢復正常轉向。
    const coastEscape=this.movementCoastEscape.get(u.id)
    if(coastEscape&&stat.domain==='sea'){
      if(coastDistance(this.mapId,u.x,u.y)>=navalApproachMargin(u.type)||this.tick-coastEscape.tick>900)this.movementCoastEscape.delete(u.id)
      else if(steered){steerToward(coastEscape.heading);step=stepToward(movementTarget,movementTarget===p?gap:4,angle);next={x:u.x+Math.cos(angle)*step,y:u.y+Math.sin(angle)*step}}
    }
    if(!validTerrain(next,angle)){
      if(blockedByFallout(next)){
        next=start
        // v1.796（A-5）：焦土邊緣原地轉向。固定翼在焦土邊緣時，前進
        // 一步會進焦土而被擋下；船頭只在實際位移時更新，轉向進度每
        // tick 被丟棄，飛機永遠面朝焦土卡住（實測：B-2 核爆後返航，
        // 停在爆心 152 處、航向 -0.78，70 秒不動，整補／補彈全斷，
        // 倒數跨返航門檻的返航鏈就此斷掉）。零位移時以本 tick 的轉
        // 舵預算原地轉向目標方位，不移動、不瞬間轉向；轉到可飛的
        // 方向後下一步即恢復移動。只限空中單位——地面／海上另有
        // 各自的脫困路徑，不動。
        // 續：航向已對準目標方位、但第一步仍擦進焦土時（實測：B-2
        // 核爆後返航，A* 航線第一路點在焦土邊緣另一側，24 單位取樣
        // 的 clearDirectSegment 漏掉射線 3.5–14.7 單位處的 0.15 深
        // 入，航線每 tick 重建、航向已收斂、原地轉向不再進展，飛機
        // 永遠卡在爆心 150 處），光轉向目標方位不夠——必須往脫困
        // 側繼續轉。從目標方位往兩側掃描（各 12 格轉舵預算內），找
        // 最近的下一步不進焦土的航向：已在該航向一格內就直接飛過
        // 去；還遠時從目前航向往該方向轉一格——必須從目前航向起
        // 算，否則每 tick 的目標轉向會把進展拉回原地（實測：兩側取
        // 離焦土較遠者會選回原航向，航向凍在 2.560）。掃描是從同
        // 一位置確定性算出，逐 tick 重算即可累積，不必另存狀態。
        if(steered&&stat.domain==='air'&&u.heading!==undefined){
          u.heading=angle
          const stepPoint=(heading:number)=>({x:start.x+Math.cos(heading)*step,y:start.y+Math.sin(heading)*step})
          let escapeHeading:number|undefined
          for(let offset=1;offset<=12;offset++){
            const plus=angle+offset*turnBudget,minus=angle-offset*turnBudget
            if(validTerrain(stepPoint(plus),plus)){escapeHeading=plus;break}
            if(validTerrain(stepPoint(minus),minus)){escapeHeading=minus;break}
          }
          if(escapeHeading!==undefined){
            const deltaToEscape=Math.atan2(Math.sin(escapeHeading-previousHeading),Math.cos(escapeHeading-previousHeading))
            if(Math.abs(deltaToEscape)<=turnBudget+1e-9){u.heading=escapeHeading;next=stepPoint(escapeHeading)}
            else u.heading=previousHeading+Math.sign(deltaToEscape)*turnBudget
          }
        }
      }
      else if(stat.domain==='sea'){
        let best:Point|null=null,bestScore=Infinity
        const candidates=[angle,...Array.from({length:10},(_,index)=>previousHeading+(index%2===0?1:-1)*turnBudget*(Math.floor(index/2)+1)/5)]
        for(const candidateAngle of candidates){
          const candidate={x:start.x+Math.cos(candidateAngle)*step,y:start.y+Math.sin(candidateAngle)*step}
          if(!validTerrain(candidate,candidateAngle))continue
          const angleCost=Math.abs(Math.atan2(Math.sin(candidateAngle-angle),Math.cos(candidateAngle-angle)))
          const score=angleCost+this.crowding(candidate,u)*.2
          if(score<bestScore){best=candidate;bestScore=score}
        }
        if(best)next=best
        else next=reverseEscape()??start
      }else if(MAPS[this.mapId].islands.length){
        if(stat.domain==='land'){
          let low=0,high=1;for(let i=0;i<12;i++){const mid=(low+high)/2,candidate={x:start.x+(next.x-start.x)*mid,y:start.y+(next.y-start.y)*mid};if(validTerrain(candidate))low=mid;else high=mid}next={x:start.x+(next.x-start.x)*low,y:start.y+(next.y-start.y)*low}
        }
      }else if(stat.domain==='land')next.y=Math.min(next.y,coastlineAt(this.mapId,next.x)-37)
    }
    if(steered&&blockedByBuilding(next,start,reversing?reverseHeading:angle)){
      if(reversing){next=reverseEscape()??start}
      else{
      let best:Point|null=null,bestScore=Infinity
      const candidates=[angle,...Array.from({length:10},(_,index)=>previousHeading+(index%2===0?1:-1)*turnBudget*(Math.floor(index/2)+1)/5)]
      for(const candidateAngle of candidates){
        const candidate={x:u.x+Math.cos(candidateAngle)*step,y:u.y+Math.sin(candidateAngle)*step}
        if(!validTerrain(candidate,candidateAngle)||blockedByBuilding(candidate,start,candidateAngle))continue
        const angleCost=Math.abs(Math.atan2(Math.sin(candidateAngle-angle),Math.cos(candidateAngle-angle)))
        const score=angleCost+this.crowding(candidate,u)*1.3
        if(score<bestScore){best=candidate;bestScore=score}
      }
      if(best)next=best
      else next=reverseEscape()??start
      }
    }else if(!steered&&(blockedByBuilding(next)||this.crowding(next,u)>0.2)){
      let best:Point|null=null,bestScore=Infinity
      const side=u.id%2?1:-1
      for(let ring=1;ring<=5;ring++)for(const sign of [side,-side]){
        const candidateAngle=angle+sign*ring*.34,candidate={x:u.x+Math.cos(candidateAngle)*step,y:u.y+Math.sin(candidateAngle)*step}
        if(!validTerrain(candidate)||blockedByBuilding(candidate))continue
        const score=ring*.22+this.crowding(candidate,u)*1.3
        if(score<bestScore){best=candidate;bestScore=score}
      }
      if(best)next=best
      else if(blockedByBuilding(next))next=start
    }
    if(u.type==='giant-mech'&&Math.hypot(next.x-u.x,next.y-u.y)>.05)u.heading=Math.atan2(next.y-u.y,next.x-u.x)
    u.x=next.x;u.y=next.y
    if(u.type==='cavalry'&&this.tick%20===u.id%20)this.events.push({type:'hoof',x:u.x,y:u.y,team:u.team,unitType:'cavalry'})
    u.x=clamp(u.x,20,WORLD.width-20);u.y=clamp(u.y,20,WORLD.height-20)
    if(steered&&Math.hypot(u.x-start.x,u.y-start.y)>.05)u.heading=reversing?reverseHeading:Math.atan2(u.y-start.y,u.x-start.x)
    // v1.789（21 項）補完：船艦完全卡住（本 tick 零位移、未抵達）且身處近岸區間時，
    // 船頭斜角會讓任何前進／倒退步伐的掃掠淨距都比現況差，轉舵掃掠又擋住改向，
    // 形成死鎖（船面對著目標卻動不了，且船頭只在移動時更新；注意：死鎖時按當前
    // 位置算出的岸距包絡可能仍為正——擋住步伐的是下一點法線轉動後的掃掠淨距，
    // 所以觸發條件是「零位移＋近岸」，不是「已在包絡內」）。此時以半速轉舵率原
    // 地把船頭轉向與岸線平行的方向（掃掠淨距最小），不移動、不瞬間轉向；只往
    // 掃掠淨距不增加的方向轉。轉向目標取前方 48 單位岸距較大的那側（往深水走），
    // 並記下脫困方向供之後每 tick 轉向，直到駛出深水或逾時。
    if(next.x===start.x&&next.y===start.y&&D(u,p)>arrivalGap+.05&&stat.domain==='sea'&&u.heading!==undefined&&!blockedByBuilding(start)){
      const pivotHeading=u.heading,pivotNormal=coastNormalAt(this.mapId,start.x,start.y),pivotBeam=this.collisionRadius(u),pivotCoast=coastDistance(this.mapId,start.x,start.y)
      if(pivotCoast<navalApproachMargin(u.type)){
        const normalHeading=Math.atan2(pivotNormal.y,pivotNormal.x),currentClearance=navalHullClearance(u.type,pivotBeam,pivotHeading,pivotNormal)
        const parallelHeadings=[normalHeading+Math.PI/2,normalHeading-Math.PI/2].sort((a,b)=>coastDistance(this.mapId,start.x+Math.cos(b)*48,start.y+Math.sin(b)*48)-coastDistance(this.mapId,start.x+Math.cos(a)*48,start.y+Math.sin(a)*48))
        for(const parallel of parallelHeadings){
          const delta=Math.atan2(Math.sin(parallel-pivotHeading),Math.cos(parallel-pivotHeading))
          if(Math.abs(delta)<1e-3){this.movementCoastEscape.set(u.id,{heading:parallel,tick:this.tick});break}
          const newHeading=pivotHeading+Math.sign(delta)*Math.min(Math.abs(delta),turnBudget*.5)
          if(navalHullTurnClearance(u.type,pivotBeam,pivotHeading,newHeading,pivotNormal)<=currentClearance+1e-6){u.heading=newHeading;this.movementCoastEscape.set(u.id,{heading:parallel,tick:this.tick});break}
        }
      }
    }
    return D(u,p)<=arrivalGap+.05
  }
  private landSite(point:Point,clearance:number):Point {
    if(!MAPS[this.mapId].islands.length)return{x:clamp(point.x,45,WORLD.width-45),y:clamp(point.y,45,coastlineAt(this.mapId,point.x)-clearance)}
    if(isLandAt(this.mapId,point.x,point.y)&&coastDistance(this.mapId,point.x,point.y)>=clearance)return point
    return coastalPoint(this.mapId,point,'land',clearance)
  }
  private constructionWorkPoint(building:{id?:number;team?:Team;type:BuildingType;x:number;y:number},index:number,count:number):Point|null {
    const hq=building.team===undefined?undefined:this.buildings.find(item=>item.team===building.team&&item.type==='hq')
    const baseAngle=hq?Math.atan2(hq.y-building.y,hq.x-building.x):0
    const direction=hq&&building.x>hq.x?-1:1
    const slotAngle=baseAngle+direction*index/Math.max(1,count)*Math.PI*2
    if(building.type==='dock'){
      for(let attempt=0;attempt<16;attempt++){
        const angle=slotAngle+direction*attempt*Math.PI/8
        const point=coastalPoint(this.mapId,{x:building.x+Math.cos(angle)*12,y:building.y+Math.sin(angle)*12},'land',37)
        if(isLandAt(this.mapId,point.x,point.y)&&coastDistance(this.mapId,point.x,point.y)>=37&&!this.inFallout(point)&&D(point,building)<=BUILDING.dock.radius+55)return point
      }
      return null
    }
    const region=landRegionAt(this.mapId,building.x,building.y),offset=BUILDING[building.type].radius+24
    const legacyPoint={x:building.x+Math.cos(slotAngle)*offset,y:building.y+Math.sin(slotAngle)*offset}
    if(isLandAt(this.mapId,legacyPoint.x,legacyPoint.y)&&coastDistance(this.mapId,legacyPoint.x,legacyPoint.y)>=37&&!this.inFallout(legacyPoint))return legacyPoint
    for(let attempt=0;attempt<16;attempt++){
      const angle=slotAngle+direction*attempt*Math.PI/8,point={x:building.x+Math.cos(angle)*offset,y:building.y+Math.sin(angle)*offset}
      if(!isLandAt(this.mapId,point.x,point.y)||coastDistance(this.mapId,point.x,point.y)<37||this.inFallout(point))continue
      if(MAPS[this.mapId].islands.length&&landRegionAt(this.mapId,point.x,point.y)!==region)continue
      if(this.buildings.some(other=>other.id!==building.id&&D(point,other)<BUILDING[other.type].radius+25))continue
      return point
    }
    return null
  }
  private canAttackUnit(attacker:UnitType|'tower',target:UnitType){
    if(UNIT[target].domain!=='air'||attacker==='tower'||UNIT[attacker].domain!=='land')return true
    return LAND_ANTI_AIR_TYPES.has(attacker)
  }
  private attackRange(unit:UnitState){
    const stat=UNIT[unit.type],shiyouRange=this.factions[unit.team]==='shiyou'&&this.hasTech(unit.team,'tidewing')&&(stat.domain==='air'||NAVAL_COMBAT_TYPES.includes(unit.type))?1.15:1
    return stat.range*shiyouRange
  }
  // 防禦守點的有效接戰包絡：地面／海上單位只能打到守點武器射程內的目標；
  // 空中單位在守點上空盤旋，包絡再加盤旋半徑。超出包絡的目標不應獨佔
  // 守軍的接戰狀態，否則守軍會盯著打不到的敵人、忽略射程內的敵人。
  private defenseEnvelope(unit:UnitState){
    const range=this.attackRange(unit)
    return range+(UNIT[unit.type].domain==='air'?this.airOrbitRadius(unit,Math.max(92,Math.min(170,range*.54))):0)
  }
  // 守點／巡邏線被清除時，行為也要同步回到攻擊，否則單位會頂著防禦／巡邏
  // 行為卻沒有守點／路線，變成無限追擊（v1.793，A-2）。
  private clearStandingOrder(unit:UnitState){delete unit.patrol;delete unit.guardPoint;if(unit.behavior==='defense'||unit.behavior==='patrol')unit.behavior='attack'}
  canAttackAir(type:UnitType){return this.canAttackUnit(type,'aircraft')}
  commandAirAttackWarning(x:number,y:number,team:Team,unitIds:number[]){
    const target=this.units.find(unit=>unit.embarkedOn===null&&!this.isAlly(unit.team,team)&&D(unit,{x,y})<28)
    if(!target||!this.isVisible(team,target)||UNIT[target.type].domain!=='air')return undefined
    const rejected=this.units.filter(unit=>unitIds.includes(unit.id)&&unit.team===team&&unit.type!=='priest'&&!unit.healer&&unit.embarkedOn===null&&!unit.buildingId&&!this.canAttackUnit(unit.type,target.type)).length
    return rejected?`${rejected} 個不能對空的單位已略過；地面請改用防空砲車，或派艦艇、空軍迎擊；防禦塔會自動攻擊進入射程的敵機。`:undefined
  }
  private damage(target: UnitState|BuildingState, amount:number, type:UnitType|'tower', team:Team, demolish=false) {
    // v1.787（26 項）：停戰期間一切傷害與拆除都不生效。這是唯一攔截點：
    // 單位／塔／投射物／轟炸機投彈／拆除都經此處，核爆另走 explodeNuclear 的攔截。
    if(this.isCeasefireActive())return
    if(!('queue'in target)&&!this.canAttackUnit(type,target.type))return
    if(!('queue' in target)&&target.shelteredIn!==undefined&&type!=='tower'&&UNIT[type].domain==='air')return
    let bonus=COUNTERS[type][target.type]??1
    if(type!=='tower'&&this.factions[team]==='shiyou'&&(UNIT[type].domain==='air'||NAVAL_COMBAT_TYPES.includes(type)))bonus*=this.faction(team).naval
    const techBonus = type !== 'tower' && UNIT[type].domain === 'air' && this.hasTech(team, 'aviation') ? 1.18 : type !== 'tower' && UNIT[type].domain === 'land' && this.hasTech(team, 'weapons') ? 1.15 : 1
    const buildingDefense = 'queue' in target && this.hasTech(target.team, 'fortress') ? .85 : 1
    const infantryDefense = !('queue' in target) && target.type === 'infantry' && this.factions[target.team] === 'jianguo' && this.hasTech(target.team, 'ironwall') ? .8 : 1
    const dealt=Math.max(1,Math.round(amount*bonus*techBonus*buildingDefense*infantryDefense))
    const previousHp=target.hp
    if(demolish&&'queue'in target){const demolitionStart=target.demolishStartHp??previousHp;target.demolishStartHp=demolitionStart;target.demolishWork=Math.min(demolitionStart,(target.demolishWork??0)+Math.min(previousHp,dealt))}
    target.hp-=dealt
    if(previousHp>0&&target.hp<=0&&demolish&&'queue'in target)this.events.push({type:'warning',team:target.team,message:`${BUILDING_NAMES[target.type]}已拆除完成。`})
    if(previousHp>0&&target.hp<=0&&'type'in target&&target.type==='b2'&&target.nuclearBombLoaded){target.nuclearBombLoaded=false;this.explodeNuclear(target.x,target.y,target.team)}
    // A completed nuclear plant detonates whenever its final HP reaches zero,
    // regardless of whether a worker demolition order or military damage did it.
    if(previousHp>0&&target.hp<=0&&'queue'in target&&target.type==='nuclear-plant'&&target.progress>=1)this.explodeNuclear(target.x,target.y,target.team)
    if(previousHp>0&&target.hp<=0&&this.hasTech(target.team,'recycling')&&!('queue'in target)){
      const materials=UNIT[target.type].cost
      const recovered=(Object.keys(materials) as Resource[]).filter(resource=>resource!=='food').reduce((sum,resource)=>{const amount=Math.floor(materials[resource]*.2);this.wallets[target.team][resource]+=amount;return sum+amount},0)
      if(recovered>0)this.events.push({type:'recycle',x:target.x,y:target.y,team:target.team,message:`戰場回收：${recovered} 單位材料已返還`})
    }
    const heavyImpact=type==='cannon'||type==='giant-mech'||(type!=='tower'&&NAVAL_COMBAT_TYPES.includes(type)),targetDomain='queue'in target?'land':UNIT[target.type].domain
    const impactSize=type==='giant-mech'?74:type==='carrier'?66:type==='cannon'||type==='armoredship'?46:type==='destroyer'||type==='warship'?36:type==='gunboat'?30:type==='fastboat'?27:19,impactDuration=type==='giant-mech'?.52:heavyImpact?.46:.32
    this.effects.push({x:target.x,y:target.y,type:heavyImpact?'blast':'hit',time:impactDuration,maxTime:impactDuration,color:team===0?'#ffd88b':'#ff9983',size:impactSize})
    if(type==='giant-mech')this.effects.push({x:target.x,y:target.y+8,type:'dust',time:.78,maxTime:.78,color:'#766b59',size:88})
    if(heavyImpact&&targetDomain==='sea')this.effects.push({x:target.x,y:target.y,type:'splash',time:.66,maxTime:.66,color:team===0?'#a8e7df':'#f2a08c',size:impactSize*1.35})
    else if(heavyImpact&&targetDomain==='land'&&type!=='giant-mech')this.effects.push({x:target.x,y:target.y+5,type:'dust',time:.56,maxTime:.56,color:'#817563',size:impactSize*1.35})
    this.effects.push({x:target.x,y:target.y,type:'damage',time:.85,maxTime:.85,color:'#fff0c6',size:17,label:`-${dealt}`})
    if(!('queue' in target)&&target.hp<=0)this.effects.push({x:target.x,y:target.y,type:'blast',time:.48,maxTime:.48,color:'#c8c0a6',size:28})
    this.events.push({type:heavyImpact?'blast':'hit',x:target.x,y:target.y,team,unitType:type,targetDomain})
  }
  private nuclearWarningTeam(bomber:UnitState):Team|undefined{
    if(bomber.nuclearTargetTeam!==undefined)return bomber.nuclearTargetTeam
    const aim=bomber.nuclearAim??bomber,hasLockedAim=bomber.nuclearAim!==undefined
    return this.buildings.filter(building=>building.type==='hq'&&building.hp>0&&(hasLockedAim||!this.isAlly(bomber.team,building.team))).sort((a,b)=>D(a,aim)-D(b,aim)||a.team-b.team||a.id-b.id)[0]?.team
  }
  private aiRespondToNuclearWarning(team:Team){
    const defenderTeams=this.aiTeams.filter(defenderTeam=>this.isAlly(team,defenderTeam)).sort((a,b)=>a-b)
    if(!defenderTeams.length)return
    const defenders=this.units.filter(unit=>defenderTeams.includes(unit.team)&&unit.hp>0&&(unit.type==='interceptor'||unit.type==='aa-vehicle')).sort((a,b)=>a.id-b.id)
    const activeBombers=this.units.filter(unit=>{
      if(this.isAlly(team,unit.team)||unit.type!=='b2'||unit.hp<=0||!unit.nuclearBombLoaded||unit.nuclearCountdown===undefined)return false
      const targetTeam=this.nuclearWarningTeam(unit)
      return targetTeam!==undefined&&this.isAlly(team,targetTeam)
    }).sort((a,b)=>(a.nuclearCountdown??0)-(b.nuclearCountdown??0)||a.id-b.id)
    if(!activeBombers.length)return
    const activeIds=new Set(activeBombers.map(unit=>unit.id))
    const interceptorDefenders=defenders.filter(unit=>unit.type==='interceptor')
    const interceptorAssignments=new Map<number,number>(activeBombers.map(unit=>[unit.id,0] as const))
    const previouslyCommittedGroups=new Set(activeBombers.filter(unit=>unit.nuclearDefenseGroupCommitted).map(unit=>unit.id))
    const reachabilityCache=new Map<string,boolean>()
    const canCloseWithinWarning=(defender:UnitState,target:UnitState,speedMultiplier=1)=>{
      const cacheKey=`${defender.id}:${target.id}:${speedMultiplier}`,cached=reachabilityCache.get(cacheKey)
      if(cached!==undefined)return cached
      const cache=(reachable:boolean)=>{reachabilityCache.set(cacheKey,reachable);return reachable}
      const warningTime=Math.max(0,target.nuclearCountdown??10),attackDistance=this.attackRange(defender)+60
      if(D(defender,target)<=attackDistance)return cache(true)
      const stepSeconds=.05
      if(warningTime<=0||this.movementSpeed(defender,speedMultiplier)<=0)return cache(false)
      const steered=UNIT[defender.type].domain==='sea'||UNIT[defender.type].domain==='air',turnRadius=UNIT_TURN_RADIUS[defender.type]??(UNIT[defender.type].domain==='sea'?190:230)
      const targetDestination=target.target, targetTurnRadius=UNIT_TURN_RADIUS.b2??200
      let x=defender.x,y=defender.y,targetX=target.x,targetY=target.y,heading=defender.heading??Math.atan2(targetY-y,targetX-x),targetHeading=target.heading??0,elapsed=0
      const simulatedDefender={...defender},simulatedTarget={...target}
      while(elapsed<warningTime){
        const dt=Math.min(stepSeconds,warningTime-elapsed),futureTick=elapsed+dt
        simulatedDefender.x=x;simulatedDefender.y=y;simulatedTarget.x=targetX;simulatedTarget.y=targetY
        const defenderSpeed=this.movementSpeed(simulatedDefender,speedMultiplier,futureTick),targetSpeed=this.movementSpeed(simulatedTarget,1,futureTick),bearing=Math.atan2(targetY-y,targetX-x)
        if(steered){const delta=Math.atan2(Math.sin(bearing-heading),Math.cos(bearing-heading)),turnBudget=Math.min(Math.PI,defenderSpeed/turnRadius*dt);heading+=Math.max(-turnBudget,Math.min(turnBudget,delta))}
        else heading=bearing
        x+=Math.cos(heading)*defenderSpeed*dt;y+=Math.sin(heading)*defenderSpeed*dt
        if(targetDestination&&D({x:targetX,y:targetY},targetDestination)>6){const targetBearing=Math.atan2(targetDestination.y-targetY,targetDestination.x-targetX),targetDelta=Math.atan2(Math.sin(targetBearing-targetHeading),Math.cos(targetBearing-targetHeading)),targetTurnBudget=Math.min(Math.PI,targetSpeed/targetTurnRadius*dt);targetHeading+=Math.max(-targetTurnBudget,Math.min(targetTurnBudget,targetDelta));targetX+=Math.cos(targetHeading)*targetSpeed*dt;targetY+=Math.sin(targetHeading)*targetSpeed*dt}
        elapsed+=dt
        if(Math.hypot(targetX-x,targetY-y)<=attackDistance)return cache(true)
      }
      return cache(false)
    }
    const canInterceptorReach=(defender:UnitState,target:UnitState)=>canCloseWithinWarning(defender,target,NUCLEAR_INTERCEPT_SPEED_MULTIPLIER)
    const orderedInterceptors=[...interceptorDefenders].sort((a,b)=>{
      const nearest=(defender:UnitState)=>activeBombers.filter(target=>!target.nuclearDefenseGroupCommitted).reduce((distance,target)=>Math.min(distance,D(defender,target.nuclearAim??target)),Infinity)
      return nearest(a)-nearest(b)||a.id-b.id
    })
    for(const defender of orderedInterceptors){
      const assigned=activeBombers.find(unit=>unit.id===defender.targetId)
      // An assigned interceptor keeps its live warning target. Reachability is
      // required for new assignments, not for preserving an established order.
      if(assigned)interceptorAssignments.set(assigned.id,(interceptorAssignments.get(assigned.id)??0)+1)
      else defender.targetId=null
    }
    // An established six-interceptor group keeps its target while any member
    // remains assigned. Reserves form groups for new warnings instead of
    // stripping a later defense line to refill a depleted earlier group.
    const interceptorCapacity=6
    // This flag records that a defense group was formed. Keep it for the life
    // of the warning so a temporary reachability gap cannot dissolve the group.
    for(const bomber of activeBombers)if((interceptorAssignments.get(bomber.id)??0)>0)bomber.nuclearDefenseGroupCommitted=true
    for(const defender of orderedInterceptors){
      if(activeIds.has(defender.targetId??-1))continue
      const target=activeBombers.filter(unit=>canInterceptorReach(defender,unit)&&(interceptorAssignments.get(unit.id)??0)<interceptorCapacity&&!previouslyCommittedGroups.has(unit.id)).sort((a,b)=>D(defender,a.nuclearAim??a)-D(defender,b.nuclearAim??b)||(interceptorAssignments.get(a.id)??0)-(interceptorAssignments.get(b.id)??0)||(a.nuclearCountdown??0)-(b.nuclearCountdown??0)||a.id-b.id)[0]
      if(!target)continue
      defender.targetId=target.id;defender.target=null;defender.attackMove=false;target.nuclearDefenseGroupCommitted=true;interceptorAssignments.set(target.id,(interceptorAssignments.get(target.id)??0)+1)
    }
    // Keep unassigned reserves for later warnings. Refilling an older group
    // during its live countdown can leave the next incoming bomber uncovered.
    while(true){
      const overloaded=activeBombers.filter(unit=>(interceptorAssignments.get(unit.id)??0)>interceptorCapacity).sort((a,b)=>(interceptorAssignments.get(b.id)??0)-(interceptorAssignments.get(a.id)??0)||(a.nuclearCountdown??0)-(b.nuclearCountdown??0)||a.id-b.id)[0]
      const underloaded=activeBombers.filter(unit=>(interceptorAssignments.get(unit.id)??0)<interceptorCapacity).sort((a,b)=>(interceptorAssignments.get(a.id)??0)-(interceptorAssignments.get(b.id)??0)||(a.nuclearCountdown??0)-(b.nuclearCountdown??0)||a.id-b.id)[0]
      if(!overloaded||!underloaded)break
      const defender=interceptorDefenders.filter(unit=>unit.targetId===overloaded.id&&canInterceptorReach(unit,underloaded)).sort((a,b)=>(D(a,underloaded)-D(a,overloaded))-(D(b,underloaded)-D(b,overloaded))||a.id-b.id)[0]
      if(!defender)break
      defender.targetId=underloaded.id;defender.target=null;defender.attackMove=false
      interceptorAssignments.set(overloaded.id,(interceptorAssignments.get(overloaded.id)??0)-1);interceptorAssignments.set(underloaded.id,(interceptorAssignments.get(underloaded.id)??0)+1)
    }
    const aaDefenders=defenders.filter(unit=>unit.type==='aa-vehicle')
    const aaAssignments=new Map<number,number>(activeBombers.map(unit=>[unit.id,0] as const))
    const canAaReach=(defender:UnitState,target:UnitState)=>{
      const distance=D(defender,target),defenderRegion=landRegionAt(this.mapId,defender.x,defender.y),targetRegion=landRegionAt(this.mapId,target.x,target.y)
      return canCloseWithinWarning(defender,target)&&(distance<=UNIT['aa-vehicle'].range+60||defenderRegion>=0&&defenderRegion===targetRegion)
    }
    for(const defender of aaDefenders){
      const assigned=activeBombers.find(unit=>unit.id===defender.targetId)
      if(assigned)aaAssignments.set(assigned.id,(aaAssignments.get(assigned.id)??0)+1)
      else defender.targetId=null
    }
    for(const defender of aaDefenders){
      if(activeIds.has(defender.targetId??-1))continue
      const target=activeBombers.filter(value=>canAaReach(defender,value)).sort((a,b)=>D(defender,a.nuclearAim??a)-D(defender,b.nuclearAim??b)||((aaAssignments.get(a.id)??0)+(interceptorAssignments.get(a.id)??0))-((aaAssignments.get(b.id)??0)+(interceptorAssignments.get(b.id)??0))||(a.nuclearCountdown??0)-(b.nuclearCountdown??0)||a.id-b.id)[0]
      if(!target)continue
      defender.targetId=target.id;defender.target=null;defender.attackMove=false;aaAssignments.set(target.id,(aaAssignments.get(target.id)??0)+1)
    }
  }
  private explodeNuclear(x:number,y:number,team:Team){
    // v1.787（26 項）：停戰期間核爆不發生、不扣血、不留焦土（B-2 核倒數同時凍結）。
    if(this.isCeasefireActive())return
    const pending:Array<{x:number;y:number;team:Team}>=[{x,y,team}]
    for(let index=0;index<pending.length&&index<16;index++){
      const blast=pending[index]
      if(this.falloutZones.length<64&&!this.falloutZones.some(zone=>D(zone,blast)<zone.radius*.6))this.falloutZones.push({x:blast.x,y:blast.y,radius:NUCLEAR_FALLOUT_RADIUS})
      if(this.nuclearShockZones.length<64)this.nuclearShockZones.push({x:blast.x,y:blast.y,radius:NUCLEAR_SHOCK_RADIUS,remaining:NUCLEAR_SHOCK_DURATION,duration:NUCLEAR_SHOCK_DURATION})
      this.effects.push({x:blast.x,y:blast.y,type:'blast',time:NUCLEAR_BLAST_DURATION_SECONDS,maxTime:NUCLEAR_BLAST_DURATION_SECONDS,color:'#fff4cb',size:480})
      this.effects.push({x:blast.x,y:blast.y,type:'dust',time:5,maxTime:5,color:'#493a34',size:330})
      this.events.push({type:'nuclear-explosion',team:blast.team,x:blast.x,y:blast.y,message:'核爆發生：爆心周圍遭毀滅性打擊；廣域衝擊持續 30 秒，區內移動、攻擊、採集與生產效率減半。'})
      const victims=[...this.units.filter(unit=>unit.hp>0&&D(unit,blast)<=NUCLEAR_LETHAL_RADIUS),...this.buildings.filter(building=>building.hp>0&&D(building,blast)<=NUCLEAR_LETHAL_RADIUS)]
      for(const victim of victims){
        if('type'in victim&&victim.type==='b2'&&victim.nuclearBombLoaded){victim.nuclearBombLoaded=false;pending.push({x:victim.x,y:victim.y,team:victim.team})}
        const previousHp=victim.hp
        victim.hp-=1600
        if('type'in victim&&victim.type==='giant-mech'&&victim.hp>0&&this.inFallout(victim)){
          const escape=this.giantMechEscapePoint(victim,blast)
          if(escape){victim.target={...escape};victim.targetId=null;victim.attackMove=false;delete victim.demolishTarget;this.clearStandingOrder(victim);this.movementRoutes.delete(victim.id);this.movementProgress.delete(victim.id);this.movementRetryAt.delete(victim.id)}
        }
        if('queue'in victim&&victim.type==='nuclear-plant'&&victim.progress>=1&&previousHp>0&&victim.hp<=0)pending.push({x:victim.x,y:victim.y,team:victim.team})
        this.effects.push({x:victim.x,y:victim.y,type:'damage',time:.85,maxTime:.85,color:'#fff0c6',size:22,label:'核爆'})
      }
    }
    // v1.807（A-16）：逃生目標可能被後一次核爆的焦土蓋住。巨神兵依第一次
    // 核爆拿到逃生目標、走出焦土後，若第二次核爆（另一枚 B-2 或另一座
    // 核電廠連鎖）的新焦土正好蓋住該目標，巨神兵會走到新焦土邊緣就停住：
    // move() 擋下進焦土的步伐、目標永遠到不了，300 秒仍停在邊緣、也不自
    // 動接敵（u.target 分支先於自動接敵）。連鎖爆全部跑完後再驗一次：目
    // 標已落入焦土的巨神兵，以蓋住目標的焦土為準重算逃生點；實在無路時
    // 清掉目標、讓它留在焦土外待命與自動接敵，不再抱著死目標空等。
    for(const mech of this.units.filter(unit=>unit.type==='giant-mech'&&unit.hp>0&&unit.target&&unit.targetId===null&&!unit.demolishTarget)){
      const covering=this.falloutZones.find(zone=>D(mech.target!,zone)<zone.radius)
      if(!covering)continue
      const escape=this.giantMechEscapePoint(mech,covering)
      if(escape){mech.target={...escape};mech.attackMove=false;this.movementRoutes.delete(mech.id);this.movementProgress.delete(mech.id);this.movementRetryAt.delete(mech.id)}
      else{mech.target=null;mech.attackMove=false}
    }
  }
  // v1.756 巨神兵核爆逃生點：從爆心外側找最近的可行走、非焦土、未被建築
  // 堵住的位置。候選為三圈（焦土半徑＋機身半徑＋24／72／132）×16 方位，
  // 取離巨神兵最近、再取偏離遠離爆心方向最小者；抽出共用，讓核爆受害
  // 者分支與連鎖爆後的目標重驗走同一選擇，不再各寫一份。
  // v1.807（A-16）：候選點還須「走得到」。move() 擋下任何一步焦土穿透量
  // 不減的步伐，所以去路方向不得朝向任何身處焦土的爆心（候選點與爆心
  // 的夾角須 ≥90°，否則直線去路先深入焦土、第一步即被擋，A* 首路點又
  // 略偏、每 tick 建路刪路零位移——實測：雙爆重定向選了西側點，巨神兵
  // 300 秒零位移）；直線去路也不得切進別處焦土（端點在焦土外、去路仍
  // 可能穿過另一處焦土）。兩條件只剔除本來就走不到的候選點，順向逃生
  // 的選擇不變。
  private giantMechEscapePoint(victim:UnitState,blast:Point):Point|null{
    const awayAngle=Math.hypot(victim.x-blast.x,victim.y-blast.y)>.1?Math.atan2(victim.y-blast.y,victim.x-blast.x):(victim.id%2?0:Math.PI),escapeCandidates:Point[]=[],containing=this.falloutZones.filter(zone=>D(victim,zone)<zone.radius)
    for(const radius of [NUCLEAR_FALLOUT_RADIUS+GIANT_MECH_COLLISION_RADIUS+24,NUCLEAR_FALLOUT_RADIUS+GIANT_MECH_COLLISION_RADIUS+72,NUCLEAR_FALLOUT_RADIUS+GIANT_MECH_COLLISION_RADIUS+132])for(let direction=0;direction<16;direction++){const angle=awayAngle+direction*Math.PI/8;escapeCandidates.push({x:victim.x+Math.cos(angle)*radius,y:victim.y+Math.sin(angle)*radius})}
    return escapeCandidates.filter(point=>point.x>24&&point.x<WORLD.width-24&&point.y>24&&point.y<WORLD.height-24&&(isLandAt(this.mapId,point.x,point.y)||coastDistance(this.mapId,point.x,point.y)<=GIANT_MECH_WADING_DEPTH)&&!this.inFallout(point)&&!this.buildings.some(building=>building.hp>0&&D(building,point)<BUILDING[building.type].radius+GIANT_MECH_COLLISION_RADIUS+14)&&containing.every(zone=>(point.x-victim.x)*(zone.x-victim.x)+(point.y-victim.y)*(zone.y-victim.y)<=0)&&this.falloutZones.every(zone=>containing.includes(zone)||segmentDistance(zone,victim,point)>=zone.radius)).sort((a,b)=>D(victim,a)-D(victim,b)||Math.abs(Math.atan2(Math.sin(Math.atan2(a.y-victim.y,a.x-victim.x)-awayAngle),Math.cos(Math.atan2(a.y-victim.y,a.x-victim.x)-awayAngle)))-Math.abs(Math.atan2(Math.sin(Math.atan2(b.y-victim.y,b.x-victim.x)-awayAngle),Math.cos(Math.atan2(b.y-victim.y,b.x-victim.x)-awayAngle)))||a.y-b.y||a.x-b.x)[0]??null
  }
  private targetScore(attacker:UnitState,target:UnitState|BuildingState) { return D(attacker,target)/(COUNTERS[attacker.type][target.type]??1) }
  private applyReplayAction(action: ReplayAction) {
    switch (action.kind) {
      case 'command': this.command(action.x, action.y, action.team, action.ids, action.mode); break
      case 'shelter': if(action.enter)this.shelterWorkers(action.buildingId,action.ids,action.team);else this.evacuateShelter(action.buildingId,action.team); break
      case 'train': this.train(action.unit, action.team, action.producerId); break
      case 'cancel-training': this.cancelTraining(action.producerId,action.queueIndex,action.team); break
      case 'advance': this.advance(action.team); break
      case 'build': this.build(action.building, action.x, action.y, action.team, action.ids); break
      case 'cancel-construction': this.cancelConstruction(action.buildingId,action.team); break
      case 'cancel-nuclear-bomb': this.cancelNuclearBomb(action.team); break
      case 'cancel-b2-reload': this.cancelB2Reload(action.unitId,action.team); break
      case 'research': this.research(action.tech, action.team); break
      case 'cancel-research': this.cancelResearch(action.team); break
      case 'trade': this.trade(action.deal, action.team); break
      case 'manufacture-nuclear-bomb': this.manufactureNuclearBomb(action.team); break
      case 'ceasefire': this.startCeasefire(action.team, action.durationSeconds); break
      case 'set-ai-teams': this.setAiTeams(action.teams); break
      case 'surrender': this.surrender(action.team); break
    }
  }
  private finishReplay() {
    const replay = this.replayPlayback
    if (!replay) return
    while (replay.index < replay.actions.length) this.applyReplayAction(replay.actions[replay.index++])
    this.replayPlayback = null
    this.replayComplete = true
    this.pendingReplayHash = replay.finalHash
  }
  update(dt:number) {
    if (this.replayComplete) return
    if (this.replayPlayback) {
      while (this.replayPlayback.index < this.replayPlayback.actions.length && this.replayPlayback.actions[this.replayPlayback.index].tick <= this.tick) this.applyReplayAction(this.replayPlayback.actions[this.replayPlayback.index++])
      if (this.tick >= this.replayPlayback.endTick) { this.finishReplay(); return }
    }
    if(this.winner!==null||this.draw)return
    dt=Math.min(dt,.1);this.tick++;this.time+=dt;for(const zone of this.nuclearShockZones)zone.remaining=Math.max(0,zone.remaining-dt);this.nuclearShockZones=this.nuclearShockZones.filter(zone=>zone.remaining>0);this.rebuildUnitBuckets()
    // v1.787（26 項）：停戰到 tick 即自動結束（勝負判定在同一個 update 後段照常跑，
    // 所以停戰期間投降的主城 HP 歸零仍會在倒數內判定勝負，不被停戰擋下）。
    if(this.ceasefire&&this.tick>=this.ceasefire.endTick){const ended=this.ceasefire;this.ceasefire=null;this.events.push({type:'warning',team:ended.proposer,message:'停戰結束，恢復交戰。'})}
    for (let team = 0; team < this.factions.length; team++) {
      const research = this.researchQueue[team]
      if (research) {
        const researchSite=this.buildings.find(building=>building.team===team&&building.type===TECHNOLOGIES[research.tech].building&&building.progress>=1&&building.hp>0)
        if(researchSite)research.remaining = Math.max(0, research.remaining - dt*this.nuclearShockFactor(researchSite))
        if (research.remaining === 0) {
          this.technologies[team].push(research.tech)
          if (research.tech === 'naval') for (const type of NAVAL_COMBAT_TYPES) this.upgradeExistingUnits(team as Team, type, 1.2)
          if (research.tech === 'aviation') this.upgradeExistingUnits(team as Team, 'aircraft', 1.18)
          this.researchQueue[team] = null
          this.events.push({ type: 'research', team: team as Team, tech: research.tech })
        }
      }
      const bombQueue=this.nuclearBombQueue[team]
      if(bombQueue&&!this.buildings.some(building=>building.team===team&&building.type==='airfield'&&building.hp>0&&building.progress>=1)){const refund=this.refundNuclearBombMaterials(team as Team,bombQueue);this.nuclearBombQueue[team]=null;this.events.push({type:'warning',team:team as Team,message:`機場遭摧毀，核彈製造中斷；未完成材料返還 ${refund} 單位。`})}
      else if(bombQueue){const airfield=this.buildings.find(building=>building.team===team&&building.type==='airfield'&&building.hp>0&&building.progress>=1);bombQueue.remaining=Math.max(0,bombQueue.remaining-dt*(airfield?this.nuclearShockFactor(airfield):1));if(bombQueue.remaining===0){this.nuclearWarheads[team]=Math.min(9,this.nuclearWarheads[team]+1);this.nuclearBombQueue[team]=null;this.events.push({type:'warning',team:team as Team,message:'核彈製造完成；庫存已增加。'})}}
      const era = this.eraQueue[team]
      if (era) {
        const hq=this.buildings.find(building=>building.team===team&&building.type==='hq'&&building.hp>0)
        era.remaining = Math.max(0, era.remaining - dt*(hq?this.nuclearShockFactor(hq):1))
        if (era.remaining === 0) {
          this.era[team] = era.target
          this.eraQueue[team] = null
          this.emit('advance', undefined, undefined, team as Team)
        }
      }
    }
    for(const b of this.fairOrder(this.buildings)){
      if(b.hp<=0)continue
      const shockFactor=this.nuclearShockFactor(b)
      if(b.progress<1){const builders=this.units.filter(unit=>unit.buildingId===b.id&&unit.hp>0&&unit.embarkedOn===null);const workRadius=b.type==='dock'?BUILDING.dock.radius+55:BUILDING[b.type].radius+30,workingBuilders=builders.filter(unit=>D(unit,b)<=workRadius);if(workingBuilders.length)b.progress=Math.min(1,b.progress+dt*workingBuilders.length*shockFactor/BUILDING[b.type].buildTime);for(const worker of workingBuilders)if(this.tick%20===worker.id%20)this.events.push({type:'work',x:worker.x,y:worker.y,team:worker.team,workKind:'build'});if(b.progress>=1){for(const unit of builders){delete unit.buildingId;if(b.type==='wall'||b.type==='gate'){const next=this.buildings.filter(candidate=>candidate.team===b.team&&candidate.hp>0&&candidate.progress<1&&(candidate.type==='wall'||candidate.type==='gate')&&D(candidate,b)<=BUILDING[b.type].radius+BUILDING[candidate.type].radius+32&&!this.units.some(other=>other.id!==unit.id&&other.buildingId===candidate.id)).sort((a,c)=>D(a,b)-D(c,b)||a.id-c.id)[0];if(next)unit.buildingId=next.id}}}continue}
      if(b.queue.length){const q=b.queue[0];q.remaining-=dt*shockFactor;if(q.remaining<=0){const sea=UNIT[q.type].domain==='sea';const direction=b.x<WORLD.width/2?1:-1;const spawnX=b.x+direction*60;const spawn=sea?coastalPoint(this.mapId,{x:spawnX,y:b.y},'sea',navalApproachMargin(q.type)):{x:spawnX,y:b.y+65};const u=this.spawnUnit(b.team,q.type,spawn.x,spawn.y);if(q.nuclearBombLoaded)u.nuclearBombLoaded=true;if(b.rallyPoint)u.target=sea?seaMovementPoint(this.mapId,b.rallyPoint,navalApproachMargin(q.type)):UNIT[q.type].domain==='land'?groundPoint(this.mapId,b.rallyPoint,40):{...b.rallyPoint};if(this.aiTeams.includes(b.team)&&q.type!=='worker'&&q.type!=='transport'&&this.aiShouldAssault(b.team)){const hq=q.type==='b2'?this.aiNuclearStrikeTarget(b.team,u):this.buildings.filter(v=>v.type==='hq'&&!this.isAlly(v.team,b.team)).sort((a,c)=>D(a,u)-D(c,u))[0];if(hq){u.targetId=hq.id;u.target=null}}b.queue.shift();this.events.push({type:'train',x:b.x,y:b.y,team:b.team,unitType:q.type,producerId:b.id})}}
      if(b.type==='tower'){const enemy=this.units.find(u=>u.embarkedOn===null&&!this.isAlly(u.team,b.team)&&D(u,b)<210);if(enemy&&this.tick%25===0)this.damage(enemy,18,'tower',b.team)}
    }
    const livingBuildingIds=new Set(this.buildings.filter(b=>b.hp>0&&b.progress>=1).map(b=>b.id))
    for(const node of this.nodes){const rate=this.naturalNodeRegrowthRate(node);if(rate&&node.sourceBuildingId===undefined)node.amount=Math.min(node.maxAmount,node.amount+rate*dt*this.nuclearShockFactor(node))}
    for(const node of this.nodes)if(node.regrowthRate&&node.sourceBuildingId!==undefined&&livingBuildingIds.has(node.sourceBuildingId))node.amount=Math.min(node.maxAmount,node.amount+node.regrowthRate*dt*this.nuclearShockFactor(node))
    for(const building of this.buildings)if(building.progress>=1&&building.hp>0){const output=dt*this.nuclearShockFactor(building);if(building.type==='windfarm')this.wallets[building.team].fuel+=.4*output;else if(building.type==='nuclear-plant')this.wallets[building.team].fuel+=1.2*output}
    const buildingTeams=new Map(this.buildings.map(building=>[building.id,building.team]))
    for(const unit of this.units)if(unit.buildingId!==undefined&&(!buildingTeams.has(unit.buildingId)||buildingTeams.get(unit.buildingId)!==unit.team))delete unit.buildingId
    // v1.755（A-17）：神父只治療教堂 230 內的陸上傷兵，治療中斷即釋放。
    // 探測實測：受傷轟炸機在教堂旁待命盤旋時，神父會追著永遠追不上的
    // 盤旋航線跑、30 秒零治療，還佔住該教堂唯一的神父名額，教堂旁另
    // 一名受傷步兵 30 秒無人治療；焦土內的傷兵同理，神父停在焦土邊緣
    // 30 秒零進展、教堂同樣被佔住。派發與治療中皆以同一條件驗證傷兵
    // （陸域、未登船、未進防空洞、不在焦土、仍在教堂 230 內），任一失
    // 效即撤回神父，教堂下一 tick 可為下一個有效傷兵重派。海空單位不
    // 列入（艦載機／飛機另有返航整補，船艦無神父治療）；巨神兵為陸域
    // 且實測可治（20 秒由 1436 治至 1892），不受影響。
    for(const church of this.buildings.filter(building=>building.type==='church'&&building.progress>=1&&building.hp>0)){
      const wounded=this.units.filter(unit=>unit.team===church.team&&unit.type!=='priest'&&!unit.healer&&unit.embarkedOn===null&&unit.shelteredIn===undefined&&unit.hp<unit.maxHp-1&&D(unit,church)<=230&&UNIT[unit.type].domain==='land'&&!this.inFallout(unit)).sort((a,b)=>D(a,church)-D(b,church)||a.id-b.id)[0]
      const priest=this.units.find(unit=>(unit.type==='priest'||unit.healer)&&unit.team===church.team&&unit.targetId===church.id)
      if(wounded&&!priest){const priestUnit=this.spawnUnit(church.team,'priest',church.x,church.y+BUILDING.church.radius+10);priestUnit.targetId=church.id;priestUnit.healingTargetId=wounded.id;priestUnit.target={x:wounded.x,y:wounded.y}}
    }
    // v1.788（20 項）：航母編隊每 tick 先整補、再決定是否出動／集火。
    this.updateCarrierWings(dt)
    for(const u of this.fairOrder(this.units)){
      if(u.embarkedOn!==null||u.shelteredIn!==undefined)continue
      if(u.type==='priest'||u.healer){const church=this.buildings.find(building=>building.id===u.targetId&&building.type==='church'&&building.hp>0),patient=this.units.find(unit=>unit.id===u.healingTargetId&&unit.team===u.team&&unit.type!=='priest'&&!unit.healer&&unit.hp<unit.maxHp&&UNIT[unit.type].domain==='land'&&unit.embarkedOn===null&&unit.shelteredIn===undefined&&!this.inFallout(unit));if(!church||!patient||D(patient,church)>230){this.units=this.units.filter(unit=>unit.id!==u.id);continue}if(D(u,patient)>34){u.target={x:patient.x,y:patient.y};this.move(u,patient,dt,27);continue}u.target=null;const healed=Math.min(patient.maxHp-patient.hp,22*dt*this.nuclearShockFactor(u));patient.hp+=healed;if(healed>0&&this.tick%10===u.id%10){this.effects.push({type:'heal',x:patient.x,y:patient.y-10,time:.72,maxTime:.72,color:'#8dffb4',size:24});if(this.tick%24===u.id%24)this.events.push({type:'heal',x:patient.x,y:patient.y,team:u.team})}if(patient.hp>=patient.maxHp-.5)this.units=this.units.filter(unit=>unit.id!==u.id);continue}
      if(u.buildingId!==undefined){const building=this.buildings.find(item=>item.id===u.buildingId&&item.progress<1);if(!building){delete u.buildingId;continue}const builders=this.units.filter(unit=>unit.buildingId===building.id).sort((a,b)=>a.id-b.id),index=builders.findIndex(unit=>unit.id===u.id),point=this.constructionWorkPoint(building,Math.max(0,index),Math.max(1,builders.length));if(point)this.move(u,point,dt,4);continue}
      const stat=UNIT[u.type],range=this.attackRange(u),urgentNuclearTarget=u.type==='interceptor'&&this.units.some(target=>target.id===u.targetId&&target.type==='b2'&&target.nuclearBombLoaded&&target.nuclearCountdown!==undefined);u.attackTimer=Math.max(0,u.attackTimer-dt*(urgentNuclearTarget?1.35:this.nuclearShockFactor(u)))
      if(u.boardTargetId!==null){
        const ship=this.units.find(unit=>unit.id===u.boardTargetId&&unit.type==='transport'&&unit.team===u.team&&unit.embarkedOn===null)
        const cargo=ship?this.units.filter(unit=>unit.embarkedOn===ship.id).length:TRANSPORT_CAPACITY
        if(!ship||cargo>=TRANSPORT_CAPACITY||coastDistance(this.mapId,ship.x,ship.y)>160){u.boardTargetId=null;continue}
        const shore=coastalPoint(this.mapId,ship,'land',55)
        if(this.move(u,shore,dt,18)&&D(u,ship)<=230){u.embarkedOn=ship.id;u.boardTargetId=null;u.x=ship.x;u.y=ship.y;u.target=null;u.harvestId=null;this.selected.delete(u.id)}
        continue
      }
      const node=this.nodes.find(n=>n.id===u.harvestId&&(n.amount>0||this.isNaturalRegrowthNode(n))&&!this.inFallout(n)&&(n.type!=='fuel'||this.era[u.team]>=2))
      const workerDemolishing=u.type==='worker'&&u.demolishTarget===true&&u.targetId!==null
      if(u.type==='worker'&&!workerDemolishing&&(u.carrying>=50||u.carrying>0&&(!node||u.carryResource!==node.type))){
        const depot=this.nearestResourceDepot(u)
        if(depot&&this.move(u,depot,dt,BUILDING[depot.type].radius+12)){
          if(u.carryResource)this.wallets[u.team][u.carryResource]+=u.carrying
          u.carrying=0;u.carryResource=null
        }
        continue
      }
      if(u.type==='worker'&&this.nodes.some(n=>n.id===u.harvestId&&n.type==='fuel'&&n.amount>0&&this.era[u.team]<2)){
        this.alertOnce('fuel-locked','燃料須進入現代時代後才能採集');u.harvestId=null;continue
      }
      if(node){if(u.type==='worker'&&this.move(u,node,dt,31)){
        u.carryResource=node.type
        const strategicGather=(node.type==='metal'||node.type==='fuel')?this.faction(u.team).strategicGather:1
        const baseGatherRate=node.type==='metal'||node.type==='fuel'?20:17
        const miningBonus=this.hasTech(u.team,'deepmining')&&(node.type==='metal'||node.type==='fuel')?1.3:1
        const amount=Math.min(node.amount,baseGatherRate*dt*this.nuclearShockFactor(u)*this.faction(u.team).gather*strategicGather*(this.hasTech(u.team,'logistics')?1.2:1)*miningBonus,50-u.carrying)
        node.amount-=amount;u.carrying+=amount
        if(this.tick%20===u.id%20)this.events.push({type:'work',x:u.x,y:u.y,team:u.team,workKind:'gather'})
      }continue}
      if(u.type==='worker'&&!workerDemolishing&&u.carrying>0){
        const depot=this.nearestResourceDepot(u)
        if(depot&&this.move(u,depot,dt,BUILDING[depot.type].radius+12)){
          if(u.carryResource)this.wallets[u.team][u.carryResource]+=u.carrying
          u.carrying=0;u.carryResource=null
        }
        continue
      }
      if(u.type==='giant-mech'&&this.aiTeams.includes(u.team)&&u.hp/u.maxHp<.55&&u.repairBuildingId===undefined){
        const yard=this.buildings.filter(building=>building.team===u.team&&building.type==='mech-yard'&&building.hp>0&&building.progress>=1).sort((a,b)=>D(u,a)-D(u,b))[0]
        if(yard){u.repairBuildingId=yard.id;u.target=null;u.targetId=null;u.attackMove=false;this.clearStandingOrder(u)}
      }
      if(u.type==='giant-mech'&&u.repairBuildingId!==undefined){
        let yard=this.buildings.find(building=>building.id===u.repairBuildingId&&building.team===u.team&&building.type==='mech-yard'&&building.hp>0&&building.progress>=1)
        if(!yard){yard=this.buildings.filter(building=>building.team===u.team&&building.type==='mech-yard'&&building.hp>0&&building.progress>=1).sort((a,b)=>D(u,a)-D(u,b))[0];if(yard)u.repairBuildingId=yard.id}
        if(!yard){delete u.repairBuildingId;u.target=null;this.events.push({type:'warning',team:u.team,message:'機甲工坊已失去，巨神兵無法維修。'});continue}
        u.targetId=null;u.target=null;u.attackMove=false
        const serviceRadius=BUILDING['mech-yard'].radius+this.collisionRadius(u)+18
        // v1.773（A-10）：返修進場與 move() 的到達容差對齊。move() 對陸
        // 單位以 gap+1 判定抵達，巨神兵步進 1.5／tick 會停在 D=108.000…
        // 000182（浮點誤差使 108 略大於 serviceRadius 108），每 tick
        // 都判「未到」卻又不移動、永遠不回血；實測中心點選亦同樣卡
        // 死，與出發距離奇偶有關（145 出發可修滿、150 出發永遠卡住）。
        // 故以 serviceRadius+1 為進場門檻，與 move() 的抵達判定一致。
        if(D(u,yard)>serviceRadius+1){this.move(u,yard,dt,serviceRadius);continue}
        u.hp=Math.min(u.maxHp,u.hp+MECH_REPAIR_RATE*dt*this.nuclearShockFactor(u))
        if(this.tick%20===u.id%20)this.effects.push({type:'heal',x:u.x,y:u.y-18,time:.8,maxTime:.8,color:'#82d7ed',size:34})
        if(u.hp>=u.maxHp-.5){u.hp=u.maxHp;delete u.repairBuildingId;this.events.push({type:'warning',team:u.team,message:'巨神兵已在機甲工坊完成維修，可重新出擊。'})}
        continue
      }
      if(u.harvestId)u.harvestId=null
      if((u.attackMove||u.patrol||u.guardPoint)&&!u.targetId&&u.type!=='worker'&&u.type!=='transport'){
        const radius=Math.max(130,range+65)
        const guardRadius=Math.max(180,range+100)
        const patrolLine=u.patrol
        const enemy=this.units.filter(v=>v.embarkedOn===null&&(v.shelteredIn===undefined||UNIT[u.type].domain!=='air')&&this.canAttackUnit(u.type,v.type)&&!this.isAlly(v.team,u.team)&&this.isVisible(u.team,v)&&D(v,u)<radius&&(!u.guardPoint||D(v,u.guardPoint)<guardRadius)&&(!patrolLine||segmentDistance(v,patrolLine.origin,patrolLine.destination)<=180)).sort((a,b)=>this.targetScore(u,a)-this.targetScore(u,b)||a.id-b.id)[0]
          ??(patrolLine?this.buildings.filter(b=>!this.isAlly(b.team,u.team)&&this.isVisible(u.team,b)&&D(b,u)<radius&&segmentDistance(b,patrolLine.origin,patrolLine.destination)<=180&&D(b,u)<=range+BUILDING[b.type].radius*.5).sort((a,b)=>this.targetScore(u,a)-this.targetScore(u,b)||a.id-b.id)[0]:undefined)
        if(enemy)u.targetId=enemy.id
      }
      const ownAirfield=UNIT[u.type].domain==='air'?this.buildings.filter(building=>building.team===u.team&&building.type==='airfield'&&building.hp>0&&building.progress>=1).sort((a,b)=>D(u,a)-D(u,b))[0]:undefined
      const airfieldServicePoint=ownAirfield?{x:ownAirfield.x+(ownAirfield.x<WORLD.width/2?1:-1)*(BUILDING.airfield.radius+32),y:ownAirfield.y}:undefined
      const sortieDuration=AIR_SORTIE_SECONDS[u.type]
      const holdWithoutAirfield=(centreOverride?:Point)=>{
        u.targetId=null;u.target=null;u.airHoldPoint??={x:u.x,y:u.y}
        const hold=centreOverride??u.airHoldPoint,orbitRadius=this.airOrbitRadius(u,126),turnRadius=UNIT_TURN_RADIUS[u.type]??230,orbitRate=Math.min(.52,this.movementSpeed(u)*.68/orbitRadius,(UNIT[u.type].speed*MAP_SCALE*this.faction(u.team).mobility)/turnRadius*.7),direction=u.id%2===0?1:-1,angle=this.nuclearEgressOrbitAngle(u,hold,orbitRadius,direction,(this.time*orbitRate+u.id*.37)*direction)
        this.move(u,{x:reflectWithinBounds(hold.x+Math.cos(angle)*orbitRadius,30,WORLD.width-30),y:reflectWithinBounds(hold.y+Math.sin(angle)*orbitRadius,30,WORLD.height-30)},dt,0)
      }
      // v1.797（A-6）：倒數期間的撤離軌道圓心必須防爆偏移。舊軌道以整
      // 補點（或待命中心）為圓心、半徑 230；落點離圓心不到 490 時軌
      // 道切進致死半徑 260——實測無機場、倒數開始時距落點 337（標準
      // 攻擊幾何），B-2 繞倒數開始位置一圈、引爆時回到近側，距爆心
      // 255 而被自己的核爆炸死；有機場、落點在整補點 300 外時飛行
      // 路徑距爆心最近僅 11（B-2 id 奇偶翻轉的掃描），引爆時存活全
      // 靠相位運氣。圓心沿「落點→圓心」方向外移，使圓心距落點 ≥ 軌
      // 道半徑＋致死半徑＋40（=530），整圈軌道距落點 ≥300；B-2 飛
      // 向偏移圓心即是遠離落點，倒數結束時必在安全圈上。只在倒數期
      // 間（nuclearAim 存在）生效；逐 tick 由現有位置確定性算出，不
      // 新增狀態欄位，快照／重播不用改。偏移圓心箝制在地圖內，避免
      // 圓心出界時盤旋點鏡射把軌道折回落點側；機場／待命中心貼地圖
      // 邊緣且落點在另一側的極端幾何，保證會打折扣（已知限制）。
      // 末 8 秒進場分段仍由 A-5 閘門把關（進場點與去路須距爆心 300
      // 以上），被擋時回到此處的安全軌道，兩者不衝突。
      const egressCentre=(centre:Point):Point=>{
        const aim=u.nuclearAim
        if(!aim)return centre
        const orbitRadius=this.airOrbitRadius(u,126)
        const need=orbitRadius+NUCLEAR_LETHAL_RADIUS+40
        const d=D(centre,aim)
        if(d>=need)return centre
        const dx=d<1?1:(centre.x-aim.x)/d,dy=d<1?0:(centre.y-aim.y)/d,shift=need-d
        return {x:Math.min(WORLD.width-100,Math.max(100,centre.x+dx*shift)),y:Math.min(WORLD.height-100,Math.max(100,centre.y+dy*shift))}
      }
      const flyNuclearEgress=()=>{
        if(!airfieldServicePoint){u.airHoldPoint??={x:u.x,y:u.y};holdWithoutAirfield(egressCentre(u.airHoldPoint));return}
        // v1.795（A-4）：撤離盤旋舊值寫死半徑 126、時鐘相位，B-2
        // 轉彎半徑 200 追不上，10 秒倒數期間距整補點擺動 51–393；
        // 改走與待命盤旋同一組半徑下限與相對相位。
        const orbitRadius=this.airOrbitRadius(u,126),turnRadius=UNIT_TURN_RADIUS[u.type]??230,centre=egressCentre(airfieldServicePoint)
        if(D(u,centre)>orbitRadius*1.25){this.move(u,centre,dt,orbitRadius*.72);return}
        const orbitRate=Math.min(.52,this.movementSpeed(u)*.68/orbitRadius,(UNIT[u.type].speed*MAP_SCALE*this.faction(u.team).mobility)/turnRadius*.7),direction=u.id%2===0?1:-1,angle=this.nuclearEgressOrbitAngle(u,centre,orbitRadius,direction,(this.time*orbitRate+u.id*.37)*direction)
        this.move(u,{x:reflectWithinBounds(centre.x+Math.cos(angle)*orbitRadius,30,WORLD.width-30),y:reflectWithinBounds(centre.y+Math.sin(angle)*orbitRadius,30,WORLD.height-30)},dt,0)
      }
      // v1.788（20 項）：返艦中的艦載機不走機場返航流程，改回航母；
      // 靠近甲板就降落（單位移除，進航母整補佇列 6 秒）。航母已沉
      // 沒時改走一般空軍返航（機場／待命盤旋），不直接墜毀。
      if(u.type==='carrier-plane'&&u.carrierState==='returning'){
        const carrier=this.units.find(v=>v.id===u.carrierId&&v.type==='carrier'&&v.hp>0)
        if(carrier){
          u.target={x:carrier.x,y:carrier.y};u.targetId=null
          if(D(u,carrier)<=75){
            carrier.carrierWingServicing??=[]
            if(!carrier.carrierWingServicing.some(entry=>entry.slot===u.carrierSlot))carrier.carrierWingServicing.push({slot:u.carrierSlot??0,remaining:CARRIER_WING_SERVICE_SECONDS})
            this.units=this.units.filter(v=>v.id!==u.id)
            this.events.push({type:'warning',team:u.team,message:'艦載機已返艦整補。'})
          }else this.move(u,carrier,dt,14)
          continue
        }
        delete u.carrierId;delete u.carrierSlot;u.carrierState='sortie';u.airReturning=true
      }
      if(sortieDuration){
        u.airFlightRemaining??=sortieDuration
        if(u.airServiceRemaining!==undefined){
          if(!ownAirfield){delete u.airServiceRemaining;u.airReturning=true}
          else if(D(u,ownAirfield)<=BUILDING.airfield.radius+45){
            u.target=null;u.airServiceRemaining=Math.max(0,u.airServiceRemaining-dt)
            if(u.airServiceRemaining===0){u.airFlightRemaining=sortieDuration;delete u.airServiceRemaining;delete u.airReturning;delete u.airHoldPoint;u.target=u.airReturnTarget??null;u.targetId=u.airReturnTargetId??null;delete u.airReturnTarget;delete u.airReturnTargetId;this.events.push({type:'warning',team:u.team,message:`${UNIT_NAMES[u.type]}已完成機場整補，再次出擊。`})}
            continue
          }else if(airfieldServicePoint){u.targetId=null;const approach=this.airServiceApproachPoint(u,ownAirfield,airfieldServicePoint);u.target=approach;this.move(u,approach,dt,8);continue}
        }
        if(u.airReturning){
          if(ownAirfield&&airfieldServicePoint){
            delete u.airHoldPoint
            u.targetId=null
            if(D(u,ownAirfield)<=BUILDING.airfield.radius+45){u.airServiceRemaining=AIRFIELD_SERVICE_SECONDS;u.target=null;continue}
            // 轟炸機拆除鏈死鎖：整補點在機場中心外 radius+32（77）處，整補
            // 只在 radius+45（90）內開始；move() 的到達容差是 gap+1，舊值
            // gap=14 會讓飛機停在最遠 77+15=92 處，永遠進不了整補、拆除
            // 任務也永遠無法恢復。gap=8 時最遠停在 77+9=86，必在半徑內。
            // v1.794（A-3）：近處未對準時不直飛整補點，改走進場點（見
            // airServiceApproachPoint），否則重型固定翼會繞整補點打轉，
            // 最近仍離機場中心 129–147，永遠進不了整補。
            const approach=this.airServiceApproachPoint(u,ownAirfield,airfieldServicePoint);u.target=approach;this.move(u,approach,dt,8)
          }else{
            holdWithoutAirfield()
          }
          continue
        }
        u.airFlightRemaining=Math.max(-30,u.airFlightRemaining-dt)
        // v1.788（20 項）：艦載機的續航預留以「回航母」距離算，續航
        // 將盡時改返艦（不設 airReturning、不去機場）；航母已沉沒
        // 才走下方一般返航流程。
        const carrier=u.type==='carrier-plane'?this.units.find(v=>v.id===u.carrierId&&v.type==='carrier'&&v.hp>0):undefined
        const returnReserve=u.type==='carrier-plane'?(carrier?D(u,carrier)/Math.max(1,this.movementSpeed(u))+8:0):ownAirfield&&airfieldServicePoint?D(u,airfieldServicePoint)/Math.max(1,this.movementSpeed(u))+8:0
        if(u.airFlightRemaining<=returnReserve&&u.nuclearCountdown===undefined){
          if(u.type==='carrier-plane'&&carrier){
            u.carrierState='returning';u.target={x:carrier.x,y:carrier.y};u.targetId=null;delete u.airHoldPoint
            this.events.push({type:'warning',team:u.team,message:'艦載機續航將盡，正在返艦整補。'})
            this.move(u,carrier,dt,14)
            continue
          }
          u.airReturning=true;u.airReturnTarget=u.target?{...u.target}:null;u.airReturnTargetId=u.targetId;u.targetId=null
          this.events.push({type:'warning',team:u.team,message:ownAirfield?`${UNIT_NAMES[u.type]}續航將盡，正在返航整補。`:`${UNIT_NAMES[u.type]}需要返航，但目前沒有可用機場。`})
          if(ownAirfield&&airfieldServicePoint){if(D(u,ownAirfield)<=BUILDING.airfield.radius+45){u.airServiceRemaining=AIRFIELD_SERVICE_SECONDS;u.target=null}else{const approach=this.airServiceApproachPoint(u,ownAirfield,airfieldServicePoint);u.target=approach;this.move(u,approach,dt,8)}}else holdWithoutAirfield()
          continue
        }
      }
      if(u.type==='b2'&&!u.nuclearBombLoaded&&u.nuclearReloadRemaining!==undefined){
        if(!ownAirfield){this.nuclearWarheads[u.team]=Math.min(9,this.nuclearWarheads[u.team]+1);delete u.nuclearReloadRemaining;delete u.nuclearReloadTotal;this.events.push({type:'warning',team:u.team,message:'機場已失去，B-2 補彈中斷，預留核彈已返還庫存。'})}
        else if(D(u,ownAirfield)<=BUILDING.airfield.radius+45){u.nuclearReloadRemaining=Math.max(0,u.nuclearReloadRemaining-dt);u.target=null;if(u.nuclearReloadRemaining===0){u.nuclearBombLoaded=true;delete u.nuclearReloadRemaining;delete u.nuclearReloadTotal;this.events.push({type:'warning',team:u.team,message:'B-2 已在機場完成核彈裝載。'})}}
        else if(airfieldServicePoint){const approach=this.airServiceApproachPoint(u,ownAirfield,airfieldServicePoint);u.target=approach}
      }
      if(u.type==='b2'&&!u.nuclearBombLoaded&&u.nuclearReloadRemaining===undefined&&ownAirfield&&this.nuclearWarheads[u.team]>0&&D(u,ownAirfield)<=BUILDING.airfield.radius+45){this.nuclearWarheads[u.team]--;u.nuclearReloadTotal=12;u.nuclearReloadRemaining=12;u.target=null;this.events.push({type:'warning',team:u.team,message:'B-2 已開始補彈，約需 12 秒。'})}
      let target=this.units.find(v=>v.id===u.targetId&&v.embarkedOn===null&&(v.shelteredIn===undefined||UNIT[u.type].domain!=='air')&&this.canAttackUnit(u.type,v.type)&&!this.isAlly(v.team,u.team))??this.buildings.find(v=>v.id===u.targetId&&(!this.isAlly(v.team,u.team)||u.demolishTarget))
      if(u.type==='b2'&&!u.nuclearBombLoaded&&!u.demolishTarget){target=undefined;u.targetId=null;if(ownAirfield&&airfieldServicePoint&&D(u,ownAirfield)>BUILDING.airfield.radius+45)u.target=this.airServiceApproachPoint(u,ownAirfield,airfieldServicePoint)}
      if(u.type==='b2'&&u.nuclearBombLoaded&&u.nuclearCountdown!==undefined){if(!this.isCeasefireActive()){u.nuclearCountdown=Math.max(0,u.nuclearCountdown-dt);if(u.nuclearCountdown===0){const aim=u.nuclearAim??u;u.nuclearBombLoaded=false;u.airReturning=true;u.airReturnTarget=null;u.airReturnTargetId=null;delete u.airHoldPoint;u.target=airfieldServicePoint??null;u.nuclearCountdown=undefined;delete u.nuclearTargetTeam;delete u.nuclearAim;delete u.nuclearDefenseGroupCommitted;delete u.demolishTarget;this.explodeNuclear(aim.x,aim.y,u.team)}}
        // v1.795（A-4）：倒數期間只由撤離盤旋移動 B-2，否則下方
        // `if(u.target)` 會在同一 tick 再朝整補點（盤旋中心）直飛
        // 一次——兩次 move() 互相打架，飛機會穿過盤旋中心（距整補
        // 點最近 2.4）、半徑擺動 22–440，且以兩倍速飛行（量測倒數
        // 期間移動 3056，速度上限應為 154×10=1540）；修復後撤離盤旋
        // 收斂到設計半徑，倒數期間移動回到單倍速。
        // 倒數末 8 秒改走進場分段：撤離盤旋結束時 B-2 正切向飛行，
        // 引爆後再直飛會以轉彎半徑繞著整補點打轉、35 秒進不了整補
        // （實測距機場 123–277）；末段先飛向進場點（東側可用時東
        // 側、否則西側）分段，借用倒數時間完成轉向與對準，引爆時
        // 已在進場軸線上或整補點附近，整補隨即開始。窗口取 8 秒是
        // 量測值：6 秒時 B-2 引爆後還要 35.1 秒才裝回核彈（差 0.1
        // 秒），8 秒讓它在引爆前走完西側點並開始掉頭。停戰凍結倒
        // 數時不切換（避免在機場上空停住），繼續撤離盤旋。已到家
        // （距整補點 ≤60）時不分段、繼續盤旋：否則直飛抵達後會在
        // 整補點懸停到引爆（實測倒數期間只移動 1138，不到單倍速
        // 應有的約 1540），違反倒數期間持續撤離飛行。
        // v1.796（A-5）：末段進場只在致死區外才用。沿軸線越過整補點
        // 400 後直接折返要 180° 掉頭，迴轉弧會向掉頭側甩出約兩個轉
        // 彎半徑；落點若在掉頭側，弧線會切進致死半徑（實測：停戰結
        // 束後末段進場，掉頭弧最南到爆心 67 處，引爆時 B-2 距爆心
        // 245、致死半徑 260，當場炸死，返航鏈全斷）。只擋真正危險
        // 的進場：(a) 進場點就是整補點、且需大角度掉頭、且掉頭包絡
        // （當前位置為圓心、兩倍轉彎半徑）會進致死區；(b) 進場點本
        // 身在致死區內；(c) 直飛進場點的線段切進致死區。進場點是
        // 東西側進場點、且直飛線段安全時照常用（A-3：西側進場點距
        // 爆心 773，必須照常進場預對準，否則引爆後 35 秒裝不回核
        // 彈）；被擋時繼續撤離盤旋（撤離半徑 230，落點在整補點
        // 514 外時最近 284，仍在致死區外；引爆後由正常返航鏈接手
        // 整補）。
        // v1.797（A-6）：末段進場只在整補點本身引爆時待得住才用。落點
        // 在整補點致死半徑＋40 內時，預對準毫無意義——B-2 引爆時不
        // 可能待在整補點附近；而且偏移量 ≥230（一個盤旋半徑），B-2
        // 是從位移後的撤離軌道回頭接近進場點，進場方向不利，固定翼
        // 以轉彎半徑 200 繞進場點打轉時會切進爆心（實測：只加偏移
        // 軌道時，落點在整補點 100 外的 S2／D=100 幾何引爆時距爆心
        // 76／154，當場炸死；修復前同幾何靠相位運氣存活）。這時整
        // 段倒數都留在偏移撤離軌道上，爆炸後再由正常返航鏈接手。
        // 西側進場點是掉頭分段（B-2 飛到該點再 180° 掉頭東飛整補點），
        // 掉頭包絡可達轉彎直徑 400 外，進場點本身距爆心 300 以上並不
        // 夠——實測落點在整補點東側 D=325–375（另一起點 D=400 僅剩
        // 269）時，B-2 繞西側點打轉切進爆心 165–220 而炸死，且隨相
        // 位翻轉（id 奇偶／起點不同，死的換另一邊）。西側點距爆心 ≤
        // 致死＋轉彎直徑＋40（=700）時擋下進場、留在偏移撤離軌道上；
        // 東側點是瞬時航點（B-2 經過即折回整補點），不套此限，A-3
        // 幾何（D=514，東側點距爆心 437）仍照常預對準。
        if(u.nuclearCountdown!==undefined&&u.nuclearCountdown<=8&&!this.isCeasefireActive()&&ownAirfield&&airfieldServicePoint&&D(u,airfieldServicePoint)>60&&(!u.nuclearAim||D(airfieldServicePoint,u.nuclearAim)>NUCLEAR_LETHAL_RADIUS+40)){const approach=this.airServiceApproachPoint(u,ownAirfield,airfieldServicePoint);const blast=u.nuclearAim;let approachSafe=true;if(blast){const turnDiameter=(UNIT_TURN_RADIUS[u.type]??230)*2;const directToService=D(approach,airfieldServicePoint)<=9;let bigTurn=false;if(directToService&&u.heading!==undefined){const bearingToService=Math.atan2(airfieldServicePoint.y-u.y,airfieldServicePoint.x-u.x);bigTurn=Math.abs(Math.atan2(Math.sin(bearingToService-u.heading),Math.cos(bearingToService-u.heading)))>1}const axisLen=Math.hypot(airfieldServicePoint.x-ownAirfield.x,airfieldServicePoint.y-ownAirfield.y)||1,westFix={x:airfieldServicePoint.x-(airfieldServicePoint.x-ownAirfield.x)/axisLen*250,y:airfieldServicePoint.y-(airfieldServicePoint.y-ownAirfield.y)/axisLen*250},isWestFix=D(approach,westFix)<=9;if(D(approach,blast)<=NUCLEAR_LETHAL_RADIUS+40)approachSafe=false;else if(directToService&&bigTurn&&D(u,blast)<=NUCLEAR_LETHAL_RADIUS+turnDiameter+40)approachSafe=false;else if(isWestFix&&D(approach,blast)<=NUCLEAR_LETHAL_RADIUS+turnDiameter+40)approachSafe=false;else if(segmentDistance(blast,u,approach)<=NUCLEAR_LETHAL_RADIUS+40)approachSafe=false}if(approachSafe){u.target=approach;this.move(u,approach,dt,8)}else flyNuclearEgress()}
        else if(u.nuclearCountdown!==undefined)flyNuclearEgress()
        u.targetId=null;target=undefined;continue}
      if(u.patrol&&target&&(!this.isVisible(u.team,target)||segmentDistance(target,u.patrol.origin,u.patrol.destination)>180)){u.targetId=null;target=undefined}
      const nuclearIntercept=u.type==='interceptor'&&target?.type==='b2'&&target.nuclearBombLoaded&&target.nuclearCountdown!==undefined
      const committedNuclearIntercept=(u.type==='interceptor'||u.type==='aa-vehicle')&&this.aiTeams.includes(u.team)&&target?.type==='b2'&&target.nuclearBombLoaded&&target.nuclearCountdown!==undefined
      if(u.guardPoint&&target&&!committedNuclearIntercept&&(!this.isVisible(u.team,target)||D(target,u.guardPoint)>Math.max(180,range+100))){u.targetId=null;target=undefined}
      if(u.guardPoint&&target&&!committedNuclearIntercept&&D(target,u.guardPoint)>this.defenseEnvelope(u)+('progress'in target?BUILDING[target.type].radius*.5:0)){
        // 守軍盯著包絡外的目標時，若已有包絡內的敵人就改打後者；沒有包絡內
        // 目標時繼續等原目標走近，不清空目標，避免反覆取得又丟棄。
        const post=u.guardPoint
        const inRange=this.units.filter(v=>v.embarkedOn===null&&(v.shelteredIn===undefined||UNIT[u.type].domain!=='air')&&this.canAttackUnit(u.type,v.type)&&!this.isAlly(v.team,u.team)&&this.isVisible(u.team,v)&&D(v,post)<=this.defenseEnvelope(u)).sort((a,b)=>this.targetScore(u,a)-this.targetScore(u,b)||a.id-b.id)[0]
        if(inRange){u.targetId=inRange.id;target=inRange}
      }
      if(target&&u.patrol&&D(u,target)>Math.max(130,range+65)){u.targetId=null;target=undefined}
      if(target){const gap=range+('progress'in target?BUILDING[target.type].radius*.5:0),fixedWing=u.type==='aircraft'||u.type==='interceptor'||u.type==='bomber'||u.type==='carrier-plane'||u.type==='b2'&&u.demolishTarget===true,inAttackEnvelope=fixedWing&&D(u,target)<=gap
        let attackPositionReached=false
        const holdDefensePosition=Boolean(u.guardPoint)&&UNIT[u.type].domain!=='air'
        const patrolAirDefense=Boolean(u.guardPoint)&&UNIT[u.type].domain==='air'&&!committedNuclearIntercept
        if(holdDefensePosition){
          // Defense orders hold the chosen post: fire only inside weapon
          // range, and step out only far enough to bring a target near the
          // post into range. The target must stay within 64 of the post
          // plus weapon range: a guard that chases a zone target to the
          // far edge of guardRadius abandons its post, and in AI games a
          // mobile threat can lure the whole defense away and decide the
          // match before either side reaches the nuclear chain (v1.793).
          attackPositionReached=D(u,target)<=gap
          if(!attackPositionReached&&u.aiRecoveryBuildingId===undefined&&D(target,u.guardPoint!)<=64+gap)this.move(u,target,dt,gap)
          else if(!attackPositionReached&&D(u,u.guardPoint!)>10)this.move(u,u.guardPoint!,dt,10)
        }else if(patrolAirDefense){
          // Fixed-wing defenders cannot hover. Keep them on a deterministic
          // loiter circuit around their post and let weapons engage only
          // targets already in range; never turn a defense order into pursuit.
          // v1.795（A-4）：守點盤旋半徑不得超過武器射程——盤旋圓上的飛機
          // 距守點就是盤旋半徑，半徑超過射程時，站在守點上的目標永遠打
          // 不到（量測：轟炸機守點 40 秒只發射 1 次、修復後的偵察機亦
          // 只發射 1 次，殘血 106；截擊機半徑 197＜射程 240 不受影響）。
          // 下限仍取轉彎半徑 ×1.15，達成半徑約為設計值 ×cos(前置角)。
          const post=u.guardPoint!,orbitRadius=Math.min(this.airOrbitRadius(u,Math.max(92,Math.min(170,range*.54))),range),turnRadius=UNIT_TURN_RADIUS[u.type]??230,orbitRate=Math.min(.72,this.movementSpeed(u)*.64/orbitRadius,(UNIT[u.type].speed*MAP_SCALE*this.faction(u.team).mobility)/turnRadius*.68),direction=u.id%2===0?1:-1,angle=this.airOrbitAngle(u,post,direction,(this.time*orbitRate+u.id*.37)*direction),orbitPoint={x:reflectWithinBounds(post.x+Math.cos(angle)*orbitRadius,24,WORLD.width-24),y:reflectWithinBounds(post.y+Math.sin(angle)*orbitRadius,24,WORLD.height-24)}
          this.move(u,orbitPoint,dt,0)
          attackPositionReached=D(u,target)<=gap
        }else if(inAttackEnvelope){
          // v1.771（A-7）：有彈 B-2 拆除完工核電廠時，核電廠依 v1.770 共用規則
          // 引爆；舊盤旋半徑（轉彎半徑×1.15＝230）落在致死半徑 260 內，B-2
          // 會被自己的拆除爆破炸死、已裝載核彈隨之連鎖引爆——一道拆除令
          // 造成兩次核爆、核彈耗損，違反「保留已裝載核彈」（實測：爆心
          // 201–217 處炸死、焦土 2 處）。盤旋半徑拉到致死半徑＋70（330），
          // 追蹤移動盤旋點時切角內縮約 29 仍在致死圈外；仍在射程內
          // （B-2 射程 320＋核電廠半徑一半＝344），照常投彈拆除。
          const orbitDirection=u.id%2===0?1:-1,preferredRadius=Math.max(78,Math.min(150,range*.62)),targetClearance='queue'in target?this.unitObstacleClearance(u,target,u,u.heading)+24:this.collisionRadius(u)+this.collisionRadius(target)+36,demolishBlastClearance=u.type==='b2'&&u.demolishTarget===true&&u.nuclearBombLoaded===true&&'queue'in target&&target.type==='nuclear-plant'&&target.progress>=1?NUCLEAR_LETHAL_RADIUS+70:0,orbitRadius=this.airOrbitRadius(u,Math.max(preferredRadius,targetClearance,demolishBlastClearance)),orbitRate=Math.min(.92,this.movementSpeed(u)*.68/orbitRadius,(UNIT[u.type].speed*MAP_SCALE*this.faction(u.team).mobility)/(UNIT_TURN_RADIUS[u.type]??230)*.78),orbitAngle=this.airOrbitAngle(u,target,orbitDirection,(this.time*orbitRate+u.id*.41)*orbitDirection),orbitPoint={x:reflectWithinBounds(target.x+Math.cos(orbitAngle)*orbitRadius,24,WORLD.width-24),y:reflectWithinBounds(target.y+Math.sin(orbitAngle)*orbitRadius,24,WORLD.height-24)}
          // Track the moving orbit point with a one-unit tolerance. A larger
          // arrival deadband let the waypoint advance around the aircraft in
          // sub-gap increments, so a bomber could keep firing while appearing
          // to hover in place.
          this.move(u,orbitPoint,dt,0,nuclearIntercept?1.2:1)
          // A fixed-wing aircraft fires on its cooldown while it is inside
          // weapon range and flying the attack orbit. Gating its shots on
          // landing within one unit of the moving orbit point delayed its
          // first bomb by ~7s for a bomber with a target already in range
          // (and failed the HEAD baseline bomb test); v1.795（A-4）量測
          // 偵察機對單位目標同病——攻擊盤旋 45 秒只發射 13 次、約理論
          // 冷卻次數的 45%；盤旋本身讓飛機持續飛行，所以不會變成
          // 停在原地射擊。全部固定翼改以射程內按冷卻開火。
          attackPositionReached=true
        }else attackPositionReached=this.move(u,target,dt,gap,nuclearIntercept?NUCLEAR_INTERCEPT_SPEED_MULTIPLIER:1)
        if(attackPositionReached){
          // v1.788（20 項）：航母本身不再發射抽象投射物——火力改由
          // 艦載機打，否則同一輪會重複計算。航母只負責靠近到作戰
          // 範圍、讓編隊出動，冷卻照常走。（此處 u.type 已被上方
          // 盤旋分支窄化，轉型後再比對才不會被 tsc 判為不可能。）
          if((u.type as UnitType)==='carrier'){u.attackTimer=stat.cooldown;continue}
          if(u.type==='b2'&&u.nuclearBombLoaded&&!u.demolishTarget){u.nuclearCountdown=10;u.nuclearTargetTeam=target.team;u.nuclearAim={x:target.x,y:target.y};u.target=airfieldServicePoint??null;this.events.push({type:'nuclear-global-alert',countdownSeconds:10,message:'全圖核警報：偵測到 B-2 核打擊倒數，落點情報未公開。'});this.events.push({type:'nuclear-warning',team:target.team,x:target.x,y:target.y,message:'核彈來襲：10 秒後爆炸，立即派截擊機或防空部隊攔截 B-2！'});continue}
          if(u.attackTimer<=0){u.attackTimer=stat.cooldown*(nuclearIntercept?0.7:1);const demolitionDamage=u.type==='worker'&&u.demolishTarget&&'queue'in target?WORKER_DEMOLISH_RATE*stat.cooldown:u.type==='b2'&&u.demolishTarget?UNIT.bomber.damage:stat.damage,projectileType=u.type==='b2'&&u.demolishTarget?'bomber':u.type;if(stat.range>50&&u.type!=='giant-mech'){this.projectiles.push({x:u.x,y:u.y,targetId:target.id,fromTeam:u.team,damage:demolitionDamage,speed:u.type==='bomber'||u.type==='b2'&&u.demolishTarget?315:u.type==='carrier'?315:u.type==='cannon'?310:u.type==='armoredship'?280:NAVAL_COMBAT_TYPES.includes(u.type)?370:470,type:projectileType,color:u.team===0?'#ffe29f':'#fca785',...(projectileType==='bomber'?{height:D(u,target)*.8}:{}) ,...(u.demolishTarget?{demolish:true}:{})});this.events.push({type:'shot',x:u.x,y:u.y,team:u.team,unitType:u.type})}else this.damage(target,demolitionDamage,u.type,u.team,Boolean(u.demolishTarget))}
        }continue
      }
      if(u.targetId){u.targetId=null;delete u.demolishTarget}
      if(u.patrol&&!u.targetId&&!u.target){
        // Combat may begin after a patrol endpoint was already reached and
        // its movement target cleared. Once the threat is gone, rejoin the
        // saved patrol line instead of idling at the skirmish position.
        u.target={...(u.patrol.towardDestination?u.patrol.destination:u.patrol.origin)}
      }
      if(u.type==='b2'&&u.nuclearBombLoaded&&u.attackMove&&u.target&&u.nuclearCountdown===undefined){
        const aim={...u.target}
        if(this.move(u,aim,dt,stat.range)){
          const targetTeam=this.buildings.filter(building=>building.type==='hq'&&building.hp>0).sort((a,b)=>D(a,aim)-D(b,aim)||a.team-b.team)[0]?.team
          if(targetTeam!==undefined){u.nuclearCountdown=10;u.nuclearTargetTeam=targetTeam;u.nuclearAim=aim;u.target=airfieldServicePoint??null;u.targetId=null;u.attackMove=false;this.events.push({type:'nuclear-global-alert',countdownSeconds:10,message:'全圖核警報：偵測到 B-2 核打擊倒數，落點情報未公開。'});this.events.push({type:'nuclear-warning',team:targetTeam,x:aim.x,y:aim.y,message:'核彈來襲：10 秒後爆炸，立即派截擊機或防空部隊攔截 B-2！'})}
          else{u.target=null;u.attackMove=false}
        }
        continue
      }
      if(u.target){if(this.move(u,u.target,dt,5)){if(u.patrol){u.patrol.towardDestination=!u.patrol.towardDestination;u.target={...(u.patrol.towardDestination?u.patrol.destination:u.patrol.origin)}}else{u.target=null;u.attackMove=false}}continue}
      if(u.guardPoint&&UNIT[u.type].domain!=='air'&&D(u,u.guardPoint)>16){this.move(u,u.guardPoint,dt,10);continue}
      if(u.guardPoint&&UNIT[u.type].domain==='air'&&!u.airReturning){
        // v1.795（A-4）：無目標守點盤旋亦不得超過武器射程（同上，半徑
        // 超過射程時守點上的目標永遠打不到）；下限仍取轉彎半徑 ×1.15。
        const post=u.guardPoint,range=this.attackRange(u),orbitRadius=Math.min(this.airOrbitRadius(u,Math.max(92,Math.min(170,range*.54))),range),turnRadius=UNIT_TURN_RADIUS[u.type]??230,orbitRate=Math.min(.72,this.movementSpeed(u)*.64/orbitRadius,(UNIT[u.type].speed*MAP_SCALE*this.faction(u.team).mobility)/turnRadius*.68),direction=u.id%2===0?1:-1,angle=this.airOrbitAngle(u,post,direction,(this.time*orbitRate+u.id*.37)*direction)
        this.move(u,{x:reflectWithinBounds(post.x+Math.cos(angle)*orbitRadius,24,WORLD.width-24),y:reflectWithinBounds(post.y+Math.sin(angle)*orbitRadius,24,WORLD.height-24)},dt,0)
        continue
      }
      if(this.tick%4===0&&u.type!=='worker'&&(u.type!=='b2'||u.nuclearBombLoaded)){const radius=u.behavior==='attack'?Math.max(360,range+220):Math.max(130,range+65);const enemy=this.units.filter(v=>v.embarkedOn===null&&(v.shelteredIn===undefined||UNIT[u.type].domain!=='air')&&this.canAttackUnit(u.type,v.type)&&!this.isAlly(v.team,u.team)&&this.isVisible(u.team,v)&&D(v,u)<radius).sort((a,b)=>this.targetScore(u,a)-this.targetScore(u,b)||a.id-b.id)[0];if(enemy)u.targetId=enemy.id}
      if(sortieDuration&&!u.airReturning&&u.nuclearReloadRemaining===undefined){
        // Fixed-wing aircraft keep moving while waiting for another mission
        // or after their current target is destroyed; they never hover in air.
        // v1.794（A-3）：正在機場補彈的 B-2 除外——補彈只在機場半徑 90
        // 內倒數，待命盤旋（半徑 126）會把它拖出半徑，補彈反覆中斷、
        // 還會觸發返場進場點大繞圈，永遠裝不完；補彈時它算已降落，
        // 與整補時凍結相同，裝完再恢復盤旋。
        u.airHoldPoint??={x:u.x,y:u.y}
        const hold=u.airHoldPoint,orbitRadius=this.airOrbitRadius(u,126),turnRadius=UNIT_TURN_RADIUS[u.type]??230,orbitRate=Math.min(.52,this.movementSpeed(u)*.68/orbitRadius,(UNIT[u.type].speed*MAP_SCALE*this.faction(u.team).mobility)/turnRadius*.7),direction=u.id%2===0?1:-1,angle=this.airOrbitAngle(u,hold,direction,(this.time*orbitRate+u.id*.37)*direction)
        this.move(u,{x:reflectWithinBounds(hold.x+Math.cos(angle)*orbitRadius,30,WORLD.width-30),y:reflectWithinBounds(hold.y+Math.sin(angle)*orbitRadius,30,WORLD.height-30)},dt,0)
      }
    }
    if(this.aiEnabled&&this.nuclearEraEnabled&&this.units.some(unit=>unit.type==='b2'&&unit.nuclearBombLoaded&&unit.nuclearCountdown!==undefined)){
      const responseTeams=[...new Set(this.aiTeams.map(team=>this.alliances[team]))].map(alliance=>this.aiTeams.find(team=>this.alliances[team]===alliance)!)
      for(const team of responseTeams)this.aiRespondToNuclearWarning(team)
    }
    for(const p of this.fairOrder(this.projectiles)){const target=this.units.find(v=>v.id===p.targetId&&v.embarkedOn===null&&(v.shelteredIn===undefined||p.type==='tower'||UNIT[p.type].domain!=='air')&&this.canAttackUnit(p.type,v.type))??this.buildings.find(v=>v.id===p.targetId);if(!target){p.damage=0;continue}const d=D(p,target),step=Math.min(p.speed*dt,d);if(d>0){p.x+=(target.x-p.x)/d*step;p.y+=(target.y-p.y)/d*step}if(p.type==='bomber')p.height=Math.max(0,(p.height??0)-p.speed*.8*dt);if(d<=step+4){if(p.type==='bomber'){
        p.height=0
        const radius=76,impact={x:target.x,y:target.y},victims=[...this.units.filter(unit=>unit.embarkedOn===null&&unit.shelteredIn===undefined&&!this.isAlly(unit.team,p.fromTeam)&&this.canAttackUnit('bomber',unit.type)&&D(unit,impact)<=radius),...this.buildings.filter(building=>D(building,impact)<=radius&&(!this.isAlly(building.team,p.fromTeam)||Boolean(p.demolish&&building.id===p.targetId)))]
        for(const victim of victims)this.damage(victim,p.damage*(1-.42*D(victim,impact)/radius),'bomber',p.fromTeam,Boolean(p.demolish&&victim.id===p.targetId))
        this.effects.push({x:impact.x,y:impact.y,type:'blast',time:.82,maxTime:.82,color:p.fromTeam===0?'#ffc66e':'#f78c68',size:86})
        this.events.push({type:'blast',x:impact.x,y:impact.y,team:p.fromTeam,unitType:'bomber',targetDomain:'land'})
      }else if(p.type==='carrier'){
        const radius=150,impact={x:target.x,y:target.y},victims=[...this.units.filter(unit=>unit.embarkedOn===null&&unit.shelteredIn===undefined&&!this.isAlly(unit.team,p.fromTeam)&&this.canAttackUnit('carrier',unit.type)&&D(unit,impact)<=radius),...this.buildings.filter(building=>!this.isAlly(building.team,p.fromTeam)&&D(building,impact)<=radius)]
        for(const victim of victims)this.damage(victim,p.damage*(1-.5*D(victim,impact)/radius),'carrier',p.fromTeam)
        this.effects.push({x:impact.x,y:impact.y,type:'blast',time:1.45,maxTime:1.45,color:p.fromTeam===0?'#ffd38a':'#ff9978',size:184})
        this.effects.push({x:impact.x,y:impact.y,type:'dust',time:2.05,maxTime:2.05,color:'#6b7779',size:138})
        this.events.push({type:'blast',x:impact.x,y:impact.y,team:p.fromTeam,unitType:'carrier',targetDomain:'land'})
      }else this.damage(target,p.damage,p.type,p.fromTeam,Boolean(p.demolish));p.damage=0}}
    this.projectiles=this.projectiles.filter(p=>p.damage>0)
    for(const e of this.effects)e.time-=dt
    this.effects=this.effects.filter(e=>e.time>0)
    const dead=this.buildings.filter(b=>b.hp<=0)
    for(const building of dead)if(building.queue.length){const returnedNuclearBomb=building.queue.some(queued=>queued.type==='b2'&&queued.nuclearBombLoaded);for(const queued of building.queue){const ratio=clamp(queued.remaining/TRAIN_TIME[queued.type],0,1);for(const resource of Object.keys(UNIT[queued.type].cost) as Resource[])this.wallets[building.team][resource]+=Math.floor(UNIT[queued.type].cost[resource]*ratio*.75);if(queued.type==='b2'&&queued.nuclearBombLoaded)this.nuclearWarheads[building.team]=Math.min(9,this.nuclearWarheads[building.team]+1)}this.events.push({type:'warning',team:building.team,message:`${BUILDING_NAMES[building.type]}遭摧毀，訓練中斷並返還未完成材料的 75%。${returnedNuclearBomb?'預留核彈已返還。':''}`})}
    for(const shelter of dead.filter(building=>building.type==='shelter'))for(const [index,unit] of this.units.filter(unit=>unit.shelteredIn===shelter.id).entries()){delete unit.shelteredIn;unit.hp=Math.max(1,unit.hp-35);const angle=index/8*Math.PI*2;unit.x=shelter.x+Math.cos(angle)*68;unit.y=shelter.y+Math.sin(angle)*68}
    for(const b of dead){
      const radius=BUILDING[b.type].radius
      this.effects.push({x:b.x,y:b.y,type:'blast',time:1.35,maxTime:1.35,color:'#ffc47f',size:radius*2.1})
      this.effects.push({x:b.x,y:b.y+radius*.18,type:'dust',time:2.8,maxTime:2.8,color:'#796d5c',size:radius*2.8})
      this.effects.push({x:b.x-radius*.42,y:b.y-radius*.18,type:'blast',time:.48,maxTime:.48,color:'#e7b973',size:radius*.9})
      this.effects.push({x:b.x+radius*.38,y:b.y+radius*.2,type:'blast',time:.62,maxTime:.62,color:'#d9a66b',size:radius*.8})
      this.emit('blast',b.x,b.y,b.team===0?1:0)
    }
    const sunkenShips=new Set(this.units.filter(unit=>unit.type==='transport'&&unit.hp<=0).map(unit=>unit.id))
    // v1.788（20 項）：戰損的艦載機不立即重生，進航母整補佇列
    // 30 秒後重建；航母本身也沉沒時不重建。
    for(const plane of this.units.filter(unit=>unit.type==='carrier-plane'&&unit.hp<=0&&unit.carrierId!==undefined)){
      const carrier=this.units.find(unit=>unit.id===plane.carrierId&&unit.type==='carrier'&&unit.hp>0)
      if(!carrier)continue
      carrier.carrierWingServicing??=[]
      if(carrier.carrierWingServicing.some(entry=>entry.slot===plane.carrierSlot))continue
      if(this.units.some(unit=>unit.type==='carrier-plane'&&unit.hp>0&&unit.carrierId===carrier.id&&unit.carrierSlot===plane.carrierSlot))continue
      carrier.carrierWingServicing.push({slot:plane.carrierSlot??0,remaining:CARRIER_WING_REBUILD_SECONDS})
    }
    this.units=this.units.filter(unit=>alive(unit)&&!(unit.embarkedOn!==null&&sunkenShips.has(unit.embarkedOn)))
    for(const unit of this.units)if(unit.embarkedOn!==null&&!this.units.some(ship=>ship.id===unit.embarkedOn&&ship.type==='transport'))unit.hp=0
    this.units=this.units.filter(alive);this.buildings=this.buildings.filter(alive)
    const resourceBuildingIds=new Set(this.buildings.filter(b=>b.type==='farm'||b.type==='mine'||b.type==='quarry').map(b=>b.id))
    this.nodes=this.nodes.filter(node=>(node.sourceBuildingId===undefined||resourceBuildingIds.has(node.sourceBuildingId))&&(!node.ruinId||node.amount>0))
    for(const building of dead){
      if(this.aiTeams.includes(building.team))this.aiLostBuildings.add(`${building.team}:${building.type}`)
      if(building.type==='hq')continue
      const cost=BUILDING[building.type].cost,bonus=this.hasTech(building.team,'recycling') ? .4 : .25,offsets:Array<[number,number]>=[[-20,-10],[20,-8],[0,15]]
      let index=0
      for(const resource of ['wood','stone','metal','fuel'] as Resource[]){const amount=Math.floor(cost[resource]*bonus);if(amount<=0)continue;const [dx,dy]=offsets[index++%offsets.length];this.nodes.push({id:this.id++,type:resource,x:building.x+dx,y:building.y+dy,amount,maxAmount:amount,ruinId:building.id,ruinBuildingType:building.type})}
      if(this.nodes.some(node=>node.ruinId===building.id))this.events.push({type:'recycle',x:building.x,y:building.y,team:building.team,message:`${BUILDING_NAMES[building.type]}成為廢墟；派拓荒者前往取回剩餘材料`})
    }
    this.selected=new Set([...this.selected].filter(id=>this.units.some(u=>u.id===id)||this.buildings.some(b=>b.id===id)))
    if(dead.some(b=>b.type==='hq')){
      for(const base of dead.filter(b=>b.type==='hq')){this.units=this.units.filter(u=>u.team!==base.team);this.buildings=this.buildings.filter(b=>b.team!==base.team)}
      const aliveTeams=this.factions.map((_,team)=>team).filter(team=>this.buildings.some(b=>b.team===team&&b.type==='hq'))
      const survivingAlliances=[...new Set(aliveTeams.map(team=>this.alliances[team]))]
      if(survivingAlliances.length===1){this.winner=aliveTeams[0] as Team;this.emit('win',undefined,undefined,this.winner);if(this.replayPlayback&&this.tick>=this.replayPlayback.endTick)this.finishReplay();return}
      if(survivingAlliances.length===0){this.draw=true;if(this.replayPlayback&&this.tick>=this.replayPlayback.endTick)this.finishReplay();return}
    }
    const bombers=this.units.filter(unit=>unit.type==='bomber'&&unit.embarkedOn===null&&unit.shelteredIn===undefined)
    const threatenedTeams=this.factions.map((_,i)=>i as Team).filter(team=>bombers.some(bomber=>!this.isAlly(team,bomber.team)&&(this.buildings.some(building=>building.team===team&&D(building,bomber)<520)||this.units.some(unit=>unit.team===team&&unit.type==='worker'&&unit.shelteredIn===undefined&&D(unit,bomber)<520))))
    const threatened=threatenedTeams.length>0
    if(threatened){this.alarmClearClock=0;this.airRaidActive=true;this.alarmClock+=dt;for(const team of threatenedTeams)if(!this.airRaidTeams.has(team)){this.airRaidTeams.add(team);this.events.push({type:'air-raid',team,message:'空襲警報：附近有敵機威脅，請疏散人員！'})}}
    else if(this.airRaidActive){this.alarmClearClock+=dt;if(this.alarmClearClock>=5){for(const team of this.airRaidTeams)this.events.push({type:'air-raid-clear',team,message:'空襲警報解除'});this.airRaidTeams.clear();this.airRaidActive=false;this.alarmClock=0;this.alarmClearClock=0}}
    if(this.aiEnabled){const cadence=this.aiDifficulty==='easy'?10:this.aiDifficulty==='hard'?1:3;this.aiClock+=dt;if(this.aiClock>=cadence){this.aiClock=0;const aiTurnIndex=Math.round(this.time/cadence);const teams=aiTurnIndex%2===0?[...this.aiTeams].reverse():this.aiTeams;for(const team of teams)this.aiTurn(team)}}
    if (this.replayPlayback && this.tick >= this.replayPlayback.endTick) this.finishReplay()
  }
  private aiNuclearDevelopmentPending(team:Team){return this.nuclearEraEnabled&&(this.era[team]<4||!this.units.some(unit=>unit.team===team&&unit.type==='b2'&&unit.nuclearBombLoaded===true)||this.aiNuclearGoalReserve(team)!==null)}
  private aiShouldAssault(team:Team){
    const difficultyTime=this.aiDifficulty==='easy'?1200:this.aiDifficulty==='hard'?480:720
    // Nuclear research and conventional assaults proceed in parallel. Requiring
    // a loaded B-2 before the first attack gave mainland AI an extra ten-minute
    // wait, which made standard matches passive while doing nothing to improve
    // the quality of its eventual assault.
    return this.era[team]>=1&&this.time>difficultyTime
  }
  private aiNuclearThreatensTeam(team:Team,bomber:UnitState){
    if(bomber.nuclearTargetTeam!==undefined)return this.isAlly(team,bomber.nuclearTargetTeam)
    if(bomber.targetId!==null){
      const target=this.units.find(unit=>unit.id===bomber.targetId)??this.buildings.find(building=>building.id===bomber.targetId)
      if(target)return this.isAlly(team,target.team)
    }
    const aim=bomber.nuclearAim??(bomber.attackMove?bomber.target:undefined)
    if(aim){
      const targetTeam=this.buildings.filter(building=>building.type==='hq'&&building.hp>0).sort((a,b)=>D(a,aim)-D(b,aim)||a.team-b.team)[0]?.team
      if(targetTeam!==undefined)return this.isAlly(team,targetTeam)
    }
    return this.factions.length===2
  }
  private aiNuclearStrikeTarget(team:Team,bomber:UnitState){
    const targets=this.buildings.filter(building=>building.type==='hq'&&building.hp>0&&!this.isAlly(team,building.team))
    return targets.sort((a,b)=>{
      const assigned=(target:BuildingState)=>this.units.filter(unit=>unit.id!==bomber.id&&unit.team===team&&unit.type==='b2'&&unit.targetId===target.id).length
      return assigned(a)-assigned(b)||D(bomber,a)-D(bomber,b)||a.id-b.id
    })[0]
  }
  private aiShouldNavalSortie(team:Team){return this.era[team]>=1&&this.time>(this.aiDifficulty==='easy'?660:this.aiDifficulty==='hard'?240:360)}
  private aiShouldAirSortie(team:Team){return this.era[team]>=3&&this.time>(this.aiDifficulty==='easy'?900:this.aiDifficulty==='hard'?360:540)}
  private aiReconPatrol(team:Team,scout:UnitState):PatrolOrder{
    const hq=this.buildings.find(building=>building.team===team&&building.type==='hq'),direction=(hq?.x??WORLD.width/2)<WORLD.width/2?1:-1
    const destination={x:clamp((hq?.x??WORLD.width/2)+direction*Math.min(WORLD.width*.52,1550),45,WORLD.width-45),y:WORLD.height*(scout.id%2 ? .34 : .66)}
    return{origin:{x:scout.x,y:scout.y},destination,towardDestination:true}
  }
  private aiShouldLandOnIsles(team:Team){return this.mapId==='isles'&&this.era[team]>=1&&this.time>(this.aiDifficulty==='easy'?720:this.aiDifficulty==='hard'?180:300)}
  private aiNeedsIslandFoothold(team:Team){
    if(this.mapId!=='isles')return false
    const hq=this.buildings.find(building=>building.team===team&&building.type==='hq')
    if(!hq)return false
    const homeRegion=landRegionAt(this.mapId,hq.x,hq.y)
    if(this.buildings.some(building=>building.team===team&&building.type==='outpost'&&building.hp>0&&landRegionAt(this.mapId,building.x,building.y)!==homeRegion))return false
    return MAPS[this.mapId].islands.some((_,region)=>region!==homeRegion&&this.nodes.some(node=>landRegionAt(this.mapId,node.x,node.y)===region&&(node.amount>0||this.isNaturalRegrowthNode(node))&&!this.inFallout(node))&&!this.buildings.some(building=>building.type==='hq'&&!this.isAlly(team,building.team)&&landRegionAt(this.mapId,building.x,building.y)===region))
  }
  private aiNuclearGoalReserve(team:Team,includeFleetReserve=false):Wallet|null{
    if(!this.nuclearEraEnabled||this.era[team]<4)return null
    const researching=this.researchQueue[team]?.tech
    const hasOrResearching=(tech:TechId)=>this.hasTech(team,tech)||researching===tech
    const hasPlant=this.buildings.some(building=>building.team===team&&building.type==='nuclear-plant'&&building.hp>0)
    const hasMechYard=this.buildings.some(building=>building.team===team&&building.type==='mech-yard'&&building.hp>0)
    const hasAirfield=this.buildings.some(building=>building.team===team&&building.type==='airfield'&&building.hp>0&&building.progress>=1)
    const b2Count=this.units.filter(unit=>unit.team===team&&unit.type==='b2').length+this.buildings.filter(building=>building.team===team).reduce((count,building)=>count+building.queue.filter(item=>item.type==='b2').length,0)
    const reserve:Wallet=empty()
    let hasGoal=false
    const addGoal=(cost:Wallet)=>{hasGoal=true;for(const resource of Object.keys(cost) as Resource[])reserve[resource]+=cost[resource]}
    if(!hasOrResearching('nuclear-engineering'))addGoal(TECHNOLOGIES['nuclear-engineering'].cost)
    else if(!hasPlant)addGoal(BUILDING['nuclear-plant'].cost)
    else{
      const hasNuclearWeapons=hasOrResearching('strategic-nuclear-weapons')
      const hasGiantMechEngineering=hasOrResearching('giant-mech-engineering')
      if(!hasNuclearWeapons)addGoal(TECHNOLOGIES['strategic-nuclear-weapons'].cost)
      if(!hasGiantMechEngineering)addGoal(TECHNOLOGIES['giant-mech-engineering'].cost)
      if(hasNuclearWeapons&&hasAirfield){
        const loadedB2=this.units.some(unit=>unit.team===team&&unit.type==='b2'&&unit.nuclearBombLoaded===true)||this.buildings.some(building=>building.team===team&&building.queue.some(item=>item.type==='b2'&&item.nuclearBombLoaded===true))
        if(this.nuclearWarheads[team]<1&&!this.nuclearBombQueue[team]&&!loadedB2)addGoal(NUCLEAR_BOMB_COST)
        else if(this.nuclearWarheads[team]>0&&b2Count<(includeFleetReserve?AI_NUCLEAR_B2_FLEET_TARGET:1))addGoal(UNIT.b2.cost)
      }
      if(hasGiantMechEngineering){
        if(!hasMechYard)addGoal(BUILDING['mech-yard'].cost)
        else{
          const mechCount=this.units.filter(unit=>unit.team===team&&unit.type==='giant-mech').length+this.buildings.filter(building=>building.team===team).reduce((count,building)=>count+building.queue.filter(item=>item.type==='giant-mech').length,0)
          if(mechCount<1)addGoal(UNIT['giant-mech'].cost)
        }
      }
    }
    return hasGoal?reserve:null
  }
  private aiNeedsArmyTransport(team:Team){
    if(!this.aiShouldLandOnIsles(team)||this.units.some(unit=>unit.team===team&&unit.type==='transport'&&unit.aiArmyTransport))return false
    const count=this.units.filter(unit=>unit.team===team&&unit.type==='transport').length+this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.filter(item=>item.type==='transport').length,0)
    return count<2
  }
  private aiNavalWoodReserve(team:Team,ignoreDock=false,queuedType?:UnitType){
    let reserve=!ignoreDock&&this.era[team]>=1&&!this.buildings.some(building=>building.team===team&&building.type==='dock')?BUILDING.dock.cost.wood:0
    if(this.era[team]<1)return reserve
    // Keep the dock and the first resource transport affordable. Reserving the
    // whole future combat fleet here starves housing and era buildings before
    // naval production runs; combat ships use the wood left after core growth.
    const targets:Array<[UnitType,number]>=[['transport',1]]
    for(const [type,target] of targets){
      const count=this.units.filter(unit=>unit.team===team&&unit.type===type).length+this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.filter(item=>item.type===type).length,0)+(queuedType===type?1:0)
      reserve+=Math.max(0,target-count)*UNIT[type].cost.wood
    }
    return reserve
  }
  private aiSeaRallyPoint(team:Team):Point{
    if(this.mapId==='isles')return{x:WORLD.width/2,y:WORLD.height/2}
    const hq=this.buildings.find(building=>building.type==='hq'&&building.team===team)
    const enemy=this.buildings.filter(building=>building.type==='hq'&&!this.isAlly(building.team,team)).sort((a,b)=>D(hq??{x:WORLD.width/2,y:WORLD.height/2},a)-D(hq??{x:WORLD.width/2,y:WORLD.height/2},b))[0]
    const x=hq&&enemy?(hq.x+enemy.x)/2:WORLD.width/2
    return coastalPoint(this.mapId,{x,y:coastlineAt(this.mapId,x)+100},'sea',55)
  }
  private aiMaintainBuilding(team:Team,type:BuildingType,origin:Point){
    return this.aiBuildBuilding(team,type,origin)
  }
  private aiShelterWorkersFromAir(team:Team,exposedWorkers:UnitState[]){
    const shelters=this.buildings.filter(building=>building.team===team&&building.type==='shelter'&&building.hp>0).sort((a,b)=>a.id-b.id)
    const airThreats=this.units.filter(unit=>unit.hp>0&&unit.type!=='b2'&&UNIT[unit.type].domain==='air'&&unit.embarkedOn===null&&!this.isAlly(unit.team,team)&&this.isVisible(team,unit)&&[...exposedWorkers,...shelters].some(target=>D(unit,target)<700))
    const protectedWorkers=new Set<number>()
    const threatened=exposedWorkers.filter(worker=>!worker.buildingId&&!worker.shelteredIn&&airThreats.some(enemy=>D(worker,enemy)<Math.max(420,UNIT[enemy.type].range+180))).sort((a,b)=>a.id-b.id)
    if(!threatened.length){
      for(const shelter of shelters){
        const occupants=this.units.filter(unit=>unit.team===team&&unit.shelteredIn===shelter.id).sort((a,b)=>a.id-b.id)
        if(occupants.length&&!airThreats.some(enemy=>D(enemy,shelter)<700)){this.evacuateShelter(shelter.id,team);for(const worker of occupants)this.selected.delete(worker.id)}
      }
      return protectedWorkers
    }
    const assigned=new Set<number>()
    for(const shelter of shelters.filter(building=>building.progress>=1)){
      const slots=Math.max(0,8-this.units.filter(unit=>unit.shelteredIn===shelter.id).length)
      if(!slots)continue
      const candidates=threatened.filter(worker=>!assigned.has(worker.id)).sort((a,b)=>D(a,shelter)-D(b,shelter)||a.id-b.id).slice(0,slots)
      if(candidates.length&&this.shelterWorkers(shelter.id,candidates.map(worker=>worker.id),team))for(const worker of candidates){assigned.add(worker.id);protectedWorkers.add(worker.id)}
    }
    const unprotected=threatened.filter(worker=>!assigned.has(worker.id))
    const unfinishedShelter=shelters.find(building=>building.progress<1)
    if(unprotected.length&&shelters.length<3&&!unfinishedShelter){
      const center={x:unprotected.reduce((sum,worker)=>sum+worker.x,0)/unprotected.length,y:unprotected.reduce((sum,worker)=>sum+worker.y,0)/unprotected.length}
      this.aiMaintainBuilding(team,'shelter',this.landSite(center,BUILDING.shelter.radius+34))
      const construction=this.buildings.find(building=>building.team===team&&building.type==='shelter'&&building.progress<1&&building.hp>0)
      if(construction)for(const worker of this.units)if(worker.team===team&&worker.type==='worker'&&worker.buildingId===construction.id)protectedWorkers.add(worker.id)
    }
    return protectedWorkers
  }
  private aiBuildingReserve(team:Team,type:BuildingType):Wallet{
    const reserve:Wallet=empty()
    const nextEra=this.era[team]+1
    const nuclearGoal=this.aiNuclearGoalReserve(team,true)
    // The forge is a prerequisite for nuclear engineering. Do not reserve its
    // metal cost and leave the AI unable to unlock the market when natural
    // metal nodes have run dry.
    const nuclearForgePrerequisite=type==='forge'&&this.nuclearEraEnabled&&this.era[team]>=4&&!this.hasTech(team,'nuclear-engineering')
    const nuclearGoalBuilding=(type==='nuclear-plant'&&this.hasTech(team,'nuclear-engineering')&&!this.buildings.some(building=>building.team===team&&building.type==='nuclear-plant'&&building.progress>=1))||(type==='mech-yard'&&this.hasTech(team,'giant-mech-engineering')&&!this.buildings.some(building=>building.team===team&&building.type==='mech-yard'&&building.progress>=1))
    const nuclearResourceBuilding=!!nuclearGoal&&((type==='quarry'&&this.wallets[team].stone<nuclearGoal.stone)||(type==='mine'&&this.wallets[team].metal<nuclearGoal.metal)||(type==='windfarm'&&this.wallets[team].fuel<nuclearGoal.fuel))
    const nuclearProgressionBuilding=nuclearGoalBuilding||nuclearResourceBuilding||nuclearForgePrerequisite
    const populationHousing=type==='house'
    reserve.wood+=type==='outpost'?0:this.aiNavalWoodReserve(team,type==='dock'||populationHousing)
    const islandFootholdPriority=type==='outpost'&&this.aiNeedsIslandFoothold(team)
    const nuclearPriorityBuilding=nuclearGoalBuilding||nuclearResourceBuilding||nuclearForgePrerequisite||populationHousing||islandFootholdPriority
    if(this.nuclearEraEnabled&&nextEra<=this.maxEra&&!nuclearPriorityBuilding)for(const resource of Object.keys(ERA_COST[nextEra]) as Resource[])reserve[resource]+=ERA_COST[nextEra][resource]
    const airfieldReserved=this.era[team]>=3&&!this.buildings.some(building=>building.team===team&&building.type==='airfield')
    if(type!=='airfield'&&type!=='outpost'&&airfieldReserved&&!nuclearProgressionBuilding)for(const resource of Object.keys(BUILDING.airfield.cost) as Resource[])reserve[resource]+=BUILDING.airfield.cost[resource]
    const armyTransportReserve=type!=='outpost'&&!populationHousing&&this.aiNeedsArmyTransport(team)
    if(type!=='dock'&&armyTransportReserve)for(const resource of Object.keys(UNIT.transport.cost) as Resource[])reserve[resource]+=UNIT.transport.cost[resource]
    if(type!=='outpost'&&!populationHousing&&this.aiNeedsIslandFoothold(team))for(const resource of Object.keys(BUILDING.outpost.cost) as Resource[])reserve[resource]+=BUILDING.outpost.cost[resource]
    if(nuclearGoal&&!nuclearGoalBuilding&&!nuclearForgePrerequisite&&!populationHousing)for(const resource of Object.keys(nuclearGoal) as Resource[]){
      const resourceProduced=type==='mine'&&resource==='metal'||type==='quarry'&&resource==='stone'||type==='windfarm'&&resource==='fuel'
      if(nuclearResourceBuilding&&resourceProduced)continue
      reserve[resource]+=nuclearGoal[resource]
    }
    return reserve
  }
  private aiCanAffordBuilding(team:Team,type:BuildingType){
    const reserve=this.aiBuildingReserve(team,type)
    return (Object.keys(reserve) as Resource[]).every(resource=>this.wallets[team][resource]-BUILDING[type].cost[resource]>=reserve[resource])
  }
  private aiBuildBuilding(team:Team,type:BuildingType,origin:Point){
    const strategicBuilding=type==='nuclear-plant'||type==='mech-yard'
    const eligibleWorker=(unit:UnitState)=>unit.team===team&&unit.type==='worker'&&unit.hp>0&&!unit.buildingId&&!unit.healer&&unit.embarkedOn===null&&unit.boardTargetId===null&&unit.shelteredIn===undefined&&unit.aiRecoveryBuildingId===undefined
    const workers=this.units.filter(unit=>eligibleWorker(unit)&&unit.target===null).sort((a,b)=>D(a,origin)-D(b,origin)||a.id-b.id)
    // Strategic facilities must not stall just because every worker is
    // harvesting. Reassign the nearest gatherers only when idle workers are
    // insufficient, while leaving workers with other active orders alone.
    const constructionWorkers=strategicBuilding?[...this.units.filter(unit=>eligibleWorker(unit)&&unit.harvestId!==null&&!workers.some(worker=>worker.id===unit.id)),...workers].sort((a,b)=>Number(a.harvestId!==null)-Number(b.harvestId!==null)||D(a,origin)-D(b,origin)||a.id-b.id):workers
    const unfinished=this.buildings.find(building=>building.team===team&&building.type===type&&building.progress<1&&building.hp>0)
    if(unfinished){
      const region=landRegionAt(this.mapId,unfinished.x,unfinished.y),assigned=this.units.filter(unit=>unit.buildingId===unfinished.id&&unit.hp>0&&unit.embarkedOn===null).length,slots=Math.max(0,(strategicBuilding?3:1)-assigned)
      const builders=constructionWorkers.filter(worker=>!MAPS[this.mapId].islands.length||landRegionAt(this.mapId,worker.x,worker.y)===region).slice(0,slots)
      for(const worker of builders){worker.buildingId=unfinished.id;worker.target=null;worker.targetId=null;worker.harvestId=null;worker.boardTargetId=null;worker.attackMove=false;delete worker.patrol;delete worker.guardPoint}
      return builders.length>0
    }
    if(!this.aiCanAffordBuilding(team,type)||!constructionWorkers.length)return false
    const hqAnchor=strategicBuilding||type==='tower'?this.buildings.find(building=>building.team===team&&building.type==='hq'):undefined
    const workerRegions=new Set(constructionWorkers.map(worker=>landRegionAt(this.mapId,worker.x,worker.y)))
    const strategicAnchors=strategicBuilding?this.buildings.filter(building=>building.team===team&&building.progress>=1&&building.type!=='hq'&&building.type!=='outpost'&&workerRegions.has(landRegionAt(this.mapId,building.x,building.y))).sort((a,b)=>Math.min(...constructionWorkers.map(worker=>D(worker,a)))-Math.min(...constructionWorkers.map(worker=>D(worker,b)))).slice(0,12).map(building=>({x:building.x,y:building.y})):[]
    const anchors=[origin,...(hqAnchor?[{x:hqAnchor.x,y:hqAnchor.y}]:[]),...((type==='house'||strategicBuilding)?this.buildings.filter(building=>building.team===team&&building.type==='outpost'&&building.progress>=1).map(building=>({x:building.x,y:building.y})):[]),...strategicAnchors]
    for(const anchor of anchors){
      const sites:Point[]=[]
      if(type==='dock')sites.push(coastalPoint(this.mapId,anchor,'land',0))
      else sites.push(anchor)
      const hq=this.buildings.find(building=>building.team===team&&building.type==='hq')
      const direction=hq&&hq.x>WORLD.width/2?-1:1
      const maxRing=type==='house'?10:5
      for(let ring=1;ring<=maxRing;ring++)for(let spoke=0;spoke<8;spoke++){
        const angle=direction===1?(spoke/8)*Math.PI*2:Math.PI-(spoke/8)*Math.PI*2
        const distance=ring*(BUILDING[type].radius+34)
        const point={x:anchor.x+Math.cos(angle)*distance,y:anchor.y+Math.sin(angle)*distance}
        sites.push(type==='dock'?coastalPoint(this.mapId,point,'land',0):this.landSite(point,BUILDING[type].radius+18))
      }
      for(const site of sites){
        if(type==='house'&&this.mapId==='isles'&&landRegionAt(this.mapId,site.x,site.y)!==landRegionAt(this.mapId,anchor.x,anchor.y))continue
        if(type!=='dock'&&this.buildings.some(building=>D(building,site)<BUILDING[type].radius+BUILDING[building.type].radius+42))continue
        if(!this.constructionWorkPoint({type,team,x:site.x,y:site.y},0,1))continue
        const siteWorkers=constructionWorkers.filter(worker=>this.mapId!=='isles'||landRegionAt(this.mapId,worker.x,worker.y)===landRegionAt(this.mapId,site.x,site.y))
        const builders=strategicBuilding?siteWorkers.slice(0,3):siteWorkers.slice(0,1)
        if(builders.length&&!this.buildFailureReason(type,site.x,site.y,team,builders.map(worker=>worker.id)))return this.build(type,site.x,site.y,team,builders.map(worker=>worker.id))
      }
    }
    return false
  }
  private aiTurn(team:Team){
    this.runningAi = true
    const loadedNuclearBombers=this.nuclearEraEnabled?this.units.filter(unit=>unit.hp>0&&!this.isAlly(team,unit.team)&&unit.type==='b2'&&unit.nuclearBombLoaded===true&&this.aiNuclearThreatensTeam(team,unit)):[]
    // Nuclear defense responds to an enemy's actual loaded B-2 threat even
    // before this AI researches its own strategic weapons. Offense research
    // must not be a prerequisite for protecting the faction from a strike.
    const nuclearDefenseReady=this.nuclearEraEnabled&&(this.hasTech(team,'strategic-nuclear-weapons')||loadedNuclearBombers.length>0)
    const interceptorTargetTotal=nuclearDefenseReady?Math.min(18,6*Math.max(1,loadedNuclearBombers.length)):2
    const alliedAiTeams=this.aiTeams.filter(defender=>this.isAlly(team,defender)).sort((a,b)=>a-b)
    const alliedInterceptorCounts=new Map<Team,number>(alliedAiTeams.map(defender=>[defender,
      this.units.filter(unit=>unit.team===defender&&unit.type==='interceptor'&&unit.hp>0).length+
      this.buildings.filter(building=>building.team===defender&&building.type==='airfield'&&building.hp>0&&building.progress>=1).reduce((sum,building)=>sum+building.queue.filter(item=>item.type==='interceptor').length,0)
    ] as const))
    const alliedAiDefenders=alliedAiTeams.filter(defender=>this.buildings.some(building=>building.team===defender&&building.type==='airfield'&&building.hp>0&&building.progress>=1)&&!this.trainFailureReason('interceptor',defender))
    let urgentInterceptorQuota=0
    if(loadedNuclearBombers.length>0&&alliedAiDefenders.length){
      const totalCurrent=[...alliedInterceptorCounts.values()].reduce((sum,count)=>sum+count,0),remaining=Math.max(0,interceptorTargetTotal-totalCurrent),planned=new Map(alliedInterceptorCounts)
      for(let slot=0;slot<remaining;slot++){
        const producer=alliedAiDefenders.reduce<Team|undefined>((best,candidate)=>{
          if(best===undefined)return candidate
          const candidateCount=planned.get(candidate)??0,bestCount=planned.get(best)??0
          return candidateCount<bestCount||candidateCount===bestCount&&candidate<best?candidate:best
        },undefined)
        if(producer===undefined)break
        planned.set(producer,planned.get(producer)!+1)
      }
      urgentInterceptorQuota=Math.max(0,(planned.get(team)??0)-(alliedInterceptorCounts.get(team)??0))
    }
    const interceptorTarget=loadedNuclearBombers.length>0?(alliedInterceptorCounts.get(team)??0)+urgentInterceptorQuota:interceptorTargetTotal
    const unfinishedTypes=[...new Set(this.buildings.filter(building=>building.team===team&&building.hp>0&&building.progress<1).map(building=>building.type))].sort((a,b)=>{
      const priority=(type:BuildingType)=>type==='nuclear-plant'?0:type==='mech-yard'?1:type==='outpost'?2:type==='dock'?3:type==='airfield'?4:5
      return priority(a)-priority(b)
    })
    for(const type of unfinishedTypes){const building=this.buildings.find(item=>item.team===team&&item.type===type&&item.hp>0&&item.progress<1);if(building)this.aiMaintainBuilding(team,type,building)}
    const workers=this.units.filter(u=>u.team===team&&u.type==='worker'&&u.hp>0&&!u.buildingId&&!u.healer&&u.embarkedOn===null&&u.boardTargetId===null&&u.shelteredIn===undefined)
    const exposedWorkers=this.units.filter(unit=>unit.team===team&&unit.type==='worker'&&unit.hp>0&&!unit.healer&&unit.embarkedOn===null&&unit.boardTargetId===null&&unit.shelteredIn===undefined)
    const shelteredByAir=this.aiShelterWorkersFromAir(team,exposedWorkers)
    for(let index=workers.length-1;index>=0;index--)if(shelteredByAir.has(workers[index].id))workers.splice(index,1)
    const visibleWorkerThreats=this.units.filter(unit=>unit.hp>0&&unit.type!=='worker'&&(UNIT[unit.type].domain==='land'||UNIT[unit.type].domain==='air'||UNIT[unit.type].domain==='sea'&&UNIT[unit.type].damage>0)&&unit.embarkedOn===null&&!this.isAlly(unit.team,team)&&this.isVisible(team,unit)).sort((a,b)=>a.id-b.id)
    const evacuatingWorkers=new Set<number>()
    for(const worker of exposedWorkers){
      if(shelteredByAir.has(worker.id))continue
      // v1.763（A-20）：施工中的拓荒者不得因地面威脅逃跑棄工——逃跑會刪掉
      // buildingId，使受威脅據點的防禦塔永遠蓋不完：防禦塔工地位於威脅
      // 方向 152 處、威脅 200 處，建造者從派工起就一直在逃跑半徑（220）
      // 內，每個 aiTurn 被指派、走不到工地又被拉走，實測 36 秒進度只到
      // 0.27、建造者每秒換手一次。防禦塔正是為反制該威脅而建，建造者
      // 留守把塔蓋完（9 秒）才是正確反應；若建造者陣亡，aiBuildBuilding
      // 下個 aiTurn 會為未完工建築重派建造者。採集中的拓荒者仍照常逃跑。
      if(worker.buildingId!==undefined)continue
      const nearby=visibleWorkerThreats.map(enemy=>({enemy,distance:D(worker,enemy),radius:Math.max(UNIT[enemy.type].domain==='sea'?180:220,Math.min(380,UNIT[enemy.type].range+120))})).filter(item=>item.distance<item.radius).sort((a,b)=>a.distance-b.distance||a.enemy.id-b.enemy.id)
      if(!nearby.length){if(worker.target){worker.target=null;worker.targetId=null}continue}
      let fleeX=0,fleeY=0
      for(const {enemy,distance,radius} of nearby){const dx=worker.x-enemy.x,dy=worker.y-enemy.y,length=Math.max(distance,1),weight=(radius-distance)/radius;fleeX+=dx/length*weight;fleeY+=dy/length*weight}
      let magnitude=Math.hypot(fleeX,fleeY)
      if(magnitude<.001){const enemy=nearby[0].enemy,dx=worker.x-enemy.x,dy=worker.y-enemy.y,angle=Math.hypot(dx,dy)>.001?Math.atan2(dy,dx):(worker.id%8)*Math.PI/4;fleeX=Math.cos(angle);fleeY=Math.sin(angle);magnitude=1}
      const escape={x:clamp(worker.x+fleeX/magnitude*210,45,WORLD.width-45),y:clamp(worker.y+fleeY/magnitude*210,45,WORLD.height-45)}
      delete worker.buildingId;worker.harvestId=null;worker.targetId=null;worker.target=this.landSite(escape,36);evacuatingWorkers.add(worker.id)
    }
    for(let index=workers.length-1;index>=0;index--)if(evacuatingWorkers.has(workers[index].id))workers.splice(index,1)
    const nuclearGoal=this.aiNuclearGoalReserve(team,true)
    const eraAdvanceGoal=this.nuclearEraEnabled&&this.era[team]===3&&this.time>360?ERA_COST[4]:null
    const developmentGoal=nuclearGoal??eraAdvanceGoal
    const islandFootholdGoal=this.aiNeedsIslandFoothold(team)?BUILDING.outpost.cost:empty()
    const targetWood=(developmentGoal?.wood??0)+islandFootholdGoal.wood
    const targetStone=(developmentGoal?.stone??0)+islandFootholdGoal.stone
    const needsGoalFood=!!developmentGoal&&this.wallets[team].food<developmentGoal.food
    const needsFoodIncome=needsGoalFood||this.wallets[team].food<600
    const needsGoalWood=targetWood>this.wallets[team].wood
    const needsGoalStone=targetStone>this.wallets[team].stone
    const needsGoalMetal=!!developmentGoal&&this.wallets[team].metal<developmentGoal.metal
    const needsGoalFuel=!!developmentGoal&&this.wallets[team].fuel<developmentGoal.fuel
    const woodGoalDeficit=Math.max(0,targetWood-this.wallets[team].wood)/Math.max(1,targetWood)
    const stoneGoalDeficit=Math.max(0,targetStone-this.wallets[team].stone)/Math.max(1,targetStone)
    const metalGoalDeficit=developmentGoal?Math.max(0,developmentGoal.metal-this.wallets[team].metal)/Math.max(1,developmentGoal.metal):0
    const fuelGoalDeficit=developmentGoal?Math.max(0,developmentGoal.fuel-this.wallets[team].fuel)/Math.max(1,developmentGoal.fuel):0
    const prioritizeWoodGoal=needsGoalWood&&woodGoalDeficit>=Math.max(stoneGoalDeficit,metalGoalDeficit,fuelGoalDeficit)
    const navalWoodReserve=this.aiNavalWoodReserve(team)
    const armyTransportWoodReserve=this.aiNeedsArmyTransport(team)?UNIT.transport.cost.wood:0
    const prepareNuclearFuel=this.nuclearEraEnabled&&this.era[team]===3&&this.time>360
    const woodReserveDeficit=Math.max(0,navalWoodReserve+armyTransportWoodReserve+targetWood-this.wallets[team].wood)
    const baseResourceForRole=(role:number):Resource=>this.era[team]>=3?(role===0?'food':role===1||role===2&&prioritizeWoodGoal?'wood':role===2?'stone':role===3&&(needsGoalFuel||prepareNuclearFuel)?'fuel':role===workers.length-1?'fuel':role===workers.length-2&&needsFoodIncome?'food':role===workers.length-3&&this.wallets[team].food<240&&workers.length>=8?'food':'metal'):this.era[team]>=2&&role===workers.length-1?'fuel':role<2?'food':role===2?'wood':role===3?'stone':'metal'
    const extraWoodLimit=developmentGoal&&(needsGoalStone||needsGoalMetal||needsGoalFuel)&&!prioritizeWoodGoal?1:2
    const extraWoodCount=Math.min(extraWoodLimit,Math.ceil(woodReserveDeficit/360))
    const extraWoodCandidates=workers.map((worker,role)=>({worker,role,base:baseResourceForRole(role)})).filter(({base})=>base==='metal'||base==='stone'&&!needsGoalStone&&this.wallets[team].stone>=300)
    const retainedWoodRoles=extraWoodCandidates.filter(({worker})=>worker.aiResourceTarget==='wood').map(({role})=>role)
    const extraWoodRoles=new Set([...retainedWoodRoles,...extraWoodCandidates.filter(({role})=>!retainedWoodRoles.includes(role)).map(({role})=>role)].slice(0,extraWoodCount))
    const workerResourceTargets=new Map<number,Resource>()
    for(const worker of this.units)if(worker.team===team&&worker.type==='worker'&&worker.aiResourceTarget)workerResourceTargets.set(worker.id,worker.aiResourceTarget)
    const plannedHarvesters=new Map<number,number>()
    for(const worker of workers)if(worker.harvestId)plannedHarvesters.set(worker.harvestId,(plannedHarvesters.get(worker.harvestId)??0)+1)
    for(const u of workers){
      const role=workers.indexOf(u)
      const current=this.nodes.find(n=>n.id===u.harvestId&&(n.amount>0||this.isNaturalRegrowthNode(n)))
      const basePreferred=baseResourceForRole(role)
      const extraStoneRole=this.era[team]>=3?workers.length-4:-1
      const preferred:Resource=woodReserveDeficit>0&&extraWoodRoles.has(role)?'wood':basePreferred
      const targetPreferred:Resource=needsGoalStone&&role===extraStoneRole&&preferred==='metal'?'stone':preferred
      workerResourceTargets.set(u.id,targetPreferred)
      u.aiResourceTarget=targetPreferred
      const region=landRegionAt(this.mapId,u.x,u.y)
      const localNodes=this.nodes.filter(n=>(n.amount>0||this.isNaturalRegrowthNode(n))&&!this.inFallout(n)&&landRegionAt(this.mapId,n.x,n.y)===region)
      const hasOtherStock=localNodes.some(node=>node.type===targetPreferred&&node.amount>0&&node.id!==current?.id)
      if(current?.type===targetPreferred&&!hasOtherStock)continue
      if(current)plannedHarvesters.set(current.id,Math.max(0,(plannedHarvesters.get(current.id)??1)-1))
      u.harvestId=null
      const preferredNodes=localNodes.filter(n=>n.type===targetPreferred&&n.amount>0)
      const replenishingPreferred=localNodes.filter(n=>n.type===targetPreferred&&n.amount<=0&&this.isNaturalRegrowthNode(n))
      const candidates=preferredNodes.length?preferredNodes:replenishingPreferred.length?replenishingPreferred:localNodes.filter(n=>n.amount>0&&(n.type!=='fuel'||this.era[team]>=2))
      const spreadCost=(node:ResourceNode)=>D(u,node)+(plannedHarvesters.get(node.id)??0)*(this.mapId==='isles'?180:90)
      const node=candidates.sort((a,b)=>spreadCost(a)-spreadCost(b)||a.id-b.id)[0];if(node){u.harvestId=node.id;plannedHarvesters.set(node.id,(plannedHarvesters.get(node.id)??0)+1)}
    }
    this.aiExpandIsland(team,workers,workerResourceTargets)
    const canSpendWithoutBlockingEra=(spend:Wallet,priorityTransport=false,priorityNuclear=false,priorityAirforce=false,emergencyNuclearDefense=false,priorityFuelProduction=false,restoreInterceptorDefense=false,spendNuclearGoal=false)=>{
      if(!this.canAfford(team,spend))return false
      const purchasingUnit=Object.entries(UNIT).find(([,spec])=>spec.cost===spend)?.[0] as UnitType|undefined
      const populationCost=purchasingUnit?UNIT[purchasingUnit].pop:0
      const queuedPopulation=this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.reduce((queued,item)=>queued+UNIT[item.type].pop,0),0)
      const queuedMechs=this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.filter(item=>item.type==='giant-mech').length,0)
      const nuclearMechReserve=this.nuclearEraEnabled&&this.era[team]>=4&&this.hasTech(team,'giant-mech-engineering')&&!this.units.some(unit=>unit.team===team&&unit.type==='giant-mech')&&queuedMechs===0?UNIT['giant-mech'].pop:0
      if(populationCost>0&&!priorityNuclear&&this.population(team)+queuedPopulation+populationCost+nuclearMechReserve>this.populationCap(team))return false
      const nextEra=this.era[team]+1
      const reserve=nextEra<=this.maxEra&&!emergencyNuclearDefense?{...ERA_COST[nextEra]}:empty()
      if(priorityFuelProduction&&this.nuclearEraEnabled&&this.era[team]===3)reserve.fuel=0
      if(!priorityTransport&&!priorityNuclear&&this.era[team]>=3&&!this.buildings.some(building=>building.team===team&&building.type==='airfield'))for(const resource of Object.keys(BUILDING.airfield.cost) as Resource[])reserve[resource]+=BUILDING.airfield.cost[resource]
      if(!priorityTransport&&this.aiNeedsArmyTransport(team))for(const resource of Object.keys(UNIT.transport.cost) as Resource[])reserve[resource]+=UNIT.transport.cost[resource]
      if(this.aiNeedsIslandFoothold(team))for(const resource of Object.keys(BUILDING.outpost.cost) as Resource[])reserve[resource]+=BUILDING.outpost.cost[resource]
      const nuclearGoal=this.aiNuclearGoalReserve(team,true)
      if(!priorityNuclear&&!restoreInterceptorDefense&&nuclearGoal)for(const resource of Object.keys(nuclearGoal) as Resource[]){
        const retainedGoalReserve=spendNuclearGoal?Math.max(0,nuclearGoal[resource]-spend[resource]):nuclearGoal[resource]
        if(!(priorityFuelProduction&&resource==='fuel'))reserve[resource]+=retainedGoalReserve
      }
      reserve.wood+=this.aiNavalWoodReserve(team,false,purchasingUnit)
      if(nextEra>3&&!priorityTransport&&!priorityNuclear&&!priorityAirforce){
        for(const [type,target] of [['aircraft',2],['interceptor',interceptorTarget],['bomber',1],['destroyer',1]] as Array<[UnitType,number]>){
          const current=this.units.filter(unit=>unit.team===team&&unit.type===type).length+this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.filter(item=>item.type===type).length,0)
          const missing=Math.max(0,target-current)
          for(const resource of Object.keys(reserve) as Resource[])reserve[resource]+=UNIT[type].cost[resource]*missing
        }
      }
      return (Object.keys(spend) as Resource[]).every(resource=>spend[resource]===0||this.wallets[team][resource]-spend[resource]>=reserve[resource])
    }
    const canSpendReservedNuclearGoal=(spend:Wallet)=>canSpendWithoutBlockingEra(spend,false,false,true,false,false,false,true)
    if(this.nuclearEraEnabled&&this.era[team]>=4&&this.hasTech(team,'strategic-nuclear-weapons')){
      const airfield=this.buildings.filter(building=>building.team===team&&building.type==='airfield'&&building.progress>=1).sort((a,b)=>a.queue.length-b.queue.length||a.id-b.id)[0]
      const b2Count=this.units.filter(unit=>unit.team===team&&unit.type==='b2').length+this.buildings.filter(building=>building.team===team).reduce((count,building)=>count+building.queue.filter(item=>item.type==='b2').length,0)
      const mechQueued=this.buildings.filter(building=>building.team===team).some(building=>building.queue.some(item=>item.type==='giant-mech'))
      const mechStillNeeded=this.hasTech(team,'giant-mech-engineering')&&!this.units.some(unit=>unit.team===team&&unit.type==='giant-mech')&&!mechQueued
      if(airfield&&this.nuclearWarheads[team]>0&&b2Count<AI_NUCLEAR_B2_FLEET_TARGET&&(!mechStillNeeded||canSpendReservedNuclearGoal(UNIT.b2.cost)))this.train('b2',team,airfield.id)
    }
    if(this.era[team]>=3&&this.buildings.some(building=>building.team===team&&building.type==='airfield'&&building.progress>=1)){
      for(const [type,target] of [['aircraft',2],['interceptor',interceptorTarget],['bomber',1],['destroyer',1]] as Array<[UnitType,number]>){
        let current=this.units.filter(unit=>unit.team===team&&unit.type===type).length+this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.filter(item=>item.type===type).length,0)
        const urgentNuclearDefense=type==='interceptor'&&current<interceptorTarget&&loadedNuclearBombers.length>0
        if(urgentNuclearDefense){
          const airfields=this.buildings.filter(building=>building.team===team&&building.type==='airfield'&&building.progress>=1)
          while(current<target){
            const producer=airfields.sort((a,b)=>a.queue.length-b.queue.length||a.id-b.id)[0]
            if(!producer||!canSpendWithoutBlockingEra(UNIT.interceptor.cost,false,true,true,true)||!this.train('interceptor',team,producer.id))break
            current++
          }
        }else if(current<target&&canSpendWithoutBlockingEra(UNIT[type].cost,false,false,true,false,false,type==='interceptor'))this.train(type,team)
      }
    }
    let techOrder=Object.keys(TECHNOLOGIES) as TechId[]
    let nuclearPriority:TechId[]=[]
    let bootstrapTrade:TechId[]=[]
    let bootstrapRenewables:TechId[]=[]
    if(this.nuclearEraEnabled&&this.era[team]>=4){
      nuclearPriority=['nuclear-engineering','strategic-nuclear-weapons','giant-mech-engineering']
      bootstrapTrade=nuclearGoal&&this.wallets[team].metal<nuclearGoal.metal&&!this.hasTech(team,'trade')?['trade']:[]
    }
    bootstrapRenewables=this.nuclearEraEnabled&&this.era[team]>=3&&developmentGoal&&this.wallets[team].fuel<developmentGoal.fuel&&!this.hasTech(team,'renewables')?['renewables']:[]
    if(nuclearPriority.length||bootstrapTrade.length||bootstrapRenewables.length){
      techOrder=[...nuclearPriority,...bootstrapTrade,...bootstrapRenewables,...techOrder.filter(tech=>!nuclearPriority.includes(tech)&&!bootstrapTrade.includes(tech)&&!bootstrapRenewables.includes(tech))]
    }
    for(const tech of techOrder){const spec=TECHNOLOGIES[tech],priorityNuclear=tech==='nuclear-engineering'||tech==='strategic-nuclear-weapons'||tech==='giant-mech-engineering'||bootstrapTrade.includes(tech),priorityFuelProduction=bootstrapRenewables.includes(tech);if(spec.faction&&spec.faction!==this.factions[team])continue;if(this.era[team]>=spec.era&&!this.hasTech(team,tech)&&this.buildings.some(b=>b.team===team&&b.type===spec.building&&b.progress>=1)&&canSpendWithoutBlockingEra(spec.cost,false,priorityNuclear,false,false,priorityFuelProduction))this.research(tech,team)}
    const difficultyDelay=this.aiDifficulty==='easy'?90:0
    const eraPace=this.aiDifficulty==='hard'?.78:1
    const keepsIslandFoothold=(cost:Wallet)=>!this.aiNeedsIslandFoothold(team)||(Object.keys(BUILDING.outpost.cost) as Resource[]).every(resource=>this.wallets[team][resource]-cost[resource]>=BUILDING.outpost.cost[resource])
    if(this.time>65*eraPace+difficultyDelay&&this.era[team]<1&&keepsIslandFoothold(ERA_COST[1]))this.advance(team)
    if(this.time>150*eraPace+difficultyDelay&&this.era[team]<2&&keepsIslandFoothold(ERA_COST[2]))this.advance(team)
    if(this.time>270*eraPace+difficultyDelay&&this.era[team]<3&&keepsIslandFoothold(ERA_COST[3]))this.advance(team)
    if(this.nuclearEraEnabled&&this.time>480*eraPace+difficultyDelay&&this.era[team]<4&&keepsIslandFoothold(ERA_COST[4]))this.advance(team)
    const ai=this.units.filter(u=>u.team===team),hq=this.buildings.find(b=>b.team===team&&b.type==='hq')
    if(!hq)return
    const committedUnitCount=(types:readonly UnitType[])=>ai.filter(unit=>types.includes(unit.type)).length+this.buildings.filter(building=>building.team===team).reduce((count,building)=>count+building.queue.filter(item=>types.includes(item.type)).length,0)
    const queuedWorkers=this.buildings.filter(b=>b.team===team).reduce((count,b)=>count+b.queue.filter(q=>q.type==='worker').length,0)
    const baseWorkerTarget=this.era[team]>=3?(this.nuclearEraEnabled?10:8):6
    const scarceEconomyResources=[this.wallets[team].food<600,this.wallets[team].wood<navalWoodReserve+280,this.wallets[team].stone<260,this.wallets[team].metal<320,this.era[team]>=2&&this.wallets[team].fuel<180].filter(Boolean).length
    const difficultyWorkerBonus=this.aiDifficulty==='hard'?3:this.aiDifficulty==='easy'?-1:0
    const workerTarget=Math.max(4,baseWorkerTarget+difficultyWorkerBonus+(scarceEconomyResources>=4?2:scarceEconomyResources>=2?1:0))
    if(ai.filter(u=>u.type==='worker'&&!u.healer).length+queuedWorkers<workerTarget&&canSpendWithoutBlockingEra(UNIT.worker.cost))this.train('worker',team)
    const direction=hq.x<WORLD.width/2?1:-1
    const defenseSites=this.buildings.filter(building=>building.team===team&&building.hp>0&&building.progress>=.65&&['hq','outpost','dock','mine','quarry','airfield','nuclear-plant','mech-yard'].includes(building.type))
    const nearbyDefenseThreat=this.units.filter(unit=>unit.hp>0&&unit.type!=='worker'&&unit.type!=='b2'&&unit.embarkedOn===null&&UNIT[unit.type].damage>0&&(UNIT[unit.type].domain==='land'||UNIT[unit.type].domain==='sea'||UNIT[unit.type].domain==='air')&&!this.isAlly(unit.team,team)&&this.isVisible(team,unit)).flatMap(unit=>defenseSites.map(building=>({unit,building,distance:D(building,unit)}))).filter(item=>{
      const domain=UNIT[item.unit.type].domain,siteRadius=item.building.type==='hq'?520:390+BUILDING[item.building.type].radius*.35
      const weaponRadius=domain==='land'?siteRadius:Math.max(domain==='sea'?210:260,UNIT[item.unit.type].range+(domain==='sea'?110:150))
      return item.distance<Math.min(siteRadius,weaponRadius)
    }).sort((a,b)=>a.distance-b.distance||a.unit.id-b.unit.id||a.building.id-b.building.id)[0]
    const nearbyEnemy=nearbyDefenseThreat?.unit
    const threatenedSite=nearbyDefenseThreat?.building??hq
    const ownedTowers=this.buildings.filter(building=>building.team===team&&building.type==='tower'&&building.hp>0)
    const defenseTowerTarget=this.aiDifficulty==='hard'?3:1
    const towersAtThreatenedSite=ownedTowers.filter(building=>D(building,threatenedSite)<BUILDING.tower.radius+BUILDING[threatenedSite.type].radius+250).length
    if(this.era[team]>=1&&nearbyEnemy&&towersAtThreatenedSite<defenseTowerTarget){
      const angle=Math.atan2(nearbyEnemy.y-threatenedSite.y,nearbyEnemy.x-threatenedSite.x),distance=BUILDING[threatenedSite.type].radius+BUILDING.tower.radius+65
      const builder=this.units.filter(unit=>unit.team===team&&unit.type==='worker'&&unit.hp>0&&!unit.buildingId&&!unit.healer&&unit.embarkedOn===null&&unit.shelteredIn===undefined&&landRegionAt(this.mapId,unit.x,unit.y)===landRegionAt(this.mapId,threatenedSite.x,threatenedSite.y)).sort((a,b)=>D(a,threatenedSite)-D(b,threatenedSite)||a.id-b.id)[0]
      if(builder){builder.target=null;builder.targetId=null;builder.harvestId=null;builder.boardTargetId=null;builder.attackMove=false;delete builder.patrol;delete builder.guardPoint}
      this.aiMaintainBuilding(team,'tower',{x:threatenedSite.x+Math.cos(angle)*distance,y:threatenedSite.y+Math.sin(angle)*distance})
    }
    // Restore nuclear metal income before optional buildings and army
    // production can occupy the remaining workers in a resource-starved game.
    const nuclearMetalGoal=this.nuclearEraEnabled&&this.era[team]>=4?this.aiNuclearGoalReserve(team,true):null
    if(nuclearMetalGoal&&this.wallets[team].metal<nuclearMetalGoal.metal){
      const target=Math.max(300,nuclearMetalGoal.metal-BUILDING.mine.cost.metal)
      const owned=this.buildings.filter(building=>building.team===team&&building.type==='mine').length
      const desired=nuclearMetalGoal.metal?2:1
      if(this.wallets[team].metal<target&&owned<desired){
        const veins=this.nodes.filter(node=>node.type==='metal'&&node.sourceBuildingId===undefined&&node.ruinId===undefined&&!this.inFallout(node)).sort((a,b)=>D(hq,a)-D(hq,b)||a.id-b.id)
        for(const vein of veins)if(this.aiMaintainBuilding(team,'mine',vein))break
      }
    }
    const housing=this.buildings.filter(b=>b.team===team&&b.type==='house')
    const queuedPopulation=this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.reduce((queued,item)=>queued+UNIT[item.type].pop,0),0)
    const housingReserve=this.nuclearEraEnabled&&this.era[team]>=4?12:this.era[team]>=3?5:4
    if(this.population(team)+queuedPopulation+housingReserve>=this.populationCap(team)&&!housing.some(b=>b.progress<1)){
      const offset=140+(housing.length%3)*82
      const houseX=clamp(hq.x-direction*offset,45,WORLD.width-45),house=this.landSite({x:houseX,y:hq.y+120+(housing.length>=3?100:0)},BUILDING.house.radius+35)
      this.aiMaintainBuilding(team,'house',house)
    }
    const farms=this.buildings.filter(b=>b.team===team&&b.type==='farm').length
    const foodFarmTarget=Math.min(5,2+(this.era[team]>=2?1:0)+(this.era[team]>=3?1:0)+(this.wallets[team].food<240?1:0))
    if(farms<foodFarmTarget)this.aiMaintainBuilding(team,'farm',{x:hq.x-direction*(130+farms*115),y:hq.y+180+farms*55})
    const churches=this.buildings.filter(building=>building.team===team&&building.type==='church'&&building.hp>0)
    const uncoveredWounded=ai.filter(unit=>unit.hp>0&&!unit.healer&&unit.type!=='worker'&&unit.embarkedOn===null&&unit.shelteredIn===undefined&&unit.hp/unit.maxHp<.72&&!churches.some(church=>church.progress>=1&&D(unit,church)<=230))
    if(churches.length<2&&(uncoveredWounded.length>=3||uncoveredWounded.some(unit=>unit.hp/unit.maxHp<.28))){
      const recoverySite={x:uncoveredWounded.reduce((sum,unit)=>sum+unit.x,0)/uncoveredWounded.length,y:uncoveredWounded.reduce((sum,unit)=>sum+unit.y,0)/uncoveredWounded.length}
      this.aiMaintainBuilding(team,'church',this.landSite(recoverySite,BUILDING.church.radius+28))
    }
    for(const unit of ai){
      if(unit.aiRecoveryBuildingId!==undefined){
        const recovery=this.buildings.find(building=>building.id===unit.aiRecoveryBuildingId&&building.team===team&&building.type==='church'&&building.hp>0)
        if(unit.hp/unit.maxHp>=.72||!recovery){delete unit.aiRecoveryBuildingId;delete unit.guardPoint;if(unit.behavior==='defense'){unit.behavior='attack';unit.targetId=null;unit.target=null}}
        else if(!unit.guardPoint){const angle=Math.atan2(unit.y-recovery.y,unit.x-recovery.x),distance=BUILDING.church.radius+this.collisionRadius(unit)+32;unit.guardPoint={x:recovery.x+Math.cos(angle)*distance,y:recovery.y+Math.sin(angle)*distance}}
      }else if(unit.hp>0&&unit.type!=='worker'&&unit.type!=='transport'&&UNIT[unit.type].domain==='land'&&unit.hp/unit.maxHp<.28){
        const recovery=churches.filter(building=>building.hp>0).sort((a,b)=>D(unit,a)-D(unit,b)||a.id-b.id)[0]
        if(recovery){unit.aiRecoveryBuildingId=recovery.id;const angle=Math.atan2(unit.y-recovery.y,unit.x-recovery.x),distance=BUILDING.church.radius+this.collisionRadius(unit)+32;unit.guardPoint={x:recovery.x+Math.cos(angle)*distance,y:recovery.y+Math.sin(angle)*distance};unit.behavior='defense';unit.attackMove=false;delete unit.patrol;unit.targetId=null;unit.target={...unit.guardPoint}}
      }
    }
    // Preserve the newly unlocked cavalry producer before optional early-era
    // barracks/range expansion spends the wood reserved for the dock.
    if(this.era[team]>=1&&!this.buildings.some(b=>b.team===team&&b.type==='stable'))this.aiMaintainBuilding(team,'stable',{x:hq.x+direction*260,y:hq.y+35})
    if(!this.buildings.some(building=>building.team===team&&building.type==='barracks'))this.aiMaintainBuilding(team,'barracks',{x:hq.x+direction*165,y:hq.y-115})
    if(!this.buildings.some(building=>building.team===team&&building.type==='range'))this.aiMaintainBuilding(team,'range',{x:hq.x+direction*155,y:hq.y+105})
    const mineTarget=Math.max(300,(nuclearGoal?.metal??0)-BUILDING.mine.cost.metal)
    const ownedMines=this.buildings.filter(building=>building.team===team&&building.type==='mine').length
    const desiredMines=nuclearGoal?.metal?2:this.era[team]>=2&&this.wallets[team].metal<420?2:1
    const urgentMetalShortage=this.era[team]>=2&&this.wallets[team].metal<420
    if((this.wallets[team].metal<mineTarget||urgentMetalShortage)&&ownedMines<desiredMines){
      const veins=this.nodes.filter(node=>node.type==='metal'&&node.sourceBuildingId===undefined&&node.ruinId===undefined&&!this.inFallout(node)).sort((a,b)=>D(hq,a)-D(hq,b)||a.id-b.id)
      for(const vein of veins)if(this.aiMaintainBuilding(team,'mine',vein))break
    }
    const quarryTarget=Math.max(240,(nuclearGoal?.stone??0)-BUILDING.quarry.cost.stone)
    const ownedQuarries=this.buildings.filter(building=>building.team===team&&building.type==='quarry').length
    const desiredQuarries=this.era[team]>=2&&this.wallets[team].stone<360?2:1
    if(this.wallets[team].stone<quarryTarget&&ownedQuarries<desiredQuarries){
      const deposits=this.nodes.filter(node=>node.type==='stone'&&node.sourceBuildingId===undefined&&node.ruinId===undefined&&!this.inFallout(node)).sort((a,b)=>D(hq,a)-D(hq,b)||a.id-b.id)
      for(const deposit of deposits)if(this.aiMaintainBuilding(team,'quarry',deposit))break
    }
    if(committedUnitCount(['infantry','archer'])<24){if(canSpendWithoutBlockingEra(UNIT.infantry.cost))this.train('infantry',team);if(this.tick%3===0&&committedUnitCount(['infantry','archer'])<24&&canSpendWithoutBlockingEra(UNIT.archer.cost))this.train('archer',team)}
    if(this.era[team]>=1&&committedUnitCount(['cavalry'])<30&&canSpendWithoutBlockingEra(UNIT.cavalry.cost))this.train('cavalry',team)
    if(this.era[team]>=2&&!this.buildings.some(b=>b.team===team&&b.type==='forge'))this.aiMaintainBuilding(team,'forge',{x:hq.x+direction*270,y:hq.y-205})
    if(this.hasTech(team,'renewables')&&this.buildings.filter(b=>b.team===team&&b.type==='windfarm').length<2){const count=this.buildings.filter(b=>b.team===team&&b.type==='windfarm').length;this.aiMaintainBuilding(team,'windfarm',{x:hq.x-direction*(300+count*85),y:hq.y-255-count*50})}
    if(this.nuclearEraEnabled&&this.era[team]>=4&&this.hasTech(team,'nuclear-engineering')&&!this.buildings.some(b=>b.team===team&&b.type==='nuclear-plant'))this.aiMaintainBuilding(team,'nuclear-plant',{x:hq.x-direction*130,y:hq.y+130})
    if(this.nuclearEraEnabled&&this.era[team]>=4&&this.hasTech(team,'giant-mech-engineering')&&!this.buildings.some(b=>b.team===team&&b.type==='mech-yard'))this.aiMaintainBuilding(team,'mech-yard',{x:hq.x+direction*130,y:hq.y+130})
    if(this.nuclearEraEnabled&&this.era[team]>=4&&this.hasTech(team,'giant-mech-engineering')){const mechCount=ai.filter(unit=>unit.type==='giant-mech').length+this.buildings.filter(building=>building.team===team).reduce((count,building)=>count+building.queue.filter(item=>item.type==='giant-mech').length,0);if(mechCount<1)this.train('giant-mech',team)}
    if(this.nuclearEraEnabled&&this.era[team]>=4&&this.hasTech(team,'strategic-nuclear-weapons')){
      const airfields=this.buildings.filter(building=>building.team===team&&building.type==='airfield'&&building.progress>=1)
      if(airfields.length&&this.nuclearWarheads[team]<1&&!this.nuclearBombQueue[team]&&this.canAfford(team,NUCLEAR_BOMB_COST))this.manufactureNuclearBomb(team)
      if(airfields.length){
        const nuclearPlant=this.buildings.filter(building=>building.team===team&&building.type==='nuclear-plant'&&building.progress>=1).sort((a,b)=>D(hq,a)-D(hq,b))[0]
        const posts=[airfields[0],nuclearPlant??hq].map((building,index)=>({x:building.x+(index===0?0:direction)*(BUILDING[building.type].radius+190),y:building.y+(index===0?BUILDING.airfield.radius+80:0)}))
        const defenders=ai.filter(unit=>unit.type==='interceptor'&&unit.hp>0).sort((a,b)=>a.id-b.id)
        const activeBomber=(unit:UnitState|undefined)=>unit?.type==='b2'&&unit.nuclearBombLoaded===true&&unit.nuclearCountdown!==undefined&&unit.nuclearCountdown>0
        const postCounts=posts.map(()=>0),postByUnit=new Map<number,number>()
        // Preserve an established line while replacement aircraft arrive.
        // Re-splitting the full ID-sorted list on every production tick moves
        // already stationed defenders between posts as the roster grows.
        for(const unit of defenders){
          if(!unit.guardPoint)continue
          const existingPost=posts.map((post,index)=>({index,distance:D(unit.guardPoint!,post)})).sort((a,b)=>a.distance-b.distance||a.index-b.index)[0]
          if(existingPost&&existingPost.distance<=80){postByUnit.set(unit.id,existingPost.index);postCounts[existingPost.index]++}
        }
        defenders.forEach(unit=>{
          let postIndex=postByUnit.get(unit.id)
          if(postIndex===undefined){
            postIndex=posts.map((post,index)=>({index,count:postCounts[index],distance:D(unit,post)})).sort((a,b)=>a.count-b.count||a.distance-b.distance||a.index-b.index)[0]?.index??0
            postByUnit.set(unit.id,postIndex);postCounts[postIndex]++
          }
          const post=posts[postIndex]
          unit.behavior='defense';unit.attackMove=false;delete unit.patrol;unit.guardPoint={...post}
          if(activeBomber(this.units.find(enemy=>enemy.id===unit.targetId)))return
          unit.targetId=null
          if(D(unit,post)>80)unit.target={...post};else unit.target=null
        })
      }
    }
    if(this.hasTech(team,'trade')||this.mapId==='isles'){
      const marketUnlocked=this.hasTech(team,'trade')
      const nuclearEconomy=this.nuclearEraEnabled&&this.era[team]>=4
      const nuclearGoal=nuclearEconomy?this.aiNuclearGoalReserve(team,true):null
      const eraAdvanceGoal=this.nuclearEraEnabled&&this.era[team]===3&&this.time>360?ERA_COST[4]:null
      const developmentGoal=nuclearGoal??eraAdvanceGoal
      const metalReserve=developmentGoal?.metal??80
      const fuelReserve=developmentGoal?.fuel??50
      const tradeReserve:Wallet=empty()
      const nextEra=this.era[team]+1
      if(nextEra<=this.maxEra)for(const resource of Object.keys(ERA_COST[nextEra]) as Resource[])tradeReserve[resource]+=ERA_COST[nextEra][resource]
      if(nuclearGoal)for(const resource of Object.keys(nuclearGoal) as Resource[])tradeReserve[resource]+=nuclearGoal[resource]
      tradeReserve.wood+=this.aiNavalWoodReserve(team)
      if(this.era[team]>=3&&!this.buildings.some(building=>building.team===team&&building.type==='airfield'))for(const resource of Object.keys(BUILDING.airfield.cost) as Resource[])tradeReserve[resource]+=BUILDING.airfield.cost[resource]
      if(this.aiNeedsIslandFoothold(team))for(const resource of Object.keys(BUILDING.outpost.cost) as Resource[])tradeReserve[resource]+=BUILDING.outpost.cost[resource]
      const foodMetalReserve=nuclearGoal?tradeReserve.food:Math.max(420,tradeReserve.food)
      if(marketUnlocked&&this.wallets[team].metal<metalReserve&&this.wallets[team].food-180>=foodMetalReserve)this.trade('food-metal',team)
      if(marketUnlocked&&this.wallets[team].fuel<fuelReserve&&this.wallets[team].wood-180>=tradeReserve.wood)this.trade('wood-energy',team)
      const woodImportCost=marketUnlocked?160:240,baseWoodImportAmount=marketUnlocked?100:120
      const navalWoodTargets:Array<[UnitType,number]>=[['transport',this.aiShouldLandOnIsles(team)?2:1],['gunboat',2],['fastboat',2],['warship',3],['destroyer',1],['armoredship',1],['carrier',1]]
      const nextHullWoodNeed=navalWoodTargets.filter(([type,target])=>this.era[team]>=UNIT[type].era&&this.units.filter(unit=>unit.team===team&&unit.type===type&&unit.hp>0).length+this.buildings.filter(building=>building.team===team).reduce((count,building)=>count+building.queue.filter(item=>item.type===type).length,0)<target).reduce((need,[type])=>Math.max(need,UNIT[type].cost.wood),0)
      const woodImportAmount=Math.max(baseWoodImportAmount,nextHullWoodNeed)
      if(this.wallets[team].wood<tradeReserve.wood+woodImportAmount){
        if(this.wallets[team].metal-woodImportCost>=Math.max(tradeReserve.metal,metalReserve))this.trade('metal-wood',team)
        else if(this.wallets[team].food-(marketUnlocked?300:500)>=Math.max(420,tradeReserve.food))this.trade('food-wood',team)
      }
    }
    if(this.era[team]===2&&committedUnitCount(['cannon'])<35&&canSpendWithoutBlockingEra(UNIT.cannon.cost))this.train('cannon',team)
    if(this.era[team]>=2&&this.buildings.some(building=>building.team===team&&building.type==='forge'&&building.progress>=1)){
      const observers=alliedAiTeams.length?alliedAiTeams:[team]
      const enemyAir=this.units.filter(unit=>unit.hp>0&&!this.isAlly(unit.team,team)&&UNIT[unit.type].domain==='air'&&observers.some(observer=>this.isVisible(observer,unit))).length
      const aaCount=this.units.filter(unit=>alliedAiTeams.includes(unit.team)&&unit.type==='aa-vehicle'&&unit.hp>0).length+this.buildings.filter(building=>alliedAiTeams.includes(building.team)&&building.hp>0).reduce((n,building)=>n+building.queue.filter(item=>item.type==='aa-vehicle').length,0)
      const responseRatio=this.aiDifficulty==='hard'?2:this.aiDifficulty==='standard'?1.25:.75,responseCap=this.aiDifficulty==='hard'?8:this.aiDifficulty==='standard'?4:2,aaTarget=Math.min(responseCap,Math.ceil(enemyAir*responseRatio))
      if(aaCount<aaTarget&&canSpendWithoutBlockingEra(UNIT['aa-vehicle'].cost))this.train('aa-vehicle',team)
    }
    const visibleHostiles=this.units.filter(unit=>unit.hp>0&&unit.embarkedOn===null&&!this.isAlly(unit.team,team)&&alliedAiTeams.some(observer=>this.isVisible(observer,unit)))
    if(visibleHostiles.length){
      const counterTypes:UnitType[]=['infantry','archer','cavalry','cannon','gunboat','warship','destroyer','interceptor']
      const responseRatio=this.aiDifficulty==='hard' ? 1.7 : this.aiDifficulty==='standard' ? 1 : 0.5,responseCap=this.aiDifficulty==='hard'?7:5
      const choices=counterTypes.map(type=>{
        const producerAvailable=this.buildings.some(building=>building.team===team&&building.type===UNIT[type].home&&building.hp>0&&building.progress>=1)
        if(this.era[team]<UNIT[type].era||!producerAvailable)return null
        const count=this.units.filter(unit=>alliedAiTeams.includes(unit.team)&&unit.type===type&&unit.hp>0).length+this.buildings.filter(building=>alliedAiTeams.includes(building.team)&&building.hp>0).reduce((sum,building)=>sum+building.queue.filter(item=>item.type===type).length,0)
        const counterValue=visibleHostiles.reduce((sum,enemy)=>sum+Math.max(0,(COUNTERS[type][enemy.type]??1)-1),0)
        // v1.767（A-19）：擴編與否只看「有沒有克制關係」（counterValue>0），
        // 再由 target（需求比例×上限）決定補到幾名。舊的 score>.6 門檻
        // （score=counterValue-count*.7）會在需求目標之前先截斷擴編：
        // 實測 10 名遠處騎兵只補 3 名步兵（目標 5）、6 名步兵只補 3 名
        // 弓兵（目標 4）、2 名遠處騎兵完全不補（目標 1），1.7 比例與
        // 7 名上限只在特大威脅或騎兵近襲時才生效。score 仍留作排序依據。
        return{type,count,counterValue,score:counterValue-count*.7,target:Math.min(responseCap,Math.max(1,Math.ceil(counterValue*responseRatio)))}
      }).filter((choice):choice is {type:UnitType;count:number;counterValue:number;score:number;target:number}=>choice!==null).sort((a,b)=>b.score-a.score||counterTypes.indexOf(a.type)-counterTypes.indexOf(b.type))
      const immediateCavalryThreat=this.aiDifficulty==='hard'&&visibleHostiles.some(enemy=>enemy.type==='cavalry'&&D(hq,enemy)<520)
      const responseChoices=immediateCavalryThreat?[...choices].sort((a,b)=>Number(b.type==='infantry')-Number(a.type==='infantry')||b.score-a.score):choices
      const response=responseChoices.find(choice=>{
        const target=immediateCavalryThreat?Math.min(responseCap,Math.max(choice.target,choice.count+1)):choice.target
        const affordable=immediateCavalryThreat?this.canAfford(team,UNIT[choice.type].cost):canSpendWithoutBlockingEra(UNIT[choice.type].cost)
        return (immediateCavalryThreat||choice.counterValue>0)&&choice.count<target&&affordable
      })
      if(response)this.train(response.type,team)
    }
    if(this.era[team]>=1&&!this.buildings.some(b=>b.team===team&&b.type==='dock'))this.aiMaintainBuilding(team,'dock',{x:hq.x+direction*55,y:hq.y})
    const transportCount=ai.filter(u=>u.type==='transport').length+this.buildings.filter(b=>b.team===team).reduce((count,b)=>count+b.queue.filter(q=>q.type==='transport').length,0)
    const queuedNavalCount=(type:UnitType)=>ai.filter(unit=>unit.type===type).length+this.buildings.filter(building=>building.team===team).reduce((count,building)=>count+building.queue.filter(item=>item.type===type).length,0)
    const transportTarget=this.aiShouldLandOnIsles(team)?2:1
    if(this.era[team]>=1&&transportCount<transportTarget&&canSpendWithoutBlockingEra(UNIT.transport.cost,true))this.train('transport',team)
    if(this.aiShouldLandOnIsles(team)){
      const transports=ai.filter(unit=>unit.type==='transport').sort((a,b)=>a.id-b.id)
      if(transports.length>=2){
        const armyTransport=transports.find(unit=>unit.aiArmyTransport)??transports.at(-1)!
        for(const transport of transports)if(transport===armyTransport)transport.aiArmyTransport=true;else delete transport.aiArmyTransport
      }
    }
    if(this.era[team]>=1&&transportCount>0&&queuedNavalCount('gunboat')<2&&canSpendWithoutBlockingEra(UNIT.gunboat.cost))this.train('gunboat',team)
    if(this.era[team]>=1&&transportCount>0&&queuedNavalCount('fastboat')<2&&canSpendWithoutBlockingEra(UNIT.fastboat.cost))this.train('fastboat',team)
    if(this.era[team]>=2&&queuedNavalCount('warship')<3&&canSpendWithoutBlockingEra(UNIT.warship.cost))this.train('warship',team)
    if(this.era[team]>=3&&queuedNavalCount('destroyer')<1&&canSpendWithoutBlockingEra(UNIT.destroyer.cost))this.train('destroyer',team)
    if(this.era[team]>=3&&queuedNavalCount('armoredship')<1&&canSpendWithoutBlockingEra(UNIT.armoredship.cost))this.train('armoredship',team)
    if(this.era[team]>=4&&queuedNavalCount('carrier')<1&&canSpendWithoutBlockingEra(UNIT.carrier.cost))this.train('carrier',team)
    if(this.era[team]>=3&&!this.buildings.some(b=>b.team===team&&b.type==='airfield'))this.aiMaintainBuilding(team,'airfield',{x:hq.x+direction*315,y:hq.y-255})
    const aircraftCount=queuedNavalCount('aircraft')
    if(this.era[team]>=3&&aircraftCount<1&&this.buildings.some(building=>building.team===team&&building.type==='airfield'&&building.progress>=1)&&canSpendWithoutBlockingEra(UNIT.aircraft.cost))this.train('aircraft',team)
    const target=this.buildings.filter(b=>b.type==='hq'&&!this.isAlly(b.team,team)).sort((a,b)=>D(hq,a)-D(hq,b))[0]
    const assaultReady=this.aiShouldAssault(team)
    const holdPoint={x:clamp(hq.x-direction*150,45,WORLD.width-45),y:clamp(hq.y+70,45,WORLD.height-45)}
    const navalFleet=ai.filter(unit=>NAVAL_COMBAT_TYPES.includes(unit.type)&&unit.embarkedOn===null&&unit.hp>0)
    const fleetReady=navalFleet.length>=3||(navalFleet.some(unit=>unit.type==='carrier')&&navalFleet.some(unit=>unit.type==='destroyer'))
    const visibleEnemyFleet=this.units.filter(enemy=>NAVAL_COMBAT_TYPES.includes(enemy.type)&&enemy.hp>0&&enemy.embarkedOn===null&&!this.isAlly(enemy.team,team)&&this.isVisible(team,enemy))
    const enemyFleetAssignments=new Map<number,UnitState>(),enemyFleetAssignedCounts=new Map<number,number>()
    for(const ship of [...navalFleet].sort((a,b)=>a.id-b.id)){
      const objective=visibleEnemyFleet.map(enemy=>{
        const counter=COUNTERS[ship.type][enemy.type]??1,required=Math.max(1,Math.ceil(enemy.hp/Math.max(1,UNIT[ship.type].damage*counter*4)))
        const assigned=enemyFleetAssignedCounts.get(enemy.id)??0
        return{enemy,score:assigned/required+D(ship,enemy)/25000}
      }).sort((a,b)=>a.score-b.score||a.enemy.id-b.enemy.id)[0]?.enemy
      if(objective){enemyFleetAssignments.set(ship.id,objective);enemyFleetAssignedCounts.set(objective.id,(enemyFleetAssignedCounts.get(objective.id)??0)+1)}
    }
    const navalRally=this.aiSeaRallyPoint(team)
    const navalObjective=this.buildings.filter(building=>building.hp>0&&!this.isAlly(building.team,team)&&this.isVisible(team,building)&&['dock','airfield','nuclear-plant','mech-yard','tower','hq'].includes(building.type)).sort((a,b)=>{
      const priority=(type:BuildingType)=>type==='dock'?0:type==='airfield'?1:type==='nuclear-plant'?2:type==='mech-yard'?3:type==='tower'?4:5
      return priority(a.type)-priority(b.type)||D(navalRally,a)-D(navalRally,b)||a.id-b.id
    })[0]
    const navalObjectives=this.buildings.filter(building=>!this.isAlly(building.team,team)&&building.hp>0&&this.isVisible(team,building)&&['dock','airfield','nuclear-plant','mech-yard','tower','hq'].includes(building.type))
    const navalTargetAssignments=new Map<number,number>(),navalTargetsByUnit=new Map<number,BuildingState>()
    const navalTargetPriority=(type:BuildingType)=>type==='dock'?0:type==='airfield'?1:type==='nuclear-plant'?2:type==='mech-yard'?3:type==='tower'?4:5
    for(const unit of [...navalFleet].sort((a,b)=>a.id-b.id)){
      const objective=navalObjectives.map(building=>{
        const assigned=navalTargetAssignments.get(building.id)??0,required=Math.max(1,Math.ceil(building.hp/Math.max(1,UNIT[unit.type].damage*4)))
        return{building,score:assigned/required+navalTargetPriority(building.type)*.12+D(unit,building)/25000}
      }).sort((a,b)=>a.score-b.score||a.building.id-b.building.id)[0]?.building
      if(objective){navalTargetsByUnit.set(unit.id,objective);navalTargetAssignments.set(objective.id,(navalTargetAssignments.get(objective.id)??0)+1)}
    }
    const landStrikeUnits=ai.filter(unit=>unit.hp>0&&UNIT[unit.type].domain==='land'&&unit.type!=='worker'&&unit.type!=='priest'&&!unit.healer&&unit.embarkedOn===null&&unit.shelteredIn===undefined&&!unit.guardPoint&&unit.aiRecoveryBuildingId===undefined)
    const assaultFocus=landStrikeUnits.length?{x:landStrikeUnits.reduce((sum,unit)=>sum+unit.x,0)/landStrikeUnits.length,y:landStrikeUnits.reduce((sum,unit)=>sum+unit.y,0)/landStrikeUnits.length}:hq
    const threatSites=this.units.filter(unit=>unit.hp>0&&unit.type!=='worker'&&unit.type!=='b2'&&unit.embarkedOn===null&&(UNIT[unit.type].domain==='land'||UNIT[unit.type].domain==='air')&&!this.isAlly(unit.team,team)&&this.isVisible(team,unit)).map(unit=>{
      const site=defenseSites.map(building=>({building,distance:D(building,unit)})).sort((a,b)=>a.distance-b.distance||a.building.id-b.building.id)[0]
      const range=site?.building.type==='hq'?520:site?390+BUILDING[site.building.type].radius*.35:0
      // v1.777（A-18）：空中威脅也納入守軍分派，但只在武器射程可及據點時
      // 才算威脅（與 nearbyDefenseThreat 的空域半徑一致：射程＋150，下限
      // 260）；B-2 另走核警報攔截路徑，不在此分派。
      const weaponReach=UNIT[unit.type].domain==='air'?Math.max(260,UNIT[unit.type].range+150):Infinity
      return{unit,site,distance:site?.distance??Infinity,threatens:Boolean(site&&site.distance<Math.min(range,weaponReach))}
    }).filter(item=>item.threatens).sort((a,b)=>a.distance-b.distance||a.unit.id-b.unit.id)
    const baseThreats=threatSites.map(item=>item.unit)
    const threatSiteDistance=new Map(threatSites.map(item=>[item.unit.id,item.distance]))
    const defenseLimit=this.aiDifficulty==='hard'?10:this.aiDifficulty==='standard'?7:4
    const defenseUnits=baseThreats.length?ai.filter(unit=>unit.hp>0&&UNIT[unit.type].domain==='land'&&unit.type!=='worker'&&unit.type!=='priest'&&!unit.healer&&unit.embarkedOn===null&&unit.shelteredIn===undefined&&unit.aiRecoveryBuildingId===undefined&&(!unit.guardPoint||unit.behavior==='defense')).sort((a,b)=>Math.min(...baseThreats.map(threat=>D(a,threat)))-Math.min(...baseThreats.map(threat=>D(b,threat)))||a.id-b.id).slice(0,defenseLimit):[]
    const defenseTargets=new Map<number,UnitState>(),threatAssignments=new Map<number,number>()
    for(const defender of defenseUnits){
      // v1.777（A-18）：只分派守軍打得到的威脅——地面單位不能對空，防空
      // 砲車以外不要追轟炸機；神父已排除在守軍名單外（見 defenseUnits）。
      const threats=[...baseThreats].filter(candidate=>this.canAttackUnit(defender.type,candidate.type))
      if(this.aiDifficulty==='hard')threats.sort((a,b)=>{
        const score=(candidate:UnitState)=>{
          const assigned=threatAssignments.get(candidate.id)??0,counter=COUNTERS[defender.type][candidate.type]??1
          const required=Math.max(1,Math.ceil(candidate.hp/Math.max(1,UNIT[defender.type].damage*counter*4)))
          return assigned/required+D(defender,candidate)/25000+(threatSiteDistance.get(candidate.id)??Infinity)/25000
        }
        return score(a)-score(b)||a.id-b.id
      })
      else threats.sort((a,b)=>(threatAssignments.get(a.id)??0)-(threatAssignments.get(b.id)??0)||D(defender,a)-D(defender,b)||(threatSiteDistance.get(a.id)??Infinity)-(threatSiteDistance.get(b.id)??Infinity)||a.id-b.id)
      const threat=threats[0]
      if(threat){defenseTargets.set(defender.id,threat);threatAssignments.set(threat.id,(threatAssignments.get(threat.id)??0)+1)}
    }
    const armyObjective=this.buildings.filter(building=>building.hp>0&&!this.isAlly(building.team,team)&&this.isVisible(team,building)&&['tower','airfield','nuclear-plant','mech-yard','barracks','range','stable','forge','dock'].includes(building.type)).sort((a,b)=>{
      const priority=(type:BuildingType)=>type==='tower'?0:type==='airfield'?1:type==='nuclear-plant'?2:type==='mech-yard'?3:type==='barracks'?4:type==='range'?5:type==='stable'?6:type==='forge'?7:8
      return priority(a.type)-priority(b.type)||D(assaultFocus,a)-D(assaultFocus,b)||a.id-b.id
    })[0]
    const assaultTargets=[...new Map([...this.buildings.filter(building=>!this.isAlly(building.team,team)&&this.isVisible(team,building)&&building.hp>0&&['tower','airfield','nuclear-plant','mech-yard','barracks','range','stable','forge','dock'].includes(building.type)),...(target?[target]:[])].map(building=>[building.id,building] as const)).values()]
    const assaultAssignments=new Map<number,number>(),landAssaultTargets=new Map<number,BuildingState>()
    const assaultPriority=(type:BuildingType)=>type==='tower'?0:type==='airfield'?1:type==='nuclear-plant'?2:type==='mech-yard'?3:type==='barracks'?4:type==='range'?5:type==='stable'?6:type==='forge'?7:type==='dock'?8:9
    for(const unit of landStrikeUnits.filter(unit=>unit.type!=='aa-vehicle'&&!defenseTargets.has(unit.id)).sort((a,b)=>a.id-b.id)){
      const objective=assaultTargets.map(building=>{
        const assigned=assaultAssignments.get(building.id)??0,required=Math.max(1,Math.ceil(building.hp/Math.max(1,UNIT[unit.type].damage*4)))
        return{building,score:assigned/required+assaultPriority(building.type)*.12+D(unit,building)/25000}
      }).sort((a,b)=>a.score-b.score||a.building.id-b.building.id)[0]?.building
      if(objective){landAssaultTargets.set(unit.id,objective);assaultAssignments.set(objective.id,(assaultAssignments.get(objective.id)??0)+1)}
    }
    const airTargetAssignments=new Map<number,UnitState|BuildingState>(),airAssignedCounts=new Map<number,number>()
    if(this.aiShouldAirSortie(team)||assaultReady){
      const visibleAirUnits=ai.filter(unit=>unit.hp>0&&UNIT[unit.type].domain==='air'&&unit.type!=='b2'&&unit.type!=='carrier-plane'&&!(unit.type==='interceptor'&&unit.guardPoint)).sort((a,b)=>a.id-b.id)
      const visibleAirTargets:Array<UnitState|BuildingState>=[
        ...this.units.filter(enemy=>enemy.hp>0&&enemy.embarkedOn===null&&enemy.type!=='worker'&&enemy.type!=='transport'&&!this.isAlly(enemy.team,team)&&this.isVisible(team,enemy)),
        ...this.buildings.filter(building=>building.hp>0&&['barracks','range','stable','forge','dock','airfield','nuclear-plant','mech-yard','tower'].includes(building.type)&&!this.isAlly(building.team,team)&&this.isVisible(team,building)),
      ].sort((a,b)=>a.id-b.id)
      for(const aircraft of visibleAirUnits){
        const objective=visibleAirTargets.map(candidate=>{
          const counter='queue'in candidate?1:(COUNTERS[aircraft.type][candidate.type]??1)
          const required=Math.max(1,Math.ceil(candidate.hp/Math.max(1,UNIT[aircraft.type].damage*counter*4)))
          const assigned=airAssignedCounts.get(candidate.id)??0
          const buildingPriority='queue'in candidate?(candidate.type==='tower'?0:candidate.type==='nuclear-plant' ? .04:candidate.type==='airfield' ? .08:candidate.type==='mech-yard' ? .12:.16):0
          return{candidate,score:assigned/required+buildingPriority+D(aircraft,candidate)/25000}
        }).sort((a,b)=>a.score-b.score||a.candidate.id-b.candidate.id)[0]?.candidate
        if(objective){airTargetAssignments.set(aircraft.id,objective);airAssignedCounts.set(objective.id,(airAssignedCounts.get(objective.id)??0)+1)}
      }
    }
    // v1.777（A-18）：神父不是作戰單位，aiTurn 不得覆寫其治療命令——神父
    // 的 targetId 一旦被改成威脅／出擊目標，下個 tick 即因找不到教堂而
    // 被治療流程移除，治療中斷。神父的行動只由教堂治療流程驅動。
    if(target)for(const u of ai.filter(u=>u.type!=='worker'&&u.type!=='priest'&&!u.healer&&u.type!=='transport'&&!(u.type==='interceptor'&&u.guardPoint))){
      if(u.aiRecoveryBuildingId!==undefined){const recovery=this.buildings.find(building=>building.id===u.aiRecoveryBuildingId&&building.team===team&&building.type==='church'&&building.hp>0);if(recovery&&u.hp/u.maxHp<.72){u.behavior='defense';u.targetId=null;u.target=u.guardPoint&&D(u,u.guardPoint)>32?{...u.guardPoint}:null;u.attackMove=false;delete u.patrol;continue}delete u.aiRecoveryBuildingId;delete u.guardPoint;if(u.behavior==='defense'){u.behavior='attack';u.targetId=null;u.target=null}}
      const assignedThreat=defenseTargets.get(u.id)
      if(assignedThreat){
        if(UNIT[assignedThreat.type].domain==='air'){
          // v1.777（A-18）：空中威脅不設守點，防空砲車自由追擊。守點
          // 機制（A-2：只在守點 64＋射程內出擊）對時速 128–215 的固
          // 定翼是反效果——實測守點跟威脅跑：砲車時速 52 永遠追不上，
          // 20 秒才打死一架、主城多掉 83 HP；守點錨在據點更糟：轟炸
          // 機以 241 半徑繞主城、大多時間在 205 射程外，60 秒才打死、
          // 主城剩 38 HP。自由追擊（與基線自動接敵相同走法）10 秒打
          // 死；分派只負責把多架砲車按耐久／反制分到不同敵機。
          u.behavior='attack';delete u.guardPoint;u.targetId=assignedThreat.id;u.target=null;u.attackMove=false;delete u.patrol
        }else{
          u.behavior='defense';u.guardPoint={x:assignedThreat.x,y:assignedThreat.y};u.targetId=assignedThreat.id;u.target=null;u.attackMove=false;delete u.patrol
        }
        continue
      }
      if(UNIT[u.type].domain==='land'&&u.behavior==='defense'&&u.guardPoint&&!defenseTargets.has(u.id)){u.behavior='attack';delete u.guardPoint;u.targetId=null;u.target=null}
      if(this.nuclearEraEnabled&&UNIT[u.type].domain==='land'){
        if(!assaultReady){
          if(u.behavior!=='defense'||!u.guardPoint){u.behavior='defense';u.guardPoint={...holdPoint};u.targetId=null;u.target={...holdPoint};delete u.attackMove;delete u.patrol}
          else if(!u.targetId&&D(u,holdPoint)<=80)u.target=null
          continue
        }
        if(u.guardPoint){delete u.guardPoint;u.behavior='attack';u.targetId=null;u.target=null}
      }
      if(UNIT[u.type].domain==='land'&&u.behavior==='defense'&&u.guardPoint){delete u.guardPoint;u.behavior='attack';u.targetId=null;u.target=null}
      if(NAVAL_COMBAT_TYPES.includes(u.type)){
        if(!this.aiShouldNavalSortie(team))continue
        const enemyFleet=enemyFleetAssignments.get(u.id)
        if(enemyFleet){u.targetId=enemyFleet.id;u.target=null}
        else if(fleetReady&&navalObjective){u.targetId=(navalTargetsByUnit.get(u.id)??navalObjective).id;u.target=null}
        else{u.targetId=null;u.target={...navalRally}}
        continue
      }
      if(UNIT[u.type].domain==='air'&&u.type!=='b2'&&u.type!=='carrier-plane'){
        if(!this.aiShouldAirSortie(team)&&!assaultReady){
          // v1.763（A-20）：偵察機即使未到空軍出擊時間也可巡邏偵察——下方
          // 的巡邏指派才是偵察機發現目標的唯一來源；其他空軍維持待命。
          if(u.type!=='aircraft')continue
        }else{
          const airObjective=airTargetAssignments.get(u.id)
          if(airObjective){u.targetId=airObjective.id;u.target=null;continue}
          if(assaultReady&&armyObjective){u.targetId=armyObjective.id;u.target=null;continue}
          if(assaultReady&&target){u.targetId=target.id;u.target=null;continue}
          // 無可見目標且未總攻：偵察機改派巡邏偵察，其他空軍維持舊行為。
          // 舊程式在此清空 target/targetId 並 continue，使偵察機原地閒置、
          // 下方的巡邏指派永遠走不到：實測 500 秒對局 aiReconPatrol 呼叫
          // 0 次，偵察機 330–480 秒無目標閒置，360 秒空軍出擊門檻開了
          // 也因無可見目標而無攻勢，首個空襲目標拖到 480 秒總攻才出現。
          if(u.type!=='aircraft'){u.targetId=null;u.target=null;continue}
        }
      }
      if(assaultReady&&UNIT[u.type].domain==='land'&&u.type!=='aa-vehicle'){
        u.targetId=(landAssaultTargets.get(u.id)??armyObjective??target)?.id??null;u.target=null
        continue
      }
      if(u.targetId||u.target)continue
      if(u.type==='aircraft'&&this.era[team]>=3){
        u.patrol=this.aiReconPatrol(team,u);u.behavior='patrol';u.attackMove=false;u.target={...u.patrol.destination}
        continue
      }
      if(assaultReady){const strikeTarget=u.type==='b2'?this.aiNuclearStrikeTarget(team,u):armyObjective??target;u.targetId=(strikeTarget??target).id;continue}
    }
    if(target)this.aiTransportAssault(team,target)
    this.runningAi = false
  }
  private aiTransportAssault(team:Team,target:BuildingState){
    if(!this.aiShouldLandOnIsles(team))return
    const hq=this.buildings.find(building=>building.team===team&&building.type==='hq')
    const transports=this.units.filter(unit=>unit.team===team&&unit.type==='transport'&&unit.embarkedOn===null).sort((a,b)=>a.id-b.id)
    const ship=transports.find(unit=>unit.aiArmyTransport)??transports[1]
    if(!hq||!ship)return
    ship.aiArmyTransport=true
    const homeRegion=landRegionAt(this.mapId,hq.x,hq.y),targetRegion=landRegionAt(this.mapId,target.x,target.y)
    if(homeRegion<0||targetRegion<0||homeRegion===targetRegion)return
    const troopsByRegion=MAPS.isles.islands.map((_,region)=>({region,units:this.units.filter(unit=>unit.team===team&&unit.embarkedOn===null&&unit.boardTargetId===null&&unit.shelteredIn===undefined&&unit.type!=='worker'&&unit.type!=='transport'&&!unit.buildingId&&UNIT[unit.type].domain==='land'&&landRegionAt(this.mapId,unit.x,unit.y)===region)})).filter(group=>group.units.length>0&&group.region!==targetRegion)
    const sourceGroup=troopsByRegion.sort((a,b)=>b.units.length-a.units.length||(a.region===homeRegion?-1:b.region===homeRegion?1:a.region-b.region))[0]
    if(!sourceGroup)return
    const sourceRegion=sourceGroup.region
    const center={x:WORLD.width/2,y:WORLD.height/2}
    const facingCoast=(region:number,towardRegion:number,domain:'land'|'sea',margin:number):Point=>{
      const island=MAPS.isles.islands[region],toward=MAPS.isles.islands[towardRegion]
      let dx=(toward.x-island.x)/island.rx,dy=(toward.y-island.y)/island.ry,length=Math.hypot(dx,dy)
      if(!length){dx=1;dy=0;length=1}
      const reach=domain==='land'?.5:2
      const shoreApproach={x:island.x+dx/length*island.rx*reach,y:island.y+dy/length*island.ry*reach}
      return coastalPoint(this.mapId,shoreApproach,domain,margin)
    }
    const radialSea=(region:number,point:Point,margin:number):Point=>{
      const island=MAPS.isles.islands[region]
      let dx=(point.x-island.x)/island.rx,dy=(point.y-island.y)/island.ry,length=Math.hypot(dx,dy)
      if(!length){dx=1;dy=0;length=1}
      const baseRadius=1+margin/Math.min(island.rx,island.ry)
      for(let attempt=0;attempt<16;attempt++){
        const radius=baseRadius+attempt*.1
        const candidate={x:clamp(island.x+dx/length*island.rx*radius,25,WORLD.width-25),y:clamp(island.y+dy/length*island.ry*radius,25,WORLD.height-25)}
        if(!isLandAt(this.mapId,candidate.x,candidate.y)&&coastDistance(this.mapId,candidate.x,candidate.y)>=170)return candidate
      }
      return center
    }
    const transportMargin=navalApproachMargin('transport')
    const sourceSea=facingCoast(sourceRegion,targetRegion,'sea',transportMargin),landing=facingCoast(targetRegion,sourceRegion,'land',80),targetSea=facingCoast(targetRegion,sourceRegion,'sea',transportMargin)
    const nearestIsland=(point:Point)=>MAPS.isles.islands.map((island,index)=>({index,distance:Math.abs(Math.hypot((point.x-island.x)/island.rx,(point.y-island.y)/island.ry)-1)})).sort((a,b)=>a.distance-b.distance)[0]?.index
    const cargo=this.units.filter(unit=>unit.embarkedOn===ship.id)
    if(cargo.length){
      if(D(ship,landing)<=220&&this.unloadTransport(ship.id,landing.x,landing.y,team)){
        for(const passenger of cargo){passenger.targetId=null;passenger.target=null;passenger.behavior='attack'}
        return
      }
      if(ship.target)return
      if(D(ship,targetSea)>220&&coastDistance(this.mapId,ship.x,ship.y)<150){const region=nearestIsland(ship);ship.target=region===homeRegion?radialSea(homeRegion,ship,180):center}
      else if(D(ship,targetSea)>220&&D(ship,center)>220)ship.target=center
      else ship.target=targetSea
      return
    }
    if(nearestIsland(ship)!==sourceRegion||coastDistance(this.mapId,ship.x,ship.y)>160){
      if(ship.target)return
      if(coastDistance(this.mapId,ship.x,ship.y)<150){const region=nearestIsland(ship);ship.target=region===sourceRegion?radialSea(sourceRegion,ship,180):center}
      else if(D(ship,center)>220)ship.target=center
      else ship.target=sourceSea
      return
    }
    const pendingBoarders=this.units.filter(unit=>unit.boardTargetId===ship.id&&unit.embarkedOn===null).length
    const availableSeats=Math.max(0,TRANSPORT_CAPACITY-pendingBoarders)
    const passengers=sourceGroup.units.sort((a,b)=>D(ship,a)-D(ship,b)||a.id-b.id).slice(0,availableSeats)
    for(const passenger of passengers){passenger.boardTargetId=ship.id;passenger.target=null;passenger.targetId=null;passenger.attackMove=false;passenger.behavior='attack';delete passenger.patrol;delete passenger.guardPoint;delete passenger.demolishTarget}
    if(pendingBoarders||passengers.length)ship.target=null
  }
  private aiExpandIsland(team:Team,workers:UnitState[],resourceTargets:Map<number,Resource>=new Map()){
    if(this.mapId!=='isles')return
    const activeWorkers=workers.filter(u=>u.embarkedOn===null)
    const preferredFor=(worker:UnitState)=>resourceTargets.get(worker.id)??worker.aiResourceTarget??'food'
    const ship=this.units.find(u=>u.team===team&&u.type==='transport'&&u.embarkedOn===null&&!u.aiArmyTransport)
    if(!ship)return
    const cargo=this.units.filter(u=>u.embarkedOn===ship.id)
    if(!cargo.length&&ship.aiTransportDestinationRegion!==undefined)delete ship.aiTransportDestinationRegion
    const pendingBoarders=this.units.filter(u=>u.boardTargetId===ship.id&&u.embarkedOn===null).length
    const availableSeats=Math.max(0,TRANSPORT_CAPACITY-cargo.length-pendingBoarders)
    const groups=new Map<number,UnitState[]>()
    for(const worker of activeWorkers){const region=landRegionAt(this.mapId,worker.x,worker.y);if(region<0)continue;const group=groups.get(region)??[];group.push(worker);groups.set(region,group)}
    const regions=[...groups].map(([region,group])=>{
      const availableNodes=this.nodes.filter(node=>landRegionAt(this.mapId,node.x,node.y)===region&&(node.amount>0||this.isNaturalRegrowthNode(node))&&!this.inFallout(node))
      const lacking=group.filter(worker=>!availableNodes.some(node=>node.type===preferredFor(worker)))
      const overloaded:UnitState[]=[]
      for(const type of new Set(group.map(preferredFor))){
        const capacity=availableNodes.filter(node=>node.type===type).length*2
        const assigned=group.filter(worker=>preferredFor(worker)===type)
        if(assigned.length>capacity)overloaded.push(...assigned.sort((a,b)=>D(ship,b)-D(ship,a)||a.id-b.id).slice(0,assigned.length-capacity))
      }
      const toMove=[...new Map([...lacking,...overloaded].map(worker=>[worker.id,worker])).values()]
      const intended=lacking.length?[...lacking,...group.filter(worker=>!lacking.includes(worker))]:toMove.length?toMove:group.slice(0,2)
      return {region,group,lacking,overloaded,toMove,intended}
    })
    regions.sort((a,b)=>b.toMove.length-a.toMove.length||D(ship,a.group[0])-D(ship,b.group[0])||a.region-b.region)
    const nearby=regions[0]
    const viableResource=(node:ResourceNode)=>(node.amount>0||this.isNaturalRegrowthNode(node))&&!this.inFallout(node)
    const enemyHomeIn=(region:number)=>this.buildings.some(building=>building.type==='hq'&&!this.isAlly(team,building.team)&&landRegionAt(this.mapId,building.x,building.y)===region)
    const hasOutpost=(region:number)=>this.buildings.some(building=>building.team===team&&building.type==='outpost'&&landRegionAt(this.mapId,building.x,building.y)===region)
    const canEstablishOutpost=(region:number)=>hasOutpost(region)||this.aiCanAffordBuilding(team,'outpost')
    const chooseDestination=(travellers:UnitState[],sourceRegion:number)=>{
      const candidates=this.nodes.filter(node=>viableResource(node)&&landRegionAt(this.mapId,node.x,node.y)!==sourceRegion&&!enemyHomeIn(landRegionAt(this.mapId,node.x,node.y)))
      const byRegion=new Map<number,ResourceNode[]>()
      for(const node of candidates){const region=landRegionAt(this.mapId,node.x,node.y);if(region<0)continue;const list=byRegion.get(region)??[];list.push(node);byRegion.set(region,list)}
      return [...byRegion].map(([region,nodes])=>{
        const served=travellers.filter(worker=>nodes.some(node=>node.type===preferredFor(worker))).length
        const node=nodes.filter(candidate=>travellers.some(worker=>preferredFor(worker)===candidate.type)).sort((a,b)=>D(ship,a)-D(ship,b)||a.id-b.id)[0]
        const relevantTypes=[...new Set(travellers.map(preferredFor).filter(type=>nodes.some(candidate=>candidate.type===type)))]
        const {overload,room}=relevantTypes.reduce((score,type)=>{
          const matchingNodes=nodes.filter(candidate=>candidate.type===type)
          const residentWorkers=this.units.filter(worker=>worker.team===team&&worker.type==='worker'&&worker.embarkedOn===null&&worker.harvestId!==null&&matchingNodes.some(candidate=>candidate.id===worker.harvestId)).length
          const incomingWorkers=travellers.filter(worker=>preferredFor(worker)===type).length
          return {overload:score.overload+Math.max(0,residentWorkers+incomingWorkers-matchingNodes.length*2),room:score.room+Math.max(0,matchingNodes.length*2-residentWorkers)}
        },{overload:0,room:0})
        const needsOutpost=this.buildings.some(building=>building.team===team&&building.type==='outpost'&&building.progress<1&&landRegionAt(this.mapId,building.x,building.y)===region)
        return {region,served,score:served*100-overload*35+Math.min(room,6)*12+(needsOutpost?1000:0),node,distance:node?D(ship,node):Infinity}
      }).filter(destination=>destination.node&&destination.served>0).sort((a,b)=>b.score-a.score||a.distance-b.distance||a.region-b.region)[0]?.node
    }
    if(cargo.length){
      const home=this.buildings.find(building=>building.team===team&&building.type==='hq')
      if(ship.target)return
      if(ship.aiTransportDestinationRegion!==undefined){
        const island=MAPS.isles.islands[ship.aiTransportDestinationRegion],landing=coastalPoint(this.mapId,island,'land',50),approach=coastalPoint(this.mapId,landing,'sea',navalApproachMargin('transport'))
        if(D(ship,landing)>220){ship.target=approach;return}
        if(this.unloadTransport(ship.id,landing.x,landing.y,team)){
          delete ship.aiTransportDestinationRegion
          const destinationRegion=landRegionAt(this.mapId,landing.x,landing.y)
          if(destinationRegion>=0&&!this.buildings.some(building=>building.team===team&&building.type==='outpost'&&landRegionAt(this.mapId,building.x,building.y)===destinationRegion)){
            const site=this.landSite({x:island.x+70,y:island.y+30},BUILDING.outpost.radius+18)
            this.aiBuildBuilding(team,'outpost',site)
          }
        }
        return
      }
      const originRegion=nearby?.region??MAPS.isles.islands.map((island,index)=>({index,distance:D(ship,island)})).sort((a,b)=>a.distance-b.distance)[0]?.index??(home?landRegionAt(this.mapId,home.x,home.y):-1)
      const pending=this.units.filter(unit=>unit.boardTargetId===ship.id&&unit.embarkedOn===null)
      const destination=chooseDestination([...cargo,...pending,...(nearby?.intended??[])],originRegion)
      const returnCargoToHome=()=>{
        if(!home)return
        const island=MAPS[this.mapId].islands[landRegionAt(this.mapId,home.x,home.y)]
        ship.aiTransportDestinationRegion=landRegionAt(this.mapId,home.x,home.y)
        const dx=island?(ship.x-island.x)/island.rx:0,dy=island?(ship.y-island.y)/island.ry:0,length=Math.hypot(dx,dy)||1
        const approach=island?{x:island.x+dx/length*island.rx*1.2,y:island.y+dy/length*island.ry*1.2}:home
        const landing=coastalPoint(this.mapId,approach,'land',50)
        const homeSea=coastalPoint(this.mapId,landing,'sea',navalApproachMargin('transport'))
        if(D(ship,landing)>220)ship.target=homeSea
        else this.unloadTransport(ship.id,landing.x,landing.y,team)
      }
      if(!destination){returnCargoToHome();return}
      if(ship.target)return
      if(nearby){
        const shipRegion=MAPS.isles.islands.map((island,index)=>({index,distance:D(ship,island)})).sort((a,b)=>a.distance-b.distance)[0]?.index
        if(shipRegion===nearby.region&&D(ship,MAPS.isles.islands[nearby.region])<550){
          const available=nearby.intended.filter(worker=>worker.boardTargetId!==ship.id)
          const passengers=available.slice(0,availableSeats)
          for(const worker of passengers){worker.boardTargetId=ship.id;worker.harvestId=null;worker.target=null;worker.targetId=null}
          const tripSize=Math.min(TRANSPORT_CAPACITY,cargo.length+pendingBoarders+nearby.intended.length)
          if(cargo.length>=tripSize&&pendingBoarders===0&&passengers.length===0){
            const targetRegion=landRegionAt(this.mapId,destination.x,destination.y),target=coastalPoint(this.mapId,destination,'sea',navalApproachMargin('transport')),sourceIsland=MAPS.isles.islands[nearby.region],targetIsland=MAPS.isles.islands[targetRegion];ship.aiTransportDestinationRegion=targetRegion;ship.target=sourceIsland&&targetIsland&&Math.abs(sourceIsland.y-targetIsland.y)>500?{x:WORLD.width/2,y:WORLD.height/2}:target
          }
          if(cargo.length>=tripSize&&pendingBoarders===0&&passengers.length===0&&!ship.target)returnCargoToHome()
          return
        }
      }
      const landing=coastalPoint(this.mapId,destination,'land',50)
      if(D(ship,landing)>220){ship.aiTransportDestinationRegion=landRegionAt(this.mapId,destination.x,destination.y);ship.target=coastalPoint(this.mapId,destination,'sea',navalApproachMargin('transport'));return}
      if(this.unloadTransport(ship.id,landing.x,landing.y,team)){
        const destinationRegion=landRegionAt(this.mapId,landing.x,landing.y)
        if(destinationRegion>=0&&!this.buildings.some(b=>b.team===team&&b.type==='outpost'&&landRegionAt(this.mapId,b.x,b.y)===destinationRegion)){
          const site=this.landSite({x:destination.x+70,y:destination.y+30},BUILDING.outpost.radius+18)
          this.aiBuildBuilding(team,'outpost',site)
        }
      }
      return
    }
    if(ship.target)return
    const home=this.buildings.find(building=>building.team===team&&building.type==='hq')
    const homeRegion=home?landRegionAt(this.mapId,home.x,home.y):-1
    const footholdNeeded=this.aiShouldLandOnIsles(team)&&this.aiNeedsIslandFoothold(team)
    if(footholdNeeded){
      const landedGroup=regions.find(group=>group.region!==homeRegion&&group.group.length&&!this.buildings.some(building=>building.team===team&&building.type==='outpost'&&landRegionAt(this.mapId,building.x,building.y)===group.region))
      if(landedGroup){
        const canBuildOutpost=canEstablishOutpost(landedGroup.region)
        const siteNode=this.nodes.filter(node=>viableResource(node)&&landRegionAt(this.mapId,node.x,node.y)===landedGroup.region).sort((a,b)=>D(landedGroup.group[0],a)-D(landedGroup.group[0],b)||a.id-b.id)[0]
        const built=canBuildOutpost&&siteNode&&this.aiBuildBuilding(team,'outpost',this.landSite({x:siteNode.x+70,y:siteNode.y+30},BUILDING.outpost.radius+18))
        if(!built){
          const shipRegion=MAPS.isles.islands.map((island,index)=>({index,distance:D(ship,island)})).sort((a,b)=>a.distance-b.distance)[0]?.index
          if(shipRegion!==landedGroup.region)ship.target=coastalPoint(this.mapId,landedGroup.group[0],'sea',navalApproachMargin('transport'))
          else for(const worker of landedGroup.group.filter(unit=>unit.boardTargetId===null).slice(0,availableSeats)){worker.boardTargetId=ship.id;worker.harvestId=null;worker.target=null;worker.targetId=null}
        }
        return
      }
    }
    const sourceGroup=regions.find(group=>group.toMove.length)??(footholdNeeded?regions.find(group=>group.region===homeRegion&&group.group.length>0):undefined)
    if(!sourceGroup)return
    const {region,group,lacking}=sourceGroup
    const travellers=lacking.length?lacking:sourceGroup.toMove.length?sourceGroup.toMove:group.slice(0,2)
    const destination=chooseDestination(travellers,region)
    if(!destination)return
    const shipRegion=MAPS.isles.islands.map((island,index)=>({index,distance:D(ship,island)})).sort((a,b)=>a.distance-b.distance)[0]?.index
    if(shipRegion!==region){ship.target=coastalPoint(this.mapId,group[0],'sea',navalApproachMargin('transport'));return}
    const passengers=lacking.length?[...lacking,...group.filter(worker=>!lacking.includes(worker))].slice(0,availableSeats):travellers.slice(0,availableSeats)
    for(const worker of passengers){worker.boardTargetId=ship.id;worker.harvestId=null;worker.target=null;worker.targetId=null}
  }
}

export function loadReplay(value: unknown): RTSGame | null {
  if (!value || typeof value !== 'object') return null
  const replay = value as Partial<GameReplay>
  if ((replay.version !== 1 && replay.version !== 2) || typeof replay.initial !== 'object' || replay.initial === null || !Number.isInteger(replay.endTick) || typeof replay.finalHash !== 'string' || !Array.isArray(replay.actions)) return null
  const initial = replay.initial as GameCheckpoint
  const state = (initial as any)?.state
  const factions = state?.factions
  if (!state || !Number.isInteger(state.tick) || !Array.isArray(factions) || factions.length < 2 || factions.length > 8 || (replay.endTick as number) < state.tick) return null
  const game = new RTSGame('jianguo')
  if (!game.restoreCheckpoint(initial)) return null
  let lastTick = (initial as any).state.tick as number
  const actions: ReplayAction[] = []
  const owns = (table: object, key: unknown) => typeof key === 'string' && Object.hasOwn(table, key)
  for (const value of replay.actions) {
    if (!value || typeof value !== 'object') return null
    const action = value as ReplayAction
    if (!Number.isInteger(action.tick) || action.tick < lastTick || action.tick > (replay.endTick as number) || !Number.isInteger(action.team) || action.team < 0 || action.team >= factions.length) return null
    lastTick = action.tick
    if (action.kind === 'command' && Number.isFinite(action.x) && Number.isFinite(action.y) && (action.mode === undefined || action.mode === 'move' || action.mode === 'attack-move' || action.mode === 'patrol' || action.mode === 'guard' || action.mode === 'rally' || action.mode === 'behavior-attack' || action.mode === 'behavior-defense' || action.mode === 'demolish') && Array.isArray(action.ids) && action.ids.length <= 200 && action.ids.every(id => Number.isInteger(id) && id > 0)) actions.push(structuredClone(action))
    else if (action.kind === 'train' && owns(UNIT, action.unit) && (action.producerId === undefined || Number.isInteger(action.producerId) && action.producerId > 0)) actions.push(structuredClone(action))
    else if (action.kind === 'cancel-training' && Number.isInteger(action.producerId) && action.producerId > 0 && Number.isInteger(action.queueIndex) && action.queueIndex >= 0) actions.push(structuredClone(action))
    else if (action.kind === 'advance' || action.kind === 'surrender') actions.push(structuredClone(action))
    else if (action.kind === 'build' && owns(BUILDING, action.building) && Number.isFinite(action.x) && Number.isFinite(action.y) && Array.isArray(action.ids) && action.ids.length <= 200 && action.ids.every(id => Number.isInteger(id) && id > 0)) actions.push(structuredClone(action))
    else if(action.kind==='cancel-construction'&&Number.isInteger(action.buildingId)&&action.buildingId>0)actions.push(structuredClone(action))
    else if(action.kind==='cancel-nuclear-bomb')actions.push(structuredClone(action))
    else if(action.kind==='cancel-b2-reload'&&Number.isInteger(action.unitId)&&action.unitId>0)actions.push(structuredClone(action))
    else if (action.kind === 'research' && owns(TECHNOLOGIES, action.tech)) actions.push(structuredClone(action))
    else if (action.kind === 'cancel-research') actions.push(structuredClone(action))
    else if (action.kind === 'manufacture-nuclear-bomb') actions.push(structuredClone(action))
    else if(replay.version===2&&action.kind==='set-ai-teams'&&Array.isArray(action.teams)&&action.teams.length<=8&&action.teams.every(team=>Number.isInteger(team)&&team>=0&&team<factions.length)&&new Set(action.teams).size===action.teams.length)actions.push(structuredClone(action))
    // v1.787（26 項）：停戰動作只在 version 2 重播接受，且秒數必須是合法選項。
    else if(replay.version===2&&action.kind==='ceasefire'&&isValidCeasefireDuration((action as {durationSeconds?: unknown}).durationSeconds))actions.push(structuredClone(action))
    else if (action.kind === 'trade' && ['food-metal','wood-energy','metal-food','metal-wood','food-wood'].includes(action.deal)) actions.push(structuredClone(action))
    else if(action.kind==='shelter'&&Number.isInteger(action.buildingId)&&action.buildingId>0&&typeof action.enter==='boolean'&&Array.isArray(action.ids)&&action.ids.length<=8&&action.ids.every(id=>Number.isInteger(id)&&id>0))actions.push(structuredClone(action))
    else return null
  }
  game.beginReplay(actions, replay.endTick as number, replay.finalHash)
  return game
}
