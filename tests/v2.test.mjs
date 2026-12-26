import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { RTSGame, ERAS, ERA_COST, UNIT, UNIT_NAMES, BUILDING, COUNTERS, FACTIONS, coastlineAt, coastDistance, coastalPoint, isLandAt, landRegionAt, loadReplay, TRANSPORT_CAPACITY, GIANT_MECH_WADING_DEPTH, diffCheckpoint, applyCheckpointDelta, checkpointTransfer, WORLD, MAPS, NUCLEAR_SHOCK_RADIUS, NUCLEAR_SHOCK_DURATION, NUCLEAR_SHOCK_EFFICIENCY } from '../src/v2/sim.ts'
import { minimapRectForViewport } from '../src/v2/layout.ts'
import { fallbackUnitFacingRotation, unitFacingRotation } from '../src/v2/unit-orientation.ts'
import { tutorialStepComplete } from '../src/v2/tutorial.ts'
const finishResearch = (game, team=0) => { for(let i=0;i<300&&game.researchQueue[team];i++) game.update(.1) }
const finishEra = (game, team=0) => { for(let i=0;i<300&&game.eraQueue[team];i++) game.update(.1) }
const selectWorker = game => { const worker=game.units.find(unit=>unit.team===0&&unit.type==='worker'); game.select(worker.x,worker.y); return worker }
const checkpointHash = value => {
  const stable = item => Array.isArray(item) ? `[${item.map(stable).join(',')}]` : item && typeof item === 'object' ? `{${Object.keys(item).filter(key => item[key] !== undefined).sort().map(key => `${JSON.stringify(key)}:${stable(item[key])}`).join(',')}}` : JSON.stringify(item) ?? 'null'
  let hash=0x811c9dc5
  for(const byte of new TextEncoder().encode(stable(value))){hash^=byte;hash=Math.imul(hash,0x01000193)}
  return (hash>>>0).toString(16).padStart(8,'0')
}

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
  assert.equal(game.command(2200,1700,0,[plane.id]),true)
  for(let tick=0;tick<150;tick++)game.update(.05)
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

test('固定翼飛機進入射程後仍持續飛行並攻擊',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'lowland','easy',true)
  const target=game.spawnBuilding(1,'barracks',1450,1000,true),plane=game.spawnUnit(0,'aircraft',1300,1000)
  plane.heading=0;plane.targetId=target.id
  for(let tick=0;tick<90;tick++)game.update(.05)
  assert.ok(Math.hypot(plane.x-1300,plane.y-1000)>70,'飛機應在攻擊時繞行，不能停在定點射擊')
  assert.ok(target.hp<target.maxHp,'飛機保持飛行時仍應按射程攻擊目標')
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
    assert.equal(game.command(x,shore+5,0,[ship.id]),true)
    assert.ok(ship.target&&ship.target.y>=coastlineAt(mapId,ship.target.x)+45,`${mapId}: shallow water click should become a safely navigable sea goal`)
    for(let tick=0;tick<260;tick++)game.update(.05)
    assert.ok(ship.target&&Math.hypot(ship.x-ship.target.x,ship.y-ship.target.y)<90,`${mapId}: ship should reach its projected near-shore goal instead of stopping at the coast`)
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

test('巨神兵需核電廠研究與機甲工坊，能涉淺水並以近身攻擊陸海目標',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true)
  game.era[0]=4
  game.wallets[0]={food:6000,wood:6000,stone:6000,metal:6000,fuel:6000}
  game.spawnBuilding(0,'nuclear-plant',1500,900,true)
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
  bomber.targetId=target.id
  let detonated=false
  for(let i=0;i<600&&target.hp>0;i++){
    combat.update(.05)
    if(combat.events.some(event=>event.type==='nuclear-explosion')){detonated=true;break}
  }
  assert.ok(combat.events.some(event=>event.type==='nuclear-warning'&&event.team===1),'defender should receive the ten second interception warning')
  assert.equal(detonated,true,'B-2 should detonate after its warning countdown')
  assert.equal(combat.falloutZones.length,1,'each nuclear detonation should leave permanent fallout')
  assert.match(combat.buildFailureReason('house',target.x,target.y,0,[]),/永久核災焦土/,'construction should be blocked inside the fallout perimeter')
  assert.equal(bomber.nuclearBombLoaded,false,'a sortie can only drop its single bomb once')
  assert.equal(target.hp<=0,true,'the nuclear blast should destroy units in its damage radius')
  for(let i=0;i<700;i++)combat.update(.05)
  assert.equal(bomber.nuclearBombLoaded,true,'a B-2 returning to its own airfield should rearm from stock')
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
  assert.deepEqual(accident.nuclearShockZones,[{x:plant.x,y:plant.y,radius:NUCLEAR_SHOCK_RADIUS,remaining:NUCLEAR_SHOCK_DURATION,duration:NUCLEAR_SHOCK_DURATION}],'nuclear plant accidents should use the same broad temporary shock as a bomb')
  const restoredAccident=new RTSGame('jianguo')
  assert.equal(restoredAccident.restoreCheckpoint(accident.checkpoint()),true)
  assert.deepEqual(restoredAccident.nuclearShockZones,accident.nuclearShockZones,'nuclear plant shock should survive checkpoint restore')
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

