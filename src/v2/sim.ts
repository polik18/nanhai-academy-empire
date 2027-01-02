import { MAP_SCALE, MAPS, WORLD, NAVAL_HULL_HALF_LENGTH, coastlineAt, isLandAt, landRegionAt, coastDistance, coastalPoint, coastalPointForIsland, islandBoundaryRadius, hasSafeSeaCorridor, seaMovementPoint, navalApproachMargin, coastNormalAt, navalHullClearance, navalHullTurnClearance, groundPoint, movementSteerAngle, movementNextWaypointIndex, movementStepToward, movementSafeLookaheadIndex, movementFalloutStepBlocked } from './movement.ts'
import type { MapId, Point, UnitType } from './movement.ts'
import { AI_NUCLEAR_B2_FLEET_TARGET, NUCLEAR_DEFENSE_RESERVATION_SECONDS, NUCLEAR_DEFENSE_REVALIDATION_SECONDS, aiShouldAssault, aiShouldNavalSortie, aiShouldAirSortie, aiShouldLandOnIsles, aiShouldReserveAirfield, aiPrioritizeUnfinishedBuildings, aiInterceptorProductionPlan, aiResourceGoalPlan, aiWorkerBaseResourceForRole, aiChooseConstructionRoster, aiChooseHarvestNode } from './ai.ts'
import { calculateFortificationAxes, calculateWallLineSegments, findFortificationDirectNeighbors } from './fortification.ts'
import { canReceiveBattleEvent } from './battle-event-visibility.ts'
export { MAPS, WORLD, coastlineAt, isLandAt, landRegionAt, coastDistance, coastalPoint, coastalPointForIsland, islandBoundaryRadius } from './movement.ts'
export type { MapId, Point, UnitType, Landmass } from './movement.ts'

export const NUCLEAR_SHOCK_RADIUS = 1200
export const NUCLEAR_SHOCK_DURATION = 30
export const NUCLEAR_QUAKE_DURATION_SECONDS = 8
const NUCLEAR_DESTROYED_BUILDING_MEMORY_CAP=10000
export const NUCLEAR_SHOCK_EFFICIENCY = .5
export const NUCLEAR_LETHAL_RADIUS = 260
export const STANDARD_PROJECTILE_SPEED = 470
// The fallout must extend beyond the 260-unit instant-kill radius. The
// 260–320 ring is survivable, but entering it after the blast mutates ordinary
// ground units; the larger zone also remains blocked by N-5 pathing.
export const NUCLEAR_FALLOUT_RADIUS = 320
const NUCLEAR_FALLOUT_ESCAPE_SPEED_MULTIPLIER = 1.35
export const NUCLEAR_FALLOUT_ZONE_CAP = 128
export const NUCLEAR_MUTANT_MAX_HP = 260
export const NUCLEAR_MUTANT_ATTACK_RANGE = 220
// Local perception lets mutants pursue nearby threats without revealing
// distant fog-hidden units through their movement path.
export const NUCLEAR_MUTANT_ACQUISITION_RADIUS = 440
const NUCLEAR_MUTANT_TARGET_SCAN_TICKS = 5
export const NUCLEAR_BLAST_DURATION_SECONDS = 12
export const NUCLEAR_COUNTDOWN_SECONDS = 15
export const GAME_PROTOCOL_VERSION = 21
type B2MissionStage = 'turn' | 'runway' | 'ingress' | 'pass'
export type Faction = 'jianguo' | 'guoyu' | 'shiyou'
export type Team = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
export type Resource = 'food' | 'wood' | 'stone' | 'metal' | 'fuel'
export type Wallet = Record<Resource, number>
export type Domain = 'land' | 'sea' | 'air'
export type BuildingType = 'hq' | 'barracks' | 'range' | 'stable' | 'forge' | 'dock' | 'airfield' | 'house' | 'farm' | 'plantation' | 'mine' | 'quarry' | 'church' | 'outpost' | 'tower' | 'windfarm' | 'shelter' | 'nuclear-plant' | 'mech-yard' | 'wall' | 'gate'
export type AIDifficulty = 'easy' | 'standard' | 'hard'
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
const REPLAY_ACTION_LOG_LIMIT=512*1024
export const TRANSPORT_CAPACITY = 4
const TRANSPORT_LANDING_OFFSETS: readonly Point[] = [{x:-24,y:0},{x:24,y:0},{x:0,y:25},{x:0,y:-25}]
export const GIANT_MECH_WADING_DEPTH = 120
export const GIANT_MECH_COLLISION_RADIUS = 40
export const GIANT_MECH_SELECTION_RADIUS = 108
export const ERAS = ['拓荒時代', '工業時代', '現代時代', '新能源時代', '核能時代'] as const
export const FACTIONS: Record<Faction, { name: string; color: string; theme: string; gather: number; strategicGather: number; armor: number; mobility: number; naval: number }> = {
  jianguo: { name: '健國中學', color: '#60b8e8', theme: '重裝防線', gather: 1, strategicGather: 1, armor: 1.10, mobility: 1, naval: 1 },
  guoyu: { name: '國語時小', color: '#e6b16b', theme: '機動擴張', gather: 1, strategicGather: 1, armor: 1, mobility: 1.04, naval: 1 },
  shiyou: { name: '國語實幼', color: '#b99ae8', theme: '資源拓展 · 海空支援', gather: 1.08, strategicGather: 1.2, armor: 1, mobility: 1, naval: 1.15 }
}
const factionPercent=(value:number)=>`${Number(((value-1)*100).toFixed(1))}%`
export function factionBonusDetails(id:Faction){
  const faction=FACTIONS[id]
  if(id==='jianguo')return`單位與建築護甲 +${factionPercent(faction.armor)}`
  if(id==='guoyu')return`部隊移速 +${factionPercent(faction.mobility)}`
  return`一般採集 +${factionPercent(faction.gather)}；金屬與燃料採集合計 +${factionPercent(faction.gather*faction.strategicGather)}；海空作戰單位傷害 +${factionPercent(faction.naval)}`
}
export function factionSlogan(id:Faction){return`${FACTIONS[id].theme} · ${factionBonusDetails(id).replace(/；/g,' · ')}`}
export const RESOURCE_NAMES: Record<Resource, string> = { food: '食物', wood: '木材', stone: '石材', metal: '金屬', fuel: '能源' }
export const UNIT_NAMES: Record<UnitType, string> = { worker: '拓荒者', priest: '神父', infantry: '步兵', archer: '弓箭兵', cavalry: '騎兵', cannon: '野戰炮', transport: '運輸船', gunboat: '武裝帆船', fastboat: '魚雷艇', warship: '戰艦', destroyer: '防空驅逐艦', armoredship: '鐵甲戰艦', carrier: '航空母艦', 'carrier-plane': '艦載機', aircraft: '偵察機', interceptor: '截擊機', bomber: '轟炸機', b2: 'B-2 核轟炸機', 'aa-vehicle': '防空砲車', 'giant-mech': '巨神兵' }
export const BUILDING_NAMES: Record<BuildingType, string> = { hq: '主城', barracks: '兵營', range: '靶場', stable: '馬廄', forge: '鑄造所', dock: '港口', airfield: '機場', house: '民居', farm: '農田', plantation: '植樹場', mine: '礦坑', quarry: '石礦', church: '教堂', outpost: '前哨', tower: '防禦塔', windfarm: '風力發電站', shelter: '防空洞', 'nuclear-plant': '核電廠', 'mech-yard': '機甲工坊', wall: '城牆', gate: '城門' }
const empty = (): Wallet => ({ food: 0, wood: 0, stone: 0, metal: 0, fuel: 0 })
const cost = (data: Partial<Wallet>): Wallet => ({ ...empty(), ...data })
const NUCLEAR_BOMB_COST = cost({ metal: 320, fuel: 360 })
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
export function unitVisionRadius(type:UnitType,faction:Faction,tidewing:boolean){
  if(type==='aircraft')return 480*(faction==='shiyou'&&tidewing?1.35:1)
  if(UNIT[type].domain==='air')return 360
  if(type==='archer')return 260
  if(NAVAL_COMBAT_TYPES.includes(type))return 280
  if(type==='worker')return 190
  return 220
}
export function buildingVisionRadius(type:BuildingType){
  return type==='hq'?380:type==='outpost'?300:type==='tower'?260:160
}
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
  plantation: { era: 1, cost: cost({ wood: 120, stone: 35 }), hp: 280, radius: 34, buildTime: 9 },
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
export function minimumBuildingSpacing(type:BuildingType,existingType:BuildingType){
  const fortification=type==='wall'||type==='gate'||existingType==='wall'||existingType==='gate'
  return fortification?BUILDING[type].radius+BUILDING[existingType].radius+8:existingType==='hq'?105:75
}
// v1.781（A-11）：牆線段數的唯一算法。預覽（render.ts ghost）與實際
// 落點（main.ts runBuildAt）共用同一函數，預覽不再保留 64 段硬上限——
// 地圖最長斜線約 3651 單位、牆段間距 46，需 81 段，舊預覽只畫 65 段且
// 以全長均分，落點與實際最多差 730 單位。段數只由起終點距離與牆／門
// 半徑決定，地圖邊界限制線長，不需任意截斷。
export function wallLineSegments(type:'wall'|'gate',length:number){
  return calculateWallLineSegments(length,BUILDING[type].radius)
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
  'giant-mech-engineering': { name: '巨神兵工程', era: 4, building: 'forge', cost: cost({ food: 320, stone: 220, metal: 420, fuel: 240 }), description: '由鑄造所研發，解鎖機甲工坊與巨神兵；巨神兵可近身攻擊單位與建築，並在淺水涉行' },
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
const COUNTER_TARGET_PRIORITY=1.15
export type PatrolOrder = { origin: Point; destination: Point; towardDestination: boolean }
export type CombatBehavior = 'attack' | 'defense' | 'patrol'
export type BuildingQueueItem = { type: UnitType; remaining: number; nuclearBombLoaded?: boolean }
export type ResearchQueueItem = { tech: TechId; remaining: number; total: number }
export type EraQueueItem = { target: number; remaining: number; total: number }
export type NuclearBombQueueItem = { remaining: number; total: number }
export type MovementRouteSnapshot = { id: number; goal: Point; waypoints: Point[]; index: number; bypassObstacleId?: number; bypassDirection?: 1 | -1; openWaterDetour?: boolean }
export type MovementProgressSnapshot = { id: number; goal: Point; bestDistance: number; lastProgressTick: number; bypassObstacleId?: number; bypassBearing?: number; bypassArcProgress?: number }
export type MovementRetrySnapshot = { id: number; goal: Point; tick: number }
export type MovementCoastEscapeSnapshot = { id: number; heading: number; tick: number }
export type CarrierWingService = { slot: number; remaining: number }
export type FalloutZone = Point & { radius: number; sourceTeam?: Team; knownTo?: Team[] }
export type UnitState = Point & { id: number; type: UnitType; team: Team; hp: number; maxHp: number; heading?: number; target: Point | null; targetId: number | null; harvestId: number | null; attackTimer: number; carrying: number; carryResource: Resource | null; embarkedOn: number | null; boardTargetId: number | null; mutated?: boolean; buildingId?: number; shelteredIn?: number; healer?: boolean; aiResourceTarget?: Resource; healingTargetId?: number; aiRecoveryBuildingId?: number; repairBuildingId?: number; behavior?: CombatBehavior; demolishTarget?: boolean; aiArmyTransport?: boolean; aiTransportDestinationRegion?: number; attackMove?: boolean; patrol?: PatrolOrder; guardPoint?: Point; airFlightRemaining?: number; airReturning?: boolean; airServiceRemaining?: number; airReturnTarget?: Point | null; airReturnTargetId?: number | null; airHoldPoint?: Point; airParked?: boolean; nuclearStrikeOrder?: boolean; nuclearPassStage?: 'turn' | 'runway' | 'ingress' | 'pass'; nuclearPassHeading?: number; nuclearBombLoaded?: boolean; nuclearReloadRemaining?: number; nuclearReloadTotal?: number; nuclearCountdown?: number; nuclearTargetTeam?: Team; nuclearAim?: Point; nuclearDefenseGroupCommitted?: boolean; nuclearDefenseTargetId?: number; nuclearDefenseTargetUntil?: number; carrierId?: number; carrierSlot?: number; carrierState?: 'sortie' | 'returning'; carrierWingReady?: number; carrierWingServicing?: CarrierWingService[] }
export type BuildingState = Point & { id: number; type: BuildingType; team: Team; hp: number; maxHp: number; progress: number; queue: BuildingQueueItem[]; rallyPoint?: Point; demolishStartHp?: number; demolishWork?: number }
export type ResourceNode = Point & { id: number; type: Resource; amount: number; maxAmount: number; regrowthRate?: number; sourceBuildingId?: number; starterFor?: Team; ruinId?: number; ruinBuildingType?: BuildingType }
export type NuclearShockZone = Point & { radius: number; remaining: number; duration: number; sourceTeam?: Team; knownTo?: Team[] }
export type Effect = Point & { type: 'hit' | 'blast' | 'dust' | 'splash' | 'build' | 'damage' | 'heal' | 'muzzle' | 'swing'; time: number; maxTime: number; color: string; size: number; label?: string; heading?: number; nuclearTeam?: Team; deathUnitId?:number }
export type Projectile = Point & { targetId: number; fromTeam: Team; sourceUnitId?:number; damage: number; speed: number; type: UnitType | 'tower'; color: string; height?:number; demolish?:boolean }
export type BattleEvent = { type: 'hit' | 'blast' | 'build' | 'heal' | 'air-raid' | 'air-raid-clear' | 'train' | 'advance' | 'research' | 'warning' | 'nuclear-detected' | 'nuclear-warning' | 'nuclear-global-alert' | 'nuclear-explosion' | 'win' | 'work' | 'shot' | 'hoof' | 'recycle'; x?: number; y?: number; team?: Team; message?: string; countdownSeconds?: number; tech?: TechId; unitType?: UnitType | 'tower'; attackerMutated?: boolean; targetMutated?: boolean; targetDomain?: Domain; targetId?: number; targetTeam?: Team; targetType?: UnitType | BuildingType; targetKind?: 'unit' | 'building'; producerId?: number; workKind?: 'build' | 'gather' }
export type GameSnapshot = {
  factions: Faction[]
  playerNames?: string[]
  alliances: number[]
  mapId: MapId
  technologies: TechId[][]
  researchQueue?: Array<ResearchQueueItem | null>
  eraQueue?: Array<EraQueueItem | null>
  era: number[]
  nuclearEraEnabled?: boolean
  nuclearWarheads?: number[]
  nuclearBombQueue?: Array<NuclearBombQueueItem | null>
  falloutZones?: FalloutZone[]
  nuclearShockZones?: NuclearShockZone[]
  /** Position-free nuclear quake timing sent to every seat; geometry stays fog-scoped. */
  nuclearQuakePulses?: number[]
  /** Opaque building IDs let each renderer erase remembered nuclear casualties without exposing their locations. */
  nuclearDestroyedBuildingIds?: number[]
  // v1.816（A-25）：移動路徑表。move() 的 A* 航線、停滯追蹤、重試
  // 視窗與沿岸脫困方向只存在這四張表裡，快照漏掉它們時，中途還原
  // 的船艦會直接朝目標直航、不再沿原航線走（實測：戰艦航線進行中
  // 還原，還原後第一個 tick 即與原局分歧，航向差約 0.12 弧度；追打
  // 它的轟炸機因盤旋中心跟著戰艦走，也同步分歧）。四表只在非空時
  // 寫入快照（與 nuclearWarheads 等選填欄位同一做法），無航線的局
  // 雜湊不變；陣列以單位 id 排序，往返雜湊穩定。還原時原樣帶回，
  // 舊版無此欄位的快照視為空表，仍可還原。
  movementRoutes?: MovementRouteSnapshot[]
  movementProgress?: MovementProgressSnapshot[]
  movementRetryAt?: MovementRetrySnapshot[]
  movementCoastEscape?: MovementCoastEscapeSnapshot[]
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
type RequiredSnapshotKeys={ [Key in keyof GameSnapshot]-?:{} extends Pick<GameSnapshot,Key>?never:Key }[keyof GameSnapshot]
type OptionalSnapshotKeys=Exclude<keyof GameSnapshot,RequiredSnapshotKeys>
/**
 * Compile-time snapshot registry. Every snapshot and entity field must be
 * registered here; adding a typed field without updating this contract fails
 * type checking instead of silently relying on a hand-maintained serializer.
 * Entity arrays are structured-cloned, while optional top-level fields are
 * conditionally emitted by snapshotState().
 */
export const SNAPSHOT_FIELD_REGISTRY={
  required:{factions:true,alliances:true,mapId:true,technologies:true,era:true,wallets:true,units:true,buildings:true,nodes:true,effects:true,projectiles:true,events:true,selected:true,tick:true,time:true,winner:true,id:true,aiClock:true,aiEnabled:true,aiTeams:true,warnings:true},
  optional:{playerNames:true,researchQueue:true,eraQueue:true,nuclearEraEnabled:true,nuclearWarheads:true,nuclearBombQueue:true,falloutZones:true,nuclearShockZones:true,nuclearQuakePulses:true,nuclearDestroyedBuildingIds:true,movementRoutes:true,movementProgress:true,movementRetryAt:true,movementCoastEscape:true,draw:true,aiDifficulty:true,alarmClock:true,alarmClearClock:true,airRaidActive:true,airRaidTeams:true,ceasefire:true,aiLostBuildings:true},
  unit:{x:true,y:true,id:true,type:true,team:true,hp:true,maxHp:true,heading:true,target:true,targetId:true,harvestId:true,attackTimer:true,carrying:true,carryResource:true,embarkedOn:true,boardTargetId:true,mutated:true,buildingId:true,shelteredIn:true,healer:true,aiResourceTarget:true,healingTargetId:true,aiRecoveryBuildingId:true,repairBuildingId:true,behavior:true,demolishTarget:true,aiArmyTransport:true,aiTransportDestinationRegion:true,attackMove:true,patrol:true,guardPoint:true,airFlightRemaining:true,airReturning:true,airServiceRemaining:true,airReturnTarget:true,airReturnTargetId:true,airHoldPoint:true,airParked:true,nuclearStrikeOrder:true,nuclearPassStage:true,nuclearPassHeading:true,nuclearBombLoaded:true,nuclearReloadRemaining:true,nuclearReloadTotal:true,nuclearCountdown:true,nuclearTargetTeam:true,nuclearAim:true,nuclearDefenseGroupCommitted:true,nuclearDefenseTargetId:true,nuclearDefenseTargetUntil:true,carrierId:true,carrierSlot:true,carrierState:true,carrierWingReady:true,carrierWingServicing:true},
  building:{x:true,y:true,id:true,type:true,team:true,hp:true,maxHp:true,progress:true,queue:true,rallyPoint:true,demolishStartHp:true,demolishWork:true},
  buildingQueueItem:{type:true,remaining:true,nuclearBombLoaded:true},
  researchQueueItem:{tech:true,remaining:true,total:true},
  eraQueueItem:{target:true,remaining:true,total:true},
  nuclearBombQueueItem:{remaining:true,total:true},
  movementRoute:{id:true,goal:true,waypoints:true,index:true,bypassObstacleId:true,bypassDirection:true,openWaterDetour:true},
  movementProgress:{id:true,goal:true,bestDistance:true,lastProgressTick:true,bypassObstacleId:true,bypassBearing:true,bypassArcProgress:true},
  movementRetry:{id:true,goal:true,tick:true},
  movementCoastEscape:{id:true,heading:true,tick:true},
  carrierWingService:{slot:true,remaining:true},
  node:{x:true,y:true,id:true,type:true,amount:true,maxAmount:true,regrowthRate:true,sourceBuildingId:true,starterFor:true,ruinId:true,ruinBuildingType:true},
  wallet:{food:true,wood:true,stone:true,metal:true,fuel:true},
  effect:{x:true,y:true,type:true,time:true,maxTime:true,color:true,size:true,label:true,heading:true,nuclearTeam:true,deathUnitId:true},
  projectile:{x:true,y:true,targetId:true,fromTeam:true,sourceUnitId:true,damage:true,speed:true,type:true,color:true,height:true,demolish:true},
  event:{type:true,x:true,y:true,team:true,message:true,countdownSeconds:true,tech:true,unitType:true,attackerMutated:true,targetMutated:true,targetDomain:true,targetId:true,targetTeam:true,targetType:true,targetKind:true,producerId:true,workKind:true},
  falloutZone:{x:true,y:true,radius:true,sourceTeam:true,knownTo:true},
  nuclearShockZone:{x:true,y:true,radius:true,remaining:true,duration:true,sourceTeam:true,knownTo:true},
  ceasefire:{startTick:true,endTick:true,durationSeconds:true,proposer:true},
} satisfies {
  required:Record<RequiredSnapshotKeys,true>
  optional:Record<OptionalSnapshotKeys,true>
  unit:Record<keyof UnitState,true>
  building:Record<keyof BuildingState,true>
  buildingQueueItem:Record<keyof BuildingQueueItem,true>
  node:Record<keyof ResourceNode,true>
  wallet:Record<keyof Wallet,true>
  effect:Record<keyof Effect,true>
  projectile:Record<keyof Projectile,true>
  event:Record<keyof BattleEvent,true>
  researchQueueItem:Record<keyof ResearchQueueItem,true>
  eraQueueItem:Record<keyof EraQueueItem,true>
  nuclearBombQueueItem:Record<keyof NuclearBombQueueItem,true>
  movementRoute:Record<keyof MovementRouteSnapshot,true>
  movementProgress:Record<keyof MovementProgressSnapshot,true>
  movementRetry:Record<keyof MovementRetrySnapshot,true>
  movementCoastEscape:Record<keyof MovementCoastEscapeSnapshot,true>
  carrierWingService:Record<keyof CarrierWingService,true>
  falloutZone:Record<keyof FalloutZone,true>
  nuclearShockZone:Record<keyof NuclearShockZone,true>
  ceasefire:Record<keyof NonNullable<GameSnapshot['ceasefire']>,true>
}
export type GameCheckpoint = { version: 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | typeof GAME_PROTOCOL_VERSION; hash: string; state: GameSnapshot }
export type GameCheckpointDelta = {
  version: typeof GAME_PROTOCOL_VERSION
  baseHash: string
  hash: string
  fields: Record<string, unknown>
  entities: Partial<Record<'units' | 'buildings' | 'nodes', { remove: number[]; upsert: Array<{ id: number; full: boolean; values: Record<string, unknown> }> }>>
}
export type GameCheckpointTransfer =
  | { kind: 'full'; state: GameCheckpoint }
  | { kind: 'delta'; delta: GameCheckpointDelta }
const ENTITY_KEYS = ['units', 'buildings', 'nodes'] as const
// Sparse arrays are omitted from full snapshots while empty. Treating a
// missing field as an empty array lets deltas add or remove movement tables,
// global quake pulses, and opaque destroyed-building IDs without falling back
// to a full snapshot. Applying an empty array deletes the field.
const OPTIONAL_ARRAY_SNAPSHOT_KEYS = ['movementRoutes', 'movementProgress', 'movementRetryAt', 'movementCoastEscape', 'nuclearQuakePulses', 'nuclearDestroyedBuildingIds'] as const
export function diffCheckpoint(previous: GameCheckpoint, next: GameCheckpoint): GameCheckpointDelta | null {
  if (previous.version !== GAME_PROTOCOL_VERSION || next.version !== GAME_PROTOCOL_VERSION) return null
  const previousFields = Object.keys(previous.state).filter(key => !(ENTITY_KEYS as readonly string[]).includes(key)).sort()
  const nextFields = Object.keys(next.state).filter(key => !(ENTITY_KEYS as readonly string[]).includes(key)).sort()
  const fieldDiff = [...previousFields.filter(key => !nextFields.includes(key)), ...nextFields.filter(key => !previousFields.includes(key))]
  if (fieldDiff.some(key => !(OPTIONAL_ARRAY_SNAPSHOT_KEYS as readonly string[]).includes(key))) return null
  const fields: Record<string, unknown> = {}
  for (const key of [...new Set([...Object.keys(previous.state), ...Object.keys(next.state)])] as Array<keyof GameSnapshot>) {
    if ((ENTITY_KEYS as readonly string[]).includes(key)) continue
    const isOptionalArray = (OPTIONAL_ARRAY_SNAPSHOT_KEYS as readonly string[]).includes(key)
    const previousValue = previous.state[key] === undefined && isOptionalArray ? [] : previous.state[key]
    const nextValue = next.state[key] === undefined && isOptionalArray ? [] : next.state[key]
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
  const delta = { version: GAME_PROTOCOL_VERSION as typeof GAME_PROTOCOL_VERSION, baseHash: previous.hash, hash: next.hash, fields, entities }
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
  if (delta.version !== GAME_PROTOCOL_VERSION || previous.version !== GAME_PROTOCOL_VERSION || delta.baseHash !== previous.hash || typeof delta.hash !== 'string' || !delta.fields || typeof delta.fields !== 'object' || !delta.entities || typeof delta.entities !== 'object') return null
  const state = structuredClone(previous.state)
  for (const [key, value] of Object.entries(delta.fields)) {
    if ((ENTITY_KEYS as readonly string[]).includes(key)) return null
    if (key === 'draw') {
      if (typeof value !== 'boolean') return null
      if (value) state.draw = true
      else delete state.draw
      continue
    }
    // Sparse array state (movement tables, global nuclear-quake pulses, and
    // opaque nuclear-destruction tombstones) can be added or removed by a
    // delta: a nonempty array writes the field and an empty array deletes it.
    // Other fields still cannot be introduced implicitly; the final hash
    // verifies the complete state shape.
    if ((OPTIONAL_ARRAY_SNAPSHOT_KEYS as readonly string[]).includes(key)) {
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
  return { version: GAME_PROTOCOL_VERSION, hash: delta.hash, state }
}
type ReplayCommand =
  | { kind: 'command'; x: number; y: number; team: Team; ids: number[]; mode?: 'move' | 'attack-move' | 'patrol' | 'guard' | 'rally' | 'behavior-attack' | 'behavior-defense' | 'demolish' | 'takeoff' | 'nuclear-strike' }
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
export type GameReplay = { version: 1 | 2 | 3 | 4 | 5; initial: GameCheckpoint; endTick: number; actions: ReplayAction[]; finalHash: string }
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
  return findFortificationDirectNeighbors(buildings, building, type => BUILDING[type as BuildingType].radius)
}
export const fortificationAxes = calculateFortificationAxes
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
const NUCLEAR_RELEASE_CORRIDOR_RADIUS=24
const B2_FLIGHT_WORLD_MARGIN=20
// A pass line needs room for both the release corridor and a meaningful
// fixed-wing turn-in. Merely having one unit beyond the blast radius can
// produce an order that can never align safely with its ingress.
const B2_MIN_PASS_CLEARANCE=NUCLEAR_RELEASE_CORRIDOR_RADIUS+(UNIT_TURN_RADIUS.b2??200)*1.5
function b2PassClearance(point:Point,dx:number,dy:number){
  const rayDistance=(x:number,y:number)=>Math.min(x>1e-6?(WORLD.width-B2_FLIGHT_WORLD_MARGIN-point.x)/x:x< -1e-6?(point.x-B2_FLIGHT_WORLD_MARGIN)/-x:Infinity,y>1e-6?(WORLD.height-B2_FLIGHT_WORLD_MARGIN-point.y)/y:y< -1e-6?(point.y-B2_FLIGHT_WORLD_MARGIN)/-y:Infinity)
  return Math.min(rayDistance(dx,dy),rayDistance(-dx,-dy))
}
function b2NuclearEgressRunout(aim:Point,heading:number){
  const dx=Math.cos(heading),dy=Math.sin(heading),available=b2PassClearance(aim,dx,dy),turnRadius=UNIT_TURN_RADIUS.b2??230,runout=Math.max(NUCLEAR_LETHAL_RADIUS+40,Math.min(NUCLEAR_LETHAL_RADIUS+turnRadius+60,available-24)),goalAlong=Math.min(available-8,runout+80)
  return {dx,dy,runout,waypoint:{x:aim.x+dx*goalAlong,y:aim.y+dy*goalAlong}}
}
function b2NuclearEgressCentre(centre:Point,aim:Point,orbitRadius:number):Point{
  const need=orbitRadius+NUCLEAR_LETHAL_RADIUS+200,d=D(centre,aim)
  if(d>=need)return centre
  const dx=d<1?1:(centre.x-aim.x)/d,dy=d<1?0:(centre.y-aim.y)/d,shift=need-d
  return{x:Math.min(WORLD.width-100,Math.max(100,centre.x+dx*shift)),y:Math.min(WORLD.height-100,Math.max(100,centre.y+dy*shift))}
}
function b2BestPass(point:Point,heading=0){
  const horizontal=Math.max(0,Math.min(point.x-B2_FLIGHT_WORLD_MARGIN,WORLD.width-B2_FLIGHT_WORLD_MARGIN-point.x)),vertical=Math.max(0,Math.min(point.y-B2_FLIGHT_WORLD_MARGIN,WORLD.height-B2_FLIGHT_WORLD_MARGIN-point.y)),base=Math.atan2(vertical,horizontal)
  // Prefer the bomber's direct approach when that line leaves enough room on
  // both sides of the aim. A maximum-clearance diagonal is only a fallback;
  // forcing it on a safe straight-in route adds a needless turn and delays
  // the commanded flyover.
  const angles=[heading,base,Math.PI-base,Math.PI+base,Math.PI*2-base]
  const candidates=angles.map((angle,index)=>{const dx=Math.cos(angle),dy=Math.sin(angle),available=b2PassClearance(point,dx,dy),turn=Math.abs(Math.atan2(Math.sin(angle-heading),Math.cos(angle-heading)));return{angle,dx,dy,available,turn,index}}),bestClearance=Math.max(...candidates.map(candidate=>candidate.available))
  const safeApproach=candidates.filter(candidate=>candidate.available>=B2_MIN_PASS_CLEARANCE).sort((a,b)=>a.turn-b.turn||a.index-b.index)[0]
  if(safeApproach)return safeApproach
  return candidates.filter(candidate=>bestClearance-candidate.available<1e-6).sort((a,b)=>a.turn-b.turn||a.index-b.index)[0]
}
function b2IngressRoute(point:Point,heading=0){
  const pass=b2BestPass(point,heading),desiredDistance=Math.max(NUCLEAR_RELEASE_CORRIDOR_RADIUS+96,(UNIT_TURN_RADIUS.b2??200)*2.5),passDistance=Math.min(desiredDistance,Math.max(NUCLEAR_RELEASE_CORRIDOR_RADIUS+1,pass.available-24))
  return{pass,passDistance,entry:{x:point.x-pass.dx*passDistance,y:point.y-pass.dy*passDistance}}
}
function b2TurnInPoint(unit:UnitState,target:Point,radius=Math.max(1,UNIT_TURN_RADIUS.b2??200)){
  const heading=unit.heading??Math.atan2(target.y-unit.y,target.x-unit.x),targetHeading=Math.atan2(target.y-unit.y,target.x-unit.x),delta=Math.atan2(Math.sin(targetHeading-heading),Math.cos(targetHeading-heading)),direction=delta<0?-1:1,turnRadius=Math.max(1,radius),center={x:unit.x-Math.sin(heading)*direction*turnRadius,y:unit.y+Math.cos(heading)*direction*turnRadius},startRadial=heading-direction*Math.PI/2,endRadial=startRadial+delta
  return{x:center.x+Math.cos(endRadial)*turnRadius,y:center.y+Math.sin(endRadial)*turnRadius}
}
function b2NeedsForwardRunway(unit:UnitState,aim:Point){
  const toAim=Math.atan2(aim.y-unit.y,aim.x-unit.x),heading=unit.heading??toAim
  const route=b2IngressRoute(aim,b2ApproachHeading(unit,aim)),along=(unit.x-aim.x)*route.pass.dx+(unit.y-aim.y)*route.pass.dy
  // If the aircraft has already crossed the selected ingress plane, turning
  // directly toward that waypoint makes a fixed-wing chase it from the wrong
  // side. First clear forward, then turn onto the locked release corridor.
  const alreadyPastIngress=along>-route.passDistance+NUCLEAR_RELEASE_CORRIDOR_RADIUS
  const nearAimForwardRunway=D(unit,aim)<=NUCLEAR_RELEASE_CORRIDOR_RADIUS&&Math.cos(toAim-heading)>0
  if(!alreadyPastIngress&&!nearAimForwardRunway)return false
  const runway=(UNIT_TURN_RADIUS.b2??200)*4,x=unit.x+Math.cos(heading)*runway,y=unit.y+Math.sin(heading)*runway
  return x>=20&&x<=WORLD.width-20&&y>=20&&y<=WORLD.height-20
}
function b2MissionTurnRadius(aim:Point){
  // Mission geometry must use the same radius as the fixed-wing steering
  // controller. Smaller tactical radii placed the turn waypoint inside the
  // aircraft's physical arc, so the B-2 kept circling the waypoint and never
  // reached its release corridor (especially on short, already-aligned runs).
  // Edge targets are handled by selecting a pass with enough map clearance,
  // not by asking the aircraft to make an impossible tighter turn.
  return UNIT_TURN_RADIUS.b2??200
}
function b2MissionHeadingDelta(heading:number,lockedHeading:number){
  return Math.atan2(Math.sin(lockedHeading-heading),Math.cos(lockedHeading-heading))
}
function b2MissionRunwayCaptured(unit:Point,runway:Point){
  return D(unit,runway)<=(UNIT_TURN_RADIUS.b2??200)*1.5
}
function b2MissionTurnAligned(heading:number,lockedHeading:number){
  return Math.abs(b2MissionHeadingDelta(heading,lockedHeading))<=.25
}
function b2MissionIngressMetrics(unit:UnitState,aim:Point,entry:Point){
  const passLength=D(aim,entry),passDx=(aim.x-entry.x)/(passLength||1),passDy=(aim.y-entry.y)/(passLength||1),along=(unit.x-aim.x)*passDx+(unit.y-aim.y)*passDy,crossTrack=Math.abs((unit.x-aim.x)*passDy-(unit.y-aim.y)*passDx),headingDelta=Math.abs(b2MissionHeadingDelta(unit.heading??0,Math.atan2(passDy,passDx)))
  return{passLength,passDx,passDy,along,crossTrack,headingDelta}
}
function b2MissionPassedIngress(unit:UnitState,aim:Point,entry:Point){
  const metrics=b2MissionIngressMetrics(unit,aim,entry)
  return metrics.along>-metrics.passLength+NUCLEAR_RELEASE_CORRIDOR_RADIUS&&metrics.crossTrack>NUCLEAR_RELEASE_CORRIDOR_RADIUS
}
function b2MissionCanCapturePass(unit:UnitState,aim:Point,entry:Point,turnRadius:number){
  const metrics=b2MissionIngressMetrics(unit,aim,entry)
  return D(unit,entry)<=turnRadius*2&&metrics.along<=-metrics.passLength+turnRadius*2&&metrics.crossTrack<=NUCLEAR_RELEASE_CORRIDOR_RADIUS&&metrics.headingDelta<=1.5
}
function b2MissionMissedRelease(unit:UnitState,aim:Point,passHeading:number,releaseWaypoint:Point){
  const passDx=Math.cos(passHeading),passDy=Math.sin(passHeading),waypointDx=releaseWaypoint.x-aim.x,waypointDy=releaseWaypoint.y-aim.y,along=(unit.x-aim.x)*passDx+(unit.y-aim.y)*passDy,crossTrack=Math.abs((unit.x-aim.x)*passDy-(unit.y-aim.y)*passDx),releaseDistance=Math.max(0,waypointDx*passDx+waypointDy*passDy),passedAimOffCorridor=along>0&&crossTrack>NUCLEAR_RELEASE_CORRIDOR_RADIUS&&releaseDistance-along>96
  return crossTrack>NUCLEAR_RELEASE_CORRIDOR_RADIUS&&(along>releaseDistance+NUCLEAR_RELEASE_CORRIDOR_RADIUS||passedAimOffCorridor)
}
function b2MissionReleaseFuelThreshold(unit:UnitState,aim:Point,missionTarget:Point,stage:UnitState['nuclearPassStage'],speed:number){
  const turnMargin=(UNIT_TURN_RADIUS.b2??200)*1.5,route=b2IngressRoute(aim,b2ApproachHeading(unit,aim))
  const releaseDistance=stage==='pass'?Math.max(0,D(unit,aim)-NUCLEAR_RELEASE_CORRIDOR_RADIUS):stage==='ingress'?D(unit,missionTarget)+D(aim,missionTarget)+turnMargin:D(unit,missionTarget)+D(missionTarget,route.entry)+route.passDistance+turnMargin
  return releaseDistance/Math.max(1,speed)+2
}
function b2MissionRunwayPoint(unit:UnitState){
  const heading=unit.heading??0
  const runway=(UNIT_TURN_RADIUS.b2??200)*4
  return{x:clamp(unit.x+Math.cos(heading)*runway,20,WORLD.width-20),y:clamp(unit.y+Math.sin(heading)*runway,20,WORLD.height-20)}
}
function b2LowFuelRecoveryRoute(unit:UnitState,aim:Point){
  // A short-fuel bomber may have drifted laterally while turning. Rebuild the
  // pass from its current position so the next entry remains reachable and
  // the aircraft does not chase a stale corridor across the aim.
  return b2IngressRoute(aim,b2ApproachHeading(unit,aim))
}
function b2MissionTurnPoint(unit:UnitState,aim:Point,pass:Pick<ReturnType<typeof b2BestPass>,'dx'|'dy'>,turnRadius=Math.max(1,UNIT_TURN_RADIUS.b2??200)){
  return b2TurnInPoint(unit,{x:unit.x+pass.dx,y:unit.y+pass.dy},turnRadius)
}
function b2ApproachHeading(unit:UnitState,point:Point){
  if(D(unit,point)>NUCLEAR_RELEASE_CORRIDOR_RADIUS)return Math.atan2(point.y-unit.y,point.x-unit.x)
  const heading=unit.heading??0,distance=D(unit,point),toAim=Math.atan2(point.y-unit.y,point.x-unit.x)
  // If the aim is already in front of a nearby bomber, keep that live heading
  // and let the swept pass release over the target. Reversing here sends a
  // close bomber through a long runway-and-return loop, giving defenders time
  // to force a loaded crash beside the target before the warning countdown.
  // When the aim is behind the aircraft (or exactly under it), first set up a
  // forward approach on the opposite side as before.
  return distance>1&&Math.cos(toAim-heading)>.05?heading:heading+Math.PI
}
function b2CanStartReleasePass(unit:UnitState,aim:Point,pass:Pick<ReturnType<typeof b2BestPass>,'dx'|'dy'>){
  const along=(unit.x-aim.x)*pass.dx+(unit.y-aim.y)*pass.dy,crossTrack=Math.abs((unit.x-aim.x)*pass.dy-(unit.y-aim.y)*pass.dx),headingDelta=Math.abs(Math.atan2(Math.sin(Math.atan2(pass.dy,pass.dx)-(unit.heading??0)),Math.cos(Math.atan2(pass.dy,pass.dx)-(unit.heading??0))))
  // Far from the aim, enter only when already aligned. Near the aim, the
  // controlled pass can turn onto its locked line while it is still behind
  // the release plane; this avoids sending an almost-there bomber through a
  // full outer turn and ingress loop. The swept segment remains the only
  // release trigger.
  const nearAimTurnRoom=D(unit,aim)<=(UNIT_TURN_RADIUS.b2??200)*1.5
  return along<=-NUCLEAR_RELEASE_CORRIDOR_RADIUS&&crossTrack<=NUCLEAR_RELEASE_CORRIDOR_RADIUS&&headingDelta<=(nearAimTurnRoom?0.9:0.25)
}
function b2InitialMissionRoute(unit:UnitState,aim:Point){
  // Player orders, their sortie preflight, and AI assignments must select the
  // same first waypoint and stage; otherwise the shared pass heading can be
  // paired with different turn geometry before the fixed-wing controller runs.
  const route=b2IngressRoute(aim,b2ApproachHeading(unit,aim)),startsPass=b2CanStartReleasePass(unit,aim,route.pass),headingDelta=Math.atan2(Math.sin(route.pass.angle-(unit.heading??route.pass.angle)),Math.cos(route.pass.angle-(unit.heading??route.pass.angle))),needsForwardRunway=b2NeedsForwardRunway(unit,aim),needsTurn=!startsPass&&(Math.abs(headingDelta)>.9||needsForwardRunway)
  const stage:B2MissionStage=startsPass?'pass':needsForwardRunway?'runway':needsTurn?'turn':'ingress'
  const target=startsPass?b2ReleaseWaypoint(aim,route.pass):needsForwardRunway?b2MissionRunwayPoint(unit):needsTurn?b2MissionTurnPoint(unit,aim,route.pass,b2MissionTurnRadius(aim)):route.entry
  return{...route,startsPass,needsForwardRunway,stage,target}
}
function b2ReleaseWaypoint(aim:Point,pass:Pick<ReturnType<typeof b2BestPass>,'dx'|'dy'>){
  const desiredDistance=(UNIT_TURN_RADIUS.b2??200)*3,beyondDistance=Math.max(NUCLEAR_RELEASE_CORRIDOR_RADIUS+1,Math.min(desiredDistance,b2PassClearance(aim,pass.dx,pass.dy)-1))
  // Clamp the distance along the selected release line before constructing the
  // waypoint. Clamping x/y independently rotates the actual steering target
  // near map edges and can pull the bomber outside the 24-unit release lane.
  return{x:aim.x+pass.dx*beyondDistance,y:aim.y+pass.dy*beyondDistance}
}
function b2BestPassClearance(point:Point){
  return b2BestPass(point).available
}
export function segmentCrossesPoint(start:Point,end:Point,point:Point,radius:number){
  const dx=end.x-start.x,dy=end.y-start.y,lengthSq=dx*dx+dy*dy
  if(lengthSq<1e-8)return false
  const startAlong=(start.x-point.x)*dx+(start.y-point.y)*dy,endAlong=(end.x-point.x)*dx+(end.y-point.y)*dy
  // A touch at the release plane is not a flyover yet. Keep the order armed
  // until a later position is strictly past the commanded point's plane.
  // A prior tick may have ended exactly on the release plane. Treat that
  // boundary as the start of the next segment so a valid fly-through cannot
  // become permanently unarmed after touching the plane on a tick boundary.
  return startAlong<=1e-6&&endAlong>1e-6&&segmentDistance(point,start,end)<=radius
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
const CHECKPOINT_CURRENT_FIELDS=new Set([...Object.keys(SNAPSHOT_FIELD_REGISTRY.required),...Object.keys(SNAPSHOT_FIELD_REGISTRY.optional)])
const CHECKPOINT_V10_FIELDS=new Set([...CHECKPOINT_CURRENT_FIELDS].filter(key=>key!=='nuclearPassStage'))
const CHECKPOINT_V9_FIELDS=new Set([...CHECKPOINT_V10_FIELDS].filter(key=>key!=='nuclearQuakePulses'&&key!=='nuclearDestroyedBuildingIds'))
const CHECKPOINT_RECORD_FIELDS={
  unit:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.unit)),building:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.building)),
  node:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.node)),wallet:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.wallet)),
  effect:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.effect)),projectile:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.projectile)),
  event:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.event)),buildingQueueItem:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.buildingQueueItem)),
  carrierWingService:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.carrierWingService)),researchQueueItem:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.researchQueueItem)),
  eraQueueItem:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.eraQueueItem)),nuclearBombQueueItem:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.nuclearBombQueueItem)),
  movementRoute:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.movementRoute)),movementProgress:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.movementProgress)),
  movementRetry:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.movementRetry)),movementCoastEscape:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.movementCoastEscape)),
  falloutZone:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.falloutZone)),nuclearShockZone:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.nuclearShockZone)),
  ceasefire:new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY.ceasefire)),
}
function hasOnlyRegisteredFields(value:unknown,kind:keyof typeof CHECKPOINT_RECORD_FIELDS){
  return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(key=>CHECKPOINT_RECORD_FIELDS[kind].has(key))
}
const recordArray=(value:unknown):unknown[]=>Array.isArray(value)?value:[]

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
  researchQueue: Array<ResearchQueueItem | null>
  eraQueue: Array<EraQueueItem | null>
  era: number[]
  nuclearEraEnabled = false
  nuclearWarheads: number[] = []
  nuclearBombQueue: Array<NuclearBombQueueItem | null> = []
  falloutZones: FalloutZone[] = []
  nuclearShockZones: NuclearShockZone[] = []
  nuclearQuakePulses: number[] = []
  nuclearDestroyedBuildingIds: number[] = []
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
  private aiBuildDiagnosticObserver?: (event:{team:Team;buildingType:BuildingType;stage:'precheck'|'candidate'|'existing-site'|'accepted';reason:string;x?:number;y?:number;assignedWorkers?:number;candidateWorkers?:number})=>void
  aiAirfieldBudgetDiagnosticObserver?: (event:{team:Team;unitType?:UnitType;spend:Wallet;wallet:Wallet;airfieldCost:Wallet;reserve:Wallet})=>void
  private nuclearReachabilityDiagnosticTick=-1
  private nuclearReachabilityDiagnostics=new Map<string,{tick:number;defenderId:number;targetId:number;reason:'post-ineligible'|'no-group-capacity'|'forecast-unreachable'|'reachable'|'capacity-full'|'committed-post';groupSize:number;requiredHits:number|null}>()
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
  private aiIslandRouteFailureReplanTick = new Map<Team,number>()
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
  private replayLegacyFalloutRules=false
  private replayPlayback: { actions: ReplayAction[]; index: number; endTick: number; finalHash: string; legacyEffectHash: boolean; legacyFalloutRules:boolean; legacyDeathEffectIds:boolean } | null = null
  private replaySource: { initial: GameCheckpoint; actions: ReplayAction[]; endTick: number; finalHash: string; legacyEffectHash: boolean; legacyFalloutRules:boolean; legacyDeathEffectIds:boolean } | null = null
  replayComplete = false
  replayVerified: boolean | null = null
  get replayEndTick() { return this.replayPlayback?.endTick ?? this.replaySource?.endTick ?? this.tick }
  get replayStartTick() { return this.replaySource?.initial.state.tick ?? this.replayStart?.state.tick ?? 0 }
  nuclearReachabilityDiagnosticSnapshot(){return [...this.nuclearReachabilityDiagnostics.values()].map(value=>({...value}))}
  private pendingReplayHash: { hash:string; legacyEffectHash:boolean; legacyDeathEffectIds:boolean } | null = null
  private runningAi = false
  private suppressReplayRecord = false
  private unitBuckets = new Map<string, UnitState[]>()
  private buildingBuckets = new Map<string, BuildingState[]>()
  private readonly bucketSize = 64
  private spatialBucketEpoch = -1
  get maxEra() { return this.nuclearEraEnabled ? 4 : 3 }

  private fairOrder<T>(items:T[]):T[]{return this.tick%2===0?[...items].reverse():items}
  private fairOrderIndexBefore(firstIndex:number,secondIndex:number,tick=this.tick){return tick%2===0?firstIndex>secondIndex:firstIndex<secondIndex}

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
    const islesResources: Array<[Resource,number,number,number]> = MAPS.isles.islands.flatMap((island,index)=>(['food','wood','stone','metal','fuel'] as Resource[]).map((type,resourceIndex):[Resource,number,number,number]=>{
      const baseAngle=[-2.5,-1.1,.25,1.55,2.75][resourceIndex]
      const angle=index===0?baseAngle:index===1?Math.PI-baseAngle:index===2?-baseAngle:Math.PI+baseAngle,radius=.48
      const amount=type==='food'?2100:type==='wood'?1600:type==='stone'?1100:type==='metal'?1300:800
      return [type,island.x+Math.cos(angle)*island.rx*radius,island.y+Math.sin(angle)*island.ry*radius,amount]
    }))
    const islesWoodReserves:Array<[Resource,number,number,number]>=MAPS.isles.islands.map((island,index)=>{
      const baseAngle=-.38,angle=index===0?baseAngle:index===1?Math.PI-baseAngle:index===2?-baseAngle:Math.PI+baseAngle,radius=.72
      return ['wood',island.x+Math.cos(angle)*island.rx*radius,island.y+Math.sin(angle)*island.ry*radius,1100] as [Resource,number,number,number]
    })
    const islesWoodSupplies:Array<[Resource,number,number,number]>=MAPS.isles.islands.map((island,index)=>{
      const baseAngle=-.38,angle=index===0?baseAngle:index===1?Math.PI-baseAngle:index===2?-baseAngle:Math.PI+baseAngle,radius=.42
      return ['wood',island.x+Math.cos(angle)*island.rx*radius,island.y+Math.sin(angle)*island.ry*radius,1200] as [Resource,number,number,number]
    })
    const mapResources=this.mapId==='isles'?[...islesResources,...islesWoodReserves,...islesWoodSupplies]:[]
    for (let i=0;i<mapResources.length;i++) {
      const [type,baseX,baseY,amount] = mapResources[i]
      const x = baseX, y = baseY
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
  enableReplayRecording() { this.suppressReplayRecord = false;this.replayLegacyFalloutRules=false; this.replayStart = this.checkpoint(); this.replayActions = [];this.replayActionBytes=0;this.replayRecordingOverflow=false }
  replayData(): GameReplay | null {
    if (!this.replayStart || this.replayPlayback || this.replayRecordingOverflow) return null
    return { version: 5, initial: structuredClone(this.replayStart), endTick: this.tick, actions: structuredClone(this.replayActions), finalHash: this.replayHash() }
  }
  restoreReplayRecording(value: unknown, overflowed = false): boolean {
    if (overflowed) {
      this.replayStart = null
      this.replayActions = []
      this.replayActionBytes = 0
      this.replayRecordingOverflow = true
      this.replayPlayback = null
      this.replaySource = null
      this.suppressReplayRecord = true
      return true
    }
    const validated = loadReplay(value)
    if (!validated || validated.replayEndTick !== this.tick) return false
    const replay = value as GameReplay
    // A resumed legacy replay cannot be extended under current simulation
    // rules without creating a mixed-rules recording. Keep playback support
    // for the old file, but restart recording from the already restored
    // current checkpoint when a persisted room resumes.
    if(replay.version<5){
      this.replayStart=this.checkpoint();this.replayActions=[];this.replayActionBytes=0;this.replayRecordingOverflow=false
      this.replayPlayback=null;this.replaySource=null;this.replayLegacyFalloutRules=false;this.replayComplete=false;this.replayVerified=null;this.pendingReplayHash=null;this.suppressReplayRecord=false
      return true
    }
    const actions = structuredClone(replay.actions)
    const actionBytes = actions.reduce((total, action) => total + JSON.stringify(action).length + 32, 0)
    if (actionBytes > REPLAY_ACTION_LOG_LIMIT) return false
    this.replayStart = structuredClone(replay.initial)
    this.replayLegacyFalloutRules=false
    this.replayActions = actions
    this.replayActionBytes = actionBytes
    this.replayRecordingOverflow = false
    this.replayPlayback = null
    this.replaySource = null
    this.replayComplete = false
    this.replayVerified = null
    this.pendingReplayHash = null
    this.suppressReplayRecord = false
    return true
  }
  private replayHash(legacyEffectHash=false,legacyDeathEffectIds=false) { const state = this.snapshotState(); state.selected = []; if(legacyDeathEffectIds)for(const effect of state.effects)delete effect.deathUnitId; if(legacyEffectHash){for(const effect of state.effects)delete effect.nuclearTeam;delete state.nuclearQuakePulses;delete state.nuclearDestroyedBuildingIds;for(const zone of state.falloutZones??[]){delete zone.sourceTeam;delete zone.knownTo}for(const zone of state.nuclearShockZones??[]){delete zone.sourceTeam;delete zone.knownTo}} return hashText(stableStringify(state)) }
  beginReplay(actions: ReplayAction[], endTick: number, finalHash: string, legacyEffectHash=false,legacyFalloutRules=false,legacyDeathEffectIds=false) {
    this.replayActions = []
    this.replayActionBytes=0;this.replayRecordingOverflow=false
    const copy = structuredClone(actions)
    this.replaySource = { initial: structuredClone(this.replayStart ?? this.checkpoint()), actions: copy, endTick, finalHash, legacyEffectHash,legacyFalloutRules,legacyDeathEffectIds }
    this.replayPlayback = { actions: copy, index: 0, endTick, finalHash, legacyEffectHash,legacyFalloutRules,legacyDeathEffectIds }
    this.replayLegacyFalloutRules=legacyFalloutRules
    this.suppressReplayRecord = true
    this.replayComplete = false
    this.replayVerified = null
    this.pendingReplayHash = null
  }
  seekReplay(targetTick: number) {
    const source = this.replaySource
    if (!source || !Number.isFinite(targetTick)) return false
    const target = clamp(Math.trunc(targetTick), source.initial.state.tick, source.endTick)
    if (!this.restoreCheckpoint(source.initial, true,source.legacyFalloutRules)) return false
    this.replaySource = source
    this.beginReplay(source.actions, source.endTick, source.finalHash, source.legacyEffectHash,source.legacyFalloutRules,source.legacyDeathEffectIds)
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
    if (!this.restoreCheckpoint(source.initial, true,source.legacyFalloutRules)) return false
    this.replaySource = source
    this.beginReplay(source.actions, source.endTick, source.finalHash, source.legacyEffectHash,source.legacyFalloutRules,source.legacyDeathEffectIds)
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
    if(this.nuclearQuakePulses.length)state.nuclearQuakePulses=[...this.nuclearQuakePulses]
    if(this.nuclearDestroyedBuildingIds.length)state.nuclearDestroyedBuildingIds=[...this.nuclearDestroyedBuildingIds]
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
    return { version: GAME_PROTOCOL_VERSION, hash: hashText(stableStringify(state)), state }
  }
  checkpointFor(team: Team): GameCheckpoint {
    const state = this.snapshotState()
    const knowsNuclearZone=(zone:FalloutZone|NuclearShockZone)=>this.isVisible(team,zone)||zone.sourceTeam!==undefined&&this.isAlly(team,zone.sourceTeam)||zone.knownTo?.some(knownTeam=>this.isAlly(team,knownTeam))===true
    // Keep the per-seat state in the same canonical shape snapshotState()
    // emits: it omits empty optional arrays, and restore hashes that shape.
    if(state.falloutZones){state.falloutZones=state.falloutZones.filter(knowsNuclearZone);if(!state.falloutZones.length)delete state.falloutZones}
    if(state.nuclearShockZones){state.nuclearShockZones=state.nuclearShockZones.filter(knowsNuclearZone);if(!state.nuclearShockZones.length)delete state.nuclearShockZones}
    state.units = state.units.filter(unit => unit.mutated?this.isVisible(team,unit):this.isAlly(team, unit.team) || this.isVisible(team, unit) || unit.type==='b2'&&(unit.nuclearStrikeOrder===true||unit.nuclearCountdown!==undefined)&&unit.nuclearTargetTeam!==undefined&&this.isAlly(team,unit.nuclearTargetTeam))
    // v1.816（A-25）：分席快照的移動表只留己方單位——航線目標與
    // 脫困方向會洩漏敵艦去向。己方航線照常帶回，還原後己方船艦不
    // 會因失去航線而改道；可見敵艦的航線不帶（與既有做法一致：分席
    // 快照本就不保證敵方行為完整重現，只保證己方狀態可還原）。
    {
    const alliedIds = new Set(state.units.filter(unit => !unit.mutated&&this.isAlly(team, unit.team)).map(unit => unit.id))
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
    state.effects = state.effects.filter(effect => (effect.nuclearTeam!==undefined&&this.isAlly(team,effect.nuclearTeam))||this.isVisible(team,effect))
    state.projectiles = state.projectiles.filter(projectile => this.isAlly(team,projectile.fromTeam) || this.isVisible(team, projectile)).map(projectile=>{
      if(this.isAlly(team,projectile.fromTeam))return projectile
      const {sourceUnitId,...visibleProjectile}=projectile
      return visibleProjectile
    })
    state.events = state.events.filter(event=>canReceiveBattleEvent(event,team,point=>this.isVisible(team,point),otherTeam=>this.isAlly(team,otherTeam)))
    state.wallets = state.wallets.map((wallet, index) => index === team ? wallet : empty())
    state.era = state.era.map((era, index) => index === team ? era : 0)
    state.technologies = state.technologies.map((techs, index) => index === team ? techs : [])
    state.researchQueue = state.researchQueue?.map((queue, index) => index === team ? queue : null)
    state.eraQueue = state.eraQueue?.map((queue, index) => index === team ? queue : null)
    state.nuclearWarheads = state.nuclearWarheads?.map((count,index)=>index===team?count:0)
    state.nuclearBombQueue = state.nuclearBombQueue?.map((queue,index)=>index===team?queue:null)
    state.selected = []
    state.airRaidTeams=state.airRaidTeams?.filter(value=>this.isAlly(team,value))
    if(state.airRaidTeams?.length===0)delete state.airRaidTeams
    state.aiEnabled = false
    state.aiTeams = []
    return { version: GAME_PROTOCOL_VERSION, hash: hashText(stableStringify(state)), state }
  }
  restoreCheckpoint(value: unknown, preserveReplaySource = false,preserveLegacyFalloutRules=false): boolean {
    if (!value || typeof value !== 'object') return false
    const checkpoint = value as Partial<GameCheckpoint>
    if ((checkpoint.version !== 8&&checkpoint.version !== 9&&checkpoint.version !== 10&&checkpoint.version !== 11&&checkpoint.version !== 12&&checkpoint.version !== 13&&checkpoint.version !== 14&&checkpoint.version !== 15&&checkpoint.version !== 16&&checkpoint.version !== 17&&checkpoint.version !== 18&&checkpoint.version !== 19&&checkpoint.version !== 20&&checkpoint.version !== GAME_PROTOCOL_VERSION) || typeof checkpoint.hash !== 'string' || !checkpoint.state || typeof checkpoint.state !== 'object') return false
    const state = checkpoint.state as GameSnapshot
    if(checkpoint.version<GAME_PROTOCOL_VERSION&&Array.isArray(state.effects)&&state.effects.some(effect=>effect?.deathUnitId!==undefined))return false
    if(checkpoint.version===GAME_PROTOCOL_VERSION&&Object.keys(state).some(key=>!CHECKPOINT_CURRENT_FIELDS.has(key)))return false
    if(checkpoint.version===8&&Object.keys(state).some(key=>!CHECKPOINT_V8_FIELDS.has(key)))return false
    if(checkpoint.version===9&&Object.keys(state).some(key=>!CHECKPOINT_V9_FIELDS.has(key)))return false
    if(checkpoint.version===10&&Object.keys(state).some(key=>!CHECKPOINT_V10_FIELDS.has(key)))return false
    if(checkpoint.version<11&&Array.isArray(state.units)&&state.units.some(unit=>unit?.nuclearPassStage!==undefined))return false
    if(checkpoint.version<15&&Array.isArray(state.units)&&state.units.some(unit=>unit?.nuclearPassStage==='runway'))return false
    if(checkpoint.version<16&&Array.isArray(state.projectiles)&&state.projectiles.some(projectile=>projectile?.sourceUnitId!==undefined))return false
    if(checkpoint.version===9&&Array.isArray(state.effects)&&state.effects.some(effect=>effect?.nuclearTeam!==undefined))return false
    if(checkpoint.version===9&&[...(state.falloutZones??[]),...(state.nuclearShockZones??[])].some(zone=>zone.sourceTeam!==undefined||zone.knownTo!==undefined))return false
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
    const validZoneKnowledge=(zone:FalloutZone|NuclearShockZone)=>zone.sourceTeam===undefined||Number.isInteger(zone.sourceTeam)&&zone.sourceTeam>=0&&zone.sourceTeam<state.factions.length
    const validKnownTo=(zone:FalloutZone|NuclearShockZone)=>zone.knownTo===undefined||Array.isArray(zone.knownTo)&&zone.knownTo.length<=8&&zone.knownTo.every(team=>Number.isInteger(team)&&team>=0&&team<state.factions.length)&&new Set(zone.knownTo).size===zone.knownTo.length
    if(state.falloutZones!==undefined&&(!Array.isArray(state.falloutZones)||state.falloutZones.length>NUCLEAR_FALLOUT_ZONE_CAP||state.falloutZones.some(zone=>!zone||!Number.isFinite(zone.x)||!Number.isFinite(zone.y)||zone.x<0||zone.x>WORLD.width||zone.y<0||zone.y>WORLD.height||!Number.isFinite(zone.radius)||zone.radius<40||zone.radius>400||!validZoneKnowledge(zone)||!validKnownTo(zone))))return false
    if(state.nuclearShockZones!==undefined&&(!Array.isArray(state.nuclearShockZones)||state.nuclearShockZones.length>64||state.nuclearShockZones.some(zone=>!zone||!Number.isFinite(zone.x)||!Number.isFinite(zone.y)||zone.x<0||zone.x>WORLD.width||zone.y<0||zone.y>WORLD.height||zone.radius!==NUCLEAR_SHOCK_RADIUS||zone.duration!==NUCLEAR_SHOCK_DURATION||!Number.isFinite(zone.remaining)||zone.remaining<=0||zone.remaining>zone.duration||!validZoneKnowledge(zone)||!validKnownTo(zone))))return false
    if(state.nuclearQuakePulses!==undefined&&(!Array.isArray(state.nuclearQuakePulses)||state.nuclearQuakePulses.length>64||state.nuclearQuakePulses.some((startedAt,index)=>!Number.isFinite(startedAt)||startedAt<0||startedAt>state.time||state.time-startedAt>NUCLEAR_QUAKE_DURATION_SECONDS||index>0&&startedAt<state.nuclearQuakePulses![index-1])))return false
    if(state.nuclearDestroyedBuildingIds!==undefined&&(!Array.isArray(state.nuclearDestroyedBuildingIds)||state.nuclearDestroyedBuildingIds.length>10000||state.nuclearDestroyedBuildingIds.some((id,index)=>!Number.isInteger(id)||id<1||index>0&&id<=state.nuclearDestroyedBuildingIds![index-1])))return false
    const maxEra=state.nuclearEraEnabled===true?4:3
    if (state.eraQueue !== undefined && (!Array.isArray(state.eraQueue) || state.eraQueue.length !== state.factions.length || state.eraQueue.some(queue => queue !== null && (!queue || !Number.isInteger(queue.target) || queue.target < 1 || queue.target > maxEra || !Number.isFinite(queue.remaining) || !Number.isFinite(queue.total) || queue.remaining < 0 || queue.total <= 0 || queue.remaining > queue.total)))) return false
    if (!Array.isArray(state.era) || state.era.length !== state.factions.length || state.era.some(v => !Number.isInteger(v) || v < 0 || v > maxEra)) return false
    if(state.airRaidTeams!==undefined&&(!Array.isArray(state.airRaidTeams)||state.airRaidTeams.some(team=>!Number.isInteger(team)||team<0||team>=state.factions.length)||new Set(state.airRaidTeams).size!==state.airRaidTeams.length))return false
    if (!Array.isArray(state.wallets) || state.wallets.length !== state.factions.length || !Array.isArray(state.units) || !Array.isArray(state.buildings) || !Array.isArray(state.nodes) || !Array.isArray(state.effects) || !Array.isArray(state.projectiles) || !Array.isArray(state.events) || !Array.isArray(state.selected) || !Array.isArray(state.aiTeams) || !Array.isArray(state.warnings)) return false
    const registeredRecords:Array<{entries:unknown[];kind:keyof typeof CHECKPOINT_RECORD_FIELDS}>=[
      {entries:state.units,kind:'unit'},{entries:state.buildings,kind:'building'},{entries:state.nodes,kind:'node'},
      {entries:state.wallets,kind:'wallet'},{entries:state.effects,kind:'effect'},{entries:state.projectiles,kind:'projectile'},{entries:state.events,kind:'event'},
      {entries:state.buildings.flatMap(building=>recordArray(building?.queue)),kind:'buildingQueueItem'},
      {entries:state.units.flatMap(unit=>recordArray(unit?.carrierWingServicing)),kind:'carrierWingService'},
      {entries:recordArray(state.researchQueue).filter(queue=>queue!==null),kind:'researchQueueItem'},
      {entries:recordArray(state.eraQueue).filter(queue=>queue!==null),kind:'eraQueueItem'},
      {entries:recordArray(state.nuclearBombQueue).filter(queue=>queue!==null),kind:'nuclearBombQueueItem'},
      {entries:recordArray(state.movementRoutes),kind:'movementRoute'},{entries:recordArray(state.movementProgress),kind:'movementProgress'},
      {entries:recordArray(state.movementRetryAt),kind:'movementRetry'},{entries:recordArray(state.movementCoastEscape),kind:'movementCoastEscape'},
      {entries:recordArray(state.falloutZones),kind:'falloutZone'},{entries:recordArray(state.nuclearShockZones),kind:'nuclearShockZone'},
      ...(state.ceasefire?[{entries:[state.ceasefire],kind:'ceasefire' as const}]:[]),
    ]
    if(registeredRecords.some(({entries,kind})=>entries.some(entry=>!hasOnlyRegisteredFields(entry,kind))))return false
    if (state.units.some(unit => !unit || !Number.isInteger(unit.id) || unit.id < 1 || !owns(UNIT, unit.type) || (unit.mutated!==undefined&&(typeof unit.mutated!=='boolean'||unit.mutated&&unit.type!=='cavalry'||unit.mutated&&unit.buildingId!==undefined)) || (unit.healer !== undefined && (typeof unit.healer !== 'boolean' || unit.type !== 'worker')) || (unit.healingTargetId !== undefined && (!Number.isInteger(unit.healingTargetId) || unit.healer !== true && unit.type !== 'priest')) || !Number.isInteger(unit.team) || unit.team < 0 || unit.team >= state.factions.length || !Number.isFinite(unit.x) || !Number.isFinite(unit.y) || !Number.isFinite(unit.hp) || !Number.isFinite(unit.maxHp) || unit.maxHp <= 0 || unit.hp > unit.maxHp || (unit.heading !== undefined && (!Number.isFinite(unit.heading) || Math.abs(unit.heading) > Math.PI * 1000)) || (unit.aiResourceTarget !== undefined && !owns(RESOURCE_NAMES, unit.aiResourceTarget)) || (unit.aiRecoveryBuildingId !== undefined && !Number.isInteger(unit.aiRecoveryBuildingId)) || !Number.isFinite(unit.carrying) || unit.carrying < 0 || (unit.embarkedOn !== null && !Number.isInteger(unit.embarkedOn)) || (unit.boardTargetId !== null && !Number.isInteger(unit.boardTargetId)) || (unit.buildingId !== undefined && !Number.isInteger(unit.buildingId)))) return false
    if (state.buildings.some(building => !building || !Number.isInteger(building.id) || building.id < 1 || !owns(BUILDING, building.type) || !Number.isInteger(building.team) || building.team < 0 || building.team >= state.factions.length || !Number.isFinite(building.x) || !Number.isFinite(building.y) || !Number.isFinite(building.hp) || !Number.isFinite(building.maxHp) || building.maxHp <= 0 || building.hp > building.maxHp || (building.demolishStartHp !== undefined && (!Number.isFinite(building.demolishStartHp) || building.demolishStartHp <= 0 || building.demolishStartHp > building.maxHp || !Number.isFinite(building.demolishWork) || building.demolishWork! < 0 || building.demolishWork! > building.demolishStartHp)) || (building.demolishWork !== undefined && building.demolishStartHp === undefined) || !Number.isFinite(building.progress) || building.progress < 0 || building.progress > 1 || !Array.isArray(building.queue) || building.queue.some(item => !item || !owns(UNIT, item.type) || !Number.isFinite(item.remaining) || item.remaining < 0 || (item.nuclearBombLoaded !== undefined && typeof item.nuclearBombLoaded !== 'boolean')))) return false
    if (state.units.some(unit => unit.airParked!==undefined&&(typeof unit.airParked!=='boolean'||unit.type!=='b2'))) return false
    if (state.units.some(unit => unit.nuclearStrikeOrder!==undefined&&(typeof unit.nuclearStrikeOrder!=='boolean'||unit.type!=='b2')||unit.nuclearPassStage!==undefined&&(unit.nuclearPassStage!=='turn'&&unit.nuclearPassStage!=='runway'&&unit.nuclearPassStage!=='ingress'&&unit.nuclearPassStage!=='pass'||unit.type!=='b2'||unit.nuclearStrikeOrder!==true||unit.nuclearBombLoaded!==true||unit.nuclearAim===undefined)||unit.nuclearPassHeading!==undefined&&(!Number.isFinite(unit.nuclearPassHeading)||Math.abs(unit.nuclearPassHeading)>Math.PI*1000||unit.type!=='b2'||unit.nuclearStrikeOrder!==true&&unit.nuclearCountdown===undefined||unit.nuclearBombLoaded!==true||unit.nuclearAim===undefined))) return false
    if (state.units.some(unit => (unit.nuclearBombLoaded !== undefined && typeof unit.nuclearBombLoaded !== 'boolean') || (unit.nuclearDefenseGroupCommitted!==undefined&&(typeof unit.nuclearDefenseGroupCommitted!=='boolean'||unit.type!=='b2')) || (unit.nuclearDefenseTargetId!==undefined&&(!Number.isInteger(unit.nuclearDefenseTargetId)||unit.nuclearDefenseTargetId<1||unit.type!=='interceptor')) || (unit.nuclearDefenseTargetUntil!==undefined&&(!Number.isFinite(unit.nuclearDefenseTargetUntil)||unit.nuclearDefenseTargetUntil<0||unit.nuclearDefenseTargetId===undefined||unit.type!=='interceptor')) || ((unit.nuclearReloadRemaining !== undefined || unit.nuclearReloadTotal !== undefined) && (!Number.isFinite(unit.nuclearReloadRemaining) || !Number.isFinite(unit.nuclearReloadTotal) || unit.nuclearReloadTotal! <= 0 || unit.nuclearReloadRemaining! < 0 || unit.nuclearReloadRemaining! > unit.nuclearReloadTotal! || unit.type !== 'b2' || unit.nuclearBombLoaded === true)) || (unit.nuclearCountdown !== undefined && (!Number.isFinite(unit.nuclearCountdown) || unit.nuclearCountdown < 0 || unit.nuclearCountdown > NUCLEAR_COUNTDOWN_SECONDS)) || (unit.nuclearTargetTeam!==undefined&&(!Number.isInteger(unit.nuclearTargetTeam)||unit.nuclearTargetTeam<0||unit.nuclearTargetTeam>=state.factions.length)) || (unit.nuclearAim!==undefined&&(!unit.nuclearAim||!Number.isFinite(unit.nuclearAim.x)||!Number.isFinite(unit.nuclearAim.y))))) return false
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
    if (state.effects.some(effect => !effect || !['hit','blast','dust','splash','build','damage','heal','muzzle','swing'].includes(effect.type) || !Number.isFinite(effect.x) || !Number.isFinite(effect.y) || !Number.isFinite(effect.time) || !Number.isFinite(effect.maxTime) || effect.maxTime <= 0 || !Number.isFinite(effect.size) || effect.size < 0 || typeof effect.color !== 'string' || (effect.label !== undefined && typeof effect.label !== 'string') || (effect.heading !== undefined && !Number.isFinite(effect.heading)) || (effect.nuclearTeam!==undefined&&(!Number.isInteger(effect.nuclearTeam)||effect.nuclearTeam<0||effect.nuclearTeam>=state.factions.length))||(effect.deathUnitId!==undefined&&(!Number.isInteger(effect.deathUnitId)||effect.deathUnitId<1||effect.deathUnitId>=state.id)))) return false
    if (state.projectiles.some(projectile => !projectile || !Number.isInteger(projectile.targetId) || projectile.targetId < 1 || !Number.isInteger(projectile.fromTeam) || projectile.fromTeam < 0 || projectile.fromTeam >= state.factions.length || (projectile.sourceUnitId!==undefined&&(!Number.isInteger(projectile.sourceUnitId)||projectile.sourceUnitId<1)) || !Number.isFinite(projectile.x) || !Number.isFinite(projectile.y) || !Number.isFinite(projectile.damage) || !Number.isFinite(projectile.speed) || projectile.speed <= 0 || !(projectile.type === 'tower' || owns(UNIT, projectile.type)) || typeof projectile.color !== 'string' || (projectile.height !== undefined && (!Number.isFinite(projectile.height) || projectile.height < 0 || projectile.height > 10000)))) return false
    const eventTypes = ['hit','blast','build','heal','air-raid','air-raid-clear','train','advance','research','warning','nuclear-detected','nuclear-warning','nuclear-global-alert','nuclear-explosion','win','work','shot','hoof','recycle']
    if (state.events.some(event => !event || !eventTypes.includes(event.type) || (event.x !== undefined && !Number.isFinite(event.x)) || (event.y !== undefined && !Number.isFinite(event.y)) || (event.team !== undefined && (!Number.isInteger(event.team) || event.team < 0 || event.team >= state.factions.length)) || (event.message !== undefined && typeof event.message !== 'string') || (event.countdownSeconds !== undefined && (!Number.isInteger(event.countdownSeconds) || event.countdownSeconds < 0 || event.countdownSeconds > NUCLEAR_COUNTDOWN_SECONDS || event.type !== 'nuclear-global-alert')) || (event.tech !== undefined && !owns(TECHNOLOGIES, event.tech)) || (event.unitType !== undefined && event.unitType !== 'tower' && !owns(UNIT, event.unitType)) || (event.targetDomain !== undefined && !['land','sea','air'].includes(event.targetDomain)) || (event.producerId !== undefined && (!Number.isInteger(event.producerId) || event.producerId < 1)) || (event.workKind !== undefined && !['build','gather'].includes(event.workKind)))) return false
    if(checkpoint.version<12&&state.events.some(event=>event.type==='nuclear-detected'))return false
    if(checkpoint.version<13&&state.units.some(unit=>unit.nuclearPassStage==='turn'||unit.nuclearPassStage==='runway'))return false
    if(checkpoint.version<14&&state.units.some(unit=>unit.nuclearPassHeading!==undefined))return false
    if(checkpoint.version<15&&state.units.some(unit=>unit.nuclearPassStage==='runway'))return false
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
    // v20 expands permanent fallout beyond the lethal blast radius. Older
    // checkpoints stored the former 200-unit perimeter; the original hash is
    // still validated before this candidate state is committed.
    if(checkpoint.version<GAME_PROTOCOL_VERSION&&!preserveLegacyFalloutRules)for(const zone of candidate.falloutZones)zone.radius=NUCLEAR_FALLOUT_RADIUS
    candidate.replayLegacyFalloutRules=preserveLegacyFalloutRules
    candidate.nuclearShockZones = structuredClone(state.nuclearShockZones ?? [])
    candidate.nuclearQuakePulses = structuredClone(state.nuclearQuakePulses ?? state.nuclearShockZones?.map(zone=>state.time-(zone.duration-zone.remaining)) ?? [])
    candidate.nuclearDestroyedBuildingIds = structuredClone(state.nuclearDestroyedBuildingIds ?? [])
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
    if(hashText(stableStringify(state))!==checkpoint.hash)return false
    if(!preserveReplaySource)candidate.replaySource=null
    const replayStartState=candidate.snapshotState()
    replayStartState.selected=[]
    candidate.replayStart={version:GAME_PROTOCOL_VERSION,hash:migratedHash,state:replayStartState}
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
  private isHostileUnit(attackerTeam:Team,target:UnitState,mutatedAttacker=false){return mutatedAttacker||target.mutated===true||!this.isAlly(attackerTeam,target.team)}
  isAiTeam(team: Team) { return this.aiTeams.includes(team) }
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
  /** Stable digest for synchronized simulation state; local selection is presentation-only. */
  stateHash() {
    const state=this.snapshotState()
    state.selected=[]
    return hashText(stableStringify(state))
  }
  isVisible(team: Team, point: Point) {
    for (const unit of this.units) {
      if (unit.hp<=0||unit.mutated || !this.isAlly(team, unit.team) || unit.embarkedOn !== null) continue
      const radius=unitVisionRadius(unit.type,this.factions[team],this.hasTech(team,'tidewing'))
      if (D(unit, point) <= radius) return true
    }
    for (const building of this.buildings) {
      if (!this.isAlly(team, building.team) || building.hp <= 0 || building.progress < 1) continue
      const radius=buildingVisionRadius(building.type)
      if (D(building, point) <= radius) return true
    }
    return false
  }
  private faction(team: Team) { return FACTIONS[this.factions[team]] }
  private inFallout(point:Point){return this.falloutZones.some(zone=>D(zone,point)<zone.radius)}
  private nuclearFalloutRadius(){return this.replayLegacyFalloutRules?200:NUCLEAR_FALLOUT_RADIUS}
  private canTraverseFallout(unit:Pick<UnitState,'type'>){return unit.type==='giant-mech'||UNIT[unit.type].domain==='air'}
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
    return this.buildings.filter(building=>building.team===worker.team&&building.hp>0&&building.progress>=1&&(building.type==='hq'||building.type==='outpost')&&(!MAPS[this.mapId].islands.length||landRegionAt(this.mapId,building.x,building.y)===region)).sort((a,b)=>D(worker,a)-D(worker,b)||a.id-b.id)[0]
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
  private collisionRadiusForType(type:UnitType|undefined){return type==='giant-mech'?GIANT_MECH_COLLISION_RADIUS:type==='carrier'?38:15}
  private collisionRadius(unit:UnitState|undefined){return this.collisionRadiusForType(unit?.type)}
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
  private unitObstacleClearanceForType(type:UnitType,building:BuildingState,point:Point,heading?:number){
    const radius=UNIT[type].domain==='sea'?navalHullClearance(type,this.collisionRadiusForType(type),heading,this.structureNormal(building,point,heading)):this.collisionRadiusForType(type)
    return this.structureHalfThickness(building)+radius
  }
  private unitObstacleClearance(unit:UnitState,building:BuildingState,point:Point,heading?:number){return this.unitObstacleClearanceForType(unit.type,building,point,heading)}
  private transportLandingBase(point:Point,index:number){
    const offset=TRANSPORT_LANDING_OFFSETS[index%TRANSPORT_LANDING_OFFSETS.length]
    return{x:clamp(point.x+offset.x,25,WORLD.width-25),y:clamp(point.y+offset.y,25,WORLD.height-25)}
  }
  private transportLandingCandidates(type:UnitType,team:Team,region:number|undefined,point:Point,index:number){
    const base=this.transportLandingBase(point,index),fallback=region===undefined?coastalPoint(this.mapId,base,'land',40):coastalPointForIsland(this.mapId,region,base,'land',40),candidates:Point[]=[base,...(fallback?[fallback]:[])]
    for(let ring=1;ring<=10;ring++)for(let spoke=0;spoke<16;spoke++){const angle=spoke*Math.PI/8,distance=ring*12;candidates.push({x:clamp(base.x+Math.cos(angle)*distance,25,WORLD.width-25),y:clamp(base.y+Math.sin(angle)*distance,25,WORLD.height-25)})}
    const unique=new Map<string,Point>()
    for(const candidate of candidates){
      if(!isLandAt(this.mapId,candidate.x,candidate.y)||(region!==undefined&&landRegionAt(this.mapId,candidate.x,candidate.y)!==region)||coastDistance(this.mapId,candidate.x,candidate.y)<35||this.inFallout(candidate))continue
      const overlapsBuilding=this.buildings.some(building=>{
        if(building.progress<1||(building.type==='gate'&&this.isAlly(team,building.team))||(type==='giant-mech'&&(building.type==='wall'||building.type==='gate')))return false
        return this.structureDistance(building,candidate)<this.unitObstacleClearanceForType(type,building,candidate)
      })
      if(overlapsBuilding)continue
      unique.set(`${Math.round(candidate.x*10)},${Math.round(candidate.y*10)}`,candidate)
    }
    return [...unique.values()]
  }
  private assignTransportLandingPoints(types:UnitType[],candidateLandings:Point[][]){
    const landings:Point[]=[]
    const assign=(index:number):boolean=>{
      if(index>=candidateLandings.length)return true
      for(const point of candidateLandings[index]){
        if(landings.some((other,otherIndex)=>D(other,point)<this.collisionRadiusForType(types[index])+this.collisionRadiusForType(types[otherIndex])))continue
        landings.push(point)
        if(assign(index+1))return true
        landings.pop()
      }
      return false
    }
    return assign(0)?landings:null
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
  drainEvents() { const e = this.events; this.events = []; if (this.pendingReplayHash) { this.replayVerified = this.replayHash(this.pendingReplayHash.legacyEffectHash,this.pendingReplayHash.legacyDeathEffectIds) === this.pendingReplayHash.hash; this.pendingReplayHash = null } return e }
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
    if(type==='plantation')this.nodes.push({id:this.id++,type:'wood',x,y,amount:650,maxAmount:1600,regrowthRate:26,sourceBuildingId:building.id})
    if(type==='mine')this.nodes.push({id:this.id++,type:'metal',x,y,amount:280,maxAmount:900,regrowthRate:3.4,sourceBuildingId:building.id})
    if(type==='quarry')this.nodes.push({id:this.id++,type:'stone',x,y,amount:260,maxAmount:900,regrowthRate:2.2,sourceBuildingId:building.id})
    return building
  }
  population(team: Team) { return this.units.filter(u => u.team === team&&u.hp>0&&!u.mutated&&u.type!=='priest'&&!u.healer).reduce((sum, u) => sum + UNIT[u.type].pop, 0) }
  populationCap(team: Team) { return 14 + this.buildings.filter(b => b.team === team && b.progress >= 1 && b.type === 'house').length * 8 + this.buildings.filter(b => b.team === team && b.progress >= 1 && b.type === 'hq').length * 6 }
  canAfford(team: Team, wallet: Wallet) { return (Object.keys(wallet) as Resource[]).every(k => this.wallets[team][k] >= wallet[k]) }
  private resourceShortfall(team:Team,price:Wallet){
    const missing=(Object.keys(price) as Resource[]).filter(resource=>this.wallets[team][resource]<price[resource])
    return missing.length?`資源不足：${missing.map(resource=>`${RESOURCE_NAMES[resource]}需 ${price[resource]}（目前 ${Math.floor(this.wallets[team][resource])}）`).join('、')}。`:''
  }
  private pay(team: Team, wallet: Wallet) { if (!this.canAfford(team,wallet)) return false; for(const k of Object.keys(wallet) as Resource[]) this.wallets[team][k]-=wallet[k]; return true }
  private alertOnce(key: string, message?: string, repeat=false, team?:Team) { const first=!this.warnings.has(key); if(first)this.warnings.add(key); if(first||repeat)this.events.push({ type: 'warning', message, ...(team===undefined?{}:{team}) }) }
  advanceFailureReason(team:Team=0){
    if(this.winner!==null||this.draw)return '戰局已結束，不能升級時代。'
    if(this.era[team]>=this.maxEra)return this.nuclearEraEnabled?'已達最高時代。':'已達目前規則開放的最高時代。'
    if(this.eraQueue[team])return `正在升級至${ERAS[this.eraQueue[team]!.target]}，請等待完成。`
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
    const b = this.buildings.find(v => v.team === team && v.type === UNIT[type].home && v.hp>0 && v.progress >= 1 && (producerId === undefined || v.id === producerId))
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
    if (!this.buildings.some(building => building.team === team && building.type === UNIT[type].home && building.hp>0 && building.progress >= 1 && (producerId === undefined || building.id === producerId))) return producerId === undefined ? `需要先建造${BUILDING_NAMES[UNIT[type].home]}。` : `所選建築不是可訓練${UNIT_NAMES[type]}的${BUILDING_NAMES[UNIT[type].home]}。`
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
  buildFailureReason(type: BuildingType, x: number, y: number, team: Team = 0, workerIds: number[] = [...this.selected],allowEmergencyAirfieldReassignment=false) {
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
      return D(building,{x,y})<minimumBuildingSpacing(type,building.type)
    })) return '這個位置被其他建築擋住，請換一個位置。'
    const fortification=type==='wall'||type==='gate'
    const emergencyAirfield=allowEmergencyAirfieldReassignment&&type==='airfield'&&this.era[team]>=3&&!this.buildings.some(building=>building.team===team&&building.type==='airfield'&&building.hp>0)
    const workers=this.units.filter(unit=>{if(unit.team!==team||unit.type!=='worker'||unit.healer||!workerIds.includes(unit.id)||unit.embarkedOn!==null)return false;if(unit.buildingId===undefined)return true;if(emergencyAirfield)return true;if(!fortification)return false;const current=this.buildings.find(building=>building.id===unit.buildingId&&building.team===team);return current?.type==='wall'||current?.type==='gate'})
    const region=landRegionAt(this.mapId,x,y)
    const landedOutpost=type==='outpost'&&region>=0&&workers.some(worker=>landRegionAt(this.mapId,worker.x,worker.y)===region&&D(worker,{x,y})<=180)&&!this.buildings.some(building=>building.type==='hq'&&!this.isAlly(team,building.team)&&landRegionAt(this.mapId,building.x,building.y)===region)
    const connectedFortification=fortification&&this.buildings.some(building=>building.team===team&&building.hp>0&&(building.type==='wall'||building.type==='gate')&&D(building,{x,y})<=BUILDING[type].radius+BUILDING[building.type].radius+24)
    const owned=landedOutpost||connectedFortification||this.buildings.some(building=>building.team===team&&building.hp>0&&building.progress>=1&&D(building,{x,y})<(building.type==='outpost'?320:building.type==='hq'?420:240))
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
    for(const worker of workers){worker.buildingId=building.id;worker.target=null;worker.targetId=null;worker.harvestId=null;worker.boardTargetId=null;delete worker.patrol;delete worker.guardPoint;this.movementRoutes.delete(worker.id);this.movementProgress.delete(worker.id);this.movementRetryAt.delete(worker.id);this.movementCoastEscape.delete(worker.id)}
    this.effects.push({ x,y,type:'build',time:1,maxTime:1,color:'#d9c693',size:45 })
    this.emit('build',x,y,team)
    this.recordReplay({ kind: 'build', building: type, x, y, team, ids: [...workerIds] })
    return true
  }
  cancelConstruction(buildingId:number,team:Team=0){return this.cancelConstructionInternal(buildingId,team,.75,true)}
  private cancelConstructionInternal(buildingId:number,team:Team,refundFraction:number,recordAction:boolean){
    const index=this.buildings.findIndex(building=>building.id===buildingId&&building.team===team&&building.progress<1&&building.type!=='hq')
    if(index<0){this.alertOnce('cancel-construction-invalid','只能取消尚未完工的己方建築。');return false}
    const building=this.buildings[index],refundRate=Number.isFinite(refundFraction)?clamp(refundFraction,0,1):.75
    const refund=(Object.keys(BUILDING[building.type].cost) as Resource[]).reduce((sum,resource)=>{
      const amount=Math.floor(BUILDING[building.type].cost[resource]*(1-building.progress)*refundRate)
      this.wallets[team][resource]+=amount
      return sum+amount
    },0)
    this.buildings.splice(index,1)
    for(const unit of this.units)if(unit.buildingId===buildingId){delete unit.buildingId;this.movementRoutes.delete(unit.id);this.movementProgress.delete(unit.id);this.movementRetryAt.delete(unit.id);this.movementCoastEscape.delete(unit.id)}
    this.selected.delete(buildingId)
    this.events.push({type:'warning',message:`已取消${BUILDING_NAMES[building.type]}施工，未施工材料返還 ${refund} 單位。`})
    if(recordAction)this.recordReplay({kind:'cancel-construction',buildingId,team})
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
    return this.units.map((unit,index)=>({unit,index,distance:D(unit,point)})).filter(hit=>hit.unit.team===team&&!hit.unit.mutated&&hit.unit.type!=='priest'&&!hit.unit.healer&&hit.unit.embarkedOn===null&&hit.unit.shelteredIn===undefined&&this.selectionHit(hit.unit,point)).sort((a,b)=>a.distance-b.distance||b.index-a.index)[0]?.unit
  }
  selectSameTypeVisible(x: number, y: number, team: Team, view: { left: number; top: number; right: number; bottom: number }) {
    const clicked=this.selectableUnitAt(x,y,team)
    if (!clicked) return 0
    const ids = this.units.filter(unit => unit.team === team && !unit.mutated && unit.type!=='priest' && !unit.healer && unit.type === clicked.type && unit.embarkedOn === null && unit.shelteredIn===undefined && this.selectionIntersectsRect(unit,{x:view.left,y:view.top},{x:view.right,y:view.bottom}) && this.isVisible(team, unit)).map(unit => unit.id)
    this.selected = new Set(ids)
    return ids.length
  }
  selectRect(a: Point,b: Point,add=false,team:Team=0) { if(!add)this.selected.clear(); for(const u of this.units) if(u.team===team&&!u.mutated&&u.type!=='priest'&&!u.healer&&u.embarkedOn===null&&u.shelteredIn===undefined&&this.selectionIntersectsRect(u,a,b))this.selected.add(u.id) }
  selectAll(team:Team=0) { this.selected=new Set(this.units.filter(u=>u.team===team&&!u.mutated&&u.embarkedOn===null&&u.shelteredIn===undefined&&u.type!=='worker').map(u=>u.id)) }
  unfinishedBuildingAt(x:number,y:number,team:Team=0){
    return this.buildings.filter(building=>building.team===team&&building.hp>0&&building.progress<1&&D(building,{x,y})<BUILDING[building.type].radius+12).sort((a,b)=>D(a,{x,y})-D(b,{x,y}))[0]
  }
  command(x: number,y: number,team:Team=0,unitIds:number[]=[...this.selected],mode:'move'|'attack-move'|'patrol'|'guard'|'rally'|'behavior-attack'|'behavior-defense'|'demolish'|'takeoff'|'nuclear-strike'='move') {
    if(this.winner!==null||this.draw||!Number.isFinite(x)||!Number.isFinite(y))return false
    if(mode==='takeoff'){
      const parked=this.units.filter(unit=>unit.type==='b2'&&unit.team===team&&unitIds.includes(unit.id)&&unit.airParked===true)
      if(!parked.length){this.alertOnce('takeoff-unavailable','目前沒有停在機場等待起飛的 B-2。',true,team);return false}
      for(const unit of parked){delete unit.airParked;delete unit.nuclearStrikeOrder;delete unit.nuclearPassStage;delete unit.nuclearPassHeading;if(unit.nuclearCountdown===undefined){delete unit.nuclearAim;delete unit.nuclearTargetTeam}unit.target=null;unit.targetId=null;unit.attackMove=false;unit.airFlightRemaining??=AIR_SORTIE_SECONDS.b2}
      this.recordReplay({kind:'command',x,y,team,ids:parked.map(unit=>unit.id),mode:'takeoff'})
      return true
    }
    if(mode==='rally'){
      const producers=this.buildings.filter(building=>building.team===team&&building.progress>=1&&unitIds.includes(building.id))
      if(this.inFallout({x,y})){this.alertOnce('command-fallout','永久核災焦土是禁區；生產集結點不能設在焦土內。',true,team);return false}
      if(!producers.length)return false
      const point={x:clamp(x,0,WORLD.width),y:clamp(y,0,WORLD.height)}
      for(const building of producers)building.rallyPoint={...point}
      this.recordReplay({kind:'command',x:point.x,y:point.y,team,ids:producers.map(building=>building.id),mode:'rally'})
      return true
    }
    let validIds = unitIds.filter(id => this.units.some(unit => unit.id === id && unit.team === team && !unit.mutated && unit.type!=='priest'&&!unit.healer&&unit.embarkedOn === null && !unit.buildingId))
    const countdownLockedIds=validIds.filter(id=>{const unit=this.units.find(value=>value.id===id);return unit?.type==='b2'&&unit.nuclearCountdown!==undefined})
    if(countdownLockedIds.length){this.alertOnce(mode==='demolish'?'demolish-countdown':'nuclear-countdown-locked',mode==='demolish'?'B-2 核打擊倒數中，無法改派拆除任務。':'B-2 已投下核彈並進入倒數，任務航線已鎖定；其他可命令單位仍可照常接令。',true,team);validIds=validIds.filter(id=>!countdownLockedIds.includes(id))}
    if(!validIds.length){if(countdownLockedIds.length){if(mode==='demolish')this.recordReplay({kind:'command',x,y,team,ids:countdownLockedIds.filter(id=>this.units.some(unit=>unit.id===id&&unit.type!=='transport')),mode});return false}if(unitIds.some(id=>this.units.some(unit=>unit.id===id&&unit.team===team&&unit.buildingId!==undefined)))this.alertOnce('builder-working','拓荒者正在施工，建築完成後才能下達其他命令。',true,team);return false}
    if(mode!=='behavior-attack'&&mode!=='behavior-defense'&&this.inFallout({x,y})){
      const selectedUnits=validIds.map(id=>this.units.find(unit=>unit.id===id)).filter((unit):unit is UnitState=>!!unit)
      const blocked=selectedUnits.some(unit=>!this.canTraverseFallout(unit))
      if(blocked){
        const mixed=selectedUnits.some(unit=>this.canTraverseFallout(unit))
        this.alertOnce(mixed?'command-fallout-mixed':'command-fallout',mixed?'混合編隊含地面部隊；本次命令已整批拒絕，任何單位都未移動。請分開下令，空軍與巨神兵可穿越焦土。':'永久核災焦土會阻擋地面部隊；本次命令未執行，請改選安全地點。空軍與巨神兵可穿越焦土。',true,team)
        return false
      }
    }
    if(validIds.some(id=>this.units.some(unit=>unit.id===id&&unit.airParked===true))){this.alertOnce('b2-parked','B-2 仍停在機場旁；請先下達起飛命令。',true,team);return false}
    if(mode==='nuclear-strike'){
      const bombers=this.units.filter(unit=>validIds.includes(unit.id)&&unit.type==='b2'&&unit.nuclearBombLoaded===true&&unit.nuclearCountdown===undefined)
      if(!bombers.length){this.alertOnce('nuclear-strike-unavailable','核打擊需要已起飛且裝載核彈的 B-2。',true,team);return false}
      const point={x:clamp(x,0,WORLD.width),y:clamp(y,0,WORLD.height)}
      if(b2BestPassClearance(point)<B2_MIN_PASS_CLEARANCE){this.alertOnce('nuclear-aim-no-flyover','此爆心太靠近地圖角落，B-2 沒有足夠進場與轉向空間；請把目標移向地圖內側。',true,team);return false}
      const missionReachable=bombers.every(unit=>{
        if(unit.airReturning||unit.airServiceRemaining!==undefined)return false
        const speed=Math.max(1,this.movementSpeed(unit)),mission=b2InitialMissionRoute(unit,point)
        // A bomber already aligned on its valid release corridor only needs
        // enough sortie to cross the 24-unit release window. Turn/ingress
        // routes still reserve the larger turn envelope; after release, the
        // fifteen-second countdown owns movement and can outlast normal sortie.
        const routeDistance=mission.startsPass?Math.max(0,D(unit,point)-NUCLEAR_RELEASE_CORRIDOR_RADIUS):D(unit,mission.target)+D(mission.target,mission.entry)+mission.passDistance
        const requiredSeconds=(routeDistance+(mission.startsPass?0:(UNIT_TURN_RADIUS.b2??200)*2.3))/speed+2
        return (unit.airFlightRemaining??AIR_SORTIE_SECONDS.b2??0)>=requiredSeconds
      })
      if(!missionReachable){this.alertOnce('nuclear-sortie-unreachable','B-2 正在返航／整補，或剩餘續航不足以抵達進場點並完成飛越；請等整補完成或縮短航程後再指定爆心。',true,team);return false}
      for(const unit of bombers){
        this.movementRoutes.delete(unit.id);this.movementProgress.delete(unit.id);this.movementRetryAt.delete(unit.id);this.movementCoastEscape.delete(unit.id)
        const mission=b2InitialMissionRoute(unit,point),targetTeam=this.buildings.filter(building=>building.type==='hq'&&building.hp>0&&!this.isAlly(building.team,unit.team)).sort((a,b)=>D(a,point)-D(b,point)||a.team-b.team)[0]?.team
        // Always enter the turn/ingress controller first. Sending an already
        // aligned bomber straight to the far-side waypoint can consume its
        // sortie guard before the controlled pass starts, especially after a
        // return flight or when the aim is close to the airfield.
        unit.behavior='attack';unit.target={...mission.target};unit.targetId=null;unit.attackMove=false;unit.nuclearStrikeOrder=true;unit.nuclearPassStage=mission.stage;unit.nuclearPassHeading=mission.pass.angle;unit.nuclearAim={...point}
        if(targetTeam!==undefined){unit.nuclearTargetTeam=targetTeam;this.events.push({type:'nuclear-detected',team:targetTeam,x:point.x,y:point.y,message:'偵測到敵方 B-2 核打擊航線；投彈倒數尚未開始，立即派截擊機或防空部隊攔截！'})}else delete unit.nuclearTargetTeam
        delete unit.nuclearDefenseGroupCommitted;delete unit.patrol;delete unit.guardPoint;delete unit.demolishTarget
      }
      this.recordReplay({kind:'command',x:point.x,y:point.y,team,ids:bombers.map(unit=>unit.id),mode:'nuclear-strike'})
      return true
    }
    // A fresh player order owns the route immediately, even when its target is
    // within the old route's 48-unit tolerance or a stall retry is pending.
    // Otherwise ships can keep following a stale A* corner after the player
    // has redirected them to a nearby safe point.
    for(const id of validIds){this.movementRoutes.delete(id);this.movementProgress.delete(id);this.movementRetryAt.delete(id);this.movementCoastEscape.delete(id);const unit=this.units.find(value=>value.id===id);if(unit){if(unit.nuclearStrikeOrder===true&&unit.nuclearCountdown===undefined&&unit.nuclearTargetTeam!==undefined)this.events.push({type:'nuclear-detected',team:unit.nuclearTargetTeam,message:'B-2 已取消核打擊航線，尚未投下核彈。'});delete unit.nuclearDefenseTargetId;delete unit.nuclearDefenseTargetUntil;delete unit.nuclearStrikeOrder;delete unit.nuclearPassStage;delete unit.nuclearPassHeading;if(unit.nuclearCountdown===undefined){delete unit.nuclearAim;delete unit.nuclearTargetTeam}if(AIR_SORTIE_SECONDS[unit.type])delete unit.airHoldPoint}}
    if(mode==='demolish'){
      const nearestOwnedBuilding=this.buildings.filter(value=>value.team===team).map(value=>({building:value,distance:D(value,{x,y})})).filter(value=>value.distance<=buildingCommandPickRadius(value.building.type)||demolishPickHit(value.building,x,y)).sort((a,b)=>a.distance-b.distance||a.building.id-b.building.id)[0]?.building
      const building=nearestOwnedBuilding?.type==='hq'?undefined:nearestOwnedBuilding
      const attackers=this.units.filter(unit=>validIds.includes(unit.id)&&unit.type!=='transport')
      if(!building||!attackers.length){if(nearestOwnedBuilding?.type==='hq')this.alertOnce('demolish-hq','拆除模式只能指定非主城的己方建築。',true,team);else this.alertOnce('demolish-invalid','拆除模式需選取拓荒者或作戰部隊，再指定一座非主城的己方建築。',true,team);this.recordReplay({kind:'command',x,y,team,ids:validIds.filter(id=>this.units.some(unit=>unit.id===id&&unit.type!=='transport')),mode});return false}
      if(!this.units.some(unit=>unit.demolishTarget&&(unit.targetId===building.id||unit.airReturnTargetId===building.id))){building.demolishStartHp=building.hp;building.demolishWork=0}
      for(const unit of attackers){if(unit.type==='carrier-plane'&&unit.carrierState==='returning'){unit.carrierState='sortie';delete unit.airHoldPoint}unit.targetId=building.id;unit.target=null;unit.harvestId=null;unit.demolishTarget=true;unit.attackMove=false;if(unit.airReturning){unit.airReturnTarget=null;unit.airReturnTargetId=building.id;unit.targetId=null}this.clearStandingOrder(unit)}
      this.recordReplay({kind:'command',x,y,team,ids:attackers.map(unit=>unit.id),mode})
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
    const target=this.units.find(u=>u.embarkedOn===null&&(u.mutated||!this.isAlly(u.team,team))&&D(u,{x,y})<28)??this.buildings.find(b=>!this.isAlly(b.team,team)&&D(b,{x,y})<BUILDING[b.type].radius+12)
    const repairYard=mode==='move'?this.buildings.filter(building=>building.team===team&&building.type==='mech-yard'&&building.hp>0&&building.progress>=1&&(D(building,{x,y})<=buildingCommandPickRadius(building.type)||repairPickHit(building,x,y))).sort((a,b)=>D(a,{x,y})-D(b,{x,y})||a.id-b.id)[0]:undefined
    const airAttackWarning=this.commandAirAttackWarning(x,y,team,validIds)
    const unfinished=mode==='move'&&!friendlyTransport?this.unfinishedBuildingAt(x,y,team):undefined
    const nearbyNodes=this.nodes.filter(n=>(n.amount>0||this.isNaturalRegrowthNode(n))&&!this.inFallout(n)&&D(n,{x,y})<(n.ruinId!==undefined?112:n.type==='stone'?58:42)).sort((a,b)=>D(a,{x,y})-D(b,{x,y})||a.id-b.id);const node=nearbyNodes.find(candidate=>candidate.ruinId!==undefined)??nearbyNodes[0]
    if(!unfinished&&node?.type==='fuel'&&this.era[team]<2){for(const id of validIds){const worker=this.units.find(unit=>unit.id===id&&unit.type==='worker');if(worker)worker.harvestId=null}this.events.push({type:'warning',team,message:'能源採集需要先進入現代時代；目前不能採油。'});return false}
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
      // 固定翼返航／整補途中仍可接受玩家改派。重設一段短續航緩衝，
      // 讓新命令確實執行；緩衝耗盡後仍會照常返航，不會永久免除續航。
      if(u.type==='bomber'&&u.airReturning){u.airReturning=false;delete u.airServiceRemaining;u.airFlightRemaining=Math.max(u.airFlightRemaining??0,D(u,{x,y})/Math.max(1,this.movementSpeed(u))+12)}
      u.boardTargetId=null
      if(u.type!=='worker'&&u.type!=='transport')u.behavior=mode==='patrol'?'patrol':mode==='guard'?'defense':'attack'
      const playerB2=u.type==='b2'&&!this.aiTeams.includes(u.team),attackTarget=!playerB2&&target&&('queue'in target||this.canAttackUnit(u.type,target.type,u.mutated,'mutated'in target&&target.mutated===true))?target:undefined
      u.targetId=attackTarget?.id??null
      u.harvestId=!target&&node&&u.type==='worker'?node.id:null
      u.attackMove=mode==='attack-move'&&u.type!=='worker'&&u.type!=='transport'&&(u.type!=='b2'||this.aiTeams.includes(u.team))
      const column=formationIndex%columns,row=Math.floor(formationIndex/columns);formationIndex++
      const formationPoint={x:x+(column-(columns-1)/2)*36,y:y+(row-(rows-1)/2)*36}
      const destination=attackTarget?{x:attackTarget.x,y:attackTarget.y}:formationPoint
      const landGoal=(point:Point)=>u.type==='giant-mech'&&(isLandAt(this.mapId,point.x,point.y)||coastDistance(this.mapId,point.x,point.y)<=GIANT_MECH_WADING_DEPTH)?point:groundPoint(this.mapId,point,40)
      const goal=UNIT[u.type].domain==='sea'?seaMovementPoint(this.mapId,destination,navalApproachMargin(u.type)):UNIT[u.type].domain==='land'?landGoal(destination):destination
      if(mode==='patrol'&&u.type!=='worker'&&u.type!=='transport')u.patrol={origin:{x:u.x,y:u.y},destination:goal,towardDestination:true};else delete u.patrol
      if(mode==='guard'&&u.type!=='worker'&&u.type!=='transport')u.guardPoint={...goal};else if(mode!=='guard')delete u.guardPoint
      u.target=u.patrol?{...goal}:u.guardPoint?{...goal}:u.attackMove?{...goal}:!attackTarget&&!u.harvestId?UNIT[u.type].domain==='sea'?seaMovementPoint(this.mapId,formationPoint,navalApproachMargin(u.type)):UNIT[u.type].domain==='land'?landGoal(formationPoint):formationPoint:null
      if(u.airReturning){u.airReturnTarget=u.target?{...u.target}:null;u.airReturnTargetId=u.targetId;u.targetId=null}
    }
    if(airAttackWarning)this.events.push({type:'warning',team,message:airAttackWarning})
    if (validIds.length) this.recordReplay({ kind: 'command', x, y, team, ids: validIds, ...(mode!=='move'?{mode}: {}) })
    return true
  }
  unloadTransport(transportId:number,x:number,y:number,team:Team,region?:number){
    const ship=this.units.find(unit=>unit.id===transportId&&unit.type==='transport'&&unit.team===team&&unit.embarkedOn===null)
    const passengers=this.units.filter(unit=>unit.embarkedOn===transportId&&unit.team===team)
    if(!ship||!passengers.length||!Number.isFinite(x)||!Number.isFinite(y)||D(ship,{x,y})>220||!isLandAt(this.mapId,x,y)||coastDistance(this.mapId,x,y)<35||(region!==undefined&&landRegionAt(this.mapId,x,y)!==region))return false
    if(this.inFallout({x,y})){this.alertOnce('unload-fallout','永久核災焦土不可進入，無法在此登陸。');return false}
    const candidateLandings=passengers.map((passenger,index)=>this.transportLandingCandidates(passenger.type,passenger.team,region,{x,y},index)),landings=this.assignTransportLandingPoints(passengers.map(passenger=>passenger.type),candidateLandings)
    if(!landings){this.alertOnce('unload-no-safe-landing','附近沒有足夠安全的卸載空間，請移動船隻或改選海岸。');return false}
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
  private interceptorNuclearOrbit(defender:UnitState,target:UnitState,targetPoint:Point,range:number,home?:BuildingState){
    const targetClearance=this.collisionRadius(defender)+this.collisionRadius(target)+36,entryRadius=range+this.airOrbitRadius(defender,Math.max(78,Math.min(150,range*.62,targetClearance)))+32,preferredRadius=Math.max(78,Math.min(150,range*.68)),desiredRadius=Math.min(Math.max(preferredRadius,targetClearance),range*.72),turnRadius=UNIT_TURN_RADIUS[defender.type]??230,orbitRadius=Math.min(Math.max(desiredRadius,turnRadius*.72),Math.max(60,range*.72)),homeDx=home?home.x-targetPoint.x:0,homeDy=home?home.y-targetPoint.y:0,homeLength=Math.hypot(homeDx,homeDy)||1,attackOffset=Math.min(72,range*.4,Math.max(0,range-orbitRadius-4))
    return{entryRadius,orbitRadius,centre:{x:targetPoint.x+homeDx/homeLength*attackOffset,y:targetPoint.y+homeDy/homeLength*attackOffset}}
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
    const pendingBlast=u.nuclearBombLoaded&&u.nuclearAim?{x:u.nuclearAim.x,y:u.nuclearAim.y,radius:this.nuclearFalloutRadius()}:null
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
  private safeNuclearServiceApproach(u:UnitState,airfield:BuildingState,servicePoint:Point):Point|undefined{
    if(D(u,servicePoint)<=60||u.nuclearAim&&D(servicePoint,u.nuclearAim)<=NUCLEAR_LETHAL_RADIUS+40)return undefined
    const approach=this.airServiceApproachPoint(u,airfield,servicePoint),blast=u.nuclearAim
    if(!blast)return approach
    const turnDiameter=(UNIT_TURN_RADIUS[u.type]??230)*2,directToService=D(approach,servicePoint)<=9
    let bigTurn=false
    if(directToService&&u.heading!==undefined){const bearing=Math.atan2(servicePoint.y-u.y,servicePoint.x-u.x);bigTurn=Math.abs(Math.atan2(Math.sin(bearing-u.heading),Math.cos(bearing-u.heading)))>1}
    const axisLength=Math.hypot(servicePoint.x-airfield.x,servicePoint.y-airfield.y)||1,westFix={x:servicePoint.x-(servicePoint.x-airfield.x)/axisLength*250,y:servicePoint.y-(servicePoint.y-airfield.y)/axisLength*250},isWestFix=D(approach,westFix)<=9
    if(D(approach,blast)<=NUCLEAR_LETHAL_RADIUS+40)return undefined
    if(directToService&&bigTurn&&D(u,blast)<=NUCLEAR_LETHAL_RADIUS+turnDiameter+40)return undefined
    if(isWestFix&&D(u,blast)<=NUCLEAR_LETHAL_RADIUS+turnDiameter+40)return undefined
    if(segmentDistance(blast,u,approach)<=NUCLEAR_LETHAL_RADIUS+40)return undefined
    return approach
  }
  // v1.788（20 項）：航母七機編隊管理。只由 update() 每 tick 呼叫
  // 一次，全部用 tick／距離／id 等確定性輸入，不用隨機與時間，
  // 所以存檔、重播與多人快照與一般單位一致。
  private carrierWingTarget(carrier:UnitState){
    const range=this.attackRange(carrier)
    // 玩家（或 AI）給航母的指定目標優先：只要目標還活著就只打它，
    // 即使還在射程外也不改打別的，等航母靠近到射程內再出動。
    const ordered=this.units.find(v=>v.id===carrier.targetId&&v.embarkedOn===null&&this.isHostileUnit(carrier.team,v,carrier.mutated)&&this.canAttackUnit('carrier',v.type,carrier.mutated,v.mutated===true))??this.buildings.find(v=>v.id===carrier.targetId&&!this.isAlly(v.team,carrier.team))
    if(ordered)return D(ordered,carrier)<=range?ordered:undefined
    const candidates=[...this.units.filter(v=>v.embarkedOn===null&&this.isHostileUnit(carrier.team,v,carrier.mutated)&&this.canAttackUnit('carrier',v.type,carrier.mutated,v.mutated===true)&&this.isVisible(carrier.team,v)&&D(v,carrier)<=range),...this.buildings.filter(b=>!this.isAlly(b.team,carrier.team)&&this.isVisible(carrier.team,b)&&D(b,carrier)<=range)]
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
        // A player demolition command is an explicit aircraft order. Do not
        // overwrite it with the carrier's hostile auto-focus target.
        if(plane.demolishTarget)continue
        if(plane.targetId!==focus.id){plane.targetId=focus.id;plane.target=null;delete plane.airHoldPoint}
      }
    }
  }
  private movementSpeed(u:UnitState,speedMultiplier=1,timeOffset=0){
    const stat=UNIT[u.type],wading=u.type==='giant-mech'&&!isLandAt(this.mapId,u.x,u.y),shockFactor=this.nuclearShockFactor(u,timeOffset),urgentShockCompensation=speedMultiplier>1?speedMultiplier/shockFactor:speedMultiplier
    return stat.speed*MAP_SCALE*this.faction(u.team).mobility*(NAVAL_COMBAT_TYPES.includes(u.type)&&this.hasTech(u.team,'naval')?1.2:1)*(u.type==='cavalry'&&this.factions[u.team]==='guoyu'&&this.hasTech(u.team,'swiftcavalry')?1.25:1)*urgentShockCompensation*(wading?.48:1)*shockFactor
  }
  private nuclearBomberSpeedUpperBound(team:Team){return UNIT.b2.speed*MAP_SCALE*this.faction(team).mobility}
  private nuclearInterceptWouldThreatenAlliedBuilding(defenderTeam:Team,defender:Point,bomberTeam:Team,bomber:Point,dt:number){
    const maximumTargetSpeed=this.nuclearBomberSpeedUpperBound(bomberTeam),projectileClosingSpeed=STANDARD_PROJECTILE_SPEED-maximumTargetSpeed,projectileFlightDistance=projectileClosingSpeed>0?maximumTargetSpeed*(D(defender,bomber)/projectileClosingSpeed+dt):Infinity
    return this.buildings.some(building=>building.hp>0&&this.isAlly(defenderTeam,building.team)&&D(bomber,building)<=NUCLEAR_LETHAL_RADIUS+BUILDING[building.type].radius+projectileFlightDistance)
  }
  private move(u: UnitState,p:Point,dt:number,gap:number,speedMultiplier=1,continuousFlight=false,turnRadiusOverride?:number) {
    const outsideWorld=p.x<20||p.x>WORLD.width-20||p.y<20||p.y>WORLD.height-20
    if(outsideWorld){
      p={x:clamp(p.x,20,WORLD.width-20),y:clamp(p.y,20,WORLD.height-20)}
      if(D(u,p)<=gap)return false
    }
    const previousRetry=this.movementRetryAt.get(u.id)
    if(previousRetry&&D(previousRetry.goal,p)>48)this.movementRetryAt.delete(u.id)
    const destinationDistance=D(u,p),stat=UNIT[u.type],speed=this.movementSpeed(u,speedMultiplier),turnRadius=turnRadiusOverride??UNIT_TURN_RADIUS[u.type]??(stat.domain==='sea'?190:230),arrivalGap=stat.domain==='sea'?gap+(gap<60?Math.min(34,Math.max(20,this.collisionRadius(u)*.9)):1):gap+1
    // Fixed-wing orbit waypoints advance every tick. The normal arrival deadband
    // can otherwise turn one close pass into a zero-motion hover for that tick.
    if(destinationDistance<=arrivalGap&&!continuousFlight){this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id);return true}
    const start={x:u.x,y:u.y}
    const approachBuildingId=this.buildings.find(building=>building.type!=='wall'&&building.type!=='gate'&&D(building,p)<=gap+this.collisionRadius(u)+1)?.id
    const hasIslands=MAPS[this.mapId].islands.length>0
    const obstacleSearchReach=stat.domain==='sea'?(NAVAL_HULL_HALF_LENGTH[u.type]??28)+this.collisionRadius(u)+Math.max(...Object.values(BUILDING).map(building=>building.radius*1.9))+10:78
    const blockedByFallout=(point:Point)=>movementFalloutStepBlocked(start,point,this.falloutZones,this.canTraverseFallout(u))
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
        // A commanded nuclear pass is a flyover, so the building directly
        // under its locked blast point must not steer the B-2 off the release
        // corridor. Keep every other structure as a normal flight obstacle.
        if(u.type==='b2'&&u.nuclearStrikeOrder===true&&u.nuclearAim&&D(building,u.nuclearAim)<=BUILDING[building.type].radius+NUCLEAR_RELEASE_CORRIDOR_RADIUS)continue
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
      // Fallout is permanent ground-only terrain. Point sampling below is
      // still needed for buildings and map geometry, but it can miss a very
      // shallow circle crossing between samples. Reject any segment that
      // enters a new fallout zone using the exact closest-point distance;
      // units already inside a zone keep the sampled monotonic escape rule.
      if(!this.canTraverseFallout(u)){
        const containing=this.falloutZones.filter(zone=>D(from,zone)<zone.radius)
        if(this.falloutZones.some(zone=>!containing.includes(zone)&&segmentDistance(zone,from,to)<zone.radius))return false
      }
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
    let route=this.movementRoutes.get(u.id),landRouteInvalidated=false
    if(route&&D(route.goal,p)>48){this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id);route=undefined}
    // v1.816（A-25）：航線目標只取純座標。move() 的目的地常是單位／
    // 建築物件本身（帶 hp、targetId 等全部欄位），舊寫法 {...p} 會把
    // 整份單位快照拷進航線目標；目標只用 x／y 比對距離，其餘欄位
    // 從未被讀取，卻會隨單位移動而過時、撐大快照。以下各處同理。
    else if(route)route.goal={x:p.x,y:p.y}
    const routeCaptureRadius=stat.domain==='sea'?Math.max(24,Math.min(56,turnRadius*.16)):18
    if(route){
      route.index=movementNextWaypointIndex(u,route.waypoints,route.index,routeCaptureRadius)
      if(route.index>=route.waypoints.length){this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id);route=undefined}
      else if(stat.domain==='sea'){
        // Ships need room to turn. Advance along a safe, clear lookahead segment
        // instead of orbiting a tight A* corner waypoint they can no longer hit.
        const lookaheadDistance=Math.max(routeCaptureRadius*2,Math.min(turnRadius*2.2,560))
        const heading=u.heading??Math.atan2(route.waypoints[route.index].y-u.y,route.waypoints[route.index].x-u.x)
        route.index=movementSafeLookaheadIndex(start,route.waypoints,route.index,route.index+24,heading,lookaheadDistance,routeCaptureRadius,turnRadius,clearDirectSegment)
      }else if(stat.domain==='land'&&!clearDirectSegment(start,route.waypoints[route.index])){
        // Ground routes can outlive the buildings they were planned around:
        // a newly completed structure or fallout zone may occupy the next
        // waypoint segment. Unlike ships, land units have no stall timer, so
        // discard a newly blocked segment now and let the normal A* branch
        // rebuild from the unit's current position.
        this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);route=undefined;landRouteInvalidated=true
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
            if(!isLandAt(this.mapId,candidate.x,candidate.y)&&coastDistance(this.mapId,candidate.x,candidate.y)>=margin&&clearDirectSegment(start,candidate)){deepWater=candidate;break}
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
    }else if(route&&stat.domain==='land'&&u.buildingId!==undefined){
      let routeDistance=D(u,route.waypoints[route.index])
      for(let index=route.index;index<route.waypoints.length-1;index++)routeDistance+=D(route.waypoints[index],route.waypoints[index+1])
      const progress=this.movementProgress.get(u.id)
      if(!progress||D(progress.goal,p)>48)this.movementProgress.set(u.id,{goal:{x:p.x,y:p.y},bestDistance:routeDistance,lastProgressTick:this.tick})
      else if(routeDistance<progress.bestDistance-5){progress.bestDistance=routeDistance;progress.lastProgressTick=this.tick}
    }else if(!route||stat.domain==='land')this.movementProgress.delete(u.id)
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
      if(chooseTurnSide&&stat.domain==='air'&&Math.abs(delta)>2.6&&u.nuclearCountdown!==undefined&&u.nuclearAim&&D(u,u.nuclearAim)<=NUCLEAR_LETHAL_RADIUS+(UNIT_TURN_RADIUS[u.type]??230)*2+40){
        const blastBearing=Math.atan2(u.nuclearAim.y-u.y,u.nuclearAim.x-u.x),blastSide=Math.atan2(Math.sin(blastBearing-previousHeading),Math.cos(blastBearing-previousHeading))
        angle=previousHeading+(blastSide>0?-turnBudget:turnBudget)
        return
      }
      angle=movementSteerAngle(previousHeading,targetAngle,turnBudget)
      if(angle!==previousHeading&&!shoreTurnAllowed(angle)){
        let lo=0,hi=1
        for(let attempt=0;attempt<10;attempt++){const mid=(lo+hi)/2,candidate=previousHeading+(angle-previousHeading)*mid;if(shoreTurnAllowed(candidate))lo=mid;else hi=mid}
        angle=previousHeading+(angle-previousHeading)*lo
      }
    }
    const stepToward=(target:Point,targetGap:number,direction:number)=>movementStepToward(u,target,targetGap,direction,stepSpeed*dt)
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
    if(!route&&!retryBlocked&&(landRouteInvalidated||blockedByBuilding(next)||blockedByFallout(next)||((stat.domain==='sea'||u.type==='giant-mech')&&!validTerrain(next,angle))||seaObstacleAhead)){
      const grid=stat.domain==='sea'?24:36,columns=Math.ceil(WORLD.width/grid),rows=Math.ceil(WORLD.height/grid),total=columns*rows,centerColumn=(columns-1)/2
      const cellPoint=(id:number):Point=>({x:WORLD.width/2+((id%columns)-centerColumn)*grid,y:Math.floor(id/columns)*grid+grid/2})
      const goalOnRight=p.x>=WORLD.width/2
      const cellAt=(point:Point)=>{
        const canonicalX=goalOnRight?WORLD.width-point.x:point.x,canonicalColumn=Math.max(0,Math.min(columns-1,Math.round((canonicalX-WORLD.width/2)/grid+centerColumn))),column=goalOnRight?columns-1-canonicalColumn:canonicalColumn
        return Math.max(0,Math.min(rows-1,Math.floor(point.y/grid)))*columns+column
      }
      const startCell=cellAt(start), costs=new Float64Array(total), previous=new Int32Array(total), closed=new Uint8Array(total)
      const bucketReach=Math.ceil(obstacleSearchReach/this.bucketSize)
      costs.fill(Infinity);previous.fill(-1);costs[startCell]=0
      const heapIds:number[]=[],heapScores:number[]=[]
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
      // Reserved ferry workers must rotate failed shoreline approaches quickly;
      // the general 20-tick retry leaves too little recovery time in long AI games.
      if(!route){
        this.movementRetryAt.set(u.id,{goal:{x:p.x,y:p.y},tick:this.tick+(u.type==='worker'&&u.boardTargetId!==null?5:20)})
        // AI runs before unit movement. A boarding worker can therefore fail
        // its shore route on the final movement tick after the last AI turn;
        // waiting for the next decision leaves the ferry reservation stranded
        // at the long-sim cutoff. Replan that pickup leg at the failure site.
        if(u.type==='worker'&&u.boardTargetId!==null&&this.aiTeams.includes(u.team)){
          const ship=this.units.find(unit=>unit.id===u.boardTargetId&&unit.type==='transport'&&unit.team===u.team&&unit.embarkedOn===null)
          if(ship?.target===null&&this.aiIslandRouteFailureReplanTick.get(u.team)!==this.tick){
            this.aiIslandRouteFailureReplanTick.set(u.team,this.tick)
            this.aiExpandIsland(u.team,this.units.filter(unit=>unit.team===u.team&&unit.type==='worker'&&unit.hp>0))
          }
        }
      }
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
  private islandLandSite(region:number,point:Point,clearance:number):Point|null {
    if(this.mapId!=='isles')return this.landSite(point,clearance)
    return coastalPointForIsland(this.mapId,region,point,'land',clearance)
  }
  private constructionWorkPoint(building:{id?:number;team?:Team;type:BuildingType;x:number;y:number},index:number,count:number):Point|null {
    // The lowland arena has mirrored starts. Resolve right-seat work points
    // in the left-seat coordinate frame so coast projection and tie-breaking
    // produce the exact reflected point instead of a merely nearby shoreline.
    const mirror=this.mapId==='lowland'&&building.team===1,toWorld=(point:Point):Point=>mirror?{x:WORLD.width-point.x,y:point.y}:point,bx=mirror?WORLD.width-building.x:building.x
    const hq=building.team===undefined?undefined:this.buildings.find(item=>item.team===building.team&&item.type==='hq')
    const hqX=hq?(mirror?WORLD.width-hq.x:hq.x):undefined
    const baseAngle=hq?Math.atan2(hq.y-building.y,(hqX??bx)-bx):0
    const direction=hq&&hqX!==undefined&&bx>hqX?-1:1
    const slotAngle=baseAngle+direction*index/Math.max(1,count)*Math.PI*2
    if(building.type==='dock'){
      for(let attempt=0;attempt<16;attempt++){
        const angle=slotAngle+direction*attempt*Math.PI/8
        const point=coastalPoint(this.mapId,{x:bx+Math.cos(angle)*12,y:building.y+Math.sin(angle)*12},'land',37)
        // `move(..., gap=4)` may stop up to 5 units before this point. Keep
        // that entire arrival tolerance inside the dock's radius+55 work zone.
        if(isLandAt(this.mapId,point.x,point.y)&&coastDistance(this.mapId,point.x,point.y)>=37&&!this.inFallout(toWorld(point))&&D(point,{x:bx,y:building.y})<=BUILDING.dock.radius+50)return toWorld(point)
      }
      return null
    }
    // Place the work point at the A* occupancy boundary: `canOccupy()` adds
    // the worker's 15-unit collision radius plus 10 safety units. The live
    // collision check still has 10 units of clearance, and `move(..., gap=4)`
    // can stop within 5 units of this point. Setting it at radius+25 therefore
    // keeps even the far edge of the arrival tolerance inside the actual
    // construction work radius (building radius+30). At radius+30 a worker
    // could be considered arrived while still outside the work radius, then
    // repeat that early-arrival result forever without gaining progress.
    const region=landRegionAt(this.mapId,bx,building.y),offset=BUILDING[building.type].radius+25
    const validWorkPoint=(point:Point)=>isLandAt(this.mapId,point.x,point.y)&&coastDistance(this.mapId,point.x,point.y)>=37&&!this.inFallout(toWorld(point))&&(!MAPS[this.mapId].islands.length||landRegionAt(this.mapId,point.x,point.y)===region)&&!this.buildings.some(other=>other.id!==building.id&&D(point,{x:mirror?WORLD.width-other.x:other.x,y:other.y})<BUILDING[other.type].radius+25)
    const legacyPoint={x:bx+Math.cos(slotAngle)*offset,y:building.y+Math.sin(slotAngle)*offset}
    if(validWorkPoint(legacyPoint))return toWorld(legacyPoint)
    for(let attempt=0;attempt<16;attempt++){
      const angle=slotAngle+direction*attempt*Math.PI/8,point={x:bx+Math.cos(angle)*offset,y:building.y+Math.sin(angle)*offset}
      if(!validWorkPoint(point))continue
      return toWorld(point)
    }
    return null
  }
  private canAttackUnit(attacker:UnitType|'tower',target:UnitType,mutatedAttacker=false,mutatedTarget=false){
    if(mutatedAttacker||mutatedTarget)return true
    if(UNIT[target].domain!=='air'||attacker==='tower'||UNIT[attacker].domain!=='land')return true
    return LAND_ANTI_AIR_TYPES.has(attacker)
  }
  private attackRange(unit:UnitState){
    if(unit.mutated)return NUCLEAR_MUTANT_ATTACK_RANGE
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
    const target=this.units.find(unit=>unit.embarkedOn===null&&(unit.mutated||!this.isAlly(unit.team,team))&&D(unit,{x,y})<28)
    if(!target||!this.isVisible(team,target)||UNIT[target.type].domain!=='air')return undefined
    const rejected=this.units.filter(unit=>unitIds.includes(unit.id)&&unit.team===team&&unit.type!=='priest'&&!unit.healer&&unit.embarkedOn===null&&!unit.buildingId&&!this.canAttackUnit(unit.type,target.type,false,target.mutated===true)).length
    return rejected?`${rejected} 個不能對空的單位已略過；地面請改用防空砲車，或派艦艇、空軍迎擊；防禦塔會自動攻擊進入射程的敵機。`:undefined
  }
  private calculateDamage(target:UnitState|BuildingState,amount:number,type:UnitType|'tower',team:Team){
    const bonus=COUNTERS[type][target.type]??1
    const factionBonus=type!=='tower'&&this.factions[team]==='shiyou'&&(UNIT[type].domain==='air'||NAVAL_COMBAT_TYPES.includes(type))?this.faction(team).naval:1
    const techBonus=type!=='tower'&&UNIT[type].domain==='air'&&this.hasTech(team,'aviation')?1.18:type!=='tower'&&UNIT[type].domain==='land'&&this.hasTech(team,'weapons')?1.15:1
    const buildingDefense='queue'in target&&this.hasTech(target.team,'fortress')? .85:1
    const infantryDefense=!('queue'in target)&&target.type==='infantry'&&this.factions[target.team]==='jianguo'&&this.hasTech(target.team,'ironwall')? .8:1
    return Math.max(1,Math.round(amount*bonus*factionBonus*techBonus*buildingDefense*infantryDefense))
  }
  private damage(target: UnitState|BuildingState, amount:number, type:UnitType|'tower', team:Team, demolish=false,mutatedAttacker=false) {
    // v1.787（26 項）：停戰期間一切傷害與拆除都不生效。這是唯一攔截點：
    // 單位／塔／投射物／轟炸機投彈／拆除都經此處，核爆另走 explodeNuclear 的攔截。
    if(this.isCeasefireActive())return
    if(!('queue'in target)&&!this.canAttackUnit(type,target.type,mutatedAttacker,target.mutated===true))return
    if(!('queue' in target)&&target.shelteredIn!==undefined&&type!=='tower'&&UNIT[type].domain==='air')return
    const dealt=this.calculateDamage(target,amount,type,team)
    const previousHp=target.hp
    if(demolish&&'queue'in target){const demolitionStart=target.demolishStartHp??previousHp;target.demolishStartHp=demolitionStart;target.demolishWork=Math.min(demolitionStart,(target.demolishWork??0)+Math.min(previousHp,dealt))}
    target.hp-=dealt
    if(previousHp>0&&target.hp<=0&&demolish&&'queue'in target)this.events.push({type:'warning',team:target.team,message:`${BUILDING_NAMES[target.type]}已拆除完成。`})
    if(previousHp>0&&target.hp<=0&&'type'in target&&target.type==='b2'&&target.nuclearBombLoaded){target.nuclearBombLoaded=false;this.explodeNuclear(target.x,target.y,target.team,[team,...(target.nuclearTargetTeam===undefined?[]:[target.nuclearTargetTeam])])}
    // A completed nuclear plant detonates whenever its final HP reaches zero,
    // regardless of whether a worker demolition order or military damage did it.
    if(previousHp>0&&target.hp<=0&&'queue'in target&&target.type==='nuclear-plant'&&target.progress>=1){this.rememberNuclearBuildingDestruction(target.id);this.explodeNuclear(target.x,target.y,target.team,[team,target.team])}
    // Mutants keep their original team only for identity/visibility. They are
    // hostile neutral hazards, so killing one must not refund materials to
    // the former owner's wallet through that team's recycling technology.
    if(previousHp>0&&target.hp<=0&&this.hasTech(target.team,'recycling')&&!('queue'in target)&&target.mutated!==true){
      const materials=UNIT[target.type].cost
      const recovered=(Object.keys(materials) as Resource[]).filter(resource=>resource!=='food').reduce((sum,resource)=>{const amount=Math.floor(materials[resource]*.2);this.wallets[target.team][resource]+=amount;return sum+amount},0)
      if(recovered>0)this.events.push({type:'recycle',x:target.x,y:target.y,team:target.team,message:`戰場回收：${recovered} 單位材料已返還`})
    }
    const buildingImpact='queue'in target,heavyImpact=type==='cannon'||type==='giant-mech'||(type!=='tower'&&NAVAL_COMBAT_TYPES.includes(type)),targetDomain=buildingImpact?'land':UNIT[target.type].domain
    const impactSize=buildingImpact?(type==='giant-mech'?40:type==='cannon'||type==='armoredship'?27:19):type==='giant-mech'?74:type==='carrier'?66:type==='cannon'||type==='armoredship'?46:type==='destroyer'||type==='warship'?36:type==='gunboat'?30:type==='fastboat'?27:19,impactDuration=buildingImpact ? .24 : type==='giant-mech' ? .52 : heavyImpact ? .46 : .32
    this.effects.push({x:target.x,y:target.y,type:heavyImpact&&!buildingImpact?'blast':'hit',time:impactDuration,maxTime:impactDuration,color:team===0?'#ffd88b':'#ff9983',size:impactSize})
    if(type==='giant-mech'&&!buildingImpact)this.effects.push({x:target.x,y:target.y+8,type:'dust',time:.78,maxTime:.78,color:'#766b59',size:88})
    if(heavyImpact&&targetDomain==='sea')this.effects.push({x:target.x,y:target.y,type:'splash',time:.66,maxTime:.66,color:team===0?'#a8e7df':'#f2a08c',size:impactSize*1.35})
    else if(heavyImpact&&targetDomain==='land'&&type!=='giant-mech'&&!buildingImpact)this.effects.push({x:target.x,y:target.y+5,type:'dust',time:.56,maxTime:.56,color:'#817563',size:impactSize*1.35})
    this.effects.push({x:target.x,y:target.y,type:'damage',time:.85,maxTime:.85,color:'#fff0c6',size:17,label:`-${dealt}`})
    if(!('queue' in target)&&target.hp<=0)this.effects.push({x:target.x,y:target.y,type:'blast',time:.48,maxTime:.48,color:'#c8c0a6',size:28,deathUnitId:target.id})
    this.events.push({type:heavyImpact?'blast':'hit',x:target.x,y:target.y,team,unitType:type,attackerMutated:mutatedAttacker,targetMutated:'queue'in target?false:target.mutated===true,targetDomain,targetId:target.id,targetTeam:target.team,targetType:target.type,targetKind:'queue'in target?'building':'unit'})
  }
  private nuclearWarningTeam(bomber:UnitState):Team|undefined{
    if(bomber.nuclearTargetTeam!==undefined)return bomber.nuclearTargetTeam
    const aim=bomber.nuclearAim??bomber,hasLockedAim=bomber.nuclearAim!==undefined
    return this.buildings.filter(building=>building.type==='hq'&&building.hp>0&&(hasLockedAim||!this.isAlly(bomber.team,building.team))).sort((a,b)=>D(a,aim)-D(b,aim)||a.team-b.team||a.id-b.id)[0]?.team
  }
  private releaseNuclearDefenseReservation(interceptor:UnitState){
    delete interceptor.nuclearDefenseTargetId;delete interceptor.nuclearDefenseTargetUntil;interceptor.targetId=null
    this.movementRoutes.delete(interceptor.id);this.movementProgress.delete(interceptor.id);this.movementRetryAt.delete(interceptor.id);this.movementCoastEscape.delete(interceptor.id)
    interceptor.target=interceptor.guardPoint&&D(interceptor,interceptor.guardPoint)>80?{...interceptor.guardPoint}:null
  }
  private nuclearDefenseHealthTarget(bomber:UnitState){
    // Armor and aviation raise a live B-2's actual HP; fixture-only inflated
    // values must not make warning reachability depend on impossible durability.
    const expectedMaxHp=UNIT.b2.hp*this.faction(bomber.team).armor*(this.hasTech(bomber.team,'aviation')?1.18:1)
    return Math.min(bomber.maxHp,expectedMaxHp,Math.max(1,bomber.hp))
  }
  private aiRespondToNuclearWarning(team:Team,currentTickDt:number){
    if(this.nuclearReachabilityDiagnosticTick!==this.tick){this.nuclearReachabilityDiagnosticTick=this.tick;this.nuclearReachabilityDiagnostics.clear()}
    const defenderTeams=this.aiTeams.filter(defenderTeam=>this.isAlly(team,defenderTeam)).sort((a,b)=>a-b)
    if(!defenderTeams.length)return
    const defenders=this.units.filter(unit=>defenderTeams.includes(unit.team)&&unit.hp>0&&(unit.type==='interceptor'||unit.type==='aa-vehicle')).sort((a,b)=>a.id-b.id)
    const activeBombers=this.units.filter(unit=>{
      // `nuclear-detected` is sent when a B-2 accepts its strike route, before
      // it crosses the release corridor. Give the AI that same pre-countdown
      // response window instead of waiting until the fifteen-second countdown.
      if(this.isAlly(team,unit.team)||unit.type!=='b2'||unit.hp<=0||!unit.nuclearBombLoaded||unit.nuclearStrikeOrder!==true&&unit.nuclearCountdown===undefined)return false
      const targetTeam=this.nuclearWarningTeam(unit)
      return targetTeam!==undefined&&this.isAlly(team,targetTeam)
    }).sort((a,b)=>(a.nuclearCountdown??0)-(b.nuclearCountdown??0)||a.id-b.id)
    const interceptorDefenders=defenders.filter(unit=>unit.type==='interceptor')
    // A defender reservation is useful only while its B-2 remains a live
    // nuclear threat. Release the old group as soon as its target is shot
    // down, loses its payload, or cancels its strike. Waiting for the lease
    // timeout can leave an entire six-plane group idle while another wave is
    // already inside its response window.
    const activeIds=new Set(activeBombers.map(unit=>unit.id))
    for(const interceptor of interceptorDefenders)if(interceptor.nuclearDefenseTargetId!==undefined&&!activeIds.has(interceptor.nuclearDefenseTargetId))this.releaseNuclearDefenseReservation(interceptor)
    if(!activeBombers.length){for(const interceptor of interceptorDefenders)if(interceptor.nuclearDefenseTargetId!==undefined&&(interceptor.nuclearDefenseTargetUntil??0)<=this.time)this.releaseNuclearDefenseReservation(interceptor);return}
    const interceptorAssignments=new Map<number,number>(activeBombers.map(unit=>[unit.id,0] as const))
    const previouslyCommittedGroups=new Set(activeBombers.filter(unit=>unit.nuclearDefenseGroupCommitted).map(unit=>unit.id))
    const establishedAssignments=new Set(interceptorDefenders.filter(unit=>unit.nuclearDefenseTargetId!==undefined).map(unit=>unit.id))
    const interceptorCapacity=6
    const reachabilityCache=new Map<string,boolean>()
    const groupCapacityCache=new Map<string,number>()
    const interceptorCanCoverPost=(defender:UnitState,target:UnitState)=>{
      // A defender's post constrains the initial allocation, not a committed
      // interception. Once a reservation is bound to this bomber, let the
      // interceptor follow it beyond the post envelope until the shot window
      // expires; otherwise revalidation releases the group just as it reaches
      // the outer edge of its guard radius.
      if(defender.nuclearDefenseTargetId===target.id)return true
      if(!defender.guardPoint)return true
      const nearestPostDistance=Math.min(...interceptorDefenders.filter(peer=>peer.guardPoint).map(peer=>D(target,peer.guardPoint!)))
      return D(target,defender.guardPoint)<=nearestPostDistance+1&&D(target,defender.guardPoint)<=this.defenseEnvelope(defender)
    }
    const canCloseWithinWarning=(defender:UnitState,target:UnitState,speedMultiplier=1,requiredHitsOverride?:number)=>{
      const availableGroupSize=Math.min(interceptorCapacity,interceptorDefenders.filter(candidate=>(candidate.id===defender.id||candidate.nuclearDefenseTargetId===target.id||candidate.nuclearDefenseTargetId===undefined)&&interceptorCanCoverPost(candidate,target)).length),cacheKey=`${defender.id}:${target.id}:${speedMultiplier}:${availableGroupSize}:${requiredHitsOverride??'group'}`,cached=reachabilityCache.get(cacheKey)
      if(cached!==undefined)return cached
      const cache=(reachable:boolean)=>{reachabilityCache.set(cacheKey,reachable);return reachable}
      // A reservation is only useful if a shot can land before the blast.
      // Model the live weapon-range gate, attack timer, projectile travel, and
      // the hold-fire envelope around allied buildings instead of treating
      // arrival at a broad pursuit radius as an interception.
      const attackDistance=this.attackRange(defender)
      // `interceptorGroupSize()` supplies a route- and deadline-filtered
      // required-hit threshold for interceptor reachability. This candidate
      // pool is the fallback for non-interceptor callers and never counts an
      // interceptor already committed to a different incoming wave.
      const damagePerHit=this.calculateDamage(target,UNIT[defender.type].damage,defender.type,defender.team),requiredHits=requiredHitsOverride??(defender.type==='interceptor'?Math.max(1,Math.ceil(this.nuclearDefenseHealthTarget(target)/(Math.max(1,availableGroupSize)*damagePerHit))):1)
      const aim=target.nuclearAim??target
      const preCountdownStrike=target.nuclearCountdown===undefined&&target.nuclearStrikeOrder===true
      // A pre-countdown bomber remains on its live strike order only after it
      // passes the sortie-return gate for reaching release. Simulate the
      // mission route until it actually crosses the release corridor, then
      // grant the full nuclear countdown instead of estimating it from a
      // fixed turn allowance or truncating it at ordinary sortie fuel.
      const stepSeconds=.05
      // A countdown loses no time during ceasefire. A shot that lands before
      // endTick is consumed without damage, while a shot still in flight after
      // endTick can hit once combat resumes. The release tick itself runs the
      // B-2 route after countdown handling, so countdown resumes no earlier
      // than the following non-ceasefire tick.
      const ceasefireEndTick=this.isCeasefireActive()?this.ceasefire?.endTick:undefined,ceasefireTicksUntilEnd=ceasefireEndTick===undefined?0:Math.max(0,ceasefireEndTick-this.tick)
      const warningTime=Math.max(0,target.nuclearCountdown!==undefined?target.nuclearCountdown+Math.max(0,ceasefireTicksUntilEnd-1)*stepSeconds:preCountdownStrike?Math.max(0,target.airFlightRemaining??AIR_SORTIE_SECONDS.b2??0)+NUCLEAR_COUNTDOWN_SECONDS+ceasefireTicksUntilEnd*stepSeconds:0)
      const projectileImpactDeadline=()=>{
        const releaseCeasefireDelay=preCountdownStrike&&releaseElapsed!==undefined?Math.max(0,ceasefireTicksUntilEnd-Math.round(releaseElapsed/stepSeconds)-1)*stepSeconds:0
        return Math.max(0,(preCountdownStrike&&releaseElapsed!==undefined?releaseElapsed+NUCLEAR_COUNTDOWN_SECONDS+releaseCeasefireDelay:warningTime)-stepSeconds)
      }
      if(warningTime<=0||this.movementSpeed(defender,speedMultiplier)<=0)return cache(false)
      const steered=UNIT[defender.type].domain==='sea'||UNIT[defender.type].domain==='air',turnRadius=UNIT_TURN_RADIUS[defender.type]??(UNIT[defender.type].domain==='sea'?190:230)
      const targetTurnRadius=UNIT_TURN_RADIUS.b2??200
      const targetWaypoints:Point[]=[]
      let targetOrbitCentre:Point|undefined,targetOrbitAfterWaypointIndex:number|undefined,targetOrbitHasAirfield=false,targetOrbitHoldLocked=false,targetRunoutThreshold:number|undefined,releaseWaypointIndex:number|undefined,releaseElapsed:number|undefined,targetMissionStage:UnitState['nuclearPassStage'],targetMissionTurnIndex:number|undefined,targetMissionIngressIndex:number|undefined,targetPassHeading=target.nuclearPassHeading
      if(target.nuclearCountdown!==undefined&&target.nuclearAim){
        // The real B-2 holds its release heading through runout, then joins a
        // safety-offset orbit until countdown zero. Forecast that same centre
        // and orbit instead of steering directly to the service point.
        if(target.nuclearPassHeading!==undefined){
          const runout=b2NuclearEgressRunout(target.nuclearAim,target.nuclearPassHeading),along=(target.x-target.nuclearAim.x)*runout.dx+(target.y-target.nuclearAim.y)*runout.dy
          targetRunoutThreshold=runout.runout
          if(along<runout.runout)targetWaypoints.push(runout.waypoint)
        }
        // This reachability estimate is rebuilt by aiRespondToNuclearWarning
        // on every simulation update, so a destroyed airfield is reflected on
        // the next update. Re-select the nearest live field per simulated step
        // below, matching flyNuclearEgress as the bomber crosses field regions.
        const orbitRadius=this.airOrbitRadius(target,126),ownAirfield=this.buildings.filter(building=>building.team===target.team&&building.type==='airfield'&&building.hp>0&&building.progress>=1).sort((a,b)=>D(target,a)-D(target,b)||a.id-b.id)[0],servicePoint=ownAirfield?{x:ownAirfield.x+(ownAirfield.x<WORLD.width/2?1:-1)*(BUILDING.airfield.radius+32),y:ownAirfield.y}:undefined,runoutHold=target.nuclearPassHeading===undefined?target:b2NuclearEgressRunout(target.nuclearAim,target.nuclearPassHeading).waypoint,hold=servicePoint??target.airHoldPoint??runoutHold
        targetOrbitCentre=b2NuclearEgressCentre(hold,target.nuclearAim,orbitRadius)
        targetOrbitHasAirfield=Boolean(ownAirfield)
        targetOrbitHoldLocked=Boolean(ownAirfield||target.airHoldPoint||target.nuclearPassHeading===undefined)
        targetOrbitAfterWaypointIndex=targetWaypoints.length
      }else if(preCountdownStrike&&target.nuclearPassHeading!==undefined&&target.nuclearAim){
        const pass={dx:Math.cos(target.nuclearPassHeading),dy:Math.sin(target.nuclearPassHeading)}
        const release=b2ReleaseWaypoint(target.nuclearAim,pass),ingress=b2IngressRoute(target.nuclearAim,target.nuclearPassHeading)
        // Mirror the real runway -> turn -> ingress -> pass handoffs. Keeping
        // these waypoints matters because the forecast is used to reserve a
        // six-aircraft group before the B-2 starts its visible countdown.
        if(target.nuclearPassStage==='runway'){
          const runway=target.target??b2MissionRunwayPoint(target),atRunway={...target,x:runway.x,y:runway.y}
          targetWaypoints.push(runway,b2MissionTurnPoint(atRunway,target.nuclearAim,pass,b2MissionTurnRadius(target.nuclearAim)),ingress.entry,release)
          targetMissionStage='runway';targetMissionTurnIndex=1;targetMissionIngressIndex=2
        }else if(target.nuclearPassStage==='turn'){
          targetWaypoints.push(target.target??b2MissionTurnPoint(target,target.nuclearAim,pass,b2MissionTurnRadius(target.nuclearAim)),ingress.entry,release)
          targetMissionStage='turn';targetMissionTurnIndex=0;targetMissionIngressIndex=1
        }else if(target.nuclearPassStage==='ingress'){targetWaypoints.push(target.target??ingress.entry,release);targetMissionStage='ingress';targetMissionIngressIndex=0}
        else{targetWaypoints.push(target.target??release);targetMissionStage='pass'}
        releaseWaypointIndex=targetWaypoints.length
        const runout=b2NuclearEgressRunout(target.nuclearAim,target.nuclearPassHeading)
        targetRunoutThreshold=runout.runout
        targetWaypoints.push(runout.waypoint)
        const ownAirfield=this.buildings.filter(building=>building.team===target.team&&building.type==='airfield'&&building.hp>0&&building.progress>=1).sort((a,b)=>D(target,a)-D(target,b)||a.id-b.id)[0]
        // With no field, the real bomber creates airHoldPoint only after it
        // clears runout, using its then-current position. Use that runout end
        // rather than the earlier release waypoint as the hold-centre estimate.
        const servicePoint=ownAirfield?{x:ownAirfield.x+(ownAirfield.x<WORLD.width/2?1:-1)*(BUILDING.airfield.radius+32),y:ownAirfield.y}:runout.waypoint
        const orbitRadius=this.airOrbitRadius(target,126)
        targetOrbitCentre=b2NuclearEgressCentre(servicePoint,target.nuclearAim,orbitRadius)
        targetOrbitHasAirfield=Boolean(ownAirfield)
        targetOrbitAfterWaypointIndex=targetWaypoints.length
      }
      const rebuildForecastIngress=(lowFuelRecovery:boolean,preservePassHeading=false)=>{
        simulatedTarget.x=targetX;simulatedTarget.y=targetY;simulatedTarget.heading=targetHeading
        const route=b2IngressRoute(aim,preservePassHeading?(targetPassHeading??targetHeading):b2ApproachHeading(simulatedTarget,aim)),recovery=lowFuelRecovery?b2LowFuelRecoveryRoute(simulatedTarget,aim):route,needsForwardRunway=!lowFuelRecovery&&b2NeedsForwardRunway(simulatedTarget,aim),pass=lowFuelRecovery?recovery.pass:preservePassHeading&&targetPassHeading!==undefined?{dx:Math.cos(targetPassHeading),dy:Math.sin(targetPassHeading),angle:targetPassHeading}:route.pass
        targetPassHeading=pass.angle
        targetWaypoints.length=0;targetWaypointIndex=0;targetMissionTurnIndex=undefined
        const release=b2ReleaseWaypoint(aim,pass),runout=b2NuclearEgressRunout(aim,pass.angle)
        if(lowFuelRecovery){targetMissionStage='ingress';targetWaypoints.push(recovery.entry,release);targetMissionIngressIndex=0}
        else if(needsForwardRunway){const runway=b2MissionRunwayPoint(simulatedTarget),atRunway={...simulatedTarget,x:runway.x,y:runway.y};targetMissionStage='runway';targetMissionTurnIndex=1;targetMissionIngressIndex=2;targetWaypoints.push(runway,b2MissionTurnPoint(atRunway,aim,pass,b2MissionTurnRadius(aim)),route.entry,release)}
        else{targetMissionStage='turn';targetMissionTurnIndex=0;targetMissionIngressIndex=1;targetWaypoints.push(b2MissionTurnPoint(simulatedTarget,aim,pass,b2MissionTurnRadius(aim)),route.entry,release)}
        releaseWaypointIndex=targetWaypoints.length;targetWaypoints.push(runout.waypoint)
        targetRunoutThreshold=runout.runout
        const ownAirfield=this.buildings.filter(building=>building.team===target.team&&building.type==='airfield'&&building.hp>0&&building.progress>=1).sort((a,b)=>D(simulatedTarget,a)-D(simulatedTarget,b)||a.id-b.id)[0],servicePoint=ownAirfield?{x:ownAirfield.x+(ownAirfield.x<WORLD.width/2?1:-1)*(BUILDING.airfield.radius+32),y:ownAirfield.y}:runout.waypoint
        targetOrbitCentre=b2NuclearEgressCentre(servicePoint,aim,this.airOrbitRadius(simulatedTarget,126));targetOrbitHasAirfield=Boolean(ownAirfield);targetOrbitHoldLocked=Boolean(ownAirfield);targetOrbitAfterWaypointIndex=targetWaypoints.length
      }
      if(target.target&&!preCountdownStrike&&!targetOrbitCentre)targetWaypoints.push(target.target)
      let targetWaypointIndex=0
      let x=defender.x,y=defender.y,targetX=target.x,targetY=target.y,heading=defender.heading??Math.atan2(targetY-y,targetX-x),targetHeading=target.heading??0,elapsed=0,defenderAttackTimer=Math.max(0,defender.attackTimer),projectileHits=0
      const pendingProjectiles:{x:number;y:number;speed:number}[]=this.projectiles.filter(projectile=>projectile.sourceUnitId===defender.id&&projectile.targetId===target.id&&projectile.fromTeam===defender.team).map(projectile=>({x:projectile.x,y:projectile.y,speed:projectile.speed}))
      // aiRespondToNuclearWarning runs after the unit loop but before the
      // current tick's projectile loop. Advance already launched rounds once
      // here, toward the units' post-movement positions from the current tick.
      for(let index=pendingProjectiles.length-1;index>=0;index--){
        const projectile=pendingProjectiles[index],distance=Math.hypot(targetX-projectile.x,targetY-projectile.y),step=Math.min(projectile.speed*currentTickDt,distance)
        if(distance>0){projectile.x+=(targetX-projectile.x)/distance*step;projectile.y+=(targetY-projectile.y)/distance*step}
        if(distance<=step+4){if(!this.isCeasefireActive())projectileHits++;pendingProjectiles.splice(index,1)}
      }
      const simulatedDefender={...defender},simulatedTarget={...target}
      const advanceTarget=(speed:number,dt:number)=>{
        const startX=targetX,startY=targetY
        targetX=clamp(targetX+Math.cos(targetHeading)*speed*dt,20,WORLD.width-20)
        targetY=clamp(targetY+Math.sin(targetHeading)*speed*dt,20,WORLD.height-20)
        if(Math.hypot(targetX-startX,targetY-startY)>.05)targetHeading=Math.atan2(targetY-startY,targetX-startX)
      }
      const advanceTargetToward=(destination:Point,gap:number,targetSpeed:number,dt:number)=>{
        if(Math.hypot(destination.x-targetX,destination.y-targetY)<=gap+1)return
        const bearing=Math.atan2(destination.y-targetY,destination.x-targetX),delta=Math.atan2(Math.sin(bearing-targetHeading),Math.cos(bearing-targetHeading)),turnBudget=Math.min(Math.PI,targetSpeed/targetTurnRadius*dt),previousHeading=targetHeading
        if(Math.abs(delta)>2.6&&simulatedTarget.nuclearCountdown!==undefined&&simulatedTarget.nuclearAim&&Math.hypot(targetX-simulatedTarget.nuclearAim.x,targetY-simulatedTarget.nuclearAim.y)<=NUCLEAR_LETHAL_RADIUS+targetTurnRadius*2+40){
          const blastBearing=Math.atan2(simulatedTarget.nuclearAim.y-targetY,simulatedTarget.nuclearAim.x-targetX),blastSide=Math.atan2(Math.sin(blastBearing-previousHeading),Math.cos(blastBearing-previousHeading))
          targetHeading=previousHeading+(blastSide>0?-turnBudget:turnBudget)
        }else targetHeading=movementSteerAngle(previousHeading,bearing,turnBudget)
        const step=movementStepToward({x:targetX,y:targetY},destination,gap,targetHeading,targetSpeed*dt),startX=targetX,startY=targetY
        targetX=clamp(targetX+Math.cos(targetHeading)*step,20,WORLD.width-20);targetY=clamp(targetY+Math.sin(targetHeading)*step,20,WORLD.height-20)
        if(Math.hypot(targetX-startX,targetY-startY)>.05)targetHeading=Math.atan2(targetY-startY,targetX-startX)
      }
      // Match the same impact deadline used below. If release occurs during a
      // ceasefire, the live B-2 countdown remains frozen until combat resumes;
      // stopping at release + the nominal 15 seconds would truncate the
      // forecast before its extended, actually valid interception window.
      while(elapsed<warningTime&&(!preCountdownStrike||releaseElapsed===undefined||elapsed<projectileImpactDeadline()+stepSeconds)){
        if(projectileHits>=requiredHits)return cache(true)
        const dt=Math.min(stepSeconds,warningTime-elapsed),futureTick=elapsed+dt
        simulatedDefender.x=x;simulatedDefender.y=y;simulatedTarget.x=targetX;simulatedTarget.y=targetY
        // aiRespondToNuclearWarning runs after this tick's unit loop. `futureTick`
        // is therefore the time and tick index of the next live unit update,
        // not the already completed current tick.
        const defenderSpeed=this.movementSpeed(simulatedDefender,speedMultiplier,futureTick),targetSpeed=this.movementSpeed(simulatedTarget,1,futureTick),futureGameTick=this.tick+Math.round(futureTick/stepSeconds),defenderIndex=this.units.indexOf(defender),targetIndex=this.units.indexOf(target)
        // `fairOrder()` reverses the unit roster every other simulation tick.
        // Preserve the two aircraft's real relative update order so pursuit
        // aims at the same pre- or post-movement B-2 position as the live loop.
        const defenderBeforeTarget=this.fairOrderIndexBefore(defenderIndex,targetIndex,futureGameTick)
        const advanceDefender=(destination:Point,targetGap:number,turnRadiusOverride?:number)=>{
          const bearing=Math.atan2(destination.y-y,destination.x-x)
          if(steered){const turnBudget=Math.min(Math.PI,defenderSpeed/(turnRadiusOverride??turnRadius)*dt);heading=movementSteerAngle(heading,bearing,turnBudget)}
          else heading=bearing
          const step=movementStepToward({x,y},destination,targetGap,heading,defenderSpeed*dt),nextX=clamp(x+Math.cos(heading)*step,20,WORLD.width-20),nextY=clamp(y+Math.sin(heading)*step,20,WORLD.height-20)
          // RTSGame.move() retains the steered heading on a zero-motion tick,
          // but stores the actual traveled direction after movement. Mirror
          // both branches so arrival and clipped-edge turns stay in sync.
          if(Math.hypot(nextX-x,nextY-y)>.05)heading=Math.atan2(nextY-y,nextX-x)
          x=nextX;y=nextY
        }
        const advanceDefenderTowardTarget=()=>{
          // The live unit loop accelerates interceptor cooldown only after the
          // B-2's countdown field exists. A release-line crossing alone is not
          // enough: fairOrder may still update this interceptor before the B-2
          // creates that field on the next unit turn.
          const urgentNuclearTarget=defender.type==='interceptor'&&simulatedTarget.nuclearCountdown!==undefined
          defenderAttackTimer=Math.max(0,defenderAttackTimer-dt*(urgentNuclearTarget?1:this.nuclearShockFactor(simulatedDefender,futureTick)))
          if(defender.type==='interceptor'&&target.type==='b2'&&target.nuclearBombLoaded&&(target.nuclearStrikeOrder===true||target.nuclearCountdown!==undefined)){
            const range=this.attackRange(defender),orbitHome=this.buildings.filter(building=>building.team===defender.team&&building.type==='airfield'&&building.hp>0&&building.progress>=1).sort((a,b)=>D(simulatedDefender,a)-D(simulatedDefender,b)||a.id-b.id)[0]??this.buildings.find(building=>building.team===defender.team&&building.type==='hq'),orbit=this.interceptorNuclearOrbit(simulatedDefender,target,{x:targetX,y:targetY},range,orbitHome)
            if(Math.hypot(targetX-x,targetY-y)<=orbit.entryRadius){
              const orbitRadius=orbit.orbitRadius,direction=defender.id%2===0?1:-1
              simulatedDefender.x=x;simulatedDefender.y=y;simulatedDefender.heading=heading
              const angle=this.airOrbitAngle(simulatedDefender,orbit.centre,direction,(this.time+futureTick)*defenderSpeed/Math.max(1,orbitRadius)+defender.id*.41*direction),orbitPoint={x:reflectWithinBounds(orbit.centre.x+Math.cos(angle)*orbitRadius,24,WORLD.width-24),y:reflectWithinBounds(orbit.centre.y+Math.sin(angle)*orbitRadius,24,WORLD.height-24)}
              advanceDefender(orbitPoint,0,orbitRadius)
              return
            }
          }
          advanceDefender({x:targetX,y:targetY},this.attackRange(defender))
        }
        const forecastDefenderShot=()=>{
          const firingDistance=Math.hypot(targetX-x,targetY-y)
          // A nuclear route alert is already a committed hostile mission.
          // Defenders may fire during ingress; only the protected-building
          // blast envelope can hold a shot back.
          if(firingDistance>attackDistance||defenderAttackTimer>0)return
          // The live projectile homes toward the B-2 again every simulation
          // tick. Use the relative-speed bound only for the protected-building
          // hold-fire envelope; forecast actual hits by stepping the projectile
          // against the bomber's projected position below.
          // The shock zone can expire before a guided round arrives. Bound
          // travel using the bomber's unshocked faction speed so the hold-fire
          // radius cannot shrink just before the B-2 accelerates.
          const unsafeNuclearIntercept=this.nuclearInterceptWouldThreatenAlliedBuilding(defender.team,{x,y},target.team,{x:targetX,y:targetY},dt)
          if(!unsafeNuclearIntercept){pendingProjectiles.push({x,y,speed:STANDARD_PROJECTILE_SPEED});defenderAttackTimer=UNIT[defender.type].cooldown*(defender.type==='interceptor' ? .7 : 1)}
        }
        if(defenderBeforeTarget){advanceDefenderTowardTarget();forecastDefenderShot()}
        if(preCountdownStrike&&releaseElapsed===undefined){
          simulatedTarget.x=targetX;simulatedTarget.y=targetY;simulatedTarget.heading=targetHeading;simulatedTarget.airFlightRemaining=(target.airFlightRemaining??AIR_SORTIE_SECONDS.b2??0)-futureTick
          const missionTarget=targetWaypoints[targetWaypointIndex]??target.target??aim,returnThreshold=b2MissionReleaseFuelThreshold(simulatedTarget,aim,missionTarget,targetMissionStage,targetSpeed)
          if(simulatedTarget.airFlightRemaining<=returnThreshold)return cache(false)
        }
        // The live B-2 checks for a missed pass before moving toward its old
        // release waypoint. Keep this after an earlier interceptor's update
        // when fairOrder puts that interceptor first, but before B-2 movement
        // when it is second. A post-movement check adds one stale-waypoint
        // tick and shifts both release timing and the predicted hit path.
        if(preCountdownStrike&&releaseElapsed===undefined&&targetMissionStage==='pass'&&releaseWaypointIndex!==undefined&&targetPassHeading!==undefined){
          const releaseWaypoint=targetWaypoints[releaseWaypointIndex-1]
          simulatedTarget.x=targetX;simulatedTarget.y=targetY;simulatedTarget.heading=targetHeading
          if(releaseWaypoint&&b2MissionMissedRelease(simulatedTarget,aim,targetPassHeading,releaseWaypoint))rebuildForecastIngress(false)
        }
        let skipTargetMotion=false
        if(targetMissionStage==='runway'&&targetWaypoints[0]&&b2MissionRunwayCaptured({x:targetX,y:targetY},targetWaypoints[0])){
          targetMissionStage='turn'
          if(targetMissionTurnIndex!==undefined){simulatedTarget.x=targetX;simulatedTarget.y=targetY;simulatedTarget.heading=targetHeading;targetWaypoints[targetMissionTurnIndex]=b2MissionTurnPoint(simulatedTarget,aim,{dx:Math.cos(targetPassHeading??targetHeading),dy:Math.sin(targetPassHeading??targetHeading)},targetTurnRadius);targetWaypointIndex=targetMissionTurnIndex}
          skipTargetMotion=true
        }
        if(!skipTargetMotion&&targetMissionStage==='turn'&&targetMissionIngressIndex!==undefined){
          simulatedTarget.x=targetX;simulatedTarget.y=targetY;simulatedTarget.heading=targetHeading
          const turnTarget=targetMissionTurnIndex===undefined?undefined:targetWaypoints[targetMissionTurnIndex],turnCaptureRadius=Math.max(b2MissionTurnRadius(aim),targetTurnRadius)*1.5,remainingFlight=(target.airFlightRemaining??AIR_SORTIE_SECONDS.b2??0)-futureTick,lowFuelShortTurnRecovery=Boolean(turnTarget&&D(simulatedTarget,turnTarget)<=turnCaptureRadius&&remainingFlight<=60)
          if(lowFuelShortTurnRecovery){
            // Match the live B-2's low-fuel turn-point escape: it abandons the
            // short unreachable arc and rebuilds a direct recovery ingress.
            // Continuing to forecast the old turn could grant interceptors a
            // shot window the real aircraft will never fly.
            rebuildForecastIngress(true)
            skipTargetMotion=true
          }else if(b2MissionTurnAligned(targetHeading,targetPassHeading??targetHeading)){
            targetMissionStage='ingress';targetWaypoints[targetMissionIngressIndex]=b2IngressRoute(aim,targetPassHeading??targetHeading).entry;targetWaypointIndex=targetMissionIngressIndex
          }
        }
        if(!skipTargetMotion&&targetMissionStage==='ingress'&&targetMissionIngressIndex!==undefined&&releaseWaypointIndex!==undefined){
          simulatedTarget.x=targetX;simulatedTarget.y=targetY;simulatedTarget.heading=targetHeading
          const ingressEntry=targetWaypoints[targetMissionIngressIndex],ingressMetrics=b2MissionIngressMetrics(simulatedTarget,aim,ingressEntry),alignmentCaptureRadius=Math.max(targetTurnRadius,UNIT_TURN_RADIUS.b2??200)*1.5,needsTurnNearEntry=D(simulatedTarget,ingressEntry)<=alignmentCaptureRadius&&ingressMetrics.headingDelta>1.2,lowFuelRecovery=(target.airFlightRemaining??AIR_SORTIE_SECONDS.b2??0)-futureTick<=60
          if(b2MissionPassedIngress(simulatedTarget,aim,ingressEntry)){rebuildForecastIngress(lowFuelRecovery);skipTargetMotion=true}
          else if(needsTurnNearEntry&&!lowFuelRecovery){
            // The live controller installs a fresh turn/runway waypoint and
            // ends this B-2 unit update immediately. Do not advance toward
            // the stale ingress point or capture the pass in the same tick.
            rebuildForecastIngress(false,true)
            skipTargetMotion=true
          }
          else if(b2MissionCanCapturePass(simulatedTarget,aim,ingressEntry,targetTurnRadius)){
            targetMissionStage='pass';targetWaypointIndex=Math.max(targetWaypointIndex,releaseWaypointIndex-1)
          }
        }
        // Pass-miss detection runs before movement, like the live B-2 update.
        if(targetRunoutThreshold!==undefined&&targetOrbitAfterWaypointIndex!==undefined&&targetPassHeading!==undefined&&(target.nuclearCountdown!==undefined||releaseElapsed!==undefined)){
          const runout=b2NuclearEgressRunout(aim,targetPassHeading),along=(targetX-aim.x)*runout.dx+(targetY-aim.y)*runout.dy
          // live flyNuclearEgress() turns toward the service route at the
          // projected runout threshold, before reaching its farther waypoint.
          if(along>=targetRunoutThreshold){targetWaypointIndex=Math.max(targetWaypointIndex,targetOrbitAfterWaypointIndex);if(!targetOrbitHasAirfield&&!targetOrbitHoldLocked){targetOrbitCentre=b2NuclearEgressCentre({x:targetX,y:targetY},aim,this.airOrbitRadius(simulatedTarget,126));targetOrbitHoldLocked=true}}
        }
        if(!skipTargetMotion)while(targetWaypointIndex<targetWaypoints.length&&D({x:targetX,y:targetY},targetWaypoints[targetWaypointIndex])<=6)targetWaypointIndex++
        const targetDestination=targetWaypoints[targetWaypointIndex]
        if(targetOrbitAfterWaypointIndex!==undefined&&targetWaypointIndex>=targetOrbitAfterWaypointIndex&&targetOrbitCentre){
          const orbitRadius=this.airOrbitRadius(simulatedTarget,126),orbitTurnRadius=UNIT_TURN_RADIUS.b2??230,orbitRate=Math.min(.52,targetSpeed*.68/orbitRadius,(UNIT.b2.speed*MAP_SCALE*this.faction(target.team).mobility)/orbitTurnRadius*.7),direction=target.id%2===0?1:-1
          simulatedTarget.x=targetX;simulatedTarget.y=targetY;simulatedTarget.heading=targetHeading
          const ceasefirePauseSeconds=ceasefireEndTick===undefined?0:Math.max(0,ceasefireEndTick-this.tick-1)*stepSeconds
          if(target.nuclearCountdown===undefined){if(releaseElapsed===undefined)delete simulatedTarget.nuclearCountdown;else{const countdownElapsed=Math.max(0,futureTick-releaseElapsed-Math.max(0,ceasefirePauseSeconds-releaseElapsed));simulatedTarget.nuclearCountdown=Math.max(0,NUCLEAR_COUNTDOWN_SECONDS-countdownElapsed)}}else{const countdownElapsed=Math.max(0,futureTick-ceasefirePauseSeconds);simulatedTarget.nuclearCountdown=Math.max(0,target.nuclearCountdown-countdownElapsed)}
          let safeServiceApproach:Point|undefined
          if(targetOrbitHasAirfield){const nearest=this.buildings.filter(building=>building.team===target.team&&building.type==='airfield'&&building.hp>0&&building.progress>=1).sort((a,b)=>D({x:targetX,y:targetY},a)-D({x:targetX,y:targetY},b)||a.id-b.id)[0];if(nearest){const servicePoint={x:nearest.x+(nearest.x<WORLD.width/2?1:-1)*(BUILDING.airfield.radius+32),y:nearest.y};targetOrbitCentre=b2NuclearEgressCentre(servicePoint,target.nuclearAim!,orbitRadius);if((simulatedTarget.nuclearCountdown??NUCLEAR_COUNTDOWN_SECONDS)<=8&&(ceasefireEndTick===undefined||futureGameTick>=ceasefireEndTick))safeServiceApproach=this.safeNuclearServiceApproach(simulatedTarget,nearest,servicePoint)}}
          if(safeServiceApproach)advanceTargetToward(safeServiceApproach,8,targetSpeed,dt)
          else if(D({x:targetX,y:targetY},targetOrbitCentre)>orbitRadius*1.25)advanceTargetToward(targetOrbitCentre,orbitRadius*.72,targetSpeed,dt)
          else{
          const angle=this.nuclearEgressOrbitAngle(simulatedTarget,targetOrbitCentre,orbitRadius,direction,(this.time+futureTick)*orbitRate*direction+target.id*.37*direction),orbitPoint={x:reflectWithinBounds(targetOrbitCentre.x+Math.cos(angle)*orbitRadius,30,WORLD.width-30),y:reflectWithinBounds(targetOrbitCentre.y+Math.sin(angle)*orbitRadius,30,WORLD.height-30)},orbitBearing=Math.atan2(orbitPoint.y-targetY,orbitPoint.x-targetX),orbitTurnBudget=Math.min(Math.PI,targetSpeed/targetTurnRadius*dt)
          targetHeading=movementSteerAngle(targetHeading,orbitBearing,orbitTurnBudget);advanceTarget(targetSpeed,dt)
          }
        }else if(!skipTargetMotion&&targetDestination&&D({x:targetX,y:targetY},targetDestination)>6){const beforeTarget={x:targetX,y:targetY},targetBearing=Math.atan2(targetDestination.y-targetY,targetDestination.x-targetX),targetTurnBudget=Math.min(Math.PI,targetSpeed/targetTurnRadius*dt);targetHeading=movementSteerAngle(targetHeading,targetBearing,targetTurnBudget);advanceTarget(targetSpeed,dt);if(preCountdownStrike&&releaseElapsed===undefined&&releaseWaypointIndex!==undefined&&targetPassHeading!==undefined&&segmentCrossesPoint(beforeTarget,{x:targetX,y:targetY},aim,NUCLEAR_RELEASE_CORRIDOR_RADIUS)){releaseElapsed=futureTick;simulatedTarget.x=targetX;simulatedTarget.y=targetY;simulatedTarget.heading=targetHeading;simulatedTarget.nuclearCountdown=NUCLEAR_COUNTDOWN_SECONDS;simulatedTarget.nuclearAim={...aim};targetMissionStage=undefined;targetWaypointIndex=releaseWaypointIndex}}
        if(!defenderBeforeTarget){advanceDefenderTowardTarget();forecastDefenderShot()}
        // RTSGame.update() advances both aircraft before it updates guided
        // projectiles. Mirror that order so turns, orbiting, and world-edge
        // clamping affect the predicted interception point just as they do in
        // the live projectile loop.
        const impactDeadline=projectileImpactDeadline()
        for(let index=pendingProjectiles.length-1;index>=0;index--){
          const projectile=pendingProjectiles[index],distance=Math.hypot(targetX-projectile.x,targetY-projectile.y),step=Math.min(projectile.speed*dt,distance)
          if(distance>0){projectile.x+=(targetX-projectile.x)/distance*step;projectile.y+=(targetY-projectile.y)/distance*step}
          if(distance<=step+4){if(futureTick<=impactDeadline+1e-9&&(ceasefireEndTick===undefined||futureGameTick>=ceasefireEndTick))projectileHits++;pendingProjectiles.splice(index,1)}
          else if(futureTick>=impactDeadline)pendingProjectiles.splice(index,1)
        }
        if(projectileHits>=requiredHits)return cache(true)
        elapsed+=dt
      }
      return cache(projectileHits>=requiredHits)
    }
    const interceptorGroupSize=(defender:UnitState,target:UnitState)=>{
      // Forecast only aircraft that this allocation pass can actually place
      // on the requested bomber. A defender already assigned to another
      // active B-2 is available only as unreserved surplus from an overloaded
      // source group; counting every ordinary targetId as free overestimates
      // later-wave firepower, while excluding movable surplus understates it.
      const available=interceptorDefenders.filter(candidate=>{
        if(!interceptorCanCoverPost(candidate,target))return false
        if(candidate.id===defender.id||candidate.nuclearDefenseTargetId===target.id)return true
        if(candidate.nuclearDefenseTargetId!==undefined)return false
        const assignedElsewhere=candidate.targetId!==target.id&&activeIds.has(candidate.targetId??-1)
        return !assignedElsewhere||(interceptorAssignments.get(candidate.targetId!)??0)>interceptorCapacity&&!establishedAssignments.has(candidate.id)
      }),signature=available.map(candidate=>candidate.id).sort((a,b)=>a-b).join(','),key=`${target.id}:${signature}`,cached=groupCapacityCache.get(key)
      if(cached!==undefined)return cached
      const targetHp=this.nuclearDefenseHealthTarget(target)
      let size=Math.min(interceptorCapacity,available.length)
      while(size>0){
        const reachable=available.filter(candidate=>{
          const damage=this.calculateDamage(target,UNIT[candidate.type].damage,candidate.type,candidate.team),requiredHits=Math.max(1,Math.ceil(targetHp/(size*damage)))
          return canCloseWithinWarning(candidate,target,NUCLEAR_INTERCEPT_SPEED_MULTIPLIER,requiredHits)
        }).length
        if(reachable>=size)break
        size=reachable
      }
      groupCapacityCache.set(key,size)
      return size
    }
    const sharesCommittedPost=(defender:UnitState,target:UnitState)=>!defender.guardPoint||interceptorDefenders.some(peer=>peer.id!==defender.id&&peer.targetId===target.id&&peer.guardPoint&&D(peer.guardPoint,defender.guardPoint!)<1)
    const recordReachabilityDiagnostic=(defender:UnitState,target:UnitState,reason:'post-ineligible'|'no-group-capacity'|'forecast-unreachable'|'reachable'|'capacity-full'|'committed-post',groupSize:number,requiredHits:number|null)=>{
      // A defender can pass reachability and then be rejected by a later
      // allocation gate for the same bomber in this tick. Keep both facts;
      // a defender/target-only key let the later reason overwrite the first.
      const key=`${defender.id}:${target.id}:${reason}`
      if(this.nuclearReachabilityDiagnostics.size>=256&&!this.nuclearReachabilityDiagnostics.has(key))this.nuclearReachabilityDiagnostics.delete(this.nuclearReachabilityDiagnostics.keys().next().value!)
      this.nuclearReachabilityDiagnostics.set(key,{tick:this.tick,defenderId:defender.id,targetId:target.id,reason,groupSize,requiredHits})
    }
    const canInterceptorReach=(defender:UnitState,target:UnitState)=>{
      // A staged interceptor group is responsible for its post's defense area.
      // Reachability alone must not pull the second line across the map to an
      // earlier warning, leaving its own airfield or nuclear plant uncovered.
      if(!interceptorCanCoverPost(defender,target)){recordReachabilityDiagnostic(defender,target,'post-ineligible',0,null);return false}
      const groupSize=interceptorGroupSize(defender,target)
      if(groupSize<=0){recordReachabilityDiagnostic(defender,target,'no-group-capacity',groupSize,null);return false}
      const damage=this.calculateDamage(target,UNIT[defender.type].damage,defender.type,defender.team),requiredHits=Math.max(1,Math.ceil(this.nuclearDefenseHealthTarget(target)/(groupSize*damage)))
      const reachable=canCloseWithinWarning(defender,target,NUCLEAR_INTERCEPT_SPEED_MULTIPLIER,requiredHits)
      recordReachabilityDiagnostic(defender,target,reachable?'reachable':'forecast-unreachable',groupSize,requiredHits)
      return reachable
    }
    const clearInterceptorNavigation=(defender:UnitState)=>{
      this.movementRoutes.delete(defender.id);this.movementProgress.delete(defender.id);this.movementRetryAt.delete(defender.id);this.movementCoastEscape.delete(defender.id)
    }
    const orderedInterceptors=[...interceptorDefenders].sort((a,b)=>{
      const nearest=(defender:UnitState)=>activeBombers.filter(target=>!target.nuclearDefenseGroupCommitted).reduce((distance,target)=>Math.min(distance,D(defender,target.nuclearAim??target)),Infinity)
      return nearest(a)-nearest(b)||a.id-b.id
    })
    for(const defender of orderedInterceptors){
      const lockedTargetId=defender.nuclearDefenseTargetId
      if(lockedTargetId!==undefined){
        const lockedTarget=activeBombers.find(target=>target.id===lockedTargetId)
        const reservationUntil=defender.nuclearDefenseTargetUntil??0
        // The response runs every simulation tick. Reuse the last successful
        // reachability decision for most of its ten-second lease, then refresh
        // at one-second intervals instead of simulating a full B-2 route 20×/s.
        if(lockedTarget&&reservationUntil-this.time>NUCLEAR_DEFENSE_RESERVATION_SECONDS-NUCLEAR_DEFENSE_REVALIDATION_SECONDS){
          defender.targetId=lockedTargetId
          interceptorAssignments.set(lockedTargetId,(interceptorAssignments.get(lockedTargetId)??0)+1)
          continue
        }
        if(lockedTarget&&canInterceptorReach(defender,lockedTarget)){
          defender.nuclearDefenseTargetUntil=this.time+NUCLEAR_DEFENSE_RESERVATION_SECONDS
          defender.targetId=lockedTargetId
          interceptorAssignments.set(lockedTargetId,(interceptorAssignments.get(lockedTargetId)??0)+1)
          continue
        }
        // Revalidation is the authority for keeping a live reservation. If
        // the forecast now says this interceptor cannot land a hit before the
        // bomber's deadline, retaining the lease until expiry hides a stale
        // assignment from the next allocation pass and can leave a reachable
        // B-2 without defenders. Release both dead and no-longer-reachable
        // targets immediately; the same response pass can then reassign it.
        this.releaseNuclearDefenseReservation(defender);establishedAssignments.delete(defender.id)
      }
      const assigned=activeBombers.find(unit=>unit.id===defender.targetId)
      // A live assignment enters the committed roster once. Its bomber ID is
      // retained even if that bomber is intercepted before later waves arrive.
      // Ordinary auto-acquisition can lock a B-2 just before its nuclear
      // countdown starts. Revalidate that carried-over target against the
      // interceptor's assigned post too; otherwise a second defense line can
      // be pulled away before the warning-specific assignment pass begins.
      if(assigned&&canInterceptorReach(defender,assigned)){clearInterceptorNavigation(defender);interceptorAssignments.set(assigned.id,(interceptorAssignments.get(assigned.id)??0)+1)}
      else defender.targetId=null
    }
    // If every member of a previously committed group has lost a reachable
    // shot window, let the remaining defenders form a fresh group on a later
    // update. Keep a group committed while even one useful reservation stays.
    for(const bomber of activeBombers)if(previouslyCommittedGroups.has(bomber.id)&&(interceptorAssignments.get(bomber.id)??0)===0){
      delete bomber.nuclearDefenseGroupCommitted
      previouslyCommittedGroups.delete(bomber.id)
    }
    // An established six-interceptor group keeps its target while any member
    // remains assigned. Reserves form groups for new warnings instead of
    // stripping a later defense line to refill a depleted earlier group.
    // This flag records that a defense group was formed. Keep it for the life
    // of the warning so a temporary reachability gap cannot dissolve the group.
    for(const bomber of activeBombers)if((interceptorAssignments.get(bomber.id)??0)>0)bomber.nuclearDefenseGroupCommitted=true
    for(const defender of orderedInterceptors){
      if(defender.nuclearDefenseTargetId!==undefined||activeIds.has(defender.targetId??-1))continue
      const reachableTargets:UnitState[]=[]
      for(const unit of activeBombers){
        if(!canInterceptorReach(defender,unit))continue
        const groupSize=interceptorAssignments.get(unit.id)??0
        if(groupSize>=interceptorCapacity){recordReachabilityDiagnostic(defender,unit,'capacity-full',groupSize,null);continue}
        if(previouslyCommittedGroups.has(unit.id)&&!sharesCommittedPost(defender,unit)){recordReachabilityDiagnostic(defender,unit,'committed-post',groupSize,null);continue}
        reachableTargets.push(unit)
      }
      const target=reachableTargets.sort((a,b)=>D(defender,a.nuclearAim??a)-D(defender,b.nuclearAim??b)||(interceptorAssignments.get(a.id)??0)-(interceptorAssignments.get(b.id)??0)||(a.nuclearCountdown??0)-(b.nuclearCountdown??0)||a.id-b.id)[0]
      if(!target)continue
      defender.targetId=target.id;defender.nuclearDefenseTargetId=target.id;defender.nuclearDefenseTargetUntil=this.time+NUCLEAR_DEFENSE_RESERVATION_SECONDS;defender.target=null;defender.attackMove=false;clearInterceptorNavigation(defender);target.nuclearDefenseGroupCommitted=true;interceptorAssignments.set(target.id,(interceptorAssignments.get(target.id)??0)+1)
    }
    // Keep unassigned reserves for later warnings. Refilling an older group
    // during its live countdown can leave the next incoming bomber uncovered.
    while(true){
      const overloaded=activeBombers.filter(unit=>(interceptorAssignments.get(unit.id)??0)>interceptorCapacity).sort((a,b)=>(interceptorAssignments.get(b.id)??0)-(interceptorAssignments.get(a.id)??0)||(a.nuclearCountdown??0)-(b.nuclearCountdown??0)||a.id-b.id)[0]
      const underloaded=activeBombers.filter(unit=>!previouslyCommittedGroups.has(unit.id)&&(interceptorAssignments.get(unit.id)??0)<interceptorCapacity).sort((a,b)=>(interceptorAssignments.get(a.id)??0)-(interceptorAssignments.get(b.id)??0)||(a.nuclearCountdown??0)-(b.nuclearCountdown??0)||a.id-b.id)[0]
      if(!overloaded||!underloaded)break
      const defender=interceptorDefenders.filter(unit=>unit.targetId===overloaded.id&&!establishedAssignments.has(unit.id)&&canInterceptorReach(unit,underloaded)).sort((a,b)=>(D(a,underloaded)-D(a,overloaded))-(D(b,underloaded)-D(b,overloaded))||a.id-b.id)[0]
      if(!defender)break
      defender.targetId=underloaded.id;defender.nuclearDefenseTargetId=underloaded.id;defender.nuclearDefenseTargetUntil=this.time+NUCLEAR_DEFENSE_RESERVATION_SECONDS;defender.target=null;defender.attackMove=false;clearInterceptorNavigation(defender)
      interceptorAssignments.set(overloaded.id,(interceptorAssignments.get(overloaded.id)??0)-1);interceptorAssignments.set(underloaded.id,(interceptorAssignments.get(underloaded.id)??0)+1)
    }
    for(const defender of interceptorDefenders)if(defender.nuclearDefenseTargetId===undefined&&activeIds.has(defender.targetId??-1)){defender.nuclearDefenseTargetId=defender.targetId!;defender.nuclearDefenseTargetUntil=this.time+NUCLEAR_DEFENSE_RESERVATION_SECONDS}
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
  private rememberNuclearBuildingDestruction(id:number){
    if(this.nuclearDestroyedBuildingIds.includes(id))return
    this.nuclearDestroyedBuildingIds.push(id);this.nuclearDestroyedBuildingIds.sort((a,b)=>a-b)
    if(this.nuclearDestroyedBuildingIds.length>NUCLEAR_DESTROYED_BUILDING_MEMORY_CAP)this.nuclearDestroyedBuildingIds.shift()
  }
  private explodeNuclear(x:number,y:number,team:Team,knownTo:Team[]=[]){
    // v1.787（26 項）：停戰期間核爆不發生、不扣血、不留焦土（B-2 核倒數同時凍結）。
    if(this.isCeasefireActive())return
    // Store the global quake pulse on a synchronized zone entry, refreshing the
    // newest entry when the gameplay-zone cap is full. The pulse stays global.
    const pending:Array<{x:number;y:number;team:Team;knownTo:Team[]}>=[{x,y,team,knownTo:[...new Set([team,...knownTo])]}]
    for(let index=0;index<pending.length&&index<16;index++){
      const blast=pending[index]
      const falloutRadius=this.nuclearFalloutRadius()
      const existingFallout=this.falloutZones.find(zone=>this.replayLegacyFalloutRules?D(zone,blast)<zone.radius*.6:zone.x===blast.x&&zone.y===blast.y)
      if(existingFallout){existingFallout.sourceTeam??=blast.team;existingFallout.knownTo=[...new Set([...(existingFallout.knownTo??[]),...blast.knownTo])].sort((a,b)=>a-b)}
      else if(this.falloutZones.length<(this.replayLegacyFalloutRules?64:NUCLEAR_FALLOUT_ZONE_CAP))this.falloutZones.push({x:blast.x,y:blast.y,radius:falloutRadius,sourceTeam:blast.team,knownTo:[...blast.knownTo]})
      const shock={x:blast.x,y:blast.y,radius:NUCLEAR_SHOCK_RADIUS,remaining:NUCLEAR_SHOCK_DURATION,duration:NUCLEAR_SHOCK_DURATION,sourceTeam:blast.team,knownTo:[...blast.knownTo]}
      if(this.nuclearShockZones.length<64)this.nuclearShockZones.push(shock)
      else if(this.nuclearShockZones.length)this.nuclearShockZones[this.nuclearShockZones.length-1]=shock
      if(this.nuclearQuakePulses.length<64)this.nuclearQuakePulses.push(this.time)
      else if(this.nuclearQuakePulses.length)this.nuclearQuakePulses[this.nuclearQuakePulses.length-1]=this.time
      this.effects.push({x:blast.x,y:blast.y,type:'blast',time:NUCLEAR_BLAST_DURATION_SECONDS,maxTime:NUCLEAR_BLAST_DURATION_SECONDS,color:'#fff4cb',size:480,nuclearTeam:blast.team})
      this.effects.push({x:blast.x,y:blast.y,type:'dust',time:5,maxTime:5,color:'#493a34',size:330,nuclearTeam:blast.team})
      this.events.push({type:'nuclear-explosion',team:blast.team,x:blast.x,y:blast.y,message:'核爆發生：爆心周圍遭毀滅性打擊；廣域衝擊持續 30 秒，區內移動、攻擊、採集與生產效率減半。'})
      const victims=[...this.units.filter(unit=>unit.hp>0&&D(unit,blast)<=NUCLEAR_LETHAL_RADIUS),...this.buildings.filter(building=>building.hp>0&&D(building,blast)<=NUCLEAR_LETHAL_RADIUS)]
      for(const victim of victims){
        if('type'in victim&&victim.type==='b2'&&victim.nuclearBombLoaded){victim.nuclearBombLoaded=false;pending.push({x:victim.x,y:victim.y,team:victim.team,knownTo:[...blast.knownTo]})}
        const previousHp=victim.hp
        victim.hp-='type'in victim&&victim.type==='giant-mech'?1600:Math.max(victim.hp,1600)
        if('type'in victim&&victim.type==='giant-mech'&&victim.hp>0&&this.inFallout(victim)){
          const escape=this.giantMechEscapePoint(victim,blast)
          if(escape){victim.target={...escape};victim.targetId=null;victim.attackMove=false;delete victim.demolishTarget;this.clearStandingOrder(victim);this.movementRoutes.delete(victim.id);this.movementProgress.delete(victim.id);this.movementRetryAt.delete(victim.id)}
        }
        if('queue'in victim&&victim.type==='nuclear-plant'&&victim.progress>=1&&previousHp>0&&victim.hp<=0)pending.push({x:victim.x,y:victim.y,team:victim.team,knownTo:[...blast.knownTo]})
        if('queue'in victim&&previousHp>0&&victim.hp<=0)this.rememberNuclearBuildingDestruction(victim.id)
        this.effects.push({x:victim.x,y:victim.y,type:'damage',time:.85,maxTime:.85,color:'#fff0c6',size:22,label:'核爆',...(!('queue'in victim)&&victim.hp<=0?{deathUnitId:victim.id}:{})})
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
    this.mutateUnitsInsideFallout()
  }
  // v1.756 巨神兵核爆逃生點：從爆心外側找最近的可行走、非焦土、未被建築
  // 堵住的位置。候選為三圈（原始焦土半徑基準＋機身半徑＋24／72／132）×16 方位；
  // 擴大焦土時仍以 this.inFallout() 檢查新邊界，避免改變鄰近建築下的路徑排序。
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
    const awayAngle=Math.hypot(victim.x-blast.x,victim.y-blast.y)>.1?Math.atan2(victim.y-blast.y,victim.x-blast.x):(victim.id%2?0:Math.PI)
    const containing=this.falloutZones.filter(zone=>D(victim,zone)<zone.radius)
    if(!containing.length)return null
    const escapeCandidates:Point[]=[]
    for(let direction=0;direction<16;direction++){
      const angle=awayAngle+direction*Math.PI/8,dx=Math.cos(angle),dy=Math.sin(angle)
      // Compute distance to each containing circle's safe outer edge along
      // this ray. The full fallout radius over-runs the route by the distance
      // the unit is already from each zone's center.
      let requiredDistance=0,validDirection=true
      for(const zone of containing){
        const fromCenterX=victim.x-zone.x,fromCenterY=victim.y-zone.y,distance=D(victim,zone)
        const outwardDot=fromCenterX*dx+fromCenterY*dy
        if(outwardDot< -1e-8){validDirection=false;break}
        const safeRadius=zone.radius+12
        requiredDistance=Math.max(requiredDistance,-outwardDot+Math.sqrt(outwardDot*outwardDot+safeRadius*safeRadius-distance*distance))
      }
      if(!validDirection)continue
      for(const extra of [0,48,108]){
        const radius=requiredDistance+extra
        escapeCandidates.push({x:victim.x+dx*radius,y:victim.y+dy*radius})
      }
    }
    const legal=(point:Point)=>point.x>24&&point.x<WORLD.width-24&&point.y>24&&point.y<WORLD.height-24&&(isLandAt(this.mapId,point.x,point.y)||coastDistance(this.mapId,point.x,point.y)<=GIANT_MECH_WADING_DEPTH)&&!this.inFallout(point)&&!this.buildings.some(building=>building.hp>0&&D(building,point)<BUILDING[building.type].radius+GIANT_MECH_COLLISION_RADIUS+14)&&containing.every(zone=>(point.x-victim.x)*(zone.x-victim.x)+(point.y-victim.y)*(zone.y-victim.y)<=0)&&this.falloutZones.every(zone=>containing.includes(zone)||segmentDistance(zone,victim,point)>=zone.radius)
    const angleDistance=(point:Point)=>Math.abs(Math.atan2(Math.sin(Math.atan2(point.y-victim.y,point.x-victim.x)-awayAngle),Math.cos(Math.atan2(point.y-victim.y,point.x-victim.x)-awayAngle)))
    return escapeCandidates.filter(legal).sort((a,b)=>D(victim,a)-D(victim,b)||angleDistance(a)-angleDistance(b)||a.y-b.y||a.x-b.x)[0]??null
  }
  private targetScore(attacker:UnitState,target:UnitState|BuildingState) {
    const counter=COUNTERS[attacker.type][target.type]??1
    // Counter matchups should win close distance ties by a visible margin;
    // keep this preference separate from combat damage multipliers.
    return D(attacker,target)/(counter*(counter>1?COUNTER_TARGET_PRIORITY:1))
  }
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
    this.pendingReplayHash = {hash:replay.finalHash,legacyEffectHash:replay.legacyEffectHash,legacyDeathEffectIds:replay.legacyDeathEffectIds}
  }
  private mutateUnitsInsideFallout(){
    for(const unit of this.units){
      if(unit.hp<=0||unit.mutated||unit.embarkedOn!==null||unit.type==='giant-mech'||UNIT[unit.type].domain!=='land'||!this.inFallout(unit))continue
      const healthRatio=clamp(unit.hp/Math.max(1,unit.maxHp),0,1)
      unit.mutated=true;unit.type='cavalry';unit.maxHp=NUCLEAR_MUTANT_MAX_HP;unit.hp=Math.max(1,Math.round(NUCLEAR_MUTANT_MAX_HP*healthRatio));unit.target=null;unit.targetId=null;unit.harvestId=null;unit.boardTargetId=null;unit.attackMove=true;unit.behavior='attack';delete unit.buildingId;delete unit.shelteredIn;delete unit.healer;delete unit.aiResourceTarget;delete unit.healingTargetId;delete unit.aiRecoveryBuildingId;delete unit.repairBuildingId;delete unit.demolishTarget;delete unit.aiArmyTransport;delete unit.aiTransportDestinationRegion;delete unit.patrol;delete unit.guardPoint
      this.movementRoutes.delete(unit.id);this.movementProgress.delete(unit.id);this.movementRetryAt.delete(unit.id);this.movementCoastEscape.delete(unit.id)
      this.selected.delete(unit.id)
      this.events.push({type:'warning',team:unit.team,message:'核災變種：部隊已失去控制，成為敵對怪物。'})
    }
  }
  update(dt:number) {
    if (this.replayComplete) return
    if (this.replayPlayback) {
      while (this.replayPlayback.index < this.replayPlayback.actions.length && this.replayPlayback.actions[this.replayPlayback.index].tick <= this.tick) this.applyReplayAction(this.replayPlayback.actions[this.replayPlayback.index++])
      if (this.tick >= this.replayPlayback.endTick) { this.finishReplay(); return }
    }
    if(this.winner!==null||this.draw)return
    dt=Math.min(dt,.1);this.tick++;this.time+=dt;for(const zone of this.nuclearShockZones)zone.remaining=Math.max(0,zone.remaining-dt);this.nuclearShockZones=this.nuclearShockZones.filter(zone=>zone.remaining>0);this.nuclearQuakePulses=this.nuclearQuakePulses.filter(startedAt=>this.time-startedAt<=NUCLEAR_QUAKE_DURATION_SECONDS);this.rebuildUnitBuckets();this.mutateUnitsInsideFallout()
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
      if(b.queue.length){const q=b.queue[0];q.remaining-=dt*shockFactor;if(q.remaining<=0){const sea=UNIT[q.type].domain==='sea';const direction=b.x<WORLD.width/2?1:-1;const spawnX=b.x+direction*60;const spawn=sea?coastalPoint(this.mapId,{x:spawnX,y:b.y},'sea',navalApproachMargin(q.type)):{x:spawnX,y:b.y+65};const u=this.spawnUnit(b.team,q.type,spawn.x,spawn.y);if(q.nuclearBombLoaded)u.nuclearBombLoaded=true;const parkedPlayerB2=q.type==='b2'&&!this.aiTeams.includes(b.team);if(parkedPlayerB2)u.airParked=true;else if(b.rallyPoint)u.target=sea?seaMovementPoint(this.mapId,b.rallyPoint,navalApproachMargin(q.type)):UNIT[q.type].domain==='land'?groundPoint(this.mapId,b.rallyPoint,40):{...b.rallyPoint};if(this.aiTeams.includes(b.team)&&q.type!=='worker'&&q.type!=='transport'&&this.aiShouldAssault(b.team)){const hq=q.type==='b2'?this.aiNuclearStrikeTarget(b.team,u):this.buildings.filter(v=>v.type==='hq'&&!this.isAlly(v.team,b.team)).sort((a,c)=>D(a,u)-D(c,u))[0];if(hq){u.targetId=hq.id;u.target=null}}b.queue.shift();this.events.push({type:'train',x:b.x,y:b.y,team:b.team,unitType:q.type,producerId:b.id})}}
      if(b.type==='tower'){const enemy=this.units.find(u=>u.embarkedOn===null&&(u.mutated||!this.isAlly(u.team,b.team))&&D(u,b)<210);if(enemy&&this.tick%25===0)this.damage(enemy,18,'tower',b.team)}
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
    // N-6：變種使用同一套確定性最近目標掃描；依 unit id 錯開全量搜尋，
    // 並只讓攻擊距離內的海空目標參與追擊，避免兩個自動選敵器互相改寫。
    for(const mutant of this.units.filter(unit=>unit.mutated&&unit.hp>0)){
      if((this.tick+mutant.id)%NUCLEAR_MUTANT_TARGET_SCAN_TICKS!==0)continue
      const region=this.mapId==='isles'?landRegionAt(this.mapId,mutant.x,mutant.y):-1
      // Mutants must keep choosing the nearest living target, including when
      // another unit enters their reach after the current chase began. Stagger
      // scans deterministically so a large blast does not run an all-units
      // search for every mutant on every simulation tick.
      let target:UnitState|BuildingState|undefined
      let targetDistance=Infinity
      for(const unit of this.units)if(unit.id!==mutant.id&&unit.hp>0&&unit.embarkedOn===null&&this.canAttackUnit('cavalry',unit.type,true,unit.mutated===true)&&(UNIT[unit.type].domain!=='land'||this.mapId!=='isles'||landRegionAt(this.mapId,unit.x,unit.y)===region)){
        const distance=D(mutant,unit)
        if(distance>(UNIT[unit.type].domain==='land'?NUCLEAR_MUTANT_ACQUISITION_RADIUS:NUCLEAR_MUTANT_ATTACK_RANGE))continue
        if(distance<targetDistance||distance===targetDistance&&(target===undefined||unit.id<target.id)){target=unit;targetDistance=distance}
      }
      for(const building of this.buildings)if(building.hp>0&&building.progress>=1&&(this.mapId!=='isles'||landRegionAt(this.mapId,building.x,building.y)===region)){
        const distance=D(mutant,building)
        if(distance>NUCLEAR_MUTANT_ACQUISITION_RADIUS)continue
        if(distance<targetDistance||distance===targetDistance&&(target===undefined||building.id<target.id)){target=building;targetDistance=distance}
      }
      const nextTargetId=target?.id??null
      if(mutant.targetId!==nextTargetId){
        mutant.targetId=nextTargetId;mutant.target=null
        this.movementRoutes.delete(mutant.id);this.movementProgress.delete(mutant.id);this.movementRetryAt.delete(mutant.id);this.movementCoastEscape.delete(mutant.id)
      }
    }
    this.updateCarrierWings(dt)
    for(const u of this.fairOrder(this.units)){
      if(u.embarkedOn!==null||u.shelteredIn!==undefined)continue
      if(u.type==='b2'&&u.airParked===true&&!this.aiTeams.includes(u.team))continue
      if(u.type==='priest'||u.healer){const church=this.buildings.find(building=>building.id===u.targetId&&building.type==='church'&&building.hp>0),patient=this.units.find(unit=>unit.id===u.healingTargetId&&unit.team===u.team&&unit.type!=='priest'&&!unit.healer&&unit.hp<unit.maxHp&&UNIT[unit.type].domain==='land'&&unit.embarkedOn===null&&unit.shelteredIn===undefined&&!this.inFallout(unit));if(!church||!patient||D(patient,church)>230){this.units=this.units.filter(unit=>unit.id!==u.id);continue}if(D(u,patient)>34){u.target={x:patient.x,y:patient.y};this.move(u,patient,dt,27);continue}u.target=null;const healed=Math.min(patient.maxHp-patient.hp,22*dt*this.nuclearShockFactor(u));patient.hp+=healed;if(healed>0&&this.tick%10===u.id%10){this.effects.push({type:'heal',x:patient.x,y:patient.y-10,time:.72,maxTime:.72,color:'#8dffb4',size:24});if(this.tick%24===u.id%24)this.events.push({type:'heal',x:patient.x,y:patient.y,team:u.team})}if(patient.hp>=patient.maxHp-.5)this.units=this.units.filter(unit=>unit.id!==u.id);continue}
      if(u.buildingId!==undefined){
        const building=this.buildings.find(item=>item.id===u.buildingId&&item.hp>0&&item.progress<1)
        if(!building){delete u.buildingId;this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id);continue}
        const builders=this.units.filter(unit=>unit.buildingId===building.id&&unit.hp>0&&unit.embarkedOn===null).sort((a,b)=>a.id-b.id),index=builders.findIndex(unit=>unit.id===u.id),point=this.constructionWorkPoint(building,Math.max(0,index),Math.max(1,builders.length))
        if(!point){delete u.buildingId;this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id);continue}
        const workRadius=building.type==='dock'?BUILDING.dock.radius+55:BUILDING[building.type].radius+30,wasOutsideWorkRadius=D(u,building)>workRadius
        const previousProgress=this.movementProgress.get(u.id),sameWorkPoint=Boolean(previousProgress&&D(previousProgress.goal,point)<=48)
        this.move(u,point,dt,4)
        if(wasOutsideWorkRadius&&D(u,building)>workRadius){
          const distance=D(u,point),routeProgress=this.movementProgress.get(u.id),sameRouteGoal=Boolean(routeProgress&&D(routeProgress.goal,point)<=48),madeDirectProgress=Boolean(sameWorkPoint&&previousProgress&&distance<previousProgress.bestDistance-5)
          const lastProgressTick=sameRouteGoal?routeProgress!.lastProgressTick:madeDirectProgress?this.tick:sameWorkPoint&&previousProgress?previousProgress.lastProgressTick:this.tick,bestDistance=sameRouteGoal?routeProgress!.bestDistance:madeDirectProgress?distance:sameWorkPoint&&previousProgress?previousProgress.bestDistance:distance
          if(this.tick-lastProgressTick>=180){
            const hasOtherActiveBuilder=this.units.some(other=>other.id!==u.id&&other.buildingId===building.id&&other.hp>0&&other.embarkedOn===null&&(D(other,building)<=workRadius||this.tick-(this.movementProgress.get(other.id)?.lastProgressTick??-Infinity)<180))
            // Only the AI can recover a cancelled emergency airfield by
            // selecting another site on its next decision. Preserve a human
            // player's scaffold when its worker route stalls; cancelling it
            // here would silently delete the player's construction order.
            const emergencyAirfieldRecovery=this.aiTeams.includes(u.team)&&building.type==='airfield'&&this.era[u.team]>=3&&!this.buildings.some(other=>other.team===u.team&&other.type==='airfield'&&other.hp>0&&other.progress>=1)
            if(emergencyAirfieldRecovery&&!hasOtherActiveBuilder){
              const assignedWorkers=this.units.filter(other=>other.buildingId===building.id&&other.hp>0&&other.embarkedOn===null).length
              const candidateWorkers=this.units.filter(other=>this.aiEligibleAirfieldBuilder(u.team,other)&&other.buildingId!==building.id).length
              const cancelled=this.cancelConstructionInternal(building.id,u.team,1,false)
              if(cancelled)this.aiBuildDiagnosticObserver?.({team:u.team,buildingType:building.type,stage:'existing-site',reason:'abandoned-after-route-stall',x:building.x,y:building.y,assignedWorkers,candidateWorkers})
            }
            else{delete u.buildingId;this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id)}
          }
          else this.movementProgress.set(u.id,{goal:{x:point.x,y:point.y},bestDistance,lastProgressTick})
        }else this.movementProgress.delete(u.id)
        continue
      }
      const stat=UNIT[u.type],range=this.attackRange(u),urgentNuclearTarget=u.type==='interceptor'&&this.units.some(target=>target.id===u.targetId&&target.type==='b2'&&target.nuclearBombLoaded&&target.nuclearCountdown!==undefined);u.attackTimer=Math.max(0,u.attackTimer-dt*(urgentNuclearTarget?1:this.nuclearShockFactor(u)))
      if(u.boardTargetId!==null){
        const ship=this.units.find(unit=>unit.id===u.boardTargetId&&unit.type==='transport'&&unit.team===u.team&&unit.embarkedOn===null)
        const cargo=ship?this.units.filter(unit=>unit.embarkedOn===ship.id).length:TRANSPORT_CAPACITY
        const pickupRegion=this.mapId==='isles'?landRegionAt(this.mapId,u.x,u.y):-1
        const targetRegion=ship?.target&&this.mapId==='isles'?this.nearestIslandRegion(ship.target):-1
        // Keep reservations while the hull is sailing toward their pickup
        // island, even when it is still far offshore. Release them only after
        // the ship abandons that route or clears the pickup island.
        const shipCoastDistance=ship?coastDistance(this.mapId,ship.x,ship.y):Infinity
        const shipPickupRegion=ship&&this.mapId==='isles'?this.nearestIslandRegion(ship):-1
        const shipNearPickupIsland=pickupRegion>=0&&shipPickupRegion===pickupRegion&&shipCoastDistance<=230
        const stationarySameIslandReservation=pickupRegion>=0&&shipPickupRegion===pickupRegion&&ship?.target===null
        const transportRouteLeavesPickup=pickupRegion>=0&&ship!==undefined&&ship.target!==null&&targetRegion!==pickupRegion
        const transportRouteToPickup=pickupRegion>=0&&ship!==undefined&&ship.target!==null&&targetRegion===pickupRegion
        // A route-less AI worker ferry with a shore reservation is waiting
        // for aiExpandIsland to rebuild that pickup leg on its next turn.
        // Cargo coordinates follow the ship offshore, so they cannot identify
        // which island owns the reservation.
        const aiWorkerFerryHandoff=Boolean(this.mapId==='isles'&&ship&&this.aiTeams.includes(u.team)&&u.type==='worker'&&pickupRegion>=0&&ship.target===null)
        const staleBoardingReservation=this.mapId==='isles'?(!aiWorkerFerryHandoff&&!stationarySameIslandReservation&&!transportRouteToPickup&&!shipNearPickupIsland&&shipCoastDistance>160)||(!aiWorkerFerryHandoff&&!transportRouteToPickup&&pickupRegion>=0&&shipPickupRegion!==pickupRegion&&shipCoastDistance<160)||(!aiWorkerFerryHandoff&&transportRouteLeavesPickup):ship!==undefined&&shipCoastDistance>160
        if(!ship||cargo>=TRANSPORT_CAPACITY||staleBoardingReservation){
          u.boardTargetId=null;u.target=null;u.targetId=null
          this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id)
          continue
        }
        // A generic coastline lookup can snap to a neighboring island when
        // the ship is offshore between land regions. Keep each reserved
        // passenger on the shoreline of its own island so it can actually
        // reach the hull instead of remaining assigned with no path.
        const shoreToward=transportRouteToPickup&&ship.target?ship.target:ship
        let shore=pickupRegion>=0?coastalPointForIsland(this.mapId,pickupRegion,shoreToward,'land',55):coastalPoint(this.mapId,shoreToward,'land',55)
        const boardingRetry=this.movementRetryAt.get(u.id),retryMatchesShore=Boolean(shore&&boardingRetry&&D(boardingRetry.goal,shore)<=48),retryExpired=retryMatchesShore&&this.tick>=boardingRetry!.tick
        if(pickupRegion>=0&&retryExpired&&shore){
          // A single clearance-55 point can be trapped behind a crowded base
          // even while another point on the same coast is reachable. After a
          // failed route, search the whole island at three legal shore
          // clearances and keep every candidate inside the ship's boarding
          // radius. Rotate the starting spoke so retries explore the coast.
          const island=MAPS[this.mapId].islands[pickupRegion],phase=(Math.floor(this.tick/10)+u.id)%16,alternatives:Point[]=[]
          for(let offset=1;offset<=16;offset++){
            const angle=((phase+offset)%16)*Math.PI/8,toward={x:island.x+Math.cos(angle)*island.rx*2,y:island.y+Math.sin(angle)*island.ry*2}
            for(const clearance of [55,28,10]){
              const candidate=coastalPointForIsland(this.mapId,pickupRegion,toward,'land',clearance)
              if(candidate&&D(candidate,shoreToward)<=230&&D(candidate,boardingRetry!.goal)>48&&!alternatives.some(point=>D(point,candidate)<8))alternatives.push(candidate)
            }
          }
          alternatives.sort((a,b)=>D(a,u)-D(b,u)||a.x-b.x||a.y-b.y)
          if(alternatives.length)shore=alternatives[0]
        }
        if(pickupRegion>=0&&(!shore||D(shore,shoreToward)>230)){
          // The nearest safe shore returned by the geometric helper can be
          // around a headland and farther than the transport's 230-unit
          // boarding radius. A passenger then reaches its target but can
          // never embark. Search deterministic spokes and progressively
          // closer land clearances, accepting the full actual boarding radius.
          const island=MAPS[this.mapId].islands[pickupRegion],boardingShores:Point[]=[]
          for(let spoke=0;spoke<16;spoke++){
            const angle=spoke*Math.PI/8,toward={x:island.x+Math.cos(angle)*island.rx*2,y:island.y+Math.sin(angle)*island.ry*2}
            for(const clearance of [55,28,10]){
              const candidate=coastalPointForIsland(this.mapId,pickupRegion,toward,'land',clearance)
              if(candidate&&D(candidate,shoreToward)<=230&&!boardingShores.some(point=>D(point,candidate)<8))boardingShores.push(candidate)
            }
          }
          boardingShores.sort((a,b)=>D(a,shoreToward)-D(b,shoreToward)||D(a,u)-D(b,u)||a.x-b.x||a.y-b.y)
          if(boardingShores.length)shore=boardingShores[0]
        }
        // If the island has no valid land approach inside boarding range,
        // never leave the passenger stopped at the first geometric shore.
        // The ferry planner can release and reassign this reservation.
        if(pickupRegion>=0&&shore&&D(shore,shoreToward)>230)shore=null
        // A global fallback may select a neighboring island and preserve a
        // boarding reservation whose worker can never reach this ship. Release
        // that assignment so the next AI turn can choose a valid pickup trip.
        if(!shore){
          // A route-less AI worker ferry is between planner ticks. Preserve
          // its reservation until aiExpandIsland assigns the hull a pickup
          // route; the passenger cannot choose a meaningful shore from the
          // ferry's current offshore position. Clear any old shore navigation
          // so the worker waits for that handoff instead of walking to a stale
          // point beyond the hull's boarding range.
          if(aiWorkerFerryHandoff){u.target=null;this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id);continue}
          u.boardTargetId=null;u.target=null;u.targetId=null;this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id);continue
        }
        // Keep the selected shore explicit even when `move()` can use a clear
        // direct segment and therefore has no A* route object. This also keeps
        // the passenger on the ship's destination-side shore while the hull
        // moves, instead of making the current ship position look like a new
        // pickup destination on the next tick.
        u.target={x:shore.x,y:shore.y};u.targetId=null
        if(this.move(u,shore,dt,18)&&D(u,ship)<=230){u.embarkedOn=ship.id;u.boardTargetId=null;u.x=ship.x;u.y=ship.y;u.target=null;u.harvestId=null;this.selected.delete(u.id)}
        continue
      }
      let node=this.nodes.find(n=>n.id===u.harvestId&&(n.amount>0||this.isNaturalRegrowthNode(n))&&!this.inFallout(n)&&(n.type!=='fuel'||this.era[u.team]>=2))
      // A worker can share a depleted ruin node with other workers. The worker
      // that removed the last material retargets itself below, but its partners
      // used to keep the now-deleted harvestId and stop. Keep the clear order
      // moving by assigning the nearest remaining ruin node in the same area.
      if(!node&&u.type==='worker'&&u.harvestId!==null){
        node=this.nodes.filter(candidate=>candidate.ruinId!==undefined&&candidate.amount>0&&!this.inFallout(candidate)&&D(u,candidate)<=360).sort((a,b)=>D(u,a)-D(u,b)||a.id-b.id)[0]
        u.harvestId=node?.id??null
      }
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
        if(node.ruinId!==undefined&&node.amount<=0){const ruinNodes=this.nodes.filter(candidate=>candidate.ruinId!==undefined&&candidate.amount>0&&!this.inFallout(candidate));const sameRuin=ruinNodes.filter(candidate=>candidate.ruinId===node.ruinId).sort((a,b)=>D(node,a)-D(node,b)||a.id-b.id);const nearby=sameRuin.length?sameRuin:ruinNodes.filter(candidate=>D(node,candidate)<=360).sort((a,b)=>D(node,a)-D(node,b)||a.id-b.id);u.harvestId=nearby[0]?.id??null}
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
      const playerB2NeedsExplicitStrike=u.type==='b2'&&!this.aiTeams.includes(u.team)
      if((u.attackMove||u.patrol||u.guardPoint)&&!u.mutated&&!playerB2NeedsExplicitStrike&&!u.targetId&&u.type!=='worker'&&u.type!=='transport'){
        const radius=Math.max(130,range+65)
        const guardRadius=Math.max(180,range+100)
        const patrolLine=u.patrol
        const enemy=this.units.filter(v=>v.embarkedOn===null&&!(v.type==='b2'&&v.nuclearStrikeOrder===true&&v.nuclearCountdown===undefined)&&(v.shelteredIn===undefined||UNIT[u.type].domain!=='air')&&this.canAttackUnit(u.type,v.type,u.mutated,v.mutated===true)&&this.isHostileUnit(u.team,v,u.mutated)&&(u.mutated||this.isVisible(u.team,v))&&D(v,u)<radius&&(!u.guardPoint||D(v,u.guardPoint)<guardRadius)&&(!patrolLine||segmentDistance(v,patrolLine.origin,patrolLine.destination)<=180)).sort((a,b)=>this.targetScore(u,a)-this.targetScore(u,b)||a.id-b.id)[0]
          ??(patrolLine?this.buildings.filter(b=>!this.isAlly(b.team,u.team)&&this.isVisible(u.team,b)&&D(b,u)<radius&&segmentDistance(b,patrolLine.origin,patrolLine.destination)<=180&&D(b,u)<=range+BUILDING[b.type].radius*.5&&(!this.aiTeams.includes(u.team)||this.aiShouldAssault(u.team)||b.type!=='hq')).sort((a,b)=>this.targetScore(u,a)-this.targetScore(u,b)||a.id-b.id)[0]:undefined)
        if(enemy)u.targetId=enemy.id
      }
      const ownAirfield=UNIT[u.type].domain==='air'?this.buildings.filter(building=>building.team===u.team&&building.type==='airfield'&&building.hp>0&&building.progress>=1).sort((a,b)=>D(u,a)-D(u,b))[0]:undefined
      const airfieldServicePoint=ownAirfield?{x:ownAirfield.x+(ownAirfield.x<WORLD.width/2?1:-1)*(BUILDING.airfield.radius+32),y:ownAirfield.y}:undefined
      const sortieDuration=AIR_SORTIE_SECONDS[u.type]
      // Promote an AI B-2's already assigned enemy-building target before
      // generic sortie-reserve handling. Otherwise the return branch can
      // take ownership on the same tick that the later combat section would
      // have converted the target into a nuclear strike order.
      if(u.type==='b2'&&u.nuclearBombLoaded&&this.aiTeams.includes(u.team)&&!u.demolishTarget&&u.nuclearStrikeOrder!==true&&!u.airReturning&&u.airServiceRemaining===undefined){
        const assigned=this.buildings.find(building=>building.id===u.targetId&&building.hp>0&&!this.isAlly(building.team,u.team))
        if(assigned){
          const aim={x:assigned.x,y:assigned.y},mission=b2InitialMissionRoute(u,aim)
          u.nuclearStrikeOrder=true;u.nuclearAim=aim;u.nuclearPassStage=mission.stage;u.nuclearPassHeading=mission.pass.angle;u.target=mission.target;u.targetId=null;u.nuclearTargetTeam=assigned.team;delete u.nuclearDefenseGroupCommitted
          this.events.push({type:'nuclear-detected',team:assigned.team,x:aim.x,y:aim.y,message:'偵測到敵方 B-2 核打擊航線；投彈倒數尚未開始，立即派截擊機或防空部隊攔截！'})
        }
      }
      const holdWithoutAirfield=(centreOverride?:Point)=>{
        u.targetId=null;u.target=null;u.airHoldPoint??={x:u.x,y:u.y}
        const hold=centreOverride??u.airHoldPoint,orbitRadius=this.airOrbitRadius(u,126),turnRadius=UNIT_TURN_RADIUS[u.type]??230,orbitRate=Math.min(.52,this.movementSpeed(u)*.68/orbitRadius,(UNIT[u.type].speed*MAP_SCALE*this.faction(u.team).mobility)/turnRadius*.7),direction=u.id%2===0?1:-1,angle=this.nuclearEgressOrbitAngle(u,hold,orbitRadius,direction,(this.time*orbitRate+u.id*.37)*direction)
        this.move(u,{x:reflectWithinBounds(hold.x+Math.cos(angle)*orbitRadius,30,WORLD.width-30),y:reflectWithinBounds(hold.y+Math.sin(angle)*orbitRadius,30,WORLD.height-30)},dt,0,1,true)
      }
      // v1.797（A-6）：倒數期間的撤離軌道圓心必須防爆偏移。舊軌道以整
      // 補點（或待命中心）為圓心、半徑 230；落點離圓心不到 490 時軌
      // 道切進致死半徑 260——實測無機場、倒數開始時距落點 337（標準
      // 攻擊幾何），B-2 繞倒數開始位置一圈、引爆時回到近側，距爆心
      // 255 而被自己的核爆炸死；有機場、落點在整補點 300 外時飛行
      // 路徑距爆心最近僅 11（B-2 id 奇偶翻轉的掃描），引爆時存活全
      // 靠相位運氣。圓心沿「落點→圓心」方向外移，使圓心距落點 ≥ 軌
      // 道半徑＋致死半徑＋200（=690），為固定翼轉彎掃掠保留緩衝；
      // 整圈理想軌道距爆心至少 460；B-2 飛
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
        return b2NuclearEgressCentre(centre,aim,this.airOrbitRadius(u,126))
      }
      const flyNuclearEgress=()=>{
        const releaseHeading=u.nuclearPassHeading,aim=u.nuclearAim
        if(releaseHeading!==undefined&&aim){
          const runout=b2NuclearEgressRunout(aim,releaseHeading),along=(u.x-aim.x)*runout.dx+(u.y-aim.y)*runout.dy
          // Keep flying beyond the release line before turning toward the
          // airfield. A close pass can otherwise begin a 180-degree recovery
          // turn inside the lethal radius and destroy its own loaded bomber.
          if(along<runout.runout){u.target=runout.waypoint;this.move(u,runout.waypoint,dt,0,1,true);return}
        }
        // The locked release direction is only needed until the bomber has
        // cleared the lethal radius. Drop it before switching to the airfield
        // route so released missions do not retain stale pass state.
        delete u.nuclearPassHeading
        if(!airfieldServicePoint){u.airHoldPoint??={x:u.x,y:u.y};holdWithoutAirfield(egressCentre(u.airHoldPoint));return}
        // v1.795（A-4）：撤離盤旋舊值寫死半徑 126、時鐘相位，B-2
        // 轉彎半徑 200 追不上，10 秒倒數期間距整補點擺動 51–393；
        // 改走與待命盤旋同一組半徑下限與相對相位。
        const orbitRadius=this.airOrbitRadius(u,126),turnRadius=UNIT_TURN_RADIUS[u.type]??230,centre=egressCentre(airfieldServicePoint)
        if(D(u,centre)>orbitRadius*1.25){this.move(u,centre,dt,orbitRadius*.72);return}
        const orbitRate=Math.min(.52,this.movementSpeed(u)*.68/orbitRadius,(UNIT[u.type].speed*MAP_SCALE*this.faction(u.team).mobility)/turnRadius*.7),direction=u.id%2===0?1:-1,angle=this.nuclearEgressOrbitAngle(u,centre,orbitRadius,direction,(this.time*orbitRate+u.id*.37)*direction)
        this.move(u,{x:reflectWithinBounds(centre.x+Math.cos(angle)*orbitRadius,30,WORLD.width-30),y:reflectWithinBounds(centre.y+Math.sin(angle)*orbitRadius,30,WORLD.height-30)},dt,0,1,true)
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
        const assignedNuclearThreat=u.type==='interceptor'&&u.nuclearDefenseTargetId!==undefined&&this.units.some(target=>{
          if(target.id!==u.nuclearDefenseTargetId||target.type!=='b2'||target.hp<=0||!target.nuclearBombLoaded||target.nuclearStrikeOrder!==true&&target.nuclearCountdown===undefined)return false
          const targetTeam=this.nuclearWarningTeam(target)
          return targetTeam!==undefined&&this.isAlly(u.team,targetTeam)
        })
        // Nuclear defense can assign a returning interceptor to a newly active
        // B-2. Cancel its service route before the return branch below, or it
        // keeps a valid targetId while continuing to fly home and cannot fire.
        if(assignedNuclearThreat&&(u.airReturning||u.airServiceRemaining!==undefined)){
          delete u.airReturning;delete u.airServiceRemaining;delete u.airReturnTarget;delete u.airReturnTargetId;u.target=null
        }
        if(u.airServiceRemaining!==undefined){
          if(!ownAirfield){delete u.airServiceRemaining;u.airReturning=true}
          else if(D(u,ownAirfield)<=BUILDING.airfield.radius+45){
            u.target=null;u.airServiceRemaining=Math.max(0,u.airServiceRemaining-dt)
            if(u.airServiceRemaining===0){
              u.airFlightRemaining=sortieDuration;delete u.airServiceRemaining;delete u.airReturning;delete u.airHoldPoint
              // A nuclear-defense interceptor may return to rearm while its
              // assigned post remains active. The sortie's old combat target
              // is no longer its standing order; resume the defense post so
              // replacements and serviced defenders do not drift away after
              // completing airfield service.
              const resumeInterceptorPost=u.type==='interceptor'?u.guardPoint:undefined
              u.target=resumeInterceptorPost?{...resumeInterceptorPost}:u.airReturnTarget??null
              u.targetId=resumeInterceptorPost?null:u.airReturnTargetId??null
              if(resumeInterceptorPost){u.behavior='defense';u.attackMove=false;delete u.patrol}
              delete u.airReturnTarget;delete u.airReturnTargetId
              this.events.push({type:'warning',team:u.team,message:`${UNIT_NAMES[u.type]}已完成機場整補，再次出擊。`})
            }
            continue
          }else if(airfieldServicePoint){u.targetId=null;const approach=this.airServiceApproachPoint(u,ownAirfield,airfieldServicePoint);u.target=approach;this.move(u,approach,dt,8);continue}
        }
        if(u.airReturning){
          if(ownAirfield&&airfieldServicePoint){
            delete u.airHoldPoint
            u.targetId=null
            if(D(u,ownAirfield)<=BUILDING.airfield.radius+45){
              if(u.type==='b2'&&!u.nuclearBombLoaded&&u.nuclearReloadRemaining===undefined&&this.nuclearWarheads[u.team]>0){
                // B-2 refuel and nuclear rearm happen during the same airfield
                // service window. Two serial 12-second waits kept a bomber
                // with a ready warhead idle for 24 seconds after arriving.
                this.nuclearWarheads[u.team]--;u.airFlightRemaining=sortieDuration;delete u.airReturning;u.nuclearReloadTotal=12;u.nuclearReloadRemaining=12;u.target=null
                this.events.push({type:'warning',team:u.team,message:'B-2 已開始機場整補與核彈裝載，約需 12 秒。'})
              }else{u.airServiceRemaining=AIRFIELD_SERVICE_SECONDS;u.target=null}
              continue
            }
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
        let sortieReturnThreshold=returnReserve
        if(u.type==='b2'&&u.nuclearStrikeOrder===true&&u.nuclearCountdown===undefined&&u.target){
          const speed=Math.max(1,this.movementSpeed(u)),aim=u.nuclearAim??u.target
          // Re-evaluate only the route still ahead. Once a pass waypoint is
          // installed, measuring all the way to that far-side waypoint and
          // then adding another turn reserve double-counts the flyover; B-2s
          // near the sortie threshold can be recalled before crossing aim.
          sortieReturnThreshold=b2MissionReleaseFuelThreshold(u,aim,u.target,u.nuclearPassStage,speed)
        }
        // A committed interceptor must finish the live nuclear-defense sortie
        // even when its normal fuel reserve would send it home first. It may
        // return immediately once the assigned B-2 is destroyed, disarmed, or
        // no longer threatens an allied team.
        if(u.airFlightRemaining<=sortieReturnThreshold&&u.nuclearCountdown===undefined&&!assignedNuclearThreat){
          const nuclearMission=u.type==='b2'&&u.nuclearStrikeOrder===true
          if(nuclearMission){if(u.nuclearTargetTeam!==undefined)this.events.push({type:'nuclear-detected',team:u.nuclearTargetTeam,message:'B-2 因剩餘續航不足取消核打擊航線，尚未投下核彈。'});delete u.nuclearStrikeOrder;delete u.nuclearPassStage;delete u.nuclearPassHeading;delete u.nuclearAim;delete u.nuclearTargetTeam;delete u.nuclearDefenseGroupCommitted;u.airReturnTarget=null;u.airReturnTargetId=null}
          if(u.type==='carrier-plane'&&carrier){
            u.carrierState='returning';u.target={x:carrier.x,y:carrier.y};u.targetId=null;delete u.airHoldPoint
            this.events.push({type:'warning',team:u.team,message:'艦載機續航將盡，正在返艦整補。'})
            this.move(u,carrier,dt,14)
            continue
          }
          u.airReturning=true;u.airReturnTarget=nuclearMission?null:u.target?{...u.target}:null;u.airReturnTargetId=nuclearMission?null:u.targetId;u.targetId=null
          this.events.push({type:'warning',team:u.team,message:nuclearMission?'B-2 續航不足以完成飛越，核打擊任務已取消並返航整補。':ownAirfield?`${UNIT_NAMES[u.type]}續航將盡，正在返航整補。`:`${UNIT_NAMES[u.type]}需要返航，但目前沒有可用機場。`})
          if(ownAirfield&&airfieldServicePoint){if(D(u,ownAirfield)<=BUILDING.airfield.radius+45){u.airServiceRemaining=AIRFIELD_SERVICE_SECONDS;u.target=null}else{const approach=this.airServiceApproachPoint(u,ownAirfield,airfieldServicePoint);u.target=approach;this.move(u,approach,dt,8)}}else holdWithoutAirfield()
          continue
        }
      }
      if(u.type==='b2'&&!u.nuclearBombLoaded&&u.nuclearReloadRemaining!==undefined){
        if(!ownAirfield){this.nuclearWarheads[u.team]=Math.min(9,this.nuclearWarheads[u.team]+1);delete u.nuclearReloadRemaining;delete u.nuclearReloadTotal;this.events.push({type:'warning',team:u.team,message:'機場已失去，B-2 補彈中斷，預留核彈已返還庫存。'})}
        else if(D(u,ownAirfield)<=BUILDING.airfield.radius+45){u.nuclearReloadRemaining=Math.max(0,u.nuclearReloadRemaining-dt);u.target=null;if(u.nuclearReloadRemaining===0){u.nuclearBombLoaded=true;delete u.nuclearReloadRemaining;delete u.nuclearReloadTotal;u.target=u.airReturnTarget??null;u.targetId=u.airReturnTargetId??null;delete u.airReturnTarget;delete u.airReturnTargetId;this.events.push({type:'warning',team:u.team,message:'B-2 已在機場完成核彈裝載。'})}}
        else if(airfieldServicePoint){const approach=this.airServiceApproachPoint(u,ownAirfield,airfieldServicePoint);u.target=approach}
      }
      if(u.type==='b2'&&!u.nuclearBombLoaded&&u.nuclearReloadRemaining===undefined&&ownAirfield&&this.nuclearWarheads[u.team]>0&&D(u,ownAirfield)<=BUILDING.airfield.radius+45){this.nuclearWarheads[u.team]--;u.nuclearReloadTotal=12;u.nuclearReloadRemaining=12;u.target=null;this.events.push({type:'warning',team:u.team,message:'B-2 已開始補彈，約需 12 秒。'})}
      let target=this.units.find(v=>v.id===u.targetId&&v.embarkedOn===null&&(v.shelteredIn===undefined||UNIT[u.type].domain!=='air')&&this.canAttackUnit(u.type,v.type,u.mutated,v.mutated===true)&&this.isHostileUnit(u.team,v,u.mutated))??this.buildings.find(v=>v.id===u.targetId&&(u.mutated||!this.isAlly(v.team,u.team)||u.demolishTarget))
      if(target&&this.mapId==='isles'&&UNIT[u.type].domain==='land'){
        const unitRegion=landRegionAt(this.mapId,u.x,u.y),targetRegion=landRegionAt(this.mapId,target.x,target.y)
        if(unitRegion>=0&&targetRegion>=0&&unitRegion!==targetRegion){u.targetId=null;target=undefined}
      }
      if(u.type==='b2'&&!this.aiTeams.includes(u.team)&&u.nuclearStrikeOrder!==true&&!u.demolishTarget&&target){u.targetId=null;u.target??={x:target.x,y:target.y};target=undefined}
      if(u.type==='b2'&&!u.nuclearBombLoaded&&!u.demolishTarget){target=undefined;u.targetId=null;if(ownAirfield&&airfieldServicePoint&&D(u,ownAirfield)>BUILDING.airfield.radius+45)u.target=this.airServiceApproachPoint(u,ownAirfield,airfieldServicePoint)}
      // Human B-2s only launch a nuclear mission through the explicit ground
      // strike order. A right-click target or standing attack behavior must
      // never discover a target and start a nuclear countdown on its own.
      if(u.type==='b2'&&u.nuclearBombLoaded&&!this.aiTeams.includes(u.team)&&!u.demolishTarget){target=undefined;u.targetId=null}
      if(u.type==='b2'&&u.nuclearBombLoaded&&u.nuclearStrikeOrder===true&&u.target&&u.nuclearCountdown===undefined){
        // Every explicit nuclear order must fly a real pass over the commanded
        // blast point. A direct route can stop at its destination without
        // crossing the release plane, so lock the aim and create an ingress
        // point before any distance-based arrival logic can consume the order.
        const aim={...(u.nuclearAim??u.target)}
        if(u.nuclearPassStage==='pass'){
          // The release waypoint is clamped to the playable world rectangle.
          // Near an edge that can rotate its aim-to-waypoint vector away from
          // the pass selected by the mission, so use the serialized corridor
          // heading for progress and miss recovery. Legacy v13 passes have no
          // heading; their saved waypoint remains the compatible fallback.
          const passAngle=u.nuclearPassHeading??Math.atan2(u.target.y-aim.y,u.target.x-aim.x)
          // A pass waypoint can be reached in projection while a fixed-wing
          // turn keeps the aircraft outside the narrow release lane. Do not
          // chase that waypoint back around indefinitely: once the aircraft
          // has flown past it without crossing the aim, compute a fresh
          // turn-in from its current heading and make another real pass.
          if(b2MissionMissedRelease(u,aim,passAngle,u.target)){
            const route=b2IngressRoute(aim,b2ApproachHeading(u,aim))
            const needsForwardRunway=b2NeedsForwardRunway(u,aim)
            u.nuclearPassStage=needsForwardRunway?'runway':'turn';u.nuclearPassHeading=route.pass.angle;u.target=needsForwardRunway?b2MissionRunwayPoint(u):b2MissionTurnPoint(u,aim,route.pass,b2MissionTurnRadius(aim))
            this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id)
          }
        }
        const turnRadius=b2MissionTurnRadius(aim),physicalTurnRadius=UNIT_TURN_RADIUS.b2??200,lockedHeading=u.nuclearPassHeading??u.heading??b2ApproachHeading(u,aim),lockedPass={dx:Math.cos(lockedHeading),dy:Math.sin(lockedHeading)}
        if(u.nuclearPassStage==='runway'){
          const runwayTarget=u.target
          if(runwayTarget&&!b2MissionRunwayCaptured(u,runwayTarget)){this.move(u,runwayTarget,dt,0,1,true,physicalTurnRadius);continue}
          // Only missions explicitly placed in the runway stage should get a
          // second turn-in arc. A normal turn point can lie far behind the aim
          // on the selected corridor too; inferring runway intent from its
          // world coordinates repeatedly replaced that nearby point every tick.
          u.nuclearPassStage='turn';u.target=b2MissionTurnPoint(u,aim,lockedPass,turnRadius)
          this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id)
          continue
        }
        if(u.nuclearPassStage==='turn'){
          const turnTarget=u.target,turnTargetDistance=turnTarget?D(u,turnTarget):Infinity
          const headingDelta=Math.abs(b2MissionHeadingDelta(u.heading??lockedHeading,lockedHeading))
          const turnCaptureRadius=Math.max(turnRadius,physicalTurnRadius)*1.5
          // Near the end of a sortie, a turn-in point inside the aircraft's
          // physical arc can become an unreachable orbit: the bomber keeps
          // circling the short point while its remaining flight drains. Clear
          // forward before rebuilding the turn only in this low-fuel, close-
          // waypoint case; ordinary intercept geometry keeps the stricter
          // heading capture below.
          const lowFuelShortTurnRecovery=turnTarget&&turnTargetDistance<=turnCaptureRadius&&(u.airFlightRemaining??AIR_SORTIE_SECONDS.b2??0)<=60
          if(lowFuelShortTurnRecovery){const route=b2LowFuelRecoveryRoute(u,aim);u.nuclearPassStage='ingress';u.nuclearPassHeading=route.pass.angle;u.target=route.entry;this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id);continue}
          // The waypoint marks the intended turn, but a fixed-wing aircraft
          // cannot brake onto it. Requiring both waypoint proximity and a
          // tight heading window can make the bomber orbit the point forever.
          // Finish the turn by heading alignment; then ingress owns a fresh
          // point on the locked pass corridor from the aircraft's real pose.
          if(turnTarget&&!b2MissionTurnAligned(u.heading??lockedHeading,lockedHeading)){this.move(u,turnTarget,dt,0,1,true,turnRadius);continue}
          // Keep the selected release corridor after the turn. Rebuilding the
          // pass direction from the aircraft's current position to the aim
          // makes the route depend on the turn waypoint's lateral offset and
          // can send a correctly turned bomber onto a different, unsafe line.
          // Freeze the next leg as an ingress point; ingress then owns the
          // fixed entry-to-aim corridor used by the strict flyover check.
          // The turn-in waypoint was built for a selected release corridor;
          // after reaching it, the aircraft heading is the corridor to keep.
          // Re-aiming from the offset position can rotate the pass line and
          // send a correctly turned bomber toward a different ingress.
          // The turn arc can displace the bomber laterally from the originally
          // selected line. Re-aim the ingress from the aircraft's actual
          // position after that arc so the next release corridor passes
          // through its current flight path instead of inheriting a stale
          // heading and repeatedly missing the blast point.
          const {pass,entry}=b2IngressRoute(aim,u.nuclearPassHeading??u.heading??b2ApproachHeading(u,aim))
          u.nuclearPassHeading=pass.angle
          u.nuclearPassStage='ingress';u.target=entry
          this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id)
        }
        if(u.nuclearPassStage==='ingress'){
          const entry=u.target??b2IngressRoute(aim,b2ApproachHeading(u,aim)).entry,turnRadius=b2MissionTurnRadius(aim),{passDx,passDy,headingDelta}=b2MissionIngressMetrics(u,aim,entry)
          // Fixed-wing steering can carry a bomber past its ingress point
          // while it is still turning and outside the release corridor. Once
          // the aircraft has crossed that point, chasing it backwards creates
          // an endless orbit. Rebuild the pass from the bomber's actual
          // position so the next ingress line leads through the commanded aim.
          const passedEntryOffCorridor=b2MissionPassedIngress(u,aim,entry)
          if(passedEntryOffCorridor){
            const route=b2IngressRoute(aim,b2ApproachHeading(u,aim)),needsForwardRunway=b2NeedsForwardRunway(u,aim)
            const lowFuelRecovery=(u.airFlightRemaining??AIR_SORTIE_SECONDS.b2??0)<=60,recoveryRoute=lowFuelRecovery?b2LowFuelRecoveryRoute(u,aim):route
            u.nuclearPassStage=lowFuelRecovery?'ingress':needsForwardRunway?'runway':'turn';u.nuclearPassHeading=recoveryRoute.pass.angle;u.target=lowFuelRecovery?recoveryRoute.entry:needsForwardRunway?b2MissionRunwayPoint(u):b2MissionTurnPoint(u,aim,route.pass,b2MissionTurnRadius(aim))
            this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id)
            continue
          }
          // Do not enter the release controller while the bomber is close to
          // ingress but still pointed sharply away from the locked pass. A
          // short, radius-matched turn-in puts it on the release heading
          // before it can cross the entry plane with a large lateral error.
          const alignmentCaptureRadius=Math.max(turnRadius,physicalTurnRadius)*1.5
          const lowFuelRecovery=(u.airFlightRemaining??AIR_SORTIE_SECONDS.b2??0)<=60
          if(D(u,entry)<=alignmentCaptureRadius&&headingDelta>1.2&&!lowFuelRecovery){
            const needsForwardRunway=b2NeedsForwardRunway(u,aim)
            u.nuclearPassStage=needsForwardRunway?'runway':'turn';u.target=needsForwardRunway?b2MissionRunwayPoint(u):b2MissionTurnPoint(u,aim,{dx:passDx,dy:passDy},turnRadius)
            this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id)
            continue
          }
          // Capture the release leg from the aircraft's turn-radius envelope.
          // Fixed-wing steering may reach the ingress waypoint with a lateral
          // offset and a large heading error while it is still turning. Do not
          // orbit the waypoint waiting for a narrow line and heading window:
          // hand control to the pass stage inside the broad turn envelope. The
          // swept segment remains the only release trigger, and a missed pass
          // rebuilds ingress after it clears the far waypoint.
          if(b2MissionCanCapturePass(u,aim,entry,turnRadius)){
            u.nuclearPassStage='pass';u.target=b2ReleaseWaypoint(aim,{dx:passDx,dy:passDy})
          }else{this.move(u,entry,dt,0,1,true,turnRadius);u.target={...entry};u.targetId=null;continue}
        }
        const beforeMove={x:u.x,y:u.y},passTarget=u.target
        // A strategic release pass needs enough speed to cross the complete
        // commanded corridor before the aircraft reaches its sortie return
        // budget. Keep ingress and loiter at normal cruise speed; the brief
        // release leg is flown at high speed, which also leaves interceptors
        // the existing full warning window to respond after weapon release.
        this.move(u,passTarget,dt,0,1,true,b2MissionTurnRadius(aim))
        u.target={...passTarget};u.targetId=null
        if(segmentCrossesPoint(beforeMove,u,aim,NUCLEAR_RELEASE_CORRIDOR_RADIUS)){
          const targetTeam=this.buildings.filter(building=>building.type==='hq'&&building.hp>0&&!this.isAlly(building.team,u.team)).sort((a,b)=>D(a,aim)-D(b,aim)||a.team-b.team)[0]?.team
          u.nuclearCountdown=NUCLEAR_COUNTDOWN_SECONDS;u.nuclearAim=aim;delete u.nuclearStrikeOrder;delete u.nuclearPassStage;u.target=airfieldServicePoint??null;u.attackMove=false;this.events.push({type:'nuclear-global-alert',countdownSeconds:NUCLEAR_COUNTDOWN_SECONDS,message:'全圖核警報：偵測到 B-2 核打擊倒數，落點情報未公開。'});if(targetTeam!==undefined){u.nuclearTargetTeam=targetTeam;this.events.push({type:'nuclear-warning',team:targetTeam,x:aim.x,y:aim.y,message:`核彈來襲：${NUCLEAR_COUNTDOWN_SECONDS} 秒後爆炸，立即派截擊機或防空砲車攻擊 B-2！`})}
        }
        continue
      }
        if(u.type==='b2'&&u.nuclearBombLoaded&&u.nuclearCountdown!==undefined){if(!this.isCeasefireActive()){u.nuclearCountdown=Math.max(0,u.nuclearCountdown-dt);if(u.nuclearCountdown===0){const aim=u.nuclearAim??u,revealedTeam=u.nuclearTargetTeam;u.nuclearBombLoaded=false;u.airReturning=true;u.airReturnTarget=null;u.airReturnTargetId=null;delete u.airHoldPoint;u.target=airfieldServicePoint??null;u.nuclearCountdown=undefined;delete u.nuclearTargetTeam;delete u.nuclearAim;delete u.nuclearPassStage;delete u.nuclearPassHeading;delete u.nuclearDefenseGroupCommitted;delete u.demolishTarget;this.explodeNuclear(aim.x,aim.y,u.team,revealedTeam===undefined?[]:[revealedTeam])}}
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
        if(u.nuclearCountdown!==undefined&&u.nuclearCountdown<=8&&!this.isCeasefireActive()&&ownAirfield&&airfieldServicePoint){
          const approach=this.safeNuclearServiceApproach(u,ownAirfield,airfieldServicePoint)
          if(approach){u.target=approach;this.move(u,approach,dt,8)}else flyNuclearEgress()
        }else if(u.nuclearCountdown!==undefined)flyNuclearEgress()
        u.targetId=null;target=undefined;continue}
      if(u.patrol&&target&&(!this.isVisible(u.team,target)||segmentDistance(target,u.patrol.origin,u.patrol.destination)>180)){u.targetId=null;target=undefined}
      const nuclearIntercept=u.type==='interceptor'&&target?.type==='b2'&&target.nuclearBombLoaded&&(target.nuclearStrikeOrder===true||target.nuclearCountdown!==undefined)
      // A pre-release route alert commits defenses and lets them pursue and
      // fire before the bomber reaches the release line.
      const committedNuclearIntercept=(u.type==='interceptor'||u.type==='aa-vehicle')&&target?.type==='b2'&&target.nuclearBombLoaded&&(target.nuclearStrikeOrder===true||target.nuclearCountdown!==undefined)
      if(u.guardPoint&&target&&!committedNuclearIntercept&&(!this.isVisible(u.team,target)||D(target,u.guardPoint)>Math.max(180,range+100))){u.targetId=null;target=undefined}
      if(u.guardPoint&&target&&!committedNuclearIntercept&&D(target,u.guardPoint)>this.defenseEnvelope(u)+('progress'in target?BUILDING[target.type].radius*.5:0)){
        // 守軍盯著包絡外的目標時，若已有包絡內的敵人就改打後者；沒有包絡內
        // 目標時繼續等原目標走近，不清空目標，避免反覆取得又丟棄。
        const post=u.guardPoint
        const inRange=this.units.filter(v=>v.embarkedOn===null&&(v.shelteredIn===undefined||UNIT[u.type].domain!=='air')&&this.canAttackUnit(u.type,v.type,u.mutated,v.mutated===true)&&this.isHostileUnit(u.team,v,u.mutated)&&(u.mutated||this.isVisible(u.team,v))&&D(v,post)<=this.defenseEnvelope(u)).sort((a,b)=>this.targetScore(u,a)-this.targetScore(u,b)||a.id-b.id)[0]
        if(inRange){u.targetId=inRange.id;target=inRange}
      }
      if(target&&u.patrol&&D(u,target)>Math.max(130,range+65)){u.targetId=null;target=undefined}
      if(target){const gap=range+('progress'in target?BUILDING[target.type].radius*.5:0),fixedWing=u.type==='aircraft'||u.type==='interceptor'||u.type==='bomber'||u.type==='carrier-plane'||u.type==='b2',interceptorOrbit=nuclearIntercept&&u.type==='interceptor'&&target.type==='b2'?this.interceptorNuclearOrbit(u,target,target,range,ownAirfield??this.buildings.find(building=>building.team===u.team&&building.type==='hq')):undefined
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
          if(D(u,post)>orbitRadius+36)this.move(u,post,dt,orbitRadius)
          else this.move(u,orbitPoint,dt,0,1,true)
          attackPositionReached=D(u,target)<=gap
        }else if(fixedWing&&D(u,target)<=(interceptorOrbit?.entryRadius??gap+this.airOrbitRadius(u,Math.max(78,Math.min(150,range*.62),this.collisionRadius(u)+('progress'in target?BUILDING[target.type].radius:this.collisionRadius(target))+36))+32)){
          // v1.771（A-7）：有彈 B-2 拆除完工核電廠時，核電廠依 v1.770 共用規則
          // 引爆；舊盤旋半徑（轉彎半徑×1.15＝230）落在致死半徑 260 內，B-2
          // 會被自己的拆除爆破炸死、已裝載核彈隨之連鎖引爆——一道拆除令
          // 造成兩次核爆、核彈耗損，違反「保留已裝載核彈」（實測：爆心
          // 201–217 處炸死、焦土 2 處）。盤旋半徑拉到致死半徑＋70（330），
          // 追蹤移動盤旋點時切角內縮約 29 仍在致死圈外；仍在射程內
          // （B-2 射程 320＋核電廠半徑一半＝344），照常投彈拆除。
          const orbitDirection=u.id%2===0?1:-1,preferredRadius=Math.max(78,Math.min(150,range*.68)),targetClearance='queue'in target?this.unitObstacleClearance(u,target,u,u.heading)+24:this.collisionRadius(u)+this.collisionRadius(target)+36,demolishBlastClearance=u.type==='b2'&&u.demolishTarget===true&&u.nuclearBombLoaded===true&&'queue'in target&&target.type==='nuclear-plant'&&target.progress>=1?NUCLEAR_LETHAL_RADIUS+70:0,turnRadius=UNIT_TURN_RADIUS[u.type]??230,unitAttackRadius=!('queue'in target),desiredAttackRadius=Math.min(Math.max(preferredRadius,targetClearance),gap*.72)
          // Unit attacks use a tighter, explicit bank radius so the entire
          // circuit retains room inside weapon range. Building attacks keep
          // their physical turn-radius clearance; B-2 nuclear-plant demolition
          // keeps its separate lethal-radius safety orbit.
          const orbitRadius=interceptorOrbit?.orbitRadius??(demolishBlastClearance?this.airOrbitRadius(u,Math.max(preferredRadius,targetClearance,demolishBlastClearance)):unitAttackRadius?Math.min(Math.max(desiredAttackRadius,turnRadius*.72),Math.max(60,gap*.72)):Math.max(turnRadius,desiredAttackRadius)),attackTurnRadius=unitAttackRadius?orbitRadius:turnRadius,orbitRate=this.movementSpeed(u,nuclearIntercept?NUCLEAR_INTERCEPT_SPEED_MULTIPLIER:1)/Math.max(1,orbitRadius)
          const orbitHome=ownAirfield??this.buildings.find(building=>building.team===u.team&&building.type==='hq'),homeDx=orbitHome?orbitHome.x-target.x:0,homeDy=orbitHome?orbitHome.y-target.y:0,homeLength=Math.hypot(homeDx,homeDy)||1,attackOffset=unitAttackRadius?Math.min(72,gap*.4,Math.max(0,range-orbitRadius-4)):0,attackOrbitCentre=interceptorOrbit?.centre??(unitAttackRadius?{x:target.x+homeDx/homeLength*attackOffset,y:target.y+homeDy/homeLength*attackOffset}:target),orbitAngle=this.airOrbitAngle(u,attackOrbitCentre,orbitDirection,(this.time*orbitRate+u.id*.41)*orbitDirection),orbitPoint={x:reflectWithinBounds(attackOrbitCentre.x+Math.cos(orbitAngle)*orbitRadius,24,WORLD.width-24),y:reflectWithinBounds(attackOrbitCentre.y+Math.sin(orbitAngle)*orbitRadius,24,WORLD.height-24)}
          // Track the moving orbit point with a one-unit tolerance. A larger
          // arrival deadband let the waypoint advance around the aircraft in
          // sub-gap increments, so a bomber could keep firing while appearing
          // to hover in place.
          this.move(u,orbitPoint,dt,0,nuclearIntercept?NUCLEAR_INTERCEPT_SPEED_MULTIPLIER:1,true,attackTurnRadius)
          // A fixed-wing aircraft fires on its cooldown while it is inside
          // weapon range and flying the attack orbit. Gating its shots on
          // landing within one unit of the moving orbit point delayed its
          // first bomb by ~7s for a bomber with a target already in range
          // (and failed the HEAD baseline bomb test); v1.795（A-4）量測
          // 偵察機對單位目標同病——攻擊盤旋 45 秒只發射 13 次、約理論
          // 冷卻次數的 45%；盤旋本身讓飛機持續飛行，所以不會變成
          // 停在原地射擊。2026-12-30 exact-SHA #27／#28 再確認：偵察機
          // 轉彎半徑下限把交戰環推到 207（武器射程 180），偏心圓更使
          // 首 10 秒只有約 68 tick 在射程內。一般攻擊環改用物理最小轉
          // 彎半徑（不套用待命軌道的 1.15 穩定係數），前置角後的實際軌
          // 道仍落在武器射程內；B-2 拆除核電廠仍保留致死半徑外的
          // 專用安全環。所有機型仍用 continuousFlight 持續前進。
          attackPositionReached=D(u,target)<=gap
        }else attackPositionReached=this.move(u,target,dt,gap,nuclearIntercept?NUCLEAR_INTERCEPT_SPEED_MULTIPLIER:1,fixedWing)
        if(attackPositionReached){
          // Shooting down a loaded B-2 inside an allied building's lethal
          // radius turns a successful interception into a blast on the
          // protected asset. Keep the interceptor committed and in pursuit,
          // but hold fire until the bomber has cleared every allied structure.
          // The bomb still detonates at the actual crash site if the bomber is
          // destroyed after leaving that danger area.
          // Share the exact forecast predicate with the live firing gate so
          // grouped interception cannot rely on a safer estimate than the
          // shot that is actually released.
          const unsafeNuclearIntercept=committedNuclearIntercept&&target.type==='b2'&&this.nuclearInterceptWouldThreatenAlliedBuilding(u.team,u,target.team,target,dt)
          if(unsafeNuclearIntercept)continue
          // v1.788（20 項）：航母本身不再發射抽象投射物——火力改由
          // 艦載機打，否則同一輪會重複計算。航母只負責靠近到作戰
          // 範圍、讓編隊出動，冷卻照常走。（此處 u.type 已被上方
          // 盤旋分支窄化，轉型後再比對才不會被 tsc 判為不可能。）
          if((u.type as UnitType)==='carrier'&&!u.demolishTarget){u.attackTimer=stat.cooldown;continue}
          if(u.attackTimer<=0){u.attackTimer=stat.cooldown*(nuclearIntercept?0.7:1);const demolitionDamage=u.type==='worker'&&u.demolishTarget&&'queue'in target?WORKER_DEMOLISH_RATE*stat.cooldown:u.type==='b2'&&u.demolishTarget?UNIT.bomber.damage:stat.damage,projectileType=u.type==='b2'&&u.demolishTarget?'bomber':u.type;if(stat.range>50&&u.type!=='giant-mech'){const shotHeading=Math.atan2(target.y-u.y,target.x-u.x),heavyShot=u.type==='cannon'||NAVAL_COMBAT_TYPES.includes(u.type);this.projectiles.push({x:u.x,y:u.y,targetId:target.id,fromTeam:u.team,sourceUnitId:u.id,damage:demolitionDamage,speed:u.type==='bomber'||u.type==='b2'&&u.demolishTarget?315:u.type==='carrier'?315:u.type==='cannon'?310:u.type==='armoredship'?280:NAVAL_COMBAT_TYPES.includes(u.type)?370:STANDARD_PROJECTILE_SPEED,type:projectileType,color:u.team===0?'#ffe29f':'#fca785',...(projectileType==='bomber'?{height:D(u,target)*.8}:{}) ,...(u.demolishTarget?{demolish:true}:{})});if(!heavyShot&&projectileType!=='bomber')this.effects.push({x:u.x,y:u.y,type:'muzzle',time:.12,maxTime:.12,color:u.team===0?'#ffe29f':'#fca785',size:u.type==='archer'?9:7,heading:shotHeading});this.events.push({type:'shot',x:u.x,y:u.y,team:u.team,unitType:u.type})}else{if(u.type==='infantry'||u.type==='cavalry'||u.type==='giant-mech')this.effects.push({x:u.x,y:u.y,type:'swing',time:.2,maxTime:.2,color:u.team===0?'#ffe0a1':'#ff9b82',size:u.type==='giant-mech'?52:u.type==='cavalry'?27:22,heading:Math.atan2(target.y-u.y,target.x-u.x)});this.damage(target,demolitionDamage,u.type,u.team,Boolean(u.demolishTarget),u.mutated===true)}}
        }continue
      }
      if(u.targetId){u.targetId=null;delete u.demolishTarget}
      if(u.patrol&&!u.targetId&&!u.target){
        // Combat may begin after a patrol endpoint was already reached and
        // its movement target cleared. Once the threat is gone, rejoin the
        // saved patrol line instead of idling at the skirmish position.
        u.target={...(u.patrol.towardDestination?u.patrol.destination:u.patrol.origin)}
      }
      if(u.target){const falloutEscapeSpeed=u.type==='giant-mech'&&this.inFallout(u)?NUCLEAR_FALLOUT_ESCAPE_SPEED_MULTIPLIER:1;if(this.move(u,u.target,dt,5,falloutEscapeSpeed)){if(u.patrol){u.patrol.towardDestination=!u.patrol.towardDestination;u.target={...(u.patrol.towardDestination?u.patrol.destination:u.patrol.origin)}}else{u.target=null;u.attackMove=false}}continue}
      if(u.guardPoint&&UNIT[u.type].domain!=='air'&&D(u,u.guardPoint)>16){this.move(u,u.guardPoint,dt,10);continue}
      if(u.guardPoint&&UNIT[u.type].domain==='air'&&!u.airReturning){
        // v1.795（A-4）：無目標守點盤旋亦不得超過武器射程（同上，半徑
        // 超過射程時守點上的目標永遠打不到）；下限仍取轉彎半徑 ×1.15。
        const post=u.guardPoint,range=this.attackRange(u),orbitRadius=Math.min(this.airOrbitRadius(u,Math.max(92,Math.min(170,range*.54))),range),turnRadius=UNIT_TURN_RADIUS[u.type]??230,orbitRate=Math.min(.72,this.movementSpeed(u)*.64/orbitRadius,(UNIT[u.type].speed*MAP_SCALE*this.faction(u.team).mobility)/turnRadius*.68),direction=u.id%2===0?1:-1,angle=this.airOrbitAngle(u,post,direction,(this.time*orbitRate+u.id*.37)*direction)
        const postDistance=D(u,post)
        if(postDistance>orbitRadius+36){u.target={...post};continue}
        if(postDistance<orbitRadius-36){
          // A replacement interceptor can spawn inside the defensive orbit.
          // Chasing the moving, phase-shifted orbit point from that inner
          // radius may leave it in a persistent short circuit. First move
          // radially outward to the designed ring, then resume the loiter.
          // Keep the staging point as a normal movement order so route
          // recovery and arrival state persist across ticks; a one-tick move
          // toward a freshly recomputed radial point can settle inside the
          // ring with no visible target when fixed-wing turning cannot close.
          const radialAngle=postDistance>1?Math.atan2(u.y-post.y,u.x-post.x):(u.heading??0)
          u.target={x:reflectWithinBounds(post.x+Math.cos(radialAngle)*orbitRadius,24,WORLD.width-24),y:reflectWithinBounds(post.y+Math.sin(radialAngle)*orbitRadius,24,WORLD.height-24)}
          continue
        }
        this.move(u,{x:reflectWithinBounds(post.x+Math.cos(angle)*orbitRadius,24,WORLD.width-24),y:reflectWithinBounds(post.y+Math.sin(angle)*orbitRadius,24,WORLD.height-24)},dt,0,1,true)
        continue
      }
      // General auto-acquisition must not replace an interceptor's committed
      // nuclear-defense target between AI response ticks. The reservation
      // remains authoritative until aiRespondToNuclearWarning releases it.
      if(this.tick%4===0&&u.type!=='worker'&&!u.mutated&&!(u.type==='interceptor'&&u.nuclearDefenseTargetId!==undefined)&&(u.type!=='b2'||this.aiTeams.includes(u.team))){const radius=u.behavior==='attack'?Math.max(360,range+220):Math.max(130,range+65);const enemy=this.units.filter(v=>v.embarkedOn===null&&!(v.type==='b2'&&v.nuclearStrikeOrder===true&&v.nuclearCountdown===undefined)&&(v.shelteredIn===undefined||UNIT[u.type].domain!=='air')&&this.canAttackUnit(u.type,v.type,u.mutated,v.mutated===true)&&this.isHostileUnit(u.team,v,u.mutated)&&(u.mutated||this.isVisible(u.team,v))&&D(v,u)<radius).sort((a,b)=>this.targetScore(u,a)-this.targetScore(u,b)||a.id-b.id)[0];if(enemy)u.targetId=enemy.id}
      if(sortieDuration&&!u.airReturning&&u.nuclearReloadRemaining===undefined){
        // Fixed-wing aircraft keep moving while waiting for another mission
        // or after their current target is destroyed; they never hover in air.
        // v1.794（A-3）：正在機場補彈的 B-2 除外——補彈只在機場半徑 90
        // 內倒數，待命盤旋（半徑 126）會把它拖出半徑，補彈反覆中斷、
        // 還會觸發返場進場點大繞圈，永遠裝不完；補彈時它算已降落，
        // 與整補時凍結相同，裝完再恢復盤旋。
        u.airHoldPoint??={x:u.x,y:u.y}
        const hold=u.airHoldPoint,orbitRadius=this.airOrbitRadius(u,126),turnRadius=UNIT_TURN_RADIUS[u.type]??230,orbitRate=Math.min(.52,this.movementSpeed(u)*.68/orbitRadius,(UNIT[u.type].speed*MAP_SCALE*this.faction(u.team).mobility)/turnRadius*.7),direction=u.id%2===0?1:-1,angle=this.airOrbitAngle(u,hold,direction,(this.time*orbitRate+u.id*.37)*direction)
        this.move(u,{x:reflectWithinBounds(hold.x+Math.cos(angle)*orbitRadius,30,WORLD.width-30),y:reflectWithinBounds(hold.y+Math.sin(angle)*orbitRadius,30,WORLD.height-30)},dt,0,1,true)
      }
    }
    if(this.aiEnabled&&this.nuclearEraEnabled){
      const hasActiveNuclearThreat=this.units.some(unit=>unit.hp>0&&unit.type==='b2'&&unit.nuclearBombLoaded&&(unit.nuclearStrikeOrder===true||unit.nuclearCountdown!==undefined)&&this.nuclearWarningTeam(unit)!==undefined)
      if(hasActiveNuclearThreat){
        const responseTeams=[...new Set(this.aiTeams.map(team=>this.alliances[team]))].map(alliance=>this.aiTeams.find(team=>this.alliances[team]===alliance)!)
        for(const team of responseTeams)this.aiRespondToNuclearWarning(team,dt)
      }else for(const interceptor of this.units)if(interceptor.type==='interceptor'&&interceptor.nuclearDefenseTargetId!==undefined&&(interceptor.nuclearDefenseTargetUntil??0)<=this.time)this.releaseNuclearDefenseReservation(interceptor)
    }
    for(const p of this.fairOrder(this.projectiles)){const sourceMutated=this.units.find(unit=>unit.id===p.sourceUnitId)?.mutated===true,target=this.units.find(v=>v.id===p.targetId&&v.embarkedOn===null&&(v.shelteredIn===undefined||p.type==='tower'||UNIT[p.type].domain!=='air')&&this.canAttackUnit(p.type,v.type,sourceMutated,v.mutated===true))??this.buildings.find(v=>v.id===p.targetId);if(!target){p.damage=0;continue}const d=D(p,target),step=Math.min(p.speed*dt,d);if(d>0){p.x+=(target.x-p.x)/d*step;p.y+=(target.y-p.y)/d*step}if(p.type==='bomber')p.height=Math.max(0,(p.height??0)-p.speed*.8*dt);if(d<=step+4){if(p.type==='bomber'){
        p.height=0
        const radius=76,impact={x:target.x,y:target.y},victims=[...this.units.filter(unit=>unit.embarkedOn===null&&unit.shelteredIn===undefined&&(unit.mutated||!this.isAlly(unit.team,p.fromTeam))&&this.canAttackUnit('bomber',unit.type,false,unit.mutated===true)&&D(unit,impact)<=radius),...this.buildings.filter(building=>D(building,impact)<=radius&&(!this.isAlly(building.team,p.fromTeam)||Boolean(p.demolish&&building.id===p.targetId)))]
        for(const victim of victims)this.damage(victim,p.damage*(1-.42*D(victim,impact)/radius),'bomber',p.fromTeam,Boolean(p.demolish&&victim.id===p.targetId),sourceMutated)
        this.effects.push({x:impact.x,y:impact.y,type:'blast',time:.82,maxTime:.82,color:p.fromTeam===0?'#ffc66e':'#f78c68',size:86})
        this.events.push({type:'blast',x:impact.x,y:impact.y,team:p.fromTeam,unitType:'bomber',targetDomain:'land'})
      }else if(p.type==='carrier'){
        const radius=150,impact={x:target.x,y:target.y},victims=[...this.units.filter(unit=>unit.embarkedOn===null&&unit.shelteredIn===undefined&&(unit.mutated||!this.isAlly(unit.team,p.fromTeam))&&this.canAttackUnit('carrier',unit.type,false,unit.mutated===true)&&D(unit,impact)<=radius),...this.buildings.filter(building=>(!this.isAlly(building.team,p.fromTeam)||Boolean(p.demolish&&building.id===p.targetId))&&D(building,impact)<=radius)]
        for(const victim of victims)this.damage(victim,p.damage*(1-.5*D(victim,impact)/radius),'carrier',p.fromTeam,Boolean(p.demolish&&victim.id===p.targetId),sourceMutated)
        this.effects.push({x:impact.x,y:impact.y,type:'blast',time:1.45,maxTime:1.45,color:p.fromTeam===0?'#ffd38a':'#ff9978',size:184})
        this.effects.push({x:impact.x,y:impact.y,type:'dust',time:2.05,maxTime:2.05,color:'#6b7779',size:138})
        this.events.push({type:'blast',x:impact.x,y:impact.y,team:p.fromTeam,unitType:'carrier',targetDomain:'land'})
      }else this.damage(target,p.damage,p.type,p.fromTeam,Boolean(p.demolish),sourceMutated);p.damage=0}}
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
    const resourceBuildingIds=new Set(this.buildings.filter(b=>b.type==='farm'||b.type==='plantation'||b.type==='mine'||b.type==='quarry').map(b=>b.id))
    this.nodes=this.nodes.filter(node=>(node.sourceBuildingId===undefined||resourceBuildingIds.has(node.sourceBuildingId))&&(node.ruinId===undefined||node.amount>0))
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
      // N-6 mutants keep their source team only for faction visuals and seat
      // serialization. They are neutral hostile creatures now, so eliminating
      // that source team's HQ must not erase them from the surviving battle.
      for(const base of dead.filter(b=>b.type==='hq')){this.units=this.units.filter(u=>u.team!==base.team||u.mutated===true);this.buildings=this.buildings.filter(b=>b.team!==base.team)}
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
    if(this.mapId==='isles')for(const unit of this.units){
      if(unit.hp<=0||unit.targetId===null||UNIT[unit.type].domain!=='land')continue
      const unitRegion=landRegionAt(this.mapId,unit.x,unit.y),lockedTarget=this.units.find(enemy=>enemy.id===unit.targetId&&enemy.hp>0),lockedBuilding=this.buildings.find(building=>building.id===unit.targetId&&building.hp>0)
      if((lockedTarget&&UNIT[lockedTarget.type].domain==='land'&&(lockedTarget.embarkedOn!==null||landRegionAt(this.mapId,lockedTarget.x,lockedTarget.y)!==unitRegion))||(lockedBuilding&&landRegionAt(this.mapId,lockedBuilding.x,lockedBuilding.y)!==unitRegion)){
        // Resolve after movement and AI unloading: a target may be visited
        // before it is ferried or disembarked during this same tick. Ground
        // forces cannot follow either units or buildings across water.
        unit.targetId=null;unit.target=null
      }
    }
    if (this.replayPlayback && this.tick >= this.replayPlayback.endTick) this.finishReplay()
  }
  private aiShouldAssault(team:Team){return aiShouldAssault(this.era[team],this.time,this.aiDifficulty,this.mapId)}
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
    const targets=this.buildings.filter(building=>building.type==='hq'&&building.hp>0&&!this.isAlly(team,building.team)&&b2BestPass({x:building.x,y:building.y},b2ApproachHeading(bomber,building)).available>=B2_MIN_PASS_CLEARANCE)
    return targets.sort((a,b)=>{
      const assigned=(target:BuildingState)=>this.units.filter(unit=>unit.id!==bomber.id&&unit.team===team&&unit.type==='b2'&&unit.targetId===target.id).length
      return assigned(a)-assigned(b)||D(bomber,a)-D(bomber,b)||a.id-b.id
    })[0]
  }
  private aiShouldNavalSortie(team:Team){return aiShouldNavalSortie(this.era[team],this.time,this.aiDifficulty)}
  private aiShouldAirSortie(team:Team){return aiShouldAirSortie(this.era[team],this.time,this.aiDifficulty)}
  private aiReconPatrol(team:Team,scout:UnitState):PatrolOrder{
    const hq=this.buildings.find(building=>building.team===team&&building.type==='hq'),direction=(hq?.x??WORLD.width/2)<WORLD.width/2?1:-1
    const destination={x:clamp((hq?.x??WORLD.width/2)+direction*Math.min(WORLD.width*.52,1550),45,WORLD.width-45),y:WORLD.height*(scout.id%2 ? .34 : .66)}
    return{origin:{x:scout.x,y:scout.y},destination,towardDestination:true}
  }
  private aiShouldLandOnIsles(team:Team){return aiShouldLandOnIsles(this.mapId,this.era[team],this.time,this.aiDifficulty,this.nuclearEraEnabled)}
  private aiNeedsIslandFoothold(team:Team){
    if(this.mapId!=='isles')return false
    const hq=this.buildings.find(building=>building.team===team&&building.type==='hq')
    if(!hq)return false
    const homeRegion=landRegionAt(this.mapId,hq.x,hq.y)
    if(this.buildings.some(building=>building.team===team&&building.type==='outpost'&&building.hp>0&&building.progress>=1&&landRegionAt(this.mapId,building.x,building.y)!==homeRegion))return false
    return MAPS[this.mapId].islands.some((_,region)=>region!==homeRegion&&this.nodes.some(node=>landRegionAt(this.mapId,node.x,node.y)===region&&(node.amount>0||this.isNaturalRegrowthNode(node))&&!this.inFallout(node))&&!this.buildings.some(building=>building.type==='hq'&&!this.isAlly(team,building.team)&&landRegionAt(this.mapId,building.x,building.y)===region))
  }
  private aiNuclearGoalReserve(team:Team,includeFleetReserve=false):Wallet|null{
    if(!this.nuclearEraEnabled||this.era[team]<4)return null
    const researching=this.researchQueue[team]?.tech
    const hasOrResearching=(tech:TechId)=>this.hasTech(team,tech)||researching===tech
    const hasPlant=this.buildings.some(building=>building.team===team&&building.type==='nuclear-plant'&&building.hp>0)
    const hasMechYard=this.buildings.some(building=>building.team===team&&building.type==='mech-yard'&&building.hp>0)
    const hasForge=this.buildings.some(building=>building.team===team&&building.type==='forge'&&building.hp>0)
    const hasAirfield=this.buildings.some(building=>building.team===team&&building.type==='airfield'&&building.hp>0&&building.progress>=1)
    const b2Count=this.units.filter(unit=>unit.team===team&&unit.type==='b2').length+this.buildings.filter(building=>building.team===team).reduce((count,building)=>count+building.queue.filter(item=>item.type==='b2').length,0)
    const reserve:Wallet=empty()
    let hasGoal=false
    const addGoal=(cost:Wallet)=>{hasGoal=true;for(const resource of Object.keys(cost) as Resource[])reserve[resource]+=cost[resource]}
    // Both late-game branches use the forge, but only the B-2 branch requires
    // nuclear engineering and a nuclear plant. Keep their budgets independent
    // so the strategic weapon prerequisite cannot stall mech research.
    if(!hasForge)reserve.wood+=BUILDING.forge.cost.wood
    if(!hasOrResearching('nuclear-engineering'))addGoal(TECHNOLOGIES['nuclear-engineering'].cost)
    else if(!hasPlant)addGoal(BUILDING['nuclear-plant'].cost)
    const hasNuclearWeapons=hasOrResearching('strategic-nuclear-weapons')
    const hasGiantMechEngineering=hasOrResearching('giant-mech-engineering')
    if(!hasGiantMechEngineering)addGoal(TECHNOLOGIES['giant-mech-engineering'].cost)
    else if(!hasMechYard)addGoal(BUILDING['mech-yard'].cost)
    else{
      const mechCount=this.units.filter(unit=>unit.team===team&&unit.type==='giant-mech').length+this.buildings.filter(building=>building.team===team).reduce((count,building)=>count+building.queue.filter(item=>item.type==='giant-mech').length,0)
      if(mechCount<1)addGoal(UNIT['giant-mech'].cost)
    }
    if(hasPlant){
      if(!hasNuclearWeapons)addGoal(TECHNOLOGIES['strategic-nuclear-weapons'].cost)
      else if(hasAirfield){
        const loadedB2=this.units.some(unit=>unit.team===team&&unit.type==='b2'&&unit.nuclearBombLoaded===true)||this.buildings.some(building=>building.team===team&&building.queue.some(item=>item.type==='b2'&&item.nuclearBombLoaded===true))
        if(this.nuclearWarheads[team]<1&&!this.nuclearBombQueue[team]&&!loadedB2)addGoal(NUCLEAR_BOMB_COST)
        else if(this.nuclearWarheads[team]>0&&b2Count<(includeFleetReserve?AI_NUCLEAR_B2_FLEET_TARGET:1))addGoal(UNIT.b2.cost)
      }
    }
    return hasGoal?reserve:null
  }
  private aiNeedsArmyTransport(team:Team){
    if(!this.aiShouldLandOnIsles(team)||this.units.some(unit=>unit.team===team&&unit.type==='transport'&&unit.hp>0&&unit.aiArmyTransport))return false
    const count=this.units.filter(unit=>unit.team===team&&unit.type==='transport'&&unit.hp>0).length+this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.filter(item=>item.type==='transport').length,0)
    return count<2
  }
  private aiNavalCombatCount(team:Team,queuedType?:UnitType){
    return this.units.filter(unit=>unit.team===team&&NAVAL_COMBAT_TYPES.includes(unit.type)&&unit.hp>0).length+this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.filter(item=>NAVAL_COMBAT_TYPES.includes(item.type)).length,0)+(queuedType!==undefined&&NAVAL_COMBAT_TYPES.includes(queuedType)?1:0)
  }
  private aiNavalWoodReserve(team:Team,ignoreDock=false,queuedType?:UnitType){
    let reserve=!ignoreDock&&this.era[team]>=1&&!this.buildings.some(building=>building.team===team&&building.type==='dock')?BUILDING.dock.cost.wood:0
    if(this.era[team]<1)return reserve
    // Keep the dock and the first resource transport affordable. Reserving the
    // whole future combat fleet here starves housing and era buildings before
    // naval production runs; combat ships use the wood left after core growth.
    const targets:Array<[UnitType,number]>=[['transport',1]]
    for(const [type,target] of targets){
      const count=this.units.filter(unit=>unit.team===team&&unit.type===type&&unit.hp>0).length+this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.filter(item=>item.type===type).length,0)+(queuedType===type?1:0)
      reserve+=Math.max(0,target-count)*UNIT[type].cost.wood
    }
    // The first naval combat ship needs protected wood before its sortie
    // window; bypassing reserves only at the final train() call is too late
    // if discretionary production already spent the hull's actual cost.
    if(this.aiShouldNavalSortie(team)&&this.aiNavalCombatCount(team,queuedType)===0)reserve+=UNIT.gunboat.cost.wood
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
  private aiHousingDemand(team:Team){
    const queuedPopulation=this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.reduce((queued,item)=>queued+UNIT[item.type].pop,0),0)
    const housingReserve=Math.max(12,this.nuclearEraEnabled&&this.era[team]>=4?UNIT.b2.pop+UNIT['giant-mech'].pop:this.era[team]>=3?5:4)
    return this.population(team)+queuedPopulation+housingReserve>=this.populationCap(team)
  }
  private aiShelterWorkersFromAir(team:Team,exposedWorkers:UnitState[]){
    const shelters=this.buildings.filter(building=>building.team===team&&building.type==='shelter'&&building.hp>0).sort((a,b)=>a.id-b.id)
    const airThreats=this.units.filter(unit=>unit.hp>0&&unit.type!=='b2'&&UNIT[unit.type].domain==='air'&&unit.embarkedOn===null&&(unit.mutated||!this.isAlly(unit.team,team))&&this.isVisible(team,unit)&&[...exposedWorkers,...shelters].some(target=>D(unit,target)<700))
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
  private aiNeedsAirfieldReserve(team:Team){
    // Reserve the build cost only until a live scaffold exists. `build()` has
    // already deducted the materials by then; holding the same reserve while
    // workers finish construction would double-count that one-time cost.
    const hasLiveAirfield=this.buildings.some(building=>building.team===team&&building.type==='airfield'&&building.hp>0)
    return aiShouldReserveAirfield(this.era[team],this.maxEra,hasLiveAirfield)
  }
  private aiBuildingReserve(team:Team,type:BuildingType):Wallet{
    const reserve:Wallet=empty()
    const nextEra=this.era[team]+1
    const nuclearGoal=this.aiNuclearGoalReserve(team,true)
    // The forge is a prerequisite for nuclear engineering. Do not reserve its
    // metal cost and leave the AI unable to unlock the market when natural
    // metal nodes have run dry.
    const nuclearForgePrerequisite=type==='forge'&&this.nuclearEraEnabled&&this.era[team]>=4&&!this.hasTech(team,'nuclear-engineering')
    const nuclearGoalBuilding=(type==='nuclear-plant'&&this.hasTech(team,'nuclear-engineering')&&!this.buildings.some(building=>building.team===team&&building.type==='nuclear-plant'&&building.hp>0&&building.progress>=1))||(type==='mech-yard'&&this.hasTech(team,'giant-mech-engineering')&&!this.buildings.some(building=>building.team===team&&building.type==='mech-yard'&&building.hp>0&&building.progress>=1))
    const nuclearResourceBuilding=!!nuclearGoal&&((type==='quarry'&&this.wallets[team].stone<nuclearGoal.stone)||(type==='mine'&&this.wallets[team].metal<nuclearGoal.metal)||(type==='windfarm'&&this.wallets[team].fuel<nuclearGoal.fuel))
    const nuclearProgressionBuilding=nuclearGoalBuilding||nuclearResourceBuilding||nuclearForgePrerequisite
    const populationHousing=type==='house'
    // Researched nuclear facilities are the current progression goal. Do not
    // let lower-priority dock, transport, or island-expansion reservations
    // prevent the AI from spending the resources needed to complete them.
    // Once population planning requests a house, do not let the first-ship
    // reserve block the housing that creates the space needed for air units
    // and other queued production. The transport reserve remains active for
    // ordinary building and unit spending.
    reserve.wood+=type==='outpost'||nuclearGoalBuilding||nuclearForgePrerequisite||populationHousing?0:this.aiNavalWoodReserve(team,type==='dock')
    const islandFootholdPriority=type==='outpost'&&this.aiNeedsIslandFoothold(team)
    const nuclearPriorityBuilding=nuclearGoalBuilding||nuclearResourceBuilding||nuclearForgePrerequisite||populationHousing||islandFootholdPriority
    if(this.nuclearEraEnabled&&nextEra<=this.maxEra&&!nuclearPriorityBuilding)for(const resource of Object.keys(ERA_COST[nextEra]) as Resource[])reserve[resource]+=ERA_COST[nextEra][resource]
    const airfieldReserved=this.aiNeedsAirfieldReserve(team)
    if(type!=='airfield'&&airfieldReserved)for(const resource of Object.keys(BUILDING.airfield.cost) as Resource[])reserve[resource]+=BUILDING.airfield.cost[resource]
    const armyTransportReserve=type!=='outpost'&&!populationHousing&&!nuclearGoalBuilding&&!nuclearForgePrerequisite&&this.aiNeedsArmyTransport(team)
    if(type!=='dock'&&armyTransportReserve)for(const resource of Object.keys(UNIT.transport.cost) as Resource[])reserve[resource]+=UNIT.transport.cost[resource]
    if(type!=='outpost'&&!populationHousing&&!nuclearGoalBuilding&&!nuclearForgePrerequisite&&this.aiNeedsIslandFoothold(team))for(const resource of Object.keys(BUILDING.outpost.cost) as Resource[])reserve[resource]+=BUILDING.outpost.cost[resource]
    if(nuclearGoal&&!nuclearGoalBuilding&&!nuclearForgePrerequisite&&!populationHousing)for(const resource of Object.keys(nuclearGoal) as Resource[]){
      const resourceProduced=type==='mine'&&resource==='metal'||type==='quarry'&&resource==='stone'||type==='windfarm'&&resource==='fuel'
      if(nuclearResourceBuilding&&resourceProduced)continue
      reserve[resource]+=nuclearGoal[resource]
    }
    return reserve
  }
  private aiCanSpendWithoutBlockingAirfield(team:Team,spend:Wallet){
    const missingEraThreeAirfield=this.aiNeedsAirfieldReserve(team)
    return !missingEraThreeAirfield||(Object.keys(BUILDING.airfield.cost) as Resource[]).every(resource=>this.wallets[team][resource]-(spend[resource]??0)>=BUILDING.airfield.cost[resource])
  }
  private aiCanAffordBuilding(team:Team,type:BuildingType){
    const emergencyAirfield=type==='airfield'&&this.era[team]>=3&&!this.buildings.some(building=>building.team===team&&building.type==='airfield'&&building.hp>0)
    if(emergencyAirfield)return (Object.keys(BUILDING.airfield.cost) as Resource[]).every(resource=>this.wallets[team][resource]>=BUILDING.airfield.cost[resource])
    const reserve=this.aiBuildingReserve(team,type)
    return (Object.keys(reserve) as Resource[]).every(resource=>this.wallets[team][resource]-BUILDING[type].cost[resource]>=reserve[resource])
  }
  private aiEligibleAirfieldBuilder(team:Team,unit:UnitState){
    const completedAirfield=this.buildings.some(building=>building.team===team&&building.type==='airfield'&&building.hp>0&&building.progress>=1)
    const needsAirfieldRecovery=this.era[team]>=3&&!completedAirfield
    const assignedBuilding=unit.buildingId===undefined?undefined:this.buildings.find(building=>building.id===unit.buildingId&&building.team===team)
    const assignedToUnfinishedAirfield=assignedBuilding?.type==='airfield'&&assignedBuilding.progress<1
    const protectHousingBuilder=needsAirfieldRecovery&&this.aiHousingDemand(team)&&assignedBuilding?.type==='house'&&assignedBuilding.progress<1
    const canReclaimAssignedBuilder=needsAirfieldRecovery&&Boolean(assignedBuilding)&&(assignedToUnfinishedAirfield||!protectHousingBuilder)
    return unit.team===team&&unit.type==='worker'&&unit.hp>0&&(unit.buildingId===undefined||canReclaimAssignedBuilder)&&!unit.healer&&unit.embarkedOn===null&&(unit.boardTargetId===null||needsAirfieldRecovery)&&unit.shelteredIn===undefined&&unit.aiRecoveryBuildingId===undefined
  }
  private aiBuildBuilding(team:Team,type:BuildingType,origin:Point){
    const strategicBuilding=type==='nuclear-plant'||type==='mech-yard'
    const emergencyAirfield=type==='airfield'&&this.era[team]>=3&&!this.buildings.some(building=>building.team===team&&building.type==='airfield'&&building.hp>0)
    const missingCompletedAirfield=type==='airfield'&&!this.buildings.some(building=>building.team===team&&building.type==='airfield'&&building.hp>0&&building.progress>=1)
    const nuclearForgePrerequisite=type==='forge'&&this.nuclearEraEnabled&&this.era[team]>=4&&!this.hasTech(team,'nuclear-engineering')
    // Near the population cap, housing must be able to reclaim harvesters;
    // otherwise every worker can keep an active resource target and no one
    // can start the house that would unblock air-force production.
    const priorityFacility=strategicBuilding||nuclearForgePrerequisite||type==='airfield'||type==='house'||type==='tower'||type==='plantation'||type==='outpost'&&this.mapId==='isles'
    // Housing is the recovery path when population is nearly capped. A worker
    // merely reserved for a ferry has not left the island and must not keep
    // the AI from building the house that unlocks production. Other buildings
    // still leave ferry reservations to the transport planner.
    // Keep reclaiming lower-priority builders for an unfinished emergency
    // airfield. Treating any living scaffold as an existing airfield could
    // strand it with one builder after its first site accepted only one slot.
    const eligibleWorker=(unit:UnitState)=>type==='airfield'?this.aiEligibleAirfieldBuilder(team,unit):unit.team===team&&unit.type==='worker'&&unit.hp>0&&!unit.buildingId&&!unit.healer&&unit.embarkedOn===null&&(unit.boardTargetId===null||type==='house')&&unit.shelteredIn===undefined&&unit.aiRecoveryBuildingId===undefined
    const releaseFerryReservation=(worker:UnitState)=>{
      const shipId=worker.boardTargetId
      if(shipId===null)return
      worker.boardTargetId=null
      const ship=this.units.find(unit=>unit.id===shipId&&unit.type==='transport')
      if(!ship||this.units.some(unit=>unit.id!==worker.id&&unit.boardTargetId===ship.id&&unit.embarkedOn===null)||this.units.some(unit=>unit.embarkedOn===ship.id))return
      ship.target=null;delete ship.aiTransportDestinationRegion
      this.movementRoutes.delete(ship.id);this.movementProgress.delete(ship.id);this.movementRetryAt.delete(ship.id);this.movementCoastEscape.delete(ship.id)
    }
    const workers=this.units.filter(unit=>eligibleWorker(unit)&&unit.target===null).sort((a,b)=>D(a,origin)-D(b,origin)||a.id-b.id)
    // Strategic facilities must not stall just because every worker is
    // harvesting. Reassign the nearest gatherers only when idle workers are
    // insufficient, while leaving workers with other active orders alone.
    // Airfields, plantations, and island outposts are priority infrastructure:
    // airfields keep an air force operational, plantations sustain wood, and
    // an outpost anchors a useful remote island. Reclaim harvesters only when
    // idle workers are insufficient; do not steal unrelated active orders.
    let constructionWorkers=priorityFacility?this.units.filter(unit=>eligibleWorker(unit)&&(unit.harvestId!==null||unit.target===null||type==='house'&&unit.boardTargetId!==null||type==='airfield'&&(unit.buildingId!==undefined||missingCompletedAirfield))).sort((a,b)=>(type==='airfield'?Number(a.target!==null&&a.harvestId===null)-Number(b.target!==null&&b.harvestId===null)||Number(a.buildingId!==undefined)-Number(b.buildingId!==undefined):0)||Number(a.harvestId!==null)-Number(b.harvestId!==null)||D(a,origin)-D(b,origin)||a.id-b.id):workers
    // Emergency airfield work runs before the normal housing planner. Near
    // the population cap, keep one otherwise eligible builder available for
    // the house that unlocks the next production slots. Without this reserve
    // the airfield can claim every idle worker before housing gets a builder.
    if(type!=='house'&&constructionWorkers.length>0&&this.aiHousingDemand(team)){
      const hq=this.buildings.find(building=>building.team===team&&building.type==='hq'&&building.hp>0),homeRegion=hq?landRegionAt(this.mapId,hq.x,hq.y):-1,unfinishedHouse=this.buildings.filter(building=>building.team===team&&building.type==='house'&&building.hp>0&&building.progress<1&&(this.mapId!=='isles'||landRegionAt(this.mapId,building.x,building.y)===homeRegion)).sort((a,b)=>D(a,hq??origin)-D(b,hq??origin)||a.id-b.id)[0],unfinishedPrioritySite=this.buildings.find(building=>building.team===team&&building.type===type&&building.hp>0&&building.progress<1),housingWorkers=constructionWorkers.filter(worker=>(unfinishedPrioritySite===undefined||worker.buildingId!==unfinishedPrioritySite.id)&&(this.mapId!=='isles'||landRegionAt(this.mapId,worker.x,worker.y)===homeRegion)),anchor=unfinishedHouse??hq??origin,assignedHousingWorkers=unfinishedHouse?this.units.filter(worker=>worker.team===team&&worker.type==='worker'&&worker.hp>0&&worker.embarkedOn===null&&worker.buildingId===unfinishedHouse.id).length:0,reserveCount=unfinishedHouse?Math.max(0,2-assignedHousingWorkers):constructionWorkers.length>1?1:0
      const reservedWorkers=[...housingWorkers].sort((a,b)=>D(a,anchor)-D(b,anchor)||a.id-b.id).slice(0,reserveCount),reservedIds=new Set(reservedWorkers.map(worker=>worker.id))
      if(reservedIds.size)constructionWorkers=constructionWorkers.filter(worker=>!reservedIds.has(worker.id))
    }
    const unfinished=this.buildings.find(building=>building.team===team&&building.type===type&&building.progress<1&&building.hp>0)
    if(unfinished){
      const region=landRegionAt(this.mapId,unfinished.x,unfinished.y),assignedBuilders=this.units.filter(unit=>unit.buildingId===unfinished.id&&unit.hp>0&&unit.embarkedOn===null).sort((a,b)=>a.id-b.id)
      const candidates=constructionWorkers.filter(worker=>worker.buildingId!==unfinished.id&&(!MAPS[this.mapId].islands.length||landRegionAt(this.mapId,worker.x,worker.y)===region)).sort((a,b)=>Number(a.harvestId!==null)-Number(b.harvestId!==null)||D(a,unfinished)-D(b,unfinished)||a.id-b.id)
      const pool=[...assignedBuilders,...candidates],maxWorkers=Math.min(priorityFacility?3:1,pool.length)
      // Keep roster choice pure and deterministic; the game-specific callback
      // still owns obstacle and work-point validation.
      const roster=aiChooseConstructionRoster(pool,maxWorkers,(a,b)=>a.id-b.id,proposed=>proposed.every((worker,index)=>this.constructionWorkPoint(unfinished,index,proposed.length)!==null))
      if(roster.length){
        const rosterIds=new Set(roster.map(worker=>worker.id))
        for(const worker of assignedBuilders)if(!rosterIds.has(worker.id)){
          delete worker.buildingId
          this.movementRoutes.delete(worker.id);this.movementProgress.delete(worker.id);this.movementRetryAt.delete(worker.id);this.movementCoastEscape.delete(worker.id)
        }
        for(const worker of roster)if(worker.buildingId!==unfinished.id){
          releaseFerryReservation(worker);worker.buildingId=unfinished.id;worker.target=null;worker.targetId=null;worker.harvestId=null;worker.attackMove=false;delete worker.patrol;delete worker.guardPoint;this.movementRoutes.delete(worker.id);this.movementProgress.delete(worker.id);this.movementRetryAt.delete(worker.id);this.movementCoastEscape.delete(worker.id)
        }
      }else if(missingCompletedAirfield){
        // Any unfinished airfield without a valid builder roster blocks every
        // later site search. `emergencyAirfield` only means no living scaffold;
        // a scaffold with positive HP but no eligible builder would otherwise
        // remain forever, disable the reserve, and prevent a replacement site
        // search. Cancel the dead end and refund its unbuilt portion so a later
        // AI turn can select a reachable site when a builder becomes available.
        this.cancelConstructionInternal(unfinished.id,team,1,false)
      }
      const existingSiteReason=roster.length?'workers-assigned':missingCompletedAirfield?(pool.length?'abandoned-no-work-point':'abandoned-no-eligible-builder'):'no-valid-work-point'
      this.aiBuildDiagnosticObserver?.({team,buildingType:type,stage:'existing-site',reason:existingSiteReason,x:unfinished.x,y:unfinished.y,assignedWorkers:roster.length,candidateWorkers:candidates.length})
      return roster.length>0
    }
    if(!this.aiCanAffordBuilding(team,type)){this.aiBuildDiagnosticObserver?.({team,buildingType:type,stage:'precheck',reason:'unaffordable'});return false}
    if(!constructionWorkers.length){this.aiBuildDiagnosticObserver?.({team,buildingType:type,stage:'precheck',reason:'no-eligible-worker'});return false}
    // Strategic facilities and airfields need a second site search around the
    // HQ. Their policy origin can be far enough away that its local candidate
    // rings fall outside owned territory or onto unusable terrain. On Isles,
    // the HQ anchor also constrains every airfield candidate to the home island.
    const hqAnchor=strategicBuilding||type==='tower'||type==='airfield'?this.buildings.find(building=>building.team===team&&building.type==='hq'&&building.hp>0):undefined
    const workerRegions=new Set(constructionWorkers.map(worker=>landRegionAt(this.mapId,worker.x,worker.y)))
    // Population housing must be reachable from its builders. Prefer a small
    // set of nearby worker anchors before the fixed HQ ring; otherwise a legal
    // site can be selected behind a dense base cluster and leave every builder
    // assigned but unable to make construction progress. On Isles, keep those
    // anchors on the island where this housing request originated.
    const houseRegion=type==='house'&&this.mapId==='isles'?landRegionAt(this.mapId,origin.x,origin.y):-1
    const homeHousingHq=type==='house'?this.buildings.find(building=>building.team===team&&building.type==='hq'&&building.hp>0):undefined
    // A house request is local to its caller's island. Do not let the home-HQ
    // fallback turn a failed remote-island request into construction elsewhere;
    // ordinary population housing is already requested around the home HQ.
    const housingHq=homeHousingHq&&(this.mapId!=='isles'||landRegionAt(this.mapId,homeHousingHq.x,homeHousingHq.y)===houseRegion)?homeHousingHq:undefined
    const housingRegion=housingHq?landRegionAt(this.mapId,housingHq.x,housingHq.y):-1
    const housingWorkerAnchors:Point[]=[]
    if(housingHq){
      const candidates=constructionWorkers.filter(worker=>this.mapId!=='isles'||landRegionAt(this.mapId,worker.x,worker.y)===housingRegion).sort((a,b)=>D(a,origin)-D(b,origin)||a.id-b.id)
      // Several workers can share one resource tile or HQ coordinate. Keep
      // distinct anchors so a crowded unusable cluster does not hide a legal
      // site beside a farther worker, while bounding the site-search cost.
      for(const worker of candidates){
        const anchor={x:worker.x,y:worker.y}
        if(housingWorkerAnchors.every(existing=>D(existing,anchor)>=BUILDING.house.radius+34))housingWorkerAnchors.push(anchor)
        if(housingWorkerAnchors.length>=8)break
      }
    }
    const outpostRegion=type==='outpost'&&this.mapId==='isles'?landRegionAt(this.mapId,origin.x,origin.y):-1
    const landedWorkerAnchors=outpostRegion>=0?constructionWorkers.filter(worker=>landRegionAt(this.mapId,worker.x,worker.y)===outpostRegion).sort((a,b)=>D(a,origin)-D(b,origin)||a.id-b.id).map(worker=>({x:worker.x,y:worker.y})):[]
    const airfieldRegion=type==='airfield'&&this.mapId==='isles'&&hqAnchor?landRegionAt(this.mapId,hqAnchor.x,hqAnchor.y):null
    const airfieldWorkerAnchors:Point[]=[]
    if(type==='airfield')for(const worker of constructionWorkers.filter(worker=>airfieldRegion===null||landRegionAt(this.mapId,worker.x,worker.y)===airfieldRegion).sort((a,b)=>D(a,origin)-D(b,origin)||a.id-b.id)){
      const anchor={x:worker.x,y:worker.y}
      if(airfieldWorkerAnchors.every(existing=>D(existing,anchor)>=BUILDING.airfield.radius+34))airfieldWorkerAnchors.push(anchor)
      if(airfieldWorkerAnchors.length>=8)break
    }
    const strategicAnchors=strategicBuilding?this.buildings.filter(building=>building.team===team&&building.hp>0&&building.progress>=1&&building.type!=='hq'&&building.type!=='outpost'&&workerRegions.has(landRegionAt(this.mapId,building.x,building.y))).sort((a,b)=>Math.min(...constructionWorkers.map(worker=>D(worker,a)))-Math.min(...constructionWorkers.map(worker=>D(worker,b)))).slice(0,12).map(building=>({x:building.x,y:building.y})):[]
    const housingOutposts=(type==='house'||strategicBuilding)?this.buildings.filter(building=>building.team===team&&building.type==='outpost'&&building.hp>0&&building.progress>=1&&(type!=='house'||this.mapId!=='isles'||landRegionAt(this.mapId,building.x,building.y)===houseRegion)).map(building=>({x:building.x,y:building.y})):[]
    // If the emergency airfield was cancelled after its route stalled, the
    // workers are already near that failed site. Trying the fixed HQ offset
    // first would deterministically recreate the same unreachable worksite on
    // every AI turn. Start recovery from distinct eligible worker positions so
    // the next attempt can move to a reachable site before falling back to the
    // usual HQ-centered search.
    const anchors=type==='house'?[...housingWorkerAnchors,origin,...housingOutposts]:emergencyAirfield?[...airfieldWorkerAnchors,origin,...(hqAnchor?[{x:hqAnchor.x,y:hqAnchor.y}]:[]),...housingOutposts,...strategicAnchors]:[origin,...landedWorkerAnchors,...airfieldWorkerAnchors,...(hqAnchor?[{x:hqAnchor.x,y:hqAnchor.y}]:[]),...housingOutposts,...strategicAnchors]
    for(const anchor of anchors){
      const sites:Point[]=[]
      if(type==='dock')sites.push(coastalPoint(this.mapId,anchor,'land',0))
      // A distant worker anchor can itself be the only legal building site
      // on a crowded island. Let the normal build validator decide whether a
      // house may be centered there; skipping every worker anchor hid that
      // fifth-worker fallback even when the worker was the assigned builder.
      else sites.push(anchor)
      const hq=this.buildings.find(building=>building.team===team&&building.type==='hq')
      const direction=hq&&hq.x>WORLD.width/2?-1:1
      const maxRing=type==='house'?10:5
      for(let ring=1;ring<=maxRing;ring++)for(let spoke=0;spoke<8;spoke++){
        const angle=direction===1?(spoke/8)*Math.PI*2:Math.PI-(spoke/8)*Math.PI*2
        const distance=ring*(BUILDING[type].radius+34)
        const point={x:anchor.x+Math.cos(angle)*distance,y:anchor.y+Math.sin(angle)*distance}
        sites.push(type==='dock'?coastalPoint(this.mapId,point,'land',0):airfieldRegion!==null?this.islandLandSite(airfieldRegion,point,BUILDING[type].radius+18)??point:type==='outpost'&&outpostRegion>=0?this.islandLandSite(outpostRegion,point,BUILDING[type].radius+18)??point:this.landSite(point,BUILDING[type].radius+18))
      }
      for(const site of sites){
        this.aiBuildDiagnosticObserver?.({team,buildingType:type,stage:'candidate',reason:'considered',x:site.x,y:site.y})
        if(airfieldRegion!==null&&landRegionAt(this.mapId,site.x,site.y)!==airfieldRegion){this.aiBuildDiagnosticObserver?.({team,buildingType:type,stage:'candidate',reason:'wrong-airfield-region',x:site.x,y:site.y});continue}
        if(type==='house'&&this.mapId==='isles'&&landRegionAt(this.mapId,site.x,site.y)!==landRegionAt(this.mapId,anchor.x,anchor.y)){this.aiBuildDiagnosticObserver?.({team,buildingType:type,stage:'candidate',reason:'wrong-housing-region',x:site.x,y:site.y});continue}
        // Keep this cheap candidate filter identical to the authoritative
        // build rule. A decorative extra 42-unit gap can exhaust crowded
        // island sites even when buildFailureReason would accept the location.
        if(type!=='dock'&&this.buildings.some(building=>D(building,site)<minimumBuildingSpacing(type,building.type))){this.aiBuildDiagnosticObserver?.({team,buildingType:type,stage:'candidate',reason:'building-spacing',x:site.x,y:site.y});continue}
        const siteWorkers=constructionWorkers.filter(worker=>this.mapId!=='isles'||landRegionAt(this.mapId,worker.x,worker.y)===landRegionAt(this.mapId,site.x,site.y)).sort((a,b)=>Number(a.harvestId!==null)-Number(b.harvestId!==null)||D(a,site)-D(b,site)||a.id-b.id)
        if(!siteWorkers.length){this.aiBuildDiagnosticObserver?.({team,buildingType:type,stage:'candidate',reason:'no-worker-in-region',x:site.x,y:site.y});continue}
        let builders:typeof siteWorkers=[]
        for(let count=priorityFacility?Math.min(3,siteWorkers.length):Math.min(1,siteWorkers.length);count>0;count--){
          const candidate=siteWorkers.slice(0,count),workSite={type,team,x:site.x,y:site.y}
          const constructionRoster=[...candidate].sort((a,b)=>a.id-b.id)
          if(constructionRoster.every((_,index)=>this.constructionWorkPoint(workSite,index,count)!==null)){builders=candidate;break}
        }
        if(!builders.length){this.aiBuildDiagnosticObserver?.({team,buildingType:type,stage:'candidate',reason:'no-valid-work-point',x:site.x,y:site.y});continue}
        const failure=this.buildFailureReason(type,site.x,site.y,team,builders.map(worker=>worker.id),emergencyAirfield)
        if(failure){this.aiBuildDiagnosticObserver?.({team,buildingType:type,stage:'candidate',reason:`validator:${failure}`,x:site.x,y:site.y});continue}
        if(builders.length){
          // `build()` only binds workers without an existing buildingId. An
          // emergency airfield may deliberately reclaim builders from lower
          // priority construction, so release those assignments after site
          // validation and before the shared build path selects its workers.
          if(type==='airfield'&&missingCompletedAirfield){
            for(const worker of constructionWorkers)if(worker.buildingId!==undefined){delete worker.buildingId;worker.target=null;worker.targetId=null;worker.harvestId=null;this.movementRoutes.delete(worker.id);this.movementProgress.delete(worker.id);this.movementRetryAt.delete(worker.id);this.movementCoastEscape.delete(worker.id)}
            for(const worker of builders){worker.target=null;worker.targetId=null;worker.harvestId=null;this.movementRoutes.delete(worker.id);this.movementProgress.delete(worker.id);this.movementRetryAt.delete(worker.id);this.movementCoastEscape.delete(worker.id)}
          }
          for(const worker of builders)releaseFerryReservation(worker)
          const started=this.build(type,site.x,site.y,team,builders.map(worker=>worker.id))
          this.aiBuildDiagnosticObserver?.({team,buildingType:type,stage:started?'accepted':'candidate',reason:started?'build-started':'build-rejected-after-validation',x:site.x,y:site.y})
          return started
        }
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
      // Existing aircraft on every allied seat count toward the shared target,
      // but only seats that can actually train an interceptor may receive new
      // production slots. Otherwise an airfield-less ally can absorb the
      // balancing quota and prevent the available producer from replenishing.
      const planned=aiInterceptorProductionPlan(alliedAiDefenders,alliedInterceptorCounts,interceptorTargetTotal)
      urgentInterceptorQuota=Math.max(0,(planned.get(team)??0)-(alliedInterceptorCounts.get(team)??0))
    }
    const interceptorTarget=loadedNuclearBombers.length>0?(alliedInterceptorCounts.get(team)??0)+urgentInterceptorQuota:interceptorTargetTotal
    const ai=this.units.filter(u=>u.team===team&&!u.mutated),hq=this.buildings.find(b=>b.team===team&&b.type==='hq')
    if(!hq)return
    // On Isles, spend the recovery import before any discretionary training or
    // building can consume its food/wood. Otherwise a wiped landing fleet can
    // leave the AI one worker-training cost short of a food import while the
    // missing-airfield reserve blocks its only metal import.
    if(this.aiNeedsArmyTransport(team)&&this.wallets[team].wood<UNIT.transport.cost.wood){
      const metalCost=this.hasTech(team,'trade')?160:240,foodCost=this.hasTech(team,'trade')?300:500
      if(this.wallets[team].metal>=metalCost&&this.aiCanSpendWithoutBlockingAirfield(team,{...empty(),metal:metalCost}))this.trade('metal-wood',team)
      else if(this.wallets[team].food>=foodCost)this.trade('food-wood',team)
    }
    // Restore the required airfield before any other unfinished facility can
    // claim builders. Air production is part of era-three readiness, not an
    // optional project that waits behind houses or resource buildings.
    if(this.era[team]>=3&&!this.buildings.some(building=>building.team===team&&building.type==='airfield'&&building.hp>0))this.aiMaintainBuilding(team,'airfield',{x:hq.x+(hq.x<WORLD.width/2?315:-315),y:hq.y-255})
    // An unfinished airfield already owns its construction materials, so the
    // spending reserve is off; it still must outrank other unfinished sites
    // until it reaches full progress and can produce the air force.
    const emergencyAirfieldIncomplete=this.era[team]>=3&&!this.buildings.some(building=>building.team===team&&building.type==='airfield'&&building.hp>0&&building.progress>=1)
    const unfinishedTypes=aiPrioritizeUnfinishedBuildings(this.buildings.filter(building=>building.team===team&&building.hp>0&&building.progress<1).map(building=>building.type),emergencyAirfieldIncomplete)
    for(const type of unfinishedTypes){const building=this.buildings.find(item=>item.team===team&&item.type===type&&item.hp>0&&item.progress<1);if(building)this.aiMaintainBuilding(team,type,building)}
    // Reserve one real first-contact gunboat before discretionary farms or
    // housing can spend the exact resources it needs. This is the same
    // one-hull exception used by the later budget gate: it may cross strategic
    // reserves, while train() still enforces actual affordability and cap.
    // On Isles, restore a missing army transport before reserving combat-ship
    // population. Otherwise the first gunboat can occupy the only remaining
    // slots and leave the island assault without a replacement hull.
    if(this.era[team]>=1&&this.aiNeedsArmyTransport(team)){
      const dock=this.buildings.filter(building=>building.team===team&&building.type==='dock'&&building.hp>0&&building.progress>=1).sort((a,b)=>a.queue.length-b.queue.length||a.id-b.id)[0]
      if(dock&&this.aiCanSpendWithoutBlockingAirfield(team,UNIT.transport.cost))this.train('transport',team,dock.id)
    }
    if(this.aiShouldNavalSortie(team)&&this.aiNavalCombatCount(team)===0){
      const dock=this.buildings.filter(building=>building.team===team&&building.type==='dock'&&building.hp>0&&building.progress>=1).sort((a,b)=>a.queue.length-b.queue.length||a.id-b.id)[0]
      if(dock&&this.aiCanSpendWithoutBlockingAirfield(team,UNIT.gunboat.cost))this.train('gunboat',team,dock.id)
    }
    const workers=this.units.filter(u=>u.team===team&&u.type==='worker'&&u.hp>0&&!u.buildingId&&!u.healer&&u.embarkedOn===null&&u.boardTargetId===null&&u.shelteredIn===undefined)
    const exposedWorkers=this.units.filter(unit=>unit.team===team&&unit.type==='worker'&&unit.hp>0&&!unit.healer&&unit.embarkedOn===null&&unit.boardTargetId===null&&unit.shelteredIn===undefined)
    const shelteredByAir=this.aiShelterWorkersFromAir(team,exposedWorkers)
    for(let index=workers.length-1;index>=0;index--)if(shelteredByAir.has(workers[index].id))workers.splice(index,1)
    const visibleWorkerThreats=this.units.filter(unit=>unit.hp>0&&unit.type!=='worker'&&(UNIT[unit.type].domain==='land'||UNIT[unit.type].domain==='air'||UNIT[unit.type].domain==='sea'&&UNIT[unit.type].damage>0)&&unit.embarkedOn===null&&(unit.mutated||!this.isAlly(unit.team,team))&&this.isVisible(team,unit)).sort((a,b)=>a.id-b.id)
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
    const resourceEraDelay=this.aiDifficulty==='easy'?90:0,resourceEraPace=this.aiDifficulty==='hard'?.78:1
    const nextResourceEra=this.era[team]+1
    const ordinaryEraDeadline=nextResourceEra===1?65:nextResourceEra===2?150:nextResourceEra===3?270:Infinity
    const ordinaryEraGoal=!this.eraQueue[team]&&nextResourceEra<=3&&this.time>ordinaryEraDeadline*resourceEraPace+resourceEraDelay?ERA_COST[nextResourceEra]:null
    const eraAdvanceGoal=ordinaryEraGoal??(!this.eraQueue[team]&&this.nuclearEraEnabled&&this.era[team]===3&&this.time>360?ERA_COST[4]:null)
    const developmentGoal=nuclearGoal??eraAdvanceGoal
    const islandFootholdGoal=this.aiNeedsIslandFoothold(team)?BUILDING.outpost.cost:empty()
    // A missing era-three airfield is also an active economic goal. The build
    // path can bypass strategic reserves, but workers must still gather its
    // real wood/stone/metal cost or the urgent build can remain unaffordable.
    const airfieldGoal=this.aiNeedsAirfieldReserve(team)?BUILDING.airfield.cost:empty()
    const resourceOrder=Object.keys(RESOURCE_NAMES) as Resource[],resourcePlan=aiResourceGoalPlan(resourceOrder,this.wallets[team],developmentGoal,islandFootholdGoal,airfieldGoal),resourceGoal=resourcePlan.goal
    const targetWood=resourceGoal.wood
    const targetStone=resourceGoal.stone
    const needsGoalFood=resourceGoal.food>0&&this.wallets[team].food<resourceGoal.food
    const needsFoodIncome=needsGoalFood||this.wallets[team].food<600
    const needsGoalWood=targetWood>this.wallets[team].wood
    const needsGoalStone=targetStone>this.wallets[team].stone
    const needsGoalMetal=resourceGoal.metal>0&&this.wallets[team].metal<resourceGoal.metal
    const needsGoalFuel=resourceGoal.fuel>0&&this.wallets[team].fuel<resourceGoal.fuel
    const woodGoalDeficit=resourcePlan.deficit.wood
    const stoneGoalDeficit=resourcePlan.deficit.stone
    const metalGoalDeficit=resourcePlan.deficit.metal
    const fuelGoalDeficit=resourcePlan.deficit.fuel
    const goalHarvestResource=resourcePlan.harvestResource
    const goalHarvestRole=workers.length-1
    const prioritizeWoodGoal=needsGoalWood&&woodGoalDeficit>=Math.max(stoneGoalDeficit,metalGoalDeficit,fuelGoalDeficit)
    const urgentMechYardWood=this.nuclearEraEnabled&&this.era[team]>=4&&this.hasTech(team,'giant-mech-engineering')&&!this.buildings.some(building=>building.team===team&&building.type==='mech-yard'&&building.hp>0)
    const navalWoodReserve=this.aiNavalWoodReserve(team)
    const armyTransportWoodReserve=this.aiNeedsArmyTransport(team)?UNIT.transport.cost.wood:0
    const prepareNuclearFuel=this.nuclearEraEnabled&&this.era[team]===3&&this.time>360
    const woodReserveDeficit=Math.max(0,navalWoodReserve+armyTransportWoodReserve+targetWood-this.wallets[team].wood)
    const baseResourceForRole=(role:number):Resource=>aiWorkerBaseResourceForRole(this.era[team],role,workers.length,prioritizeWoodGoal,needsGoalFuel,prepareNuclearFuel,needsFoodIncome,this.wallets[team].food)
    const extraWoodLimit=(needsGoalStone||needsGoalMetal||needsGoalFuel)&&!prioritizeWoodGoal?1:urgentMechYardWood?4:2
    const extraWoodCount=Math.min(extraWoodLimit,Math.ceil(woodReserveDeficit/(urgentMechYardWood?180:360)))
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
      // Fixed role tables can assign only food/wood to a tiny surviving crew.
      // Let the last available worker gather the largest active infrastructure
      // or era-goal shortfall so a shrinking crew cannot freeze recovery.
      const basePreferred=baseResourceForRole(role)
      const extraStoneRole=this.era[team]>=3?workers.length-4:-1
      const preferred:Resource=role===goalHarvestRole&&goalHarvestResource
        ?goalHarvestResource
        :woodReserveDeficit>0&&extraWoodRoles.has(role)?'wood':basePreferred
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
      const node=aiChooseHarvestNode(candidates,plannedHarvesters,resourceNode=>D(u,resourceNode),this.mapId==='isles'?180:90);if(node){u.harvestId=node.id;plannedHarvesters.set(node.id,(plannedHarvesters.get(node.id)??0)+1)}
    }
    // Queue the first combat hull before island expansion or later lower-
    // priority production can spend the exact reserved resources. Do not take
    // the outpost budget while an island foothold is still required. The
    // train() call remains authoritative for real wallet, population, era,
    // and dock requirements.
    const earlyNavalTransportCount=this.units.filter(unit=>unit.team===team&&unit.type==='transport'&&unit.hp>0).length+this.buildings.filter(building=>building.team===team).reduce((count,building)=>count+building.queue.filter(item=>item.type==='transport').length,0)
    const earlyNavalDock=this.buildings.filter(building=>building.team===team&&building.type==='dock'&&building.hp>0&&building.progress>=1).sort((a,b)=>a.id-b.id)[0]
    let earlyNavalContactQueued=false
    if(this.era[team]>=1&&this.aiShouldNavalSortie(team)&&this.aiNavalCombatCount(team)===0&&earlyNavalTransportCount>0&&!this.aiNeedsIslandFoothold(team)&&earlyNavalDock&&this.aiCanSpendWithoutBlockingAirfield(team,UNIT.gunboat.cost))earlyNavalContactQueued=this.train('gunboat',team,earlyNavalDock.id)
    this.aiExpandIsland(team,workers,workerResourceTargets)
    const canSpendWithoutBlockingEra=(spend:Wallet,priorityTransport=false,priorityNuclear=false,priorityAirforce=false,emergencyDefense=false,priorityFuelProduction=false,restoreInterceptorDefense=false,spendNuclearGoal=false,emergencyWorkerRecovery=false,priority:{navalCombat?:boolean}={})=>{
      const priorityNavalCombat=priority.navalCombat===true
      if(!this.canAfford(team,spend))return false
      const purchasingUnit=Object.entries(UNIT).find(([,spec])=>spec.cost===spend)?.[0] as UnitType|undefined
      const populationCost=purchasingUnit?UNIT[purchasingUnit].pop:0
      const queuedPopulation=this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.reduce((queued,item)=>queued+UNIT[item.type].pop,0),0)
      const queuedMechs=this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.filter(item=>item.type==='giant-mech').length,0)
      const nuclearMechReserve=!priorityNuclear&&purchasingUnit!=='worker'&&this.nuclearEraEnabled&&this.era[team]>=4&&this.hasTech(team,'giant-mech-engineering')&&!this.units.some(unit=>unit.team===team&&unit.type==='giant-mech')&&queuedMechs===0?UNIT['giant-mech'].pop:0
      const queuedB2s=this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.filter(item=>item.type==='b2').length,0)
      const b2Count=this.units.filter(unit=>unit.team===team&&unit.type==='b2').length+queuedB2s
      // A loaded enemy B-2 makes interceptor replacement an immediate defense
      // priority. Keep real wallet and cap checks, but do not reserve slots or
      // materials for future offensive B-2s, army transports, or outposts first.
      const nuclearB2Reserve=!priorityNuclear&&purchasingUnit!=='worker'&&purchasingUnit!=='b2'&&this.nuclearEraEnabled&&this.era[team]>=4&&this.hasTech(team,'strategic-nuclear-weapons')&&b2Count<AI_NUCLEAR_B2_FLEET_TARGET?UNIT.b2.pop:0
      // The first combat hull must be able to use one otherwise-reserved slot;
      // one affordable gunboat may spend against strategic reserves so a
      // transport plus future era-three air cover cannot leave both docks
      // producing no combat hull. Actual wallet affordability still applies;
      // later ships no longer receive this exception after contact begins.
      const reserveArmyTransportPopulation=this.aiNeedsArmyTransport(team)&&!priorityNavalCombat&&!priorityNuclear&&(!emergencyWorkerRecovery||this.canAfford(team,UNIT.transport.cost))
      const armyTransportPopulationReserve=purchasingUnit!=='transport'&&reserveArmyTransportPopulation?UNIT.transport.pop:0
      const airforcePopulationReserve=purchasingUnit!=='worker'&&!priorityAirforce&&!priorityTransport&&!priorityNavalCombat&&!emergencyWorkerRecovery&&this.era[team]>=3?([['aircraft',2],['interceptor',interceptorTarget],['bomber',1]] as Array<[UnitType,number]>).reduce((reserve,[type,target])=>{
        const current=this.units.filter(unit=>unit.team===team&&unit.type===type&&unit.hp>0).length+this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.filter(item=>item.type===type).length,0)
        return reserve+Math.max(0,target-current)*UNIT[type].pop
      },0):0
      // Keep an affordable replacement transport's population slot reserved
      // even during worker recovery. If its hull cost is not yet affordable,
      // urgent worker recovery may use that otherwise empty capacity.
      if(populationCost>0&&this.population(team)+queuedPopulation+populationCost+(priorityNuclear?0:nuclearMechReserve)+nuclearB2Reserve+armyTransportPopulationReserve+airforcePopulationReserve>this.populationCap(team))return false
      const nextEra=this.era[team]+1
      const reserve=nextEra<=this.maxEra&&!this.eraQueue[team]&&!emergencyDefense&&!priorityNavalCombat?{...ERA_COST[nextEra]}:empty()
      if(priorityFuelProduction&&this.nuclearEraEnabled&&this.era[team]===3)reserve.fuel=0
      // The era-three airfield is the prerequisite for every fixed-wing
      // sortie. Keep its exact construction cost protected from every other
      // production or research priority; otherwise transports or the first
      // gunboat can repeatedly spend the materials that the harvest goal is
      // trying to collect for emergency airfield construction.
      if(this.aiNeedsAirfieldReserve(team))for(const resource of Object.keys(BUILDING.airfield.cost) as Resource[])reserve[resource]+=BUILDING.airfield.cost[resource]
      if(!priorityTransport&&!priorityNavalCombat&&!priorityNuclear&&!emergencyWorkerRecovery&&this.aiNeedsArmyTransport(team))for(const resource of Object.keys(UNIT.transport.cost) as Resource[])reserve[resource]+=UNIT.transport.cost[resource]
      if(!priorityNavalCombat&&!priorityNuclear&&!emergencyWorkerRecovery&&this.aiNeedsIslandFoothold(team))for(const resource of Object.keys(BUILDING.outpost.cost) as Resource[])reserve[resource]+=BUILDING.outpost.cost[resource]
      const nuclearGoal=this.aiNuclearGoalReserve(team,true)
      if(!priorityNavalCombat&&!priorityNuclear&&!restoreInterceptorDefense&&nuclearGoal)for(const resource of Object.keys(nuclearGoal) as Resource[]){
        const retainedGoalReserve=spendNuclearGoal?Math.max(0,nuclearGoal[resource]-spend[resource]):nuclearGoal[resource]
        if(!(priorityFuelProduction&&resource==='fuel'))reserve[resource]+=retainedGoalReserve
      }
      // Nuclear research and its bootstrap trade are the progression escape
      // path. A transport reserve must not block the trade research itself
      // when spending its wood unlocks the food-to-metal recovery needed by
      // nuclear engineering.
      if(!emergencyWorkerRecovery&&!priorityNavalCombat&&!priorityNuclear)reserve.wood+=this.aiNavalWoodReserve(team,false,purchasingUnit)
      if(nextEra>3&&purchasingUnit!=='worker'&&!priorityNavalCombat&&!priorityTransport&&!priorityNuclear&&!priorityAirforce){
        for(const [type,target] of [['aircraft',2],['interceptor',interceptorTarget],['bomber',1],['destroyer',1]] as Array<[UnitType,number]>){
          const current=this.units.filter(unit=>unit.team===team&&unit.type===type&&unit.hp>0).length+this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.filter(item=>item.type===type).length,0)
          const missing=Math.max(0,target-current)
          for(const resource of Object.keys(reserve) as Resource[])reserve[resource]+=UNIT[type].cost[resource]*missing
        }
      }
      const canSpend=(Object.keys(spend) as Resource[]).every(resource=>spend[resource]===0||this.wallets[team][resource]-spend[resource]>=reserve[resource])
      if(!canSpend&&this.aiNeedsAirfieldReserve(team)&&(Object.keys(BUILDING.airfield.cost) as Resource[]).some(resource=>this.wallets[team][resource]-spend[resource]<BUILDING.airfield.cost[resource]))this.aiAirfieldBudgetDiagnosticObserver?.({team,unitType:purchasingUnit,spend:{...spend},wallet:{...this.wallets[team]},airfieldCost:{...BUILDING.airfield.cost},reserve:{...reserve}})
      return canSpend
    }
    // Once nuclear weapons and a warhead exist, queue one B-2 before holding
    // its population slot for a future giant mech. The hard cap and real
    // wallet still apply; this only makes the already-earned nuclear strike
    // capability outrank a not-yet-built offensive unit reservation.
    const canSpendReservedNuclearGoal=(spend:Wallet)=>canSpendWithoutBlockingEra(spend,false,true,true,false,false,false,true)
    if(this.nuclearEraEnabled&&this.era[team]>=4&&this.hasTech(team,'strategic-nuclear-weapons')){
      const airfield=this.buildings.filter(building=>building.team===team&&building.type==='airfield'&&building.hp>0&&building.progress>=1).sort((a,b)=>a.queue.length-b.queue.length||a.id-b.id)[0]
      const b2Count=this.units.filter(unit=>unit.team===team&&unit.type==='b2').length+this.buildings.filter(building=>building.team===team).reduce((count,building)=>count+building.queue.filter(item=>item.type==='b2').length,0)
      const mechQueued=this.buildings.filter(building=>building.team===team).some(building=>building.queue.some(item=>item.type==='giant-mech'))
      const mechStillNeeded=this.hasTech(team,'giant-mech-engineering')&&!this.units.some(unit=>unit.team===team&&unit.type==='giant-mech')&&!mechQueued
      if(airfield&&this.nuclearWarheads[team]>0&&b2Count<AI_NUCLEAR_B2_FLEET_TARGET&&(!mechStillNeeded||canSpendReservedNuclearGoal(UNIT.b2.cost)))this.train('b2',team,airfield.id)
    }
    if(this.era[team]>=3&&this.buildings.some(building=>building.team===team&&building.type==='airfield'&&building.hp>0&&building.progress>=1)){
      for(const [type,target] of [['aircraft',2],['interceptor',interceptorTarget],['bomber',1],['destroyer',1]] as Array<[UnitType,number]>){
        let current=this.units.filter(unit=>unit.team===team&&unit.type===type&&unit.hp>0).length+this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.filter(item=>item.type===type).length,0)
        const urgentNuclearDefense=type==='interceptor'&&current<interceptorTarget&&loadedNuclearBombers.length>0
        if(urgentNuclearDefense){
          const airfields=this.buildings.filter(building=>building.team===team&&building.type==='airfield'&&building.hp>0&&building.progress>=1)
          while(current<target){
            const producer=airfields.sort((a,b)=>a.queue.length-b.queue.length||a.id-b.id)[0]
            if(!producer||!canSpendWithoutBlockingEra(UNIT.interceptor.cost,false,true,true,true)||!this.train('interceptor',team,producer.id))break
            current++
          }
        }else if(current<target){
          // Once the nuclear defense roster exists, its replacement aircraft
          // outrank future strategic purchases and the next era reserve. The
          // train() call still enforces the unit cost and hard population cap.
          const restoreInterceptorDefense=type==='interceptor'&&nuclearDefenseReady
          if(canSpendWithoutBlockingEra(UNIT[type].cost,false,restoreInterceptorDefense,type!=='destroyer',restoreInterceptorDefense,type==='interceptor',restoreInterceptorDefense))this.train(type,team)
        }
      }
    }
    let techOrder=Object.keys(TECHNOLOGIES) as TechId[]
    let nuclearPriority:TechId[]=[]
    let bootstrapTrade:TechId[]=[]
    let bootstrapRenewables:TechId[]=[]
    if(this.nuclearEraEnabled&&this.era[team]>=4){
      // Prioritize the forge-based mech branch independently of the
      // nuclear-plant-based B-2 branch, keeping both progression paths moving.
      nuclearPriority=['nuclear-engineering','giant-mech-engineering','strategic-nuclear-weapons']
      bootstrapTrade=nuclearGoal&&this.wallets[team].metal<nuclearGoal.metal&&!this.hasTech(team,'trade')?['trade']:[]
    }
    bootstrapRenewables=this.nuclearEraEnabled&&this.era[team]>=3&&developmentGoal&&this.wallets[team].fuel<developmentGoal.fuel&&!this.hasTech(team,'renewables')?['renewables']:[]
    if(nuclearPriority.length||bootstrapTrade.length||bootstrapRenewables.length){
      // Trade is the recovery path when metal is below the nuclear reserve.
      // Queue it before expensive nuclear research so the AI can buy back the
      // missing metal instead of repeatedly spending the remaining budget on
      // the engineering branch first.
      techOrder=[...bootstrapTrade,...nuclearPriority,...bootstrapRenewables,...techOrder.filter(tech=>!nuclearPriority.includes(tech)&&!bootstrapTrade.includes(tech)&&!bootstrapRenewables.includes(tech))]
    }
    const difficultyDelay=this.aiDifficulty==='easy'?90:0
    const eraPace=this.aiDifficulty==='hard'?.78:1
    const hqForFoothold=this.buildings.find(building=>building.team===team&&building.type==='hq'&&building.hp>0)
    const homeRegionForFoothold=hqForFoothold?landRegionAt(this.mapId,hqForFoothold.x,hqForFoothold.y):-1
    const unfinishedIslandFoothold=this.buildings.some(building=>building.team===team&&building.type==='outpost'&&building.hp>0&&building.progress<1&&landRegionAt(this.mapId,building.x,building.y)!==homeRegionForFoothold&&this.units.some(unit=>unit.team===team&&unit.type==='worker'&&unit.hp>0&&unit.buildingId===building.id&&unit.embarkedOn===null))
    const keepsIslandFoothold=(cost:Wallet)=>{
      if(!this.aiNeedsIslandFoothold(team))return true
      // Preserve the outpost budget during normal staging and while workers
      // are actively constructing it. Once the planned assault window starts,
      // a failed transport or unreachable island must not freeze era progress
      // forever when no foothold construction is actually underway.
      if(this.aiShouldAssault(team)&&!unfinishedIslandFoothold)return true
      return (Object.keys(BUILDING.outpost.cost) as Resource[]).every(resource=>this.wallets[team][resource]-cost[resource]>=BUILDING.outpost.cost[resource])
    }
    const keepsAirfieldBudget=(cost:Wallet)=>!this.aiNeedsAirfieldReserve(team)||(Object.keys(BUILDING.airfield.cost) as Resource[]).every(resource=>this.wallets[team][resource]-cost[resource]>=BUILDING.airfield.cost[resource])
    // Start an eligible era upgrade before discretionary research. Age
    // progression and the separate research queue can now advance together.
    if(!this.eraQueue[team]){
      if(this.time>65*eraPace+difficultyDelay&&this.era[team]<1&&keepsIslandFoothold(ERA_COST[1]))this.advance(team)
      else if(this.time>150*eraPace+difficultyDelay&&this.era[team]<2&&keepsIslandFoothold(ERA_COST[2]))this.advance(team)
      else if(this.time>270*eraPace+difficultyDelay&&this.era[team]<3&&keepsIslandFoothold(ERA_COST[3])&&keepsAirfieldBudget(ERA_COST[3]))this.advance(team)
      else if(this.nuclearEraEnabled&&this.time>480*eraPace+difficultyDelay&&this.era[team]<4&&keepsIslandFoothold(ERA_COST[4])&&keepsAirfieldBudget(ERA_COST[4]))this.advance(team)
    }
    for(const tech of techOrder){const spec=TECHNOLOGIES[tech],priorityNuclear=tech==='nuclear-engineering'||tech==='strategic-nuclear-weapons'||tech==='giant-mech-engineering'||bootstrapTrade.includes(tech),priorityFuelProduction=bootstrapRenewables.includes(tech);if(spec.faction&&spec.faction!==this.factions[team])continue;if(this.era[team]>=spec.era&&!this.hasTech(team,tech)&&this.buildings.some(b=>b.team===team&&b.type===spec.building&&b.progress>=1)&&canSpendWithoutBlockingEra(spec.cost,false,priorityNuclear,false,false,priorityFuelProduction))this.research(tech,team)}
    const committedUnitCount=(types:readonly UnitType[])=>ai.filter(unit=>types.includes(unit.type)).length+this.buildings.filter(building=>building.team===team).reduce((count,building)=>count+building.queue.filter(item=>types.includes(item.type)).length,0)
    const queuedWorkers=this.buildings.filter(b=>b.team===team).reduce((count,b)=>count+b.queue.filter(q=>q.type==='worker').length,0)
    const baseWorkerTarget=this.era[team]>=3?(this.nuclearEraEnabled?10:8):6
    const scarceEconomyResources=[this.wallets[team].food<600,this.wallets[team].wood<navalWoodReserve+280,this.wallets[team].stone<260,this.wallets[team].metal<320,this.era[team]>=2&&this.wallets[team].fuel<180].filter(Boolean).length
    const difficultyWorkerBonus=this.aiDifficulty==='hard'?3:this.aiDifficulty==='easy'?-1:0
    const workerTarget=Math.max(4,baseWorkerTarget+difficultyWorkerBonus+(scarceEconomyResources>=4?2:scarceEconomyResources>=2?1:0)),workerCount=ai.filter(u=>u.type==='worker'&&!u.healer).length+queuedWorkers
    const emergencyWorkerRecovery=this.aiNeedsArmyTransport(team)&&workerCount<Math.min(workerTarget,6)&&canSpendWithoutBlockingEra(UNIT.worker.cost,false,false,false,false,false,false,false,true)
    // If the army fleet was wiped out, reserving its full replacement cost can
    // also block the workers needed to gather that wood. Rebuild a small
    // worker base first when an affordable worker is the only recovery path;
    // keep era, population, and other strategic reserves intact.
    if(workerCount<workerTarget&&(canSpendWithoutBlockingEra(UNIT.worker.cost)||emergencyWorkerRecovery))this.train('worker',team)
    const direction=hq.x<WORLD.width/2?1:-1
    const defenseSites=this.buildings.filter(building=>building.team===team&&building.hp>0&&building.progress>=.65&&['hq','outpost','dock','mine','quarry','airfield','nuclear-plant','mech-yard'].includes(building.type))
    const nearbyDefenseThreat=this.units.filter(unit=>unit.hp>0&&unit.type!=='worker'&&unit.type!=='b2'&&unit.embarkedOn===null&&UNIT[unit.type].damage>0&&(UNIT[unit.type].domain==='land'||UNIT[unit.type].domain==='sea'||UNIT[unit.type].domain==='air')&&(unit.mutated||!this.isAlly(unit.team,team))&&this.isVisible(team,unit)).flatMap(unit=>defenseSites.map(building=>({unit,building,distance:D(building,unit)}))).filter(item=>{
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
    // Start the forge before restoring nuclear resource income or spending on
    // optional army buildings, so the AI can reach nuclear engineering even
    // when its metal reserve is the immediate bottleneck.
    if(this.nuclearEraEnabled&&this.era[team]>=4&&!this.hasTech(team,'nuclear-engineering')&&!this.buildings.some(building=>building.team===team&&building.type==='forge'&&building.hp>0))this.aiMaintainBuilding(team,'forge',{x:hq.x+direction*270,y:hq.y-205})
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
    if(this.aiHousingDemand(team)){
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
    // Keep a renewable wood source in the economy once the early military
    // buildings are established. Add a second plantation only when the
    // remaining natural forests are nearly exhausted; count live scaffolds
    // too so repeated AI turns cannot queue duplicate plantations.
    const plantationRegion=landRegionAt(this.mapId,hq.x,hq.y)
    const naturalWoodRemaining=this.nodes.filter(node=>node.type==='wood'&&node.sourceBuildingId===undefined&&node.ruinId===undefined&&(this.mapId!=='isles'||landRegionAt(this.mapId,node.x,node.y)===plantationRegion)).reduce((sum,node)=>sum+node.amount,0)
    const plantationTarget=naturalWoodRemaining<600?2:1
    const plantations=this.buildings.filter(building=>building.team===team&&building.type==='plantation'&&building.hp>0&&(this.mapId!=='isles'||landRegionAt(this.mapId,building.x,building.y)===plantationRegion)).length
    if(this.era[team]>=1&&plantations<plantationTarget&&(this.wallets[team].wood<500||naturalWoodRemaining<900))this.aiMaintainBuilding(team,'plantation',{x:hq.x-direction*(270+plantations*80),y:hq.y+130+plantations*80})
    if(committedUnitCount(['infantry','archer'])<24){if(canSpendWithoutBlockingEra(UNIT.infantry.cost))this.train('infantry',team);if(this.tick%3===0&&committedUnitCount(['infantry','archer'])<24&&canSpendWithoutBlockingEra(UNIT.archer.cost))this.train('archer',team)}
    if(this.era[team]>=1&&committedUnitCount(['cavalry'])<30&&canSpendWithoutBlockingEra(UNIT.cavalry.cost))this.train('cavalry',team)
    if(this.era[team]>=2&&!this.buildings.some(b=>b.team===team&&b.type==='forge'))this.aiMaintainBuilding(team,'forge',{x:hq.x+direction*270,y:hq.y-205})
    if(this.hasTech(team,'renewables')&&this.buildings.filter(b=>b.team===team&&b.type==='windfarm').length<2){const count=this.buildings.filter(b=>b.team===team&&b.type==='windfarm').length;this.aiMaintainBuilding(team,'windfarm',{x:hq.x-direction*(300+count*85),y:hq.y-255-count*50})}
    if(this.nuclearEraEnabled&&this.era[team]>=4&&this.hasTech(team,'nuclear-engineering')&&!this.buildings.some(b=>b.team===team&&b.type==='nuclear-plant'&&b.hp>0))this.aiMaintainBuilding(team,'nuclear-plant',{x:hq.x-direction*130,y:hq.y+130})
    if(this.nuclearEraEnabled&&this.era[team]>=4&&this.hasTech(team,'giant-mech-engineering')&&!this.buildings.some(b=>b.team===team&&b.type==='mech-yard'&&b.hp>0))this.aiMaintainBuilding(team,'mech-yard',{x:hq.x+direction*130,y:hq.y+130})
    if(this.nuclearEraEnabled&&this.era[team]>=4&&this.hasTech(team,'giant-mech-engineering')){const mechCount=ai.filter(unit=>unit.type==='giant-mech').length+this.buildings.filter(building=>building.team===team).reduce((count,building)=>count+building.queue.filter(item=>item.type==='giant-mech').length,0);if(mechCount<1&&canSpendReservedNuclearGoal(UNIT['giant-mech'].cost))this.train('giant-mech',team)}
    if(this.nuclearEraEnabled&&this.era[team]>=4&&this.hasTech(team,'strategic-nuclear-weapons')){
      const airfields=this.buildings.filter(building=>building.team===team&&building.type==='airfield'&&building.hp>0&&building.progress>=1)
      if(airfields.length&&this.nuclearWarheads[team]<1&&!this.nuclearBombQueue[team]&&this.canAfford(team,NUCLEAR_BOMB_COST))this.manufactureNuclearBomb(team)
      if(airfields.length){
        const nuclearPlant=this.buildings.filter(building=>building.team===team&&building.type==='nuclear-plant'&&building.progress>=1).sort((a,b)=>D(hq,a)-D(hq,b))[0]
        const posts=[airfields[0],nuclearPlant??hq].map((building,index)=>({x:building.x+(index===0?0:direction)*(BUILDING[building.type].radius+190),y:building.y+(index===0?BUILDING.airfield.radius+80:0)}))
        const defenders=ai.filter(unit=>unit.type==='interceptor'&&unit.hp>0).sort((a,b)=>a.id-b.id)
        const activeBomber=(unit:UnitState|undefined)=>unit?.type==='b2'&&unit.nuclearBombLoaded===true&&(unit.nuclearStrikeOrder===true||unit.nuclearCountdown!==undefined&&unit.nuclearCountdown>0)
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
          const range=this.attackRange(unit),orbitRadius=Math.min(this.airOrbitRadius(unit,Math.max(92,Math.min(170,range*.54))),range)
          if(D(unit,post)>orbitRadius+36)unit.target={...post}
          else{
            const direction=unit.id%2===0?1:-1,angle=this.airOrbitAngle(unit,post,direction,0)
            unit.target={x:reflectWithinBounds(post.x+Math.cos(angle)*orbitRadius,24,WORLD.width-24),y:reflectWithinBounds(post.y+Math.sin(angle)*orbitRadius,24,WORLD.height-24)}
          }
        })
      }
    }
    if(this.hasTech(team,'trade')||this.mapId==='isles'){
      const marketUnlocked=this.hasTech(team,'trade')
      const nuclearEconomy=this.nuclearEraEnabled&&this.era[team]>=4
      const nuclearGoal=nuclearEconomy?this.aiNuclearGoalReserve(team,true):null
      const eraAdvanceGoal=this.nuclearEraEnabled&&this.era[team]===3&&this.time>360?ERA_COST[4]:null
      const developmentGoal=nuclearGoal??eraAdvanceGoal
      const airfieldMetalReserve=this.era[team]>=3&&!this.buildings.some(building=>building.team===team&&building.type==='airfield'&&building.hp>0)?BUILDING.airfield.cost.metal:0
      // Keep the market's metal target aligned with the production reserve.
      // Without this, an era-three AI with an airfield could sit at (for
      // example) 106 metal: above the generic 80-metal trade threshold but
      // below the 185 needed by its still-missing bomber. Other spending
      // correctly preserved the airforce budget, while food-metal trading
      // never replenished it.
      const airforceMetalReserve=this.era[team]>=3&&this.buildings.some(building=>building.team===team&&building.type==='airfield'&&building.hp>0&&building.progress>=1)?([['aircraft',2],['interceptor',interceptorTarget],['bomber',1]] as Array<[UnitType,number]>).reduce((reserve,[type,target])=>{
        const current=this.units.filter(unit=>unit.team===team&&unit.type===type&&unit.hp>0).length+this.buildings.filter(building=>building.team===team).reduce((sum,building)=>sum+building.queue.filter(item=>item.type===type).length,0)
        return reserve+Math.max(0,target-current)*UNIT[type].cost.metal
      },0):0
      const metalReserve=Math.max(developmentGoal?.metal??80,airfieldMetalReserve,airforceMetalReserve)
      const fuelReserve=developmentGoal?.fuel??50
      const tradeReserve:Wallet=empty()
      const nextEra=this.era[team]+1
      if(nextEra<=this.maxEra)for(const resource of Object.keys(ERA_COST[nextEra]) as Resource[])tradeReserve[resource]+=ERA_COST[nextEra][resource]
      if(nuclearGoal)for(const resource of Object.keys(nuclearGoal) as Resource[])tradeReserve[resource]+=nuclearGoal[resource]
      tradeReserve.wood+=this.aiNavalWoodReserve(team)
    if(this.aiNeedsAirfieldReserve(team))for(const resource of Object.keys(BUILDING.airfield.cost) as Resource[])tradeReserve[resource]+=BUILDING.airfield.cost[resource]
      if(this.aiNeedsIslandFoothold(team))for(const resource of Object.keys(BUILDING.outpost.cost) as Resource[])tradeReserve[resource]+=BUILDING.outpost.cost[resource]
      const foodMetalReserve=nuclearGoal?tradeReserve.food:Math.max(420,tradeReserve.food)
      const woodImportCost=marketUnlocked?160:240,baseWoodImportAmount=marketUnlocked?100:120
      const navalWoodTargets:Array<[UnitType,number]>=[['transport',this.aiShouldLandOnIsles(team)?2:1],['gunboat',2],['fastboat',2],['warship',3],['destroyer',1],['armoredship',1],['carrier',1]]
      const nextHullWoodNeed=navalWoodTargets.filter(([type,target])=>this.era[team]>=UNIT[type].era&&this.units.filter(unit=>unit.team===team&&unit.type===type&&unit.hp>0).length+this.buildings.filter(building=>building.team===team).reduce((count,building)=>count+building.queue.filter(item=>item.type===type).length,0)<target).reduce((need,[type])=>Math.max(need,UNIT[type].cost.wood),0)
      const woodImportAmount=Math.max(baseWoodImportAmount,nextHullWoodNeed)
      const emergencyArmyTransportWood=this.aiNeedsArmyTransport(team)&&this.wallets[team].wood<UNIT.transport.cost.wood
      const foodWoodCost=marketUnlocked?300:500,woodImportNeeded=emergencyArmyTransportWood?this.wallets[team].wood<UNIT.transport.cost.wood:this.wallets[team].wood<tradeReserve.wood+woodImportAmount
      const foodCanCoverWoodImport=emergencyArmyTransportWood?this.wallets[team].food>=foodWoodCost:this.wallets[team].food-foodWoodCost>=Math.max(420,tradeReserve.food)
      // If food cannot import the missing wood, build enough metal to make one
      // metal-to-wood trade while leaving every reserved airfield/era resource
      // untouched. Otherwise food-metal stops at the reserve itself, while the
      // wood trade requires reserve + its cost, so a missing airfield can stall
      // forever with metal at the protected floor and no wood import.
      const metalWoodReserve=Math.max(tradeReserve.metal,metalReserve)+(woodImportNeeded&&!foodCanCoverWoodImport?woodImportCost:0)
      const foodMetalTarget=Math.max(metalReserve,metalWoodReserve)
      // Buy wood before spending food on metal or wood on fuel. The import
      // affordability checks below include the reserve, but those checks are
      // only valid against the wallet before another trade spends it.
      if(emergencyArmyTransportWood){
        // On an island map, the reserve checks can otherwise make a lost
        // landing fleet impossible to replace: without a ship, workers cannot
        // reach new wood, and the ordinary market guard reserves even more.
        // Still keep era-three airfield materials out of this emergency trade.
        if(this.wallets[team].metal>=woodImportCost&&this.aiCanSpendWithoutBlockingAirfield(team,{...empty(),metal:woodImportCost}))this.trade('metal-wood',team)
        else if(this.wallets[team].food>=foodWoodCost)this.trade('food-wood',team)
      }else if(this.wallets[team].wood<tradeReserve.wood+woodImportAmount){
        if(this.wallets[team].metal-woodImportCost>=Math.max(tradeReserve.metal,metalReserve))this.trade('metal-wood',team)
        else if(this.wallets[team].food-foodWoodCost>=Math.max(420,tradeReserve.food))this.trade('food-wood',team)
      }
      if(marketUnlocked&&this.wallets[team].metal<foodMetalTarget&&this.wallets[team].food-180>=foodMetalReserve)this.trade('food-metal',team)
      if(marketUnlocked&&this.wallets[team].fuel<fuelReserve&&this.wallets[team].wood-180>=tradeReserve.wood)this.trade('wood-energy',team)
    }
    if(this.era[team]===2&&committedUnitCount(['cannon'])<35&&canSpendWithoutBlockingEra(UNIT.cannon.cost))this.train('cannon',team)
    if(this.era[team]>=2&&this.buildings.some(building=>building.team===team&&building.type==='forge'&&building.progress>=1)){
      const observers=alliedAiTeams.length?alliedAiTeams:[team]
      const enemyAir=this.units.filter(unit=>unit.hp>0&&(unit.mutated||!this.isAlly(unit.team,team))&&UNIT[unit.type].domain==='air'&&observers.some(observer=>this.isVisible(observer,unit))).length
      const aaCount=this.units.filter(unit=>alliedAiTeams.includes(unit.team)&&unit.type==='aa-vehicle'&&unit.hp>0).length+this.buildings.filter(building=>alliedAiTeams.includes(building.team)&&building.hp>0).reduce((n,building)=>n+building.queue.filter(item=>item.type==='aa-vehicle').length,0)
      const responseRatio=this.aiDifficulty==='hard'?2:this.aiDifficulty==='standard'?1.25:.75,responseCap=this.aiDifficulty==='hard'?8:this.aiDifficulty==='standard'?4:2,aaTarget=Math.min(responseCap,Math.ceil(enemyAir*responseRatio))
      if(aaCount<aaTarget&&canSpendWithoutBlockingEra(UNIT['aa-vehicle'].cost))this.train('aa-vehicle',team)
    }
    const visibleHostiles=this.units.filter(unit=>unit.hp>0&&unit.embarkedOn===null&&(unit.mutated||!this.isAlly(unit.team,team))&&alliedAiTeams.some(observer=>this.isVisible(observer,unit)))
    if(visibleHostiles.length){
      const counterTypes:UnitType[]=['infantry','archer','cavalry','cannon','gunboat','warship','destroyer','interceptor']
      const responseRatio=this.aiDifficulty==='hard' ? 1.7 : this.aiDifficulty==='standard' ? 1 : 0.5,responseCap=this.aiDifficulty==='hard'?7:5
      const choices=counterTypes.map(type=>{
        const producerAvailable=this.buildings.some(building=>building.team===team&&building.type===UNIT[type].home&&building.hp>0&&building.progress>=1)
        if(this.era[team]<UNIT[type].era||!producerAvailable)return null
        const count=this.units.filter(unit=>alliedAiTeams.includes(unit.team)&&!unit.mutated&&unit.type===type&&unit.hp>0).length+this.buildings.filter(building=>alliedAiTeams.includes(building.team)&&building.hp>0).reduce((sum,building)=>sum+building.queue.filter(item=>item.type===type).length,0)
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
        // Immediate ground defense may spend through the era reserve, but it
        // still has to leave the reserved population slot for an island army
        // transport. It may use the air-force population reserve for this
        // emergency response, not the transport reserve.
        const affordable=immediateCavalryThreat?canSpendWithoutBlockingEra(UNIT[choice.type].cost,false,false,true,true):canSpendWithoutBlockingEra(UNIT[choice.type].cost)
        return (immediateCavalryThreat||choice.counterValue>0)&&choice.count<target&&affordable
      })
      if(response&&this.aiCanSpendWithoutBlockingAirfield(team,UNIT[response.type].cost))this.train(response.type,team)
    }
    if(this.era[team]>=1&&!this.buildings.some(b=>b.team===team&&b.type==='dock'))this.aiMaintainBuilding(team,'dock',{x:hq.x+direction*55,y:hq.y})
    const transportCount=ai.filter(u=>u.type==='transport'&&u.hp>0).length+this.buildings.filter(b=>b.team===team).reduce((count,b)=>count+b.queue.filter(q=>q.type==='transport').length,0)
    const queuedNavalCount=(type:UnitType)=>ai.filter(unit=>unit.type===type&&unit.hp>0).length+this.buildings.filter(building=>building.team===team).reduce((count,building)=>count+building.queue.filter(item=>item.type===type).length,0)
    const homeIslandRegion=landRegionAt(this.mapId,hq.x,hq.y)
    const sameIslandEnemyHq=this.mapId==='isles'&&this.buildings.some(building=>building.type==='hq'&&building.hp>0&&!this.isAlly(building.team,team)&&landRegionAt(this.mapId,building.x,building.y)===homeIslandRegion)
    const earlyIslandScouts=ai.filter(unit=>unit.hp>0&&!unit.mutated&&unit.type!=='worker'&&unit.type!=='priest'&&!unit.healer&&UNIT[unit.type].domain==='land'&&unit.embarkedOn===null&&unit.boardTargetId===null&&unit.shelteredIn===undefined&&!unit.buildingId&&landRegionAt(this.mapId,unit.x,unit.y)===homeIslandRegion&&!this.buildings.some(building=>building.id===unit.targetId&&building.type==='hq'&&building.hp>0&&!this.isAlly(building.team,team)))
    const remoteScoutPatrol=ai.some(unit=>unit.hp>0&&unit.patrol&&UNIT[unit.type].domain==='land'&&landRegionAt(this.mapId,unit.x,unit.y)>=0&&landRegionAt(this.mapId,unit.x,unit.y)!==homeIslandRegion)
    const scoutTransportInFlight=ai.some(unit=>unit.type==='transport'&&unit.hp>0&&unit.aiArmyTransport&&(unit.aiTransportDestinationRegion!==undefined||Boolean(unit.target)||this.units.some(passenger=>passenger.embarkedOn===unit.id||(passenger.boardTargetId===unit.id&&passenger.embarkedOn===null))))
    const earlyIslesScoutActive=this.mapId==='isles'&&!sameIslandEnemyHq&&this.aiDifficulty==='standard'&&this.era[team]>=1&&this.time>=200&&!this.aiShouldAssault(team)&&!remoteScoutPatrol&&(earlyIslandScouts.length>=3||scoutTransportInFlight)
    const transportTarget=this.aiShouldLandOnIsles(team)||earlyIslesScoutActive?2:1
    if(this.era[team]>=1&&transportCount<transportTarget&&canSpendWithoutBlockingEra(UNIT.transport.cost,true))this.train('transport',team)
    if(this.aiShouldLandOnIsles(team)){
      const transports=ai.filter(unit=>unit.type==='transport'&&unit.hp>0).sort((a,b)=>a.id-b.id)
      if(transports.length>=2){
        const armyTransports=transports.filter(unit=>unit.aiArmyTransport)
        const hasArmyToTransport=ai.some(unit=>unit.hp>0&&unit.type!=='worker'&&unit.type!=='priest'&&!unit.healer&&UNIT[unit.type].domain==='land'&&unit.embarkedOn===null&&!unit.buildingId)||this.buildings.some(building=>building.team===team&&building.hp>0&&building.queue.some(item=>item.type!=='worker'&&item.type!=='priest'&&UNIT[item.type].domain==='land'))
        const parallelAssaultReady=this.aiShouldAssault(team)&&!this.aiNeedsIslandFoothold(team)&&hasArmyToTransport
        const activeArmyTransports=armyTransports.filter(transport=>Boolean(transport.target)||transport.aiTransportDestinationRegion!==undefined||this.units.some(unit=>unit.embarkedOn===transport.id||(unit.boardTargetId===transport.id&&unit.embarkedOn===null)))
        const keptArmyTransports=parallelAssaultReady?armyTransports.slice(0,2):activeArmyTransports.length?activeArmyTransports.slice(0,2):hasArmyToTransport?armyTransports.length?[armyTransports[0]]:[transports.at(-1)!]:[]
        for(const transport of transports)if(keptArmyTransports.includes(transport))transport.aiArmyTransport=true;else delete transport.aiArmyTransport
        // Once an outpost secures the island foothold and the full assault
        // window opens, let a genuinely idle second hull ferry troops too.
        // Never re-role a ship that still has cargo, boarders, a saved
        // resource destination, a live order, or a navigation route.
        if(keptArmyTransports.length<2&&parallelAssaultReady){
          const spare=transports.find(transport=>!transport.aiArmyTransport&&!transport.target&&transport.aiTransportDestinationRegion===undefined&&!this.movementRoutes.has(transport.id)&&!this.units.some(unit=>unit.embarkedOn===transport.id||(unit.boardTargetId===transport.id&&unit.embarkedOn===null)))
          if(spare)spare.aiArmyTransport=true
        }
      }
    }
    const startNavalContact=this.aiShouldNavalSortie(team)&&this.aiNavalCombatCount(team)===0
    if(!earlyNavalContactQueued&&this.era[team]>=1&&transportCount>0&&queuedNavalCount('gunboat')<2&&canSpendWithoutBlockingEra(UNIT.gunboat.cost,false,false,false,false,false,false,false,false,{navalCombat:startNavalContact}))this.train('gunboat',team)
    if(this.era[team]>=1&&transportCount>0&&queuedNavalCount('fastboat')<2&&canSpendWithoutBlockingEra(UNIT.fastboat.cost))this.train('fastboat',team)
    if(this.era[team]>=2&&queuedNavalCount('warship')<3&&canSpendWithoutBlockingEra(UNIT.warship.cost))this.train('warship',team)
    if(this.era[team]>=3&&queuedNavalCount('destroyer')<1&&canSpendWithoutBlockingEra(UNIT.destroyer.cost))this.train('destroyer',team)
    if(this.era[team]>=3&&queuedNavalCount('armoredship')<1&&canSpendWithoutBlockingEra(UNIT.armoredship.cost))this.train('armoredship',team)
    if(this.era[team]>=4&&queuedNavalCount('carrier')<1&&canSpendWithoutBlockingEra(UNIT.carrier.cost))this.train('carrier',team)
    const aircraftCount=queuedNavalCount('aircraft')
    if(this.era[team]>=3&&aircraftCount<1&&this.buildings.some(building=>building.team===team&&building.type==='airfield'&&building.hp>0&&building.progress>=1)&&canSpendWithoutBlockingEra(UNIT.aircraft.cost))this.train('aircraft',team)
    // A destroyed HQ remains in the buildings array as wreckage. Exclude it
    // from strategic target selection so surviving armies and transports move
    // on to the next living enemy instead of repeatedly assaulting a dead base.
    const target=this.buildings.filter(b=>b.type==='hq'&&b.hp>0&&!this.isAlly(b.team,team)).sort((a,b)=>D(hq,a)-D(hq,b))[0]
    const assaultReady=this.aiShouldAssault(team)
    const holdPoint={x:clamp(hq.x-direction*150,45,WORLD.width-45),y:clamp(hq.y+70,45,WORLD.height-45)}
    const navalFleet=ai.filter(unit=>NAVAL_COMBAT_TYPES.includes(unit.type)&&unit.embarkedOn===null&&unit.hp>0)
    // Let the first combat ship create the naval contact window. Waiting for
    // three hulls can leave the fleet permanently idle when population or
    // resources are tied up in the opening land force.
    const fleetReady=navalFleet.length>0
    const visibleEnemyFleet=this.units.filter(enemy=>NAVAL_COMBAT_TYPES.includes(enemy.type)&&enemy.hp>0&&enemy.embarkedOn===null&&(enemy.mutated||!this.isAlly(enemy.team,team))&&this.isVisible(team,enemy))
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
    const navalObjective=this.buildings.filter(building=>building.hp>0&&!this.isAlly(building.team,team)&&this.isVisible(team,building)&&['dock','airfield','nuclear-plant','mech-yard','tower','hq'].includes(building.type)&&(building.type!=='hq'||assaultReady)).sort((a,b)=>{
      const priority=(type:BuildingType)=>type==='dock'?0:type==='airfield'?1:type==='nuclear-plant'?2:type==='mech-yard'?3:type==='tower'?4:5
      return priority(a.type)-priority(b.type)||D(navalRally,a)-D(navalRally,b)||a.id-b.id
    })[0]
    const navalObjectives=this.buildings.filter(building=>!this.isAlly(building.team,team)&&building.hp>0&&this.isVisible(team,building)&&['dock','airfield','nuclear-plant','mech-yard','tower','hq'].includes(building.type)&&(building.type!=='hq'||assaultReady))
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
    const threatSites=this.units.filter(unit=>unit.hp>0&&unit.type!=='worker'&&unit.type!=='b2'&&unit.embarkedOn===null&&(UNIT[unit.type].domain==='land'||UNIT[unit.type].domain==='air')&&(unit.mutated||!this.isAlly(unit.team,team))&&this.isVisible(team,unit)).map(unit=>{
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
      // Isles land units also need to share the threat's land region; a threat
      // near a remote outpost is not reachable by walking across open water.
      const defenderRegion=this.mapId==='isles'?landRegionAt(this.mapId,defender.x,defender.y):-1
      const threats=[...baseThreats].filter(candidate=>this.canAttackUnit(defender.type,candidate.type,false,candidate.mutated===true)&&(this.mapId!=='isles'||UNIT[candidate.type].domain!=='land'||landRegionAt(this.mapId,candidate.x,candidate.y)===defenderRegion))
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
    const assaultTargets=[...new Map([...this.buildings.filter(building=>!this.isAlly(building.team,team)&&this.isVisible(team,building)&&building.hp>0&&['hq','tower','airfield','nuclear-plant','mech-yard','barracks','range','stable','forge','dock'].includes(building.type)),...(target?[target]:[])].map(building=>[building.id,building] as const)).values()]
    const hiddenIslandHeadquarters=this.mapId==='isles'?this.buildings.filter(building=>building.type==='hq'&&building.hp>0&&!this.isAlly(building.team,team)):[]
    const assaultAssignments=new Map<number,number>(),landAssaultTargets=new Map<number,BuildingState>()
    const assaultPriority=(type:BuildingType)=>type==='tower'?0:type==='airfield'?1:type==='nuclear-plant'?2:type==='mech-yard'?3:type==='barracks'?4:type==='range'?5:type==='stable'?6:type==='forge'?7:type==='dock'?8:9
    for(const unit of landStrikeUnits.filter(unit=>unit.type!=='aa-vehicle'&&!defenseTargets.has(unit.id)).sort((a,b)=>a.id-b.id)){
      // Land forces on the Isles cannot path across water. Keep their building
      // assignments on the island they currently occupy; transports handle
      // crossing to the assault target's island. The AI already chooses a
      // global HQ objective without fog-of-war filtering. Include a live enemy
      // HQ on the unit's current island too, so landed troops do not idle when
      // local military buildings are gone and the HQ is not yet visible.
      const unitRegion=this.mapId==='isles'?landRegionAt(this.mapId,unit.x,unit.y):-1
      const reachableTargets=this.mapId==='isles'?[...new Map([...assaultTargets,...hiddenIslandHeadquarters].filter(building=>landRegionAt(this.mapId,building.x,building.y)===unitRegion).map(building=>[building.id,building] as const)).values()]:assaultTargets
      const objective=reachableTargets.map(building=>{
        const assigned=assaultAssignments.get(building.id)??0,required=Math.max(1,Math.ceil(building.hp/Math.max(1,UNIT[unit.type].damage*4)))
        return{building,score:assigned/required+assaultPriority(building.type)*.12+D(unit,building)/25000}
      }).sort((a,b)=>a.score-b.score||a.building.id-b.building.id)[0]?.building
      if(objective){landAssaultTargets.set(unit.id,objective);assaultAssignments.set(objective.id,(assaultAssignments.get(objective.id)??0)+1)}
    }
    // Standard AI sends one small, deterministic reconnaissance group after
    // the opening economy has started. This patrol creates an early contact
    // window without assigning the full army or unlocking HQ assault early.
    // Cross-island Isles contacts use transport; same-island seats can patrol
    // locally, which matters in eight-seat matches where two players share an island.
    const earlyHarassOrders=new Map<number,PatrolOrder>()
    const scoutingUnits=ai.filter(unit=>unit.hp>0&&!unit.mutated&&unit.type!=='worker'&&unit.type!=='priest'&&unit.type!=='aa-vehicle'&&!unit.healer&&UNIT[unit.type].domain==='land'&&unit.embarkedOn===null&&unit.shelteredIn===undefined&&unit.aiRecoveryBuildingId===undefined)
    const sameIslandContactTarget=this.mapId==='isles'?this.buildings.filter(building=>building.type==='hq'&&building.hp>0&&!this.isAlly(building.team,team)&&landRegionAt(this.mapId,building.x,building.y)===homeIslandRegion).sort((a,b)=>D(hq,a)-D(hq,b)||a.id-b.id)[0]:undefined
    const earlyContactTarget=sameIslandContactTarget??(this.mapId==='isles'?undefined:target)
    const earlyContactUnits=this.mapId==='isles'?scoutingUnits.filter(unit=>landRegionAt(this.mapId,unit.x,unit.y)===homeIslandRegion):scoutingUnits
    if(this.aiDifficulty==='standard'&&this.time>=200&&!assaultReady&&earlyContactTarget){
      for(const unit of earlyContactUnits.filter(unit=>unit.patrol&&!unit.targetId))earlyHarassOrders.set(unit.id,{origin:{...unit.patrol!.origin},destination:{...unit.patrol!.destination},towardDestination:unit.patrol!.towardDestination})
      // Existing patrol endpoints are offset 42 units from the approach line.
      // On same-island Isles seats, keep the line on the AI's side of a close
      // enemy HQ pair; no-HQ patrol targeting is also guarded in combat update.
      const targetDistance=D(hq,earlyContactTarget),contactStandOff=320,standoff=this.mapId==='isles'&&targetDistance<=contactStandOff?Math.min(250,targetDistance):contactStandOff,advance=Math.max(0,targetDistance-standoff),forwardPoint=this.mapId==='isles'?{x:hq.x+(earlyContactTarget.x-hq.x)/(targetDistance||1)*advance,y:hq.y+(earlyContactTarget.y-hq.y)/(targetDistance||1)*advance}:targetDistance>contactStandOff?{x:earlyContactTarget.x-(earlyContactTarget.x-hq.x)/targetDistance*contactStandOff,y:earlyContactTarget.y-(earlyContactTarget.y-hq.y)/targetDistance*contactStandOff}:earlyContactTarget
      const forward=groundPoint(this.mapId,forwardPoint,50)
      const angle=Math.atan2(earlyContactTarget.y-hq.y,earlyContactTarget.x-hq.x),offset={x:Math.cos(angle)*42,y:Math.sin(angle)*42}
      const origin=groundPoint(this.mapId,{x:forward.x-offset.x,y:forward.y-offset.y},30)
      const destination=groundPoint(this.mapId,{x:forward.x+offset.x,y:forward.y+offset.y},30)
      const currentHarassers=earlyContactUnits.filter(unit=>unit.patrol).length
      // A visible early enemy can put every idle soldier into defenseTargets
      // before this opening patrol is assigned. Those units still have no
      // committed target and can supply a small scout group; keep the rest of
      // the defenders on their existing assignments.
      const candidates=earlyContactUnits.filter(unit=>!unit.targetId&&!unit.patrol&&!unit.attackMove&&!unit.buildingId&&(!unit.target||Boolean(unit.guardPoint))).sort((a,b)=>D(a,forward)-D(b,forward)||a.id-b.id)
      const needed=Math.max(0,4-currentHarassers)
      if(currentHarassers+candidates.length>=3)for(const unit of candidates.slice(0,needed))earlyHarassOrders.set(unit.id,{origin,destination,towardDestination:true})
    }
    const airTargetAssignments=new Map<number,UnitState|BuildingState>(),airAssignedCounts=new Map<number,number>()
    if(this.aiShouldAirSortie(team)||assaultReady){
      const visibleAirUnits=ai.filter(unit=>unit.hp>0&&UNIT[unit.type].domain==='air'&&unit.type!=='b2'&&unit.type!=='carrier-plane'&&!(unit.type==='interceptor'&&unit.guardPoint)).sort((a,b)=>a.id-b.id)
      const visibleAirTargets:Array<UnitState|BuildingState>=[
        ...this.units.filter(enemy=>enemy.hp>0&&enemy.embarkedOn===null&&enemy.type!=='transport'&&(enemy.mutated||!this.isAlly(enemy.team,team))&&this.isVisible(team,enemy)),
        ...this.buildings.filter(building=>building.hp>0&&['barracks','range','stable','forge','dock','airfield','nuclear-plant','mech-yard','tower'].includes(building.type)&&!this.isAlly(building.team,team)&&this.isVisible(team,building)),
      ].sort((a,b)=>a.id-b.id)
      for(const aircraft of visibleAirUnits){
        const objective=visibleAirTargets.map(candidate=>{
          const counter='queue'in candidate?1:(COUNTERS[aircraft.type][candidate.type]??1)
          const required=Math.max(1,Math.ceil(candidate.hp/Math.max(1,UNIT[aircraft.type].damage*counter*4)))
          const assigned=airAssignedCounts.get(candidate.id)??0
          // Visible workers are valid harassment targets when no military
          // force or strategic facility is exposed. Keep them below every
          // combat unit and military building so air sorties do not abandon
          // a higher-value engagement to chase an economy unit.
          const buildingPriority='queue'in candidate?(candidate.type==='tower'?0:candidate.type==='nuclear-plant' ? .04:candidate.type==='airfield' ? .08:candidate.type==='mech-yard' ? .12:.16):candidate.type==='worker' ? .32 : 0
          return{candidate,score:assigned/required+buildingPriority+D(aircraft,candidate)/25000}
        }).sort((a,b)=>a.score-b.score||a.candidate.id-b.candidate.id)[0]?.candidate
        if(objective){airTargetAssignments.set(aircraft.id,objective);airAssignedCounts.set(objective.id,(airAssignedCounts.get(objective.id)??0)+1)}
      }
    }
    // v1.777（A-18）：神父不是作戰單位，aiTurn 不得覆寫其治療命令——神父
    // 的 targetId 一旦被改成威脅／出擊目標，下個 tick 即因找不到教堂而
    // 被治療流程移除，治療中斷。神父的行動只由教堂治療流程驅動。
    if(target)for(const u of ai.filter(u=>u.type!=='worker'&&u.type!=='priest'&&!u.healer&&u.type!=='transport'&&u.nuclearDefenseTargetId===undefined&&!(u.type==='interceptor'&&u.guardPoint)&&!(u.type==='aa-vehicle'&&this.units.some(enemy=>enemy.id===u.targetId&&enemy.hp>0&&enemy.type==='b2'&&enemy.nuclearBombLoaded&&enemy.nuclearCountdown!==undefined&&this.aiNuclearThreatensTeam(team,enemy))))){
      // Once an AI B-2 has an explicit nuclear pass, its ingress/release
      // waypoint owns target state until release or cancellation. Reassigning
      // its HQ target here clears `target` while leaving the strike stage set,
      // so update() can no longer advance the mission to the warning.
      if(u.type==='b2'&&u.nuclearStrikeOrder===true&&u.nuclearCountdown===undefined)continue
      if(u.aiRecoveryBuildingId!==undefined){const recovery=this.buildings.find(building=>building.id===u.aiRecoveryBuildingId&&building.team===team&&building.type==='church'&&building.hp>0);if(recovery&&u.hp/u.maxHp<.72){u.behavior='defense';u.targetId=null;u.target=u.guardPoint&&D(u,u.guardPoint)>32?{...u.guardPoint}:null;u.attackMove=false;delete u.patrol;continue}delete u.aiRecoveryBuildingId;delete u.guardPoint;if(u.behavior==='defense'){u.behavior='attack';u.targetId=null;u.target=null}}
      const earlyHarass=earlyHarassOrders.get(u.id)
      if(earlyHarass){
        // The selected scouting group is a deliberate small detachment. Apply
        // its patrol order before ordinary defense assignments so the opening
        // contact does not disappear when every idle unit was marked as a
        // nearby defender earlier in this same AI pass.
        u.behavior='patrol';delete u.guardPoint;u.targetId=null;u.patrol={origin:{...earlyHarass.origin},destination:{...earlyHarass.destination},towardDestination:earlyHarass.towardDestination};u.attackMove=false;u.target={...(earlyHarass.towardDestination?earlyHarass.destination:earlyHarass.origin)}
        continue
      }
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
      if(u.type==='b2'&&u.nuclearStrikeOrder===true&&u.nuclearCountdown===undefined){
        // The general assault assignment below must never replace an active
        // nuclear waypoint with an HQ targetId. Recover a waypoint if an
        // earlier reassignment already cleared it, using the saved mission
        // stage and pass heading so the bomber can resume the same release.
        u.targetId=null
        const aim=u.nuclearAim
        if(!u.target&&aim){
          const passHeading=u.nuclearPassHeading??u.heading??b2ApproachHeading(u,aim),pass={dx:Math.cos(passHeading),dy:Math.sin(passHeading)},stage=u.nuclearPassStage
          if(stage==='runway')u.target=b2MissionRunwayPoint(u)
          else if(stage==='turn')u.target=b2MissionTurnPoint(u,aim,pass,b2MissionTurnRadius(aim))
          else if(stage==='ingress')u.target=b2IngressRoute(aim,passHeading).entry
          else if(stage==='pass')u.target=b2ReleaseWaypoint(aim,pass)
          else{const mission=b2InitialMissionRoute(u,aim);u.nuclearPassStage=mission.stage;u.nuclearPassHeading=mission.pass.angle;u.target=mission.target}
          this.movementRoutes.delete(u.id);this.movementProgress.delete(u.id);this.movementRetryAt.delete(u.id);this.movementCoastEscape.delete(u.id)
        }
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
      const retainedHqObjective=this.buildings.some(building=>building.id===u.targetId&&building.type==='hq'&&building.hp>0&&!this.isAlly(building.team,team)&&(this.mapId!=='isles'||landRegionAt(this.mapId,building.x,building.y)===landRegionAt(this.mapId,u.x,u.y)))
      if(assaultReady&&UNIT[u.type].domain==='land'&&u.type!=='aa-vehicle'&&retainedHqObjective)continue
      if(assaultReady&&UNIT[u.type].domain==='land'&&u.type!=='aa-vehicle'){
        const localObjective=landAssaultTargets.get(u.id),fallbackObjective=this.mapId==='isles'?undefined:armyObjective??target
        u.targetId=(localObjective??fallbackObjective)?.id??null;u.target=null;delete u.patrol
        continue
      }
      if(u.targetId||u.target)continue
      if(u.type==='aircraft'&&this.era[team]>=3){
        u.patrol=this.aiReconPatrol(team,u);u.behavior='patrol';u.attackMove=false;u.target={...u.patrol.destination}
        continue
      }
      if(assaultReady){const islesLand=this.mapId==='isles'&&UNIT[u.type].domain==='land',localIslandObjective=islesLand?[...assaultTargets,...hiddenIslandHeadquarters].filter(building=>landRegionAt(this.mapId,building.x,building.y)===landRegionAt(this.mapId,u.x,u.y)).sort((a,b)=>D(u,a)-D(u,b)||a.id-b.id)[0]:undefined,strikeTarget=u.type==='b2'?this.aiNuclearStrikeTarget(team,u):islesLand?localIslandObjective:armyObjective??target;if(strikeTarget)u.targetId=strikeTarget.id;else{u.targetId=null;u.target=null}continue}
    }
    if(target){
      const armyShips=this.units.filter(unit=>unit.team===team&&unit.type==='transport'&&unit.hp>0&&unit.aiArmyTransport).sort((a,b)=>a.id-b.id)
      if(earlyIslesScoutActive){
        if(armyShips.length)this.aiTransportAssault(team,target,armyShips[0].id,true)
        else this.aiTransportAssault(team,target,undefined,true)
      }else if(assaultReady||this.aiDifficulty!=='standard'&&this.aiShouldLandOnIsles(team)){
        if(armyShips.length)for(const ship of armyShips)this.aiTransportAssault(team,target,ship.id)
        else this.aiTransportAssault(team,target)
      }
    }
    this.runningAi = false
  }
  private safeTransportLanding(region:number,toward:Point,margin:number,team:Team=0,passengerTypes:UnitType[]=['worker','worker','worker','worker']):Point|null{
    const island=MAPS[this.mapId].islands[region]
    if(!island)return null
    const minimumRadius=Math.min(island.rx,island.ry)
    const types:UnitType[]=passengerTypes.length?passengerTypes.slice(0,TRANSPORT_CAPACITY):['worker']
    const geometrySafe=(point:Point)=>landRegionAt(this.mapId,point.x,point.y)===region&&coastDistance(this.mapId,point.x,point.y)>=margin&&this.falloutZones.every(zone=>D(zone,point)>=zone.radius+70)
    const directFits=(point:Point)=>{
      if(!geometrySafe(point))return false
      const direct=types.map((type,index)=>({type,point:this.transportLandingBase(point,index)}))
      return direct.every(drop=>landRegionAt(this.mapId,drop.point.x,drop.point.y)===region&&coastDistance(this.mapId,drop.point.x,drop.point.y)>=35&&!this.inFallout(drop.point)&&!this.buildings.some(building=>building.progress>=1&&!(building.type==='gate'&&this.isAlly(team,building.team))&&!(drop.type==='giant-mech'&&(building.type==='wall'||building.type==='gate'))&&this.structureDistance(building,drop.point)<this.unitObstacleClearanceForType(drop.type,building,drop.point)))&&this.assignTransportLandingPoints(types,direct.map(drop=>[drop.point]))!==null
    }
    const safeWithFallback=(point:Point)=>{
      if(!geometrySafe(point))return false
      if(directFits(point))return true
      const candidates=types.map((type,index)=>this.transportLandingCandidates(type,team,region,point,index))
      return this.assignTransportLandingPoints(types,candidates)!==null
    }
    const preferred=coastalPointForIsland(this.mapId,region,toward,'land',margin)
    if(preferred&&safeWithFallback(preferred))return preferred
    const dx=(toward.x-island.x)/island.rx,dy=(toward.y-island.y)/island.ry,baseAngle=Math.atan2(dy,dx)
    let best:Point|null=null,bestScore=Infinity
    const fallbackCandidates:Array<{point:Point;score:number}> = []
    // Search the full island shoreline. Check direct drops at each probe first;
    // only a bounded shortlist of obstructed probes expands to all fallback
    // and ring candidates, keeping a blocked shoreline from multiplying work.
    for(let angleStep=-180;angleStep<180;angleStep+=2){
      const angle=baseAngle+angleStep*Math.PI/180,boundary=islandBoundaryRadius(island,angle)
      let firstFallback:{point:Point;score:number}|null=null
      for(let depth=0;depth<=24;depth++){
        const clearance=margin+depth*8,radius=boundary-clearance/minimumRadius
        const point={x:clamp(island.x+Math.cos(angle)*island.rx*radius,25,WORLD.width-25),y:clamp(island.y+Math.sin(angle)*island.ry*radius,25,WORLD.height-25)}
        if(!geometrySafe(point))continue
        const score=Math.abs(angleStep)*minimumRadius+depth*8
        if(directFits(point)){
          if(score<bestScore){best=point;bestScore=score}
          break
        }
        firstFallback??={point,score}
      }
      if(firstFallback)fallbackCandidates.push(firstFallback)
    }
    if(best)return best
    for(const candidate of fallbackCandidates.sort((a,b)=>a.score-b.score))if(safeWithFallback(candidate.point))return candidate.point
    return null
  }
  private nearestIslandRegion(point:Point):number|undefined{
    if(this.mapId!=='isles')return undefined
    return MAPS.isles.islands.map((island,index)=>({index,distance:Math.abs(Math.hypot((point.x-island.x)/island.rx,(point.y-island.y)/island.ry)-1)})).sort((a,b)=>a.distance-b.distance||a.index-b.index)[0]?.index
  }
  private aiTransportAssault(team:Team,target:BuildingState,preferredShipId?:number,earlyScout=false){
    if(!this.aiShouldLandOnIsles(team)&&!earlyScout)return
    const hq=this.buildings.find(building=>building.team===team&&building.type==='hq')
    const transports=this.units.filter(unit=>unit.team===team&&unit.type==='transport'&&unit.hp>0&&unit.embarkedOn===null).sort((a,b)=>a.id-b.id)
    const hasReservedWorkers=(transport:UnitState)=>this.units.some(unit=>unit.team===team&&unit.type==='worker'&&(unit.embarkedOn===transport.id||unit.boardTargetId===transport.id))
    const hasPassengers=(transport:UnitState)=>this.units.some(unit=>unit.embarkedOn===transport.id||unit.boardTargetId===transport.id)
    let ship=(preferredShipId===undefined?undefined:transports.find(unit=>unit.id===preferredShipId))
    if(earlyScout){
      const scoutShips=transports.filter(transport=>!hasReservedWorkers(transport))
      ship=(ship&&scoutShips.includes(ship)?ship:undefined)??scoutShips.find(transport=>transport.aiArmyTransport)??scoutShips.find(transport=>!transport.target&&transport.aiTransportDestinationRegion===undefined&&!this.movementRoutes.has(transport.id)&&!hasPassengers(transport))
    }else ship=ship??transports.find(unit=>unit.aiArmyTransport)??transports[1]
    if(!hq)return
    // Worker ferries are owned by aiExpandIsland, which carries them between
    // resource islands and unfinished outposts. Reassigning one here as an
    // army transport can erase its worker pickup/delivery route; the result
    // is a ship with cargo and boarders stranded offshore. Keep the two
    // transport jobs exclusive until every worker has disembarked.
    if(ship&&hasReservedWorkers(ship))return
    const homeRegion=landRegionAt(this.mapId,hq.x,hq.y),targetRegion=landRegionAt(this.mapId,target.x,target.y)
    if(homeRegion<0||targetRegion<0||homeRegion===targetRegion)return
    if(!ship&&transports.length===1){
      const onlyTransport=transports[0],cargo=this.units.some(unit=>unit.embarkedOn===onlyTransport.id),boarders=this.units.some(unit=>unit.boardTargetId===onlyTransport.id&&unit.embarkedOn===null)
      // In four-seat Isles matches a resource transport can be the only
      // surviving hull. Once its resource trip is fully idle and empty, let
      // it take the existing army-transport role; otherwise an intact army
      // can remain stranded forever while AI waits for an unaffordable second
      // hull. Active cargo, boarders, and saved resource destinations keep
      // their current trip uninterrupted.
      if(!this.aiNeedsIslandFoothold(team)&&!cargo&&!boarders&&onlyTransport.aiTransportDestinationRegion===undefined&&!onlyTransport.target)ship=onlyTransport
    }
    if(!ship)return
    const cargo=this.units.filter(unit=>unit.embarkedOn===ship.id)
    let pendingBoarders=this.units.filter(unit=>unit.boardTargetId===ship.id&&unit.embarkedOn===null)
    const troopsByRegion=MAPS.isles.islands.map((_,region)=>({region,units:this.units.filter(unit=>unit.team===team&&!unit.mutated&&unit.embarkedOn===null&&unit.boardTargetId===null&&unit.shelteredIn===undefined&&unit.type!=='worker'&&unit.type!=='transport'&&!unit.buildingId&&UNIT[unit.type].domain==='land'&&landRegionAt(this.mapId,unit.x,unit.y)===region&&!this.buildings.some(building=>building.id===unit.targetId&&building.type==='hq'&&building.hp>0&&!this.isAlly(building.team,team)))})).filter(group=>group.units.length>0&&group.region!==targetRegion)
    const sourceGroup=troopsByRegion.sort((a,b)=>b.units.length-a.units.length||(a.region===homeRegion?-1:b.region===homeRegion?1:a.region-b.region))[0]
    // A loaded ship must finish its delivery even when it carries the last
    // assault group. An empty ship must also process pending boarders so a
    // stale shore reservation can be kept or released before source selection.
    // If neither cargo nor an available army group remains, retire the empty
    // transport job completely; otherwise `move()` can keep following an old
    // A* route after the visible target was cleared, leaving the ship marked
    // as an army hull and unavailable to the resource ferry planner.
    if(!sourceGroup&&!cargo.length&&!pendingBoarders.length){
      ship.target=null
      delete ship.aiTransportDestinationRegion
      delete ship.aiArmyTransport
      this.movementRoutes.delete(ship.id);this.movementProgress.delete(ship.id);this.movementRetryAt.delete(ship.id);this.movementCoastEscape.delete(ship.id)
      return
    }
    ship.aiArmyTransport=true
    const sourceRegion=sourceGroup?.region??homeRegion
    const center={x:WORLD.width/2,y:WORLD.height/2}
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
    const fallbackTransportMargin=Math.max(80,Math.floor(transportMargin*.6))
    const radialSeaApproach=(region:number,toward:Point,margin:number):Point|null=>{
      const island=MAPS.isles.islands[region]
      if(!island)return null
      let dx=(toward.x-island.x)/island.rx,dy=(toward.y-island.y)/island.ry,length=Math.hypot(dx,dy)
      if(!length){dx=1;dy=0;length=1}
      const minimumClearance=Math.max(80,margin),baseRadius=1+minimumClearance/Math.min(island.rx,island.ry)
      for(let attempt=0;attempt<12;attempt++){
        const radius=baseRadius+attempt*.12,candidate={x:clamp(island.x+dx/length*island.rx*radius,25,WORLD.width-25),y:clamp(island.y+dy/length*island.ry*radius,25,WORLD.height-25)}
        if(!isLandAt(this.mapId,candidate.x,candidate.y)&&coastDistance(this.mapId,candidate.x,candidate.y)>=minimumClearance)return candidate
      }
      return null
    }
    const plannedPassengers=cargo.length?[...cargo,...pendingBoarders]:pendingBoarders.length?pendingBoarders:[...(sourceGroup?.units??[])].sort((a,b)=>D(ship,a)-D(ship,b)||a.id-b.id).slice(0,TRANSPORT_CAPACITY)
    let passengerTypes=plannedPassengers.slice(0,TRANSPORT_CAPACITY).map(unit=>unit.type)
    const sourceSea=coastalPointForIsland(this.mapId,sourceRegion,MAPS.isles.islands[targetRegion],'sea',transportMargin)??radialSea(sourceRegion,MAPS.isles.islands[targetRegion],transportMargin)
    // Keep the central waypoint only when the straight water corridor is
    // blocked; otherwise it needlessly sends same-side island assaults away
    // from their destination before the A* navigator can do its work.
    const armyFleet=transports.filter(unit=>unit.aiArmyTransport).sort((a,b)=>a.id-b.id)
    const fleetLane=armyFleet.findIndex(unit=>unit.id===ship.id)
    const stalledRoute=this.movementRetryAt.get(ship.id)
    // The stored retry goal can be an earlier leg or intermediate waypoint
    // after the AI retargets the same enemy island. Treat an expired retry as
    // a failed approach when the strategic destination is unchanged, even if
    // that lower-level point no longer equals the current `ship.target`.
    const retryStalledWaypoint=Boolean(ship.target&&stalledRoute&&this.tick>=stalledRoute.tick&&(D(stalledRoute.goal,ship.target)<=48||ship.aiTransportDestinationRegion===targetRegion))
    if(retryStalledWaypoint){ship.target=null;this.movementRetryAt.delete(ship.id)}
    let primaryLanding=this.safeTransportLanding(targetRegion,MAPS.isles.islands[sourceRegion],80,team,passengerTypes)
    if(!primaryLanding&&cargo.length&&pendingBoarders.length){
      // A last seat reserved for a shore boarder must not strand an already
      // loaded assault force when no safe four-unit formation fits this
      // shoreline. Deliver the cargo first and release the boarder for the
      // next pickup cycle; the full passenger formation is still preferred.
      const cargoLanding=this.safeTransportLanding(targetRegion,MAPS.isles.islands[sourceRegion],80,team,cargo.map(unit=>unit.type))
      if(cargoLanding){
        for(const unit of pendingBoarders){
          unit.boardTargetId=null;unit.target=null;unit.targetId=null
          this.movementRoutes.delete(unit.id);this.movementProgress.delete(unit.id);this.movementRetryAt.delete(unit.id);this.movementCoastEscape.delete(unit.id)
        }
        pendingBoarders=[]
        passengerTypes=cargo.map(unit=>unit.type)
        primaryLanding=cargoLanding
      }
    }
    const primaryCoastalSea=primaryLanding?coastalPointForIsland(this.mapId,targetRegion,primaryLanding,'sea',transportMargin):null
    const primaryFallbackSea=primaryLanding?(coastalPointForIsland(this.mapId,targetRegion,primaryLanding,'sea',fallbackTransportMargin)??radialSeaApproach(targetRegion,primaryLanding,fallbackTransportMargin)):null
    const primaryRadialSea=primaryLanding?radialSea(targetRegion,primaryLanding,transportMargin):null
    const primarySea=primaryCoastalSea??primaryFallbackSea??(primaryLanding&&primaryRadialSea&&D(primaryLanding,primaryRadialSea)<=220?primaryRadialSea:null)
    const approachFallback=!primarySea?(()=>{
      const island=MAPS.isles.islands[targetRegion]
      for(let spoke=0;spoke<8;spoke++){
        const angle=spoke*Math.PI/4,toward={x:island.x+Math.cos(angle)*island.rx*2,y:island.y+Math.sin(angle)*island.ry*2},candidate=this.safeTransportLanding(targetRegion,toward,80,team,passengerTypes),approach=candidate?(coastalPointForIsland(this.mapId,targetRegion,candidate,'sea',transportMargin)??radialSeaApproach(targetRegion,candidate,transportMargin)??coastalPointForIsland(this.mapId,targetRegion,candidate,'sea',fallbackTransportMargin)??radialSeaApproach(targetRegion,candidate,fallbackTransportMargin)):null
        if(candidate&&approach)return{landing:candidate,approach}
      }
      return null
    })():null
    const retryLanding=retryStalledWaypoint&&stalledRoute?(()=>{
      const island=MAPS.isles.islands[targetRegion],lanePhase=Math.floor(Math.max(0,fleetLane)*8/Math.max(1,armyFleet.length)),phase=(Math.floor(stalledRoute.tick/10)+lanePhase)%8
      for(let offset=0;offset<8;offset++){
        const angle=((phase+offset)%8)*Math.PI/4,toward={x:island.x+Math.cos(angle)*island.rx*2,y:island.y+Math.sin(angle)*island.ry*2},candidate=this.safeTransportLanding(targetRegion,toward,80,team,passengerTypes)
        const approach=candidate?(coastalPointForIsland(this.mapId,targetRegion,candidate,'sea',transportMargin)??radialSeaApproach(targetRegion,candidate,transportMargin)??coastalPointForIsland(this.mapId,targetRegion,candidate,'sea',fallbackTransportMargin)??radialSeaApproach(targetRegion,candidate,fallbackTransportMargin)):null
        if(candidate&&approach&&(!primaryLanding||D(candidate,primaryLanding)>96))return candidate
      }
      return null
    })():null
    const landing=retryLanding??(primarySea?primaryLanding:approachFallback?.landing)??primaryLanding,targetSea=retryLanding?(coastalPointForIsland(this.mapId,targetRegion,retryLanding,'sea',transportMargin)??radialSeaApproach(targetRegion,retryLanding,transportMargin)??coastalPointForIsland(this.mapId,targetRegion,retryLanding,'sea',fallbackTransportMargin)??radialSeaApproach(targetRegion,retryLanding,fallbackTransportMargin)):primarySea??approachFallback?.approach??null
    const routePoint=(destination:Point)=>{
      if(retryStalledWaypoint||hasSafeSeaCorridor(this.mapId,ship,destination,transportMargin))return destination
      const safePoint=(point:Point)=>!isLandAt(this.mapId,point.x,point.y)&&coastDistance(this.mapId,point.x,point.y)>=Math.max(170,transportMargin)
      if(armyFleet.length<2)return D(ship,center)<=220||!safePoint(center)||!hasSafeSeaCorridor(this.mapId,ship,center,transportMargin)?destination:center
      const dx=center.x-ship.x,dy=center.y-ship.y,length=Math.hypot(dx,dy)||1,side=fleetLane===0?-1:1
      const detour={x:center.x-dy/length*side*190,y:center.y+dx/length*side*190}
      const safeDetour=safePoint(detour)&&hasSafeSeaCorridor(this.mapId,ship,detour,transportMargin)
      const safeCenter=safePoint(center)&&hasSafeSeaCorridor(this.mapId,ship,center,transportMargin)
      const waypoint=safeDetour?detour:safeCenter?center:null
      // A clear destination is useless if the straight leg to an invented
      // fleet waypoint crosses an island. In that case let move() plan the
      // complete sea route to the actual landing approach.
      return !waypoint||D(ship,waypoint)<=110?destination:waypoint
    }
    const nearestIsland=(point:Point)=>this.nearestIslandRegion(point)
    const islandRouteDistance=(point:Point)=>{const island=MAPS.isles.islands[nearestIsland(point)??0];return Math.abs(Math.hypot((point.x-island.x)/island.rx,(point.y-island.y)/island.ry)-1)}
    let hasPendingBoarders=pendingBoarders.length>0
    if(hasPendingBoarders){
      const pickupRegion=landRegionAt(this.mapId,pendingBoarders[0].x,pendingBoarders[0].y)
      const boardersSharePickup=pickupRegion>=0&&pendingBoarders.every(unit=>landRegionAt(this.mapId,unit.x,unit.y)===pickupRegion)
      const atPickupCoast=boardersSharePickup&&nearestIsland(ship)===pickupRegion&&coastDistance(this.mapId,ship.x,ship.y)<160
      const enrouteToPickup=boardersSharePickup&&ship.target!==null&&nearestIsland(ship.target)===pickupRegion
      if(atPickupCoast){
        // Keep the assigned shore waypoint while any reserved boarders are
        // still on foot, whether the first passenger has boarded yet or not.
        // Otherwise the ordinary source-group planner can replace the pickup
        // route before the assigned formation reaches the hull.
        ship.target=cargo.length?null:{x:ship.x,y:ship.y}
        delete ship.aiTransportDestinationRegion
        this.movementRoutes.delete(ship.id);this.movementProgress.delete(ship.id);this.movementRetryAt.delete(ship.id);this.movementCoastEscape.delete(ship.id)
        return
      }
      if(cargo.length&&enrouteToPickup&&!atPickupCoast)return
      if(!atPickupCoast&&!enrouteToPickup){
        // If the ship has already left its pickup island, release stranded
        // boarders so a later AI turn can assign them to another transport trip.
        for(const unit of pendingBoarders){
          unit.boardTargetId=null;unit.target=null;unit.targetId=null
          this.movementRoutes.delete(unit.id);this.movementProgress.delete(unit.id);this.movementRetryAt.delete(unit.id);this.movementCoastEscape.delete(unit.id)
        }
        hasPendingBoarders=false
        if(!cargo.length){
          // An empty ship that missed its pickup must abandon the stale
          // destination and sail back toward the troops it just released.
          ship.target=null
          delete ship.aiTransportDestinationRegion
          this.movementRoutes.delete(ship.id);this.movementProgress.delete(ship.id);this.movementRetryAt.delete(ship.id);this.movementCoastEscape.delete(ship.id)
        }
      }
    }
    if(!landing)return
    if(!cargo.length&&!hasPendingBoarders&&ship.target){
      const pickupIsland=islandRouteDistance(ship.target)<.55?nearestIsland(ship.target):undefined
      if(pickupIsland!==undefined&&pickupIsland!==sourceRegion&&!(coastDistance(this.mapId,ship.x,ship.y)<150&&nearestIsland(ship)===sourceRegion)){
        // An empty army ship can have been sailing to a pickup island that no
        // longer has the largest available force. Retarget it to the current
        // source group and discard navigation state from the obsolete pickup.
        ship.target=null
        delete ship.aiTransportDestinationRegion
        this.movementRoutes.delete(ship.id);this.movementProgress.delete(ship.id);this.movementRetryAt.delete(ship.id);this.movementCoastEscape.delete(ship.id)
      }
    }
    if(cargo.length){
      // A different enemy HQ can become the strategic target while the
      // transport is already sailing (for example, the previous HQ was
      // destroyed by another team). Keep the army ship's destination region
      // with its route so the next AI turn can replace a now-obsolete island
      // waypoint instead of unloading the assault force on an empty island.
      const currentTargetIsland=ship.target?nearestIsland(ship.target):undefined
      const staleIslandTarget=Boolean(ship.target&&islandRouteDistance(ship.target)<.55&&currentTargetIsland!==targetRegion&&!(coastDistance(this.mapId,ship.x,ship.y)<150&&currentTargetIsland===sourceRegion))
      if(ship.aiTransportDestinationRegion!==targetRegion||staleIslandTarget){
        ship.aiTransportDestinationRegion=targetRegion
        ship.target=null
        // A strategic island retarget invalidates every local navigation
        // retry as well as the visible waypoint. Otherwise a retry recorded
        // for the previous leg can survive beside a new center/destination
        // target and make the transport spend another retry cycle on stale
        // route state after the enemy HQ changes.
        this.movementRoutes.delete(ship.id);this.movementProgress.delete(ship.id);this.movementRetryAt.delete(ship.id);this.movementCoastEscape.delete(ship.id)
      }
      if(D(ship,landing)<=220&&this.unloadTransport(ship.id,landing.x,landing.y,team,targetRegion)){
        delete ship.aiTransportDestinationRegion
        const assaultReady=this.aiShouldAssault(team)
        const targetDistance=D(target,landing),contactStandOff=320,forwardPoint=targetDistance>contactStandOff?{x:target.x-(target.x-landing.x)/targetDistance*contactStandOff,y:target.y-(target.y-landing.y)/targetDistance*contactStandOff}:landing,forward=groundPoint(this.mapId,forwardPoint,50),bearing=Math.atan2(target.y-landing.y,target.x-landing.x),offset={x:Math.cos(bearing)*42,y:Math.sin(bearing)*42},patrolOrigin=groundPoint(this.mapId,{x:forward.x-offset.x,y:forward.y-offset.y},30),patrolDestination=groundPoint(this.mapId,{x:forward.x+offset.x,y:forward.y+offset.y},30)
        for(const passenger of cargo){
          if(earlyScout&&!assaultReady){passenger.targetId=null;passenger.patrol={origin:patrolOrigin,destination:patrolDestination,towardDestination:true};passenger.target={...patrolDestination};passenger.behavior='patrol'}
          else{passenger.targetId=assaultReady?target.id:null;passenger.target=assaultReady?null:{x:passenger.x,y:passenger.y};passenger.behavior='attack';delete passenger.patrol}
          passenger.attackMove=false;delete passenger.guardPoint
        }
        return
      }
      if(ship.target)return
      if(!targetSea)return
      if(D(ship,targetSea)>220&&coastDistance(this.mapId,ship.x,ship.y)<150){
        const region=nearestIsland(ship)
        // A hull close to the source island cannot safely take the direct
        // cross-water leg yet: the corridor check correctly rejects the
        // shoreline segment, but routing straight to the destination then
        // falls back to the map center. First clear the source coast into
        // open water; the facing shoreline point is too close to satisfy this
        // branch's 150-unit clearance gate and would be assigned repeatedly.
        ship.target=region===sourceRegion?radialSea(sourceRegion,ship,180):region===homeRegion?radialSea(homeRegion,ship,180):routePoint(targetSea)
      }
      else if(D(ship,targetSea)>220)ship.target=routePoint(targetSea)
      else ship.target=targetSea
      return
    }
    if(nearestIsland(ship)!==sourceRegion||coastDistance(this.mapId,ship.x,ship.y)>160){
      if(ship.target)return
      if(coastDistance(this.mapId,ship.x,ship.y)<150){const region=nearestIsland(ship);ship.target=region===sourceRegion?radialSea(sourceRegion,ship,180):routePoint(sourceSea)}
      else ship.target=routePoint(sourceSea)
      return
    }
    delete ship.aiTransportDestinationRegion
    const remainingBoarderCount=this.units.filter(unit=>unit.boardTargetId===ship.id&&unit.embarkedOn===null).length
    const availableSeats=Math.max(0,TRANSPORT_CAPACITY-remainingBoarderCount)
    const passengers=(sourceGroup?.units??[]).sort((a,b)=>D(ship,a)-D(ship,b)||a.id-b.id).slice(0,availableSeats)
    for(const passenger of passengers){passenger.boardTargetId=ship.id;passenger.target=null;passenger.targetId=null;passenger.attackMove=false;passenger.behavior='attack';delete passenger.patrol;delete passenger.guardPoint;delete passenger.demolishTarget}
    if(remainingBoarderCount||passengers.length)ship.target=null
  }
  private aiExpandIsland(team:Team,workers:UnitState[],resourceTargets:Map<number,Resource>=new Map()){
    if(this.mapId!=='isles')return
    const activeWorkers=workers.filter(u=>u.hp>0&&u.embarkedOn===null&&u.boardTargetId===null&&!u.buildingId&&!u.healer&&u.shelteredIn===undefined&&u.aiRecoveryBuildingId===undefined)
    const preferredFor=(worker:UnitState)=>resourceTargets.get(worker.id)??worker.aiResourceTarget??'food'
    const transports=this.units.filter(unit=>unit.team===team&&unit.type==='transport'&&unit.hp>0&&unit.embarkedOn===null).sort((a,b)=>a.id-b.id)
    // A resource transport can be promoted to the army role while its worker
    // delivery or pickup is still in flight. Keep servicing a live worker
    // pickup reservation even when the hull also carries soldiers; otherwise
    // aiExpandIsland skips the army hull and leaves the reserved worker with
    // no route back to the ship. A worker-only cargo delivery remains eligible
    // for the same handoff when there are no shore reservations yet.
    const workerTrip=transports.find(transport=>this.units.some(unit=>unit.team===team&&unit.type==='worker'&&unit.boardTargetId===transport.id&&unit.embarkedOn===null))??transports.find(transport=>{
      const passengers=this.units.filter(unit=>unit.team===team&&(unit.embarkedOn===transport.id||unit.boardTargetId===transport.id&&unit.embarkedOn===null))
      return passengers.length>0&&passengers.every(unit=>unit.type==='worker')
    })
    const ship=workerTrip??transports.find(unit=>!unit.aiArmyTransport)
    if(!ship)return
    const cargo=this.units.filter(u=>u.embarkedOn===ship.id)
    if(!cargo.length&&ship.aiTransportDestinationRegion!==undefined)delete ship.aiTransportDestinationRegion
    let pendingBoarders=this.units.filter(u=>u.boardTargetId===ship.id&&u.embarkedOn===null).length
    const hqHome=this.buildings.find(building=>building.team===team&&building.type==='hq'&&building.hp>0)
    const footholdHomeRegion=hqHome?landRegionAt(this.mapId,hqHome.x,hqHome.y):-1
    const unfinishedFoothold=this.buildings.filter(building=>building.team===team&&building.type==='outpost'&&building.hp>0&&building.progress<1&&landRegionAt(this.mapId,building.x,building.y)!==footholdHomeRegion).sort((a,b)=>a.id-b.id)[0]
    const unfinishedFootholdRegion=unfinishedFoothold?landRegionAt(this.mapId,unfinishedFoothold.x,unfinishedFoothold.y):-1
    // A worker transport must finish an existing remote foothold even when
    // that island has no node matching the workers' resource assignment.
    // Resource destination scoring is not a prerequisite for construction.
    const shipTargetRegion=ship.target?landRegionAt(this.mapId,ship.target.x,ship.target.y):-1
    const staleFootholdTarget=shipTargetRegion>=0&&unfinishedFootholdRegion>=0&&shipTargetRegion!==unfinishedFootholdRegion
    if(cargo.length&&pendingBoarders===0&&cargo.every(unit=>unit.type==='worker')&&unfinishedFootholdRegion>=0&&(ship.aiTransportDestinationRegion!==unfinishedFootholdRegion||staleFootholdTarget)){
      ship.aiTransportDestinationRegion=unfinishedFootholdRegion
      ship.target=null
      // A strategic destination change invalidates the old resource-trip
      // navigation too; otherwise a stale route or retry can keep steering
      // the worker transport toward the previous island.
      this.movementRoutes.delete(ship.id);this.movementProgress.delete(ship.id);this.movementRetryAt.delete(ship.id);this.movementCoastEscape.delete(ship.id)
    }
    const liveTransports=this.units.filter(unit=>unit.team===team&&unit.type==='transport'&&unit.hp>0)
    const hasArmyToTransport=this.units.some(unit=>unit.team===team&&unit.hp>0&&unit.type!=='worker'&&unit.type!=='priest'&&!unit.healer&&UNIT[unit.type].domain==='land'&&unit.embarkedOn===null&&!unit.buildingId)||this.buildings.some(building=>building.team===team&&building.hp>0&&building.queue.some(item=>item.type!=='worker'&&item.type!=='priest'&&UNIT[item.type].domain==='land'))
    const needsSoloArmyTransport=this.aiShouldAssault(team)&&liveTransports.length===1&&!liveTransports.some(unit=>unit.aiArmyTransport)&&hasArmyToTransport
    // A targetless empty hull has no live trip to preserve. Old A* route or
    // retry state must not keep it busy after its previous job was abandoned.
    // When land forces exist, hand that hull to the army planner; otherwise
    // let the worker ferry planner use it for island resource and outpost work.
    if(!cargo.length&&!pendingBoarders&&ship.aiTransportDestinationRegion===undefined&&!ship.target){
      this.movementRoutes.delete(ship.id);this.movementProgress.delete(ship.id);this.movementRetryAt.delete(ship.id);this.movementCoastEscape.delete(ship.id)
      if(needsSoloArmyTransport)return
    }
    let availableSeats=Math.max(0,TRANSPORT_CAPACITY-cargo.length-pendingBoarders)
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
    const hasOutpost=(region:number)=>this.buildings.some(building=>building.team===team&&building.type==='outpost'&&building.hp>0&&landRegionAt(this.mapId,building.x,building.y)===region)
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
        const needsOutpost=this.buildings.some(building=>building.team===team&&building.type==='outpost'&&building.hp>0&&building.progress<1&&landRegionAt(this.mapId,building.x,building.y)===region)
        return {region,served,score:served*100-overload*35+Math.min(room,6)*12+(needsOutpost?1000:0),node,distance:node?D(ship,node):Infinity}
      }).filter(destination=>destination.node&&destination.served>0).sort((a,b)=>b.score-a.score||a.distance-b.distance||a.region-b.region)[0]?.node
    }
    const landingForShip=(region:number)=>{
      const island=MAPS.isles.islands[region]
      if(!island)return null
      // The generic shoreline helper may snap to a nearer neighboring island.
      // Keep resource returns and deliveries on the explicitly selected region.
      const passengers=cargo.length?cargo.map(unit=>unit.type):Array(TRANSPORT_CAPACITY).fill('worker')
      return this.safeTransportLanding(region,ship,50,team,passengers)
    }
    const radialSeaApproach=(region:number,toward:Point,margin:number):Point|null=>{
      const island=MAPS.isles.islands[region]
      if(!island)return null
      let dx=(toward.x-island.x)/island.rx,dy=(toward.y-island.y)/island.ry,length=Math.hypot(dx,dy)
      if(!length){dx=1;dy=0;length=1}
      // Worker pickup needs a navigable ship-center waypoint. An 80-unit
      // floor strands ferries on narrow/coastal islands where the transport's
      // legal 60-unit hull clearance is the closest open water; heading-aware
      // movement still prevents the hull crossing onto land.
      const minimumClearance=Math.max(45,margin),baseRadius=1+minimumClearance/Math.min(island.rx,island.ry)
      for(let attempt=0;attempt<12;attempt++){
        const radius=baseRadius+attempt*.12,candidate={x:clamp(island.x+dx/length*island.rx*radius,25,WORLD.width-25),y:clamp(island.y+dy/length*island.ry*radius,25,WORLD.height-25)}
        if(!isLandAt(this.mapId,candidate.x,candidate.y)&&coastDistance(this.mapId,candidate.x,candidate.y)>=minimumClearance)return candidate
      }
      return null
    }
    const seaApproachForShip=(region:number,landing:Point=ship,skipDirect=false,exclude?:Point)=>{
      const margin=navalApproachMargin('transport'),direct=skipDirect?null:coastalPointForIsland(this.mapId,region,landing,'sea',margin)
      if(direct&&(!exclude||D(direct,exclude)>48))return direct
      // Boarding workers does not require a safe four-passenger landing
      // formation. If the shoreline landing search has no room on a crowded
      // island, still give the ferry a clear offshore pickup point beside the
      // reserved workers; otherwise it can remain near the coast with no
      // target while those workers stay just outside boarding range.
      const pickupApproach=radialSeaApproach(region,landing,margin)
      if(pickupApproach&&(!exclude||D(pickupApproach,exclude)>48))return pickupApproach
      // A legal passenger landing can still have no matching outer-water
      // waypoint when its shoreline segment is blocked by terrain or another
      // island. Search the same island around its perimeter before leaving the
      // worker ferry with cargo, reservations, and no route to follow.
      const island=MAPS.isles.islands[region]
      if(!island)return null
      const passengers=cargo.length?cargo.map(unit=>unit.type):Array(TRANSPORT_CAPACITY).fill('worker')
      const phase=Math.floor(this.tick/20+ship.id)%8
      for(let offset=0;offset<8;offset++){
        const angle=((phase+offset)%8)*Math.PI/4,toward={x:island.x+Math.cos(angle)*island.rx*2,y:island.y+Math.sin(angle)*island.ry*2},candidate=this.safeTransportLanding(region,toward,50,team,passengers),fallbackMargin=Math.max(80,Math.floor(margin*.6)),approach=candidate?(coastalPointForIsland(this.mapId,region,candidate,'sea',margin)??radialSeaApproach(region,candidate,margin)??coastalPointForIsland(this.mapId,region,candidate,'sea',fallbackMargin)??radialSeaApproach(region,candidate,fallbackMargin)):null
        if(candidate&&approach&&(!exclude||D(approach,exclude)>48))return approach
      }
      return null
    }
    const needsCenterTransit=(target:Point)=>D(ship,target)>1400
    const centerTransitPoint={x:WORLD.width/2,y:WORLD.height/2}
    if(cargo.length){
      const reservedWorkers=this.units.filter(unit=>unit.team===team&&unit.type==='worker'&&unit.boardTargetId===ship.id&&unit.embarkedOn===null)
      if(reservedWorkers.length){
        const pickupRegion=landRegionAt(this.mapId,reservedWorkers[0].x,reservedWorkers[0].y),boardersSharePickup=pickupRegion>=0&&reservedWorkers.every(unit=>landRegionAt(this.mapId,unit.x,unit.y)===pickupRegion),workerRetryExpired=reservedWorkers.some(worker=>{const retry=this.movementRetryAt.get(worker.id);return Boolean(retry&&this.tick>=retry.tick)}),workerRouteFailed=reservedWorkers.some(worker=>this.movementRetryAt.has(worker.id)),atPickupCoast=boardersSharePickup&&!workerRouteFailed&&this.nearestIslandRegion(ship)===pickupRegion&&coastDistance(this.mapId,ship.x,ship.y)<160&&reservedWorkers.every(worker=>D(ship,worker)<=230)
        const releaseReservations=()=>{
          for(const worker of reservedWorkers){worker.boardTargetId=null;worker.target=null;worker.targetId=null;this.movementRoutes.delete(worker.id);this.movementProgress.delete(worker.id);this.movementRetryAt.delete(worker.id);this.movementCoastEscape.delete(worker.id)}
          pendingBoarders=this.units.filter(unit=>unit.boardTargetId===ship.id&&unit.embarkedOn===null).length
          availableSeats=Math.max(0,TRANSPORT_CAPACITY-cargo.length-pendingBoarders)
          ship.target=null;delete ship.aiTransportDestinationRegion
          this.movementRoutes.delete(ship.id);this.movementProgress.delete(ship.id);this.movementRetryAt.delete(ship.id);this.movementCoastEscape.delete(ship.id)
        }
        if(!boardersSharePickup)releaseReservations()
        if(boardersSharePickup&&!atPickupCoast){
          const retry=this.movementRetryAt.get(ship.id),retryMatchesTarget=Boolean(ship.target&&retry&&D(retry.goal,ship.target)<=48),retryExpired=retryMatchesTarget&&this.tick>=retry!.tick,replanPickup=retryExpired||workerRetryExpired||(workerRouteFailed&&ship.target===null),pickup=seaApproachForShip(pickupRegion,reservedWorkers[0],replanPickup,replanPickup?ship.target??undefined:undefined)
          if(pickup){
            // Any live waypoint on the reserved pickup island remains the
            // active route until that exact waypoint's retry expires. The
            // radial fallback can select a different shoreline sample on a
            // later AI tick; comparing it to the previous sample would clear
            // navigation every turn and strand cargo plus boarding workers.
            const keepsPickupRoute=ship.target!==null&&this.nearestIslandRegion(ship.target)===pickupRegion&&!replanPickup
            if(!keepsPickupRoute){
              delete ship.aiTransportDestinationRegion
              this.movementRoutes.delete(ship.id);this.movementProgress.delete(ship.id);this.movementRetryAt.delete(ship.id);this.movementCoastEscape.delete(ship.id)
              ship.target=pickup
            }
            return
          }
          if(workerRetryExpired||(workerRouteFailed&&ship.target===null)){
            // Keep the shore reservation when the hull cannot find a fresh
            // legal approach yet. The failed worker route will rotate again
            // on its own retry; dropping the reservation here strands cargo.
            ship.target=null
            delete ship.aiTransportDestinationRegion
            this.movementRoutes.delete(ship.id);this.movementProgress.delete(ship.id);this.movementRetryAt.delete(ship.id);this.movementCoastEscape.delete(ship.id)
            return
          }
          releaseReservations()
        }
        if(atPickupCoast){
          // Reaching the pickup approach must clear the approach waypoint and
          // keep the hull available until every reserved worker boards. If the
          // waypoint remains set, the later `if(ship.target)return` treats the
          // completed leg as active forever and cargo plus boarders stall.
          ship.target=null;delete ship.aiTransportDestinationRegion
          this.movementRoutes.delete(ship.id);this.movementProgress.delete(ship.id);this.movementRetryAt.delete(ship.id);this.movementCoastEscape.delete(ship.id)
          return
        }
      }
      const home=this.buildings.find(building=>building.team===team&&building.type==='hq')
      if(needsSoloArmyTransport&&home&&unfinishedFootholdRegion<0&&cargo.every(unit=>unit.type==='worker')){
        const homeRegion=landRegionAt(this.mapId,home.x,home.y)
        // A lone resource hull cannot finish a remote worker trip and then
        // carry the army before the match stalls. Return its workers home as
        // soon as the assault gate opens, then let aiTransportAssault claim
        // the empty ship for the waiting land force.
        if(homeRegion>=0&&ship.aiTransportDestinationRegion!==homeRegion){ship.aiTransportDestinationRegion=homeRegion;ship.target=null}
      }
      if(ship.aiTransportDestinationRegion!==undefined){
        const destinationRegion=ship.aiTransportDestinationRegion,island=MAPS.isles.islands[destinationRegion],landing=landingForShip(destinationRegion)
        if(!island||!landing){delete ship.aiTransportDestinationRegion;return}
        let approach=seaApproachForShip(destinationRegion,landing)
        const onCenterTransit=Boolean(ship.target&&D(ship.target,centerTransitPoint)<1)
        // Long island crossings can use the map center as a safe-water
        // waypoint. Once that leg is complete, release it and start the
        // actual island approach; otherwise the persistent target causes the
        // ferry to keep treating the midpoint as its final destination.
        if(onCenterTransit&&D(ship,centerTransitPoint)<=220){
          ship.target=null
          this.movementRoutes.delete(ship.id);this.movementProgress.delete(ship.id);this.movementRetryAt.delete(ship.id);this.movementCoastEscape.delete(ship.id)
        }else if(onCenterTransit){
          const progress=this.movementProgress.get(ship.id),coastEscape=this.movementCoastEscape.get(ship.id)
          const centerRetry=this.movementRetryAt.get(ship.id),centerRetryExpired=Boolean(centerRetry&&D(centerRetry.goal,centerTransitPoint)<48&&this.tick>=centerRetry.tick),coastStalled=Boolean(coastEscape&&this.tick-coastEscape.tick>=180)
          if(centerRetryExpired||progress&&this.tick-progress.lastProgressTick>=180||coastStalled){
            // The center waypoint is only a detour. If the hull has failed to
            // make route progress for nine seconds, or remains in coastal
            // escape without a progress record, hand navigation to the real
            // island approach so A* can solve the complete remaining crossing.
            // If no safe approach is available this tick, clear the dead
            // waypoint but retain the destination region; the next AI pass
            // retries shoreline selection instead of following stale water.
            ship.target=approach?{...approach}:null
            this.movementRoutes.delete(ship.id);this.movementProgress.delete(ship.id);this.movementRetryAt.delete(ship.id);this.movementCoastEscape.delete(ship.id)
          }
        }
        if(ship.target&&!onCenterTransit){
          const progress=this.movementProgress.get(ship.id),retry=this.movementRetryAt.get(ship.id),coastEscape=this.movementCoastEscape.get(ship.id),retryExpired=Boolean(retry&&D(retry.goal,ship.target)<48&&this.tick>=retry.tick),stalled=Boolean(progress&&this.tick-progress.lastProgressTick>=180),coastStalled=Boolean(coastEscape&&this.tick-coastEscape.tick>=180)
          if(retryExpired||stalled||coastStalled){
            const oldTarget={...ship.target},alternate=seaApproachForShip(destinationRegion,landing,true,oldTarget)
            approach=alternate
            if(alternate)ship.target={...alternate}
            else ship.target=null
            this.movementRoutes.delete(ship.id);this.movementProgress.delete(ship.id);this.movementRetryAt.delete(ship.id);this.movementCoastEscape.delete(ship.id)
          }
        }
        if(D(ship,landing)>220){if(ship.target)return;if(!approach)return;ship.target=approach;return}
        if(this.unloadTransport(ship.id,landing.x,landing.y,team,destinationRegion)){
          delete ship.aiTransportDestinationRegion
          const destinationRegion=landRegionAt(this.mapId,landing.x,landing.y)
          if(destinationRegion>=0&&!this.buildings.some(building=>building.team===team&&building.type==='outpost'&&building.hp>0&&building.progress>=1&&landRegionAt(this.mapId,building.x,building.y)===destinationRegion)){
            const site=this.islandLandSite(destinationRegion,{x:island.x+70,y:island.y+30},BUILDING.outpost.radius+18)
            if(site)this.aiBuildBuilding(team,'outpost',site)
          }
        }
        return
      }
      if(ship.target)return
      const originRegion=nearby?.region??MAPS.isles.islands.map((island,index)=>({index,distance:D(ship,island)})).sort((a,b)=>a.distance-b.distance)[0]?.index??(home?landRegionAt(this.mapId,home.x,home.y):-1)
      const pending=this.units.filter(unit=>unit.boardTargetId===ship.id&&unit.embarkedOn===null)
      const destination=chooseDestination([...cargo,...pending,...(nearby?.intended??[])],originRegion)
      const returnCargoToHome=()=>{
        if(!home)return
        const homeRegion=landRegionAt(this.mapId,home.x,home.y),landing=landingForShip(homeRegion)
        if(!landing)return
        ship.aiTransportDestinationRegion=homeRegion
        const homeSea=seaApproachForShip(homeRegion,landing)
        if(D(ship,landing)>220){if(!homeSea)return;ship.target=needsCenterTransit(homeSea)?centerTransitPoint:homeSea}
        else this.unloadTransport(ship.id,landing.x,landing.y,team,homeRegion)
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
            const targetRegion=landRegionAt(this.mapId,destination.x,destination.y)
            const target=seaApproachForShip(targetRegion)
            const sourceIsland=MAPS.isles.islands[nearby.region],targetIsland=MAPS.isles.islands[targetRegion]
            if(!target)return
            ship.aiTransportDestinationRegion=targetRegion
            ship.target=needsCenterTransit(target)||Boolean(sourceIsland&&targetIsland&&Math.abs(sourceIsland.y-targetIsland.y)>500&&!hasSafeSeaCorridor(this.mapId,ship,target,navalApproachMargin('transport')))?centerTransitPoint:target
          }
          if(cargo.length>=tripSize&&pendingBoarders===0&&passengers.length===0&&!ship.target)returnCargoToHome()
          return
        }
      }
      const targetRegion=landRegionAt(this.mapId,destination.x,destination.y),landing=landingForShip(targetRegion)
      if(!landing)return
      if(D(ship,landing)>220){const approach=seaApproachForShip(targetRegion,landing);if(!approach)return;ship.aiTransportDestinationRegion=targetRegion;ship.target=needsCenterTransit(approach)?centerTransitPoint:approach;return}
      if(this.unloadTransport(ship.id,landing.x,landing.y,team,targetRegion)){
        const destinationRegion=landRegionAt(this.mapId,landing.x,landing.y)
        if(destinationRegion>=0&&!this.buildings.some(b=>b.team===team&&b.type==='outpost'&&b.hp>0&&b.progress>=1&&landRegionAt(this.mapId,b.x,b.y)===destinationRegion)){
          const site=this.islandLandSite(destinationRegion,{x:destination.x+70,y:destination.y+30},BUILDING.outpost.radius+18)
          if(site)this.aiBuildBuilding(team,'outpost',site)
        }
      }
      return
    }
    // A lost or unloaded worker ferry can still have live shore reservations.
    // Route those workers first; otherwise the generic resource/assault route
    // below can keep the empty hull sailing elsewhere while the passengers
    // remain assigned to a ship that never comes back.
    const reservedWorkers=this.units.filter(unit=>unit.team===team&&unit.type==='worker'&&unit.boardTargetId===ship.id&&unit.embarkedOn===null).sort((a,b)=>a.id-b.id)
    if(reservedWorkers.length){
      const pickupRegion=landRegionAt(this.mapId,reservedWorkers[0].x,reservedWorkers[0].y)
      if(pickupRegion<0){
        for(const worker of reservedWorkers){worker.boardTargetId=null;worker.target=null;worker.targetId=null;this.movementRoutes.delete(worker.id);this.movementProgress.delete(worker.id);this.movementRetryAt.delete(worker.id);this.movementCoastEscape.delete(worker.id)}
      }else{
        for(const worker of reservedWorkers)if(landRegionAt(this.mapId,worker.x,worker.y)!==pickupRegion){worker.boardTargetId=null;worker.target=null;worker.targetId=null;this.movementRoutes.delete(worker.id);this.movementProgress.delete(worker.id);this.movementRetryAt.delete(worker.id);this.movementCoastEscape.delete(worker.id)}
        const pickupWorkers=reservedWorkers.filter(worker=>worker.boardTargetId===ship.id)
        if(pickupWorkers.length){
          const atPickupCoast=this.nearestIslandRegion(ship)===pickupRegion&&coastDistance(this.mapId,ship.x,ship.y)<160&&pickupWorkers.every(worker=>D(ship,worker)<=230)
          if(atPickupCoast){ship.target=null;delete ship.aiTransportDestinationRegion;this.movementRoutes.delete(ship.id);this.movementProgress.delete(ship.id);this.movementRetryAt.delete(ship.id);this.movementCoastEscape.delete(ship.id);return}
          const retry=this.movementRetryAt.get(ship.id),retryMatchesTarget=Boolean(ship.target&&retry&&D(retry.goal,ship.target)<=48),retryExpired=retryMatchesTarget&&this.tick>=retry!.tick
          const pickup=seaApproachForShip(pickupRegion,pickupWorkers[0],retryExpired)
          if(pickup){
            const keepsPickupRoute=ship.target!==null&&this.nearestIslandRegion(ship.target)===pickupRegion&&!retryExpired
            if(!keepsPickupRoute){ship.target=pickup;delete ship.aiTransportDestinationRegion;this.movementRoutes.delete(ship.id);this.movementProgress.delete(ship.id);this.movementRetryAt.delete(ship.id);this.movementCoastEscape.delete(ship.id)}
            return
          }
          for(const worker of pickupWorkers){worker.boardTargetId=null;worker.target=null;worker.targetId=null;this.movementRoutes.delete(worker.id);this.movementProgress.delete(worker.id);this.movementRetryAt.delete(worker.id);this.movementCoastEscape.delete(worker.id)}
        }
      }
    }
    pendingBoarders=this.units.filter(unit=>unit.team===team&&unit.type==='worker'&&unit.boardTargetId===ship.id&&unit.embarkedOn===null).length
    availableSeats=Math.max(0,TRANSPORT_CAPACITY-cargo.length-pendingBoarders)
    if(ship.target)return
    const home=this.buildings.find(building=>building.team===team&&building.type==='hq')
    const homeRegion=home?landRegionAt(this.mapId,home.x,home.y):-1
    const footholdNeeded=this.aiShouldLandOnIsles(team)&&this.aiNeedsIslandFoothold(team)
    if(footholdNeeded){
      const unfinishedOutpost=this.buildings.find(building=>building.team===team&&building.type==='outpost'&&building.hp>0&&building.progress<1)
      const unfinishedRegion=unfinishedOutpost?landRegionAt(this.mapId,unfinishedOutpost.x,unfinishedOutpost.y):-1
      const landedGroup=regions.find(group=>group.region!==homeRegion&&group.group.length&&group.region===unfinishedRegion)??regions.find(group=>group.region!==homeRegion&&group.group.length&&!this.buildings.some(building=>building.team===team&&building.type==='outpost'&&building.hp>0&&building.progress>=1&&landRegionAt(this.mapId,building.x,building.y)===group.region))
      if(landedGroup){
        const canBuildOutpost=canEstablishOutpost(landedGroup.region)
        const siteNode=this.nodes.filter(node=>viableResource(node)&&landRegionAt(this.mapId,node.x,node.y)===landedGroup.region).sort((a,b)=>D(landedGroup.group[0],a)-D(landedGroup.group[0],b)||a.id-b.id)[0]
        const site=siteNode?this.islandLandSite(landedGroup.region,{x:siteNode.x+70,y:siteNode.y+30},BUILDING.outpost.radius+18):null
        const built=canBuildOutpost&&site&&this.aiBuildBuilding(team,'outpost',site)
        if(!built){
          const shipRegion=MAPS.isles.islands.map((island,index)=>({index,distance:D(ship,island)})).sort((a,b)=>a.distance-b.distance)[0]?.index
          if(shipRegion!==landedGroup.region){const approach=seaApproachForShip(landedGroup.region);if(approach)ship.target=approach}
          else if(site&&!canBuildOutpost){
            // Keep the landed workers on a usable resource island while they
            // gather the outpost cost. Re-boarding them here creates a loop:
            // the foothold goal reserves materials, but the workers needed to
            // earn those materials are repeatedly ferried away before they
            // can finish the paid construction.
            return
          }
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
    if(shipRegion!==region){const approach=seaApproachForShip(region);if(approach)ship.target=approach;return}
    const passengers=lacking.length?[...lacking,...group.filter(worker=>!lacking.includes(worker))].slice(0,availableSeats):travellers.slice(0,availableSeats)
    for(const worker of passengers){worker.boardTargetId=ship.id;worker.harvestId=null;worker.target=null;worker.targetId=null}
  }
}

export function loadReplay(value: unknown): RTSGame | null {
  if (!value || typeof value !== 'object') return null
  const replay = value as Partial<GameReplay>
  if ((replay.version !== 1 && replay.version !== 2 && replay.version !== 3 && replay.version !== 4 && replay.version !== 5) || typeof replay.initial !== 'object' || replay.initial === null || !Number.isInteger(replay.endTick) || typeof replay.finalHash !== 'string' || !Array.isArray(replay.actions)) return null
  const initial = replay.initial as GameCheckpoint
  const state = (initial as any)?.state
  const factions = state?.factions
  if (!state || !Number.isInteger(state.tick) || !Array.isArray(factions) || factions.length < 2 || factions.length > 8 || (replay.endTick as number) < state.tick) return null
  const game = new RTSGame('jianguo')
  const legacyFalloutRules=replay.version<4
  if (!game.restoreCheckpoint(initial,false,legacyFalloutRules)) return null
  let lastTick = (initial as any).state.tick as number
  const actions: ReplayAction[] = []
  const owns = (table: object, key: unknown) => typeof key === 'string' && Object.hasOwn(table, key)
  for (const value of replay.actions) {
    if (!value || typeof value !== 'object') return null
    const action = value as ReplayAction
    if (!Number.isInteger(action.tick) || action.tick < lastTick || action.tick > (replay.endTick as number) || !Number.isInteger(action.team) || action.team < 0 || action.team >= factions.length) return null
    lastTick = action.tick
    if (action.kind === 'command' && Number.isFinite(action.x) && Number.isFinite(action.y) && (action.mode === undefined || action.mode === 'move' || action.mode === 'attack-move' || action.mode === 'patrol' || action.mode === 'guard' || action.mode === 'rally' || action.mode === 'behavior-attack' || action.mode === 'behavior-defense' || action.mode === 'demolish' || action.mode === 'takeoff' || action.mode === 'nuclear-strike') && Array.isArray(action.ids) && action.ids.length <= 200 && action.ids.every(id => Number.isInteger(id) && id > 0)) actions.push(structuredClone(action))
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
    else if(replay.version>=2&&action.kind==='set-ai-teams'&&Array.isArray(action.teams)&&action.teams.length<=8&&action.teams.every(team=>Number.isInteger(team)&&team>=0&&team<factions.length)&&new Set(action.teams).size===action.teams.length)actions.push(structuredClone(action))
    // v1.787（26 項）：停戰動作從 replay v2 起接受，且秒數必須是合法選項。
    else if(replay.version>=2&&action.kind==='ceasefire'&&isValidCeasefireDuration((action as {durationSeconds?: unknown}).durationSeconds))actions.push(structuredClone(action))
    else if (action.kind === 'trade' && ['food-metal','wood-energy','metal-food','metal-wood','food-wood'].includes(action.deal)) actions.push(structuredClone(action))
    else if(action.kind==='shelter'&&Number.isInteger(action.buildingId)&&action.buildingId>0&&typeof action.enter==='boolean'&&Array.isArray(action.ids)&&action.ids.length<=8&&action.ids.every(id=>Number.isInteger(id)&&id>0))actions.push(structuredClone(action))
    else return null
  }
  game.beginReplay(actions, replay.endTick as number, replay.finalHash,replay.version<3,legacyFalloutRules,replay.version<5)
  return game
}
