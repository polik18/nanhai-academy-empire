import type { BuildingType, Faction, TechId, UnitType } from './sim.ts'

/** Artwork used by the public V2 renderer. Tests decode every file in this list. */
export const ACTIVE_GAME_ART_ASSETS = [
  'nanhai-building-atlas-v3.webp',
  'nanhai-hq-damaged-medium-v1.webp',
  'nanhai-house-damaged-medium-v1.webp',
  'nanhai-barracks-damaged-medium-v1.webp',
  'nanhai-stable-damaged-medium-v1.webp',
  'nanhai-forge-damaged-medium-v1.webp',
  'nanhai-range-damaged-medium-v1.webp',
  'nanhai-tower-damaged-medium-v1.webp',
  'nanhai-nuclear-plant-damaged-medium-v1.webp',
  'nanhai-mech-yard-damaged-medium-v1.webp',
  'nanhai-building-atlas-industrial-v1.webp',
  'nanhai-building-atlas-modern-v1.webp',
  'nanhai-building-atlas-renewable-v1.webp',
  'nanhai-building-atlas-nuclear-v1.webp',
  'nanhai-units-atlas-jianguo-v1.webp',
  'nanhai-units-atlas-guoyu-v1.webp',
  'nanhai-units-atlas-shiyou-v1.webp',
  'nanhai-mutant-animations-v2.png',
  'nanhai-units-atlas-jianguo-modern-v1.webp',
  'nanhai-units-atlas-guoyu-modern-v1.webp',
  'nanhai-units-atlas-shiyou-modern-v1.webp',
  'nanhai-sea-air-topdown-v2.webp',
  'nanhai-sea-early-topdown-v2.webp',
  'nanhai-faction-portraits-v3.webp',
  'nanhai-resource-atlas-v1.webp',
  'nanhai-landscape-atlas-v1.webp',
  'nanhai-terrain-texture-v1.webp',
  'nanhai-terrain-era-atlas-v1.webp',
  'nanhai-aa-jianguo-v1.webp',
  'nanhai-aa-guoyu-v1.webp',
  'nanhai-aa-shiyou-v1.webp',
  'nanhai-giant-mech-animations-v5.webp',
  'nanhai-giant-mech-walk-v3.webp',
  'nanhai-aircraft-carrier-v1.webp',
  'nanhai-b2-animations-v1.webp',
  'nanhai-nuclear-blast-animations-v2.webp',
  'nanhai-mech-yard-v1.webp',
  'nanhai-nuclear-plant-v1.webp',
  'nanhai-tech-nuclear-engineering-v1.webp',
  'nanhai-tech-giant-mech-engineering-v1.webp',
  'nanhai-tech-strategic-nuclear-v1.webp',
  'nanhai-mine-v1.webp',
  'nanhai-quarry-v1.webp',
  'nanhai-ruins-v1.webp',
  'nanhai-shelter-v1.webp',
  'nanhai-church-v1.webp',
  'nanhai-priest-v1.webp',
  'nanhai-windfarm-v1.webp',
  'nanhai-plantation-v1.webp',
  'nanhai-house-industrial-v1.webp',
  'nanhai-house-modern-v1.webp',
  'nanhai-house-renewable-v1.webp',
  'nanhai-christmas-surprise-v1.webp',
  'nanhai-christmas-world-atlas-v1.webp',
  'nanhai-wall-segment-v2.webp',
  'nanhai-gate-segment-v1.webp',
] as const

export type ActiveGameArtAsset = typeof ACTIVE_GAME_ART_ASSETS[number]