test('核警報期間的截擊機可在目標附近擊落 B-2 並迫使核彈於墜落點引爆',()=>{
  const factions=['jianguo','guoyu','shiyou'],maps=['strait','lowland','isles']
  for(const mapId of maps)for(const attackerFaction of factions)for(const defenderFaction of factions){
    const game=new RTSGame(attackerFaction,defenderFaction,false,2,[],[0,1],mapId,'easy',true)
    game.spawnBuilding(0,'airfield',500,850,true)
    const bomber=game.spawnUnit(0,'b2',1200,850)
    bomber.nuclearBombLoaded=true
    const target=game.spawnBuilding(1,'tower',1550,850,true)
    bomber.targetId=target.id
    const interceptors=Array.from({length:4},(_,index)=>game.spawnUnit(1,'interceptor',1400+index*12,820))
    for(const interceptor of interceptors)interceptor.targetId=bomber.id
    for(let tick=0;tick<140&&!game.events.some(event=>event.type==='nuclear-explosion');tick++)game.update(.05)
    const context=`${mapId}/${attackerFaction}/${defenderFaction}`
    assert.ok(game.events.some(event=>event.type==='nuclear-warning'&&event.team===1),`${context}: defenders should receive time to intercept`)
    assert.equal(bomber.hp<=0,true,`${context}: four nearby interceptors should down the B-2 during the warning`)
    assert.ok(target.hp>0,`${context}: the defended target should survive when the bomber is brought down away from it`)
    const crash=game.events.find(event=>event.type==='nuclear-explosion')
    assert.ok(crash&&Math.hypot(crash.x-1550,crash.y-850)>260,`${context}: the loaded bomber should detonate at its crash site, not at the intended target`)
    assert.deepEqual(game.nuclearShockZones.map(({x,y,radius,duration})=>({x,y,radius,duration})),[{x:crash.x,y:crash.y,radius:NUCLEAR_SHOCK_RADIUS,duration:NUCLEAR_SHOCK_DURATION}],`${context}: intercepted bombs should also create the broad temporary shock at the crash site`)
  }
})

test('AI 收到核警報會按地圖、難度與勢力派附近截擊機攔截 B-2',()=>{
  const factions=['jianguo','guoyu','shiyou'],maps=['strait','lowland','isles'],difficulties=['easy','standard','hard']
  for(const mapId of maps)for(const attackerFaction of factions)for(const defenderFaction of factions)for(const difficulty of difficulties){
    const game=new RTSGame(attackerFaction,defenderFaction,true,2,[1],[0,1],mapId,difficulty,true)
    game.era[0]=4
    game.spawnBuilding(0,'airfield',500,850,true)
    const bomber=game.spawnUnit(0,'b2',1200,850)
    bomber.nuclearBombLoaded=true
    const target=game.spawnBuilding(1,'tower',1550,850,true)
    bomber.targetId=target.id
    const interceptors=Array.from({length:4},(_,index)=>game.spawnUnit(1,'interceptor',1400+index*12,820))
    const antiAirVehicles=Array.from({length:difficulty==='hard'?2:0},(_,index)=>game.spawnUnit(1,'aa-vehicle',1430+index*16,880))
    const defenders=[...interceptors,...antiAirVehicles]
    for(let tick=0;tick<140&&!game.events.some(event=>event.type==='nuclear-warning');tick++)game.update(.05)
    const context=`${mapId}/${attackerFaction}/${defenderFaction}/${difficulty}`
    assert.ok(game.events.some(event=>event.type==='nuclear-warning'&&event.team===1),`${context}: AI defender should receive nuclear warning`)
    assert.ok(defenders.every(unit=>unit.targetId===bomber.id),`${context}: AI should assign nearby interceptors and anti-air vehicles to the loaded B-2`)
    for(let tick=0;tick<200&&bomber.hp>0;tick++)game.update(.05)
    assert.equal(bomber.hp<=0,true,`${context}: AI interceptors should shoot down the bomber inside the warning window`)
    const explosion=game.events.find(event=>event.type==='nuclear-explosion')
    assert.ok(explosion&&Math.hypot(explosion.x-target.x,explosion.y-target.y)>260,`${context}: the defended target should survive and the bomb should detonate at the intercept point`)
  }
})

test('核警報中的截擊機在衝擊區會補償減速並維持正常巡航速度',()=>{
  const game=new RTSGame('jianguo','guoyu',false,2,[],undefined,'strait','easy',true)
  const interceptor=game.spawnUnit(0,'interceptor',1200,850),bomber=game.spawnUnit(1,'b2',1800,850)
  interceptor.targetId=bomber.id;interceptor.attackTimer=1
  bomber.nuclearBombLoaded=true;bomber.nuclearCountdown=10;bomber.nuclearAim={x:1850,y:850}
  game.units=[interceptor,bomber]
  game.nuclearShockZones.push({x:interceptor.x,y:interceptor.y,radius:NUCLEAR_SHOCK_RADIUS,remaining:10,duration:NUCLEAR_SHOCK_DURATION})
  const before={x:interceptor.x,y:interceptor.y}
  game.update(.05)
  const movement=Math.hypot(interceptor.x-before.x,interceptor.y-before.y)
  assert.ok(movement>=UNIT.interceptor.speed*1.4*.05-.05,`urgent interception inside fallout should retain baseline cruise speed, moved ${movement}`)
  assert.ok(Math.abs(interceptor.attackTimer-.95)<1e-8,`urgent interception inside fallout should retain baseline attack cadence, timer ${interceptor.attackTimer}`)
})

test('AI 六架守衛截擊機會在十秒倒數內追出守衛範圍擊落 B-2',()=>{
  for(const mapId of ['strait','lowland','isles']){
    const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],mapId,'standard',true)
    game.era[0]=4
    game.spawnBuilding(0,'airfield',500,850,true)
    const bomber=game.spawnUnit(0,'b2',1200,850)
    bomber.nuclearBombLoaded=true
    const target=game.spawnBuilding(1,'tower',1550,850,true)
    bomber.targetId=target.id
    const post={x:1000,y:850}
    const defenders=Array.from({length:6},(_,index)=>{
      const unit=game.spawnUnit(1,'interceptor',post.x+index*12,post.y)
      unit.guardPoint={...post}
      return unit
    })
    for(let tick=0;tick<140&&!game.events.some(event=>event.type==='nuclear-warning');tick++)game.update(.05)
    assert.equal(bomber.nuclearCountdown,10,`${mapId}: B-2 should start a ten-second countdown`)
    assert.ok(defenders.every(unit=>unit.targetId===bomber.id),`${mapId}: each assigned defender must retain its target outside the post radius`)
    for(let tick=0;tick<200&&bomber.hp>0;tick++)game.update(.05)
    assert.ok(bomber.hp<=0,`${mapId}: six interceptors outside the guard radius should destroy the B-2 before detonation`)
    assert.ok(target.hp>0,`${mapId}: target should survive the interception`)
  }
})

