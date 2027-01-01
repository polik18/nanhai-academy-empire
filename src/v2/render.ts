import { BUILDING, BUILDING_NAMES, ERAS, FACTIONS, MAPS, NUCLEAR_BLAST_DURATION_SECONDS, NUCLEAR_QUAKE_DURATION_SECONDS, RESOURCE_NAMES, UNIT, UNIT_NAMES, WORLD, buildingVisionRadius, coastlineAt, coastDistance, fortificationAxes, fortificationDirectNeighbors, islandBoundaryRadius, isLandAt, unitVisionRadius, wallLineSegments, type BuildingState, type BuildingType, type Faction, type MapId, type Point, type RTSGame, type Team, type UnitState, type UnitType } from './sim.ts'
import { minimapRectForViewport } from './layout.ts'
import { screenToWorldPoint } from './input.ts'
import { nuclearBlastDestroyedMemory, nuclearBlastPresentationStart, nuclearShockOffset, shouldOverlayNuclearEffectThroughFog } from './nuclear-presentation.ts'
import { fallbackUnitFacingRotation, unitFacingRotation } from './unit-orientation.ts'
import { ACTIVE_GAME_ART_URL_BY_FILE, AIRCRAFT_CARRIER_ART, BUILDING_ATLAS_CELLS, BUILDING_DAMAGE_ART, COMMON_DEDICATED_UNIT_ART, DEDICATED_BUILDING_ART, DEDICATED_UNIT_ART, EARLY_SEA_ATLAS_CELLS, ERA_BUILDING_ATLAS_ART, ERA_HOUSE_ART, FORTIFICATION_BUILDING_ART_URLS, GIANT_MECH_WALK_ART, IMMEDIATE_FACTION_UNIT_ART_URLS, NUCLEAR_MUTANT_ART, SEA_AIR_ATLAS_CELLS, selectEraWorldArtFiles, UNIT_ATLAS_CELLS } from './art-manifest.ts'
import { isArtImageFailed, isArtImageLoading, queueArtImage } from './art-loader.ts'
import { connectedCircleGroups } from './overlap-groups.ts'
import { cleanMutantMattePixels } from './art-matte.ts'

