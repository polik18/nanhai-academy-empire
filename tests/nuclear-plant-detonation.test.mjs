// 核電廠共用引爆結算（v1.770，盤點 A-8）：完工核電廠耐久歸零時，不論來源是
// 拓荒者拆除、轟炸機／B-2 拆除、軍隊攻擊或其他傷害，都走同一核爆流程；
// 施工未完成核電廠不引爆。本項程式早已改（移除工人拆除豁免），本檔案是
// 第一次把九條觸發路徑、連鎖、停戰、checkpoint 與重播全部落成測試。
import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame, loadReplay } from '../src/v2/sim.ts'

const makeGame = () => new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'lowland', 'easy', true)
const step = (game, seconds) => { for (let i = 0; i < seconds * 20; i++) game.update(.05) }
const explosions = (game) => game.events.filter(e => e.type === 'nuclear-explosion').length
const drainWarnings = (game) => { const messages = game.events.filter(e => e.type === 'warning').map(e => e.message); game.events = []; return messages }
const untilGone = (game, building, maxSeconds = 300) => {
  for (let tick = 0; tick < maxSeconds * 20; tick++) {
    game.update(.05)
    if (building.hp <= 0) return tick / 20
  }
  return -1
}

test('拓荒者拆除完工核電廠：引爆一次、留一處焦土、拆除完成提示', () => {
  const game = makeGame()
  const plant = game.spawnBuilding(0, 'nuclear-plant', 1450, 1000, true)
  const worker = game.spawnUnit(0, 'worker', 1520, 1000)
  assert.equal(game.command(plant.x, plant.y, 0, [worker.id], 'demolish'), true)
  const destroyedAt = untilGone(game, plant, 180)
  assert.ok(destroyedAt > 0, '拓荒者應拆掉核電廠')
  assert.equal(explosions(game), 1, '完工核電廠被拆除歸零應引爆一次')
  assert.equal(game.falloutZones.length, 1, '引爆應留下一處焦土')
  assert.equal(game.buildings.some(b => b.id === plant.id), false, '引爆後核電廠應從戰場移除')
  assert.ok(drainWarnings(game).includes('核電廠已拆除完成。'), '拆完應有完成提示')
  assert.ok((plant.demolishWork ?? 0) > 0 && plant.demolishStartHp === plant.maxHp, '拆除進度應記在建築上')
})

test('敵軍摧毀完工核電廠：與拆除走同一引爆結算', () => {
  const game = makeGame()
  const plant = game.spawnBuilding(0, 'nuclear-plant', 1450, 1000, true)
  const cannons = [0, 1, 2, 3].map(i => game.spawnUnit(1, 'cannon', 1450, 1250 + i * 40))
  game.command(plant.x, plant.y, 1, cannons.map(u => u.id), 'attack-move')
  assert.ok(untilGone(game, plant, 300) > 0, '敵軍應摧毀核電廠')
  assert.equal(explosions(game), 1, '敵軍摧毀完工核電廠應引爆一次')
  assert.equal(game.falloutZones.length, 1)
})

test('拓荒者拆除施工未完成核電廠：不引爆', () => {
  const game = makeGame()
  const plant = game.spawnBuilding(0, 'nuclear-plant', 1450, 1000, false)
  plant.progress = 0.5
  plant.hp = 24
  const worker = game.spawnUnit(0, 'worker', 1520, 1000)
  assert.equal(game.command(plant.x, plant.y, 0, [worker.id], 'demolish'), true)
  assert.ok(untilGone(game, plant, 60) > 0, '施工未完成核電廠應能被拆除')
  assert.equal(explosions(game), 0, '施工未完成核電廠拆除不應引爆')
  assert.equal(game.falloutZones.length, 0)
})

test('敵軍摧毀施工未完成核電廠：不引爆', () => {
  const game = makeGame()
  const plant = game.spawnBuilding(0, 'nuclear-plant', 1450, 1000, false)
  plant.progress = 0.5
  plant.hp = 50
  const cannons = [0, 1].map(i => game.spawnUnit(1, 'cannon', 1450, 1250 + i * 40))
  game.command(plant.x, plant.y, 1, cannons.map(u => u.id), 'attack-move')
  assert.ok(untilGone(game, plant, 120) > 0, '敵軍應摧毀施工未完成核電廠')
  assert.equal(explosions(game), 0, '施工未完成核電廠被摧毀不應引爆')
  assert.equal(game.falloutZones.length, 0)
})