/** Build-time URLs for the reviewed active asset set; assigning an image src still controls when it loads. */
export const ACTIVE_GAME_ART_URL_BY_FILE: Record<ActiveGameArtAsset, string> & Record<string, string> = {
  'nanhai-building-atlas-v3.webp': new URL('../assets/nanhai-building-atlas-v3.webp', import.meta.url).href,
  'nanhai-hq-damaged-medium-v1.webp': new URL('../assets/nanhai-hq-damaged-medium-v1.webp', import.meta.url).href,
  'nanhai-house-damaged-medium-v1.webp': new URL('../assets/nanhai-house-damaged-medium-v1.webp', import.meta.url).href,
  'nanhai-barracks-damaged-medium-v1.webp': new URL('../assets/nanhai-barracks-damaged-medium-v1.webp', import.meta.url).href,
  'nanhai-stable-damaged-medium-v1.webp': new URL('../assets/nanhai-stable-damaged-medium-v1.webp', import.meta.url).href,
  'nanhai-forge-damaged-medium-v1.webp': new URL('../assets/nanhai-forge-damaged-medium-v1.webp', import.meta.url).href,
  'nanhai-range-damaged-medium-v1.webp': new URL('../assets/nanhai-range-damaged-medium-v1.webp', import.meta.url).href,
  'nanhai-tower-damaged-medium-v1.webp': new URL('../assets/nanhai-tower-damaged-medium-v1.webp', import.meta.url).href,
  'nanhai-nuclear-plant-damaged-medium-v1.webp': new URL('../assets/nanhai-nuclear-plant-damaged-medium-v1.webp', import.meta.url).href,
  'nanhai-mech-yard-damaged-medium-v1.webp': new URL('../assets/nanhai-mech-yard-damaged-medium-v1.webp', import.meta.url).href,
  'nanhai-building-atlas-industrial-v1.webp': new URL('../assets/nanhai-building-atlas-industrial-v1.webp', import.meta.url).href,
  'nanhai-building-atlas-modern-v1.webp': new URL('../assets/nanhai-building-atlas-modern-v1.webp', import.meta.url).href,
  'nanhai-building-atlas-renewable-v1.webp': new URL('../assets/nanhai-building-atlas-renewable-v1.webp', import.meta.url).href,
  'nanhai-building-atlas-nuclear-v1.webp': new URL('../assets/nanhai-building-atlas-nuclear-v1.webp', import.meta.url).href,
  'nanhai-units-atlas-jianguo-v1.webp': new URL('../assets/nanhai-units-atlas-jianguo-v1.webp', import.meta.url).href,
  'nanhai-units-atlas-guoyu-v1.webp': new URL('../assets/nanhai-units-atlas-guoyu-v1.webp', import.meta.url).href,
  'nanhai-units-atlas-shiyou-v1.webp': new URL('../assets/nanhai-units-atlas-shiyou-v1.webp', import.meta.url).href,
  'nanhai-mutant-animations-v2.png': new URL('../assets/nanhai-mutant-animations-v2.png', import.meta.url).href,
  'nanhai-units-atlas-jianguo-modern-v1.webp': new URL('../assets/nanhai-units-atlas-jianguo-modern-v1.webp', import.meta.url).href,
  'nanhai-units-atlas-guoyu-modern-v1.webp': new URL('../assets/nanhai-units-atlas-guoyu-modern-v1.webp', import.meta.url).href,
  'nanhai-units-atlas-shiyou-modern-v1.webp': new URL('../assets/nanhai-units-atlas-shiyou-modern-v1.webp', import.meta.url).href,
  'nanhai-sea-air-topdown-v2.webp': new URL('../assets/nanhai-sea-air-topdown-v2.webp', import.meta.url).href,
  'nanhai-sea-early-topdown-v2.webp': new URL('../assets/nanhai-sea-early-topdown-v2.webp', import.meta.url).href,
  'nanhai-faction-portraits-v3.webp': new URL('../assets/nanhai-faction-portraits-v3.webp', import.meta.url).href,
  'nanhai-resource-atlas-v1.webp': new URL('../assets/nanhai-resource-atlas-v1.webp', import.meta.url).href,
  'nanhai-landscape-atlas-v1.webp': new URL('../assets/nanhai-landscape-atlas-v1.webp', import.meta.url).href,
  'nanhai-terrain-texture-v1.webp': new URL('../assets/nanhai-terrain-texture-v1.webp', import.meta.url).href,
  'nanhai-terrain-era-atlas-v1.webp': new URL('../assets/nanhai-terrain-era-atlas-v1.webp', import.meta.url).href,
  'nanhai-aa-jianguo-v1.webp': new URL('../assets/nanhai-aa-jianguo-v1.webp', import.meta.url).href,
  'nanhai-aa-guoyu-v1.webp': new URL('../assets/nanhai-aa-guoyu-v1.webp', import.meta.url).href,
  'nanhai-aa-shiyou-v1.webp': new URL('../assets/nanhai-aa-shiyou-v1.webp', import.meta.url).href,
  'nanhai-giant-mech-animations-v5.webp': new URL('../assets/nanhai-giant-mech-animations-v5.webp', import.meta.url).href,
  'nanhai-giant-mech-walk-v3.webp': new URL('../assets/nanhai-giant-mech-walk-v3.webp', import.meta.url).href,
  'nanhai-aircraft-carrier-v1.webp': new URL('../assets/nanhai-aircraft-carrier-v1.webp', import.meta.url).href,
  'nanhai-b2-animations-v1.webp': new URL('../assets/nanhai-b2-animations-v1.webp', import.meta.url).href,
  'nanhai-nuclear-blast-animations-v2.webp': new URL('../assets/nanhai-nuclear-blast-animations-v2.webp', import.meta.url).href,
  'nanhai-mech-yard-v1.webp': new URL('../assets/nanhai-mech-yard-v1.webp', import.meta.url).href,
  'nanhai-nuclear-plant-v1.webp': new URL('../assets/nanhai-nuclear-plant-v1.webp', import.meta.url).href,
  'nanhai-tech-nuclear-engineering-v1.webp': new URL('../assets/nanhai-tech-nuclear-engineering-v1.webp', import.meta.url).href,
  'nanhai-tech-giant-mech-engineering-v1.webp': new URL('../assets/nanhai-tech-giant-mech-engineering-v1.webp', import.meta.url).href,
  'nanhai-tech-strategic-nuclear-v1.webp': new URL('../assets/nanhai-tech-strategic-nuclear-v1.webp', import.meta.url).href,
  'nanhai-mine-v1.webp': new URL('../assets/nanhai-mine-v1.webp', import.meta.url).href,
  'nanhai-quarry-v1.webp': new URL('../assets/nanhai-quarry-v1.webp', import.meta.url).href,
  'nanhai-ruins-v1.webp': new URL('../assets/nanhai-ruins-v1.webp', import.meta.url).href,
  'nanhai-shelter-v1.webp': new URL('../assets/nanhai-shelter-v1.webp', import.meta.url).href,
  'nanhai-church-v1.webp': new URL('../assets/nanhai-church-v1.webp', import.meta.url).href,
  'nanhai-priest-v1.webp': new URL('../assets/nanhai-priest-v1.webp', import.meta.url).href,
  'nanhai-windfarm-v1.webp': new URL('../assets/nanhai-windfarm-v1.webp', import.meta.url).href,
  'nanhai-plantation-v1.webp': new URL('../assets/nanhai-plantation-v1.webp', import.meta.url).href,
  'nanhai-house-industrial-v1.webp': new URL('../assets/nanhai-house-industrial-v1.webp', import.meta.url).href,
  'nanhai-house-modern-v1.webp': new URL('../assets/nanhai-house-modern-v1.webp', import.meta.url).href,
  'nanhai-house-renewable-v1.webp': new URL('../assets/nanhai-house-renewable-v1.webp', import.meta.url).href,
  'nanhai-christmas-surprise-v1.webp': new URL('../assets/nanhai-christmas-surprise-v1.webp', import.meta.url).href,
  'nanhai-christmas-world-atlas-v1.webp': new URL('../assets/nanhai-christmas-world-atlas-v1.webp', import.meta.url).href,
  'nanhai-wall-segment-v2.webp': new URL('../assets/nanhai-wall-segment-v2.webp', import.meta.url).href,
  'nanhai-gate-segment-v1.webp': new URL('../assets/nanhai-gate-segment-v1.webp', import.meta.url).href,
}

