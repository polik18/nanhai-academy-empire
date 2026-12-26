import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame } from '../src/v2/sim.ts'

// 固定翼航程返航整補鏈（盤點 A-3，v1.794）：航程耗盡返機場、整補再出擊，
// 含無機場待命、返航／整補中新命令、機場毀損／未完工、巡邏／守點恢復、
// B-2 整補後補彈。v1.785 只修了盤旋、v1.792 只修了返航整補幾何死鎖
// （move gap 14→8），本檔案驗的是整條航程／返航／整補／再出擊鏈。
const makeGame = () => new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'lowland', 'easy', true)
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const step = (game, seconds) => { for (let i = 0; i < seconds * 20; i++) game.update(.05) }
const drain = (game) => { game.events = [] }
const waitUntil = (game, cond, maxSeconds) => {
  for (let tick = 0; tick < maxSeconds * 20; tick++) {
    game.update(.05)
    if (tick % 200 === 0) drain(game)
    if (cond()) return tick / 20
  }
  return -1
}

test('轟炸機攻擊跨出擊恢復：遠處核電廠經返航整補後打掉', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const target = game.spawnBuilding(1, 'nuclear-plant', 1450, 1000, true)
  const bomber = game.spawnUnit(0, 'bomber', 400, 1000)
  game.command(target.x, target.y, 0, [bomber.id])
  let services = 0, wasServicing = false, destroyedAt = -1
  for (let tick = 0; tick < 20 * 300; tick++) {
    game.update(.05)
    if (bomber.airServiceRemaining !== undefined && !wasServicing) services++
    wasServicing = bomber.airServiceRemaining !== undefined
    if (target.hp <= 0) { destroyedAt = tick / 20; break }
    if (tick % 400 === 0) drain(game)
  }
  assert.ok(destroyedAt > 0, '轟炸機應在多次返航整補後打掉核電廠')
  assert.ok(services >= 1, `至少應整補一次，實際 ${services} 次`)
})

test('返航中改移動令：整補後去新點而非舊目標', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const target = game.spawnBuilding(1, 'barracks', 1450, 1000, true)
  const bomber = game.spawnUnit(0, 'bomber', 400, 1000)
  game.command(target.x, target.y, 0, [bomber.id])
  bomber.airFlightRemaining = 2
  assert.ok(waitUntil(game, () => bomber.airReturning === true, 30) >= 0, '續航將盡時應開始返航')
  game.command(2000, 400, 0, [bomber.id], 'move')
  assert.ok(waitUntil(game, () => bomber.airServiceRemaining === undefined && !bomber.airReturning, 60) >= 0, '應完成整補')
  assert.ok(bomber.target && D(bomber.target, { x: 2000, y: 400 }) < 60, '整補後應以新移動點為目標')
  const before = { x: bomber.x, y: bomber.y }
  step(game, 5)
  assert.ok(D(before, bomber) > 50, '整補後應朝新點飛行')
})

test('整補中改攻擊令：整補後打新目標而非舊目標', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const a = game.spawnBuilding(1, 'barracks', 1450, 1000, true)
  const b = game.spawnBuilding(1, 'barracks', 400, 1600, true)
  const bomber = game.spawnUnit(0, 'bomber', 400, 1000)
  game.command(a.x, a.y, 0, [bomber.id])
  bomber.airFlightRemaining = 2
  assert.ok(waitUntil(game, () => bomber.airServiceRemaining !== undefined, 60) >= 0, '應開始整補')
  game.command(b.x, b.y, 0, [bomber.id])
  assert.ok(waitUntil(game, () => bomber.airServiceRemaining === undefined && !bomber.airReturning, 60) >= 0, '應完成整補')
  assert.equal(bomber.targetId, b.id, '整補後應以新目標為攻擊對象')
  assert.ok(waitUntil(game, () => b.hp < b.maxHp, 90) >= 0, '整補後應飛去打新目標')
})

