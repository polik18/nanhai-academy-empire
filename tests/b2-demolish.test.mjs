// B-2 拆除改走常規投彈（v1.771，盤點 A-7）：拆除命令不走核武分支。
// 有彈／無彈 B-2 拆除己方建築都走一般轟炸機投彈、按拆除進度結算，
// 不觸發核倒數、不消耗核彈；核攻擊命令仍走核武分支。
// 兩處修復：(1) 有彈 B-2 拆除完工核電廠時，拆除盤旋拉到致死半徑外，
// 避免核電廠共用引爆（v1.770）炸死 B-2、已裝載核彈連鎖引爆第二枚；
// (2) 核倒數中的 B-2 拒收拆除令，避免旗標殘留。
import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame } from '../src/v2/sim.ts'

const makeGame = () => new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'lowland', 'easy', true)
const step = (game, seconds) => { for (let i = 0; i < seconds * 20; i++) game.update(.05) }
const drainWarnings = (game) => { const messages = game.events.filter(e => e.type === 'warning').map(e => e.message); game.events = []; return messages }
const nuclearExplosions = (game) => game.events.filter(e => e.type === 'nuclear-explosion').length

test('有彈 B-2 拆除己方兵營：常規投彈拆完，不倒數、不耗彈', () => {
  const game = makeGame()
  const target = game.spawnBuilding(0, 'barracks', 1450, 1000, true)
  const b2 = game.spawnUnit(0, 'b2', 400, 1000)
  b2.nuclearBombLoaded = true
  game.nuclearWarheads[0] = 2
  assert.equal(game.command(target.x, target.y, 0, [b2.id], 'demolish'), true, '拆除命令應被接受')
  assert.equal(b2.demolishTarget, true, 'B-2 應標記為拆除任務')
  let destroyedAt = -1, countdown = false
  for (let tick = 0; tick < 20 * 300; tick++) {
    game.update(.05)
    if (b2.nuclearCountdown !== undefined) countdown = true
    if (target.hp <= 0) { destroyedAt = tick; break }
  }
  assert.ok(destroyedAt > 0, '有彈 B-2 應拆掉兵營')
  assert.equal(countdown, false, '拆除全程不應觸發核倒數')
  assert.equal(nuclearExplosions(game), 0, '拆除不應引發核爆')
  assert.equal(b2.nuclearBombLoaded, true, '拆除應保留已裝載核彈')
  assert.equal(game.nuclearWarheads[0], 2, '拆除不應消耗核彈庫存')
  assert.ok(drainWarnings(game).includes('兵營已拆除完成。'), '拆完應有完成提示')
})

test('無彈 B-2 拆除己方兵營：不回機場空等，應飛去拆除並拆完', () => {
  const game = makeGame()
  const target = game.spawnBuilding(0, 'barracks', 1450, 1000, true)
  const b2 = game.spawnUnit(0, 'b2', 400, 1000)
  b2.nuclearBombLoaded = false
  assert.equal(game.command(target.x, target.y, 0, [b2.id], 'demolish'), true)
  let destroyedAt = -1
  for (let tick = 0; tick < 20 * 300; tick++) {
    game.update(.05)
    if (target.hp <= 0) { destroyedAt = tick; break }
  }
  assert.ok(destroyedAt > 0, '無彈 B-2 不應因沒有核彈就放棄拆除')
  assert.equal(b2.nuclearBombLoaded, false, '無彈拆除不應憑空裝彈')
})

