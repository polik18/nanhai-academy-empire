import type { BuildingType, Faction, UnitType } from './sim'

/** Artwork used by the public V2 renderer. Tests decode every file in this list. */
export const ACTIVE_GAME_ART_ASSETS = [
  'nanhai-building-atlas-v3.webp',
  'nanhai-building-atlas-industrial-v1.webp',
  'nanhai-building-atlas-modern-v1.webp',
  'nanhai-building-atlas-renewable-v1.webp',
  'nanhai-units-atlas-jianguo-v1.webp',
  'nanhai-units-atlas-guoyu-v1.webp',
  'nanhai-units-atlas-shiyou-v1.webp',
  'nanhai-units-atlas-jianguo-modern-v1.webp',
  'nanhai-units-atlas-guoyu-modern-v1.webp',
  'nanhai-units-atlas-shiyou-modern-v1.webp',
  'nanhai-faction-portraits-v2.webp',
  'nanhai-resource-atlas-v1.webp',
  'nanhai-landscape-atlas-v1.webp',
  'nanhai-terrain-texture-v1.webp',
  'nanhai-aa-jianguo-v1.webp',
  'nanhai-aa-guoyu-v1.webp',
  'nanhai-aa-shiyou-v1.webp',
  'nanhai-mine-v1.webp',
  'nanhai-quarry-v1.webp',
  'nanhai-ruins-v1.webp',
  'nanhai-shelter-v1.webp',
  'nanhai-church-v1.webp',
  'nanhai-windfarm-v1.webp',
  'nanhai-house-industrial-v1.webp',
  'nanhai-house-modern-v1.webp',
  'nanhai-house-renewable-v1.webp',
] as const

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
} satisfies Record<Exclude<UnitType, 'aa-vehicle'>, number>

export const DEDICATED_UNIT_ART = {
  'aa-vehicle': {
    jianguo: 'nanhai-aa-jianguo-v1.webp',
    guoyu: 'nanhai-aa-guoyu-v1.webp',
    shiyou: 'nanhai-aa-shiyou-v1.webp',
  },
} satisfies Record<Extract<UnitType, 'aa-vehicle'>, Record<Faction, string>>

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
} satisfies Record<Exclude<BuildingType, 'mine' | 'quarry' | 'church' | 'shelter'>, readonly [number, number]>

export const DEDICATED_BUILDING_ART = {
  mine: 'nanhai-mine-v1.webp',
  quarry: 'nanhai-quarry-v1.webp',
  shelter: 'nanhai-shelter-v1.webp',
  church: 'nanhai-church-v1.webp',
  windfarm: 'nanhai-windfarm-v1.webp',
} satisfies Record<Extract<BuildingType, 'mine' | 'quarry' | 'church' | 'shelter' | 'windfarm'>, string>

/** Build-time resolved URLs for eager preloading (Vite must see literal asset paths). */
export const ACTIVE_GAME_ART_URLS = [
  new URL('../assets/nanhai-building-atlas-v3.webp', import.meta.url).href,
  new URL('../assets/nanhai-building-atlas-industrial-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-building-atlas-modern-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-building-atlas-renewable-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-units-atlas-jianguo-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-units-atlas-guoyu-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-units-atlas-shiyou-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-units-atlas-jianguo-modern-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-units-atlas-guoyu-modern-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-units-atlas-shiyou-modern-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-faction-portraits-v2.webp', import.meta.url).href,
  new URL('../assets/nanhai-resource-atlas-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-landscape-atlas-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-terrain-texture-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-aa-jianguo-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-aa-guoyu-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-aa-shiyou-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-mine-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-quarry-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-ruins-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-shelter-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-church-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-windfarm-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-house-industrial-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-house-modern-v1.webp', import.meta.url).href,
  new URL('../assets/nanhai-house-renewable-v1.webp', import.meta.url).href,
] as const
