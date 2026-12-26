import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame } from '../src/v2/sim.ts'

// B-2 核倒數返航門檻（盤點 A-5，v1.775）：已進入核打擊倒數的 B-2 暫緩
// 續航強制返航，倒數及核爆落點照常完成，爆炸後再設定 airReturning 並
// 接上機場整補／無機場盤旋流程；倒數前的續航返航門檻仍照常生效。
// 倒數本身的守衛（返航門檻分支要求 nuclearCountdown===undefined）已在
// HEAD，倒數 10 秒準時完成；本輪修的是爆炸後返航鏈在焦土邊緣的死鎖——
// move() 的轉向進度只存在區域變數，船頭只在實際位移時更新，前進一步
// 進焦土被擋下時零位移、航向永遠不動（實測停在爆心 152 處 70 秒不動，
// 整補／補彈全斷）。修法：空中單位下一步被焦土擋住而零位移時，以本
// tick 的轉舵預算原地轉向目標方位。
const makeGame = () => new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'lowland', 'easy', true)
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const drain = (game) => { game.events = [] }
const waitUntil = (game, cond, maxSeconds) => {
  for (let tick = 0; tick < maxSeconds * 20; tick++) {
    game.update(.05)
    if (tick % 200 === 0) drain(game)
    if (cond()) return tick / 20
  }
  return -1
}

// 機場 (600,600)、已裝彈 B-2 (500,700)、敵方箭塔 (1000,1000)，下攻擊令。
// airReturning 在 update() 之前檢查：爆炸當 tick 同時設 airReturning 與
// 核爆事件，事後檢查會誤判為「爆炸前返航」。
const setup = (flightRemaining) => {
  const game = makeGame()
  game.era[0] = 4
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const u = game.spawnUnit(0, 'b2', 500, 700)
  u.nuclearBombLoaded = true
  game.nuclearWarheads[0] = 1
  const target = game.spawnBuilding(1, 'tower', 1000, 1000, true)
  game.command(target.x, target.y, 0, [u.id])
  if (flightRemaining !== undefined) u.airFlightRemaining = flightRemaining
  return { game, u, target }
}

test('倒數跨返航門檻：倒數準時完成、爆炸前不返航、爆炸後整補並裝回核彈', () => {
  const { game, u } = setup(25)
  let cdStart = -1, cdStartFlight = -1, returnedBeforeBoom = false, boomAt = -1
  for (let tick = 0; tick < 20 * 60; tick++) {
    if (cdStart >= 0 && boomAt < 0 && u.airReturning === true) returnedBeforeBoom = true
    game.update(.05)
    if (u.nuclearCountdown !== undefined && cdStart < 0) { cdStart = tick / 20; cdStartFlight = u.airFlightRemaining }
    if (game.events.some(e => e.type === 'nuclear-explosion')) { if (boomAt < 0) boomAt = tick / 20; drain(game) }
    if (boomAt >= 0) break
    if (tick % 400 === 0) drain(game)
  }
  assert.ok(cdStart >= 0, 'B-2 應啟動核倒數')
  assert.ok(boomAt >= 0, '倒數應完成並引爆')
  assert.ok(boomAt - cdStart >= 9.5 && boomAt - cdStart <= 10.5, `倒數應耗時 10 秒，實際 ${(boomAt - cdStart).toFixed(1)} 秒`)
  assert.ok(cdStartFlight > 0 && cdStartFlight < 25, `倒數開始時續航應在返航預留附近，實際 ${cdStartFlight?.toFixed(1)}`)
  assert.equal(returnedBeforeBoom, false, '倒數期間續航越過返航門檻時不應提前返航')
  assert.ok(waitUntil(game, () => u.airServiceRemaining !== undefined, 60) >= 0, '爆炸後應返航並進入整補')
  assert.ok(waitUntil(game, () => u.nuclearBombLoaded === true, 90) >= 0, '整補後應從庫存裝回核彈')
  assert.ok(u.hp > 0, '引爆後 B-2 應存活')
})