export { NUCLEAR_BLAST_DURATION_SECONDS } from './sim.ts'
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n))
const GIANT_MECH_WALK_FPS=10
const giantMechGaitCycle=(time:number,id:number)=>((time*GIANT_MECH_WALK_FPS/4+id/4)%1+1)%1
function giantAttackDisplacement(progress:number,radius:number){
  const smooth=(value:number)=>{const t=clamp(value,0,1);return t*t*(3-2*t)}
  if(progress<.68)return-radius*.14*smooth(progress/.68)
  return-radius*.14+radius*.48*smooth((progress-.68)/.32)
}
function giantAttackScale(progress:number){
  const smooth=(value:number)=>{const t=clamp(value,0,1);return t*t*(3-2*t)}
  if(progress<.68)return 1-.045*smooth(progress/.68)
  return .955+.115*smooth((progress-.68)/.32)
}
export function giantMechFacingColumn(heading:number,walking=false){
  const normalized=(heading+Math.PI*2)%(Math.PI*2)
  // The walk atlas columns are east, south, west, north; the base animation
  // atlas below uses a different order (south, east, north, west).
  return walking?Math.round(normalized/(Math.PI/2))%4:Math.round(((Math.PI/2-normalized+Math.PI*2)%(Math.PI*2))/(Math.PI/2))%4
}
const angleDelta=(from:number,to:number)=>Math.atan2(Math.sin(to-from),Math.cos(to-from))
const FACTION_LIVERY:Record<Faction,{base:string;accent:string;light:string}>={jianguo:{base:'#176f9f',accent:'#f1d38b',light:'#65c5ed'},guoyu:{base:'#58316f',accent:'#f6e9c7',light:'#d4a7df'},shiyou:{base:'#267b75',accent:'#f2a878',light:'#f6df9b'}}
const ERA_GROUND_STYLES=[
  {lowland:['#71814e','#596d43','#485d3e'],coast:['#537451','#3e684c','#315643'],trail:'#bbab7a',decoration:'none'},
  {lowland:['#756f49','#605f3e','#4b5037'],coast:['#5e704a','#455d42','#354c3b'],trail:'#b4a47a',decoration:'sepia(.1) saturate(.88)'},
  {lowland:['#68794f','#526e48','#406043'],coast:['#557a52','#41704b','#31563f'],trail:'#9da77c',decoration:'saturate(1.08)'},
  {lowland:['#82904f','#66814b','#4a6b3e'],coast:['#638254','#4b7548','#365b3b'],trail:'#a4b17c',decoration:'saturate(1.18) hue-rotate(-7deg)'},
  {lowland:['#61765b','#4a6050','#354a43'],coast:['#506c59','#3e594d','#2d4743'],trail:'#8c9a83',decoration:'saturate(.78) hue-rotate(11deg)'}
] as const
const COMBUSTIBLE_BUILDING_TYPES=new Set<BuildingType>(['house','barracks','range','stable','church','farm','outpost'])
const R=(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,color:string)=>{ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
const T=(ctx:CanvasRenderingContext2D,v:string,x:number,y:number,size:number,color:string,bold=700)=>{ctx.fillStyle=color;ctx.font=`${bold} ${size}px system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(v,x,y)}
const drawFactionInsignia=(ctx:CanvasRenderingContext2D,faction:Faction,x:number,y:number,r:number)=>{
  const {base,accent,light}=FACTION_LIVERY[faction],scale=Math.max(3.2,Math.min(6.4,r))
  ctx.save();ctx.translate(x,y);ctx.lineWidth=Math.max(1,scale*.2);ctx.strokeStyle='#17252b';ctx.fillStyle=base
  ctx.beginPath();ctx.arc(0,0,scale,0,Math.PI*2);ctx.fill();ctx.stroke()
  if(faction==='jianguo'){
    ctx.fillStyle=accent;ctx.beginPath();ctx.moveTo(0,-scale*.68);ctx.lineTo(scale*.49,-scale*.22);ctx.lineTo(scale*.35,scale*.43);ctx.lineTo(0,scale*.7);ctx.lineTo(-scale*.35,scale*.43);ctx.lineTo(-scale*.49,-scale*.22);ctx.closePath();ctx.fill()
    ctx.strokeStyle='#246b91';ctx.lineWidth=Math.max(.8,scale*.14);ctx.beginPath();ctx.moveTo(-scale*.18,-scale*.16);ctx.lineTo(scale*.18,-scale*.16);ctx.lineTo(scale*.18,scale*.27);ctx.lineTo(-scale*.18,scale*.27);ctx.stroke()
  }else if(faction==='guoyu'){
    ctx.fillStyle=accent;ctx.beginPath();ctx.arc(0,0,scale*.55,-Math.PI*.72,Math.PI*.72);ctx.fill()
    ctx.fillStyle=base;ctx.beginPath();ctx.arc(scale*.22,-scale*.1,scale*.47,0,Math.PI*2);ctx.fill()
    ctx.fillStyle=accent;ctx.beginPath();ctx.arc(-scale*.32,scale*.12,scale*.1,0,Math.PI*2);ctx.arc(-scale*.12,scale*.3,scale*.1,0,Math.PI*2);ctx.arc(-scale*.52,scale*.3,scale*.1,0,Math.PI*2);ctx.fill()
  }else{
    ctx.fillStyle=accent
    for(let petal=0;petal<5;petal++){ctx.beginPath();ctx.arc(Math.cos(petal*Math.PI*.4)*scale*.35,Math.sin(petal*Math.PI*.4)*scale*.35,scale*.2,0,Math.PI*2);ctx.fill()}
    ctx.fillStyle=light;ctx.beginPath();ctx.arc(0,0,scale*.16,0,Math.PI*2);ctx.fill()
  }
  ctx.restore()
}
type UnitMotion={x:number;y:number;targetX:number;targetY:number;stateX:number;stateY:number;heading:number;targetHeading:number;stateHeading:number;start:number;duration:number;lastUpdate:number}
const UNIT_ATLAS_URL:Record<Faction,string>={jianguo:ACTIVE_GAME_ART_URL_BY_FILE['nanhai-units-atlas-jianguo-v1.webp'],guoyu:ACTIVE_GAME_ART_URL_BY_FILE['nanhai-units-atlas-guoyu-v1.webp'],shiyou:ACTIVE_GAME_ART_URL_BY_FILE['nanhai-units-atlas-shiyou-v1.webp']}
const AA_VEHICLE_URL:Record<Faction,string>=Object.fromEntries(Object.entries(DEDICATED_UNIT_ART['aa-vehicle']).map(([faction,asset])=>[faction,ACTIVE_GAME_ART_URL_BY_FILE[asset as keyof typeof ACTIVE_GAME_ART_URL_BY_FILE]])) as Record<Faction,string>
const MODERN_UNIT_ATLAS_URL:Record<Faction,string>={jianguo:ACTIVE_GAME_ART_URL_BY_FILE['nanhai-units-atlas-jianguo-modern-v1.webp'],guoyu:ACTIVE_GAME_ART_URL_BY_FILE['nanhai-units-atlas-guoyu-modern-v1.webp'],shiyou:ACTIVE_GAME_ART_URL_BY_FILE['nanhai-units-atlas-shiyou-modern-v1.webp']}
const SEA_AIR_ATLAS_URL=ACTIVE_GAME_ART_URL_BY_FILE['nanhai-sea-air-topdown-v2.webp']
const EARLY_SEA_ATLAS_URL=ACTIVE_GAME_ART_URL_BY_FILE['nanhai-sea-early-topdown-v2.webp']

export class Renderer {
  onLazyArtLoaded:(url:string)=>void=()=>{}
  onLazyArtFailed:(url:string)=>void=()=>{}
  canvas:HTMLCanvasElement
  ctx:CanvasRenderingContext2D
  width=0
  height=0
  dpr=1
  camera={x:0,y:0,zoom:1.22}
  private nuclearShakeOffset:Point={x:0,y:0}
  private targetZoom=1.22
  private zoomAnchor:{screen:Point;world:Point}|null=null
  hover:Point|null=null
  buildGhost:BuildingType|null=null
  buildLineAnchor:Point|null=null
  drag: {a:Point;b:Point}|null=null
  private decorations:Array<{x:number;y:number;kind:number;size:number}>=[]
  private unitHealth=new Map<number,number>()
  private unitHitTime=new Map<number,number>()
  private unitVisualHeading=new Map<number,number>()
  private unitVisualTravelHeading=new Map<number,number>()
  private lastGiantMechs=new Map<number,UnitState>()
  private giantMechDeaths=new Map<number,{unit:UnitState;started:number}>()
  private lastB2Units=new Map<number,UnitState>()
  private b2Deaths=new Map<number,{unit:UnitState;started:number}>()
  private lastUnits=new Map<number,UnitState>()
  private corpses=new Map<number,{unit:UnitState;started:number}>()
  private lastBuildings=new Map<number,{building:BuildingState;era:number;visible:boolean;vertical:boolean}>()
  private buildingDeaths=new Map<number,{building:BuildingState;era:number;visible:boolean;vertical:boolean;started:number}>()
  private buildingHealth=new Map<number,number>()
  private buildingHitAt=new Map<number,number>()
  private nuclearBlastStarts=new Map<string,number>()
  private nuclearBlastRemaining=new Map<string,number>()
  private nuclearBlastAtlasMode=new Map<string,boolean>()
  private nuclearShockPulses=new Map<string,{age:number;observedAt:number}>()
  private nuclearObserverBounds:{x:number;y:number;width:number;height:number}|null=null
  private falloutGroupsCache:{fallout:{signature:string;groups:number[][]}|null;shock:{signature:string;groups:number[][]}|null}={fallout:null,shock:null}
  private healthSweepTime=0
  private unitsById=new Map<number,UnitState>()
  private unitPositions=new Map<number,Point>()
  private unitMotion=new Map<number,UnitMotion>()
  private motionGame:RTSGame|null=null
  private buildingsById=new Map<number,BuildingState>()
  private nodesById=new Map<number,RTSGame['nodes'][number]>()
  private fogGame:RTSGame|null=null
  private fogTick=-1
  private fogTeam:Team=-1 as Team
  private terrainCache=new Map<string,HTMLCanvasElement>()
  private terrainEraTransition:{from:number;to:number;started:number}|null=null
  private terrainTargetEra:number|null=null
  private commandMarkers:Array<{x:number;y:number;started:number;mode:'move'|'attack-move'|'patrol'|'rally'}>=[]
  private buildingAtlases:HTMLImageElement[]=[new Image(),new Image(),new Image(),new Image(),new Image()]
  private buildingDamageImages:Partial<Record<BuildingType,HTMLImageElement>>={hq:new Image(),house:new Image(),barracks:new Image(),stable:new Image(),forge:new Image(),range:new Image(),tower:new Image(),'nuclear-plant':new Image(),'mech-yard':new Image()}
  private keyedBuildingAtlas:HTMLCanvasElement|null=null
  private eraHouseImages:HTMLImageElement[]=[new Image(),new Image(),new Image()]
  private terrainAtlas=new Image()
  private terrainEraAtlas=new Image()
  private landscapeAtlas=new Image()
  private resourceAtlas=new Image()
  private mineImage=new Image()
  private quarryImage=new Image()
  private shelterImage=new Image()
  private churchImage=new Image()
  private priestImage=new Image()
  private windfarmImage=new Image()
  private plantationImage=new Image()
  private wallSegmentImage=new Image()
  private gateSegmentImage=new Image()
  private mechYardImage=new Image()
  private nuclearPlantImage=new Image()
  private giantMechImage=new Image()
  private giantMechWalkImage=new Image()
  private giantMechCleanImage:HTMLCanvasElement|null=null
  private giantMechWalkCleanImage:HTMLCanvasElement|null=null
  private carrierImage=new Image()
  private b2Image=new Image()
  private mutantImage=new Image()
  private mutantCleanImage:HTMLCanvasElement|null=null
  private nuclearBlastAtlas=new Image()
  private christmasAtlas=new Image()
  private ruinsImage=new Image()
  private terrainTiles:{sea:HTMLCanvasElement;land:HTMLCanvasElement}|null=null
  private terrainEraLandTiles:HTMLCanvasElement[]=[]
  private aaVehicleImages:Record<Faction,HTMLImageElement>={jianguo:new Image(),guoyu:new Image(),shiyou:new Image()}
  private unitAtlases:Record<Faction,HTMLImageElement>={jianguo:new Image(),guoyu:new Image(),shiyou:new Image()}
  private seaAirLiverySprites=new Map<string,HTMLCanvasElement>()
  private modernUnitAtlases:Record<Faction,HTMLImageElement>={jianguo:new Image(),guoyu:new Image(),shiyou:new Image()}
  private seaAirAtlas:HTMLImageElement=new Image()
  private earlySeaAtlas:HTMLImageElement=new Image()
  private fogCanvas:HTMLCanvasElement
  private fogCtx:CanvasRenderingContext2D
  private falloutCanvas:HTMLCanvasElement
  private falloutCtx:CanvasRenderingContext2D
  private fogVisibleCanvas!:HTMLCanvasElement
  private fogVisibleCtx!:CanvasRenderingContext2D
  private fogStrictVisibleCanvas!:HTMLCanvasElement
  private fogStrictVisibleCtx!:CanvasRenderingContext2D
  private fogSeenCanvas!:HTMLCanvasElement
  private fogSeenCtx!:CanvasRenderingContext2D
  private fogMemoryCanvas!:HTMLCanvasElement
  private fogMemoryCtx!:CanvasRenderingContext2D
  private rememberedResources=new Map<Team,Map<number,number>>()
  private rememberedBuildings=new Map<Team,Map<number,{building:BuildingState;era:number}>>()
  constructor(canvas:HTMLCanvasElement,deferArt=false){this.canvas=canvas;this.ctx=canvas.getContext('2d')!;if(!deferArt){this.loadArt();this.loadDeferredArt()}this.falloutCanvas=document.createElement('canvas');this.falloutCtx=this.falloutCanvas.getContext('2d')!;this.fogCanvas=document.createElement('canvas');this.fogCanvas.width=Math.ceil(WORLD.width/2);this.fogCanvas.height=Math.ceil(WORLD.height/2);this.fogCtx=this.fogCanvas.getContext('2d')!;this.fogVisibleCanvas=document.createElement('canvas');this.fogVisibleCanvas.width=Math.ceil(WORLD.width/2);this.fogVisibleCanvas.height=Math.ceil(WORLD.height/2);this.fogVisibleCtx=this.fogVisibleCanvas.getContext('2d')!;this.fogStrictVisibleCanvas=document.createElement('canvas');this.fogStrictVisibleCanvas.width=Math.ceil(WORLD.width/2);this.fogStrictVisibleCanvas.height=Math.ceil(WORLD.height/2);this.fogStrictVisibleCtx=this.fogStrictVisibleCanvas.getContext('2d')!;this.fogSeenCanvas=document.createElement('canvas');this.fogSeenCanvas.width=Math.ceil(WORLD.width/2);this.fogSeenCanvas.height=Math.ceil(WORLD.height/2);this.fogSeenCtx=this.fogSeenCanvas.getContext('2d')!;this.fogMemoryCanvas=document.createElement('canvas');this.fogMemoryCanvas.width=Math.ceil(WORLD.width/2);this.fogMemoryCanvas.height=Math.ceil(WORLD.height/2);this.fogMemoryCtx=this.fogMemoryCanvas.getContext('2d')!;this.fogCtx.setTransform(.5,0,0,.5,0,0);this.fogVisibleCtx.setTransform(.5,0,0,.5,0,0);this.fogStrictVisibleCtx.setTransform(.5,0,0,.5,0,0);this.fogSeenCtx.setTransform(.5,0,0,.5,0,0);this.fogMemoryCtx.setTransform(.5,0,0,.5,0,0);this.resize();this.center(610,700)
    let seed=934752
    const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
    for(let i=0;i<260;i++){const x=rand()*WORLD.width,y=rand()*(WORLD.height-25),roll=rand(),kind=roll<.43?0:roll<.55?1:roll<.68?2:roll<.79?3:roll<.86?4:roll<.93?5:roll<.98?6:7;this.decorations.push({x,y,kind,size:8+rand()*5})}
  }
  private startImage(image:HTMLImageElement,url:string,retry=false){if(image.src===url&&image.complete&&image.naturalWidth>0)return;if(isArtImageLoading(image)){void queueArtImage(image,url,'high',retry);return}if(isArtImageFailed(image,url)&&!retry)return;void queueArtImage(image,url,'high',retry).then(loaded=>loaded?this.onLazyArtLoaded(url):this.onLazyArtFailed(url))}
  private startLazyArt(image:HTMLImageElement,url:string,priority:'high'|'low'='high',retry=false){
    if(image.src===url&&image.complete&&image.naturalWidth>0){if(priority==='high')image.fetchPriority='high';return}
    if(isArtImageLoading(image)){void queueArtImage(image,url,priority,retry);return}
    if(isArtImageFailed(image,url)&&!retry)return
    // A background request starts low, but the first visible draw should bump
    // that same in-flight request instead of leaving its fallback on screen.
    image.fetchPriority=priority
    void queueArtImage(image,url,priority,retry).then(loaded=>{if(loaded){this.onLazyArtLoaded(url);if(image===this.landscapeAtlas)this.terrainCache.clear()}else this.onLazyArtFailed(url)})
  }
  retryRequestedArt(includeNuclear=false){this.loadArt(true);this.loadDeferredArt(true,includeNuclear)}
  private prepareTerrainEraAtlas(){
    const buildTiles=()=>{if(!this.terrainEraAtlas.naturalWidth||!this.terrainEraAtlas.naturalHeight)return;const cellWidth=this.terrainEraAtlas.naturalWidth/2,cellHeight=this.terrainEraAtlas.naturalHeight/2;this.terrainEraLandTiles=Array.from({length:4},(_,era)=>{const tile=document.createElement('canvas');tile.width=Math.ceil(cellWidth);tile.height=Math.ceil(cellHeight);tile.getContext('2d')!.drawImage(this.terrainEraAtlas,era%2*cellWidth,Math.floor(era/2)*cellHeight,cellWidth,cellHeight,0,0,tile.width,tile.height);this.seamBlendGroundTile(tile);return tile});this.terrainCache.clear()}
    this.terrainEraAtlas.onload=buildTiles
    // Cached images may already be complete before this handler is installed.
    if(this.terrainEraAtlas.complete&&this.terrainEraAtlas.naturalWidth>0)buildTiles()
  }
  loadArt(retry=false,loadEraTerrain=true,startRequests=true){
    if(retry&&!loadEraTerrain&&this.terrainEraAtlas.src)this.terrainEraAtlas.src=''
    const buildingUrl=ACTIVE_GAME_ART_URL_BY_FILE['nanhai-building-atlas-v3.webp']
    this.buildingAtlases[0].fetchPriority='high'
    this.buildingAtlases[0].onload=()=>{const image=this.buildingAtlases[0],canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)return;context.drawImage(image,0,0);this.keyedBuildingAtlas=canvas;this.terrainCache.clear()}
    if(startRequests)this.startImage(this.buildingAtlases[0],buildingUrl,retry)
    this.terrainAtlas.fetchPriority='high'
    this.terrainAtlas.onload=()=>{const size=Math.floor(this.terrainAtlas.naturalHeight/2),sea=document.createElement('canvas'),land=document.createElement('canvas');sea.width=land.width=size;sea.height=land.height=size;sea.getContext('2d')!.drawImage(this.terrainAtlas,0,0,this.terrainAtlas.naturalWidth,size,0,0,size,size);land.getContext('2d')!.drawImage(this.terrainAtlas,0,size,this.terrainAtlas.naturalWidth,this.terrainAtlas.naturalHeight-size,0,0,size,size);this.terrainTiles={sea,land};this.terrainCache.clear()}
    if(startRequests)this.startImage(this.terrainAtlas,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-terrain-texture-v1.webp'],retry)
    this.prepareTerrainEraAtlas()
    if(loadEraTerrain&&startRequests)this.startImage(this.terrainEraAtlas,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-terrain-era-atlas-v1.webp'],retry)
    this.resourceAtlas.fetchPriority='high'
    if(startRequests)this.startImage(this.resourceAtlas,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-resource-atlas-v1.webp'],retry)
    if(retry&&startRequests)for(const [image,url] of [
      [this.carrierImage,ACTIVE_GAME_ART_URL_BY_FILE[AIRCRAFT_CARRIER_ART]],
      [this.seaAirAtlas,SEA_AIR_ATLAS_URL],
      [this.earlySeaAtlas,EARLY_SEA_ATLAS_URL],
      [this.landscapeAtlas,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-landscape-atlas-v1.webp']],
      [this.mineImage,ACTIVE_GAME_ART_URL_BY_FILE[DEDICATED_BUILDING_ART.mine]],
      [this.quarryImage,ACTIVE_GAME_ART_URL_BY_FILE[DEDICATED_BUILDING_ART.quarry]],
      [this.shelterImage,ACTIVE_GAME_ART_URL_BY_FILE[DEDICATED_BUILDING_ART.shelter]],
      [this.churchImage,ACTIVE_GAME_ART_URL_BY_FILE[DEDICATED_BUILDING_ART.church]],
      [this.windfarmImage,ACTIVE_GAME_ART_URL_BY_FILE[DEDICATED_BUILDING_ART.windfarm]],
      [this.plantationImage,ACTIVE_GAME_ART_URL_BY_FILE[DEDICATED_BUILDING_ART.plantation]],
      [this.wallSegmentImage,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-wall-segment-v2.webp']],
      [this.gateSegmentImage,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-gate-segment-v1.webp']],
      [this.ruinsImage,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-ruins-v1.webp']],
      [this.christmasAtlas,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-christmas-world-atlas-v1.webp']],
    ] as Array<[HTMLImageElement,string]>)if(image.src)this.startImage(image,url,true)
    if(retry&&startRequests)for(const faction of Object.keys(UNIT_ATLAS_URL) as Faction[])if(this.unitAtlases[faction].src)this.startImage(this.unitAtlases[faction],UNIT_ATLAS_URL[faction],true)
  }
  prepareBackgroundUnitArtImages(factions:readonly Faction[]){
    const images:Array<readonly [HTMLImageElement,string]>=[
      [this.carrierImage,ACTIVE_GAME_ART_URL_BY_FILE[AIRCRAFT_CARRIER_ART]],
      ...[...new Set(factions)].map(faction=>[this.aaVehicleImages[faction],AA_VEHICLE_URL[faction]] as const),
      ...[...new Set(factions)].map(faction=>[this.modernUnitAtlases[faction],MODERN_UNIT_ATLAS_URL[faction]] as const),
    ]
    for(const [image] of images)image.fetchPriority='low'
    return new Map<string,HTMLImageElement>(images.map(([image,url])=>[url,image] as const))
  }
  prepareEarlyBackgroundUnitArtImages(priority:'high'|'low'='low'){
    const images:Array<readonly [HTMLImageElement,string]>=[[this.earlySeaAtlas,EARLY_SEA_ATLAS_URL],[this.seaAirAtlas,SEA_AIR_ATLAS_URL]]
    // Keep these atlases out of the home-page preload, but decode them at high
    // priority before exposing any new match so ships and aircraft never use
    // geometric stand-ins in the initial battlefield frames.
    for(const [image] of images)image.fetchPriority=priority
    return new Map<string,HTMLImageElement>(images.map(([image,url])=>[url,image] as const))
  }
  prepareGiantMechArtImages(){
    const images:Array<readonly [HTMLImageElement,string]>=[
      [this.giantMechImage,ACTIVE_GAME_ART_URL_BY_FILE[COMMON_DEDICATED_UNIT_ART['giant-mech']]],
    ]
    for(const [image,url] of images){this.startLazyArt(image,url,'high')}
    return new Map<string,HTMLImageElement>(images.map(([image,url])=>[url,image] as const))
  }
  prepareBackgroundWorldArtImages(eras:readonly number[]=[]){
    const selectedEraFiles=new Set(selectEraWorldArtFiles(eras))
    const images:Array<readonly [HTMLImageElement,string]>=[
      [this.landscapeAtlas,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-landscape-atlas-v1.webp']],
      ...[...new Set(eras)].filter((era):era is 1|2|3=>era===1||era===2||era===3).flatMap(era=>[
        [this.buildingAtlases[era],ACTIVE_GAME_ART_URL_BY_FILE[ERA_BUILDING_ATLAS_ART[era]]] as const,
        [this.eraHouseImages[era-1],ACTIVE_GAME_ART_URL_BY_FILE[ERA_HOUSE_ART[era]]] as const,
      ]).filter(([,url])=>selectedEraFiles.has(url.split('/').pop()??'')),
    ]
    if(document.body.classList.contains('christmas-season'))images.push([this.christmasAtlas,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-christmas-world-atlas-v1.webp']])
    for(const [image] of images)image.fetchPriority='low'
    return new Map<string,HTMLImageElement>(images.map(([image,url])=>[url,image] as const))
  }
  prepareOpeningArtImages(factions:readonly Faction[],includeAntiAir=false){
    return new Map<string,HTMLImageElement>([
      ...this.prepareOpeningFactionArtImages(factions,includeAntiAir),
      ...this.prepareOpeningCoreArtImages(),
    ])
  }
  prepareOpeningFactionArtImages(factions:readonly Faction[],includeAntiAir=false){
    const images:Array<readonly [HTMLImageElement,string]>=[
      ...[...new Set(factions)].flatMap(faction=>[
        [this.unitAtlases[faction],IMMEDIATE_FACTION_UNIT_ART_URLS[faction][0]] as const,
        ...(includeAntiAir?[[this.aaVehicleImages[faction],IMMEDIATE_FACTION_UNIT_ART_URLS[faction][1]] as const]:[]),
      ]),
    ]
    for(const [image] of images)image.fetchPriority='high'
    return new Map<string,HTMLImageElement>(images.map(([image,url])=>[url,image] as const))
  }
  prepareOpeningCoreArtImages(){
    const images:Array<readonly [HTMLImageElement,string]>=[
      [this.buildingAtlases[0],ACTIVE_GAME_ART_URL_BY_FILE['nanhai-building-atlas-v3.webp']],
      [this.terrainAtlas,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-terrain-texture-v1.webp']],
      [this.resourceAtlas,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-resource-atlas-v1.webp']],
      ...(document.body.classList.contains('christmas-season')?[[this.christmasAtlas,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-christmas-world-atlas-v1.webp']] as const]:[]),
    ]
    for(const [image] of images)image.fetchPriority='high'
    return new Map<string,HTMLImageElement>(images.map(([image,url])=>[url,image] as const))
  }
  private seamBlendGroundTile(tile:HTMLCanvasElement){const context=tile.getContext('2d',{willReadFrequently:true});if(!context)return;const {width,height}=tile,source=context.getImageData(0,0,width,height),horizontal=context.createImageData(width,height),output=context.createImageData(width,height),band=Math.max(1,Math.min(40,Math.floor(Math.min(width,height)/8)));for(let y=0;y<height;y++)for(let x=0;x<width;x++){const edge=Math.min(x,width-1-x),weight=edge<band?(1-edge/band)*.5:0,oppositeX=width-1-x,index=(y*width+x)*4,opposite=(y*width+oppositeX)*4;for(let channel=0;channel<4;channel++)horizontal.data[index+channel]=source.data[index+channel]*(1-weight)+source.data[opposite+channel]*weight}for(let y=0;y<height;y++)for(let x=0;x<width;x++){const edge=Math.min(y,height-1-y),weight=edge<band?(1-edge/band)*.5:0,oppositeY=height-1-y,index=(y*width+x)*4,opposite=(oppositeY*width+x)*4;for(let channel=0;channel<4;channel++)output.data[index+channel]=horizontal.data[index+channel]*(1-weight)+horizontal.data[opposite+channel]*weight}context.putImageData(output,0,0)}
  loadDeferredArt(retry=false,includeNuclear=false){
    if(retry){
      for(let era=1;era<=3;era++){
        const atlas=this.buildingAtlases[era],house=this.eraHouseImages[era-1]
        if(atlas.src)this.startImage(atlas,ACTIVE_GAME_ART_URL_BY_FILE[ERA_BUILDING_ATLAS_ART[era]],true)
        if(house.src)this.startImage(house,ACTIVE_GAME_ART_URL_BY_FILE[ERA_HOUSE_ART[era as 1|2|3]],true)
      }
    }
    if(retry)for(const faction of Object.keys(AA_VEHICLE_URL) as Faction[]){if(this.aaVehicleImages[faction].src)this.startImage(this.aaVehicleImages[faction],AA_VEHICLE_URL[faction],true);if(this.modernUnitAtlases[faction].src)this.startImage(this.modernUnitAtlases[faction],MODERN_UNIT_ATLAS_URL[faction],true)}
    if(includeNuclear)this.loadNuclearArt(retry)
  }
  loadNuclearArt(retry=false,priority:'high'|'low'='high'){
    for(const image of [this.buildingAtlases[4],this.mechYardImage,this.nuclearPlantImage,this.giantMechImage,this.giantMechWalkImage,this.b2Image,this.nuclearBlastAtlas])image.fetchPriority=priority
    this.startImage(this.buildingAtlases[4],ACTIVE_GAME_ART_URL_BY_FILE['nanhai-building-atlas-nuclear-v1.webp'],retry)
    this.startImage(this.mechYardImage,ACTIVE_GAME_ART_URL_BY_FILE[DEDICATED_BUILDING_ART['mech-yard']],retry)
    this.startImage(this.nuclearPlantImage,ACTIVE_GAME_ART_URL_BY_FILE[DEDICATED_BUILDING_ART['nuclear-plant']],retry)
    this.startImage(this.giantMechImage,ACTIVE_GAME_ART_URL_BY_FILE[COMMON_DEDICATED_UNIT_ART['giant-mech']],retry)
    this.startImage(this.giantMechWalkImage,ACTIVE_GAME_ART_URL_BY_FILE[GIANT_MECH_WALK_ART],retry)
    this.startImage(this.b2Image,ACTIVE_GAME_ART_URL_BY_FILE[COMMON_DEDICATED_UNIT_ART.b2],retry)
    this.startImage(this.nuclearBlastAtlas,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-nuclear-blast-animations-v2.webp'],retry)
  }
  prepareNuclearArtImages(priority:'high'|'low'='high'){
    for(const image of [this.buildingAtlases[4],this.mechYardImage,this.nuclearPlantImage,this.giantMechImage,this.giantMechWalkImage,this.b2Image,this.nuclearBlastAtlas])image.fetchPriority=priority
    return new Map<string,HTMLImageElement>([
      [ACTIVE_GAME_ART_URL_BY_FILE['nanhai-building-atlas-nuclear-v1.webp'],this.buildingAtlases[4]],
      [ACTIVE_GAME_ART_URL_BY_FILE[DEDICATED_BUILDING_ART['mech-yard']],this.mechYardImage],
      [ACTIVE_GAME_ART_URL_BY_FILE[DEDICATED_BUILDING_ART['nuclear-plant']],this.nuclearPlantImage],
      [ACTIVE_GAME_ART_URL_BY_FILE[COMMON_DEDICATED_UNIT_ART['giant-mech']],this.giantMechImage],
      [ACTIVE_GAME_ART_URL_BY_FILE[GIANT_MECH_WALK_ART],this.giantMechWalkImage],
      [ACTIVE_GAME_ART_URL_BY_FILE[COMMON_DEDICATED_UNIT_ART.b2],this.b2Image],
      [ACTIVE_GAME_ART_URL_BY_FILE['nanhai-nuclear-blast-animations-v2.webp'],this.nuclearBlastAtlas],
    ])
  }
  prepareGiantMechArtForRendering(){
    const clean=(source:HTMLImageElement)=>{
      if(!source.complete||source.naturalWidth===0)return null
      const canvas=document.createElement('canvas');canvas.width=source.naturalWidth;canvas.height=source.naturalHeight
      const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)return null
      context.drawImage(source,0,0)
      const image=context.getImageData(0,0,canvas.width,canvas.height),pixels=image.data,width=canvas.width,height=canvas.height,count=width*height
      const matte=new Uint8Array(count),exterior=new Uint8Array(count),edgeDistance=new Uint8Array(count),queue=new Int32Array(count)
      for(let index=0;index<count;index++){
        const offset=index*4,red=pixels[offset],green=pixels[offset+1],blue=pixels[offset+2]
        matte[index]=red>120&&green<135&&blue<180&&red>green*1.32&&red>blue*1.28?1:0
      }
      // Find only the transparent background connected to the atlas boundary.
      let head=0,tail=0
      const enqueueExterior=(index:number)=>{if(exterior[index]||pixels[index*4+3]>12)return;exterior[index]=1;queue[tail++]=index}
      for(let x=0;x<width;x++){enqueueExterior(x);enqueueExterior((height-1)*width+x)}
      for(let y=1;y<height-1;y++){enqueueExterior(y*width);enqueueExterior(y*width+width-1)}
      while(head<tail){const index=queue[head++],x=index%width,y=Math.floor(index/width);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const nx=x+dx,ny=y+dy;if(nx<0||nx>=width||ny<0||ny>=height)continue;enqueueExterior(ny*width+nx)}}
      // Key-color spill is removed only through a short matte-only band from
      // that exterior. Never cross normal opaque art to reach red details.
      head=0;tail=0
      for(let index=0;index<count;index++)if(exterior[index]){const x=index%width,y=Math.floor(index/width);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const nx=x+dx,ny=y+dy;if(nx<0||nx>=width||ny<0||ny>=height)continue;const neighbor=ny*width+nx;if(matte[neighbor]&&!edgeDistance[neighbor]){edgeDistance[neighbor]=2;queue[tail++]=neighbor}}}
      while(head<tail){const index=queue[head++],distance=edgeDistance[index];if(distance>=5)continue;const x=index%width,y=Math.floor(index/width);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const nx=x+dx,ny=y+dy;if(nx<0||nx>=width||ny<0||ny>=height)continue;const neighbor=ny*width+nx;if(!matte[neighbor]||edgeDistance[neighbor])continue;edgeDistance[neighbor]=distance+1;queue[tail++]=neighbor}}
      for(let index=0;index<count;index++)if(matte[index]&&edgeDistance[index]>=2&&edgeDistance[index]<=5)pixels[index*4+3]=0
      // Clear RGB under fully transparent texels as well. Resampling a cleaned
      // atlas with stale matte colors in those texels can reintroduce a fringe.
      for(let index=0;index<count;index++){
        const offset=index*4
        if(pixels[offset+3]!==0)continue
        pixels[offset]=0;pixels[offset+1]=0;pixels[offset+2]=0
      }
      context.putImageData(image,0,0);return canvas
    }
    this.giantMechCleanImage??=clean(this.giantMechImage)
    this.giantMechWalkCleanImage??=clean(this.giantMechWalkImage)
    return Boolean(this.giantMechCleanImage)
  }
  private prepareMutantArtForRendering(){
    const source=this.mutantImage
    if(this.mutantCleanImage||!source.complete||source.naturalWidth===0)return Boolean(this.mutantCleanImage)
    const canvas=document.createElement('canvas');canvas.width=source.naturalWidth;canvas.height=source.naturalHeight
    const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)return false
    context.drawImage(source,0,0)
    const image=context.getImageData(0,0,canvas.width,canvas.height)
    image.data.set(cleanMutantMattePixels(image.data,canvas.width,canvas.height))
    context.putImageData(image,0,0);this.mutantCleanImage=canvas
    return true
  }
  resize(){this.width=innerWidth;this.height=innerHeight;this.dpr=Math.min(2,devicePixelRatio||1);this.canvas.width=Math.floor(this.width*this.dpr);this.canvas.height=Math.floor(this.height*this.dpr);this.canvas.style.width=`${this.width}px`;this.canvas.style.height=`${this.height}px`;this.clampCamera()}
  center(x:number,y:number){this.camera.x=x-this.width/(2*this.camera.zoom);this.camera.y=y-this.height/(2*this.camera.zoom);this.clampCamera()}
  focusNuclearBlast(x:number,y:number,size=480){const fitZoom=Math.min(this.width/(size*2.25),this.height/(size*2.55));this.targetZoom=this.camera.zoom=clamp(Math.min(this.targetZoom,fitZoom),.38,1.9);this.zoomAnchor=null;this.center(x,y)}
  clampCamera(){const maxX=Math.max(0,WORLD.width-this.width/this.camera.zoom),maxY=Math.max(0,WORLD.height-this.height/this.camera.zoom);this.camera.x=clamp(this.camera.x,0,maxX);this.camera.y=clamp(this.camera.y,0,maxY)}
  pan(dx:number,dy:number){this.camera.x+=dx/this.camera.zoom;this.camera.y+=dy/this.camera.zoom;this.clampCamera()}
  zoomAt(amount:number,x:number,y:number){const p=this.toWorld(x,y);this.targetZoom=clamp(this.targetZoom*amount,.65,1.9);this.zoomAnchor={screen:{x,y},world:p}}
  stepCamera(dt:number){const difference=this.targetZoom-this.camera.zoom;if(Math.abs(difference)<.0005){this.camera.zoom=this.targetZoom;this.zoomAnchor=null;return}this.camera.zoom+=(difference)*(1-Math.exp(-13*Math.max(0,dt)));if(this.zoomAnchor){this.camera.x=this.zoomAnchor.world.x-(this.zoomAnchor.screen.x-this.nuclearShakeOffset.x)/this.camera.zoom;this.camera.y=this.zoomAnchor.world.y-(this.zoomAnchor.screen.y-this.nuclearShakeOffset.y)/this.camera.zoom}this.clampCamera()}
  toWorld(x:number,y:number){return screenToWorldPoint({x,y},this.camera,this.nuclearShakeOffset)}
  toScreen(x:number,y:number){return{x:(x-this.camera.x)*this.camera.zoom+this.nuclearShakeOffset.x,y:(y-this.camera.y)*this.camera.zoom+this.nuclearShakeOffset.y}}
  worldViewportBounds(margin=0){const topLeft=this.toWorld(0,0),bottomRight=this.toWorld(this.width,this.height);return{left:topLeft.x-margin,top:topLeft.y-margin,right:bottomRight.x+margin,bottom:bottomRight.y+margin}}
  minimapRect(){return minimapRectForViewport(this.width,this.height)}
  commandMarker(x:number,y:number,mode:'move'|'attack-move'|'patrol'|'rally'='move'){
    this.commandMarkers.push({x,y,started:performance.now()/1000,mode})
    if(this.commandMarkers.length>12)this.commandMarkers.shift()
  }
  nuclearBlastStatus(x:number,y:number,time:number):'waiting'|'playing'|'complete'{const started=this.nuclearBlastStarts.get(`${Math.round(x)}:${Math.round(y)}`);return started===undefined?'waiting':time-started<NUCLEAR_BLAST_DURATION_SECONDS?'playing':'complete'}
  private nuclearShockAges(game:RTSGame|null,time:number){
    if(!game){this.nuclearShockPulses.clear();return[]}
    const active=new Map<string,{age:number;observedAt:number}>(),now=time,occurrences=new Map<string,number>()
    const startedAtValues=game.nuclearQuakePulses??game.nuclearShockZones.map(zone=>game.time-(zone.duration-zone.remaining))
    for(const startedAt of startedAtValues){
      const base=`${Math.round(startedAt*1000)}`,occurrence=occurrences.get(base)??0,key=`quake:${base}:${occurrence}`,previous=this.nuclearShockPulses.get(key)
      occurrences.set(base,occurrence+1)
      const age=previous?previous.age+Math.max(0,now-previous.observedAt):Math.max(0,game.time-startedAt)
      if(age<=NUCLEAR_QUAKE_DURATION_SECONDS)active.set(key,{age,observedAt:now})
    }
    this.nuclearShockPulses=active
    return[...active.values()].map(pulse=>pulse.age)
  }
  private nuclearShockCamera(game:RTSGame|null,time:number){
    return nuclearShockOffset(this.nuclearShockAges(game,time),window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false)
  }
  private nuclearShockNotice(game:RTSGame|null,time:number){
    if(!game||!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return
    const ages=this.nuclearShockAges(game,time).filter(age=>age>=0&&age<=NUCLEAR_QUAKE_DURATION_SECONDS)
    if(!ages.length)return
    const c=this.ctx,alpha=Math.max(...ages.map(age=>clamp(1-age/NUCLEAR_QUAKE_DURATION_SECONDS,.32,.92))),width=Math.min(340,this.width-32),x=(this.width-width)/2,y=Math.min(this.height-86,100)
    c.save();c.setTransform(this.dpr,0,0,this.dpr,0,0);c.globalAlpha=alpha;c.fillStyle='rgba(38,22,19,.9)';c.strokeStyle='#ffc778';c.lineWidth=2;c.beginPath();c.roundRect(x,y,width,44,11);c.fill();c.stroke();c.font='800 16px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff0cf';c.fillText('核爆衝擊波抵達',this.width/2,y+22);c.restore()
  }
  private purgeNuclearBuildingMemory(game:RTSGame,memory:Map<number,{building:BuildingState;era:number}>){
    const liveIds=new Set(game.buildings.filter(building=>building.hp>0).map(building=>building.id))
    const nuclearDestroyedIds=new Set(game.nuclearDestroyedBuildingIds)
    for(const [id,remembered] of memory){
      if(nuclearDestroyedIds.has(id)||nuclearBlastDestroyedMemory(remembered.building,liveIds.has(id),game.nuclearShockZones,game.falloutZones))memory.delete(id)
    }
  }
  private commandCues(time:number){
    const c=this.ctx,colors={move:'#f4d58c','attack-move':'#ff987f',patrol:'#c2a7f5',rally:'#8bd9c7'}
    this.commandMarkers=this.commandMarkers.filter(marker=>time-marker.started<.8)
    for(const marker of this.commandMarkers){
      const age=Math.max(0,time-marker.started),fade=1-age/.8,radius=14+age*48,color=colors[marker.mode]
      c.save();c.globalAlpha=fade;c.strokeStyle=color;c.fillStyle=color;c.shadowColor=color;c.shadowBlur=12;c.lineWidth=2.5
      c.beginPath();c.arc(marker.x,marker.y,radius,0,Math.PI*2);c.stroke()
      c.lineWidth=3;c.beginPath();for(let i=0;i<4;i++){const a=i*Math.PI/2,inner=radius-7,outer=radius+5;c.moveTo(marker.x+Math.cos(a)*inner,marker.y+Math.sin(a)*inner);c.lineTo(marker.x+Math.cos(a)*outer,marker.y+Math.sin(a)*outer)}c.stroke()
      c.globalAlpha=fade*.72;c.beginPath();c.arc(marker.x,marker.y,4,0,Math.PI*2);c.fill();c.restore()
    }
  }
  private teamBadge(x:number,y:number,team:Team,size=9,numbered=true,color='#f1d28d'){
    const c=this.ctx,shape=team%8
    c.save();c.fillStyle=color;c.strokeStyle='#101b20';c.lineWidth=Math.max(1,size*.18);c.beginPath()
    if(shape===0)c.arc(x,y,size*.5,0,Math.PI*2)
    else if(shape===1)c.rect(x-size*.43,y-size*.43,size*.86,size*.86)
    else if(shape===2){c.moveTo(x,y-size*.58);c.lineTo(x+size*.55,y+size*.43);c.lineTo(x-size*.55,y+size*.43);c.closePath()}
    else if(shape===3){c.moveTo(x,y-size*.6);c.lineTo(x+size*.55,y);c.lineTo(x,y+size*.6);c.lineTo(x-size*.55,y);c.closePath()}
    else if(shape===4||shape===5){const sides=shape===4?5:6;for(let index=0;index<sides;index++){const angle=-Math.PI/2+index*Math.PI*2/sides,px=x+Math.cos(angle)*size*.53,py=y+Math.sin(angle)*size*.53;if(index===0)c.moveTo(px,py);else c.lineTo(px,py)}c.closePath()}
    else if(shape===6){c.moveTo(x-size*.18,y-size*.58);c.lineTo(x+size*.18,y-size*.58);c.lineTo(x+size*.18,y-size*.18);c.lineTo(x+size*.58,y-size*.18);c.lineTo(x+size*.58,y+size*.18);c.lineTo(x+size*.18,y+size*.18);c.lineTo(x+size*.18,y+size*.58);c.lineTo(x-size*.18,y+size*.58);c.lineTo(x-size*.18,y+size*.18);c.lineTo(x-size*.58,y+size*.18);c.lineTo(x-size*.58,y-size*.18);c.lineTo(x-size*.18,y-size*.18);c.closePath()}
    else{c.moveTo(x-size*.58,y-size*.38);c.lineTo(x,y-size*.38);c.lineTo(x+size*.58,y);c.lineTo(x,y+size*.38);c.lineTo(x-size*.58,y+size*.38);c.lineTo(x-size*.2,y);c.closePath()}
    c.fill();c.stroke()
    if(numbered&&size>=7){c.font=`900 ${Math.max(6,size*.72)}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.lineWidth=Math.max(1,size*.13);c.strokeStyle='#101b20';c.fillStyle='#fff8e6';c.strokeText(String(team+1),x,y+.25);c.fillText(String(team+1),x,y+.25)}
    c.restore()
  }
  private islandPath(c:CanvasRenderingContext2D,island:{x:number;y:number;rx:number;ry:number},scale=1){const steps=720;c.beginPath();for(let i=0;i<=steps;i++){const angle=i/steps*Math.PI*2,shape=islandBoundaryRadius(island,angle)*scale,x=island.x+Math.cos(angle)*island.rx*shape,y=island.y+Math.sin(angle)*island.ry*shape;if(i===0)c.moveTo(x,y);else c.lineTo(x,y)}c.closePath()}
  minimapContains(x:number,y:number){const r=this.minimapRect();return x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h}
  minimapPanTo(x:number,y:number){const r=this.minimapRect();x=clamp(x,r.x,r.x+r.w);y=clamp(y,r.y,r.y+r.h);this.center((x-r.x)/r.w*WORLD.width,(y-r.y)/r.h*WORLD.height)}
  minimapClick(x:number,y:number){if(!this.minimapContains(x,y))return false;this.minimapPanTo(x,y);return true}
  private terrainBase(mapId:MapId,era:number){const c=this.ctx,style=ERA_GROUND_STYLES[clamp(era,0,4)],palette=mapId==='lowland'?style.lowland:style.coast
    const sea=c.createLinearGradient(0,0,0,WORLD.height);sea.addColorStop(0,'#276277');sea.addColorStop(1,'#153e5e');c.fillStyle=sea;c.fillRect(0,0,WORLD.width,WORLD.height);if(this.terrainTiles){c.save();c.globalAlpha=.52;const water=c.createPattern(this.terrainTiles.sea,'repeat');if(water){c.fillStyle=water;c.fillRect(0,0,WORLD.width,WORLD.height)}c.restore()}
    if(MAPS[mapId].islands.length){for(const island of MAPS[mapId].islands){c.fillStyle=era===0?'#b5a078':style.trail;this.islandPath(c,island,1.08);c.fill();c.fillStyle=era===0?'#476f50':palette[0];this.islandPath(c,island,.94);c.fill()}this.paintLandTexture(mapId,era)}
    else{
      const land=c.createLinearGradient(0,0,0,WORLD.height);land.addColorStop(0,palette[0]);land.addColorStop(.65,palette[1]);land.addColorStop(1,palette[2]);c.fillStyle=land;c.beginPath();c.moveTo(0,0);c.lineTo(WORLD.width,0);for(let x=WORLD.width;x>=0;x-=18)c.lineTo(x,coastlineAt(mapId,x));c.closePath();c.fill()
      // Soft, uneven ground cover replaces the old 80px checkerboard tiles.
      c.save();for(let y=35;y< WORLD.height;y+=47)for(let x=26;x<WORLD.width;x+=53){if(!isLandAt(mapId,x,y))continue;const n=Math.sin(x*.037+y*.021)+Math.cos(x*.019-y*.043);if(n<.55)continue;c.globalAlpha=.035+Math.min(.045,(n-.55)*.035);c.fillStyle=(Math.sin(x*.011+y*.029)>0)?'#d4c884':'#172f35';c.beginPath();c.ellipse(x,y,13+Math.abs(Math.sin(x*.03))*14,7+Math.abs(Math.cos(y*.02))*8,Math.sin(x+y)*.6,0,Math.PI*2);c.fill()}c.restore()
      c.fillStyle=style.trail;c.beginPath();c.moveTo(0,coastlineAt(mapId,0)-48);for(let x=0;x<=WORLD.width;x+=24)c.lineTo(x,coastlineAt(mapId,x)-42);for(let x=WORLD.width;x>=0;x-=24)c.lineTo(x,coastlineAt(mapId,x)+42);c.closePath();c.fill()
      this.paintLandTexture(mapId,era)
    }
    this.startLazyArt(this.landscapeAtlas,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-landscape-atlas-v1.webp'])
    if(this.landscapeAtlas.complete&&this.landscapeAtlas.naturalWidth){const cellWidth=this.landscapeAtlas.naturalWidth/4,cellHeight=this.landscapeAtlas.naturalHeight/2;c.save();c.filter=style.decoration;for(const d of this.decorations){if(!isLandAt(mapId,d.x,d.y))continue;const size=d.size*(d.kind<=2?5.2:4.6);c.drawImage(this.landscapeAtlas,(d.kind%4)*cellWidth,Math.floor(d.kind/4)*cellHeight,cellWidth,cellHeight,d.x-size/2,d.y-size*.87,size,size)}c.restore()}
    if(!MAPS[mapId].islands.length){c.fillStyle='#645b43';c.globalAlpha=.38;c.beginPath();c.moveTo(290,720);c.bezierCurveTo(700,680,700,500,1100,420);c.bezierCurveTo(1500,500,1500,680,1910,720);c.lineWidth=70;c.strokeStyle=style.trail;c.stroke();c.globalAlpha=1}
  }
  private paintLandTexture(mapId:MapId,era:number){const tiles=this.terrainTiles,c=this.ctx;if(!tiles)return;if(era>0)this.startLazyArt(this.terrainEraAtlas,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-terrain-era-atlas-v1.webp'],'high');const patternTile=era>0?this.terrainEraLandTiles[era-1]??tiles.land:tiles.land;c.save();c.globalAlpha=era===0?.56:.68;const pattern=c.createPattern(patternTile,'repeat');if(pattern){c.fillStyle=pattern;if(MAPS[mapId].islands.length){for(const island of MAPS[mapId].islands){this.islandPath(c,island,.94);c.fill()}}else{c.beginPath();c.moveTo(0,0);c.lineTo(WORLD.width,0);for(let x=WORLD.width;x>=0;x-=18)c.lineTo(x,coastlineAt(mapId,x));c.closePath();c.fill()}}c.restore()}
  private majorityTerrainEra(eras:readonly number[]){const sorted=eras.map(era=>clamp(Math.trunc(Number.isFinite(era)?era:0),0,4)).sort((a,b)=>a-b);if(!sorted.length)return 0;const counts=new Map<number,number>();for(const era of sorted)counts.set(era,(counts.get(era)??0)+1);const maxVotes=Math.max(...counts.values());if(maxVotes>1)return Math.min(...[...counts].filter(([,votes])=>votes===maxVotes).map(([era])=>era));return sorted[Math.floor((sorted.length-1)/2)]}
  private terrainEraAt(time:number){const transition=this.terrainEraTransition;if(!transition)return this.terrainTargetEra??0;const progress=clamp((time-transition.started)/2.6,0,1);if(progress>=1){this.terrainEraTransition=null;return transition.to}return transition.from+(transition.to-transition.from)*progress}
  private terrainLayer(mapId:MapId,era:number){const key=`${mapId}:${era}`;let cached=this.terrainCache.get(key);if(!cached){cached=document.createElement('canvas');cached.width=WORLD.width;cached.height=WORLD.height;const visibleCtx=this.ctx;this.ctx=cached.getContext('2d')!;this.terrainBase(mapId,era);this.ctx=visibleCtx;this.terrainCache.set(key,cached)}return cached}
  private terrain(time:number,mapId:MapId,participantEras:readonly number[]=[]){const target=this.majorityTerrainEra(participantEras);if(this.terrainTargetEra===null)this.terrainTargetEra=target;else if(target!==this.terrainTargetEra){const from=this.terrainEraAt(time);this.terrainEraTransition={from,to:target,started:time};this.terrainTargetEra=target}const era=this.terrainEraAt(time),low=Math.floor(era),high=Math.ceil(era),blend=era-low,c=this.ctx,needed=new Set([low,high]);c.drawImage(this.terrainLayer(mapId,low),0,0);if(high!==low){c.save();c.globalAlpha=blend;c.drawImage(this.terrainLayer(mapId,high),0,0);c.restore()}const prefix=`${mapId}:`;for(const key of this.terrainCache.keys())if(!key.startsWith(prefix)||!needed.has(Number(key.slice(prefix.length))))this.terrainCache.delete(key);c.strokeStyle='#ffffff16';c.lineWidth=2;for(let y=45;y<WORLD.height;y+=52)for(let x=30;x<WORLD.width;x+=120){if(isLandAt(mapId,x,y))continue;c.beginPath();const offset=Math.sin(time*1.2+x*.01+y*.03)*10;c.moveTo(x+offset,y);c.quadraticCurveTo(x+36+offset,y-5,x+67+offset,y);c.stroke()}}
  private christmasDressing(time:number,mapId:MapId){
    if(!document.body.classList.contains('christmas-season'))return
    this.startLazyArt(this.christmasAtlas,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-christmas-world-atlas-v1.webp'])
    if(!this.christmasAtlas.complete||!this.christmasAtlas.naturalWidth)return
    const image=this.christmasAtlas,c=this.ctx,cellWidth=image.naturalWidth/4,cellHeight=image.naturalHeight/2
    for(const d of this.decorations){
      if(!isLandAt(mapId,d.x,d.y))continue
      const bucket=(Math.floor(d.x/83)+Math.floor(d.y/71))%11
      const sprite=bucket<2?bucket:bucket===4?2:bucket===7?4:bucket===9?6:-1
      if(sprite<0)continue
      const size=sprite<2?clamp(d.size*5.7,52,76):sprite===2?clamp(d.size*4.3,38,56):sprite===4?clamp(d.size*3.7,34,48):clamp(d.size*4.8,42,62)
      const cell=sprite<4?sprite:sprite<8?sprite-4+4:sprite
      const sx=(cell%4)*cellWidth,sy=Math.floor(cell/4)*cellHeight
      c.save()
      if(sprite===4){const glow=.13+((Math.sin(time*.003+d.x*.04+d.y*.02)+1)*.045);c.fillStyle=`rgba(255,205,106,${glow})`;c.beginPath();c.arc(d.x,d.y-5,size*.72,0,Math.PI*2);c.fill()}
      c.drawImage(image,sx,sy,cellWidth,cellHeight,d.x-size/2,d.y-size*.82,size,size)
      c.restore()
    }
  }
  private territories(game:RTSGame,team:Team){const c=this.ctx;for(const b of game.buildings){if(b.progress<1||!['hq','outpost'].includes(b.type))continue;const r=b.type==='hq'?420:320;c.fillStyle=game.isAlly(b.team,team)?'#87d5d008':'#ef8d7e08';c.strokeStyle=game.isAlly(b.team,team)?'#87d5d025':'#ef8d7e25';c.lineWidth=2;c.beginPath();c.arc(b.x,b.y,r,0,Math.PI*2);c.fill();c.stroke()}}
  private resources(game:RTSGame,team:Team){
    const c=this.ctx
    let memory=this.rememberedResources.get(team);if(!memory){memory=new Map();this.rememberedResources.set(team,memory)}
    const drawnRuins=new Set<number>()
    for(const n of game.nodes){
      if(game.isInFallout(n))continue
      if(game.isVisible(team,n))memory.set(n.id,n.amount)
      else if(!memory.has(n.id))continue
      const amount=game.isVisible(team,n)?n.amount:memory.get(n.id)!,exhausted=amount<1,col=exhausted?'#65645a':({food:'#e9c67a',wood:'#84b787',stone:'#aebbc5',metal:'#8bb5cf',fuel:'#ddaa79'} as const)[n.type],index=({food:0,wood:1,stone:2,metal:3,fuel:4} as const)[n.type]
      if(n.ruinId!==undefined){this.startLazyArt(this.ruinsImage,ACTIVE_GAME_ART_URL_BY_FILE['nanhai-ruins-v1.webp']);if(!drawnRuins.has(n.ruinId)&&this.ruinsImage.complete&&this.ruinsImage.naturalWidth){drawnRuins.add(n.ruinId);c.fillStyle='#182a2870';c.beginPath();c.ellipse(n.x,n.y+20,46,15,0,0,Math.PI*2);c.fill();c.drawImage(this.ruinsImage,n.x-62,n.y-48,124,92)}continue}
      if(!this.resourceAtlas.complete||!this.resourceAtlas.naturalWidth)continue
      c.fillStyle='#182a2870';c.beginPath();c.ellipse(n.x,n.y+20,28,10,0,0,Math.PI*2);c.fill()
      const cellWidth=this.resourceAtlas.naturalWidth/5,cellHeight=this.resourceAtlas.naturalHeight
      c.save();c.globalAlpha=exhausted ? .48 : 1
      if(exhausted&&n.type==='wood'&&this.landscapeAtlas.complete){const stumpWidth=this.landscapeAtlas.naturalWidth/4,stumpHeight=this.landscapeAtlas.naturalHeight/2;c.drawImage(this.landscapeAtlas,0,stumpHeight,stumpWidth,stumpHeight,n.x-31,n.y-40,62,62)}
      else c.drawImage(this.resourceAtlas,index*cellWidth,0,cellWidth,cellHeight,n.x-31,n.y-42,62,62)
      c.restore()
      c.fillStyle='#152d31';c.fillRect(n.x-20,n.y+25,40,5);c.fillStyle=col;c.fillRect(n.x-20,n.y+25,40*clamp(amount/n.maxAmount,0,1),5)
      if(exhausted&&game.naturalNodeRegrowthRate(n)>0){c.save();c.fillStyle='#102b2dcc';c.strokeStyle='#d7edb6';c.lineWidth=2;c.beginPath();c.arc(n.x+23,n.y-29,10,0,Math.PI*2);c.fill();c.stroke();c.fillStyle='#e7f5d0';c.font='bold 14px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('↻',n.x+23,n.y-29);c.restore()}
    }
  }
  private drawConstructionStage(b:BuildingState,x:number,y:number,width:number,height:number,draw:()=>void){
    const c=this.ctx,reveal=clamp(.12+b.progress*.88,0,1),visibleHeight=height*reveal
    c.save();c.beginPath();c.rect(x,y+height-visibleHeight,width,visibleHeight);c.clip();draw();c.restore()
  }
  private buildingSprite(b:BuildingState,game:RTSGame,team:Team,era=game.era[b.team]){
    const size=clamp(BUILDING[b.type].radius*2.7,82,190),c=this.ctx
    const width=b.type==='church'?clamp(BUILDING[b.type].radius*3.2,112,156):b.type==='mech-yard'?clamp(BUILDING[b.type].radius*3.6,150,200):size
    const dedicatedSource=b.type==='church'?this.churchImage:b.type==='mech-yard'?this.mechYardImage:b.type==='nuclear-plant'?this.nuclearPlantImage:b.type==='plantation'?this.plantationImage:b.type==='windfarm'&&era===0?this.windfarmImage:undefined
    const dedicatedImage=dedicatedSource?.complete&&dedicatedSource.naturalWidth>0?dedicatedSource:undefined
    if(b.type==='mech-yard')this.startLazyArt(this.mechYardImage,ACTIVE_GAME_ART_URL_BY_FILE[DEDICATED_BUILDING_ART['mech-yard']])
    if(b.type==='nuclear-plant')this.startLazyArt(this.nuclearPlantImage,ACTIVE_GAME_ART_URL_BY_FILE[DEDICATED_BUILDING_ART['nuclear-plant']])
    if(b.type==='plantation')this.startLazyArt(this.plantationImage,ACTIVE_GAME_ART_URL_BY_FILE[DEDICATED_BUILDING_ART.plantation])
    const damageType=b.type==='hq'||b.type==='house'||b.type==='barracks'||b.type==='stable'||b.type==='forge'||b.type==='range'||b.type==='tower'||b.type==='nuclear-plant'||b.type==='mech-yard'?b.type:undefined
    const damageImage=damageType?this.buildingDamageImages[damageType]:undefined
    const damageEraMatches=Boolean(damageType&&(era===0?damageType!=='nuclear-plant'&&damageType!=='mech-yard':era===4&&(damageType==='nuclear-plant'||damageType==='mech-yard')))
    const useMatchedDamage=Boolean(damageType&&damageImage&&damageEraMatches&&b.maxHp>0&&b.hp/b.maxHp<.58)
    if(damageType&&damageImage&&useMatchedDamage)this.startLazyArt(damageImage,ACTIVE_GAME_ART_URL_BY_FILE[BUILDING_DAMAGE_ART[damageType]])
    if(era===4)this.startLazyArt(this.buildingAtlases[4],ACTIVE_GAME_ART_URL_BY_FILE['nanhai-building-atlas-nuclear-v1.webp'])
    if(era>0&&era<4)this.startLazyArt(this.buildingAtlases[era],ACTIVE_GAME_ART_URL_BY_FILE[ERA_BUILDING_ATLAS_ART[era]])
    if(b.type==='house'&&era>0&&era<4)this.startLazyArt(this.eraHouseImages[era-1],ACTIVE_GAME_ART_URL_BY_FILE[ERA_HOUSE_ART[era as 1|2|3]])
    const loadedDamageImage=useMatchedDamage&&damageImage?.complete&&damageImage.naturalWidth>0?damageImage:undefined
    const displayedDedicatedImage=loadedDamageImage??dedicatedImage
    const height=displayedDedicatedImage?width*displayedDedicatedImage.naturalHeight/displayedDedicatedImage.naturalWidth:size
    const x=b.x-width/2,y=b.y-height*.88
    if(displayedDedicatedImage){
      this.drawConstructionStage(b,x,y,width,height,()=>c.drawImage(displayedDedicatedImage,x,y,width,height))
    }else{
      const baseAtlas=this.buildingAtlases[0]
      const requestedAtlas=this.buildingAtlases[era]??baseAtlas
      // Era artwork is requested lazily. Keep the already-decoded base sprite
      // on screen during that request instead of dropping into Canvas geometry.
      const atlas=era===0?(this.keyedBuildingAtlas??baseAtlas):requestedAtlas.complete&&requestedAtlas.naturalWidth>=4?requestedAtlas:baseAtlas
      const houseImage=b.type==='house'&&era>0?this.eraHouseImages[era-1]:undefined
      const useEraHouse=Boolean(houseImage?.complete&&houseImage.naturalWidth>0)
      const useMatchedImage=Boolean(useMatchedDamage&&damageImage?.complete&&damageImage.naturalWidth>0)
      const image=useMatchedImage?damageImage!:useEraHouse?houseImage!:atlas
      const imageWidth=image instanceof HTMLCanvasElement?image.width:image.naturalWidth
      const imageHeight=image instanceof HTMLCanvasElement?image.height:image.naturalHeight
      if(imageWidth<4||(image instanceof HTMLImageElement&&(!image.complete||image.naturalWidth<4)))return false
      const cell=imageWidth/4,cellHeight=imageHeight/3
      const cellByType:Partial<Record<BuildingType,readonly [number,number]>>={
        ...BUILDING_ATLAS_CELLS,
        // While a dedicated sprite downloads, use a nearby finished atlas
        // building instead of the generic polygon renderer.
        church:[0,0],
        'mech-yard':[2,1],
        'nuclear-plant':[0,1],
      }
      const cellPosition=cellByType[b.type]
      if(!cellPosition)return false
      const [column,row]=cellPosition,x=b.x-size/2,y=b.y-size*.88
      if(useMatchedImage||useEraHouse)this.drawConstructionStage(b,x,y,size,size,()=>c.drawImage(image,x,y,size,size))
      else this.drawConstructionStage(b,x,y,size,size,()=>c.drawImage(image,column*cell,row*cellHeight,cell,cellHeight,x,y,size,size))
    }
    const teamColor=game.isAlly(b.team,team)?FACTIONS[game.factions[b.team]].color:'#ef8b79'
    c.save();c.textAlign='center';c.textBaseline='middle';c.font='800 11px system-ui,sans-serif'
    const label=BUILDING_NAMES[b.type],labelWidth=Math.max(42,c.measureText(label).width+28),labelX=b.x,labelY=b.y+7
    R(c,labelX-labelWidth/2,labelY-9,labelWidth,18,8,'#10212bea');R(c,labelX-labelWidth/2,labelY-9,3,18,2,teamColor)
    this.teamBadge(labelX-labelWidth/2+12,labelY,b.team,9,true,FACTIONS[game.factions[b.team]].color)
    T(c,label,labelX+7,labelY,10,'#fff2d5',800);c.restore()
    this.factionTrim(b,game)
    if(b.type==='hq')this.hqName(b,game,team,b.y-size*.94)
    this.hpBar(b.x,b.y-height*.94-9,Math.max(width*.64,BUILDING[b.type].radius*1.65),b.hp,b.maxHp,game.isAlly(b.team,team)?team:(team===0?1:0),team)
    if(game.selected.has(b.id)){c.strokeStyle='#ffe098';c.lineWidth=2;c.strokeRect(x-7,y-7,width+14,height+14)}
    return true
  }
  private constructionFx(b:BuildingState,time:number){
    if(b.progress>=1)return
    const c=this.ctx,r=BUILDING[b.type].radius,progress=clamp(b.progress,0,1),height=r*.92,half=r*.88,top=b.y+height-height*2*(.12+progress*.88)
    c.save();c.lineCap='round';c.lineJoin='round'
    const beam=(x1:number,y1:number,x2:number,y2:number,color:string,width:number)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()}
    // Grow a timber frame around the bottom-up revealed building art so each
    // progress stage reads as construction instead of a finished asset under a tint.
    c.globalAlpha=.72
    for(const side of [-1,1]){
      const x=b.x+side*half
      beam(x,top,x,b.y+height,'#493b2b',5)
      beam(x,top,x,b.y+height,'#d1b477',2)
      for(let level=0;level<4;level++){
        const amount=(level+1)/4
        if(amount>progress+.16)continue
        const y=b.y+height-amount*height*2
        beam(b.x-half,y,b.x+half,y,'#4a3a28',4)
        beam(b.x-half,y-1,b.x+half,y-1,'#d7bb80',2)
      }
    }
    beam(b.x-half,top,b.x+half,b.y+height,'#c9ab72',2)
    beam(b.x+half,top,b.x-half,b.y+height,'#c9ab72',2)
    // A warm work light and drifting dust make active construction readable at game zoom.
    const pulse=.55+.45*Math.sin(time*8+b.id)
    const glow=c.createRadialGradient(b.x,b.y,2,b.x,b.y,r*.8)
    glow.addColorStop(0,`rgba(255,218,142,${.26*pulse})`);glow.addColorStop(1,'rgba(255,196,112,0)')
    c.fillStyle=glow;c.beginPath();c.ellipse(b.x,b.y,r*.82,r*.64,0,0,Math.PI*2);c.fill()
    for(let i=0;i<3;i++){
      const phase=(time*1.1+i/3+b.id*.173)%1,side=i-1
      c.globalAlpha=.18*(1-phase);c.fillStyle='#d9cbb0';c.beginPath()
      c.arc(b.x+side*r*.37+Math.sin(phase*7+i)*r*.08,b.y+height*.35-phase*r*.55,2+phase*3,0,Math.PI*2);c.fill()
    }
    c.restore()
  }
  private buildingDamageFx(b:BuildingState,time:number,era=0){
    if(b.progress<1||b.maxHp<=0)return
    const health=clamp(b.hp/b.maxHp,0,1),wear=clamp((.78-health)/.78,0,1)
    if(wear<=0)return
    // Selected early-era buildings have matched medium-damage sprites.
    // Avoid stacking generic fractures over their baked roof and facade damage.
    const isAncientMatchedDamage=b.type==='hq'||b.type==='house'||b.type==='barracks'||b.type==='stable'||b.type==='forge'||b.type==='range'||b.type==='tower'
    const isNuclearMatchedDamage=b.type==='nuclear-plant'||b.type==='mech-yard'
    const usesMatchedDamageArt=(isAncientMatchedDamage&&era===0||isNuclearMatchedDamage&&era===4)&&health<.58&&!!this.buildingDamageImages[b.type]?.complete&&!!this.buildingDamageImages[b.type]?.naturalWidth
    // Medium raster variants carry baked cracks, but severe damage still needs
    // an additional stage so a nearly destroyed building does not look frozen
    // at the same state as one that has just crossed the medium-damage gate.
    const severeDamageOverlays=usesMatchedDamageArt&&health<.28
    const c=this.ctx,r=BUILDING[b.type].radius,side=b.id%2?1:-1,phase=(time*2.15+b.id*.731)%1
    c.save();c.translate(b.x,b.y)
    // A faint first-stage fracture appears before medium damage. Hairlines
    // deepen smoothly with wear and stay as decals over the raster artwork.
    if((!usesMatchedDamageArt||severeDamageOverlays)&&wear>.025){
      const crackAlpha=.34+clamp((wear-.015)/.52,0,1)*.66
      c.lineCap='round';c.lineJoin='round';c.lineWidth=Math.max(1.55,r*.034)
      c.strokeStyle=`rgba(190,172,137,${crackAlpha*.78})`;c.lineWidth=Math.max(2,r*.042)
      for(let branch=0;branch<2;branch++){
        const x=side*r*(.17+branch*.2),y=-r*(.78-branch*.06),bend=side*(branch%2?1:-1)
        c.beginPath();c.moveTo(x,y);c.lineTo(x+bend*r*.1,y+r*.12);c.lineTo(x+bend*r*.06,y+r*.25);c.lineTo(x+bend*r*.17,y+r*.34);c.stroke()
      }
      c.strokeStyle=`rgba(25,25,22,${crackAlpha*.92})`;c.lineWidth=Math.max(1.65,r*.039)
      for(let branch=0;branch<2;branch++){
        const x=side*r*(.17+branch*.2),y=-r*(.78-branch*.06),bend=side*(branch%2?1:-1)
        c.beginPath();c.moveTo(x,y);c.lineTo(x+bend*r*.1,y+r*.12);c.lineTo(x+bend*r*.06,y+r*.25);c.lineTo(x+bend*r*.17,y+r*.34);c.stroke()
        c.beginPath();c.moveTo(x+bend*r*.06,y+r*.25);c.lineTo(x-bend*r*.08,y+r*.3);c.stroke()
      }
    }
    if((!usesMatchedDamageArt||severeDamageOverlays)&&health<.68){
      const soot=clamp((.68-health)/.5,0,1)*.42
      for(let patch=0;patch<2;patch++){
        const x=side*r*(.43+patch*.14),y=r*(-.31+patch*.08),rx=r*(.18+patch*.025),ry=r*(.12+patch*.02)
        const stain=c.createRadialGradient(x,y,rx*.08,x,y,rx)
        stain.addColorStop(0,`rgba(31,30,28,${soot})`);stain.addColorStop(.62,`rgba(43,39,34,${soot*.72})`);stain.addColorStop(1,'rgba(43,39,34,0)')
        c.fillStyle=stain;c.beginPath();c.ellipse(x,y,rx,ry,side*.18,0,Math.PI*2);c.fill()
      }
    }
    if((!usesMatchedDamageArt||severeDamageOverlays)&&health<.58){
      // Recessed breaks and a few grounded fragments make medium/heavy damage
      // read as missing structure rather than a color filter over the sprite.
      const severity=clamp((.58-health)/.38,0,1),pieces=health<.28?4:health<.38?3:2
      c.lineJoin='round';c.lineWidth=Math.max(1.35,r*.028)
      for(let piece=0;piece<pieces;piece++){
        const sideOffset=((piece%2)*2-1),x=side*r*(.24+(piece%2)*.22),y=-r*(1.02+Math.floor(piece/2)*.13),w=r*(.14+(piece%2)*.035),h=r*(.105+(piece%3)*.012)
        c.globalAlpha=.42+severity*.38;c.fillStyle='#171c1b';c.strokeStyle='#d0a16a'
        c.beginPath();c.moveTo(x-w,y-h*.2);c.lineTo(x-w*.34,y-h);c.lineTo(x+w*.62,y-h*.68);c.lineTo(x+w,y+h*.08);c.lineTo(x+w*.22,y+h);c.lineTo(x-w*.52,y+h*.62);c.closePath();c.fill();c.stroke()
        if(severity>.42){
          const baseX=sideOffset*r*(.24+piece*.045),baseY=r*(.57+(piece%2)*.07),chip=r*(.025+(piece%3)*.008)
          c.globalAlpha=.24+severity*.24;c.fillStyle=piece%2?'#7d6c53':'#a18a68';c.beginPath();c.moveTo(baseX-chip,baseY);c.lineTo(baseX-chip*.25,baseY-chip*1.4);c.lineTo(baseX+chip,baseY-chip*.22);c.closePath();c.fill()
        }
      }
    }
    if(health<.42&&COMBUSTIBLE_BUILDING_TYPES.has(b.type)){
      const intensity=clamp((.42-health)/.32,0,1)
      c.globalAlpha=1
      const fireSide=b.type==='house'?-side:side
      const roofFire=b.type==='house'||b.type==='barracks'||b.type==='stable'
      const fireBase=b.type==='house'?1.56:b.type==='barracks'?1.14:b.type==='stable'?1.12:.38
      const smokeSide=roofFire?fireSide:side
      // Keep fire confined to the damaged structure. Additive screen blending
      // lifts the whole terrain beneath large or overlapping fire layers and
      // can make ordinary building attacks look like a full-screen flash.
      c.globalCompositeOperation='source-over'
      for(let flame=0;flame<2;flame++){
        const pulse=1+.035*Math.sin(time*4+b.id*1.91+flame*1.7),x=fireSide*r*(.42+flame*.2),y=-r*(roofFire?fireBase-flame*.08:.38-flame*.04),height=Math.max(r*(roofFire?.38+intensity*.42:.27+intensity*.38)*(flame===0?1:.74)*pulse,22/Math.max(this.camera.zoom,.5)),width=Math.max(r*(roofFire?.17+intensity*.05:.12+intensity*.05),10/Math.max(this.camera.zoom,.5))
        const fire=c.createLinearGradient(x,y+height*.48,x,y-height)
        fire.addColorStop(0,`rgba(255,76,18,${.95*intensity})`);fire.addColorStop(.48,`rgba(255,166,38,${.98*intensity})`);fire.addColorStop(1,`rgba(255,238,166,${.4*intensity})`)
        const drawFlame=()=>{c.beginPath();c.moveTo(x-width,y+height*.42);c.quadraticCurveTo(x-width*.78,y-height*.08,x,y-height);c.quadraticCurveTo(x+width*.88,y-height*.15,x+width,y+height*.42);c.quadraticCurveTo(x,y+height*.58,x-width,y+height*.42);c.closePath()}
        c.fillStyle=fire;drawFlame();c.fill()
        c.fillStyle=`rgba(255,224,112,${.92*intensity})`;c.beginPath();c.moveTo(x-width*.34,y+height*.34);c.quadraticCurveTo(x-width*.27,y-height*.05,x,y-height*.48);c.quadraticCurveTo(x+width*.3,y-height*.08,x+width*.34,y+height*.34);c.quadraticCurveTo(x,y+height*.45,x-width*.34,y+height*.34);c.closePath();c.fill()
      }
      c.globalCompositeOperation='source-over'
      for(let puff=0;puff<(roofFire?3:2);puff++){
        const lift=((phase+puff/3)%1)*r*.78,x=smokeSide*r*(roofFire?.68+puff*.1:.18+puff*.13)+Math.sin(time*1.7+b.id+puff)*r*.045,y=-r*(roofFire?fireBase:.22)-lift,size=Math.max(r*(roofFire?.2+puff*.035:.2+puff*.06),(roofFire?24:12)/Math.max(this.camera.zoom,.5)),alpha=(roofFire?.99*(.65+intensity*.35):.62*intensity)*clamp(1-lift/(r*1.2),.65,1)
        const smoke=c.createRadialGradient(x,y,0,x,y,size);smoke.addColorStop(0,`rgba(132,130,123,${alpha})`);smoke.addColorStop(.58,`rgba(96,95,91,${alpha*.78})`);smoke.addColorStop(1,'rgba(96,95,91,0)')
        c.fillStyle=smoke;c.beginPath();c.ellipse(x,y,size,size*.72,0,0,Math.PI*2);c.fill()
      }
    }
    c.restore()
  }
  private buildingHitFx(b:BuildingState,time:number){
    const started=this.buildingHitAt.get(b.id)
    if(started===undefined)return
    const age=time-started,fade=clamp(1-age/.22,0,1)
    if(fade<=0)return
    const c=this.ctx,r=BUILDING[b.type].radius,side=b.id%2?1:-1,x=b.x+side*r*.34,y=b.y-r*.24
    c.save();c.globalCompositeOperation='source-over'
    const glow=c.createRadialGradient(x,y,0,x,y,r*(.22+age*.42))
    glow.addColorStop(0,`rgba(255,226,164,${fade*.34})`);glow.addColorStop(.32,`rgba(255,166,89,${fade*.2})`);glow.addColorStop(1,'rgba(255,129,63,0)')
    c.fillStyle=glow;c.beginPath();c.arc(x,y,r*(.22+age*.42),0,Math.PI*2);c.fill()
    c.globalAlpha=fade*.38;c.strokeStyle='#ffe5ad';c.lineWidth=Math.max(1,r*.026);c.lineCap='round'
    for(let spark=0;spark<4;spark++){
      const angle=(spark/4)*Math.PI*2+b.id*.71,distance=r*(.12+age*.2),length=r*(.12+spark%2*.045),sx=x+Math.cos(angle)*distance,sy=y+Math.sin(angle)*distance*.62
      c.beginPath();c.moveTo(sx,sy);c.lineTo(sx+Math.cos(angle)*length,sy+Math.sin(angle)*length*.62);c.stroke()
    }
    c.restore()
  }
  private buildingLayers(b:BuildingState,game:RTSGame,team:Team,time:number,rememberedEra=game.era[b.team],live=false){
    const c=this.ctx
    c.save()
    try{
      this.building(b,game,team,rememberedEra)
      this.buildingDamageFx(b,time,rememberedEra)
      if(live){this.buildingHitFx(b,time);this.constructionFx(b,time)}
    }finally{c.restore()}
  }
  private building(b:BuildingState,game:RTSGame,team:Team,rememberedEra=game.era[b.team]){
    // Keep every building branch inside its own canvas-state boundary. Some
    // sprite and dedicated-art branches return early; an effect changing
    // alpha, blend mode, filter, shadow, or clipping must not tint the rest
    // of this frame's battlefield.
    this.ctx.save()
    try{return this.drawBuilding(b,game,team,rememberedEra)}finally{this.ctx.restore()}
  }
  private drawBuilding(b:BuildingState,game:RTSGame,team:Team,rememberedEra=game.era[b.team]){
    const c=this.ctx,r=BUILDING[b.type].radius,col=game.isAlly(b.team,team)?FACTIONS[game.factions[b.team]].color:'#e17c6d'
    const era=rememberedEra
    if(b.type==='wall'||b.type==='gate'){
      // v1.766（A-14）：連接方向與模擬碰撞共用 sim.ts 的 fortificationAxes
      // 與 fortificationDirectNeighbors（一步直連鄰段），兩側不再各取一套。
      // 舊渲染曾只限 90 內、A-13 改為一步直連，但模擬仍取 90 內，轉角相鄰
      // 段因此在碰撞多出一條 45° 幽靈軸；此處只保留可見性過濾。
      const neighbors=fortificationDirectNeighbors(game.buildings,b).filter(other=>game.isAlly(other.team,team)||game.isVisible(team,other))
      const {dominant:angle,connections:connectionAngles}=fortificationAxes(b,neighbors),image=b.type==='wall'?this.wallSegmentImage:this.gateSegmentImage
      const segmentAngles=b.type==='wall'&&connectionAngles.length>1?connectionAngles:[angle]
      const url=FORTIFICATION_BUILDING_ART_URLS[b.type]
      this.startLazyArt(image,url)
      for(const segmentAngle of segmentAngles){
        c.save();c.translate(b.x,b.y);c.rotate(segmentAngle);c.fillStyle='#07111777';c.beginPath();c.ellipse(0,r*.56,r*2.05,r*.58,0,0,Math.PI*2);c.fill()
        const width=b.type==='wall'?r*3:r*3.35,height=b.type==='wall'?r*1.5:r*2.25,reveal=clamp(.12+b.progress*.88,0,1),visibleHeight=height*reveal
        // Fortification art is drawn in its own rotated coordinate space, so
        // clip there as well. This exposes the segment from the ground upward
        // and keeps unfinished wall pieces from looking like dim finished art.
        c.save();c.beginPath();c.rect(-width/2,-height*.76+height-visibleHeight,width,visibleHeight);c.clip()
        if(image.complete&&image.naturalWidth)c.drawImage(image,-width/2,-height*.76,width,height)
        else this.wallGateFallback(b.type,r,col)
        c.restore()
        if(game.selected.has(b.id)){c.strokeStyle='#ffe098';c.lineWidth=2;c.strokeRect(-r*1.85,-r*1.25,r*3.7,r*2.5)}
        c.restore()
      }
      this.teamBadge(b.x-r*1.5,b.y-r*.8,b.team,9,true,FACTIONS[game.factions[b.team]].color)
      this.hpBar(b.x,b.y-r*.94,r*3,b.hp,b.maxHp,game.isAlly(b.team,team)?team:(team===0?1:0),team)
      return true
    }
    if(b.type==='mine'||b.type==='quarry'){
      const resourceBuildingImage=b.type==='quarry'?this.quarryImage:this.mineImage
      this.startLazyArt(resourceBuildingImage,ACTIVE_GAME_ART_URL_BY_FILE[DEDICATED_BUILDING_ART[b.type]])
      if(resourceBuildingImage.complete&&resourceBuildingImage.naturalWidth){const size=130,x=b.x-size/2,y=b.y-size*.78;this.drawConstructionStage(b,x,y,size,size,()=>c.drawImage(resourceBuildingImage,x,y,size,size));this.teamBadge(x+size-9,y+15,b.team,12,true,FACTIONS[game.factions[b.team]].color);T(c,b.type==='mine'?'礦坑':'石礦',b.x,b.y+15,10,'#fff2d5',800);this.hpBar(b.x,b.y-size*.72,76,b.hp,b.maxHp,game.isAlly(b.team,team)?team:(team===0?1:0),team);if(game.selected.has(b.id)){c.strokeStyle='#ffe098';c.lineWidth=2;c.strokeRect(x-5,y-5,size+10,size+10)}return}
    }
    if(b.type==='shelter')this.startLazyArt(this.shelterImage,ACTIVE_GAME_ART_URL_BY_FILE[DEDICATED_BUILDING_ART.shelter])
    if(b.type==='shelter'&&this.shelterImage.complete&&this.shelterImage.naturalWidth){const size=112,x=b.x-size/2,y=b.y-size*.78;this.drawConstructionStage(b,x,y,size,size,()=>c.drawImage(this.shelterImage,x,y,size,size));this.teamBadge(x+size-8,y+15,b.team,12,true,FACTIONS[game.factions[b.team]].color);T(c,'防空洞',b.x,b.y+14,10,'#fff2d5',800);this.hpBar(b.x,b.y-size*.68,68,b.hp,b.maxHp,game.isAlly(b.team,team)?team:(team===0?1:0),team);if(game.selected.has(b.id)){c.strokeStyle='#ffe098';c.lineWidth=2;c.strokeRect(x-5,y-5,size+10,size+10)}return}
    if(b.type==='church')this.startLazyArt(this.churchImage,ACTIVE_GAME_ART_URL_BY_FILE[DEDICATED_BUILDING_ART.church])
    if(b.type==='windfarm'&&era===0)this.startLazyArt(this.windfarmImage,ACTIVE_GAME_ART_URL_BY_FILE[DEDICATED_BUILDING_ART.windfarm])
    if(this.buildingSprite(b,game,team,era))return
    c.save();c.translate(b.x,b.y);c.scale(1.12,1.12);c.translate(-b.x,-b.y)
    if(b.progress<1){const stageHeight=r*2.6,visible=stageHeight*clamp(.12+b.progress*.88,0,1);c.beginPath();c.rect(b.x-r*1.2,b.y+r*1.3-visible,r*2.4,visible);c.clip()}
    const polygon=(points:Array<[number,number]>,fill:string,stroke='#f2dfb8')=>{
      c.fillStyle=fill;c.strokeStyle=stroke;c.lineWidth=2;c.beginPath();c.moveTo(points[0][0],points[0][1])
      for(const [x,y] of points.slice(1))c.lineTo(x,y)
      c.closePath();c.fill();c.stroke()
    }
    c.fillStyle='#16252688';c.beginPath();c.ellipse(b.x,b.y+24,r+12,18,0,0,Math.PI*2);c.fill()
    R(c,b.x-r-5,b.y+r*.45,r*2+10,r*.42,5,'#283c3c')
    R(c,b.x-r,b.y-r*.25,r*2,r*1.05,5,era===0?'#766a52':era===1?'#6c706d':era===2?'#889590':'#5d7b80')
    const roof=era===0?'#40585a':era===1?'#4b585c':era===2?'#536e78':'#39777c'
    if(b.type==='hq'){
      R(c,b.x-r*.72,b.y-r*.2,r*1.44,r*.9,3,roof)
      if(era<2){polygon([[b.x-r*.82,b.y-r*.2],[b.x,b.y-r*.88],[b.x+r*.82,b.y-r*.2]],col);R(c,b.x-r*.27,b.y-r*.83,r*.54,r*.62,3,'#627876');polygon([[b.x-r*.36,b.y-r*.83],[b.x,b.y-r*1.2],[b.x+r*.36,b.y-r*.83]],'#e0c283')}
      else{R(c,b.x-r*.82,b.y-r*.72,r*1.64,r*.2,3,col);R(c,b.x-r*.28,b.y-r*.52,r*.56,r*.8,3,era===2?'#52818a':'#38a6a6');R(c,b.x-r*.74,b.y-r*.45,r*.25,r*.56,3,'#70a3a5');R(c,b.x+r*.49,b.y-r*.45,r*.25,r*.56,3,'#70a3a5');R(c,b.x-r*.2,b.y+r*.25,r*.4,r*.42,2,'#243b43')}
      R(c,b.x-r*.12,b.y+r*.25,r*.24,r*.45,2,'#263439')
      for(const side of [-1,1]){R(c,b.x+side*r*.75-r*.17,b.y-r*.52,r*.34,r*.72,3,'#5b706d');polygon([[b.x+side*r*.9,b.y-r*.52],[b.x+side*r*.75,b.y-r*.82],[b.x+side*r*.6,b.y-r*.52]],col)}
    }else if(b.type==='barracks'||b.type==='range'||b.type==='stable'){
      const roofY=b.y-r*.35
      if(era<2)polygon([[b.x-r*.95,roofY],[b.x,b.y-r*.95],[b.x+r*.95,roofY]],b.type==='stable'?'#805d44':roof)
      else{R(c,b.x-r*.94,b.y-r*.65,r*1.88,r*.32,3,era===3?'#68b6b0':'#b3c1bd');for(const side of [-1,1])R(c,b.x+side*r*.57,b.y-r*.3,r*.12,r*.92,2,'#455c63');R(c,b.x-r*.87,b.y-r*.5,r*1.74,r*.11,2,col)}
      if(b.type==='barracks'){R(c,b.x-r*.2,b.y+r*.18,r*.4,r*.55,2,'#29383a');for(const x of [-.55,.55])R(c,b.x+x*r-r*.11,b.y-r*.05,r*.22,r*.27,2,'#d2bd8c')}
      if(b.type==='range'){c.strokeStyle='#d6b77c';c.lineWidth=3;c.beginPath();c.arc(b.x,b.y-r*.02,r*.28,0,Math.PI*2);c.stroke();c.beginPath();c.arc(b.x,b.y-r*.02,r*.14,0,Math.PI*2);c.stroke()}
      if(b.type==='stable'){R(c,b.x-r*.22,b.y+r*.12,r*.44,r*.6,2,'#392f29');R(c,b.x-r*.79,b.y-r*.05,r*.19,r*.18,2,'#e0c283')}
    }else if(b.type==='forge'){
      polygon([[b.x-r,b.y-r*.22],[b.x-r*.72,b.y-r*.76],[b.x+r*.66,b.y-r*.76],[b.x+r,b.y-r*.22]],'#554e43')
      R(c,b.x-r*.22,b.y-r*.05,r*.44,r*.6,4,'#302f2b');c.fillStyle='#f39c55';c.beginPath();c.ellipse(b.x,b.y+r*.24,r*.13,r*.2,0,0,Math.PI*2);c.fill()
      R(c,b.x+r*.47,b.y-r*.97,r*.22,r*.58,3,'#4d4840');c.fillStyle='#e49d62';c.globalAlpha=.65;c.beginPath();c.arc(b.x+r*.58,b.y-r*1.06,4+Math.sin(performance.now()*.008)*2,0,Math.PI*2);c.fill();c.globalAlpha=1
    }else if(b.type==='dock'){
      R(c,b.x-r,b.y-r*.1,r*2,r*.33,3,'#785f43');for(let x=-.8;x<=.81;x+=.4)R(c,b.x+x*r-3,b.y-r*.08,6,r*.8,2,'#594c3b')
      polygon([[b.x-r*.32,b.y+r*.38],[b.x+r*.32,b.y+r*.38],[b.x+r*.19,b.y+r*.67],[b.x-r*.19,b.y+r*.67]],'#467986')
      R(c,b.x-r*.1,b.y-r*.58,r*.2,r*.52,2,'#d8c99d')
    }else if(b.type==='airfield'){
      R(c,b.x-r*.92,b.y-r*.1,r*1.84,r*.34,3,'#485355');c.strokeStyle='#e1d5ad';c.lineWidth=2;c.setLineDash([6,5]);c.beginPath();c.moveTo(b.x-r*.78,b.y+r*.07);c.lineTo(b.x+r*.78,b.y+r*.07);c.stroke();c.setLineDash([])
      polygon([[b.x-r*.4,b.y-r*.18],[b.x-r*.16,b.y-r*.7],[b.x+r*.62,b.y-r*.7],[b.x+r*.4,b.y-r*.18]],'#61797a')
      R(c,b.x-r*.05,b.y-r*.58,r*.3,r*.38,2,'#27373a')
    }else if(b.type==='house'){
      R(c,b.x-r*.65,b.y-r*.22,r*1.3,r*.95,3,'#a78c62')
      if(era<2)polygon([[b.x-r*.82,b.y-r*.2],[b.x,b.y-r*.8],[b.x+r*.82,b.y-r*.2]],col)
      else{R(c,b.x-r*.74,b.y-r*.55,r*1.48,r*.22,3,era===3?'#42aeb0':'#697c83');R(c,b.x-r*.48,b.y-r*.19,r*.34,r*.45,2,'#92c9d0');R(c,b.x+r*.12,b.y-r*.19,r*.34,r*.45,2,'#92c9d0')}
      R(c,b.x-r*.14,b.y+r*.22,r*.28,r*.48,2,'#373b34');R(c,b.x-r*.49,b.y+r*.02,r*.19,r*.2,2,'#d2d9c3')
    }else if(b.type==='windfarm'){
      R(c,b.x-r*.18,b.y-r*.1,r*.36,r*.95,3,'#b9c4b5');c.strokeStyle='#e9e4ce';c.lineWidth=5;c.beginPath();c.arc(b.x,b.y-r*.52,r*.13,0,Math.PI*2);c.stroke();const angle=performance.now()*.0012;for(let blade=0;blade<3;blade++){const a=angle+blade*Math.PI*2/3;c.beginPath();c.moveTo(b.x,b.y-r*.52);c.lineTo(b.x+Math.cos(a)*r*.1,b.y-r*.52+Math.sin(a)*r*.1);c.lineTo(b.x+Math.cos(a+.18)*r*.1,b.y-r*.52+Math.sin(a+.18)*r*.1);c.closePath();c.fillStyle='#ede9d5';c.fill()}
    }else if(b.type==='shelter'){
      c.fillStyle='#594b37';c.beginPath();c.ellipse(b.x,b.y+r*.31,r*.96,r*.52,0,0,Math.PI*2);c.fill()
      R(c,b.x-r*.78,b.y-r*.03,r*1.56,r*.64,5,'#75807b')
      c.fillStyle='#90978a';c.beginPath();c.ellipse(b.x,b.y-r*.02,r*.79,r*.43,0,Math.PI,Math.PI*2);c.fill()
      R(c,b.x-r*.19,b.y+r*.08,r*.38,r*.53,4,'#263338');R(c,b.x-r*.27,b.y+r*.48,r*.54,r*.11,3,'#d2c29a')
      for(const side of [-1,1]){R(c,b.x+side*r*.48-r*.045,b.y-r*.46,r*.09,r*.49,2,'#64716c');R(c,b.x+side*r*.59-r*.09,b.y-r*.49,r*.18,r*.1,3,'#a8aa98')}
      R(c,b.x-r*.06,b.y+r*.18,r*.12,r*.04,2,'#d6c99d')
    }else if(b.type==='farm'){
      c.fillStyle='#766343';c.fillRect(b.x-r,b.y-r*.42,r*2,r*1.1)
      for(let row=0;row<4;row++){c.strokeStyle=row%2?'#93a85e':'#b2a261';c.lineWidth=3;c.beginPath();c.moveTo(b.x-r*.8,b.y-r*.29+row*r*.23);c.lineTo(b.x+r*.8,b.y-r*.29+row*r*.23);c.stroke();for(let x=-.65;x<=.66;x+=.32){c.fillStyle='#8db36e';c.beginPath();c.arc(b.x+x*r,b.y-r*.33+row*r*.23,3,0,Math.PI*2);c.fill()}}
    }else if(b.type==='plantation'){
      c.fillStyle='#725b3e';c.beginPath();c.ellipse(b.x,b.y+r*.24,r*1.02,r*.58,0,0,Math.PI*2);c.fill()
      for(let row=0;row<3;row++)for(let column=0;column<4;column++){const xx=b.x+(column-1.5)*r*.42+(row%2)*r*.12,yy=b.y+(row-1)*r*.38;c.fillStyle='#554531';c.fillRect(xx-2,yy+r*.1,4,r*.32);c.fillStyle=['#416447','#52784b','#63834d'][(row+column)%3];c.beginPath();c.arc(xx,yy,r*.22,0,Math.PI*2);c.fill();c.fillStyle='#90a866';c.beginPath();c.arc(xx-r*.06,yy-r*.06,r*.09,0,Math.PI*2);c.fill()}
    }else if(b.type==='outpost'){
      R(c,b.x-r*.76,b.y-r*.15,r*1.52,r*.7,3,'#725f42');R(c,b.x-r*.58,b.y-r*.48,r*.22,r*.42,2,'#987b4c');R(c,b.x+r*.36,b.y-r*.48,r*.22,r*.42,2,'#987b4c')
      polygon([[b.x-r*.73,b.y-r*.48],[b.x-r*.47,b.y-r*.8],[b.x-r*.21,b.y-r*.48]],col);polygon([[b.x+r*.21,b.y-r*.48],[b.x+r*.47,b.y-r*.8],[b.x+r*.73,b.y-r*.48]],col)
    }else{
      R(c,b.x-r*.35,b.y-r*.05,r*.7,r*.8,3,'#61706c')
      polygon([[b.x-r*.57,b.y-r*.05],[b.x,b.y-r*1.05],[b.x+r*.57,b.y-r*.05]],col)
      R(c,b.x-r*.12,b.y+r*.28,r*.24,r*.46,2,'#283539')
      c.fillStyle='#f1d695';c.fillRect(b.x-r*.09,b.y-r*.36,4,5);c.fillRect(b.x+r*.04,b.y-r*.36,4,5)
    }
    c.save();c.lineCap='round';c.lineJoin='round'
    const beam=(x1:number,y1:number,x2:number,y2:number,color:string,width:number)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()}
    if(b.type==='house'){
      R(c,b.x+r*.35,b.y-r*.88,r*.18,r*.38,2,'#8a7552');beam(b.x-r*.58,b.y-r*.12,b.x+r*.58,b.y-r*.12,'#e0c58e',2)
      beam(b.x-r*.42,b.y-r*.12,b.x-r*.42,b.y+r*.58,'#e0c58e',2);beam(b.x+r*.42,b.y-r*.12,b.x+r*.42,b.y+r*.58,'#e0c58e',2)
      beam(b.x-r*.47,b.y+r*.12,b.x-r*.3,b.y+r*.12,'#f4dc9f',2);beam(b.x-r*.385,b.y+r*.03,b.x-r*.385,b.y+r*.22,'#f4dc9f',2)
    }else if(b.type==='hq'){
      for(const side of [-1,1]){R(c,b.x+side*r*.75-r*.09,b.y-r*.47,r*.18,r*.13,2,'#d6c69d');beam(b.x+side*r*.58,b.y+r*.03,b.x+side*r*.58,b.y+r*.18,'#f1dca9',2)}
      beam(b.x-r*.13,b.y+r*.22,b.x+r*.13,b.y+r*.22,'#d5b46f',2)
    }else if(b.type==='barracks'){
      for(let i=-2;i<=2;i++)R(c,b.x+i*r*.27-r*.055,b.y-r*.52,r*.11,r*.1,1,'#d2bd8c')
      for(let i=-2;i<=2;i++)beam(b.x+i*r*.07,b.y+r*.21,b.x+i*r*.07,b.y+r*.63,'#b9a77c',1.5)
      beam(b.x-r*.18,b.y+r*.4,b.x+r*.18,b.y+r*.4,'#d6c38e',2)
    }else if(b.type==='range'){
      beam(b.x+r*.26,b.y-r*.15,b.x+r*.56,b.y-r*.5,'#f2e7c7',2);beam(b.x+r*.48,b.y-r*.49,b.x+r*.58,b.y-r*.43,'#c69c5f',2)
      beam(b.x-r*.3,b.y+r*.52,b.x+r*.3,b.y+r*.52,'#d7bd85',2)
    }else if(b.type==='stable'){
      c.fillStyle='#d8bf8e';c.beginPath();c.moveTo(b.x-r*.14,b.y+r*.45);c.lineTo(b.x-r*.12,b.y+r*.25);c.lineTo(b.x-r*.02,b.y+r*.16);c.lineTo(b.x+r*.08,b.y+r*.22);c.lineTo(b.x+r*.12,b.y+r*.45);c.closePath();c.fill()
      c.fillStyle='#a98c60';c.beginPath();c.ellipse(b.x+r*.13,b.y+r*.21,r*.08,r*.07,0,0,Math.PI*2);c.fill();beam(b.x-r*.22,b.y+r*.52,b.x+r*.22,b.y+r*.52,'#e0c283',2)
    }else if(b.type==='forge'){
      R(c,b.x-r*.43,b.y+r*.28,r*.24,r*.09,2,'#c2b9a3');beam(b.x-r*.31,b.y+r*.37,b.x-r*.31,b.y+r*.49,'#9e9581',2)
      c.fillStyle='#ffd16b';c.beginPath();c.moveTo(b.x+r*.48,b.y-r*.45);c.quadraticCurveTo(b.x+r*.63,b.y-r*.64,b.x+r*.55,b.y-r*.8);c.quadraticCurveTo(b.x+r*.42,b.y-r*.68,b.x+r*.48,b.y-r*.45);c.fill()
    }else if(b.type==='dock'){
      for(let i=-2;i<=2;i++)beam(b.x-r*.82,b.y+i*r*.085,b.x+r*.82,b.y+i*r*.085,'#b79868',1.5)
      beam(b.x-r*.24,b.y+r*.46,b.x+r*.24,b.y+r*.46,'#e4d2a2',2);beam(b.x-r*.13,b.y+r*.56,b.x+r*.13,b.y+r*.56,'#8bc4ce',2)
    }else if(b.type==='airfield'){
      for(let i=-2;i<=2;i++)R(c,b.x+i*r*.27-r*.045,b.y+r*.01,r*.09,r*.06,1,'#f2e5bb')
      c.fillStyle='#e7ddba';c.beginPath();c.moveTo(b.x,b.y-r*.48);c.lineTo(b.x+r*.07,b.y-r*.2);c.lineTo(b.x+r*.34,b.y-r*.12);c.lineTo(b.x+r*.34,b.y-r*.05);c.lineTo(b.x+r*.07,b.y-r*.1);c.lineTo(b.x,b.y+r*.06);c.lineTo(b.x-r*.07,b.y-r*.1);c.lineTo(b.x-r*.34,b.y-r*.05);c.lineTo(b.x-r*.34,b.y-r*.12);c.lineTo(b.x-r*.07,b.y-r*.2);c.closePath();c.fill()
    }else if(b.type==='farm'){
      for(let row=0;row<4;row++)for(let x=-.65;x<=.66;x+=.32){const xx=b.x+x*r,yy=b.y-r*.33+row*r*.23;beam(xx,yy+2,xx-2,yy-3,'#d9d08a',1.5);beam(xx,yy+2,xx+2,yy-4,'#e2d99b',1.5)}
    }else if(b.type==='plantation'){
      for(let row=0;row<3;row++)for(let column=0;column<4;column++){const xx=b.x+(column-1.5)*r*.42+(row%2)*r*.12,yy=b.y+(row-1)*r*.38;beam(xx,yy+r*.12,xx,yy+r*.38,'#d1b37a',1.5)}
    }else if(b.type==='outpost'){
      for(let i=-2;i<=2;i++)beam(b.x+i*r*.25,b.y-r*.33,b.x+i*r*.25,b.y+r*.36,'#c7a36a',1.5)
      beam(b.x-r*.75,b.y-r*.32,b.x+r*.75,b.y-r*.32,'#dec58e',2)
    }else if(b.type==='tower'){
      for(const yy of [-.52,-.2,.12])beam(b.x-r*.2,b.y+yy*r,b.x+r*.2,b.y+yy*r,'#d0c6a6',1.3)
      R(c,b.x-r*.08,b.y-r*.7,r*.16,r*.2,2,'#172c35')
    }
    if(era>=1){
      // Industrial steel, modern glazing and renewable equipment visibly replace old timberwork.
      if(era===1){R(c,b.x+r*.42,b.y-r*.95,r*.22,r*.52,3,'#59666a');R(c,b.x+r*.39,b.y-r*1.04,r*.28,r*.1,2,'#c5c4b5');for(const side of [-1,1]){c.fillStyle='#f0cf75';c.fillRect(b.x+side*r*.5-3,b.y+r*.05,6,8)}}
      if(era===2){c.strokeStyle='#a6d4dd';c.lineWidth=2;c.beginPath();c.moveTo(b.x,b.y-r*.78);c.lineTo(b.x,b.y-r*1.25);c.moveTo(b.x-r*.16,b.y-r*1.1);c.lineTo(b.x+r*.16,b.y-r*1.1);c.stroke();for(let i=-1;i<=1;i++)R(c,b.x+i*r*.34-r*.1,b.y-r*.72,r*.2,r*.08,2,'#5a8090')}
      if(era===3){R(c,b.x-r*.52,b.y-r*.82,r*.42,r*.1,2,'#1e5962');R(c,b.x+r*.12,b.y-r*.82,r*.42,r*.1,2,'#1e5962');c.strokeStyle='#7af1df';c.lineWidth=2;c.beginPath();c.moveTo(b.x-r*.42,b.y-r*.77);c.lineTo(b.x+r*.42,b.y-r*.77);c.stroke();c.fillStyle='#5af4d988';c.beginPath();c.arc(b.x,b.y-r*1.22,4+Math.sin(performance.now()*.004)*1.5,0,Math.PI*2);c.fill()}
    }
    c.restore()
    c.restore()
    this.factionTrim(b,game)
    if(b.type==='hq')this.hqName(b,game,team,b.y-r*1.38)
    this.hpBar(b.x,b.y-r-28,r*1.65,b.hp,b.maxHp,game.isAlly(b.team,team)?team:(team===0?1:0),team)
    this.teamBadge(b.x+r*.82,b.y-r*.58,b.team,9,true,FACTIONS[game.factions[b.team]].color)
    if(game.selected.has(b.id)){c.strokeStyle='#ffe098';c.lineWidth=2;c.strokeRect(b.x-r-10,b.y-r-28,r*2+20,r*2+40)}
  }
  private hqName(b:BuildingState,game:RTSGame,team:Team,y:number){
    const c=this.ctx,name=game.playerNames[b.team]||`玩家 ${b.team+1}`,color=FACTIONS[game.factions[b.team]].color
    c.save();c.font='800 12px system-ui,sans-serif';const width=Math.min(180,Math.max(62,c.measureText(name).width+34));R(c,b.x-width/2,y-11,width,22,8,'#07171deF');R(c,b.x-width/2,y-11,4,22,2,color);this.teamBadge(b.x-width/2+14,y,b.team,10,true,color);T(c,name,b.x+8,y,11,'#fff0cf',800);c.restore()
  }
  private factionTrim(b:BuildingState,game:RTSGame){
    const c=this.ctx,faction=game.factions[b.team],color=FACTIONS[faction].color,x=b.x+BUILDING[b.type].radius*.66,y=b.y-BUILDING[b.type].radius*.72
    c.save();c.strokeStyle='#e4d6af';c.lineWidth=2;c.beginPath();c.moveTo(x,y+17);c.lineTo(x,y-4);c.stroke();c.fillStyle=color;c.beginPath()
    if(faction==='jianguo'){c.moveTo(x,y-4);c.lineTo(x+15,y);c.lineTo(x+13,y+8);c.lineTo(x,y+6)}
    else if(faction==='guoyu'){c.moveTo(x,y-4);c.quadraticCurveTo(x+18,y-7,x+13,y+7);c.quadraticCurveTo(x+7,y+10,x,y+6)}
    else{c.moveTo(x,y-4);c.lineTo(x+14,y-1);c.lineTo(x+11,y+7);c.lineTo(x+5,y+5);c.lineTo(x,y+8)}
    c.closePath();c.fill();c.restore()
  }
  private hpBar(x:number,y:number,w:number,value:number,max:number,team:Team,perspective:Team=0){const c=this.ctx;R(c,x-w/2,y,w,5,2,'#18272d');R(c,x-w/2,y,w*clamp(value/max,0,1),5,2,team===perspective?'#8fe2b2':'#ec8778')}
  private giantMechFootfalls(x:number,y:number,heading:number,time:number,id:number){
    const c=this.ctx,cycle=giantMechGaitCycle(time,id)
    c.save()
    for(let leg=0;leg<2;leg++){
      const phase=(cycle+leg*.5)%1
      if(phase>.2)continue
      const age=phase/.2,side=leg===0?-1:1,forward=heading+Math.PI,lateral=heading+Math.PI/2
      const px=x+Math.cos(forward)*18+Math.cos(lateral)*side*19,py=y+Math.sin(forward)*18+Math.sin(lateral)*side*19
      c.globalAlpha=(1-age)*.32
      c.fillStyle='#cbbd9b';c.strokeStyle='#efe0bd';c.lineWidth=1.5
      c.beginPath();c.ellipse(px,py,5+age*10,3+age*5,heading,0,Math.PI*2);c.fill();c.stroke()
    }
    c.restore()
  }
  private shipWake(x:number,y:number,heading:number,radius:number,time:number,id:number){
    const c=this.ctx,backX=-Math.cos(heading),backY=-Math.sin(heading),sideX=-backY,sideY=backX,pulse=.16+.055*(.5+.5*Math.sin(time*3.6+id))
    c.save();c.globalAlpha=pulse;c.strokeStyle='#d5eee8';c.lineWidth=Math.max(1.25,radius*.075);c.lineCap='round'
    for(const side of [-1,1]){
      const startX=x+backX*radius*.72+sideX*side*radius*.22,startY=y+backY*radius*.72+sideY*side*radius*.22
      const endX=x+backX*radius*2.25+sideX*side*radius*.78,endY=y+backY*radius*2.25+sideY*side*radius*.78
      c.beginPath();c.moveTo(startX,startY);c.quadraticCurveTo(x+backX*radius*1.4+sideX*side*radius*.5,y+backY*radius*1.4+sideY*side*radius*.5,endX,endY);c.stroke()
    }
    c.restore()
  }
  private meleeCue(u:UnitState,game:RTSGame){if(UNIT[u.type].range>50&&u.type!=='giant-mech'||u.attackTimer<=0)return;const target=this.unitsById.get(u.targetId??-1)??this.buildingsById.get(u.targetId??-1);if(!target)return;const p=this.unitPositions.get(u.id)??u,d=Math.hypot(target.x-p.x,target.y-p.y);if(d>UNIT[u.type].range+55)return;const c=this.ctx,angle=Math.atan2(p.y-target.y,p.x-target.x),life=clamp(u.attackTimer/UNIT[u.type].cooldown,0,1);c.save();c.globalAlpha=Math.sin(life*Math.PI)*.85;c.strokeStyle='#fff0b7';c.lineWidth=3;c.beginPath();c.arc(target.x,target.y,15,angle-.8,angle+.8);c.stroke();c.restore()}
  private seaAirLiverySprite(image:HTMLImageElement,cell:number,faction:Faction,source:string){
    const key=`${source}:${faction}:${cell}`,cached=this.seaAirLiverySprites.get(key)
    if(cached)return cached
    const cellWidth=image.naturalWidth/4,cellHeight=image.naturalHeight/4,canvas=document.createElement('canvas')
    canvas.width=Math.ceil(cellWidth);canvas.height=Math.ceil(cellHeight)
    canvas.dataset.seaAirLivery=source;canvas.dataset.seaAirCell=String(cell);canvas.dataset.seaAirFaction=faction;canvas.dataset.seaAirPreprocess='true'
    const context=canvas.getContext('2d')
    if(!context)return null
    context.drawImage(image,cell%4*cellWidth,Math.floor(cell/4)*cellHeight,cellWidth,cellHeight,0,0,canvas.width,canvas.height)
    context.globalCompositeOperation='source-atop';context.globalAlpha=.22;context.fillStyle=FACTION_LIVERY[faction].base;context.fillRect(0,0,canvas.width,canvas.height)
    this.seaAirLiverySprites.set(key,canvas)
    return canvas
  }
  private unitSprite(u:UnitState,r:number,x:number,y:number,bob:number,attackLift:number,goal:{x:number;y:number}|null,domain:string,col:string,faction:Faction,era:number,heading:number,wading=false,pose:'idle'|'move'|'attack'|'hit'|'death'='idle',poseFrame=0):boolean{
    if(u.mutated){
      const image=this.mutantImage
      this.startLazyArt(image,ACTIVE_GAME_ART_URL_BY_FILE[NUCLEAR_MUTANT_ART],'high')
      if(image.complete&&image.naturalWidth>0){
        this.prepareMutantArtForRendering()
        const sprite=this.mutantCleanImage??image,c=this.ctx,frame=Math.max(0,Math.min(3,poseFrame)),row=pose==='attack'?1:0,sourceLeft=Math.round(frame*sprite.width/4),sourceRight=Math.round((frame+1)*sprite.width/4),sourceTop=Math.round(row*sprite.height/2),sourceBottom=Math.round((row+1)*sprite.height/2),size=r*3.5
        c.save();c.globalAlpha=.3;c.fillStyle='#07140f';c.beginPath();c.ellipse(x,y+r*.56,r*1.22,r*.48,0,0,Math.PI*2);c.fill();c.restore()
        c.save();c.translate(x,y+bob-attackLift);c.rotate(heading);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(sprite,sourceLeft,sourceTop,sourceRight-sourceLeft,sourceBottom-sourceTop,-size/2,-size/2,size,size);c.restore();return true
      }
    }
    if(u.type==='priest'){
      const image=this.priestImage,url=ACTIVE_GAME_ART_URL_BY_FILE[COMMON_DEDICATED_UNIT_ART.priest]
      this.startLazyArt(image,url,'high')
      if(image.complete&&image.naturalWidth>0){const c=this.ctx,width=r*2.45,height=width*image.naturalHeight/image.naturalWidth;c.save();c.globalAlpha=.24;c.fillStyle='#07161b';c.beginPath();c.ellipse(x,y+r*.46,r*1.12,r*.34,0,0,Math.PI*2);c.fill();c.restore();c.save();c.translate(x,y+bob-attackLift);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(image,-width/2,-height*.82,width,height);c.restore();return true}
    }
    if(u.type==='priest'||u.healer){
      const c=this.ctx,s=r/13;c.save();c.translate(x,y+bob-attackLift);c.scale(s,s);c.lineJoin='round';c.lineCap='round'
      c.fillStyle='#101a2175';c.beginPath();c.ellipse(0,11,15,6,0,0,Math.PI*2);c.fill()
      c.fillStyle='#27384a';c.strokeStyle='#121b22';c.lineWidth=2.4;c.beginPath();c.moveTo(-7,2);c.lineTo(-9,8);c.lineTo(-13,13);c.quadraticCurveTo(0,17,13,13);c.lineTo(9,7);c.lineTo(6,1);c.closePath();c.fill();c.stroke()
      c.strokeStyle='#d7c99e';c.lineWidth=2;c.beginPath();c.moveTo(-6,3);c.lineTo(-9,13);c.moveTo(6,3);c.lineTo(9,13);c.stroke()
      c.fillStyle=col;c.beginPath();c.moveTo(-5,3);c.lineTo(-8,10);c.lineTo(-4,9);c.lineTo(0,5);c.lineTo(4,9);c.lineTo(8,10);c.lineTo(5,3);c.closePath();c.fill()
      c.fillStyle='#e7d8bc';c.strokeStyle='#18232a';c.lineWidth=1.8;c.beginPath();c.moveTo(-4,-4);c.lineTo(4,-4);c.lineTo(4,2);c.lineTo(0,5);c.lineTo(-4,2);c.closePath();c.fill();c.stroke()
      c.fillStyle='#dcae82';c.beginPath();c.ellipse(0,-7,5,6,0,0,Math.PI*2);c.fill();c.stroke()
      c.fillStyle='#26384a';c.strokeStyle='#121b22';c.beginPath();c.moveTo(-7,-8);c.quadraticCurveTo(-8,-17,0,-18);c.quadraticCurveTo(8,-17,7,-8);c.lineTo(4,-10);c.lineTo(0,-12);c.lineTo(-4,-10);c.closePath();c.fill();c.stroke()
      c.fillStyle='#e1cc91';c.beginPath();c.moveTo(0,-17);c.lineTo(3,-22);c.lineTo(5,-16);c.closePath();c.fill();c.stroke()
      c.strokeStyle='#9b7645';c.lineWidth=2.2;c.beginPath();c.moveTo(11,-1);c.lineTo(15,13);c.stroke();c.strokeStyle='#e6d092';c.lineWidth=2;c.beginPath();c.moveTo(12,0);c.lineTo(12,-6);c.moveTo(9,-3);c.lineTo(15,-3);c.stroke()
      c.fillStyle='#dbd1b3';c.strokeStyle='#18232a';c.lineWidth=1.2;c.beginPath();c.roundRect(-13,2,5,7,1);c.fill();c.stroke();c.strokeStyle='#907b51';c.beginPath();c.moveTo(-11,3);c.lineTo(-11,8);c.stroke()
      c.restore();return true
    }
    if(u.type==='carrier'){
      const image=this.carrierImage;this.startLazyArt(image,ACTIVE_GAME_ART_URL_BY_FILE[AIRCRAFT_CARRIER_ART]);if(!image.complete||image.naturalWidth===0)return this.unitSprite({...u,type:'warship'},r,x,y,bob,attackLift,goal,domain,col,faction,era,heading,wading,pose,poseFrame)
      const width=r*3.25,height=width*image.naturalHeight/image.naturalWidth,c=this.ctx
      c.save();c.globalAlpha=.23;c.fillStyle='#07161b';c.beginPath();c.ellipse(x,y+height*.18,width*.56,height*.5,0,0,Math.PI*2);c.fill();c.restore()
      c.save();c.translate(x,y+bob-attackLift);c.rotate(unitFacingRotation('sea',Math.cos(heading),Math.sin(heading),faction,era,u.type));c.drawImage(image,-width/2,-height/2,width,height)
      // v1.788（20 項）：甲板上的待命艦載機——每架一個小三角，
      // 沿甲板排開，數量就是待命數（出動／整補中的不畫在甲板上）。
      const readyPlanes=u.carrierWingReady??0
      if(readyPlanes>0){
        c.fillStyle=col;c.strokeStyle='#14252c';c.lineWidth=1.2
        for(let i=0;i<readyPlanes;i++){
          const px=-width*.38+i*(width*.76/Math.max(1,readyPlanes-1||1)),py=(i%2===0?-1:1)*height*.14
          c.beginPath();c.moveTo(px+7,py);c.lineTo(px-5,py-5);c.lineTo(px-2,py);c.lineTo(px-5,py+5);c.closePath();c.fill();c.stroke()
        }
      }
      c.restore();return true
    }
    if(u.type==='b2'){
      const image=this.b2Image;this.startLazyArt(image,ACTIVE_GAME_ART_URL_BY_FILE[COMMON_DEDICATED_UNIT_ART.b2]);if(!image.complete||image.naturalWidth===0)return this.unitSprite({...u,type:'bomber'},r,x,y,bob,attackLift,goal,domain,col,faction,era,heading,wading,pose,poseFrame)
      const c=this.ctx,width=r*4.4,height=width,cellWidth=image.naturalWidth/4,cellHeight=image.naturalHeight/4
      c.save();c.globalAlpha=.22;c.fillStyle='#091419';c.beginPath();c.ellipse(x,y+r*.36,r*1.5,r*.42,0,0,Math.PI*2);c.fill();c.restore()
      const frame=Math.max(0,Math.min(3,poseFrame)),release=u.nuclearCountdown!==undefined&&10-u.nuclearCountdown<1,row=pose==='death'?3:pose==='hit'?2:pose==='attack'||release?1:0
      c.save();c.translate(x,y+bob-attackLift);c.rotate(unitFacingRotation('air',Math.cos(heading),Math.sin(heading),faction,era,u.type));c.drawImage(image,frame*cellWidth,row*cellHeight,cellWidth,cellHeight,-width/2,-height/2,width,height)
      const factionMarkX=width*.18,factionMarkY=-width*.06,factionMarkSize=width*.075
      drawFactionInsignia(c,faction,-factionMarkX,factionMarkY,factionMarkSize);drawFactionInsignia(c,faction,factionMarkX,factionMarkY,factionMarkSize)
      if(u.nuclearBombLoaded&&u.nuclearCountdown===undefined){
        const bombY=height*.13,bombWidth=Math.max(4,r*.34),bombLength=Math.max(9,r*.72)
        c.save();c.shadowColor='#ffd978';c.shadowBlur=Math.max(5,r*.42);c.fillStyle='#f3cc70';c.strokeStyle='#202c31';c.lineWidth=Math.max(1,r*.07);c.beginPath();c.moveTo(0,bombY-bombLength*.54);c.quadraticCurveTo(bombWidth*.48,bombY-bombLength*.34,bombWidth*.43,bombY+bombLength*.3);c.lineTo(bombWidth*.68,bombY+bombLength*.48);c.lineTo(bombWidth*.24,bombY+bombLength*.4);c.lineTo(0,bombY+bombLength*.54);c.lineTo(-bombWidth*.24,bombY+bombLength*.4);c.lineTo(-bombWidth*.68,bombY+bombLength*.48);c.lineTo(-bombWidth*.43,bombY+bombLength*.3);c.quadraticCurveTo(-bombWidth*.48,bombY-bombLength*.34,0,bombY-bombLength*.54);c.fill();c.stroke();c.restore()
      }
      c.restore();return true
    }
    if(u.type==='giant-mech'){
      const baseSource=this.giantMechImage;this.startLazyArt(baseSource,ACTIVE_GAME_ART_URL_BY_FILE[COMMON_DEDICATED_UNIT_ART['giant-mech']],'high');if(!baseSource.complete||baseSource.naturalWidth===0)return this.unitSprite({...u,type:'cannon'},r,x,y,bob,attackLift,goal,domain,col,faction,era,heading,wading,pose,poseFrame)
      const walkImage=this.giantMechWalkImage
      if(pose==='move')this.startLazyArt(walkImage,ACTIVE_GAME_ART_URL_BY_FILE[GIANT_MECH_WALK_ART],'high')
      const walking=pose==='move'&&walkImage.complete&&walkImage.naturalWidth>0
      if(!this.giantMechCleanImage||walking&&!this.giantMechWalkCleanImage)this.prepareGiantMechArtForRendering()
      // The walk atlas already has a transparent background. Warm-color edge
      // cleanup also matches bronze armor, opening pinholes in its silhouette;
      // keep that cleanup on the base atlas only and retain strong-red removal
      // for the walk atlas. Cache each cleaned bitmap after its source loads.
      const image=walking?(this.giantMechWalkCleanImage??walkImage):(this.giantMechCleanImage??baseSource),imageWidth=image instanceof HTMLCanvasElement?image.width:image.naturalWidth,imageHeight=image instanceof HTMLCanvasElement?image.height:image.naturalHeight
      const c=this.ctx,attackProgress=pose==='attack'?clamp(1-u.attackTimer/Math.max(.01,UNIT[u.type].cooldown),0,1):0,attackScale=pose==='attack'?giantAttackScale(attackProgress):1,cellWidth=imageWidth/4,cellHeight=imageHeight/4,height=r*4*attackScale,width=height*cellWidth/cellHeight
      const column=giantMechFacingColumn(heading,walking)
      // Attack progress runs from one hit to the next: prepare during the
      // cooldown, then show the punch as the timer reaches the next impact.
      const attackPoseActive=pose==='attack'&&attackProgress>=.82
      const row=walking?poseFrame%4:pose==='death'?3:pose==='hit'?2:attackPoseActive?1:0
      const sourceX=Math.floor(column*imageWidth/4),sourceY=Math.floor(row*imageHeight/4),sourceRight=Math.floor((column+1)*imageWidth/4),sourceBottom=Math.floor((row+1)*imageHeight/4),sourceWidth=sourceRight-sourceX,sourceHeight=sourceBottom-sourceY
      c.save();c.fillStyle='#12262e7a';c.beginPath();c.ellipse(x,y+5,r*1.55,r*.52,0,0,Math.PI*2);c.fill()
      if(wading){c.strokeStyle='#b9e6dd90';c.lineWidth=3;c.beginPath();c.ellipse(x,y+1,r*1.5,r*.45,0,0,Math.PI*2);c.stroke()}
      c.translate(x,y+bob-attackLift)
      const left=-width/2,top=-height*.9
      c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high'
      if(wading)c.drawImage(image,sourceX,sourceY,sourceWidth,sourceHeight*.62,left,-height*.62,width,height*.62)
      else c.drawImage(image,sourceX,sourceY,sourceWidth,sourceHeight,left,top,width,height)
      c.fillStyle=FACTIONS[faction].color;c.strokeStyle='#14252c';c.lineWidth=2
      c.beginPath();c.moveTo(-width*.19,-height*.38);c.lineTo(-width*.12,-height*.41);c.lineTo(-width*.1,-height*.31);c.lineTo(-width*.18,-height*.29);c.closePath();c.fill();c.stroke()
      c.restore();return true
    }
    if(u.type==='aa-vehicle'){const image=this.aaVehicleImages[faction];this.startLazyArt(image,AA_VEHICLE_URL[faction]);if(!image.complete||image.naturalWidth===0)return this.unitSprite({...u,type:'cannon'},r,x,y,bob,attackLift,goal,domain,col,faction,era,heading,wading,pose,poseFrame);const c=this.ctx;c.save();c.globalAlpha=.24;c.fillStyle='#091419';c.beginPath();c.ellipse(x,y+r*.48,r*1.28,r*.44,0,0,Math.PI*2);c.fill();c.restore();c.save();c.translate(x,y+bob-attackLift);c.drawImage(image,-r*2.15,-r*1.72,r*4.3,r*3.44);c.restore();return true}
    const topDownSeaAir=domain==='sea'||domain==='air'
    const earlySea=domain==='sea'&&era<2&&u.type in EARLY_SEA_ATLAS_CELLS
    const preferredImage=earlySea?this.earlySeaAtlas:topDownSeaAir?this.seaAirAtlas:era>=2?this.modernUnitAtlases[faction]:this.unitAtlases[faction]
    this.startLazyArt(preferredImage,earlySea?EARLY_SEA_ATLAS_URL:topDownSeaAir?SEA_AIR_ATLAS_URL:era>=2?MODERN_UNIT_ATLAS_URL[faction]:UNIT_ATLAS_URL[faction])
    // If an era-specific atlas is still downloading, keep a real sprite on
    // screen until it is ready instead of exposing the geometric Canvas fallback.
    const preferredReady=preferredImage.complete&&preferredImage.naturalWidth>=4
    const image=preferredReady?preferredImage:earlySea||topDownSeaAir||era>=2?this.unitAtlases[faction]:preferredImage
    if(!image.complete||image.naturalWidth<4)return false
    const spriteIndex:Partial<Record<UnitType,number>>=image===this.unitAtlases[faction]?UNIT_ATLAS_CELLS:earlySea?EARLY_SEA_ATLAS_CELLS:topDownSeaAir?SEA_AIR_ATLAS_CELLS:UNIT_ATLAS_CELLS
    const unitCell=spriteIndex[u.type]
    if(unitCell===undefined)return false
    const cellWidth=image.naturalWidth/4,cellHeight=image.naturalHeight/4,index=unitCell,size=r*3.45,c=this.ctx
    c.save();c.globalAlpha=.22;c.fillStyle=col;c.beginPath();c.ellipse(x,y+r*.5,r*1.08,r*.42,0,0,Math.PI*2);c.fill();c.globalAlpha=.96;c.strokeStyle='#18252b';c.lineWidth=4;c.beginPath();c.ellipse(x,y+r*.5,r*1.08,r*.42,0,0,Math.PI*2);c.stroke();c.strokeStyle=col;c.lineWidth=2;c.stroke();c.restore()
    c.save();c.translate(x,y+bob-attackLift)
    if(domain==='sea'||domain==='air'){const dx=Math.cos(heading),dy=Math.sin(heading);c.rotate(unitFacingRotation(domain,dx,dy,faction,era,u.type))}
    c.filter=era===1?'sepia(.13) saturate(1.16)':era>=3?'saturate(1.25) hue-rotate(9deg)':'none'
    const liverySprite=topDownSeaAir?this.seaAirLiverySprite(image,index,faction,earlySea?'early':'modern'):null
    if(liverySprite)c.drawImage(liverySprite,-size/2,-size/2,size,size)
    else c.drawImage(image,index%4*cellWidth,Math.floor(index/4)*cellHeight,cellWidth,cellHeight,-size/2,-size/2,size,size)
    c.filter='none'
    // Compact faction emblems restore clear livery identity on the shared overhead fleet atlas.
    if(domain==='sea')drawFactionInsignia(c,faction,0,size*.02,size*.105)
    else if(domain==='air'){
      const badgeX=size*.205,badgeY=size*.025,badgeSize=size*.078
      drawFactionInsignia(c,faction,-badgeX,badgeY,badgeSize);drawFactionInsignia(c,faction,badgeX,badgeY,badgeSize)
    }
    c.save();c.globalAlpha=.96;c.lineWidth=1.5;c.lineJoin='round'
    if(domain==='land'&&u.type!=='worker'){
      if(faction==='jianguo'){
        c.fillStyle='#60b8e8';c.strokeStyle='#17262d';c.beginPath();c.moveTo(-9,-3);c.lineTo(-15,1);c.lineTo(-13,8);c.lineTo(-7,9);c.lineTo(-4,4);c.moveTo(9,-3);c.lineTo(15,1);c.lineTo(13,8);c.lineTo(7,9);c.lineTo(4,4);c.closePath();c.fill();c.stroke()
        c.fillStyle='#f0d38b';c.beginPath();c.moveTo(-3,-15);c.lineTo(0,-21);c.lineTo(3,-15);c.closePath();c.fill()
      }else if(faction==='guoyu'){
        c.strokeStyle='#f1d28d';c.lineWidth=3;c.beginPath();c.moveTo(5,-2);c.bezierCurveTo(13,-1,12,7,20,5);c.bezierCurveTo(14,13,7,7,4,5);c.stroke();c.fillStyle='#e6b16b';c.beginPath();c.arc(-7,-8,2.5,0,Math.PI*2);c.fill()
      }else{
        c.fillStyle='#b99ae8';c.strokeStyle='#253141';c.beginPath();c.roundRect(-14,0,7,11,3);c.fill();c.stroke();c.fillStyle='#73d8d0';c.beginPath();c.arc(-10,-5,3,0,Math.PI*2);c.fill();c.fillStyle='#ffd978';c.beginPath();c.arc(9,-4,2.5,0,Math.PI*2);c.fill()
      }
    }else if(domain==='sea'){
      c.strokeStyle=faction==='shiyou'?FACTION_LIVERY[faction].accent:FACTION_LIVERY[faction].light;c.lineWidth=3;c.beginPath();c.moveTo(6,-4);c.lineTo(6,-17);c.stroke();c.fillStyle=c.strokeStyle;c.beginPath();c.moveTo(7,-17);c.lineTo(15,-14);c.lineTo(7,-10);c.closePath();c.fill()
    }else if(domain==='air'){
      c.fillStyle=faction==='shiyou'?FACTION_LIVERY[faction].accent:FACTION_LIVERY[faction].light;c.globalAlpha=.9;c.fillRect(-size*.25,-2,size*.5,3);c.fillRect(-size*.3,4,size*.6,2)
    }
    c.restore()
    c.restore();return true
  }
  private visibleUnitDeathIds(game:RTSGame,team:Team){return new Set(game.effects.filter(effect=>effect.deathUnitId!==undefined&&game.isVisible(team,effect)).map(effect=>effect.deathUnitId!))}
  private trackGiantMechDeaths(game:RTSGame,time:number,team:Team,visibleDeaths:Set<number>){
    const alive=new Set<number>()
    for(const unit of game.units)if(unit.type==='giant-mech'){alive.add(unit.id);this.lastGiantMechs.set(unit.id,structuredClone(unit))}
    for(const [id,unit] of this.lastGiantMechs){if(alive.has(id))continue;if((!unit.mutated&&game.isAlly(unit.team,team))||visibleDeaths.has(id))this.giantMechDeaths.set(id,{unit,started:time});this.lastGiantMechs.delete(id)}
    for(const [id,death] of this.giantMechDeaths)if(time-death.started>.9)this.giantMechDeaths.delete(id)
  }
  private drawGiantMechDeaths(game:RTSGame,time:number,team:Team){
    for(const {unit,started} of this.giantMechDeaths.values()){
      if((unit.mutated||!game.isAlly(unit.team,team))&&!game.isVisible(team,unit))continue
      const frame=time-started<.42?0:1,col=FACTIONS[game.factions[unit.team]].color,heading=unit.heading??0,r=48
      this.unitSprite(unit,r,unit.x,unit.y,0,0,null,'land',col,game.factions[unit.team],game.era[unit.team],heading,false,'death',frame)
    }
  }
  private trackB2Deaths(game:RTSGame,time:number,team:Team,visibleDeaths:Set<number>){
    const alive=new Set<number>()
    for(const unit of game.units)if(unit.type==='b2'){alive.add(unit.id);this.lastB2Units.set(unit.id,structuredClone(unit))}
    for(const [id,unit] of this.lastB2Units){if(alive.has(id))continue;if((!unit.mutated&&game.isAlly(unit.team,team))||visibleDeaths.has(id))this.b2Deaths.set(id,{unit,started:time});this.lastB2Units.delete(id)}
    for(const [id,death] of this.b2Deaths)if(time-death.started>1.25)this.b2Deaths.delete(id)
  }
  private drawB2Deaths(game:RTSGame,time:number,team:Team){
    for(const {unit,started} of this.b2Deaths.values()){
      if((unit.mutated||!game.isAlly(unit.team,team))&&!game.isVisible(team,unit))continue
      const elapsed=time-started,frame=Math.min(3,Math.floor(elapsed*4)),c=this.ctx
      c.save();c.globalAlpha=clamp(1-elapsed/1.25,0,1);this.unitSprite(unit,32,unit.x,unit.y,0,0,null,'air',FACTIONS[game.factions[unit.team]].color,game.factions[unit.team],game.era[unit.team],unit.heading??0,false,'death',frame);c.restore()
    }
  }
  private trackCorpses(game:RTSGame,time:number,team:Team,visibleDeaths:Set<number>){
    const alive=new Set<number>()
    for(const unit of game.units){alive.add(unit.id);this.lastUnits.set(unit.id,structuredClone(unit))}
    for(const [id,unit] of this.lastUnits){if(alive.has(id))continue;const confirmedDeath=visibleDeaths.has(id),normalCarrierRecovery=unit.type==='carrier-plane'&&unit.carrierState==='returning'&&!confirmedDeath;if((!unit.mutated&&game.isAlly(unit.team,team)||confirmedDeath)&&unit.embarkedOn===null&&unit.shelteredIn===undefined&&!normalCarrierRecovery){const deathDuration=unit.type==='giant-mech'?.9:unit.type==='b2'?1.25:0;this.corpses.set(id,{unit,started:time+deathDuration})}this.lastUnits.delete(id)}
    for(const [id,corpse] of this.corpses)if(time-corpse.started>14)this.corpses.delete(id)
  }
  private trackBuildingDeaths(game:RTSGame,time:number,team:Team){
    const alive=new Set<number>()
    const nuclearDestroyed=new Set(game.nuclearDestroyedBuildingIds)
    // A nuclear tombstone is intentionally opaque: it tells every seat to
    // forget the building, but does not reveal its location. Do not let the
    // ordinary local death animation reintroduce that location through fog.
    for(const id of nuclearDestroyed)this.buildingDeaths.delete(id)
    for(const building of game.buildings){
      alive.add(building.id)
      const previousHealth=this.buildingHealth.get(building.id)
      if(previousHealth!==undefined&&building.hp<previousHealth&&(game.isAlly(building.team,team)||game.isVisible(team,building)))this.buildingHitAt.set(building.id,time)
      this.buildingHealth.set(building.id,building.hp)
      const neighbors=building.type==='wall'||building.type==='gate'?game.buildings.filter(other=>other.id!==building.id&&other.team===building.team&&(other.type==='wall'||other.type==='gate')&&Math.hypot(other.x-building.x,other.y-building.y)<90):[]
      const horizontal=neighbors.reduce((sum,other)=>sum+Math.max(0,Math.abs(other.x-building.x)-Math.abs(other.y-building.y)),0),vertical=neighbors.reduce((sum,other)=>sum+Math.max(0,Math.abs(other.y-building.y)-Math.abs(other.x-building.x)),0)
      this.lastBuildings.set(building.id,{building:structuredClone(building),era:game.era[building.team],visible:game.isAlly(building.team,team)||game.isVisible(team,building),vertical:vertical>horizontal})
    }
    for(const [id,record] of this.lastBuildings){if(alive.has(id))continue;if(record.visible&&!nuclearDestroyed.has(id))this.buildingDeaths.set(id,{...record,started:time});this.lastBuildings.delete(id);this.buildingHealth.delete(id);this.buildingHitAt.delete(id)}
    for(const [id,death] of this.buildingDeaths)if(time-death.started>2.5)this.buildingDeaths.delete(id)
    for(const [id,started] of this.buildingHitAt)if(time-started>.36)this.buildingHitAt.delete(id)
  }
  private drawBuildingDeaths(time:number){
    const c=this.ctx
    for(const {building,era,started,vertical} of this.buildingDeaths.values()){
      const age=time-started,collapse=clamp(age/.9,0,1),fade=clamp(1-age/2.5,0,1),radius=BUILDING[building.type].radius,width=radius*(building.type==='house'?2.2:1.8),height=radius*1.2
      if(building.type==='wall'||building.type==='gate'){
        const wall=building.type==='wall',span=radius*(wall?3.8:3.4),blocks=wall?8:12
        c.save();c.globalAlpha=.58*fade;c.fillStyle='#17232588';c.beginPath();c.ellipse(building.x,building.y+radius*.52,span*.48+collapse*radius*.32,radius*.42,0,0,Math.PI*2);c.fill()
        c.translate(building.x,building.y);if(vertical)c.rotate(Math.PI/2)
        for(let piece=0;piece<blocks;piece++){
          const lane=piece%Math.ceil(blocks/2),side=piece%2?1:-1,originX=(lane/(Math.ceil(blocks/2)-1)-.5)*span*.84
          const drift=side*(radius*(.12+age*(wall ? .72 : .56)))+Math.sin(age*5+building.id+piece)*radius*.055,fall=age*age*radius*.44
          const size=radius*(wall ? .34 : .27),px=originX+Math.sin(age*3+piece*1.7+building.id)*age*radius*.18,py=drift+fall
          c.save();c.globalAlpha=(.84-fade*.08)*fade;c.translate(px,py);c.rotate((piece%2?1:-1)*(age*1.8+piece*.31));c.fillStyle=piece%3===0?'#a39882':piece%3===1?'#766f61':'#5c5b53';c.strokeStyle='#343633';c.lineWidth=Math.max(1,radius*.045);c.fillRect(-size*.62,-size*.42,size*1.24,size*.84);c.strokeRect(-size*.62,-size*.42,size*1.24,size*.84);c.restore()
        }
        for(let puff=0;puff<4;puff++){
          const rise=age*radius*(.72+puff*.12),spread=(puff-1.5)*radius*.27+Math.sin(age*2.4+puff+building.id)*radius*.09
          c.globalAlpha=.24*fade*(1-age/2.5);c.fillStyle=puff%2?'#b6aa94':'#817b6f';c.beginPath();c.arc(spread,-rise,radius*(.13+age*.13),0,Math.PI*2);c.fill()
        }
        c.restore();continue
      }
      c.save();c.globalAlpha=.84*fade;c.fillStyle='#17232588';c.beginPath();c.ellipse(building.x,building.y+radius*.48,width*.58+collapse*radius*.35,radius*.37,0,0,Math.PI*2);c.fill()
      const body=era===0?'#78684f':era===1?'#73716a':era===2?'#82908a':era===3?'#63868a':'#536c76',roof=era<2?'#485453':era===2?'#58727a':'#39777c'
      c.save();c.translate(building.x,building.y+collapse*radius*.52);c.rotate(((building.id%5)-2)*.055*collapse);c.scale(1,Math.max(.08,1-collapse*.88));c.fillStyle=body;c.strokeStyle='#27302e';c.lineWidth=Math.max(1,radius*.07);c.fillRect(-width*.46,-height*.35,width*.92,height*.72);c.strokeRect(-width*.46,-height*.35,width*.92,height*.72)
      c.fillStyle=roof;c.beginPath();c.moveTo(-width*.56,-height*.3);c.lineTo(0,-height*.92);c.lineTo(width*.56,-height*.3);c.closePath();c.fill();c.stroke();c.restore()
      c.globalAlpha=.72*fade
      for(let piece=0;piece<6;piece++){
        const angle=piece*Math.PI/3+(building.id%7)*.19,distance=radius*(.18+collapse*(.36+(piece%3)*.14)),size=radius*(.11+(piece%2)*.05),px=building.x+Math.cos(angle)*distance,py=building.y+radius*.22+Math.sin(angle)*distance*.45+collapse*radius*.16
        c.save();c.translate(px,py);c.rotate(angle+collapse*.75);c.fillStyle=piece%2?'#67584a':'#8a7660';c.fillRect(-size,-size*.58,size*2,size*1.16);c.restore()
      }
      const burst=Math.exp(-age*3.8)
      if(age<.72){
        c.globalAlpha=.5*burst;c.fillStyle='#ffd07a';c.beginPath();c.ellipse(building.x,building.y-radius*.12,radius*(.34+collapse*.18),radius*(.22+collapse*.12),0,0,Math.PI*2);c.fill()
        c.globalAlpha=.62*burst;c.strokeStyle='#ff9b58';c.lineWidth=Math.max(1.5,radius*.035)
        for(let spark=0;spark<7;spark++){
          const angle=spark*Math.PI*2/7+(building.id%5)*.22,distance=radius*(.34+collapse*.42),length=radius*(.12+(spark%3)*.06),sx=building.x+Math.cos(angle)*distance,sy=building.y+Math.sin(angle)*distance*.54
          c.beginPath();c.moveTo(sx,sy);c.lineTo(sx+Math.cos(angle)*length,sy+Math.sin(angle)*length*.55);c.stroke()
        }
      }
      for(let puff=0;puff<5;puff++){
        const phase=(age*.42+puff*.19)%1,rise=phase*radius*1.45,spread=(puff-2)*radius*.2+Math.sin(age*2+puff+building.id)*radius*.08,puffRadius=radius*(.16+phase*.23)
        c.globalAlpha=(.16+.2*(1-phase))*fade;c.fillStyle=puff%2?'#77736a':'#a09583';c.beginPath();c.ellipse(building.x+spread,building.y-radius*.12-rise,puffRadius,puffRadius*.72,0,0,Math.PI*2);c.fill()
      }
      const dust=c.createRadialGradient(building.x,building.y,1,building.x,building.y,radius*(.55+collapse*.9));dust.addColorStop(0,`rgba(174,157,130,${.2*fade})`);dust.addColorStop(1,'rgba(101,91,79,0)');c.globalAlpha=1;c.fillStyle=dust;c.beginPath();c.arc(building.x,building.y,radius*(.55+collapse*.9),0,Math.PI*2);c.fill();c.restore()
    }
  }
  private drawCorpses(game:RTSGame,time:number,team:Team){
    const c=this.ctx
    for(const {unit,started} of this.corpses.values()){
      if(time<started)continue
      if((unit.mutated||!game.isAlly(unit.team,team))&&!game.isVisible(team,unit))continue
      const age=time-started,fade=clamp(1-age/14,0,1),radius=unit.type==='carrier'?25:unit.type==='armoredship'?22:unit.type==='destroyer'||unit.type==='warship'?18:unit.type==='cavalry'||unit.type==='bomber'?14:unit.type==='cannon'||unit.type==='aa-vehicle'?13:unit.type==='aircraft'||unit.type==='interceptor'?12:9
      if(unit.type==='giant-mech'||unit.type==='b2'){
        c.save();c.globalAlpha=.78*fade
        this.unitSprite(unit,unit.type==='giant-mech'?48:32,unit.x,unit.y,0,0,null,UNIT[unit.type].domain,FACTIONS[game.factions[unit.team]].color,game.factions[unit.team],game.era[unit.team],unit.heading??0,false,'death',3)
        c.restore();continue
      }
      const domain=UNIT[unit.type].domain,factionColor=FACTIONS[game.factions[unit.team]].color
      c.save();c.globalAlpha=.68*fade;c.translate(unit.x,unit.y);c.rotate(unit.heading??0);c.fillStyle='#25302f';c.strokeStyle='#121c20';c.lineWidth=2
      c.beginPath();c.ellipse(0,0,radius*1.45,radius*.68,0,0,Math.PI*2);c.fill();c.stroke()
      if(domain==='land'&&(unit.type==='cannon'||unit.type==='aa-vehicle')){
        c.fillStyle='#343b38';c.fillRect(-radius*.95,-radius*.62,radius*1.65,radius*1.24);c.strokeRect(-radius*.95,-radius*.62,radius*1.65,radius*1.24)
        c.fillStyle='#131b1d';for(const wheel of [-.66,-.22,.22,.66]){c.beginPath();c.arc(radius*wheel,radius*.64,radius*.2,0,Math.PI*2);c.fill()}
        c.strokeStyle='#161e20';c.lineWidth=radius*.17;c.beginPath();c.moveTo(radius*.16,0);c.lineTo(radius*1.18,-radius*.18);c.stroke()
      }else if(domain==='land'){
        c.fillStyle=unit.type==='cavalry'?'#4b3a30':'#303a37';c.strokeStyle='#151d1e';c.lineWidth=2
        c.beginPath();c.ellipse(-radius*.08,0,unit.type==='cavalry'?radius*1.3:radius*.8,radius*.42,0,0,Math.PI*2);c.fill();c.stroke()
        c.fillStyle=factionColor;c.globalAlpha=.45*fade;c.fillRect(-radius*.25,-radius*.24,radius*.56,radius*.48);c.globalAlpha=.68*fade
        c.fillStyle='#171f20';c.beginPath();c.arc(radius*.72,-radius*.04,radius*.25,0,Math.PI*2);c.fill()
        c.lineWidth=radius*.16;c.beginPath();c.moveTo(-radius*.25,radius*.2);c.lineTo(-radius*.92,radius*.72);c.moveTo(radius*.1,radius*.22);c.lineTo(radius*.72,radius*.65);c.moveTo(-radius*.34,-radius*.18);c.lineTo(-radius*.9,-radius*.46);c.moveTo(radius*.3,-radius*.18);c.lineTo(radius*.9,-radius*.5);c.stroke()
        if(unit.type==='archer'){c.strokeStyle='#827052';c.lineWidth=2;c.beginPath();c.arc(-radius*.55,-radius*.53,radius*.5,-1.1,1.1);c.stroke()}
      }else if(domain==='sea'){
        c.fillStyle='#57605a';c.beginPath();c.moveTo(-radius*1.15,-radius*.34);c.lineTo(radius*.85,-radius*.3);c.lineTo(radius*1.28,0);c.lineTo(radius*.8,radius*.36);c.lineTo(-radius*.95,radius*.38);c.closePath();c.fill();c.stroke()
        c.fillStyle='#2b3433';c.fillRect(-radius*.28,-radius*.22,radius*.72,radius*.42);c.fillStyle=factionColor;c.globalAlpha=.44*fade;c.fillRect(-radius*.12,-radius*.2,radius*.22,radius*.4)
      }else{
        c.fillStyle='#3d4642';c.beginPath();c.moveTo(radius*1.35,0);c.lineTo(-radius*.15,-radius*.27);c.lineTo(-radius*.88,-radius*.98);c.lineTo(-radius*.72,-radius*.17);c.lineTo(-radius*1.26,0);c.lineTo(-radius*.72,radius*.17);c.lineTo(-radius*.88,radius*.98);c.lineTo(-radius*.15,radius*.27);c.closePath();c.fill();c.stroke()
        c.fillStyle=factionColor;c.globalAlpha=.4*fade;c.fillRect(-radius*.42,-radius*.08,radius*.58,radius*.16)
      }
      c.restore()
    }
  }
  private unit(u:UnitState,game:RTSGame,time:number,team:Team){
    if(u.embarkedOn!==null||u.shelteredIn!==undefined)return
    const c=this.ctx,stat=UNIT[u.type],col=u.mutated?'#9bbd83':FACTIONS[game.factions[u.team]].color
    const {x,y}=this.unitPositions.get(u.id)??u
    const r=u.mutated?21:u.type==='giant-mech'?48:u.type==='priest'?16:u.type==='b2'?32:u.type==='carrier'?54:u.type==='carrier-plane'?12:u.type==='armoredship'?36:u.type==='destroyer'?31:u.type==='warship'?28:u.type==='transport'?21:u.type==='gunboat'?17:u.type==='fastboat'?15:u.type==='cannon'?23:stat.domain==='air'?18:u.type==='cavalry'?17:13
    const previous=this.unitHealth.get(u.id)
    if(previous!==undefined&&u.hp<previous)this.unitHitTime.set(u.id,time)
    this.unitHealth.set(u.id,u.hp)
    const hitTime=this.unitHitTime.get(u.id)??-1
    const hitFlash=clamp(1-(time-hitTime)/.24,0,1)
    const goal=u.target??this.unitsById.get(u.targetId??-1)??this.buildingsById.get(u.targetId??-1)??this.buildingsById.get(u.repairBuildingId??-1)??this.nodesById.get(u.harvestId??-1)??null
    const moving=Boolean(goal&&Math.hypot(goal.x-x,goal.y-y)>Math.max(38,stat.range+12)||u.boardTargetId!==null)
    const servicing=u.airServiceRemaining!==undefined
    const stride=moving?u.type==='giant-mech'?Math.sin(giantMechGaitCycle(time,u.id)*Math.PI*2)*.8:Math.sin(time*11+u.id)*.8:Math.sin(time*2+u.id)*.25
    const bob=servicing||u.airParked?0:stat.domain==='air'?Math.sin(time*5+u.id)*4:stride
    const attackLift=!u.airParked&&u.attackTimer>0?Math.sin(time*18+u.id)*1.5:0
    const heading=this.unitVisualHeading.get(u.id)??u.heading??(goal?Math.atan2(goal.y-y,goal.x-x):0),travelHeading=this.unitVisualTravelHeading.get(u.id)??heading
    const poseFrame=u.mutated?Math.floor(time*(u.attackTimer>0?9:7)+u.id)%4:Math.floor(time*(moving?(u.type==='giant-mech'?GIANT_MECH_WALK_FPS:6):1.3)+u.id)%(u.type==='giant-mech'&&moving?4:2)
    const pose=servicing||u.airParked?'idle':hitFlash>0?'hit':u.attackTimer>0?'attack':moving?'move':'idle'
    if(stat.domain==='sea'&&moving)this.shipWake(x,y,travelHeading,r,time,u.id)
    if(u.type==='giant-mech'&&moving&&isLandAt(game.mapId,x,y))this.giantMechFootfalls(x,y,heading,time,u.id)
    const attackProgress=pose==='attack'?clamp(1-u.attackTimer/Math.max(.01,stat.cooldown),0,1):0
    const giantLunge=u.type==='giant-mech'&&pose==='attack'?giantAttackDisplacement(attackProgress,r):0
    const heavyWeapon=['cannon','gunboat','warship','destroyer','armoredship','carrier'].includes(u.type),weaponRecoil=heavyWeapon&&pose==='attack'&&attackProgress<.18?r*.2*Math.sin((1-attackProgress/.18)*Math.PI/2):0
    const releaseProgress=u.type==='b2'&&u.nuclearCountdown!==undefined?10-u.nuclearCountdown:Infinity
    const frame=u.type==='b2'?u.airParked?0:pose==='hit'?Math.min(3,Math.floor(Math.max(0,time-hitTime)*16)):u.nuclearCountdown!==undefined&&releaseProgress<1?Math.min(3,Math.floor(releaseProgress*4)):Math.floor(time*2.4+u.id)%4:pose==='hit'?Math.floor((time-hitTime)*8)%2:pose==='attack'?Math.max(0,Math.min(1,Math.floor((1-u.attackTimer/Math.max(.01,stat.cooldown))*2))):poseFrame
    const drawX=x+Math.cos(heading)*(giantLunge-weaponRecoil),drawY=y+Math.sin(heading)*(giantLunge-weaponRecoil)
    if(!this.unitSprite(u,r,drawX,drawY,bob,attackLift,goal,stat.domain,col,game.factions[u.team],game.era[u.team],heading,u.type==='giant-mech'&&!isLandAt(game.mapId,x,y),pose,frame)){
    c.fillStyle='#14212488';c.beginPath();c.ellipse(x,y+12,r+3,7,0,0,Math.PI*2);c.fill()
    c.save();c.translate(x,y+bob-attackLift);c.scale(1.15,1.15)
    if(stat.domain==='sea'||stat.domain==='air')c.rotate(fallbackUnitFacingRotation(stat.domain,Math.cos(heading),Math.sin(heading)))
    if(u.type==='warship'||u.type==='transport'||u.type==='gunboat'||u.type==='fastboat'||u.type==='destroyer'||u.type==='armoredship'||u.type==='carrier'){
      c.fillStyle=col;c.beginPath();c.moveTo(-r,-7);c.lineTo(r,-7);c.lineTo(r*.6,12);c.lineTo(-r*.6,12);c.closePath();c.fill()
      c.strokeStyle='#e5d5ac';c.lineWidth=2;c.stroke()
      R(c,-4,-15,8,12,2,'#e0d3ad')
      if(u.type==='transport')T(c,'⛵',0,-3,18,'#f4e6bd')
      if(u.type==='gunboat'){R(c,-4,-10,8,5,2,'#c8d5d8');c.strokeStyle='#e8d9b4';c.beginPath();c.moveTo(0,-11);c.lineTo(12,-17);c.stroke()}
      if(u.type==='fastboat'){c.strokeStyle='#f5e2b0';c.lineWidth=3;c.beginPath();c.moveTo(-8,13);c.lineTo(-15,21);c.moveTo(8,13);c.lineTo(15,21);c.stroke();R(c,4,-12,4,8,2,'#e6d5a8')}
      if(u.type==='destroyer'){R(c,-13,-10,26,20,5,'#b8c9ce');R(c,-8,-16,8,9,3,'#e7e2cc');R(c,5,-15,8,8,3,'#d6dedb');c.strokeStyle='#edf1e8';c.lineWidth=2;c.beginPath();c.moveTo(0,-15);c.lineTo(0,-22);c.moveTo(-3,-22);c.lineTo(3,-22);c.stroke()}
      if(u.type==='armoredship'){R(c,-17,-11,34,22,5,'#8c9b9e');R(c,-13,-18,9,11,3,'#ddd8c4');R(c,4,-18,10,11,3,'#c9d4d3');c.strokeStyle='#f2d49a';c.lineWidth=3;c.beginPath();c.moveTo(-12,-18);c.lineTo(-20,-25);c.moveTo(12,-18);c.lineTo(20,-25);c.stroke()}
    }else if(stat.domain==='air'){
      c.fillStyle=col;c.beginPath();if(u.type==='bomber'){c.moveTo(0,-19);c.lineTo(8,-5);c.lineTo(23,0);c.lineTo(23,8);c.lineTo(7,5);c.lineTo(5,13);c.lineTo(10,17);c.lineTo(8,20);c.lineTo(0,16);c.lineTo(-8,20);c.lineTo(-10,17);c.lineTo(-5,13);c.lineTo(-7,5);c.lineTo(-23,8);c.lineTo(-23,0);c.lineTo(-8,-5)}else{c.moveTo(0,-23);c.lineTo(5,-3);c.lineTo(24,7);c.lineTo(22,12);c.lineTo(5,7);c.lineTo(0,16);c.lineTo(-5,7);c.lineTo(-22,12);c.lineTo(-24,7);c.lineTo(-5,-3)}c.closePath();c.fill()
      c.strokeStyle='#fff0cf';c.lineWidth=1.5;c.stroke();R(c,-3,-5,6,18,3,'#d9ded6');if(u.type==='interceptor'){c.strokeStyle='#f5f3dc';c.lineWidth=2;c.beginPath();c.moveTo(0,-19);c.lineTo(0,13);c.stroke()}if(u.type==='bomber'){R(c,-13,2,6,5,2,'#f1d89d');R(c,7,2,6,5,2,'#f1d89d')}
    }else if(u.type==='cannon'){
      c.fillStyle='#2a3638';c.beginPath();c.arc(-11,10,7,0,Math.PI*2);c.arc(11,10,7,0,Math.PI*2);c.fill()
      R(c,-16,-4,32,13,4,col);R(c,4,-10,24,6,2,'#b9bfc1')
    }else if(u.type==='aa-vehicle'){
      c.fillStyle='#233337';c.beginPath();c.ellipse(0,10,22,8,0,0,Math.PI*2);c.fill()
      c.fillStyle='#454f4a';for(const wheel of [-15,-7,2,11,17]){c.beginPath();c.arc(wheel,10,3.4,0,Math.PI*2);c.fill()}
      R(c,-18,-2,36,13,4,col);R(c,-11,-10,23,10,4,'#9aa69b');R(c,-5,-14,12,6,3,'#d1c7a5')
      c.strokeStyle='#e7d29a';c.lineWidth=2.7;c.beginPath();c.moveTo(0,-11);c.lineTo(-2,-23);c.moveTo(0,-11);c.lineTo(9,-20);c.stroke()
      c.fillStyle='#d8c58f';c.beginPath();c.arc(-2,-24,2.1,0,Math.PI*2);c.arc(10,-21,2.1,0,Math.PI*2);c.fill()
      c.strokeStyle='#8fd4dc';c.lineWidth=1.7;c.beginPath();c.arc(0,-9,14,Math.PI*1.08,Math.PI*1.92);c.stroke()
    }else{
      c.lineJoin='round';c.lineCap='round';c.strokeStyle='#241f19';c.lineWidth=2
      if(u.type==='worker'){
        c.fillStyle=u.healer?'#e6dec4':'#b99563';c.beginPath();c.moveTo(-8,10);c.lineTo(-6,-1);c.lineTo(5,-1);c.lineTo(9,10);c.closePath();c.fill();c.stroke();c.fillStyle='#e8bd84';c.beginPath();c.arc(0,-7,4.5,0,Math.PI*2);c.fill();c.stroke();R(c,-7,-13,14,3,2,'#765b38');R(c,-4,-16,8,4,2,'#9e7744');c.strokeStyle='#e8dfc6';c.lineWidth=2;c.beginPath();c.moveTo(6,-2);c.lineTo(13,-13);c.stroke();c.fillStyle='#b6c0b7';c.beginPath();c.moveTo(10,-14);c.lineTo(17,-18);c.lineTo(16,-11);c.closePath();c.fill();if(u.buildingId!==undefined){c.fillStyle='#ffe2a1';c.font='bold 12px system-ui';c.fillText('⚒',10,-13)}if(u.healer){c.strokeStyle='#f4d27e';c.lineWidth=2;c.beginPath();c.moveTo(-1,-14);c.lineTo(-1,-8);c.moveTo(-4,-12);c.lineTo(2,-12);c.stroke();c.fillStyle='#f4d27e';c.beginPath();c.arc(0,-16,2.5,Math.PI,Math.PI*2);c.fill()}
      }else if(u.type==='infantry'){
        c.fillStyle=col;c.beginPath();c.moveTo(-6,10);c.lineTo(-7,-3);c.lineTo(7,-3);c.lineTo(6,10);c.closePath();c.fill();c.stroke();c.fillStyle='#e4d6b6';c.beginPath();c.arc(0,-8,5,Math.PI,Math.PI*2);c.lineTo(5,-5);c.lineTo(-5,-5);c.closePath();c.fill();c.stroke();c.fillStyle='#b8c4be';c.beginPath();c.moveTo(-9,-2);c.lineTo(-14,0);c.lineTo(-12,9);c.lineTo(-7,11);c.closePath();c.fill();c.stroke();c.strokeStyle='#e8e0cc';c.lineWidth=2;c.beginPath();c.moveTo(8,4);c.lineTo(14,-9);c.lineTo(16,-12);c.stroke();c.strokeStyle='#8b7049';c.beginPath();c.moveTo(6,3);c.lineTo(10,5);c.stroke()
      }else if(u.type==='archer'){
        c.fillStyle=col;c.beginPath();c.moveTo(-6,10);c.lineTo(-5,-2);c.lineTo(5,-2);c.lineTo(7,10);c.closePath();c.fill();c.stroke();c.fillStyle='#e8bd84';c.beginPath();c.arc(0,-8,4.5,0,Math.PI*2);c.fill();c.stroke();c.fillStyle='#5f594c';c.beginPath();c.moveTo(-5,-10);c.lineTo(-3,-16);c.lineTo(4,-16);c.lineTo(6,-9);c.closePath();c.fill();c.stroke();c.strokeStyle='#ebd39b';c.lineWidth=2;c.beginPath();c.arc(-9,0,10,-1.15,1.15);c.stroke();c.strokeStyle='#fff0cb';c.lineWidth=1;c.beginPath();c.moveTo(-13,-9);c.lineTo(-5,9);c.moveTo(-5,0);c.lineTo(12,-5);c.stroke()
      }else{
        c.fillStyle='#76563d';c.beginPath();c.ellipse(-1,3,12,6,-.08,0,Math.PI*2);c.fill();c.stroke();c.beginPath();c.moveTo(6,2);c.lineTo(10,-7);c.lineTo(15,-9);c.lineTo(17,-5);c.lineTo(12,0);c.closePath();c.fill();c.stroke();c.strokeStyle='#382d25';c.lineWidth=2;for(const leg of [-8,-2,5,10]){c.beginPath();c.moveTo(leg,6);c.lineTo(leg+(leg%2?1:-1),13);c.stroke()}c.strokeStyle='#b59b73';c.lineWidth=2;c.beginPath();c.moveTo(-12,2);c.quadraticCurveTo(-19,2,-18,8);c.stroke();c.fillStyle=col;c.beginPath();c.ellipse(-1,-3,5,8,0,0,Math.PI*2);c.fill();c.strokeStyle='#eee0bf';c.lineWidth=2;c.stroke();c.fillStyle='#e8bd84';c.beginPath();c.arc(1,-11,4,0,Math.PI*2);c.fill();c.stroke();c.strokeStyle='#e8d9b0';c.beginPath();c.moveTo(5,-5);c.lineTo(13,-19);c.stroke()
      }
    }
    c.restore()
    }
    this.damageFx(u,x,y,r,time)
    this.combatImpactFx(u,x,y+bob,r,heading,time)
    if(heavyWeapon&&pose==='attack'&&attackProgress<.18){
      const flash=1-attackProgress/.18,muzzleDistance=u.type==='cannon'?r*1.2:r*.82,muzzleX=drawX+Math.cos(heading)*muzzleDistance,muzzleY=drawY+Math.sin(heading)*muzzleDistance-r*.12,flashRadius=r*(.36+flash*.3)
      c.save();c.globalAlpha=clamp(flash,0,1);c.globalCompositeOperation='screen';c.shadowColor='#ffad45';c.shadowBlur=flashRadius*1.8
      const glow=c.createRadialGradient(muzzleX,muzzleY,1,muzzleX,muzzleY,flashRadius*1.8);glow.addColorStop(0,'#fffbe5');glow.addColorStop(.24,'#ffe68b');glow.addColorStop(.62,'#ff983eaa');glow.addColorStop(1,'#ef4e2800');c.fillStyle=glow;c.beginPath();c.arc(muzzleX,muzzleY,flashRadius*1.8,0,Math.PI*2);c.fill()
      c.translate(muzzleX,muzzleY);c.rotate(heading);c.fillStyle='#fff3bc';c.beginPath();c.moveTo(-flashRadius*.2,-flashRadius*.26);c.lineTo(flashRadius*.9,0);c.lineTo(-flashRadius*.18,flashRadius*.26);c.lineTo(flashRadius*.24,0);c.closePath();c.fill();c.restore()
    }
    if(heavyWeapon&&pose==='attack'&&attackProgress>=.18&&attackProgress<.46){
      const progress=(attackProgress-.18)/.28,muzzleDistance=u.type==='cannon'?r*1.2:r*.82,muzzleX=drawX+Math.cos(heading)*muzzleDistance+Math.cos(heading)*r*.13,muzzleY=drawY+Math.sin(heading)*muzzleDistance+Math.sin(heading)*r*.13-r*.12,smokeRadius=r*(.16+progress*.18)
      c.save();c.globalAlpha=.42*(1-progress);c.fillStyle='#78817d'
      for(let puff=0;puff<3;puff++){
        const lateral=(puff-1)*smokeRadius*.52,forward=progress*r*.24+puff*r*.07
        c.beginPath();c.ellipse(muzzleX+Math.cos(heading)*forward-Math.sin(heading)*lateral,muzzleY+Math.sin(heading)*forward+Math.cos(heading)*lateral,smokeRadius*(.72+puff*.12),smokeRadius*(.48+puff*.1),heading,0,Math.PI*2);c.fill()
      }
      c.restore()
    }
    if(u.type==='worker'&&(u.buildingId!==undefined||u.harvestId!==null)){
      const phase=(time*9+u.id*1.7)%(Math.PI*2),swing=Math.sin(phase),handX=x+7,handY=y+bob-3,toolX=handX+8+swing*5,toolY=handY-7+(1-swing)*5
      c.save();c.lineCap='round';c.strokeStyle='#473627';c.lineWidth=3;c.beginPath();c.moveTo(handX,handY);c.lineTo(toolX,toolY);c.stroke();c.strokeStyle=u.buildingId!==undefined?'#c6cbd0':'#b8ccd0';c.lineWidth=3;c.beginPath()
      if(u.buildingId!==undefined){c.moveTo(toolX-4,toolY-2);c.lineTo(toolX+4,toolY-2);c.lineTo(toolX+3,toolY+2)}else{c.moveTo(toolX-4,toolY-3);c.quadraticCurveTo(toolX,toolY-6,toolX+5,toolY-2);c.moveTo(toolX,toolY-4);c.lineTo(toolX,toolY+2)}c.stroke()
      if(swing<-.82){c.globalAlpha=.8;c.fillStyle=u.buildingId!==undefined?'#ffd988':'#d9e59a';for(let chip=0;chip<3;chip++){const drift=(time*29+u.id*7+chip*13)%11;c.beginPath();c.arc(toolX+(chip-1)*4+drift*.3,toolY+4+drift,1.4,0,Math.PI*2);c.fill()}}
      c.restore()
    }
    if(hitFlash>.01){const glowRadius=r*(1.12-hitFlash*.22),glow=c.createRadialGradient(x,y+bob-r*.12,1,x,y+bob-r*.12,glowRadius);glow.addColorStop(0,`rgba(255,248,218,${hitFlash*.36})`);glow.addColorStop(.48,`rgba(255,208,126,${hitFlash*.2})`);glow.addColorStop(1,'rgba(255,176,93,0)');c.save();c.globalCompositeOperation='screen';c.fillStyle=glow;c.beginPath();c.ellipse(x,y+bob-r*.08,glowRadius,glowRadius*.82,0,0,Math.PI*2);c.fill();c.restore()}
    if(u.hp<u.maxHp||u.team!==0||u.mutated)this.hpBar(x,y-r-15,r*2.2,u.hp,u.maxHp,u.mutated?(team===0?1:0):game.isAlly(u.team,team)?team:(team===0?1:0),team)
    this.teamBadge(x+r*1.28,y-r-15,u.team,clamp(r*.34,9,14),true,u.mutated?'#a8cf77':col)
    if(game.selected.has(u.id)){c.strokeStyle='#ffe6a4';c.lineWidth=2;c.beginPath();if(u.type==='giant-mech')c.ellipse(x,y-r*1.8,r*1.62,r*2.02,0,0,Math.PI*2);else c.ellipse(x,y,r+8,r+5,0,0,Math.PI*2);c.stroke()}
  }
  private damageFx(u:UnitState,x:number,y:number,r:number,time:number){
    if(UNIT[u.type].domain!=='air'&&!['cannon','aa-vehicle','giant-mech','carrier','warship','destroyer','armoredship','gunboat'].includes(u.type))return
    const health=clamp(u.hp/Math.max(1,u.maxHp),0,1)
    if(health>.58)return
    const severity=clamp((.58-health)/.58,0,1),c=this.ctx
    c.save();c.globalCompositeOperation='source-over'
    for(let puff=0;puff<3;puff++){
      const phase=(time*.43+u.id*.137+puff*.34)%1.25,rise=phase/1.25,px=x+Math.sin(time*.82+u.id+puff*2.1)*r*.38,py=y-r*.35-rise*r*1.55,radius=r*(.17+rise*.2+severity*.13)
      c.globalAlpha=(.12+severity*.18)*(1-rise*.52);c.fillStyle=puff===1?'#393c3a':'#514b43';c.beginPath();c.arc(px,py,radius,0,Math.PI*2);c.fill()
    }
    if(health<.22){
      const flicker=(Math.sin(time*19+u.id*3.1)+1)*.5,angle=time*2.7+u.id*.61,distance=r*.48,px=x+Math.cos(angle)*distance,py=y+Math.sin(angle)*distance*.58
      c.globalCompositeOperation='screen';c.globalAlpha=.24+flicker*.42;c.shadowColor='#ff8b36';c.shadowBlur=r*.24;c.fillStyle=flicker>.35?'#ffd77a':'#ff7c36';c.beginPath();c.arc(px,py,Math.max(1.2,r*(.045+flicker*.035)),0,Math.PI*2);c.fill()
    }
    c.restore()
  }
  private combatImpactFx(u:UnitState,x:number,y:number,r:number,heading:number,time:number){
    if(UNIT[u.type].domain!=='sea')return
    const started=this.unitHitTime.get(u.id)
    if(started===undefined)return
    const age=time-started,fade=clamp(1-age/.18,0,1)
    if(fade<=0)return
    const c=this.ctx
    // The shared hit effect already draws the impact flash and sparks. Ships
    // add only the distinct water spray here to avoid stacking two spark bursts.
    const screenScale=Math.max(.65,this.camera.zoom),fan=heading+Math.PI/2,screenReach=Math.min(r*.85,18/screenScale)
    c.save();c.globalCompositeOperation='screen';c.globalAlpha=fade*.78;c.strokeStyle='#d9f8f5';c.fillStyle='#ecfffb';c.lineCap='round';c.lineWidth=Math.max(1.4,1.8/screenScale)
    for(let spray=0;spray<5;spray++){
      const angle=fan+(spray-2)*.5,sx=x+Math.cos(angle)*r*.66,sy=y+Math.sin(angle)*r*.66,reach=screenReach*(spray===2?1.12:1),ex=sx+Math.cos(angle)*reach,ey=sy+Math.sin(angle)*reach
      c.beginPath();c.moveTo(sx,sy);c.quadraticCurveTo(sx+Math.cos(angle-.3)*reach*.52,sy+Math.sin(angle-.3)*reach*.52,ex,ey);c.stroke()
      c.beginPath();c.arc(ex,ey,Math.max(1,2/screenScale*(1-age)),0,Math.PI*2);c.fill()
    }
    c.restore()
  }
  private nuclearBlastFx(x:number,y:number,size:number,age:number,life:number,useAtlas:boolean){
    const atlas=this.nuclearBlastAtlas
    if(useAtlas&&atlas.complete&&atlas.naturalWidth>=2&&atlas.naturalHeight>=2){
      const smooth=(value:number)=>{const t=clamp(value,0,1);return t*t*(3-2*t)},frameWidth=atlas.naturalWidth/2,frameHeight=atlas.naturalHeight/2
      const frames=[
        {column:0,row:0,weight:1-smooth(age/.2),scale:1.7},
        {column:1,row:0,weight:smooth((age-.08)/.1)*smooth((.5-age)/.13),scale:2.25+age*.35},
        {column:0,row:1,weight:smooth((age-.35)/.12)*smooth((.83-age)/.14),scale:2.7+age*.28},
        {column:1,row:1,weight:smooth((age-.68)/.14),scale:2.95},
      ]
      const total=frames.reduce((sum,frame)=>sum+frame.weight,0),normalizer=Math.max(1,total)
      for(const frame of frames){
        const alpha=life*frame.weight/normalizer
        if(alpha<=.001)continue
        const height=size*frame.scale,width=height*frameWidth/frameHeight
        this.ctx.globalAlpha=alpha;this.ctx.globalCompositeOperation='source-over'
        this.ctx.drawImage(atlas,frame.column*frameWidth,frame.row*frameHeight,frameWidth,frameHeight,x-width/2,y-height*.86,width,height)
      }
      return
    }
    this.nuclearBlastProceduralFx(x,y,size,age,life)
  }
  private nuclearBlastProceduralFx(x:number,y:number,size:number,age:number,life:number){
    const c=this.ctx,clamp01=(value:number)=>clamp(value,0,1),flash=clamp01(1-age/.16),ring=1-clamp01(age/.72)
    if(flash>.001){
      const radius=size*(.35+age*5.4),flare=c.createRadialGradient(x,y,0,x,y,Math.max(2,radius))
      flare.addColorStop(0,`rgba(255,255,239,${.9*flash})`);flare.addColorStop(.18,`rgba(255,241,189,${.68*flash})`);flare.addColorStop(.58,`rgba(255,174,86,${.24*flash})`);flare.addColorStop(1,'rgba(255,122,51,0)')
      c.globalCompositeOperation='screen';c.fillStyle=flare;c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill()
    }
    if(ring>.001){
      const radius=size*(.42+age*2.65);c.globalCompositeOperation='screen';c.globalAlpha=.66*ring;c.strokeStyle='#fff0c3';c.lineWidth=size*(.045*(1-age*.72));c.beginPath();c.ellipse(x,y+size*.06,radius,radius*.38,0,0,Math.PI*2);c.stroke()
    }
    const fireFade=1-clamp01((age-.38)/.22)
    if(fireFade>.001){
      const rise=size*(.08+age*.78),rx=size*(.2+age*.83),ry=rx*(.78-.24*age),top=y-rise,fire=c.createRadialGradient(x,top-ry*.12,Math.max(1,rx*.05),x,top,Math.max(2,rx*1.2))
      fire.addColorStop(0,`rgba(255,255,221,${.92*fireFade*life})`);fire.addColorStop(.2,`rgba(255,217,127,${.9*fireFade*life})`);fire.addColorStop(.52,`rgba(239,104,49,${.72*fireFade*life})`);fire.addColorStop(1,'rgba(126,48,34,0)')
      c.globalAlpha=1;c.globalCompositeOperation='screen';c.fillStyle=fire;c.beginPath();c.ellipse(x,top,rx,ry,0,0,Math.PI*2);c.fill()
    }
    const cloudIn=clamp01((age-.12)/.3),cloudFade=life*(.55+.45*cloudIn),capY=y-size*(.38+age*1.28),capW=size*(.23+age*1.18),capH=capW*.43
    if(cloudIn>0){
      const smoke=c.createRadialGradient(x-capW*.18,capY-capH*.28,Math.max(1,capW*.04),x,capY,Math.max(2,capW*1.08))
      smoke.addColorStop(0,`rgba(220,196,151,${.7*cloudFade})`);smoke.addColorStop(.32,`rgba(123,105,84,${.78*cloudFade})`);smoke.addColorStop(.72,`rgba(66,59,53,${.7*cloudFade})`);smoke.addColorStop(1,'rgba(43,43,41,0)')
      c.globalCompositeOperation='source-over';c.globalAlpha=1;c.fillStyle=smoke;c.beginPath();c.ellipse(x,capY,capW,capH,0,0,Math.PI*2);c.fill()
      c.globalAlpha=cloudFade*.72;c.fillStyle='#665a4d'
      for(let lobe=0;lobe<5;lobe++){
        const angle=Math.PI+lobe*Math.PI/4,px=x+Math.cos(angle)*capW*.55,py=capY+Math.sin(angle)*capH*.48,r=capW*(lobe===2?.42:.3)
        c.beginPath();c.arc(px,py,r,0,Math.PI*2);c.fill()
      }
      const stemTop=capY+capH*.46,stemBottom=y-size*.06,stemW=size*(.14+.13*Math.sin(Math.PI*cloudIn)),stem=c.createLinearGradient(x-stemW,stemTop,x+stemW,stemTop)
      stem.addColorStop(0,`rgba(71,65,57,${.08*cloudFade})`);stem.addColorStop(.5,`rgba(131,111,86,${.72*cloudFade})`);stem.addColorStop(1,`rgba(56,53,48,${.12*cloudFade})`)
      c.globalAlpha=1;c.fillStyle=stem;c.beginPath();c.moveTo(x-stemW*.55,stemBottom);c.quadraticCurveTo(x-stemW*.9,stemTop+capH*.25,x-stemW*.38,stemTop);c.quadraticCurveTo(x,stemTop-capH*.12,x+stemW*.38,stemTop);c.quadraticCurveTo(x+stemW*.88,stemTop+capH*.3,x+stemW*.55,stemBottom);c.closePath();c.fill()
    }
  }
  private fx(game:RTSGame,time:number,nuclearOverlay=false,team:Team=0){
    const c=this.ctx
    const activeNuclearBlasts=new Map<string,number>()
    for(const effect of game.effects)if(effect.type==='blast'&&effect.size>=450){const key=`${Math.round(effect.x)}:${Math.round(effect.y)}`;activeNuclearBlasts.set(key,Math.max(activeNuclearBlasts.get(key)??0,effect.time))}
    for(const [key,remaining] of activeNuclearBlasts){const previousStart=this.nuclearBlastStarts.get(key),previousRemaining=this.nuclearBlastRemaining.get(key),restart=nuclearBlastPresentationStart(previousStart,previousRemaining,remaining,time,NUCLEAR_BLAST_DURATION_SECONDS);if(restart!==undefined){this.nuclearBlastStarts.set(key,restart);this.nuclearBlastAtlasMode.set(key,this.nuclearBlastAtlas.complete&&this.nuclearBlastAtlas.naturalWidth>=2&&this.nuclearBlastAtlas.naturalHeight>=2)}this.nuclearBlastRemaining.set(key,remaining)}
    for(const [key,started] of this.nuclearBlastStarts)if(time-started>8&&!activeNuclearBlasts.has(key)){this.nuclearBlastStarts.delete(key);this.nuclearBlastRemaining.delete(key);this.nuclearBlastAtlasMode.delete(key)}
    const viewLeft=this.camera.x,viewTop=this.camera.y,viewRight=viewLeft+this.width/this.camera.zoom,viewBottom=viewTop+this.height/this.camera.zoom
    const touchesView=(x:number,y:number,radius:number)=>x+radius>=viewLeft&&x-radius<=viewRight&&y+radius>=viewTop&&y-radius<=viewBottom
    if(!nuclearOverlay)for(const p of game.projectiles){
      if(!touchesView(p.x,p.y,40+(p.type==='bomber'?(p.height??0):0)))continue
      const target=this.unitsById.get(p.targetId)??this.buildingsById.get(p.targetId),angle=target?Math.atan2(target.y-p.y,target.x-p.x):0,heavy=p.type==='cannon'||p.type==='gunboat'||p.type==='fastboat'||p.type==='warship'||p.type==='destroyer'||p.type==='armoredship'||p.type==='carrier'
      if(p.type==='carrier'){
        c.save();c.translate(p.x,p.y);c.rotate(angle+Math.PI/2);c.strokeStyle='#ffc86c';c.globalAlpha=.72;c.lineWidth=3;c.beginPath();c.moveTo(0,10);c.lineTo(0,27);c.stroke();c.globalAlpha=1;c.scale(1.45,1.45);c.shadowColor='#ffe39a';c.shadowBlur=10;c.fillStyle='#e8e1ca';c.strokeStyle='#273137';c.lineWidth=1.3;c.beginPath();c.moveTo(0,-12);c.lineTo(2.5,-3);c.lineTo(9,1);c.lineTo(8,4);c.lineTo(2,3);c.lineTo(1,8);c.lineTo(4,11);c.lineTo(3,13);c.lineTo(0,11);c.lineTo(-3,13);c.lineTo(-4,11);c.lineTo(-1,8);c.lineTo(-2,3);c.lineTo(-8,4);c.lineTo(-9,1);c.lineTo(-2.5,-3);c.closePath();c.fill();c.stroke();c.restore()
      }else if(p.type==='bomber'){
        const altitude=Math.max(0,p.height??0)
        c.save();c.globalAlpha=clamp(.44-altitude/480,.12,.44);c.fillStyle='#11191b';c.beginPath();c.ellipse(p.x,p.y,9+altitude*.035,4+altitude*.014,0,0,Math.PI*2);c.fill();c.restore()
        c.save();c.translate(p.x,p.y-altitude);c.rotate(angle);c.shadowColor='#ffad55';c.shadowBlur=12;c.fillStyle='#1a2024';c.beginPath();c.ellipse(0,0,13,5.5,0,0,Math.PI*2);c.fill();c.fillStyle='#59646a';c.beginPath();c.ellipse(-1,-1.4,7,2,0,0,Math.PI*2);c.fill();c.fillStyle='#f4ac58';c.beginPath();c.arc(-13,0,2.3,0,Math.PI*2);c.fill();c.fillStyle='#303a3f';c.beginPath();c.moveTo(-7,-3);c.lineTo(-11,-7);c.lineTo(-10,-2);c.closePath();c.moveTo(-7,3);c.lineTo(-11,7);c.lineTo(-10,2);c.closePath();c.fill();c.restore()
      }else if(p.type==='fastboat'){
        c.save();c.translate(p.x,p.y);c.rotate(angle);c.globalAlpha=.48;c.strokeStyle='#b8eee8';c.lineWidth=2.4;c.beginPath();c.moveTo(-25,0);c.lineTo(-7,0);c.stroke();c.globalAlpha=.85;c.fillStyle='#d7f4ed';c.shadowColor='#9ce7df';c.shadowBlur=8;c.beginPath();c.ellipse(1,0,9,3.1,0,0,Math.PI*2);c.fill();c.fillStyle='#fff7d8';c.beginPath();c.moveTo(10,0);c.lineTo(3,-2.1);c.lineTo(4,0);c.lineTo(3,2.1);c.closePath();c.fill();c.globalAlpha=.6;c.fillStyle='#9de5df';for(const bubble of [-18,-11]){c.beginPath();c.arc(bubble,(bubble%2)*1.8,1.6,0,Math.PI*2);c.fill()}c.restore()
      }else if(p.type==='interceptor'||p.type==='aa-vehicle'){
        c.save();c.translate(p.x,p.y);c.rotate(angle);const flame=c.createLinearGradient(-20,0,-4,0);flame.addColorStop(0,'rgba(255,145,66,0)');flame.addColorStop(.48,'rgba(255,185,91,.72)');flame.addColorStop(1,'rgba(255,241,190,.92)');c.globalAlpha=.88;c.fillStyle=flame;c.beginPath();c.moveTo(-24,0);c.lineTo(-5,-3.5);c.lineTo(-5,3.5);c.closePath();c.fill();c.shadowColor=p.color;c.shadowBlur=10;c.fillStyle='#dcecf0';c.strokeStyle='#35434a';c.lineWidth=1;c.beginPath();c.moveTo(-7,-3);c.lineTo(5,-2.2);c.lineTo(11,0);c.lineTo(5,2.2);c.lineTo(-7,3);c.lineTo(-4,0);c.closePath();c.fill();c.stroke();c.fillStyle=p.color;c.beginPath();c.moveTo(-2,-2.5);c.lineTo(-8,-6);c.lineTo(-6,-1);c.closePath();c.moveTo(-2,2.5);c.lineTo(-8,6);c.lineTo(-6,1);c.closePath();c.fill();c.restore()
      }else if(p.type==='archer'){
        c.save();c.translate(p.x,p.y);c.rotate(angle);c.shadowColor='#f5d58f';c.shadowBlur=5;c.strokeStyle='#e7d3a1';c.lineWidth=1.7;c.beginPath();c.moveTo(-18,0);c.lineTo(3,0);c.stroke();c.fillStyle='#fff0c7';c.beginPath();c.moveTo(9,0);c.lineTo(1,-3.4);c.lineTo(2,0);c.lineTo(1,3.4);c.closePath();c.fill();c.strokeStyle='#9c7952';c.lineWidth=1.2;c.beginPath();c.moveTo(-16,0);c.lineTo(-20,-3);c.moveTo(-16,0);c.lineTo(-20,3);c.stroke();c.restore()
      }else if(heavy){
        c.save();c.translate(p.x,p.y);c.rotate(angle);c.shadowColor=p.color;c.shadowBlur=14;c.strokeStyle=p.color;c.globalAlpha=.72;c.lineWidth=p.type==='cannon'?4.2:3.4;c.beginPath();c.moveTo(-28,0);c.lineTo(1,0);c.stroke();c.globalAlpha=1;c.fillStyle='#fff0bc';c.beginPath();c.ellipse(2,0,p.type==='cannon'?5.2:4.2,3.2,0,0,Math.PI*2);c.fill();c.fillStyle=p.color;c.globalAlpha=.86;c.beginPath();c.arc(-9,0,2.2,0,Math.PI*2);c.fill();c.restore()
      }else{c.save();c.shadowColor=p.color;c.shadowBlur=8;c.strokeStyle=p.color;c.globalAlpha=.65;c.lineWidth=2;c.beginPath();c.moveTo(p.x-Math.cos(angle)*12,p.y-Math.sin(angle)*12);c.lineTo(p.x,p.y);c.stroke();c.globalAlpha=1;c.fillStyle=p.color;c.beginPath();c.arc(p.x,p.y,2.8,0,Math.PI*2);c.fill();c.restore()}
    }
    for(const e of game.effects){
      const overlaysFog=shouldOverlayNuclearEffectThroughFog(e,team,e.nuclearTeam!==undefined&&game.isAlly(team,e.nuclearTeam))
      if(nuclearOverlay?!overlaysFog:overlaysFog)continue
      const nuclearBlast=e.type==='blast'&&e.size>=450,key=`${Math.round(e.x)}:${Math.round(e.y)}`
      if(nuclearBlast&&!this.nuclearBlastStarts.has(key)){this.nuclearBlastStarts.set(key,time-(e.maxTime-e.time));this.nuclearBlastRemaining.set(key,e.time);this.nuclearBlastAtlasMode.set(key,this.nuclearBlastAtlas.complete&&this.nuclearBlastAtlas.naturalWidth>=2&&this.nuclearBlastAtlas.naturalHeight>=2)}
      const extent=e.type==='blast'?e.size*3.25:e.type==='dust'?e.size*1.6:e.size*1.5+48
      if(!touchesView(e.x,e.y,extent))continue
      const nuclearAge=nuclearBlast?clamp((time-(this.nuclearBlastStarts.get(key)??time))/NUCLEAR_BLAST_DURATION_SECONDS,0,1):0
      const life=nuclearBlast?1-nuclearAge:clamp(e.time/e.maxTime,0,1),age=nuclearBlast?nuclearAge:1-life
      c.save()
      if(e.type==='muzzle'){
        const heading=e.heading??0,x=e.x+Math.cos(heading)*e.size*.58,y=e.y+Math.sin(heading)*e.size*.58,radius=e.size*(.58+life*.24),flare=c.createRadialGradient(x,y,0,x,y,Math.max(2,radius))
        flare.addColorStop(0,`rgba(255,250,218,${.96*life})`);flare.addColorStop(.28,`rgba(255,207,119,${.74*life})`);flare.addColorStop(1,'rgba(255,148,67,0)');c.translate(x,y);c.rotate(heading);c.globalCompositeOperation='screen';c.fillStyle=flare;c.beginPath();c.ellipse(0,0,radius,radius*.46,0,0,Math.PI*2);c.fill();c.globalAlpha=.74*life;c.strokeStyle=e.color;c.lineWidth=Math.max(1,e.size*.13);c.beginPath();c.moveTo(-e.size*.42,0);c.lineTo(e.size*.24,0);c.stroke()
      }else if(e.type==='swing'){
        const heading=e.heading??0,reach=e.size*.68;c.translate(e.x+Math.cos(heading)*e.size*.3,e.y+Math.sin(heading)*e.size*.3);c.rotate(heading);c.globalCompositeOperation='screen';c.globalAlpha=.88*life;c.lineCap='round';c.strokeStyle='#fff0ca';c.lineWidth=Math.max(2,e.size*.13);c.beginPath();c.arc(0,0,reach,-1.16,1.16);c.stroke();c.globalAlpha=.54*life;c.strokeStyle=e.color;c.lineWidth=Math.max(1.5,e.size*.075);c.beginPath();c.arc(0,0,reach*1.2,-1.02,1.02);c.stroke();c.globalAlpha=.72*life;c.fillStyle='#ffe3aa';c.beginPath();c.arc(Math.cos(1.16)*reach,Math.sin(1.16)*reach,Math.max(1.3,e.size*.065),0,Math.PI*2);c.fill()
      }else if(e.type==='damage'){
        T(c,e.label??'',e.x,e.y-age*28,e.size,e.color,900)
      }else if(e.type==='blast'){
        if(nuclearBlast)this.nuclearBlastFx(e.x,e.y,e.size,age,life,this.nuclearBlastAtlasMode.get(key)??false)
        else{
          const rise=age*e.size*.26,radius=e.size*(.3+age*.9),flash=c.createRadialGradient(e.x,e.y-rise,1,e.x,e.y-rise,Math.max(2,radius))
          flash.addColorStop(0,`rgba(255,247,207,${.94*life})`);flash.addColorStop(.16,`rgba(255,183,86,${.88*life})`);flash.addColorStop(.48,`rgba(199,76,42,${.62*life})`);flash.addColorStop(1,'rgba(93,54,44,0)')
          c.fillStyle=flash;c.beginPath();c.arc(e.x,e.y-rise,radius,0,Math.PI*2);c.fill()
          c.globalAlpha=.66*life;c.strokeStyle='#ffe1a0';c.lineWidth=Math.max(1.5,e.size*.055);c.beginPath();c.arc(e.x,e.y,e.size*(.24+age*1.22),0,Math.PI*2);c.stroke()
          c.globalAlpha=.2*age*life;c.fillStyle='#77766e'
          for(let puff=0;puff<3;puff++){const px=e.x+(puff-1)*e.size*.22,py=e.y-rise-e.size*(.18+puff*.08);c.beginPath();c.arc(px,py,e.size*(.12+age*.16),0,Math.PI*2);c.fill()}
          c.globalAlpha=.9*life;c.strokeStyle='#ffe4a1';c.lineWidth=Math.max(1.2,e.size*.045);c.lineCap='round'
          for(let spark=0;spark<7;spark++){
            const angle=spark*Math.PI*2/7+(e.x+e.y)*.001,inner=e.size*(.18+age*.2),outer=e.size*(.38+age*.72),sx=e.x+Math.cos(angle)*inner,sy=e.y-rise+Math.sin(angle)*inner,ex=e.x+Math.cos(angle)*outer,ey=e.y-rise+Math.sin(angle)*outer+age*e.size*.22
            c.beginPath();c.moveTo(sx,sy);c.lineTo(ex,ey);c.stroke()
          }
        }
        if(!nuclearBlast&&e.size>=90){
          const shock=clamp(age/.5,0,1)*(1-clamp((age-.5)/.24,0,1))
          c.globalAlpha=.62*shock*life;c.strokeStyle='#ffe3a8';c.lineWidth=Math.max(2,e.size*.035);c.beginPath();c.ellipse(e.x,e.y+e.size*.08,e.size*(.28+shock*.94),e.size*(.14+shock*.38),0,0,Math.PI*2);c.stroke()
          c.globalAlpha=.82*life;c.strokeStyle='#d8b27b';c.lineWidth=Math.max(2,e.size*.04);c.lineCap='round'
          for(let fragment=0;fragment<5;fragment++){
            const angle=fragment*Math.PI*2/5+(e.x-e.y)*.001,distance=e.size*(.2+age*(.48+(fragment%3)*.1)),rise=e.size*(age*.26-age*age*.12),px=e.x+Math.cos(angle)*distance,py=e.y+Math.sin(angle)*distance*.54-rise,length=e.size*(.09+(fragment%2)*.045)
            c.beginPath();c.moveTo(px-Math.cos(angle)*length,py-length*.3);c.lineTo(px+Math.cos(angle)*length,py+length*.3);c.stroke()
          }
        }
        if(!nuclearBlast&&e.size>=30){
          const debrisFade=1-clamp((age-.68)/.32,0,1)
          c.globalAlpha=.84*life*debrisFade
          for(let shard=0;shard<7;shard++){
            const angle=shard*Math.PI*2/7+(e.x-e.y)*.0009,travel=e.size*(.16+age*.82),flight=Math.sin(age*Math.PI)*e.size*(.2+(shard%3)*.055),px=e.x+Math.cos(angle)*travel,py=e.y+Math.sin(angle)*travel*.48-flight+age*age*e.size*.12,width=e.size*(.045+(shard%3)*.012),height=width*(.62+(shard%2)*.35)
            c.save();c.translate(px,py);c.rotate(angle+age*(shard%2?2.1:-1.7));c.fillStyle=shard%3===0?'#e0b878':shard%3===1?'#9a7750':'#5e5144';c.strokeStyle='#382f2b';c.lineWidth=Math.max(.8,e.size*.008);c.beginPath();c.moveTo(-width,-height*.35);c.lineTo(width*.72,-height);c.lineTo(width,height*.62);c.lineTo(-width*.48,height);c.closePath();c.fill();c.stroke();c.restore()
          }
        }
        if(nuclearBlast){
          const flash=1-clamp(nuclearAge/.15,0,1),shock=clamp((nuclearAge-.02)/.48,0,1)*(1-clamp((nuclearAge-.52)/.3,0,1)),fireball=clamp((nuclearAge-.08)/.18,0,1)*(1-clamp((nuclearAge-.56)/.34,0,1)),cloud=clamp((nuclearAge-.24)/.26,0,1)*(1-clamp((nuclearAge-.86)/.14,0,1)),groundWave=clamp((nuclearAge-.04)/.62,0,1)*(1-clamp((nuclearAge-.72)/.2,0,1))
          if(flash>0){const flare=c.createRadialGradient(e.x,e.y,0,e.x,e.y,e.size*.58);flare.addColorStop(0,`rgba(255,255,238,${flash*.98})`);flare.addColorStop(.22,`rgba(255,234,155,${flash*.84})`);flare.addColorStop(1,'rgba(255,160,71,0)');c.globalAlpha=life;c.fillStyle=flare;c.beginPath();c.arc(e.x,e.y,e.size*.58,0,Math.PI*2);c.fill()}
          if(shock>0){c.globalAlpha=shock*life*.78;c.strokeStyle='#fff8de';c.lineWidth=Math.max(4,e.size*.05*(1-shock*.45));c.beginPath();c.arc(e.x,e.y,e.size*(.24+shock*1.52),0,Math.PI*2);c.stroke();c.globalAlpha=shock*life*.46;c.strokeStyle='#ff9c55';c.lineWidth=Math.max(2,e.size*.026);c.beginPath();c.arc(e.x,e.y,e.size*(.39+shock*1.44),0,Math.PI*2);c.stroke()}
          if(groundWave>0){c.globalAlpha=groundWave*life*.72;c.strokeStyle='#fff0c7';c.lineWidth=Math.max(3,e.size*.035*(1-groundWave*.48));c.beginPath();c.ellipse(e.x,e.y+e.size*.08,e.size*(.2+groundWave*1.72),e.size*(.1+groundWave*.58),0,0,Math.PI*2);c.stroke();c.globalAlpha=groundWave*life*.34;c.strokeStyle='#ff9255';c.lineWidth=Math.max(2,e.size*.02);c.beginPath();c.ellipse(e.x,e.y+e.size*.08,e.size*(.32+groundWave*1.75),e.size*(.16+groundWave*.6),0,0,Math.PI*2);c.stroke()}
          if(fireball>0){const fireY=e.y-e.size*(.08+nuclearAge*.42),fireRadius=e.size*(.3+nuclearAge*.18),fire=c.createRadialGradient(e.x,fireY,fireRadius*.08,e.x,fireY,fireRadius);fire.addColorStop(0,`rgba(255,255,230,${fireball*.96})`);fire.addColorStop(.22,`rgba(255,226,130,${fireball*.9})`);fire.addColorStop(.52,`rgba(255,137,49,${fireball*.8})`);fire.addColorStop(.82,`rgba(188,48,34,${fireball*.58})`);fire.addColorStop(1,'rgba(73,37,39,0)');c.globalAlpha=life;c.fillStyle=fire;c.beginPath();c.ellipse(e.x,fireY,fireRadius,fireRadius*.78,0,0,Math.PI*2);c.fill();c.globalAlpha=fireball*life*.7;for(let tongue=0;tongue<7;tongue++){const angle=tongue*Math.PI*2/7,reach=e.size*(.28+nuclearAge*.16),tx=e.x+Math.cos(angle)*reach,ty=fireY+Math.sin(angle)*reach*.56,length=e.size*(.13+(tongue%3)*.035),flame=c.createLinearGradient(tx,ty+length,tx,ty-length);flame.addColorStop(0,'rgba(255,211,105,0)');flame.addColorStop(.45,'rgba(255,174,62,.82)');flame.addColorStop(1,'rgba(255,238,170,0)');c.fillStyle=flame;c.beginPath();c.ellipse(tx,ty,length*.38,length,angle,0,Math.PI*2);c.fill()}}
          if(cloud>0){const stemTop=e.y-e.size*(.56+nuclearAge*.55),stemWidth=e.size*(.12+cloud*.075),stemHeight=e.size*(.58+cloud*.12),capY=stemTop-e.size*.08,capRadius=e.size*(.25+cloud*.24),smoke=c.createRadialGradient(e.x,capY,capRadius*.08,e.x,capY,capRadius*1.55);smoke.addColorStop(0,`rgba(255,229,184,${cloud*.74})`);smoke.addColorStop(.25,`rgba(190,139,103,${cloud*.78})`);smoke.addColorStop(.68,`rgba(106,79,70,${cloud*.72})`);smoke.addColorStop(1,'rgba(54,52,54,0)');c.globalAlpha=life*cloud;c.fillStyle='rgba(58,51,50,.52)';c.beginPath();c.roundRect(e.x-stemWidth*.72,stemTop,stemWidth*1.44,stemHeight,stemWidth*.72);c.fill();c.fillStyle='rgba(220,169,119,.38)';c.beginPath();c.roundRect(e.x-stemWidth*.37,stemTop,stemWidth*.74,stemHeight*.84,stemWidth*.37);c.fill();c.fillStyle=smoke;c.beginPath();c.ellipse(e.x,capY,capRadius*1.38,capRadius*.78,0,0,Math.PI*2);c.fill();for(let puff=0;puff<9;puff++){const angle=puff*Math.PI*2/9,offset=Math.cos(angle)*capRadius*.72,py=capY+Math.sin(angle)*capRadius*.33,radius=capRadius*(.27+(puff%3)*.045);c.beginPath();c.arc(e.x+offset,py,radius,0,Math.PI*2);c.fill()}}
          if(this.nuclearBlastAtlas.complete&&this.nuclearBlastAtlas.naturalWidth){
            const phase=nuclearAge*4,frame=Math.min(3,Math.floor(phase)),nextFrame=Math.min(3,frame+1),blend=frame===3?0:phase-frame,cellWidth=this.nuclearBlastAtlas.naturalWidth/2,cellHeight=this.nuclearBlastAtlas.naturalHeight/2,spriteWidth=e.size*1.9,spriteHeight=spriteWidth*cellHeight/cellWidth,spriteFade=1-clamp((nuclearAge-.84)/.16,0,1),drawBlastFrame=(index:number,alpha:number)=>{c.globalAlpha=.86*spriteFade*alpha;c.drawImage(this.nuclearBlastAtlas,index%2*cellWidth,Math.floor(index/2)*cellHeight,cellWidth,cellHeight,e.x-spriteWidth/2,e.y-spriteHeight*.98,spriteWidth,spriteHeight)}
            c.save();drawBlastFrame(frame,1-blend);if(blend>0)drawBlastFrame(nextFrame,blend);c.restore()
          }
          if(nuclearAge>.55){const emberFade=clamp((nuclearAge-.55)/.45,0,1),lift=(nuclearAge-.55)*e.size*.72;c.globalAlpha=emberFade*life*.68;c.shadowColor='#ff9b48';c.shadowBlur=8;c.fillStyle='#ffd18a';for(let ember=0;ember<11;ember++){const angle=ember*2.399+e.x*.003,distance=e.size*(.12+(ember%5)*.13),px=e.x+Math.cos(angle)*distance,py=e.y-e.size*.24-Math.sin(ember*1.7+e.y*.001)*e.size*.2-lift*(.48+(ember%4)*.16),radius=1.5+(ember%3)*.65;c.beginPath();c.arc(px,py,radius,0,Math.PI*2);c.fill()}}
        }
      }else if(e.type==='dust'){
        c.globalAlpha=.5*life
        for(let puff=0;puff<9;puff++){
          const angle=puff*Math.PI*2/9+(e.x+e.y)*.0007,spread=e.size*(.12+age*.54),drift=e.size*age*.42
          const px=e.x+Math.cos(angle)*spread,py=e.y-Math.sin(angle)*spread-drift
          const radius=e.size*(.075+age*.11)*(puff%3===0?1.22:.88)
          c.fillStyle=puff%3===0?'#b2a18b':e.color;c.beginPath();c.arc(px,py,radius,0,Math.PI*2);c.fill()
        }
      }else if(e.type==='splash'){
        const spread=e.size*(.22+age*.72)
        c.globalAlpha=.68*life;c.strokeStyle='#d6fff6';c.lineWidth=Math.max(1.5,e.size*.035);c.beginPath();c.ellipse(e.x,e.y+e.size*.08,spread,spread*.42,0,0,Math.PI*2);c.stroke()
        c.globalAlpha=.74*life;c.strokeStyle=e.color;c.lineWidth=Math.max(2,e.size*.045);c.beginPath();c.ellipse(e.x,e.y+e.size*.08,spread*.68,spread*.27,0,0,Math.PI*2);c.stroke()
        c.fillStyle='#b9fff3'
        for(let drop=0;drop<9;drop++){
          const angle=drop*Math.PI*2/9+(e.x+e.y)*.001,reach=e.size*(.18+age*.48),lift=e.size*(.1+Math.sin(age*Math.PI)*.2)*(drop%3===0?1.2:.72),px=e.x+Math.cos(angle)*reach,py=e.y+Math.sin(angle)*reach*.48-lift,radius=e.size*(.025+life*.018)
          c.globalAlpha=.7*life;c.beginPath();c.ellipse(px,py,radius,radius*1.7,angle,0,Math.PI*2);c.fill()
        }
      }else if(e.type==='heal'){
        const radius=e.size*(.45+age*.7);c.globalAlpha=life*.8;c.strokeStyle='#a5ffd0';c.shadowColor='#78ffc0';c.shadowBlur=13;c.lineWidth=2.4;c.beginPath();c.ellipse(e.x,e.y-age*7,radius*.72,radius,0,0,Math.PI*2);c.stroke();c.fillStyle='#d8ffe3';for(let spark=0;spark<5;spark++){const angle=spark*Math.PI*2/5+time*1.7,distance=radius*(.55+Math.sin(time*3+spark)*.12);c.beginPath();c.arc(e.x+Math.cos(angle)*distance,e.y+Math.sin(angle)*distance,1.6+life,0,Math.PI*2);c.fill()}
      }else if(e.type==='build'){
        c.globalAlpha=life*.72;c.strokeStyle='#f6d28b';c.lineWidth=2.5;c.beginPath();c.arc(e.x,e.y,e.size*(.38+age*.72),0,Math.PI*2);c.stroke()
        c.globalAlpha=life*.85;c.fillStyle='#ffe3a2'
        for(let spark=0;spark<4;spark++){const angle=spark*Math.PI/2+time*2+e.x*.01,distance=e.size*(.45+age*.28);c.beginPath();c.arc(e.x+Math.cos(angle)*distance,e.y+Math.sin(angle)*distance,1.8+life,0,Math.PI*2);c.fill()}
      }else{
        c.globalAlpha=life;c.strokeStyle=e.color;c.lineWidth=e.type==='hit'?3:2;c.beginPath();c.arc(e.x,e.y,e.size*(.4+age*.9),0,Math.PI*2);c.stroke()
        if(e.type==='hit'){
          const coreRadius=e.size*(.34-age*.13),flash=c.createRadialGradient(e.x,e.y,0,e.x,e.y,coreRadius)
          flash.addColorStop(0,`rgba(255,249,219,${life*.82})`);flash.addColorStop(.38,`rgba(255,224,151,${life*.52})`);flash.addColorStop(1,'rgba(255,210,130,0)')
          c.globalAlpha=1;c.fillStyle=flash;c.beginPath();c.arc(e.x,e.y,coreRadius,0,Math.PI*2);c.fill()
          c.globalAlpha=life*.88;c.lineCap='round';c.lineWidth=1.8
          const phase=Math.sin(e.x*.031+e.y*.017)*.12
          for(let spark=0;spark<8;spark++){
            const angle=spark*Math.PI/4+phase,inner=e.size*(.24+age*.38),length=e.size*(.24+(spark%3)*.1)*(1-age*.28),outer=inner+length
            c.strokeStyle=spark%2===0?'#fff0cb':e.color;c.beginPath();c.moveTo(e.x+Math.cos(angle)*inner,e.y+Math.sin(angle)*inner);c.lineTo(e.x+Math.cos(angle)*outer,e.y+Math.sin(angle)*outer);c.stroke()
          }
        }
      }
      c.restore()
    }
  }
  private fog(game:RTSGame,team:Team,draw=true){if(this.fogGame===game&&this.fogTick===game.tick&&this.fogTeam===team){if(draw){this.ctx.drawImage(this.fogCanvas,0,0,WORLD.width,WORLD.height);this.ctx.drawImage(this.fogMemoryCanvas,0,0,WORLD.width,WORLD.height)}return}if(this.fogGame!==game||this.fogTeam!==team){this.fogSeenCtx.clearRect(0,0,WORLD.width,WORLD.height);this.rememberedResources.delete(team);this.rememberedBuildings.delete(team)}const visible=this.fogVisibleCtx,strictVisible=this.fogStrictVisibleCtx;visible.setTransform(.5,0,0,.5,0,0);visible.globalAlpha=1;visible.globalCompositeOperation='source-over';visible.clearRect(0,0,WORLD.width,WORLD.height);strictVisible.setTransform(.5,0,0,.5,0,0);strictVisible.globalAlpha=1;strictVisible.globalCompositeOperation='source-over';strictVisible.clearRect(0,0,WORLD.width,WORLD.height);strictVisible.fillStyle='#fff'
    const reveal=(x:number,y:number,r:number,strictRadius=r)=>{const g=visible.createRadialGradient(x,y,r*.55,x,y,r);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.72,'rgba(255,255,255,.96)');g.addColorStop(1,'rgba(255,255,255,0)');visible.fillStyle=g;visible.beginPath();visible.arc(x,y,r,0,Math.PI*2);visible.fill();strictVisible.beginPath();strictVisible.arc(x,y,strictRadius,0,Math.PI*2);strictVisible.fill()}
    for(const u of game.units)if(!u.mutated&&game.isAlly(u.team,team)&&u.embarkedOn===null){const radius=unitVisionRadius(u.type,game.factions[team],game.hasTech(team,'tidewing'));reveal(u.x,u.y,radius,radius)}
    for(const b of game.buildings)if(game.isAlly(b.team,team)&&b.progress>=1&&b.hp>0)reveal(b.x,b.y,buildingVisionRadius(b.type))
    this.fogSeenCtx.globalCompositeOperation='source-over';this.fogSeenCtx.drawImage(this.fogVisibleCanvas,0,0,WORLD.width,WORLD.height)
    const c=this.fogCtx;c.setTransform(.5,0,0,.5,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.clearRect(0,0,WORLD.width,WORLD.height);c.fillStyle='rgba(3,9,15,.78)';c.fillRect(0,0,WORLD.width,WORLD.height);c.globalCompositeOperation='destination-out';c.drawImage(this.fogVisibleCanvas,0,0,WORLD.width,WORLD.height);c.globalCompositeOperation='source-over'
    const memory=this.fogMemoryCtx;memory.setTransform(.5,0,0,.5,0,0);memory.globalAlpha=1;memory.globalCompositeOperation='source-over';memory.clearRect(0,0,WORLD.width,WORLD.height);memory.fillStyle='rgba(139,148,140,.42)';memory.fillRect(0,0,WORLD.width,WORLD.height);memory.globalCompositeOperation='destination-in';memory.drawImage(this.fogSeenCanvas,0,0,WORLD.width,WORLD.height);memory.globalCompositeOperation='destination-out';memory.drawImage(this.fogVisibleCanvas,0,0,WORLD.width,WORLD.height);memory.globalCompositeOperation='source-over'
    this.fogGame=game;this.fogTick=game.tick;this.fogTeam=team;if(draw){this.ctx.drawImage(this.fogCanvas,0,0,WORLD.width,WORLD.height);this.ctx.drawImage(this.fogMemoryCanvas,0,0,WORLD.width,WORLD.height)}
  }
  private nuclearObserverWindow(game:RTSGame,time:number,team:Team){
    const unique=new Map<string,{key:string;started:number}>()
    for(const effect of game.effects){
      if(effect.type!=='blast'||effect.size<450||effect.nuclearTeam===undefined||!game.isAlly(team,effect.nuclearTeam))continue
      const key=`${Math.round(effect.x)}:${Math.round(effect.y)}`,started=this.nuclearBlastStarts.get(key)
      if(started===undefined||time-started>=NUCLEAR_BLAST_DURATION_SECONDS)continue
      const previous=unique.get(key)
      if(!previous||started<previous.started)unique.set(key,{key,started})
    }
    const blasts=[...unique.values()].sort((a,b)=>a.started-b.started)
    if(!blasts.length){this.nuclearObserverBounds=null;return}
    const c=this.ctx,w=Math.min(320,Math.max(150,this.width-24)),x=this.width-w-12,columns=Math.ceil(Math.sqrt(blasts.length)),rows=Math.ceil(blasts.length/columns),pad=7,titleH=23,gap=5,tileW=(w-pad*2-(columns-1)*gap)/columns,maxH=Math.min(360,Math.max(130,this.height*.46)),tileH=Math.min(tileW*.78,(maxH-titleH-pad-(rows-1)*gap)/rows),h=titleH+pad+rows*tileH+(rows-1)*gap,y=Math.min(82,Math.max(12,this.height-h-12))
    this.nuclearObserverBounds={x,y,width:w,height:h}
    c.save();c.setTransform(this.dpr,0,0,this.dpr,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.shadowColor='#000b';c.shadowBlur=12;c.fillStyle='rgba(8,18,24,.94)';c.beginPath();c.roundRect(x,y,w,h,9);c.fill();c.shadowBlur=0;c.strokeStyle='rgba(255,209,130,.78)';c.lineWidth=1;c.stroke();c.fillStyle='#ffe0a0';c.font='800 11px system-ui, sans-serif';c.textAlign='left';c.textBaseline='middle';c.fillText(`核爆實況 · ${blasts.length} 處`,x+pad,y+13)
    blasts.forEach(({key,started},index)=>{const column=index%columns,row=Math.floor(index/columns),tx=x+pad+column*(tileW+gap),ty=y+titleH+row*(tileH+gap),age=clamp((time-started)/NUCLEAR_BLAST_DURATION_SECONDS,0,1),useAtlas=this.nuclearBlastAtlasMode.get(key)??false;c.save();c.beginPath();c.roundRect(tx,ty,tileW,tileH,4);c.clip();const glow=c.createRadialGradient(tx+tileW/2,ty+tileH*.68,1,tx+tileW/2,ty+tileH*.68,tileW*.72);glow.addColorStop(0,'#533327');glow.addColorStop(.5,'#25262a');glow.addColorStop(1,'#111b21');c.fillStyle=glow;c.fillRect(tx,ty,tileW,tileH);c.translate(tx+tileW/2,ty+tileH*.65);const scale=Math.min(tileW/(480*4.2),tileH/(480*3.2));c.scale(scale,scale);this.nuclearBlastFx(0,0,480,age,1-age,useAtlas);c.restore()})
    c.restore()
  }
  nuclearObserverContains(x:number,y:number){const bounds=this.nuclearObserverBounds;return Boolean(bounds&&x>=bounds.x&&x<=bounds.x+bounds.width&&y>=bounds.y&&y<=bounds.y+bounds.height)}
  // v1.764（A-12）：牆／門 WebP 尚未解碼時的 Canvas 備援，與落成渲染同一
  // 幾何。舊預覽備援是每段一條細方塊（牆 36×14、門 46×14），低載入速度
  // 下城門看不出門柱與門板、與牆無法區分；落成備援則是完整手繪牆／門。
  // 預覽（ghost）與落成（building）共用此函數，兩邊不可能再分叉。呼叫前
  // 須已 translate 至段中心並 rotate 至連接軸向；牆身色帶取 stripColor。
  private wallGateFallback(type:'wall'|'gate',r:number,stripColor:string){
    const c=this.ctx
    if(type==='wall'){
      const left=-r*1.5,right=r*1.5,top=-r*.56,bottom=r*.5,blocks=5,blockWidth=(right-left)/blocks
      c.fillStyle='#514f48';c.strokeStyle='#242c2d';c.lineWidth=2;c.fillRect(left,top,right-left,bottom-top);c.strokeRect(left,top,right-left,bottom-top)
      for(let index=0;index<blocks;index++){const bx=left+index*blockWidth;c.fillStyle=index%2?'#777267':'#898273';c.fillRect(bx+1,top+1,blockWidth-2,(bottom-top)*.48);c.strokeStyle='#4d4a43';c.beginPath();c.moveTo(bx,top+(bottom-top)*.48);c.lineTo(bx+blockWidth,top+(bottom-top)*.48);c.stroke();if(index%2===0){c.fillStyle='#918979';c.fillRect(bx+2,top-6,blockWidth-4,8)}}
      c.fillStyle=stripColor;c.globalAlpha=.92;c.fillRect(left+2,-r*.08,right-left-4,3)
    }else{
      c.fillStyle='#777267';c.strokeStyle='#303435';c.lineWidth=3
      for(const side of [-1,1]){const px=side*r*.95;c.fillRect(px-r*.32,-r*.9,r*.64,r*1.8);c.strokeRect(px-r*.32,-r*.9,r*.64,r*1.8);c.fillStyle='#a69c86';c.fillRect(px-r*.39,-r*.96,r*.78,r*.18);c.fillStyle='#777267'}
      c.fillStyle='#51392b';c.fillRect(-r*.62,-r*.58,r*1.24,r*1.08);c.strokeStyle='#bd9b63';c.lineWidth=2;c.strokeRect(-r*.62,-r*.58,r*1.24,r*1.08)
    }
  }
  private ghost(game:RTSGame,team:Team){if(!this.buildGhost||!this.hover)return;const c=this.ctx,r=BUILDING[this.buildGhost].radius;const x=this.hover.x,y=this.hover.y;const valid=game.era[team]>=BUILDING[this.buildGhost].era&&(this.buildGhost==='dock'?coastDistance(game.mapId,x,y)<=60:this.buildGhost==='mine'||this.buildGhost==='quarry'?isLandAt(game.mapId,x,y)&&coastDistance(game.mapId,x,y)>=45&&game.nodes.some(node=>node.type===(this.buildGhost==='mine'?'metal':'stone')&&node.sourceBuildingId===undefined&&node.ruinId===undefined&&Math.hypot(node.x-x,node.y-y)<=180):isLandAt(game.mapId,x,y)&&coastDistance(game.mapId,x,y)>=45);c.save();if((this.buildGhost==='wall'||this.buildGhost==='gate')&&this.buildLineAnchor){const start=this.buildLineAnchor,dx=x-start.x,dy=y-start.y,length=Math.hypot(dx,dy),angle=Math.atan2(dy,dx),{steps,segments}=wallLineSegments(this.buildGhost,length),image=this.buildGhost==='wall'?this.wallSegmentImage:this.gateSegmentImage,url=FORTIFICATION_BUILDING_ART_URLS[this.buildGhost];this.startLazyArt(image,url);c.globalAlpha=.18;c.strokeStyle=valid?'#a5e6c4':'#ff8f84';c.lineWidth=Math.max(5,r*.42);c.beginPath();c.moveTo(start.x,start.y);c.lineTo(x,y);c.stroke();for(let index=0;index<segments;index++){const ratio=steps===0?0:index/steps,px=start.x+dx*ratio,py=start.y+dy*ratio;c.save();c.translate(px,py);c.rotate(angle);c.fillStyle='#07111777';c.globalAlpha=.3;c.beginPath();c.ellipse(0,r*.56,r*2.05,r*.58,0,0,Math.PI*2);c.fill();if(image.complete&&image.naturalWidth){const width=this.buildGhost==='wall'?r*3:r*3.35,height=this.buildGhost==='wall'?r*1.5:r*2.25;c.globalAlpha=.62;c.drawImage(image,-width/2,-height*.76,width,height);if(!valid){c.globalCompositeOperation='source-atop';c.globalAlpha=.2;c.fillStyle='#e84040';c.fillRect(-width/2,-height*.76,width,height)}}else{c.globalAlpha=.58;this.wallGateFallback(this.buildGhost,r,FACTIONS[game.factions[team]].color);c.globalAlpha=.58;if(!valid){c.globalCompositeOperation='source-atop';c.globalAlpha=.2;c.fillStyle='#e84040';c.fillRect(-r*1.85,-r*1.25,r*3.7,r*2.5)}}c.restore()}T(c,`${segments} 段${BUILDING_NAMES[this.buildGhost]}`,x,y-r-8,12,valid?'#caffda':'#ffd0ca',800)}else{c.globalAlpha=.55;R(c,x-r,y-r,r*2,r*2,8,valid?'#a5e6c4':'#ff8f84');T(c,BUILDING_NAMES[this.buildGhost],x,y,12,'#12333d',800)}c.restore()}

  private selection(){if(!this.drag)return;const c=this.ctx,a=this.drag.a,b=this.drag.b;c.strokeStyle='#ffe2a0';c.lineWidth=2;c.setLineDash([9,5]);c.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);c.setLineDash([])}
  private hoverLabel(game:RTSGame,team:Team){
    if(!this.hover)return
    const p=this.hover,c=this.ctx
    let label:string|undefined,anchor:Point|undefined,nearest=Infinity
    for(const unit of game.units){
      if(unit.embarkedOn!==null||!game.isVisible(team,unit))continue
      const position=this.unitPositions.get(unit.id)??unit,distance=Math.hypot(position.x-p.x,position.y-p.y)
      if(distance>34||distance>=nearest)continue
      nearest=distance;anchor=position
      const state=unit.buildingId!==undefined?'施工中':unit.harvestId!==null?'採集中':unit.patrol?'巡邏中':unit.guardPoint?'守衛中':unit.attackMove?'攻擊移動中':unit.target||unit.targetId!==null?'移動／交戰中':'待命'
      label=`${UNIT_NAMES[unit.type]} · ${state}`
    }
    for(const building of game.buildings){
      if(!game.isVisible(team,building))continue
      const distance=Math.hypot(building.x-p.x,building.y-p.y)
      if(distance>BUILDING[building.type].radius+18||distance>=nearest)continue
      nearest=distance;anchor={x:building.x,y:building.y};label=BUILDING_NAMES[building.type]
    }
    for(const node of game.nodes){
      if(node.ruinId!==undefined||game.isInFallout(node)||!game.isVisible(team,node))continue
      const distance=Math.hypot(node.x-p.x,node.y-p.y)
      if(distance>38||distance>=nearest)continue
      nearest=distance;anchor={x:node.x,y:node.y}
      const regrowthRate=game.naturalNodeRegrowthRate(node)
      label=`${RESOURCE_NAMES[node.type]} · ${Math.floor(node.amount)}${regrowthRate?` · 枯竭後回補 ${regrowthRate}/秒`:''}`
    }
    const ruinGroups=new Map<number,{x:number;y:number;buildingType:BuildingType;materials:Partial<Record<keyof typeof RESOURCE_NAMES,number>>}>()
    for(const node of game.nodes){if(node.ruinId===undefined||game.isInFallout(node)||!game.isVisible(team,node))continue;const distance=Math.hypot(node.x-p.x,node.y-p.y);if(distance>65||distance>=nearest)continue;const group=ruinGroups.get(node.ruinId)??{x:node.x,y:node.y,buildingType:node.ruinBuildingType??'house',materials:{}};group.materials[node.type]=(group.materials[node.type]??0)+Math.floor(node.amount);ruinGroups.set(node.ruinId,group)}
    for(const ruin of ruinGroups.values()){nearest=Math.hypot(ruin.x-p.x,ruin.y-p.y);anchor={x:ruin.x,y:ruin.y};label=`${BUILDING_NAMES[ruin.buildingType]}廢墟 · 可取回 ${Object.entries(ruin.materials).map(([resource,amount])=>`${RESOURCE_NAMES[resource as keyof typeof RESOURCE_NAMES]} ${amount}`).join('、')}`}
    if(!label||!anchor)return
    c.save();c.font='800 12px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle'
    const width=c.measureText(label).width+20,x=anchor.x,y=anchor.y-42
    R(c,x-width/2,y-12,width,24,7,'#09151eee');R(c,x-width/2,y-12,3,24,2,'#f0c875')
    T(c,label,x+2,y,12,'#fff2d5',800);c.restore()
  }
  private mini(game:RTSGame,team:Team){
    const c=this.ctx,r=this.minimapRect();c.setTransform(this.dpr,0,0,this.dpr,0,0)
    R(c,r.x-5,r.y-5,r.w+10,r.h+10,11,'#0b1825da')
    R(c,r.x,r.y,r.w,r.h,5,MAPS[game.mapId].islands.length?'#2b667d':'#49674e')
    if(!MAPS[game.mapId].islands.length){
      c.beginPath();c.moveTo(r.x,r.y+coastlineAt(game.mapId,0)/WORLD.height*r.h)
      for(let x=0;x<=WORLD.width;x+=30)c.lineTo(r.x+x/WORLD.width*r.w,r.y+coastlineAt(game.mapId,x)/WORLD.height*r.h)
      c.lineTo(r.x+r.w,r.y+r.h);c.lineTo(r.x,r.y+r.h);c.closePath();c.fillStyle='#2b667d';c.fill()
    }
    for(const island of MAPS[game.mapId].islands){
      const x=r.x+island.x/WORLD.width*r.w,y=r.y+island.y/WORLD.height*r.h
      c.fillStyle='#9b8a62';c.beginPath();c.ellipse(x,y,island.rx/WORLD.width*r.w,island.ry/WORLD.height*r.h,0,0,Math.PI*2);c.fill()
      c.fillStyle='#476f50';c.beginPath();c.ellipse(x,y,(island.rx-20)/WORLD.width*r.w,(island.ry-20)/WORLD.height*r.h,0,0,Math.PI*2);c.fill()
    }
    const terrainThumbnail=this.terrainCache.get(game.mapId);if(terrainThumbnail)c.drawImage(terrainThumbnail,r.x,r.y,r.w,r.h)
    for(const b of game.buildings){
      if(b.team!==team&&!game.isVisible(team,b))continue
      const x=r.x+b.x/WORLD.width*r.w,y=r.y+b.y/WORLD.height*r.h
      this.teamBadge(x,y,b.team,5,false,game.isAlly(b.team,team)?'#d9fff5':'#ffd1c6')
    }
    for(const u of game.units){
      if(u.embarkedOn!==null||u.shelteredIn!==undefined||u.team!==team&&!game.isVisible(team,u))continue
      const x=r.x+u.x/WORLD.width*r.w,y=r.y+u.y/WORLD.height*r.h
      this.teamBadge(x,y,u.team,3.2,false,game.isAlly(u.team,team)?'#b4f6df':'#ffb8a5')
    }
    for(const bomber of game.units){
      if(bomber.type!=='b2'||!bomber.nuclearBombLoaded||bomber.nuclearCountdown===undefined||bomber.nuclearCountdown<=0||bomber.nuclearAim===undefined||bomber.nuclearTargetTeam===undefined||!game.isAlly(team,bomber.nuclearTargetTeam))continue
      const x=r.x+bomber.nuclearAim.x/WORLD.width*r.w,y=r.y+bomber.nuclearAim.y/WORLD.height*r.h,pulse=2+Math.sin(performance.now()*.012)*1.2
      c.save();c.globalAlpha=.72+Math.sin(performance.now()*.012)*.2;c.strokeStyle='#ff6252';c.fillStyle='#ffdb91';c.lineWidth=1.5;c.beginPath();c.arc(x,y,4+pulse,0,Math.PI*2);c.stroke();c.beginPath();c.moveTo(x,y-2.8);c.lineTo(x+2.8,y);c.lineTo(x,y+2.8);c.lineTo(x-2.8,y);c.closePath();c.fill();c.restore()
    }
    for(const bomber of game.units){
      if(bomber.type!=='bomber'||bomber.embarkedOn!==null||bomber.shelteredIn!==undefined||game.isAlly(team,bomber.team)||!game.isVisible(team,bomber))continue
      const threatensBase=game.buildings.some(building=>game.isAlly(team,building.team)&&Math.hypot(building.x-bomber.x,building.y-bomber.y)<520)||game.units.some(unit=>unit.type==='worker'&&unit.shelteredIn===undefined&&game.isAlly(team,unit.team)&&Math.hypot(unit.x-bomber.x,unit.y-bomber.y)<520)
      if(!threatensBase)continue
      const x=r.x+bomber.x/WORLD.width*r.w,y=r.y+bomber.y/WORLD.height*r.h,pulse=2+Math.sin(performance.now()*.01)*1.1
      c.save();c.globalAlpha=.8+Math.sin(performance.now()*.01)*.18;c.strokeStyle='#ffb75f';c.fillStyle='#ff765b';c.lineWidth=1.2;c.beginPath();c.arc(x,y,4+pulse,0,Math.PI*2);c.stroke();c.font='900 7px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('!',x,y);c.restore()
    }
    c.strokeStyle='#ffffffc5';c.lineWidth=1
    c.strokeRect(r.x+this.camera.x/WORLD.width*r.w,r.y+this.camera.y/WORLD.height*r.h,this.width/this.camera.zoom/WORLD.width*r.w,this.height/this.camera.zoom/WORLD.height*r.h)
    T(c,ERAS[game.era[team]],r.x+r.w/2,r.y-17,12,'#f5dda4')
  }
  private sampleSeaAirMotion(motion:UnitMotion,progress:number,mapId:MapId,domain:'sea'|'air'){
    // Separate hull heading from travel direction: a reversing ship keeps its
    // bow forward while its position moves backward along the hull axis.
    const deltaX=motion.targetX-motion.x,deltaY=motion.targetY-motion.y,chord=Math.hypot(deltaX,deltaY)
    const turn=angleDelta(motion.heading,motion.targetHeading),fallbackHeading=motion.heading+turn*progress
    if(chord<1e-5)return {position:{x:motion.x,y:motion.y},heading:fallbackHeading,travelHeading:fallbackHeading}
    const travelAngle=Math.atan2(deltaY,deltaX),backing=domain==='sea'&&Math.cos(travelAngle-(motion.heading+turn*.5))<0
    const directionOffset=backing?Math.PI:0,startTravelHeading=motion.heading+directionOffset,endTravelHeading=motion.targetHeading+directionOffset
    if(Math.abs(turn)<1e-4)return {position:{x:motion.x+deltaX*progress,y:motion.y+deltaY*progress},heading:domain==='sea'?fallbackHeading:travelAngle,travelHeading:travelAngle}
    const startTangent={x:Math.cos(startTravelHeading)*chord,y:Math.sin(startTravelHeading)*chord}
    const endTangent={x:Math.cos(endTravelHeading)*chord,y:Math.sin(endTravelHeading)*chord}
    const t2=progress*progress,t3=t2*progress,h00=2*t3-3*t2+1,h10=t3-2*t2+progress,h01=-2*t3+3*t2,h11=t3-t2
    let position={x:h00*motion.x+h10*startTangent.x+h01*motion.targetX+h11*endTangent.x,y:h00*motion.y+h10*startTangent.y+h01*motion.targetY+h11*endTangent.y}
    const dh00=6*t2-6*progress,dh10=3*t2-4*progress+1,dh01=-dh00,dh11=3*t2-2*progress
    const tangentX=dh00*motion.x+dh10*startTangent.x+dh01*motion.targetX+dh11*endTangent.x
    const tangentY=dh00*motion.y+dh10*startTangent.y+dh01*motion.targetY+dh11*endTangent.y
    let travelHeading=Math.hypot(tangentX,tangentY)>1e-5?Math.atan2(tangentY,tangentX):travelAngle,heading=travelHeading-directionOffset
    if(domain==='sea'&&(position.x<20||position.x>WORLD.width-20||position.y<20||position.y>WORLD.height-20||isLandAt(mapId,position.x,position.y))){position={x:motion.x+deltaX*progress,y:motion.y+deltaY*progress};travelHeading=travelAngle;heading=travelAngle-directionOffset}
    return {position,heading,travelHeading}
  }
  private interpolateUnits(game:RTSGame,time:number){
    this.unitPositions=new Map();
    for(const u of game.units){
      let motion=this.unitMotion.get(u.id)
      const simHeading=u.heading??0,domain=UNIT[u.type].domain,steeredDomain=domain==='sea'||domain==='air'?domain:null
      if(!motion){motion={x:u.x,y:u.y,targetX:u.x,targetY:u.y,stateX:u.x,stateY:u.y,heading:simHeading,targetHeading:simHeading,stateHeading:simHeading,start:time,duration:.05,lastUpdate:time};this.unitMotion.set(u.id,motion)}
      else if(motion.stateX!==u.x||motion.stateY!==u.y||motion.stateHeading!==simHeading){
        // Continue from the displayed curve sample; a chord reset here makes every simulation tick look like a sidestep.
        const progress=clamp((time-motion.start)/motion.duration,0,1),sample=steeredDomain?this.sampleSeaAirMotion(motion,progress,game.mapId,steeredDomain):null
        const currentX=sample?.position.x??motion.x+(motion.targetX-motion.x)*progress,currentY=sample?.position.y??motion.y+(motion.targetY-motion.y)*progress
        const currentHeading=sample?.heading??motion.heading+angleDelta(motion.heading,motion.targetHeading)*progress
        const jump=Math.hypot(u.x-motion.stateX,u.y-motion.stateY)>260
        motion.x=jump?u.x:currentX;motion.y=jump?u.y:currentY;motion.targetX=u.x;motion.targetY=u.y;motion.stateX=u.x;motion.stateY=u.y;motion.heading=jump?simHeading:currentHeading;motion.targetHeading=simHeading;motion.stateHeading=simHeading;motion.start=time;motion.duration=clamp(time-motion.lastUpdate,.05,.18);motion.lastUpdate=time
      }
      const progress=clamp((time-motion.start)/motion.duration,0,1),sample=steeredDomain?this.sampleSeaAirMotion(motion,progress,game.mapId,steeredDomain):null
      const position=sample?.position??{x:motion.x+(motion.targetX-motion.x)*progress,y:motion.y+(motion.targetY-motion.y)*progress}
      if(sample){this.unitVisualHeading.set(u.id,sample.heading);this.unitVisualTravelHeading.set(u.id,sample.travelHeading)}
      else{const heading=u.heading??this.unitVisualHeading.get(u.id)??(u.target?Math.atan2(u.target.y-u.y,u.target.x-u.x):0);this.unitVisualHeading.set(u.id,heading);this.unitVisualTravelHeading.set(u.id,heading)}
      this.unitPositions.set(u.id,position)
    }
    const alive=new Set(game.units.map(unit=>unit.id));for(const id of this.unitVisualHeading.keys())if(!alive.has(id)){this.unitVisualHeading.delete(id);this.unitVisualTravelHeading.delete(id)}
  }
  private falloutGroups(zones:ReadonlyArray<{x:number;y:number;radius:number}>,shock:boolean):number[][]{
    const cacheKey=shock?'shock':'fallout',signature=zones.map(zone=>`${zone.x}:${zone.y}:${zone.radius}`).join(';'),cached=this.falloutGroupsCache[cacheKey]
    if(cached?.signature===signature)return cached.groups
    const groups=connectedCircleGroups(zones)
    this.falloutGroupsCache[cacheKey]={signature,groups}
    return groups
  }
  private drawFalloutFields(zones:ReadonlyArray<{x:number;y:number;radius:number}>,shock=false,ctx=this.ctx){
    if(!zones.length)return
    const c=ctx,groups=this.falloutGroups(zones,shock)
    for(const group of groups){
      const bounds=group.reduce((box,index)=>{const zone=zones[index];return{left:Math.min(box.left,zone.x-zone.radius),right:Math.max(box.right,zone.x+zone.radius),top:Math.min(box.top,zone.y-zone.radius),bottom:Math.max(box.bottom,zone.y+zone.radius)}},{left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity})
      const centerX=(bounds.left+bounds.right)/2,centerY=(bounds.top+bounds.bottom)/2,glowRadius=Math.max(1,...group.map(index=>{const zone=zones[index];return Math.hypot(zone.x-centerX,zone.y-centerY)+zone.radius}))
      const footprint=()=>{c.beginPath();for(const index of group){const zone=zones[index];c.moveTo(zone.x+zone.radius,zone.y);c.arc(zone.x,zone.y,zone.radius,0,Math.PI*2)}}
      // Blur the connected footprint before tinting it. A crisp union of circle
      // paths still reads as a stack of circles wherever the outer arcs meet;
      // the soft mask lets neighboring impacts melt into one field.
      c.save();c.filter=`blur(${clamp(glowRadius*.11,28,76)}px)`;footprint();c.fillStyle=shock?'rgba(135,83,48,.18)':'rgba(43,39,34,.64)';c.fill();c.restore()
      c.save();footprint();c.clip()
      const wash=c.createRadialGradient(centerX,centerY,glowRadius*.22,centerX,centerY,glowRadius)
      wash.addColorStop(0,shock?'rgba(198,111,57,.02)':'rgba(20,25,24,.18)');wash.addColorStop(.72,shock?'rgba(198,111,57,.04)':'rgba(62,48,39,.075)');wash.addColorStop(1,shock?'rgba(255,190,124,.055)':'rgba(190,119,64,.045)')
      c.fillStyle=wash;c.fillRect(bounds.left,bounds.top,bounds.right-bounds.left,bounds.bottom-bounds.top);c.restore()
    }
  }
  private drawFogMaskedFalloutFields(game:RTSGame,shock:boolean,cameraShake:Point){
    const zones=shock?game.nuclearShockZones:game.falloutZones
    if(!zones.length)return
    if(this.falloutCanvas.width!==this.canvas.width||this.falloutCanvas.height!==this.canvas.height){this.falloutCanvas.width=this.canvas.width;this.falloutCanvas.height=this.canvas.height}
    const ctx=this.falloutCtx,zoom=this.camera.zoom
    ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.filter='none';ctx.clearRect(0,0,this.falloutCanvas.width,this.falloutCanvas.height)
    ctx.setTransform(this.dpr*zoom,0,0,this.dpr*zoom,-this.camera.x*this.dpr*zoom+cameraShake.x*this.dpr,-this.camera.y*this.dpr*zoom+cameraShake.y*this.dpr)
    this.drawFalloutFields(zones,shock,ctx)
    ctx.globalCompositeOperation='destination-in';ctx.drawImage(this.fogStrictVisibleCanvas,0,0,WORLD.width,WORLD.height);ctx.globalCompositeOperation='source-over'
    this.ctx.save();this.ctx.setTransform(1,0,0,1,0,0);this.ctx.globalAlpha=1;this.ctx.globalCompositeOperation='source-over';this.ctx.drawImage(this.falloutCanvas,0,0);this.ctx.restore()
  }
  render(game:RTSGame|null,time:number,team:Team=0){this.nuclearObserverBounds=null;const c=this.ctx;c.globalAlpha=1;c.globalCompositeOperation="source-over";c.filter="none";c.shadowBlur=0;c.shadowColor="transparent";c.setLineDash([]);if(game){if(this.motionGame!==game){this.unitMotion.clear();this.unitVisualHeading.clear();this.unitVisualTravelHeading.clear();this.lastGiantMechs.clear();this.giantMechDeaths.clear();this.lastB2Units.clear();this.b2Deaths.clear();this.lastUnits.clear();this.corpses.clear();this.lastBuildings.clear();this.buildingDeaths.clear();this.buildingHealth.clear();this.buildingHitAt.clear();this.nuclearBlastStarts.clear();this.nuclearBlastRemaining.clear();this.nuclearBlastAtlasMode.clear();this.nuclearShockPulses.clear();this.motionGame=game;this.terrainEraTransition=null;this.terrainTargetEra=null}this.unitsById.clear();this.buildingsById.clear();this.nodesById.clear();for(const u of game.units)this.unitsById.set(u.id,u);for(const b of game.buildings)this.buildingsById.set(b.id,b);for(const n of game.nodes)this.nodesById.set(n.id,n);this.interpolateUnits(game,time);const visibleDeaths=this.visibleUnitDeathIds(game,team);this.trackGiantMechDeaths(game,time,team,visibleDeaths);this.trackB2Deaths(game,time,team,visibleDeaths);this.trackCorpses(game,time,team,visibleDeaths);this.trackBuildingDeaths(game,time,team);if(time-this.healthSweepTime>5){const alive=new Set(game.units.map(u=>u.id));for(const id of this.unitHealth.keys())if(!alive.has(id)){this.unitHealth.delete(id);this.unitHitTime.delete(id);this.unitMotion.delete(id)}this.healthSweepTime=time}}c.setTransform(this.dpr,0,0,this.dpr,0,0);c.fillStyle='#0b1d26';c.fillRect(0,0,this.width,this.height);const nuclearShake=this.nuclearShockCamera(game,time);this.nuclearShakeOffset=nuclearShake;c.setTransform(this.dpr*this.camera.zoom,0,0,this.dpr*this.camera.zoom,-this.camera.x*this.dpr*this.camera.zoom+nuclearShake.x*this.dpr,-this.camera.y*this.dpr*this.camera.zoom+nuclearShake.y*this.dpr);this.terrain(time,game?.mapId??'strait',game?.era??[]);this.christmasDressing(time,game?.mapId??'strait');if(game){this.territories(game,team);this.fog(game,team,false);this.drawFogMaskedFalloutFields(game,true,nuclearShake);this.drawFogMaskedFalloutFields(game,false,nuclearShake);this.resources(game,team);let buildingMemory=this.rememberedBuildings.get(team);if(!buildingMemory){buildingMemory=new Map();this.rememberedBuildings.set(team,buildingMemory)}this.purgeNuclearBuildingMemory(game,buildingMemory);for(const b of game.buildings){if(game.isVisible(team,b)){buildingMemory.set(b.id,{building:structuredClone(b),era:game.era[b.team]});this.buildingLayers(b,game,team,time,game.era[b.team],true)}else{const remembered=buildingMemory.get(b.id);if(remembered)this.buildingLayers(remembered.building,game,team,time,remembered.era)}}for(const [id,remembered] of buildingMemory){if(game.buildings.some(b=>b.id===id))continue;if(game.isVisible(team,remembered.building))buildingMemory.delete(id);else this.buildingLayers(remembered.building,game,team,time,remembered.era)}for(const u of game.units){this.unit(u,game,time,team);this.meleeCue(u,game)}this.drawGiantMechDeaths(game,time,team);this.drawB2Deaths(game,time,team);this.drawCorpses(game,time,team);this.drawBuildingDeaths(time);this.fx(game,time);this.fog(game,team);this.fx(game,time,true,team);this.commandCues(time);this.hoverLabel(game,team);this.ghost(game,team);this.selection();this.mini(game,team);this.nuclearShockNotice(game,time);this.nuclearObserverWindow(game,time,team)}else{this.miniEmpty()}}
  private miniEmpty(){const c=this.ctx;c.setTransform(this.dpr,0,0,this.dpr,0,0);T(c,'南海爭霸',this.width/2,this.height/2,55,'#f0ddb6')}
}