export const ERA_BUILDING_ATLAS_ART = [
  'nanhai-building-atlas-v3.webp',
  'nanhai-building-atlas-industrial-v1.webp',
  'nanhai-building-atlas-modern-v1.webp',
  'nanhai-building-atlas-renewable-v1.webp',
] as const satisfies readonly ActiveGameArtAsset[]
/** Distinct residential silhouettes from the industrial era onward. */
export const ERA_HOUSE_ART = {
  1: 'nanhai-house-industrial-v1.webp',
  2: 'nanhai-house-modern-v1.webp',
  3: 'nanhai-house-renewable-v1.webp',
} satisfies Record<1 | 2 | 3, string>

/** Atlas cell index for each regular unit; anti-air vehicles have dedicated art. */
export const UNIT_ATLAS_CELLS = {
  worker: 0,
  infantry: 1,
  archer: 2,
  cavalry: 3,
  cannon: 4,
  transport: 5,
  gunboat: 6,
  fastboat: 7,
  warship: 8,
  destroyer: 9,
  armoredship: 10,
  aircraft: 11,
  interceptor: 12,
  bomber: 13,
  // v1.788（20 項）：艦載機是空軍，實際繪製走海空圖集；此處只是
  // 滿足 UNIT_ATLAS_CELLS 的型別（沿用截擊機格），不會真的用陸軍
  // 圖集畫艦載機。
  'carrier-plane': 12,
} satisfies Record<Exclude<UnitType, 'priest' | 'aa-vehicle' | 'giant-mech' | 'b2' | 'carrier'>, number>

