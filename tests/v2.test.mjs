import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame, ERAS, UNIT, UNIT_NAMES, BUILDING, COUNTERS, coastlineAt, coastDistance, coastalPoint, isLandAt, landRegionAt, loadReplay, TRANSPORT_CAPACITY } from '../src/v2/sim.ts'

test('V2 三種族均有獨立特色並共享完整陸海空兵種', () => {
  assert.deepEqual(ERAS, ['開拓紀', '城塞紀', '火器紀', '蒼穹紀'])
  assert.equal(UNIT.infantry.domain, 'land')
  assert.equal(UNIT.warship.domain, 'sea')
  assert.equal(UNIT.aircraft.domain, 'air')
  for (const faction of ['jianguo', 'guoyu', 'shiyou']) {
    const g = new RTSGame(faction)
    assert.equal(g.era[0], 0)
    assert.equal(g.buildings.filter(b => b.type === 'hq').length, 2)
    assert.equal(g.nodes.some(n => n.type === 'fuel' && n.y < 1010), true)
  }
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
  const center={x:350,y:330}, sea=coastalPoint('isles',center,'sea',45), shore=coastalPoint('isles',center,'land',55)
  const dock=coastalPoint('isles',center,'land',0),builder=g.units.find(unit=>unit.team===0&&unit.type==='worker')
  assert.equal(g.build('dock',dock.x,dock.y,0,[builder.id]),true,'港口應能建在島嶼岸邊')
  const ship=g.spawnUnit(0,'transport',sea.x,sea.y),worker=g.spawnUnit(0,'worker',shore.x,shore.y)
  g.command(ship.x,ship.y,0,[worker.id])
  for(let i=0;i<30;i++)g.update(.05)
  assert.equal(worker.embarkedOn,ship.id,'陸軍應能在離島海岸登船')
  const landing={x:center.x,y:center.y+170}
  assert.ok(isLandAt('isles',landing.x,landing.y))
  g.command(landing.x,landing.y,0,[ship.id])
  assert.equal(worker.embarkedOn,null,'登陸點應落在群島陸地上')
  assert.ok(isLandAt('isles',worker.x,worker.y))
  g.command(700,620,0,[ship.id])
  for(let i=0;i<80;i++)g.update(.05)
  assert.ok(!isLandAt('isles',ship.x,ship.y)&&ship.y<690,'北側島礁附近的水道不可被舊式水平海岸線截斷')
})

test('群島地圖的 AI 會把陸軍建築部署在島上並把港口放到岸邊', () => {
  const g = new RTSGame('jianguo','guoyu',false,2,[],undefined,'isles')
  g.aiEnabled=true;g.aiTeams=[1];g.aiClock=3.95;g.time=300;g.era[1]=3
  g.wallets[1]={food:5000,wood:5000,stone:5000,metal:5000,fuel:5000}
  g.update(.05)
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
    const types=new Set(g.nodes.filter(node=>landRegionAt('isles',node.x,node.y)===region).map(node=>node.type))
    for(const type of ['food','wood','stone','metal','fuel'])assert.ok(types.has(type),`島 ${region} 缺少${type}`)
  }
  const farm=g.spawnBuilding(0,'farm',400,300,true)
  const food=g.nodes.find(node=>node.sourceBuildingId===farm.id)
  food.amount=100
  for(let i=0;i<10;i++)g.update(.1)
  assert.ok(food.amount>100,'農田應恢復食物')
  farm.hp=0;g.update(.05)
  assert.equal(g.nodes.some(node=>node.sourceBuildingId===farm.id),false,'農田拆除後其食物節點應移除')
})

