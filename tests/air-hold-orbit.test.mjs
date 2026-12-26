import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame } from '../src/v2/sim.ts'

// 固定翼待命盤旋（盤點 A-4，v1.757）：偵察機／截擊機／B-2 的待命盤旋。
// v1.785 只修了一般轟炸機（盤旋半徑下限、相對相位前置角、射程內按冷卻
// 開火），本檔案量測其餘三型是否同病並鎖住修復：待命盤旋收斂、待命後
// 接命令、攻擊盤旋開火、守點盤旋開火、B-2 核倒數撤離。
const makeGame = () => new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'lowland', 'easy', true)
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const step = (game, seconds) => { for (let i = 0; i < seconds * 20; i++) game.update(.05) }
const drain = (game) => { game.events = [] }

// 修復前量測（探測腳本）：三型待命 20–40 秒半徑標準差 54–64、擺動
// 88–281；修復後應如轟炸機收斂到穩定圓（半徑 = 轉彎半徑×1.15×cos(0.35)
// ≈ 偵察機／截擊機 197、B-2 217），標準差趨近 0。
for (const type of ['aircraft', 'interceptor', 'b2']) {
  test(`${type === 'aircraft' ? '偵察機' : type === 'interceptor' ? '截擊機' : 'B-2'}待命盤旋應收斂到穩定半徑，不再大幅擺動`, () => {
    const game = makeGame()
    game.spawnBuilding(0, 'airfield', 600, 600, true)
    const u = game.spawnUnit(0, type, 400, 1000)
    if (type === 'b2') u.nuclearBombLoaded = true
    step(game, 20)
    assert.ok(u.airHoldPoint, '無命令的固定翼應進入待命盤旋')
    const radii = []
    let moved = 0, prev = { x: u.x, y: u.y }
    for (let tick = 0; tick < 20 * 20; tick++) {
      game.update(.05)
      radii.push(D(u, u.airHoldPoint))
      moved += D(u, prev); prev = { x: u.x, y: u.y }
      if (tick % 400 === 0) drain(game)
    }
    assert.ok(Math.min(...radii) > 150, `穩定後的待命盤旋不應再穿過待命中心附近大幅擺動，最小半徑 ${Math.min(...radii).toFixed(0)}`)
    assert.ok(Math.max(...radii) < 260, `穩定後的待命盤旋應收斂在設計半徑附近，不應越繞越遠，最大半徑 ${Math.max(...radii).toFixed(0)}`)
    assert.ok(moved > 500, `待命盤旋應持續飛行，20 秒移動距離 ${moved.toFixed(0)} 過短`)
  })

  test(`${type === 'aircraft' ? '偵察機' : type === 'interceptor' ? '截擊機' : 'B-2'}待命後仍可接受移動命令並抵達目的地`, () => {
    const game = makeGame()
    game.spawnBuilding(0, 'airfield', 600, 600, true)
    const u = game.spawnUnit(0, type, 400, 1000)
    if (type === 'b2') u.nuclearBombLoaded = true
    step(game, 12)
    assert.equal(game.command(1800, 400, 0, [u.id], 'move'), true, '待命中的固定翼應接受移動命令')
    assert.equal(u.airHoldPoint, undefined, '新的移動命令應清除舊的待命盤旋點')
    let reached = false
    for (let tick = 0; tick < 30 * 20; tick++) { game.update(.05); if (D(u, { x: 1800, y: 400 }) < 50) { reached = true; break } }
    assert.ok(reached, '固定翼應依命令飛抵目的地，而不是一直繞圈')
  })
}

test('偵察機攻擊單位目標：射程內按冷卻開火，應擊殺步兵', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const target = game.spawnUnit(1, 'infantry', 1000, 1000)
  const u = game.spawnUnit(0, 'aircraft', 400, 1000)
  game.command(target.x, target.y, 0, [u.id])
  let firstHit = -1
  for (let tick = 0; tick < 40 * 20; tick++) {
    game.update(.05)
    if (firstHit < 0 && target.hp < target.maxHp) firstHit = tick / 20
    if (target.hp <= 0) break
    if (tick % 400 === 0) drain(game)
  }
  assert.ok(firstHit >= 0 && firstHit <= 5, `攻擊盤旋應在數秒內首傷，實際 ${firstHit < 0 ? '無首傷' : firstHit.toFixed(1) + 's'}`)
  assert.ok(target.hp <= 0, '偵察機應在 40 秒內擊殺步兵，否則攻擊盤旋開火被卡住')
})