/** Purpose-built overhead art keeps sea and air silhouettes readable while turning. */
export const SEA_AIR_ATLAS_CELLS = {
  transport: 0,
  gunboat: 1,
  fastboat: 2,
  warship: 3,
  destroyer: 4,
  armoredship: 5,
  aircraft: 6,
  interceptor: 7,
  bomber: 8,
  // v1.788（20 項）：艦載機沿用截擊機格（海空圖集第 7 格），在
  // render.ts 以較小半徑繪製，與截擊機／轟炸機區分。
  'carrier-plane': 7,
} satisfies Partial<Record<UnitType, number>>
export const EARLY_SEA_ATLAS_CELLS = { transport: 0, gunboat: 1, fastboat: 2 } satisfies Partial<Record<UnitType, number>>

export const DEDICATED_UNIT_ART = {
  'aa-vehicle': {
    jianguo: 'nanhai-aa-jianguo-v1.webp',
    guoyu: 'nanhai-aa-guoyu-v1.webp',
    shiyou: 'nanhai-aa-shiyou-v1.webp',
  },
} satisfies Record<Extract<UnitType, 'aa-vehicle'>, Record<Faction, string>>

/** First-frame ground units use the active faction's atlas before battle starts. */
export const IMMEDIATE_FACTION_UNIT_ART_URLS:Record<Faction,readonly string[]>={
  jianguo:[new URL('../assets/nanhai-units-atlas-jianguo-v1.webp',import.meta.url).href,new URL('../assets/nanhai-aa-jianguo-v1.webp',import.meta.url).href],
  guoyu:[new URL('../assets/nanhai-units-atlas-guoyu-v1.webp',import.meta.url).href,new URL('../assets/nanhai-aa-guoyu-v1.webp',import.meta.url).href],
  shiyou:[new URL('../assets/nanhai-units-atlas-shiyou-v1.webp',import.meta.url).href,new URL('../assets/nanhai-aa-shiyou-v1.webp',import.meta.url).href],
}

export const COMMON_DEDICATED_UNIT_ART = {
  priest: 'nanhai-priest-v1.webp',
  'giant-mech': 'nanhai-giant-mech-animations-v5.webp',
  b2: 'nanhai-b2-animations-v1.webp',
  carrier: 'nanhai-aircraft-carrier-v1.webp',
} satisfies Record<Extract<UnitType, 'priest' | 'giant-mech' | 'b2' | 'carrier'>, string>
export const GIANT_MECH_WALK_ART = 'nanhai-giant-mech-walk-v3.webp'
export const NUCLEAR_MUTANT_ART = 'nanhai-mutant-animations-v2.png'
export const AIRCRAFT_CARRIER_ART = COMMON_DEDICATED_UNIT_ART.carrier
export const CHRISTMAS_WORLD_ART_URL = new URL('../assets/nanhai-christmas-world-atlas-v1.webp', import.meta.url).href