test('各地圖的 AI 長局能維持資源經濟並依地圖推進時代',()=>{
  for(const map of ['strait','lowland','isles']){
    const g=new RTSGame('jianguo','guoyu',true,2,undefined,undefined,map)
    for(let i=0;i<9000&&g.winner===null;i++)g.update(.1)
    assert.ok(g.buildings.some(b=>b.team===1&&b.type==='farm'),`${map}: AI 未建農田`)
    assert.ok(g.era[1]>=(map==='isles'?2:3),`${map}: AI 長局時代推進停滯`)
    assert.ok(g.wallets[1].food>0,`${map}: AI 長局食物歸零`)
    if(map==='isles'){
      const home=g.buildings.find(building=>building.team===1&&building.type==='hq')
      const region=landRegionAt('isles',home.x,home.y)
      assert.ok(g.buildings.some(building=>building.team===1&&building.type==='outpost'&&landRegionAt('isles',building.x,building.y)!==region),'群島 AI 應拓展至外島資源點')
    }
  }
})

test('群島 AI 出生島資源耗盡時會以運輸船登陸並建立外島前哨',()=>{
  const g=new RTSGame('jianguo','guoyu',true,2,undefined,undefined,'isles')
  const hq=g.buildings.find(b=>b.team===1&&b.type==='hq'),home=landRegionAt('isles',hq.x,hq.y)
  for(const node of g.nodes)if(landRegionAt('isles',node.x,node.y)===home)node.amount=0
  g.wallets[1]={food:2000,wood:2000,stone:2000,metal:2000,fuel:2000}
  for(let i=0;i<9000;i++)g.update(.1)
  assert.ok(g.units.some(unit=>unit.team===1&&unit.type==='transport'))
  assert.ok(g.buildings.some(building=>building.team===1&&building.type==='outpost'&&landRegionAt('isles',building.x,building.y)!==home),'AI 應在資源島建前哨並使用運輸登陸')
})

test('城塞紀可訓練武裝帆船，船體科技加成艦艇且克制運輸船', () => {
  const g = new RTSGame('jianguo')
  const x = 700, coast = coastlineAt(g.mapId, x)
  g.spawnBuilding(0, 'dock', x, coast, true)
  assert.equal(g.train('gunboat'), false, '開拓紀不能訓練武裝帆船')
  assert.equal(g.advance(), true)
  assert.equal(g.train('gunboat'), true)
  g.technologies[0].push('naval')
  const ship = g.spawnUnit(0, 'gunboat', x, coast + 60)
  const cargo = g.spawnUnit(1, 'transport', x + 10, coast + 60)
  assert.equal(Math.round(ship.maxHp), Math.round(UNIT.gunboat.hp * 1.2 * 1.15))
  const before = cargo.hp
  g.damage(cargo, UNIT.gunboat.damage, 'gunboat', 0)
  assert.equal(before - cargo.hp, Math.round(UNIT.gunboat.damage * 1.5))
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
  assert.equal(Math.round(interceptor.maxHp), Math.round(UNIT.interceptor.hp * 1.18 * 1.15))
  assert.equal(Math.round(bomber.maxHp), Math.round(UNIT.bomber.hp * 1.18 * 1.15))
  assert.equal(COUNTERS.interceptor.bomber, 1.4)
  assert.equal(COUNTERS.bomber.hq, 1.6)
  assert.equal(COUNTERS.tower.bomber, 1.5)
})

test('時代依序升級，兵種須解鎖且有對應生產建築', () => {
  const g = new RTSGame('jianguo')
  assert.equal(g.train('cavalry'), false)
  assert.equal(g.advance(), true)
  assert.equal(g.era[0], 1)
  assert.equal(g.train('cavalry'), false)
  g.select(330, 680)
  assert.equal(g.build('stable', 550, 750), true)
  for (let i = 0; i < 220; i++) g.update(.05)
  assert.equal(g.buildings.some(b => b.type === 'stable' && b.progress === 1), true)
  assert.equal(g.train('cavalry'), true)
  assert.equal(g.train('aircraft'), false)
})