test('有彈 B-2 拆除己方核電廠：只爆一次核電廠，B-2 存活且保留核彈', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const target = game.spawnBuilding(0, 'nuclear-plant', 1450, 1000, true)
  const b2 = game.spawnUnit(0, 'b2', 400, 1000)
  b2.nuclearBombLoaded = true
  game.nuclearWarheads[0] = 2
  assert.equal(game.command(target.x, target.y, 0, [b2.id], 'demolish'), true)
  let destroyedAt = -1, countdown = false
  for (let tick = 0; tick < 20 * 400; tick++) {
    game.update(.05)
    if (b2.nuclearCountdown !== undefined) countdown = true
    if (target.hp <= 0) { destroyedAt = tick; break }
  }
  assert.ok(destroyedAt > 0, '核電廠應被拆除')
  assert.equal(countdown, false, '拆除全程不應觸發核倒數')
  assert.equal(nuclearExplosions(game), 1, '只應有核電廠共用引爆一次，不應連鎖引爆 B-2 的核彈')
  assert.equal(game.falloutZones.length, 1, '只應留下一處焦土')
  assert.ok(game.units.some(unit => unit.id === b2.id), 'B-2 應在致死圈外存活，不被自己的拆除爆破炸死')
  assert.equal(b2.nuclearBombLoaded, true, '拆除應保留已裝載核彈')
  assert.equal(game.nuclearWarheads[0], 2, '拆除不應消耗核彈庫存')
})

test('有彈 B-2 拆除中續航耗盡：返航整補後恢復拆除並拆完，不補彈、不倒數', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const target = game.spawnBuilding(0, 'barracks', 1450, 1000, true)
  const b2 = game.spawnUnit(0, 'b2', 400, 1000)
  b2.nuclearBombLoaded = true
  b2.airFlightRemaining = 5
  game.nuclearWarheads[0] = 2
  assert.equal(game.command(target.x, target.y, 0, [b2.id], 'demolish'), true)
  let destroyedAt = -1, returns = 0, reloads = 0, countdown = false
  let wasReturning = false, wasReloading = false
  for (let tick = 0; tick < 20 * 400; tick++) {
    game.update(.05)
    if (b2.airReturning && !wasReturning) returns++
    if (b2.nuclearReloadRemaining !== undefined && !wasReloading) reloads++
    if (b2.nuclearCountdown !== undefined) countdown = true
    wasReturning = !!b2.airReturning
    wasReloading = b2.nuclearReloadRemaining !== undefined
    if (target.hp <= 0) { destroyedAt = tick; break }
  }
  assert.ok(destroyedAt > 0, '整補後應恢復拆除並拆完兵營')
  assert.ok(returns >= 1, '拆除中續航耗盡應返航整補')
  assert.equal(reloads, 0, '已有核彈的 B-2 不應在整補時重複補彈')
  assert.equal(countdown, false, '拆除返航全程不應觸發核倒數')
  assert.equal(b2.nuclearBombLoaded, true, '整補後核彈應仍在機上')
  assert.equal(game.nuclearWarheads[0], 2, '整補不應消耗核彈庫存')
})

test('無彈 B-2 有庫存時拆除中返航：整補後補彈一枚再恢復拆除', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const target = game.spawnBuilding(0, 'barracks', 1450, 1000, true)
  const b2 = game.spawnUnit(0, 'b2', 400, 1000)
  b2.nuclearBombLoaded = false
  b2.airFlightRemaining = 5
  game.nuclearWarheads[0] = 2
  assert.equal(game.command(target.x, target.y, 0, [b2.id], 'demolish'), true)
  let destroyedAt = -1, reloads = 0
  let wasReloading = false
  for (let tick = 0; tick < 20 * 400; tick++) {
    game.update(.05)
    if (b2.nuclearReloadRemaining !== undefined && !wasReloading) reloads++
    wasReloading = b2.nuclearReloadRemaining !== undefined
    if (target.hp <= 0) { destroyedAt = tick; break }
  }
  assert.ok(destroyedAt > 0, '整補後應恢復拆除並拆完兵營')
  assert.ok(reloads >= 1, '無彈 B-2 返場時應開始補彈')
  assert.equal(game.nuclearWarheads[0], 1, '補彈應從庫存扣一枚預留核彈')
  step(game, 60)
  assert.equal(b2.nuclearBombLoaded, true, '拆完後 B-2 應回場完成補彈')
})