test('AI 六架截擊機在三張地圖可於十秒內攔截全圖距離的 B-2',()=>{
  const distances=[150,300,600,900,1200,1500,1700,1900,2100,2300]
  for(const mapId of ['strait','lowland','isles'])for(const distance of distances){
    const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],mapId,'standard',true)
    game.era[0]=4
    game.spawnBuilding(0,'airfield',500,850,true)
    const bomber=game.spawnUnit(0,'b2',2600,850)
    bomber.nuclearBombLoaded=true
    const target=game.spawnBuilding(1,'tower',2624,850,true)
    bomber.targetId=target.id
    const post={x:2600-distance,y:850}
    const defenders=Array.from({length:6},(_,index)=>game.spawnUnit(1,'interceptor',post.x+index*10,post.y))
    game.update(.05)
    assert.equal(bomber.nuclearCountdown,10,`${mapId}/${distance}: B-2 should start its warning countdown`)
    assert.equal(defenders.filter(unit=>unit.targetId===bomber.id).length,6,`${mapId}/${distance}: AI should assign six interceptors`)
    for(let tick=0;tick<205&&bomber.hp>0;tick++)game.update(.05)
    assert.ok(bomber.hp<=0,`${mapId}/${distance}: AI group should shoot down the bomber before detonation`)
    assert.ok(target.hp>0,`${mapId}/${distance}: the protected target should survive the intercepted bomb`)
  }
})

test('全圖距離 B-2 攔截的十秒警報與截擊加速可由 replay 重現',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  game.era[0]=4
  game.spawnBuilding(0,'airfield',500,850,true)
  const bomber=game.spawnUnit(0,'b2',2600,850);bomber.nuclearBombLoaded=true
  const target=game.spawnBuilding(1,'tower',2624,850,true)
  const defenders=Array.from({length:6},(_,index)=>game.spawnUnit(1,'interceptor',300+index*10,850))
  game.replayStart=game.checkpoint()
  assert.equal(game.command(target.x,target.y,0,[bomber.id]),true)
  for(let tick=0;tick<205&&bomber.hp>0;tick++){game.update(.05);game.drainEvents()}
  assert.ok(bomber.hp<=0&&target.hp>0,'full-distance interception should destroy the B-2 and preserve its target')
  assert.ok(defenders.every(unit=>unit.targetId===bomber.id),'AI should commit the full interception group')
  const replay=loadReplay(JSON.parse(JSON.stringify(game.replayData())))
  assert.ok(replay,'the full-distance interception replay should load')
  const replayEvents=[]
  for(let tick=0;tick<240&&!replay.replayComplete;tick++){replay.update(.05);replayEvents.push(...replay.drainEvents())}
  replay.drainEvents()
  assert.equal(replay.replayComplete,true,'replay should reach the same terminal tick')
  assert.equal(replay.replayVerified,true,'temporary interceptor speed and the ten-second countdown should preserve the final hash')
  assert.equal(replayEvents.filter(event=>event.type==='nuclear-explosion').length,1,'replay should reproduce exactly one interception explosion')
})

test('AI 收到第二個 B-2 核警報時不會抽走已出動攔截第一架的兵力',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  game.era[0]=4
  game.spawnBuilding(0,'airfield',500,850,true)
  const first=game.spawnUnit(0,'b2',1400,850),second=game.spawnUnit(0,'b2',1200,1050)
  first.nuclearBombLoaded=true;second.nuclearBombLoaded=true
  const firstTarget=game.spawnBuilding(1,'tower',1550,850,true),secondTarget=game.spawnBuilding(1,'tower',1550,830,true)
  first.targetId=firstTarget.id;second.targetId=secondTarget.id
  const defenders=Array.from({length:6},(_,index)=>game.spawnUnit(1,'interceptor',1410+index*10,830))
  game.update(.05)
  assert.equal(first.nuclearCountdown,10,'first bomber should trigger its normal ten-second warning')
  assert.ok(defenders.every(unit=>unit.targetId===first.id),'first warning should assign the full interceptor group')
  second.x=1400;second.y=830
  game.update(.05)
  assert.equal(second.nuclearCountdown,10,'second bomber should trigger a separate warning while the first is active')
  assert.equal(game.events.filter(event=>event.type==='nuclear-warning').length,2,'both incoming bombs should be announced')
  assert.ok(defenders.every(unit=>unit.targetId===first.id),'second warning should not pull the first interceptor group off its active target')
})

test('AI 有十二架截擊機時會分組並在全圖攔截兩架同時來襲的 B-2',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  game.era[0]=4
  game.spawnBuilding(0,'airfield',500,850,true)
  const first=game.spawnUnit(0,'b2',700,850),second=game.spawnUnit(0,'b2',2400,850)
  first.nuclearBombLoaded=true;second.nuclearBombLoaded=true
  const firstTarget=game.spawnBuilding(1,'tower',1200,850,true),secondTarget=game.spawnBuilding(1,'tower',1900,850,true)
  first.targetId=firstTarget.id;second.targetId=secondTarget.id
  const defenders=Array.from({length:12},(_,index)=>game.spawnUnit(1,'interceptor',index<6?900+(index%6)*10:2190+(index%6)*10,850))
  for(let tick=0;tick<140&&(first.nuclearCountdown===undefined||second.nuclearCountdown===undefined);tick++)game.update(.05)
  assert.equal(first.nuclearCountdown,10)
  assert.equal(second.nuclearCountdown,10)
  assert.ok(defenders.slice(0,6).every(unit=>unit.targetId===first.id),'first bomber should receive one six-interceptor group')
  assert.ok(defenders.slice(6).every(unit=>unit.targetId===second.id),'second bomber should receive the reserve group')
  for(let tick=0;tick<205&&(first.hp>0||second.hp>0);tick++)game.update(.05)
  assert.ok(first.hp<=0&&second.hp<=0,'six interceptors should destroy each bomber before either target detonates')
  assert.equal(game.events.filter(event=>event.type==='nuclear-explosion').length,2,'both loaded B-2s should detonate at their separate interception sites')
})