/** Dedicated illustrations for the three nuclear-era research cards. */
export const TECHNOLOGY_ART_URLS = {
  'nuclear-engineering': new URL('../assets/nanhai-tech-nuclear-engineering-v1.webp', import.meta.url).href,
  'giant-mech-engineering': new URL('../assets/nanhai-tech-giant-mech-engineering-v1.webp', import.meta.url).href,
  'strategic-nuclear-weapons': new URL('../assets/nanhai-tech-strategic-nuclear-v1.webp', import.meta.url).href,
} satisfies Partial<Record<TechId, string>>

/** Cell coordinates in each era's 4-column × 3-row building atlas. */
export const BUILDING_ATLAS_CELLS = {
  hq: [0, 0],
  barracks: [1, 0],
  range: [2, 0],
  stable: [3, 0],
  forge: [0, 1],
  dock: [1, 1],
  airfield: [2, 1],
  house: [3, 1],
  farm: [0, 2],
  outpost: [1, 2],
  tower: [2, 2],
  windfarm: [3, 2],
} satisfies Record<Exclude<BuildingType, 'mine' | 'quarry' | 'church' | 'shelter' | 'plantation' | 'nuclear-plant' | 'mech-yard' | 'wall' | 'gate'>, readonly [number, number]>

export const DEDICATED_BUILDING_ART = {
  mine: 'nanhai-mine-v1.webp',
  quarry: 'nanhai-quarry-v1.webp',
  shelter: 'nanhai-shelter-v1.webp',
  church: 'nanhai-church-v1.webp',
  windfarm: 'nanhai-windfarm-v1.webp',
  plantation: 'nanhai-plantation-v1.webp',
  'nuclear-plant': 'nanhai-nuclear-plant-v1.webp',
  'mech-yard': 'nanhai-mech-yard-v1.webp',
} satisfies Record<Extract<BuildingType, 'mine' | 'quarry' | 'church' | 'shelter' | 'windfarm' | 'plantation' | 'nuclear-plant' | 'mech-yard'>, string>

/** Hand-painted damage stages that replace generic decals where a matched variant exists. */
export const BUILDING_DAMAGE_ART = {
  hq: 'nanhai-hq-damaged-medium-v1.webp',
  house: 'nanhai-house-damaged-medium-v1.webp',
  barracks: 'nanhai-barracks-damaged-medium-v1.webp',
  stable: 'nanhai-stable-damaged-medium-v1.webp',
  forge: 'nanhai-forge-damaged-medium-v1.webp',
  range: 'nanhai-range-damaged-medium-v1.webp',
  tower: 'nanhai-tower-damaged-medium-v1.webp',
  'nuclear-plant': 'nanhai-nuclear-plant-damaged-medium-v1.webp',
  'mech-yard': 'nanhai-mech-yard-damaged-medium-v1.webp',
} satisfies Partial<Record<BuildingType, string>>

/** Wall and gate sprites are raster artwork rotated to match connected fortification lines. */
export const FORTIFICATION_BUILDING_ART = {
  wall: 'nanhai-wall-segment-v2.webp',
  gate: 'nanhai-gate-segment-v1.webp',
} satisfies Record<Extract<BuildingType, 'wall' | 'gate'>, string>
export const FORTIFICATION_BUILDING_ART_URLS={
  wall:new URL('../assets/nanhai-wall-segment-v2.webp',import.meta.url).href,
  gate:new URL('../assets/nanhai-gate-segment-v1.webp',import.meta.url).href,
} satisfies Record<Extract<BuildingType,'wall'|'gate'>,string>