test('停戰期間拆除核電廠：耐久凍結、不引爆；停戰結束後恢復拆除並引爆', () => {
  const game = makeGame()
  const plant = game.spawnBuilding(0, 'nuclear-plant', 1450, 1000, true)
  const worker = game.spawnUnit(0, 'worker', 1520, 1000)
  game.command(plant.x, plant.y, 0, [worker.id], 'demolish')
  step(game, 10)
  const hpBefore = plant.hp
  assert.equal(game.startCeasefire(0, 30), true)
  step(game, 10)
  assert.equal(plant.hp, hpBefore, '停戰期間拆除傷害不應生效')
  assert.equal(explosions(game), 0, '停戰期間核爆不應發生')
  step(game, 25)
  assert.ok(untilGone(game, plant, 180) > 0, '停戰結束後應恢復拆除並拆完')
  assert.equal(explosions(game), 1, '停戰結束後拆除歸零應引爆')
})

test('連鎖：兩座完工核電廠相距 200，拆一座引爆另一座', () => {
  const game = makeGame()
  const a = game.spawnBuilding(0, 'nuclear-plant', 1450, 1000, true)
  const b = game.spawnBuilding(0, 'nuclear-plant', 1650, 1000, true)
  const worker = game.spawnUnit(0, 'worker', 1520, 1000)
  game.command(a.x, a.y, 0, [worker.id], 'demolish')
  assert.ok(untilGone(game, a, 180) > 0, '第一座核電廠應被拆除')
  step(game, 1)
  assert.ok(b.hp <= 0, '致死圈內的第二座完工核電廠應被連鎖引爆')
  assert.equal(explosions(game), 2, '連鎖應共引爆兩次')
  assert.equal(game.falloutZones.length, 2, '連鎖應留下兩處焦土')
})

test('連鎖：三座完工核電廠每座相距 200，拆一座連鎖三爆', () => {
  const game = makeGame()
  const plants = [1450, 1650, 1850].map(x => game.spawnBuilding(0, 'nuclear-plant', x, 1000, true))
  const worker = game.spawnUnit(0, 'worker', 1520, 1000)
  game.command(plants[0].x, plants[0].y, 0, [worker.id], 'demolish')
  assert.ok(untilGone(game, plants[0], 180) > 0)
  step(game, 2)
  assert.ok(plants.every(p => p.hp <= 0), '三座核電廠應全部連鎖引爆')
  assert.equal(explosions(game), 3)
  assert.equal(game.falloutZones.length, 3)
})

test('連鎖：爆心內的已裝載 B-2 引爆第二枚，核彈耗損', () => {
  const game = makeGame()
  const plant = game.spawnBuilding(0, 'nuclear-plant', 1450, 1000, true)
  const b2 = game.spawnUnit(0, 'b2', 1650, 1000)
  b2.nuclearBombLoaded = true
  game.nuclearWarheads[0] = 2
  const worker = game.spawnUnit(0, 'worker', 1520, 1000)
  game.command(plant.x, plant.y, 0, [worker.id], 'demolish')
  let destroyedAt = -1
  for (let tick = 0; tick < 180 * 20; tick++) {
    // B-2 待命盤旋半徑大，須每 tick 釘回爆心附近，否則爆炸瞬間可能已盤旋出致死圈
    b2.x = 1650; b2.y = 1000
    game.update(.05)
    if (plant.hp <= 0) { destroyedAt = tick / 20; break }
  }
  step(game, 1)
  assert.ok(destroyedAt > 0, '核電廠應被拆除')
  assert.equal(explosions(game), 2, '爆心內的已裝載 B-2 應連鎖引爆第二枚')
  assert.ok(b2.hp <= 0, '連鎖引爆應炸死 B-2')
  assert.equal(b2.nuclearBombLoaded, false, '被擊落的 B-2 不應保留核彈')
})

test('施工未完成核電廠在爆心內：被炸毀但不連鎖', () => {
  const game = makeGame()
  const a = game.spawnBuilding(0, 'nuclear-plant', 1450, 1000, true)
  const b = game.spawnBuilding(0, 'nuclear-plant', 1650, 1000, false)
  b.progress = 0.5
  const worker = game.spawnUnit(0, 'worker', 1520, 1000)
  game.command(a.x, a.y, 0, [worker.id], 'demolish')
  assert.ok(untilGone(game, a, 180) > 0)
  step(game, 1)
  assert.ok(b.hp <= 0, '爆心內的施工未完成核電廠應被炸毀')
  assert.equal(explosions(game), 1, '施工未完成核電廠被炸毀不應連鎖引爆')
  assert.equal(game.falloutZones.length, 1)
})

test('B-2 核倒數引爆：爆心旁的完工核電廠被炸毀並連鎖引爆', () => {
  const game = makeGame()
  const plant = game.spawnBuilding(1, 'nuclear-plant', 1450, 1000, true)
  const b2 = game.spawnUnit(0, 'b2', 400, 1000)
  b2.nuclearBombLoaded = true
  game.nuclearWarheads[0] = 2
  game.command(plant.x, plant.y, 0, [b2.id], 'attack-move')
  let countdownSeen = false, destroyedAt = -1
  for (let tick = 0; tick < 300 * 20; tick++) {
    game.update(.05)
    if (b2.nuclearCountdown !== undefined) countdownSeen = true
    if (plant.hp <= 0) { destroyedAt = tick / 20; break }
  }
  step(game, 1)
  assert.equal(countdownSeen, true, '攻擊敵方核電廠應觸發 B-2 核倒數')
  assert.ok(destroyedAt > 0, '核電廠應被核爆摧毀')
  assert.ok(explosions(game) >= 2, '核爆摧毀完工核電廠應連鎖引爆第二枚')
})