test('核警報期間第一組截擊機傷亡時保留剩餘兵力並守住第二條防線',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait','standard',true)
  game.era[0]=4
  game.spawnBuilding(0,'airfield',500,850,true)
  game.spawnBuilding(0,'airfield',500,1400,true)
  const first=game.spawnUnit(0,'b2',2600,850);first.nuclearBombLoaded=true
  const firstTarget=game.spawnBuilding(1,'tower',2624,850,true);first.targetId=firstTarget.id
  const defenders=Array.from({length:12},(_,index)=>game.spawnUnit(1,'interceptor',300+(index%6)*10,index<6?850:1400))
  const activeIds=new Set([first.id,...defenders.map(unit=>unit.id)])
  game.units=game.units.filter(unit=>activeIds.has(unit.id))
  game.update(.05)
  assert.equal(first.nuclearCountdown,10,'first bomber should start a full warning window')
  assert.ok(defenders.slice(0,6).every(unit=>unit.targetId===first.id),'first post should commit one interceptor group')
  defenders.slice(0,5).forEach(unit=>unit.hp=0)

  const second=game.spawnUnit(0,'b2',2600,1400);second.nuclearBombLoaded=true
  const secondTarget=game.spawnBuilding(1,'tower',2624,1400,true);second.targetId=secondTarget.id
  game.update(.05)
  assert.equal(second.nuclearCountdown,10,'second bomber should start its own warning')
  assert.equal(defenders[5].targetId,first.id,'the surviving interceptor should keep defending the first target')
  assert.ok(defenders.slice(6).every(unit=>unit.targetId===second.id),'the intact reserve group should defend the second target')

  const explosions=[]
  for(let tick=0;tick<220;tick++){
    game.update(.05)
    explosions.push(...game.drainEvents().filter(event=>event.type==='nuclear-explosion'))
  }
  assert.equal(explosions.length,2,'both warheads should produce one blast')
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
      const y=300+group*550,bomber=game.spawnUnit(0,'b2',2600,y)
      bomber.nuclearBombLoaded=true
      const target=game.spawnBuilding(1,'tower',2624,y,true)
      bomber.targetId=target.id
      bombers.push(bomber)
      targets.push(target)
    }
    const defenders=Array.from({length:18},(_,index)=>{
      const group=Math.floor(index/6)
      return game.spawnUnit(1,'interceptor',300+(index%6)*10,300+group*550)
    })
    game.update(.05)
    for(let group=0;group<3;group++){
      assert.equal(bombers[group].nuclearCountdown,10,`${mapId}: bomber ${group+1} should trigger its warning`)
      assert.ok(defenders.slice(group*6,group*6+6).every(unit=>unit.targetId===bombers[group].id),`${mapId}: bomber ${group+1} should receive its own six-interceptor group`)
    }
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

test('三地圖三波相隔零、兩與四點五秒且部署距離 1200 至 2575 時均可守住目標',()=>{
  for(const mapId of ['strait','lowland','isles'])for(const warningGap of [0,2,4.5])for(const defenseX of warningGap===4.5?[25,50,100,200,300,400,500]:[25,50,100,200,300,400,500,600,700,800,900,1400]){
    const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],mapId,'standard',true)
    for(let group=0;group<3;group++)game.spawnBuilding(0,'airfield',500,300+group*550,true)
    const defenders=Array.from({length:18},(_,index)=>{
      const group=Math.floor(index/6)
      return game.spawnUnit(1,'interceptor',defenseX+(index%6)*10,300+group*550)
    })
    const bombers=[],targets=[],explosions=[]
    for(let group=0;group<3;group++){
      if(group>0)for(let tick=0;tick<Math.round(warningGap/.05);tick++){
        game.update(.05)
        explosions.push(...game.drainEvents().filter(event=>event.type==='nuclear-explosion'))
      }
      const y=300+group*550,bomber=game.spawnUnit(0,'b2',2600,y)
      bomber.nuclearBombLoaded=true
      const target=game.spawnBuilding(1,'tower',2624,y,true)
      bomber.targetId=target.id
      bombers.push(bomber);targets.push(target)
      game.update(.05)
      explosions.push(...game.drainEvents().filter(event=>event.type==='nuclear-explosion'))
      assert.equal(bomber.nuclearCountdown,10,`${mapId}/${warningGap}s/x${defenseX}: wave ${group+1} should trigger its warning`)
      assert.equal(defenders.filter(unit=>unit.targetId===bomber.id).length,6,`${mapId}/${warningGap}s/x${defenseX}: wave ${group+1} should receive a fresh six-interceptor group`)
    }
    for(let tick=0;tick<240;tick++){
      game.update(.05)
      explosions.push(...game.drainEvents().filter(event=>event.type==='nuclear-explosion'))
    }
    assert.ok(bombers.every(unit=>unit.hp<=0),`${mapId}/${warningGap}s/x${defenseX}: all three bombers should be intercepted`)
    assert.ok(targets.every(building=>building.hp>0),`${mapId}/${warningGap}s/x${defenseX}: all three targets should survive the spaced waves`)
    assert.equal(explosions.length,3,`${mapId}/${warningGap}s/x${defenseX}: each intercepted bomber should detonate once`)
  }
})

test('三地圖三波從地圖對角遠距離出發仍能擊落 B-2 並守住目標',()=>{
  for(const mapId of ['strait','lowland','isles']){
    const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],mapId,'standard',true)
    const defenderY=[1900,1900,25]
    for(let group=0;group<3;group++)game.spawnBuilding(0,'airfield',500,300+group*550,true)
    const defenders=Array.from({length:18},(_,index)=>game.spawnUnit(1,'interceptor',25+(index%6)*10,defenderY[Math.floor(index/6)]))
    const bombers=[],targets=[]
    for(let group=0;group<3;group++){
      if(group>0)for(let tick=0;tick<90;tick++)game.update(.05)
      const y=300+group*550,bomber=game.spawnUnit(0,'b2',2600,y),target=game.spawnBuilding(1,'tower',2624,y,true)
      bomber.nuclearBombLoaded=true;bomber.targetId=target.id
      bombers.push(bomber);targets.push(target)
      game.update(.05)
      assert.equal(defenders.filter(unit=>unit.targetId===bomber.id).length,6,`${mapId}: each distant wave should receive a six-interceptor group`)
    }
    for(let tick=0;tick<240;tick++)game.update(.05)
    assert.ok(bombers.every(unit=>unit.hp<=0),`${mapId}: all three cross-map bombers should be intercepted`)
    assert.ok(targets.every(building=>building.hp>0),`${mapId}: all three targets should survive cross-map interception`)
  }
})