test('倒數前已越門檻：續航將盡時直接返航，不啟動倒數', () => {
  const { game, u, target } = setup(2)
  let launched = false, returned = false
  for (let tick = 0; tick < 20 * 60; tick++) {
    game.update(.05)
    if (u.nuclearCountdown !== undefined) launched = true
    if (u.airReturning === true) { returned = true; break }
    if (tick % 400 === 0) drain(game)
  }
  assert.equal(returned, true, '倒數前續航已越門檻時應返航')
  assert.equal(launched, false, '返航中的 B-2 不應啟動核倒數')
  assert.equal(target.hp, target.maxHp, '未發射時箭塔不應受損')
})

test('停戰凍結倒數：停戰中倒數凍結、不返航，停戰結束後倒數恢復並爆炸返航', () => {
  const { game, u } = setup(25)
  let cdStart = -1, cdAtCeasefire = -1, boomAt = -1, returnedBeforeBoom = false, frozenOk = true, ceasefireStarted = false
  for (let tick = 0; tick < 20 * 120; tick++) {
    if (ceasefireStarted && cdStart >= 0 && boomAt < 0 && u.airReturning === true) returnedBeforeBoom = true
    game.update(.05)
    if (u.nuclearCountdown !== undefined && cdStart < 0) {
      cdStart = tick / 20
      ceasefireStarted = game.startCeasefire(0, 30)
      cdAtCeasefire = u.nuclearCountdown
    }
    if (ceasefireStarted && cdStart >= 0 && boomAt < 0 && game.isCeasefireActive() && u.nuclearCountdown !== undefined && Math.abs(u.nuclearCountdown - cdAtCeasefire) > 0.06) frozenOk = false
    if (game.events.some(e => e.type === 'nuclear-explosion')) { if (boomAt < 0) boomAt = tick / 20; drain(game) }
    if (boomAt >= 0) break
    if (tick % 400 === 0) drain(game)
  }
  assert.equal(ceasefireStarted, true, '停戰應啟動')
  assert.equal(frozenOk, true, '停戰期間核倒數應凍結')
  assert.equal(returnedBeforeBoom, false, '停戰凍結倒數期間續航耗盡也不應提前返航')
  assert.ok(boomAt >= 0, '停戰結束後倒數應恢復並引爆')
  assert.ok(boomAt - cdStart >= 39 && boomAt - cdStart <= 41, `爆炸應在倒數開始後約 40 秒（含 30 秒停戰），實際 ${(boomAt - cdStart).toFixed(1)} 秒`)
  assert.ok(waitUntil(game, () => u.airServiceRemaining !== undefined, 60) >= 0, '爆炸後應返航並進入整補')
})

test('續航見底後爆炸仍返航整補：倒數結束時續航已到下限', () => {
  const { game, u } = setup(25)
  let cdStart = -1, boomAt = -1, flightAtBoom = -1
  for (let tick = 0; tick < 20 * 60; tick++) {
    game.update(.05)
    if (u.nuclearCountdown !== undefined && cdStart < 0) { cdStart = tick / 20; u.airFlightRemaining = 10 }
    if (game.events.some(e => e.type === 'nuclear-explosion')) {
      if (boomAt < 0) { boomAt = tick / 20; flightAtBoom = u.airFlightRemaining }
      drain(game)
    }
    if (boomAt >= 0) break
    if (tick % 400 === 0) drain(game)
  }
  assert.ok(boomAt >= 0, '倒數應完成並引爆')
  assert.ok((flightAtBoom ?? 99) <= 0.1, `爆炸時續航應已見底，實際 ${flightAtBoom?.toFixed(1)}`)
  assert.ok(waitUntil(game, () => u.airServiceRemaining !== undefined, 60) >= 0, '續航見底爆炸後仍應返航整補')
  assert.ok(waitUntil(game, () => u.nuclearBombLoaded === true, 90) >= 0, '整補後應裝回核彈')
})