test('施工中完工後再拆歸零：拆除中完工，隨後引爆', () => {
  const game = makeGame()
  const plant = game.spawnBuilding(0, 'nuclear-plant', 1450, 1000, false)
  plant.progress = 0.9
  plant.hp = 900
  const builder = game.spawnUnit(0, 'worker', 1500, 1000)
  builder.buildingId = plant.id
  const worker = game.spawnUnit(0, 'worker', 1520, 1000)
  game.command(plant.x, plant.y, 0, [worker.id], 'demolish')
  let completedBeforeDeath = false, destroyedAt = -1
  for (let tick = 0; tick < 180 * 20; tick++) {
    game.update(.05)
    if (plant.progress >= 1 && plant.hp > 0) completedBeforeDeath = true
    if (plant.hp <= 0) { destroyedAt = tick / 20; break }
  }
  assert.equal(completedBeforeDeath, true, '拆除期間核電廠應先完工')
  assert.ok(destroyedAt > 0, '完工後應繼續拆除至歸零')
  assert.equal(explosions(game), 1, '完工後拆除歸零應引爆')
  assert.equal(game.falloutZones.length, 1)
})

test('拆除＋敵軍混傷收尾：仍只爆一次', () => {
  const game = makeGame()
  const plant = game.spawnBuilding(0, 'nuclear-plant', 1450, 1000, true)
  plant.hp = 120
  const worker = game.spawnUnit(0, 'worker', 1520, 1000)
  game.command(plant.x, plant.y, 0, [worker.id], 'demolish')
  const cannon = game.spawnUnit(1, 'cannon', 1450, 1250)
  game.command(plant.x, plant.y, 1, [cannon.id], 'attack-move')
  assert.ok(untilGone(game, plant, 120) > 0, '混傷應拆毀核電廠')
  assert.equal(explosions(game), 1, '不論最後一擊來源，完工核電廠歸零只引爆一次')
  assert.equal(game.falloutZones.length, 1)
})

test('引爆後 checkpoint 還原：焦土保留、雜湊續跑一致', () => {
  const game = makeGame()
  const plant = game.spawnBuilding(0, 'nuclear-plant', 1450, 1000, true)
  const worker = game.spawnUnit(0, 'worker', 1520, 1000)
  game.command(plant.x, plant.y, 0, [worker.id], 'demolish')
  assert.ok(untilGone(game, plant, 180) > 0)
  step(game, 2)
  const restored = new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(JSON.parse(JSON.stringify(game.checkpoint()))), true, '引爆後存檔應能還原')
  assert.equal(restored.falloutZones.length, 1, '還原後焦土應保留')
  assert.equal(restored.buildings.some(b => b.id === plant.id), false, '還原後核電廠應仍不存在')
  step(game, 5)
  step(restored, 5)
  assert.equal(restored.stateHash(), game.stateHash(), '還原後繼續模擬雜湊應一致')
})

test('重播：工人拆除核電廠引爆可完整重現並驗證雜湊', () => {
  const game = makeGame()
  const plant = game.spawnBuilding(0, 'nuclear-plant', 1450, 1000, true)
  const worker = game.spawnUnit(0, 'worker', 1520, 1000)
  game.replayStart = game.checkpoint()
  game.command(plant.x, plant.y, 0, [worker.id], 'demolish')
  let destroyed = false
  for (let tick = 0; tick < 180 * 20; tick++) {
    game.update(.05)
    game.drainEvents()
    if (plant.hp <= 0) { destroyed = true; break }
  }
  step(game, 2)
  game.drainEvents()
  assert.equal(destroyed, true, '原局應拆掉核電廠並引爆')
  assert.equal(game.falloutZones.length, 1)
  const replay = loadReplay(JSON.parse(JSON.stringify(game.replayData())))
  assert.ok(replay, '拆除引爆局應可載入重播')
  for (let i = 0; i < 4000 && !replay.replayComplete; i++) { replay.update(.05); replay.drainEvents() }
  assert.equal(replay.replayComplete, true, '重播應跑完')
  assert.equal(replay.replayVerified, true, '重播雜湊應驗證通過')
  assert.equal(replay.falloutZones.length, 1, '重播應重現引爆與焦土')
  assert.equal(replay.buildings.some(b => b.type === 'nuclear-plant' && b.team === 0), false, '重播中核電廠應同樣消失')
})