test('核倒數中的 B-2 拒收拆除令：命令退回、旗標不殘留，倒數照常引爆後返場補彈', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const own = game.spawnBuilding(0, 'barracks', 1450, 1000, true)
  const foe = game.spawnBuilding(1, 'tower', 1800, 300, true)
  const b2 = game.spawnUnit(0, 'b2', 400, 1000)
  b2.nuclearBombLoaded = true
  game.nuclearWarheads[0] = 2
  game.command(foe.x, foe.y, 0, [b2.id], 'move')
  for (let tick = 0; tick < 20 * 120; tick++) {
    game.update(.05)
    if (b2.nuclearCountdown !== undefined) break
  }
  assert.notEqual(b2.nuclearCountdown, undefined, '前置：B-2 應已進入核倒數')
  assert.equal(game.command(own.x, own.y, 0, [b2.id], 'demolish'), false, '倒數中的 B-2 不應接受拆除令')
  assert.equal(b2.demolishTarget, undefined, '被拒的拆除令不應留下拆除旗標')
  assert.ok(drainWarnings(game).includes('B-2 核打擊倒數中，無法改派拆除任務。'), '拒收應有明確原因提示')
  let exploded = false
  for (let tick = 0; tick < 20 * 30; tick++) {
    game.update(.05)
    if (game.events.some(e => e.type === 'nuclear-explosion')) { exploded = true; break }
  }
  assert.equal(exploded, true, '先前的核打擊倒數應照常引爆，不被拆除令取消')
  assert.equal(own.hp, own.maxHp, '被拒的拆除令不應傷害己方兵營')
  assert.equal(b2.demolishTarget, undefined, '引爆後拆除旗標仍不應殘留')
  let serviced = false
  for (let tick = 0; tick < 20 * 180; tick++) {
    game.update(.05)
    if (b2.airServiceRemaining !== undefined) serviced = true
    if (b2.nuclearBombLoaded) break
  }
  assert.equal(serviced, true, '引爆後 B-2 應返場整補')
  assert.equal(b2.nuclearBombLoaded, true, '引爆後 B-2 應在機場重新裝彈')
})

test('倒數中的 B-2 與拓荒者同選：拓荒者照常拆除，B-2 被排除', () => {
  const game = makeGame()
  const own = game.spawnBuilding(0, 'barracks', 1450, 1000, true)
  const foe = game.spawnBuilding(1, 'tower', 1800, 300, true)
  const b2 = game.spawnUnit(0, 'b2', 400, 1000)
  b2.nuclearBombLoaded = true
  const worker = game.spawnUnit(0, 'worker', 1400, 1000)
  game.command(foe.x, foe.y, 0, [b2.id], 'move')
  for (let tick = 0; tick < 20 * 120; tick++) {
    game.update(.05)
    if (b2.nuclearCountdown !== undefined) break
  }
  assert.notEqual(b2.nuclearCountdown, undefined, '前置：B-2 應已進入核倒數')
  assert.equal(game.command(own.x, own.y, 0, [b2.id, worker.id], 'demolish'), true, '混合選取時拓荒者仍應執行拆除')
  assert.equal(worker.demolishTarget, true, '拓荒者應標記為拆除任務')
  assert.equal(b2.demolishTarget, undefined, '倒數中的 B-2 應被排除在拆除令外')
})

test('有彈 B-2 正常攻擊敵方建築：仍走核武分支、觸發核倒數（回歸）', () => {
  const game = makeGame()
  const target = game.spawnBuilding(1, 'barracks', 1450, 1000, true)
  const b2 = game.spawnUnit(0, 'b2', 400, 1000)
  b2.nuclearBombLoaded = true
  game.command(target.x, target.y, 0, [b2.id], 'move')
  let countdownAt = -1, exploded = false
  for (let tick = 0; tick < 20 * 120; tick++) {
    game.update(.05)
    if (b2.nuclearCountdown !== undefined && countdownAt < 0) countdownAt = tick
    if (game.events.some(e => e.type === 'nuclear-explosion')) { exploded = true; break }
  }
  assert.ok(countdownAt >= 0, '有彈 B-2 攻擊敵方建築仍應啟動核倒數')
  assert.equal(exploded, true, '核倒數結束應引爆')
  assert.equal(b2.nuclearBombLoaded, false, '核打擊應消耗已裝載核彈')
})