/** Build-time resolved URLs for eager preloading (Vite must see literal asset paths). */
export const ACTIVE_GAME_ART_URLS = [
  new URL('../assets/nanhai-building-atlas-v3.webp', import.meta.url).href,
  new URL('../assets/nanhai-building-atlas-industrial-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-building-atlas-modern-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-building-atlas-renewable-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-building-atlas-nuclear-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-units-atlas-jianguo-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-units-atlas-guoyu-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-units-atlas-shiyou-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-units-atlas-jianguo-modern-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-units-atlas-guoyu-modern-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-units-atlas-shiyou-modern-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-sea-air-topdown-v2.webp', import.meta.url).href,
  new URL('../assets/nanhai-sea-early-topdown-v2.webp', import.meta.url).href,
  new URL('../assets/nanhai-faction-portraits-v3.webp', import.meta.url).href,
  new URL('../assets/nanhai-resource-atlas-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-landscape-atlas-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-terrain-texture-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-terrain-era-atlas-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-aa-jianguo-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-aa-guoyu-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-aa-shiyou-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-giant-mech-animations-v5.webp', import.meta.url).href,
  new URL('../assets/nanhai-giant-mech-walk-v3.webp', import.meta.url).href,
  new URL('../assets/nanhai-aircraft-carrier-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-b2-animations-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-nuclear-blast-animations-v2.webp', import.meta.url).href,
  new URL('../assets/nanhai-mech-yard-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-nuclear-plant-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-tech-nuclear-engineering-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-tech-giant-mech-engineering-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-tech-strategic-nuclear-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-mine-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-quarry-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-ruins-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-shelter-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-church-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-windfarm-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-house-industrial-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-house-modern-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-house-renewable-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-christmas-world-atlas-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-wall-segment-v2.webp', import.meta.url).href,
  new URL('../assets/nanhai-gate-segment-v1.webp', import.meta.url).href,
] as const

/** Artwork requested by the renderer on first use, rather than at battlefield startup. */
const DEFERRED_GAME_ART_FILES=new Set([
  'nanhai-hq-damaged-medium-v1.webp',
  'nanhai-house-damaged-medium-v1.webp',
  'nanhai-barracks-damaged-medium-v1.webp',
  'nanhai-stable-damaged-medium-v1.webp',
  'nanhai-forge-damaged-medium-v1.webp',
  'nanhai-range-damaged-medium-v1.webp',
  'nanhai-tower-damaged-medium-v1.webp',
  'nanhai-building-atlas-industrial-v1.webp',
  'nanhai-building-atlas-modern-v1.webp',
  'nanhai-building-atlas-renewable-v1.webp',
  'nanhai-building-atlas-nuclear-v1.webp',
  'nanhai-giant-mech-animations-v5.webp',
  'nanhai-giant-mech-walk-v3.webp',
  'nanhai-aircraft-carrier-v1.webp',
  'nanhai-b2-animations-v1.webp',
  'nanhai-nuclear-blast-animations-v2.webp',
  'nanhai-mech-yard-v1.webp',
  'nanhai-nuclear-plant-v1.webp',
  'nanhai-tech-nuclear-engineering-v1.webp',
  'nanhai-tech-giant-mech-engineering-v1.webp',
  'nanhai-tech-strategic-nuclear-v1.webp',
  'nanhai-mine-v1.webp',
  'nanhai-quarry-v1.webp',
  'nanhai-ruins-v1.webp',
  'nanhai-shelter-v1.webp',
  'nanhai-church-v1.webp',
  'nanhai-windfarm-v1.webp',
  'nanhai-plantation-v1.webp',
  'nanhai-house-industrial-v1.webp',
  'nanhai-house-modern-v1.webp',
  'nanhai-house-renewable-v1.webp',
  'nanhai-christmas-surprise-v1.webp',
  'nanhai-christmas-world-atlas-v1.webp',
])
const NUCLEAR_GAME_ART_FILES=new Set([
  'nanhai-building-atlas-nuclear-v1.webp',
  'nanhai-giant-mech-animations-v5.webp',
  'nanhai-giant-mech-walk-v3.webp',
  'nanhai-aircraft-carrier-v1.webp',
  'nanhai-b2-animations-v1.webp',
  'nanhai-nuclear-blast-animations-v2.webp',
  'nanhai-mech-yard-v1.webp',
  'nanhai-nuclear-plant-v1.webp',
  'nanhai-tech-nuclear-engineering-v1.webp',
  'nanhai-tech-giant-mech-engineering-v1.webp',
  'nanhai-tech-strategic-nuclear-v1.webp',
])
const LAZY_UNIT_ART_FILES=new Set([
  'nanhai-units-atlas-jianguo-v1.webp',
  'nanhai-units-atlas-guoyu-v1.webp',
  'nanhai-units-atlas-shiyou-v1.webp',
  'nanhai-units-atlas-jianguo-modern-v1.webp',
  'nanhai-units-atlas-guoyu-modern-v1.webp',
  'nanhai-units-atlas-shiyou-modern-v1.webp',
  'nanhai-aa-jianguo-v1.webp',
  'nanhai-aa-guoyu-v1.webp',
  'nanhai-aa-shiyou-v1.webp',
  'nanhai-sea-air-topdown-v2.webp',
  'nanhai-sea-early-topdown-v2.webp',
])
const ERA_WORLD_ART_FILES=new Set([
  'nanhai-terrain-era-atlas-v1.webp',
  'nanhai-building-atlas-industrial-v1.webp',
  'nanhai-building-atlas-modern-v1.webp',
  'nanhai-building-atlas-renewable-v1.webp',
  'nanhai-house-industrial-v1.webp',
  'nanhai-house-modern-v1.webp',
  'nanhai-house-renewable-v1.webp',
])
const SEASONAL_WORLD_ART_FILES=new Set([
  'nanhai-christmas-world-atlas-v1.webp',
])
const ERA_WORLD_ART_FILES_BY_ERA:Readonly<Record<1|2|3,readonly string[]>>={
  1:['nanhai-building-atlas-industrial-v1.webp','nanhai-house-industrial-v1.webp'],
  2:['nanhai-building-atlas-modern-v1.webp','nanhai-house-modern-v1.webp'],
  3:['nanhai-building-atlas-renewable-v1.webp','nanhai-house-renewable-v1.webp'],
}
export function selectEraWorldArtFiles(eras:readonly number[]):string[]{
  const selected=new Set(eras.filter((era):era is 1|2|3=>era===1||era===2||era===3))
  return [...selected].flatMap(era=>ERA_WORLD_ART_FILES_BY_ERA[era])
}