test('三地圖三波遭遇首組五架傷亡時後兩波各自取得完整編隊',()=>{
  for(const mapId of ['strait','lowland','isles'])for(const warningGap of [2,4.5]){
    const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],mapId,'standard',true)
    for(let group=0;group<3;group++)game.spawnBuilding(0,'airfield',500,300+group*550,true)
    const defenders=Array.from({length:18},(_,index)=>{
      const group=Math.floor(index/6)
      return game.spawnUnit(1,'interceptor',1100+(index%6)*10,300+group*550)
    })
    const bombers=[]
    for(let group=0;group<3;group++){
      if(group>0)for(let tick=0;tick<Math.round(warningGap/.05);tick++){
        game.update(.05)
        game.drainEvents()
      }
      const y=300+group*550,bomber=game.spawnUnit(0,'b2',2600,y),target=game.spawnBuilding(1,'tower',2624,y,true)
      bomber.nuclearBombLoaded=true;bomber.targetId=target.id
      bombers.push(bomber)
      game.update(.05)
      game.drainEvents()
      assert.equal(defenders.filter(unit=>unit.targetId===bomber.id).length,6,`${mapId}/${warningGap}s: wave ${group+1} should get a new six-interceptor group`)
      if(group===0)for(const defender of defenders.slice(0,5))defender.hp=0
      if(group===1){
        assert.equal(defenders[5].targetId,bombers[0].id,`${mapId}/${warningGap}s: the lone survivor should keep its original bomber`)
        assert.ok(defenders.slice(6,12).every(unit=>unit.targetId===bomber.id),`${mapId}/${warningGap}s: wave two should retain its own six interceptors`)
      }
      if(group===2)assert.ok(defenders.slice(12,18).every(unit=>unit.targetId===bomber.id),`${mapId}/${warningGap}s: wave three should retain its own six interceptors`)
    }
    assert.equal(defenders.filter(unit=>unit.hp>0&&unit.targetId===bombers[0].id).length,1,`${mapId}/${warningGap}s: the original group should keep its lone surviving defender`)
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
    first.targetId=firstTarget.id
    game.update(.05)
    assert.equal(first.nuclearCountdown,10,`${mapId}/${warningGap}: first bomber should trigger a warning`)
    assert.ok(defenders.slice(0,6).every(unit=>unit.targetId===first.id),`${mapId}/${warningGap}: the first post should intercept the first bomber`)
    assert.ok(defenders.slice(6).every(unit=>unit.targetId===null),`${mapId}/${warningGap}: the second post should remain reserved while outside the first post's guard area`)
    assert.ok(antiAir.every(unit=>unit.targetId===(mapId==='isles'?null:first.id)),`${mapId}/${warningGap}: anti-air vehicles should reinforce only an interception on their island`)

    for(let tick=0;tick<Math.round(warningGap/.05);tick++)game.update(.05)
    const second=game.spawnUnit(0,'b2',posts[1].x-direction*40,posts[1].y)
    second.nuclearBombLoaded=true;second.hp=second.maxHp=1e6
    const secondTarget=game.spawnBuilding(1,'tower',posts[1].x-direction*190,posts[1].y,true)
    second.targetId=secondTarget.id
    game.update(.05)
    assert.equal(second.nuclearCountdown,10,`${mapId}/${warningGap}: second bomber should trigger a separate warning`)
    assert.ok(defenders.slice(0,6).every(unit=>unit.targetId===first.id),`${mapId}/${warningGap}: the first interceptor group must keep its target`)
    assert.ok(defenders.slice(6).every(unit=>unit.targetId===second.id),`${mapId}/${warningGap}: the second interceptor group should respond from its post`)
    assert.ok(antiAir.every(unit=>unit.targetId===(mapId==='isles'?second.id:first.id)),`${mapId}/${warningGap}: anti-air vehicles must keep their island-local target`)
  }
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

test('三張地圖的自然 AI 長局都能完成核能鏈並在防空損失後實際補回截擊機',()=>{
  for(const mapId of ['strait','lowland','isles']){
    const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],mapId,'standard',true)
    let nuclearWarnings=0,nuclearExplosions=0,b2Produced=0
    for(const hq of game.buildings.filter(building=>building.type==='hq'))hq.hp=1e9
    for(let i=0;i<30000;i++){
      game.update(.1)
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
    for(const tech of ['nuclear-engineering','giant-mech-engineering','strategic-nuclear-weapons'])assert.ok(game.hasTech(1,tech),`${mapId}: AI 長局應完成${tech}`)
    for(const type of ['nuclear-plant','mech-yard'])assert.ok(game.buildings.some(building=>building.team===1&&building.type===type&&building.progress>=1),`${mapId}: AI 長局應完成${type}`)
    for(let tick=0;tick<600&&game.buildings.some(building=>building.team===1&&building.queue.some(item=>item.type==='giant-mech'));tick++){game.update(.1);for(const event of game.drainEvents())if(event.type==='train'&&event.team===1&&event.unitType==='b2')b2Produced++}
    assert.ok(b2Produced>0,`${mapId}: AI 長局應生產 B-2`)
    assert.ok(nuclearWarnings>0,`${mapId}: natural AI nuclear long game should launch an armed B-2 warning`)
    assert.ok(nuclearExplosions>=nuclearWarnings,`${mapId}: every launched nuclear warning should resolve as an explosion event`)
    const interceptorCount=game.units.filter(unit=>unit.team===1&&unit.type==='interceptor').length+game.buildings.filter(building=>building.team===1).reduce((sum,building)=>sum+building.queue.filter(item=>item.type==='interceptor').length,0)
    assert.ok(interceptorCount>=6,`${mapId}: natural AI long game should maintain its six-interceptor nuclear defense`)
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
    assert.ok(activeInterceptors.every(unit=>Math.hypot(unit.x-unit.guardPoint.x,unit.y-unit.guardPoint.y)<90),`${mapId}: interceptors should reach and hold their assigned post after replacement`)
  }
})