test('無機場倒數跨門檻：倒數完成爆炸，爆炸後待命盤旋、不墜毀、不凍結', () => {
  const game = makeGame()
  game.era[0] = 4
  const u = game.spawnUnit(0, 'b2', 500, 700)
  u.nuclearBombLoaded = true
  game.nuclearWarheads[0] = 1
  const target = game.spawnBuilding(1, 'tower', 1000, 1000, true)
  game.command(target.x, target.y, 0, [u.id])
  u.airFlightRemaining = 25
  let cdStart = -1, boomAt = -1, returnedBeforeBoom = false
  for (let tick = 0; tick < 20 * 60; tick++) {
    if (cdStart >= 0 && boomAt < 0 && u.airReturning === true) returnedBeforeBoom = true
    game.update(.05)
    if (u.nuclearCountdown !== undefined && cdStart < 0) cdStart = tick / 20
    if (game.events.some(e => e.type === 'nuclear-explosion')) { if (boomAt < 0) boomAt = tick / 20; drain(game) }
    if (boomAt >= 0) break
    if (tick % 400 === 0) drain(game)
  }
  assert.ok(boomAt >= 0, '無機場時倒數仍應完成並引爆')
  assert.equal(returnedBeforeBoom, false, '倒數期間不應提前返航')
  assert.equal(u.airReturning, true, '爆炸後應進入返航待命')
  const before = { x: u.x, y: u.y }
  for (let i = 0; i < 20 * 5; i++) game.update(.05)
  assert.ok(u.hp > 0, '爆炸後 B-2 應存活')
  assert.ok(D(before, u) > 20, '無機場待命時應持續盤旋，而非凍結在原地')
})

test('倒數期間機場被毀：倒數完成爆炸，重建機場後整補補彈', () => {
  const { game, u } = setup(25)
  const field = game.buildings.find(b => b.team === 0 && b.type === 'airfield')
  let cdStart = -1, boomAt = -1, destroyed = false
  for (let tick = 0; tick < 20 * 120; tick++) {
    game.update(.05)
    if (u.nuclearCountdown !== undefined && cdStart < 0) {
      cdStart = tick / 20
      game.damage(field, 99999, 'bomber', 1)
      destroyed = true
    }
    if (game.events.some(e => e.type === 'nuclear-explosion')) { if (boomAt < 0) boomAt = tick / 20; drain(game) }
    if (boomAt >= 0 && destroyed && game.buildings.every(b => !(b.team === 0 && b.type === 'airfield' && b.hp > 0))) {
      game.spawnBuilding(0, 'airfield', 600, 600, true)
    }
    if (boomAt >= 0 && u.nuclearBombLoaded === true) break
    if (tick % 400 === 0) drain(game)
  }
  assert.equal(destroyed, true, '倒數期間機場應被摧毀')
  assert.ok(boomAt >= 0, '機場被毀時倒數仍應完成並引爆')
  assert.ok(u.nuclearBombLoaded === true, '重建機場後應返航整補並裝回核彈')
})

test('焦土邊緣原地轉向：返航機停在爆心 152 處應轉向脫困而非永久凍結', () => {
  // 直接複製修復前凍結的幾何：B-2 在 (852,965)、航向 -0.78（朝爆心方向），
  // 爆心 (1000,1000) 焦土半徑 150，距爆心 151.6；目標是整補點 (677,600)。
  // 修復前：前進一步進焦土被擋、零位移、航向永遠 -0.78，70 秒不動。
  const game = makeGame()
  game.era[0] = 4
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  game.falloutZones.push({ x: 1000, y: 1000, radius: 150 })
  const u = game.spawnUnit(0, 'b2', 852, 965)
  u.heading = -0.78
  u.nuclearBombLoaded = false
  u.airReturning = true
  u.airFlightRemaining = 13
  u.target = { x: 677, y: 600 }
  const before = { x: u.x, y: u.y, heading: u.heading }
  const movedAt = waitUntil(game, () => D(before, u) > 20, 30)
  assert.ok(movedAt >= 0, '焦土邊緣的返航機應在 30 秒內轉向脫困並移動')
  assert.notEqual(u.heading, before.heading, '脫困時航向應已轉開')
  assert.ok(waitUntil(game, () => u.airServiceRemaining !== undefined, 60) >= 0, '脫困後應飛回機場並進入整補')
})