/** The first battlefield frame depends on these shared images. */
const OPENING_CORE_GAME_ART_FILES=new Set([
  'nanhai-building-atlas-v3.webp',
  'nanhai-resource-atlas-v1.webp',
  'nanhai-landscape-atlas-v1.webp',
  'nanhai-terrain-texture-v1.webp',
])
// The faction portrait sheet is loaded by the opening menu's <img> elements.
// It is not used by battlefield rendering, so keep it out of the common
// background batch instead of creating and decoding a second Image for it.
const MENU_ONLY_GAME_ART_FILES=new Set([
  'nanhai-faction-portraits-v3.webp',
])
export const OPENING_CORE_GAME_ART_URLS=ACTIVE_GAME_ART_URLS.filter(url=>OPENING_CORE_GAME_ART_FILES.has(url.split('/').pop()??''))

/** Shared images that can finish loading after the first battlefield frame. */
function isBackgroundGameArt(file:string){return !MENU_ONLY_GAME_ART_FILES.has(file)&&!OPENING_CORE_GAME_ART_FILES.has(file)&&!isDeferredGameArt(file)&&!isLazyUnitArt(file)&&!isNuclearGameArt(file)&&!ERA_WORLD_ART_FILES.has(file)&&!SEASONAL_WORLD_ART_FILES.has(file)}
export const CORE_GAME_ART_ASSETS = ACTIVE_GAME_ART_ASSETS.filter(asset=>isBackgroundGameArt(asset))
export const CORE_GAME_ART_URLS = ACTIVE_GAME_ART_URLS.filter(url=>isBackgroundGameArt(url.split('/').pop()??''))

/** Keep faction and shared sea/air sheets out of the common core preload. */
function isLazyUnitArt(url:string){const file=url.split('/').pop()??'';return [...LAZY_UNIT_ART_FILES].some(asset=>file.includes(asset.replace(/\.(webp|png)$/,'')))}
function isDeferredGameArt(url:string){const file=url.split('/').pop()??'';return [...DEFERRED_GAME_ART_FILES].some(asset=>file.includes(asset.replace(/\.(webp|png)$/,'')))}
function isNuclearGameArt(url:string){const file=url.split('/').pop()??'';return [...NUCLEAR_GAME_ART_FILES].some(asset=>file.includes(asset.replace(/\.(webp|png)$/,'')))}
export const NUCLEAR_GAME_ART_URLS=ACTIVE_GAME_ART_URLS.filter(isNuclearGameArt)
export const DEFERRED_GAME_ART_URLS=ACTIVE_GAME_ART_URLS.filter(isDeferredGameArt)