test('群島一般 AI 對局能在可達位置建成核電廠與機甲工坊',()=>{
  const game=new RTSGame('guoyu','guoyu',true,2,[0,1],[0,1],'isles','standard',true)
  for(let i=0;i<18000&&game.winner===null&&!game.draw;i++){
    game.update(.1)
    game.drainEvents()
  }
  assert.ok([0,1].some(team=>game.buildings.some(building=>building.team===team&&building.type==='nuclear-plant'&&building.progress>=1)&&game.technologies[team].includes('nuclear-engineering')),'AI should research nuclear engineering and build a reachable nuclear plant before the match ends')
  assert.ok([0,1].some(team=>game.buildings.some(building=>building.team===team&&building.type==='mech-yard'&&building.progress>=1)&&game.technologies[team].includes('giant-mech-engineering')),'AI should research giant mech engineering and build a reachable mech yard before the match ends')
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
    game.wallets[1]={food:9000,wood:1700,stone:600,metal:270,fuel:1100}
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
    assert.equal(game.command(target.x,target.y,attackerTeam,[bomber.id]),true,`${context}: B-2 order should be accepted`)
    const sourceEvents=[]
    for(let tick=0;tick<240;tick++){game.update(.05);sourceEvents.push(...game.drainEvents())}
    assert.equal(sourceEvents.filter(event=>event.type==='nuclear-explosion').length,1,`${context}: close-range target detonation should produce one nuclear event`)
    const data=game.replayData()
    assert.ok(data?.actions.some(action=>action.kind==='command'),`${context}: B-2 target order must be recorded in replay`)
    const playback=loadReplay(JSON.parse(JSON.stringify(data)))
    assert.ok(playback,`${context}: replay checkpoint should load`)
    const replayEvents=[]
    for(let tick=0;tick<260&&!playback.replayComplete;tick++){playback.update(.05);replayEvents.push(...playback.drainEvents())}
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
  assert.ok(single.building.progress>0)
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
  assert.ok(building.progress>0&&building.progress<1)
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
  assert.ok(building.progress>0&&building.progress<1)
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
  const worker=game.units.find(unit=>unit.team===1&&unit.type==='worker')
  const island=MAPS.isles.islands[3]
  const outpost=game.spawnBuilding(1,'outpost',island.x,island.y,true)
  assert.ok(worker&&landRegionAt('isles',worker.x,worker.y)!==landRegionAt('isles',outpost.x,outpost.y))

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
  assert.match(g.buildFailureReason('house',535,725,0,[]),/選取至少一名/)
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
    for(let i=0;i<(map==='isles'?14000:12000)&&g.winner===null;i++)g.update(.1)
    assert.ok(g.buildings.some(b=>b.team===1&&b.type==='farm'),`${map}: AI 未建農田`)
    assert.ok(g.era[1]>=3,`${map}: AI 長局時代推進停滯`)
    assert.ok(g.wallets[1].food>0,`${map}: AI 長局食物歸零`)
    for(const type of ['aircraft','interceptor','bomber'])assert.ok(g.units.some(unit=>unit.team===1&&unit.type===type),`${map}: 蒼穹紀 AI 應訓練${UNIT_NAMES[type]}`)
    if(map==='isles'){
      const home=g.buildings.find(building=>building.team===1&&building.type==='hq')
      const region=landRegionAt('isles',home.x,home.y)
      assert.ok(g.buildings.some(building=>building.team===1&&building.type==='outpost'&&landRegionAt('isles',building.x,building.y)!==region),'群島 AI 應拓展至外島資源點')
    }
  }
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

test('蒼穹紀 AI 會預先擴充人口上限以容納轟炸機',()=>{
  const game=new RTSGame('jianguo','guoyu',true,2,[1])
  game.era[1]=3
  for(let i=0;i<6;i++)game.spawnBuilding(1,'house',300+i*90,400,true)
  while(game.population(1)<game.populationCap(1)-3)game.spawnUnit(1,'infantry',700,700)
  const housesBefore=game.buildings.filter(building=>building.team===1&&building.type==='house').length
  game.aiTurn(1)
  assert.ok(game.buildings.filter(building=>building.team===1&&building.type==='house').length>housesBefore,'AI 不應在還差 3 人口上限時卡住高人口空軍訓練')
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

test('核能規則替 AI 保留十分鐘額外發展時間且仍依難度排序總攻',()=>{
  const attackTimes={easy:1200,standard:840,hard:780}
  for(const difficulty of ['easy','standard','hard']){
    const game=new RTSGame('jianguo','guoyu',true,2,[1],[0,1],'strait',difficulty,true)
    game.era[1]=1
    game.time=attackTimes[difficulty]+599.9
    assert.equal(game.aiShouldAssault(1),false,`${difficulty}: 核能軍備時間未到前不應總攻`)
    game.time=attackTimes[difficulty]+600.1
    assert.equal(game.aiShouldAssault(1),true,`${difficulty}: 保留難度排序後仍須發動總攻`)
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
})

test('AI 會將敵方主城設為攻擊目標並終結無操作對手',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'strait','standard')
  for(let i=0;i<12000&&g.winner===null;i++)g.update(.1)
  assert.ok(g.time>=840,'AI 應先發展高階軍種再發動主城攻勢')
  assert.equal(g.era[1],3,'AI 應進入蒼穹紀後才完成攻城')
  assert.equal(g.winner,1,'AI 應能摧毀無操作對手的主城並獲勝')
  assert.equal(g.buildings.some(building=>building.team===0&&building.type==='hq'),false)
})

test('標準 AI 會先打海空遭遇戰，主城總攻前仍保留發展時間',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,[0,1],undefined,'strait','standard')
  let navalShots=0,airShots=0,firstNavalShot=null,firstAirShot=null
  for(let i=0;i<8000&&g.winner===null;i++){
    g.update(.1)
    for(const event of g.drainEvents())if(event.type==='shot'){
      if(['gunboat','fastboat','warship','destroyer','armoredship'].includes(event.unitType)){navalShots++;firstNavalShot??=g.time}
      if(['aircraft','interceptor','bomber'].includes(event.unitType)){airShots++;firstAirShot??=g.time}
    }
  }
  const fleetState=g.units.filter(unit=>['gunboat','fastboat','warship','destroyer','armoredship'].includes(unit.type)).map(unit=>({team:unit.team,type:unit.type,x:Math.round(unit.x),y:Math.round(unit.y),targetId:unit.targetId,target:unit.target&&{x:Math.round(unit.target.x),y:Math.round(unit.target.y)}}))
  assert.ok(navalShots>0&&firstNavalShot<840,`艦隊應在陸軍主城總攻前於海上交戰（${navalShots} shots；${JSON.stringify(fleetState)}）`)
  assert.ok(airShots>0&&firstAirShot<840,'空軍應在陸軍主城總攻前出擊')
  for(const team of [0,1]){const hq=g.buildings.find(building=>building.team===team&&building.type==='hq');assert.equal(hq?.hp,hq?.maxHp,'早期海空出擊不得傷害主城')}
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

test('群島資源運輸船會航向缺少資源的工人島，不會在中央海域原地繞航',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,undefined,undefined,'isles','standard')
  const team=1,region=3,island=MAPS.isles.islands[region]
  g.aiTeams=[team]
  g.era[team]=3
  g.time=1000
  const workers=g.units.filter(unit=>unit.team===team&&unit.type==='worker')
  for(const worker of workers){worker.x=island.x;worker.y=island.y;worker.harvestId=null}
  g.nodes=g.nodes.filter(node=>landRegionAt('isles',node.x,node.y)!==region)
  const ship=g.spawnUnit(team,'transport',WORLD.width/2,WORLD.height/2)
  assert.equal(isLandAt('isles',ship.x,ship.y),false,'測試船應在中央海域')

  g.aiExpandIsland(team,workers)

  assert.ok(ship.target,'缺資源的工人島應觸發接駁航線')
  assert.ok(Math.hypot(ship.target.x-ship.x,ship.target.y-ship.y)>100,'航點必須離開中央海域，而非貼著船的現址')
  assert.equal(isLandAt('isles',ship.target.x,ship.target.y),false,'接駁航點必須位於海上')
  const closestRegion=MAPS.isles.islands.map((candidate,index)=>({index,distance:Math.hypot(ship.target.x-candidate.x,ship.target.y-candidate.y)})).sort((a,b)=>a.distance-b.distance)[0]?.index
  assert.equal(closestRegion,region,'資源船要前往提出接駁需求的島')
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

test('群島 AI 會先建立登陸灘頭，等待主城總攻時機',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,[1],undefined,'isles','standard')
  const enemyHq=g.buildings.find(building=>building.team===0&&building.type==='hq')
  assert.ok(enemyHq)
  const enemyIsland=landRegionAt('isles',enemyHq.x,enemyHq.y)
  let landed=false
  for(let i=0;i<8400&&g.winner===null;i++){
    g.update(.1)
    if(g.units.some(unit=>unit.team===1&&unit.embarkedOn===null&&unit.type!=='worker'&&unit.type!=='transport'&&landRegionAt('isles',unit.x,unit.y)===enemyIsland))landed=true
    if(g.time<840){const hq=g.buildings.find(building=>building.team===0&&building.type==='hq');assert.equal(hq?.hp,hq?.maxHp,'灘頭部隊應等待總攻時機，不得提前攻擊主城')}
  }
  assert.equal(landed,true,'標準 AI 應在總攻前把部隊送上敵方島嶼')
  assert.equal(g.winner,null,'建立灘頭不應讓對局在總攻前結束')
})

