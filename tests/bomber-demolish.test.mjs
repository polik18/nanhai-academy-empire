import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame } from '../src/v2/sim.ts'

// 轟炸機拆除己方建築完整任務鏈（盤點 A-1）：命令接收 → 飛行 → 投彈命中 →
// 拆除結算，含續航返航整補後恢復拆除、核電廠共用引爆結算。
// v1.785 只修了生產完成後立即繞圈的問題，本檔案驗的是拆除命令整條鏈。
const makeGame = () => new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'lowland', 'easy', true)
const step = (game, seconds) => { for (let i = 0; i < seconds * 20; i++) game.update(.05) }
const drainWarnings = (game) => { const messages = game.events.filter(e => e.type === 'warning').map(e => e.message); game.events = []; return messages }

test('遠距離轟炸機拆除己方兵營：接令、飛行、投彈、拆完，友軍不受濺射傷害', () => {
  const game = makeGame()
  const target = game.spawnBuilding(0, 'barracks', 1450, 1000, true)
  const friend = game.spawnUnit(0, 'infantry', 1480, 1020)
  const bomber = game.spawnUnit(0, 'bomber', 400, 1000)
  assert.equal(game.command(target.x, target.y, 0, [bomber.id], 'demolish'), true, '拆除命令應被接受')
  assert.equal(bomber.demolishTarget, true, '轟炸機應標記為拆除任務')
  assert.equal(bomber.targetId, target.id, '轟炸機應以指定建築為目標')
  let destroyedAt = -1
  for (let tick = 0; tick < 20 * 120; tick++) {
    game.update(.05)
    if (target.hp <= 0) { destroyedAt = tick; break }
  }
  assert.ok(destroyedAt > 0, '轟炸機應在一個出擊續航內拆掉兵營')
  assert.ok(destroyedAt < 20 * 48, '兵營應在 48 秒續航耗盡前拆完')
  assert.equal(game.buildings.some(b => b.id === target.id), false, '拆完的建築應從戰場移除')
  assert.ok(drainWarnings(game).includes('兵營已拆除完成。'), '拆完應有完成提示')
  assert.equal(friend.hp, friend.maxHp, '拆除濺射不應傷害緊貼目標的己方步兵')
  step(game, 1)
  assert.equal(bomber.demolishTarget, undefined, '目標拆完後拆除旗標應清除')
  assert.equal(bomber.targetId, null, '目標拆完後不應再指著已不存在的建築')
  assert.ok(bomber.airHoldPoint, '目標拆完後轟炸機應回到待命盤旋，而非原地停住')
})

test('拆除主城應被拒絕，改下移動命令應取消拆除但保留建築上的拆除進度', () => {
  const game = makeGame()
  const hq = game.buildings.find(b => b.type === 'hq' && b.team === 0)
  const bomber = game.spawnUnit(0, 'bomber', 400, 1000)
  assert.equal(game.command(hq.x, hq.y, 0, [bomber.id], 'demolish'), false, '主城不可拆除')
  const farm = game.spawnBuilding(0, 'farm', 1450, 1000, true)
  assert.equal(game.command(farm.x, farm.y, 0, [bomber.id], 'demolish'), true)
  step(game, 2)
  game.command(400, 400, 0, [bomber.id], 'move')
  assert.equal(bomber.demolishTarget, undefined, '移動命令應取消拆除任務')
  assert.equal(bomber.targetId, null)
  assert.ok((farm.demolishWork ?? 0) >= 0 && farm.demolishStartHp === farm.maxHp, '拆除進度應保留在建築上，供 HUD 顯示')
})

test('拆除核電廠需多次返航整補：整補後恢復拆除，最終拆完並走共用引爆結算', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const target = game.spawnBuilding(0, 'nuclear-plant', 1450, 1000, true)
  const bomber = game.spawnUnit(0, 'bomber', 400, 1000)
  assert.equal(game.command(target.x, target.y, 0, [bomber.id], 'demolish'), true)
  let returns = 0, services = 0, destroyedAt = -1
  let wasReturning = false, wasServicing = false
  for (let tick = 0; tick < 20 * 300; tick++) {
    game.update(.05)
    if (bomber.airReturning && !wasReturning) returns++
    if (bomber.airServiceRemaining !== undefined && !wasServicing) services++
    wasReturning = !!bomber.airReturning
    wasServicing = bomber.airServiceRemaining !== undefined
    if (target.hp <= 0) { destroyedAt = tick; break }
  }
  assert.ok(destroyedAt > 0, '核電廠應在多次返航整補後拆完，不可卡在返航')
  assert.ok(returns >= 2, `拆除核電廠應至少返航兩次，實際 ${returns} 次`)
  assert.ok(services >= 2, `每次返航都應進入機場整補，實際 ${services} 次`)
  assert.equal(game.falloutZones.length, 1, '完工核電廠被轟炸機拆除歸零時，應依共用結算引爆並留下焦土')
  assert.ok(drainWarnings(game).includes('核電廠已拆除完成。'), '拆完應有完成提示')
})

test('返航中的轟炸機收到拆除命令：整補後恢復拆除並拆完', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const target = game.spawnBuilding(0, 'barracks', 1450, 1000, true)
  const bomber = game.spawnUnit(0, 'bomber', 400, 1000)
  bomber.airFlightRemaining = 2
  step(game, 1)
  assert.equal(bomber.airReturning, true, '續航將盡時應已開始返航')
  assert.equal(game.command(target.x, target.y, 0, [bomber.id], 'demolish'), true, '返航中仍應接受拆除命令')
  assert.equal(bomber.airReturnTargetId, target.id, '返航中的拆除令應暫存在返航目標')
  let destroyedAt = -1
  for (let tick = 0; tick < 20 * 300; tick++) {
    game.update(.05)
    if (target.hp <= 0) { destroyedAt = tick; break }
  }
  assert.ok(destroyedAt > 0, '整補後應恢復拆除並拆完兵營')
})

test('沒有機場時拆除任務中續航耗盡：任務暫存，蓋好機場後恢復拆除', () => {
  const game = makeGame()
  const target = game.spawnBuilding(0, 'barracks', 1450, 1000, true)
  const bomber = game.spawnUnit(0, 'bomber', 400, 1000)
  bomber.airFlightRemaining = 2
  assert.equal(game.command(target.x, target.y, 0, [bomber.id], 'demolish'), true)
  step(game, 30)
  assert.equal(bomber.demolishTarget, true, '無機場待命時拆除旗標應保留，不可無聲丟失')
  assert.equal(bomber.airReturnTargetId, target.id, '無機場時拆除目標應暫存在返航目標')
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  let destroyedAt = -1
  for (let tick = 0; tick < 20 * 180; tick++) {
    game.update(.05)
    if (target.hp <= 0) { destroyedAt = tick; break }
  }
  assert.ok(destroyedAt > 0, '蓋好機場後轟炸機應整補並恢復拆除、拆完兵營')
})
