import test from 'node:test'
import assert from 'node:assert/strict'
import { BUILDING, ERA_COST, RTSGame, landRegionAt } from '../src/v2/sim.ts'

// 困難 AI 更快擴張進攻（盤點 A-20，v1.763）：決策週期 1 秒、時代節奏
// 係數 0.78、常規總攻 480 秒、海軍出擊 240 秒、空軍出擊 360 秒、群島
// 登陸 180 秒、拓荒者目標與受威脅據點防禦塔目標提高。數值本身已在
// 程式內，本檔鎖住它們實際收斂的行為：建造者不得因威脅逃跑棄工
// （否則防禦塔永遠蓋不完）、偵察機應巡邏偵察（否則空軍出擊門檻開了
// 也因無可見目標而無攻勢）。
const makeGame = (difficulty = 'hard', mapId = 'lowland') => {
  const game = new RTSGame('jianguo', 'guoyu', true, 2, [1], undefined, mapId, difficulty, false)
  game.units = game.units.filter(u => u.team !== 1 || u.type === 'worker')
  return game
}
const rich = game => { game.wallets[1] = { food: 9000, wood: 9000, stone: 9000, metal: 9000, fuel: 9000 } }
const step = (game, seconds) => { for (let i = 0; i < seconds * 20; i++) game.update(.05) }

test('時代三缺少機場時不受策略預留卡住，且仍要求完整實付成本', () => {
  const game = makeGame('hard')
  game.era[1] = 3
  game.nuclearEraEnabled = true
  game.wallets[1] = { food: 0, wood: BUILDING.airfield.cost.wood, stone: BUILDING.airfield.cost.stone, metal: BUILDING.airfield.cost.metal, fuel: 0 }
  assert.equal(game.aiCanAffordBuilding(1, 'airfield'), true, '必要的空軍恢復不能被下一時代、運輸或島嶼預留金額卡住')
  game.wallets[1].metal = BUILDING.airfield.cost.metal - 1
  assert.equal(game.aiCanAffordBuilding(1, 'airfield'), false, '緊急重建仍須能實際支付機場成本')
})

test('缺少機場時各種直接 AI 購買不能花掉機場材料預留', () => {
  const game = makeGame('hard')
  game.era[1] = 2
  game.wallets[1] = { food: 5000, wood: BUILDING.airfield.cost.wood, stone: BUILDING.airfield.cost.stone, metal: BUILDING.airfield.cost.metal, fuel: 5000 }
  const spends = [
    ['transport', { food: 60, wood: 120 }],
    ['gunboat', { food: 55, wood: 105, metal: 35 }],
    ['cavalry', { food: 100, wood: 25, metal: 20 }],
    ['aa-vehicle', { wood: 45, metal: 115, fuel: 35 }],
    ['aircraft', { metal: 110, fuel: 60 }],
    ['bomber', { metal: 185, fuel: 135 }],
  ]
  for (const [label, spend] of spends) {
    const overlapsReservedResource = Object.entries(spend).some(([resource, amount]) => amount > 0 && BUILDING.airfield.cost[resource] > 0)
    assert.equal(game.aiCanSpendWithoutBlockingAirfield(1, { food: 0, wood: 0, stone: 0, metal: 0, fuel: 0, ...spend }), !overlapsReservedResource, `${label} must not spend any part of the exact wood/stone/metal airfield reserve`)
  }
})

test('時代三缺少機場時 AI 會按全額成本啟動機場施工', () => {
  const game = makeGame('hard')
  game.era[1] = 3
  game.nuclearEraEnabled = true
  const hq = game.buildings.find(building => building.team === 1 && building.type === 'hq')
  assert.ok(hq, 'AI must have its main base')
  const workers = game.units.filter(unit => unit.team === 1 && unit.type === 'worker')
  assert.ok(workers.length, 'AI needs a construction worker')
  const oldHouse = game.spawnBuilding(1, 'house', hq.x - 170, hq.y + 150)
  for (const worker of workers) {
    worker.x = hq.x
    worker.y = hq.y + 80
    worker.target = { x: hq.x + 160, y: hq.y + 90 }
    worker.harvestId = null
    worker.buildingId = oldHouse.id
    game.movementRoutes.set(worker.id, { goal: { x: worker.target.x, y: worker.target.y }, waypoints: [{ x: worker.target.x, y: worker.target.y }], index: 0 })
    game.movementProgress.set(worker.id, { goal: { x: worker.target.x, y: worker.target.y }, bestDistance: 180, lastProgressTick: game.tick })
    game.movementRetryAt.set(worker.id, { goal: { x: worker.target.x, y: worker.target.y }, tick: game.tick + 20 })
  }
  game.wallets[1] = { food: 0, wood: BUILDING.airfield.cost.wood, stone: BUILDING.airfield.cost.stone, metal: BUILDING.airfield.cost.metal, fuel: 0 }
  const started = game.aiMaintainBuilding(1, 'airfield', { x: hq.x + 315, y: hq.y - 255 })
  const airfield = game.buildings.find(building => building.team === 1 && building.type === 'airfield' && building.hp > 0)
  assert.equal(started, true, 'the missing era-three airfield should begin construction from actual affordable resources')
  assert.ok(airfield && airfield.progress < 1, 'AI should create an unfinished airfield instead of idling behind reserved funds')
  assert.ok(workers.some(worker => worker.buildingId === airfield.id), 'AI should reclaim eligible workers carrying existing movement orders for the airfield')
  assert.ok(workers.every(worker => !game.movementRoutes.has(worker.id) && !game.movementProgress.has(worker.id) && !game.movementRetryAt.has(worker.id)), 'reassigned builders must discard routes and retry state from their previous order')
  assert.equal(workers.filter(worker => worker.buildingId === oldHouse.id).length, 0, 'reclaimed builders must leave lower-priority construction before the shared build path binds them')
  assert.equal(game.wallets[1].wood, 0, 'airfield wood cost must be paid')
  assert.equal(game.wallets[1].stone, 0, 'airfield stone cost must be paid')
  assert.equal(game.wallets[1].metal, 0, 'airfield metal cost must be paid')
})