test('四方 AI 混戰能在三張地圖完成主城殲滅勝利',()=>{
  for(const map of ['strait','lowland','isles']){
    const g=new RTSGame('jianguo','guoyu',true,4,[0,1,2,3],undefined,map,'standard')
    for(let i=0;i<12000&&g.winner===null;i++)g.update(.1)
    assert.ok(g.time>=840,`${map}: AI 不應在高階軍種部署前 rush 主城`)
    assert.notEqual(g.winner,null,`${map}: 四方混戰應能產生勝者`)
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

test('群島 AI 出生島資源耗盡時會以運輸船登陸並建立外島前哨',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,undefined,undefined,'isles')
  const hq=g.buildings.find(b=>b.team===1&&b.type==='hq'),home=landRegionAt('isles',hq.x,hq.y)
  for(const node of g.nodes)if(landRegionAt('isles',node.x,node.y)===home)node.amount=0
  g.wallets[1]={food:2000,wood:2000,stone:2000,metal:2000,fuel:2000}
  let firstOutpostConstruction=null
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
  for(let i=0;i<9000;i++)g.update(.1)
  assert.ok(g.units.some(unit=>unit.team===1&&unit.type==='transport'))
  assert.ok(g.buildings.some(building=>building.team===1&&building.type==='outpost'&&landRegionAt('isles',building.x,building.y)!==home),'AI 應在資源島建前哨並使用運輸登陸')
  assert.deepEqual(firstOutpostConstruction,{progress:0,workerAssigned:true,paid:true},'外島前哨也須扣材料並由抵達工人施工')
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

test('核能時代為明確選用規則，預設關閉且第五時代進度可跨 checkpoint 還原', () => {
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
  game.spawnBuilding(0,'house',800,500,true)
  assert.equal(tutorialStepComplete(game,2,0),true)
  const initialInfantry=game.units.filter(unit=>unit.team===0&&unit.type==='infantry').length
  assert.equal(tutorialStepComplete(game,3,initialInfantry),false)
  assert.equal(game.train('infantry',0),true)
  assert.equal(tutorialStepComplete(game,3,initialInfantry),true,'步兵進入生產佇列即可完成訓練步驟')
})

test('支援格式 fixture 固定 checkpoint v9 與 replay v1，並遷移 checkpoint v8', async () => {
  const checkpoint=JSON.parse(await readFile(new URL('./fixtures/checkpoints/checkpoint-v9-initial.json',import.meta.url),'utf8'))
  const restored=new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(checkpoint),true)
  assert.equal(restored.stateHash(),checkpoint.hash)
  const legacy={...structuredClone(checkpoint),version:8}
  for(const key of ['playerNames','researchQueue','eraQueue','nuclearEraEnabled','nuclearWarheads','nuclearBombQueue','falloutZones','nuclearShockZones','aiDifficulty','alarmClock','alarmClearClock','airRaidActive','airRaidTeams','aiLostBuildings','draw'])delete legacy.state[key]
  legacy.hash=checkpointHash(legacy.state)
  assert.equal(restored.restoreCheckpoint(legacy),true,'checkpoint v8 應先驗舊狀態 hash，再補現行預設欄位')
  assert.equal(restored.checkpoint().version,9,'v8 還原後匯出的 checkpoint 應使用 v9')
  assert.equal(restored.restoreCheckpoint({...checkpoint,state:undefined}),false,'缺少快照內容必須拒絕')

  const replayData=JSON.parse(await readFile(new URL('./fixtures/checkpoints/replay-v1-training.json',import.meta.url),'utf8'))
  const replay=loadReplay(replayData)
  assert.ok(replay,'固定 replay v1 應可載入')
  assert.equal(replay.seekReplay(replay.replayEndTick),true)
  assert.equal(replay.replayVerified,true,'固定 replay v1 應重播到相同結尾 hash')
  assert.ok(loadReplay({...replayData,version:2}),'支援的 replay v2 應可載入')
  assert.equal(loadReplay({...replayData,actions:[{kind:'train',unit:'infantry',team:0,tick:replayData.endTick+1}]}),null,'超出重播範圍的命令必須拒絕')
})

test('戰爭迷霧只顯示友軍視野範圍內的敵人', () => {
  const g = new RTSGame('jianguo')
  assert.equal(g.isVisible(0, MAPS.strait.starts2[1]), false)
  const scout=g.units.find(u => u.team === 0 && u.type === 'worker')
  scout.x=MAPS.strait.starts2[1].x-80
  scout.y=MAPS.strait.starts2[1].y
  assert.equal(g.isVisible(0, MAPS.strait.starts2[1]), true)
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
  assert.equal(game.train('infantry',0),true)
  assert.equal(game.research('logistics',0),true)
  assert.equal(game.researchQueue[0].remaining,8)
  assert.equal(game.hasTech(0,'logistics'),false)
  game.update(2)
  assert.ok(game.buildings.find(building=>building.team===0&&building.type==='barracks').queue[0].remaining<5)
  assert.ok(game.researchQueue[0].remaining<8)
  assert.equal(game.advance(),false,'同一勢力不能同時研究及升級')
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
  const interceptor = game.spawnUnit(0, 'interceptor', 1000, 500)
  const nearbyInfantry = game.spawnUnit(1, 'infantry', 1150, 500)
  const counteredBomber = game.spawnUnit(1, 'bomber', 1200, 500)
  game.units = [interceptor, nearbyInfantry, counteredBomber]
  for (let i = 0; i < 4; i++) game.update(.05)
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
  assert.notEqual(playback.stateHash(), source.stateHash())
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
  for (const [difficulty, cadence] of [['easy', 10], ['standard', 4], ['hard', 2]]) {
    const game = new RTSGame('jianguo', 'shiyou', true, 2, [0, 1], [0, 1], 'lowland', difficulty)
    const turns = []
    game.aiTurn = team => turns.push(team)
    for (let i = 0; i < cadence * 10 * 3 + 10; i++) game.update(0.1)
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

test('T08 大陸雙 AI 的 A* 平手排序在 tick 122 保持鏡像路徑',()=>{
  const game=new RTSGame('jianguo','jianguo',true,2,[0,1],undefined,'lowland','standard')
  for(let tick=1;tick<=130;tick++){
    game.update(.05)
    const left=game.units.filter(unit=>unit.team===0).sort((a,b)=>a.id-b.id)
    const right=game.units.filter(unit=>unit.team===1).sort((a,b)=>a.id-b.id)
    assert.equal(left.length,right.length,`tick ${tick}: 鏡像席位應維持相同單位數`)
    for(let index=0;index<left.length;index++){
      assert.equal(left[index].type,right[index].type,`tick ${tick}: 單位順序應鏡像`)
      assert.ok(Math.abs(WORLD.width-left[index].x-right[index].x)<1e-6,`tick ${tick}: ${left[index].id}/${right[index].id} 的 x 應鏡像`)
      assert.ok(Math.abs(left[index].y-right[index].y)<1e-6,`tick ${tick}: ${left[index].id}/${right[index].id} 的 y 應一致`)
    }
    if(tick===122){
      const leftRoute=game.movementRoutes.get(left[0].id),rightRoute=game.movementRoutes.get(right[0].id)
      assert.ok(leftRoute&&rightRoute,'tick 122 兩側都應有正在執行的尋路')
      assert.equal(leftRoute.waypoints.length,rightRoute.waypoints.length,'tick 122 路徑節點數應相同')
      leftRoute.waypoints.forEach((point,index)=>{
        assert.ok(Math.abs(WORLD.width-point.x-rightRoute.waypoints[index].x)<1e-6,`tick 122 waypoint ${index} 應水平鏡像`)
        assert.ok(Math.abs(point.y-rightRoute.waypoints[index].y)<1e-6,`tick 122 waypoint ${index} 應保持同一縱座標`)
      })
    }
  }
})