test('整補中機場被毀再重建：中斷整補、待命，重建後再次整補並恢復任務', () => {
  const game = makeGame()
  const field = game.spawnBuilding(0, 'airfield', 600, 600, true)
  const target = game.spawnBuilding(1, 'barracks', 1450, 1000, true)
  const bomber = game.spawnUnit(0, 'bomber', 400, 1000)
  game.command(target.x, target.y, 0, [bomber.id])
  bomber.airFlightRemaining = 2
  assert.ok(waitUntil(game, () => bomber.airServiceRemaining !== undefined, 60) >= 0, '應開始整補')
  game.damage(field, 99999, 'bomber', 1)
  step(game, 5)
  assert.equal(bomber.airServiceRemaining, undefined, '機場被毀時應中斷整補')
  assert.equal(bomber.airReturning, true, '機場被毀後應回到返航待命')
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  assert.ok(waitUntil(game, () => bomber.airServiceRemaining !== undefined, 90) >= 0, '重建機場後應再次整補')
  assert.ok(waitUntil(game, () => bomber.airServiceRemaining === undefined && !bomber.airReturning, 60) >= 0, '應完成第二次整補')
  assert.equal(bomber.targetId, target.id, '整補完應恢復原本的攻擊目標')
  assert.ok((bomber.airFlightRemaining ?? 0) > 40, '整補完續航應重置')
})

test('返航時機場未完工：待命，完工後整補', () => {
  const game = makeGame()
  const field = game.spawnBuilding(0, 'airfield', 600, 600, false)
  field.progress = 0.5
  const target = game.spawnBuilding(1, 'barracks', 1450, 1000, true)
  const bomber = game.spawnUnit(0, 'bomber', 400, 1000)
  game.command(target.x, target.y, 0, [bomber.id])
  bomber.airFlightRemaining = 2
  assert.ok(waitUntil(game, () => bomber.airReturning === true, 30) >= 0, '續航將盡時應開始返航')
  step(game, 10)
  assert.equal(bomber.airReturning, true, '機場未完工時應待命，不可憑空整補')
  assert.equal(bomber.airServiceRemaining, undefined)
  assert.ok(bomber.hp > 0, '待命期間不應墜毀')
  field.progress = 1
  assert.ok(waitUntil(game, () => bomber.airServiceRemaining !== undefined, 90) >= 0, '機場完工後應開始整補')
  assert.ok(waitUntil(game, () => bomber.airServiceRemaining === undefined && !bomber.airReturning, 60) >= 0, '應完成整補')
})

test('無機場閒置待命：續航耗盡後盤旋待命，蓋好機場後整補並恢復盤旋', () => {
  const game = makeGame()
  const plane = game.spawnUnit(0, 'aircraft', 400, 1000)
  plane.airFlightRemaining = 2
  assert.ok(waitUntil(game, () => plane.airReturning === true && plane.airHoldPoint !== undefined, 30) >= 0, '無機場時續航耗盡應待命盤旋')
  step(game, 5)
  assert.ok(plane.hp > 0, '待命期間不應墜毀')
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  assert.ok(waitUntil(game, () => plane.airServiceRemaining !== undefined, 90) >= 0, '蓋好機場後應開始整補')
  assert.ok(waitUntil(game, () => plane.airServiceRemaining === undefined && !plane.airReturning, 60) >= 0, '應完成整補')
  assert.ok((plane.airFlightRemaining ?? 0) > 60, '整補完續航應重置')
  const before = { x: plane.x, y: plane.y }
  step(game, 5)
  assert.ok(D(before, plane) > 20, '整補後應恢復待命盤旋，而非停在半空')
})

test('目標在整補期間被他人摧毀：整補完清除目標、回待命', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const target = game.spawnBuilding(1, 'barracks', 1450, 1000, true)
  const bomber = game.spawnUnit(0, 'bomber', 400, 1000)
  game.command(target.x, target.y, 0, [bomber.id])
  bomber.airFlightRemaining = 2
  assert.ok(waitUntil(game, () => bomber.airServiceRemaining !== undefined, 60) >= 0, '應開始整補')
  game.damage(target, 99999, 'bomber', 1)
  assert.ok(waitUntil(game, () => bomber.airServiceRemaining === undefined && !bomber.airReturning, 60) >= 0, '應完成整補')
  step(game, 3)
  assert.ok(bomber.targetId === null || bomber.targetId === undefined, '目標已不存在時不應再指著它')
  assert.ok(bomber.airHoldPoint, '目標消失後應回待命盤旋')
})