test('時代三未完工機場優先取得建造者，先於核設施與外島前哨', () => {
  const game = makeGame('hard')
  game.era[1] = 3
  const hq = game.buildings.find(building => building.team === 1 && building.type === 'hq')
  assert.ok(hq, 'AI must have its main base')
  game.units = game.units.filter(unit => !(unit.team === 1 && unit.type === 'worker'))
  const workers = Array.from({ length: 3 }, (_, index) => game.spawnUnit(1, 'worker', hq.x + 25 * index, hq.y + 70))
  const airfield = game.spawnBuilding(1, 'airfield', hq.x + 315, hq.y - 255)
  const nuclearPlant = game.spawnBuilding(1, 'nuclear-plant', hq.x - 260, hq.y - 220)
  const mechYard = game.spawnBuilding(1, 'mech-yard', hq.x - 270, hq.y + 220)
  const outpost = game.spawnBuilding(1, 'outpost', hq.x + 260, hq.y + 220)

  game.aiTurn(1)

  assert.ok(workers.every(worker => worker.buildingId === airfield.id), 'the emergency airfield should receive all available priority builders first')
  assert.ok([nuclearPlant, mechYard, outpost].every(building => workers.every(worker => worker.buildingId !== building.id)), 'lower-priority unfinished facilities must not claim airfield builders')
})

test('未完工機場接受首批建造者後仍可接手低優先工地的工人', () => {
  const game = makeGame('hard')
  game.era[1] = 3
  const hq = game.buildings.find(building => building.team === 1 && building.type === 'hq')
  assert.ok(hq, 'AI must have its main base')
  game.units = game.units.filter(unit => !(unit.team === 1 && unit.type === 'worker'))
  const workers = Array.from({ length: 3 }, (_, index) => game.spawnUnit(1, 'worker', hq.x + 20 * index, hq.y + 70))
  const airfield = game.spawnBuilding(1, 'airfield', hq.x + 315, hq.y - 255)
  airfield.progress = 0.2
  const nuclearPlant = game.spawnBuilding(1, 'nuclear-plant', hq.x - 260, hq.y - 220)
  nuclearPlant.progress = 0.2
  workers[0].buildingId = airfield.id
  workers[1].buildingId = nuclearPlant.id
  workers[2].buildingId = nuclearPlant.id

  const continued = game.aiMaintainBuilding(1, 'airfield', { x: airfield.x, y: airfield.y })

  assert.equal(continued, true, 'an unfinished emergency airfield should keep recruiting builders after the first construction call')
  assert.ok(workers.every(worker => worker.buildingId === airfield.id), 'all eligible builders must be reassigned from the lower-priority nuclear plant')
})

test('緊急機場沒有合格建造者時會取消死工地並返還未施工材料', () => {
  const game = makeGame('hard')
  game.era[1] = 3
  const hq = game.buildings.find(building => building.team === 1 && building.type === 'hq')
  assert.ok(hq, 'AI must have its main base')
  const workers = game.units.filter(unit => unit.team === 1 && unit.type === 'worker')
  assert.ok(workers.length, 'the recovery case needs the original scaffold builders')
  const airfield = game.spawnBuilding(1, 'airfield', hq.x + 315, hq.y - 255)
  airfield.progress = 0.35
  for (const worker of workers) {
    worker.buildingId = airfield.id
    worker.hp = 0
  }
  const walletBefore = game.wallets[1].wood

  const continued = game.aiMaintainBuilding(1, 'airfield', { x: airfield.x, y: airfield.y })

  assert.equal(continued, false, 'an emergency scaffold with no eligible builder must not be reported as continuing')
  assert.equal(game.buildings.some(building => building.id === airfield.id), false, 'the dead scaffold must be removed so the next AI turn can search for a reachable site')
  assert.ok(game.wallets[1].wood > walletBefore, 'unbuilt emergency-airfield materials must be refunded')
  assert.ok(workers.every(worker => worker.buildingId === undefined), 'dead workers must not remain assigned to a cancelled emergency scaffold')
})

test('玩家緊急機場工人路線停滯時不會被 AI 恢復邏輯自動拆除', () => {
  const game = new RTSGame('jianguo', 'guoyu', true, 2, [], undefined, 'lowland', 'hard', false)
  game.era[0] = 3
  const hq = game.buildings.find(building => building.team === 0 && building.type === 'hq')
  assert.ok(hq, 'the player must have a main base')
  const worker = game.units.find(unit => unit.team === 0 && unit.type === 'worker')
  assert.ok(worker, 'the player must have a builder')
  const airfield = game.spawnBuilding(0, 'airfield', hq.x + 315, hq.y - 255)
  const workPoint = game.constructionWorkPoint(airfield, 0, 1)
  assert.ok(workPoint, 'the stalled builder must have a valid work point')
  worker.buildingId = airfield.id
  worker.target = { ...workPoint }
  worker.x = airfield.x + BUILDING.airfield.radius + 80
  worker.y = airfield.y
  game.movementProgress.set(worker.id, { goal: { ...workPoint }, bestDistance: Math.hypot(worker.x - workPoint.x, worker.y - workPoint.y), lastProgressTick: game.tick - 180 })
  game.move = () => {}

  game.update(0.05)

  assert.ok(game.buildings.some(building => building.id === airfield.id), 'only an AI with a recovery loop may cancel a stalled emergency airfield')
  assert.equal(airfield.progress, 0, 'a stalled route must not silently delete the unfinished player scaffold')
})

test('時代三缺機場時工人會優先補足機場所需石材', () => {
  const game = makeGame('hard')
  game.era[1] = 3
  const workers = game.units.filter(unit => unit.team === 1 && unit.type === 'worker')
  assert.ok(workers.length, 'AI needs a worker to gather the missing construction resource')
  const worker = workers.at(-1)
  const stoneNode = game.nodes.find(node => node.type === 'stone' && node.amount > 0 && node.starterFor === 1)
  assert.ok(stoneNode, 'the fixture needs a stone node assigned to this AI start')
  worker.x = stoneNode.x
  worker.y = stoneNode.y
  game.wallets[1] = { food: 0, wood: BUILDING.airfield.cost.wood, stone: 0, metal: BUILDING.airfield.cost.metal, fuel: 0 }

  game.aiTurn(1)

  assert.equal(worker.aiResourceTarget, 'stone', 'airfield construction cost must participate in the AI harvest goal even when no era-upgrade goal is active')
  assert.equal(game.nodes.find(node => node.id === worker.harvestId)?.type, 'stone', 'the selected harvest node must match the missing airfield resource')
  assert.equal(game.buildings.some(building => building.team === 1 && building.type === 'airfield' && building.hp > 0), false, 'AI must not start the airfield before it can pay the full stone cost')
  assert.equal(game.wallets[1].wood, BUILDING.airfield.cost.wood, 'failed affordability must not partially spend airfield wood')
  assert.equal(game.wallets[1].metal, BUILDING.airfield.cost.metal, 'failed affordability must not partially spend airfield metal')
})