test('截擊機攻擊建築：射程內按冷卻開火，應摧毀兵營', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const target = game.spawnBuilding(1, 'barracks', 1000, 1000, true)
  const u = game.spawnUnit(0, 'interceptor', 400, 1000)
  game.command(target.x, target.y, 0, [u.id])
  let firstHit = -1
  for (let tick = 0; tick < 30 * 20; tick++) {
    game.update(.05)
    if (firstHit < 0 && target.hp < target.maxHp) firstHit = tick / 20
    if (target.hp <= 0) break
    if (tick % 400 === 0) drain(game)
  }
  assert.ok(firstHit >= 0 && firstHit <= 5, `攻擊盤旋應在數秒內首傷，實際 ${firstHit < 0 ? '無首傷' : firstHit.toFixed(1) + 's'}`)
  assert.ok(target.hp <= 0, '截擊機應在 30 秒內摧毀兵營')
})

// 守點盤旋半徑不得超過武器射程，否則站在守點上的目標永遠打不到：
// 修復前偵察機守點 40 秒只發射 1 次、敵殘血 106，轟炸機亦只發射 1 次。
for (const type of ['aircraft', 'interceptor', 'bomber']) {
  test(`${type === 'aircraft' ? '偵察機' : type === 'interceptor' ? '截擊機' : '轟炸機'}守點盤旋應打得到站在守點上的敵人`, () => {
    const game = makeGame()
    game.spawnBuilding(0, 'airfield', 600, 600, true)
    const u = game.spawnUnit(0, type, 400, 1000)
    game.command(1200, 1000, 0, [u.id], 'guard')
    const enemy = game.spawnUnit(1, 'infantry', 1200, 1000)
    for (let tick = 0; tick < 35 * 20; tick++) {
      game.update(.05)
      if (enemy.hp <= 0) break
      if (tick % 400 === 0) drain(game)
    }
    assert.ok(enemy.hp <= 0, `守點固定翼應在 35 秒內擊殺守點上的步兵，實際殘血 ${enemy.hp}`)
  })
}

test('B-2 核倒數期間保持單倍速撤離飛行，不穿過整補點、不兩倍速', () => {
  const game = makeGame()
  game.era[0] = 4
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const u = game.spawnUnit(0, 'b2', 500, 700)
  u.nuclearBombLoaded = true
  game.nuclearWarheads[0] = 1
  const target = game.spawnBuilding(1, 'tower', 1000, 1000, true)
  game.command(target.x, target.y, 0, [u.id])
  let moved = 0, prev = null, detonated = false
  for (let tick = 0; tick < 30 * 20; tick++) {
    u.airFlightRemaining = 9999
    game.update(.05)
    if (u.nuclearCountdown !== undefined) {
      if (prev) moved += D(u, prev)
      prev = { x: u.x, y: u.y }
    }
    if (game.events.some(e => e.type === 'nuclear-explosion')) { detonated = true; break }
    if (tick % 400 === 0) drain(game)
  }
  assert.ok(detonated, 'B-2 應引爆核彈')
  // B-2 速度上限 154，10 秒倒數最多移動約 1540；修復前同一 tick 移動
  // 兩次（撤離盤旋＋直飛整補點），量測移動 3056，屬兩倍速。
  assert.ok(moved > 1200, `倒數期間 B-2 應持續撤離飛行，實際移動 ${moved.toFixed(0)}`)
  assert.ok(moved < 2000, `倒數期間 B-2 不應兩倍速移動，實際移動 ${moved.toFixed(0)}`)
  assert.ok(u.hp > 0, '引爆後 B-2 應存活並返航，而非被自己的核爆波及')
})