test('巡邏中的偵察機返航整補後恢復巡邏線', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const plane = game.spawnUnit(0, 'aircraft', 400, 1000)
  game.command(1200, 1000, 0, [plane.id], 'patrol')
  plane.airFlightRemaining = 2
  assert.ok(waitUntil(game, () => plane.airServiceRemaining === undefined && !plane.airReturning && (plane.airFlightRemaining ?? 0) > 60, 120) >= 0, '應完成整補並重置續航')
  assert.ok(plane.patrol, '整補完巡邏線應保留')
  const before = { x: plane.x, y: plane.y }
  step(game, 5)
  assert.ok(D(before, plane) > 20, '整補後應繼續沿巡邏線飛行')
})

test('B-2 整補完成後開始補彈並裝載核彈', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const b2 = game.spawnUnit(0, 'b2', 500, 700)
  game.nuclearWarheads[0] = 1
  b2.nuclearBombLoaded = false
  b2.airFlightRemaining = 2
  assert.ok(waitUntil(game, () => b2.airServiceRemaining === undefined && !b2.airReturning && (b2.airFlightRemaining ?? 0) > 90, 120) >= 0, '應完成整補並重置續航')
  assert.ok(waitUntil(game, () => b2.nuclearReloadRemaining !== undefined || b2.nuclearBombLoaded === true, 30) >= 0, '整補完應開始補彈')
  assert.ok(waitUntil(game, () => b2.nuclearBombLoaded === true, 60) >= 0, '補彈應在 12 秒內完成裝載')
  assert.equal(game.nuclearWarheads[0], 0, '裝載應消耗一枚庫存核彈')
})

test('守點截擊機返航整補後回到守點盤旋', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const plane = game.spawnUnit(0, 'interceptor', 400, 1000)
  game.command(1200, 1000, 0, [plane.id], 'guard')
  plane.airFlightRemaining = 2
  assert.ok(waitUntil(game, () => plane.airServiceRemaining === undefined && !plane.airReturning && (plane.airFlightRemaining ?? 0) > 40, 120) >= 0, '應完成整補並重置續航')
  step(game, 10)
  assert.ok(plane.guardPoint, '整補完守點應保留')
  assert.ok(D(plane, plane.guardPoint) < 320, `整補後應回到守點附近盤旋，實際距守點 ${D(plane, plane.guardPoint).toFixed(0)}`)
})

for (const type of ['bomber', 'b2']) {
  test(`${type === 'bomber' ? '轟炸機' : 'B-2'}從機場周圍 8 個角度近處返航都進得了整補`, () => {
    for (let k = 0; k < 8; k++) {
      const angle = k * Math.PI / 4
      const game = makeGame()
      game.spawnBuilding(0, 'airfield', 600, 600, true)
      const u = game.spawnUnit(0, type, Math.round(677 + Math.cos(angle) * 220), Math.round(600 + Math.sin(angle) * 220))
      if (type === 'b2') { game.nuclearWarheads[0] = 1; u.nuclearBombLoaded = false }
      u.airFlightRemaining = 2
      const servicedAt = waitUntil(game, () => u.airServiceRemaining !== undefined, 60)
      assert.ok(servicedAt >= 0, `${type} 從 ${(k * 45)}° 近處返航應在 60 秒內進入整補，否則會永遠繞圈`)
    }
  })
}

test('B-2 核爆後返航：進場點落在焦土裡時改直飛整補點，35 秒內裝回核彈', () => {
  // 回歸 tests/v2.test.mjs:802 的後半段：B-2 在機場東邊 600 處引爆核彈，
  // 進場點（整補點東 500）正好落在爆心焦土裡；進場點不可達時必須改直飛，
  // 不能把飛機導向焦土邊緣卡死。本測試用 strait 地圖複製該場景的幾何。
  const game = new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'strait', 'easy', true)
  game.era[0] = 4
  const home = game.spawnBuilding(0, 'airfield', 750, 950, true)
  const bomber = game.spawnUnit(0, 'b2', home.x + 25, home.y)
  bomber.nuclearBombLoaded = true
  game.nuclearWarheads[0] = 1
  const target = game.spawnBuilding(1, 'tower', 1350, 950, true)
  bomber.targetId = target.id
  const detonatedAt = waitUntil(game, () => game.events.some(e => e.type === 'nuclear-explosion'), 30)
  assert.ok(detonatedAt >= 0, 'B-2 應引爆核彈')
  step(game, 35)
  assert.equal(bomber.nuclearBombLoaded, true, '引爆後 35 秒內應返航整補並從庫存裝回核彈')
  assert.equal(game.nuclearWarheads[0], 0, '裝載應消耗一枚庫存核彈')
})