test('AI 先補到可換木門檻，再以金屬換木且保留機場金屬', () => {
  const game = makeGame('standard')
  game.era[1] = 3
  game.time = 400
  game.technologies[1].push('trade')
  game.wallets[1] = { food: 650, wood: 0, stone: 600, metal: 280, fuel: 800 }
  // Keep this fixture on the market/budget path: workers and trade still run,
  // while unrelated construction, research, era upgrades and unit purchases
  // cannot alter the exact reserve arithmetic being observed.
  game.aiMaintainBuilding = () => false
  game.aiExpandIsland = () => {}
  game.build = () => false
  game.train = () => false
  game.research = () => false

  game.aiTurn(1)

  assert.equal(game.wallets[1].metal, 340, 'one food-to-metal trade should reach the reserved metal plus one metal-to-wood cost')
  assert.equal(game.wallets[1].wood, 0, 'the import occurs on the next AI decision after the conversion raises metal')

  game.aiTurn(1)

  assert.equal(game.wallets[1].wood, 100, 'AI should import wood instead of stalling below the metal reserve gate')
  assert.equal(game.wallets[1].metal, BUILDING.airfield.cost.metal, 'wood import must leave the full airfield metal reserve intact')
})

test('最後一名工人被綁在已摧毀機場時仍會接手重建', () => {
  const game = makeGame('hard')
  game.era[1] = 3
  const hq = game.buildings.find(building => building.team === 1 && building.type === 'hq')
  assert.ok(hq, 'AI must have its main base')
  const worker = game.units.find(unit => unit.team === 1 && unit.type === 'worker')
  assert.ok(worker, 'AI needs its last construction worker')
  const wreckedAirfield = game.spawnBuilding(1, 'airfield', hq.x + 315, hq.y - 255, true)
  wreckedAirfield.hp = 0
  worker.x = hq.x
  worker.y = hq.y + 80
  worker.target = null
  worker.harvestId = null
  worker.buildingId = wreckedAirfield.id
  game.wallets[1] = { food: 0, wood: BUILDING.airfield.cost.wood, stone: BUILDING.airfield.cost.stone, metal: BUILDING.airfield.cost.metal, fuel: 0 }

  const started = game.aiMaintainBuilding(1, 'airfield', { x: hq.x + 315, y: hq.y - 255 })
  const rebuiltAirfield = game.buildings.find(building => building.team === 1 && building.type === 'airfield' && building.hp > 0)

  assert.equal(started, true, 'a worker assigned to an airfield wreck must be eligible for emergency rebuild')
  assert.ok(rebuiltAirfield && rebuiltAirfield.id !== wreckedAirfield.id && rebuiltAirfield.progress < 1, 'AI should create a new unfinished airfield around its HQ')
  assert.equal(worker.buildingId, rebuiltAirfield.id, 'the only worker should be transferred to the replacement airfield')
})

test('緊急機場可收回尚未登船的渡船預約工人', () => {
  const game = makeGame('hard')
  game.era[1] = 3
  const hq = game.buildings.find(building => building.team === 1 && building.type === 'hq')
  assert.ok(hq, 'AI must have its main base')
  game.units = game.units.filter(unit => !(unit.team === 1 && unit.type === 'worker'))
  const worker = game.spawnUnit(1, 'worker', hq.x + 40, hq.y + 80)
  const transport = game.spawnUnit(1, 'transport', hq.x + 60, hq.y + 90)
  worker.target = { x: hq.x + 300, y: hq.y + 120 }
  worker.harvestId = null
  worker.boardTargetId = transport.id
  transport.target = { x: hq.x + 300, y: hq.y + 120 }
  transport.aiTransportDestinationRegion = 4

  const started = game.aiMaintainBuilding(1, 'airfield', { x: hq.x + 315, y: hq.y - 255 })
  const airfield = game.buildings.find(building => building.team === 1 && building.type === 'airfield' && building.hp > 0)

  assert.equal(started, true, 'the emergency airfield should reclaim a worker reserved for a lower-priority ferry trip')
  assert.ok(airfield && worker.buildingId === airfield.id, 'the reclaimed worker must become an airfield builder')
  assert.equal(worker.boardTargetId, null, 'the worker must be removed from the ferry boarding reservation')
  assert.equal(transport.target, null, 'an otherwise unused transport must stop following the cancelled worker trip')
  assert.equal(transport.aiTransportDestinationRegion, undefined, 'the stale ferry destination must be cleared')
})

test('困難 AI 決策週期為 1 秒，標準 3 秒、容易 10 秒', () => {
  for (const [difficulty, expected] of [['hard', 10], ['standard', 3], ['easy', 1]]) {
    const game = makeGame(difficulty)
    let calls = 0
    const orig = game.aiTurn.bind(game)
    game.aiTurn = t => { calls++; return orig(t) }
    step(game, 10)
    assert.equal(calls, expected, `${difficulty} 10 秒內應有 ${expected} 次 aiTurn，實際 ${calls}`)
  }
})

test('各難度出擊門檻：困難總攻 480、海軍 240、空軍 360、群島登陸 180', () => {
  const gates = (difficulty, mapId = 'lowland') => {
    const game = makeGame(difficulty, mapId)
    game.era[1] = 3
    const at = t => { game.time = t; return game.aiShouldAssault(1) }
    const naval = t => { game.time = t; return game.aiShouldNavalSortie(1) }
    const air = t => { game.time = t; return game.aiShouldAirSortie(1) }
    return { at, naval, air }
  }
  const hard = gates('hard')
  assert.equal(hard.at(480), false, '困難總攻 480 秒整不應觸發')
  assert.equal(hard.at(481), true, '困難總攻 481 秒應觸發')
  assert.equal(hard.naval(240), false, '困難海軍 240 秒整不應出擊')
  assert.equal(hard.naval(241), true, '困難海軍 241 秒應出擊')
  assert.equal(hard.air(360), false, '困難空軍 360 秒整不應出擊')
  assert.equal(hard.air(361), true, '困難空軍 361 秒應出擊')
  const standard = gates('standard')
  assert.equal(standard.at(720), false, '標準總攻 720 秒整不應觸發')
  assert.equal(standard.at(721), true, '標準總攻 721 秒應觸發')
  assert.equal(standard.naval(361), true, '標準海軍 361 秒應出擊')
  assert.equal(standard.air(541), true, '標準空軍 541 秒應出擊')
  const easy = gates('easy')
  assert.equal(easy.at(1201), true, '容易總攻 1201 秒應觸發')
  assert.equal(easy.naval(661), true, '容易海軍 661 秒應出擊')
  assert.equal(easy.air(901), true, '容易空軍 901 秒應出擊')
  for (const [difficulty, closed, open] of [['hard', 180, 181], ['standard', 200, 201], ['easy', 720, 721]]) {
    const game = makeGame(difficulty, 'isles')
    game.era[1] = 1
    game.time = closed
    assert.equal(game.aiShouldLandOnIsles(1), false, `${difficulty} 群島登陸 ${closed} 秒不應觸發`)
    game.time = open
    assert.equal(game.aiShouldLandOnIsles(1), true, `${difficulty} 群島登陸 ${open} 秒應觸發`)
  }
  const nuclearStandard=makeGame('standard','isles')
  nuclearStandard.nuclearEraEnabled=true
  nuclearStandard.era[1]=1
  nuclearStandard.time=300
  assert.equal(nuclearStandard.aiShouldLandOnIsles(1),false,'核能規則開啟時標準群島 AI 300 秒整不應觸發')
  nuclearStandard.time=301
  assert.equal(nuclearStandard.aiShouldLandOnIsles(1),true,'核能規則開啟時標準群島 AI 301 秒應觸發')
})