test('採集物必須運回主城才入帳，火器紀前不可採集燃料', () => {
  const g = new RTSGame('guoyu', 'jianguo', false)
  g.select(330, 680)
  const wood = g.wallets[0].wood
  g.command(470, 320)
  for (let i = 0; i < 140; i++) g.update(.05)
  const worker = g.units.find(u => u.team === 0 && u.type === 'worker' && u.carrying > 0)
  assert.ok(worker, '工人應在資源點裝載資源')
  assert.equal(g.wallets[0].wood, wood, '尚未運回時資源不可入帳')
  for (let i = 0; i < 400; i++) g.update(.05)
  assert.ok(g.wallets[0].wood > wood)
  assert.ok(worker.carrying < 50)

  g.selected = new Set([worker.id])
  g.command(630, 940)
  for (let i = 0; i < 500; i++) g.update(.05)
  assert.equal(g.wallets[0].fuel, 0)
  assert.equal(g.nodes.find(n => n.type === 'fuel' && n.x === 630).amount, 650)

  g.era[0] = 2
  g.selected = new Set([worker.id])
  g.command(630, 940)
  for (let i = 0; i < 600; i++) g.update(.05)
  assert.ok(g.wallets[0].fuel > 0)
  assert.ok(g.nodes.find(n => n.type === 'fuel' && n.x === 630).amount < 650)
})

test('領土建造與主城殲滅勝利，不存在旗台計時勝利', () => {
  const g = new RTSGame('shiyou')
  g.select(330, 680)
  assert.equal(g.build('house', 800, 800), false)
  assert.equal(g.build('house', 535, 725), true)
  assert.equal(BUILDING.house.era, 0)
  assert.equal('flagProgress' in g, false)
  g.buildings.find(b => b.team === 1 && b.type === 'hq').hp = 0
  g.update(.05)
  assert.equal(g.winner, 0)
})

test('V2 checkpoint 可 round-trip 還原且拒絕損毀資料', () => {
  const source = new RTSGame('guoyu', 'shiyou')
  source.select(330, 680)
  source.command(630, 940)
  for (let i = 0; i < 80; i++) source.update(.05)
  const saved = JSON.parse(JSON.stringify(source.checkpoint()))
  const restored = new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(saved), true)
  assert.equal(restored.stateHash(), source.stateHash())

  const before = restored.stateHash()
  saved.state.wallets[0].food += 1
  assert.equal(restored.restoreCheckpoint(saved), false)
  assert.equal(restored.stateHash(), before)
})

test('戰爭迷霧只顯示友軍視野範圍內的敵人', () => {
  const g = new RTSGame('jianguo')
  assert.equal(g.isVisible(0, { x: 1935, y: 730 }), false)
  g.units.find(u => u.team === 0 && u.type === 'worker').x = 1800
  g.units.find(u => u.team === 0 && u.type === 'worker').y = 730
  assert.equal(g.isVisible(0, { x: 1935, y: 730 }), true)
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

test('戰鬥命中建立會同步的傷害數字提示', () => {
  const g = new RTSGame('jianguo')
  const victim = g.units.find(u => u.team === 1 && u.type === 'infantry')
  victim.x = 450; victim.y = 730
  const before = victim.hp
  g.damage(victim, 22, 'infantry', 0)
  assert.equal(victim.hp, before - 22)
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

test('研發需符合時代、建築與資源，效果和 checkpoint 會同步', () => {
  const g = new RTSGame('jianguo', 'guoyu', false)
  assert.equal(g.research('logistics', 0), true)
  assert.equal(g.hasTech(0, 'logistics'), true)
  assert.equal(g.research('logistics', 0), false)
  assert.equal(g.research('weapons', 0), false)
  g.era[0] = 1
  g.buildings.push({ id: 9000, type: 'barracks', team: 0, x: 600, y: 700, hp: 430, maxHp: 430, progress: 1, queue: [] })
  assert.equal(g.research('weapons', 0), true)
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
  const hq = g.buildings.find(b => b.id === 9001)
  g.damage(hq, 100, 'infantry', 0)
  assert.equal(hq.hp, 1115)
  assert.deepEqual(g.checkpointFor(0).state.technologies[1], [])
  assert.deepEqual(g.checkpointFor(1).state.technologies[1], ['fortress'])
})

test('兵種相剋規則表支援步弓騎、攻城、海空與防空塔反制', () => {
  assert.equal(COUNTERS.archer.infantry, 1.35)
  assert.equal(COUNTERS.cavalry.archer, 1.45)
  assert.equal(COUNTERS.cannon.hq, 1.8)
  assert.equal(COUNTERS.bomber.warship, 1.25)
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
