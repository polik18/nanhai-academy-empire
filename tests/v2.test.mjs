import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { MAP_SCALE } from '../src/v2/movement.ts'
import { RTSGame, ERAS, ERA_COST, ERA_TIME, UNIT, UNIT_NAMES, BUILDING, COUNTERS, FACTIONS, factionBonusDetails, factionSlogan, coastlineAt, coastDistance, coastalPoint, coastalPointForIsland, isLandAt, landRegionAt, loadReplay, TRANSPORT_CAPACITY, GIANT_MECH_WADING_DEPTH, diffCheckpoint, applyCheckpointDelta, checkpointTransfer, SNAPSHOT_FIELD_REGISTRY, WORLD, MAPS, NUCLEAR_BLAST_DURATION_SECONDS, NUCLEAR_COUNTDOWN_SECONDS, NUCLEAR_LETHAL_RADIUS, NUCLEAR_SHOCK_RADIUS, NUCLEAR_SHOCK_DURATION, NUCLEAR_SHOCK_EFFICIENCY, NUCLEAR_FALLOUT_RADIUS, STANDARD_PROJECTILE_SPEED, minimumBuildingSpacing, unitVisionRadius, buildingVisionRadius, segmentCrossesPoint } from '../src/v2/sim.ts'
import { minimapRectForViewport } from '../src/v2/layout.ts'
import { navalApproachMargin } from '../src/v2/movement.ts'
import { AI_NUCLEAR_B2_FLEET_TARGET } from '../src/v2/ai.ts'
import { nuclearBlastDestroyedMemory, nuclearBlastPresentationStart, nuclearShockOffset, nuclearShockStartedAt, shouldOverlayNuclearEffectThroughFog } from '../src/v2/nuclear-presentation.ts'
import { fallbackUnitFacingRotation, unitFacingRotation } from '../src/v2/unit-orientation.ts'
import { tutorialStepComplete } from '../src/v2/tutorial.ts'
import { cleanKeyColorMattePixels } from '../src/v2/art-matte.ts'
const finishResearch = (game, team=0) => { for(let i=0;i<300&&game.researchQueue[team];i++) game.update(.1) }
const finishEra = (game, team=0) => { for(let i=0;i<300&&game.eraQueue[team];i++) game.update(.1) }
const constructionWorkerTrace=(game,worker,building)=>{const route=game.movementRoutes.get(worker.id),movement=game.movementProgress.get(worker.id);return{id:worker.id,x:Math.round(worker.x),y:Math.round(worker.y),buildingId:worker.buildingId,distance:Math.round(Math.hypot(worker.x-building.x,worker.y-building.y)),route:route?{goal:route.goal,index:route.index,waypointCount:route.waypoints.length,next:route.waypoints[route.index]??null}:null,movement:movement?{bestDistance:Math.round(movement.bestDistance),lastProgressTick:movement.lastProgressTick}:null}}
const updateUntilNuclearWarnings = (game,bombers,maxTicks=20*30) => { for(let tick=0;tick<maxTicks&&bombers.some(bomber=>bomber.hp>0&&bomber.nuclearCountdown===undefined);tick++) game.update(.05) }
const faceB2Target = (bomber,target) => { bomber.heading=Math.atan2(target.y-bomber.y,target.x-bomber.x) }
const nuclearPassGeometry = unit => {
  if(!unit.nuclearAim||unit.nuclearPassHeading===undefined)return null
  const dx=Math.cos(unit.nuclearPassHeading),dy=Math.sin(unit.nuclearPassHeading),rx=unit.x-unit.nuclearAim.x,ry=unit.y-unit.nuclearAim.y,along=rx*dx+ry*dy,crossTrack=Math.abs(rx*dy-ry*dx),headingDelta=Math.atan2(Math.sin(unit.nuclearPassHeading-(unit.heading??0)),Math.cos(unit.nuclearPassHeading-(unit.heading??0))),targetProjection=unit.target?(unit.target.x-unit.nuclearAim.x)*dx+(unit.target.y-unit.nuclearAim.y)*dy:null
  return{along:Math.round(along),crossTrack:Math.round(crossTrack),headingDelta:Number(headingDelta.toFixed(3)),releaseRemaining:targetProjection===null?null:Math.round(targetProjection-along)}
}
const nuclearMissionDebug = (game,bombers) => JSON.stringify({tick:game.tick,time:Number(game.time.toFixed(2)),bombers:bombers.map(unit=>({id:unit.id,hp:Number(unit.hp.toFixed(1)),x:Math.round(unit.x),y:Math.round(unit.y),heading:Number((unit.heading??0).toFixed(3)),passHeading:unit.nuclearPassHeading===undefined?null:Number(unit.nuclearPassHeading.toFixed(3)),stage:unit.nuclearPassStage??null,passGeometry:nuclearPassGeometry(unit),aim:unit.nuclearAim?{x:Math.round(unit.nuclearAim.x),y:Math.round(unit.nuclearAim.y)}:null,target:unit.target?{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}:null,countdown:unit.nuclearCountdown??null,strikeOrder:unit.nuclearStrikeOrder===true,loaded:unit.nuclearBombLoaded===true,returning:unit.airReturning===true,flightRemaining:Number((unit.airFlightRemaining??0).toFixed(1)),route:game.movementRoutes.get(unit.id)?{goal:game.movementRoutes.get(unit.id).goal,index:game.movementRoutes.get(unit.id).index,waypoints:game.movementRoutes.get(unit.id).waypoints.length}:null,progress:game.movementProgress.get(unit.id)?{bestDistance:Math.round(game.movementProgress.get(unit.id).bestDistance),lastProgressTick:game.movementProgress.get(unit.id).lastProgressTick}:null})),interceptors:game.units.filter(unit=>unit.type==='interceptor'&&unit.hp>0).map(unit=>({id:unit.id,team:unit.team,hp:Math.round(unit.hp),x:Math.round(unit.x),y:Math.round(unit.y),heading:Number((unit.heading??0).toFixed(3)),target:unit.target?{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}:null,targetId:unit.targetId,nuclearDefenseTargetId:unit.nuclearDefenseTargetId??null,nuclearDefenseTargetUntil:unit.nuclearDefenseTargetUntil??null,airReturning:unit.airReturning===true,flightRemaining:Number((unit.airFlightRemaining??0).toFixed(1)),guardPoint:unit.guardPoint??null})),warnings:game.events.filter(event=>event.type==='nuclear-warning'||event.type==='nuclear-detected').map(event=>({type:event.type,team:event.team,x:event.x,y:event.y}))})
const selectWorker = game => { const worker=game.units.find(unit=>unit.team===0&&unit.type==='worker'); game.select(worker.x,worker.y); return worker }
const checkpointHash = value => {
  const stable = item => Array.isArray(item) ? `[${item.map(stable).join(',')}]` : item && typeof item === 'object' ? `{${Object.keys(item).filter(key => item[key] !== undefined).sort().map(key => `${JSON.stringify(key)}:${stable(item[key])}`).join(',')}}` : JSON.stringify(item) ?? 'null'
  let hash=0x811c9dc5
  for(const byte of new TextEncoder().encode(stable(value))){hash^=byte;hash=Math.imul(hash,0x01000193)}
  return (hash>>>0).toString(16).padStart(8,'0')
}

test('checkpoint payload 每個頂層與實體欄位都符合快照註冊表',()=>{
  const state=new RTSGame('jianguo','guoyu',false).snapshotState()
  state.buildings[0].queue.push({type:'b2',remaining:10,nuclearBombLoaded:true})
  state.units[0].carrierWingServicing=[{slot:1,remaining:4}]
  state.researchQueue=[{tech:'logistics',remaining:3,total:8},null]
  state.eraQueue=[{target:1,remaining:3,total:14},null]
  state.nuclearBombQueue=[{remaining:3,total:20},null]
  state.falloutZones=[{x:80,y:90,radius:120}]
  state.nuclearShockZones=[{x:81,y:91,radius:140,remaining:5,duration:12}]
  state.ceasefire={startTick:20,endTick:80,durationSeconds:3,proposer:0}
  state.movementRoutes=[{id:state.units[0].id,goal:{x:100,y:120},waypoints:[{x:80,y:100}],index:0,openWaterDetour:true}]
  state.movementProgress=[{id:state.units[0].id,goal:{x:100,y:120},bestDistance:70,lastProgressTick:10,bypassBearing:1.5}]
  state.movementRetryAt=[{id:state.units[0].id,goal:{x:100,y:120},tick:20}]
  state.movementCoastEscape=[{id:state.units[0].id,heading:1.5,tick:20}]
  const topLevel=new Set([...Object.keys(SNAPSHOT_FIELD_REGISTRY.required),...Object.keys(SNAPSHOT_FIELD_REGISTRY.optional)])
  for(const key of Object.keys(SNAPSHOT_FIELD_REGISTRY.required))assert.ok(Object.hasOwn(state,key),`required snapshot field ${key} must be serialized`)
  for(const key of Object.keys(state))assert.ok(topLevel.has(key),`snapshot field ${key} must be registered`)
  for(const kind of ['unit','building','node','wallet','effect','projectile','event']){
    const entries=kind==='unit'?state.units:kind==='building'?state.buildings:kind==='node'?state.nodes:kind==='wallet'?state.wallets:kind==='effect'?state.effects:kind==='projectile'?state.projectiles:state.events
    const registered=new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY[kind]))
    for(const entry of entries)for(const key of Object.keys(entry))assert.ok(registered.has(key),`${kind} field ${key} must be registered`)
  }
  const nestedRecords=[
    ['buildingQueueItem',state.buildings.flatMap(building=>building.queue)],
    ['carrierWingService',state.units.flatMap(unit=>unit.carrierWingServicing??[])],
    ['researchQueueItem',(state.researchQueue??[]).filter(Boolean)],
    ['eraQueueItem',(state.eraQueue??[]).filter(Boolean)],
    ['nuclearBombQueueItem',(state.nuclearBombQueue??[]).filter(Boolean)],
    ['falloutZone',state.falloutZones??[]],
    ['nuclearShockZone',state.nuclearShockZones??[]],
    ['ceasefire',state.ceasefire?[state.ceasefire]:[]],
    ['movementRoute',state.movementRoutes??[]],
    ['movementProgress',state.movementProgress??[]],
    ['movementRetry',state.movementRetryAt??[]],
    ['movementCoastEscape',state.movementCoastEscape??[]]
  ]
  for(const [kind,entries] of nestedRecords){
    const registered=new Set(Object.keys(SNAPSHOT_FIELD_REGISTRY[kind]))
    for(const entry of entries)for(const key of Object.keys(entry))assert.ok(registered.has(key),`${kind} field ${key} must be registered`)
  }
})

test('小螢幕小地圖縮小並避開 HUD，桌面尺寸維持既有配置', () => {
  const portrait=minimapRectForViewport(390,844)
  assert.ok(portrait.w<=112&&portrait.w/390<.3,'手機直向小地圖應縮至窄版，避免遮擋戰場')
  assert.ok(portrait.x>=0&&portrait.x+portrait.w<=390,'手機直向小地圖需完整留在畫面內')
  assert.ok(portrait.y>=0&&portrait.y+portrait.h<=590,'手機直向小地圖需留在底部操作 HUD 上方')
  const compact=minimapRectForViewport(320,568)
  assert.ok(compact.w<=93&&compact.x+compact.w<=320&&compact.y+compact.h<=309,'極窄手機小地圖需縮小並留在可視戰場內')
  const landscape=minimapRectForViewport(844,390)
  assert.ok(landscape.w<=128,'手機橫向小地圖應維持緊湊尺寸')
  assert.ok(landscape.y>=78&&landscape.y+landscape.h<=230,'手機橫向小地圖需避開頂部與底部 HUD')
  assert.deepEqual(minimapRectForViewport(1280,900),{x:22,y:495,w:224,h:146})
})

test('未序列化 AI 難度的多人 checkpoint 還原時保留標準值',()=>{
  const host=new RTSGame('jianguo','guoyu',false,2,[],[0,1],'strait','standard')
  const checkpoint=host.checkpointFor(1)
  const guest=new RTSGame('jianguo')
  assert.equal(checkpoint.state.aiDifficulty,undefined,'標準難度沿用舊版精簡 checkpoint 格式')
  assert.equal(guest.restoreCheckpoint(checkpoint),true,'應邀玩家須能還原房主送來的全新真人戰局')
  assert.equal(guest.aiDifficulty,'standard')
  assert.equal(guest.stateHash(),checkpoint.hash)
})

test('權威 checkpoint 差量可還原逐單位變動並拒絕錯誤基準', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  const first = game.checkpointFor(0)
  const unit = game.units.find(value => value.team === 0 && value.type === 'worker')
  game.command(unit.x + 140, unit.y, 0, [unit.id])
  game.update(.05); game.drainEvents()
  const second = game.checkpointFor(0)
  const delta = diffCheckpoint(first, second)
  assert.ok(delta)
  assert.equal(delta.version,21,'checkpoint deltas must use the current v21 protocol')
  assert.ok(delta.entities.units.upsert.some(change => change.id === unit.id && !change.full))
  assert.deepEqual(applyCheckpointDelta(first, delta), second)
  assert.equal(applyCheckpointDelta(second, delta), null, '差量必須套用於正確基準 checkpoint')
})

test('陸軍會繞開建築障礙並抵達障礙後方的移動目標', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  game.mapId = 'lowland'
  const unit = game.units.find(value => value.team === 0 && value.type === 'worker')
  const obstacle = game.buildings.find(value => value.team === 0 && value.type === 'barracks')
  obstacle.x = 1100; obstacle.y = 700; obstacle.progress = 1
  unit.x = 960; unit.y = 700; unit.target = { x: 1240, y: 700 }
  game.units = [unit]
  game.buildings = [obstacle]
  let minimumClearance = Infinity
  for (let i = 0; i < 500 && unit.target; i++) {
    game.update(.05)
    minimumClearance = Math.min(minimumClearance, Math.hypot(unit.x - obstacle.x, unit.y - obstacle.y))
  }
  assert.ok(minimumClearance >= BUILDING.barracks.radius + 12, `unit clipped through obstacle at clearance ${minimumClearance}`)
  assert.ok(Math.hypot(unit.x - 1240, unit.y - 700) < 10, 'unit should reach the destination beyond the building')
})

test('單位會繞過連續建築形成的障礙牆，不在牆前來回卡住', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  game.mapId = 'lowland'
  const unit = game.units.find(value => value.team === 0 && value.type === 'worker')
  const template = game.buildings.find(value => value.team === 0 && value.type === 'barracks')
  game.buildings = Array.from({ length: 5 }, (_, index) => ({ ...template, id: 100 + index, x: 1100, y: 550 + index * 70, progress: 1 }))
  unit.x = 960; unit.y = 700; unit.target = { x: 1500, y: 700 }
  game.units = [unit]
  let minimumClearance = Infinity
  for (let tick = 0; tick < 600 && unit.target; tick++) {
    game.update(.05)
    minimumClearance = Math.min(minimumClearance, ...game.buildings.map(value => Math.hypot(unit.x - value.x, unit.y - value.y)))
  }
  assert.ok(minimumClearance >= BUILDING.barracks.radius + 12, 'path around a group of buildings must preserve collision clearance')
  assert.ok(Math.hypot(unit.x - 1500, unit.y - 700) < 10, 'unit should navigate around the blocked route and reach its destination')
})

test('路點快取不影響中途存檔還原或障礙路徑重播', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  game.mapId = 'lowland'
  const worker = game.units.find(value => value.team === 0 && value.type === 'worker')
  game.units = [worker]
  game.buildings = []
  for (let index = 0; index < 5; index++) game.spawnBuilding(0, 'barracks', 1100, 550 + index * 70, true)
  worker.x = 960; worker.y = 700
  game.setPlayerName(0, '路徑驗收')
  assert.equal(game.command(1500, 700, 0, [worker.id]), true)
  for (let tick = 0; tick < 18; tick++) game.update(.05)
  const restored = new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(JSON.parse(JSON.stringify(game.checkpoint()))), true, '中途存檔須能還原在障礙路徑上')
  assert.equal(restored.stateHash(), game.stateHash())
  for (let tick = 0; tick < 240; tick++) {
    game.update(.05); restored.update(.05)
    assert.equal(restored.stateHash(), game.stateHash(), `還原後的路徑模擬需在 tick ${game.tick} 保持一致`)
  }
  const replay = loadReplay(JSON.parse(JSON.stringify(game.replayData())))
  assert.ok(replay)
  assert.equal(replay.seekReplay(replay.replayEndTick), true)
  assert.equal(replay.replayVerified, true, '障礙路徑命令需能完整重播驗證')
  assert.ok(Math.hypot(worker.x - 1500, worker.y - 700) < 10, '存檔還原後仍須抵達目的地')
})

test('右鍵地面目標保留點選位置，多單位以疏開隊形抵達', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  game.mapId = 'lowland'
  const workers = game.units.filter(value => value.team === 0 && value.type === 'worker').slice(0, 2)
  workers[0].x = workers[1].x = 800; workers[0].y = workers[1].y = 700
  game.units = workers; game.buildings = []
  game.command(1100, 700, 0, workers.map(unit => unit.id))
  assert.ok(workers.every(unit => unit.target?.y === 700), 'continental land orders should preserve the clicked point')
  for (let i = 0; i < 500; i++) game.update(.05)
  assert.ok(Math.hypot(workers[0].x - workers[1].x, workers[0].y - workers[1].y) >= 30, 'formation spacing should prevent destination overlap')
})

test('同兵種雙擊只選取鏡頭內可見的己方同型單位', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  const hq = game.buildings.find(building => building.team === 0 && building.type === 'hq')
  hq.x = 500; hq.y = 500
  game.units = [
    game.spawnUnit(0, 'archer', 500, 500),
    game.spawnUnit(0, 'archer', 560, 500),
    game.spawnUnit(0, 'archer', 820, 500),
    game.spawnUnit(0, 'infantry', 540, 540),
    game.spawnUnit(1, 'archer', 510, 510)
  ]
  const count = game.selectSameTypeVisible(500, 500, 0, { left: 400, top: 400, right: 800, bottom: 600 })
  assert.equal(count, 2)
  assert.deepEqual([...game.selected], game.units.slice(0, 2).map(unit => unit.id))
})

test('海空俯視圖朝向與船首／機首航向一致', () => {
  assert.equal(unitFacingRotation('sea', 1, 0), Math.PI / 2)
  assert.equal(unitFacingRotation('air', 0, 1), Math.PI)
  assert.equal(unitFacingRotation('land', 1, 0), 0)
  assert.equal(fallbackUnitFacingRotation('sea', 1, 0), -Math.PI / 2, 'fallback ship silhouette points down before it turns east')
  assert.equal(fallbackUnitFacingRotation('sea', 0, 1), 0, 'fallback ship silhouette already points south')
  assert.equal(fallbackUnitFacingRotation('air', 1, 0), Math.PI / 2, 'fallback aircraft silhouette points up before it turns east')
  assert.equal(fallbackUnitFacingRotation('air', 0, 1), Math.PI, 'fallback aircraft silhouette must turn around to fly south')
})

test('海空單位按保存的航向逐步轉彎，位移方向與船首／機首一致', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  game.mapId = 'lowland'
  const ship = game.spawnUnit(0, 'transport', 1100, 1850)
  game.units = [ship]
  ship.heading = 0
  ship.target = { x: 1500, y: 1900 }
  const before = { x: ship.x, y: ship.y }
  game.update(.05)
  const dx = ship.x - before.x, dy = ship.y - before.y
  assert.ok(Math.hypot(dx, dy) > 0, 'ship should move while turning')
  const angleDelta = Math.atan2(Math.sin(Math.atan2(dy, dx) - ship.heading), Math.cos(Math.atan2(dy, dx) - ship.heading))
  assert.ok(Math.abs(angleDelta) < 1e-9, 'actual displacement must follow the saved heading')
  const restored = new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(JSON.parse(JSON.stringify(game.checkpoint()))), true)
  assert.equal(restored.units[0].heading, ship.heading, 'checkpoint must preserve authoritative heading')
})

test('各海空兵種依轉彎半徑逐步改向，不會原地急轉後側滑',()=>{
  // 期望值必須等於 src/v2/sim.ts 的 UNIT_TURN_RADIUS（海軍半徑為 v1.774 設計值：
  // 運輸船 66、砲艇 48、快艇 41、戰艦 98、驅逐艦 108、裝甲艦 121、航母 156；
  // 空軍半徑未變）。舊表沿用縮小前的約 1.7 倍數值，與實作不符，在 HEAD 基線即失敗。
  const radii={transport:66,gunboat:48,fastboat:41,warship:98,destroyer:108,armoredship:121,carrier:156,aircraft:180,interceptor:180,bomber:210,b2:200}
  for(const [type,radius] of Object.entries(radii))for(const bearing of [-Math.PI/4,-Math.PI/2,Math.PI]){
    const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles','easy',true),unit=game.spawnUnit(0,type,1320,980)
    unit.heading=0
    const distance=700,target={x:unit.x+Math.cos(bearing)*distance,y:unit.y+Math.sin(bearing)*distance}
    assert.equal(game.command(target.x,target.y,0,[unit.id]),true,`${type}: command should accept a ${Math.round(Math.abs(bearing)*180/Math.PI)} degree turn`)
    let previousHeading=unit.heading
    for(let tick=0;tick<4;tick++){
      const before={x:unit.x,y:unit.y}
      const bearing=Math.atan2(target.y-before.y,target.x-before.x),remaining=Math.abs(Math.atan2(Math.sin(bearing-previousHeading),Math.cos(bearing-previousHeading)))
      game.update(.05)
      const moved=Math.hypot(unit.x-before.x,unit.y-before.y),turn=Math.abs(Math.atan2(Math.sin(unit.heading-previousHeading),Math.cos(unit.heading-previousHeading)))
      assert.ok(moved>0,`${type}: the unit should move through its turn`)
      assert.ok(turn>0,`${type}: the unit should turn toward the new bearing`)
      // 只在尚未對準目標時驗證轉彎半徑：對準後每 tick 的轉角只是剩餘角，不是最大
      // 轉舵率，用它算出的「半徑」會虛大（快艇 -45° 轉向第 4 tick 為 140，實為已
      // 對準只剩 0.07 弧度）。轉向未滿時 turn 即為最大轉舵率，半徑才有意義。
      if(remaining>turn+1e-9){
        const observedRadius=moved/(2*Math.sin(turn/2))
        assert.ok(Math.abs(observedRadius-radius)<radius*.02,`${type}: observed turn radius ${observedRadius.toFixed(1)} should match ${radius}`)
      }
      const direction=Math.atan2(unit.y-before.y,unit.x-before.x),alignment=Math.abs(Math.atan2(Math.sin(direction-unit.heading),Math.cos(direction-unit.heading)))
      assert.ok(alignment<1e-9,`${type}: each curved step should follow its nose`)
      previousHeading=unit.heading
    }
  }
})

test('飛機能沿直線飛越建築障礙，不因地面建築改道',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
  const plane=game.spawnUnit(0,'aircraft',1200,1700)
  plane.heading=0
  game.spawnBuilding(1,'barracks',1500,1700,true)
  game.spawnBuilding(1,'tower',1780,1700,true)
  game.units=[plane]
  assert.equal(game.command(2200,1700,0,[plane.id]),true)
  // Stop as soon as the plane clears the ground structures. After reaching
  // its command point it intentionally starts an air-hold orbit, so a later
  // end-of-window sample would measure loitering rather than the commanded
  // straight flight over the buildings.
  for(let tick=0;tick<150&&plane.x<=2000;tick++)game.update(.05)
  assert.ok(plane.x>2000,'飛機應直接飛越建築並抵達其後方')
  assert.ok(Math.abs(plane.y-1700)<1,'飛機飛越地面障礙時不應繞路改變航線')
})

test('轟炸機投彈命中後會造成範圍爆炸傷害',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
  const target=game.spawnBuilding(1,'barracks',1450,1000,true),nearby=game.spawnUnit(1,'infantry',1500,1025),bomber=game.spawnUnit(0,'bomber',1250,1000)
  bomber.targetId=target.id
  for(let tick=0;tick<30&&target.hp===target.maxHp;tick++)game.update(.05)
  assert.ok(target.hp<target.maxHp,'投彈應命中指定建築')
  assert.ok(nearby.hp<nearby.maxHp,'炸彈應傷害爆心附近的敵軍')
  assert.ok(game.effects.some(effect=>effect.type==='blast'&&effect.size>=86),'爆炸應建立明確的大型爆炸效果')
})

test('重武器命中建築只顯示局部火花，命中部隊仍保留爆炸特效',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
  const building=game.spawnBuilding(1,'barracks',1450,1000,true)
  game.damage(building,20,'cannon',0)
  assert.ok(game.effects.some(effect=>effect.type==='hit'&&effect.size<=40),'炮擊建築應使用局部命中特效')
  assert.equal(game.effects.some(effect=>effect.type==='blast'&&effect.size>=46),false,'單次炮擊建築不應洗亮整個戰場的大爆光')
  assert.equal(game.effects.some(effect=>effect.type==='dust'),false,'建築命中不應額外疊加大型塵土衝擊')

  game.effects=[]
  const unit=game.spawnUnit(1,'infantry',1550,1025)
  game.damage(unit,20,'cannon',0)
  assert.ok(game.effects.some(effect=>effect.type==='blast'&&effect.size>=46),'炮擊部隊仍應保留重武器爆炸特效')
})

test('Renderer 特效時鐘在 RAF 轉秒後全程維持秒制',async()=>{
  const renderer=await readFile(new URL('../src/v2/render.ts',import.meta.url),'utf8')
  const main=await readFile(new URL('../src/v2/main.ts',import.meta.url),'utf8')
  assert.match(main,/renderer\.render\(game,time\/1000,playerTeam\)/,'RAF 毫秒時間應在呼叫 Renderer 前轉成秒')
  assert.match(renderer,/this\.buildingHitAt\.set\(building\.id,time\)/,'建築受擊起始時間應記錄 Renderer 的秒時鐘')
  assert.match(renderer,/this\.buildingHitFx\(b,time\)/,'建築命中閃光應使用相同秒時鐘計算淡出')
  assert.match(renderer,/this\.fx\(game,time\)/,'戰鬥特效應收到 Renderer 的秒時鐘')
  assert.doesNotMatch(renderer,/this\.fx\(game,time\/1000/,'不得在 Renderer 內再次把秒時鐘縮小一千倍')
  assert.match(renderer,/const active=new Map<string,\{age:number;observedAt:number\}>\(\),now=time/,'每個核衝擊應各自記錄，模擬停住後也能用 Renderer 秒時鐘續播')
  assert.match(renderer,/nuclearShockOffset\(this\.nuclearShockAges\(game,time\)/,'鏡頭震感應合成所有仍有效的核衝擊脈衝')
  assert.match(renderer,/clamp\(\(time-\(this\.nuclearBlastStarts\.get\(key\)\?\?time\)\)\/NUCLEAR_BLAST_DURATION_SECONDS,0,1\)/,'核爆視覺進度應由 renderer 秒時鐘推進，避免勝負後模擬停止時凍結')
  assert.ok(renderer.indexOf('if(nuclearBlast&&!this.nuclearBlastStarts.has(key))')<renderer.indexOf('if(!touchesView(e.x,e.y,extent))continue'),'每個核爆都應在鏡頭可見範圍裁切前登記完成時鐘')
})

test('公開戰績訪客斷線重連後允許重送同回合席位確認',async()=>{
  const main=await readFile(new URL('../src/v2/main.ts',import.meta.url),'utf8')
  const network=await readFile(new URL('../src/v2/network.ts',import.meta.url),'utf8')
  assert.match(main,/publicMatchLastSentAt=new Map<string,number>\(\),publicMatchConfirmedRounds=new Set<string>\(\),publicMatchRejectedRounds=new Set<string>\(\)/,'公開戰績需要分開追蹤傳送節流、已確認與明確拒絕狀態')
  assert.match(main,/function publicMatchRoundKey\(id=roundId,code=network\.code\)\{return`\$\{code\}:\$\{id\}`\}/,'同一個 roundId 在不同房間必須使用不同的確認狀態鍵')
  assert.match(main,/if\(now-\(publicMatchLastSentAt\.get\(key\)\?\?-Infinity\)<2500\)return/,'未收到 Worker 回覆時，訪客與房主都要按房間／回合有限速重送')
  assert.match(main,/network\.onMatchStatus=result=>\{[^}]*publicMatchRoundKey\(Number\(result\.roundId\),result\.code\|\|network\.code\)[^}]*publicMatchLastSentAt\.delete\(key\)[^}]*publicMatchConfirmedRounds:publicMatchRejectedRounds/,'Worker 回覆必須按房間和 roundId 停止正確的重送並記錄終態')
  assert.match(main,/function loopBody\(time:number\)\{[\s\S]{0,180}submitHostPublicMatchAttestation\(\);submitGuestPublicMatchAttestation\(\)/,'畫面 loop 必須讓 host 和 guest 都能重送未確認的終局席位結果')
  assert.match(main,/function submitHostPublicMatchAttestation\(\)\{if\(!game\|\|!started\|\|network\.authoritative\|\|network\.role!=='host'\|\|!network\.publicMatch\|\|!matchRecordConsent/,'Worker 結束公開戰績資格後，新房主不可沿用 handoff checkpoint 的舊 consent 再提交')
  assert.match(main,/matchRecordConsent=handoff\.publicMatchEnded\?null:pending\.matchRecordConsent/,'公開邀請局房主接手時要丟棄離線原房主的公開戰績同意快照')
  const authorityFailureHandlers=[...network.matchAll(/const fail = \(error: Error, code\?: unknown\) => \{([\s\S]*?)\n      \}/g)].map(match=>match[1])
  assert.equal(authorityFailureHandlers.length,2,'both Authority transports must define their own failure handling')
  for(const handler of authorityFailureHandlers)assert.match(handler,/if \(kind === 'room-ended' \|\| kind === 'duplicate'\) \{[\s\S]*?this\.emitConnectionState\(kind, error\.message\)[\s\S]*?this\.close\(\)/,'Authority terminal errors must close established DataChannel and WebSocket sessions, not only reject initial joins')
})

test('Authority 分片／快照失敗的重同步請求會合併節流並在接受快照後取消待送請求',async()=>{
  const main=await readFile(new URL('../src/v2/main.ts',import.meta.url),'utf8')
  assert.match(main,/pendingCheckpointResync:\{code:string;roundId:number;reason:string;tick:number;hash:string\}\|null=null/,'重同步應按房間與回合保留最近一個待送失敗，不可在節流窗內直接丟棄')
  assert.match(main,/const wait=2000-\(performance\.now\(\)-lastCheckpointResyncAt\);if\(wait>0\)\{checkpointResyncTimer=window\.setTimeout\(flushCheckpointResync,wait\);return\}/,'重同步節流窗內的新失敗應排程在剩餘冷卻時間後送出')
  assert.match(main,/function noteHostSnapshot\(\)\{clearCheckpointResync\(\);/,'接受新 checkpoint 後必須取消尚未送出的舊 resync')
  const transportFailureHandler=main.match(/network\.onTransportPacketFailure=\(peerId,failures\)=>\{([\s\S]*?)\nnetwork\.onPeerJoinNotice=/)?.[1]
  assert.ok(transportFailureHandler,'P2P／Authority assembler failure handler must stay a distinct callback')
  assert.match(transportFailureHandler,/requestCheckpointResync\(`transport-fragment-\$\{reason\}`/,'assembler 失敗必須共用中央 resync 節流佇列')
  assert.equal((main.match(/full-checkpoint-invalid-tick/g)||[]).length,2,'malformed full checkpoints must request resync instead of disappearing behind the monotonic tick guard')
  assert.equal((main.match(/delta-invalid-tick/g)||[]).length,2,'malformed reconstructed deltas must request resync instead of silently leaving the seat stale')
})

test('剛生產的一般轟炸機應在待命盤旋中穩定下來，不再無限大幅繞圈',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
  game.era[0]=3
  const airfield=game.spawnBuilding(0,'airfield',600,600,true)
  game.wallets[0].metal=1000;game.wallets[0].fuel=1000
  airfield.queue.push({type:'bomber',remaining:5})
  let bomber=null
  for(let tick=0;tick<200&&!bomber;tick++){game.update(.05);bomber=game.units.find(unit=>unit.type==='bomber'&&unit.team===0)}
  assert.ok(bomber,'機場應生產出轟炸機')
  for(let tick=0;tick<240;tick++)game.update(.05)
  assert.ok(bomber.airHoldPoint,'無命令的轟炸機應進入待命盤旋')
  const radii=[]
  for(let tick=0;tick<200;tick++){game.update(.05);radii.push(Math.hypot(bomber.x-bomber.airHoldPoint.x,bomber.y-bomber.airHoldPoint.y))}
  assert.ok(Math.min(...radii)>150,'穩定後的待命盤旋不應再穿過待命中心附近大幅擺動')
  assert.ok(Math.max(...radii)<260,'穩定後的待命盤旋應收斂在設計半徑附近，不應越繞越遠')
})

test('剛生產的轟炸機待命後仍可接受移動命令並抵達目的地',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
  game.era[0]=3
  const airfield=game.spawnBuilding(0,'airfield',600,600,true)
  game.wallets[0].metal=1000;game.wallets[0].fuel=1000
  airfield.queue.push({type:'bomber',remaining:5})
  let bomber=null
  for(let tick=0;tick<200&&!bomber;tick++){game.update(.05);bomber=game.units.find(unit=>unit.type==='bomber'&&unit.team===0)}
  assert.ok(bomber,'機場應生產出轟炸機')
  for(let tick=0;tick<240;tick++)game.update(.05)
  assert.equal(game.command(1500,400,0,[bomber.id]),true,'待命中的轟炸機應接受移動命令')
  assert.equal(bomber.airHoldPoint,undefined,'新的移動命令應清除舊的待命盤旋點')
  let reached=false
  for(let tick=0;tick<300;tick++){game.update(.05);if(Math.hypot(bomber.x-1500,bomber.y-400)<50){reached=true;break}}
  assert.ok(reached,'轟炸機應依命令飛抵目的地，而不是一直繞圈')
})

test('轟炸機返航整補途中接受新命令並短暫恢復出擊',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
  const bomber=game.spawnUnit(0,'bomber',900,800)
  bomber.airReturning=true;bomber.airServiceRemaining=4;bomber.airFlightRemaining=-3
  assert.equal(game.command(1450,620,0,[bomber.id]),true)
  assert.equal(bomber.airReturning,false,'玩家新命令應取消轟炸機返航狀態')
  assert.equal(bomber.airServiceRemaining,undefined,'玩家新命令應停止機場整補')
  assert.deepEqual(bomber.target,{x:1450,y:620},'轟炸機應執行新航點')
  assert.ok(bomber.airFlightRemaining>0,'新命令應給足短暫出擊續航，之後仍會再次返航')
})

test('偵察機、轟炸機、截擊機與 B-2 交戰時持續飛行',()=>{
  for(const type of ['aircraft','bomber','interceptor','b2']){
    const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
    const target=game.spawnBuilding(1,'barracks',1450,1000,true),plane=game.spawnUnit(0,type,1300,1000)
    plane.heading=0
    if(type==='b2'){plane.nuclearBombLoaded=true;assert.equal(game.command(target.x,target.y,0,[plane.id],'nuclear-strike'),true,'B-2 should receive an explicit nuclear strike point')}
    else plane.targetId=target.id
    let previous={x:plane.x,y:plane.y},minimumStep=Infinity,totalDistance=0
    for(let tick=0;tick<90;tick++){
      game.update(.05)
      const stepDistance=Math.hypot(plane.x-previous.x,plane.y-previous.y)
      minimumStep=Math.min(minimumStep,stepDistance);totalDistance+=stepDistance
      previous={x:plane.x,y:plane.y}
    }
    assert.ok(totalDistance>70,`${type}: 飛機應在攻擊時持續飛行，累積飛行距離不得過短`)
    assert.ok(minimumStep>0,`${type}: 攻擊期間每個有效 tick 都應保持位移`)
    if(type==='b2')assert.ok(plane.nuclearStrikeOrder===true||plane.nuclearPassStage!==undefined||plane.nuclearCountdown!==undefined,`${type}: 持續飛行期間應仍在執行指定核打擊任務；進場航線尚未完成時不要求提前進入倒數；末態=${JSON.stringify({x:plane.x,y:plane.y,heading:plane.heading,target:plane.target,nuclearAim:plane.nuclearAim,nuclearPassStage:plane.nuclearPassStage,nuclearStrikeOrder:plane.nuclearStrikeOrder,nuclearCountdown:plane.nuclearCountdown,airReturning:plane.airReturning,airFlightRemaining:plane.airFlightRemaining,totalDistance})}`)
    else assert.ok(target.hp<target.maxHp,`${type}: 飛機保持飛行時仍應按射程攻擊目標`)
  }
})

test('偵察機攻擊單位時 10 秒內至少 100 tick 留在射程並持續飛行',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
  game.spawnBuilding(0,'airfield',600,600,true)
  const target=game.spawnUnit(1,'infantry',1000,1000),plane=game.spawnUnit(0,'aircraft',1000,900)
  target.hp=target.maxHp=10000
  assert.equal(game.command(target.x,target.y,0,[plane.id]),true)
  let inRangeTicks=0,stoppedTicks=0,minimumStep=Infinity,previous={x:plane.x,y:plane.y},shots=0
  for(let tick=0;tick<200;tick++){
    game.update(.05)
    if(Math.hypot(plane.x-target.x,plane.y-target.y)<=UNIT.aircraft.range)inRangeTicks++
    const step=Math.hypot(plane.x-previous.x,plane.y-previous.y)
    minimumStep=Math.min(minimumStep,step)
    if(step<.001)stoppedTicks++
    previous={x:plane.x,y:plane.y}
    shots+=game.drainEvents().filter(event=>event.type==='shot'&&event.team===0&&event.unitType==='aircraft').length
  }
  assert.ok(inRangeTicks>=100,`偵察機須在原失敗案例的 200 tick 觀察窗至少 100 tick 留於武器射程內，實際 ${inRangeTicks}/200`)
  assert.equal(stoppedTicks,0,`射程內交戰時偵察機不得停在空中，觀察到 ${stoppedTicks} 個停頓 tick`)
  assert.ok(minimumStep>0,`射程內交戰時偵察機仍須每 tick 移動，最小步長=${minimumStep}`)
  assert.ok(shots>=3,`偵察機在射程內須持續按冷卻開火，200 tick 只發射 ${shots} 次`)
})

test('友軍可通過己方城門，巨神兵可越過城牆',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
  const gate=game.spawnBuilding(0,'gate',1500,700,true),guard=game.spawnUnit(0,'infantry',1420,700)
  assert.equal(game.command(1580,700,0,[guard.id]),true)
  for(let tick=0;tick<45;tick++)game.update(.05)
  assert.ok(guard.x>gate.x+30,'友軍步兵應能沿直線通過己方城門')
  const wall=game.spawnBuilding(0,'wall',1700,700,true),mech=game.spawnUnit(0,'giant-mech',1620,700)
  assert.equal(game.command(1780,700,0,[mech.id]),true)
  for(let tick=0;tick<60;tick++)game.update(.05)
  assert.ok(mech.x>wall.x+30,'巨神兵應能越過城牆')
})

test('困難 AI 看見多名敵方騎兵後會補充反制步兵',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'lowland','hard',true)
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq,'AI home building must exist')
  for(let index=0;index<3;index++)game.spawnUnit(0,'cavalry',hq.x-155-index*34,hq.y+40)
  game.aiTurn(1)
  assert.ok(game.buildings.some(building=>building.team===1&&building.type==='barracks'&&building.queue.some(item=>item.type==='infantry')),'AI 應依可見騎兵威脅補充反制兵種')
})

test('新能源時代 AI 會替空軍預留人口，避免先被運輸船與陸軍佔滿',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','easy',false)
  game.era[1]=3
  game.wallets[1]={food:10000,wood:10000,stone:10000,metal:10000,fuel:10000}
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq,'AI home building must exist')
  game.spawnBuilding(1,'house',hq.x-250,hq.y+180,true)
  game.spawnBuilding(1,'house',hq.x-300,hq.y+220,true)
  game.spawnBuilding(1,'airfield',hq.x+315,hq.y-255,true)
  game.spawnUnit(1,'transport',hq.x+80,hq.y+80)
  while(game.population(1)<game.populationCap(1)-15)game.spawnUnit(1,'infantry',hq.x+100,hq.y+100)
  game.aiTurn(1)
  const queued=game.buildings.filter(building=>building.team===1).flatMap(building=>building.queue).map(item=>item.type)
  for(const type of ['aircraft','interceptor','bomber'])assert.ok(queued.includes(type),`AI 應保留人口訓練${UNIT_NAMES[type]}，避免其他生產先佔滿人口 (${queued.join(', ')})`)
})

test('海峽與低地的新船先朝外海離岸，避免生成後船首頂住岸線',()=>{
  for(const mapId of ['strait','lowland']){
    const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,mapId,'easy',true)
    const coast=coastlineAt(mapId,2000),ship=game.spawnUnit(1,'gunboat',2000,coast+70)
    ship.target={x:ship.x,y:ship.y+200}
    const before={x:ship.x,y:ship.y}
    game.update(.1)
    assert.ok(ship.y>before.y+.05,`${mapId}: fresh naval unit should move farther out to sea before steering toward its mission`)
    assert.equal(isLandAt(mapId,ship.x,ship.y),false,`${mapId}: departure step must remain in navigable water`)
  }
})

test('船隻靠岸命令會投影到足夠水深，不會停在不可航淺岸',()=>{
  for(const mapId of ['strait','lowland']){
    const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,mapId,'easy',true)
    const x=1650,shore=coastlineAt(mapId,x),ship=game.spawnUnit(0,'gunboat',x,shore+190)
    game.units=[ship]
    assert.equal(game.command(x,shore+5,0,[ship.id]),true)
    assert.ok(ship.target&&ship.target.y>=coastlineAt(mapId,ship.target.x)+45,`${mapId}: shallow water click should become a safely navigable sea goal`)
    const projectedGoal={...ship.target}
    for(let tick=0;tick<260&&ship.target;tick++)game.update(.05)
    assert.ok(Math.hypot(ship.x-projectedGoal.x,ship.y-projectedGoal.y)<90,`${mapId}: ship should reach its projected near-shore goal instead of stopping at the coast (target=${JSON.stringify(ship.target)})`)
  }
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles','easy',true),island=MAPS.isles.islands[0]
  const shore=coastalPoint('isles',island,'sea',5),start=coastalPoint('isles',island,'sea',190),ship=game.spawnUnit(0,'gunboat',start.x,start.y)
  assert.equal(game.command(shore.x,shore.y,0,[ship.id]),true)
  assert.ok(ship.target,'ship should keep its shore approach goal')
  assert.equal(isLandAt('isles',ship.target.x,ship.target.y),false)
  assert.ok(coastDistance('isles',ship.target.x,ship.target.y)>=45,'island shore clicks should be projected beyond the ship safety margin')
})

test('所有海空兵種的逐 tick 位移都沿保存航向前進',()=>{
  for(const type of ['transport','gunboat','fastboat','warship','destroyer','armoredship','aircraft','interceptor','bomber']){
    const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true),unit=game.spawnUnit(0,type,1950,1850)
    assert.equal(game.command(2700,1850,0,[unit.id]),true,`${type} should accept a clear eastward move order`)
    const before={x:unit.x,y:unit.y};game.update(.05)
    const dx=unit.x-before.x,dy=unit.y-before.y
    assert.ok(Math.hypot(dx,dy)>0,`${type} should advance while turning`)
    const error=Math.abs(Math.atan2(Math.sin(Math.atan2(dy,dx)-unit.heading),Math.cos(Math.atan2(dy,dx)-unit.heading)))
    assert.ok(error<1e-9,`${type} displacement must stay aligned with its saved heading`)
  }
})

test('海軍接到海面轉向命令時保留目標點並沿船首航行',()=>{
  const types=['transport','gunboat','fastboat','warship','destroyer','armoredship']
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles','easy',true)
  const units=types.map((type,index)=>{
    const unit=game.spawnUnit(0,type,1320+index*48,980)
    unit.heading=0
    const destination={x:unit.x,y:500}
    assert.equal(isLandAt('isles',destination.x,destination.y),false,`${type} target should be open water`)
    assert.equal(game.command(destination.x,destination.y,0,[unit.id]),true,`${type} should accept an open-water order`)
    assert.deepEqual(unit.target,destination,`${type} should not have its sea waypoint snapped to a coastline`)
    return {unit,startY:unit.y}
  })
  for(let tick=0;tick<70;tick++){
    const before=units.map(({unit})=>({x:unit.x,y:unit.y}))
    game.update(.05)
    for(let index=0;index<units.length;index++){
      const {unit}=units[index],dx=unit.x-before[index].x,dy=unit.y-before[index].y
      if(Math.hypot(dx,dy)>.0001){
        const error=Math.abs(Math.atan2(Math.sin(Math.atan2(dy,dx)-unit.heading),Math.cos(Math.atan2(dy,dx)-unit.heading)))
        assert.ok(error<1e-9,`${unit.type} displacement should follow its changing heading on every tick`)
      }
    }
  }
  for(const {unit,startY} of units)assert.ok(unit.y<startY-50,`${unit.type} should turn north and advance through open water`)
})

test('海空單位繞障或改向時每 tick 的轉舵角受限，不會瞬間側向平移',()=>{
  const cases=[
    // 運輸船轉向率 = 速度 70×MAP_SCALE 1.4 / 轉彎半徑 66（v1.774，見 UNIT_TURN_RADIUS）。
    // 舊值 98/112 沿用縮小前的半徑，在 HEAD 基線即失敗。
    {type:'transport',domain:'sea',turnRate:98/66,obstacle:true},
    {type:'interceptor',domain:'air',turnRate:294/75,obstacle:false,target:{x:1200,y:1450}}
  ]
  for(const item of cases){
    const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
    const unit=game.spawnUnit(0,item.type,1200,1850)
    unit.heading=0
    if(item.obstacle)game.spawnBuilding(0,'barracks',1390,1850,true)
    const target=item.target??{x:1800,y:1850}
    assert.equal(game.command(target.x,target.y,0,[unit.id]),true)
    let previousHeading=unit.heading
    for(let tick=0;tick<50;tick++){
      const before={x:unit.x,y:unit.y}
      game.update(.05)
      const moved=Math.hypot(unit.x-before.x,unit.y-before.y)
      if(moved>.0001){
        const direction=Math.atan2(unit.y-before.y,unit.x-before.x)
        const alignment=Math.abs(Math.atan2(Math.sin(direction-unit.heading),Math.cos(direction-unit.heading)))
        assert.ok(alignment<1e-9,`${item.type}: displacement must follow the nose each tick`)
      }
      const turn=Math.abs(Math.atan2(Math.sin(unit.heading-previousHeading),Math.cos(unit.heading-previousHeading)))
      assert.ok(turn<=item.turnRate*.05+1e-9,`${item.type}: turn ${turn} exceeds the per-tick limit`)
      previousHeading=unit.heading
    }
    if(item.domain==='sea'){
      let bestDistance=Math.hypot(unit.x-target.x,unit.y-target.y),stallTicks=0,longestStallTicks=0
      for(let tick=0;tick<1200&&Math.hypot(unit.x-target.x,unit.y-target.y)>80;tick++){
        game.update(.05)
        const distance=Math.hypot(unit.x-target.x,unit.y-target.y)
        if(distance<bestDistance-.1){bestDistance=distance;stallTicks=0}else{stallTicks++;longestStallTicks=Math.max(longestStallTicks,stallTicks)}
      }
      const remainingDistance=Math.hypot(unit.x-target.x,unit.y-target.y)
      const route=game.movementRoutes.get(unit.id),waypoint=route?.waypoints[route.index],retry=game.movementRetryAt.get(unit.id)
      const routeState=route?`${route.index}/${route.waypoints.length}, wp=${waypoint?.x.toFixed(1)},${waypoint?.y.toFixed(1)}`:'none'
      assert.ok(remainingDistance<80,`a ship should finish the obstacle route instead of circling a missed A* waypoint; remaining=${remainingDistance.toFixed(1)}, best=${bestDistance.toFixed(1)}, stall=${longestStallTicks}, position=${unit.x.toFixed(1)},${unit.y.toFixed(1)}, heading=${unit.heading?.toFixed(3)}, route=${routeState}, retry=${retry?.tick??'none'}`)
    }
  }
})

test('動態建築擋住陸上舊 A* 航點時會丟棄並重算路線',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
  const worker=game.units.find(unit=>unit.team===0&&unit.type==='worker')
  assert.ok(worker)
  worker.x=1000;worker.y=1200;worker.target={x:1600,y:1200};worker.targetId=null
  const blocker=game.spawnBuilding(0,'tower',1300,1200,true)
  const staleRoute={goal:{x:worker.target.x,y:worker.target.y},waypoints:[{x:worker.target.x,y:worker.target.y}],index:0}
  game.movementRoutes.set(worker.id,staleRoute)

  game.update(.05)

  const rebuilt=game.movementRoutes.get(worker.id)
  assert.notEqual(rebuilt,staleRoute,'the cached direct route crosses a newly present structure and must be discarded')
  assert.ok(rebuilt&&rebuilt.waypoints.length>1,'A* should create intermediate waypoints around the new building')
  assert.ok(Math.hypot(rebuilt.waypoints[0].x-worker.target.x,rebuilt.waypoints[0].y-worker.target.y)>18,'the first waypoint should not remain the blocked final destination')
  assert.ok(Math.hypot(rebuilt.waypoints[0].x-blocker.x,rebuilt.waypoints[0].y-blocker.y)>BUILDING.tower.radius,'the detour waypoint should clear the blocking tower')
})

test('礦坑須蓋在礦脈旁並緩慢再生金屬', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  const vein = game.nodes.find(node => node.type === 'metal')
  const worker = selectWorker(game)
  game.spawnBuilding(0, 'outpost', vein.x - 120, vein.y, true)
  game.wallets[0].wood = 500; game.wallets[0].stone = 300; game.wallets[0].metal = 300
  assert.match(game.buildFailureReason('mine', vein.x + 190, vein.y, 0, [worker.id]), /金屬礦脈附近/)
  assert.equal(game.build('mine', vein.x - 20, vein.y + 90, 0, [worker.id]), true)
  const mine = game.buildings.find(building => building.type === 'mine')
  mine.progress = 1
  const mineDeposit = game.nodes.find(node => node.sourceBuildingId === mine.id)
  mineDeposit.amount = 100
  game.update(.1)
  assert.ok(mineDeposit.amount > 100 && mineDeposit.amount < mineDeposit.maxAmount, '礦坑應以有限速度補充金屬')
  assert.equal(game.restoreCheckpoint(game.checkpoint()), true, '礦坑及再生礦脈狀態需可存檔還原')
})

test('群島自然資源與農田／礦坑／石礦輸出使用各自的再生速率',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles')
  const farm=game.spawnBuilding(0,'farm',1500,700,true)
  const mine=game.spawnBuilding(0,'mine',1650,700,true)
  const quarry=game.spawnBuilding(0,'quarry',1800,700,true)
  const sourceNodes=[farm,mine,quarry].map(building=>game.nodes.find(node=>node.sourceBuildingId===building.id))
  for(const node of sourceNodes)node.amount=100
  for(let tick=0;tick<10;tick++)game.update(.1)
  assert.deepEqual(sourceNodes.map(node=>Number(node.amount.toFixed(6))),[120,103.4,102.2],'building output nodes must use only their building-specific regrowth rate')
})

test('植樹場會建立可採集且持續再生的木材林',()=>{
  const game=new RTSGame('jianguo','guoyu',false)
  const hq=game.buildings.find(building=>building.type==='hq'&&building.team===0)
  const plantation=game.spawnBuilding(0,'plantation',hq.x+150,hq.y+60,true)
  const trees=game.nodes.find(node=>node.sourceBuildingId===plantation.id)
  assert.equal(trees.type,'wood')
  assert.equal(trees.maxAmount,1600)
  trees.amount=100
  game.update(.1)
  assert.ok(trees.amount>100,'植樹場應補回木材')
  const worker=selectWorker(game);worker.x=trees.x;worker.y=trees.y
  const before=game.wallets[0].wood
  assert.equal(game.command(trees.x,trees.y,0,[worker.id]),true,'拓荒者應可採集植樹場木材')
  for(let tick=0;tick<240;tick++)game.update(.05)
  assert.ok(game.wallets[0].wood>before,'採集植樹場應增加木材庫存')
})

test('石堆可採集，石礦必須靠近石堆且會再生石材', () => {
  const game=new RTSGame('jianguo','guoyu',false)
  const deposit=game.nodes.find(node=>node.type==='stone')
  const worker=selectWorker(game)
  game.spawnBuilding(0,'outpost',deposit.x-100,deposit.y,true)
  game.wallets[0].wood=500;game.wallets[0].stone=500
  assert.match(game.buildFailureReason('quarry',deposit.x+195,deposit.y,0,[worker.id]),/石堆附近/)
  assert.equal(game.build('quarry',deposit.x+65,deposit.y+90,0,[worker.id]),true)
  const quarry=game.buildings.find(building=>building.type==='quarry')
  quarry.progress=1
  const stone=game.nodes.find(node=>node.sourceBuildingId===quarry.id)
  stone.amount=100;game.update(.2)
  assert.ok(game.nodes.includes(stone),'completed quarry output must survive the world resource cleanup pass')
  assert.ok(stone.amount>100&&stone.amount<stone.maxAmount)
  delete worker.buildingId
  worker.x=stone.x;worker.y=stone.y
  const walletBefore=game.wallets[0].stone
  assert.equal(game.command(stone.x,stone.y,0,[worker.id]),true,'workers must accept the quarry stone node as a harvest target')
  for(let i=0;i<500;i++)game.update(.05)
  assert.ok(stone.amount<stone.maxAmount,'workers should remove stone from the quarry output')
  assert.ok(game.wallets[0].stone>walletBefore,'harvested quarry stone must return to the player wallet')
  const rock=game.nodes.find(node=>node.type==='stone'&&node.sourceBuildingId===undefined)
  worker.x=rock.x;worker.y=rock.y;game.command(rock.x,rock.y,0,[worker.id]);game.update(.2)
  assert.ok(rock.amount<rock.maxAmount,'visible natural stone deposits should be harvestable')
})

test('教堂會派牧師靠近受傷友軍治療並回報治療事件',()=>{
  const game=new RTSGame('jianguo','guoyu',false)
  const church=game.spawnBuilding(0,'church',1000,700,true)
  const patient=game.units.find(unit=>unit.team===0&&unit.type==='infantry')
  patient.x=church.x+100;patient.y=church.y;patient.hp-=60
  game.update(.05)
  const priest=game.units.find(unit=>unit.type==='priest'&&unit.targetId===church.id)
  assert.ok(priest,'a priest should emerge from a ready church')
  let healingEvent=false
  for(let i=0;i<100;i++){game.update(.05);healingEvent ||= game.drainEvents().some(event=>event.type==='heal')}
  assert.ok(patient.hp>patient.maxHp-60,'the priest should restore health')
  assert.ok(healingEvent,'healing should be exposed as a battle event for sound and feedback')
  assert.equal(game.population(0),game.units.filter(unit=>unit.team===0&&!unit.healer).reduce((sum,unit)=>sum+UNIT[unit.type].pop,0))
})

test('建築被摧毀後留下廢墟，拓荒者能帶回可回收材料', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  const target = game.buildings.find(building => building.team === 1 && building.type === 'barracks')
  target.x = 1050; target.y = 700
  game.damage(target, 10000, 'cannon', 0)
  game.update(.05)
  const salvage = game.nodes.filter(node => node.ruinId === target.id)
  assert.ok(salvage.length > 0 && salvage.some(node => node.type === 'wood'), '被摧毀建築應在原地留下材料廢墟')
  const worker = game.units.find(unit => unit.team === 0 && unit.type === 'worker')
  worker.x = salvage[0].x; worker.y = salvage[0].y
  game.spawnBuilding(0, 'outpost', salvage[0].x + 100, salvage[0].y, true)
  const resource = salvage[0].type, before = game.wallets[0][resource]
  game.command(salvage[0].x, salvage[0].y, 0, [worker.id])
  for (let i = 0; i < 300 && game.wallets[0][resource] === before; i++) game.update(.05)
  assert.ok(game.wallets[0][resource] > before, '拓荒者應將廢墟材料運回主城')
})

test('敵方機場廢墟的各類材料可由拓荒者回收並送回前哨', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  const home = game.buildings.find(building => building.team === 0 && building.type === 'hq')
  const target = game.spawnBuilding(1, 'airfield', 1050, 700, true)
  game.damage(target, 10000, 'cannon', 0)
  game.update(.05)
  const salvage = game.nodes.filter(node => node.ruinId === target.id)
  assert.ok(salvage.length >= 3 && salvage.every(node => node.ruinBuildingType === 'airfield'), 'destroying an enemy airfield should create its salvage nodes once')
  const depot = game.spawnBuilding(0, 'outpost', 1050, 820, true)
  const workers = game.units.filter(unit => unit.team === 0 && unit.type === 'worker').slice(0, salvage.length)
  assert.ok(workers.length >= salvage.length, 'the fixture needs one worker for each airfield salvage resource')
  for (let index = 0; index < salvage.length; index++) {
    const node = salvage[index], worker = workers[index]
    worker.x = node.x; worker.y = node.y; worker.carrying = 0; worker.carryResource = null
    assert.equal(game.command(node.x, node.y, 0, [worker.id]), true, `worker ${worker.id} should accept an order to collect ${node.type} from the enemy airfield ruin`)
  }
  const before = Object.fromEntries(['wood', 'stone', 'metal', 'fuel'].map(resource => [resource, game.wallets[0][resource]]))
  for (let tick = 0; tick < 2400 && game.nodes.some(node => node.ruinId === target.id && node.amount > 0); tick++) game.update(.05)
  const recovered = Object.fromEntries(Object.keys(before).map(resource => [resource, game.wallets[0][resource] - before[resource]]))
  assert.ok(Object.values(recovered).some(amount => amount > 0), 'workers should return materials from the enemy airfield ruin')
  assert.equal(game.nodes.some(node => node.ruinId === target.id && node.amount > 0), false, 'workers should finish every salvage node instead of remaining stuck at the airfield ruin')
  assert.ok(workers.every(worker => worker.buildingId === undefined), 'salvage workers must not remain assigned to the destroyed airfield')
  assert.equal(game.buildings.includes(depot), true, 'the nearby outpost should remain available as a return depot')
  assert.ok(home, 'the player HQ should remain available as a fallback depot')
})

test('共用廢墟節點耗盡後，其他拓荒者會接續清理同一處廢墟', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  const target = game.buildings.find(building => building.team === 1 && building.type === 'barracks')
  target.x = 1050; target.y = 700
  game.damage(target, 10000, 'cannon', 0)
  game.update(.05)
  const salvage = game.nodes.filter(node => node.ruinId === target.id)
  assert.ok(salvage.length >= 2, 'test needs multiple salvage nodes from one building')
  const exhausted = salvage[0]
  exhausted.amount = .1
  const workers = game.units.filter(unit => unit.team === 0 && unit.type === 'worker').slice(0, 3)
  for (const worker of workers) { worker.x = exhausted.x; worker.y = exhausted.y; worker.carrying = 0; worker.carryResource = null }
  assert.equal(game.command(exhausted.x, exhausted.y, 0, workers.map(worker => worker.id)), true)
  game.update(.05)
  assert.ok(workers.every(worker => worker.harvestId !== null && game.nodes.some(node => node.id === worker.harvestId && node.ruinId === target.id && node.amount > 0)), 'every worker should retarget to salvage that remains at the ruin')
})

test('作戰部隊可切換主動攻擊、防禦守點與巡邏行為並納入重播',()=>{
  const game=new RTSGame('jianguo','guoyu',false)
  const infantry=game.units.find(unit=>unit.team===0&&unit.type==='infantry')
  const archer=game.units.find(unit=>unit.team===0&&unit.type==='archer')
  assert.equal(game.command(0,0,0,[infantry.id,archer.id],'behavior-defense'),true)
  assert.ok([infantry,archer].every(unit=>unit.behavior==='defense'&&unit.guardPoint))
  assert.equal(game.command(0,0,0,[infantry.id,archer.id],'behavior-attack'),true)
  assert.ok([infantry,archer].every(unit=>unit.behavior==='attack'&&!unit.guardPoint))
  game.command(1500,900,0,[infantry.id,archer.id],'patrol')
  assert.ok([infantry,archer].every(unit=>unit.behavior==='patrol'&&unit.patrol))
  const restored=new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(game.checkpoint()),true)
  assert.ok([infantry.id,archer.id].every(id=>restored.units.find(unit=>unit.id===id).behavior==='patrol'))
})

test('地圖擴大並維持地形、起點與自然資源的對稱關係', () => {
  assert.ok(WORLD.width >= 3000 && WORLD.height >= 1900, '戰場尺寸應比原本 2200 × 1400 大至少約四成')
  for (const map of Object.values(MAPS)) {
    assert.equal(map.starts2[0].x + map.starts2[1].x, WORLD.width)
    assert.equal(map.starts2[0].y, map.starts2[1].y)
  }
  assert.ok(coastlineAt('strait', WORLD.width / 2) > WORLD.height / 2)
})

test('可指定生產兵營訓練，並設定新兵集合點且保存在重播', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  const firstBarracks = game.buildings.find(building => building.team === 0 && building.type === 'barracks')
  const secondBarracks = game.spawnBuilding(0, 'barracks', 1200, 760, true)
  game.wallets[0].food = 800
  game.wallets[0].wood = 800
  game.replayStart = game.checkpoint()
  const rallyPoint = { x: 2700, y: 1200 }
  assert.equal(game.command(rallyPoint.x, rallyPoint.y, 0, [secondBarracks.id], 'rally'), true)
  assert.deepEqual(secondBarracks.rallyPoint, rallyPoint)
  assert.equal(game.train('infantry', 0, secondBarracks.id), true)
  assert.equal(firstBarracks.queue.length, 0, '指定兵營外的同類建築不可接收這筆佇列')
  assert.equal(secondBarracks.queue[0].type, 'infantry')
  const trainingEvents=[]
  for (let i = 0; i < 105; i++) { game.update(.05); trainingEvents.push(...game.drainEvents()) }
  assert.ok(trainingEvents.some(event=>event.type==='train'&&event.producerId===secondBarracks.id),'完成事件應指出實際生產兵營')
  const trained = game.units.filter(unit => unit.team === 0 && unit.type === 'infantry').at(-1)
  assert.ok(trained && (trained.target || Math.hypot(trained.x-rallyPoint.x,trained.y-rallyPoint.y)<70), '新兵應自動前往所屬兵營設定的集合點')
  assert.ok(trained.x > secondBarracks.x, '新兵必須從指定兵營附近出現')
  const replay = loadReplay(game.replayData())
  assert.ok(replay, '集合點和指定生產建築命令應可載入重播')
  for (let i = 0; i < 120 && !replay.replayComplete; i++) { replay.update(.05); replay.drainEvents() }
  assert.equal(replay.replayVerified, true)
})

test('攻擊移動沿途接戰、擊破後恢復路徑，並同步 checkpoint 與重播', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  game.mapId = 'lowland'
  const attacker = game.spawnUnit(0, 'infantry', 500, 700)
  const enemy = game.spawnUnit(1, 'worker', 590, 700)
  enemy.hp = 1
  game.command(900, 700, 0, [attacker.id], 'attack-move')
  assert.equal(attacker.attackMove, true)
  assert.ok(attacker.target, '攻擊移動應保留目的地')
  game.update(.05); game.drainEvents()
  assert.equal(attacker.targetId, enemy.id, '行軍途中應自動接戰可見敵軍')
  for (let i = 0; i < 100 && game.units.includes(enemy); i++) { game.update(.05); game.drainEvents() }
  assert.equal(game.units.includes(enemy), false, '近距離敵軍應被擊破')
  assert.equal(attacker.attackMove, true, '接戰後仍保留攻擊移動狀態')
  assert.ok(attacker.target, '擊破敵軍後應恢復前往原目的地')

  const checkpoint = game.checkpoint()
  const restored = new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(checkpoint), true)
  assert.equal(restored.units.find(unit => unit.id === attacker.id).attackMove, true)
  restored.command(850, 700, 0, [attacker.id])
  assert.equal(restored.units.find(unit => unit.id === attacker.id).attackMove, false, '一般移動應取消攻擊移動狀態')

  const replaySource = new RTSGame('jianguo', 'guoyu', false)
  assert.equal(replaySource.train('infantry', 0), true)
  for (let i = 0; i < 110; i++) { replaySource.update(.05); replaySource.drainEvents() }
  const trained = replaySource.units.find(unit => unit.team === 0 && unit.type === 'infantry')
  assert.ok(trained)
  replaySource.command(900, 700, 0, [trained.id], 'attack-move')
  for (let i = 0; i < 30; i++) { replaySource.update(.05); replaySource.drainEvents() }
  replaySource.command(1050, 700, 0, [trained.id], 'patrol')
  for (let i = 0; i < 30; i++) { replaySource.update(.05); replaySource.drainEvents() }
  replaySource.command(800, 700, 0, [trained.id], 'guard')
  for (let i = 0; i < 20; i++) { replaySource.update(.05); replaySource.drainEvents() }
  const replayData = replaySource.replayData()
  assert.equal(replayData.actions.some(action => action.kind === 'command' && action.mode === 'attack-move'), true)
  assert.equal(replayData.actions.some(action => action.kind === 'command' && action.mode === 'patrol'), true)
  assert.equal(replayData.actions.some(action => action.kind === 'command' && action.mode === 'guard'), true)
  const playback = loadReplay(replayData)
  assert.ok(playback)
  for (let i = 0; i < 250 && !playback.replayComplete; i++) { playback.update(.05); playback.drainEvents() }
  assert.equal(playback.replayComplete, true)
  assert.equal(playback.replayVerified, true)
})

test('巡邏單位在兩端往返、沿途接敵並保留 checkpoint 狀態', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  game.mapId = 'lowland'
  const unit = game.units.find(value => value.team === 0 && value.type === 'infantry')
  unit.x = 500; unit.y = 700
  game.units = [unit]
  game.command(650, 700, 0, [unit.id], 'patrol')
  assert.deepEqual(unit.patrol, { origin: { x: 500, y: 700 }, destination: { x: 650, y: 700 }, towardDestination: true })
  for (let i = 0; i < 45; i++) game.update(.05)
  assert.equal(unit.patrol.towardDestination, false, '抵達遠端後應開始折返')
  assert.deepEqual(unit.target, { x: 500, y: 700 }, '折返目標應為起始位置')

  const enemy = game.spawnUnit(1, 'worker', unit.x + 70, unit.y)
  enemy.hp = 1
  game.command(820, 700, 0, [unit.id], 'patrol')
  game.update(.05)
  assert.equal(unit.targetId, enemy.id, '巡邏部隊應攻擊路線附近的可見敵人')
  for (let i = 0; i < 80 && game.units.includes(enemy); i++) { game.update(.05); game.drainEvents() }
  assert.equal(game.units.includes(enemy), false, '巡邏部隊應擊破接近敵軍')
  assert.ok(unit.patrol && unit.target, '接戰結束後巡邏路線仍應有效')

  const copy = new RTSGame('jianguo')
  assert.equal(copy.restoreCheckpoint(game.checkpoint()), true)
  assert.deepEqual(copy.units.find(value => value.id === unit.id).patrol, unit.patrol)
  copy.command(900, 700, 0, [unit.id])
  assert.equal(copy.units.find(value => value.id === unit.id).patrol, undefined, '一般移動應取消巡邏')
})

test('守衛部隊只在守點範圍接敵，擊退後仍守住指定位置', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  game.mapId = 'lowland'
  const unit = game.units.find(value => value.team === 0 && value.type === 'infantry')
  unit.x = 500; unit.y = 700
  const enemy = game.spawnUnit(1, 'worker', 560, 700)
  enemy.hp = 1
  game.units = [unit, enemy]
  game.command(500, 700, 0, [unit.id], 'guard')
  assert.deepEqual(unit.guardPoint, { x: 500, y: 700 })
  game.update(.05)
  assert.equal(unit.targetId, enemy.id, '守衛單位應回擊守區內可見敵人')
  for (let i = 0; i < 80 && game.units.includes(enemy); i++) { game.update(.05); game.drainEvents() }
  assert.equal(game.units.includes(enemy), false, '守衛單位應擊退敵人')
  assert.deepEqual(unit.guardPoint, { x: 500, y: 700 }, '守點不因接戰而遺失')
  assert.deepEqual(unit.target, { x: 500, y: 700 }, '守衛單位擊退敵人後應返回守點')

  const copy = new RTSGame('jianguo')
  assert.equal(copy.restoreCheckpoint(game.checkpoint()), true)
  assert.deepEqual(copy.units.find(value => value.id === unit.id).guardPoint, unit.guardPoint)
  copy.command(900, 700, 0, [unit.id])
  assert.equal(copy.units.find(value => value.id === unit.id).guardPoint, undefined, '移動命令應解除守衛')
})

test('V2 三種族均有獨立特色並共享完整陸海空兵種', () => {
  assert.deepEqual(ERAS, ['拓荒時代', '工業時代', '現代時代', '新能源時代', '核能時代'])
  assert.equal(UNIT.infantry.domain, 'land')
  assert.equal(UNIT.warship.domain, 'sea')
  assert.equal(UNIT.destroyer.domain, 'sea')
  assert.equal(UNIT.destroyer.era, 3)
  assert.equal(UNIT.aircraft.domain, 'air')
  for (const faction of ['jianguo', 'guoyu', 'shiyou']) {
    const g = new RTSGame(faction)
    assert.equal(g.aiDifficulty, 'easy', '新戰局預設應採容易難度')
    assert.equal(g.era[0], 0)
    assert.equal(g.buildings.filter(b => b.type === 'hq').length, 2)
    assert.equal(g.nodes.some(n => n.type === 'fuel' && n.y < WORLD.seaY), true)
  }
})

test('金屬與燃料有較充足的起始存量、礦點儲量與每趟產出',()=>{
  const mainland=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait')
  assert.equal(mainland.wallets[0].metal,220)
  assert.equal(mainland.nodes.filter(node=>node.type==='metal').reduce((sum,node)=>sum+node.amount,0),2800)
  assert.equal(mainland.nodes.filter(node=>node.type==='fuel').reduce((sum,node)=>sum+node.amount,0),2350)
  const islands=new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles')
  assert.equal(islands.nodes.filter(node=>node.type==='metal').reduce((sum,node)=>sum+node.amount,0),5200)
  assert.equal(islands.nodes.filter(node=>node.type==='fuel').reduce((sum,node)=>sum+node.amount,0),3200)
})

test('樹林採集後會慢慢再生，不會永久枯竭',()=>{
  const g=new RTSGame('jianguo')
  const tree=g.nodes.find(node=>node.type==='wood')
  assert.equal(tree.regrowthRate,2.5)
  tree.amount=0
  for(let i=0;i<200;i++)g.update(.1)
  assert.equal(tree.amount,50)
  const restored=new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(g.checkpoint()),true)
  assert.equal(restored.nodes.find(node=>node.id===tree.id).amount,50)
})

test('深層採礦、戰場回收、風力發電與交易科技能帶來持續資源來源',()=>{
  const game=new RTSGame('jianguo','guoyu',false)
  game.era[0]=2
  game.wallets[0]={food:2000,wood:2000,stone:2000,metal:2000,fuel:0}
  game.spawnBuilding(0,'forge',1550,450,true)
  assert.match(game.buildFailureReason('windfarm',1750,450,0,[]),/需要先研發「再生能源」/)
  for(const tech of ['deepmining','recycling','renewables','trade']) { assert.equal(game.research(tech,0),true); finishResearch(game) }
  const beforeEnergy=game.wallets[0].fuel
  game.spawnBuilding(0,'windfarm',1800,800,true)
  game.update(10)
  assert.ok(game.wallets[0].fuel>beforeEnergy,'completed wind farms should continuously produce energy')
  const beforeMetal=game.wallets[0].metal
  assert.equal(game.trade('food-metal',0),true)
  assert.equal(game.wallets[0].metal,beforeMetal+60)
  const beforeWood=game.wallets[0].wood
  const infantry=game.spawnUnit(0,'infantry',1500,800)
  game.damage(infantry,1000,'infantry',1)
  assert.equal(game.wallets[0].wood,beforeWood+3,'recycling should return 20% of the infantry wood cost')
  assert.ok(game.drainEvents().some(event=>event.type==='recycle'&&event.team===0),'recycling should emit a visible feedback event')
  const restored=new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(game.checkpoint()),true)
  assert.ok(restored.hasTech(0,'renewables')&&restored.hasTech(0,'deepmining')&&restored.hasTech(0,'recycling')&&restored.hasTech(0,'trade'))
})

test('AI 建址候選和正式建造共用最小建築間距',()=>{
  assert.equal(minimumBuildingSpacing('mech-yard','hq'),105,'機甲工坊應沿用正式規則與主城至少 105 單位間距')
  assert.equal(minimumBuildingSpacing('mech-yard','farm'),75,'一般建築間距應沿用正式規則的 75 單位下限')
  assert.equal(minimumBuildingSpacing('mech-yard','wall'),76,'碰到牆段時應沿用半徑和額外 8 單位的城防規則')
})

test('AI 不會略過正式建造規則允許的核能設施工地',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','standard',true)
  game.era[0]=4
  game.technologies[0]=['giant-mech-engineering']
  game.wallets[0]={food:9000,wood:9000,stone:9000,metal:9000,fuel:9000}
  const hq=game.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(hq)
  game.buildings=game.buildings.filter(building=>building.team!==0||building.type==='hq')
  const site={x:hq.x+120,y:hq.y}
  assert.equal(Math.hypot(site.x-hq.x,site.y-hq.y),120,'測試工地應落在 AI 舊預篩 150 與正式規則 105 單位之間')
  assert.equal(game.buildFailureReason('mech-yard',site.x,site.y,0,game.units.filter(unit=>unit.team===0&&unit.type==='worker').map(unit=>unit.id)),'','正式建造規則應接受此位置')
  game.landSite=()=>({...site})

  assert.equal(game.aiBuildBuilding(0,'mech-yard',site),true,'AI 應採用正式建造規則允許的核能工地')
  const yard=game.buildings.find(building=>building.team===0&&building.type==='mech-yard')
  assert.ok(yard,'允許的工地應實際建立')
  assert.deepEqual({x:yard.x,y:yard.y},site,'AI 應使用候選的合法建址，而不是因額外安全間距略過')
  assert.ok(game.units.some(unit=>unit.team===0&&unit.type==='worker'&&unit.buildingId===yard.id),'AI 應派工人開始施工')
})

test('核工程解鎖核電廠，核電廠供應能源且研究與建築可存檔還原',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true)
  game.era[0]=4
  game.wallets[0]={food:2000,wood:2000,stone:2000,metal:2000,fuel:2000}
  game.spawnBuilding(0,'forge',1550,450,true)
  assert.match(game.buildFailureReason('nuclear-plant',1750,450,0,[]),/需要先研發「核工程」/)
  assert.equal(game.research('nuclear-engineering',0),true)
  finishResearch(game)
  assert.doesNotMatch(game.buildFailureReason('nuclear-plant',1750,450,0,[]),/需要先研發/)
  const plant=game.spawnBuilding(0,'nuclear-plant',1750,450,true)
  plant.progress=1
  const before=game.wallets[0].fuel
  for(let i=0;i<100;i++)game.update(.1)
  assert.ok(Math.abs(game.wallets[0].fuel-before-12)<0.01,'核電廠每秒生產 1.2 能源')
  const restored=new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(game.checkpoint()),true)
  assert.equal(restored.nuclearEraEnabled,true)
  assert.ok(restored.hasTech(0,'nuclear-engineering'))
  assert.equal(restored.buildings.some(building=>building.type==='nuclear-plant'),true)
})

test('巨神兵科技走鑄造所支線，戰略核武仍需核工程與核電廠',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true)
  game.era[0]=4
  game.wallets[0]={food:3000,wood:2000,stone:3000,metal:3000,fuel:3000}
  game.spawnBuilding(0,'forge',1550,450,true)
  assert.equal(game.research('giant-mech-engineering',0),true,'核能時代的鑄造所應可直接研究巨神兵工程')
  finishResearch(game)
  assert.equal(game.hasTech(0,'giant-mech-engineering'),true)
  assert.doesNotMatch(game.buildFailureReason('mech-yard',1750,450,0,[]),/需要先完成「巨神兵工程」/,'巨神兵科技仍解鎖機甲工坊')
  assert.match(game.researchFailureReason('strategic-nuclear-weapons',0),/需要先建造核電廠/,'B-2 科技應留在核工程／核電廠支線')
  assert.equal(game.hasTech(0,'nuclear-engineering'),false,'巨神兵研究不得暗中要求核工程')
})

test('核能 AI 會把已摧毀的核電廠與機甲工坊列為重建目標',()=>{
  for(const [type,technology] of [['nuclear-plant','nuclear-engineering'],['mech-yard','giant-mech-engineering']]){
    const game=new RTSGame('jianguo','guoyu',true,2,[0],[0,1],'strait','standard',true)
    game.era[0]=4
    game.technologies[0].push(technology)
    const home=game.buildings.find(building=>building.team===0&&building.type==='hq')
    assert.ok(home)
    game.spawnUnit(0,'worker',home.x+70,home.y+55)
    const ruin=game.spawnBuilding(0,type,home.x+130,home.y+130,true)
    ruin.hp=0
    const reserve=game.aiBuildingReserve(0,type)
    assert.deepEqual(reserve,BUILDING.airfield.cost,`${type}: reserve only the missing airfield; do not reserve this researched facility a second time`)
    game.wallets[0]=Object.fromEntries(Object.keys(BUILDING[type].cost).map(resource=>[resource,BUILDING[type].cost[resource]+reserve[resource]]))
    assert.equal(game.aiCanAffordBuilding(0,type),true,`${type}: exact facility cost plus independent airfield reserve should be affordable`)
    assert.equal(game.aiMaintainBuilding(0,type,{x:home.x+130,y:home.y+130}),true,`${type}: AI should start a replacement after the researched facility is destroyed`)
    assert.ok(game.buildings.some(building=>building.team===0&&building.type===type&&building.hp>0&&building.id!==ruin.id),`${type}: a live replacement construction should be present`)
  }
})

test('已摧毀的生產建築不能收訓練佇列，AI 回合會重建機場',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[0],[0,1],'strait','standard',true)
  game.era[0]=3
  game.wallets[0]={food:9000,wood:9000,stone:9000,metal:9000,fuel:9000}
  const home=game.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(home)
  const worker=game.spawnUnit(0,'worker',home.x+70,home.y+55),wood=game.nodes.find(node=>node.type==='wood'&&node.amount>0)
  assert.ok(wood,'the AI needs an active gather assignment to exercise its single-worker recovery priority')
  game.units=game.units.filter(unit=>unit.team!==0||unit.type!=='worker'||unit.id===worker.id)
  worker.harvestId=wood.id;worker.target={x:wood.x,y:wood.y}
  const ruin=game.spawnBuilding(0,'airfield',home.x+130,home.y+130,true)
  ruin.hp=0
  assert.match(game.trainFailureReason('aircraft',0),/需要先建造機場/,'destroyed airfields must not count as unit producers')
  assert.equal(game.train('aircraft',0,ruin.id),false,'training must not enqueue aircraft on an airfield ruin')
  assert.equal(game.aiCanAffordBuilding(0,'airfield'),true,'the destroyed ruin must not suppress the replacement budget')
  game.aiTurn(0)
  const replacement=game.buildings.find(building=>building.team===0&&building.type==='airfield'&&building.hp>0&&building.id!==ruin.id)
  assert.ok(replacement,'a live replacement airfield should be present')
  assert.equal(worker.buildingId,replacement.id,'the only worker should be reassigned to the replacement before later AI tasks can consume its turn')
})

test('巨神兵需核電廠研究與機甲工坊，能涉淺水並以近身攻擊陸海目標',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true)
  game.era[0]=4
  game.wallets[0]={food:6000,wood:6000,stone:6000,metal:6000,fuel:6000}
  game.spawnBuilding(0,'nuclear-plant',1500,900,true)
  game.spawnBuilding(0,'forge',1400,700,true)
  assert.match(game.buildFailureReason('mech-yard',1600,900,0,[]),/巨神兵工程/)
  assert.match(game.trainFailureReason('giant-mech',0),/巨神兵工程/)
  assert.equal(game.research('giant-mech-engineering',0),true)
  finishResearch(game)
  assert.doesNotMatch(game.buildFailureReason('mech-yard',1600,900,0,[]),/巨神兵工程/)
  const yard=game.spawnBuilding(0,'mech-yard',1600,900,true)
  assert.equal(game.train('giant-mech',0,yard.id),true)
  for(let i=0;i<420;i++)game.update(.1)
  const mech=game.units.find(unit=>unit.team===0&&unit.type==='giant-mech')
  assert.ok(mech,'the production queue should create a giant mech')
  const restored=new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(game.checkpoint()),true)
  assert.ok(restored.hasTech(0,'giant-mech-engineering'))
  assert.ok(restored.units.some(unit=>unit.type==='giant-mech'))

  const x=1350,shore=coastlineAt('strait',x),wader=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true)
  wader.era[0]=4
  const walker=wader.spawnUnit(0,'giant-mech',x,shore-8)
  const shallowTarget={x,y:shore+72}
  for(let i=0;i<80;i++)if(wader.move(walker,shallowTarget,.1,0))break
  assert.equal(isLandAt('strait',walker.x,walker.y),false,'giant mech should enter nearby water')
  assert.ok(coastDistance('strait',walker.x,walker.y)<=GIANT_MECH_WADING_DEPTH)
  const before=walker.y
  wader.move(walker,{x,y:shore+108},.1,0)
  assert.ok(walker.y-before<3,'wading movement should be slower than movement on land')
  let reachedDeepTarget=false
  for(let i=0;i<160;i++){
    reachedDeepTarget=wader.move(walker,{x,y:shore+280},.1,0)
    assert.ok(isLandAt('strait',walker.x,walker.y)||coastDistance('strait',walker.x,walker.y)<=GIANT_MECH_WADING_DEPTH+1,'giant mech must remain on land or in its shallow-water band')
  }
  assert.equal(reachedDeepTarget,false,'giant mech must not traverse deep water to reach a target')

  const orders=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true),orderedMech=orders.spawnUnit(0,'giant-mech',x,shore-8)
  assert.equal(orders.command(x,shore+72,0,[orderedMech.id]),true,'a player move order should preserve a reachable shallow-water destination')
  for(let i=0;i<90;i++)orders.update(.1)
  assert.equal(isLandAt('strait',orderedMech.x,orderedMech.y),false,'the ordered mech should walk into shallow water')
  assert.ok(coastDistance('strait',orderedMech.x,orderedMech.y)<=GIANT_MECH_WADING_DEPTH)

  const headingGame=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true),headingMech=headingGame.spawnUnit(0,'giant-mech',2100,1840)
  assert.equal(headingGame.command(2450,1840,0,[headingMech.id]),true)
  const previous={x:headingMech.x,y:headingMech.y}
  headingGame.update(.05)
  assert.ok(Math.hypot(headingMech.x-previous.x,headingMech.y-previous.y)>0)
  assert.ok(Math.abs(Math.atan2(Math.sin(Math.atan2(headingMech.y-previous.y,headingMech.x-previous.x)-headingMech.heading),Math.cos(Math.atan2(headingMech.y-previous.y,headingMech.x-previous.x)-headingMech.heading)))<1e-9,'giant mech checkpointed facing should match its actual movement vector')
  const headingCopy=new RTSGame('jianguo');assert.equal(headingCopy.restoreCheckpoint(headingGame.checkpoint()),true);assert.equal(headingCopy.units.find(unit=>unit.id===headingMech.id)?.heading,headingMech.heading,'giant mech facing must survive checkpoint restore')

  for(const mapId of ['lowland','isles']){
    let land,shallow,deep
    if(mapId==='isles'){
      const island=MAPS.isles.islands[0]
      land=coastalPoint(mapId,{x:island.x+island.rx*.3,y:island.y},'land',45)
      shallow=coastalPoint(mapId,land,'sea',72)
      deep=coastalPoint(mapId,land,'sea',250)
    }else{
      const mapX=1350,line=coastlineAt(mapId,mapX)
      land={x:mapX,y:line-8};shallow={x:mapX,y:line+72};deep={x:mapX,y:line+250}
    }
    const terrainGame=new RTSGame('jianguo','guoyu',false,2,[],undefined,mapId,'easy',true)
    const terrainMech=terrainGame.spawnUnit(0,'giant-mech',land.x,land.y)
    let reachedShallow=false
    for(let i=0;i<100;i++)if(terrainGame.move(terrainMech,shallow,.1,0)){reachedShallow=true;break}
    assert.equal(reachedShallow,true,`${mapId}: giant mech should reach its shallow-water target`)
    assert.equal(isLandAt(mapId,terrainMech.x,terrainMech.y),false,`${mapId}: giant mech should cross the shoreline`)
    let reachedDeep=false
    for(let i=0;i<160;i++){
      reachedDeep=terrainGame.move(terrainMech,deep,.1,0)
      assert.ok(isLandAt(mapId,terrainMech.x,terrainMech.y)||coastDistance(mapId,terrainMech.x,terrainMech.y)<=GIANT_MECH_WADING_DEPTH+1,`${mapId}: giant mech must not enter deep water`)
    }
    assert.equal(reachedDeep,false,`${mapId}: deep-water destination must remain unreachable`)
  }

  const combat=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true)
  combat.era[0]=4
  const combatMech=combat.spawnUnit(0,'giant-mech',x,shore-4)
  for(const [type,point] of [['infantry',{x:x+12,y:shore-4}],['gunboat',{x:x+20,y:shore+34}],['aircraft',{x:x+28,y:shore-4}]]){
    const enemy=combat.spawnUnit(1,type,point.x,point.y),hp=enemy.hp
    combatMech.targetId=enemy.id;combatMech.attackTimer=0
    combat.update(.1)
    const expectedHp=type==='aircraft'?hp:hp-Math.round(UNIT['giant-mech'].damage*(COUNTERS['giant-mech'][type]??1))
    assert.equal(enemy.hp,expectedHp,`giant mech should ${type==='aircraft'?'not strike':'strike'} nearby ${type} with a hand attack`)
  }
})

test('戰略核武製造會供應 B-2 裝彈；核警報、投彈、返航補給與帶彈墜毀會保存並同步',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true)
  game.era[0]=4
  game.wallets[0]={food:9000,wood:9000,stone:9000,metal:9000,fuel:9000}
  game.spawnBuilding(0,'nuclear-plant',700,650,true)
  const airfield=game.spawnBuilding(0,'airfield',760,700,true)
  assert.match(game.trainFailureReason('b2',0,airfield.id),/戰略核武/)
  assert.equal(game.research('strategic-nuclear-weapons',0),true)
  finishResearch(game)
  assert.equal(game.manufactureNuclearBomb(0),true)
  for(let i=0;i<330;i++)game.update(.1)
  assert.equal(game.nuclearWarheads[0],1,'the 32 second manufacture should create one warhead')
  assert.equal(game.train('b2',0,airfield.id),true)
  assert.equal(game.nuclearWarheads[0],0,'training the sortie should reserve and consume one warhead')
  for(let i=0;i<430;i++)game.update(.1)
  const b2=game.units.find(unit=>unit.team===0&&unit.type==='b2')
  assert.ok(b2?.nuclearBombLoaded,'new B-2 should leave production carrying its reserved warhead')
  const saved=new RTSGame('jianguo')
  assert.equal(saved.restoreCheckpoint(game.checkpoint()),true)
  assert.ok(saved.units.find(unit=>unit.type==='b2')?.nuclearBombLoaded,'loaded status and nuclear inventory must survive checkpoint restore')

  const combat=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true)
  combat.era[0]=4
  const home=combat.spawnBuilding(0,'airfield',750,950,true)
  const bomber=combat.spawnUnit(0,'b2',home.x+25,home.y)
  bomber.nuclearBombLoaded=true
  combat.nuclearWarheads[0]=1
  const target=combat.spawnBuilding(1,'tower',1350,950,true)
  combat.command(target.x,target.y,0,[bomber.id],'nuclear-strike')
  assert.ok(NUCLEAR_BLAST_DURATION_SECONDS>=12,'核爆視覺生命週期至少需要十二秒')
  let detonated=false
  for(let i=0;i<600&&target.hp>0;i++){
    combat.update(.05)
    if(combat.events.some(event=>event.type==='nuclear-explosion')){detonated=true;break}
  }
  assert.ok(combat.events.some(event=>event.type==='nuclear-warning'&&event.team===1),'defender should receive the ten second interception warning')
  assert.equal(detonated,true,'B-2 should detonate after its warning countdown')
  assert.equal(combat.falloutZones.length,1,'each nuclear detonation should leave permanent fallout')
  assert.ok(combat.effects.some(effect=>effect.type==='blast'&&effect.nuclearTeam===0&&effect.maxTime>=12),'nuclear effects should retain a twelve-second synchronized visual lifetime')
  assert.match(combat.buildFailureReason('house',target.x,target.y,0,[]),/永久核災焦土/,'construction should be blocked inside the fallout perimeter')
  assert.equal(bomber.nuclearBombLoaded,false,'a sortie can only drop its single bomb once')
  assert.equal(target.hp<=0,true,'the nuclear blast should destroy units in its damage radius')
  assert.ok(combat.units.includes(bomber)&&bomber.hp>0,`the nuclear strike test must establish that the B-2 survived its own detonation before measuring return and rearm (position=${Math.round(bomber.x)},${Math.round(bomber.y)},distance=${Math.round(Math.hypot(bomber.x-target.x,bomber.y-target.y))},hp=${Math.round(bomber.hp)},countdown=${bomber.nuclearCountdown??null},returning=${bomber.airReturning===true})`)
  for(let i=0;i<700;i++)combat.update(.05)
  assert.equal(bomber.nuclearBombLoaded,true,`a B-2 returning to its own airfield should rearm from stock (position=${Math.round(bomber.x)},${Math.round(bomber.y)},heading=${Number((bomber.heading??0).toFixed(3))},target=${JSON.stringify(bomber.target)},flight=${Number((bomber.airFlightRemaining??0).toFixed(1))},returning=${bomber.airReturning===true},service=${bomber.airServiceRemaining??null},reload=${bomber.nuclearReloadRemaining??null},warheads=${combat.nuclearWarheads[0]})`)
  assert.equal(combat.nuclearWarheads[0],0)
  assert.equal(combat.restoreCheckpoint(combat.checkpoint()),true,'armed state must remain valid in checkpoint data')

  const crash=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true)
  const loaded=crash.spawnUnit(0,'b2',1200,850);loaded.nuclearBombLoaded=true
  const nearby=crash.spawnUnit(1,'infantry',1280,850),hp=nearby.hp
  crash.damage(loaded,1000,'interceptor',1)
  assert.ok(crash.events.some(event=>event.type==='nuclear-explosion'),'shooting down a loaded B-2 should trigger an immediate nuclear accident')
  assert.ok(nearby.hp<hp,'the crash explosion should damage nearby forces')
  const savedCrash=new RTSGame('jianguo')
  assert.equal(savedCrash.restoreCheckpoint(crash.checkpoint()),true)
  assert.equal(savedCrash.falloutZones.length,1,'fallout must survive checkpoint restore')

  const accident=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true)
  accident.era[0]=4
  const plant=accident.spawnBuilding(0,'nuclear-plant',1500,900,true)
  accident.damage(plant,2000,'cannon',1)
  assert.ok(accident.events.some(event=>event.type==='nuclear-explosion'),'destroying a nuclear plant should cause a nuclear accident')
  assert.equal(accident.falloutZones.length,1,'a nuclear plant accident should leave permanent fallout')
  assert.deepEqual(accident.nuclearShockZones,[{x:plant.x,y:plant.y,radius:NUCLEAR_SHOCK_RADIUS,remaining:NUCLEAR_SHOCK_DURATION,duration:NUCLEAR_SHOCK_DURATION,sourceTeam:0,knownTo:[0,1]}],'nuclear plant accidents should use the same broad temporary shock and preserve its authorized viewers')
  const restoredAccident=new RTSGame('jianguo')
  assert.equal(restoredAccident.restoreCheckpoint(accident.checkpoint()),true)
  assert.deepEqual(restoredAccident.nuclearShockZones,accident.nuclearShockZones,'nuclear plant shock should survive checkpoint restore')
})

test('玩家 B-2 必須明確起飛與指定地點，不會自動搜尋敵人投核彈',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true)
  const bomber=game.spawnUnit(0,'b2',1100,850)
  bomber.nuclearBombLoaded=true
  bomber.airParked=true
  const enemy=game.spawnUnit(1,'infantry',1280,850)
  const enemyBuilding=game.spawnBuilding(1,'barracks',1510,850,true)

  assert.equal(game.command(1100,850,0,[bomber.id],'attack-move'),false,'停放中的 B-2 不應接受一般攻擊航線')
  assert.deepEqual(game.drainEvents().filter(event=>event.type==='warning').map(event=>[event.team,event.message]),[[0,'B-2 仍停在機場旁；請先下達起飛命令。']],'首次拒絕應帶隊伍與具體原因，讓多人 action-result 能回覆命令者')
  assert.equal(game.command(1100,850,0,[bomber.id],'attack-move'),false,'重複嘗試仍須拒絕停放中的 B-2')
  assert.deepEqual(game.drainEvents().filter(event=>event.type==='warning').map(event=>[event.team,event.message]),[[0,'B-2 仍停在機場旁；請先下達起飛命令。']],'重複拒絕也須產生本次回饋事件，不能因警告去重而退回泛化文案')
  assert.equal(bomber.nuclearCountdown,undefined,'停放中的 B-2 不應開始核打擊倒數')
  const parkedRestore=new RTSGame('jianguo')
  assert.equal(parkedRestore.restoreCheckpoint(game.checkpoint()),true,'停放中的 B-2 狀態應可由 checkpoint 還原')
  assert.equal(parkedRestore.units.find(unit=>unit.id===bomber.id)?.airParked,true,'checkpoint 還原後 B-2 仍應等待明確起飛')
  assert.equal(game.command(bomber.x,bomber.y,0,[bomber.id],'takeoff'),true,'玩家應能明確下達起飛命令')
  assert.equal(game.command(bomber.x,bomber.y,0,[bomber.id],'takeoff'),false,'已起飛的 B-2 不應再次接受起飛命令')
  assert.deepEqual(game.drainEvents().filter(event=>event.type==='warning').map(event=>[event.team,event.message]),[[0,'目前沒有停在機場等待起飛的 B-2。']],'拒絕無效起飛時也要告訴玩家可執行的下一步')
  assert.ok(game.replayData().actions.some(action=>action.kind==='command'&&action.mode==='takeoff'),'明確起飛應記錄到 replay 命令')
  for(let tick=0;tick<8;tick++)game.update(.1)
  assert.equal(bomber.targetId,null,'起飛後不可自動把附近敵軍設成核打擊目標')
  assert.equal(bomber.nuclearCountdown,undefined,'起飛後未指定攻擊點不可自動進入核打擊倒數')

  assert.equal(game.command(enemy.x,enemy.y,0,[bomber.id],'move'),true,'右鍵點敵軍位置仍應可命令 B-2 飛往該處')
  assert.deepEqual(bomber.target,{x:enemy.x,y:enemy.y},'普通右鍵對敵軍也只設定飛行目的地')
  game.update(.1)
  assert.equal(bomber.targetId,null,'飛行途中不能自動鎖定附近敵軍')
  assert.equal(bomber.nuclearCountdown,undefined,'普通右鍵飛行命令不得啟動核打擊倒數')
  assert.equal(game.command(enemyBuilding.x,enemyBuilding.y,0,[bomber.id],'move'),true,'右鍵點敵方建築位置也應只命令 B-2 飛往該處')
  assert.deepEqual(bomber.target,{x:enemyBuilding.x,y:enemyBuilding.y},'普通右鍵對敵方建築也只設定飛行目的地')
  game.update(.1)
  assert.equal(bomber.targetId,null,'飛往敵方建築途中不能把建築改成自動核打擊目標')
  assert.equal(bomber.nuclearCountdown,undefined,'普通右鍵飛往敵方建築不得啟動核打擊倒數')
  assert.equal(game.command(enemy.x+80,enemy.y+60,0,[bomber.id],'attack-move'),true,'Shift+右鍵攻擊移動仍應接受一般飛行航點')
  assert.equal(bomber.attackMove,false,'人類 B-2 的攻擊移動只維持飛行航點，不切成自動尋敵')
  game.update(.1)
  assert.equal(bomber.targetId,null,'Shift+右鍵不得鎖定附近敵軍')
  assert.equal(bomber.nuclearCountdown,undefined,'Shift+右鍵飛行不得啟動核打擊倒數')

  const aim={x:1450,y:850}
  assert.equal(game.command(aim.x,aim.y,0,[bomber.id],'nuclear-strike'),true,'專用核打擊命令指定爆心後應接受打擊航線')
  const strikeRestore=new RTSGame('jianguo')
  assert.equal(strikeRestore.restoreCheckpoint(game.checkpoint()),true,'飛往指定爆心的任務狀態應可由 checkpoint 還原')
  assert.equal(strikeRestore.units.find(unit=>unit.id===bomber.id)?.nuclearStrikeOrder,true,'還原後仍應保留明確核打擊命令')
  assert.ok(game.replayData().actions.some(action=>action.kind==='command'&&action.mode==='nuclear-strike'),'專用核打擊命令應記入 replay')
  game.update(.1)
  assert.equal(bomber.nuclearCountdown,undefined,'核打擊航線尚未飛越指定爆心時不能開始倒數')
  for(let tick=0;tick<90&&bomber.nuclearCountdown===undefined;tick++)game.update(.1)
  assert.ok(bomber.x>=aim.x,`B-2 必須先跨過指定爆心投放線才會進入核警報倒數（position=${Math.round(bomber.x)},${Math.round(bomber.y)},heading=${Number((bomber.heading??0).toFixed(3))},stage=${bomber.nuclearPassStage??null},target=${JSON.stringify(bomber.target)},flight=${Number((bomber.airFlightRemaining??0).toFixed(1))},aim=${JSON.stringify(bomber.nuclearAim)},countdown=${bomber.nuclearCountdown??null})`)
  assert.deepEqual(bomber.nuclearAim,aim,'核打擊倒數的爆心必須使用玩家指定座標')
  assert.equal(bomber.nuclearCountdown,NUCLEAR_COUNTDOWN_SECONDS,'只有 B-2 飛越指定爆心投放走廊後才開始完整警報倒數')
  assert.ok(game.events.some(event=>event.type==='nuclear-global-alert'&&event.countdownSeconds===NUCLEAR_COUNTDOWN_SECONDS),'the synchronized all-player warning must carry the full fifteen-second interception window')
  assert.ok(game.events.some(event=>event.type==='nuclear-warning'&&event.message?.includes(`${NUCLEAR_COUNTDOWN_SECONDS} 秒後爆炸`)),'the target-side warning copy must match the authoritative countdown value')
  const warningRestore=new RTSGame('jianguo')
  assert.equal(warningRestore.restoreCheckpoint(game.checkpoint()),true,'a checkpoint captured during the fifteen-second nuclear warning must restore')
  assert.equal(warningRestore.units.find(unit=>unit.id===bomber.id)?.nuclearCountdown,NUCLEAR_COUNTDOWN_SECONDS,'restored warning checkpoint must retain the full remaining countdown')
  assert.ok(game.units.includes(enemy),'附近敵軍存在時不應取代玩家指定的爆心')
  const positionAtWarning={x:bomber.x,y:bomber.y}
  for(let tick=0;tick<5;tick++)game.update(.1)
  assert.ok(Math.hypot(bomber.x-positionAtWarning.x,bomber.y-positionAtWarning.y)>0,'B-2 must keep flying during its nuclear warning instead of hovering over the target')
  assert.ok(Math.abs(bomber.nuclearCountdown-(NUCLEAR_COUNTDOWN_SECONDS-.5))<1e-9,'the B-2 should maintain flight while its warning countdown advances')
})

test('同座標再次核爆會重開演出時間軸，暫停中的特效不會被反覆重置',()=>{
  const firstStart=nuclearBlastPresentationStart(undefined,undefined,8,20,NUCLEAR_BLAST_DURATION_SECONDS)
  assert.equal(firstStart,20-(NUCLEAR_BLAST_DURATION_SECONDS-8),'late observation should reconstruct the current blast start time')
  assert.equal(nuclearBlastPresentationStart(firstStart,8,8,30,NUCLEAR_BLAST_DURATION_SECONDS),undefined,'a frozen remaining lifetime must not restart the wall-clock presentation while the simulation is paused')
  assert.equal(nuclearBlastPresentationStart(firstStart,8,NUCLEAR_BLAST_DURATION_SECONDS,31,NUCLEAR_BLAST_DURATION_SECONDS),31,'a fresh explosion at the same coordinate must get a complete new presentation lifetime')
})

test('核演出霧效、全席震動與建築記憶遵守各自規則',async()=>{
  const zone={x:1000,y:800,radius:NUCLEAR_SHOCK_RADIUS,remaining:NUCLEAR_SHOCK_DURATION-.25,duration:NUCLEAR_SHOCK_DURATION}
  const startedAt=nuclearShockStartedAt([zone],120)
  assert.equal(startedAt,119.75,'legacy checkpoint without a global pulse should recover quake start from its shock zone')
  assert.equal(nuclearShockStartedAt([],120),undefined,'no shock zone and no pulse should produce no quake')
  const normal=nuclearShockOffset(120-startedAt,false),reduced=nuclearShockOffset(120-startedAt,true)
  assert.ok(Math.hypot(normal.x,normal.y)>0,'a synced shock zone should move the camera without needing a visible blast')
  const lateQuakePeak=Math.max(...Array.from({length:15},(_,index)=>{const offset=nuclearShockOffset(6.5+index*.1,false);return Math.hypot(offset.x,offset.y)}))
  assert.ok(lateQuakePeak>1,'the synchronized quake should retain a visible aftershock through the final seconds instead of fading out halfway through its eight-second window')
  assert.deepEqual(reduced,{x:0,y:0},'reduced-motion preference should prevent camera movement')
  const overlapped=nuclearShockOffset([120-startedAt,120-startedAt],false)
  assert.ok(Math.hypot(overlapped.x,overlapped.y)>Math.hypot(normal.x,normal.y),'overlapping nuclear shocks should add force before the global amplitude cap')
  assert.ok(Math.hypot(overlapped.x,overlapped.y)<=16.000001,'stacked nuclear shocks should remain within the camera amplitude cap')
  assert.deepEqual(nuclearShockOffset([120-startedAt,120-startedAt],true),{x:0,y:0},'reduced-motion preference should suppress stacked camera movement too')
  assert.deepEqual(nuclearShockOffset(undefined,false),{x:0,y:0},'no nuclear pulse should leave the camera still')
  const blast={type:'blast',size:480,nuclearTeam:0},dust={type:'dust',size:330,nuclearTeam:0},ordinaryBlast={type:'blast',size:480}
  assert.equal(shouldOverlayNuclearEffectThroughFog(blast,0,true),true,'the nuclear owner should see its blast through fog')
  assert.equal(shouldOverlayNuclearEffectThroughFog(dust,0,true),true,'the nuclear owner should see its dust through fog')
  assert.equal(shouldOverlayNuclearEffectThroughFog(blast,1,false),false,'an unrelated seat must not see a hidden blast')
  assert.equal(shouldOverlayNuclearEffectThroughFog(ordinaryBlast,0,true),false,'ordinary explosions must remain below fog')
  const destroyed={x:1200,y:800}
  assert.equal(nuclearBlastDestroyedMemory(destroyed,false,[zone],[]),true,'a dead building inside the nuclear lethal radius should leave fog memory')
  assert.equal(nuclearBlastDestroyedMemory({x:1261,y:800},false,[zone],[]),false,'a remembered building outside the lethal radius should remain')
  assert.equal(nuclearBlastDestroyedMemory(destroyed,true,[zone],[]),false,'a surviving building must keep its memory')
  const renderer=await readFile(new URL('../src/v2/render.ts',import.meta.url),'utf8'),deathLayer=renderer.indexOf('this.drawBuildingDeaths(time)'),fogLayer=renderer.indexOf('this.fog(game,team)'),nuclearOverlay=renderer.indexOf('this.fx(game,time,true,team)')
  assert.ok(deathLayer>=0&&deathLayer<fogLayer&&fogLayer<nuclearOverlay,'building-death cache should remain below fog; only filtered nuclear effects may draw above it')
  assert.match(renderer,/this\.fog\(game,team,false\);this\.drawFogMaskedFalloutFields\(game,true,nuclearShake\);this\.drawFogMaskedFalloutFields\(game,false,nuclearShake\)/,'ground impact and fallout art should be clipped by the complete seat visibility mask before ordinary scene rendering')
  assert.match(renderer,/globalCompositeOperation='destination-in';ctx\.drawImage\(this\.fogStrictVisibleCanvas,0,0,WORLD\.width,WORLD\.height\)/,'fallout art should be clipped by a hard visibility mask so fog softness cannot leak hidden boundaries')
  assert.match(renderer,/unitVisionRadius\(u\.type,game\.factions\[team\],game\.hasTech\(team,'tidewing'\)\)/,'both the hard fallout mask and ordinary fog layer should use the simulation visibility radius')
  assert.match(renderer,/this\.drawBuildingDeaths\(time\);this\.fx\(game,time\);this\.fog\(game,team\);this\.fx\(game,time,true,team\)/,'building deaths stay under fog while only allied nuclear blast effects are redrawn above it')
})

test('模擬與 Renderer 共用同一單位視野半徑',async()=>{
  assert.equal(unitVisionRadius('aircraft','shiyou',true),648,'潮翼科技應把偵察機視野提高 35%')
  assert.equal(unitVisionRadius('aircraft','shiyou',false),480,'未研發潮翼時偵察機維持基礎視野')
  assert.equal(unitVisionRadius('aircraft','jianguo',true),480,'非實幼勢力不能取得潮翼偵察視野加成')
  assert.equal(unitVisionRadius('gunboat','jianguo',false),280,'海軍戰鬥單位視野應和模擬判定一致')
  assert.equal(unitVisionRadius('worker','jianguo',false),190,'工人視野應和模擬判定一致')
  assert.equal(buildingVisionRadius('hq'),380,'主城建築視野應和模擬判定一致')
  assert.equal(buildingVisionRadius('outpost'),300,'前哨建築視野應和模擬判定一致')
  assert.equal(buildingVisionRadius('tower'),260,'防禦塔視野應和模擬判定一致')
  assert.equal(buildingVisionRadius('house'),160,'一般建築視野應和模擬判定一致')
  const renderer=await readFile(new URL('../src/v2/render.ts',import.meta.url),'utf8')
  assert.match(renderer,/buildingVisionRadius\(b\.type\)/,'building fog visibility should use the shared simulation radius helper')
})

test('敵方變種離開分席視野時不會被快取成死亡殘骸',async()=>{
  const renderer=await readFile(new URL('../src/v2/render.ts',import.meta.url),'utf8'),sim=await readFile(new URL('../src/v2/sim.ts',import.meta.url),'utf8')
  assert.match(renderer,/private visibleUnitDeathIds\(game:RTSGame,team:Team\)\{return new Set\(game\.effects\.filter\(effect=>effect\.deathUnitId!==undefined&&game\.isVisible\(team,effect\)\)/,'host rendering must only accept death markers whose impact position is visible to this seat')
  assert.match(renderer,/\|\|visibleDeaths\.has\(id\)/,'a hostile unit may enter death caches only when a visible effect confirms its ID')
  assert.match(sim,/checkpoint\.version<GAME_PROTOCOL_VERSION&&Array\.isArray\(state\.effects\)&&state\.effects\.some\(effect=>effect\?\.deathUnitId!==undefined\)/,'older checkpoint versions must not smuggle the new death-evidence field into legacy hashes')
  assert.match(sim,/type:'blast',time:\.48,maxTime:\.48,color:'#c8c0a6',size:28,deathUnitId:target\.id/,'ordinary unit death effect must carry an opaque unit ID for seat filtering')
  assert.match(sim,/!\('queue'in victim\)&&victim\.hp<=0\?\{deathUnitId:victim\.id\}/,'nuclear death evidence must mark only unit victims, never buildings')
  assert.match(sim,/if\(legacyDeathEffectIds\)for\(const effect of state\.effects\)delete effect\.deathUnitId/,'legacy replay final hashes must omit the new renderer-only death evidence')
  assert.match(sim,/game\.beginReplay\(actions, replay\.endTick as number, replay\.finalHash,replay\.version<3,legacyFalloutRules,replay\.version<5\)/,'replay v1–v4 loading must enable legacy death-ID hash rules')
  assert.match(sim,/source\.legacyFalloutRules,source\.legacyDeathEffectIds/,'synchronous and asynchronous replay seek must preserve the legacy death-ID hash mode')
  assert.match(sim,/if\(replay\.version<5\)\s*\{\s*this\.replayStart=this\.checkpoint\(\)/,'resuming replay v1–v4 must restart from the migrated current checkpoint instead of mixing hash rules')
})

test('B-2 核打擊航線在垂直、斜向與反向也必須飛越指定爆心',()=>{
  const target={x:WORLD.width/2,y:WORLD.height/2}
  const routes=[{name:'垂直',dx:0,dy:-500},{name:'斜向',dx:-360,dy:-360},{name:'反向水平',dx:500,dy:0}]
  for(const route of routes){
    const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true)
    const bomber=game.spawnUnit(0,'b2',target.x+route.dx,target.y+route.dy)
    bomber.nuclearBombLoaded=true
    const length=Math.hypot(route.dx,route.dy),ux=-route.dx/length,uy=-route.dy/length
    assert.equal(game.command(target.x,target.y,0,[bomber.id],'nuclear-strike'),true,`${route.name}航線應接受指定爆心`)
    assert.ok(bomber.target&&Number.isFinite(bomber.target.x)&&Number.isFinite(bomber.target.y),`${route.name}航線的大轉向／進場航點必須是有限座標`)
    let previousAlong=route.dx*ux+route.dy*uy
    for(let tick=0;tick<100&&bomber.nuclearCountdown===undefined;tick++){
      game.update(.1)
      const currentAlong=(bomber.x-target.x)*ux+(bomber.y-target.y)*uy
      if(bomber.nuclearCountdown!==undefined)assert.ok(previousAlong<0&&currentAlong>0,`${route.name}航線必須先完整越過爆心投放線，不得在爆心平面上就開始倒數`)
      previousAlong=currentAlong
    }
    assert.ok(bomber.nuclearCountdown!==undefined,`${route.name}航線應能穿過指定爆心投放走廊`)
    assert.deepEqual(bomber.nuclearAim,target,`${route.name}航線的實際落點必須保留玩家指定座標`)
  }
})

test('B-2 偏離進場點後重算通過線，不追逐身後航點',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true),aim={x:2624,y:300},entry={x:2208,y:567},passHeading=Math.atan2(aim.y-entry.y,aim.x-entry.x),bomber=game.spawnUnit(0,'b2',2236,393)
  bomber.heading=.115;bomber.nuclearBombLoaded=true;bomber.nuclearStrikeOrder=true;bomber.nuclearPassStage='ingress';bomber.nuclearPassHeading=passHeading;bomber.nuclearAim={...aim};bomber.target={...entry}
  const oldTarget={...bomber.target},oldHeading=bomber.nuclearPassHeading

  game.update(.05)

  assert.equal(bomber.nuclearPassStage,'runway',`a bomber that has crossed the ingress plane outside the release corridor must first clear forward before rebuilding its turn-in (${nuclearMissionDebug(game,[bomber])})`)
  assert.ok(bomber.target&&Number.isFinite(bomber.target.x)&&Number.isFinite(bomber.target.y),'recovery must install a finite turn-in point')
  assert.notDeepEqual(bomber.target,oldTarget,'recovery must replace the missed ingress point')
  assert.notEqual(bomber.nuclearPassHeading,oldHeading,'recovery must aim the next release line from the bomber current position')
  assert.equal(bomber.nuclearCountdown,undefined,'replanning a flyover cannot start the nuclear warning before the actual pass')
})

test('B-2 靠近進場點仍背向通過線時先完成轉向',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true),aim={x:1450,y:850},passHeading=-.57,pass={dx:Math.cos(passHeading),dy:Math.sin(passHeading)},entry={x:aim.x-pass.dx*250,y:aim.y-pass.dy*250},bomber=game.spawnUnit(0,'b2',entry.x-pass.dy*80,entry.y+pass.dx*80)
  bomber.heading=passHeading+2.35;bomber.nuclearBombLoaded=true;bomber.nuclearStrikeOrder=true;bomber.nuclearPassStage='ingress';bomber.nuclearPassHeading=passHeading;bomber.nuclearAim={...aim};bomber.target={...entry}

  game.update(.05)

  assert.equal(bomber.nuclearPassStage,'runway',`a bomber already beyond the ingress plane and facing away must clear forward before turning onto the locked pass (${nuclearMissionDebug(game,[bomber])})`)
  assert.ok(bomber.target&&Number.isFinite(bomber.target.x)&&Number.isFinite(bomber.target.y),'the alignment turn-in must be finite')
  assert.notDeepEqual(bomber.target,entry,'the alignment turn-in should replace the direct ingress target')
  assert.equal(bomber.nuclearPassHeading,passHeading,'the corrective turn must preserve the locked release corridor')
  assert.equal(bomber.nuclearCountdown,undefined,'turning onto the release corridor cannot start the nuclear warning')
})

test('B-2 沿轉向弧進入機體捕捉半徑且已對準時可交接進場',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true),aim={x:1000,y:1000},bomber=game.spawnUnit(0,'b2',700,1000)
  bomber.heading=0;bomber.nuclearBombLoaded=true;bomber.nuclearStrikeOrder=true;bomber.nuclearPassStage='turn';bomber.nuclearPassHeading=0;bomber.nuclearAim={...aim};bomber.target={x:950,y:1000}

  game.update(.05)

  assert.equal(bomber.nuclearPassStage,'pass',`a bomber inside the turn capture envelope and aligned with a feasible locked corridor should advance to the flyover leg (${nuclearMissionDebug(game,[bomber])})`)
  assert.ok(bomber.target&&bomber.target.x>aim.x,'turn capture should install a release waypoint beyond the blast aim')
  assert.equal(bomber.nuclearCountdown,undefined,'turn-to-ingress capture must not start the warning')
})

test('B-2 近距整補後第二次打擊不會停在轉向點耗盡續航',()=>{
  // Copy the #95 exact-SHA failure neighborhood: the accepted second strike
  // stayed at this short turn waypoint for ~86 seconds before returning.
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true),aim={x:1400,y:1200},bomber=game.spawnUnit(0,'b2',685.3,602.8),turnPoint={x:661.5,y:643.7}
  bomber.heading=-2.785;bomber.airFlightRemaining=30;bomber.nuclearBombLoaded=true;bomber.nuclearStrikeOrder=true;bomber.nuclearPassStage='turn';bomber.nuclearPassHeading=Math.atan2(aim.y-bomber.y,aim.x-bomber.x);bomber.nuclearAim={...aim};bomber.target={...turnPoint}
  const start={x:bomber.x,y:bomber.y}

  for(let tick=0;tick<240;tick++)game.update(.05)

  const displacement=Math.hypot(bomber.x-start.x,bomber.y-start.y)
  assert.ok(displacement>80,`the bomber must keep moving through its corrective turn instead of orbiting the short waypoint (${nuclearMissionDebug(game,[bomber])})`)
  assert.notEqual(bomber.airReturning,true,`the second-strike mission must not be cancelled into a return sortie (${nuclearMissionDebug(game,[bomber])})`)
  assert.equal(bomber.nuclearBombLoaded,true,'the reloaded warhead must remain loaded until the second pass begins')
})

test('玩家與 AI 對同一起點／爆心選擇相同的 B-2 初始航點與階段',()=>{
  const aim={x:1400,y:1200},start={x:700,y:600},heading=Math.atan2(aim.y-start.y,aim.x-start.x)+.4
  const playerGame=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true),playerBomber=playerGame.spawnUnit(0,'b2',start.x,start.y)
  playerBomber.heading=heading;playerBomber.nuclearBombLoaded=true
  assert.equal(playerGame.command(aim.x,aim.y,0,[playerBomber.id],'nuclear-strike'),true,'the player strike order should pass normal sortie validation')

  const aiGame=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true),enemyHq=aiGame.buildings.find(building=>building.team===1&&building.type==='hq'),aiBomber=aiGame.spawnUnit(0,'b2',start.x,start.y)
  assert.ok(enemyHq,'the AI route fixture needs an enemy main base')
  enemyHq.x=aim.x;enemyHq.y=aim.y;aiGame.aiTeams=[0]
  aiBomber.heading=heading;aiBomber.nuclearBombLoaded=true;aiBomber.targetId=enemyHq.id
  aiGame.update(.05)

  assert.equal(aiBomber.nuclearStrikeOrder,true,'AI assignment should enter the explicit nuclear route')
  assert.equal(aiBomber.nuclearPassStage,playerBomber.nuclearPassStage,'player and AI must use the same first mission stage')
  assert.equal(aiBomber.nuclearPassHeading,playerBomber.nuclearPassHeading,'player and AI must lock the same release pass heading')
  assert.deepEqual(aiBomber.target,playerBomber.target,'player and AI must use the same first mission waypoint')
  assert.deepEqual(aiBomber.nuclearAim,playerBomber.nuclearAim,'both routes must preserve the exact commanded blast point')
})

test('B-2 前向跑道進入機體捕捉半徑後安裝第二段掉頭弧',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true),aim={x:1000,y:1000},bomber=game.spawnUnit(0,'b2',480,1000),runwayEnd={x:200,y:1000}
  bomber.heading=Math.PI;bomber.nuclearBombLoaded=true;bomber.nuclearStrikeOrder=true;bomber.nuclearPassStage='runway';bomber.nuclearPassHeading=0;bomber.nuclearAim={...aim};bomber.target={...runwayEnd}

  game.update(.05)

  assert.equal(bomber.nuclearPassStage,'turn','runway capture should remain in the turn stage until the second arc is installed')
  assert.notDeepEqual(bomber.target,runwayEnd,'the physical turn-radius envelope should advance the runway endpoint without requiring an exact 24-unit waypoint hit')
  assert.equal(bomber.nuclearCountdown,undefined,'a runway endpoint cannot start the nuclear warning')
})

test('B-2 從指定爆心正上方接令仍須完成一次真正飛越才投彈',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true),aim={x:1450,y:850},bomber=game.spawnUnit(0,'b2',aim.x,aim.y)
  bomber.nuclearBombLoaded=true
  const initialHeading=bomber.heading??0
  assert.equal(game.command(aim.x,aim.y,0,[bomber.id],'nuclear-strike'),true,'the selected blast point may coincide with the bomber position')
  assert.ok(bomber.target&&(bomber.target.x-bomber.x)*Math.cos(initialHeading)+(bomber.target.y-bomber.y)*Math.sin(initialHeading)>0,'when ordered directly above the aim, ingress should begin ahead of the current nose so the pass needs one turn instead of reversing twice')
  let clearedWithoutArming=false,actualPointCrossing=false,passEntered=false,turnRunwayAtPassEntry=0,previous={x:bomber.x,y:bomber.y}
  for(let tick=0;tick<1600&&bomber.nuclearCountdown===undefined;tick++){
    game.update(.1)
    if(!passEntered&&bomber.nuclearPassStage==='pass'&&bomber.target){
      passEntered=true
      turnRunwayAtPassEntry=Math.hypot(bomber.x-aim.x,bomber.y-aim.y)
      const passHeadingDelta=Math.abs(Math.atan2(Math.sin((bomber.nuclearPassHeading??0)-(bomber.heading??0)),Math.cos((bomber.nuclearPassHeading??0)-(bomber.heading??0))))
      assert.ok(passHeadingDelta<=1.5,`the bomber must finish its reversal and align with the locked release corridor before entering pass; delta=${passHeadingDelta}`)
    }
    if(Math.hypot(bomber.x-aim.x,bomber.y-aim.y)>24){clearedWithoutArming=true;assert.equal(bomber.nuclearCountdown,undefined,'leaving the release corridor is only ingress setup; it must not start the warning')}
    const dx=bomber.x-previous.x,dy=bomber.y-previous.y,lengthSq=dx*dx+dy*dy,startAlong=(previous.x-aim.x)*dx+(previous.y-aim.y)*dy,endAlong=(bomber.x-aim.x)*dx+(bomber.y-aim.y)*dy,t=lengthSq?Math.max(0,Math.min(1,-startAlong/lengthSq)):0,closest=Math.hypot(previous.x+dx*t-aim.x,previous.y+dy*t-aim.y)
    if(startAlong<=1e-6&&endAlong>1e-6&&closest<=24)actualPointCrossing=true
    previous={x:bomber.x,y:bomber.y}
  }
  assert.equal(bomber.nuclearCountdown,NUCLEAR_COUNTDOWN_SECONDS,`the bomber should complete a pass over the commanded point before starting its warning (${nuclearMissionDebug(game,[bomber])})`)
  assert.equal(clearedWithoutArming,true,'a bomber already inside the release corridor must first reposition without arming')
  assert.ok(turnRunwayAtPassEntry>200,'the bomber must enter the pass with more than one B-2 turn radius before the release corridor')
  assert.equal(actualPointCrossing,true,'the warning must begin only on a later movement segment that actually crosses the commanded blast point')
  assert.deepEqual(bomber.nuclearAim,aim,'the pass should not alter the commanded blast point')
  assert.equal(game.events.filter(event=>event.type==='nuclear-global-alert').length,1,'one strike order should start exactly one global alert')
})

test('B-2 已在爆心後方且對準航線時直接續飛，不先折返名義進場點',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true),aim={x:1450,y:850},bomber=game.spawnUnit(0,'b2',aim.x-160,aim.y)
  bomber.heading=0
  bomber.nuclearBombLoaded=true
  const startX=bomber.x
  assert.equal(game.command(aim.x,aim.y,0,[bomber.id],'nuclear-strike'),true,'an already aligned bomber behind the aim should accept the strike')

  game.update(.1)

  assert.equal(bomber.nuclearPassStage,'pass','an aligned bomber already behind the release corridor should join the flyover pass immediately')
  assert.ok(bomber.x>startX,'the bomber should continue toward and across the aim instead of flying farther behind to the nominal ingress point')
  assert.deepEqual(bomber.nuclearAim,aim,'the pass must preserve the commanded blast point')
})

test('B-2 地圖邊界裁切飛越航點時仍依鎖定投放線判定漏投',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true),aim={x:100,y:1000},passHeading=-3*Math.PI/4,along=340,cross=320
  const pass={dx:Math.cos(passHeading),dy:Math.sin(passHeading)},normal={dx:Math.cos(passHeading+Math.PI/2),dy:Math.sin(passHeading+Math.PI/2)}
  const bomber=game.spawnUnit(0,'b2',aim.x+pass.dx*along+normal.dx*cross,aim.y+pass.dy*along+normal.dy*cross)
  bomber.heading=passHeading;bomber.nuclearBombLoaded=true;bomber.nuclearStrikeOrder=true;bomber.nuclearPassStage='pass';bomber.nuclearPassHeading=passHeading;bomber.nuclearAim={...aim}
  bomber.target={x:20,y:Math.max(20,aim.y+pass.dy*200*3)}
  assert.ok(Math.abs(Math.hypot(bomber.target.x-aim.x,bomber.target.y-aim.y)-((bomber.target.x-aim.x)*pass.dx+(bomber.target.y-aim.y)*pass.dy))>20,'the fixture must make world-edge clamping rotate the visible waypoint away from the locked release corridor')

  game.update(.05)

  assert.equal(bomber.nuclearPassStage,'pass','the bomber has not passed the locked corridor waypoint and must not spuriously restart ingress')
  assert.equal(bomber.nuclearPassHeading,passHeading,'edge recovery must preserve the selected pass direction')
  assert.equal(bomber.nuclearCountdown,undefined,'waypoint recovery cannot arm a nuclear strike without crossing the blast point')
})

test('B-2 越過投放航點但偏離走廊時重建下一次進場',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true),aim={x:1450,y:850},passHeading=0,bomber=game.spawnUnit(0,'b2',aim.x+560,aim.y+120)
  bomber.heading=passHeading;bomber.nuclearBombLoaded=true;bomber.nuclearStrikeOrder=true;bomber.nuclearPassStage='pass';bomber.nuclearPassHeading=passHeading;bomber.nuclearAim={...aim};bomber.target={x:aim.x+432,y:aim.y}
  const previousTarget={...bomber.target}

  game.update(.05)

  assert.notEqual(bomber.nuclearPassStage,'pass','a bomber that passed the release waypoint outside the corridor must return to turn/ingress recovery')
  assert.ok(bomber.target&&Number.isFinite(bomber.target.x)&&Number.isFinite(bomber.target.y),'pass recovery should install the next usable mission waypoint')
  assert.notDeepEqual(bomber.target,previousTarget,'pass recovery must not keep chasing the missed release waypoint')
  assert.equal(bomber.nuclearCountdown,undefined,'recovering a missed pass cannot start the countdown')
})

test('B-2 投放線剛好落在 tick 邊界時，下一段飛越仍會觸發核警報',()=>{
  const aim={x:100,y:100}
  assert.equal(segmentCrossesPoint({x:90,y:100},{x:100,y:100},aim,24),false,'reaching the release plane at the end of one tick is not a flyover')
  assert.equal(segmentCrossesPoint(aim,{x:110,y:100},aim,24),true,'the following tick must count after the bomber moves strictly past the point')
  assert.equal(segmentCrossesPoint({x:110,y:100},{x:120,y:100},aim,24),false,'a segment already beyond the release plane must not start a strike')
  assert.equal(segmentCrossesPoint({x:90,y:126},{x:110,y:126},aim,24),false,'a flyover 26 units outside the release corridor must not arm the strike')
})

test('B-2 近地圖邊界爆心仍選得到雙側可飛航線，角落無法越點時明確拒絕',()=>{
  const edgeGame=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true),edgeAim={x:20,y:850},edgeBomber=edgeGame.spawnUnit(0,'b2',edgeAim.x,edgeAim.y)
  edgeBomber.nuclearBombLoaded=true
  assert.equal(edgeGame.command(edgeAim.x,edgeAim.y,0,[edgeBomber.id],'nuclear-strike'),true,'a blast at the flight boundary should use a vertical or otherwise feasible pass with room on both sides')
  for(let tick=0;tick<1600&&edgeBomber.nuclearCountdown===undefined;tick++)edgeGame.update(.1)
  assert.equal(edgeBomber.nuclearCountdown,NUCLEAR_COUNTDOWN_SECONDS,`a near-edge B-2 must reach a feasible ingress side and cross the release corridor; terminal=${JSON.stringify({x:edgeBomber.x,y:edgeBomber.y,heading:edgeBomber.heading,target:edgeBomber.target,nuclearAim:edgeBomber.nuclearAim,nuclearPassStage:edgeBomber.nuclearPassStage,nuclearPassHeading:edgeBomber.nuclearPassHeading,nuclearStrikeOrder:edgeBomber.nuclearStrikeOrder,nuclearCountdown:edgeBomber.nuclearCountdown,airReturning:edgeBomber.airReturning,airFlightRemaining:edgeBomber.airFlightRemaining})}`)
  assert.deepEqual(edgeBomber.nuclearAim,edgeAim,'the edge pass must preserve the exact requested blast point')

  const cornerGame=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true),cornerBomber=cornerGame.spawnUnit(0,'b2',300,300)
  cornerBomber.nuclearBombLoaded=true
  assert.equal(cornerGame.command(20,20,0,[cornerBomber.id],'nuclear-strike'),false,'a corner blast with no pass line inside playable flight bounds must be rejected instead of leaving the bomber circling')
  assert.equal(cornerBomber.nuclearStrikeOrder,undefined,'a rejected impossible flyover must not leave a latent nuclear mission')
  assert.match(cornerGame.drainEvents().find(event=>event.type==='warning')?.message??'',/沒有足夠進場與轉向空間/,'the player should be told why the target cannot be flown over')
})

test('B-2 核打擊只有在本機成功或多人房主接受後才顯示命令回饋',async()=>{
  const source=await readFile(new URL('../src/v2/main.ts',import.meta.url),'utf8')
  const start=source.indexOf('function issueNuclearGroundStrike('),end=source.indexOf('\nfunction issueNuclearStrikeFromScreen(',start)
  assert.ok(start>=0&&end>start,'the nuclear strike input handler should remain present')
  const handler=source.slice(start,end)
  assert.match(handler,/act\(action,accepted=>\{if\(accepted\)\{feedbackAtDestination\(point\.x,point\.y,'nuclear-strike'\);movementFeedbackForSelected\(ids\)\}\}\)/,'multiplayer marker and audio must wait for the authoritative accepted callback')
  assert.match(handler,/const ok=game\.command\(point\.x,point\.y,playerTeam,ids,'nuclear-strike'\);if\(ok\)\{feedbackAtDestination\(point\.x,point\.y,'nuclear-strike'\);movementFeedbackForSelected\(ids\)\}/,'single-player marker and audio must wait for the simulation command to succeed')
})

test('永久焦土會阻擋陸軍路徑，不能以移動命令停在禁區內',()=>{
  const game=new RTSGame('jianguo')
  const unit=game.spawnUnit(0,'infantry',700,800)
  game.falloutZones.push({x:1000,y:800,radius:120})
  game.command(1300,800,0,[unit.id])
  for(let i=0;i<240;i++)game.update(.1)
  assert.ok(Math.hypot(unit.x-1000,unit.y-800)>=118,'land movement must route around the fallout zone')
  const restored=new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(game.checkpoint()),true)
  assert.deepEqual(restored.falloutZones,[{x:1000,y:800,radius:120}])
})

test('永久焦土只擋一般地面部隊，空軍與巨神兵可通過且區內部隊能脫出',()=>{
  const game=new RTSGame('jianguo')
  const fallout={x:1000,y:800,radius:120}
  game.falloutZones.push(fallout)
  const infantry=game.spawnUnit(0,'infantry',700,800)
  const aircraft=game.spawnUnit(0,'aircraft',700,800)
  const mech=game.spawnUnit(0,'giant-mech',700,800)
  const trappedInfantry=game.spawnUnit(0,'infantry',1000,800)
  assert.equal(game.command(1000,800,0,[infantry.id]),false,'普通地面部隊不得接收進入焦土的命令')
  assert.equal(game.command(1000,800,0,[aircraft.id]),true,'空軍應能接收穿越焦土的命令')
  assert.equal(game.command(1000,800,0,[mech.id]),true,'巨神兵應能接收穿越焦土的命令')
  assert.equal(game.command(1400,800,0,[trappedInfantry.id]),true,'已在焦土內的倖存地面部隊應可下令脫出')
  let aircraftCrossed=false,mechCrossed=false,infantryEscaped=false
  for(let tick=0;tick<500;tick++){
    game.update(.1)
    aircraftCrossed ||= Math.hypot(aircraft.x-fallout.x,aircraft.y-fallout.y)<fallout.radius
    mechCrossed ||= Math.hypot(mech.x-fallout.x,mech.y-fallout.y)<fallout.radius
    infantryEscaped ||= Math.hypot(trappedInfantry.x-fallout.x,trappedInfantry.y-fallout.y)>=fallout.radius
    if(aircraftCrossed&&mechCrossed&&infantryEscaped)break
  }
  assert.equal(aircraftCrossed,true,'aircraft should physically pass through the permanent fallout zone')
  assert.equal(mechCrossed,true,'giant mech should physically pass through the permanent fallout zone')
  assert.equal(infantryEscaped,true,'a surviving ground unit inside fallout should be able to leave')
})

test('一般移動與攻擊移動都要繞過重疊永久焦土，混合編隊不得部分執行',()=>{
  const game=new RTSGame('jianguo')
  game.falloutZones.push({x:1000,y:800,radius:120},{x:1080,y:800,radius:120},{x:1000,y:1200,radius:120})
  const mover=game.spawnUnit(0,'infantry',700,800),attacker=game.spawnUnit(0,'infantry',700,1200),aircraft=game.spawnUnit(0,'aircraft',700,800),trappedInOverlap=game.spawnUnit(0,'infantry',1040,800)
  assert.equal(game.command(1400,800,0,[mover.id]),true,'a ground route whose endpoint is safe should be accepted and routed around fallout')
  assert.equal(game.command(1400,1200,0,[attacker.id],'attack-move'),true,'attack-move should also route around fallout')
  assert.equal(game.command(1040,500,0,[trappedInOverlap.id]),true,'a ground unit already inside overlapping fallout should be allowed to escape toward a safe endpoint')
  assert.equal(game.command(1500,800,0,[aircraft.id]),true,'the air unit should already have an independent accepted order before the mixed order is rejected')
  game.update(.1)
  const priorOrders=[mover,aircraft].map(unit=>({id:unit.id,target:unit.target?{...unit.target}:null,targetId:unit.targetId,attackMove:unit.attackMove,route:structuredClone(game.movementRoutes.get(unit.id)??null),progress:structuredClone(game.movementProgress.get(unit.id)??null),retry:structuredClone(game.movementRetryAt.get(unit.id)??null)}))
  assert.equal(game.command(1000,800,0,[mover.id,aircraft.id]),false,'a mixed group targeting fallout should be rejected atomically')
  assert.match(game.drainEvents().find(event=>event.type==='warning')?.message??'',/整批拒絕.*任何單位都未移動.*請分開下令/,'the rejection should tell players that the mixed order did not partially issue to aircraft')
  assert.deepEqual([mover,aircraft].map(unit=>({id:unit.id,target:unit.target?{...unit.target}:null,targetId:unit.targetId,attackMove:unit.attackMove,route:structuredClone(game.movementRoutes.get(unit.id)??null),progress:structuredClone(game.movementProgress.get(unit.id)??null),retry:structuredClone(game.movementRetryAt.get(unit.id)??null)})),priorOrders,'a rejected mixed order must preserve every selected unit target, mode, route, progress, and retry state')
  let moverEntered=false,attackerEntered=false,moverReached=false,attackerReached=false,overlapEscapeReached=false
  for(let tick=0;tick<500;tick++){
    game.update(.1)
    moverEntered ||= game.falloutZones.some(zone=>Math.hypot(mover.x-zone.x,mover.y-zone.y)<zone.radius-2)
    attackerEntered ||= game.falloutZones.some(zone=>Math.hypot(attacker.x-zone.x,attacker.y-zone.y)<zone.radius-2)
    moverReached ||= Math.hypot(mover.x-1400,mover.y-800)<70
    attackerReached ||= Math.hypot(attacker.x-1400,attacker.y-1200)<70
    overlapEscapeReached ||= game.falloutZones.every(zone=>Math.hypot(trappedInOverlap.x-zone.x,trappedInOverlap.y-zone.y)>=zone.radius)
    if(moverReached&&attackerReached&&overlapEscapeReached)break
  }
  assert.equal(moverEntered,false,'normal ground movement must never cut through overlapping fallout')
  assert.equal(attackerEntered,false,'attack-move must never cut through fallout')
  assert.equal(moverReached,true,'normal ground movement should reach the safe destination around fallout')
  assert.equal(attackerReached,true,'attack-move should reach the safe destination around fallout')
  assert.equal(overlapEscapeReached,true,'a unit trapped in two intersecting fallout zones should be able to leave their combined footprint')
})

test('焦土路徑平滑以精確線段相交檢查補足取樣間隙',async()=>{
  const source=await readFile(new URL('../src/v2/sim.ts',import.meta.url),'utf8')
  const start=source.indexOf('const clearDirectSegment=(from:Point,to:Point)=>{'),end=source.indexOf('\n    const shipProbeDistance=',start)
  assert.ok(start>=0&&end>start,'movement route smoothing should keep a shared direct-segment validator')
  const validator=source.slice(start,end)
  assert.match(validator,/segmentDistance\(zone,from,to\)<zone\.radius/,'a shallow ground route crossing must not slip between 24-unit terrain samples')
  assert.match(validator,/!containing\.includes\(zone\)/,'units already trapped in fallout must retain their escape route instead of becoming permanently blocked')
})

test('核災焦土將普通地面單位轉成失控變種，空軍與巨神兵保持例外',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
  game.units=[]
  const infantry=game.spawnUnit(0,'infantry',900,800),worker=game.spawnUnit(1,'worker',920,800),aircraft=game.spawnUnit(0,'aircraft',940,800),mech=game.spawnUnit(1,'giant-mech',960,800)
  const populationBefore=game.population(0)
  game.selected.add(infantry.id)
  game.falloutZones.push({x:930,y:800,radius:100})
  game.update(.05)
  assert.equal(infantry.mutated,true,'地面部隊進入焦土後應轉化')
  assert.equal(worker.mutated,true,'工人也屬於會轉化的普通地面單位')
  assert.equal(infantry.type,'cavalry','失控變種使用戰鬥單位狀態')
  assert.equal(infantry.team,0,'來源席位標籤保留供同步和事件追蹤')
  assert.equal(game.selected.has(infantry.id),false,'轉化時必須清除玩家選取')
  assert.equal(aircraft.mutated,undefined,'空軍是核災區通行例外')
  assert.equal(mech.mutated,undefined,'巨神兵是核災區通行例外')
  assert.ok(game.population(0)<populationBefore,'失控變種不得繼續占用原陣營人口')
  assert.match(game.drainEvents().find(event=>event.type==='warning')?.message??'',/變種.*失去控制/,'原陣營應收到失控警告')
})

test('原陣營主城淘汰時已轉化的變種仍留在戰場',()=>{
  const game=new RTSGame('jianguo','guoyu',false,3,[],undefined,'lowland','easy',true)
  game.units=[]
  const mutant=game.spawnUnit(0,'cavalry',900,800),hq=game.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(hq,'the source team should have a headquarters')
  mutant.mutated=true
  assert.equal(game.surrender(0),true,'the source faction should be eliminated through its normal surrender path')
  game.update(.05)
  assert.equal(game.buildings.some(building=>building.team===0&&building.type==='hq'),false,'the source HQ should be removed')
  assert.equal(game.units.some(unit=>unit.id===mutant.id&&unit.mutated),true,'mutants are hostile creatures and must survive source-team cleanup')
  assert.equal(game.winner,null,'one eliminated faction must not end a three-sided battle while two HQs remain')
})

test('變種可攻擊空中與海上目標，原隊友也能反擊變種',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
  game.units=[]
  const airMutant=game.spawnUnit(0,'cavalry',700,700),airTarget=game.spawnUnit(1,'aircraft',820,700),seaMutant=game.spawnUnit(0,'cavalry',1500,1300),seaTarget=game.spawnUnit(1,'warship',1620,1300),formerAlly=game.spawnUnit(0,'infantry',2200,900),mutant=game.spawnUnit(0,'cavalry',2224,900)
  for(const unit of [airMutant,seaMutant,mutant])unit.mutated=true
  airMutant.targetId=airTarget.id;seaMutant.targetId=seaTarget.id;formerAlly.targetId=mutant.id
  const airHp=airTarget.hp,seaHp=seaTarget.hp,mutantHp=mutant.hp
  game.update(.1)
  assert.ok(airTarget.hp<airHp,'a mutant should be able to attack an aircraft within its attack radius')
  assert.ok(seaTarget.hp<seaHp,'a mutant should be able to attack a ship within its attack radius')
  assert.ok(mutant.hp<mutantHp,'the former ally should be able to target and damage the mutant')
})

test('變種不會追逐攻擊距離外的海空目標而忽略可達地面敵人',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
  game.units=[]
  const mutant=game.spawnUnit(0,'cavalry',1000,900),ship=game.spawnUnit(1,'warship',1250,900),infantry=game.spawnUnit(1,'infantry',1300,900)
  mutant.mutated=true
  const scanTick=Array.from({length:20},(_,index)=>index+1).find(tick=>tick%4===0&&(tick+mutant.id)%5===0)
  assert.ok(scanTick,'the deterministic mutant scan should share a tick with the regular combat retarget cadence for this regression')
  game.tick=scanTick-1
  game.update(.05)
  assert.equal(mutant.targetId,infantry.id,'a sea target outside mutant attack reach should not distract it from a reachable land enemy')
  assert.notEqual(mutant.targetId,ship.id)
})

test('變種只會追蹤感知範圍內的地面單位與建築',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
  game.units=[]
  const mutant=game.spawnUnit(0,'cavalry',1000,900)
  game.spawnUnit(1,'infantry',1510,900)
  game.spawnBuilding(1,'outpost',1600,900,true)
  mutant.mutated=true
  const scanTick=Array.from({length:20},(_,index)=>index+1).find(tick=>(tick+mutant.id)%5===0)
  assert.ok(scanTick,'the mutant must receive a deterministic target scan during the regression')
  game.tick=scanTick-1
  game.update(.05)
  assert.equal(mutant.targetId,null,'far targets must not make a mutant reveal hidden locations by chasing across the map')
})

test('變種圖集只清除紅色 matte 與貼近透明底的亮黃色邊緣',()=>{
  const pixels=new Uint8ClampedArray(5*5*4)
  const set=(x,y,color)=>pixels.set(color,(y*5+x)*4)
  for(let y=0;y<5;y++)for(let x=0;x<5;x++)set(x,y,[90,100,110,255])
  set(0,1,[0,0,0,0]);set(0,2,[0,0,0,0]);set(1,2,[245,190,20,255]);set(2,2,[190,150,55,255]);set(3,2,[245,25,15,255]);set(4,2,[0,0,0,0])
  const cleaned=cleanKeyColorMattePixels(pixels,5,5)
  assert.equal(cleaned[(2*5+1)*4+3],0,'a bright warm pixel touching multiple transparent pixels should be removed as edge matte')
  assert.equal(cleaned[(2*5+2)*4+3],255,'interior bronze detail must remain opaque')
  assert.equal(cleaned[(2*5+3)*4+3],0,'strong red matte should still be removed')
  assert.equal(pixels[(2*5+1)*4+3],255,'source atlas pixels must remain unchanged')
})

test('核警報期間的截擊機可在來襲路線上擊落 B-2 並迫使核彈於墜落點引爆',()=>{
  const factions=['jianguo','guoyu','shiyou'],maps=['strait','lowland','isles']
  for(const mapId of maps)for(const attackerFaction of factions)for(const defenderFaction of factions){
    const game=new RTSGame(attackerFaction,defenderFaction,false,2,[],[0,1],mapId,'easy',true)
    game.spawnBuilding(0,'airfield',500,850,true)
    const bomber=game.spawnUnit(0,'b2',1200,850)
    bomber.nuclearBombLoaded=true
    const target={x:1550,y:850}
    const accepted=game.command(target.x,target.y,0,[bomber.id],'nuclear-strike')
    const interceptors=Array.from({length:4},(_,index)=>game.spawnUnit(1,'interceptor',1050+index*12,820))
    for(let tick=0;tick<20*30&&!game.events.some(event=>event.type==='nuclear-warning');tick++)game.update(.05)
    const context=`${mapId}/${attackerFaction}/${defenderFaction}`
    const missionState=JSON.stringify({accepted,hp:Number(bomber.hp.toFixed(1)),x:Number(bomber.x.toFixed(1)),y:Number(bomber.y.toFixed(1)),heading:Number((bomber.heading??0).toFixed(3)),countdown:bomber.nuclearCountdown??null,passStage:bomber.nuclearPassStage??null,aim:bomber.nuclearAim??null,strikeOrder:bomber.nuclearStrikeOrder===true,airReturning:bomber.airReturning===true,flightRemaining:Number((bomber.airFlightRemaining??0).toFixed(1)),events:game.events.map(event=>({type:event.type,team:event.team,x:event.x,y:event.y}))})
    assert.equal(accepted,true,`${context}: the configured B-2 strike should be accepted: ${missionState}`)
    assert.ok(game.events.some(event=>event.type==='nuclear-warning'&&event.team===1),`${context}: defenders should receive time to intercept: ${missionState}`)
    for(const interceptor of interceptors)interceptor.targetId=bomber.id
    for(let tick=0;tick<200&&bomber.hp>0;tick++)game.update(.05)
    assert.equal(bomber.hp<=0,true,`${context}: four nearby interceptors should down the B-2 during the warning: ${missionState}`)
    assert.ok(target.hp>0,`${context}: the defended target should survive when the bomber is brought down away from it`)
    const crash=game.events.find(event=>event.type==='nuclear-explosion')
    assert.ok(crash&&Math.hypot(crash.x-1550,crash.y-850)>260,`${context}: the loaded bomber should detonate at its crash site, not at the intended target`)
    assert.deepEqual(game.nuclearShockZones.map(({x,y,radius,duration})=>({x,y,radius,duration})),[{x:crash.x,y:crash.y,radius:NUCLEAR_SHOCK_RADIUS,duration:NUCLEAR_SHOCK_DURATION}],`${context}: intercepted bombs should also create the broad temporary shock at the crash site`)
  }
})

test('AI 收到投彈前核偵測會按地圖、難度與勢力派附近截擊機攔截 B-2',()=>{
  const factions=['jianguo','guoyu','shiyou'],maps=['strait','lowland','isles'],difficulties=['easy','standard','hard']
  for(const mapId of maps)for(const attackerFaction of factions)for(const defenderFaction of factions)for(const difficulty of difficulties){
    const game=new RTSGame(attackerFaction,defenderFaction,true,2,[1],[0,1],mapId,difficulty,true)
    game.era[0]=4
    game.spawnBuilding(0,'airfield',500,850,true)
    const bomber=game.spawnUnit(0,'b2',1200,850)
    bomber.nuclearBombLoaded=true
    const target=game.spawnBuilding(1,'tower',1550,850,true)
    const accepted=game.command(target.x,target.y,0,[bomber.id],'nuclear-strike')
    const interceptors=Array.from({length:4},(_,index)=>game.spawnUnit(1,'interceptor',1050+index*12,820))
    const antiAirVehicles=Array.from({length:difficulty==='hard'?2:0},(_,index)=>game.spawnUnit(1,'aa-vehicle',1430+index*16,880))
    const defenders=[...interceptors,...antiAirVehicles]
    game.update(.05)
    const detectedBeforeCountdown=game.events.some(event=>event.type==='nuclear-detected'&&event.team===1)&&bomber.nuclearCountdown===undefined
    const earlyAssignments=defenders.every(unit=>unit.targetId===bomber.id)
    game.update(.05)
    const earlyInterception=game.projectiles.some(projectile=>projectile.targetId===bomber.id&&projectile.type==='interceptor')
    updateUntilNuclearWarnings(game,[bomber])
    const context=`${mapId}/${attackerFaction}/${defenderFaction}/${difficulty}`
    const missionState=JSON.stringify({accepted,hp:Number(bomber.hp.toFixed(1)),x:Number(bomber.x.toFixed(1)),y:Number(bomber.y.toFixed(1)),heading:Number((bomber.heading??0).toFixed(3)),countdown:bomber.nuclearCountdown??null,passStage:bomber.nuclearPassStage??null,aim:bomber.nuclearAim??null,strikeOrder:bomber.nuclearStrikeOrder===true,airReturning:bomber.airReturning===true,flightRemaining:Number((bomber.airFlightRemaining??0).toFixed(1)),events:game.events.map(event=>({type:event.type,team:event.team,x:event.x,y:event.y}))})
    assert.equal(accepted,true,`${context}: the configured B-2 strike should be accepted: ${missionState}`)
    assert.equal(detectedBeforeCountdown,true,`${context}: the target alliance should receive early route detection before the release countdown: ${missionState}`)
    assert.equal(earlyAssignments,true,`${context}: AI should assign nearby interceptors and anti-air vehicles while the B-2 is still on its ingress route: ${missionState}`)
    assert.equal(earlyInterception,true,`${context}: a nearby interceptor should be allowed to fire as soon as the B-2 route is detected, before the release countdown: ${missionState}`)
    for(let tick=0;tick<200&&bomber.hp>0;tick++)game.update(.05)
    assert.equal(bomber.hp<=0,true,`${context}: AI interceptors should shoot down the bomber inside the warning window`)
    const explosion=game.events.find(event=>event.type==='nuclear-explosion')
    assert.ok(explosion&&Math.hypot(explosion.x-target.x,explosion.y-target.y)>260,`${context}: the defended target should survive and the bomb should detonate at the intercept point (${nuclearMissionDebug(game,[bomber])},targetHp=${target.hp},explosion=${JSON.stringify(explosion??null)})`)
  }
})

test('AI B-2 指派核目標後使用越點航線並在倒數前通知目標席位',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'lowland','standard',true)
  game.era[1]=4
  game.spawnBuilding(1,'airfield',1800,850,true)
  const bomber=game.spawnUnit(1,'b2',1500,850)
  bomber.heading=0
  bomber.nuclearBombLoaded=true
  bomber.nuclearDefenseGroupCommitted=true
  const target=game.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(target,'the opposing headquarters should be present')
  bomber.targetId=target.id
  game.update(.05)
  assert.equal(bomber.nuclearStrikeOrder,true,'AI target acquisition should promote the B-2 into its explicit nuclear mission')
  assert.deepEqual(bomber.nuclearAim,{x:target.x,y:target.y},'the target building position should be saved as the requested blast point')
  assert.ok(['turn','ingress','pass'].includes(bomber.nuclearPassStage),`AI B-2 should use the shared pass controller, stage=${bomber.nuclearPassStage}`)
  assert.ok(Number.isFinite(bomber.nuclearPassHeading),'the AI strike must lock a pass direction before it starts turning')
  assert.ok(bomber.target&&Number.isFinite(bomber.target.x)&&Number.isFinite(bomber.target.y),'AI target assignment must produce a finite turn or ingress waypoint')
  assert.equal(bomber.targetId,null,'the building id should be replaced by the controlled flyover route')
  assert.equal(bomber.nuclearDefenseGroupCommitted,undefined,'a fresh AI nuclear order must not inherit a previous defense-group commitment')
  assert.ok(game.events.some(event=>event.type==='nuclear-detected'&&event.team===target.team&&event.x===target.x&&event.y===target.y),'the target alliance should be warned while countdown has not started')
  assert.equal(bomber.nuclearCountdown,undefined,'the strike must not start its fifteen-second countdown before crossing the release corridor')
  const restored=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'lowland','standard',true)
  assert.equal(restored.restoreCheckpoint(game.checkpoint()),true,'the AI turn/ingress/pass mission should survive checkpoint restore')
  const restoredBomber=restored.units.find(unit=>unit.id===bomber.id)
  assert.equal(restoredBomber?.nuclearStrikeOrder,true,'restored AI strike should remain armed')
  assert.equal(restoredBomber?.nuclearPassStage,bomber.nuclearPassStage,'restored mission should preserve the same flyover stage')
  assert.equal(restoredBomber?.nuclearPassHeading,bomber.nuclearPassHeading,'restored mission should preserve the chosen release direction')
})

test('AI 總攻不會覆寫核航線，遺失航點時按保存階段恢復',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'lowland','standard',true)
  game.era[1]=4;game.time=1000
  const target=game.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(target,'the AI nuclear mission needs an enemy headquarters')
  const bomber=game.spawnUnit(1,'b2',1400,850)
  bomber.nuclearBombLoaded=true;bomber.nuclearStrikeOrder=true;bomber.nuclearAim={x:target.x,y:target.y};bomber.nuclearTargetTeam=0;bomber.nuclearPassStage='turn';bomber.nuclearPassHeading=0
  // Recreate the stranded state from the Isles long match: a later assault
  // pass wrote the HQ id after its nuclear waypoint had already been cleared.
  bomber.target=null;bomber.targetId=target.id

  game.aiTurn(1)

  assert.equal(bomber.targetId,null,'an active nuclear pass must not retain the general HQ attack target')
  assert.ok(bomber.target&&Number.isFinite(bomber.target.x)&&Number.isFinite(bomber.target.y),'the saved turn stage should restore a usable waypoint')
  assert.equal(bomber.nuclearPassStage,'turn','recovering an AI waypoint should preserve the committed mission stage')
  assert.deepEqual(bomber.nuclearAim,{x:target.x,y:target.y},'recovery must preserve the original commanded blast point')
})

test('B-2 核打擊可飛越爆心正下方的目標建築再開始倒數',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
  game.spawnBuilding(0,'airfield',500,850,true)
  const bomber=game.spawnUnit(0,'b2',1200,850)
  bomber.nuclearBombLoaded=true
  const target=game.spawnBuilding(1,'tower',1550,850,true)
  assert.equal(game.command(target.x,target.y,0,[bomber.id],'nuclear-strike'),true)
  for(let tick=0;tick<20*30&&bomber.nuclearCountdown===undefined;tick++)game.update(.05)
  assert.equal(bomber.nuclearCountdown,NUCLEAR_COUNTDOWN_SECONDS,`the countdown should begin only after the B-2 crosses the commanded blast point (${nuclearMissionDebug(game,[bomber])})`)
  assert.deepEqual(bomber.nuclearAim,{x:target.x,y:target.y},'the building center should remain the commanded blast point')
})

test('B-2 抵達轉向點後仍沿下令時鎖定的方向飛越爆心',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
  const bomber=game.spawnUnit(0,'b2',1200,850)
  bomber.heading=0
  bomber.nuclearBombLoaded=true
  const target=game.spawnBuilding(1,'tower',1550,850,true)
  assert.equal(game.command(target.x,target.y,0,[bomber.id],'nuclear-strike'),true)
  const lockedHeading=bomber.nuclearPassHeading
  assert.ok(Number.isFinite(lockedHeading),'command should lock the selected eastbound pass')
  for(let tick=0;tick<20*30&&bomber.nuclearCountdown===undefined;tick++)game.update(.05)
  assert.equal(bomber.nuclearCountdown,NUCLEAR_COUNTDOWN_SECONDS,`B-2 should complete the selected release pass (${nuclearMissionDebug(game,[bomber])})`)
  assert.equal(bomber.nuclearAim.x,target.x)
  assert.equal(bomber.nuclearAim.y,target.y)
  assert.equal(bomber.nuclearPassHeading,lockedHeading,'the pass direction should remain locked while the bomber clears its own blast radius')
  for(let tick=0;tick<20*5&&bomber.nuclearPassHeading!==undefined;tick++)game.update(.05)
  assert.equal(bomber.nuclearCountdown>0,true,'the bomber should still be in its warning window after leaving the release corridor')
  assert.equal(bomber.nuclearPassHeading,undefined,'the pass direction should clear once the bomber is safely outside the blast radius')
  assert.ok(Math.hypot(bomber.x-bomber.nuclearAim.x,bomber.y-bomber.nuclearAim.y)>NUCLEAR_LETHAL_RADIUS,'the egress heading must not clear before the bomber exits the lethal radius')
})

test('AI B-2 返航整補期間不會把待辦目標轉成核打擊航線',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'lowland','standard',true)
  game.era[1]=4
  game.spawnBuilding(1,'airfield',1800,850,true)
  const bomber=game.spawnUnit(1,'b2',1500,850),target=game.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(target,'the opposing headquarters should be present')
  bomber.nuclearBombLoaded=true;bomber.airReturning=true;bomber.targetId=target.id

  game.update(.05)

  assert.equal(bomber.nuclearStrikeOrder,undefined,'a returning bomber must finish its current sortie service before starting a new nuclear route')
  assert.equal(bomber.nuclearPassStage,undefined,'return service must not leave a half-initialized flyover stage')
})

test('B-2 到達轉向點後沿機頭方向固定進場線，不以側向偏移改寫投放航線',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
  const bomber=game.spawnUnit(0,'b2',800,1000)
  bomber.heading=0
  bomber.nuclearBombLoaded=true
  bomber.nuclearStrikeOrder=true
  bomber.nuclearPassStage='turn'
  bomber.nuclearAim={x:1500,y:900}
  bomber.target={x:bomber.x,y:bomber.y}

  game.update(.05)

  assert.equal(bomber.nuclearPassStage,'ingress','finishing the turn must establish a separate ingress waypoint before the release pass')
  assert.ok(bomber.target,'the selected ingress line must remain represented by its entry waypoint')
  assert.ok(Math.abs(bomber.target.y-900)<1e-6,`the entry should preserve the eastbound nose direction instead of following the offset aircraft-to-aim diagonal; target=${JSON.stringify(bomber.target)}`)
  assert.ok(bomber.target.x< bomber.nuclearAim.x,'the ingress point must remain behind the commanded blast point')
  assert.equal(bomber.nuclearCountdown,undefined,'choosing the ingress line must not start the countdown before a real flyover')
})

test('核警報中的截擊機在衝擊區會補償減速並維持正常巡航速度',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true)
  const interceptor=game.spawnUnit(0,'interceptor',1200,850),bomber=game.spawnUnit(1,'b2',1800,850)
  interceptor.targetId=bomber.id;interceptor.attackTimer=1
  bomber.nuclearBombLoaded=true;bomber.nuclearCountdown=NUCLEAR_COUNTDOWN_SECONDS;bomber.nuclearAim={x:1850,y:850}
  game.units=[interceptor,bomber]
  game.nuclearShockZones.push({x:interceptor.x,y:interceptor.y,radius:NUCLEAR_SHOCK_RADIUS,remaining:10,duration:NUCLEAR_SHOCK_DURATION})
  const before={x:interceptor.x,y:interceptor.y}
  game.update(.05)
  const movement=Math.hypot(interceptor.x-before.x,interceptor.y-before.y)
  assert.ok(movement>=UNIT.interceptor.speed*1.4*.05-.05,`urgent interception inside fallout should retain baseline cruise speed, moved ${movement}`)
  assert.ok(Math.abs(interceptor.attackTimer-.95)<1e-8,`urgent interception inside fallout should retain baseline attack cadence, timer ${interceptor.attackTimer}`)
})

test('核警報中的截擊機進入固定翼攻擊盤旋後仍維持攔截加速',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true)
  const interceptor=game.spawnUnit(0,'interceptor',1200,850),bomber=game.spawnUnit(1,'b2',1490,850)
  interceptor.targetId=bomber.id
  bomber.nuclearBombLoaded=true;bomber.nuclearStrikeOrder=true;bomber.nuclearPassStage='pass';bomber.nuclearPassHeading=0;bomber.nuclearAim={x:1550,y:850};bomber.target={x:1800,y:850}
  game.units=[interceptor,bomber]
  const before={x:interceptor.x,y:interceptor.y}

  game.update(.05)

  const movement=Math.hypot(interceptor.x-before.x,interceptor.y-before.y)
  assert.ok(movement>=UNIT.interceptor.speed*1.4*.05-.05,`fixed-wing nuclear interception orbit should use the same 1.4 speed multiplier as direct pursuit, moved ${movement}`)
})

test('AI 六架守衛截擊機會在十五秒倒數內追出守衛範圍擊落 B-2',()=>{
  for(const mapId of ['strait','lowland','isles']){
    const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],mapId,'standard',true)
    game.era[0]=4
    game.spawnBuilding(0,'airfield',500,850,true)
    const bomber=game.spawnUnit(0,'b2',1200,850)
    bomber.nuclearBombLoaded=true
    const target=game.spawnBuilding(1,'tower',1550,850,true)
    game.command(target.x,target.y,0,[bomber.id],'nuclear-strike')
    const post={x:1000,y:850}
    const defenders=Array.from({length:6},(_,index)=>{
      const unit=game.spawnUnit(1,'interceptor',post.x+index*12,post.y)
      unit.guardPoint={...post}
      return unit
    })
    updateUntilNuclearWarnings(game,[bomber])
    assert.equal(bomber.nuclearCountdown,NUCLEAR_COUNTDOWN_SECONDS,`${mapId}: B-2 should start a fifteen-second countdown (${nuclearMissionDebug(game,[bomber])})`)
    assert.ok(defenders.every(unit=>unit.targetId===bomber.id),`${mapId}: each assigned defender must retain its target outside the post radius (${JSON.stringify(defenders.map(unit=>({id:unit.id,x:Math.round(unit.x),y:Math.round(unit.y),targetId:unit.targetId,reservation:unit.nuclearDefenseTargetId,reservationUntil:unit.nuclearDefenseTargetUntil,guardPoint:unit.guardPoint??null})))}; ${nuclearMissionDebug(game,[bomber])})`)
    for(let tick=0;tick<200&&bomber.hp>0;tick++)game.update(.05)
    assert.ok(bomber.hp<=0,`${mapId}: six interceptors outside the guard radius should destroy the B-2 before detonation`)
    assert.ok(target.hp>0,`${mapId}: target should survive the interception`)
  }
})

test('AI 六架截擊機從航線偵測起便可攔截三張地圖全距離的 B-2',()=>{
  const distances=[150,300,600,900,1200,1500,1700,1900,2100,2300]
  for(const mapId of ['strait','lowland','isles'])for(const distance of distances){
    const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],mapId,'standard',true)
    game.era[0]=4
    game.spawnBuilding(0,'airfield',500,850,true)
    const bomber=game.spawnUnit(0,'b2',2600,850)
    bomber.nuclearBombLoaded=true
    const target=game.spawnBuilding(1,'tower',2624,850,true)
    game.command(target.x,target.y,0,[bomber.id],'nuclear-strike')
    const post={x:2600-distance,y:850}
    const defenders=Array.from({length:6},(_,index)=>game.spawnUnit(1,'interceptor',post.x+index*10,post.y))
    updateUntilNuclearWarnings(game,[bomber])
    assert.ok(bomber.hp<=0||bomber.nuclearCountdown===NUCLEAR_COUNTDOWN_SECONDS,`${mapId}/${distance}: interception may destroy the bomber before release, otherwise it must enter the normal fifteen-second warning: ${JSON.stringify({hp:bomber.hp,countdown:bomber.nuclearCountdown,stage:bomber.nuclearPassStage,target:bomber.target,defenders:defenders.map(unit=>({id:unit.id,targetId:unit.targetId}))})}`)
    assert.equal(defenders.filter(unit=>unit.targetId===bomber.id).length,6,`${mapId}/${distance}: AI should assign six interceptors`)
    for(let tick=0;tick<205&&bomber.hp>0;tick++)game.update(.05)
    assert.ok(bomber.hp<=0,`${mapId}/${distance}: AI group should shoot down the bomber before detonation`)
    assert.ok(target.hp>0,`${mapId}/${distance}: the protected target should survive the intercepted bomb`)
  }
})

test('全圖距離 B-2 攔截的十五秒警報與截擊加速可由 replay 重現',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  game.era[0]=4
  game.spawnBuilding(0,'airfield',500,850,true)
  const bomber=game.spawnUnit(0,'b2',2600,850);bomber.nuclearBombLoaded=true
  const target=game.spawnBuilding(1,'tower',2624,850,true)
  const defenders=Array.from({length:6},(_,index)=>game.spawnUnit(1,'interceptor',300+index*10,850))
  game.replayStart=game.checkpoint()
  assert.equal(game.command(target.x,target.y,0,[bomber.id],'nuclear-strike'),true)
  for(let tick=0;tick<205&&bomber.hp>0;tick++){game.update(.05);game.drainEvents()}
  assert.ok(bomber.hp<=0&&target.hp>0,'full-distance interception should destroy the B-2 and preserve its target')
  assert.ok(defenders.every(unit=>unit.targetId===bomber.id),'AI should commit the full interception group')
  const replay=loadReplay(JSON.parse(JSON.stringify(game.replayData())))
  assert.ok(replay,'the full-distance interception replay should load')
  const replayEvents=[]
  for(let tick=0;tick<240&&!replay.replayComplete;tick++){replay.update(.05);replayEvents.push(...replay.drainEvents())}
  replay.drainEvents()
  assert.equal(replay.replayComplete,true,'replay should reach the same terminal tick')
  assert.equal(replay.replayVerified,true,'temporary interceptor speed and the fifteen-second countdown should preserve the final hash')
  assert.equal(replayEvents.filter(event=>event.type==='nuclear-explosion').length,1,'replay should reproduce exactly one interception explosion')
})

test('AI 收到第二個 B-2 核警報時不會抽走已出動攔截第一架的兵力',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  game.era[0]=4
  game.spawnBuilding(0,'airfield',500,850,true)
  const first=game.spawnUnit(0,'b2',1400,850),second=game.spawnUnit(0,'b2',1200,1050)
  // This case measures interceptor reservations, not time-to-kill. Keep both
  // bombers alive long enough to establish their warning windows; early
  // interception is covered separately by the pre-release interception cases.
  first.hp=first.maxHp=1e6;second.hp=second.maxHp=1e6
  first.nuclearBombLoaded=true;second.nuclearBombLoaded=true
  const firstTarget=game.spawnBuilding(1,'tower',1550,850,true),secondTarget=game.spawnBuilding(1,'tower',1550,830,true)
  faceB2Target(first,firstTarget)
  game.command(firstTarget.x,firstTarget.y,0,[first.id],'nuclear-strike')
  const defenders=Array.from({length:6},(_,index)=>game.spawnUnit(1,'interceptor',1410+index*10,830))
  updateUntilNuclearWarnings(game,[first])
  assert.equal(first.nuclearCountdown,NUCLEAR_COUNTDOWN_SECONDS,`first bomber should trigger its normal fifteen-second warning (${nuclearMissionDebug(game,[first,second])})`)
  assert.ok(defenders.every(unit=>unit.targetId===first.id),'first warning should assign the full interceptor group')
  second.x=1400;second.y=830;faceB2Target(second,secondTarget)
  game.command(secondTarget.x,secondTarget.y,0,[second.id],'nuclear-strike')
  updateUntilNuclearWarnings(game,[second])
  assert.equal(second.nuclearCountdown,NUCLEAR_COUNTDOWN_SECONDS,`second bomber should trigger a separate warning while the first is active (${nuclearMissionDebug(game,[first,second])})`)
  assert.equal(game.events.filter(event=>event.type==='nuclear-warning').length,2,'both incoming bombs should be announced')
  assert.ok(defenders.every(unit=>unit.targetId===first.id),'second warning should not pull the first interceptor group off its active target')
  first.hp=0
  game.aiRespondToNuclearWarning(1,.05)
  assert.ok(defenders.every(unit=>unit.targetId===second.id),'once the first B-2 is neutralized, its stale reservation should release immediately and let the group answer the live second warning')
})

test('AI 有十二架截擊機時會分組並在全圖攔截兩架同時來襲的 B-2',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  game.era[0]=4
  game.spawnBuilding(0,'airfield',500,850,true)
  const first=game.spawnUnit(0,'b2',700,850),second=game.spawnUnit(0,'b2',2400,850)
  first.nuclearBombLoaded=true;second.nuclearBombLoaded=true
  const firstTarget=game.spawnBuilding(1,'tower',1200,850,true),secondTarget=game.spawnBuilding(1,'tower',1900,850,true)
  game.command(firstTarget.x,firstTarget.y,0,[first.id],'nuclear-strike');game.command(secondTarget.x,secondTarget.y,0,[second.id],'nuclear-strike')
  const defenders=Array.from({length:12},(_,index)=>game.spawnUnit(1,'interceptor',index<6?900+(index%6)*10:2190+(index%6)*10,850))
  updateUntilNuclearWarnings(game,[first,second])
  assert.equal(first.nuclearCountdown,NUCLEAR_COUNTDOWN_SECONDS)
  assert.equal(second.nuclearCountdown,NUCLEAR_COUNTDOWN_SECONDS)
  const assignmentDebug=JSON.stringify({bombers:nuclearMissionDebug(game,[first,second]),defenders:defenders.map(unit=>({id:unit.id,x:Math.round(unit.x),y:Math.round(unit.y),targetId:unit.targetId,reservation:unit.nuclearDefenseTargetId,reservationUntil:unit.nuclearDefenseTargetUntil,guardPoint:unit.guardPoint??null})),reachability:game.nuclearReachabilityDiagnosticSnapshot()})
  assert.ok(defenders.slice(0,6).every(unit=>unit.targetId===first.id),`first bomber should receive one six-interceptor group (${assignmentDebug})`)
  assert.ok(defenders.slice(6).every(unit=>unit.targetId===second.id),`second bomber should receive the reserve group (${assignmentDebug})`)
  for(let tick=0;tick<205&&(first.hp>0||second.hp>0);tick++)game.update(.05)
  assert.ok(first.hp<=0&&second.hp<=0,'six interceptors should destroy each bomber before either target detonates')
  assert.equal(game.events.filter(event=>event.type==='nuclear-explosion').length,2,'both loaded B-2s should detonate at their separate interception sites')
})

test('核警報目標隊伍尚未寫入時低續航截擊機仍保留當前攔截任務',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  game.era[0]=4
  game.spawnBuilding(1,'airfield',500,850,true)
  game.spawnBuilding(1,'hq',1850,850,true)
  const bomber=game.spawnUnit(0,'b2',1400,850)
  bomber.nuclearBombLoaded=true;bomber.nuclearStrikeOrder=true;bomber.nuclearPassStage='pass';bomber.nuclearPassHeading=0;bomber.nuclearAim={x:1850,y:850};bomber.target={x:2200,y:850}
  const interceptor=game.spawnUnit(1,'interceptor',1100,850)
  interceptor.targetId=bomber.id;interceptor.nuclearDefenseTargetId=bomber.id;interceptor.nuclearDefenseTargetUntil=30;interceptor.airFlightRemaining=1

  game.update(.05)

  assert.equal(interceptor.airReturning,undefined,'ordinary fuel reserve must not recall a defender while its assigned B-2 still carries a live nuclear strike')
  assert.equal(interceptor.targetId,bomber.id,'the interceptor should retain its committed threat target')
  assert.equal(bomber.nuclearCountdown,undefined,'the test must cover the pre-release route alert rather than a started countdown')
  assert.equal(bomber.nuclearTargetTeam,undefined,'the fallback threat-team inference must work before the B-2 stores its warning recipient')
})

test('AI 重整核防哨位時保留尚未投彈的 B-2 攔截目標',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[1],[0,1],'strait','standard',true)
  game.era[1]=4;game.technologies[1].push('strategic-nuclear-weapons')
  game.spawnBuilding(1,'airfield',WORLD.width-500,850,true)
  const bomber=game.spawnUnit(0,'b2',500,850)
  bomber.nuclearBombLoaded=true;bomber.nuclearStrikeOrder=true;bomber.nuclearPassStage='ingress';bomber.nuclearPassHeading=0;bomber.nuclearAim={x:WORLD.width-600,y:850};bomber.target={x:900,y:850}
  const interceptor=game.spawnUnit(1,'interceptor',WORLD.width-550,850)
  interceptor.guardPoint={x:WORLD.width-430,y:950};interceptor.targetId=bomber.id;interceptor.nuclearDefenseTargetId=bomber.id;interceptor.nuclearDefenseTargetUntil=30

  game.aiTurn(1)

  assert.equal(interceptor.targetId,bomber.id,'a pre-release B-2 nuclear strike is still an active defense target during AI post assignment')
  assert.equal(interceptor.nuclearDefenseTargetId,bomber.id,'reassigning the defensive post must preserve the existing nuclear reservation')
})

test('新核警報指派會讓正在返航整補的截擊機恢復攔截',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  game.spawnBuilding(1,'airfield',500,850,true)
  game.spawnBuilding(1,'hq',1850,850,true)
  const bomber=game.spawnUnit(0,'b2',1400,850)
  bomber.nuclearBombLoaded=true;bomber.nuclearCountdown=10;bomber.nuclearTargetTeam=1;bomber.nuclearAim={x:1850,y:850};bomber.target={x:2200,y:850}
  const interceptor=game.spawnUnit(1,'interceptor',560,850)
  interceptor.airFlightRemaining=1;interceptor.airReturning=true;interceptor.airServiceRemaining=5;interceptor.airReturnTarget={x:520,y:850}
  const start={x:interceptor.x,y:interceptor.y}

  game.update(.05)
  assert.equal(interceptor.targetId,bomber.id,'AI should assign an interceptor that is already returning to the live B-2')
  assert.equal(interceptor.airReturning,true,'the assigned unit should still be in its return branch until its next unit update')

  game.update(.05)

  assert.equal(interceptor.airReturning,undefined,'a valid nuclear-defense assignment must cancel the ordinary return route')
  assert.equal(interceptor.airServiceRemaining,undefined,'the interceptor must leave routine service while an allied B-2 carries a live strike')
  assert.equal(interceptor.targetId,bomber.id,'the interceptor should retain its reserved B-2 target')
  assert.ok(Math.hypot(interceptor.x-start.x,interceptor.y-start.y)>0,'the interceptor must resume flight toward the nuclear threat')
})

test('核警報來襲時 AI 會用可負擔的資源補回陣亡截擊機',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  game.era[1]=3
  const airfield=game.spawnBuilding(1,'airfield',500,850,true)
  for(let index=0;index<4;index++)game.spawnBuilding(1,'house',760+index*100,1050,true)
  game.wallets[1]={food:0,wood:0,stone:0,metal:689,fuel:404}
  const bomber=game.spawnUnit(0,'b2',1400,850)
  bomber.nuclearBombLoaded=true;bomber.nuclearStrikeOrder=true;bomber.nuclearTargetTeam=1;bomber.nuclearAim={x:1850,y:850};bomber.target={x:2050,y:850}
  game.spawnUnit(1,'interceptor',700,850)
  game.spawnUnit(1,'interceptor',730,850)

  game.aiTurn(1)

  assert.equal(airfield.queue.filter(item=>item.type==='interceptor').length,4,'with two live interceptors, the affordable reserve must queue four replacements despite strategic reservations')
  assert.equal(game.wallets[1].metal,209,'replacement production must spend only the actual four-aircraft metal cost')
  assert.equal(game.wallets[1].fuel,124,'replacement production must spend only the actual four-aircraft fuel cost')
})

test('盟友沒有空軍場時核防補產配額全數交給可生產的盟友',()=>{
  const game=new RTSGame('jianguo','guoyu',true,3,[1,2],[0,1,1],'strait','standard',true)
  game.era[1]=3;game.era[2]=3
  game.wallets[1]={food:9000,wood:9000,stone:9000,metal:9000,fuel:9000}
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  const airfield=game.spawnBuilding(1,'airfield',hq.x+250,hq.y+180,true)
  for(let index=0;index<6;index++)game.spawnBuilding(1,'house',hq.x-420+index*70,hq.y-250,true)
  const bomber=game.spawnUnit(0,'b2',1400,850)
  bomber.nuclearBombLoaded=true;bomber.nuclearStrikeOrder=true;bomber.nuclearTargetTeam=1;bomber.nuclearAim={x:hq.x,y:hq.y};bomber.target={x:hq.x,y:hq.y}

  game.aiTurn(1)
  game.aiTurn(2)

  assert.equal(airfield.queue.filter(item=>item.type==='interceptor').length,6,'the only ally with a completed airfield should receive all six emergency interceptor slots')
  assert.equal(game.buildings.filter(building=>building.team===2).reduce((count,building)=>count+building.queue.filter(item=>item.type==='interceptor').length,0),0,'an ally with no producer must not absorb replacement quota')
})

test('截擊機等帶彈 B-2 離開友軍建築致死圈後才開火',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  const protectedBuilding=game.spawnBuilding(1,'tower',1850,850,true)
  game.buildings=game.buildings.filter(building=>building.team!==1||building.id===protectedBuilding.id)
  const bomber=game.spawnUnit(0,'b2',1850,850)
  bomber.nuclearBombLoaded=true;bomber.nuclearStrikeOrder=true;bomber.nuclearPassStage='pass';bomber.nuclearAim={x:protectedBuilding.x,y:protectedBuilding.y};bomber.nuclearTargetTeam=1;bomber.nuclearCountdown=10;bomber.target={x:2300,y:850}
  const interceptor=game.spawnUnit(1,'interceptor',1850,830)
  interceptor.targetId=bomber.id;interceptor.nuclearDefenseTargetId=bomber.id;interceptor.nuclearDefenseTargetUntil=30
  const bomberStart={x:bomber.x,y:bomber.y}

  game.update(.05)

  assert.equal(game.projectiles.some(projectile=>projectile.type==='interceptor'&&projectile.targetId===bomber.id),false,'an interception inside the blast radius would destroy the protected building')
  assert.ok(Math.hypot(bomber.x-bomberStart.x,bomber.y-bomberStart.y)>0,'holding interceptor fire must not freeze the B-2 in flight')
  bomber.x=protectedBuilding.x+NUCLEAR_LETHAL_RADIUS+BUILDING.tower.radius+100;bomber.y=protectedBuilding.y
  bomber.target={x:bomber.x+300,y:bomber.y}
  // Leave a small range margin so the B-2's one-tick forward motion does not
  // invalidate the firing-range setup before the moving-projectile safety
  // assertion is reached.
  interceptor.x=bomber.x-225;interceptor.y=bomber.y;interceptor.attackTimer=0
  game.update(.05)
  const targetSpeed=UNIT.b2.speed*MAP_SCALE*FACTIONS[game.factions[bomber.team]].mobility,interceptorDistance=Math.hypot(interceptor.x-bomber.x,interceptor.y-bomber.y),fixedSpeedPlusTickTravel=targetSpeed*(interceptorDistance/STANDARD_PROJECTILE_SPEED+.05),relativeSpeedTravel=targetSpeed*(interceptorDistance/(STANDARD_PROJECTILE_SPEED-targetSpeed)+.05),buildingDistance=Math.hypot(protectedBuilding.x-bomber.x,protectedBuilding.y-bomber.y)
  assert.ok(interceptorDistance<=UNIT.interceptor.range,`the interceptor must be inside firing range (${interceptorDistance})`)
  assert.ok(buildingDistance>NUCLEAR_LETHAL_RADIUS+BUILDING.tower.radius+fixedSpeedPlusTickTravel&&buildingDistance<=NUCLEAR_LETHAL_RADIUS+BUILDING.tower.radius+relativeSpeedTravel,`the setup must separate the fixed-speed and relative-speed bounds (building=${buildingDistance}, fixed=${fixedSpeedPlusTickTravel}, relative=${relativeSpeedTravel})`)
  assert.equal(game.projectiles.some(projectile=>projectile.type==='interceptor'&&projectile.targetId===bomber.id),false,'projectile closing time must include the B-2 speed so a moving-target hit cannot crash inside the building danger radius')
  bomber.x=protectedBuilding.x+NUCLEAR_LETHAL_RADIUS+BUILDING.tower.radius+240
  bomber.target={x:bomber.x+300,y:bomber.y}
  interceptor.x=bomber.x-225;interceptor.attackTimer=0
  game.update(.05)
  assert.ok(game.projectiles.some(projectile=>projectile.type==='interceptor'&&projectile.targetId===bomber.id),'the committed defense should resume fire after the bomber clears the allied building')
})

test('截擊安全距離涵蓋朝友軍建物飛行中的追彈時間',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  const protectedBuilding=game.spawnBuilding(1,'tower',2400,850,true)
  const bomber=game.spawnUnit(0,'b2',2000,850)
  bomber.nuclearBombLoaded=true;bomber.nuclearStrikeOrder=true;bomber.nuclearPassStage='pass';bomber.nuclearPassHeading=0;bomber.nuclearAim={x:1850,y:850};bomber.nuclearTargetTeam=1;bomber.nuclearCountdown=10;bomber.target={x:2600,y:850}
  const interceptor=game.spawnUnit(1,'interceptor',1775,850)
  interceptor.targetId=bomber.id;interceptor.nuclearDefenseTargetId=bomber.id;interceptor.nuclearDefenseTargetUntil=30

  game.update(.05)

  const targetSpeed=UNIT.b2.speed*MAP_SCALE*FACTIONS[game.factions[bomber.team]].mobility,interceptorDistance=Math.hypot(interceptor.x-bomber.x,interceptor.y-bomber.y),fixedSpeedPlusTickTravel=targetSpeed*(interceptorDistance/STANDARD_PROJECTILE_SPEED+.05),relativeSpeedTravel=targetSpeed*(interceptorDistance/(STANDARD_PROJECTILE_SPEED-targetSpeed)+.05),buildingDistance=Math.hypot(protectedBuilding.x-bomber.x,protectedBuilding.y-bomber.y)
  assert.ok(interceptorDistance<=UNIT.interceptor.range,`the interceptor must be inside firing range (${interceptorDistance})`)
  assert.ok(buildingDistance>NUCLEAR_LETHAL_RADIUS+BUILDING.tower.radius+fixedSpeedPlusTickTravel&&buildingDistance<=NUCLEAR_LETHAL_RADIUS+BUILDING.tower.radius+relativeSpeedTravel,`the setup must separate the fixed-speed and relative-speed bounds (building=${buildingDistance}, fixed=${fixedSpeedPlusTickTravel}, relative=${relativeSpeedTravel})`)
  assert.equal(game.projectiles.some(projectile=>projectile.type==='interceptor'&&projectile.targetId===bomber.id),false,`the interceptor must hold fire when the moving B-2 could reach ${protectedBuilding.x} before the homing projectile hits (${nuclearMissionDebug(game,[bomber])})`)
})

test('核警報期間第一組截擊機傷亡時保留剩餘兵力並守住第二條防線',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  game.era[0]=4
  game.spawnBuilding(0,'airfield',500,850,true)
  game.spawnBuilding(0,'airfield',500,1400,true)
  const first=game.spawnUnit(0,'b2',1400,850);first.nuclearBombLoaded=true;first.hp=first.maxHp=1e6
  const firstTarget=game.spawnBuilding(1,'tower',1850,850,true);faceB2Target(first,firstTarget);game.command(firstTarget.x,firstTarget.y,0,[first.id],'nuclear-strike')
  const bombers=[first],strikeTargets=[firstTarget],explosionCalls=[],observedExplosionEvents=[],observedExplosionEventRefs=new Set(),explodeNuclear=game.explodeNuclear.bind(game)
  game.explodeNuclear=(x,y,team,knownTo=[])=>{
    const destroyedBomber=bombers.find(unit=>unit.team===team&&unit.hp<=0&&Math.hypot(unit.x-x,unit.y-y)<.01)
    const aimedBomber=bombers.find((unit,index)=>unit.team===team&&strikeTargets[index]&&Math.hypot(strikeTargets[index].x-x,strikeTargets[index].y-y)<.01)
    const call={tick:game.tick,time:Number(game.time.toFixed(2)),x:Math.round(x),y:Math.round(y),team,knownTo:[...knownTo],ceasefire:game.isCeasefireActive(),nuclearEventsBefore:game.events.filter(event=>event.type==='nuclear-explosion').length,source:destroyedBomber?{kind:'b2-destroyed',bomberId:destroyedBomber.id}:aimedBomber?{kind:'strike-aim',bomberId:aimedBomber.id}:{kind:'other-or-chain'}}
    const eventOffset=game.events.length,result=explodeNuclear(x,y,team,knownTo),producedEvents=game.events.flatMap((event,index)=>index>=eventOffset&&event.type==='nuclear-explosion'?[{event,index}]:[])
    call.nuclearEventsAfter=game.events.filter(event=>event.type==='nuclear-explosion').length
    call.producedEvents=producedEvents.map(({event})=>({x:Math.round(event.x??0),y:Math.round(event.y??0),team:event.team}))
    for(const {event,index} of producedEvents)if(!observedExplosionEventRefs.has(event)){observedExplosionEventRefs.add(event);observedExplosionEvents.push({x:Math.round(event.x??0),y:Math.round(event.y??0),team:event.team,eventIndex:index})}
    explosionCalls.push(call)
    return result
  }
  const defenders=Array.from({length:12},(_,index)=>game.spawnUnit(1,'interceptor',300+(index%6)*10,index<6?850:1400))
  const defenseDebug=()=>JSON.stringify({time:Number(game.time.toFixed(2)),bombers:bombers.map(unit=>({id:unit.id,team:unit.team,hp:Math.round(unit.hp),loaded:unit.nuclearBombLoaded===true,strikeOrder:unit.nuclearStrikeOrder===true,targetTeam:unit.nuclearTargetTeam??null,aim:unit.nuclearAim??null,passStage:unit.nuclearPassStage??null,flightRemaining:Number((unit.airFlightRemaining??0).toFixed(1)),countdown:unit.nuclearCountdown??null,warningTeam:game.nuclearWarningTeam(unit)??null,committed:unit.nuclearDefenseGroupCommitted===true})),defenders:defenders.map(unit=>({id:unit.id,hp:Math.round(unit.hp),x:Math.round(unit.x),y:Math.round(unit.y),attackTimer:Number(unit.attackTimer.toFixed(2)),targetId:unit.targetId,reservation:unit.nuclearDefenseTargetId??null,reservationUntil:unit.nuclearDefenseTargetUntil??null,guardPoint:unit.guardPoint??null})),reachability:game.nuclearReachabilityDiagnosticSnapshot()})
  const activeIds=new Set([first.id,...defenders.map(unit=>unit.id)])
  game.units=game.units.filter(unit=>activeIds.has(unit.id))
  updateUntilNuclearWarnings(game,[first])
  assert.equal(first.nuclearCountdown,NUCLEAR_COUNTDOWN_SECONDS,`first bomber should start a full warning window (${nuclearMissionDebug(game,[first])})`)
  assert.ok(defenders.slice(0,6).every(unit=>unit.targetId===first.id),`first post should commit one interceptor group (${defenseDebug()})`)
  first.maxHp=UNIT.b2.hp;first.hp=UNIT.b2.hp
  defenders.slice(0,5).forEach(unit=>unit.hp=0)

  const second=game.spawnUnit(0,'b2',1400,1400);second.nuclearBombLoaded=true;second.hp=second.maxHp=1e6;bombers.push(second)
  const secondTarget=game.spawnBuilding(1,'tower',1850,1400,true);strikeTargets.push(secondTarget);faceB2Target(second,secondTarget);game.command(secondTarget.x,secondTarget.y,0,[second.id],'nuclear-strike')
  updateUntilNuclearWarnings(game,[second])
  assert.equal(second.nuclearCountdown,NUCLEAR_COUNTDOWN_SECONDS,`second bomber should start its own warning (${nuclearMissionDebug(game,[first,second])})`)
  second.maxHp=UNIT.b2.hp;second.hp=UNIT.b2.hp
  assert.equal(defenders[5].targetId,first.id,'the surviving interceptor should keep defending the first target')
  assert.ok(defenders.slice(6).every(unit=>unit.targetId===second.id),`the intact reserve group should defend the second target (${defenseDebug()})`)

  // The second bomber has just started its full warning. Observe beyond that
  // shared countdown so this measures both completed outcomes instead of
  // treating an in-progress defense as a miss. The wrapper captures events at
  // each explodeNuclear() call, including the first blast during second-warning
  // setup, so a later drain cannot lose an event from this outcome count.
  for(let tick=0;tick<Math.ceil((NUCLEAR_COUNTDOWN_SECONDS+1)/.05);tick++)game.update(.05)
  const explosions=observedExplosionEvents
  assert.equal(explosions.length,2,`both warheads should produce one blast (explosionCalls=${JSON.stringify(explosionCalls)}, events=${JSON.stringify(explosions.map(event=>({x:Math.round(event.x),y:Math.round(event.y),team:event.team})))}, firstTargetHp=${Math.round(firstTarget.hp)}, secondTargetHp=${Math.round(secondTarget.hp)}, ${nuclearMissionDebug(game,[first,second])})`)
  const blastSources=explosionCalls.filter(call=>call.nuclearEventsAfter===call.nuclearEventsBefore+1).map(call=>call.source)
  assert.equal(blastSources.length,2,`each counted blast must come from one completed warhead call (${JSON.stringify({explosions,explosionCalls})})`)
  assert.equal(new Set(blastSources.map(source=>source.bomberId)).size,2,`the two blast events must map to two distinct B-2 units (${JSON.stringify(blastSources)})`)
  assert.ok(blastSources.some(source=>source.bomberId===first.id&&source.kind==='strike-aim'),`the first blast should be the first B-2 reaching its commanded aim (${JSON.stringify(blastSources)})`)
  assert.ok(blastSources.some(source=>source.bomberId===second.id&&source.kind==='b2-destroyed'),`the second blast should be the second B-2 destroyed by interception (${JSON.stringify(blastSources)})`)
  assert.ok(firstTarget.hp<=0,'the depleted first group should fail to stop the first warhead')
  assert.ok(second.hp<=0&&secondTarget.hp>0,'the intact reserve group should stop the second bomber far enough from its target')
  assert.ok(explosions.some(event=>Math.hypot(event.x-secondTarget.x,event.y-secondTarget.y)>260),'the second interception blast should land outside the protected target radius')
})

test('三地圖三架同時來襲的 B-2 由十八架截擊機分組攔截',()=>{
  for(const mapId of ['strait','lowland','isles']){
    const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],mapId,'standard',true)
    game.spawnBuilding(0,'airfield',500,850,true)
    const bombers=[]
    const targets=[]
    for(let group=0;group<3;group++){
      const y=300+group*550,bomber=game.spawnUnit(0,'b2',1400,y)
      bomber.nuclearBombLoaded=true;bomber.hp=bomber.maxHp=1e6
      const target=game.spawnBuilding(1,'tower',1850,y,true)
      faceB2Target(bomber,target)
      game.command(target.x,target.y,0,[bomber.id],'nuclear-strike')
      bombers.push(bomber)
      targets.push(target)
    }
    const defenders=Array.from({length:18},(_,index)=>{
      const group=Math.floor(index/6)
      return game.spawnUnit(1,'interceptor',300+(index%6)*10,300+group*550)
    })
    updateUntilNuclearWarnings(game,bombers)
    for(let group=0;group<3;group++){
      assert.ok(bombers[group].nuclearCountdown>0&&bombers[group].nuclearCountdown<=NUCLEAR_COUNTDOWN_SECONDS,`${mapId}: bomber ${group+1} should keep a live warning countdown (${nuclearMissionDebug(game,bombers)})`)
      assert.ok(defenders.slice(group*6,group*6+6).every(unit=>unit.targetId===bombers[group].id),`${mapId}: bomber ${group+1} should receive its own six-interceptor group`)
      bombers[group].maxHp=UNIT.b2.hp;bombers[group].hp=UNIT.b2.hp
    }
    assert.equal(game.events.filter(event=>event.type==='nuclear-warning').length,3,`${mapId}: every B-2 pass should emit its own warning`)
    const explosions=[]
    for(let tick=0;tick<220;tick++){
      game.update(.05)
      explosions.push(...game.drainEvents().filter(event=>event.type==='nuclear-explosion'))
    }
    assert.ok(bombers.every(unit=>unit.hp<=0),`${mapId}: all three bombers should be intercepted`)
    assert.ok(targets.every(building=>building.hp>0),`${mapId}: the three protected targets should survive`)
    assert.equal(explosions.length,3,`${mapId}: each intercepted B-2 should detonate once`)
    assert.ok(explosions.every(event=>targets.every(target=>Math.hypot(event.x-target.x,event.y-target.y)>260)),`${mapId}: all interception blasts should land outside every target radius`)
  }
})

test('核攔截預測的單位先後順序與 fairOrder 一致',()=>{
  const game=new RTSGame('jianguo','guoyu',true)
  for(const tick of [1,2]){
    game.tick=tick
    const expected=game.fairOrder([0,1]).indexOf(0)<game.fairOrder([0,1]).indexOf(1)
    assert.equal(game.fairOrderIndexBefore(0,1,tick),expected,`tick ${tick}: forecast index order must match fairOrder`)
    assert.equal(game.fairOrderIndexBefore(1,0,tick),!expected,`tick ${tick}: reverse roster indices must reverse the result`)
  }
})

test('三地圖三波相隔零、兩與四點五秒且部署距離 1200 至 2575 時均可守住目標',()=>{
  for(const mapId of ['strait','lowland','isles'])for(const warningGap of [0,2,4.5])for(const defenseX of warningGap===4.5?[25,50,100,200,300,400,500]:[25,50,100,200,300,400,500,600,700,800,900,1400]){
    const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],mapId,'standard',true)
    for(let group=0;group<3;group++)game.spawnBuilding(0,'airfield',500,300+group*550,true)
    const defenders=Array.from({length:18},(_,index)=>{
      const group=Math.floor(index/6)
      return game.spawnUnit(1,'interceptor',defenseX+(index%6)*10,300+group*550)
    })
    const bombers=[],targets=[],strikeAims=[],explosions=[],explosionSources=[],observedExplosionEventRefs=new Set(),interceptorHitsByTarget=new Map(),interceptorHitCountsByTarget=new Map(),assignmentTimeline=[],warningTicks=new Map(),allocatorRejectionsByTarget=new Map()
    const explodeNuclear=game.explodeNuclear.bind(game)
    game.explodeNuclear=(x,y,team,knownTo=[])=>{
      const destroyedBomber=bombers.find(unit=>unit.team===team&&unit.hp<=0&&Math.hypot(unit.x-x,unit.y-y)<.01)
      const aimedBomber=bombers.find((unit,index)=>unit.team===team&&strikeAims[index]&&Math.hypot(strikeAims[index].x-x,strikeAims[index].y-y)<.01)
      const source={tick:game.tick,time:Number(game.time.toFixed(2)),x,y,kind:destroyedBomber?'b2-destroyed':aimedBomber?'strike-aim':'other-or-chain',bomberId:destroyedBomber?.id??aimedBomber?.id??null,bomberHp:destroyedBomber?Math.round(destroyedBomber.hp):aimedBomber?Math.round(aimedBomber.hp):null,countdown:aimedBomber?.nuclearCountdown??destroyedBomber?.nuclearCountdown??null}
      const callId=explosionSources.length+1,eventOffset=game.events.length
      explodeNuclear(x,y,team,knownTo)
      const producedEvents=game.events.slice(eventOffset).filter(event=>event.type==='nuclear-explosion')
      for(const [eventIndex,event] of producedEvents.entries())if(!observedExplosionEventRefs.has(event)){observedExplosionEventRefs.add(event);explosionSources.push({...source,callId,eventIndex,eventX:event.x??x,eventY:event.y??y,eventTeam:event.team??team,targetHpAfter:targets.map(target=>Math.round(target.hp))})}
    }
    // sim.ts clears this snapshot at the start of each tick. Collect after
    // every update so one-tick capacity/post rejections are not lost between
    // the lower-frequency human-readable timeline samples.
    const captureAllocatorRejections=()=>{
      const reachability=game.nuclearReachabilityDiagnosticSnapshot()
      for(const diagnostic of reachability){
        if(diagnostic.reason==='reachable')continue
        let byReason=allocatorRejectionsByTarget.get(diagnostic.targetId)
        if(!byReason){byReason=new Map();allocatorRejectionsByTarget.set(diagnostic.targetId,byReason)}
        let defendersById=byReason.get(diagnostic.reason)
        if(!defendersById){defendersById=new Map();byReason.set(diagnostic.reason,defendersById)}
        let trace=defendersById.get(diagnostic.defenderId)
        if(!trace){trace={samples:0,firstTick:diagnostic.tick,lastTick:diagnostic.tick,lastSampleTick:-1,groupSizes:new Set(),requiredHits:new Set()};defendersById.set(diagnostic.defenderId,trace)}
        if(trace.lastSampleTick!==diagnostic.tick){trace.samples++;trace.lastSampleTick=diagnostic.tick;trace.firstTick=Math.min(trace.firstTick,diagnostic.tick);trace.lastTick=Math.max(trace.lastTick,diagnostic.tick);trace.groupSizes.add(diagnostic.groupSize);trace.requiredHits.add(diagnostic.requiredHits)}
      }
      return reachability
    }
    const update=game.update.bind(game)
    game.update=dt=>{update(dt);captureAllocatorRejections()}
    const recordAssignmentTimeline=(phase)=>{
      const reachability=captureAllocatorRejections()
      if(assignmentTimeline.length>=48)return
      assignmentTimeline.push({phase,tick:game.tick,time:Number(game.time.toFixed(1)),bombers:bombers.map((unit,index)=>({id:unit.id,hp:Math.round(unit.hp),x:Math.round(unit.x),y:Math.round(unit.y),stage:unit.nuclearPassStage??null,passHeading:unit.nuclearPassHeading===undefined?null:Number(unit.nuclearPassHeading.toFixed(2)),target:unit.target?{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}:null,flightRemaining:Number((unit.airFlightRemaining??0).toFixed(1)),countdown:unit.nuclearCountdown??null,targetHp:Math.round(targets[index]?.hp??0),targetedProjectiles:game.projectiles.filter(projectile=>projectile.targetId===unit.id).length})),reachability,interceptors:defenders.map(unit=>{
        const target=bombers.find(bomber=>bomber.id===unit.targetId),distance=target?Math.hypot(unit.x-target.x,unit.y-target.y):null,maxTargetSpeed=target?UNIT.b2.speed*MAP_SCALE*FACTIONS[game.factions[target.team]].mobility:0,projectileFlightDistance=target&&STANDARD_PROJECTILE_SPEED>maxTargetSpeed?maxTargetSpeed*((distance??0)/(STANDARD_PROJECTILE_SPEED-maxTargetSpeed)+.05):Infinity
        const holdFireBuildings=target?game.buildings.filter(building=>building.hp>0&&game.alliances[building.team]===game.alliances[unit.team]&&Math.hypot(target.x-building.x,target.y-building.y)<=NUCLEAR_LETHAL_RADIUS+BUILDING[building.type].radius+projectileFlightDistance).map(building=>building.id):[]
        const projectiles=target?game.projectiles.filter(projectile=>projectile.sourceUnitId===unit.id&&projectile.targetId===target.id).map(projectile=>({x:Math.round(projectile.x),y:Math.round(projectile.y)})):[]
        return{id:unit.id,targetId:unit.targetId,nuclearTargetId:unit.nuclearDefenseTargetId??null,reservationUntil:unit.nuclearDefenseTargetUntil??null,hp:Math.round(unit.hp),x:Math.round(unit.x),y:Math.round(unit.y),heading:Number((unit.heading??0).toFixed(2)),attackTimer:Number(unit.attackTimer.toFixed(2)),distance:distance===null?null:Math.round(distance),inWeaponRange:distance!==null&&distance<=UNIT.interceptor.range,unsafeShot:target?game.nuclearInterceptWouldThreatenAlliedBuilding(unit.team,unit,target.team,target,.05):null,holdFireBuildings,projectiles,flightRemaining:Number((unit.airFlightRemaining??0).toFixed(1)),returning:unit.airReturning===true}
      })})
    }
    const recordCombatEvents=events=>{
      explosions.push(...events.filter(event=>event.type==='nuclear-explosion'))
      for(const event of events.filter(value=>value.type==='hit'&&value.targetType==='b2'&&value.team===1)){
        interceptorHitCountsByTarget.set(event.targetId,(interceptorHitCountsByTarget.get(event.targetId)??0)+1)
        const hits=interceptorHitsByTarget.get(event.targetId)??[]
        hits.push({tick:game.tick,targetId:event.targetId,targetHp:Math.round(bombers.find(unit=>unit.id===event.targetId)?.hp??0),x:Math.round(event.x??0),y:Math.round(event.y??0)})
        if(hits.length>16)hits.splice(1,hits.length-16)
        interceptorHitsByTarget.set(event.targetId,hits)
      }
    }
    const collectSetupEvents=()=>recordCombatEvents(game.drainEvents())
    const recordWarnings=()=>{
      for(let index=0;index<bombers.length;index++){
        const bomber=bombers[index]
        if(bomber.nuclearCountdown===undefined||warningTicks.has(bomber.id))continue
        warningTicks.set(bomber.id,game.tick)
        recordAssignmentTimeline(`wave-${index+1}-warning`)
      }
    }
    for(let group=0;group<3;group++){
      if(group>0)for(let tick=0;tick<Math.round(warningGap/.05);tick++){
        game.update(.05)
        collectSetupEvents()
        recordWarnings()
      }
      const y=300+group*550,bomber=game.spawnUnit(0,'b2',1400,y)
      bomber.nuclearBombLoaded=true;bomber.hp=bomber.maxHp=1e6
      const target=game.spawnBuilding(1,'tower',1850,y,true)
      faceB2Target(bomber,target)
      game.command(target.x,target.y,0,[bomber.id],'nuclear-strike')
      bombers.push(bomber);targets.push(target);strikeAims.push({x:target.x,y:target.y})
    }
    for(let tick=0;tick<20*30&&bombers.some(bomber=>bomber.hp>0&&bomber.nuclearCountdown===undefined);tick++){
      game.update(.05)
      collectSetupEvents()
      recordWarnings()
    }
    for(let group=0;group<3;group++){
      const bomber=bombers[group]
      assert.ok(bomber.nuclearCountdown!==undefined&&bomber.nuclearCountdown>0&&bomber.nuclearCountdown<=NUCLEAR_COUNTDOWN_SECONDS,`${mapId}/${warningGap}s/x${defenseX}: wave ${group+1} should trigger its warning (${nuclearMissionDebug(game,bombers)})`)
      assert.equal(defenders.filter(unit=>unit.targetId===bomber.id).length,6,`${mapId}/${warningGap}s/x${defenseX}: wave ${group+1} should receive a fresh six-interceptor group`)
      bomber.maxHp=UNIT.b2.hp;bomber.hp=UNIT.b2.hp
    }
    const actualWarningTicks=bombers.map(bomber=>warningTicks.get(bomber.id)??game.tick)
    for(let index=1;index<actualWarningTicks.length;index++)assert.ok(Math.abs((actualWarningTicks[index]-actualWarningTicks[index-1])*.05-warningGap)<=.75,`${mapId}/${warningGap}s/x${defenseX}: nuclear warning spacing should follow launch spacing (${actualWarningTicks})`)
    for(let tick=0;tick<Math.ceil((NUCLEAR_COUNTDOWN_SECONDS+1)/.05);tick++){
      game.update(.05)
      const events=game.drainEvents()
      recordCombatEvents(events)
      if(tick%20===19)recordAssignmentTimeline(`defense-${Math.floor((tick+1)/20)}s`)
    }
    assert.ok(bombers.every(unit=>unit.hp<=0),`${mapId}/${warningGap}s/x${defenseX}: all three bombers should be intercepted`)
    assert.equal(explosionSources.length,explosions.length,`${mapId}/${warningGap}s/x${defenseX}: every emitted nuclear explosion should map to an originating explodeNuclear call (${JSON.stringify({explosionSources,events:explosions.map(event=>({x:event.x,y:event.y,team:event.team}))})})`)
    const interceptorHits=bombers.map((bomber,index)=>({wave:index+1,targetId:bomber.id,totalHits:interceptorHitCountsByTarget.get(bomber.id)??0,samples:interceptorHitsByTarget.get(bomber.id)??[]}))
    const explosionDiagnostics=explosions.map(event=>{
      const nearestTarget=targets.map(target=>({targetId:target.id,distance:Math.hypot(event.x-target.x,event.y-target.y)})).sort((a,b)=>a.distance-b.distance||a.targetId-b.targetId)[0]
      const nearestAim=strikeAims.map((aim,index)=>({wave:index+1,distance:Math.hypot(event.x-aim.x,event.y-aim.y)})).sort((a,b)=>a.distance-b.distance||a.wave-b.wave)[0]
      return{x:Math.round(event.x),y:Math.round(event.y),nearestTarget:{...nearestTarget,distance:Math.round(nearestTarget.distance),withinLethalRadius:nearestTarget.distance<=NUCLEAR_LETHAL_RADIUS},nearestAim:{...nearestAim,distance:Math.round(nearestAim.distance)}}
    })
    const explosionSourceCounts=new Map()
    for(const source of explosionSources){const key=`${source.eventTeam}:${source.eventX}:${source.eventY}`;explosionSourceCounts.set(key,(explosionSourceCounts.get(key)??0)+1)}
    const unmatchedExplosionEvents=[]
    for(const event of explosions){const key=`${event.team}:${event.x}:${event.y}`,remaining=explosionSourceCounts.get(key)??0;if(remaining>0)explosionSourceCounts.set(key,remaining-1);else unmatchedExplosionEvents.push({x:Math.round(event.x),y:Math.round(event.y),team:event.team})}
    const allocatorRejectionSummary=bombers.map((bomber,index)=>({wave:index+1,targetId:bomber.id,rejections:Object.fromEntries([...(allocatorRejectionsByTarget.get(bomber.id)??new Map())].map(([reason,defendersById])=>{const traces=[...defendersById.entries()],ids=traces.map(([id])=>id).sort((a,b)=>a-b);return[reason,{uniqueDefenders:ids.length,ids,samples:traces.reduce((sum,[,trace])=>sum+trace.samples,0),firstTick:Math.min(...traces.map(([,trace])=>trace.firstTick)),lastTick:Math.max(...traces.map(([,trace])=>trace.lastTick)),groupSizes:[...new Set(traces.flatMap(([,trace])=>[...trace.groupSizes]))].sort((a,b)=>a-b),requiredHits:[...new Set(traces.flatMap(([,trace])=>[...trace.requiredHits]))].sort((a,b)=>(a??-1)-(b??-1))}]}))}))
    assert.ok(targets.every(building=>building.hp>0),`${mapId}/${warningGap}s/x${defenseX}: all three targets should survive the spaced waves (targets=${JSON.stringify(targets.map(building=>({id:building.id,x:Math.round(building.x),y:Math.round(building.y),hp:Math.round(building.hp)})))}, allocatorRejectionsByWave=${JSON.stringify(allocatorRejectionSummary)}, explosions=${JSON.stringify(explosionDiagnostics)}, explosionSources=${JSON.stringify(explosionSources)}, unmatchedExplosionEvents=${JSON.stringify(unmatchedExplosionEvents)}, interceptorHits=${JSON.stringify(interceptorHits)}, assignmentTimeline=${JSON.stringify(assignmentTimeline)}, ${nuclearMissionDebug(game,bombers)})`)
    assert.equal(explosions.length,3,`${mapId}/${warningGap}s/x${defenseX}: each intercepted bomber should detonate once`)
    assert.equal(unmatchedExplosionEvents.length,0,`${mapId}/${warningGap}s/x${defenseX}: each observed blast should match one call-produced event (${JSON.stringify({explosionSources,unmatchedExplosionEvents})})`)
  }
})

test('三地圖三波從地圖對角遠距離出發仍能擊落 B-2 並守住目標',()=>{
  for(const mapId of ['strait','lowland','isles']){
    const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],mapId,'standard',true)
    const defenderY=[1900,1900,25]
    for(let group=0;group<3;group++)game.spawnBuilding(0,'airfield',500,300+group*550,true)
    const defenders=Array.from({length:18},(_,index)=>game.spawnUnit(1,'interceptor',25+(index%6)*10,defenderY[Math.floor(index/6)]))
    const bombers=[],targets=[],interceptorHitsByTarget=new Map(),assignmentTimeline=[],allocatorDiagnosticsByTarget=new Map(),explosions=[],explosionSources=[],observedExplosionEventRefs=new Set()
    let nextExplosionCallId=1
    const explodeNuclear=game.explodeNuclear.bind(game)
    game.explodeNuclear=(x,y,team,knownTo=[])=>{
      const destroyedBomber=bombers.find(unit=>unit.team===team&&unit.hp<=0&&Math.hypot(unit.x-x,unit.y-y)<.01)
      const aimedBomber=bombers.find((unit,index)=>unit.team===team&&targets[index]&&Math.hypot(targets[index].x-x,targets[index].y-y)<.01)
      const source={tick:game.tick,time:Number(game.time.toFixed(2)),x,y,kind:destroyedBomber?'b2-destroyed':aimedBomber?'strike-aim':'other-or-chain',bomberId:destroyedBomber?.id??aimedBomber?.id??null,bomberHp:destroyedBomber?Math.round(destroyedBomber.hp):aimedBomber?Math.round(aimedBomber.hp):null,countdown:aimedBomber?.nuclearCountdown??destroyedBomber?.nuclearCountdown??null}
      const callId=nextExplosionCallId++,eventOffset=game.events.length
      explodeNuclear(x,y,team,knownTo)
      const producedEvents=game.events.slice(eventOffset).filter(event=>event.type==='nuclear-explosion')
      for(const [eventIndex,event] of producedEvents.entries())if(!observedExplosionEventRefs.has(event)){observedExplosionEventRefs.add(event);explosionSources.push({...source,callId,eventIndex,eventX:event.x??x,eventY:event.y??y,eventTeam:event.team??team})}
    }
    // sim.ts clears this snapshot at the start of each tick. Collect after
    // every update so one-tick capacity/post rejections are not lost between
    // the lower-frequency human-readable timeline samples.
    const captureAllocatorDiagnostics=()=>{
      const reachability=game.nuclearReachabilityDiagnosticSnapshot()
      for(const diagnostic of reachability){
        let byReason=allocatorDiagnosticsByTarget.get(diagnostic.targetId)
        if(!byReason){byReason=new Map();allocatorDiagnosticsByTarget.set(diagnostic.targetId,byReason)}
        let defendersById=byReason.get(diagnostic.reason)
        if(!defendersById){defendersById=new Map();byReason.set(diagnostic.reason,defendersById)}
        let trace=defendersById.get(diagnostic.defenderId)
        if(!trace){trace={samples:0,firstTick:diagnostic.tick,lastTick:diagnostic.tick,lastSampleTick:-1,groupSizes:new Set(),requiredHits:new Set()};defendersById.set(diagnostic.defenderId,trace)}
        if(trace.lastSampleTick!==diagnostic.tick){trace.samples++;trace.lastSampleTick=diagnostic.tick;trace.firstTick=Math.min(trace.firstTick,diagnostic.tick);trace.lastTick=Math.max(trace.lastTick,diagnostic.tick);trace.groupSizes.add(diagnostic.groupSize);trace.requiredHits.add(diagnostic.requiredHits)}
      }
      return reachability
    }
    const recordCombatEvents=events=>{
      explosions.push(...events.filter(event=>event.type==='nuclear-explosion'))
      for(const event of events.filter(value=>value.type==='hit'&&value.targetType==='b2'&&value.team===1)){
        const samples=interceptorHitsByTarget.get(event.targetId)??[]
        samples.push({tick:game.tick,targetHp:Math.round(bombers.find(unit=>unit.id===event.targetId)?.hp??0),x:Math.round(event.x??0),y:Math.round(event.y??0)})
        if(samples.length>16)samples.splice(1,samples.length-16)
        interceptorHitsByTarget.set(event.targetId,samples)
      }
    }
    const update=game.update.bind(game)
    game.update=dt=>{update(dt);captureAllocatorDiagnostics();recordCombatEvents(game.drainEvents())}
    for(let group=0;group<3;group++){
      if(group>0)for(let tick=0;tick<90;tick++)game.update(.05)
      const y=300+group*550,bomber=game.spawnUnit(0,'b2',1400,y),target=game.spawnBuilding(1,'tower',1850,y,true)
      bomber.nuclearBombLoaded=true;bomber.hp=bomber.maxHp=1e6;faceB2Target(bomber,target);game.command(target.x,target.y,0,[bomber.id],'nuclear-strike')
      bombers.push(bomber);targets.push(target)
      updateUntilNuclearWarnings(game,[bomber])
      assert.equal(defenders.filter(unit=>unit.targetId===bomber.id).length,6,`${mapId}: each distant wave should receive a six-interceptor group`)
      // Inflate HP only long enough to establish the warning and let the
      // allocator form its full roster. Combat must use the real B-2 HP so
      // this test can actually prove that the six interceptors shoot it down.
      bomber.maxHp=UNIT.b2.hp;bomber.hp=UNIT.b2.hp
      assignmentTimeline.push({phase:`wave-${group+1}-warning`,tick:game.tick,time:Number(game.time.toFixed(1)),bomber:{id:bomber.id,x:Math.round(bomber.x),y:Math.round(bomber.y),stage:bomber.nuclearPassStage??null,flightRemaining:Number((bomber.airFlightRemaining??0).toFixed(1)),countdown:bomber.nuclearCountdown??null},roster:defenders.filter(unit=>unit.targetId===bomber.id).map(unit=>unit.id),reachability:captureAllocatorDiagnostics()})
    }
    for(let tick=0;tick<Math.ceil((NUCLEAR_COUNTDOWN_SECONDS+1)/.05);tick++){
      game.update(.05)
      if(tick%20===19&&assignmentTimeline.length<24){const reachability=captureAllocatorDiagnostics();assignmentTimeline.push({phase:`defense-${Math.floor((tick+1)/20)}s`,tick:game.tick,time:Number(game.time.toFixed(1)),bombers:bombers.map(unit=>({id:unit.id,hp:Math.round(unit.hp),x:Math.round(unit.x),y:Math.round(unit.y),stage:unit.nuclearPassStage??null,flightRemaining:Number((unit.airFlightRemaining??0).toFixed(1)),countdown:unit.nuclearCountdown??null,target:unit.target?{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}:null,targetedProjectiles:game.projectiles.filter(projectile=>projectile.targetId===unit.id).length})),interceptors:defenders.map(unit=>{
        const bomber=bombers.find(candidate=>candidate.id===unit.targetId),distance=bomber?Math.hypot(unit.x-bomber.x,unit.y-bomber.y):null,targetSpeed=bomber?UNIT.b2.speed*MAP_SCALE*FACTIONS[game.factions[bomber.team]].mobility:0,closingSpeed=STANDARD_PROJECTILE_SPEED-targetSpeed,projectileFlightDistance=distance!==null&&closingSpeed>0?targetSpeed*(distance/closingSpeed+.05):Infinity
        const holdFireBuildings=bomber?game.buildings.filter(building=>building.hp>0&&game.alliances[building.team]===game.alliances[unit.team]&&Math.hypot(bomber.x-building.x,bomber.y-building.y)<=NUCLEAR_LETHAL_RADIUS+BUILDING[building.type].radius+projectileFlightDistance).map(building=>building.id):[]
        const projectiles=bomber?game.projectiles.filter(projectile=>projectile.sourceUnitId===unit.id&&projectile.targetId===bomber.id).length:0
        const reservedBomber=bombers.find(candidate=>candidate.id===unit.nuclearDefenseTargetId),reservedTeam=reservedBomber?game.nuclearWarningTeam(reservedBomber):undefined,assignedNuclearThreat=Boolean(unit.type==='interceptor'&&reservedBomber&&reservedBomber.hp>0&&reservedBomber.nuclearBombLoaded&&(reservedBomber.nuclearStrikeOrder===true||reservedBomber.nuclearCountdown!==undefined)&&reservedTeam!==undefined&&game.isAlly(unit.team,reservedTeam))
        return{id:unit.id,targetId:unit.targetId,nuclearTargetId:unit.nuclearDefenseTargetId??null,reservationUntil:unit.nuclearDefenseTargetUntil??null,assignedNuclearThreat,hp:Math.round(unit.hp),x:Math.round(unit.x),y:Math.round(unit.y),distance:distance===null?null:Math.round(distance),inWeaponRange:distance!==null&&distance<=UNIT.interceptor.range,attackTimer:Number(unit.attackTimer.toFixed(2)),holdFireBuildings,projectiles,flightRemaining:Number((unit.airFlightRemaining??0).toFixed(1)),returning:unit.airReturning===true}
      }),reachability})}
    }
    const hitTrace=[...interceptorHitsByTarget].map(([targetId,hits])=>({targetId,hits}))
    const explosionDiagnostics=explosions.map(event=>({x:Math.round(event.x),y:Math.round(event.y),team:event.team,nearestTarget:targets.map(target=>({id:target.id,distance:Math.hypot(event.x-target.x,event.y-target.y)})).sort((a,b)=>a.distance-b.distance||a.id-b.id)[0],nearestWave:bombers.map((bomber,index)=>({wave:index+1,id:bomber.id,distance:Math.hypot(event.x-(targets[index]?.x??0),event.y-(targets[index]?.y??0))})).sort((a,b)=>a.distance-b.distance||a.wave-b.wave)[0]}))
    const explosionSourceCounts=new Map()
    for(const source of explosionSources){const key=`${source.eventTeam}:${source.eventX}:${source.eventY}`;explosionSourceCounts.set(key,(explosionSourceCounts.get(key)??0)+1)}
    const unmatchedExplosionEvents=[]
    for(const event of explosions){const key=`${event.team}:${event.x}:${event.y}`,remaining=explosionSourceCounts.get(key)??0;if(remaining>0)explosionSourceCounts.set(key,remaining-1);else unmatchedExplosionEvents.push({x:Math.round(event.x),y:Math.round(event.y),team:event.team})}
    const allocatorDiagnosticsSummary=bombers.map((bomber,index)=>({wave:index+1,targetId:bomber.id,reasons:Object.fromEntries([...(allocatorDiagnosticsByTarget.get(bomber.id)??new Map())].map(([reason,defendersById])=>{const traces=[...defendersById.entries()],ids=traces.map(([id])=>id).sort((a,b)=>a-b);return[reason,{uniqueDefenders:ids.length,ids,samples:traces.reduce((sum,[,trace])=>sum+trace.samples,0),firstTick:Math.min(...traces.map(([,trace])=>trace.firstTick)),lastTick:Math.max(...traces.map(([,trace])=>trace.lastTick)),groupSizes:[...new Set(traces.flatMap(([,trace])=>[...trace.groupSizes]))].sort((a,b)=>a-b),requiredHits:[...new Set(traces.flatMap(([,trace])=>[...trace.requiredHits]))].sort((a,b)=>(a??-1)-(b??-1))}]}))}))
    assert.ok(bombers.every(unit=>unit.hp<=0),`${mapId}: all three cross-map bombers should be intercepted (hits=${JSON.stringify(hitTrace)},explosions=${JSON.stringify(explosionDiagnostics)},explosionSources=${JSON.stringify(explosionSources)},unmatchedExplosionEvents=${JSON.stringify(unmatchedExplosionEvents)},allocatorDiagnosticsByWave=${JSON.stringify(allocatorDiagnosticsSummary)},timeline=${JSON.stringify(assignmentTimeline)},${nuclearMissionDebug(game,bombers)})`)
    assert.ok(targets.every(building=>building.hp>0),`${mapId}: all three targets should survive cross-map interception (targetHp=${targets.map(building=>Math.round(building.hp))},hits=${JSON.stringify(hitTrace)},explosions=${JSON.stringify(explosionDiagnostics)},explosionSources=${JSON.stringify(explosionSources)},unmatchedExplosionEvents=${JSON.stringify(unmatchedExplosionEvents)},allocatorDiagnosticsByWave=${JSON.stringify(allocatorDiagnosticsSummary)},timeline=${JSON.stringify(assignmentTimeline)},${nuclearMissionDebug(game,bombers)})`)
    assert.equal(explosions.length,3,`${mapId}: each intercepted cross-map B-2 should produce one observed blast (${JSON.stringify({explosionDiagnostics,explosionSources})})`)
    assert.equal(explosionSources.length,explosions.length,`${mapId}: every observed cross-map nuclear blast should map to its originating call`)
    assert.equal(unmatchedExplosionEvents.length,0,`${mapId}: each observed cross-map blast should match one call-produced event (${JSON.stringify({explosionSources,unmatchedExplosionEvents})})`)
  }
})

test('三地圖三波遭遇首組五架傷亡且轟炸機被擊落時後兩波各自取得完整編隊',()=>{
  for(const mapId of ['strait','lowland','isles'])for(const warningGap of [2,4.5]){
    const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],mapId,'standard',true)
    for(let group=0;group<3;group++)game.spawnBuilding(0,'airfield',500,300+group*550,true)
    const defenders=Array.from({length:18},(_,index)=>{
      const group=Math.floor(index/6)
      return game.spawnUnit(1,'interceptor',1100+(index%6)*10,300+group*550)
    })
    const bombers=[],waveDefenderIds=[]
    let firstRosterSurvivorId=null
    for(let group=0;group<3;group++){
      if(group>0)for(let tick=0;tick<Math.round(warningGap/.05);tick++){
        game.update(.05)
        game.drainEvents()
      }
      const y=300+group*550,bomber=game.spawnUnit(0,'b2',2600,y),target=game.spawnBuilding(1,'tower',2624,y,true)
      bomber.nuclearBombLoaded=true;faceB2Target(bomber,target);game.command(target.x,target.y,0,[bomber.id],'nuclear-strike')
      bombers.push(bomber)
      updateUntilNuclearWarnings(game,[bomber])
      game.drainEvents()
      assert.equal(bomber.nuclearCountdown,NUCLEAR_COUNTDOWN_SECONDS,`${mapId}/${warningGap}s: bomber ${group+1} should establish a warning before this test measures wave reservations (${nuclearMissionDebug(game,bombers)})`)
      bomber.maxHp=UNIT.b2.hp;bomber.hp=UNIT.b2.hp
      const waveDefenders=defenders.filter(unit=>unit.targetId===bomber.id)
      assert.equal(waveDefenders.length,6,`${mapId}/${warningGap}s: wave ${group+1} should get a new six-interceptor group`)
      const waveIds=new Set(waveDefenders.map(unit=>unit.id))
      for(const previousIds of waveDefenderIds)assert.equal([...waveIds].some(id=>previousIds.has(id)),false,`${mapId}/${warningGap}s: wave ${group+1} must keep a separate interceptor roster from earlier warnings`)
      waveDefenderIds.push(waveIds)
      if(group===0){
        assert.ok(waveDefenders.every(unit=>unit.nuclearDefenseTargetId===bomber.id),`${mapId}/${warningGap}s: the first committed roster should retain its bomber ID`)
        const checkpoint=game.checkpoint(),serializedRoster=checkpoint.state.units.filter(unit=>waveIds.has(unit.id))
        assert.deepEqual(serializedRoster.map(unit=>unit.id),[...waveIds].sort((a,b)=>a-b),`${mapId}/${warningGap}s: full checkpoint should retain every committed interceptor`)
        assert.ok(serializedRoster.every(unit=>unit.nuclearDefenseTargetId===bomber.id&&unit.nuclearDefenseTargetUntil>game.time),`${mapId}/${warningGap}s: full checkpoint should serialize every interceptor reservation`)
        const restored=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],mapId,'standard',true)
        assert.equal(restored.restoreCheckpoint(checkpoint),true,`${mapId}/${warningGap}s: checkpoint should restore a committed interceptor group`)
        assert.ok(waveDefenders.every(unit=>{const copy=restored.units.find(value=>value.id===unit.id);return copy?.nuclearDefenseTargetId===bomber.id&&copy.nuclearDefenseTargetUntil>game.time}),`${mapId}/${warningGap}s: restored interceptors should keep their committed bomber ID and reservation window (${JSON.stringify({time:game.time,bomberId:bomber.id,original:waveDefenders.map(unit=>({id:unit.id,target:unit.nuclearDefenseTargetId,until:unit.nuclearDefenseTargetUntil})),restored:waveDefenders.map(unit=>{const copy=restored.units.find(value=>value.id===unit.id);return copy?{id:copy.id,target:copy.nuclearDefenseTargetId,until:copy.nuclearDefenseTargetUntil}:null})})})`)
        firstRosterSurvivorId=waveDefenders[0].id
        for(const defender of waveDefenders.slice(1))defender.hp=0
        bomber.hp=0
      }
      if(group===1){
        const survivor=defenders.find(unit=>unit.id===firstRosterSurvivorId)
        assert.equal(survivor?.nuclearDefenseTargetId,bombers[0].id,`${mapId}/${warningGap}s: the lone survivor should retain its original bomber reservation`)
      }
    }
    assert.equal(defenders.filter(unit=>unit.hp>0&&unit.nuclearDefenseTargetId===bombers[0].id).length,1,`${mapId}/${warningGap}s: the original group should keep its lone surviving defender reservation`)
    assert.equal(defenders.filter(unit=>unit.hp>0&&unit.targetId===bombers[1].id).length,6,`${mapId}/${warningGap}s: wave two should retain all six defenders`)
    assert.equal(defenders.filter(unit=>unit.hp>0&&unit.targetId===bombers[2].id).length,6,`${mapId}/${warningGap}s: wave three should retain all six defenders`)
  }
})

test('AI 會在三張地圖的不同警報間隔下保留第二處防線並混編攔截',()=>{
  for(const mapId of ['strait','lowland','isles'])for(const warningGap of [0,2,4.5]){
    const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],mapId,'standard',true)
    game.era[1]=4;game.technologies[1]=['nuclear-engineering','strategic-nuclear-weapons']
    const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
    assert.ok(hq,`${mapId}/${warningGap}: AI needs its main base`)
    const direction=hq.x<WORLD.width/2?1:-1
    const airfield=game.spawnBuilding(1,'airfield',hq.x+direction*315,hq.y-255,true)
    const nuclearPlant=game.spawnBuilding(1,'nuclear-plant',hq.x+direction*390,hq.y-320,true)
    const posts=[
      {x:airfield.x,y:airfield.y+BUILDING.airfield.radius+80},
      {x:nuclearPlant.x+direction*(BUILDING['nuclear-plant'].radius+190),y:nuclearPlant.y}
    ]
    const defenders=posts.flatMap(post=>Array.from({length:6},(_,index)=>game.spawnUnit(1,'interceptor',post.x+direction*index*12,post.y)))
    const antiAir=Array.from({length:2},(_,index)=>game.spawnUnit(1,'aa-vehicle',posts[1].x+direction*index*18,posts[1].y))
    for(let tick=0;tick<81;tick++)game.update(.05)
    assert.ok(defenders.every(unit=>unit.guardPoint),`${mapId}/${warningGap}: AI should pre-stage both interceptor groups`)

    const first=game.spawnUnit(0,'b2',posts[0].x-direction*40,posts[0].y)
    first.nuclearBombLoaded=true;first.hp=first.maxHp=1e6
    const firstTarget=game.spawnBuilding(1,'tower',posts[0].x-direction*190,posts[0].y,true)
    faceB2Target(first,firstTarget)
    game.command(firstTarget.x,firstTarget.y,0,[first.id],'nuclear-strike')
    updateUntilNuclearWarnings(game,[first])
    assert.equal(first.nuclearCountdown,NUCLEAR_COUNTDOWN_SECONDS,`${mapId}/${warningGap}: first bomber should trigger a warning (${nuclearMissionDebug(game,[first])})`)
    const postGroup=(post)=>defenders.filter(unit=>unit.guardPoint&&Math.hypot(unit.guardPoint.x-post.x,unit.guardPoint.y-post.y)<1)
    const firstPostGroup=postGroup(posts[0]),secondPostGroup=postGroup(posts[1])
    assert.ok(firstPostGroup.length>0&&firstPostGroup.every(unit=>unit.targetId===first.id),`${mapId}/${warningGap}: interceptors assigned to the first post should intercept the first bomber (${JSON.stringify(firstPostGroup.map(unit=>({id:unit.id,targetId:unit.targetId,guardPoint:unit.guardPoint})))})`)
    assert.ok(secondPostGroup.length>0&&secondPostGroup.every(unit=>unit.targetId===null),`${mapId}/${warningGap}: the second post should remain reserved while outside the first post's guard area (${JSON.stringify(secondPostGroup.map(unit=>({id:unit.id,targetId:unit.targetId,guardPoint:unit.guardPoint})))})`)
    assert.ok(antiAir.every(unit=>unit.targetId===(mapId==='isles'?null:first.id)),`${mapId}/${warningGap}: anti-air vehicles should reinforce only an interception on their island`)

    for(let tick=0;tick<Math.round(warningGap/.05);tick++)game.update(.05)
    const second=game.spawnUnit(0,'b2',posts[1].x-direction*40,posts[1].y)
    second.nuclearBombLoaded=true;second.hp=second.maxHp=1e6
    const secondTarget=game.spawnBuilding(1,'tower',posts[1].x-direction*190,posts[1].y,true)
    faceB2Target(second,secondTarget)
    game.command(secondTarget.x,secondTarget.y,0,[second.id],'nuclear-strike')
    const secondTrace=[]
    for(let tick=0;tick<20*30&&second.hp>0&&second.nuclearCountdown===undefined;tick++){
      game.update(.05)
      if(tick%100===99)secondTrace.push({time:Number(game.time.toFixed(1)),x:Math.round(second.x),y:Math.round(second.y),heading:Number((second.heading??0).toFixed(3)),stage:second.nuclearPassStage??null,aim:second.nuclearAim?{x:Math.round(second.nuclearAim.x),y:Math.round(second.nuclearAim.y)}:null,target:second.target?{x:Math.round(second.target.x),y:Math.round(second.target.y)}:null,flightRemaining:Number((second.airFlightRemaining??0).toFixed(1)),geometry:nuclearPassGeometry(second)})
    }
    assert.equal(second.nuclearCountdown,NUCLEAR_COUNTDOWN_SECONDS,`${mapId}/${warningGap}: second bomber should trigger a separate warning (${nuclearMissionDebug(game,[first,second])},trace=${JSON.stringify(secondTrace)})`)
    assert.ok(firstPostGroup.every(unit=>unit.targetId===first.id),`${mapId}/${warningGap}: the first post group must keep its target`)
    assert.ok(secondPostGroup.every(unit=>unit.targetId===second.id),`${mapId}/${warningGap}: the second post group should respond from its post`)
    assert.ok(antiAir.every(unit=>unit.targetId===(mapId==='isles'?second.id:first.id)),`${mapId}/${warningGap}: anti-air vehicles must keep their island-local target`)
  }
})

test('核防線截擊機完成機場整補後回到原守點而非舊攻擊航點',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'lowland','standard',true)
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  const airfield=game.spawnBuilding(1,'airfield',hq.x,hq.y,true)
  const interceptor=game.spawnUnit(1,'interceptor',airfield.x,airfield.y)
  const guardPoint={x:airfield.x+BUILDING.airfield.radius+80,y:airfield.y}
  interceptor.guardPoint=guardPoint
  interceptor.behavior='defense'
  interceptor.airReturning=true
  interceptor.airServiceRemaining=.05
  interceptor.airReturnTarget={x:hq.x-420,y:hq.y+330}
  interceptor.airReturnTargetId=game.spawnBuilding(0,'tower',hq.x-420,hq.y+330,true).id
  game.update(.05)
  assert.deepEqual(interceptor.target,guardPoint,'serviced defenders should resume the assigned post')
  assert.equal(interceptor.targetId,null,'serviced defenders should discard the expired sortie target')
  assert.equal(interceptor.airReturning,undefined,'completed service should return the interceptor to active flight')
})

test('已鎖定的核防截擊機若錯過可命中期限會釋放預約並解除空組標記',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'lowland','standard',true)
  game.era[1]=4
  const bomber=game.spawnUnit(0,'b2',WORLD.width-120,WORLD.height-120)
  bomber.nuclearBombLoaded=true;bomber.nuclearCountdown=10;bomber.nuclearTargetTeam=1;bomber.nuclearAim={x:420,y:420};bomber.nuclearDefenseGroupCommitted=true
  const interceptor=game.spawnUnit(1,'interceptor',100,100)
  interceptor.targetId=bomber.id;interceptor.nuclearDefenseTargetId=bomber.id;interceptor.nuclearDefenseTargetUntil=9
  const staleGoal={x:1200,y:1000}
  game.movementRoutes.set(interceptor.id,{goal:staleGoal,waypoints:[{x:850,y:800}],index:0})
  game.movementProgress.set(interceptor.id,{goal:staleGoal,bestDistance:900,lastProgressTick:game.tick})
  game.movementRetryAt.set(interceptor.id,{goal:staleGoal,tick:game.tick+20})
  game.movementCoastEscape.set(interceptor.id,{heading:Math.PI/2,tick:game.tick})
  game.update(.05)
  assert.equal(interceptor.nuclearDefenseTargetId,undefined,'an active bomber must not keep a reservation after the interceptor can no longer land a shot before impact')
  assert.equal(interceptor.targetId,null,'released interceptors should clear the stale bomber target')
  assert.equal(bomber.nuclearDefenseGroupCommitted,undefined,'a group with no remaining useful interceptor must become eligible for a later fresh assignment')
  assert.equal(game.movementRoutes.has(interceptor.id),false,'a released interceptor must discard the obsolete pursuit route before returning to its guard post')
  assert.equal(game.movementProgress.has(interceptor.id),false,'a released interceptor must discard pursuit progress for the obsolete bomber target')
  assert.equal(game.movementRetryAt.has(interceptor.id),false,'a released interceptor must discard retry state for the obsolete bomber target')
  assert.equal(game.movementCoastEscape.has(interceptor.id),false,'a released interceptor must discard stale coast-escape state')
})

test('已失效核警報目標會立即釋放截擊機供下一波使用',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'lowland','standard',true)
  game.era[1]=4
  const destroyed=game.spawnUnit(0,'b2',180,100)
  destroyed.hp=0;destroyed.nuclearBombLoaded=true;destroyed.nuclearCountdown=8;destroyed.nuclearTargetTeam=1;destroyed.nuclearAim={x:480,y:100}
  const incoming=game.spawnUnit(0,'b2',270,100)
  incoming.nuclearBombLoaded=true;incoming.nuclearCountdown=10;incoming.nuclearTargetTeam=1;incoming.nuclearAim={x:520,y:100}
  const interceptor=game.spawnUnit(1,'interceptor',100,100)
  interceptor.targetId=destroyed.id;interceptor.nuclearDefenseTargetId=destroyed.id;interceptor.nuclearDefenseTargetUntil=9
  game.update(.05)
  assert.equal(interceptor.nuclearDefenseTargetId,incoming.id,'a destroyed bomber must not hold a live interceptor reservation through the lease window')
  assert.equal(interceptor.targetId,incoming.id,'the released interceptor should join the next active nuclear warning immediately')
})

test('核能時代 AI 會將截擊機防線維持六架並補足全損兵力',()=>{
  const factions=['jianguo','guoyu','shiyou'],maps=['strait','lowland','isles'],difficulties=['easy','standard','hard']
  for(const mapId of maps)for(const faction of factions)for(const difficulty of difficulties){
    const game=new RTSGame('jianguo',faction,false,2,[1],[0,1],mapId,difficulty,true)
    game.era[1]=4
    game.technologies[1].push('strategic-nuclear-weapons')
    game.wallets[1]={food:9000,wood:9000,stone:9000,metal:9000,fuel:9000}
    game.spawnBuilding(1,'airfield',WORLD.width-500,850,true)
    for(let index=0;index<5;index++)game.spawnBuilding(1,'house',WORLD.width-700+index*75,1050,true)
    for(let turn=0;turn<8;turn++)game.aiTurn(1)
    const ready=game.units.filter(unit=>unit.team===1&&unit.type==='interceptor').length
    const queued=game.buildings.filter(building=>building.team===1).reduce((count,building)=>count+building.queue.filter(item=>item.type==='interceptor').length,0)
    assert.equal(ready+queued,6,`${mapId}/${faction}/${difficulty}: AI should reserve a six-interceptor nuclear-era defense`)
    for(const building of game.buildings.filter(building=>building.team===1))building.queue=[]
    const lost=Array.from({length:6},(_,index)=>game.spawnUnit(1,'interceptor',WORLD.width-950+index*12,850))
    for(const interceptor of lost)interceptor.hp=0
    game.update(.05)
    for(let turn=0;turn<8;turn++)game.aiTurn(1)
    const replacements=game.buildings.filter(building=>building.team===1).reduce((count,building)=>count+building.queue.filter(item=>item.type==='interceptor').length,0)
    assert.equal(replacements,6,`${mapId}/${faction}/${difficulty}: AI should queue replacements after losing its interceptor defense`)
  }
})

test('B-2 核爆與焦土狀態可跨三地圖、三勢力配對及雙方 checkpoint 還原',()=>{
  const factions=['jianguo','guoyu','shiyou'],maps=['strait','lowland','isles']
  for(const attacker of factions)for(const defender of factions)for(const mapId of maps){
    const game=new RTSGame(attacker,defender,false,2,[],undefined,mapId,'easy',true)
    game.era[0]=4
    const bomber=game.spawnUnit(0,'b2',1450,920)
    bomber.nuclearBombLoaded=true
    bomber.nuclearCountdown=.05
    bomber.nuclearAim={x:1550,y:920}
    bomber.nuclearTargetTeam=1
    const previous=[0,1].map(team=>game.checkpointFor(team))
    game.update(.05)
    assert.ok(game.events.some(event=>event.type==='nuclear-explosion'),`${mapId}/${attacker}/${defender}: loaded B-2 should detonate`)
    assert.equal(game.events.filter(event=>event.type==='nuclear-explosion').length,1,`${mapId}/${attacker}/${defender}: target detonation must not trigger a second blast from the loaded bomber`)
    assert.equal(game.falloutZones.length,1,`${mapId}/${attacker}/${defender}: blast should leave one persistent fallout zone`)
    for(const team of [0,1]){
      const current=game.checkpointFor(team),transfer=checkpointTransfer(previous[team],current)
      assert.ok(transfer,`${mapId}/${attacker}/${defender}: seat ${team} should receive the nuclear event in a checkpoint transfer`)
      const applied=transfer.kind==='delta'?applyCheckpointDelta(previous[team],transfer.delta):transfer.state
      assert.deepEqual(applied,current,`${mapId}/${attacker}/${defender}: seat ${team} checkpoint transfer should preserve blast and fallout state`)
      const peer=new RTSGame('jianguo')
      assert.equal(peer.restoreCheckpoint(current),true,`${mapId}/${attacker}/${defender}: seat ${team} checkpoint should restore`)
      assert.deepEqual(peer.falloutZones,game.falloutZones,`${mapId}/${attacker}/${defender}: fallout state should synchronize to seat ${team}`)
    }
  }
  const unarmed=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true)
  const bomber=unarmed.spawnUnit(0,'b2',1200,850)
  unarmed.damage(bomber,UNIT.b2.hp+1,'interceptor',1)
  assert.equal(unarmed.events.some(event=>event.type==='nuclear-explosion'),false,'an unarmed B-2 crash must not create a nuclear explosion')
  assert.equal(unarmed.falloutZones.length,0,'an unarmed B-2 crash must not leave nuclear fallout')
})

test('三地圖、三勢力與三種難度的 AI 都會製造核彈並訓練裝彈 B-2',()=>{
  const factions=['jianguo','guoyu','shiyou'],maps=['strait','lowland','isles'],difficulties=['easy','standard','hard']
  for(const mapId of maps)for(const faction of factions)for(const difficulty of difficulties){
    const prepare=(warheads)=>{
      const game=new RTSGame('jianguo',faction,true,2,[1],undefined,mapId,difficulty,true)
      game.era[1]=4
      game.technologies[1]=['nuclear-engineering','strategic-nuclear-weapons']
      game.wallets[1]={food:9000,wood:9000,stone:9000,metal:9000,fuel:9000}
      const hq=game.buildings.find(building=>building.type==='hq'&&building.team===1)
      assert.ok(hq,`${mapId}/${faction}/${difficulty}: AI should have a main base`)
      game.spawnBuilding(1,'nuclear-plant',hq.x-260,hq.y-180,true)
      const airfield=game.spawnBuilding(1,'airfield',hq.x-190,hq.y+190,true)
      game.spawnBuilding(1,'house',hq.x-360,hq.y+300,true)
      game.spawnBuilding(1,'house',hq.x-460,hq.y+300,true)
      game.nuclearWarheads[1]=warheads
      game.aiTurn(1)
      return{game,airfield}
    }
    const manufacturing=prepare(0)
    assert.ok(manufacturing.game.nuclearBombQueue[1],`${mapId}/${faction}/${difficulty}: AI should start nuclear-bomb manufacture`)
    const training=prepare(1)
    assert.ok(training.airfield.queue.some(item=>item.type==='b2'&&item.nuclearBombLoaded),`${mapId}/${faction}/${difficulty}: AI should reserve a warhead and queue an armed B-2`)
    assert.equal(training.game.nuclearWarheads[1],0,`${mapId}/${faction}/${difficulty}: queued B-2 should consume its reserved warhead`)
  }
})

test('核能 AI 同時保留 B-2 與巨神兵支線的下一階段資源',()=>{
  const game=new RTSGame('jianguo','jianguo',true,2,[1],[0,1],'strait','standard',true)
  game.era[1]=4
  game.technologies[1]=['nuclear-engineering','strategic-nuclear-weapons','giant-mech-engineering']
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  game.spawnBuilding(1,'nuclear-plant',hq.x-260,hq.y-180,true)
  game.spawnBuilding(1,'airfield',hq.x-190,hq.y+190,true)
  game.nuclearWarheads[1]=1
  const combined=(mechGoal)=>Object.fromEntries(Object.keys(UNIT.b2.cost).map(resource=>[resource,UNIT.b2.cost[resource]+mechGoal[resource]]))
  assert.deepEqual(game.aiNuclearGoalReserve(1,true),combined(BUILDING['mech-yard'].cost),'B-2 funding and the mech-yard goal should be reserved together')
  game.spawnBuilding(1,'mech-yard',hq.x+260,hq.y-180,true)
  assert.deepEqual(game.aiNuclearGoalReserve(1,true),combined(UNIT['giant-mech'].cost),'B-2 funding and the first giant-mech goal should be reserved together')
})

test('已研究巨神兵工程時，港口重建與群島拓展預留不得卡住機甲工坊',()=>{
  const game=new RTSGame('jianguo','jianguo',true,2,[1],[0,1],'isles','standard',true)
  game.era[1]=4
  game.time=600
  game.technologies[1]=['nuclear-engineering','giant-mech-engineering']
  game.wallets[1]={food:2000,wood:BUILDING['mech-yard'].cost.wood,stone:2000,metal:2000,fuel:2000}
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  game.spawnBuilding(1,'airfield',hq.x+260,hq.y+190,true)
  game.spawnBuilding(1,'nuclear-plant',hq.x-260,hq.y-180,true)
  assert.equal(game.aiNeedsArmyTransport(1),true,'later-isles AI with no army transport should have a transport goal')
  assert.equal(game.aiNeedsIslandFoothold(1),true,'without an outpost, the AI should still have an island foothold goal')
  assert.equal(game.aiBuildingReserve(1,'mech-yard').wood,0,'a researched mech yard must outrank dock, transport, and outpost wood reserves')
  assert.equal(game.aiCanAffordBuilding(1,'mech-yard'),true,'完成巨神兵工程後，即使港口遭摧毀，足額工坊木材也應能開工')
})

test('核能時代的核工程前置鍛造場不被低優先預留卡住',()=>{
  const game=new RTSGame('jianguo','jianguo',true,2,[1],[0,1],'isles','standard',true)
  game.era[1]=4
  game.time=600
  game.wallets[1]={food:9000,wood:BUILDING.forge.cost.wood,stone:9000,metal:9000,fuel:9000}
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  game.spawnBuilding(1,'airfield',hq.x+260,hq.y+190,true)
  assert.equal(game.hasTech(1,'nuclear-engineering'),false,'the forge is still the nuclear-engineering prerequisite')
  assert.equal(game.aiNeedsArmyTransport(1),true,'the Isles AI should still have a competing transport reserve')
  assert.equal(game.aiNeedsIslandFoothold(1),true,'the Isles AI should still have a competing outpost reserve')
  assert.equal(game.aiBuildingReserve(1,'forge').wood,0,'nuclear-engineering prerequisite must outrank the transport and outpost wood reserves')
  assert.equal(game.aiCanAffordBuilding(1,'forge'),true,'exactly affordable forge materials must not be blocked by lower-priority reserves')
})

test('核警報後 AI 不會把陣亡截擊機算入現役防空數量',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  game.era[1]=3
  game.wallets[1]={food:5000,wood:5000,stone:5000,metal:5000,fuel:5000}
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  const airfield=game.spawnBuilding(1,'airfield',hq.x+250,hq.y+180,true)
  for(let index=0;index<10;index++)game.spawnBuilding(1,'house',hq.x-320+index*70,hq.y-260,true)
  const defenders=Array.from({length:6},(_,index)=>game.spawnUnit(1,'interceptor',hq.x+index*30,hq.y+90))
  defenders[5].hp=0
  const bomber=game.spawnUnit(0,'b2',hq.x+900,hq.y+120)
  bomber.nuclearBombLoaded=true
  bomber.nuclearStrikeOrder=true
  bomber.nuclearAim={x:hq.x,y:hq.y}
  bomber.nuclearTargetTeam=1

  game.aiTurn(1)

  assert.ok(airfield.queue.some(item=>item.type==='interceptor'),'one lost interceptor should leave room for a replacement in the six-aircraft nuclear defense group')
})

test('已建立核防空編制可用核工程預留補回截擊機',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  game.era[1]=5
  game.technologies[1]=['nuclear-engineering','strategic-nuclear-weapons','giant-mech-engineering']
  game.wallets[1]={food:5000,wood:5000,stone:5000,metal:480,fuel:280}
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  const airfield=game.spawnBuilding(1,'airfield',hq.x+250,hq.y+180,true)
  game.spawnBuilding(1,'nuclear-plant',hq.x-260,hq.y+180,true)
  game.spawnBuilding(1,'mech-yard',hq.x-260,hq.y-180,true)
  for(let index=0;index<10;index++)game.spawnBuilding(1,'house',hq.x-320+index*70,hq.y-260,true)
  game.spawnUnit(1,'interceptor',hq.x+40,hq.y+90)
  game.spawnUnit(1,'interceptor',hq.x+80,hq.y+90)
  assert.ok((game.aiNuclearGoalReserve(1,true)?.metal??0)>game.wallets[1].metal,'the fixture must have funds for interceptors but less than the competing nuclear reserve')

  game.aiTurn(1)

  assert.ok(airfield.queue.some(item=>item.type==='interceptor'),'nuclear engineering reserves must not suppress replacement training for the established six-interceptor defense')
})

test('三張地圖的自然 AI 長局都能完成核能鏈並在防空損失後實際補回截擊機',()=>{
  for(const mapId of ['strait','lowland','isles']){
    const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],mapId,'standard',true)
    let nuclearWarnings=0,nuclearExplosions=0,b2Produced=0
    const b2Readiness={completedAirfieldSeen:false,warheadSeen:false,affordableB2Seen:false,populationHeadroomMax:-Infinity,firstReadyTick:null,firstBudgetReadyTick:null,firstAiGateEligibleTick:null,firstCorePrerequisiteTick:null,corePrerequisiteTicks:0,lastCorePrerequisites:null}
    const b2Training={attempts:0,accepted:0,rejectedByReason:{},lastAttempt:null}
    const train=game.train.bind(game)
    game.train=(type,team=0,producerId)=>{
      if(type==='b2'&&team===1){
        b2Training.attempts++
        const reason=game.trainFailureReason(type,team,producerId)
        const accepted=train(type,team,producerId)
        if(accepted)b2Training.accepted++
        else b2Training.rejectedByReason[reason??'train returned false without reason']=(b2Training.rejectedByReason[reason??'train returned false without reason']??0)+1
        b2Training.lastAttempt={tick:game.tick,producerId:producerId??null,reason,accepted,wallet:{...game.wallets[team]},population:game.population(team),populationCap:game.populationCap(team),nuclearWarheads:game.nuclearWarheads[team]}
        return accepted
      }
      return train(type,team,producerId)
    }
    for(const hq of game.buildings.filter(building=>building.type==='hq'))hq.hp=1e9
    for(let i=0;i<30000;i++){
      game.update(.1)
      const airfieldReady=game.buildings.some(building=>building.team===1&&building.type==='airfield'&&building.hp>0&&building.progress>=1)
      const wallet=game.wallets[1],b2Cost=UNIT.b2.cost
      const b2Affordable=Object.keys(b2Cost).every(resource=>wallet[resource]>=b2Cost[resource])
      const populationHeadroom=game.populationCap(1)-game.population(1)-game.buildings.filter(building=>building.team===1).reduce((sum,building)=>sum+building.queue.reduce((queued,item)=>queued+UNIT[item.type].pop,0),0)
      b2Readiness.completedAirfieldSeen ||= airfieldReady
      b2Readiness.warheadSeen ||= game.nuclearWarheads[1]>0
      b2Readiness.affordableB2Seen ||= b2Affordable
      b2Readiness.populationHeadroomMax=Math.max(b2Readiness.populationHeadroomMax,populationHeadroom)
      const alreadyQueued=game.buildings.filter(building=>building.team===1).some(building=>building.queue.some(item=>item.type==='b2'))
      const b2Count=game.units.filter(unit=>unit.team===1&&unit.type==='b2').length+game.buildings.filter(building=>building.team===1).reduce((count,building)=>count+building.queue.filter(item=>item.type==='b2').length,0)
      const corePrerequisites=game.era[1]>=4&&game.hasTech(1,'strategic-nuclear-weapons')&&airfieldReady&&game.nuclearWarheads[1]>0
      const mechStillNeeded=game.hasTech(1,'giant-mech-engineering')&&!game.units.some(unit=>unit.team===1&&unit.type==='giant-mech')&&!game.buildings.some(building=>building.team===1&&building.queue.some(item=>item.type==='giant-mech'))
      const queuedPopulation=game.buildings.filter(building=>building.team===1).reduce((sum,building)=>sum+building.queue.reduce((queued,item)=>queued+UNIT[item.type].pop,0),0)
      const armyTransportNeeded=game.aiNeedsArmyTransport(1),islandFootholdNeeded=game.aiNeedsIslandFoothold(1),nuclearGoalReserve=game.aiNuclearGoalReserve(1,true)??Object.fromEntries(Object.keys(UNIT.b2.cost).map(resource=>[resource,0]))
      const reservedPopulationHeadroom=game.populationCap(1)-game.population(1)-queuedPopulation-UNIT.b2.pop-(mechStillNeeded?UNIT['giant-mech'].pop:0)-(armyTransportNeeded?UNIT.transport.pop:0)
      const b2ResourceGate=Object.fromEntries(Object.keys(UNIT.b2.cost).map(resource=>{
        const spend=UNIT.b2.cost[resource],retainedNuclearGoal=Math.max(0,nuclearGoalReserve[resource]-spend),transportReserve=armyTransportNeeded?UNIT.transport.cost[resource]:0,outpostReserve=islandFootholdNeeded?BUILDING.outpost.cost[resource]:0,navalWoodReserve=resource==='wood'?game.aiNavalWoodReserve(1,false,'b2'):0,available=wallet[resource]-spend,required=retainedNuclearGoal+transportReserve+outpostReserve+navalWoodReserve
        return[resource,{available,required,headroom:available-required}]
      }))
      const b2BudgetReady=Object.values(b2ResourceGate).every(value=>value.headroom>=0)&&reservedPopulationHeadroom>=0
      const b2AiGateEligible=corePrerequisites&&b2Count<AI_NUCLEAR_B2_FLEET_TARGET&&(!mechStillNeeded||b2BudgetReady)
      if(corePrerequisites){b2Readiness.firstCorePrerequisiteTick??=game.tick;b2Readiness.corePrerequisiteTicks++;b2Readiness.lastCorePrerequisites={tick:game.tick,b2Count,alreadyQueued,populationHeadroom,reservedPopulationHeadroom,mechStillNeeded,armyTransportNeeded,islandFootholdNeeded,b2BudgetReady,b2AiGateEligible,b2ResourceGate,trainFailureReason:game.trainFailureReason('b2',1,game.buildings.find(building=>building.team===1&&building.type==='airfield'&&building.hp>0&&building.progress>=1)?.id),nuclearGoalReserve,wallet:{...wallet}}}
      if(b2Readiness.firstReadyTick===null&&corePrerequisites&&b2Count<AI_NUCLEAR_B2_FLEET_TARGET&&b2Affordable&&populationHeadroom>=UNIT.b2.pop)b2Readiness.firstReadyTick=game.tick
      if(b2Readiness.firstBudgetReadyTick===null&&corePrerequisites&&b2Count<AI_NUCLEAR_B2_FLEET_TARGET&&b2Affordable&&b2BudgetReady)b2Readiness.firstBudgetReadyTick=game.tick
      if(b2Readiness.firstAiGateEligibleTick===null&&b2AiGateEligible)b2Readiness.firstAiGateEligibleTick=game.tick
      for(const event of game.drainEvents()){
        if(event.type==='nuclear-warning')nuclearWarnings++
        if(event.type==='nuclear-explosion')nuclearExplosions++
        if(event.type==='train'&&event.team===1&&event.unitType==='b2')b2Produced++
      }
    }
    for(let tail=0;tail<200&&game.units.some(unit=>unit.type==='b2'&&unit.nuclearCountdown!==undefined);tail++){
      game.update(.1)
      for(const event of game.drainEvents()){
        if(event.type==='nuclear-warning')nuclearWarnings++
        if(event.type==='nuclear-explosion')nuclearExplosions++
        if(event.type==='train'&&event.team===1&&event.unitType==='b2')b2Produced++
      }
    }
    const nuclearChainState={era:game.era[1],eraQueue:game.eraQueue[1],technologies:game.technologies[1],researchQueue:game.researchQueue[1],wallet:{...game.wallets[1]},population:game.population(1),populationCap:game.populationCap(1),workers:game.units.filter(unit=>unit.team===1&&unit.type==='worker').map(unit=>({id:unit.id,hp:Math.round(unit.hp),region:game.mapId==='isles'?landRegionAt(game.mapId,unit.x,unit.y):undefined,buildingId:unit.buildingId??null,harvestId:unit.harvestId,boardTargetId:unit.boardTargetId,embarkedOn:unit.embarkedOn,carrying:Math.round(unit.carrying),target:unit.target?{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}:null})),buildings:game.buildings.filter(building=>building.team===1&&['forge','nuclear-plant','mech-yard','airfield','mine','quarry','windfarm','house','outpost'].includes(building.type)).map(building=>({type:building.type,hp:Math.round(building.hp),progress:Number(building.progress.toFixed(2)),queue:building.queue.map(item=>({type:item.type,remaining:Number(item.remaining.toFixed(1))}))})),readiness:b2Readiness,training:b2Training,constructionDiagnostics:game.units.filter(unit=>unit.team===1&&unit.type==="worker"&&unit.buildingId!==undefined).map(unit=>{const building=game.buildings.find(item=>item.id===unit.buildingId),builders=building?game.units.filter(item=>item.buildingId===building.id).sort((a,b)=>a.id-b.id):[],index=builders.findIndex(item=>item.id===unit.id),workPoint=building?game.constructionWorkPoint(building,Math.max(0,index),Math.max(1,builders.length)):null,distance=building?Math.hypot(unit.x-building.x,unit.y-building.y):null,route=game.movementRoutes.get(unit.id);return{workerId:unit.id,x:Math.round(unit.x),y:Math.round(unit.y),buildingId:unit.buildingId,building:building?{type:building.type,x:Math.round(building.x),y:Math.round(building.y),progress:Number(building.progress.toFixed(3))}:null,distance:distance===null?null:Math.round(distance),workPoint,withinWorkRadius:building?distance<=(building.type==="dock"?BUILDING.dock.radius+55:BUILDING[building.type].radius+30):false,route:route?{goal:route.goal,index:route.index,next:route.waypoints[route.index]??null}:null,retry:game.movementRetryAt.get(unit.id)??null}})}
    for(const tech of ['nuclear-engineering','giant-mech-engineering','strategic-nuclear-weapons'])assert.ok(game.hasTech(1,tech),`${mapId}: AI 長局應完成${tech} (${JSON.stringify(nuclearChainState)})`)
    for(const type of ['nuclear-plant','mech-yard'])assert.ok(game.buildings.some(building=>building.team===1&&building.type===type&&building.progress>=1),`${mapId}: AI 長局應完成${type}`)
    for(let tick=0;tick<600&&game.buildings.some(building=>building.team===1&&building.queue.some(item=>item.type==='giant-mech'));tick++){game.update(.1);for(const event of game.drainEvents())if(event.type==='train'&&event.team===1&&event.unitType==='b2')b2Produced++}
    const b2ProductionState={era:game.era[1],technologies:game.technologies[1],population:game.population(1),populationCap:game.populationCap(1),wallet:{...game.wallets[1]},nuclearWarheads:game.nuclearWarheads[1],nuclearBombQueue:game.nuclearBombQueue[1],b2Produced,b2Readiness,b2Training,b2Units:game.units.filter(unit=>unit.team===1&&unit.type==='b2').map(unit=>({id:unit.id,hp:Math.round(unit.hp),loaded:unit.nuclearBombLoaded,countdown:unit.nuclearCountdown})),houses:game.buildings.filter(building=>building.team===1&&building.type==='house').map(building=>({id:building.id,x:Math.round(building.x),y:Math.round(building.y),hp:Math.round(building.hp),progress:Number(building.progress.toFixed(2)),builders:game.units.filter(unit=>unit.team===1&&unit.buildingId===building.id&&unit.hp>0).map(unit=>unit.id)})),workers:game.units.filter(unit=>unit.team===1&&unit.type==='worker').map(unit=>({id:unit.id,hp:Math.round(unit.hp),x:Math.round(unit.x),y:Math.round(unit.y),buildingId:unit.buildingId??null,harvestId:unit.harvestId,target:unit.target?{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}:null,boardTargetId:unit.boardTargetId,embarkedOn:unit.embarkedOn})),airfields:game.buildings.filter(building=>building.team===1&&building.type==='airfield').map(building=>({hp:Math.round(building.hp),progress:Number(building.progress.toFixed(2)),queue:building.queue.map(item=>({type:item.type,remaining:item.remaining}))})),nuclearPlants:game.buildings.filter(building=>building.team===1&&building.type==='nuclear-plant').map(building=>({hp:Math.round(building.hp),progress:Number(building.progress.toFixed(2))})),mechYards:game.buildings.filter(building=>building.team===1&&building.type==='mech-yard').map(building=>({hp:Math.round(building.hp),progress:Number(building.progress.toFixed(2))}))}
    assert.ok(b2Produced>0,`${mapId}: AI 長局應生產 B-2 (${JSON.stringify(b2ProductionState)})`)
    const nuclearMissionState=game.units.filter(unit=>unit.team===1&&unit.type==='b2').map(unit=>({id:unit.id,hp:Math.round(unit.hp),loaded:unit.nuclearBombLoaded??false,countdown:unit.nuclearCountdown??null,strikeOrder:unit.nuclearStrikeOrder??false,passStage:unit.nuclearPassStage??null,aim:unit.nuclearAim?{x:Math.round(unit.nuclearAim.x),y:Math.round(unit.nuclearAim.y)}:null,targetId:unit.targetId,target:unit.target?{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}:null,heading:Number((unit.heading??0).toFixed(3)),returning:unit.airReturning??false,flightRemaining:Number((unit.airFlightRemaining??0).toFixed(1))}))
    assert.ok(nuclearWarnings>0,`${mapId}: natural AI nuclear long game should launch an armed B-2 warning (${JSON.stringify({nuclearWarnings,nuclearExplosions,b2ProductionState,nuclearMissionState,enemyHeadquarters:game.buildings.filter(building=>building.type==='hq'&&building.team!==1).map(building=>({team:building.team,hp:Math.round(building.hp),x:Math.round(building.x),y:Math.round(building.y)}))})})`)
    assert.ok(nuclearExplosions>=nuclearWarnings,`${mapId}: every launched nuclear warning should resolve as an explosion event`)
    const interceptorCount=game.units.filter(unit=>unit.team===1&&unit.type==='interceptor').length+game.buildings.filter(building=>building.team===1).reduce((sum,building)=>sum+building.queue.filter(item=>item.type==='interceptor').length,0)
    const queuedPopulation=game.buildings.filter(building=>building.team===1).reduce((sum,building)=>sum+building.queue.reduce((queued,item)=>queued+UNIT[item.type].pop,0),0)
    const interceptorDefenseState={interceptorCount,active:game.units.filter(unit=>unit.team===1&&unit.type==='interceptor').map(unit=>({id:unit.id,hp:Math.round(unit.hp),guardPoint:unit.guardPoint,targetId:unit.targetId})),queues:game.buildings.filter(building=>building.team===1&&building.type==='airfield').map(building=>building.queue.map(item=>({type:item.type,remaining:Number(item.remaining.toFixed(1))}))),wallet:game.wallets[1],population:game.population(1),queuedPopulation,populationCap:game.populationCap(1),freePopulation:game.populationCap(1)-game.population(1)-queuedPopulation,era:game.era[1],technologies:game.technologies[1]}
    assert.ok(interceptorCount>=6,`${mapId}: natural AI long game should maintain its six-interceptor nuclear defense (${JSON.stringify(interceptorDefenseState)})`)
    for(const interceptor of game.units.filter(unit=>unit.team===1&&unit.type==='interceptor'))interceptor.hp=0
    for(let i=0;i<9000;i++)game.update(.1)
    const activeInterceptors=game.units.filter(unit=>unit.team===1&&unit.type==='interceptor').sort((a,b)=>a.id-b.id)
    const replacementInterceptors=activeInterceptors.length
    const replacementQueue=game.buildings.filter(building=>building.team===1).flatMap(building=>building.queue.filter(item=>item.type==='interceptor').map(item=>item.remaining))
    assert.ok(replacementInterceptors>=6,`${mapId}: AI should complete training and restore six interceptors within 900 simulated seconds after a full defense loss (active=${replacementInterceptors},queued=${replacementQueue.length},wallet=${JSON.stringify(game.wallets[1])})`)
    const airfield=game.buildings.find(building=>building.team===1&&building.type==='airfield'&&building.progress>=1)
    const nuclearPlant=game.buildings.find(building=>building.team===1&&building.type==='nuclear-plant'&&building.progress>=1)
    const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
    const direction=hq.x<WORLD.width/2?1:-1
    assert.ok(airfield&&nuclearPlant,`${mapId}: nuclear defense posts need a completed airfield and nuclear plant`)
    assert.ok(activeInterceptors.every(unit=>unit.guardPoint),`${mapId}: AI interceptors should remain assigned to defensive posts`)
    assert.equal(activeInterceptors.filter(unit=>Math.hypot(unit.guardPoint.x-(airfield.x),unit.guardPoint.y-(airfield.y+BUILDING.airfield.radius+80))<1).length,3,`${mapId}: three interceptors should guard the airfield`)
    assert.equal(activeInterceptors.filter(unit=>Math.hypot(unit.guardPoint.x-(nuclearPlant.x+direction*(BUILDING['nuclear-plant'].radius+190)),unit.guardPoint.y-nuclearPlant.y)<1).length,3,`${mapId}: three interceptors should guard the nuclear plant`)
    const interceptorOrbitRadius=Math.max(92,Math.min(170,UNIT.interceptor.range*.54),180*1.15)
    const offOrbit=activeInterceptors.map(unit=>{
      const orbitDistance=Math.hypot(unit.x-unit.guardPoint.x,unit.y-unit.guardPoint.y)
      const inboundToPost=Boolean(unit.target&&Math.hypot(unit.target.x-unit.guardPoint.x,unit.target.y-unit.guardPoint.y)<1)
      const orbitCommand=Boolean(unit.target&&Math.abs(Math.hypot(unit.target.x-unit.guardPoint.x,unit.target.y-unit.guardPoint.y)-interceptorOrbitRadius)<24)
      const servicing=unit.airReturning===true||unit.airServiceRemaining!==undefined
      const committedIntercept=unit.nuclearDefenseTargetId!==undefined
      const engaging=unit.targetId!==null&&unit.targetId!==undefined
      return{id:unit.id,x:unit.x,y:unit.y,guardPoint:unit.guardPoint,target:unit.target,targetId:unit.targetId,nuclearDefenseTargetId:unit.nuclearDefenseTargetId,airReturning:unit.airReturning,airServiceRemaining:unit.airServiceRemaining,orbitDistance,inboundToPost,orbitCommand,servicing,committedIntercept,engaging}
    }).filter(unit=>Math.abs(unit.orbitDistance-interceptorOrbitRadius)>=90&&!unit.inboundToPost&&!unit.orbitCommand&&!unit.servicing&&!unit.committedIntercept&&!unit.engaging)
    assert.equal(offOrbit.length,0,`${mapId}: each replacement interceptor should either hold its designed defensive orbit or have an active arrival, engagement or service order (${JSON.stringify(offOrbit)})`)
  }
})

test('剛補回且已在守點中心的截擊機立即取得盤旋航點',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  game.era[1]=4
  game.technologies[1]=['strategic-nuclear-weapons']
  game.wallets[1]={food:9000,wood:9000,stone:9000,metal:9000,fuel:9000}
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  const airfield=game.spawnBuilding(1,'airfield',hq.x+500,hq.y+300,true)
  const nuclearPlant=game.spawnBuilding(1,'nuclear-plant',hq.x-500,hq.y+300,true)
  const posts=[{x:airfield.x,y:airfield.y+BUILDING.airfield.radius+80},{x:nuclearPlant.x- (BUILDING['nuclear-plant'].radius+190),y:nuclearPlant.y}]
  for(const post of posts)for(let index=0;index<3;index++){
    const defender=game.spawnUnit(1,'interceptor',post.x+index*45,post.y+index*35)
    defender.guardPoint={...post}
    defender.behavior='defense'
  }
  const post=posts[0]
  const interceptor=game.spawnUnit(1,'interceptor',post.x,post.y)
  interceptor.x=post.x;interceptor.y=post.y
  interceptor.guardPoint={...post}
  interceptor.target=null

  game.aiTurn(1)

  assert.ok(interceptor.target,'a replacement at the post must receive a movement target immediately')
  const targetOrbit=Math.hypot(interceptor.target.x-post.x,interceptor.target.y-post.y)
  const expectedOrbit=Math.max(92,Math.min(170,UNIT.interceptor.range*.54),180*1.15)
  assert.ok(Math.abs(targetOrbit-expectedOrbit)<1,`replacement should be sent directly to its designed orbit (${targetOrbit})`)
  assert.equal(game.units.filter(unit=>unit.team===1&&unit.type==='interceptor'&&unit.guardPoint&&Math.hypot(unit.guardPoint.x-posts[0].x,unit.guardPoint.y-posts[0].y)<1).length,4,'adding a replacement must not pull the three established airfield defenders off their post')
  assert.equal(game.units.filter(unit=>unit.team===1&&unit.type==='interceptor'&&unit.guardPoint&&Math.hypot(unit.guardPoint.x-posts[1].x,unit.guardPoint.y-posts[1].y)<1).length,3,'adding a replacement must preserve the second three-plane defensive line')
})

test('守點內圈的替補截擊機使用持續航點移至設計盤旋半徑',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'isles','standard',true)
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  const post={x:hq.x-240,y:hq.y+180}
  const interceptor=game.spawnUnit(1,'interceptor',post.x-68,post.y-54)
  interceptor.guardPoint={...post}
  interceptor.behavior='defense'

  game.update(.05)

  assert.ok(interceptor.target,'an interceptor inside the orbit should retain a staging movement target')
  const targetRadius=Math.hypot(interceptor.target.x-post.x,interceptor.target.y-post.y)
  const expectedRadius=Math.max(92,Math.min(170,UNIT.interceptor.range*.54),180*1.15)
  assert.ok(Math.abs(targetRadius-expectedRadius)<1,`the persistent staging target should land on the designed ring (${targetRadius})`)
})

test('群島機甲工坊遵守前哨領土並使用外島工人施工',()=>{
  const game=new RTSGame('jianguo','guoyu',true,4,[1],[0,1,2,3],'isles','standard',true)
  game.era[1]=4
  game.technologies[1]=['nuclear-engineering','giant-mech-engineering']
  game.wallets[1]={food:9000,wood:9000,stone:9000,metal:9000,fuel:9000}
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  game.buildings=game.buildings.filter(building=>building.team!==1||building.type==='hq')
  game.units=game.units.filter(unit=>unit.team!==1||unit.type!=='worker')
  const workerIsland=MAPS.isles.islands.findIndex((_,region)=>region!==landRegionAt('isles',hq.x,hq.y))
  assert.ok(workerIsland>=0,'must select an island away from the AI headquarters')
  const island=MAPS.isles.islands[workerIsland]
  const islandNode=game.nodes.find(node=>landRegionAt('isles',node.x,node.y)===workerIsland&&node.amount>0)
  assert.ok(islandNode,'the worker island needs a live resource node for the gatherer reassignment case')
  const islandWorkers=[]
  for(let index=0;index<3;index++){
    const worker=game.spawnUnit(1,'worker',island.x+index*24,island.y+index*18)
    worker.harvestId=islandNode.id
    worker.target={x:islandNode.x,y:islandNode.y}
    islandWorkers.push(worker)
  }
  islandWorkers.push(game.spawnUnit(1,'worker',island.x-110,island.y-60),game.spawnUnit(1,'worker',island.x+125,island.y+75))
  const wasHarvesting=new Map(islandWorkers.map(worker=>[worker.id,worker.harvestId!==null]))

  assert.equal(game.aiMaintainBuilding(1,'mech-yard',{x:hq.x+130,y:hq.y+130}),false,'worker presence alone must not bypass the outpost territory rule')
  assert.equal(game.buildings.some(building=>building.team===1&&building.type==='mech-yard'),false,'an unclaimed worker island must not receive a strategic facility')
  game.spawnBuilding(1,'outpost',island.x+70,island.y+30,true)
  game.aiMaintainBuilding(1,'mech-yard',{x:hq.x+130,y:hq.y+130})

  const yard=game.buildings.find(building=>building.team===1&&building.type==='mech-yard')
  assert.ok(yard,'strategic building placement should use the claimed worker island when the HQ island has no workers')
  assert.equal(landRegionAt('isles',yard.x,yard.y),workerIsland,'the mech yard must be placed on the workers’ land region')
  assert.equal(game.units.filter(unit=>unit.team===1&&unit.type==='worker'&&unit.buildingId===yard.id).length,3,'local island gatherers should be reassigned and start construction immediately')
  const expectedBuilders=[...islandWorkers].sort((a,b)=>Number(wasHarvesting.get(a.id))-Number(wasHarvesting.get(b.id))||Math.hypot(a.x-yard.x,a.y-yard.y)-Math.hypot(b.x-yard.x,b.y-yard.y)||a.id-b.id).slice(0,3).map(worker=>worker.id).sort((a,b)=>a-b)
  const actualBuilders=game.units.filter(unit=>unit.team===1&&unit.type==='worker'&&unit.buildingId===yard.id).map(worker=>worker.id).sort((a,b)=>a-b)
  assert.deepEqual(actualBuilders,expectedBuilders,'builders should prefer idle workers, then the nearest workers to the actual island site')
})

test('群島一般 AI 對局能在可達位置建成核電廠與機甲工坊',()=>{
  const game=new RTSGame('guoyu','guoyu',true,2,[0,1],[0,1],'isles','standard',true)
  const mechYardBuildDiagnostics=[]
  const mechYardTimeline=[]
  const nuclearTimeline=[]
  const rememberMechYardBuildDiagnostic=value=>{mechYardBuildDiagnostics.push(value);if(mechYardBuildDiagnostics.length>32)mechYardBuildDiagnostics.shift()}
  const originalCanAffordBuilding=game.aiCanAffordBuilding.bind(game)
  game.aiCanAffordBuilding=(team,type)=>{
    const affordable=originalCanAffordBuilding(team,type)
    if(type==='mech-yard')rememberMechYardBuildDiagnostic({stage:'budget',team,time:Number(game.time.toFixed(1)),affordable,wallet:{...game.wallets[team]},reserve:game.aiBuildingReserve(team,type)})
    return affordable
  }
  const originalConstructionWorkPoint=game.constructionWorkPoint.bind(game)
  game.constructionWorkPoint=(building,index,count)=>{
    const point=originalConstructionWorkPoint(building,index,count)
    if(building.type==='mech-yard')rememberMechYardBuildDiagnostic({stage:'work-point',team:building.team,time:Number(game.time.toFixed(1)),region:landRegionAt('isles',building.x,building.y),available:Boolean(point),point:point?{x:Math.round(point.x),y:Math.round(point.y)}:null})
    return point
  }
  const originalBuildFailureReason=game.buildFailureReason.bind(game)
  game.buildFailureReason=(type,x,y,team,workerIds)=>{
    const reason=originalBuildFailureReason(type,x,y,team,workerIds)
    if(type==='mech-yard')rememberMechYardBuildDiagnostic({stage:'build-check',team,time:Number(game.time.toFixed(1)),region:landRegionAt('isles',x,y),workerIds:[...workerIds],reason:reason||null})
    return reason
  }
  for(let i=0;i<18000&&game.winner===null&&!game.draw;i++){
    game.update(.1)
    game.drainEvents()
    if(i%300===0)for(const team of [0,1]){
      if(game.time>480&&!game.buildings.some(building=>building.team===team&&building.type==='nuclear-plant'&&building.hp>0&&building.progress>=1)){
        const workers=game.units.filter(unit=>unit.team===team&&unit.type==='worker'&&unit.hp>0),transports=game.units.filter(unit=>unit.team===team&&unit.type==='transport'&&unit.hp>0)
        nuclearTimeline.push({team,time:Number(game.time.toFixed(1)),era:game.era[team],technologies:game.technologies[team].filter(tech=>['nuclear-engineering','giant-mech-engineering','strategic-nuclear-weapons','trade','renewables'].includes(tech)),researching:game.researchQueue[team]?{tech:game.researchQueue[team].tech,remaining:Number(game.researchQueue[team].remaining.toFixed(1))}:null,wallet:{...game.wallets[team]},plantAffordable:game.aiCanAffordBuilding(team,'nuclear-plant'),plantReserve:game.aiBuildingReserve(team,'nuclear-plant'),goalReserve:game.aiNuclearGoalReserve(team,true),buildings:game.buildings.filter(building=>building.team===team&&building.hp>0&&['hq','forge','dock','outpost','nuclear-plant','mech-yard','airfield'].includes(building.type)).map(building=>({type:building.type,region:landRegionAt('isles',building.x,building.y),x:Math.round(building.x),y:Math.round(building.y),progress:Number(building.progress.toFixed(2))})),workers:workers.map(unit=>({id:unit.id,region:landRegionAt('isles',unit.x,unit.y),resource:unit.aiResourceTarget??null,node:unit.harvestId,carrying:Math.round(unit.carrying),target:unit.target?{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}:null,buildingId:unit.buildingId,boardTargetId:unit.boardTargetId,embarkedOn:unit.embarkedOn})),transports:transports.map(unit=>({id:unit.id,region:landRegionAt('isles',unit.x,unit.y),target:unit.target?{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}:null,destinationRegion:unit.aiTransportDestinationRegion??null,cargo:game.units.filter(passenger=>passenger.embarkedOn===unit.id).map(passenger=>passenger.id),pending:game.units.filter(passenger=>passenger.boardTargetId===unit.id&&passenger.embarkedOn===null).map(passenger=>passenger.id)}))})
        if(nuclearTimeline.length>24)nuclearTimeline.shift()
      }
      if(!game.technologies[team].includes('giant-mech-engineering'))continue
      const yard=game.buildings.find(building=>building.team===team&&building.type==='mech-yard'&&building.hp>0)
      if(yard?.progress>=1)continue
      const workers=game.units.filter(unit=>unit.team===team&&unit.type==='worker'&&unit.hp>0)
      mechYardTimeline.push({team,time:Number(game.time.toFixed(1)),era:game.era[team],researching:game.researchQueue[team]?.tech??null,wallet:{...game.wallets[team]},affordable:game.aiCanAffordBuilding(team,'mech-yard'),reserve:game.aiBuildingReserve(team,'mech-yard'),yard:yard?{region:landRegionAt('isles',yard.x,yard.y),x:Math.round(yard.x),y:Math.round(yard.y),progress:Number(yard.progress.toFixed(3)),builders:workers.filter(worker=>worker.buildingId===yard.id).length}:null,workers:workers.map(worker=>({id:worker.id,region:landRegionAt('isles',worker.x,worker.y),harvestId:worker.harvestId,carrying:worker.carrying,target:worker.target?{x:Math.round(worker.target.x),y:Math.round(worker.target.y)}:null,buildingId:worker.buildingId,boardTargetId:worker.boardTargetId,shelteredIn:worker.shelteredIn,aiRecoveryBuildingId:worker.aiRecoveryBuildingId}))})
      if(mechYardTimeline.length>24)mechYardTimeline.shift()
    }
  }
  const nuclearEndState=[0,1].map(team=>({team,era:game.era[team],technologies:game.technologies[team],researching:game.researchQueue[team],wallet:game.wallets[team],buildings:game.buildings.filter(building=>building.team===team&&building.hp>0&&['hq','forge','dock','outpost','nuclear-plant','mech-yard'].includes(building.type)).map(building=>({type:building.type,region:landRegionAt('isles',building.x,building.y),x:Math.round(building.x),y:Math.round(building.y),progress:Number(building.progress.toFixed(2))})),workers:game.units.filter(unit=>unit.team===team&&unit.type==='worker'&&unit.hp>0).map(unit=>({id:unit.id,region:landRegionAt('isles',unit.x,unit.y),resource:unit.aiResourceTarget??null,node:unit.harvestId,buildingId:unit.buildingId,boardTargetId:unit.boardTargetId,embarkedOn:unit.embarkedOn}))}))
  assert.ok([0,1].some(team=>game.buildings.some(building=>building.team===team&&building.type==='nuclear-plant'&&building.progress>=1)&&game.technologies[team].includes('nuclear-engineering')),`AI should research nuclear engineering and build a reachable nuclear plant before the match ends (time=${game.time.toFixed(1)},winner=${game.winner},draw=${game.draw},end=${JSON.stringify(nuclearEndState)},timeline=${JSON.stringify(nuclearTimeline)})`)
  const mechProgress=[0,1].map(team=>{
    const yard=game.buildings.find(building=>building.team===team&&building.type==='mech-yard')
    const plant=game.buildings.find(building=>building.team===team&&building.type==='nuclear-plant')
    const forge=game.buildings.find(building=>building.team===team&&building.type==='forge')
    const workers=game.units.filter(unit=>unit.team===team&&unit.type==='worker'&&unit.hp>0)
    const ownedBuildings=game.buildings.filter(building=>building.team===team&&building.hp>0)
    return {team,researched:game.technologies[team].includes('giant-mech-engineering'),researching:game.researchQueue[team]?.tech??null,era:game.era[team],wallet:game.wallets[team],mechAffordable:game.aiCanAffordBuilding(team,'mech-yard'),mechReserve:game.aiBuildingReserve(team,'mech-yard'),forgeProgress:forge?.progress??null,plantProgress:plant?.progress??null,yardProgress:yard?.progress??null,dockProgress:ownedBuildings.find(building=>building.type==='dock')?.progress??null,buildingSites:ownedBuildings.map(building=>({type:building.type,region:landRegionAt('isles',building.x,building.y),x:Math.round(building.x),y:Math.round(building.y),progress:Number(building.progress.toFixed(2))})),workers:workers.length,woodWorkers:workers.filter(unit=>unit.aiResourceTarget==='wood').length,workerOrders:workers.map(unit=>({id:unit.id,region:landRegionAt('isles',unit.x,unit.y),harvestId:unit.harvestId,carrying:unit.carrying,target:unit.target?{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}:null,buildingId:unit.buildingId,boardTargetId:unit.boardTargetId,shelteredIn:unit.shelteredIn,aiRecoveryBuildingId:unit.aiRecoveryBuildingId})),builders:yard?workers.filter(unit=>unit.buildingId===yard.id).length:0,homeRegion:landRegionAt('isles',game.buildings.find(building=>building.team===team&&building.type==='hq')?.x??0,game.buildings.find(building=>building.team===team&&building.type==='hq')?.y??0)}
  })
  assert.ok(mechProgress.some(item=>item.researched&&item.yardProgress>=1),`AI should research giant mech engineering and build a reachable mech yard before the match ends (time=${game.time.toFixed(1)},winner=${game.winner},draw=${game.draw},teams=${JSON.stringify(mechProgress)},buildDiagnostics=${JSON.stringify(mechYardBuildDiagnostics)},mechYardTimeline=${JSON.stringify(mechYardTimeline)})`)
})

test('核能房規的新能源時代 AI 提前擴充工人並採集能源',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  game.era[1]=3;game.time=400
  game.wallets[1]={food:9000,wood:9000,stone:9000,metal:9000,fuel:9000}
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  for(let index=0;index<4;index++)game.spawnBuilding(1,'house',hq.x-170-index*90,hq.y+150,true)
  while(game.units.filter(unit=>unit.team===1&&unit.type==='worker').length<8)game.spawnUnit(1,'worker',hq.x,hq.y)
  game.aiMaintainBuilding=()=>false
  game.aiExpandIsland=()=>{}
  game.aiTurn(1);game.aiTurn(1)
  const workers=game.units.filter(unit=>unit.team===1&&unit.type==='worker').length+game.buildings.filter(building=>building.team===1).reduce((sum,building)=>sum+building.queue.filter(item=>item.type==='worker').length,0)
  assert.equal(workers,10,'nuclear-era AI should expand from eight to ten active or queued workers')
  const fuelWorkers=game.units.filter(unit=>unit.team===1&&unit.type==='worker').filter(worker=>game.nodes.find(node=>node.id===worker.harvestId)?.type==='fuel')
  assert.ok(fuelWorkers.length>=2,'AI should allocate two workers to energy before entering the nuclear era')
})

test('核能 AI 會先完成鑄造所前置並以貿易脫離金屬短缺',()=>{
  const prepare=()=>{
    const game=new RTSGame('jianguo','jianguo',true,2,[1],[0,1],'strait','standard',true)
    game.time=620;game.era[1]=4
    game.technologies[1]=['logistics','ironwall','weapons','fortress']
    game.wallets[1]={food:9000,wood:BUILDING.forge.cost.wood,stone:600,metal:270,fuel:1100}
    return game
  }
  const construction=prepare();construction.aiTurn(1)
  assert.ok(construction.buildings.some(building=>building.team===1&&building.type==='forge'&&building.progress<1),'核能研究需要的鑄造所不得被核工程金屬預留額擋住')
  const trade=prepare(),hq=trade.buildings.find(building=>building.team===1&&building.type==='hq')
  trade.spawnBuilding(1,'forge',hq.x-270,hq.y-205,true)
  trade.aiTurn(1)
  assert.equal(trade.researchQueue[1]?.tech,'trade','核工程金屬不足且區域貿易未研發時，AI 應優先解鎖以食物補金屬的市場交易')
})

test('核能主線的資源建築、研究與核電廠不被機場預算卡住',()=>{
  const prepare=()=>{
    const game=new RTSGame('jianguo','jianguo',true,2,[1],[0,1],'strait','standard',true)
    game.time=620;game.era[1]=4
    game.technologies[1]=['logistics','ironwall','weapons','fortress']
    game.wallets[1]={food:9000,wood:9000,stone:9000,metal:9000,fuel:9000}
    return game
  }
  const mining=prepare()
  mining.wallets[1].metal=80
  mining.aiTurn(1)
  assert.ok(mining.buildings.some(building=>building.team===1&&building.type==='mine'),'low metal should allow the mine needed to bootstrap nuclear engineering')

  const research=prepare(),researchHq=research.buildings.find(building=>building.team===1&&building.type==='hq')
  research.spawnBuilding(1,'forge',researchHq.x-270,researchHq.y-205,true)
  research.wallets[1].metal=320
  research.aiTurn(1)
  assert.equal(research.researchQueue[1]?.tech,'nuclear-engineering','priority nuclear research should spend its materials before reserving an airfield')

  const plant=prepare(),plantHq=plant.buildings.find(building=>building.team===1&&building.type==='hq')
  plant.technologies[1].push('nuclear-engineering')
  plant.spawnBuilding(1,'forge',plantHq.x-270,plantHq.y-205,true)
  plant.wallets[1].metal=520
  plant.aiTurn(1)
  assert.ok(plant.buildings.some(building=>building.team===1&&building.type==='nuclear-plant'&&building.progress<1),'the nuclear plant stage should not wait for the airfield reserve')
})

test('B-2 近距離投彈核爆與防重複引爆可由 replay 重現並驗證 hash',()=>{
  const factions=['jianguo','guoyu','shiyou'],maps=['strait','lowland','isles']
  for(const mapId of maps)for(const attackerFaction of factions)for(const defenderFaction of factions)for(const attackerTeam of [0,1]){
    const defenderTeam=1-attackerTeam,teamFactions=attackerTeam===0?[attackerFaction,defenderFaction]:[defenderFaction,attackerFaction]
    const game=new RTSGame(teamFactions[0],teamFactions[1],false,2,[],[0,1],mapId,'standard',true)
    game.era[attackerTeam]=4
    const targetPoint={x:WORLD.width/2,y:WORLD.height/2},bomber=game.spawnUnit(attackerTeam,'b2',targetPoint.x+(attackerTeam===0?-100:100),targetPoint.y)
    bomber.nuclearBombLoaded=true
    const target=game.spawnBuilding(defenderTeam,'tower',targetPoint.x,targetPoint.y,true)
    game.replayStart=game.checkpoint()
    const context=`${mapId}/${attackerFaction}/${defenderFaction}/seat${attackerTeam}`
    assert.equal(game.command(target.x,target.y,attackerTeam,[bomber.id],'nuclear-strike'),true,`${context}: explicit B-2 nuclear order should be accepted`)
    const sourceEvents=[]
    const observationTicks=Math.ceil((NUCLEAR_COUNTDOWN_SECONDS+10)/.05)
    for(let tick=0;tick<observationTicks;tick++){game.update(.05);sourceEvents.push(...game.drainEvents())}
    assert.equal(sourceEvents.filter(event=>event.type==='nuclear-explosion').length,1,`${context}: close-range target detonation should produce one nuclear event`)
    const data=game.replayData()
    assert.ok(data?.actions.some(action=>action.kind==='command'),`${context}: B-2 target order must be recorded in replay`)
    const playback=loadReplay(JSON.parse(JSON.stringify(data)))
    assert.ok(playback,`${context}: replay checkpoint should load`)
    const replayEvents=[]
    for(let tick=0;tick<observationTicks+20&&!playback.replayComplete;tick++){playback.update(.05);replayEvents.push(...playback.drainEvents())}
    playback.drainEvents()
    assert.equal(playback.replayComplete,true,`${context}: replay should reach its end`)
    assert.equal(playback.replayVerified,true,`${context}: nuclear blast and spent-warhead state should reproduce the final hash`)
    assert.equal(replayEvents.filter(event=>event.type==='nuclear-explosion').length,1,`${context}: replay should detonate exactly once`)
    assert.equal(playback.falloutZones.length,1,`${context}: permanent fallout should replay`)
    assert.deepEqual(playback.nuclearShockZones,game.nuclearShockZones,`${context}: temporary shock should replay exactly`)
    assert.equal(game.nuclearShockZones[0].radius,NUCLEAR_SHOCK_RADIUS)
    assert.equal(game.nuclearShockZones[0].duration,NUCLEAR_SHOCK_DURATION)
  }
})

test('核爆廣域衝擊會同步保存並在三十秒後解除',()=>{
  const game=new RTSGame('jianguo')
  const detonate=game.explodeNuclear
  detonate.call(game,1500,900,0)
  assert.equal(game.nuclearShockZones.length,1)
  assert.equal(game.nuclearShockZones[0].radius,NUCLEAR_SHOCK_RADIUS)
  const checkpoint=game.checkpoint()
  const restored=new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(checkpoint),true)
  assert.deepEqual(restored.nuclearShockZones,game.nuclearShockZones,'checkpoint should preserve active shock state')
  for(let tick=0;tick<300;tick++)restored.update(.1)
  assert.equal(restored.nuclearShockZones.length,0,'temporary shock should expire after thirty simulation seconds')
  assert.equal(NUCLEAR_SHOCK_EFFICIENCY,.5)
})

test('三張地圖核爆衝擊在兩個出生席均覆蓋約四成以上陸地',()=>{
  const step=20
  for(const mapId of Object.keys(MAPS)){
    const game=new RTSGame('jianguo','guoyu',false,2,[],[0,1],mapId,'standard',true)
    const hqs=game.buildings.filter(building=>building.type==='hq')
    let totalLand=0
    for(let y=step/2;y<WORLD.height;y+=step)for(let x=step/2;x<WORLD.width;x+=step)if(isLandAt(mapId,x,y))totalLand++
    assert.equal(hqs.length,2,`${mapId}: sample both spawn seats`)
    for(const hq of hqs){
      let affectedLand=0
      for(let y=step/2;y<WORLD.height;y+=step)for(let x=step/2;x<WORLD.width;x+=step)if(isLandAt(mapId,x,y)&&Math.hypot(x-hq.x,y-hq.y)<=NUCLEAR_SHOCK_RADIUS)affectedLand++
      const ratio=affectedLand/totalLand
      assert.ok(ratio>=.4&&ratio<=.5,`${mapId} seat ${hq.team}: expected 40–50% land coverage, got ${(ratio*100).toFixed(1)}%`)
    }
  }
})

test('建築工人會走到工地並投入施工，多人施工較快且忙碌期間不接受其他指令',()=>{
  const make=(workers)=>{
    const g=new RTSGame('jianguo')
    const ids=g.units.filter(unit=>unit.team===0&&unit.type==='worker').slice(0,workers).map(unit=>unit.id)
    const worker=g.units.find(unit=>unit.id===ids[0])
    g.selected=new Set(ids)
    assert.equal(g.build('house',480,1200,0,ids),true)
    return {g,ids,building:g.buildings.find(building=>building.type==='house')}
  }
  const constructionState=({g,ids,building})=>{
    const worker=g.units.find(unit=>unit.id===ids[0])
    return JSON.stringify({tick:g.tick,progress:Number(building.progress.toFixed(4)),workRadius:BUILDING.house.radius+30,worker:constructionWorkerTrace(g,worker,building)})
  }
  const single=make(1),multiple=make(2)
  const firstWorker=single.g.units.find(unit=>unit.id===single.ids[0])
  assert.equal(firstWorker.buildingId,single.building.id)
  const before={x:firstWorker.x,y:firstWorker.y}
  for(let i=0;i<20;i++)single.g.update(.05)
  assert.ok(Math.hypot(firstWorker.x-before.x,firstWorker.y-before.y)>1,'工人應移動到建築工地')
  assert.equal(single.building.progress,0,'工人尚未到達前不能自動施工')
  single.g.command(900,300,0,[firstWorker.id])
  assert.equal(firstWorker.target,null,'施工工人不能被派去執行其他工作')
  for(let i=0;i<60;i++){single.g.update(.05);multiple.g.update(.05)}
  assert.ok(multiple.building.progress>single.building.progress,'多名工人施工應比單人更快')
  assert.ok(single.building.progress>0,`工人到達施工半徑後應推進建築；施工狀態：${constructionState(single)}`)
  for(let i=0;i<220;i++)single.g.update(.05)
  assert.equal(single.building.progress,1,'單人施工也應能獨立完成建築')
  assert.equal(firstWorker.buildingId,undefined,'建築完成後工人應恢復可操作狀態')
  assert.ok(single.g.selected.has(firstWorker.id),'建築完成後原先選取的拓荒者仍應保持選取')
})

test('海岸港口的陸側工作位置能讓多名工人到場並完成施工',()=>{
  const game=new RTSGame('jianguo','guoyu',false)
  const workers=game.units.filter(unit=>unit.team===0&&unit.type==='worker').slice(0,2)
  assert.equal(game.build('dock',370,1353,0,workers.map(worker=>worker.id)),true,'已驗證可建的岸邊位置應接受施工')
  const dock=game.buildings.find(building=>building.type==='dock')
  for(let i=0;i<2400&&dock.progress<1;i++){game.update(.05);game.drainEvents()}
  assert.equal(dock.progress,1,'岸邊工地不能讓工人永遠停在施工範圍外')
  assert.ok(workers.every(worker=>worker.buildingId===undefined),'完工後所有工人解除施工指派')
})

test('施工者死亡後保留進度，己方工人可免費續建並由多人加速，存檔與重播可還原',()=>{
  const original=new RTSGame('jianguo')
  const workers=original.units.filter(unit=>unit.team===0&&unit.type==='worker')
  assert.equal(original.build('house',480,1200,0,[workers[0].id]),true)
  const building=original.buildings.find(item=>item.type==='house')
  for(let i=0;i<100&&building.progress===0;i++)original.update(.05)
  assert.ok(building.progress>0&&building.progress<1,`施工者死亡前應留下未完工進度；施工狀態：tick=${original.tick}, progress=${building.progress}, worker=${JSON.stringify(constructionWorkerTrace(original,workers[0],building))}`)
  workers[0].hp=0
  original.update(.05)
  const pausedProgress=building.progress
  for(let i=0;i<20;i++)original.update(.05)
  assert.equal(building.progress,pausedProgress,'死亡後沒有工人時停工，不遺失原進度')
  const initial=original.checkpoint()
  const resumed=new RTSGame('jianguo'),single=new RTSGame('jianguo')
  assert.equal(resumed.restoreCheckpoint(initial),true)
  assert.equal(single.restoreCheckpoint(initial),true)
  const ids=workers.slice(1,3).map(unit=>unit.id)
  const wallet=structuredClone(resumed.wallets[0])
  assert.equal(resumed.command(building.x,building.y,0,ids),true)
  assert.equal(single.command(building.x,building.y,0,ids.slice(0,1)),true)
  assert.deepEqual(resumed.wallets[0],wallet,'續建不重複支付建築費用')
  assert.ok(ids.every(id=>resumed.units.find(unit=>unit.id===id).buildingId===building.id))
  const saved=new RTSGame('jianguo')
  assert.equal(saved.restoreCheckpoint(resumed.checkpoint()),true)
  assert.ok(ids.every(id=>saved.units.find(unit=>unit.id===id).buildingId===building.id),'存檔保留接手施工者')
  assert.equal(saved.command(700,500,0,ids),false,'接手後仍需專心施工')
  for(let i=0;i<90;i++){resumed.update(.05);resumed.drainEvents();single.update(.05)}
  assert.ok(resumed.buildings.find(item=>item.id===building.id).progress>single.buildings.find(item=>item.id===building.id).progress,'兩人接手比單人快')
  for(let i=0;i<300;i++){resumed.update(.05);resumed.drainEvents()}
  assert.equal(resumed.buildings.find(item=>item.id===building.id).progress,1)
  assert.ok(ids.every(id=>resumed.units.find(unit=>unit.id===id).buildingId===undefined))
  const playback=loadReplay(resumed.replayData())
  assert.ok(playback)
  assert.equal(playback.seekReplay(resumed.replayData().endTick),true)
  assert.equal(playback.replayVerified,true,'續建沿用 command 指令，可重播核對最終 hash')
})

test('取消未完工建築返還未施工材料並釋放工人，可由重播重現',()=>{
  const game=new RTSGame('jianguo','guoyu',false)
  const worker=game.units.find(unit=>unit.team===0&&unit.type==='worker')
  assert.equal(game.build('house',480,1200,0,[worker.id]),true)
  const building=game.buildings.find(item=>item.type==='house')
  for(let i=0;i<200&&building.progress===0;i++){game.update(.05);game.drainEvents()}
  assert.ok(building.progress>0&&building.progress<1,`取消前工地應有部分進度；施工狀態：tick=${game.tick}, progress=${building.progress}, worker=${JSON.stringify(constructionWorkerTrace(game,worker,building))}`)
  const before=structuredClone(game.wallets[0])
  const expectedRefund=Math.floor(BUILDING.house.cost.wood*(1-building.progress)*.75)
  assert.equal(game.cancelConstruction(building.id,0),true)
  game.drainEvents()
  assert.ok(!game.buildings.some(item=>item.id===building.id),'取消後工地應移除')
  assert.equal(worker.buildingId,undefined,'取消後施工者應恢復可操作')
  assert.equal(game.wallets[0].wood,before.wood+expectedRefund,'退款只計未施工部分並向下取整')
  const replay=loadReplay(game.replayData())
  assert.ok(replay)
  assert.equal(replay.seekReplay(game.replayData().endTick),true)
  assert.equal(replay.replayVerified,true,'取消施工須寫入可驗證重播')
})

test('AI 缺少的建築需支付費用、派遣工人並等待施工',()=>{
  let game=new RTSGame('jianguo','guoyu',false)
  game.aiTeams=[1]
  game.era[1]=1
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  game.spawnBuilding(1,'farm',hq.x+235,hq.y+190,true)
  game.spawnBuilding(1,'farm',hq.x-235,hq.y+190,true)
  const destroyedStable=game.spawnBuilding(1,'stable',hq.x+250,hq.y+250,true)
  destroyedStable.hp=0;game.update(.05);game.drainEvents()
  const recovered=new RTSGame('jianguo')
  assert.equal(recovered.restoreCheckpoint(game.checkpoint()),true,'AI 建築損失需跟隨 checkpoint 保存')
  game=recovered
  const wallet=structuredClone(game.wallets[1])
  game.aiTurn(1)
  const stable=game.buildings.find(building=>building.team===1&&building.type==='stable')
  assert.ok(stable,'AI 應嘗試補回被摧毀的馬廄')
  assert.ok(stable.progress<1,'AI 建築不能免費瞬間完工')
  assert.ok(game.wallets[1].wood<wallet.wood||game.wallets[1].stone<wallet.stone,'AI 建築必須支付材料')
  assert.ok(game.units.some(unit=>unit.team===1&&unit.buildingId===stable.id),'AI 應派拓荒者施工')
  assert.ok(hq)
})

test('AI 首次解鎖的戰略建築也必須付費並由工人施工',()=>{
  const game=new RTSGame('jianguo','guoyu',false)
  game.aiTeams=[1]
  game.era[1]=1
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  game.spawnBuilding(1,'farm',hq.x+235,hq.y+190,true)
  game.spawnBuilding(1,'farm',hq.x-235,hq.y+190,true)
  const before=structuredClone(game.wallets[1])

  game.aiTurn(1)

  const stable=game.buildings.find(building=>building.team===1&&building.type==='stable')
  assert.ok(stable,'AI 進入工業時代後應建立馬廄')
  assert.ok(stable.progress<1,'首次興建的戰略建築不能免費瞬間完成')
  assert.ok(game.wallets[1].wood<before.wood||game.wallets[1].stone<before.stone,'首次興建必須扣除材料')
  assert.ok(game.units.some(unit=>unit.team===1&&unit.buildingId===stable.id),'AI 應派拓荒者施工')
})

test('AI 保留升級資源時不得改寫共用的時代成本',()=>{
  const game=new RTSGame('jianguo','guoyu',false)
  game.aiTeams=[1]
  game.era[1]=1
  game.units=game.units.filter(unit=>unit.team!==1||unit.type!=='worker')
  const expected=structuredClone(ERA_COST)

  for(let turn=0;turn<20;turn++)game.aiTurn(1)

  assert.deepEqual(ERA_COST,expected,'AI 的預算試算不可累加污染全域時代成本')
})

test('工人數縮減時 AI 仍會為已到期的時代升級採集最大短缺資源',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',false)
  game.era[1]=2
  game.time=300
  const workers=game.units.filter(unit=>unit.team===1&&unit.type==='worker').slice(0,2)
  game.units=game.units.filter(unit=>unit.team!==1||unit.type!=='worker'||workers.includes(unit))
  game.wallets[1]={food:8000,wood:5000,stone:5000,metal:ERA_COST[3].metal-80,fuel:1000}
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  for(const type of ['farm','farm','farm','stable','barracks','range','dock','mine','mine'])game.spawnBuilding(1,type,hq.x+300+game.buildings.length*18,hq.y+260,true)

  game.aiTurn(1)

  assert.ok(workers.some(worker=>worker.aiResourceTarget==='metal'),'with abundant food and an era-three metal shortfall, a small available crew must redirect one worker to metal')
})

test('AI 會保留蒼穹紀機場材料，不用蓋房或採購花掉必需木料',()=>{
  const game=new RTSGame('jianguo','guoyu',false)
  game.aiTeams=[1]
  game.era[1]=3
  game.wallets[1]={food:1000,wood:BUILDING.airfield.cost.wood+BUILDING.house.cost.wood-1,stone:1000,metal:1000,fuel:1000}
  const before=structuredClone(game.wallets[1])
  const accepted=game.aiBuildBuilding(1,'house',{x:1200,y:800})

  assert.equal(accepted,false,'木料不足以同時支付機場與民居時，AI 應優先保留機場材料')
  assert.deepEqual(game.wallets[1],before)
})

test('AI 第一座農田須由拓荒者付費施工',()=>{
  const game=new RTSGame('jianguo','guoyu',false)
  game.aiTeams=[1]
  const before=structuredClone(game.wallets[1])
  game.aiTurn(1)
  const farm=game.buildings.find(building=>building.team===1&&building.type==='farm')
  assert.ok(farm,'AI 應建立第一座農田')
  assert.ok(farm.progress<1,'第一座農田不可瞬間完工')
  assert.ok(game.wallets[1].wood<before.wood,'第一座農田要支付木材')
  assert.ok(game.units.some(unit=>unit.team===1&&unit.type==='worker'&&unit.buildingId===farm.id),'AI 應派拓荒者到第一座農田')
})

test('AI 不會把工地放在拓荒者無法站立的岸邊位置',()=>{
  const game=new RTSGame('jianguo','guoyu',false,4,[],[0,1,2,3],'isles','standard')
  const island=MAPS.isles.islands[1]
  const unsafeSite={x:island.x+310,y:island.y-50}
  const unsafeWorkPoint={x:unsafeSite.x+BUILDING.house.radius+24,y:unsafeSite.y}
  assert.ok(isLandAt('isles',unsafeSite.x,unsafeSite.y)&&coastDistance('isles',unsafeSite.x,unsafeSite.y)>=45,'測試工地中心需為合法陸地')
  assert.ok(coastDistance('isles',unsafeWorkPoint.x,unsafeWorkPoint.y)<37,'測試工人的東側工作位置需落在不可通行淺岸')

  assert.equal(game.aiBuildBuilding(1,'house',unsafeSite),true,'AI 應改選工作位置可到達的建址')
  const house=game.buildings.find(building=>building.team===1&&building.type==='house'&&building.progress<1)
  assert.ok(house)
  const workPoint=game.constructionWorkPoint(house,0,1)
  assert.ok(workPoint&&isLandAt('isles',workPoint.x,workPoint.y)&&coastDistance('isles',workPoint.x,workPoint.y)>=37,'AI 應把工人派到可通行的岸內工作位置')
  const worker=game.units.find(unit=>unit.team===1&&unit.buildingId===house.id)
  assert.ok(worker)
  for(let i=0;i<600&&house.progress===0;i++)game.update(.05)
  for(let i=0;i<1200&&house.progress<1;i++)game.update(.05)
  assert.equal(house.progress,1,'重新選址後工人應抵達並完成施工')
  assert.equal(worker.buildingId,undefined,'完工後工人應解除施工指派')
})

test('群島 AI 不會派另一座島上的拓荒者去蓋房',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles')
  const workers=game.units.filter(unit=>unit.team===1&&unit.type==='worker'),worker=workers[0]
  const island=MAPS.isles.islands[3]
  const outpost=game.spawnBuilding(1,'outpost',island.x,island.y,true)
  assert.ok(worker&&landRegionAt('isles',worker.x,worker.y)!==landRegionAt('isles',outpost.x,outpost.y))
  game.units=game.units.filter(unit=>unit.team!==1||unit.type!=='worker'||unit.id===worker.id)

  const accepted=game.aiBuildBuilding(1,'house',{x:outpost.x+80,y:outpost.y})

  assert.equal(accepted,false,'沒有本島工人時不能跨海派工')
  assert.equal(game.buildings.some(building=>building.team===1&&building.type==='house'),false)
  assert.equal(worker.buildingId,undefined)
})

test('AI 的核心周邊建築被摧毀後，零資源且沒有工人時不得免費長回來',()=>{
  const game=new RTSGame('jianguo','guoyu',false)
  game.aiTeams=[1]
  game.era[1]=1
  game.wallets[1]={food:0,wood:0,stone:0,metal:0,fuel:0}
  game.units=game.units.filter(unit=>unit.team!==1||unit.type!=='worker')
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  const lost=['farm','stable','dock'].map((type,index)=>game.spawnBuilding(1,type,hq.x+250+index*150,hq.y+240,true))
  for(const building of lost)building.hp=0
  game.update(.05)
  game.drainEvents()
  const restored=new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(game.checkpoint()),true,'建築損失紀錄應隨存檔保存')
  for(let tick=0;tick<500;tick++){restored.update(.05);restored.drainEvents()}
  for(const type of ['farm','stable','dock'])assert.equal(restored.buildings.some(building=>building.team===1&&building.type===type),false,`${type} 不得在沒有材料與施工者時自行復生`)
})

test('拆除模式可摧毀非主城己方建築，普通命令不會誤傷己方',()=>{
  const game=new RTSGame('jianguo','guoyu',false)
  const infantry=game.units.find(unit=>unit.team===0&&unit.type==='infantry')
  const farm=game.spawnBuilding(0,'farm',650,650,true)
  infantry.x=500;infantry.y=650
  game.replayStart=game.checkpoint()
  assert.equal(game.command(farm.x,farm.y,0,[infantry.id],'move'),true)
  assert.notEqual(infantry.targetId,farm.id,'一般移動不能鎖定己方建築')
  assert.equal(game.command(farm.x,farm.y,0,[infantry.id],'demolish'),true,'明確拆除模式可指定己方建築')
  assert.equal(infantry.targetId,farm.id)
  for(let i=0;i<800&&game.buildings.some(building=>building.id===farm.id);i++){game.update(.05);game.drainEvents()}
  assert.ok(!game.buildings.some(building=>building.id===farm.id),'己方建築應能由作戰部隊摧毀')
  const hq=game.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.equal(game.command(hq.x,hq.y,0,[infantry.id],'demolish'),false,'主城不可使用拆除模式')
  const rejection=game.drainEvents()
  assert.match(rejection.find(event=>event.type==='warning')?.message??'',/拆除模式只能指定非主城的己方建築/,'拒絕拆除主城時應明確說明限制')
  const demolitionReplay=loadReplay(JSON.parse(JSON.stringify(game.replayData())))
  assert.ok(demolitionReplay,'拆除命令必須可匯出重播')
  demolitionReplay.seekReplay(demolitionReplay.replayEndTick)
  assert.equal(demolitionReplay.replayVerified,true,'成功拆除及遭拒的主城拆除都應能在重播中得到相同戰局結果')
})

test('續建只接手未完工己方建築，敵方工地仍是攻擊目標',()=>{
  const game=new RTSGame('jianguo')
  const worker=game.units.find(unit=>unit.team===0&&unit.type==='worker')
  const enemy=game.buildings.find(building=>building.team===1&&building.type==='hq')
  enemy.progress=.3
  assert.equal(game.unfinishedBuildingAt(enemy.x,enemy.y,0),undefined)
  assert.equal(game.command(enemy.x,enemy.y,0,[worker.id]),true)
  assert.equal(worker.buildingId,undefined)
  assert.equal(worker.targetId,enemy.id)
  const home=game.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.equal(game.unfinishedBuildingAt(home.x,home.y,0),undefined)
  assert.equal(game.command(home.x,home.y,0,[worker.id]),true)
  assert.equal(worker.buildingId,undefined,'已完工建築不應鎖住工人')
})

test('工人重疊時點選距離最近者，避免誤選正在施工的工人',()=>{
  const game=new RTSGame('jianguo')
  const workers=game.units.filter(unit=>unit.team===0&&unit.type==='worker').slice(0,2)
  const [available,busy]=workers
  available.x=500;available.y=500
  busy.x=509;busy.y=500
  busy.buildingId=game.buildings.find(building=>building.team===0).id
  // Make the busy villager last in array order, as in the old hit-test failure.
  game.units=game.units.filter(unit=>unit.id!==busy.id)
  game.units.push(busy)
  game.select(501,500)
  assert.deepEqual([...game.selected],[available.id])
  assert.equal(game.build('house',480,1200,0,[...game.selected]),true)
  assert.ok(available.buildingId!==undefined,'可用工人應被派去新工地')
  assert.equal(busy.buildingId!==undefined,true,'已在施工的工人不應被重新派工')
})

test('訓練佇列保留可顯示的剩餘時間並回報具體資源短缺',()=>{
  const g=new RTSGame('jianguo')
  g.spawnBuilding(0,'barracks',500,400,true)
  g.wallets[0].food=100;g.wallets[0].wood=0
  assert.match(g.trainFailureReason('infantry'),/木材需 15/)
  g.wallets[0].wood=100
  assert.equal(g.train('infantry'),true)
  const queue=g.buildings.find(building=>building.type==='barracks').queue
  assert.equal(queue[0].remaining,5)
  for(let i=0;i<20;i++)g.update(.05)
  assert.ok(queue[0].remaining<5,'訓練進度應持續推進')
  const range=g.spawnBuilding(0,'range',650,420,true)
  const barracks=g.buildings.find(building=>building.type==='barracks')
  barracks.queue=Array.from({length:18},()=>({type:'infantry',remaining:5}))
  assert.match(g.trainFailureReason('archer'),/人口上限不足/,'其他生產建築的佇列也要占用人口空間')
  assert.equal(range.type,'range')
})

test('建造失敗訊息指出缺少資源或拓荒者',()=>{
  const g=new RTSGame('jianguo')
  const worker=g.units.find(unit=>unit.type==='worker')
  g.wallets[0].wood=0
  assert.match(g.buildFailureReason('house',535,725,0,[worker.id]),/木材需 75/)
  assert.match(g.buildFailureReason('house',535,725,0,[]),/選取可用拓荒者/)
})

test('國語實幼海空加成涵蓋截擊機、轟炸機、戰艦與防空驅逐艦',()=>{
  const damage=(faction,type)=>{
    const g=new RTSGame(faction,'jianguo',false)
    const target=g.buildings.find(building=>building.team===1&&building.type==='barracks')
    const initial=target.hp
    const attacker=g.spawnUnit(0,type,target.x+10,target.y)
    attacker.targetId=target.id
    g.units=[attacker];g.buildings=[target]
    g.update(.05)
    return initial-target.hp
  }
  for(const type of ['aircraft','interceptor','bomber','gunboat','fastboat','warship','destroyer','armoredship'])assert.ok(damage('shiyou',type)>damage('jianguo',type),`${type} 應受益於海空聯動`)
})

test('運輸船支援四人登船、卸載、checkpoint 還原與沉船損失', () => {
  const g = new RTSGame('jianguo', 'guoyu', false)
  const x = 700, coast = coastlineAt(g.mapId, x)
  const ship = g.spawnUnit(0, 'transport', x, coast + 70)
  const troops = Array.from({ length: TRANSPORT_CAPACITY + 1 }, (_, i) => g.spawnUnit(0, i === 0 ? 'worker' : 'infantry', x + i * 3, coast - 70))
  g.command(ship.x, ship.y, 0, troops.map(unit => unit.id))
  for (let i = 0; i < 300; i++) g.update(.05)
  assert.equal(g.units.filter(unit => unit.embarkedOn === ship.id).length, TRANSPORT_CAPACITY)
  assert.equal(g.units.filter(unit => unit.boardTargetId === ship.id).length, 0, '滿載後不能繼續登船')

  const checkpoint = g.checkpoint()
  const restored = new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(checkpoint), true)
  assert.equal(restored.units.filter(unit => unit.embarkedOn === ship.id).length, TRANSPORT_CAPACITY)

  const boardedIds = restored.units.filter(unit => unit.embarkedOn === ship.id).map(unit => unit.id)
  const sinking = new RTSGame('jianguo')
  assert.equal(sinking.restoreCheckpoint(checkpoint), true)
  sinking.units.find(unit => unit.id === ship.id).hp = 0
  sinking.update(.05)
  assert.equal(sinking.units.some(unit => unit.id === ship.id || boardedIds.includes(unit.id)), false, '運輸船沉沒時乘員一併損失')

  restored.command(ship.x, coast - 100, 0, [ship.id])
  assert.equal(restored.units.filter(unit => boardedIds.includes(unit.id) && unit.embarkedOn === null).length, TRANSPORT_CAPACITY)
  const restoredShip = restored.units.find(unit => unit.id === ship.id)
  assert.ok(restoredShip)
})

test('群島地圖的運輸船能從島岸接兵並在島上卸載', () => {
  const g = new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles')
  assert.ok(g.nodes.every(node=>isLandAt('isles',node.x,node.y)),'群島資源都應配置在可登陸的島上')
  const center=MAPS.isles.islands[0], sea=coastalPoint('isles',center,'sea',45), shore=coastalPoint('isles',center,'land',55)
  const dock=coastalPoint('isles',center,'land',0),builder=g.units.find(unit=>unit.team===0&&unit.type==='worker')
  assert.equal(g.build('dock',dock.x,dock.y,0,[builder.id]),true,'港口應能建在島嶼岸邊')
  const ship=g.spawnUnit(0,'transport',sea.x,sea.y),worker=g.spawnUnit(0,'worker',shore.x,shore.y)
  g.command(ship.x,ship.y,0,[worker.id])
  for(let i=0;i<30;i++)g.update(.05)
  assert.equal(worker.embarkedOn,ship.id,'陸軍應能在離島海岸登船')
  const landing=coastalPoint('isles',center,'land',100)
  assert.ok(isLandAt('isles',landing.x,landing.y))
  g.command(landing.x,landing.y,0,[ship.id])
  assert.equal(worker.embarkedOn,null,'登陸點應落在群島陸地上')
  assert.ok(isLandAt('isles',worker.x,worker.y))
  g.command(980,868,0,[ship.id])
  for(let i=0;i<80;i++)g.update(.05)
  assert.ok(!isLandAt('isles',ship.x,ship.y)&&ship.y<690*1.4,'北側島礁附近的水道不可被舊式水平海岸線截斷')
})

test('工人會從陸地一側完成海岸港口施工，不會卡在海上',()=>{
  const g=new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles')
  const island=MAPS.isles.islands[0],dockSite=coastalPoint('isles',island,'land',0),worker=g.units.find(unit=>unit.team===0&&unit.type==='worker')
  assert.ok(worker)
  assert.equal(g.build('dock',dockSite.x,dockSite.y,0,[worker.id]),true)
  const dock=g.buildings.find(building=>building.type==='dock'&&building.team===0)
  assert.ok(dock)
  for(let i=0;i<1800&&dock.progress<1;i++)g.update(.05)
  assert.equal(dock.progress,1,'港口應能在合理時間內完成，施工工人須能抵達海岸側工作點')
  assert.equal(worker.buildingId,undefined,'完工後工人解除施工狀態')
})

test('群島地圖的 AI 會把陸軍建築部署在島上並把港口放到岸邊', () => {
  const g = new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles')
  g.aiEnabled=true;g.aiTeams=[1];g.aiClock=9.95;g.time=300;g.era[1]=3
  g.wallets[1]={food:5000,wood:5000,stone:5000,metal:5000,fuel:5000}
  for(let tick=0;tick<2400;tick++)g.update(.05)
  const aiBuildings=g.buildings.filter(building=>building.team===1)
  assert.ok(aiBuildings.some(building=>building.type==='dock'))
  assert.ok(aiBuildings.some(building=>building.type==='airfield'))
  for(const building of aiBuildings){
    if(building.type==='dock')assert.ok(coastDistance('isles',building.x,building.y)<1,'港口應沿島岸建造')
    else assert.ok(isLandAt('isles',building.x,building.y),`${building.type} 不可落在海上`)
  }
})

test('群島的每座島都有完整資源，農田可再生食物且拆除後停止生產', () => {
  const g=new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles')
  for(let region=0;region<4;region++){
    const localNodes=g.nodes.filter(node=>landRegionAt('isles',node.x,node.y)===region)
    const types=new Set(localNodes.map(node=>node.type))
    for(const type of ['food','wood','stone','metal','fuel'])assert.ok(types.has(type),`島 ${region} 缺少${type}`)
    const woodNodes=localNodes.filter(node=>node.type==='wood')
    assert.equal(woodNodes.length,3,`島 ${region} 應有三個分散木材點，降低同島爭採造成的造船斷供`)
    assert.equal(woodNodes.reduce((sum,node)=>sum+node.maxAmount,0),3900,`島 ${region} 木材容量應包含第三個補給點`)
    assert.ok(woodNodes.every(node=>node.regrowthRate===34),`島 ${region} 三個木材點都應持續自然回補`)
  }
  const naturalNodes=[...g.nodes]
  for(const node of naturalNodes)node.amount=0
  for(let i=0;i<100;i++)g.update(.1)
  for(const node of naturalNodes)assert.ok(node.amount>0&&node.amount<=node.maxAmount,`${node.type} 枯竭後應慢慢再生，避免島嶼永久斷供`)
    const farm=g.spawnBuilding(0,'farm',MAPS.isles.islands[0].x,MAPS.isles.islands[0].y,true)
  const food=g.nodes.find(node=>node.sourceBuildingId===farm.id)
  food.amount=100
  for(let i=0;i<10;i++)g.update(.1)
  assert.ok(food.amount>100,'農田應恢復食物')
  farm.hp=0;g.update(.05)
  assert.equal(g.nodes.some(node=>node.sourceBuildingId===farm.id),false,'農田拆除後其食物節點應移除')
})

test('群島資源點依對稱出生島鏡像配置，避免先手席位資源優勢',()=>{
  const g=new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles')
  for(const type of ['food','wood','stone','metal','fuel']){
    const left=g.nodes.find(node=>node.type===type&&landRegionAt('isles',node.x,node.y)===0)
    const right=g.nodes.find(node=>node.type===type&&landRegionAt('isles',node.x,node.y)===1)
    const lowerLeft=g.nodes.find(node=>node.type===type&&landRegionAt('isles',node.x,node.y)===2)
    assert.ok(left&&right&&lowerLeft,`${type}: 四座島都應配置該資源`)
    assert.ok(Math.abs(left.x+right.x-WORLD.width)<1e-8,`${type}: 左右出生島資源應水平鏡像`)
    assert.ok(Math.abs(left.y-right.y)<1e-8,`${type}: 左右出生島資源應位於相同緯度`)
    assert.ok(Math.abs(left.x-lowerLeft.x)<1e-8,`${type}: 上下出生島資源應位於相同經度`)
    assert.ok(Math.abs(left.y+lowerLeft.y-1380*1.4)<1e-8,`${type}: 上下出生島資源應垂直鏡像`)
  }
})

test('各地圖的 AI 長局能維持資源經濟並依地圖推進時代',()=>{
  for(const map of ['strait','lowland','isles']){
    const g=new RTSGame('jianguo','guoyu',true,2,undefined,[0,0],map)
    const islandExpansionTrace=[]
    let previousExpansionState=''
    for(let i=0;i<(map==='isles'?14000:12000)&&g.winner===null;i++){
      g.update(.1)
      if(map==='isles'&&i%10===0){
        const expansionState={
          outpostRegions:g.buildings.filter(building=>building.team===1&&building.type==='outpost'&&building.hp>0).map(building=>landRegionAt('isles',building.x,building.y)).sort((a,b)=>a-b),
          transports:g.units.filter(unit=>unit.team===1&&unit.type==='transport'&&unit.hp>0).map(ship=>`${ship.id}:${landRegionAt('isles',ship.x,ship.y)}>${ship.target?landRegionAt('isles',ship.target.x,ship.target.y):'-'}/${ship.aiTransportDestinationRegion??'-'}:${ship.aiArmyTransport?'army':'worker'}:c${g.units.filter(unit=>unit.embarkedOn===ship.id).length}:b${g.units.filter(unit=>unit.boardTargetId===ship.id&&unit.embarkedOn===null).length}:r${g.movementRoutes.get(ship.id)?.index??'-'}`),
          remoteWorkers:g.units.filter(unit=>unit.team===1&&unit.type==='worker'&&unit.embarkedOn===null&&unit.boardTargetId===null&&!unit.buildingId&&landRegionAt('isles',unit.x,unit.y)!==landRegionAt('isles',g.buildings.find(building=>building.team===1&&building.type==='hq')??{x:0,y:0})).map(unit=>`${unit.id}:${landRegionAt('isles',unit.x,unit.y)}:${unit.harvestId??'-'}`)
        }
        const signature=JSON.stringify(expansionState)
        if(signature!==previousExpansionState){
          previousExpansionState=signature
          islandExpansionTrace.push({time:Number(g.time.toFixed(1)),...expansionState})
          if(islandExpansionTrace.length>24)islandExpansionTrace.shift()
        }
      }
    }
    assert.ok(g.buildings.some(b=>b.team===1&&b.type==='farm'),`${map}: AI 未建農田`)
    const eraState={
      era:g.era[1],time:Number(g.time.toFixed(1)),eraQueue:g.eraQueue[1],researchQueue:g.researchQueue[1],population:`${g.population(1)}/${g.populationCap(1)}`,wallet:g.wallets[1],
      buildings:g.buildings.filter(building=>building.team===1).map(building=>({id:building.id,type:building.type,hp:Math.round(building.hp),progress:Number(building.progress.toFixed(2)),queue:building.queue.map(item=>({type:item.type,remaining:Number(item.remaining.toFixed(1))})),region:map==='isles'?landRegionAt('isles',building.x,building.y):undefined})),
      workers:g.units.filter(unit=>unit.team===1&&unit.type==='worker').map(unit=>({id:unit.id,hp:Math.round(unit.hp),x:Math.round(unit.x),y:Math.round(unit.y),region:map==='isles'?landRegionAt('isles',unit.x,unit.y):undefined,harvestId:unit.harvestId,carrying:unit.carrying,buildingId:unit.buildingId??null,embarkedOn:unit.embarkedOn,boardTargetId:unit.boardTargetId,target:unit.target&&{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}})),
      transports:g.units.filter(unit=>unit.team===1&&unit.type==='transport').map(ship=>({id:ship.id,x:Math.round(ship.x),y:Math.round(ship.y),region:map==='isles'?landRegionAt('isles',ship.x,ship.y):undefined,target:ship.target&&{x:Math.round(ship.target.x),y:Math.round(ship.target.y)},destinationRegion:ship.aiTransportDestinationRegion??null,army:ship.aiArmyTransport===true,cargo:g.units.filter(unit=>unit.embarkedOn===ship.id).map(unit=>unit.type),boarders:g.units.filter(unit=>unit.boardTargetId===ship.id&&unit.embarkedOn===null).length,retry:g.movementRetryAt.get(ship.id)??null,route:g.movementRoutes.get(ship.id)??null}))
    }
    assert.ok(g.era[1]>=3,`${map}: AI 長局時代推進停滯 (${JSON.stringify(eraState)})`)
    assert.ok(g.wallets[1].food>0,`${map}: AI 長局食物歸零`)
    for(const type of ['aircraft','interceptor','bomber']){
      const survivors=g.units.filter(unit=>unit.team===1&&unit.type===type).length,queued=g.buildings.filter(building=>building.team===1).flatMap(building=>building.queue).filter(item=>item.type===type).length,airfields=g.buildings.filter(building=>building.team===1&&building.type==='airfield').map(building=>({id:building.id,hp:Math.round(building.hp),progress:Math.round(building.progress*100),queue:building.queue.map(item=>item.type)})),houses=g.buildings.filter(building=>building.team===1&&building.type==='house').map(building=>({id:building.id,hp:Math.round(building.hp),progress:Math.round(building.progress*100),builderIds:g.units.filter(unit=>unit.team===1&&unit.buildingId===building.id).map(unit=>unit.id)})),workers=g.units.filter(unit=>unit.team===1&&unit.type==='worker').map(unit=>({id:unit.id,hp:Math.round(unit.hp),x:Math.round(unit.x),y:Math.round(unit.y),buildingId:unit.buildingId??null,harvestId:unit.harvestId??null,embarkedOn:unit.embarkedOn,boardTargetId:unit.boardTargetId}))
      const airState={eraState,era:g.era[1],time:Math.round(g.time),population:`${g.population(1)}/${g.populationCap(1)}`,wallet:g.wallets[1],trainBlocker:g.trainFailureReason(type,1),survivors,queued,airfields,houses,workers}
      assert.ok(survivors>0,`${map}: 蒼穹紀 AI 應訓練${UNIT_NAMES[type]} (${JSON.stringify(airState)})`)
    }
    if(map==='isles'){
      const home=g.buildings.find(building=>building.team===1&&building.type==='hq')
      const region=landRegionAt('isles',home.x,home.y)
      assert.ok(g.buildings.some(building=>building.team===1&&building.type==='outpost'&&landRegionAt('isles',building.x,building.y)!==region),`群島 AI 應拓展至外島資源點（${JSON.stringify({eraState,islandExpansionTrace})}）`)
    }
  }
})

test('AI 有研究進行時仍會啟動已符合條件的時代升級',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',false)
  game.wallets[1]={food:10000,wood:10000,stone:10000,metal:10000,fuel:10000}
  assert.equal(game.research('logistics',1),true)
  game.time=66
  game.aiTurn(1)
  assert.equal(game.eraQueue[1]?.target,1,'AI 應在研究持續時開始升至工業時代')
  assert.equal(game.researchQueue[1]?.tech,'logistics','時代升級不得取消既有研究')
})

test('核能規則下 AI 研究進行時仍能升入核能時代',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  game.era[1]=3;game.time=500
  game.wallets[1]={food:10000,wood:10000,stone:10000,metal:10000,fuel:10000}
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  game.spawnBuilding(1,'forge',hq.x+150,hq.y+150,true)
  assert.equal(game.research('renewables',1),true)
  game.aiTurn(1)
  assert.equal(game.eraQueue[1]?.target,4,'核能升級應能在再生能源研究持續時排入')
  assert.equal(game.researchQueue[1]?.tech,'renewables','升至核能時代不得取消現有研究')
})

test('AI 可同時管理玩家隊伍與盟友隊伍的長線經濟',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,[0,1],[0,0])
  assert.deepEqual(g.snapshotState().aiTeams,[0,1])
  for(let i=0;i<3200;i++)g.update(.1)
  for(const team of [0,1]){
    assert.ok(g.buildings.some(building=>building.team===team&&building.type==='farm'),`隊伍 ${team} 應建立農田`)
    assert.ok(g.era[team]>=1,`隊伍 ${team} 應保留升時代資源並進入第二時代`)
    assert.ok(g.units.some(unit=>unit.team===team),`隊伍 ${team} 應維持部隊`)
  }
})

test('蒼穹紀空軍預留金屬時不會阻止 AI 訓練工人採礦',()=>{
  const game=new RTSGame('shiyou','guoyu',true,2,[0])
  game.era[0]=3
  game.wallets[0]={food:2000,wood:1000,stone:1000,metal:40,fuel:700}
  const hq=game.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(hq)
  game.aiTurn(0)
  assert.ok(hq.queue.some(item=>item.type==='worker'),'保留空軍金屬不應封鎖只消耗食物的工人訓練')
})

test('核能時代 B-2 與巨神兵人口預留不會阻止 AI 訓練工人',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'strait','standard',true)
  game.era[1]=4
  game.technologies[1]=['strategic-nuclear-weapons','giant-mech-engineering']
  game.wallets[1]={food:4000,wood:3000,stone:3000,metal:3000,fuel:3000}
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  game.aiTurn(1)
  assert.ok(hq.queue.some(item=>item.type==='worker'),'核能軍備名額預留不得卡住工人入列與後續住宅擴建')
})

test('蒼穹紀 AI 會預先擴充人口上限以容納轟炸機',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1])
  game.era[1]=3
  for(let i=0;i<6;i++)game.spawnBuilding(1,'house',300+i*90,400,true)
  while(game.population(1)<game.populationCap(1)-3)game.spawnUnit(1,'infantry',700,700)
  const housesBefore=game.buildings.filter(building=>building.team===1&&building.type==='house').length
  game.aiTurn(1)
  assert.ok(game.buildings.filter(building=>building.team===1&&building.type==='house').length>housesBefore,'AI 不應在還差 3 人口上限時卡住高人口空軍訓練')
})

test('AI 住房需求持續時會替未完工民居補足施工者',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1])
  game.era[1]=3
  for(let i=0;i<6;i++)game.spawnBuilding(1,'house',300+i*90,400,true)
  while(game.population(1)<game.populationCap(1)-3)game.spawnUnit(1,'infantry',700,700)
  const house=game.spawnBuilding(1,'house',1200,700,false)
  const workers=game.units.filter(unit=>unit.team===1&&unit.type==='worker'&&unit.hp>0).slice(0,3)
  assert.equal(workers.length,3)
  workers[0].buildingId=house.id
  workers[0].target=null
  workers[0].harvestId=null
  for(const worker of workers.slice(1)){worker.buildingId=undefined;worker.target=null;worker.harvestId=null}

  game.aiTurn(1)

  const housingAssignments=game.units.filter(unit=>unit.team===1&&unit.type==='worker'&&unit.hp>0).map(({id,x,y,buildingId,harvestId,target})=>({id,x,y,buildingId,harvestId,target}))
  assert.ok(housingAssignments.filter(worker=>worker.buildingId===house.id).length>=2,`住房排程應在保留原施工者外，再從全隊補派至少一名工人；house=${JSON.stringify({id:house.id,x:house.x,y:house.y,progress:house.progress})} initial=${JSON.stringify(workers.map(worker=>({id:worker.id,buildingId:worker.buildingId,harvestId:worker.harvestId,target:worker.target})))} allWorkers=${JSON.stringify(housingAssignments)}`)
})

test('人口住房優先時可從採集中的工人派出民居施工者',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'isles','standard')
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  game.wallets[1]={food:5000,wood:5000,stone:5000,metal:5000,fuel:5000}
  const homeRegion=landRegionAt('isles',hq.x,hq.y),node=game.nodes.find(resource=>landRegionAt('isles',resource.x,resource.y)===homeRegion)
  assert.ok(node,'出生島必須有可供採集工人使用的資源點')
  const workers=game.units.filter(unit=>unit.team===1&&unit.type==='worker')
  assert.ok(workers.length>0)
  for(const worker of workers){worker.harvestId=node.id;worker.target={x:node.x,y:node.y};worker.buildingId=undefined;worker.boardTargetId=null;worker.embarkedOn=null}

  assert.equal(game.aiBuildBuilding(1,'house',{x:hq.x,y:hq.y}),true,'即使所有工人都帶有採集航點，住房也必須能徵用施工者')

  const house=game.buildings.find(building=>building.team===1&&building.type==='house'&&building.progress<1)
  assert.ok(house,'住房請求應建立未完工民居')
  assert.ok(workers.some(worker=>worker.buildingId===house.id&&worker.harvestId===null&&worker.target===null),'被徵用工人應解除採集目標並開始施工')
})

test('群島民居選址會搜尋最近四名以外的主島工人錨點',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'isles','standard')
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  const homeRegion=landRegionAt('isles',hq.x,hq.y),island=MAPS.isles.islands[homeRegion]
  assert.ok(island)
  game.wallets[1]={food:5000,wood:5000,stone:5000,metal:5000,fuel:5000}
  const hqSites=[{x:hq.x,y:hq.y}]
  for(let ring=1;ring<=10;ring++)for(let spoke=0;spoke<8;spoke++){
    const angle=spoke*Math.PI/4,point={x:hq.x+Math.cos(angle)*ring*(BUILDING.house.radius+34),y:hq.y+Math.sin(angle)*ring*(BUILDING.house.radius+34)}
    hqSites.push(game.landSite(point,BUILDING.house.radius+18))
  }
  while(game.units.filter(unit=>unit.team===1&&unit.type==='worker').length<5)game.spawnUnit(1,'worker',hq.x,hq.y)
  const workers=game.units.filter(unit=>unit.team===1&&unit.type==='worker').sort((a,b)=>a.id-b.id)
  const node=game.nodes.find(resource=>landRegionAt('isles',resource.x,resource.y)===homeRegion)
  assert.ok(node)
  for(const worker of workers){worker.x=hq.x;worker.y=hq.y;worker.harvestId=node.id;worker.target={x:node.x,y:node.y};worker.buildingId=undefined;worker.boardTargetId=null;worker.embarkedOn=null}
  const remoteWorker=workers.at(-1)
  let remoteSite=null
  const originalBuildFailureReason=game.buildFailureReason.bind(game)
  for(let radius=260;radius<=Math.min(island.rx,island.ry)*1.5&&!remoteSite;radius+=24){
    for(let spoke=0;spoke<48&&!remoteSite;spoke++){
      const angle=spoke*Math.PI/24,site={x:hq.x+Math.cos(angle)*radius,y:hq.y+Math.sin(angle)*radius}
      if(landRegionAt('isles',site.x,site.y)!==homeRegion)continue
      if(hqSites.some(candidate=>Math.hypot(candidate.x-site.x,candidate.y-site.y)<.01))continue
      remoteWorker.x=site.x;remoteWorker.y=site.y
      if(!originalBuildFailureReason('house',site.x,site.y,1,[remoteWorker.id]))remoteSite=site
    }
  }
  assert.ok(remoteSite,'主島上應有離主城較遠且可施工的民居位置')
  let reachedRemoteAnchor=false
  const originalConstructionWorkPoint=game.constructionWorkPoint.bind(game)
  game.constructionWorkPoint=(building,index,count)=>{
    if(building.type==='house'&&Math.hypot(building.x-remoteSite.x,building.y-remoteSite.y)>.01)return null
    if(building.type==='house')reachedRemoteAnchor=true
    return originalConstructionWorkPoint(building,index,count)
  }
  assert.equal(game.aiBuildBuilding(1,'house',{x:hq.x,y:hq.y}),true,'前四名工人附近的候選都不可用時，AI 應繼續搜尋主島外圈工人')
  assert.equal(reachedRemoteAnchor,true,'民居搜尋必須抵達第五名工人的錨點')
  assert.ok(game.buildings.some(building=>building.team===1&&building.type==='house'&&Math.hypot(building.x-remoteSite.x,building.y-remoteSite.y)<.01))
})

test('國語實幼的金屬採集加成提高海空科技資源收入',()=>{
  assert.equal(FACTIONS.jianguo.armor,1.10)
  assert.equal(FACTIONS.guoyu.mobility,1.04)
  assert.equal(FACTIONS.shiyou.gather*FACTIONS.shiyou.strategicGather,1.296)
  assert.equal(FACTIONS.shiyou.naval,1.15)
  const shiyou=new RTSGame('shiyou','jianguo',false),jianguo=new RTSGame('jianguo','shiyou',false)
  const workerFor=(game)=>{const worker=game.units.find(unit=>unit.team===0&&unit.type==='worker'),node=game.nodes.find(resource=>resource.type==='metal');worker.x=node.x;worker.y=node.y;worker.harvestId=node.id;return worker}
  const shiyouWorker=workerFor(shiyou),jianguoWorker=workerFor(jianguo)
  shiyou.update(.05);jianguo.update(.05)
  assert.equal(Number(shiyouWorker.carrying.toFixed(2)),1.3)
  assert.equal(Number(jianguoWorker.carrying.toFixed(2)),1)
})

test('首頁勢力文案與文件摘要由同一數值來源計算',()=>{
  assert.equal(factionBonusDetails('jianguo'),'單位與建築護甲 +10%')
  assert.equal(factionBonusDetails('guoyu'),'部隊移速 +4%')
  assert.equal(factionBonusDetails('shiyou'),'一般採集 +8%；金屬與燃料採集合計 +29.6%；海空作戰單位傷害 +15%')
  assert.equal(factionSlogan('shiyou'),'資源拓展 · 海空支援 · 一般採集 +8% · 金屬與燃料採集合計 +29.6% · 海空作戰單位傷害 +15%')
})

test('核能研發與常規總攻並行，且總攻時程仍依難度排序',()=>{
  const attackTimes={easy:1200,standard:720,hard:480}
  for(const difficulty of ['easy','standard','hard']){
    const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait',difficulty,true)
    game.era[1]=1
    game.time=attackTimes[difficulty]-.1
    assert.equal(game.aiShouldAssault(1),false,`${difficulty}: 難度總攻時間未到前不應總攻`)
    game.time=attackTimes[difficulty]+.1
    assert.equal(game.aiShouldAssault(1),true,`${difficulty}: 核能研發不應額外延後常規總攻`)
  }
  const prepared=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  prepared.era[1]=4;prepared.time=840.1
  prepared.technologies[1]=['nuclear-engineering','giant-mech-engineering','strategic-nuclear-weapons']
  prepared.spawnBuilding(1,'nuclear-plant',WORLD.width-600,850,true)
  prepared.spawnBuilding(1,'mech-yard',WORLD.width-760,850,true)
  prepared.spawnUnit(1,'giant-mech',WORLD.width-800,1000)
  prepared.spawnUnit(1,'b2',WORLD.width-800,1150).nuclearBombLoaded=true
  prepared.nuclearWarheads[1]=1
  assert.equal(prepared.aiNuclearGoalReserve(1),null,'已具備核能攻擊編制時不再延後總攻')
  assert.equal(prepared.aiShouldAssault(1),true,'核能軍備完成後沿用原難度總攻時程')
  const standard=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',false)
  standard.era[1]=1;standard.time=840.1
  assert.equal(standard.aiShouldAssault(1),true,'未啟用核能規則時沿用原本標準難度總攻時間')
  const islandAttackTimes={easy:1200,standard:840,hard:780}
  for(const [difficulty,time] of Object.entries(islandAttackTimes)){
    const island=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'isles',difficulty,true)
    island.era[1]=1;island.time=time-.1
    assert.equal(island.aiShouldAssault(1),false,`群島 ${difficulty} AI 應在登陸集結門檻前等待`)
    island.time=time+.1
    assert.equal(island.aiShouldAssault(1),true,`群島 ${difficulty} AI 應按既有 ${time} 秒時程總攻`)
  }
})

test('AI 會將敵方主城設為攻擊目標並終結無操作對手',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'strait','standard')
  for(let i=0;i<12000&&g.winner===null;i++)g.update(.1)
  assert.ok(g.time>=720,'標準 AI 應遵守現行 720 秒總攻門檻')
  assert.equal(g.era[1],3,'AI 應進入蒼穹紀後才完成攻城')
  assert.equal(g.winner,1,'AI 應能摧毀無操作對手的主城並獲勝')
  assert.equal(g.buildings.some(building=>building.team===0&&building.type==='hq'),false)
})

test('標準 AI 正常開局會在 200 秒附近派出偵察小隊並於 300 秒前接敵',()=>{
  for(const nuclearEraEnabled of [false,true]){
    const game=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'strait','standard',nuclearEraEnabled)
    let scoutsAtOpening=0,firstContact=null,firstVisibleEnemy=null
    const openingScoutIds=new Set()
    for(let tick=0;tick<3000;tick++){
      game.update(.1)
      if(game.time>=200&&game.time<=230){
        const scouts=game.units.filter(unit=>unit.team===1&&unit.hp>0&&unit.type!=='worker'&&unit.patrol)
        const count=scouts.length
        for(const scout of scouts)openingScoutIds.add(scout.id)
        scoutsAtOpening=Math.max(scoutsAtOpening,count)
      }
      if(firstContact===null&&game.time>=200){
        const visibleEnemy=game.units.filter(unit=>unit.team!==0&&openingScoutIds.has(unit.id)&&unit.hp>0&&unit.embarkedOn===null&&unit.type!=='worker'&&unit.type!=='priest'&&unit.type!=='aa-vehicle'&&game.isVisible(0,unit)).sort((a,b)=>a.id-b.id)[0]
        if(visibleEnemy){firstContact=game.time;firstVisibleEnemy={id:visibleEnemy.id,type:visibleEnemy.type,x:Math.round(visibleEnemy.x),y:Math.round(visibleEnemy.y),visible:game.isVisible(0,visibleEnemy)}}
      }
      if(firstContact!==null&&game.time>230)break
    }
    assert.ok(scoutsAtOpening>=3&&scoutsAtOpening<=5,`核能${nuclearEraEnabled?'開':'關'}、正常開局應在 200 秒附近形成 3–5 人偵察隊，實際 ${scoutsAtOpening}`)
    const scoutState=game.units.filter(unit=>unit.team===1&&unit.hp>0&&unit.type!=='worker'&&unit.type!=='priest'&&unit.type!=='aa-vehicle').map(unit=>({id:unit.id,type:unit.type,x:Math.round(unit.x),y:Math.round(unit.y),visibleToPlayer:game.isVisible(0,unit),targetId:unit.targetId,target:unit.target&&{x:Math.round(unit.target.x),y:Math.round(unit.target.y)},patrol:unit.patrol&&{origin:{x:Math.round(unit.patrol.origin.x),y:Math.round(unit.patrol.origin.y)},destination:{x:Math.round(unit.patrol.destination.x),y:Math.round(unit.patrol.destination.y)},towardDestination:unit.patrol.towardDestination},attackMove:unit.attackMove,embarkedOn:unit.embarkedOn}))
    assert.ok(firstContact!==null&&firstContact>=200&&firstContact<300&&openingScoutIds.has(firstVisibleEnemy?.id)&&firstVisibleEnemy?.visible,`核能${nuclearEraEnabled?'開':'關'}、玩家應在 200 秒偵察派遣後、300 秒前看見該偵察小隊，實際 ${firstContact}；visibleEnemy=${JSON.stringify(firstVisibleEnemy)}；scoutState=${JSON.stringify(scoutState)}`)
    assert.equal(game.aiShouldAssault(0),false,'偵察接觸不應提前解鎖玩家主城總攻')
    assert.equal(game.aiShouldAssault(1),false,'偵察接觸不應提前解鎖 AI 主城總攻')
  }
})

test('標準 AI 小隊派令在既有駐軍上只抽出 3–4 人並保留其餘防守',()=>{
  for(const nuclearEraEnabled of [false,true]){
    const g=new RTSGame('jianguo','guoyu',true,2,[0,1],undefined,'strait','standard',nuclearEraEnabled)
    g.era[0]=1;g.era[1]=1;g.time=200
    const hqs=[0,1].map(team=>g.buildings.find(building=>building.team===team&&building.type==='hq'))
    assert.ok(hqs.every(Boolean))
    const enemyHqs=[...hqs]
    for(const team of [0,1])for(let i=0;i<4;i++)g.spawnUnit(team,'infantry',hqs[team].x+(team===0?70:-70)+i*12,hqs[team].y+55+i*12)

    for(const team of [0,1])g.aiTurn(team)

    for(const team of [0,1]){
      const scouts=g.units.filter(unit=>unit.team===team&&unit.type==='infantry'&&unit.patrol)
      assert.ok(scouts.length>=3&&scouts.length<=4,`核能${nuclearEraEnabled?'開':'關'}、隊伍 ${team} 前期只派 3–4 人小隊，實際 ${scouts.length}`)
      assert.ok(scouts.every(unit=>unit.targetId===null&&unit.target&&unit.patrol.destination),'偵察隊應前往前線巡邏點，不直接鎖定建築')
      assert.ok(scouts.every(unit=>{const distance=Math.hypot(unit.patrol.destination.x-enemyHqs[1-team].x,unit.patrol.destination.y-enemyHqs[1-team].y);return distance>250&&distance<=buildingVisionRadius('hq')}),'偵察點應留在 250 單位主城攻擊線外、但仍在主城視野內')
    }
    const assignedScouts=new Map([0,1].map(team=>[team,g.units.filter(unit=>unit.team===team&&unit.type==='infantry'&&unit.patrol).map(unit=>({id:unit.id,origin:{...unit.patrol.origin},destination:{...unit.patrol.destination},towardDestination:unit.patrol.towardDestination}))]))
    g.time=205
    for(const team of [0,1])g.aiTurn(team)
    for(const team of [0,1])for(const expected of assignedScouts.get(team)){
      const scout=g.units.find(unit=>unit.id===expected.id)
      assert.ok(scout?.patrol,`核能${nuclearEraEnabled?'開':'關'}、隊伍 ${team} 下一個 AI 回合仍須保留既有偵察巡邏`)
      assert.deepEqual(scout.patrol,{origin:expected.origin,destination:expected.destination,towardDestination:expected.towardDestination},'再次執行 AI 決策不得重設偵察隊巡邏方向或路線')
    }
    let firstContact=null,firstVisibleEnemy=null
    for(let tick=0;tick<1000&&firstContact===null;tick++){
      g.update(.1)
      const visibleEnemy=g.units.filter(unit=>unit.team===1&&unit.hp>0&&unit.embarkedOn===null&&unit.type!=='worker'&&unit.type!=='priest'&&unit.type!=='aa-vehicle'&&g.isVisible(0,unit)).sort((a,b)=>a.id-b.id)[0]
      if(visibleEnemy){firstContact=g.time;firstVisibleEnemy={id:visibleEnemy.id,type:visibleEnemy.type,x:Math.round(visibleEnemy.x),y:Math.round(visibleEnemy.y),visible:g.isVisible(0,visibleEnemy)}}
    }
    assert.ok(firstContact!==null&&firstContact<300&&firstVisibleEnemy?.visible,`核能${nuclearEraEnabled?'開':'關'}、標準難度應於 300 秒內讓玩家看見敵方作戰單位，實際 ${firstContact}；visibleEnemy=${JSON.stringify(firstVisibleEnemy)}`)
    assert.equal(g.aiShouldAssault(0),false,'偵察接觸不應提前解鎖主城總攻')
    assert.equal(g.aiShouldAssault(1),false,'偵察接觸不應提前解鎖主城總攻')
  }
})

test('標準難度群島 AI 在 200 秒開啟小隊登陸調度',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'isles','standard')
  g.era[1]=1
  g.time=199.9
  assert.equal(g.aiShouldLandOnIsles(1),false,'200 秒前仍等待早期集結')
  g.time=200.1
  assert.equal(g.aiShouldLandOnIsles(1),true,'200 秒起可用既有四席運輸流程派小隊接觸')
  assert.equal(g.aiShouldAssault(1),false,'群島小隊登陸不應提早主城總攻')
  const nuclear=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'isles','standard',true)
  nuclear.era[1]=1;nuclear.time=200.1
  assert.equal(nuclear.aiShouldLandOnIsles(1),false,'核能局保留原群島登陸集結時間')
})

test('標準 AI 會先打海空遭遇戰，主城總攻前仍保留發展時間',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,[0,1],undefined,'strait','standard')
  const initialHqHp=[0,1].map(team=>g.buildings.find(building=>building.team===team&&building.type==='hq')?.hp??0)
  const preAssaultHp=[...initialHqHp]
  let navalShots=0,airShots=0,firstNavalShot=null,firstAirShot=null
  const navalTimeline=[]
  let nextNavalSample=240
  for(let i=0;i<8000&&g.winner===null;i++){
    g.update(.1)
    if(g.time<=720)for(const team of [0,1])preAssaultHp[team]=Math.min(preAssaultHp[team],g.buildings.find(building=>building.team===team&&building.type==='hq')?.hp??0)
    for(const event of g.drainEvents())if(event.type==='shot'){
      if(['gunboat','fastboat','warship','destroyer','armoredship'].includes(event.unitType)){navalShots++;firstNavalShot??=g.time}
      if(['aircraft','interceptor','bomber'].includes(event.unitType)){airShots++;firstAirShot??=g.time}
    }
    if(g.time>=nextNavalSample){
      const docks=g.buildings.filter(building=>building.team===0&&building.type==='dock')
      navalTimeline.push({time:Number(g.time.toFixed(1)),era:g.era[0],wood:Number(g.wallets[0].wood.toFixed(1)),woodReserve:g.aiNavalWoodReserve(0),transports:g.units.filter(unit=>unit.team===0&&unit.type==='transport'&&unit.hp>0).length,combatShips:g.aiNavalCombatCount(0),docks:docks.map(building=>({hp:Math.round(building.hp),progress:Number(building.progress.toFixed(2)),queue:building.queue.map(item=>({type:item.type,remaining:Number(item.remaining.toFixed(1))}))}))})
      nextNavalSample+=60
    }
  }
  const fleetState=g.units.filter(unit=>['transport','gunboat','fastboat','warship','destroyer','armoredship'].includes(unit.type)).map(unit=>({team:unit.team,type:unit.type,hp:Math.round(unit.hp),x:Math.round(unit.x),y:Math.round(unit.y),targetId:unit.targetId,target:unit.target&&{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}}))
  const navalBuildings=g.buildings.filter(building=>['hq','dock'].includes(building.type)).map(building=>({team:building.team,type:building.type,hp:Math.round(building.hp),progress:Number(building.progress.toFixed(2)),queue:building.queue.map(item=>({type:item.type,remaining:item.remaining}))}))
  const economyState=[0,1].map(team=>({team,population:g.population(team),populationCap:g.populationCap(team),wallet:{...g.wallets[team]},navalQueue:g.buildings.filter(building=>building.team===team&&building.type==='dock').map(building=>building.queue.map(item=>item.type)),workers:g.units.filter(unit=>unit.team===team&&unit.type==='worker').map(unit=>({id:unit.id,hp:Math.round(unit.hp),island:landRegionAt(g.mapId,unit.x,unit.y),harvestId:unit.harvestId,resource:unit.aiResourceTarget??null,buildingId:unit.buildingId??null,embarkedOn:unit.embarkedOn,carrying:Math.round(unit.carrying),carryResource:unit.carryResource}))}))
  const woodNodes=g.nodes.filter(node=>node.type==='wood').map(node=>({id:node.id,island:landRegionAt(g.mapId,node.x,node.y),amount:Math.round(node.amount),naturalRegrowth:g.isNaturalRegrowthNode(node)}))
  assert.ok(navalShots>0&&firstNavalShot<840,`艦隊應在陸軍主城總攻前於海上交戰（time=${g.time.toFixed(1)},winner=${g.winner},draw=${g.draw},eras=${JSON.stringify(g.era)},${navalShots} shots,first=${firstNavalShot},airShots=${airShots},economy=${JSON.stringify(economyState)},woodNodes=${JSON.stringify(woodNodes)},navalBuildings=${JSON.stringify(navalBuildings)},fleet=${JSON.stringify(fleetState)},navalTimeline=${JSON.stringify(navalTimeline)}）`)
  assert.ok(airShots>0&&firstAirShot<840,'空軍應在陸軍主城總攻前出擊')
  for(const team of [0,1])assert.equal(preAssaultHp[team],initialHqHp[team],`標準 AI 720 秒總攻門檻前不得傷害主城（seat=${team}）`)
})

test('海戰出擊時間到時首艘砲艇可越過軟預留，但仍受實際資源限制',()=>{
  const createReadyAi=(metal)=>{
    const game=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'strait','standard',false)
    game.era[1]=1;game.time=400
    game.wallets[1]={food:UNIT.gunboat.cost.food,wood:UNIT.gunboat.cost.wood,stone:0,metal,fuel:0}
    const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
    assert.ok(hq)
    game.spawnBuilding(1,'dock',hq.x+55,hq.y,true)
    game.spawnUnit(1,'transport',hq.x+120,hq.y+80)
    return game
  }
  const reserveWindow=createReadyAi(0)
  reserveWindow.time=350
  assert.equal(reserveWindow.aiNavalWoodReserve(1),0,'首艘戰鬥艦木材不應在標準出擊時間前凍結經濟發展')
  reserveWindow.time=400
  assert.equal(reserveWindow.aiNavalWoodReserve(1),UNIT.gunboat.cost.wood,'到達海戰出擊時間且仍無戰鬥艦時，應保護首艘砲艇木材')
  reserveWindow.spawnUnit(1,'gunboat',1000,900)
  assert.equal(reserveWindow.aiNavalWoodReserve(1),0,'已有戰鬥艦後應解除首艘砲艇專用木材預留')
  const affordable=createReadyAi(UNIT.gunboat.cost.metal)
  affordable.aiTurn(1)
  assert.ok(affordable.buildings.some(building=>building.team===1&&building.type==='dock'&&building.queue.some(item=>item.type==='gunboat')),'首艘砲艇應可動用被時代、空軍、軍運、核能及木材策略預留占住的剩餘資源')
  const unaffordable=createReadyAi(UNIT.gunboat.cost.metal-1)
  unaffordable.aiTurn(1)
  assert.ok(!unaffordable.buildings.some(building=>building.team===1&&building.type==='dock'&&building.queue.some(item=>item.type==='gunboat')),'軟預留例外不得讓 AI 超出砲艇的實際金屬成本')
  const secondHull=createReadyAi(UNIT.gunboat.cost.metal)
  secondHull.spawnUnit(1,'gunboat',1000,900)
  secondHull.aiTurn(1)
  assert.ok(!secondHull.buildings.some(building=>building.team===1&&building.type==='dock'&&building.queue.some(item=>item.type==='gunboat')),'已有戰鬥艦建立接觸後，後續砲艇須恢復策略預留')
})

test('AI 陸軍與空軍總攻時會共同優先處理已偵察到的防禦塔',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'strait','standard')
  game.era[1]=3;game.time=900
  const enemyHq=game.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(enemyHq)
  const direction=enemyHq.x<WORLD.width/2?1:-1
  const tower=game.spawnBuilding(0,'tower',enemyHq.x+direction*700,enemyHq.y,true)
  const infantry=game.spawnUnit(1,'infantry',tower.x-direction*55,tower.y)
  const bomber=game.spawnUnit(1,'bomber',tower.x-direction*80,tower.y+35)
  game.aiTurn(1)
  assert.equal(infantry.targetId,tower.id,'地面突擊群應先集中處理已看見的防禦塔')
  assert.equal(bomber.targetId,tower.id,'轟炸機應支援地面突擊群的同一個可見軍事目標')
})

test('AI 基地遭可見敵軍接近時會派工建造防禦塔',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'strait','standard')
  game.era[1]=1
  game.wallets[1]={food:2500,wood:2500,stone:2500,metal:2500,fuel:2500}
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  game.spawnUnit(0,'infantry',hq.x-200,hq.y)
  const towersBefore=game.buildings.filter(building=>building.team===1&&building.type==='tower').length
  game.aiTurn(1)
  assert.ok(game.buildings.filter(building=>building.team===1&&building.type==='tower').length>towersBefore,'AI 應在敵軍進入基地周邊視野後建造防禦塔')
})

test('AI 多項經濟資源短缺時會提高拓荒者目標數',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'strait','standard')
  game.era[1]=1
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  while(game.units.filter(unit=>unit.team===1&&unit.type==='worker').length<6)game.spawnUnit(1,'worker',hq.x,hq.y)
  game.wallets[1]={food:800,wood:0,stone:0,metal:0,fuel:0}
  game.aiTurn(1)
  assert.ok(hq.queue.some(item=>item.type==='worker'),'多項資源庫存不足時，AI 應超過固定基準補充拓荒者')
})

test('工業時代 AI 金屬短缺時會擴建第二座礦坑',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'strait','standard')
  game.era[1]=2
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  const metalVein=game.nodes.filter(node=>node.type==='metal'&&node.sourceBuildingId===undefined&&node.ruinId===undefined).sort((a,b)=>Math.hypot(a.x-hq.x,a.y-hq.y)-Math.hypot(b.x-hq.x,b.y-hq.y))[0]
  assert.ok(metalVein)
  game.spawnBuilding(1,'mine',metalVein.x,metalVein.y,true)
  game.wallets[1]={food:2200,wood:2200,stone:1400,metal:400,fuel:500}
  game.aiTurn(1)
  assert.ok(game.buildings.filter(building=>building.team===1&&building.type==='mine').length>1,'工業時代金屬庫存不足時應增加採集產能')
})

test('群島 AI 運輸船在淺海會取得真正可離岸的航點',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  g.era[2]=1
  g.time=700
  const ship=g.spawnUnit(2,'transport',966.417,1134.029)
  ship.aiArmyTransport=true
  const passenger=g.spawnUnit(2,'infantry',900,1100)
  passenger.embarkedOn=ship.id
  const target=g.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(target)

  g.aiTransportAssault(2,target)

  assert.ok(ship.target,'AI 應為淺海中的運輸船指定離岸航點')
  assert.ok(Math.hypot(ship.target.x-ship.x,ship.target.y-ship.y)>20,'離岸航點不可是船目前的位置')
  assert.ok(coastDistance('isles',ship.target.x,ship.target.y)>=160,'離岸航點需離開淺海，避免重複下達原地命令')
})

test('群島軍運船遇到安全直航海廊時不繞到地圖中央',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  g.era[2]=1
  g.time=700
  const source=MAPS.isles.islands[0]
  for(const unit of g.units.filter(unit=>unit.team===2&&unit.type!=='worker'&&unit.type!=='transport'&&UNIT[unit.type].domain==='land')){unit.x=source.x;unit.y=source.y;unit.target=null;unit.targetId=null}
  const ship=g.spawnUnit(2,'transport',900,source.y)
  ship.aiArmyTransport=true
  const passenger=g.spawnUnit(2,'infantry',ship.x,ship.y)
  passenger.embarkedOn=ship.id
  const target=g.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(target)

  g.aiTransportAssault(2,target)

  assert.ok(ship.target,'有安全海廊時應直接取得敵島岸外航點')
  assert.ok(Math.abs(ship.target.y-source.y)<220,`安全直航應留在同一海域高度，不先繞中央：${JSON.stringify(ship.target)}`)
})

test('群島軍運途中原目標主城消滅後會改航到下一座主城',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  g.era[2]=1
  g.time=1000
  const ship=g.spawnUnit(2,'transport',WORLD.width/2,WORLD.height/2)
  ship.aiArmyTransport=true
  ship.aiTransportDestinationRegion=1
  ship.target=coastalPointForIsland('isles',1,MAPS.isles.islands[0],'sea',120)
  g.movementRetryAt.set(ship.id,{goal:{x:ship.target.x,y:ship.target.y},tick:g.tick+20})
  const passenger=g.spawnUnit(2,'infantry',ship.x,ship.y)
  passenger.embarkedOn=ship.id
  const oldTarget=g.buildings.find(building=>building.team===1&&building.type==='hq')
  const nextTarget=g.buildings.find(building=>building.team===3&&building.type==='hq')
  assert.ok(oldTarget&&nextTarget)
  oldTarget.hp=0

  g.aiTransportAssault(2,nextTarget)

  assert.equal(ship.aiTransportDestinationRegion,3,'載兵航程應更新成下一座仍存活主城所在島')
  assert.ok(ship.target,'更新戰略目標後應重新取得航點')
  assert.equal(g.movementRetryAt.has(ship.id),false,'戰略目的島改變時，舊航段的重試鎖不得留在新航線上')
  const nearestIsland=MAPS.isles.islands.map((island,index)=>({index,distance:Math.abs(Math.hypot((ship.target.x-island.x)/island.rx,(ship.target.y-island.y)/island.ry)-1)})).sort((a,b)=>a.distance-b.distance)[0]
  assert.equal(nearestIsland.index,3,`軍運船不可繼續前往已消滅主城的空島：${JSON.stringify(ship.target)}`)
})

test('群島軍運船目的島欄位正確但航點仍指向舊島時會重算路線',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  g.era[2]=1
  g.time=1000
  const sourceIsland=MAPS.isles.islands[2]
  for(const unit of g.units.filter(unit=>unit.team===2&&unit.type!=='worker'&&unit.type!=='transport'&&UNIT[unit.type].domain==='land')){unit.x=sourceIsland.x;unit.y=sourceIsland.y;unit.target=null;unit.targetId=null}
  const oldIslandWaypoint=coastalPointForIsland('isles',1,MAPS.isles.islands[0],'sea',120)
  const ship=g.spawnUnit(2,'transport',oldIslandWaypoint.x,oldIslandWaypoint.y)
  ship.aiArmyTransport=true
  ship.aiTransportDestinationRegion=3
  ship.target={...oldIslandWaypoint}
  const passenger=g.spawnUnit(2,'infantry',ship.x,ship.y)
  passenger.embarkedOn=ship.id
  const target=g.buildings.find(building=>building.team===3&&building.type==='hq')
  assert.ok(target)

  g.aiTransportAssault(2,target)

  assert.ok(ship.target,'修正舊島航點後應立即產生新的航點')
  const nearestIsland=MAPS.isles.islands.map((island,index)=>({index,distance:Math.abs(Math.hypot((ship.target.x-island.x)/island.rx,(ship.target.y-island.y)/island.ry)-1)})).sort((a,b)=>a.distance-b.distance)[0]
  assert.equal(nearestIsland.index,3,`目的島雖已正確，航點也必須離開舊島：${JSON.stringify(ship.target)}`)
})

test('群島空載軍運船改派集結島時會清除舊接兵島航點',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  g.era[2]=1
  g.time=1000
  const hq=g.buildings.find(building=>building.team===2&&building.type==='hq')
  const target=g.buildings.find(building=>building.team===3&&building.type==='hq')
  assert.ok(hq&&target)
  const sourceRegion=landRegionAt('isles',hq.x,hq.y)
  for(const unit of g.units.filter(unit=>unit.team===2&&unit.type!=='worker'&&unit.type!=='transport'&&UNIT[unit.type].domain==='land')){unit.x=hq.x;unit.y=hq.y;unit.target=null;unit.targetId=null;unit.boardTargetId=null;unit.embarkedOn=null}
  const obsoletePickup=coastalPointForIsland('isles',0,MAPS.isles.islands[sourceRegion],'sea',120)
  assert.ok(obsoletePickup)
  const ship=g.spawnUnit(2,'transport',obsoletePickup.x,obsoletePickup.y)
  ship.aiArmyTransport=true
  ship.target={...obsoletePickup}
  g.movementRetryAt.set(ship.id,{goal:{...obsoletePickup},tick:g.tick+20})

  g.aiTransportAssault(2,target)

  assert.ok(ship.target,'空船應重新前往當前陸軍集結島，不再沿舊接兵航點等待')
  assert.notDeepEqual(ship.target,obsoletePickup,'舊接兵島的海上航點應被替換')
  assert.equal(g.movementRetryAt.has(ship.id),false,'改派集結島時應一併清除舊航段重試鎖')
})

test('群島軍運船有待登船預約時會留在接兵岸而不追錯誤海上航點',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  g.era[2]=1
  g.time=1000
  const hq=g.buildings.find(building=>building.team===2&&building.type==='hq')
  const target=g.buildings.find(building=>building.team===3&&building.type==='hq')
  assert.ok(hq&&target)
  const sourceRegion=landRegionAt('isles',hq.x,hq.y)
  for(const unit of g.units.filter(unit=>unit.team===2&&unit.type!=='worker'&&unit.type!=='transport'&&UNIT[unit.type].domain==='land')){unit.x=hq.x;unit.y=hq.y;unit.target=null;unit.targetId=null;unit.boardTargetId=null;unit.embarkedOn=null}
  const oldPickup=coastalPointForIsland('isles',sourceRegion,MAPS.isles.islands[sourceRegion],'sea',120)
  assert.ok(oldPickup)
  const ship=g.spawnUnit(2,'transport',oldPickup.x,oldPickup.y)
  ship.aiArmyTransport=true
  ship.target={x:WORLD.width/2,y:WORLD.height/2}
  const boarder=g.spawnUnit(2,'infantry',hq.x,hq.y)
  boarder.boardTargetId=ship.id

  g.aiTransportAssault(2,target)

  assert.deepEqual(ship.target,{x:ship.x,y:ship.y},'零乘客但已有登船預約時，船應留在接兵岸而非沿錯誤海上航點離開')
  assert.equal(boarder.boardTargetId,ship.id,'登船指派應保留到部隊上船或失效')
})

test('群島南北登陸航點固定落在目標島，不回到出發島海岸',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  g.era[2]=1
  g.time=700
  const source=MAPS.isles.islands[1]
  for(const unit of g.units.filter(unit=>unit.team===2&&unit.type!=='worker'&&unit.type!=='transport'&&UNIT[unit.type].domain==='land')){unit.x=source.x;unit.y=source.y;unit.target=null;unit.targetId=null}
  const ship=g.spawnUnit(2,'transport',WORLD.width/2,WORLD.height/2)
  ship.aiArmyTransport=true
  const passenger=g.spawnUnit(2,'infantry',ship.x,ship.y)
  passenger.embarkedOn=ship.id
  const target=g.buildings.find(building=>building.team===3&&building.type==='hq')
  assert.ok(target)

  g.aiTransportAssault(2,target)

  assert.ok(ship.target,'軍運船應取得目標島外側航點')
  const nearestIsland=MAPS.isles.islands.map((island,index)=>({index,distance:Math.abs(Math.hypot((ship.target.x-island.x)/island.rx,(ship.target.y-island.y)/island.ry)-1)})).sort((a,b)=>a.distance-b.distance)[0]
  assert.equal(nearestIsland.index,3,`南北島航點不得落在出發島海岸：${JSON.stringify(ship.target)}`)
  assert.equal(isLandAt('isles',ship.target.x,ship.target.y),false,'運輸航點需留在目標島外海')
  assert.ok(coastDistance('isles',ship.target.x,ship.target.y)>=55,`軍運航點需離開目標島淺岸：${JSON.stringify(ship.target)}`)
})

test('群島運輸船遇焦土封鎖正面灘頭時會改找同島安全岸線',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  const source=MAPS.isles.islands[1],destination=MAPS.isles.islands[3]
  const blocked=coastalPointForIsland('isles',3,source,'land',80)
  assert.ok(blocked)
  g.falloutZones=[{x:blocked.x,y:blocked.y,radius:120}]

  const landing=g.safeTransportLanding(3,source,80)

  assert.ok(landing,'若島上仍有可用岸線，軍用／資源船應找得到替代灘頭')
  assert.equal(landRegionAt('isles',landing.x,landing.y),3,'替代登陸點必須仍在指定目的島')
  assert.ok(coastDistance('isles',landing.x,landing.y)>=80,'替代登陸點須保留安全岸距')
  assert.ok(Math.hypot(landing.x-blocked.x,landing.y-blocked.y)>=190,'乘客落點需留在焦土外並預留卸載散開空間')
})

test('群島替代灘頭搜尋涵蓋正面被焦土封鎖後的島嶼背岸',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  const source=MAPS.isles.islands[1],destination=MAPS.isles.islands[3]
  // The source is north of the target island. This fallout band blocks the
  // full north half and both side endpoints used by the old +/-90 degree
  // sweep, while a safe landing remains in the island's southern half.
  g.falloutZones=[{x:destination.x,y:destination.y-500,radius:630}]

  const landing=g.safeTransportLanding(3,source,80)

  assert.ok(landing,'替代灘頭搜尋應繞過焦土並找到背岸')
  assert.equal(landRegionAt('isles',landing.x,landing.y),3,'替代灘頭仍須位於指定目的島')
  assert.ok(landing.y>destination.y+100,`全島搜尋應能越過島中心至少 100 單位找到南側背岸：${JSON.stringify(landing)}`)
  assert.ok(coastDistance('isles',landing.x,landing.y)>=80,'背岸登陸點仍須保留安全岸距')
  const approach=coastalPointForIsland('isles',3,landing,'sea',navalApproachMargin('transport'))
  assert.ok(approach&&Math.hypot(approach.x-landing.x,approach.y-landing.y)<=220,'背岸安全岸線應有運輸船可抵達的卸載航點')
  const ship=g.spawnUnit(2,'transport',approach.x,approach.y),passengers=Array.from({length:4},(_,index)=>g.spawnUnit(2,'infantry',source.x+index*12,source.y+index*10))
  for(const passenger of passengers)passenger.embarkedOn=ship.id
  assert.equal(g.unloadTransport(ship.id,landing.x,landing.y,2,3),true,'替代灘頭須能通過正式運輸卸載流程')
  assert.ok(passengers.every(passenger=>landRegionAt('isles',passenger.x,passenger.y)===3&&!g.isInFallout(passenger)),'整隊乘客的實際落點都須在目的島安全區，不能落入焦土')
})

test('群島 AI 會讓已登上非首要敵島的部隊攻擊當地主城',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard',true)
  g.time=1000;g.era[2]=1
  const remoteHq=g.buildings.find(building=>building.team===3&&building.type==='hq')
  const friendlyHq=g.buildings.find(building=>building.team===2&&building.type==='hq')
  assert.ok(remoteHq&&friendlyHq)
  g.buildings=g.buildings.filter(building=>building.team!==3||building.type==='hq')
  const nearestEnemyHq=g.buildings.filter(building=>building.type==='hq'&&building.team!==2).sort((a,b)=>Math.hypot(a.x-friendlyHq.x,a.y-friendlyHq.y)-Math.hypot(b.x-friendlyHq.x,b.y-friendlyHq.y))[0]
  assert.notEqual(nearestEnemyHq?.id,remoteHq.id,'the local island HQ should differ from the AI’s nearest global HQ')
  const landed=g.spawnUnit(2,'infantry',remoteHq.x-120,remoteHq.y)
  assert.equal(g.isVisible(2,remoteHq),true,'the landed unit should reveal its local enemy HQ')

  g.aiTurn(2)

  assert.equal(landed.targetId,remoteHq.id,'land forces need a local HQ goal after local military buildings are gone')
})

test('群島 AI 登陸後會攻擊同島尚未進入視野的敵方主城',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  g.time=1000;g.era[2]=1
  const remoteHq=g.buildings.find(building=>building.team===3&&building.type==='hq')
  const friendlyHq=g.buildings.find(building=>building.team===2&&building.type==='hq')
  assert.ok(remoteHq&&friendlyHq)
  g.buildings=g.buildings.filter(building=>building.team!==3||building.type==='hq')
  const landed=g.spawnUnit(2,'infantry',remoteHq.x+240,remoteHq.y)
  assert.equal(landRegionAt('isles',landed.x,landed.y),landRegionAt('isles',remoteHq.x,remoteHq.y),'attacker and target must share the remote island')
  assert.equal(g.isVisible(2,remoteHq),false,'the local enemy HQ should remain outside current vision')
  const globalTarget=g.buildings.filter(building=>building.type==='hq'&&!g.isAlly(2,building.team)).sort((a,b)=>Math.hypot(a.x-friendlyHq.x,a.y-friendlyHq.y)-Math.hypot(b.x-friendlyHq.x,b.y-friendlyHq.y))[0]
  assert.notEqual(globalTarget?.id,remoteHq.id,'the remote HQ should not be the team’s global nearest HQ')

  g.aiTurn(2)

  assert.equal(landed.targetId,remoteHq.id,'landed forces need the local island HQ as an attack objective even before it is visible')
})

test('群島軍運船卸載後會把登陸部隊接回主城攻擊流程',()=>{
  const game=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  const team=2,target=game.buildings.find(building=>building.team===3&&building.type==='hq'),home=game.buildings.find(building=>building.team===team&&building.type==='hq')
  assert.ok(target&&home)
  game.time=1000;game.era[team]=1
  const sourceRegion=landRegionAt('isles',home.x,home.y),targetRegion=landRegionAt('isles',target.x,target.y)
  // This case isolates the transport-to-HQ handoff. Keep the surviving HQ as
  // the only local strategic objective and remove local defenders, which the
  // normal AI is allowed to prioritize over the HQ on its next decision tick.
  game.buildings=game.buildings.filter(building=>building.type==='hq'||landRegionAt('isles',building.x,building.y)!==targetRegion)
  game.units=game.units.filter(unit=>unit.team===team||landRegionAt('isles',unit.x,unit.y)!==targetRegion)
  for(const unit of game.units.filter(unit=>unit.team===team&&unit.type!=='worker'&&unit.type!=='transport'&&UNIT[unit.type].domain==='land')){unit.x=home.x;unit.y=home.y;unit.target=null;unit.targetId=null;unit.boardTargetId=null;unit.embarkedOn=null}
  const passengers=game.units.filter(unit=>unit.team===team&&unit.type!=='worker'&&unit.type!=='transport'&&UNIT[unit.type].domain==='land').slice(0,4)
  const landing=game.safeTransportLanding(targetRegion,MAPS.isles.islands[sourceRegion],80,team,passengers.map(unit=>unit.type)),approach=landing&&coastalPointForIsland('isles',targetRegion,landing,'sea',navalApproachMargin('transport'))
  assert.ok(landing&&approach,'the target island needs a legal land landing and matching sea approach')
  assert.ok(Math.hypot(approach.x-landing.x,approach.y-landing.y)<=220,'the production sea approach must be within the transport unload radius of its selected landing')
  const ship=game.spawnUnit(team,'transport',approach.x,approach.y)
  ship.aiArmyTransport=true;ship.aiTransportDestinationRegion=targetRegion
  for(const unit of passengers)unit.embarkedOn=ship.id

  game.aiTransportAssault(team,target,ship.id)

  const unloadState={ship:{id:ship.id,x:ship.x,y:ship.y,target:ship.target,distanceToLanding:Math.hypot(ship.x-landing.x,ship.y-landing.y)},landing,targetRegion,passengers:passengers.map(unit=>({id:unit.id,type:unit.type,x:unit.x,y:unit.y,embarkedOn:unit.embarkedOn,region:landRegionAt('isles',unit.x,unit.y)})),warnings:game.drainEvents().filter(event=>event.type==='warning').map(event=>event.message)}
  assert.ok(passengers.every(unit=>unit.embarkedOn===null&&landRegionAt('isles',unit.x,unit.y)===targetRegion),`the assigned assault load should disembark on the target island: ${JSON.stringify(unloadState)}`)
  assert.ok(passengers.every(unit=>unit.targetId===target.id&&unit.target===null),'the unload tick should hand the landing force directly to its surviving HQ objective')
  game.aiTurn(team)
  const postUnloadState={time:game.time,era:game.era[team],assaultWindow:game.time>840,hq:{id:target.id,team:target.team,hp:target.hp,region:landRegionAt('isles',target.x,target.y)},hqTargets:game.buildings.filter(building=>building.type==='hq'&&building.hp>0).map(building=>({id:building.id,team:building.team,region:landRegionAt('isles',building.x,building.y)})),passengers:passengers.map(unit=>({id:unit.id,type:unit.type,hp:unit.hp,region:landRegionAt('isles',unit.x,unit.y),targetId:unit.targetId,target:unit.target,behavior:unit.behavior,guardPoint:unit.guardPoint,aiRecoveryBuildingId:unit.aiRecoveryBuildingId,embarkedOn:unit.embarkedOn,boardTargetId:unit.boardTargetId}))}
  assert.ok(passengers.some(unit=>unit.targetId===target.id),`after disembarkation, at least one landed unit must keep the surviving local HQ as its attack target: ${JSON.stringify(postUnloadState)}`)
})

test('群島 AI 會用軍用運輸船接回已登陸的進攻部隊',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  g.era[2]=1
  g.time=700
  const source=MAPS.isles.islands[0]
  const sea=coastalPoint('isles',source,'sea',55)
  const ship=g.spawnUnit(2,'transport',sea.x,sea.y)
  ship.aiArmyTransport=true
  const troops=g.units.filter(unit=>unit.team===2&&unit.type!=='worker'&&unit.type!=='transport'&&UNIT[unit.type].domain==='land')
  for(const unit of troops){unit.x=source.x;unit.y=source.y;unit.target=null;unit.targetId=null}
  while(troops.length<4){const unit=g.spawnUnit(2,'infantry',source.x,source.y);troops.push(unit)}
  const target=g.buildings.find(building=>building.team===3&&building.type==='hq')
  assert.ok(target)

  g.aiTransportAssault(2,target)

  assert.ok(troops.some(unit=>unit.boardTargetId===ship.id),'進攻部隊已在外島時，AI 應讓軍用運輸船接兵再攻下一島')
})

test('群島 AI 前哨就緒後會讓第二艘閒置運輸船並行接兵',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  g.aiTeams=[2]
  g.era[2]=1
  g.time=900
  const home=MAPS.isles.islands[2],remote=MAPS.isles.islands[0]
  g.spawnBuilding(2,'outpost',remote.x,remote.y,true)
  const sea=coastalPoint('isles',home,'sea',70)
  const first=g.spawnUnit(2,'transport',sea.x,sea.y),second=g.spawnUnit(2,'transport',sea.x+35,sea.y+25)
  first.aiArmyTransport=true
  g.units=g.units.filter(unit=>unit.team!==2||unit.type!=='worker')
  for(let i=0;i<8;i++)g.spawnUnit(2,'infantry',home.x+(i%4)*14,home.y+Math.floor(i/4)*14)

  g.aiTurn(2)

  assert.equal(first.aiArmyTransport,true,'第一艘船應保留既有軍用角色')
  assert.equal(second.aiArmyTransport,true,'前哨就緒且總攻開始後，第二艘閒置船應加入軍運')
  assert.ok(g.units.some(unit=>unit.boardTargetId===first.id),'第一艘船應接載第一批陸軍')
  assert.ok(g.units.some(unit=>unit.boardTargetId===second.id),'第二艘船應同時接載另一批陸軍')

  g.aiTurn(2)

  assert.equal(first.aiArmyTransport,true,'後續 AI 回合仍須保留第一艘軍運角色')
  assert.equal(second.aiArmyTransport,true,'後續 AI 回合不能把已加入軍運的第二艘船降回資源船')
})

test('群島 AI 不會把仍在運送工人的第二艘船改派軍運',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  g.aiTeams=[2]
  g.era[2]=1
  g.time=900
  const home=MAPS.isles.islands[2],remote=MAPS.isles.islands[0]
  g.spawnBuilding(2,'outpost',remote.x,remote.y,true)
  const sea=coastalPoint('isles',home,'sea',70)
  const first=g.spawnUnit(2,'transport',sea.x,sea.y),resourceShip=g.spawnUnit(2,'transport',sea.x+35,sea.y+25)
  first.aiArmyTransport=true
  const worker=g.spawnUnit(2,'worker',home.x,home.y)
  worker.embarkedOn=resourceShip.id
  g.units=g.units.filter(unit=>unit.team!==2||unit.type!=='worker'||unit.id===worker.id)
  resourceShip.aiTransportDestinationRegion=1
  resourceShip.target={...MAPS.isles.islands[1]}
  for(let i=0;i<8;i++)g.spawnUnit(2,'infantry',home.x+(i%4)*14,home.y+Math.floor(i/4)*14)

  g.aiTurn(2)

  assert.equal(first.aiArmyTransport,true,'第一艘船應執行軍運')
  assert.equal(resourceShip.aiArmyTransport,undefined,'載工人且有資源航點的船應完成原航程')
  assert.equal(worker.embarkedOn,resourceShip.id,'工人貨艙不能被軍運派遣改動')
})

test('群島 AI 兩艘軍用運輸船遇阻時會採用分開的海上中繼點',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[1],[0,1,2,3],'isles','standard')
  g.aiTeams=[1]
  g.era[1]=1
  g.time=900
  const home=MAPS.isles.islands[1],otherIsland=MAPS.isles.islands[3]
  const sea=coastalPoint('isles',otherIsland,'sea',180)
  const first=g.spawnUnit(1,'transport',sea.x,sea.y),second=g.spawnUnit(1,'transport',sea.x+12,sea.y+10)
  first.aiArmyTransport=true
  second.aiArmyTransport=true
  for(let i=0;i<8;i++)g.spawnUnit(1,'infantry',home.x+(i%4)*14,home.y+Math.floor(i/4)*14)
  const target=g.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(target)

  g.aiTransportAssault(1,target,first.id)
  g.aiTransportAssault(1,target,second.id)

  assert.ok(first.target&&second.target,'兩艘船都應開始向來源島集結')
  assert.notDeepEqual(first.target,second.target,'被島岸阻擋時兩艘船不應擠到同一個中央海上航點')
})

test('群島運輸船近岸脫困點必須在海上且有安全直航',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[1],[0,1,2,3],'isles','standard')
  const ship=g.spawnUnit(1,'transport',2388,1175)
  ship.heading=Math.atan2(175,-126)
  const target={x:1540,y:980}
  g.tick=61
  g.movementRoutes.set(ship.id,{goal:target,waypoints:[{x:2000,y:1000}],index:0})
  g.movementProgress.set(ship.id,{goal:target,bestDistance:0,lastProgressTick:0})
  g.move(ship,target,.05,8)
  const route=g.movementRoutes.get(ship.id),detour=route?.waypoints[route.index]
  assert.ok(route?.openWaterDetour,'受阻船應先取得深水脫困點')
  assert.ok(detour,'深水脫困航線應有下一個座標')
  assert.equal(isLandAt('isles',detour.x,detour.y),false,`脫困點不能落在島上：${JSON.stringify(detour)}`)
  assert.ok(coastDistance('isles',detour.x,detour.y)>=60,'脫困點需離開運輸船的最低岸距')
})

test('單位改變移動目的地時會清除舊目的地的重試鎖',()=>{
  const g=new RTSGame('jianguo','guoyu',false,2,[],[0,1],'strait','standard')
  const unit=g.spawnUnit(0,'infantry',900,900)
  g.movementRetryAt.set(unit.id,{goal:{x:960,y:940},tick:g.tick+20})

  g.move(unit,{x:1320,y:940},.05,0)

  assert.equal(g.movementRetryAt.has(unit.id),false,'移動命令改變後不得保留前一目的地的 retry state')
})

test('群島軍運船真正登陸接近點失敗後會改走另一岸段',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[1],[0,1,2,3],'isles','standard')
  g.era[1]=3
  g.time=1000
  g.tick=20_000
  const ship=g.spawnUnit(1,'transport',WORLD.width/2+180,WORLD.height/2-180)
  ship.aiArmyTransport=true
  const passenger=g.spawnUnit(1,'infantry',ship.x,ship.y)
  passenger.embarkedOn=ship.id
  const home=g.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(home,'source island should have an AI headquarters')
  g.spawnUnit(1,'infantry',home.x+35,home.y+35)
  const target=g.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(target)
  const sourceRegion=landRegionAt('isles',home.x,home.y),targetRegion=landRegionAt('isles',target.x,target.y),primaryLanding=g.safeTransportLanding(targetRegion,MAPS.isles.islands[sourceRegion],80),primaryApproach=primaryLanding?coastalPointForIsland('isles',targetRegion,primaryLanding,'sea',60):null
  assert.ok(primaryApproach,'基準登陸岸段應存在，才能驗證失敗後是否換岸')
  ship.target=primaryApproach
  g.movementRetryAt.set(ship.id,{goal:{...primaryApproach},tick:g.tick-20})

  g.aiTransportAssault(1,target,ship.id)

  assert.ok(ship.target,'過期失敗登陸接近點應被替換成新的航點')
  assert.notDeepEqual(ship.target,primaryApproach,'真正登陸接近點連續失敗後，應輪試同島另一個岸段')
  assert.ok(Math.hypot(ship.target.x-primaryApproach.x,ship.target.y-primaryApproach.y)>48,'新接近航點必須真正離開失敗岸段')
  assert.equal(isLandAt('isles',ship.target.x,ship.target.y),false,'重新指定的航點必須在海上')
  assert.ok(coastalPointForIsland('isles',targetRegion,ship.target,'sea',60),'新登陸岸段必須能算出同島安全外海接近點')
  const nearestIsland=MAPS.isles.islands.map((island,index)=>({index,distance:Math.abs(Math.hypot((ship.target.x-island.x)/island.rx,(ship.target.y-island.y)/island.ry)-1)})).sort((a,b)=>a.distance-b.distance)[0]
  assert.equal(nearestIsland?.index,0,'重試航點應仍在敵方主城所在島的外海')
  assert.equal(g.movementRetryAt.has(ship.id),false,'重新規劃前需清除舊航點的重試鎖')
})

test('群島軍運規劃灘頭時會把船上乘客與待登船部隊一起計入空間',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[1],[0,1,2,3],'isles','standard')
  g.era[1]=3;g.time=1000;g.tick=20_000
  const ship=g.spawnUnit(1,'transport',WORLD.width/2,WORLD.height/2)
  ship.aiArmyTransport=true
  const cargo=g.spawnUnit(1,'cavalry',ship.x,ship.y);cargo.embarkedOn=ship.id
  const boarder=g.spawnUnit(1,'cavalry',ship.x+20,ship.y+20);boarder.boardTargetId=ship.id
  const target=g.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(target,'the landing-space case needs an enemy island target')
  const checkedPassengerTypes=[]
  const originalSafeLanding=g.safeTransportLanding.bind(g)
  g.safeTransportLanding=(region,source,margin,team,passengerTypes)=>{
    checkedPassengerTypes.push([...(passengerTypes??[])])
    return originalSafeLanding(region,source,margin,team,passengerTypes)
  }

  g.aiTransportAssault(1,target,ship.id)

  assert.ok(checkedPassengerTypes.length>0,'assault planning should evaluate at least one landing')
  assert.deepEqual(checkedPassengerTypes[0],['cavalry','cavalry'],'landing clearance must include both aboard cargo and the reserved passenger')
})

test('群島軍運同一目的島的舊重試座標不同於目前航點時仍會換岸',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[1],[0,1,2,3],'isles','standard')
  g.era[1]=3
  g.time=1000
  g.tick=20_000
  const ship=g.spawnUnit(1,'transport',WORLD.width/2,WORLD.height/2)
  ship.aiArmyTransport=true
  const passenger=g.spawnUnit(1,'infantry',ship.x,ship.y)
  passenger.embarkedOn=ship.id
  const home=g.buildings.find(building=>building.team===1&&building.type==='hq')
  const target=g.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(home&&target,'the recovery case needs a source and a live enemy headquarters')
  g.spawnUnit(1,'infantry',home.x+35,home.y+35)
  const targetRegion=landRegionAt('isles',target.x,target.y)
  const priorLeg={x:798,y:1295},currentWaypoint={x:WORLD.width/2,y:WORLD.height/2}
  ship.aiTransportDestinationRegion=targetRegion
  ship.target={...currentWaypoint}
  g.movementRetryAt.set(ship.id,{goal:priorLeg,tick:g.tick-20})

  g.aiTransportAssault(1,target,ship.id)

  assert.ok(ship.target,'已到期的前段重試應觸發新的登陸接近航點')
  assert.notDeepEqual(ship.target,currentWaypoint,'不能繼續停留在無法通過的舊中繼點')
  assert.equal(g.movementRetryAt.has(ship.id),false,'換岸重規劃前需清除前段重試鎖')
  assert.ok(coastalPointForIsland('isles',targetRegion,ship.target,'sea',60),'新航點必須位於目標島安全外海')
})

test('軍運目的島改變時會一併清除舊 A* 航線、進度、重試與沿岸脫困狀態',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[1],[0,1,2,3],'isles','standard')
  g.era[1]=3;g.time=1000;g.tick=20_000
  const ship=g.spawnUnit(1,'transport',WORLD.width/2+180,WORLD.height/2-180)
  ship.aiArmyTransport=true
  const passenger=g.spawnUnit(1,'infantry',ship.x,ship.y)
  passenger.embarkedOn=ship.id
  const home=g.buildings.find(building=>building.team===1&&building.type==='hq')
  const target=g.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(home&&target,'the retarget scenario needs a source and a live enemy headquarters')
  g.spawnUnit(1,'infantry',home.x+35,home.y+35)
  const sourceRegion=landRegionAt('isles',home.x,home.y),targetRegion=landRegionAt('isles',target.x,target.y),oldRegion=[0,1,2,3].find(region=>region!==sourceRegion&&region!==targetRegion)
  assert.notEqual(oldRegion,undefined,'the scenario needs a third island for the stale route')
  const oldTarget=coastalPointForIsland('isles',oldRegion,MAPS.isles.islands[sourceRegion],'sea',60)
  assert.ok(oldTarget,'the stale destination should be a valid sea approach on another island')
  ship.aiTransportDestinationRegion=oldRegion
  ship.target={...oldTarget}
  g.movementRoutes.set(ship.id,{goal:{...oldTarget},waypoints:[{x:oldTarget.x+90,y:oldTarget.y+70}],index:0})
  g.movementProgress.set(ship.id,{goal:{...oldTarget},bestDistance:500,lastProgressTick:g.tick-5})
  g.movementRetryAt.set(ship.id,{goal:{...oldTarget},tick:g.tick+10})
  g.movementCoastEscape.set(ship.id,{heading:Math.PI/2,tick:g.tick-2})

  g.aiTransportAssault(1,target,ship.id)

  assert.equal(ship.aiTransportDestinationRegion,targetRegion,'the transport should adopt the live enemy headquarters island')
  assert.ok(ship.target,'the transport should receive a replacement approach point')
  const replacementIsland=MAPS.isles.islands.map((island,index)=>({index,distance:Math.abs(Math.hypot((ship.target.x-island.x)/island.rx,(ship.target.y-island.y)/island.ry)-1)})).sort((a,b)=>a.distance-b.distance)[0]
  assert.equal(replacementIsland?.index,targetRegion,'the replacement waypoint must approach the live target island')
  assert.equal(g.movementRoutes.has(ship.id),false,'the A* route to the eliminated or obsolete target must be discarded')
  assert.equal(g.movementProgress.has(ship.id),false,'the old route progress must not carry over to a new island')
  assert.equal(g.movementRetryAt.has(ship.id),false,'the old island retry lock must not delay the replacement route')
  assert.equal(g.movementCoastEscape.has(ship.id),false,'the old shoreline escape direction must not steer the replacement route')
})

test('群島多艘軍運船同時卡岸時會分流到不同登陸方向',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[1],[0,1,2,3],'isles','standard')
  g.era[1]=3
  g.time=1000
  g.tick=20_000
  const home=g.buildings.find(building=>building.team===1&&building.type==='hq')
  const target=g.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(home&&target)
  const sourceRegion=landRegionAt('isles',home.x,home.y),targetRegion=landRegionAt('isles',target.x,target.y),primaryLanding=g.safeTransportLanding(targetRegion,MAPS.isles.islands[sourceRegion],80),failedApproach=primaryLanding?coastalPointForIsland('isles',targetRegion,primaryLanding,'sea',60):null
  assert.ok(failedApproach,'基準登陸岸段應存在')
  const ships=[0,1].map(index=>{
    const ship=g.spawnUnit(1,'transport',WORLD.width/2+150+index*80,WORLD.height/2-180)
    ship.aiArmyTransport=true
    ship.target={...failedApproach}
    const passenger=g.spawnUnit(1,'infantry',ship.x,ship.y)
    passenger.embarkedOn=ship.id
    g.movementRetryAt.set(ship.id,{goal:{...failedApproach},tick:g.tick-20})
    return ship
  })
  g.spawnUnit(1,'infantry',home.x+35,home.y+35)

  for(const ship of ships)g.aiTransportAssault(1,target,ship.id)

  assert.ok(ships[0].target&&ships[1].target,'兩艘船都應重新取得可用航點')
  assert.ok(Math.hypot(ships[0].target.x-ships[1].target.x,ships[0].target.y-ships[1].target.y)>96,'同時失敗的船應分流，避免持續擠向同一岸段')
  for(const ship of ships){
    assert.equal(isLandAt('isles',ship.target.x,ship.target.y),false,'分流航點仍須位於海面')
    const nearestIsland=MAPS.isles.islands.map((island,index)=>({index,distance:Math.abs(Math.hypot((ship.target.x-island.x)/island.rx,(ship.target.y-island.y)/island.ry)-1)})).sort((a,b)=>a.distance-b.distance)[0]
    assert.equal(nearestIsland?.index,targetRegion,'分流不得把船送往其他島')
  }
})

test('群島四方 AI 僅剩一艘閒置運輸船時會接手軍用登陸任務',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  g.era[2]=1
  g.time=1000
  const home=MAPS.isles.islands[2],sea=coastalPoint('isles',home,'sea',155)
  const ship=g.spawnUnit(2,'transport',sea.x,sea.y)
  const staleGoal={x:WORLD.width-80,y:WORLD.height-80}
  g.movementRoutes.set(ship.id,{goal:staleGoal,waypoints:[{x:sea.x+120,y:sea.y+120},{...staleGoal}],index:0})
  g.movementProgress.set(ship.id,{goal:staleGoal,bestDistance:900,lastProgressTick:g.tick-15})
  g.movementRetryAt.set(ship.id,{goal:staleGoal,tick:g.tick+30})
  g.movementCoastEscape.set(ship.id,{heading:Math.PI/4,tick:g.tick-1})
  const troops=g.units.filter(unit=>unit.team===2&&unit.type!=='worker'&&unit.type!=='transport'&&UNIT[unit.type].domain==='land')
  while(troops.length<4){const unit=g.spawnUnit(2,'infantry',home.x,home.y);troops.push(unit)}
  const target=g.buildings.find(building=>building.team===3&&building.type==='hq')
  assert.ok(target)

  g.aiExpandIsland(2,g.units.filter(unit=>unit.team===2&&unit.type==='worker'&&unit.hp>0))
  assert.equal(g.units.some(unit=>unit.boardTargetId===ship.id),false,'空閒唯一運輸船應先保留給軍用接載，不再接新一趟資源工人')
  assert.equal(g.movementRoutes.has(ship.id),false,'交接軍運角色前須清除已無效的舊海路')
  assert.equal(g.movementProgress.has(ship.id),false)
  assert.equal(g.movementRetryAt.has(ship.id),false)
  assert.equal(g.movementCoastEscape.has(ship.id),false)
  g.aiTransportAssault(2,target)

  assert.equal(ship.aiArmyTransport,true,'唯一閒置船應接手軍用運輸角色，避免等待第二艘船造成登陸停擺')
  assert.ok(troops.some(unit=>unit.boardTargetId===ship.id),'接手軍用角色後應開始接載可用陸軍')
})

test('群島 AI 總攻開始時會先讓唯一資源船載工人返航，再支援陸軍',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[0],[0,1,2,3],'isles','standard')
  g.era[0]=1
  g.time=1200
  const home=g.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(home)
  const homeRegion=landRegionAt('isles',home.x,home.y)
  const army=g.units.filter(unit=>unit.team===0&&unit.type!=='worker'&&unit.type!=='transport'&&UNIT[unit.type].domain==='land')
  while(army.length<43)army.push(g.spawnUnit(0,'infantry',home.x,home.y))
  const center={x:WORLD.width/2,y:WORLD.height/2}
  const ship=g.spawnUnit(0,'transport',center.x,center.y)
  ship.aiTransportDestinationRegion=2
  ship.target={...center}
  for(let index=0;index<4;index++){
    const passenger=g.spawnUnit(0,'worker',home.x,home.y)
    passenger.embarkedOn=ship.id
    passenger.boardTargetId=null
  }

  g.aiExpandIsland(0,g.units.filter(unit=>unit.team===0&&unit.type==='worker'&&unit.hp>0))

  assert.equal(ship.aiTransportDestinationRegion,homeRegion,'總攻開始後，唯一資源船應放棄遠島投送並載工人回本島')
  assert.ok(ship.target,'載工人返航應立即取得本島岸外航點')
  assert.ok(Math.hypot(ship.target.x-center.x,ship.target.y-center.y)>500,'返航航點不應停留在中央海域')
  assert.equal(isLandAt('isles',ship.target.x,ship.target.y),false,'返航航點必須落在可航行海域')
  const nearestHome=MAPS.isles.islands.map((island,index)=>({index,distance:Math.hypot(ship.target.x-island.x,ship.target.y-island.y)})).sort((a,b)=>a.distance-b.distance)[0]
  assert.equal(nearestHome?.index,homeRegion,'返航航點應指向本島外海，避免退役資源船停靠到另一座島')

  const target=g.buildings.find(building=>building.team===3&&building.type==='hq')
  assert.ok(target)
  const targetRegion=landRegionAt('isles',target.x,target.y)
  const homeSea=coastalPointForIsland('isles',homeRegion,MAPS.isles.islands[targetRegion],'sea',120)
  assert.ok(homeSea,'returned transport should stop within the source island boarding envelope')
  ship.x=homeSea.x;ship.y=homeSea.y;ship.target=null
  g.aiExpandIsland(0,g.units.filter(unit=>unit.team===0&&unit.type==='worker'&&unit.hp>0))
  assert.equal(g.units.filter(unit=>unit.team===0&&unit.type==='worker'&&unit.embarkedOn===ship.id).length,0,'唯一運輸船返抵本島後應先卸回資源工人')
  assert.equal(ship.aiTransportDestinationRegion,undefined,'卸載後應清除資源航程，允許軍運流程接手')
  g.aiTransportAssault(0,target)
  assert.equal(ship.aiArmyTransport,true,'資源工人卸載後，唯一船應轉交軍運角色')
  assert.equal(g.units.filter(unit=>unit.team===0&&unit.type!=='worker'&&UNIT[unit.type].domain==='land'&&unit.boardTargetId===ship.id).length,TRANSPORT_CAPACITY,'接手軍運角色後應從 43 名待攻部隊中安排滿一船登陸兵')
})

test('群島 AI 不會把已沉沒的軍用運輸船當成現役船',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  g.era[2]=1
  g.time=1000
  const home=MAPS.isles.islands[2],sea=coastalPoint('isles',home,'sea',155)
  const wreck=g.spawnUnit(2,'transport',sea.x,sea.y)
  wreck.hp=0
  wreck.aiArmyTransport=true
  const ship=g.spawnUnit(2,'transport',sea.x+30,sea.y+30)
  const troops=g.units.filter(unit=>unit.team===2&&unit.type!=='worker'&&unit.type!=='transport'&&UNIT[unit.type].domain==='land')
  while(troops.length<4){const unit=g.spawnUnit(2,'infantry',home.x,home.y);troops.push(unit)}
  const target=g.buildings.find(building=>building.team===3&&building.type==='hq')
  assert.ok(target)

  assert.equal(g.aiNeedsArmyTransport(2),true,'沉沒船的軍用標記不能阻止 AI 預留替代運輸船')

  g.aiTransportAssault(2,target)

  assert.equal(ship.aiArmyTransport,true,'現役運輸船應接手軍用運輸角色')
  assert.ok(troops.some(unit=>unit.boardTargetId===ship.id),'現役船應開始接載陸軍')
})

test('群島 AI 只保留一艘軍用運輸船，其他船仍可執行資源運輸',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[3],[0,1,2,3],'isles','standard')
  g.era[3]=1
  g.time=700
  const first=g.spawnUnit(3,'transport',1700,350)
  const second=g.spawnUnit(3,'transport',1800,350)
  first.aiArmyTransport=true
  second.aiArmyTransport=true

  g.aiTurn(3)

  assert.equal(g.units.filter(unit=>unit.team===3&&unit.type==='transport'&&unit.aiArmyTransport).length,1,'替換／增援運輸船後仍只能有一艘軍用船')
  assert.equal(first.aiArmyTransport,true,'既有軍用船仍執行攻城任務')
  assert.equal(!!second.aiArmyTransport,false,'其他船須保留給工人與資源運輸')
})

test('群島 AI 沒有現役或排隊陸軍時不會預留軍用運輸船',()=>{
  const game=new RTSGame('jianguo','guoyu',true,4,[3],[0,1,2,3],'isles','standard')
  game.era[3]=1
  game.time=900
  game.units=game.units.filter(unit=>unit.team!==3||unit.type==='worker'||unit.type==='transport')
  game.buildings=game.buildings.filter(building=>building.team!==3||building.type==='hq'||building.type==='dock')
  const transports=Array.from({length:2},(_,index)=>game.spawnUnit(3,'transport',1700+index*100,350))

  game.aiTurn(3)

  assert.ok(transports.every(ship=>ship.aiArmyTransport!==true),'without assault troops or queued land units, both hulls remain eligible for resource transport')
})

test('群島 AI 沒有可運陸軍時會釋放唯一空船的舊軍運航線',()=>{
  const game=new RTSGame('jianguo','guoyu',true,4,[0],[0,1,2,3],'isles','standard')
  game.era[0]=3
  game.time=1200
  game.units=game.units.filter(unit=>unit.team!==0||unit.type==='worker')
  const ship=game.spawnUnit(0,'transport',62,555)
  const obsoleteGoal={x:864,y:1294}
  game.movementRoutes.set(ship.id,{goal:obsoleteGoal,waypoints:[{x:28,y:612},{x:450,y:900},{...obsoleteGoal}],index:0})
  game.movementProgress.set(ship.id,{goal:obsoleteGoal,bestDistance:1079,lastProgressTick:game.tick-12})
  game.movementRetryAt.set(ship.id,{goal:obsoleteGoal,tick:game.tick+48})
  game.movementCoastEscape.set(ship.id,{heading:Math.PI/3,tick:game.tick-1})

  game.aiExpandIsland(0,game.units.filter(unit=>unit.team===0&&unit.type==='worker'&&unit.hp>0))

  assert.equal(ship.aiArmyTransport,undefined,'without active or queued land forces, the unique hull should remain available to ferry workers')
  assert.notDeepEqual(game.movementRoutes.get(ship.id)?.goal,obsoleteGoal,'an obsolete military route must not keep the empty worker ferry marked busy')
  assert.equal(game.movementProgress.has(ship.id),false)
  assert.equal(game.movementRetryAt.has(ship.id),false)
  assert.equal(game.movementCoastEscape.has(ship.id),false)
})

test('群島 AI 沒有可運部隊時會清除空軍用運輸船的舊航線',()=>{
  const game=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  game.era[2]=1
  game.time=700
  const ship=game.spawnUnit(2,'transport',62,555)
  game.units=game.units.filter(unit=>unit.team!==2||unit.type==='worker'||unit.id===ship.id)
  ship.aiArmyTransport=true
  ship.target=null
  const obsoleteGoal={x:864,y:1294}
  game.movementRoutes.set(ship.id,{goal:obsoleteGoal,waypoints:[{x:28,y:612},{x:450,y:900},{...obsoleteGoal}],index:0})
  game.movementProgress.set(ship.id,{goal:obsoleteGoal,bestDistance:1079,lastProgressTick:game.tick-12})
  game.movementRetryAt.set(ship.id,{goal:obsoleteGoal,tick:game.tick+48})
  game.movementCoastEscape.set(ship.id,{heading:Math.PI/3,tick:game.tick-1})
  const target=game.buildings.find(building=>building.team===3&&building.type==='hq')
  assert.ok(target)
  game.aiTransportAssault(2,target,ship.id)

  assert.equal(ship.target,null,'an empty transport with no available army must have no visible destination')
  assert.equal(ship.aiArmyTransport,undefined,'the idle hull should be available to the resource ferry planner again')
  assert.equal(ship.aiTransportDestinationRegion,undefined)
  assert.equal(game.movementRoutes.has(ship.id),false,'a stale sea route must not continue after the assault job is retired')
  assert.equal(game.movementProgress.has(ship.id),false)
  assert.equal(game.movementRetryAt.has(ship.id),false)
  assert.equal(game.movementCoastEscape.has(ship.id),false)
})

test('群島軍運已有乘客但仍在接兵岸時會等候其餘已指派部隊',()=>{
  const game=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  const team=2,hq=game.buildings.find(building=>building.team===team&&building.type==='hq')
  game.era[team]=1;game.time=700
  const enemyHq=game.buildings.find(building=>building.team===3&&building.type==='hq')
  assert.ok(hq&&enemyHq)
  const homeRegion=landRegionAt('isles',hq.x,hq.y),targetRegion=landRegionAt('isles',enemyHq.x,enemyHq.y)
  const shore=coastalPointForIsland('isles',homeRegion,MAPS.isles.islands[targetRegion],'sea',90)
  assert.ok(shore,'the army transport needs a safe pickup shore')
  const ship=game.spawnUnit(team,'transport',shore.x,shore.y)
  ship.aiArmyTransport=true
  const embarked=game.spawnUnit(team,'infantry',hq.x,hq.y)
  embarked.embarkedOn=ship.id
  const pending=Array.from({length:3},(_,index)=>{
    const unit=game.spawnUnit(team,'infantry',hq.x+index*20,hq.y+35)
    unit.boardTargetId=ship.id
    game.movementRoutes.set(unit.id,{goal:{x:ship.x+80,y:ship.y},waypoints:[{x:ship.x+40,y:ship.y}],index:0})
    game.movementProgress.set(unit.id,{goal:{x:ship.x+80,y:ship.y},bestDistance:80,lastProgressTick:game.tick-3})
    game.movementRetryAt.set(unit.id,{goal:{x:ship.x+80,y:ship.y},tick:game.tick+12})
    game.movementCoastEscape.set(unit.id,{heading:Math.PI/3,tick:game.tick-1})
    return unit
  })

  game.aiTransportAssault(team,enemyHq,ship.id)

  assert.equal(ship.target,null,'the ship must hold at its pickup coast until the assigned load is aboard')
  assert.equal(ship.aiTransportDestinationRegion,undefined,'the ship must not start the assault route before pickup is complete')
  assert.ok(pending.every(unit=>unit.boardTargetId===ship.id),'pending units at the pickup island must keep their boarding reservation')

  ship.x=WORLD.width/2;ship.y=WORLD.height/2
  game.aiTransportAssault(team,enemyHq,ship.id)
  assert.ok(pending.every(unit=>unit.boardTargetId===null),'if the ship is already offshore, stranded reservations must be released for a later pickup')
  for(const unit of pending){
    assert.equal(game.movementRoutes.has(unit.id),false,'released units must not retain a route toward the departed transport')
    assert.equal(game.movementProgress.has(unit.id),false,'released units must not retain old boarding progress')
    assert.equal(game.movementRetryAt.has(unit.id),false,'released units must not retain a retry lock from the boarding route')
    assert.equal(game.movementCoastEscape.has(unit.id),false,'released units must not retain an unrelated shoreline escape heading')
  }
})

test('群島軍運空船離開接兵島時也會釋放滯留登船預約',()=>{
  const game=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  const team=2,hq=game.buildings.find(building=>building.team===team&&building.type==='hq')
  game.era[team]=1;game.time=700
  const enemyHq=game.buildings.find(building=>building.team===3&&building.type==='hq')
  assert.ok(hq&&enemyHq)
  const homeRegion=landRegionAt('isles',hq.x,hq.y),targetRegion=landRegionAt('isles',enemyHq.x,enemyHq.y)
  const shore=coastalPointForIsland('isles',homeRegion,MAPS.isles.islands[targetRegion],'sea',90)
  assert.ok(shore)
  const ship=game.spawnUnit(team,'transport',WORLD.width/2,WORLD.height/2)
  ship.aiArmyTransport=true
  const obsoleteTarget={x:MAPS.isles.islands[targetRegion].x,y:MAPS.isles.islands[targetRegion].y}
  ship.target={...obsoleteTarget}
  ship.aiTransportDestinationRegion=targetRegion
  game.movementRoutes.set(ship.id,{goal:{...obsoleteTarget},waypoints:[{x:obsoleteTarget.x-30,y:obsoleteTarget.y}],index:0})
  game.movementProgress.set(ship.id,{goal:{...obsoleteTarget},bestDistance:90,lastProgressTick:game.tick-2})
  game.movementRetryAt.set(ship.id,{goal:{...obsoleteTarget},tick:game.tick+10})
  game.movementCoastEscape.set(ship.id,{heading:Math.PI/2,tick:game.tick-1})
  const pending=Array.from({length:3},(_,index)=>{
    const unit=game.spawnUnit(team,'infantry',hq.x+index*20,hq.y+35)
    unit.boardTargetId=ship.id
    unit.target={x:ship.x,y:ship.y};unit.targetId=ship.id
    game.movementRoutes.set(unit.id,{goal:{x:ship.x,y:ship.y},waypoints:[{x:ship.x-40,y:ship.y}],index:0})
    game.movementProgress.set(unit.id,{goal:{x:ship.x,y:ship.y},bestDistance:120,lastProgressTick:game.tick-4})
    game.movementRetryAt.set(unit.id,{goal:{x:ship.x,y:ship.y},tick:game.tick+16})
    game.movementCoastEscape.set(unit.id,{heading:Math.PI/4,tick:game.tick-1})
    return unit
  })

  game.aiTransportAssault(team,enemyHq,ship.id)

  for(const unit of pending){
    assert.equal(unit.boardTargetId,null,'the empty ship is offshore, so its old boarding reservation must be released')
    assert.equal(unit.target,null)
    assert.equal(unit.targetId,null)
    assert.equal(game.movementRoutes.has(unit.id),false)
    assert.equal(game.movementProgress.has(unit.id),false)
    assert.equal(game.movementRetryAt.has(unit.id),false)
    assert.equal(game.movementCoastEscape.has(unit.id),false)
  }
  assert.notDeepEqual(ship.target,obsoleteTarget,'an empty ship must abandon the obsolete assault destination and return to the released army')
  assert.equal(ship.aiTransportDestinationRegion,undefined)
  assert.equal(game.movementRoutes.has(ship.id),false)
  assert.equal(game.movementProgress.has(ship.id),false)
  assert.equal(game.movementRetryAt.has(ship.id),false)
  assert.equal(game.movementCoastEscape.has(ship.id),false)
})

test('群島陸軍登船路線重試逾時後會改走同島另一處岸點',()=>{
  const game=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  const team=2,hq=game.buildings.find(building=>building.team===team&&building.type==='hq')
  assert.ok(hq)
  const region=landRegionAt('isles',hq.x,hq.y)
  const shipPoint=coastalPointForIsland('isles',region,{x:hq.x+MAPS.isles.islands[region].rx*2,y:hq.y},'sea',navalApproachMargin('transport'))
  assert.ok(shipPoint,'the transport needs a safe approach near its home island')
  const ship=game.spawnUnit(team,'transport',shipPoint.x,shipPoint.y)
  const passenger=game.spawnUnit(team,'infantry',hq.x+35,hq.y+30)
  passenger.boardTargetId=ship.id
  const oldShore=coastalPointForIsland('isles',region,ship,'land',55)
  assert.ok(oldShore,'the passenger needs an initial island boarding shore')
  game.movementRetryAt.set(passenger.id,{goal:{...oldShore},tick:game.tick-1})

  game.update(.05)

  const route=game.movementRoutes.get(passenger.id)
  const replacementShore=passenger.target??route?.goal
  assert.ok(replacementShore,'the passenger should receive a replacement shore after retry expiry')
  assert.notDeepEqual(replacementShore,oldShore,'a failed shoreline approach must not be replayed unchanged')
  assert.equal(landRegionAt('isles',replacementShore.x,replacementShore.y),region,'the fallback shore must stay on the passenger island')
  assert.equal(passenger.boardTargetId,ship.id,'changing shore approach must preserve the boarding reservation')
})

test('群島陸軍登船岸點必須落在運輸船登船半徑內',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles')
  const hq=game.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(hq)
  const region=landRegionAt('isles',hq.x,hq.y),island=MAPS.isles.islands[region]
  const shipPoint=coastalPointForIsland('isles',region,{x:island.x+island.rx*2,y:island.y},'sea',Math.max(navalApproachMargin('transport'),95))
  assert.ok(shipPoint,'the fixture needs a safe ship position outside the island coast')
  const ship=game.spawnUnit(0,'transport',shipPoint.x,shipPoint.y)
  const passenger=game.spawnUnit(0,'infantry',hq.x+35,hq.y+30)
  passenger.boardTargetId=ship.id
  const initialShore=coastalPointForIsland('isles',region,ship,'land',55)
  assert.ok(initialShore&&Math.hypot(initialShore.x-ship.x,initialShore.y-ship.y)<=230,'the fixture needs at least one physically reachable shore inside the boarding radius')
  assert.ok(Math.hypot(passenger.x-ship.x)>230,`the passenger must start outside boarding range so this case exercises shoreline replanning (${JSON.stringify({passenger:{x:passenger.x,y:passenger.y},ship:{x:ship.x,y:ship.y},boardingDistance:Math.hypot(passenger.x-ship.x),initialShoreDistance:Math.hypot(initialShore.x-ship.x)})})`)

  game.update(.05)

  assert.ok(passenger.target,`the passenger should receive a reachable shoreline target, not lose its reservation (${JSON.stringify({passenger:{x:passenger.x,y:passenger.y,target:passenger.target,embarkedOn:passenger.embarkedOn,boardTargetId:passenger.boardTargetId},ship:{x:ship.x,y:ship.y,target:ship.target},retry:game.movementRetryAt.get(passenger.id),pickupRegion:region,shipRegion:game.nearestIslandRegion?.(ship)})}`)
  assert.equal(landRegionAt('isles',passenger.target.x,passenger.target.y),region,'the alternate boarding shore must remain on the pickup island')
  assert.ok(Math.hypot(passenger.target.x-ship.x,passenger.target.y-ship.y)<=230,'the passenger must not stop at a shore outside boarding range')
  assert.equal(passenger.boardTargetId,ship.id,'the reachable shore must preserve the boarding reservation')
})

test('群島乘客不會保留停在鄰島岸外的無航點船隻預約',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles')
  const hq=game.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(hq)
  const pickupRegion=landRegionAt('isles',hq.x,hq.y),remoteRegion=MAPS.isles.islands.findIndex((_,region)=>region!==pickupRegion)
  assert.ok(remoteRegion>=0,'the fixture needs a neighboring island')
  const remote=MAPS.isles.islands[remoteRegion],shipPoint=coastalPointForIsland('isles',remoteRegion,{x:remote.x+remote.rx*2,y:remote.y},'sea',navalApproachMargin('transport'))
  assert.ok(shipPoint,'the ship needs a safe offshore position on the neighboring island')
  const ship=game.spawnUnit(0,'transport',shipPoint.x,shipPoint.y),passenger=game.spawnUnit(0,'infantry',hq.x+35,hq.y+30)
  passenger.boardTargetId=ship.id

  game.update(.05)

  assert.equal(passenger.boardTargetId,null,'the relaxed same-island shore search must not preserve a stale reservation for a ship on another island')
})

test('群島船舶駛向接兵航點時候船陸軍不追逐船體位置改換岸點',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles')
  const hq=game.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(hq)
  const region=landRegionAt('isles',hq.x,hq.y),island=MAPS.isles.islands[region]
  const target=coastalPointForIsland('isles',region,{x:island.x+island.rx*2,y:island.y},'sea',navalApproachMargin('transport'))
  const start=coastalPointForIsland('isles',region,{x:island.x-island.rx*2,y:island.y},'sea',navalApproachMargin('transport'))
  assert.ok(target&&start,'the fixture needs safe approach points on opposite sides of the home island')
  const ship=game.spawnUnit(0,'transport',start.x,start.y)
  ship.target={...target}
  const passenger=game.spawnUnit(0,'infantry',hq.x+35,hq.y+30)
  passenger.boardTargetId=ship.id
  const expectedShore=coastalPointForIsland('isles',region,target,'land',55)
  assert.ok(expectedShore)

  game.update(.05)
  assert.deepEqual(passenger.target,expectedShore,'the passenger should navigate to the stable destination-side shore')
  ship.x=target.x;ship.y=target.y
  game.update(.05)

  assert.deepEqual(passenger.target,expectedShore,'ship motion along the pickup leg must not redirect the passenger to another shore')
  assert.equal(passenger.boardTargetId,ship.id,'shoreline stabilization must preserve the boarding reservation')
})

test('群島運輸船靠到另一座島岸時會解除原島陸軍的登船預約',()=>{
  const game=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  game.aiEnabled=false
  const home=game.buildings.find(building=>building.team===2&&building.type==='hq')
  assert.ok(home)
  const homeRegion=landRegionAt('isles',home.x,home.y),otherRegion=[0,1,2,3].find(region=>region!==homeRegion)
  assert.notEqual(otherRegion,undefined)
  const shore=coastalPointForIsland('isles',otherRegion,MAPS.isles.islands[homeRegion],'sea',90)
  assert.ok(shore&&coastDistance('isles',shore.x,shore.y)<=160,'the ship should be near the wrong island coast')
  const closest=MAPS.isles.islands.map((island,index)=>({index,distance:Math.abs(Math.hypot((shore.x-island.x)/island.rx,(shore.y-island.y)/island.ry)-1)})).sort((a,b)=>a.distance-b.distance)[0]
  assert.equal(closest?.index,otherRegion,'the ship must be closer to the other island than the stranded unit')
  const ship=game.spawnUnit(2,'transport',shore.x,shore.y)
  const stranded=game.spawnUnit(2,'infantry',home.x+30,home.y+35)
  stranded.boardTargetId=ship.id
  stranded.target={x:ship.x,y:ship.y};stranded.targetId=ship.id
  game.movementRoutes.set(stranded.id,{goal:{x:ship.x,y:ship.y},waypoints:[{x:ship.x-40,y:ship.y}],index:0})
  game.movementProgress.set(stranded.id,{goal:{x:ship.x,y:ship.y},bestDistance:130,lastProgressTick:game.tick-2})
  game.movementRetryAt.set(stranded.id,{goal:{x:ship.x,y:ship.y},tick:game.tick+8})
  game.movementCoastEscape.set(stranded.id,{heading:Math.PI/3,tick:game.tick-1})

  game.update(.05)

  assert.equal(stranded.boardTargetId,null,'a land unit must not keep waiting for a ship parked at another island')
  assert.equal(stranded.target,null,'the released unit must not keep targeting the ship from another island')
  assert.equal(stranded.targetId,null)
  assert.equal(game.movementRoutes.has(stranded.id),false)
  assert.equal(game.movementProgress.has(stranded.id),false)
  assert.equal(game.movementRetryAt.has(stranded.id),false)
  assert.equal(game.movementCoastEscape.has(stranded.id),false)
})

test('失船、滿艙或船離岸過遠都會完整解除登船導航',()=>{
  for(const invalidation of ['missing-ship','full-hold','beyond-coast']){
    const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles','standard')
    game.aiEnabled=false
    const hq=game.buildings.find(building=>building.team===0&&building.type==='hq')
    assert.ok(hq)
    const ship=game.spawnUnit(0,'transport',hq.x,hq.y)
    const unit=game.spawnUnit(0,'infantry',hq.x+40,hq.y+35)
    unit.boardTargetId=ship.id;unit.target={x:ship.x,y:ship.y};unit.targetId=ship.id
    game.movementRoutes.set(unit.id,{goal:{x:ship.x,y:ship.y},waypoints:[{x:ship.x+35,y:ship.y}],index:0})
    game.movementProgress.set(unit.id,{goal:{x:ship.x,y:ship.y},bestDistance:100,lastProgressTick:game.tick-2})
    game.movementRetryAt.set(unit.id,{goal:{x:ship.x,y:ship.y},tick:game.tick+8})
    game.movementCoastEscape.set(unit.id,{heading:Math.PI/5,tick:game.tick-1})
    if(invalidation==='missing-ship')game.units=game.units.filter(candidate=>candidate.id!==ship.id)
    if(invalidation==='full-hold')for(let index=0;index<TRANSPORT_CAPACITY;index++)game.spawnUnit(0,'infantry',hq.x+index*18,hq.y+70).embarkedOn=ship.id
    if(invalidation==='beyond-coast'){ship.x=WORLD.width/2;ship.y=WORLD.height/2}

    game.update(.05)

    assert.equal(unit.boardTargetId,null,`${invalidation}: reservation must be released`)
    assert.equal(unit.target,null,`${invalidation}: stale ship target must be cleared`)
    assert.equal(unit.targetId,null,`${invalidation}: stale target id must be cleared`)
    assert.equal(game.movementRoutes.has(unit.id),false,`${invalidation}: old route must be cleared`)
    assert.equal(game.movementProgress.has(unit.id),false,`${invalidation}: old progress must be cleared`)
    assert.equal(game.movementRetryAt.has(unit.id),false,`${invalidation}: old retry lock must be cleared`)
    assert.equal(game.movementCoastEscape.has(unit.id),false,`${invalidation}: old coast escape must be cleared`)
  }
})

test('群島資源運輸船會航向缺少資源的工人島，不會在中央海域原地繞航',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,undefined,undefined,'isles','standard')
  const team=1,region=3,island=MAPS.isles.islands[region]
  g.aiTeams=[team]
  g.era[team]=3
  g.time=1000
  const workers=g.units.filter(unit=>unit.team===team&&unit.type==='worker')
  for(const worker of workers){worker.x=island.x;worker.y=island.y;worker.harvestId=null}
  g.nodes=g.nodes.filter(node=>landRegionAt('isles',node.x,node.y)!==region)
  const wreck=g.spawnUnit(team,'transport',WORLD.width/2-20,WORLD.height/2)
  wreck.hp=0
  const ship=g.spawnUnit(team,'transport',WORLD.width/2,WORLD.height/2)
  const armyShip=g.spawnUnit(team,'transport',WORLD.width/2+80,WORLD.height/2)
  armyShip.aiArmyTransport=true
  assert.equal(isLandAt('isles',ship.x,ship.y),false,'測試船應在中央海域')

  g.aiExpandIsland(team,workers)

  assert.equal(wreck.target,null,'沉沒的舊資源船不能攔住現役資源船調度')
  assert.ok(ship.target,'缺資源的工人島應觸發接駁航線')
  assert.ok(Math.hypot(ship.target.x-ship.x,ship.target.y-ship.y)>100,'航點必須離開中央海域，而非貼著船的現址')
  assert.equal(isLandAt('isles',ship.target.x,ship.target.y),false,'接駁航點必須位於海上')
  const closestRegion=MAPS.isles.islands.map((candidate,index)=>({index,distance:Math.hypot(ship.target.x-candidate.x,ship.target.y-candidate.y)})).sort((a,b)=>a.distance-b.distance)[0]?.index
  assert.equal(closestRegion,region,'資源船要前往提出接駁需求的島')
})

test('群島南北相鄰資源島間有安全海廊時不繞到地圖中央',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,undefined,undefined,'isles','standard')
  const team=0,source=MAPS.isles.islands[0],destinationRegion=2
  g.aiTeams=[team]
  g.era[team]=3
  g.time=1000
  const workers=g.units.filter(unit=>unit.team===team&&unit.type==='worker')
  for(const worker of workers){worker.x=source.x;worker.y=source.y;worker.harvestId=null;worker.aiResourceTarget='food'}
  g.nodes=g.nodes.filter(node=>landRegionAt('isles',node.x,node.y)===destinationRegion)
  const shipPoint=coastalPoint('isles',source,'sea',120)
  const ship=g.spawnUnit(team,'transport',shipPoint.x,shipPoint.y)
  const armyShip=g.spawnUnit(team,'transport',shipPoint.x+50,shipPoint.y)
  armyShip.aiArmyTransport=true
  for(let index=0;index<8;index++){
    const passenger=g.spawnUnit(team,'worker',source.x,source.y)
    passenger.embarkedOn=ship.id
    passenger.boardTargetId=null
    passenger.aiResourceTarget='food'
  }

  g.aiExpandIsland(team,g.units.filter(unit=>unit.team===team&&unit.type==='worker'))

  assert.ok(ship.target,'缺資源的南方島嶼應取得資源接駁航點')
  assert.ok(Math.hypot(ship.target.x-WORLD.width/2,ship.target.y-WORLD.height/2)>500,`安全直航不應先繞中央：${JSON.stringify(ship.target)}`)
  assert.equal(isLandAt('isles',ship.target.x,ship.target.y),false,'資源接駁航點必須在海上')
  const closestIsland=MAPS.isles.islands.map((island,index)=>({index,distance:Math.hypot(ship.target.x-island.x,ship.target.y-island.y)})).sort((a,b)=>a.distance-b.distance)[0]
  assert.equal(closestIsland?.index,destinationRegion,'資源接駁航點應位於缺資源島外海')
})

test('群島 AI 找不到安全拓展島時會讓資源運輸船返航卸下工人',()=>{
  for(const team of [0,1,2,3]){
    const game=new RTSGame('jianguo','guoyu',false,4,[],[0,1,2,3],'isles','standard')
    const hq=game.buildings.find(building=>building.team===team&&building.type==='hq')
    const ship=game.spawnUnit(team,'transport',WORLD.width/2,WORLD.height/2)
    const cargo=game.units.filter(unit=>unit.team===team&&unit.type==='worker').slice(0,3)
    for(const worker of cargo){worker.embarkedOn=ship.id;worker.harvestId=null;worker.boardTargetId=null}
    game.aiTeams=[team]

    game.aiExpandIsland(team,game.units.filter(unit=>unit.team===team&&unit.type==='worker'))

    assert.ok(ship.target,`team ${team}: 載有工人的資源船應取得返航航點`)
    assert.ok(!isLandAt('isles',ship.target.x,ship.target.y),`team ${team}: 返航航點應設在安全海域`)
    for(let tick=0;tick<1600&&cargo.some(worker=>worker.embarkedOn===ship.id);tick++){
      game.update(.05)
      game.aiExpandIsland(team,game.units.filter(unit=>unit.team===team&&unit.type==='worker'))
      game.drainEvents()
    }
    assert.ok(cargo.every(worker=>worker.embarkedOn===null&&worker.boardTargetId===null),`team ${team}: 船由海圖中部返抵己方島岸後應卸下乘員`)
  }
})

test('群島 AI 機場會徵調採集工人並鎖定主城島施工',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],[0,1],'isles','standard')
  const team=0,hq=game.buildings.find(building=>building.team===team&&building.type==='hq')
  assert.ok(hq,'the AI needs a home HQ')
  game.era[team]=3
  game.wallets[team]={food:5000,wood:5000,stone:5000,metal:5000,fuel:5000}
  const homeRegion=landRegionAt('isles',hq.x,hq.y)
  const workers=game.units.filter(unit=>unit.team===team&&unit.type==='worker')
  const homeNodes=game.nodes.filter(node=>landRegionAt('isles',node.x,node.y)===homeRegion)
  assert.ok(homeNodes.length,'the home island needs resource nodes for the busy-worker setup')
  for(const [index,worker] of workers.entries()){
    const node=homeNodes[index%homeNodes.length]
    worker.x=hq.x;worker.y=hq.y;worker.harvestId=node.id;worker.target={x:node.x,y:node.y}
  }
  const offshoreOrigin=coastalPointForIsland('isles',homeRegion,{x:hq.x+420,y:hq.y-320},'sea',20)
  assert.ok(offshoreOrigin,'the test needs an offset origin outside the home island')

  assert.equal(game.aiBuildBuilding(team,'airfield',offshoreOrigin),true,'the AI should find a buildable site from its normal offset origin')
  const airfield=game.buildings.find(building=>building.team===team&&building.type==='airfield')
  assert.ok(airfield,'the airfield construction should be created')
  assert.equal(landRegionAt('isles',airfield.x,airfield.y),homeRegion,'the airfield must be on the island with its builders')
  assert.ok(workers.some(worker=>worker.buildingId===airfield.id),'at least one gatherer should be reassigned to construct priority air infrastructure')
})

test('群島 AI 會先建立登陸灘頭，等待主城總攻時機',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'isles','standard')
  const enemyHq=g.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(enemyHq)
  const enemyIsland=landRegionAt('isles',enemyHq.x,enemyHq.y)
  const assaultThreshold=840
  let landed=false,prematureGroundAssault=null,prematureNavalHeadquartersStrike=null
  for(let i=0;i<assaultThreshold*10&&g.winner===null;i++){
    g.update(.1)
    if(g.units.some(unit=>unit.team===1&&unit.embarkedOn===null&&unit.type!=='worker'&&unit.type!=='transport'&&landRegionAt('isles',unit.x,unit.y)===enemyIsland))landed=true
    if(g.time<assaultThreshold&&prematureGroundAssault===null){const unit=g.units.filter(unit=>unit.team===1&&UNIT[unit.type].domain==='land'&&unit.type!=='worker'&&unit.targetId===enemyHq.id).sort((a,b)=>a.id-b.id)[0];if(unit)prematureGroundAssault={time:Number(g.time.toFixed(1)),id:unit.id,type:unit.type,behavior:unit.behavior??null,region:landRegionAt('isles',unit.x,unit.y),embarkedOn:unit.embarkedOn,boardTargetId:unit.boardTargetId}}
    if(g.time<assaultThreshold&&prematureNavalHeadquartersStrike===null){const unit=g.units.filter(unit=>unit.team===1&&UNIT[unit.type].domain==='sea'&&unit.targetId===enemyHq.id).sort((a,b)=>a.id-b.id)[0];if(unit)prematureNavalHeadquartersStrike={time:Number(g.time.toFixed(1)),id:unit.id,type:unit.type,behavior:unit.behavior??null,region:landRegionAt('isles',unit.x,unit.y)}}
  }
  if(!landed){
    const homeHq=g.buildings.find(building=>building.team===1&&building.type==='hq')
    assert.ok(homeHq,'the landing diagnostic needs the AI home island')
    const homeRegion=landRegionAt('isles',homeHq.x,homeHq.y)
    const sourceRegion=MAPS.isles.islands.map((_,region)=>({region,count:g.units.filter(unit=>unit.team===1&&unit.embarkedOn===null&&unit.boardTargetId===null&&unit.shelteredIn===undefined&&unit.type!=='worker'&&unit.type!=='transport'&&!unit.buildingId&&UNIT[unit.type].domain==='land'&&landRegionAt('isles',unit.x,unit.y)===region).length})).filter(group=>group.count>0&&group.region!==enemyIsland).sort((a,b)=>b.count-a.count||(a.region===homeRegion?-1:b.region===homeRegion?1:a.region-b.region))[0]?.region??homeRegion
    const assaultCargo=g.units.find(unit=>unit.team===1&&unit.type==='transport'&&unit.aiArmyTransport&&g.units.some(passenger=>passenger.embarkedOn===unit.id))
    const assaultCargoTypes=assaultCargo?g.units.filter(unit=>unit.embarkedOn===assaultCargo.id).map(unit=>unit.type):[]
    const assaultBoarders=assaultCargo?g.units.filter(unit=>unit.team===1&&unit.boardTargetId===assaultCargo.id&&unit.embarkedOn===null):[]
    const fullManifest=[...assaultCargoTypes,...assaultBoarders.map(unit=>unit.type)].slice(0,TRANSPORT_CAPACITY)
    const legalLanding=g.safeTransportLanding(enemyIsland,MAPS.isles.islands[sourceRegion],80,1,assaultCargoTypes)
    const fullManifestLanding=fullManifest.length?g.safeTransportLanding(enemyIsland,MAPS.isles.islands[sourceRegion],80,1,fullManifest):null
    const legalSeaApproach=legalLanding?coastalPointForIsland('isles',enemyIsland,legalLanding,'sea',navalApproachMargin('transport')):null
    const landingProbe={homeRegion,sourceRegion,enemyIsland,cargoTypes:assaultCargoTypes,fullManifest,fullManifestLanding,cargoOnlyLanding:legalLanding,seaApproach:legalSeaApproach,shipDistance:legalLanding&&assaultCargo?Math.hypot(assaultCargo.x-legalLanding.x,assaultCargo.y-legalLanding.y):null}
    const landingState={time:g.time,era:g.era[1],landGate:g.aiShouldLandOnIsles(1),assaultGate:g.aiShouldAssault(1),needsFoothold:g.aiNeedsIslandFoothold(1),selectedStrategicTarget:g.buildings.filter(building=>building.type==='hq'&&building.hp>0&&!g.isAlly(building.team,1)).sort((a,b)=>Math.hypot(a.x-homeHq.x,a.y-homeHq.y)-Math.hypot(b.x-homeHq.x,b.y-homeHq.y)||a.id-b.id).map(building=>({id:building.id,team:building.team,region:landRegionAt('isles',building.x,building.y)})),wallet:g.wallets[1],population:{current:g.population(1),cap:g.populationCap(1)},landingProbe,pendingBoarders:assaultBoarders.map(unit=>({id:unit.id,type:unit.type,region:landRegionAt('isles',unit.x,unit.y),x:Math.round(unit.x),y:Math.round(unit.y),target:unit.target?{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}:null,retry:g.movementRetryAt.get(unit.id)??null})),transports:g.units.filter(unit=>unit.team===1&&unit.type==='transport').map(ship=>({id:ship.id,hp:ship.hp,army:ship.aiArmyTransport===true,x:Math.round(ship.x),y:Math.round(ship.y),region:landRegionAt('isles',ship.x,ship.y),coastDistance:Math.round(coastDistance('isles',ship.x,ship.y)),target:ship.target?{x:Math.round(ship.target.x),y:Math.round(ship.target.y),region:landRegionAt('isles',ship.target.x,ship.target.y)}:null,destinationRegion:ship.aiTransportDestinationRegion??null,cargo:g.units.filter(unit=>unit.embarkedOn===ship.id).map(unit=>unit.type),boarders:g.units.filter(unit=>unit.boardTargetId===ship.id&&unit.embarkedOn===null).length,retry:g.movementRetryAt.get(ship.id)??null,route:g.movementRoutes.get(ship.id)??null})),landForces:g.units.filter(unit=>unit.team===1&&unit.type!=='worker'&&unit.type!=='transport'&&UNIT[unit.type].domain==='land'&&unit.hp>0).map(unit=>({id:unit.id,type:unit.type,region:landRegionAt('isles',unit.x,unit.y),embarkedOn:unit.embarkedOn,boardTargetId:unit.boardTargetId,targetId:unit.targetId}))}
    assert.fail(`標準 AI 應在總攻前把部隊送上敵方島嶼：${JSON.stringify(landingState)}`)
  }
  assert.equal(prematureGroundAssault,null,`陸軍灘頭部隊應等待 ${assaultThreshold} 秒主城總攻門檻：${JSON.stringify(prematureGroundAssault)}`)
  assert.equal(prematureNavalHeadquartersStrike,null,`海軍可提前打擊設施，但應等待 ${assaultThreshold} 秒總攻門檻才攻擊主城：${JSON.stringify(prematureNavalHeadquartersStrike)}`)
  assert.equal(g.winner,null,'建立灘頭不應讓對局在總攻前結束')
})

test('AI 最近敵方主城摧毀後會改攻下一座存活主城',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[0],[0,1,2,3],'strait','standard')
  g.time=1000
  g.era[0]=3
  const home=g.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(home,'four-seat setup should contain the AI home HQ')
  const enemyHqs=g.buildings.filter(building=>building.team!==0&&building.type==='hq').sort((a,b)=>Math.hypot(a.x-home.x,a.y-home.y)-Math.hypot(b.x-home.x,b.y-home.y)||a.id-b.id)
  assert.ok(enemyHqs.length>=2,'four-seat setup should have at least two enemy HQs')
  enemyHqs[0].hp=0
  g.buildings=g.buildings.filter(building=>building.type==='hq'||building.team===0)
  const soldier=g.spawnUnit(0,'infantry',home.x+35,home.y+35)

  g.aiTurn(0)

  assert.equal(soldier.targetId,enemyHqs[1].id,'the assault objective must advance after its nearest HQ is destroyed')
})

test('群島 AI 會清除被運輸到另一島的陸軍目標',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'isles','standard')
  const home=game.buildings.find(building=>building.team===1&&building.type==='hq'),enemyHome=game.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(home&&enemyHome)
  const attacker=game.spawnUnit(1,'infantry',home.x+40,home.y+35),ferriedEnemy=game.spawnUnit(0,'infantry',home.x+55,home.y+35)
  assert.equal(landRegionAt('isles',attacker.x,attacker.y),landRegionAt('isles',ferriedEnemy.x,ferriedEnemy.y),'the target starts reachable on the same island')
  game.time=1000;game.era[1]=1;game.aiClock=2.99;attacker.targetId=ferriedEnemy.id
  game.aiTurn=()=>{ferriedEnemy.x=enemyHome.x+40;ferriedEnemy.y=enemyHome.y+35}

  game.update(.1)

  assert.notEqual(attacker.targetId,ferriedEnemy.id,'after the target is ferried away, land forces must release the now unreachable lock in the same tick')
})

test('四方 AI 混戰能在三張地圖完成主城殲滅勝利',()=>{
  for(const map of ['strait','lowland','isles']){
    const g=new RTSGame('jianguo','guoyu',true,4,[0,1,2,3],undefined,map,'standard')
    let crossIslandLandOrder=null
    for(let i=0;i<12000&&g.winner===null;i++){
      g.update(.1)
      if(map==='isles'&&crossIslandLandOrder===null)for(const unit of g.units){
        if(unit.hp<=0||unit.embarkedOn!==null||unit.type==='worker'||UNIT[unit.type].domain!=='land'||unit.targetId===null)continue
        const target=g.buildings.find(building=>building.id===unit.targetId)??g.units.find(candidate=>candidate.id===unit.targetId)
        if(target&&landRegionAt(map,unit.x,unit.y)>=0&&landRegionAt(map,target.x,target.y)>=0&&landRegionAt(map,unit.x,unit.y)!==landRegionAt(map,target.x,target.y)){
          const route=g.movementRoutes.get(unit.id),retry=g.movementRetryAt.get(unit.id)
          crossIslandLandOrder={tick:g.tick,unit:{id:unit.id,type:unit.type,team:unit.team,region:landRegionAt(map,unit.x,unit.y),targetId:unit.targetId},target:{id:target.id,type:target.type,team:target.team,region:landRegionAt(map,target.x,target.y),embarkedOn:'embarkedOn' in target?target.embarkedOn:null},route:route?{goal:route.goal,index:route.index,next:route.waypoints[route.index]??null}:null,retry:retry??null}
          break
        }
      }
    }
    assert.ok(g.time>=720,`${map}: AI 不應早於標準難度總攻門檻`)
    const homeRegion=(team)=>{const hq=g.buildings.find(building=>building.type==='hq'&&building.team===team);return hq?landRegionAt(map,hq.x,hq.y):-1}
    const landOrders=(team)=>{
      const counts=new Map()
      for(const unit of g.units.filter(unit=>unit.team===team&&unit.type!=='worker'&&UNIT[unit.type].domain==='land'&&unit.hp>0)){
        const target=unit.targetId===null?undefined:g.units.find(value=>value.id===unit.targetId)??g.buildings.find(value=>value.id===unit.targetId)
        const label=target?`${target.type}/team-${target.team}`:unit.target?'point':'none'
        counts.set(label,(counts.get(label)??0)+1)
      }
      return [...counts].map(([target,count])=>({target,count}))
    }
    const fourWayState={
      time:g.time,winner:g.winner,draw:g.draw,
      eras:g.era,
      assaultReadiness:[0,1,2,3].map(team=>({team,canAssault:g.aiShouldAssault(team),canLand:g.aiShouldLandOnIsles(team),needsArmyTransport:g.aiNeedsArmyTransport(team)})),
      hqs:g.buildings.filter(building=>building.type==='hq').map(building=>({team:building.team,hp:building.hp,region:landRegionAt(map,building.x,building.y)})),
      forces:[0,1,2,3].map(team=>({
        team,
        wallet:g.wallets[team],
        population:{current:g.population(team),cap:g.populationCap(team)},
        buildings:Object.fromEntries([...new Set(g.buildings.filter(building=>building.team===team).map(building=>building.type))].map(type=>[type,g.buildings.filter(building=>building.team===team&&building.type===type&&building.hp>0).length])),
        docks:g.buildings.filter(building=>building.team===team&&building.type==='dock').map(building=>({id:building.id,hp:building.hp,progress:building.progress,queue:building.queue.map(item=>({type:item.type,remaining:item.remaining}))})),
        workers:g.units.filter(unit=>unit.team===team&&unit.type==='worker'&&unit.hp>0).map(unit=>({region:landRegionAt(map,unit.x,unit.y),harvestId:unit.harvestId,buildingId:unit.buildingId,embarkedOn:unit.embarkedOn})),
        landByRegion:MAPS[map].islands.map((_,region)=>{const units=g.units.filter(unit=>unit.team===team&&UNIT[unit.type].domain==='land'&&unit.type!=='worker'&&unit.hp>0&&landRegionAt(map,unit.x,unit.y)===region);return{region,count:units.length,types:Object.fromEntries([...new Set(units.map(unit=>unit.type))].map(type=>[type,units.filter(unit=>unit.type===type).length])),targets:Object.fromEntries([...new Set(units.map(unit=>unit.targetId===null?'none':`id-${unit.targetId}`))].map(target=>[target,units.filter(unit=>(unit.targetId===null?'none':`id-${unit.targetId}`)===target).length]))}}).filter(group=>group.count),
        landOrders:landOrders(team),
        hqTargets:g.buildings.filter(building=>building.type==='hq'&&!g.isAlly(team,building.team)).map(building=>({team:building.team,count:g.units.filter(unit=>unit.team===team&&unit.type!=='worker'&&UNIT[unit.type].domain==='land'&&unit.hp>0&&unit.targetId===building.id).length})),
        naval:g.units.filter(unit=>unit.team===team&&UNIT[unit.type].domain==='sea'&&unit.hp>0).map(unit=>({type:unit.type,id:unit.id,region:landRegionAt(map,unit.x,unit.y),army:unit.aiArmyTransport===true})),
        queues:g.buildings.filter(building=>building.team===team&&building.queue.length).map(building=>({type:building.type,queue:building.queue.map(item=>({type:item.type,remaining:Math.round(item.remaining)}))})),
        transports:g.units.filter(unit=>unit.team===team&&unit.type==='transport').map(ship=>{const route=g.movementRoutes.get(ship.id),progress=g.movementProgress.get(ship.id),retry=g.movementRetryAt.get(ship.id),boarders=g.units.filter(unit=>unit.team===team&&unit.boardTargetId===ship.id&&unit.embarkedOn===null).map(unit=>{const passengerRoute=g.movementRoutes.get(unit.id),passengerRetry=g.movementRetryAt.get(unit.id),region=landRegionAt(map,unit.x,unit.y),shore=region>=0?coastalPointForIsland(map,region,ship.target??ship,'land',55):null;return{id:unit.id,type:unit.type,region,x:Math.round(unit.x),y:Math.round(unit.y),target:unit.target?{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}:null,distanceToShip:Math.round(Math.hypot(unit.x-ship.x,unit.y-ship.y)),boardingShore:shore?{x:Math.round(shore.x),y:Math.round(shore.y),distanceToShip:Math.round(Math.hypot(shore.x-ship.x,shore.y-ship.y))}:null,route:passengerRoute?{goal:{x:Math.round(passengerRoute.goal.x),y:Math.round(passengerRoute.goal.y)},index:passengerRoute.index,waypoints:passengerRoute.waypoints.length,next:passengerRoute.waypoints[passengerRoute.index]?{x:Math.round(passengerRoute.waypoints[passengerRoute.index].x),y:Math.round(passengerRoute.waypoints[passengerRoute.index].y)}:null}:null,retry:passengerRetry?{goal:{x:Math.round(passengerRetry.goal.x),y:Math.round(passengerRetry.goal.y)},tick:passengerRetry.tick}:null}});return{id:ship.id,hp:ship.hp,alive:ship.hp>0,x:Math.round(ship.x),y:Math.round(ship.y),region:landRegionAt(map,ship.x,ship.y),army:ship.aiArmyTransport===true,destinationRegion:ship.aiTransportDestinationRegion??null,cargo:g.units.filter(unit=>unit.embarkedOn===ship.id).map(unit=>({id:unit.id,type:unit.type})),boarders,target:ship.target?{x:Math.round(ship.target.x),y:Math.round(ship.target.y)}:null,route:route?{goal:{x:Math.round(route.goal.x),y:Math.round(route.goal.y)},index:route.index,waypoints:route.waypoints.length,next:route.waypoints[route.index]?{x:Math.round(route.waypoints[route.index].x),y:Math.round(route.waypoints[route.index].y)}:null,openWaterDetour:route.openWaterDetour===true}:null,progress:progress?{bestDistance:Math.round(progress.bestDistance),lastProgressTick:progress.lastProgressTick}:null,retry:retry?{goal:{x:Math.round(retry.goal.x),y:Math.round(retry.goal.y)},tick:retry.tick}:null}}),
        landed:g.units.filter(unit=>unit.team===team&&unit.type!=='worker'&&unit.type!=='transport'&&unit.hp>0&&landRegionAt(map,unit.x,unit.y)!==homeRegion(team)).length
      }))
    }
    assert.notEqual(g.winner,null,`${map}: 四方混戰應能產生勝者 (${JSON.stringify(fourWayState)})`)
    if(map==='isles')assert.equal(crossIslandLandOrder,null,`群島陸軍不能保留跨島單位鎖定；需要島區、目標乘船狀態、航路與 retry 診斷 (${JSON.stringify(crossIslandLandOrder)})`)
    assert.equal(g.buildings.filter(building=>building.type==='hq').length,1,`${map}: 勝利後應只剩一座主城`)
  }
})

test('群島 AI 會先付費興建外島前哨，不被軍用運輸與時代建築預算卡住',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,undefined,undefined,'isles','standard')
  g.aiTeams=[1]
  g.era[1]=3
  g.time=700
  const island=MAPS.isles.islands[3]
  const worker=g.units.find(unit=>unit.team===1&&unit.type==='worker')
  assert.ok(worker)
  worker.x=island.x
  worker.y=island.y
  g.wallets[1]={food:1000,wood:200,stone:500,metal:500,fuel:500}
  const before={...g.wallets[1]}
  const accepted=g.aiBuildBuilding(1,'outpost',{x:island.x,y:island.y})
  const outpost=g.buildings.find(building=>building.team===1&&building.type==='outpost')
  assert.equal(accepted,true,'已登陸工人應能先建立資源島前哨')
  assert.ok(outpost)
  assert.equal(outpost.progress,0,'前哨仍須由工人實際施工')
  assert.equal(worker.buildingId,outpost.id,'必須指派工人到前哨施工')
  assert.equal(g.wallets[1].wood,before.wood-BUILDING.outpost.cost.wood,'前哨必須支付木材')
  assert.equal(g.wallets[1].stone,before.stone-BUILDING.outpost.cost.stone,'前哨必須支付石材')
})

test('群島 AI 的前哨選址會以已登陸工人所在海島作為施工錨點',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,undefined,undefined,'isles','standard')
  const hq=g.buildings.find(building=>building.team===1&&building.type==='hq')
  const home=landRegionAt('isles',hq.x,hq.y)
  const region=MAPS.isles.islands.findIndex((_,index)=>index!==home&&!g.buildings.some(building=>building.type==='hq'&&landRegionAt('isles',building.x,building.y)===index))
  assert.ok(region>=0)
  const island=MAPS.isles.islands[region]
  const worker=g.units.find(unit=>unit.team===1&&unit.type==='worker')
  assert.ok(worker)
  worker.x=island.x+island.rx*.32
  worker.y=island.y
  worker.target=null
  worker.harvestId=null
  assert.equal(landRegionAt('isles',worker.x,worker.y),region)
  assert.equal(isLandAt('isles',worker.x,worker.y),true)
  const origin={x:island.x-island.rx*.32,y:island.y}
  assert.equal(landRegionAt('isles',origin.x,origin.y),region)
  g.wallets[1]={food:2000,wood:2000,stone:2000,metal:2000,fuel:2000}
  assert.equal(g.aiBuildBuilding(1,'outpost',origin),true)
  const outpost=g.buildings.find(building=>building.team===1&&building.type==='outpost'&&landRegionAt('isles',building.x,building.y)===region)
  assert.ok(outpost,'AI should keep the foothold on the island containing its landed workers')
  assert.ok(Math.hypot(outpost.x-worker.x,outpost.y-worker.y)<=180,'the site must remain within the landed worker territory radius')
  assert.equal(worker.buildingId,outpost.id,'a worker on the target island must receive the construction assignment')
})

test('群島 AI 載著工人時會優先送往沒有匹配資源節點的未完工前哨',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,undefined,undefined,'isles','standard')
  game.aiShouldAssault=()=>true
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  const homeRegion=landRegionAt('isles',hq.x,hq.y),targetRegion=MAPS.isles.islands.findIndex((_,region)=>region!==homeRegion&&!game.buildings.some(building=>building.type==='hq'&&landRegionAt('isles',building.x,building.y)===region))
  assert.ok(targetRegion>=0)
  const island=MAPS.isles.islands[targetRegion]
  const outpost=game.spawnBuilding(1,'outpost',island.x,island.y,false)
  const ship=game.spawnUnit(1,'transport',hq.x,hq.y)
  const worker=game.spawnUnit(1,'worker',hq.x+20,hq.y+20)
  worker.embarkedOn=ship.id
  worker.aiResourceTarget='food'
  game.nodes=game.nodes.filter(node=>landRegionAt('isles',node.x,node.y)!==targetRegion)
  const otherRegion=MAPS.isles.islands.findIndex((_,region)=>region!==homeRegion&&region!==targetRegion)
  ship.aiTransportDestinationRegion=otherRegion
  ship.target={x:MAPS.isles.islands[otherRegion].x,y:MAPS.isles.islands[otherRegion].y}
  const oldTarget={...ship.target}
  game.movementRoutes.set(ship.id,{goal:oldTarget,waypoints:[{x:oldTarget.x-40,y:oldTarget.y}],index:0})
  game.movementProgress.set(ship.id,{goal:oldTarget,bestDistance:120,lastProgressTick:game.tick-4})
  game.movementRetryAt.set(ship.id,{goal:oldTarget,tick:game.tick+16})
  game.movementCoastEscape.set(ship.id,{heading:Math.PI/4,tick:game.tick-1})

  game.aiExpandIsland(1,[])

  assert.equal(outpost.progress,0,'the existing foothold remains under construction')
  assert.equal(ship.aiTransportDestinationRegion,targetRegion,'construction delivery must not depend on a resource match')
  assert.notDeepEqual(ship.target,{x:MAPS.isles.islands[otherRegion].x,y:MAPS.isles.islands[otherRegion].y},'the transport must abandon the lower-priority resource destination')
  assert.equal(game.movementRoutes.has(ship.id),false,'the previous resource route must not survive the foothold retarget')
  assert.equal(game.movementProgress.has(ship.id),false,'the previous route progress must not survive the foothold retarget')
  assert.equal(game.movementRetryAt.has(ship.id),false,'the previous resource retry lock must not block the foothold route')
  assert.equal(game.movementCoastEscape.has(ship.id),false,'the previous coast escape heading must not override the foothold route')

  const staleIsland=MAPS.isles.islands[otherRegion]
  const staleTarget={x:staleIsland.x,y:staleIsland.y}
  ship.aiTransportDestinationRegion=targetRegion
  ship.target=staleTarget
  game.movementRoutes.set(ship.id,{goal:staleTarget,waypoints:[{x:staleTarget.x-40,y:staleTarget.y}],index:0})
  game.movementProgress.set(ship.id,{goal:staleTarget,bestDistance:80,lastProgressTick:game.tick-2})
  game.movementRetryAt.set(ship.id,{goal:staleTarget,tick:game.tick+8})
  game.movementCoastEscape.set(ship.id,{heading:Math.PI/3,tick:game.tick-1})

  game.aiExpandIsland(1,[])

  assert.notDeepEqual(ship.target,staleTarget,'a correct destination island must not preserve a waypoint on another island')
  assert.equal(game.movementRoutes.has(ship.id),false,'the stale island target route must be discarded')
  assert.equal(game.movementProgress.has(ship.id),false,'the stale island target progress must be discarded')
  assert.equal(game.movementRetryAt.has(ship.id),false,'the stale island target retry must be discarded')
  assert.equal(game.movementCoastEscape.has(ship.id),false,'the stale island coast heading must be discarded')
})

test('群島 AI 的第二艘軍用運輸船優先於新能源空軍預算',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,undefined,undefined,'isles','standard')
  g.aiTeams=[1]
  g.era[1]=3
  g.time=1000
  const hq=g.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  const remote=MAPS.isles.islands.find((island,region)=>region!==landRegionAt('isles',hq.x,hq.y)&&!g.buildings.some(building=>building.type==='hq'&&landRegionAt('isles',building.x,building.y)===region))
  assert.ok(remote)
  g.spawnBuilding(1,'outpost',remote.x,remote.y,true)
  for(const type of ['dock','stable','forge','airfield','farm','farm'])g.spawnBuilding(1,type,hq.x+30+g.buildings.length*2,hq.y,true)
  g.spawnUnit(1,'transport',WORLD.width/2, WORLD.height/2)
  g.wallets[1]={food:1000,wood:220,stone:500,metal:2000,fuel:1500}
  let requested=false
  g.train=function(type,team=0){if(type==='transport'&&team===1)requested=true;return false}
  g.aiTurn(1)
  assert.equal(requested,true,'購買第二艘運輸船時不應被後期空軍的未來預算阻擋')
})

test('群島 AI 為軍用運輸船預留人口名額',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'isles','standard')
  g.era[1]=3
  g.time=1000
  g.aiTeams=[1]
  for(const ship of g.units.filter(unit=>unit.team===1&&unit.type==='transport'))ship.hp=0
  const hq=g.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  const dock=g.spawnBuilding(1,'dock',hq.x+230,hq.y,true)
  while(g.units.filter(unit=>unit.team===1&&unit.type==='worker').length<6)g.spawnUnit(1,'worker',hq.x,hq.y)
  while(g.population(1)<g.populationCap(1)-UNIT.transport.pop)g.spawnUnit(1,'infantry',hq.x+70,hq.y+70)
  g.wallets[1]={food:3000,wood:3000,stone:3000,metal:3000,fuel:3000}

  g.aiTurn(1)

  assert.ok(dock.queue.some(item=>item.type==='transport'),'非運輸兵種不能吃掉重建群島登陸船所需的人口名額')
})

test('群島 AI 失去運輸船且木材不足時會先補回採集工人',()=>{
  const g=new RTSGame('jianguo','guoyu',true,4,[2],[0,1,2,3],'isles','standard')
  g.era[2]=3
  g.time=1000
  g.aiTeams=[2]
  for(const ship of g.units.filter(unit=>unit.team===2&&unit.type==='transport'))ship.hp=0
  const hq=g.buildings.find(building=>building.team===2&&building.type==='hq')
  assert.ok(hq)
  const workers=g.units.filter(unit=>unit.team===2&&unit.type==='worker')
  for(const worker of workers.slice(5)){const index=g.units.indexOf(worker);if(index>=0)g.units.splice(index,1)}
  g.wallets[2]={food:500,wood:55,stone:1269,metal:253,fuel:1040}

  g.aiTurn(2)

  assert.ok(g.aiNeedsArmyTransport(2),'沉沒船隊仍應留下重建登陸運輸的需求')
  assert.ok(hq.queue.some(item=>item.type==='worker'),'替代運輸船的木材預留不能阻止 AI 訓練採集工人恢復木材收入')
  assert.ok(g.wallets[2].wood>55,'重建運輸船時應略過一般金屬儲備門檻，先把金屬換成船用木材')
})

test('群島 AI 出生島資源耗盡時會以運輸船登陸並建立外島前哨',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,undefined,undefined,'isles')
  const hq=g.buildings.find(b=>b.team===1&&b.type==='hq'),home=landRegionAt('isles',hq.x,hq.y)
  for(const node of g.nodes)if(landRegionAt('isles',node.x,node.y)===home)node.amount=0
  g.wallets[1]={food:2000,wood:2000,stone:2000,metal:2000,fuel:2000}
  let firstOutpostConstruction=null
  const outpostAttempts=[]
  const rememberOutpostAttempt=value=>{outpostAttempts.push(value);if(outpostAttempts.length>12)outpostAttempts.shift()}
  const aiBuildBuilding=g.aiBuildBuilding.bind(g)
  g.aiBuildBuilding=function(team,type,origin){
    const accepted=aiBuildBuilding(team,type,origin)
    if(team===1&&type==='outpost')rememberOutpostAttempt({time:Number(this.time.toFixed(1)),origin:{x:Math.round(origin.x),y:Math.round(origin.y)},region:landRegionAt('isles',origin.x,origin.y),accepted,wallet:{...this.wallets[team]},workers:this.units.filter(unit=>unit.team===team&&unit.type==='worker').map(unit=>({id:unit.id,region:landRegionAt('isles',unit.x,unit.y),target:unit.target?{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}:null,boardTargetId:unit.boardTargetId,buildingId:unit.buildingId}))})
    return accepted
  }
  const buildFailureReason=g.buildFailureReason.bind(g)
  g.buildFailureReason=function(type,x,y,team,workerIds){
    const reason=buildFailureReason(type,x,y,team,workerIds)
    if(team===1&&type==='outpost')rememberOutpostAttempt({time:Number(this.time.toFixed(1)),stage:'build-check',site:{x:Math.round(x),y:Math.round(y)},region:landRegionAt('isles',x,y),workerIds:[...workerIds],reason:reason||null})
    return reason
  }
  const build=g.build
  g.build=function(type,x,y,team=0,workerIds=[...this.selected]){
    const before=structuredClone(this.wallets[team])
    const accepted=build.call(this,type,x,y,team,workerIds)
    if(accepted&&team===1&&type==='outpost'&&firstOutpostConstruction===null){
      const outpost=this.buildings.at(-1)
      firstOutpostConstruction={progress:outpost.progress,workerAssigned:this.units.some(unit=>unit.buildingId===outpost.id),paid:Object.keys(BUILDING.outpost.cost).some(resource=>this.wallets[team][resource]<before[resource])}
    }
    return accepted
  }
  for(let i=0;i<12000&&!g.buildings.some(building=>building.team===1&&building.type==='outpost'&&landRegionAt('isles',building.x,building.y)!==home);i++)g.update(.1)
  const outposts=g.buildings.filter(building=>building.team===1&&building.type==='outpost').map(building=>({id:building.id,region:landRegionAt('isles',building.x,building.y),x:Math.round(building.x),y:Math.round(building.y),progress:Number(building.progress.toFixed(3)),builders:g.units.filter(unit=>unit.team===1&&unit.type==='worker'&&unit.buildingId===building.id).length}))
  const workers=g.units.filter(unit=>unit.team===1&&unit.type==='worker').map(unit=>{const route=g.movementRoutes.get(unit.id),progress=g.movementProgress.get(unit.id),retry=g.movementRetryAt.get(unit.id),ship=g.units.find(candidate=>candidate.id===unit.boardTargetId||candidate.id===unit.embarkedOn);return{id:unit.id,region:landRegionAt('isles',unit.x,unit.y),x:Math.round(unit.x),y:Math.round(unit.y),harvestId:unit.harvestId,boardTargetId:unit.boardTargetId,embarkedOn:unit.embarkedOn,shipDistance:ship?Math.round(Math.hypot(unit.x-ship.x,unit.y-ship.y)):null,shipRegion:ship?landRegionAt('isles',ship.x,ship.y):null,shipCoastDistance:ship?Math.round(coastDistance('isles',ship.x,ship.y)):null,buildingId:unit.buildingId,target:unit.target?{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}:null,route:route?{goal:{x:Math.round(route.goal.x),y:Math.round(route.goal.y)},index:route.index,next:route.waypoints[route.index]?{x:Math.round(route.waypoints[route.index].x),y:Math.round(route.waypoints[route.index].y)}:null}:null,progress:progress?{bestDistance:Math.round(progress.bestDistance),lastProgressTick:progress.lastProgressTick}:null,retry:retry?{goal:{x:Math.round(retry.goal.x),y:Math.round(retry.goal.y)},tick:retry.tick}:null}})
  const transports=g.units.filter(unit=>unit.team===1&&unit.type==='transport').map(unit=>{
    const route=g.movementRoutes.get(unit.id),progress=g.movementProgress.get(unit.id),retry=g.movementRetryAt.get(unit.id),coastEscape=g.movementCoastEscape.get(unit.id)
    return{id:unit.id,hp:unit.hp,x:Math.round(unit.x),y:Math.round(unit.y),region:landRegionAt('isles',unit.x,unit.y),coastDistance:Math.round(coastDistance('isles',unit.x,unit.y)),destinationRegion:unit.aiTransportDestinationRegion,target:unit.target?{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}:null,cargo:g.units.filter(passenger=>passenger.embarkedOn===unit.id).map(passenger=>passenger.id),pendingBoarders:g.units.filter(passenger=>passenger.boardTargetId===unit.id&&passenger.embarkedOn===null).map(passenger=>passenger.id),route:route?{goal:{x:Math.round(route.goal.x),y:Math.round(route.goal.y)},index:route.index,waypoints:route.waypoints.length,next:route.waypoints[route.index]?{x:Math.round(route.waypoints[route.index].x),y:Math.round(route.waypoints[route.index].y)}:null}:null,progress:progress?{bestDistance:Math.round(progress.bestDistance),lastProgressTick:progress.lastProgressTick}:null,retry:retry?{goal:{x:Math.round(retry.goal.x),y:Math.round(retry.goal.y)},tick:retry.tick}:null,coastEscape:coastEscape?{heading:Number(coastEscape.heading.toFixed(3)),tick:coastEscape.tick}:null}
  })
  assert.ok(g.units.some(unit=>unit.team===1&&unit.type==='transport'))
  assert.ok(g.buildings.some(building=>building.team===1&&building.type==='outpost'&&landRegionAt('isles',building.x,building.y)!==home),`AI 應在資源島建前哨並使用運輸登陸 (tick=${g.tick},time=${g.time.toFixed(1)},home=${home},winner=${g.winner},outposts=${JSON.stringify(outposts)},workers=${JSON.stringify(workers)},transports=${JSON.stringify(transports)},outpostAttempts=${JSON.stringify(outpostAttempts)},firstOutpostConstruction=${JSON.stringify(firstOutpostConstruction)})`)
  assert.deepEqual(firstOutpostConstruction,{progress:0,workerAssigned:true,paid:true},'外島前哨也須扣材料並由抵達工人施工')
})

test('群島工人渡船的中心中繼長時間停滯後改走實際島岸航點',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'isles','standard')
  g.tick=300;g.time=15;g.aiTeams=[1]
  const home=g.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(home)
  const ship=g.units.find(unit=>unit.team===1&&unit.type==='transport'&&unit.hp>0)??g.spawnUnit(1,'transport',WORLD.width/2,WORLD.height/2)
  assert.ok(ship)
  for(const other of g.units.filter(unit=>unit.team===1&&unit.type==='transport'&&unit.id!==ship.id))other.hp=0
  const workers=g.units.filter(unit=>unit.team===1&&unit.type==='worker').slice(0,4)
  for(const worker of workers){worker.embarkedOn=ship.id;worker.target=null;worker.targetId=null}
  const destinationRegion=MAPS.isles.islands.findIndex((island,region)=>region!==landRegionAt('isles',home.x,home.y)&&!g.buildings.some(building=>building.type==='hq'&&building.team!==1&&landRegionAt('isles',building.x,building.y)===region)&&g.nodes.some(node=>landRegionAt('isles',node.x,node.y)===region&&node.amount>0)&&g.safeTransportLanding(region,island,80,1,['worker']))
  assert.ok(destinationRegion>=0,'the fixture needs a stocked remote island')
  const center={x:WORLD.width/2,y:WORLD.height/2}
  ship.x=center.x;ship.y=center.y+340;ship.aiTransportDestinationRegion=destinationRegion;ship.target={...center}
  g.movementProgress.set(ship.id,{goal:{...center},bestDistance:2200,lastProgressTick:g.tick-181})

  g.aiExpandIsland(1,g.units.filter(unit=>unit.team===1&&unit.type==='worker'&&unit.embarkedOn===null),new Map())

  assert.ok(ship.target,`stalled center transit should be replaced by an island approach (${JSON.stringify({target:ship.target,destinationRegion,center,progress:g.movementProgress.get(ship.id)??null})})`)
  assert.notDeepEqual(ship.target,center,'the map center is an intermediate waypoint, not the worker drop-off')
  assert.equal(g.movementRoutes.has(ship.id),false,'discard the failed intermediate route before the direct island approach is replanned')
  assert.equal(workers.every(worker=>worker.embarkedOn===ship.id),true,'keep the worker cargo aboard until the real island landing is reached')
})

test('群島渡船中心中繼沿岸脫困停滯時不等未到期重試',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'isles','standard')
  g.tick=300;g.time=15;g.aiTeams=[1]
  const home=g.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(home)
  const ship=g.units.find(unit=>unit.team===1&&unit.type==='transport'&&unit.hp>0)??g.spawnUnit(1,'transport',WORLD.width/2,WORLD.height/2)
  for(const other of g.units.filter(unit=>unit.team===1&&unit.type==='transport'&&unit.id!==ship.id))other.hp=0
  const workers=g.units.filter(unit=>unit.team===1&&unit.type==='worker').slice(0,4)
  for(const worker of workers){worker.embarkedOn=ship.id;worker.target=null;worker.targetId=null}
  const homeRegion=landRegionAt('isles',home.x,home.y),destinationRegion=MAPS.isles.islands.findIndex((island,region)=>region!==homeRegion&&!g.buildings.some(building=>building.type==='hq'&&building.team!==1&&landRegionAt('isles',building.x,building.y)===region)&&g.nodes.some(node=>landRegionAt('isles',node.x,node.y)===region&&node.amount>0)&&g.safeTransportLanding(region,island,80,1,['worker']))
  assert.ok(destinationRegion>=0,'the fixture needs a stocked remote island')
  const center={x:WORLD.width/2,y:WORLD.height/2}
  ship.x=center.x;ship.y=center.y+340;ship.aiTransportDestinationRegion=destinationRegion;ship.target={...center}
  g.movementRetryAt.set(ship.id,{goal:{...center},tick:g.tick+8})
  g.movementCoastEscape.set(ship.id,{heading:Math.PI/3,tick:g.tick-190})

  g.aiExpandIsland(1,[])

  assert.ok(ship.target,'coast escape stagnation should trigger a real island approach before the retry lock expires')
  assert.notDeepEqual(ship.target,center,'a stalled center waypoint must be replaced by a destination-island approach')
  assert.equal(g.movementRoutes.has(ship.id),false,'discard the failed center route before replanning')
  assert.equal(g.movementRetryAt.has(ship.id),false,'discard the future retry lock when coastal escape has stalled')
  assert.equal(g.movementCoastEscape.has(ship.id),false,'clear the obsolete center-waypoint escape state')
  assert.equal(workers.every(worker=>worker.embarkedOn===ship.id),true,'keep cargo aboard until a legal island landing is reached')
})

test('群島工人渡船目的島岸點重試逾時後改選同島安全航點',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'isles','standard')
  g.tick=300;g.time=15;g.aiTeams=[1]
  const home=g.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(home)
  const ship=g.units.find(unit=>unit.team===1&&unit.type==='transport'&&unit.hp>0)??g.spawnUnit(1,'transport',WORLD.width/2,WORLD.height/2)
  for(const other of g.units.filter(unit=>unit.team===1&&unit.type==='transport'&&unit.id!==ship.id))other.hp=0
  const workers=g.units.filter(unit=>unit.team===1&&unit.type==='worker').slice(0,4)
  for(const worker of workers){worker.embarkedOn=ship.id;worker.target=null;worker.targetId=null}
  const homeRegion=landRegionAt('isles',home.x,home.y),destinationRegion=MAPS.isles.islands.findIndex((island,region)=>{
    if(region===homeRegion||g.buildings.some(building=>building.type==='hq'&&building.team!==1&&landRegionAt('isles',building.x,building.y)===region)||!g.nodes.some(node=>landRegionAt('isles',node.x,node.y)===region&&node.amount>0))return false
    const landing=g.safeTransportLanding(region,island,50,1,['worker'])
    return Boolean(landing&&coastalPointForIsland('isles',region,landing,'sea',navalApproachMargin('transport')))
  })
  assert.ok(destinationRegion>=0,'the fixture needs a stocked destination island')
  const destination=MAPS.isles.islands[destinationRegion],landing=g.safeTransportLanding(destinationRegion,destination,50,1,workers.map(()=> 'worker'))
  assert.ok(landing,'the destination island needs a valid worker landing')
  const oldTarget=coastalPointForIsland('isles',destinationRegion,landing,'sea',navalApproachMargin('transport'))
  assert.ok(oldTarget,'the destination island needs an initial safe sea approach')
  ship.x=WORLD.width/2;ship.y=WORLD.height/2+340;ship.aiTransportDestinationRegion=destinationRegion;ship.target={...oldTarget}
  g.movementRoutes.set(ship.id,{goal:{...oldTarget},waypoints:[{x:oldTarget.x-40,y:oldTarget.y}],index:0})
  g.movementRetryAt.set(ship.id,{goal:{...oldTarget},tick:g.tick+8})
  g.movementCoastEscape.set(ship.id,{heading:Math.PI/3,tick:g.tick-190})

  g.aiExpandIsland(1,[])

  assert.ok(ship.target,'expired destination approach should choose another legal island shoreline waypoint')
  assert.notDeepEqual(ship.target,oldTarget,'a failed destination-side sea approach must not be replayed unchanged')
  assert.equal(g.movementRoutes.has(ship.id),false,'discard the failed destination route before replanning')
  assert.equal(g.movementRetryAt.has(ship.id),false,'discard the still-future retry lock when the coast escape has been stalled for 180 ticks')
  assert.equal(g.movementProgress.has(ship.id),false,'the deployed failure has no progress record; stale coast escape alone must trigger replanning')
  assert.equal(workers.every(worker=>worker.embarkedOn===ship.id),true,'keep the cargo aboard until a legal landing is reached')
})

test('群島工人岸路失敗且渡船無目標時不等重試到期便重選接兵航點',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'isles','standard')
  g.tick=300;g.time=15;g.aiTeams=[1]
  const home=g.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(home)
  const region=landRegionAt('isles',home.x,home.y),island=MAPS.isles.islands[region]
  const oldApproach=coastalPointForIsland('isles',region,{x:island.x-island.rx*2,y:island.y},'sea',navalApproachMargin('transport'))
  assert.ok(oldApproach,'the fixture needs an existing pickup waypoint on the opposite shoreline')
  const ship=g.spawnUnit(1,'transport',oldApproach.x,oldApproach.y),cargo=g.spawnUnit(1,'worker',oldApproach.x,oldApproach.y),boarder=g.spawnUnit(1,'worker',home.x+35,home.y+30)
  cargo.embarkedOn=ship.id;boarder.boardTargetId=ship.id;ship.target=null;ship.aiTransportDestinationRegion=region
  const failedShore=coastalPointForIsland('isles',region,ship,'land',55)
  assert.ok(failedShore,'the fixture needs a shore point for the failed worker route')
  g.movementRetryAt.set(boarder.id,{goal:{...failedShore},tick:g.tick+3})
  const previousApproach={...oldApproach}

  g.aiExpandIsland(1,[])

  assert.ok(boarder.boardTargetId===ship.id&&!boarder.embarkedOn,'keep the worker reservation while replanning a failed shore route')
  assert.ok(ship.target,'the ferry should retain a legal approach while the worker retries')
  assert.notDeepEqual(ship.target,previousApproach,'a failed worker shore route with no ferry target must trigger an immediate replacement waypoint')
})

test('群島軍運接管載工人的船後仍保留回接兵島航線',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'isles','standard')
  g.era[1]=3
  g.time=1000
  const hq=g.buildings.find(building=>building.team===1&&building.type==='hq')
  const enemyHq=g.buildings.find(building=>building.team===0&&building.type==='hq')
  const ship=g.units.find(unit=>unit.team===1&&unit.type==='transport'&&unit.hp>0)??g.spawnUnit(1,'transport',WORLD.width/2,WORLD.height/2)
  assert.ok(hq&&enemyHq&&ship)
  const homeRegion=landRegionAt('isles',hq.x,hq.y),pickupRegion=MAPS.isles.islands.findIndex((_,region)=>region!==homeRegion)
  assert.ok(pickupRegion>=0,'the fixture needs a remote worker island')
  const pickup=MAPS.isles.islands[pickupRegion]
  ship.x=WORLD.width/2
  ship.y=WORLD.height/2
  ship.target=null
  ship.aiArmyTransport=true
  const cargo=Array.from({length:2},(_,index)=>{
    const worker=g.spawnUnit(1,'worker',pickup.x+index*20,pickup.y)
    worker.embarkedOn=ship.id
    return worker
  })
  const boarders=Array.from({length:2},(_,index)=>{
    const worker=g.spawnUnit(1,'worker',pickup.x+index*20,pickup.y+28)
    worker.boardTargetId=ship.id
    return worker
  })

  g.aiExpandIsland(1,[],new Map())

  assert.ok(ship.target,'an in-flight worker trip must regenerate a pickup route after losing its old waypoint')
  assert.equal(g.nearestIslandRegion(ship.target),pickupRegion,'the pickup route must return to the reserved workers island')
  const firstPickupTarget={...ship.target}
  const alternatePickup=[...Array(8)].map((_,index)=>{
    const angle=index*Math.PI/4
    return coastalPointForIsland('isles',pickupRegion,{x:pickup.x+Math.cos(angle)*pickup.rx*2,y:pickup.y+Math.sin(angle)*pickup.ry*2},'sea',navalApproachMargin('transport'))
  }).find(point=>point&&g.nearestIslandRegion(point)===pickupRegion&&Math.hypot(point.x-firstPickupTarget.x,point.y-firstPickupTarget.y)>96)
  assert.ok(alternatePickup,'the fixture needs a second safe sea waypoint on the same reserved pickup island')
  ship.target={...alternatePickup}
  const pickupTarget={...ship.target}
  const activeRoute={id:ship.id,goal:pickupTarget,waypoints:[pickupTarget],index:0}
  g.movementRoutes.set(ship.id,activeRoute)
  g.aiExpandIsland(1,[],new Map())
  assert.equal(g.movementRoutes.get(ship.id),activeRoute,'a valid route to the same pickup island must not be discarded on every AI turn')
  assert.deepEqual(ship.target,pickupTarget,'a different safe shoreline sample must not restart the active pickup route before its retry expires')
  g.aiTransportAssault(1,enemyHq,ship.id)

  assert.deepEqual(ship.target,pickupTarget,'the army planner must not replace the worker pickup route with an assault route')
  assert.equal(g.movementRoutes.get(ship.id),activeRoute,'the army planner must preserve the active worker navigation cache')
  assert.ok(cargo.every(worker=>worker.embarkedOn===ship.id)&&boarders.every(worker=>worker.boardTargetId===ship.id),'route ownership must preserve the current cargo and boarding reservations')
})

test('群島軍用混載船仍會接回已預約工人',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'isles','standard')
  g.time=1000
  const hq=g.buildings.find(building=>building.team===1&&building.type==='hq')
  const enemyHq=g.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(hq&&enemyHq,'the mixed army transport fixture needs both bases')
  const homeRegion=landRegionAt('isles',hq.x,hq.y),pickupRegion=MAPS.isles.islands.findIndex((_,region)=>region!==homeRegion)
  assert.ok(pickupRegion>=0,'the fixture needs a remote worker island')
  const pickup=MAPS.isles.islands[pickupRegion],ship=g.spawnUnit(1,'transport',WORLD.width/2,WORLD.height/2)
  ship.aiArmyTransport=true
  const soldier=g.spawnUnit(1,'cavalry',pickup.x,pickup.y)
  soldier.embarkedOn=ship.id
  const boarder=g.spawnUnit(1,'worker',pickup.x+24,pickup.y+20)
  boarder.boardTargetId=ship.id

  g.aiExpandIsland(1,[],new Map())

  assert.ok(ship.target,'a mixed army hull must rebuild a pickup route for its reserved worker')
  assert.equal(g.nearestIslandRegion(ship.target),pickupRegion,'the route must return to the worker reservation island')
  assert.equal(boarder.boardTargetId,ship.id,'the valid reservation must remain attached until pickup')
  assert.equal(soldier.embarkedOn,ship.id,'recovering the worker pickup must retain the landed army cargo')
  g.aiTransportAssault(1,enemyHq,ship.id)
  assert.equal(g.nearestIslandRegion(ship.target),pickupRegion,'the army planner must not overwrite a live worker pickup route')
})

test('群島工人登船預約在 AI 重建外海接兵航線前不會被清掉',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'isles','standard')
  g.time=1000
  const hq=g.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq,'the AI worker transport fixture needs its home base')
  const homeRegion=landRegionAt('isles',hq.x,hq.y),pickupRegion=MAPS.isles.islands.findIndex((_,region)=>region!==homeRegion)
  assert.ok(pickupRegion>=0,'the fixture needs a remote island')
  const offCourseRegion=MAPS.isles.islands.findIndex((_,region)=>region!==homeRegion&&region!==pickupRegion)
  assert.ok(offCourseRegion>=0,'the fixture needs a different nearby island to expose a stale reservation')
  const pickup=MAPS.isles.islands[pickupRegion]
  const offCourseSea=coastalPointForIsland('isles',offCourseRegion,MAPS.isles.islands[offCourseRegion],'sea',80)
  assert.ok(offCourseSea,'the stale hull position needs a valid nearby coast')
  const ship=g.spawnUnit(1,'transport',offCourseSea.x,offCourseSea.y)
  ship.aiArmyTransport=false
  const cargo=g.spawnUnit(1,'worker',pickup.x,pickup.y)
  cargo.embarkedOn=ship.id
  cargo.x=ship.x;cargo.y=ship.y
  const boarder=g.spawnUnit(1,'worker',pickup.x+24,pickup.y+20)
  boarder.boardTargetId=ship.id

  g.update(.1)

  assert.equal(boarder.boardTargetId,ship.id,'a worker ferry near the wrong island with no route is awaiting AI handoff, not a cancelled pickup')
  g.aiExpandIsland(1,[],new Map())
  assert.equal(boarder.boardTargetId,ship.id,'the worker ferry should retain the same assigned passenger while rebuilding its route')
  assert.ok(ship.target,'AI expansion should rebuild a pickup route for the reserved worker')
  assert.equal(g.nearestIslandRegion(ship.target),pickupRegion,'the rebuilt route should return to the worker island')
})

test('空的群島工人渡船在 AI 重建接人航線前保留岸上預約',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'isles','standard')
  g.time=1000
  const hq=g.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq,'the AI worker transport fixture needs its home base')
  const homeRegion=landRegionAt('isles',hq.x,hq.y),pickupRegion=MAPS.isles.islands.findIndex((_,region)=>region!==homeRegion)
  assert.ok(pickupRegion>=0,'the fixture needs a remote island')
  const pickup=MAPS.isles.islands[pickupRegion]
  const ship=g.spawnUnit(1,'transport',WORLD.width/2,WORLD.height/2)
  const boarder=g.spawnUnit(1,'worker',pickup.x+24,pickup.y+20)
  boarder.boardTargetId=ship.id

  g.update(.05)
  assert.equal(boarder.boardTargetId,ship.id,'a route-less empty worker ferry should keep its reservation until the AI handoff')
  g.aiExpandIsland(1,[],new Map())

  assert.ok(ship.target,'AI expansion should rebuild a pickup route for an empty worker ferry')
  assert.equal(g.nearestIslandRegion(ship.target),pickupRegion,'the pickup route should return to the reserved worker island')
})

test('AI 指定島區卸載時所有乘客都留在目的島',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'isles','standard')
  const hq=game.buildings.find(building=>building.team===1&&building.type==='hq')
  assert.ok(hq)
  const homeRegion=landRegionAt('isles',hq.x,hq.y),destinationRegion=MAPS.isles.islands.findIndex((_,region)=>region!==homeRegion)
  assert.ok(destinationRegion>=0,'the test needs a second island')
  const island=MAPS.isles.islands[destinationRegion],landing=coastalPointForIsland('isles',destinationRegion,island,'land',60)
  assert.ok(landing,'the destination island needs a safe landing')
  const approach=coastalPointForIsland('isles',destinationRegion,landing,'sea',80)
  assert.ok(approach&&Math.hypot(approach.x-landing.x,approach.y-landing.y)<=220,'the ship needs to be within unload range')
  const ship=game.spawnUnit(1,'transport',approach.x,approach.y)
  const passengers=Array.from({length:4},(_,index)=>{
    const worker=game.spawnUnit(1,'worker',hq.x+index*24,hq.y+index*16)
    worker.embarkedOn=ship.id
    return worker
  })

  assert.equal(game.unloadTransport(ship.id,landing.x,landing.y,1,homeRegion),false,'a delivery may not claim a different island than its selected destination')
  assert.ok(passengers.every(worker=>worker.embarkedOn===ship.id),'a rejected region mismatch must leave every passenger aboard')
  assert.equal(game.unloadTransport(ship.id,landing.x,landing.y,1,destinationRegion),true,'the AI-selected island landing should accept the delivery')
  assert.ok(passengers.every(worker=>landRegionAt('isles',worker.x,worker.y)===destinationRegion),'offset and fallback placements must not send a worker to another island')
})

test('城塞紀可訓練武裝帆船，船體科技加成艦艇且克制運輸船', () => {
  const g = new RTSGame('jianguo')
  const x = 700, coast = coastlineAt(g.mapId, x)
  g.spawnBuilding(0, 'dock', x, coast, true)
  assert.equal(g.train('gunboat'), false, '開拓紀不能訓練武裝帆船')
  assert.equal(g.advance(), true)
  finishEra(g)
  assert.equal(g.train('gunboat'), true)
  g.technologies[0].push('naval')
  const ship = g.spawnUnit(0, 'gunboat', x, coast + 60)
  const cargo = g.spawnUnit(1, 'transport', x + 10, coast + 60)
  assert.equal(Math.round(ship.maxHp), Math.round(UNIT.gunboat.hp * 1.2 * 1.10))
  const before = cargo.hp
  g.damage(cargo, UNIT.gunboat.damage, 'gunboat', 0)
  assert.equal(before - cargo.hp, Math.round(UNIT.gunboat.damage * 1.5))
})

test('蒼穹紀防空驅逐艦反制空軍、可被轟炸機反制並受海軍科技加固',()=>{
  const g=new RTSGame('jianguo')
  const x=700,coast=coastlineAt(g.mapId,x)
  g.spawnBuilding(0,'dock',x,coast,true)
  g.era[0]=2
  assert.equal(g.train('destroyer'),false,'火器紀不能訓練防空驅逐艦')
  g.era[0]=3
  g.wallets[0].wood=1000;g.wallets[0].metal=1000;g.wallets[0].fuel=1000
  assert.equal(g.train('destroyer'),true)
  g.technologies[0].push('naval')
  const ship=g.spawnUnit(0,'destroyer',x,coast+60)
  assert.equal(Math.round(ship.maxHp),Math.round(UNIT.destroyer.hp*1.2*1.10))
  assert.equal(COUNTERS.destroyer.interceptor,1.3)
  assert.equal(COUNTERS.destroyer.bomber,1.5)
  assert.equal(COUNTERS.bomber.destroyer,1.4)
  assert.equal(COUNTERS.interceptor.destroyer,.6)
})

test('地面只有防空砲車能攻擊空中單位',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],[0,1],'lowland','easy',true)
  game.era[0]=4
  game.technologies[0]=['giant-mech-engineering']
  const infantry=game.spawnUnit(0,'infantry',1500,1200)
  const cavalry=game.spawnUnit(0,'cavalry',1500,1200)
  const archer=game.spawnUnit(0,'archer',1500,1200)
  const antiAir=game.spawnUnit(0,'aa-vehicle',1500,1200)
  const mech=game.spawnUnit(0,'giant-mech',1500,1200)
  const aircraft=game.spawnUnit(1,'aircraft',1500,1200)
  const startingHp=aircraft.hp
  assert.equal(game.command(aircraft.x,aircraft.y,0,[infantry.id]),true)
  assert.equal(infantry.targetId,null,'地面兵點選空軍不能取得攻擊目標')
  cavalry.targetId=aircraft.id
  game.update(.05)
  assert.equal(cavalry.targetId,null,'騎兵的直接攻擊命令不能保留空中目標')
  cavalry.attackMove=true
  archer.targetId=aircraft.id
  game.update(.05)
  assert.equal(archer.targetId,null,'遠程地面兵也不能取得空中攻擊目標')
  const beforeArcherHit=aircraft.hp
  game.damage(aircraft,UNIT.archer.damage,'archer',0)
  assert.equal(aircraft.hp,beforeArcherHit,'遠程地面兵的對空傷害必須被拒絕')
  archer.attackMove=true
  antiAir.targetId=aircraft.id
  for(let tick=0;tick<20;tick++)game.update(.05)
  assert.equal(cavalry.targetId,null,'騎兵攻擊移動時不能自動索敵空中單位')
  assert.ok(aircraft.hp<startingHp,'地對空砲車仍可攻擊空軍')
  aircraft.hp=aircraft.maxHp
  const afterAntiAir=aircraft.hp
  game.damage(aircraft,UNIT['giant-mech'].damage,'giant-mech',0)
  assert.equal(aircraft.hp,afterAntiAir,'巨神兵不能取代專職防空砲車攻擊空軍')
  const afterLegalHits=aircraft.hp
  game.damage(aircraft,100,'infantry',0)
  assert.equal(aircraft.hp,afterLegalHits,'傷害入口也要拒絕一般地面兵對空造成傷害')
})

test('戰鬥音效事件會標明受擊目標的陸海空領域',()=>{
  const g=new RTSGame('jianguo')
  const ship=g.spawnUnit(1,'warship',700,700)
  const hq=g.spawnBuilding(1,'hq',900,700,true)
  g.damage(ship,10,'warship',0)
  g.damage(hq,10,'warship',0)
  const impacts=g.drainEvents().filter(event=>event.type==='blast')
  assert.deepEqual(impacts.map(event=>event.targetDomain),['sea','land'])
})

test('海軍有高速反運輸魚雷艇與遠程攻堅鐵甲戰艦，兩者可由船體科技強化',()=>{
  const g=new RTSGame('jianguo'),x=700,coast=coastlineAt(g.mapId,x)
  g.spawnBuilding(0,'dock',x,coast,true)
  assert.equal(UNIT.fastboat.era,1)
  assert.equal(UNIT.armoredship.era,3)
  assert.equal(g.train('fastboat'),false,'開拓紀不能訓練魚雷艇')
  g.wallets[0].food=2000;g.wallets[0].wood=2000;g.wallets[0].metal=2000;g.wallets[0].fuel=2000
  g.era[0]=1
  assert.equal(g.train('fastboat'),true)
  g.era[0]=2
  assert.equal(g.train('armoredship'),false,'火器紀不能訓練鐵甲戰艦')
  g.era[0]=3
  assert.equal(g.train('armoredship'),true)
  g.technologies[0].push('naval')
  const fastboat=g.spawnUnit(0,'fastboat',x,coast+60)
  const armoredship=g.spawnUnit(0,'armoredship',x+30,coast+60)
  const cargo=g.spawnUnit(1,'transport',x+50,coast+60)
  assert.equal(Math.round(fastboat.maxHp),Math.round(UNIT.fastboat.hp*1.2*1.10))
  assert.equal(Math.round(armoredship.maxHp),Math.round(UNIT.armoredship.hp*1.2*1.10))
  assert.ok(UNIT.fastboat.speed>UNIT.warship.speed,'魚雷艇應以高速換取較低耐久與戰艦相剋劣勢')
  assert.ok(UNIT.armoredship.range>UNIT.warship.range&&UNIT.armoredship.pop>UNIT.warship.pop,'鐵甲戰艦應具長射程但消耗更多人口')
  assert.equal(COUNTERS.fastboat.transport,1.65)
  assert.equal(COUNTERS.fastboat.armoredship,.45)
  assert.equal(COUNTERS.armoredship.warship,1.35)
  assert.equal(COUNTERS.bomber.armoredship,1.55)
  const before=cargo.hp
  g.damage(cargo,UNIT.fastboat.damage,'fastboat',0)
  assert.equal(before-cargo.hp,Math.round(UNIT.fastboat.damage*1.65))
  const copy=new RTSGame('jianguo')
  assert.equal(copy.restoreCheckpoint(g.checkpoint()),true)
  assert.ok(copy.units.some(unit=>unit.type==='fastboat')&&copy.units.some(unit=>unit.type==='armoredship'))
})

test('蒼穹紀截擊機與轟炸機分工，航空研究及防空塔反制生效', () => {
  assert.equal(UNIT_NAMES.aircraft, '偵察機')
  assert.ok(UNIT.aircraft.speed > UNIT.interceptor.speed)
  assert.equal(COUNTERS.aircraft.warship, undefined, '偵察機不再擁有戰鬥轟炸加成')
  const g = new RTSGame('jianguo')
  g.era[0] = 3
  g.wallets[0].metal = 1000
  g.wallets[0].fuel = 1000
  g.spawnBuilding(0, 'airfield', 450, 300, true)
  assert.equal(g.train('interceptor'), true)
  assert.equal(g.train('bomber'), true)
  g.technologies[0].push('aviation')
  const interceptor = g.spawnUnit(0, 'interceptor', 450, 300)
  const bomber = g.spawnUnit(0, 'bomber', 470, 300)
  assert.equal(Math.round(interceptor.maxHp), Math.round(UNIT.interceptor.hp * 1.18 * 1.10))
  assert.equal(Math.round(bomber.maxHp), Math.round(UNIT.bomber.hp * 1.18 * 1.10))
  assert.equal(COUNTERS.interceptor.bomber, 1.4)
  assert.equal(COUNTERS.bomber.hq, 1.6)
  assert.equal(COUNTERS.tower.bomber, 1.5)
})

test('時代依序升級，兵種須解鎖且有對應生產建築', () => {
  const g = new RTSGame('jianguo')
  assert.equal(g.train('cavalry'), false)
  assert.equal(g.advance(), true)
  assert.equal(g.era[0], 0, 'era should remain locked while its upgrade is in progress')
  finishEra(g)
  assert.equal(g.era[0], 1)
  assert.equal(g.train('cavalry'), false)
  const worker=selectWorker(g)
  assert.equal(g.build('stable', 480, 1200), true)
  for (let i = 0; i < 500; i++) g.update(.05)
  assert.equal(g.buildings.some(b => b.type === 'stable' && b.progress === 1), true)
  assert.equal(g.train('cavalry'), true)
  assert.equal(g.train('aircraft'), false)
})

test('核能房規開啟時能從拓荒時代逐級完成至第五時代',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true)
  game.wallets[0]={food:10000,wood:10000,stone:10000,metal:10000,fuel:10000}
  assert.equal(game.maxEra,4)
  for(let target=1;target<=4;target++){
    assert.equal(game.advance(0),true,`${ERAS[target]} 應可開始升級`)
    assert.equal(game.eraQueue[0]?.target,target,`應依序開始升至${ERAS[target]}`)
    for(let tick=0;tick<Math.ceil(ERA_TIME[target]*10)+2&&game.eraQueue[0];tick++)game.update(.1)
    assert.equal(game.era[0],target,`${ERAS[target]} 升級應完成`)
    assert.equal(game.eraQueue[0],null,`${ERAS[target]} 完成後應清除升級佇列`)
  }
  assert.equal(game.era[0],4)
})

test('未傳入選項時模擬規則關閉；明確開啟後核能升級可跨 checkpoint 還原', () => {
  const standard = new RTSGame('jianguo', 'guoyu', false)
  standard.era[0] = 3
  standard.wallets[0] = { food: 2000, wood: 2000, stone: 2000, metal: 2000, fuel: 2000 }
  assert.equal(standard.maxEra, 3)
  assert.equal(standard.advance(), false, '舊規則不得升入核能時代')

  const nuclear = new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'strait', 'standard', true)
  nuclear.era[0] = 3
  nuclear.wallets[0] = { food: 2000, wood: 2000, stone: 2000, metal: 2000, fuel: 2000 }
  assert.equal(nuclear.maxEra, 4)
  assert.equal(nuclear.advance(), true)
  assert.equal(nuclear.eraQueue[0]?.target, 4)
  const restored = new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(JSON.parse(JSON.stringify(nuclear.checkpoint()))), true)
  assert.equal(restored.nuclearEraEnabled, true)
  assert.equal(restored.maxEra, 4)
  for (let i = 0; i < 370; i++) restored.update(.1)
  assert.equal(restored.era[0], 4, '第五時代升級應在 checkpoint 還原後完成')
  const nuclearRoundTrip = new RTSGame('jianguo')
  assert.equal(nuclearRoundTrip.restoreCheckpoint(restored.checkpoint()), true)
  assert.equal(nuclearRoundTrip.nuclearEraEnabled, true)
  assert.equal(nuclearRoundTrip.era[0], 4)
})

test('船機朝向跟隨實際位移；受地圖邊界阻擋時不會原地轉向',()=>{
  for(const type of ['gunboat','aircraft']){
    const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','standard',true)
    const unit=game.spawnUnit(0,type,20,1800)
    unit.heading=Math.PI
    const before={x:unit.x,y:unit.y,heading:unit.heading}
    assert.equal(game.move(unit,{x:0,y:1800},.05,0),false,`${type} should not cross the world boundary`)
    assert.deepEqual({x:unit.x,y:unit.y,heading:unit.heading},before,`${type} should preserve its facing while blocked and stationary`)
  }
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','standard',true)
  const aircraft=game.spawnUnit(0,'aircraft',1200,1000)
  aircraft.heading=0
  const start={x:aircraft.x,y:aircraft.y}
  game.move(aircraft,{x:1200,y:700},.05,0)
  assert.ok(Math.hypot(aircraft.x-start.x,aircraft.y-start.y)>0,'aircraft should move while turning toward its target')
  const actualHeading=Math.atan2(aircraft.y-start.y,aircraft.x-start.x)
  assert.ok(Math.abs(Math.atan2(Math.sin(actualHeading-aircraft.heading),Math.cos(actualHeading-aircraft.heading)))<1e-9,'aircraft heading should match its actual movement vector')
})

test('共用俯視空軍圖集依船首／機首向上校準',()=>{
  for(const faction of ['jianguo','guoyu','shiyou']){
    const actual=unitFacingRotation('air',1,0,faction,3,'bomber')
    assert.equal(actual,Math.PI/2,`${faction} bomber sprite should point east when its heading is east`)
  }
})

test('採集物必須運回主城才入帳，火器紀前不可採集燃料', () => {
  const g = new RTSGame('guoyu', 'jianguo', false)
  selectWorker(g)
  const wood = g.wallets[0].wood
  const woodNode=g.nodes.find(node=>node.type==='wood')
  g.command(woodNode.x,woodNode.y)
  for (let i = 0; i < 140; i++) g.update(.05)
  const worker = g.units.find(u => u.team === 0 && u.type === 'worker' && u.carrying > 0)
  assert.ok(worker, '工人應在資源點裝載資源')
  assert.equal(g.wallets[0].wood, wood, '尚未運回時資源不可入帳')
  for (let i = 0; i < 400; i++) g.update(.05)
  assert.ok(g.wallets[0].wood > wood)
  assert.ok(worker.carrying < 50)

  g.selected = new Set([worker.id])
  const fuelNode=g.nodes.find(node=>node.type==='fuel')
  const initialFuel=fuelNode.amount
  assert.equal(g.command(fuelNode.x,fuelNode.y),false,'時代未解鎖時不能假裝採油命令成功')
  assert.match(g.drainEvents().find(event=>event.type==='warning')?.message??'',/現代時代.*不能採油/,'採油失敗必須立即回傳清楚原因')
  for (let i = 0; i < 500; i++) g.update(.05)
  assert.equal(g.wallets[0].fuel, 0)
  assert.ok(fuelNode.amount>=initialFuel,'未解鎖能源採集時自然燃料節點只能再生，不應被消耗')

  g.era[0] = 2
  g.selected = new Set([worker.id])
  const fuelBeforeHarvest=fuelNode.amount
  g.command(fuelNode.x,fuelNode.y)
  for (let i = 0; i < 600; i++) g.update(.05)
  assert.ok(g.wallets[0].fuel > 0)
  assert.ok(fuelNode.amount < fuelBeforeHarvest)
})

test('領土建造與主城殲滅勝利，不存在旗台計時勝利', () => {
  const g = new RTSGame('shiyou')
  const worker=selectWorker(g)
  assert.equal(g.build('house', worker.x+500, worker.y+100), false)
  assert.equal(g.build('house', 480, 1200), true)
  assert.equal(BUILDING.house.era, 0)
  assert.equal('flagProgress' in g, false)
  g.buildings.find(b => b.team === 1 && b.type === 'hq').hp = 0
  g.update(.05)
  assert.equal(g.winner, 0)
})

test('雙方主城同時殲滅判平手並透過 checkpoint／差量同步',()=>{
  const g=new RTSGame('jianguo','guoyu',false)
  const first=g.checkpoint()
  for(const building of g.buildings.filter(value=>value.type==='hq'))building.hp=0
  g.update(.05)
  assert.equal(g.draw,true)
  assert.equal(g.winner,null)
  assert.equal(g.didWin(0),false)
  const final=g.checkpoint(),transfer=checkpointTransfer(first,final)
  assert.equal(transfer?.kind,'full','新增終局欄位時應傳完整快照')
  assert.deepEqual(transfer.state,final)
  const restored=new RTSGame('jianguo','guoyu',false)
  assert.equal(restored.restoreCheckpoint(final),true)
  assert.equal(restored.draw,true)
  const tick=restored.tick
  restored.update(.05)
  assert.equal(restored.tick,tick,'平手結束後模擬必須停止')
})

test('快照差量遇到欄位移除或頂層可選欄位變化會安全退回完整快照',()=>{
  const game=new RTSGame('jianguo','guoyu',false)
  const infantry=game.units.find(unit=>unit.team===0&&unit.type==='infantry')
  game.command(650,650,0,[infantry.id],'patrol')
  const patrol=game.checkpoint()
  game.command(700,700,0,[infantry.id],'move')
  const moved=game.checkpoint(),transfer=checkpointTransfer(patrol,moved)
  assert.equal(transfer?.kind,'delta','刪除巡邏欄位時，以完整單位 upsert 表達差量')
  assert.deepEqual(applyCheckpointDelta(patrol,transfer.delta),moved)

  const hq=game.buildings.find(building=>building.team===0&&building.type==='hq')
  const bomber=game.spawnUnit(1,'bomber',hq.x+80,hq.y)
  game.update(.05);game.drainEvents()
  const underRaid=game.checkpointFor(0)
  assert.deepEqual(underRaid.state.airRaidTeams,[0])
  const startRaid=checkpointTransfer(patrol,underRaid)
  assert.equal(startRaid?.kind,'full','新增頂層空襲欄位時須回退完整席位快照')
  assert.deepEqual(startRaid.state,underRaid)

  game.units=game.units.filter(unit=>unit.id!==bomber.id)
  for(let tick=0;tick<101;tick++){game.update(.05);game.drainEvents()}
  const clear=game.checkpointFor(0)
  assert.equal(clear.state.airRaidTeams,undefined)
  const endRaid=checkpointTransfer(underRaid,clear)
  assert.equal(endRaid?.kind,'full','刪除頂層空襲欄位時須回退完整席位快照')
  assert.deepEqual(endRaid.state,clear)
})

test('V2 checkpoint 可 round-trip 還原且拒絕損毀資料', () => {
  const source = new RTSGame('guoyu', 'shiyou')
  selectWorker(source)
  const fuel=source.nodes.find(node=>node.type==='fuel')
  source.command(fuel.x,fuel.y)
  for (let i = 0; i < 80; i++) source.update(.05)
  const saved = JSON.parse(JSON.stringify(source.checkpoint()))
  const restored = new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(saved), true)
  assert.equal(restored.stateHash(), source.stateHash())

  const before = restored.stateHash()
  saved.state.wallets[0].food += 1
  assert.equal(restored.restoreCheckpoint(saved), false)
  assert.equal(restored.stateHash(), before)

  for (const [label,corrupt] of [
    ['建築 enum',value => { value.state.buildings[0].type='constructor' }],
    ['單位 enum',value => { value.state.units[0].type='constructor' }],
    ['重複實體 ID',value => { value.state.units[0].id=value.state.units[1].id }],
    ['資源 enum',value => { value.state.nodes[0].type='constructor' }],
    ['研究佇列 enum',value => { value.state.researchQueue[0]={tech:'constructor',remaining:1,total:2} }],
    ['建築生產佇列',value => { value.state.buildings.find(building=>building.type==='barracks').queue.push({type:'constructor',remaining:1}) }],
    ['特效 enum',value => { value.state.effects.push({type:'constructor',x:0,y:0,time:0,maxTime:1,color:'#fff',size:1}) }],
    ['投射物 enum',value => { value.state.projectiles.push({targetId:1,fromTeam:0,x:0,y:0,damage:1,speed:1,type:'constructor',color:'#fff'}) }],
    ['事件席位',value => { value.state.events.push({type:'hit',team:99}) }],
    ['單位船隻關聯',value => { value.state.units[0].embarkedOn=99999 }],
    ['未註冊頂層欄位',value => { value.state.unregisteredFutureField=true }],
    ['未註冊單位欄位',value => { value.state.units[0].unregisteredFutureField=true }],
    ['未註冊生產佇列欄位',value => { value.state.buildings.find(building=>building.type==='barracks').queue.push({type:'infantry',remaining:2,unregisteredFutureField:true}) }],
    ['格式錯誤移動表',value => { value.state.movementRoutes='not-an-array' }],
    ['缺少錢包欄位',value => { delete value.state.wallets }],
    ['非有限資源數值',value => { value.state.wallets[0].food=null }],
    ['未知地圖 enum',value => { value.state.mapId='constructor' }],
    ['未知 AI 難度',value => { value.state.aiDifficulty='impossible' }]
  ]) {
    const invalid=JSON.parse(JSON.stringify(source.checkpoint()))
    corrupt(invalid)
    invalid.hash=checkpointHash(invalid.state)
    assert.equal(restored.restoreCheckpoint(invalid),false,`${label} 即使雜湊正確也必須拒絕`)
    assert.equal(restored.stateHash(),before,'拒絕損壞快照不得部分覆寫現有戰局')
  }
})

test('多人狀態雜湊不受本機選取狀態影響',()=>{
  const host=new RTSGame('jianguo','guoyu',false),guest=new RTSGame('jianguo','guoyu',false)
  host.selected.add(host.units[0].id)
  assert.equal(guest.restoreCheckpoint(host.checkpoint()),true)
  assert.deepEqual(guest.replayData()?.initial.state.selected,[],'replay initial checkpoints must not retain UI-only selection with a normalized state hash')
  const before=guest.stateHash()
  guest.selected.add(guest.units[0].id)
  assert.equal(guest.stateHash(),before,'本機選取只影響 UI，不得觸發多人快照分歧與重同步')
})

test('教學只接受對應的採集、民居與步兵訓練行為', () => {
  const game=new RTSGame('jianguo','guoyu',false)
  const worker=game.units.find(unit=>unit.team===0&&unit.type==='worker')
  assert.equal(tutorialStepComplete(game,0,0),false)
  game.select(worker.x,worker.y)
  assert.equal(tutorialStepComplete(game,0,0),true)
  game.command(100,100,0,[worker.id])
  assert.equal(tutorialStepComplete(game,1,0),false,'只移動到空地不算完成採集教學')
  const food=game.nodes.find(node=>node.type==='food')
  game.command(food.x,food.y,0,[worker.id])
  assert.equal(tutorialStepComplete(game,1,0),true,'必須成功指派食物或木材資源點')
  game.spawnBuilding(0,'farm',700,500,true)
  assert.equal(tutorialStepComplete(game,2,0),false,'完成農田不能冒充民居建造')
  const unfinishedHouse=game.spawnBuilding(0,'house',760,500,false)
  unfinishedHouse.progress=0.99
  assert.equal(tutorialStepComplete(game,2,0),false,'民居尚未完工時不能放行到訓兵步驟')
  unfinishedHouse.progress=1
  assert.equal(tutorialStepComplete(game,2,0),true,'民居完工並提高人口上限後才完成教學步驟')
  game.spawnBuilding(0,'house',800,500,true)
  assert.equal(tutorialStepComplete(game,2,0),true)
  const initialInfantry=game.units.filter(unit=>unit.team===0&&unit.type==='infantry').length
  assert.equal(tutorialStepComplete(game,3,initialInfantry),false)
  assert.equal(game.train('infantry',0),true)
  assert.equal(tutorialStepComplete(game,3,initialInfantry),false,'步兵仍在生產佇列時不能當成小隊已出兵')
  const soldiers=Array.from({length:3},(_,index)=>game.spawnUnit(0,'infantry',920+index*35,650))
  assert.equal(tutorialStepComplete(game,3,initialInfantry),true,'三名步兵都已出兵後才完成小隊訓練步驟')
  assert.equal(tutorialStepComplete(game,4,initialInfantry),false)
  assert.equal(game.command(1200,700,0,soldiers.map(soldier=>soldier.id),'attack-move'),true)
  assert.equal(tutorialStepComplete(game,4,initialInfantry),true,'三名步兵都接到攻擊移動後才能完成該步驟')
  assert.equal(tutorialStepComplete(game,5,initialInfantry),false)
  game.winner=0
  assert.equal(tutorialStepComplete(game,5,initialInfantry),true,'只有達成勝利條件才算完成摧毀練習目標')
  for(const step of [6,7,8,9,10])assert.equal(tutorialStepComplete(game,step,initialInfantry),true,`教學延伸概念 ${step} 應可閱讀後前進`)
  assert.equal(tutorialStepComplete(game,11,initialInfantry),false,'延伸概念步驟不得越過教學範圍')
})

test('分席 checkpoint 對所有座標事件套用視野，保留核警報與來源席核爆結果', async () => {
  const game=new RTSGame('jianguo','guoyu'),remote={x:WORLD.width-40,y:WORLD.height-40},worker=game.units.find(unit=>unit.team===0&&unit.type==='worker')
  assert.ok(worker,'fixture needs a visible source-team unit')
  assert.equal(game.isVisible(0,remote),false,'fixture must keep the remote corner in fog')
  game.events=[
    {type:'hit',team:0,x:remote.x,y:remote.y,unitType:'cavalry'},
    {type:'heal',team:0,x:remote.x,y:remote.y},
    {type:'recycle',team:0,x:remote.x,y:remote.y},
    {type:'shot',team:0,x:worker.x,y:worker.y,unitType:'interceptor'},
    {type:'nuclear-explosion',team:0,x:remote.x,y:remote.y},
    {type:'nuclear-global-alert',team:1},
    {type:'warning',team:0}
  ]
  const events=game.checkpointFor(0).state.events
  assert.equal(events.some(event=>event.type==='hit'&&event.x===remote.x),false,'hidden combat position must not leak through the original team label')
  assert.equal(events.some(event=>event.type==='heal'&&event.x===remote.x),false,'hidden healing position must use recipient vision')
  assert.equal(events.some(event=>event.type==='recycle'&&event.x===remote.x),false,'hidden ruin position must use recipient vision')
  assert.ok(events.some(event=>event.type==='shot'&&event.x===worker.x),'visible location-bearing event should remain available')
  assert.ok(events.some(event=>event.type==='nuclear-explosion'&&event.team===0),'the nuclear source team should retain its blast result through fog')
  assert.ok(events.some(event=>event.type==='nuclear-global-alert'),'global nuclear alert must remain global')
  assert.ok(events.some(event=>event.type==='warning'&&event.team===0),'team-only events without coordinates should retain their existing delivery rule')
  const mainSource=await readFile(new URL('../src/v2/main.ts',import.meta.url),'utf8')
  assert.match(mainSource,/function canReceiveBattleAudio\(event:Partial<BattleEvent>,team:Team\)\{return canReceiveBattleEvent\(event,team,/,'multiplayer audio must use the shared per-seat event visibility policy')
  assert.match(mainSource,/function playReplicatedBattleAudio\(value:unknown\).*if\(!canReceiveBattleAudio\(event,playerTeam\)\)return;if\(event.type==='nuclear-explosion'\)nuclearResultReadyAt=/,'hidden replicated blasts must not affect result timing before recipient visibility is accepted')
  assert.match(mainSource,/if\(e.type==='nuclear-explosion'&&canReceiveBattleAudio\(e,playerTeam\)\)\{nuclearResultReadyAt=/,'local hidden blasts must not affect result timing before recipient visibility is accepted')
})

test('支援 checkpoint v8 至 v20 遷移到 v21，並隔離變種、核爆、飛越任務與投射物來源 schema', async () => {
  const checkpoint=JSON.parse(await readFile(new URL('./fixtures/checkpoints/checkpoint-v9-initial.json',import.meta.url),'utf8'))
  const restored=new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(checkpoint),true)
  assert.equal(restored.stateHash(),checkpoint.hash)
  assert.equal(restored.checkpoint().version,21,'legacy v9 input should export only as the current v21 format')
  const legacyV20=structuredClone(restored.checkpoint());legacyV20.version=20;for(const effect of legacyV20.state.effects)delete effect.deathUnitId;legacyV20.hash=checkpointHash(legacyV20.state)
  assert.equal(restored.restoreCheckpoint(legacyV20),true,'v20 checkpoints must migrate without changing their original state hash')
  assert.equal(restored.checkpoint().version,21,'v20 checkpoints must re-export using v21')
  const mislabeledV20=structuredClone(legacyV20);mislabeledV20.state.effects.push({x:500,y:500,type:'blast',time:.48,maxTime:.48,color:'#fff',size:28,deathUnitId:1});mislabeledV20.hash=checkpointHash(mislabeledV20.state)
  assert.equal(restored.restoreCheckpoint(mislabeledV20),false,'v20 checkpoints must reject the v21-only death evidence field')
  const legacyV15=structuredClone(restored.checkpoint());legacyV15.version=15
  assert.equal(restored.restoreCheckpoint(legacyV15),true,'v15 saves without projectile source IDs should still migrate')
  assert.equal(restored.checkpoint().version,21,'v15 saves should be rewritten as v21')
  const sourcedProjectile=structuredClone(restored.checkpoint())
  sourcedProjectile.state.projectiles=[{x:100,y:120,targetId:1,fromTeam:0,sourceUnitId:77,damage:30,speed:470,type:'interceptor',color:'#fff'}]
  sourcedProjectile.hash=checkpointHash(sourcedProjectile.state)
  const mislabeledV15Projectile=structuredClone(sourcedProjectile);mislabeledV15Projectile.version=15
  assert.equal(restored.restoreCheckpoint(mislabeledV15Projectile),false,'v15 must reject the v16-only projectile source field')
  assert.equal(restored.restoreCheckpoint(sourcedProjectile),true,'v16 should restore projectile source IDs')
  assert.equal(restored.checkpoint().state.projectiles[0].sourceUnitId,77,'projectile source attribution should survive checkpoint restoration')
  const fogGame=new RTSGame('jianguo','guoyu'),friendlySource=fogGame.spawnUnit(0,'infantry',500,500),visibleEnemySource=fogGame.spawnUnit(1,'interceptor',520,500),hiddenEnemySource=fogGame.spawnUnit(1,'interceptor',WORLD.width-40,WORLD.height-40)
  const makeProjectile=(source,fromTeam,x,y)=>({x,y,targetId:friendlySource.id,fromTeam,sourceUnitId:source.id,damage:30,speed:470,type:'interceptor',color:'#fff'})
  fogGame.projectiles=[makeProjectile(friendlySource,0,500,500),makeProjectile(visibleEnemySource,1,520,500),makeProjectile(hiddenEnemySource,1,WORLD.width-40,WORLD.height-40)]
  const fogSnapshot=fogGame.checkpointFor(0),friendlyProjectile=fogSnapshot.state.projectiles.find(projectile=>projectile.fromTeam===0),visibleEnemyProjectile=fogSnapshot.state.projectiles.find(projectile=>projectile.fromTeam===1)
  assert.equal(fogSnapshot.state.projectiles.length,2,'team snapshot should include friendly fire and visible enemy fire only')
  assert.equal(friendlyProjectile?.sourceUnitId,friendlySource.id,'friendly projectile source attribution should remain available to its team')
  assert.equal(Object.hasOwn(visibleEnemyProjectile??{},'sourceUnitId'),false,'visible enemy projectile must not reveal its firing unit ID')
  const legacy={...structuredClone(checkpoint),version:8}
  for(const key of ['playerNames','researchQueue','eraQueue','nuclearEraEnabled','nuclearWarheads','nuclearBombQueue','falloutZones','nuclearShockZones','aiDifficulty','alarmClock','alarmClearClock','airRaidActive','airRaidTeams','aiLostBuildings','draw'])delete legacy.state[key]
  legacy.hash=checkpointHash(legacy.state)
  assert.equal(restored.restoreCheckpoint(legacy),true,'checkpoint v8 應先驗舊狀態 hash，再補現行預設欄位')
  assert.equal(restored.checkpoint().version,21,'v8 還原後匯出的 checkpoint 應使用最新版 v21')
  assert.equal(restored.restoreCheckpoint({...checkpoint,state:undefined}),false,'缺少快照內容必須拒絕')

  const mislabeledV9=structuredClone(checkpoint)
  mislabeledV9.state.effects.push({x:900,y:700,type:'blast',time:12,maxTime:12,color:'#fff4cb',size:480,nuclearTeam:0})
  mislabeledV9.hash=checkpointHash(mislabeledV9.state)
  assert.equal(restored.restoreCheckpoint(mislabeledV9),false,'v9 不得夾帶 v10 的核爆來源欄位')
  const mislabeledV9Pulses=structuredClone(checkpoint);mislabeledV9Pulses.state.nuclearQuakePulses=[checkpoint.state.time];mislabeledV9Pulses.hash=checkpointHash(mislabeledV9Pulses.state)
  assert.equal(restored.restoreCheckpoint(mislabeledV9Pulses),false,'v9 must not claim v10 location-free quake fields')
  const mislabeledV9Zone=structuredClone(checkpoint);mislabeledV9Zone.state.nuclearShockZones=[{x:900,y:700,radius:NUCLEAR_SHOCK_RADIUS,remaining:4,duration:NUCLEAR_SHOCK_DURATION,sourceTeam:0,knownTo:[0]}];mislabeledV9Zone.hash=checkpointHash(mislabeledV9Zone.state)
  assert.equal(restored.restoreCheckpoint(mislabeledV9Zone),false,'v9 must not carry v10 zone visibility metadata')
  const modern=new RTSGame('jianguo')
  modern.effects.push({x:900,y:700,type:'blast',time:12,maxTime:12,color:'#fff4cb',size:480,nuclearTeam:0})
  modern.nuclearQuakePulses.push(modern.time);modern.nuclearDestroyedBuildingIds.push(123)
  modern.events.push({type:'nuclear-detected',team:1,x:900,y:700,message:'航線已偵測'})
  const checkpointV12=modern.checkpoint()
  assert.equal(checkpointV12.version,21,'變種狀態、核爆／震感與偵測事件必須使用最新版 v21')
  assert.equal(checkpointTransfer(checkpoint,checkpointV12)?.kind,'full','舊版到 v21 只能送完整快照，不可套用 v21 差量')
  const modernRestored=new RTSGame('jianguo')
  assert.equal(modernRestored.restoreCheckpoint(checkpointV12),true,'v16 核爆特效、飛越階段與偵測事件快照應能還原')
  assert.equal(modernRestored.stateHash(),checkpointV12.hash)
  assert.deepEqual(modernRestored.nuclearQuakePulses,[0],'v16 checkpoint should preserve location-free quake timing')
  assert.deepEqual(modernRestored.nuclearDestroyedBuildingIds,[123],'v16 checkpoint should preserve opaque nuclear building tombstones')
  assert.deepEqual(modernRestored.events,[{type:'nuclear-detected',team:1,x:900,y:700,message:'航線已偵測'}],'v16 checkpoint should preserve the distinct pre-release detection event')
  const legacyV12=structuredClone(checkpointV12);legacyV12.version=12;legacyV12.state.events=legacyV12.state.events.filter(event=>event.type!=='nuclear-detected');legacyV12.hash=checkpointHash(legacyV12.state)
  assert.equal(modernRestored.restoreCheckpoint(legacyV12),true,'valid v12 checkpoints should remain loadable after the v16 protocol bump')
  assert.equal(modernRestored.checkpoint().version,21,'v12 checkpoint migration should emit v21')
  const turning=new RTSGame('jianguo'),turningBomber=turning.spawnUnit(0,'b2',500,700)
  turningBomber.nuclearBombLoaded=true;turningBomber.nuclearStrikeOrder=true;turningBomber.nuclearPassStage='turn';turningBomber.nuclearPassHeading=.7;turningBomber.nuclearAim={x:1400,y:1200};turningBomber.target={x:760,y:920}
  const turningCheckpoint=turning.checkpoint(),turningRestored=new RTSGame('jianguo')
  assert.equal(turningRestored.restoreCheckpoint(turningCheckpoint),true,'v16 checkpoint should preserve a bomber in the turn-in stage')
  assert.equal(turningRestored.units.find(unit=>unit.id===turningBomber.id)?.nuclearPassStage,'turn')
  assert.equal(turningRestored.units.find(unit=>unit.id===turningBomber.id)?.nuclearPassHeading,.7,'v16 checkpoint should preserve the locked B-2 pass heading')
  const legacyV14=structuredClone(turningCheckpoint);legacyV14.version=14
  assert.equal(turningRestored.restoreCheckpoint(legacyV14),true,'v14 checkpoints with a turn stage and locked heading remain loadable')
  assert.equal(turningRestored.checkpoint().version,21,'v14 checkpoint migration should emit v21')
  const runwayCheckpoint=structuredClone(turningCheckpoint);runwayCheckpoint.state.units.find(unit=>unit.id===turningBomber.id).nuclearPassStage='runway';runwayCheckpoint.hash=checkpointHash(runwayCheckpoint.state)
  assert.equal(turningRestored.restoreCheckpoint(runwayCheckpoint),true,'v16 checkpoints should preserve explicit forward-runway intent')
  const mislabeledV14Runway=structuredClone(runwayCheckpoint);mislabeledV14Runway.version=14
  assert.equal(turningRestored.restoreCheckpoint(mislabeledV14Runway),false,'v14 checkpoints must reject the v15-only runway stage')
  const legacyV13Pass=structuredClone(turningCheckpoint);legacyV13Pass.version=13;delete legacyV13Pass.state.units.find(unit=>unit.id===turningBomber.id).nuclearPassHeading;legacyV13Pass.hash=checkpointHash(legacyV13Pass.state)
  assert.equal(turningRestored.restoreCheckpoint(legacyV13Pass),true,'valid v13 checkpoint without the v14 pass heading should remain loadable')
  assert.equal(turningRestored.checkpoint().version,21,'v13 checkpoint migration should emit v21')
  const mislabeledV13Pass=structuredClone(turningCheckpoint);mislabeledV13Pass.version=13
  assert.equal(turningRestored.restoreCheckpoint(mislabeledV13Pass),false,'v13 checkpoint must reject the v14-only locked pass heading')
  const invalidPassHeading=structuredClone(turningCheckpoint);invalidPassHeading.state.units.find(unit=>unit.id===turningBomber.id).nuclearPassHeading=Math.PI*1001;invalidPassHeading.hash=checkpointHash(invalidPassHeading.state)
  assert.equal(turningRestored.restoreCheckpoint(invalidPassHeading),false,'checkpoint restore must reject an out-of-range B-2 pass heading')
  const mislabeledV12Turn=structuredClone(turningCheckpoint);mislabeledV12Turn.version=12
  assert.equal(turningRestored.restoreCheckpoint(mislabeledV12Turn),false,'v12 checkpoint must reject the v13-only turn-in stage')
  const mislabeledV11=structuredClone(checkpointV12)
  mislabeledV11.version=11
  assert.equal(modernRestored.restoreCheckpoint(mislabeledV11),false,'v11 checkpoint must not carry the v12-only detection event')
  const legacyV11=structuredClone(checkpointV12)
  legacyV11.version=11
  legacyV11.state.events=legacyV11.state.events.filter(event=>event.type!=='nuclear-detected')
  legacyV11.hash=checkpointHash(legacyV11.state)
  assert.equal(modernRestored.restoreCheckpoint(legacyV11),true,'v11 save should migrate when it does not contain the v12-only detection event')
  assert.equal(modernRestored.checkpoint().version,21,'v11 save migration should emit the current v21 checkpoint')

  const replayData=JSON.parse(await readFile(new URL('./fixtures/checkpoints/replay-v1-training.json',import.meta.url),'utf8'))
  const replay=loadReplay(replayData)
  assert.ok(replay,'固定 replay v1 應可載入')
  assert.equal(replay.seekReplay(replay.replayEndTick),true)
  assert.equal(replay.replayVerified,true,'固定 replay v1 應重播到相同結尾 hash')
  assert.ok(loadReplay({...replayData,version:2}),'支援的 replay v2 應可載入')
  const currentReplay=restored.replayData()
  assert.equal(currentReplay?.version,5,'新匯出的重播應使用 v5 核災與單位死亡證據語義')
  assert.ok(loadReplay(currentReplay),'v5 replay should load with current checkpoint and effect hashes')
  const legacyHashGame=new RTSGame('jianguo')
  legacyHashGame.effects.push({x:900,y:700,type:'blast',time:12,maxTime:12,color:'#fff4cb',size:480,nuclearTeam:0,deathUnitId:1})
  legacyHashGame.nuclearQuakePulses.push(legacyHashGame.time);legacyHashGame.nuclearDestroyedBuildingIds.push(123)
  legacyHashGame.falloutZones.push({x:900,y:700,radius:NUCLEAR_FALLOUT_RADIUS,sourceTeam:0,knownTo:[0]})
  legacyHashGame.nuclearShockZones.push({x:900,y:700,radius:NUCLEAR_SHOCK_RADIUS,remaining:NUCLEAR_SHOCK_DURATION,duration:NUCLEAR_SHOCK_DURATION,sourceTeam:0,knownTo:[0]})
  const legacyHashState=legacyHashGame.checkpoint().state
  legacyHashState.selected=[]
  for(const effect of legacyHashState.effects){delete effect.nuclearTeam;delete effect.deathUnitId}
  delete legacyHashState.nuclearQuakePulses;delete legacyHashState.nuclearDestroyedBuildingIds
  for(const zone of legacyHashState.falloutZones??[]){delete zone.sourceTeam;delete zone.knownTo}
  for(const zone of legacyHashState.nuclearShockZones??[]){delete zone.sourceTeam;delete zone.knownTo}
  legacyHashGame.beginReplay([],legacyHashGame.tick,checkpointHash(legacyHashState),true,false,true)
  legacyHashGame.update(.05);legacyHashGame.drainEvents()
  assert.equal(legacyHashGame.replayVerified,true,'v1／v2 replay hashes should ignore v10 nuclear provenance and v21 death IDs')
  assert.equal(loadReplay({...replayData,actions:[{kind:'train',unit:'infantry',team:0,tick:replayData.endTick+1}]}),null,'超出重播範圍的命令必須拒絕')
})

test('本機 v9 至 v20 存檔會遷移到 v21 儲存鍵',async()=>{
  const source=await readFile(new URL('../src/v2/main.ts',import.meta.url),'utf8')
  assert.match(source,/const CHECKPOINT_KEY='nanhai-v2-checkpoint-v21'/,'new local saves should use the v21 storage namespace')
  assert.match(source,/LEGACY_CHECKPOINT_KEYS=\['nanhai-v2-checkpoint-v20','nanhai-v2-checkpoint-v19','nanhai-v2-checkpoint-v18','nanhai-v2-checkpoint-v17','nanhai-v2-checkpoint-v16','nanhai-v2-checkpoint-v15','nanhai-v2-checkpoint-v14','nanhai-v2-checkpoint-v13','nanhai-v2-checkpoint-v12','nanhai-v2-checkpoint-v11','nanhai-v2-checkpoint-v10','nanhai-v2-checkpoint-v9'\]/,'v9 through v20 local saves should remain discoverable')
  assert.match(source,/\.\.\.LEGACY_CHECKPOINT_KEYS\.map\(key=>\(\{key,value:localStorage\.getItem\(key\)\}\)\)/,'load should fall back to legacy save keys when the v21 save is missing or invalid')
  assert.match(source,/loadedKey!==CHECKPOINT_KEY\)try\{localStorage\.setItem\(CHECKPOINT_KEY,JSON\.stringify\(game\.checkpoint\(\)\)\)\}/,'successfully restored legacy data should be rewritten as v21')
})

test('P2P 只同步相同遊戲協定版本的 checkpoint',async()=>{
  const source=await readFile(new URL('../src/v2/main.ts',import.meta.url),'utf8')
  const sim=await readFile(new URL('../src/v2/sim.ts',import.meta.url),'utf8')
  assert.match(sim,/export const GAME_PROTOCOL_VERSION = 21/,'checkpoint v21 requires an explicit multiplayer protocol version')
  assert.match(source,/type:'hello',protocolVersion:GAME_PROTOCOL_VERSION/,'P2P guests must identify their checkpoint protocol')
  assert.match(source,/p\.protocolVersion!==GAME_PROTOCOL_VERSION[\s\S]{0,240}network\.rejectPeer\(peerId,reason\)/,'the host must reject incompatible peers before they can trigger snapshot resync loops')
  assert.match(source,/if\(peerProtocolVersions\.get\(peerId\)!==GAME_PROTOCOL_VERSION\)return false/,'a checkpoint must not be sent before protocol compatibility is established')
  assert.match(source,/checkpoint\?\.version!==GAME_PROTOCOL_VERSION/,'clients must explain and close when an authority sends an incompatible checkpoint')
  const network=await readFile(new URL('../src/v2/network.ts',import.meta.url),'utf8')
  assert.match(network,/type:'protocol-rejected',message:copy[\s\S]{0,180}type:'reject-peer'/,'the host should notify over the data channel and free the signaling seat when possible')
  assert.match(source,/p\.type==='protocol-rejected'&&network\.role==='guest'[\s\S]{0,240}network\.close\(\)/,'a guest must show the compatibility reason and stop the stale connection')
})

test('戰爭迷霧只顯示友軍視野範圍內的敵人', () => {
  const g = new RTSGame('jianguo')
  assert.equal(g.isVisible(0, MAPS.strait.starts2[1]), false)
  const scout=g.units.find(u => u.team === 0 && u.type === 'worker')
  scout.x=MAPS.strait.starts2[1].x-80
  scout.y=MAPS.strait.starts2[1].y
  assert.equal(g.isVisible(0, MAPS.strait.starts2[1]), true)
})

test('真實核爆傷害會產生不含位置的建築 tombstone 並送入逐席快照',()=>{
  const game=new RTSGame('jianguo','guoyu',false,8,[],[0,0,0,1,1,1,2,2],'strait','easy',true),site={x:WORLD.width-120,y:WORLD.height-120},building=game.spawnBuilding(4,'house',site.x,site.y,true)
  assert.equal(game.isVisible(0,building),false,'the attacking seat must not already see the remote target')
  const bomber=game.spawnUnit(0,'b2',site.x,site.y)
  bomber.nuclearBombLoaded=true
  game.damage(bomber,bomber.hp+1,'interceptor',4)
  assert.equal(building.hp,0,'the real nuclear blast path should destroy the hidden building')
  assert.ok(game.nuclearDestroyedBuildingIds.includes(building.id),'the real explosion must record an opaque building tombstone')
  const attacker=game.checkpointFor(0),enemy=game.checkpointFor(4)
  assert.equal(attacker.state.buildings.some(value=>value.id===building.id),false,'the attacker checkpoint must not disclose the hidden building location')
  assert.ok(attacker.state.nuclearDestroyedBuildingIds?.includes(building.id),'the attacker still needs the opaque ID to clear stale fog memory')
  assert.ok(enemy.state.buildings.some(value=>value.id===building.id),'the owner checkpoint should retain its own destroyed building state')
  const restored=new RTSGame('jianguo','guoyu',false,8,[],[0,0,0,1,1,1,2,2],'strait','easy',true)
  assert.equal(restored.restoreCheckpoint(attacker),true,'the per-seat checkpoint containing the real blast tombstone should restore')
  assert.ok(restored.nuclearDestroyedBuildingIds.includes(building.id),'the tombstone must survive reconnect/checkpoint restore')
})

test('核爆建築 tombstone 可經 checkpoint 差量新增與清除',()=>{
  const game=new RTSGame('jianguo'),baseline=game.checkpointFor(0),marked=structuredClone(baseline)
  marked.state.nuclearDestroyedBuildingIds=[42]
  marked.hash=checkpointHash(marked.state)
  const added=checkpointTransfer(baseline,marked)
  assert.equal(added?.kind,'delta','adding an opaque nuclear tombstone should stay on the incremental checkpoint path')
  assert.deepEqual(added.delta.fields.nuclearDestroyedBuildingIds,[42],'the delta should carry only the opaque building ID')
  const reconstructed=applyCheckpointDelta(baseline,added.delta)
  assert.deepEqual(reconstructed,marked,'the guest checkpoint base should reconstruct the new tombstone exactly')
  const cleared=structuredClone(marked)
  delete cleared.state.nuclearDestroyedBuildingIds
  cleared.hash=checkpointHash(cleared.state)
  const removed=checkpointTransfer(marked,cleared)
  assert.equal(removed?.kind,'delta','clearing the last opaque tombstone should also stay incremental')
  assert.deepEqual(removed.delta.fields.nuclearDestroyedBuildingIds,[],'the clearing delta should encode the omitted optional array as empty')
  assert.deepEqual(applyCheckpointDelta(marked,removed.delta),cleared,'the guest should remove the cleared tombstone field and match the host hash')
})

test('核爆方的分席快照保留穿霧核爆特效但不揭露爆心附近敵軍',async()=>{
  const game=new RTSGame('jianguo','guoyu',false,8,[],[0,0,0,1,1,1,2,2],'strait','easy',true)
  const site={x:WORLD.width/2,y:WORLD.height/2}
  const hiddenEnemy=game.spawnUnit(6,'infantry',site.x,site.y),rememberedBuilding=game.spawnBuilding(3,'house',site.x+80,site.y,true)
  rememberedBuilding.hp=0;game.buildings=game.buildings.filter(building=>building.id!==rememberedBuilding.id)
  for(let seat=0;seat<6;seat++)assert.equal(game.isVisible(seat,site),false,`seat ${seat} must not have vision at the remote blast site before the nuclear effect`)
  const renderSource=await readFile(new URL('../src/v2/render.ts',import.meta.url),'utf8')
  assert.match(renderSource,/this\.drawFogMaskedFalloutFields\(game,true,nuclearShake\)/,'temporary ground impact art must use the full visibility mask, not reveal the fogged blast site')
  assert.match(renderSource,/this\.drawFogMaskedFalloutFields\(game,false,nuclearShake\)/,'permanent fallout art must use the full visibility mask after the blast animation ends')
  game.effects.push({x:site.x,y:site.y,type:'blast',time:NUCLEAR_BLAST_DURATION_SECONDS,maxTime:NUCLEAR_BLAST_DURATION_SECONDS,color:'#fff4cb',size:480,nuclearTeam:0})
  game.effects.push({x:site.x,y:site.y,type:'dust',time:5,maxTime:5,color:'#493a34',size:330,nuclearTeam:0})
  game.nuclearShockZones.push({x:site.x,y:site.y,radius:NUCLEAR_SHOCK_RADIUS,remaining:NUCLEAR_SHOCK_DURATION,duration:NUCLEAR_SHOCK_DURATION,sourceTeam:0,knownTo:[3]})
  game.falloutZones.push({x:site.x,y:site.y,radius:NUCLEAR_FALLOUT_RADIUS,sourceTeam:0,knownTo:[3]})
  game.nuclearQuakePulses.push(game.time)
  game.nuclearDestroyedBuildingIds.push(rememberedBuilding.id)
  const seatViews=Array.from({length:8},(_,seat)=>game.checkpointFor(seat)),attackerView=seatViews[0]
  assert.ok(attackerView.state.effects.some(effect=>effect.type==='blast'&&effect.nuclearTeam===0),'the attacking side should receive its nuclear effect through fog')
  assert.equal(attackerView.state.units.some(unit=>unit.id===hiddenEnemy.id),false,'the nuclear effect must not reveal an enemy unit')
  for(let seat=0;seat<3;seat++)assert.ok(seatViews[seat].state.effects.some(effect=>effect.type==='blast'&&effect.nuclearTeam===0),`attacking-alliance seat ${seat} should receive the hidden blast`)
  for(let seat=3;seat<8;seat++){
    const hasVisibleBlast=seatViews[seat].state.effects.some(effect=>effect.type==='blast'&&effect.nuclearTeam===0)
    assert.equal(hasVisibleBlast,seat>=6,seat>=6?`seat ${seat} owns vision at the blast site and should receive the visibly observed blast`:`non-attacking seat ${seat} without vision must not receive the hidden blast`)
  }
  for(const [seat,view] of seatViews.entries()){
    if(seat<6)assert.equal(view.state.units.some(unit=>unit.id===hiddenEnemy.id),false,`non-owning seat ${seat} must not learn the hidden unit location from nuclear presentation`)
    assert.deepEqual(view.state.nuclearQuakePulses,[game.time],`seat ${seat} should receive the same location-free global quake pulse`)
    assert.ok(view.state.nuclearDestroyedBuildingIds?.includes(rememberedBuilding.id),`seat ${seat} should receive the opaque tombstone needed to erase remembered nuclear casualties`)
    const hasBlastZone=(view.state.nuclearShockZones??[]).some(zone=>zone.x===site.x&&zone.y===site.y),hasFallout=(view.state.falloutZones??[]).some(zone=>zone.x===site.x&&zone.y===site.y),mayKnowBlastCoordinates=seat<6||game.isVisible(seat,site)
    assert.equal(hasBlastZone,mayKnowBlastCoordinates,`only launch allies, the warned target alliance, or seats that can see the blast may receive its coordinates (seat ${seat})`)
    assert.equal(hasFallout,mayKnowBlastCoordinates,`only launch allies, the warned target alliance, or seats that can see the blast may receive fallout coordinates (seat ${seat})`)
  }
  const renderer=await readFile(new URL('../src/v2/render.ts',import.meta.url),'utf8')
  assert.match(renderer,/nuclearDestroyedIds\.has\(id\)/,'building-memory cleanup should use opaque nuclear destruction tombstones after the area geometry is fog-filtered')
  const restored=new RTSGame('jianguo','guoyu',false,8,[],[0,0,0,1,1,1,2,2],'strait','easy',true)
  assert.equal(restored.restoreCheckpoint(attackerView),true,'the team-scoped nuclear overlay should survive checkpoint restore')
  assert.ok(restored.effects.some(effect=>effect.type==='blast'&&effect.nuclearTeam===0),'restored attacker snapshot should retain nuclear ownership')
  assert.deepEqual(restored.nuclearQuakePulses,[game.time],'checkpoint restore should preserve the position-free quake clock')
  assert.deepEqual(restored.nuclearDestroyedBuildingIds,[rememberedBuilding.id],'checkpoint restore should preserve opaque building tombstones')
  for(let tick=0;tick<46;tick++)game.update(.1)
  assert.ok(game.checkpointFor(0).state.effects.some(effect=>effect.type==='blast'&&effect.nuclearTeam===0),'the attacking side should still receive the blast after 4.6 seconds')
  for(let tick=0;tick<6;tick++)game.update(.1)
  assert.equal(game.checkpointFor(0).state.effects.some(effect=>effect.type==='dust'&&effect.nuclearTeam===0),false,'the shorter dust effect should end before the main blast')
  assert.ok(game.checkpointFor(0).state.effects.some(effect=>effect.type==='blast'&&effect.nuclearTeam===0),'the main nuclear presentation should continue after the dust fades')
  for(let tick=0;tick<63;tick++)game.update(.1)
  assert.ok(game.checkpointFor(0).state.effects.some(effect=>effect.type==='blast'&&effect.nuclearTeam===0),'the main blast should remain visible through 11.5 seconds')
  for(let tick=0;tick<7;tick++)game.update(.1)
  assert.equal(game.checkpointFor(0).state.effects.some(effect=>effect.type==='blast'&&effect.nuclearTeam===0),false,'the nuclear blast should be removed after its full twelve-second lifetime')
})

test('已摧毀前哨不再提供視野、建築領土或資源交付',()=>{
  const g=new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles')
  const island=MAPS.isles.islands[2],ruin=g.spawnBuilding(0,'outpost',island.x,island.y,true)
  ruin.hp=0
  const site={x:island.x+200,y:island.y}
  assert.equal(landRegionAt('isles',site.x,site.y),2,'the scenario site must remain on the remote island')
  assert.equal(g.isVisible(0,site),false,'a destroyed outpost must not reveal the island')
  const worker=g.units.find(unit=>unit.team===0&&unit.type==='worker')
  assert.ok(worker)
  worker.x=site.x;worker.y=site.y
  assert.equal(g.nearestResourceDepot(worker),undefined,'a destroyed outpost must not receive gathered resources')
  assert.match(g.buildFailureReason('house',site.x,site.y,0,[worker.id]),/位置超出我方領土範圍/,'a destroyed outpost must not grant build territory')
})

test('V2 checkpoint 保存並還原不同地圖預設', () => {
  const g = new RTSGame('guoyu', 'jianguo', false, 4, [], undefined, 'isles')
  assert.equal(g.mapId, 'isles')
  assert.equal(g.buildings.filter(b => b.type === 'hq').every(b => isLandAt('isles',b.x,b.y)), true)
  const restored = new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(JSON.parse(JSON.stringify(g.checkpoint()))), true)
  assert.equal(restored.mapId, 'isles')
  assert.deepEqual(restored.nodes.map(n => [n.x, n.y]), g.nodes.map(n => [n.x, n.y]))
})

test('三張地圖的海岸線、陸地邊界、港口與海軍航道使用一致地形規則', () => {
  assert.notEqual(coastlineAt('strait', 400), coastlineAt('lowland', 400))
  assert.notEqual(coastlineAt('strait', 1100), coastlineAt('isles', 1100))
  for (const mapId of ['strait', 'lowland', 'isles']) {
    const g = new RTSGame('guoyu', 'jianguo', false, 2, [], undefined, mapId)
    for (const hq of g.buildings.filter(b => b.type === 'hq')) assert.ok(isLandAt(mapId,hq.x,hq.y), `${mapId}: HQ is not on land`)
    const worker = g.units.find(u => u.team === 0 && u.type === 'worker')
    const target = mapId==='isles'?{x:1100,y:700}:{x:1100,y:coastlineAt(mapId,1100)+260}
    g.command(target.x,target.y,0,[worker.id])
    for (let i = 0; i < 360; i++) g.update(.1)
    assert.ok(isLandAt(mapId,worker.x,worker.y)&&coastDistance(mapId,worker.x,worker.y)>=36.9, `${mapId}: land unit crossed the coast`)
    g.era[0] = 2
    const dockX = 500, dockId = 9000
    g.buildings.push({ id: dockId, type: 'dock', team: 0, x: dockX, y: coastlineAt(mapId, dockX), hp: 390, maxHp: 390, progress: 1, queue: [] })
    assert.equal(g.train('warship', 0), true)
    for (let i = 0; i < 181; i++) g.update(.05)
    const warship = g.units.find(u => u.team === 0 && u.type === 'warship')
    assert.ok(warship, `${mapId}: dock did not launch a warship`)
    assert.ok(!isLandAt(mapId,warship.x,warship.y)&&coastDistance(mapId,warship.x,warship.y)>=34.9, `${mapId}: ship spawned on land`)
    const shipTarget=mapId==='isles'?{x:1100,y:700}:{x:1600,y:coastlineAt(mapId,1600)+220}
    g.command(shipTarget.x,shipTarget.y,0,[warship.id])
    for (let i = 0; i < 360; i++) g.update(.1)
    assert.ok(!isLandAt(mapId,warship.x,warship.y)&&coastDistance(mapId,warship.x,warship.y)>=34.9, `${mapId}: ship crossed onto land`)
  }
})

test('海峽與大陸地圖的東西出生島海岸線對稱',()=>{
  for(const map of ['strait','lowland'])for(const x of [0,100,265,420,700,1100]){
    assert.ok(Math.abs(coastlineAt(map,x)-coastlineAt(map,WORLD.width-x))<1e-9,`${map}: x=${x} 的海岸線應與鏡像位置一致`)
  }
})

test('群島岸線不再是橢圓，陸海判定與靠岸點共用自然海岸輪廓',()=>{
  const island=MAPS.isles.islands[0],samples=Array.from({length:96},(_,i)=>{
    const angle=i/96*Math.PI*2,x=island.x+Math.cos(angle)*island.rx,y=island.y+Math.sin(angle)*island.ry
    return{angle,x,y,distance:coastDistance('isles',x,y),land:isLandAt('isles',x,y)}
  })
  assert.ok(Math.max(...samples.map(sample=>sample.distance))-Math.min(...samples.map(sample=>sample.distance))>12,'同一標準橢圓半徑上的海岸距離應有明顯起伏')
  assert.ok(samples.some(sample=>sample.land)&&samples.some(sample=>!sample.land),'不規則海岸需同時形成外凸岸角與內凹海灣')
  for(const sample of samples.filter((_,i)=>i%12===0)){
    const shore=coastalPoint('isles',{x:sample.x,y:sample.y},'land',60),sea=coastalPoint('isles',{x:sample.x,y:sample.y},'sea',60)
    assert.ok(isLandAt('isles',shore.x,shore.y)&&coastDistance('isles',shore.x,shore.y)>=59,`登陸點應在海岸內側：${sample.angle}`)
    assert.ok(!isLandAt('isles',sea.x,sea.y)&&coastDistance('isles',sea.x,sea.y)>=59,`船隻目標應在海岸外側：${sample.angle}`)
  }
})

test('群島軍運登陸點鎖定指定島岸且符合實際陸海淨距',()=>{
  for(let region=0;region<MAPS.isles.islands.length;region++){
    for(let towardRegion=0;towardRegion<MAPS.isles.islands.length;towardRegion++){
      if(region===towardRegion)continue
      const toward=MAPS.isles.islands[towardRegion]
      const landing=coastalPointForIsland('isles',region,toward,'land',80)
      const transportClearance=60,offshore=coastalPointForIsland('isles',region,toward,'sea',transportClearance)
      assert.ok(landing,`${region}→${towardRegion}: 應找到指定島可步行登陸點`)
      assert.equal(landRegionAt('isles',landing.x,landing.y),region,`${region}→${towardRegion}: 登陸點不得吸附至另一座島`)
      assert.ok(coastDistance('isles',landing.x,landing.y)>=79.9,`${region}→${towardRegion}: 陸上登陸點需保有 80 單位實際淨距`)
      assert.ok(offshore,`${region}→${towardRegion}: 應找到指定島外海航點`)
      assert.equal(isLandAt('isles',offshore.x,offshore.y),false,`${region}→${towardRegion}: 外海航點不得落在陸地`)
      assert.ok(coastDistance('isles',offshore.x,offshore.y)>=transportClearance-.1,`${region}→${towardRegion}: 外海航點需符合運輸船淨距`)
    }
  }
})

test('海峽與大陸地圖的資源點沿東西出生點鏡像配置',()=>{
  for(const map of ['strait','lowland']){
    const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,map)
    for(const type of ['food','wood','stone','metal','fuel']){
      const points=game.nodes.filter(node=>node.type===type).map(node=>`${node.x.toFixed(6)},${node.y.toFixed(6)},${node.amount}`).sort()
      const mirrored=game.nodes.filter(node=>node.type===type).map(node=>`${(WORLD.width-node.x).toFixed(6)},${node.y.toFixed(6)},${node.amount}`).sort()
      assert.deepEqual(points,mirrored,`${map}: ${type} 資源必須鏡像，避免出生席位資源差`)
    }
  }
})

test('四至八席大陸戰局每個出生點都有等量、鏡像且位於陸地的五種資源',()=>{
  const expected={food:1000,wood:1275,stone:700,metal:700,fuel:587.5}
  for(const map of ['strait','lowland'])for(const count of [4,6,8]){
    const game=new RTSGame('jianguo','guoyu',false,count,[],undefined,map)
    const starts=count===4?MAPS[map].starts4:MAPS[map].starts8.slice(0,count)
    for(let team=0;team<count;team++){
      const site=game.nodes.filter(node=>node.starterFor===team)
      assert.deepEqual(Object.fromEntries(Object.keys(expected).map(type=>[type,site.filter(node=>node.type===type).reduce((sum,node)=>sum+node.amount,0)])),expected,`${map}/${count}: 席位 ${team+1} 的資源儲量應相同`)
      assert.ok(site.every(node=>isLandAt(map,node.x,node.y)&&coastDistance(map,node.x,node.y)>=45),`${map}/${count}: 資源景點必須落在可採集陸地`)
      assert.ok(site.every(node=>Math.hypot(node.x-starts[team].x,node.y-starts[team].y)<=500),`${map}/${count}: 起始資源應在合理步行範圍內`)
      if(team%2===0&&team+1<count){
        const reflected=site.map(node=>`${(WORLD.width-node.x).toFixed(4)},${node.y.toFixed(4)},${node.type},${node.amount}`).sort()
        const east=game.nodes.filter(node=>node.starterFor===team+1).map(node=>`${node.x.toFixed(4)},${node.y.toFixed(4)},${node.type},${node.amount}`).sort()
        assert.deepEqual(reflected,east,`${map}/${count}: 左右出生資源景點應自然鏡像`)
      }
    }
  }
  for(const count of [4,8]){
    const game=new RTSGame('jianguo','guoyu',false,count,[],undefined,'isles')
    const islandTotals=Array.from({length:4},(_,region)=>Object.fromEntries(Object.keys(expected).map(type=>[type,game.nodes.filter(node=>node.type===type&&landRegionAt('isles',node.x,node.y)===region).reduce((sum,node)=>sum+node.amount,0)])))
    for(const totals of islandTotals.slice(1))assert.deepEqual(totals,islandTotals[0],`群島 ${count} 席戰局每座島的資源總量必須相同`)
  }
})

test('V2 模擬可建立四隊 FFA 並以最後存活主城判勝', () => {
  const g = new RTSGame('guoyu', 'shiyou', false, 4)
  assert.equal(g.factions.length, 4)
  assert.equal(g.wallets.length, 4)
  assert.equal(g.buildings.filter(b => b.type === 'hq').length, 4)
  const resumed = new RTSGame('jianguo')
  assert.equal(resumed.restoreCheckpoint(JSON.parse(JSON.stringify(g.checkpoint()))), true)
  assert.equal(resumed.factions.length, 4)
  for (const b of g.buildings.filter(b => b.type === 'hq' && b.team !== 0)) b.hp = 0
  g.update(.05)
  assert.equal(g.winner, 0)
  assert.equal(g.units.some(u => u.team !== 0), false)
})

test('V2 可建立八席並驗證跨地圖起點、checkpoint 與 4v4 勝負',()=>{
  for(const map of ['strait','lowland','isles']){
    const g=new RTSGame('jianguo','guoyu',false,8,[],undefined,map)
    assert.equal(g.factions.length,8)
    const hqs=g.buildings.filter(building=>building.type==='hq')
    assert.equal(hqs.length,8)
    assert.ok(hqs.every(building=>isLandAt(map,building.x,building.y)),`${map}: 八席主城都要落在陸地`)
    const copy=new RTSGame('jianguo','guoyu',false,8,[],undefined,map)
    assert.equal(copy.restoreCheckpoint(g.checkpointFor(7)),true,`${map}: 第八席 checkpoint 應可還原`)
    assert.equal(copy.factions.length,8)
  }
  const g=new RTSGame('jianguo','guoyu',false,8,[],[0,0,0,0,1,1,1,1],'isles')
  for(const hq of g.buildings.filter(building=>building.type==='hq'&&building.team>=4))hq.hp=0
  g.update(.05)
  assert.equal(g.winner,0,'4v4 中一方四座主城全毀後由另一聯盟獲勝')
})

test('四席 2v2 聯盟共享視野、不會攻擊隊友且以存活聯盟判勝', () => {
  const g = new RTSGame('guoyu', 'shiyou', false, 4, [], [0, 1, 1, 0])
  assert.equal(g.isAlly(0, 3), true)
  assert.equal(g.isAlly(1, 2), true)
  assert.equal(g.isAlly(0, 1), false)
  const teammate = g.units.find(u => u.team === 3 && u.type === 'infantry')
  const own = g.units.find(u => u.team === 0 && u.type === 'infantry')
  teammate.x = 520; teammate.y = 500
  assert.equal(g.isVisible(0, teammate), true)
  g.command(teammate.x, teammate.y, 0, [own.id])
  assert.equal(own.targetId, null)

  const saved = JSON.parse(JSON.stringify(g.checkpoint()))
  const restored = new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(saved), true)
  assert.deepEqual(restored.alliances, [0, 1, 1, 0])

  for (const hq of g.buildings.filter(b => b.type === 'hq' && (b.team === 1 || b.team === 2))) hq.hp = 0
  g.update(.05)
  assert.equal(g.didWin(0), true)
  assert.equal(g.didWin(3), true)
  assert.equal(g.didWin(1), false)
  assert.equal(g.didWin(2), false)
})

test('六席 3v3 聯盟共享視野並以整隊存活判勝', () => {
  const alliances = [0, 0, 0, 1, 1, 1]
  const g = new RTSGame('jianguo', 'guoyu', false, 6, [], alliances)
  assert.equal(g.factions.length, 6)
  assert.equal(g.isAlly(0, 2), true)
  assert.equal(g.isAlly(3, 5), true)
  assert.equal(g.isAlly(0, 3), false)
  const enemy = g.units.find(unit => unit.team === 5 && unit.type === 'infantry')
  enemy.x = 520; enemy.y = 500
  assert.equal(g.isVisible(3, enemy), true)
  for (const hq of g.buildings.filter(building => building.type === 'hq' && building.team < 3)) hq.hp = 0
  g.update(.05)
  assert.equal(g.didWin(3), true)
  assert.equal(g.didWin(5), true)
  assert.equal(g.didWin(0), false)
})

test('戰鬥命中建立會同步的傷害數字提示', () => {
  const g = new RTSGame('jianguo')
  const victim = g.units.find(u => u.team === 1 && u.type === 'infantry')
  victim.x = 450; victim.y = 730
  const before = victim.hp
  g.damage(victim, 22, 'infantry', 0)
  assert.equal(victim.hp, before - 22)
  assert.equal(g.events.at(-1)?.unitType,'infantry','命中事件要保留來源兵種，讓音效可依兵種區分')
  assert.equal(g.effects.some(effect => effect.type === 'damage' && effect.label === '-22'), true)
  const clientView = g.checkpointFor(0)
  assert.equal(clientView.state.effects.some(effect => effect.type === 'damage' && effect.label === '-22'), true)
})

test('2v2 任一隊友投降會使整個聯盟失去主城並判定另一隊勝利', () => {
  const g = new RTSGame('jianguo', 'guoyu', false, 4, [], [0, 1, 1, 0])
  assert.equal(g.surrender(1), true)
  g.update(.05)
  assert.equal(g.didWin(0), true)
  assert.equal(g.didWin(3), true)
  assert.equal(g.winner, 0)
  assert.equal(g.surrender(1), false)
})

test('研究、時代升級及訓練均需時間，未完成進度可存檔與同步',()=>{
  const game=new RTSGame('jianguo','guoyu',false)
  game.wallets[0].food=1000
  assert.equal(game.train('infantry',0),true)
  assert.equal(game.research('logistics',0),true)
  assert.equal(game.researchQueue[0].remaining,8)
  assert.equal(game.hasTech(0,'logistics'),false)
  game.update(2)
  assert.ok(game.buildings.find(building=>building.team===0&&building.type==='barracks').queue[0].remaining<5)
  assert.ok(game.researchQueue[0].remaining<8)
  assert.equal(game.advance(),true,'科技研究與時代升級應能並行')
  assert.equal(game.eraQueue[0]?.target,1)
  assert.equal(game.researchQueue[0]?.tech,'logistics','時代升級不應取消進行中的研究')
  const saved=new RTSGame('jianguo')
  assert.equal(saved.restoreCheckpoint(game.checkpoint()),true)
  assert.equal(saved.researchQueue[0].tech,'logistics')
  assert.equal(saved.researchQueue[0].remaining,game.researchQueue[0].remaining)
  const syncedTrainingRemaining=saved.buildings.find(building=>building.team===0&&building.type==='barracks').queue[0].remaining
  assert.equal(syncedTrainingRemaining,game.buildings.find(building=>building.team===0&&building.type==='barracks').queue[0].remaining)
  finishResearch(saved)
  assert.equal(saved.hasTech(0,'logistics'),true)
  assert.ok(saved.units.some(unit=>unit.team===0&&unit.type==='infantry'),'the queued unit should spawn only after its production timer')
  const eraGame=new RTSGame('jianguo')
  assert.equal(eraGame.advance(),true)
  assert.equal(eraGame.era[0],0)
  eraGame.update(2)
  assert.ok(eraGame.eraQueue[0].remaining<14)
  finishEra(eraGame)
  assert.equal(eraGame.era[0],1)
})

test('時代升級已開始後仍可另開研究，兩條佇列各自推進並同步',()=>{
  const game=new RTSGame('jianguo','guoyu',false)
  game.wallets[0]={food:2000,wood:2000,stone:2000,metal:2000,fuel:2000}
  assert.equal(game.advance(),true)
  assert.equal(game.research('logistics',0),true,'已支付的時代升級不應封鎖獨立研究佇列')
  const eraRemaining=game.eraQueue[0].remaining,researchRemaining=game.researchQueue[0].remaining
  game.update(1)
  assert.ok(game.eraQueue[0].remaining<eraRemaining)
  assert.ok(game.researchQueue[0].remaining<researchRemaining)
  const restored=new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(game.checkpoint()),true)
  assert.ok(restored.eraQueue[0]&&restored.researchQueue[0],'checkpoint 應保留同時執行的時代與研究工作')
})

test('AI 在時代升級進行中會排入合格研究',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'lowland','standard')
  game.time=100
  game.wallets[1]={food:2000,wood:2000,stone:2000,metal:2000,fuel:2000}
  game.aiTurn(1)
  assert.equal(game.eraQueue[1]?.target,1)
  assert.equal(game.researchQueue[1]?.tech,'logistics','AI 不應等時代升級完成才開始目前時代可研究的科技')
})

test('研發需符合時代、建築與資源，效果和 checkpoint 會同步', () => {
  const g = new RTSGame('jianguo', 'guoyu', false)
  assert.equal(g.research('logistics', 0), true)
  assert.equal(g.hasTech(0, 'logistics'), false, 'technology effects should wait for the research timer')
  finishResearch(g)
  assert.equal(g.hasTech(0, 'logistics'), true)
  assert.equal(g.research('logistics', 0), false)
  assert.equal(g.research('weapons', 0), false)
  g.era[0] = 1
  g.buildings.push({ id: 9000, type: 'barracks', team: 0, x: 600, y: 700, hp: 430, maxHp: 430, progress: 1, queue: [] })
  assert.equal(g.research('weapons', 0), true)
  finishResearch(g)
  const victim = g.units.find(u => u.team === 1 && u.type === 'infantry')
  const before = victim.hp
  g.damage(victim, 20, 'infantry', 0)
  assert.equal(victim.hp, before - 23)
  const restored = new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(JSON.parse(JSON.stringify(g.checkpoint()))), true)
  assert.deepEqual(restored.technologies[0], ['logistics', 'weapons'])
  assert.equal(restored.stateHash(), g.stateHash())
})

test('堡壘科技降低建築承傷且科技不可隔著多人視野洩漏', () => {
  const g = new RTSGame('jianguo', 'guoyu', false, 2)
  g.era[1] = 1
  g.buildings.push({ id: 9001, type: 'hq', team: 1, x: 1900, y: 730, hp: 1200, maxHp: 1200, progress: 1, queue: [] })
  assert.equal(g.research('fortress', 1), true)
  finishResearch(g,1)
  const hq = g.buildings.find(b => b.id === 9001)
  g.damage(hq, 100, 'infantry', 0)
  assert.equal(hq.hp, 1115)
  assert.deepEqual(g.checkpointFor(0).state.technologies[1], [])
  assert.deepEqual(g.checkpointFor(1).state.technologies[1], ['fortress'])
})

test('自動接戰會優先追擊有效克制目標，而非永遠追最近單位', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  // Regular acquisition runs on tick multiples of four. Advance the empty
  // match first so all three test units are compared at their declared spawn
  // positions, before an idle aircraft has begun its hold orbit.
  game.units=[]
  for(let i=0;i<3;i++)game.update(.05)
  const interceptor = game.spawnUnit(0, 'interceptor', 1000, 500)
  const nearbyInfantry = game.spawnUnit(1, 'infantry', 1150, 500)
  const counteredBomber = game.spawnUnit(1, 'bomber', 1200, 500)
  game.units = [interceptor, nearbyInfantry, counteredBomber]
  game.update(.05)
  assert.equal(interceptor.targetId, counteredBomber.id, '截擊機應按兵種相剋係數選擇轟炸機作目標')
  assert.notEqual(interceptor.targetId, nearbyInfantry.id, '較近的步兵不應使截擊機放棄射程內的優先空中目標')
})

test('兵種相剋規則表支援步弓騎、攻城、海空與防空塔反制', () => {
  assert.equal(COUNTERS.archer.infantry, 1.35)
  assert.equal(COUNTERS.cavalry.archer, 1.45)
  assert.equal(COUNTERS.cannon.hq, 1.8)
  assert.equal(COUNTERS.bomber.warship, 1.25)
  assert.equal(COUNTERS.destroyer.interceptor,1.3)
  assert.equal(COUNTERS.destroyer.bomber,1.5)
  assert.equal(COUNTERS.bomber.destroyer,1.4)
  assert.equal(COUNTERS.tower.aircraft, 1.5)
  assert.equal(COUNTERS.aircraft.tower, .45)
  const g = new RTSGame('jianguo', 'guoyu', false)
  const infantry = g.units.find(u => u.team === 1 && u.type === 'infantry')
  const before = infantry.hp
  g.damage(infantry, 20, 'archer', 0)
  assert.equal(infantry.hp, before - 27)
  const base = g.buildings.find(b => b.team === 1 && b.type === 'hq')
  const baseBefore = base.hp
  g.damage(base, 20, 'cannon', 0)
  assert.equal(base.hp, baseBefore - 36)
})

test('三勢力可研發專屬戰術，並影響步兵防禦、騎兵機動與偵察視野', () => {
  const stocked = faction => {
    const game = new RTSGame(faction, 'jianguo', false)
    game.wallets[0] = { food: 9999, wood: 9999, stone: 9999, metal: 9999, fuel: 9999 }
    return game
  }

  const jianguo = stocked('jianguo')
  jianguo.era[0] = 1
  jianguo.buildings.push({ id: 9100, type: 'barracks', team: 0, x: 500, y: 500, hp: 430, maxHp: 430, progress: 1, queue: [] })
  assert.equal(jianguo.research('ironwall', 0), true)
  finishResearch(jianguo)
  assert.equal(jianguo.research('swiftcavalry', 0), false)
  const guard = { id: 9101, type: 'infantry', team: 0, x: 700, y: 700, hp: 115, maxHp: 115, target: null, targetId: null, harvestId: null, attackTimer: 0, carrying: 0, carryResource: null, embarkedOn: null, boardTargetId: null }
  jianguo.units.push(guard)
  jianguo.damage(guard, 100, 'archer', 1)
  assert.equal(guard.hp, 7, '鐵壁衛隊步兵應承受 20% 減傷')

  const guoyu = stocked('guoyu')
  guoyu.era[0] = 1
  guoyu.buildings.push({ id: 9200, type: 'stable', team: 0, x: 500, y: 500, hp: 420, maxHp: 420, progress: 1, queue: [] })
  assert.equal(guoyu.research('swiftcavalry', 0), true)
  finishResearch(guoyu)
  const rider = { id: 9201, type: 'cavalry', team: 0, x: 900, y: 500, hp: 170, maxHp: 170, target: null, targetId: null, harvestId: null, attackTimer: 0, carrying: 0, carryResource: null, embarkedOn: null, boardTargetId: null }
  guoyu.units.push(rider)
  guoyu.command(1200, 500, 0, [rider.id])
  guoyu.update(.05)
  guoyu.drainEvents()
  assert.ok(rider.x - 900 > 10, '疾風騎隊應比基礎騎兵更快移動')

  const shiyou = stocked('shiyou')
  shiyou.era[0] = 2
  shiyou.buildings.push({ id: 9300, type: 'dock', team: 0, x: 1000, y: 500, hp: 390, maxHp: 390, progress: 1, queue: [] })
  const scout = { id: 9301, type: 'aircraft', team: 0, x: 1000, y: 500, hp: 125, maxHp: 125, target: null, targetId: null, harvestId: null, attackTimer: 0, carrying: 0, carryResource: null, embarkedOn: null, boardTargetId: null }
  shiyou.units.push(scout)
  const interceptor = { id: 9302, type: 'interceptor', team: 0, x: 1500, y: 500, hp: 145, maxHp: 145, target: null, targetId: 9303, harvestId: null, attackTimer: 0, carrying: 0, carryResource: null, embarkedOn: null, boardTargetId: null }
  const enemy = { id: 9303, type: 'infantry', team: 1, x: 1760, y: 500, hp: 115, maxHp: 115, target: null, targetId: null, harvestId: null, attackTimer: 0, carrying: 0, carryResource: null, embarkedOn: null, boardTargetId: null }
  shiyou.units.push(interceptor, enemy)
  const distant = { x: 1000, y: 1120 }
  assert.equal(shiyou.isVisible(0, distant), false)
  assert.equal(shiyou.research('tidewing', 0), true)
  finishResearch(shiyou)
  scout.x=1000;scout.y=500
  assert.equal(shiyou.isVisible(0, distant), true, '潮翼偵察應提升偵察機視野')
  interceptor.x=1500; interceptor.y=500; interceptor.hp=UNIT.interceptor.hp; interceptor.maxHp=UNIT.interceptor.hp; interceptor.targetId=enemy.id; interceptor.attackTimer=0; enemy.x=1760; enemy.y=500; enemy.hp=UNIT.infantry.hp
  if(!shiyou.units.includes(enemy))shiyou.units.push(enemy)
  if(!shiyou.units.includes(interceptor))shiyou.units.push(interceptor)
  shiyou.update(.05)
  shiyou.drainEvents()
  assert.ok(shiyou.projectiles.some(projectile => projectile.type === 'interceptor'), '潮翼協同應讓截擊機更早進入有效射程')
})

test('戰局重播可從初始 checkpoint 重演玩家指令並核對最終狀態雜湊', () => {
  const source = new RTSGame('guoyu', 'jianguo', false)
  assert.equal(source.train('infantry', 0), true)
  assert.equal(source.research('logistics', 0), true)
  const worker = source.units.find(u => u.team === 0 && u.type === 'worker')
  const node = source.nodes.find(n => n.type === 'food')
  source.select(worker.x, worker.y, false, 0)
  source.command(node.x, node.y, 0, [worker.id])
  for (let i = 0; i < 120; i++) { source.update(.05); source.drainEvents() }
  const data = source.replayData()
  assert.equal(data.actions.length, 3)
  const playback = loadReplay(JSON.parse(JSON.stringify(data)))
  assert.ok(playback)
  for (let i = 0; i < 130 && !playback.replayComplete; i++) { playback.update(.05); playback.drainEvents() }
  assert.equal(playback.replayComplete, true)
  assert.equal(playback.replayVerified, true)
  assert.equal(playback.stateHash(), source.stateHash(),'verified replay playback must end at the recorded source state')
  assert.equal(loadReplay({ ...data, finalHash: '00000000' })?.replayVerified, null)
  assert.equal(loadReplay({ ...data, actions: [{ kind: 'surrender', team: 9, tick: 0 }] }), null)
  for (const action of [
    { kind: 'train', unit: 'constructor' },
    { kind: 'build', building: 'constructor', x: 500, y: 500, ids: [] },
    { kind: 'research', tech: 'constructor' }
  ]) assert.equal(loadReplay({ ...data, actions: [{ ...action, tick: 0, team: 0 }] }), null, `${action.kind} must reject prototype property names`)
  const invalidQueue=JSON.parse(JSON.stringify(data))
  invalidQueue.initial.state.researchQueue[0]={tech:'constructor',remaining:1,total:2}
  invalidQueue.initial.hash=checkpointHash(invalidQueue.initial.state)
  assert.equal(loadReplay(invalidQueue),null,'checkpoint research queue must reject prototype property names even with a matching hash')
})

test('單人重播可反覆跳轉，並在跳至結尾後重新驗證狀態雜湊', () => {
  const source = new RTSGame('guoyu', 'jianguo', false)
  source.train('infantry', 0)
  const worker = source.units.find(u => u.team === 0 && u.type === 'worker')
  const node = source.nodes.find(n => n.type === 'wood')
  source.select(worker.x, worker.y, false, 0)
  source.command(node.x, node.y, 0, [worker.id])
  for (let i = 0; i < 160; i++) { source.update(.05); source.drainEvents() }
  const playback = loadReplay(source.replayData())
  assert.ok(playback)
  assert.equal(playback.seekReplay(80), true)
  assert.equal(playback.tick, 80)
  const at80 = playback.stateHash()
  assert.equal(playback.seekReplay(25), true)
  assert.equal(playback.tick, 25)
  assert.equal(playback.seekReplay(80), true)
  assert.equal(playback.stateHash(), at80)
  assert.equal(playback.seekReplay(160), true)
  assert.equal(playback.replayComplete, true)
  assert.equal(playback.replayVerified, true)
})

test('長重播非同步跳轉會分批讓出並可取消，後續跳轉從可信起點重算', async () => {
  const source=new RTSGame('jianguo')
  const data=source.replayData()
  data.endTick=4000
  const playback=loadReplay(data)
  assert.ok(playback)
  let checks=0
  assert.equal(await playback.seekReplayAsync(3000,()=>++checks>1,25),false)
  assert.equal(checks,2,'完成一批後必須讓取消請求有機會執行')
  assert.ok(playback.tick<3000,'取消後不可繼續消耗完整跳轉時間')
  assert.equal(await playback.seekReplayAsync(40,()=>false,8),true)
  assert.equal(playback.tick,40,'下一次跳轉應重置部分結果並精確落在新目標')
})

test('AI 自動採集、升時代與訓練指令可在重播中重現', () => {
  const source = new RTSGame('jianguo', 'guoyu', true)
  for (let i = 0; i < 180; i++) { source.update(.05); source.drainEvents() }
  const playback = loadReplay(source.replayData())
  assert.ok(playback)
  for (let i = 0; i < 190 && !playback.replayComplete; i++) { playback.update(.05); playback.drainEvents() }
  assert.equal(playback.replayComplete, true)
  assert.equal(playback.replayVerified, true)
})

test('防空洞只收容工人、提供空袭掩護並可存檔還原', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  const worker = game.units.find(unit => unit.team === 0 && unit.type === 'worker')
  const shelter = { ...game.buildings.find(building => building.team === 0 && building.type === 'hq'), id: 9999, type: 'shelter', progress: 1, queue: [] }
  game.buildings.push(shelter)
  assert.equal(game.shelterWorkers(shelter.id, [worker.id], 0), true)
  assert.equal(worker.shelteredIn, shelter.id)
  const hp = worker.hp
  game.damage(worker, 1000, 'bomber', 1)
  assert.equal(worker.hp, hp, '躲在防空洞內不受空襲直接傷害')
  assert.equal(game.select(worker.x, worker.y, false, 0), undefined)
  assert.equal(game.evacuateShelter(shelter.id, 0), true)
  assert.equal(worker.shelteredIn, undefined)
  const restored = new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(game.checkpoint()), true)
})

test('防空砲車只在現代時代可由鑄造所生產，且偏向攻擊轟炸機', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  assert.equal(UNIT['aa-vehicle'].home, 'forge')
  assert.equal(UNIT['aa-vehicle'].era, 2)
  assert.equal(COUNTERS['aa-vehicle'].bomber, 1.5)
  assert.equal(COUNTERS['aa-vehicle'].infantry, .35)
  assert.match(game.trainFailureReason('aa-vehicle'), /現代時代/)
  const restored = new RTSGame('jianguo', 'guoyu', false, 2, undefined, undefined, 'strait', 'hard')
  assert.equal(restored.restoreCheckpoint(restored.checkpoint()), true)
  assert.equal(restored.aiDifficulty, 'hard')
})

test('防空洞不保護地面部隊攻擊，敵轟炸機靠近會觸發警報', () => {
  const game = new RTSGame('jianguo', 'guoyu', false)
  const worker = game.units.find(unit => unit.team === 0 && unit.type === 'worker')
  const shelter = { ...game.buildings.find(building => building.team === 0 && building.type === 'hq'), id: 9999, type: 'shelter', progress: 1, queue: [] }
  game.buildings.push(shelter)
  assert.equal(game.shelterWorkers(shelter.id, [worker.id], 0), true)
  const hp = worker.hp
  game.damage(worker, 20, 'infantry', 1)
  assert.ok(worker.hp < hp, '地面部隊仍可傷害躲藏人員')
  const bomber = { ...worker, id: 10000, type: 'bomber', team: 1, x: worker.x + 80, y: worker.y, shelteredIn: undefined, buildingId: undefined, hp: 230, maxHp: 230 }
  game.units.push(bomber)
  game.update(.05)
  assert.ok(game.drainEvents().some(event => event.type === 'air-raid' && event.team === 0))
  assert.deepEqual(game.checkpointFor(0).state.airRaidTeams,[0],'警報狀態要同步給受威脅玩家，不洩漏其他席位')
  game.units=game.units.filter(unit=>unit.id!==bomber.id)
  for(let i=0;i<101;i++)game.update(.05)
  assert.ok(game.drainEvents().some(event=>event.type==='air-raid-clear'&&event.team===0),'威脅消失五秒後應解除警報')
})

test('各難度 AI 遭遇可見敵空軍都會按難度生產防空砲車', () => {
  for(const [difficulty,expected] of [['easy',1],['standard',2],['hard',2]]){
    const game = new RTSGame('jianguo', 'guoyu', true, 2, [1], undefined, 'strait', difficulty)
    game.era[1] = 2
    game.wallets[1] = { food: 2000, wood: 2000, stone: 2000, metal: 2000, fuel: 1000 }
    const forge = { ...game.buildings.find(building => building.team === 1 && building.type === 'range'), id: 9998, type: 'forge', progress: 1, queue: [] }
    game.buildings.push(forge)
    const base = game.units.find(unit => unit.team === 0 && unit.type === 'worker')
    game.units.push({ ...base, id: 9999, type: 'bomber', x: forge.x + 120, y: forge.y, hp: 230, maxHp: 230 })
    for(let turn=0;turn<expected;turn++)game.aiTurn(1)
    assert.equal(forge.queue.filter(item => item.type === 'aa-vehicle').length, expected, `${difficulty}: AI should scale its visible anti-air response`)
    assert.equal(game.wallets[1].metal < 2000, true, 'AI 必須支付正常單位費用')
  }
})

test('三種 AI 難度的週期決策都會輪替席位順序', () => {
  for (const [difficulty, cadence] of [['easy', 10], ['standard', 3], ['hard', 1]]) {
    const game = new RTSGame('jianguo', 'shiyou', true, 2, [0, 1], [0, 1], 'lowland', difficulty)
    const turns = []
    game.aiTurn = team => turns.push(team)
    for (let i = 0; i < Math.ceil((cadence * 4 + 1) / 0.1) && turns.length < 6; i++) game.update(0.1)
    assert.deepEqual(turns, [0, 1, 1, 0, 0, 1], `${difficulty} AI should rotate which seat acts first`)
  }
})

test('左右鏡像席位的工地施工點也必須鏡像', () => {
  const game = new RTSGame('jianguo', 'jianguo', false, 2, [], [0, 1], 'lowland')
  const sites = [
    ['farm', 241, 1202],
    ['dock', 560, coastlineAt('lowland', 560)]
  ]
  for (const [type, x, y] of sites) {
    const left = game.spawnBuilding(0, type, x, y, false)
    const right = game.spawnBuilding(1, type, WORLD.width - x, y, false)
    const leftPoint = game.constructionWorkPoint(left, 0, 1)
    const rightPoint = game.constructionWorkPoint(right, 0, 1)
    assert.ok(leftPoint && rightPoint, `${type}: 兩側都必須找得到施工點`)
    const workRadius=BUILDING[type].radius+(type==='dock'?55:30),arrivalTolerance=5
    for(const [seat,building,point] of [[0,left,leftPoint],[1,right,rightPoint]]){
      const distance=Math.hypot(point.x-building.x,point.y-building.y)
      assert.ok(distance+arrivalTolerance<=workRadius+.01,`${type} seat ${seat}: move(gap=4) 提早 5 單位回報抵達時仍須落在施工半徑內`)
    }
    assert.ok(Math.abs(WORLD.width - leftPoint.x - rightPoint.x) < 1e-7, `${type}: 右側施工點應為左側鏡像`)
    assert.ok(Math.abs(leftPoint.y - rightPoint.y) < 1e-7, `${type}: 鏡像施工點的 y 座標應相同`)
  }
})

test('AI 建築原始位置受阻時會按出生席位鏡像搜尋候選點', () => {
  const game = new RTSGame('jianguo', 'jianguo', false, 2, [], [0, 1], 'lowland')
  game.spawnBuilding(0, 'tower', 700, 1000, true)
  game.spawnBuilding(1, 'tower', WORLD.width - 700, 1000, true)
  assert.equal(game.aiBuildBuilding(0, 'farm', { x: 700, y: 1000 }), true)
  assert.equal(game.aiBuildBuilding(1, 'farm', { x: WORLD.width - 700, y: 1000 }), true)
  const farms = game.buildings.filter(building => building.type === 'farm')
  assert.equal(farms.length, 2)
  assert.ok(Math.abs(WORLD.width - farms[0].x - farms[1].x) < 1e-7, '兩側農田必須水平鏡像')
  assert.ok(Math.abs(farms[0].y - farms[1].y) < 1e-7, '兩側農田必須保持相同縱座標')
})

test('群島機場施工點必須留在主城島且避開既有建築',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles')
  const team=0,hq=game.buildings.find(building=>building.team===team&&building.type==='hq')
  assert.ok(hq)
  const region=landRegionAt('isles',hq.x,hq.y),island=MAPS.isles.islands[region]
  game.buildings=game.buildings.filter(building=>building===hq)
  const airfield=game.spawnBuilding(team,'airfield',hq.x+300,hq.y-200,false)
  let checked=0
  for(let spoke=0;spoke<32;spoke++){
    const angle=spoke*Math.PI/16
    const site=coastalPointForIsland('isles',region,{x:island.x+Math.cos(angle)*(island.rx+120),y:island.y+Math.sin(angle)*(island.ry+120)},'land',50)
    if(!site)continue
    airfield.x=site.x;airfield.y=site.y
    for(let index=0;index<3;index++){
      const point=game.constructionWorkPoint(airfield,index,3)
      if(!point)continue
      checked++
      assert.equal(landRegionAt('isles',point.x,point.y),region,'施工點不能落在另一座島，否則拓荒者無法抵達')
      const buildingDistance=Math.hypot(point.x-airfield.x,point.y-airfield.y)
      assert.ok(buildingDistance>=BUILDING.airfield.radius+25&&buildingDistance<=BUILDING.airfield.radius+30.01,'機場施工點必須位於 A* 工人淨空外緣、且仍在施工工作半徑內')
      for(const other of game.buildings)if(other.id!==airfield.id)assert.ok(Math.hypot(point.x-other.x,point.y-other.y)>=BUILDING[other.type].radius+25,'施工點不能落在主城等既有建築裡')
    }
  }
  assert.ok(checked>0,'沿主城島外緣至少要找到可用施工點')
})

test('低地圖 worker 能走到機場施工點並實際推進施工',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',false)
  game.era[0]=3
  const hq=game.buildings.find(building=>building.team===0&&building.type==='hq')
  const worker=game.units.find(unit=>unit.team===0&&unit.type==='worker')
  assert.ok(hq&&worker,'固定施工路徑案例需要主城與拓荒者')
  game.units=[worker]
  worker.x=hq.x;worker.y=hq.y;worker.target=null;worker.harvestId=null
  const airfield=game.spawnBuilding(0,'airfield',hq.x+315,hq.y-255,false)
  worker.buildingId=airfield.id
  const workPoint=game.constructionWorkPoint(airfield,0,1)
  assert.ok(workPoint,'機場必須生成有效施工點')
  assert.ok(Math.hypot(workPoint.x-airfield.x,workPoint.y-airfield.y)<=BUILDING.airfield.radius+30.01,'施工點必須位於工作半徑內')
  let enteredWorkRadius=false
  for(let tick=0;tick<3600&&airfield.progress<1;tick++){
    game.update(.05)
    enteredWorkRadius ||= Math.hypot(worker.x-airfield.x,worker.y-airfield.y)<=BUILDING.airfield.radius+30
  }
  assert.equal(enteredWorkRadius,true,`工人必須抵達機場工作半徑（worker=${JSON.stringify({x:Math.round(worker.x),y:Math.round(worker.y),target:worker.target,route:game.movementRoutes.get(worker.id),movement:game.movementProgress.get(worker.id),retry:game.movementRetryAt.get(worker.id)})},building=${JSON.stringify({x:airfield.x,y:airfield.y,progress:airfield.progress,workPoint})})`)
  assert.equal(airfield.progress,1,'抵達施工半徑後，機場進度必須持續增加至完工')
})

test('左右鏡像工人繞過鏡像建築時應走對稱路徑', () => {
  const game = new RTSGame('jianguo', 'jianguo', false, 2, [], [0, 1], 'lowland')
  game.spawnBuilding(0, 'tower', 700, 972, true)
  game.spawnBuilding(1, 'tower', WORLD.width - 700, 972, true)
  const left = game.units.find(unit => unit.team === 0 && unit.type === 'worker')
  const right = game.units.find(unit => unit.team === 1 && unit.type === 'worker')
  assert.ok(left && right)
  assert.equal(game.command(1100, 972, 0, [left.id]), true)
  assert.equal(game.command(WORLD.width - 1100, 972, 1, [right.id]), true)
  for (let tick = 0; tick < 180; tick++) {
    game.update(0.05)
    assert.ok(Math.abs(WORLD.width - left.x - right.x) < 1e-6, `tick ${tick}: 水平位置應鏡像`)
    assert.ok(Math.abs(left.y - right.y) < 1e-6, `tick ${tick}: 繞障路徑不應偏向任一席位`)
  }
  assert.ok(left.x > 800 && right.x < WORLD.width - 800, '兩人都應繞過障礙朝目標前進')
})

test('T08 大陸鏡像工人受阻時 A* 平手排序保持鏡像路徑',()=>{
  const game=new RTSGame('jianguo','jianguo',false,2,[],[0,1],'lowland','standard')
  game.spawnBuilding(0,'tower',700,972,true)
  game.spawnBuilding(1,'tower',WORLD.width-700,972,true)
  const left=game.units.find(unit=>unit.team===0&&unit.type==='worker'),right=game.units.find(unit=>unit.team===1&&unit.type==='worker')
  assert.ok(left&&right)
  assert.equal(game.command(1100,972,0,[left.id]),true)
  assert.equal(game.command(WORLD.width-1100,972,1,[right.id]),true)
  let mirroredRouteSamples=0
  for(let tick=1;tick<=180;tick++){
    game.update(.05)
    assert.ok(Math.abs(WORLD.width-left.x-right.x)<1e-6,`tick ${tick}: worker positions should remain mirrored`)
    assert.ok(Math.abs(left.y-right.y)<1e-6,`tick ${tick}: worker paths should keep the same y`)
    const leftRoute=game.movementRoutes.get(left.id),rightRoute=game.movementRoutes.get(right.id)
    if(leftRoute||rightRoute){
      assert.ok(leftRoute&&rightRoute,`tick ${tick}: mirrored route should exist for both workers`)
      assert.equal(leftRoute.waypoints.length,rightRoute.waypoints.length,`tick ${tick}: mirrored routes should have the same waypoint count`)
      leftRoute.waypoints.forEach((point,index)=>{
        assert.ok(Math.abs(WORLD.width-point.x-rightRoute.waypoints[index].x)<1e-6,`tick ${tick} waypoint ${index} should be horizontally mirrored`)
        assert.ok(Math.abs(point.y-rightRoute.waypoints[index].y)<1e-6,`tick ${tick} waypoint ${index} should keep the same y`)
      })
      mirroredRouteSamples++
    }
  }
  assert.ok(mirroredRouteSamples>0,'the controlled mirrored order should exercise A* waypoints')
})