test('時代節奏：困難 0.78 係數使升時代早於標準、標準早於容易', () => {
  // 資源充足時實測升時代時間（探測值：困難時代 1 約 65 秒、標準約 82 秒、
  // 容易約 174 秒；困難時代 2 約 138 秒、標準約 173 秒）。直接以 aiTurn
  // 測門檻會被同一回合的研究佇列擋住（升時代需等研究完成），故以逐步
  // 推進的對局時間驗證，界線留有餘裕。
  const eraAt = (difficulty, seconds) => {
    const game = makeGame(difficulty)
    rich(game)
    step(game, seconds)
    return game.era[1]
  }
  assert.equal(eraAt('hard', 55), 0, '困難 55 秒尚未升時代 1')
  assert.ok(eraAt('hard', 90) >= 1, '困難 90 秒內應升時代 1')
  assert.ok(eraAt('hard', 160) >= 2, '困難 160 秒內應升時代 2')
  assert.equal(eraAt('standard', 70), 0, '標準 70 秒尚未升時代 1')
  assert.ok(eraAt('standard', 110) >= 1, '標準 110 秒內應升時代 1')
  assert.equal(eraAt('standard', 160), 1, '標準 160 秒應仍在時代 1')
  assert.equal(eraAt('easy', 150), 0, '容易 150 秒尚未升時代 1')
  assert.ok(eraAt('easy', 200) >= 1, '容易 200 秒內應升時代 1')
})

test('拓荒者目標：困難多於標準、標準多於容易', () => {
  for (const [difficulty, era, expected] of [
    ['hard', 0, 9], ['hard', 3, 11],
    ['standard', 0, 6], ['standard', 3, 8],
    ['easy', 0, 5], ['easy', 3, 7],
  ]) {
    const game = makeGame(difficulty)
    game.era[1] = era
    rich(game)
    const hq = game.buildings.find(b => b.team === 1 && b.type === 'hq')
    for (let i = 0; i < 6; i++) game.spawnBuilding(1, 'house', hq.x - 170 - i * 90, hq.y + 150, true)
    for (let i = 0; i < 40; i++) { game.aiTurn(1); step(game, 3) }
    const workers = game.units.filter(u => u.team === 1 && u.type === 'worker').length
    const queued = game.buildings.filter(b => b.team === 1).reduce((s, b) => s + b.queue.filter(q => q.type === 'worker').length, 0)
    assert.equal(workers + queued, expected, `${difficulty} 時代 ${era} 拓荒者目標應為 ${expected}，實際 ${workers + queued}`)
  }
})

test('受威脅據點防禦塔：困難蓋 3 座、標準蓋 1 座，建造者不得逃跑棄工', () => {
  for (const [difficulty, expected] of [['hard', 3], ['standard', 1]]) {
    const game = makeGame(difficulty)
    game.era[1] = 1
    rich(game)
    const hq = game.buildings.find(b => b.team === 1 && b.type === 'hq')
    const threat = game.spawnUnit(0, 'infantry', hq.x - 200, hq.y)
    threat.hp = 99999
    threat.maxHp = 99999
    step(game, 60)
    const towers = game.buildings.filter(b => b.team === 1 && b.type === 'tower')
    assert.equal(towers.length, expected, `${difficulty} 60 秒內受威脅據點應有 ${expected} 座防禦塔，實際 ${towers.length}`)
    assert.ok(towers.every(b => b.progress >= 1), `${difficulty} 防禦塔應在 60 秒內完工 (${JSON.stringify({towers:towers.map(building=>({id:building.id,x:Math.round(building.x),y:Math.round(building.y),progress:Number(building.progress.toFixed(3)),builderIds:game.units.filter(unit=>unit.buildingId===building.id&&unit.hp>0).map(unit=>unit.id)})),workers:game.units.filter(unit=>unit.team===1&&unit.type==='worker'&&unit.hp>0).map(unit=>({id:unit.id,x:Math.round(unit.x),y:Math.round(unit.y),buildingId:unit.buildingId??null,target:unit.target,behavior:unit.behavior}))})})`)
  }
})

test('威脅逼近時施工中的拓荒者不棄工：同一建造者蓋完防禦塔', () => {
  const game = makeGame('hard')
  game.era[1] = 1
  rich(game)
  const hq = game.buildings.find(b => b.team === 1 && b.type === 'hq')
  const threat = game.spawnUnit(0, 'infantry', hq.x - 200, hq.y)
  threat.hp = 99999
  threat.maxHp = 99999
  let lastBuilderId = null
  let abandonCount = 0
  for (let s = 0; s < 30; s++) {
    step(game, 1)
    const tower = game.buildings.find(b => b.team === 1 && b.type === 'tower')
    const builder = tower ? game.units.find(u => u.buildingId === tower.id) : null
    if (lastBuilderId !== null && builder && builder.id !== lastBuilderId) abandonCount++
    if (builder) lastBuilderId = builder.id
  }
  const tower = game.buildings.find(b => b.team === 1 && b.type === 'tower')
  assert.ok(tower && tower.progress >= 1, `防禦塔應在 30 秒內完工，實際進度 ${tower?.progress}`)
  assert.equal(abandonCount, 0, `建造者 30 秒內不得換手，實際換手 ${abandonCount} 次`)
})

test('偵察機應巡邏偵察：未到出擊時間即派巡邏，有可見目標即接敵', () => {
  const game = makeGame('hard')
  game.era[1] = 3
  game.time = 300
  const hq = game.buildings.find(b => b.team === 1 && b.type === 'hq')
  const scout = game.spawnUnit(1, 'aircraft', hq.x + 100, hq.y)
  game.aiTurn(1)
  assert.ok(scout.patrol, '時代 3 偵察機在 300 秒（未到出擊時間）即應取得巡邏任務')
  assert.equal(scout.behavior, 'patrol', '偵察機行為應為巡邏')
  const enemy = game.spawnUnit(0, 'infantry', scout.x + 200, scout.y)
  game.time = 400
  game.aiTurn(1)
  assert.equal(scout.targetId, enemy.id, '360 秒出擊門檻開後，偵察機應接敵可見的敵軍')
})

test('無可見目標時攔截機與轟炸機仍維持舊行為：命令清空、原地待命', () => {
  const game = makeGame('hard')
  game.era[1] = 3
  game.time = 400
  const hq = game.buildings.find(b => b.team === 1 && b.type === 'hq')
  const interceptor = game.spawnUnit(1, 'interceptor', hq.x + 100, hq.y)
  const bomber = game.spawnUnit(1, 'bomber', hq.x + 130, hq.y)
  game.aiTurn(1)
  assert.equal(interceptor.targetId, null, '無可見目標時攔截機不應取得目標')
  assert.equal(bomber.targetId, null, '無可見目標時轟炸機不應取得目標')
  assert.equal(interceptor.patrol, undefined, '攔截機不應取得偵察巡邏')
  assert.equal(bomber.patrol, undefined, '轟炸機不應取得偵察巡邏')
})

test('完整對局：困難 AI 陸軍首攻在 480 秒總攻門檻發生，空軍則在 360 秒出擊門檻後接敵', () => {
  const game = makeGame('hard')
  const landTypes = ['infantry', 'archer', 'cavalry', 'cannon', 'aa-vehicle', 'giant-mech']
  const airTypes = ['aircraft', 'interceptor', 'bomber']
  let firstLandAssault = null
  let firstAirTarget = null
  const airfieldAttempts = []
  let previousAirfieldStarted = false
  let previousAirfieldCanAfford = null
  let previousAirfieldComplete = null
  let previousAirfieldDiagnosticSignature = ''
  let activeAirfieldDiagnostics = null
  let aiTurnCalls = 0
  let airfieldMaintainCalls = 0
  const airfieldRecoveryEvents = []
  const airfieldBudgetBlocks = { total: 0, byAttempt: {} }
  const airfieldConstructionTimeline = []
  const airfieldWorkTimeline = []
  let nextAirfieldWorkSample = 0
  const eraProgressionTimeline = []
  const eraAdvanceEvents = []
  let nextEraProgressionSample = 0
  let previousEraProgressionState = ''
  let captureAiSpending = false
  const aiSpendEvents = []
  const aiTurn = game.aiTurn.bind(game)
  const advance = game.advance.bind(game)
  const build = game.build.bind(game)
  const train = game.train.bind(game)
  const research = game.research.bind(game)
  const trade = game.trade.bind(game)
  const maintainBuilding = game.aiMaintainBuilding.bind(game)
  const buildFailureReason = game.buildFailureReason.bind(game)
  const constructionWorkPoint = game.constructionWorkPoint.bind(game)
  const summarizeAirfieldRoute = unitId => {
    const route = game.movementRoutes.get(unitId)
    if (!route) return null
    const nextWaypoint = route.waypoints[route.index]
    return {
      goal: { x: Math.round(route.goal.x), y: Math.round(route.goal.y) },
      index: route.index,
      waypointCount: route.waypoints.length,
      remainingWaypoints: Math.max(0, route.waypoints.length - route.index),
      nextWaypoint: nextWaypoint ? { x: Math.round(nextWaypoint.x), y: Math.round(nextWaypoint.y) } : null,
      bypassObstacleId: route.bypassObstacleId ?? null,
      bypassDirection: route.bypassDirection ?? null,
      openWaterDetour: route.openWaterDetour === true,
    }
  }
  const trackAiSpend = (kind, team, details, action) => {
    const before = team === 1 ? { ...game.wallets[team] } : null
    const airfieldReserveActive = team === 1 && game.aiNeedsAirfieldReserve(team)
    const accepted = action()
    if (captureAiSpending && team === 1) {
      const after = { ...game.wallets[team] }
      const delta = Object.fromEntries(Object.keys(after).map(resource => [resource, before[resource] - after[resource]]))
      if (airfieldReserveActive && accepted && Object.keys(BUILDING.airfield.cost).some(resource => delta[resource] > 0)) {
        aiSpendEvents.push({ tick: game.tick, time: Number(game.time.toFixed(1)), kind, ...details, delta, wallet: after })
        if (aiSpendEvents.length > 96) aiSpendEvents.splice(0, aiSpendEvents.length - 96)
      }
    }
    return accepted
  }
  game.build = (type, x, y, team = 0, workerIds) => trackAiSpend('build', team, { type, x: Math.round(x), y: Math.round(y) }, () => build(type, x, y, team, workerIds))
  game.train = (type, team = 0, producerId) => trackAiSpend('train', team, { type, producerId: producerId ?? null }, () => train(type, team, producerId))
  game.research = (tech, team = 0) => trackAiSpend('research', team, { tech }, () => research(tech, team))
  game.trade = (deal, team = 0) => trackAiSpend('trade', team, { deal }, () => trade(deal, team))
  game.aiTurn = team => {
    if (team === 1) aiTurnCalls++
    const beforeEra = team === 1 ? game.era[team] : null
    captureAiSpending = team === 1
    let result
    try { result = aiTurn(team) } finally { captureAiSpending = false }
    if (team === 1) {
      const nextEra = game.era[team] + 1
      const airfield = game.buildings.find(building => building.team === team && building.type === 'airfield' && building.hp > 0)
      const airfieldNeeded = !airfield || airfield.progress < 1
      const airfieldAffordable = airfieldNeeded ? game.aiCanAffordBuilding(team, 'airfield') : null
      const state = `${game.era[team]}:${game.eraQueue[team]?.target ?? '-'}:${Boolean(airfield)}:${Boolean(airfield && airfield.progress >= 1)}:${airfieldAffordable}`
      if (game.time >= nextEraProgressionSample || beforeEra !== game.era[team] || state !== previousEraProgressionState) {
        eraProgressionTimeline.push({ tick: game.tick, time: Number(game.time.toFixed(1)), era: game.era[team], maxEra: game.maxEra, nextEra, eraQueue: game.eraQueue[team] ? { target: game.eraQueue[team].target, remaining: Number(game.eraQueue[team].remaining.toFixed(1)) } : null, eraAffordable: nextEra <= game.maxEra && nextEra < ERA_COST.length && game.canAfford(team, ERA_COST[nextEra]), airfieldNeeded: game.aiNeedsAirfieldReserve(team), airfieldAffordable, airfield: airfield ? { id: airfield.id, progress: Number(airfield.progress.toFixed(3)), hp: Math.round(airfield.hp) } : null, wallet: { ...game.wallets[team] } })
        if (eraProgressionTimeline.length > 96) eraProgressionTimeline.splice(1, eraProgressionTimeline.length - 96)
        nextEraProgressionSample = game.time + 10
        previousEraProgressionState = state
      }
    }
    return result
  }
  game.advance = team => {
    const before = team === 1 ? { era: game.era[team], wallet: { ...game.wallets[team] }, time: Number(game.time.toFixed(1)), airfieldReserveActive: game.aiNeedsAirfieldReserve(team) } : null
    const result = advance(team)
    if (team === 1) {
      eraAdvanceEvents.push({ ...before, target: before.era + 1, accepted: result, remaining: game.eraQueue[team]?.remaining ?? null })
      if (eraAdvanceEvents.length > 24) eraAdvanceEvents.splice(0, eraAdvanceEvents.length - 24)
      if (captureAiSpending && before.airfieldReserveActive && result) {
        const after = { ...game.wallets[team] }
        const delta = Object.fromEntries(Object.keys(after).map(resource => [resource, before.wallet[resource] - after[resource]]))
        if (Object.keys(BUILDING.airfield.cost).some(resource => delta[resource] > 0)) {
          aiSpendEvents.push({ tick: game.tick, time: before.time, kind: 'advance', target: before.era + 1, delta, wallet: after })
          if (aiSpendEvents.length > 96) aiSpendEvents.splice(0, aiSpendEvents.length - 96)
        }
      }
    }
    return result
  }
  game.aiBuildDiagnosticObserver = event => {
    if (event.team !== 1 || event.buildingType !== 'airfield') return
    if (event.reason.startsWith('abandoned-')) airfieldRecoveryEvents.push({ time: Number(game.time.toFixed(1)), reason: event.reason, x: event.x, y: event.y, assignedWorkers: event.assignedWorkers, candidateWorkers: event.candidateWorkers })
    if (event.stage === 'existing-site' && event.reason === 'workers-assigned') {
      const building = game.buildings.find(candidate => candidate.team === 1 && candidate.type === 'airfield' && candidate.hp > 0 && candidate.progress < 1)
      if (building) {
        const workRadius = BUILDING.airfield.radius + 30
        const builders = game.units.filter(unit => unit.buildingId === building.id && unit.hp > 0 && unit.embarkedOn === null).sort((a, b) => a.id - b.id)
        airfieldConstructionTimeline.push({ tick: game.tick, time: Number(game.time.toFixed(1)), buildingId: building.id, progress: Number(building.progress.toFixed(3)), workRadius, builders: builders.map((unit, index) => {
          const movement = game.movementProgress.get(unit.id)
          const workPoint = game.constructionWorkPoint(building, index, Math.max(1, builders.length))
          return { id: unit.id, x: Math.round(unit.x), y: Math.round(unit.y), distance: Math.round(Math.hypot(unit.x - building.x, unit.y - building.y)), inWorkRadius: Math.hypot(unit.x - building.x, unit.y - building.y) <= workRadius, workPoint, route: summarizeAirfieldRoute(unit.id), movement: movement ? { lastProgressTick: movement.lastProgressTick, bestDistance: Math.round(movement.bestDistance) } : null }
        }) })
        if (airfieldConstructionTimeline.length > 96) airfieldConstructionTimeline.splice(0, airfieldConstructionTimeline.length - 96)
      }
    }
    if (!activeAirfieldDiagnostics) return
    if (event.stage === 'precheck') activeAirfieldDiagnostics.precheckRejections[event.reason] = (activeAirfieldDiagnostics.precheckRejections[event.reason] ?? 0) + 1
    else if (event.stage === 'candidate') {
      if (event.reason === 'considered') activeAirfieldDiagnostics.candidateSites++
      else {
        activeAirfieldDiagnostics.prefilterRejections[event.reason] = (activeAirfieldDiagnostics.prefilterRejections[event.reason] ?? 0) + 1
        const samples = activeAirfieldDiagnostics.prefilterExamples[event.reason] ??= []
        if (samples.length < 3) samples.push({ x: Math.round(event.x), y: Math.round(event.y) })
      }
    } else if (event.stage === 'existing-site') {
      activeAirfieldDiagnostics.existingSiteAttempts++
      activeAirfieldDiagnostics.existingSiteResults.push({ reason: event.reason, x: event.x, y: event.y, assignedWorkers: event.assignedWorkers, candidateWorkers: event.candidateWorkers })
    } else {
      activeAirfieldDiagnostics.acceptedSites++
      activeAirfieldDiagnostics.acceptedSite = { x: Math.round(event.x), y: Math.round(event.y) }
    }
  }
  game.buildFailureReason = (type, x, y, team, workerIds, allowEmergencyAirfieldReassignment) => {
    const reason = buildFailureReason(type, x, y, team, workerIds, allowEmergencyAirfieldReassignment)
    if (team === 1 && type === 'airfield' && activeAirfieldDiagnostics) {
      activeAirfieldDiagnostics.validatorCalls++
      if (reason) {
        activeAirfieldDiagnostics.siteRejections[reason] = (activeAirfieldDiagnostics.siteRejections[reason] ?? 0) + 1
        const samples = activeAirfieldDiagnostics.siteRejectionExamples[reason] ??= []
        if (samples.length < 3) samples.push({ x: Math.round(x), y: Math.round(y) })
      }
    }
    return reason
  }
  game.constructionWorkPoint = (building, index, count) => {
    const point = constructionWorkPoint(building, index, count)
    if (building.type === 'airfield' && building.team === 1 && activeAirfieldDiagnostics) {
      activeAirfieldDiagnostics.workPointCalls++
      if (!point) activeAirfieldDiagnostics.workPointFailures++
    }
    return point
  }
  game.aiAirfieldBudgetDiagnosticObserver = event => {
    if (event.team !== 1) return
    // A one-second hard-AI cadence can produce more than 128 repeated reserve
    // blocks in the 501-second case. Keep bounded first/recent examples plus
    // an unbounded-in-time, finite-key aggregate instead of dropping history.
    const blockedResources = Object.keys(event.airfieldCost).filter(resource => event.wallet[resource] - event.spend[resource] < event.airfieldCost[resource]).sort()
    const key = `${event.unitType ?? 'unknown'}:${blockedResources.join('+') || 'unknown'}`
    const sample = { tick: game.tick, time: Number(game.time.toFixed(1)), unitType: event.unitType ?? null, blockedResources, spend: event.spend, wallet: event.wallet, airfieldCost: event.airfieldCost, reserve: event.reserve }
    const summary = airfieldBudgetBlocks.byAttempt[key] ??= { count: 0, firstTick: game.tick, lastTick: game.tick, firstSamples: [], recentSamples: [] }
    airfieldBudgetBlocks.total++
    summary.count++
    summary.firstTick = Math.min(summary.firstTick, game.tick)
    summary.lastTick = game.tick
    if (summary.firstSamples.length < 4) summary.firstSamples.push(sample)
    summary.recentSamples.push(sample)
    if (summary.recentSamples.length > 4) summary.recentSamples.shift()
  }
  game.aiMaintainBuilding = (team, type, origin) => {
    if (team === 1 && type === 'airfield') airfieldMaintainCalls++
    const walletBefore = team === 1 && type === 'airfield' ? { ...game.wallets[team] } : null
    const canAfford = team === 1 && type === 'airfield' ? game.aiCanAffordBuilding(team, type) : undefined
    const airfieldComplete = team === 1 && game.buildings.some(building => building.team === team && building.type === 'airfield' && building.hp > 0 && building.progress >= 1)
    const eligibleWorkers = team === 1 && type === 'airfield' ? game.units.filter(unit => game.aiEligibleAirfieldBuilder(team, unit)) : []
    const emergencyAirfield = team === 1 && type === 'airfield' && game.era[team] >= 3 && !game.buildings.some(building => building.team === team && building.type === 'airfield' && building.hp > 0)
    // Match aiBuildBuilding() exactly: during emergency recovery every
    // eligible worker is considered, including workers with ordinary move
    // orders and no harvest assignment. Under-counting these workers makes
    // the long-match failure report point at the wrong stage.
    const constructionWorkers = eligibleWorkers.filter(unit => unit.harvestId !== null || unit.target === null || unit.buildingId !== undefined || emergencyAirfield || !airfieldComplete)
    if (team === 1 && type === 'airfield') activeAirfieldDiagnostics = { precheckRejections: {}, candidateSites: 0, prefilterRejections: {}, prefilterExamples: {}, acceptedSites: 0, acceptedSite: null, existingSiteAttempts: 0, existingSiteResults: [], validatorCalls: 0, siteRejections: {}, siteRejectionExamples: {}, workPointCalls: 0, workPointFailures: 0 }
    const started = maintainBuilding(team, type, origin)
    const siteDiagnostics = team === 1 && type === 'airfield' ? activeAirfieldDiagnostics : null
    if (team === 1 && type === 'airfield') activeAirfieldDiagnostics = null
    if (team === 1 && type === 'airfield') {
      const nowAirfieldComplete = game.buildings.some(building => building.team === team && building.type === 'airfield' && building.hp > 0 && building.progress >= 1)
      const affordabilityChanged = previousAirfieldCanAfford !== null && canAfford !== previousAirfieldCanAfford
      const completionChanged = previousAirfieldComplete === false && (airfieldComplete || nowAirfieldComplete)
      const diagnosticSignature = JSON.stringify({ eligibleWorkers: eligibleWorkers.length, constructionWorkers: constructionWorkers.length, siteDiagnostics })
      const diagnosticsChanged = diagnosticSignature !== previousAirfieldDiagnosticSignature
      const record = airfieldAttempts.length === 0 || game.tick % (20 * 60) === 0 || started && !previousAirfieldStarted || affordabilityChanged || completionChanged || diagnosticsChanged
      previousAirfieldStarted = started
      previousAirfieldCanAfford = canAfford
      previousAirfieldComplete = airfieldComplete || nowAirfieldComplete
      previousAirfieldDiagnosticSignature = diagnosticSignature
      if (record) {
        const hq=game.buildings.find(building=>building.team===team&&building.type==='hq')
        const hqRegion=hq?landRegionAt(game.mapId,hq.x,hq.y):-1
        const resourceInventory=Object.fromEntries(['food','wood','stone','metal','fuel'].map(resource=>[resource,game.nodes.filter(node=>node.type===resource&&landRegionAt(game.mapId,node.x,node.y)===hqRegion).reduce((total,node)=>total+Math.max(0,node.amount),0)]))
        airfieldAttempts.push({
          time: Number(game.time.toFixed(1)), era: game.era[team], canAfford, affordabilityChanged, airfieldComplete: nowAirfieldComplete, completionChanged, started, diagnosticsChanged, siteDiagnostics,
          eligibleWorkerCount: eligibleWorkers.length,
          constructionWorkerCount: constructionWorkers.length,
          workersWithOrders: constructionWorkers.filter(unit => unit.target !== null && unit.harvestId === null).map(unit => ({ id: unit.id, target: unit.target, buildingId: unit.buildingId ?? null })),
          walletBefore,
          walletAfter: { ...game.wallets[team] },
          resourceInventory,
          airfields: game.buildings.filter(building => building.team === team && building.type === 'airfield').map(building => ({ id: building.id, hp: Math.round(building.hp), progress: Number(building.progress.toFixed(2)), x: Math.round(building.x), y: Math.round(building.y) })),
          construction: game.buildings.filter(building => building.team === team && building.type === 'airfield' && building.hp > 0 && building.progress < 1).map(building => {
            const workRadius = BUILDING.airfield.radius + 30
            const builders = game.units.filter(unit => unit.buildingId === building.id && unit.hp > 0 && unit.embarkedOn === null).sort((a, b) => a.id - b.id)
            return { buildingId: building.id, x: Math.round(building.x), y: Math.round(building.y), progress: Number(building.progress.toFixed(3)), workRadius, builders: builders.map((unit, index) => {
              const movement = game.movementProgress.get(unit.id)
              const workPoint = game.constructionWorkPoint(building, index, Math.max(1, builders.length))
              return { id: unit.id, x: Math.round(unit.x), y: Math.round(unit.y), distance: Math.round(Math.hypot(unit.x - building.x, unit.y - building.y)), inWorkRadius: Math.hypot(unit.x - building.x, unit.y - building.y) <= workRadius, workPoint, route: summarizeAirfieldRoute(unit.id), movement: movement ? { lastProgressTick: movement.lastProgressTick, bestDistance: Math.round(movement.bestDistance) } : null }
            }) }
          }),
          workers: game.units.filter(unit => unit.team === team && unit.type === 'worker' && unit.hp > 0).map(unit => { const node=game.nodes.find(candidate=>candidate.id===unit.harvestId); return { id: unit.id, x: Math.round(unit.x), y: Math.round(unit.y), building: game.buildings.find(building => building.id === unit.buildingId)?.type ?? null, buildingId: unit.buildingId ?? null, resourceTarget: unit.aiResourceTarget ?? null, carrying: Number(unit.carrying.toFixed(1)), carryResource: unit.carryResource, harvest: unit.harvestId, harvestResource: node?.type ?? null, harvestAmount: node ? Math.round(node.amount) : null, target: unit.target, route: game.movementRoutes.get(unit.id)?.goal ?? null, retryAt: game.movementRetryAt.get(unit.id)?.tick ?? null } })
        })
        if (airfieldAttempts.length > 32) airfieldAttempts.splice(1, airfieldAttempts.length - 32)
      }
    }
    return started
  }
  const update = game.update.bind(game)
  game.update = dt => {
    const result = update(dt)
    if (game.time < nextAirfieldWorkSample) return result
    nextAirfieldWorkSample = game.time + 5
    const active = game.buildings.filter(building => building.team === 1 && building.type === 'airfield' && building.hp > 0 && building.progress < 1)
    if (!active.length && !airfieldWorkTimeline.length) return result
    airfieldWorkTimeline.push({ tick: game.tick, time: Number(game.time.toFixed(1)), wallet: { ...game.wallets[1] }, missing: Object.fromEntries(Object.entries(BUILDING.airfield.cost).map(([resource, cost]) => [resource, Math.max(0, cost - game.wallets[1][resource])])), buildings: active.map(building => {
      const workRadius = BUILDING.airfield.radius + 30
      const builders = game.units.filter(unit => unit.buildingId === building.id && unit.hp > 0 && unit.embarkedOn === null).sort((a, b) => a.id - b.id)
      const working = builders.filter(unit => Math.hypot(unit.x - building.x, unit.y - building.y) <= workRadius)
      return { id: building.id, progress: Number(building.progress.toFixed(3)), workRadius, buildTime: BUILDING.airfield.buildTime, inRange: working.length, assigned: builders.length, builders: builders.map(unit => ({ id: unit.id, x: Math.round(unit.x), y: Math.round(unit.y), distance: Math.round(Math.hypot(unit.x - building.x, unit.y - building.y)), target: unit.target, route: game.movementRoutes.get(unit.id)?.goal ?? null, lastProgressTick: game.movementProgress.get(unit.id)?.lastProgressTick ?? null })) }
    }) })
    if (airfieldWorkTimeline.length > 96) airfieldWorkTimeline.splice(1, airfieldWorkTimeline.length - 96)
    return result
  }
  for (let s = 0; s <= 500; s++) {
    step(game, 1)
    if (firstLandAssault === null) {
      const u = game.units.find(u => u.team === 1 && landTypes.includes(u.type) && u.targetId != null && game.buildings.some(b => b.id === u.targetId && b.team === 0))
      if (u) firstLandAssault = game.time
    }
    if (firstAirTarget === null) {
      const u = game.units.find(u => u.team === 1 && airTypes.includes(u.type) && u.targetId != null)
      if (u) firstAirTarget = game.time
    }
    if (game.winner !== null) break
  }
  assert.ok(firstLandAssault !== null, '困難 AI 陸軍應在 500 秒內發起首攻')
  assert.ok(firstLandAssault >= 480 && firstLandAssault <= 482, `困難 AI 陸軍首攻應在 480 秒門檻，實際 ${firstLandAssault}`)
  const airState={time:Number(game.time.toFixed(1)),era:game.era[1],aiTurnCalls,airfieldMaintainCalls,eraQueue:game.eraQueue[1]?{target:game.eraQueue[1].target,remaining:Number(game.eraQueue[1].remaining.toFixed(1)),total:game.eraQueue[1].total}:null,airSortie:game.aiShouldAirSortie(1),wallet:{...game.wallets[1]},airUnits:game.units.filter(unit=>unit.team===1&&airTypes.includes(unit.type)).map(unit=>({id:unit.id,type:unit.type,hp:Math.round(unit.hp),targetId:unit.targetId,target:unit.target,patrol:unit.patrol,returning:unit.airReturning??false,flightRemaining:Number((unit.airFlightRemaining??0).toFixed(1))})),airfields:game.buildings.filter(building=>building.team===1&&building.type==='airfield').map(building=>({id:building.id,hp:Math.round(building.hp),x:Math.round(building.x),y:Math.round(building.y),progress:Number(building.progress.toFixed(2)),queue:building.queue.map(item=>({type:item.type,remaining:Number(item.remaining.toFixed(1))}))})),airfieldAttempts,airfieldRecoveryEvents,airfieldBudgetBlocks,airfieldConstructionTimeline,builders:game.units.filter(unit=>unit.team===1&&unit.type==='worker').map(unit=>({id:unit.id,x:Math.round(unit.x),y:Math.round(unit.y),hp:Math.round(unit.hp),eligibleForEmergencyAirfield:game.aiEligibleAirfieldBuilder(1,unit),healer:unit.healer??false,buildingId:unit.buildingId,boardTargetId:unit.boardTargetId,shelteredIn:unit.shelteredIn??null,aiRecoveryBuildingId:unit.aiRecoveryBuildingId??null,resourceTarget:unit.aiResourceTarget??null,harvestId:unit.harvestId,harvestResource:game.nodes.find(node=>node.id===unit.harvestId)?.type??null,target:unit.target,route:game.movementRoutes.get(unit.id)?{goal:game.movementRoutes.get(unit.id)?.goal,index:game.movementRoutes.get(unit.id)?.index}:null,retryAt:game.movementRetryAt.get(unit.id)??null})),ownedBuildings:game.buildings.filter(building=>building.team===1).map(building=>({id:building.id,type:building.type,x:Math.round(building.x),y:Math.round(building.y),hp:Math.round(building.hp),progress:Number(building.progress.toFixed(2))})),visibleEnemies:game.units.filter(unit=>unit.team===0&&unit.hp>0&&unit.embarkedOn===null&&game.isVisible(1,unit)).map(unit=>({id:unit.id,type:unit.type,x:Math.round(unit.x),y:Math.round(unit.y)}))}
  airState.eraProgressionTimeline = eraProgressionTimeline
  airState.eraAdvanceEvents = eraAdvanceEvents
  airState.aiSpendEvents = aiSpendEvents
  airState.airfieldWorkTimeline = airfieldWorkTimeline
  assert.ok(firstAirTarget !== null, `困難 AI 空軍應在 500 秒內接敵；末態=${JSON.stringify(airState)}`)
  const airContactDiagnostics={firstAirTarget,era:airState.era,airSortie:airState.airSortie,airUnits:airState.airUnits,airfields:airState.airfields,visibleEnemies:airState.visibleEnemies,airfieldWorkTimeline:airState.airfieldWorkTimeline.slice(-12)}
  assert.ok(firstAirTarget >= 360 && firstAirTarget < 480, `困難 AI 空軍首個目標應在 360 秒出擊門檻後、480 秒總攻前出現；診斷=${JSON.stringify(airContactDiagnostics)}`)
})
