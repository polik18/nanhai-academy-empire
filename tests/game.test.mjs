import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'

test('三陣營均可建立對局，初始單位與基地正確', () => {
  for (const faction of ['jianguo', 'guoyu', 'kindergarten']) {
    const game = new Game(faction)
    assert.equal(game.units.length, 6)
    assert.equal(game.buildings.filter(v => v.kind === 'base').length, 2)
    assert.equal(game.wallets[0].materials, 120)
  }
})

test('工坊須由建造隊建造，招募扣除資源', () => {
  const game = new Game('jianguo')
  assert.equal(game.buildWorkshop(), false)
  assert.equal(game.recruit('champion'), false)
  game.selectAt(190, 540)
  assert.equal(game.buildWorkshop(), true)
  assert.equal(game.wallets[0].materials, 30)
  assert.equal(game.recruit('champion'), true)
  assert.equal(game.wallets[0].books, 10)
  assert.equal(game.wallets[0].materials, 5)
  assert.equal(game.wallets[0].snacks, 45)
})

test('建造隊能採集、資源節點會減少', () => {
  const game = new Game('guoyu')
  game.selectAt(190, 540)
  game.command(290, 630)
  const before = game.wallets[0].materials
  for (let i = 0; i < 150; i++) game.update(.05)
  assert.ok(game.wallets[0].materials > before)
  assert.ok(game.resources.find(v => v.x === 290)?.amount < 250)
})

test('進行 20 秒模擬後仍保持有效狀態', () => {
  const game = new Game('kindergarten')
  for (let i = 0; i < 400; i++) game.update(.05)
  assert.ok(game.units.every(u => Number.isFinite(u.x) && Number.isFinite(u.y)))
  assert.ok(game.resources.every(n => n.amount >= 0))
  assert.ok(game.wallets.every(w => Object.values(w).every(v => v >= 0)))
})

test('好友房房主只接受訪客陣營的指令', () => {
  const game = new Game('guoyu', 'kindergarten', false)
  const hostUnit = game.units.find(u => u.team === 0)
  const guestUnit = game.units.find(u => u.team === 1)
  game.command(600, 360, 1, [hostUnit.id])
  assert.equal(hostUnit.target, null)
  game.command(600, 360, 1, [guestUnit.id])
  assert.deepEqual(guestUnit.target, { x: 600, y: 360 })
  assert.equal(game.buildWorkshop(1, [hostUnit.id]), false)
})

test('快照能同步狀態並保留本地選取', () => {
  const host = new Game('guoyu', 'kindergarten', false)
  const guest = new Game('guoyu', 'kindergarten', false)
  guest.selectAt(1010, 180, false, 1)
  assert.equal(guest.selected.size, 1)
  assert.equal(host.recruit('scout', 1), true)
  host.update(.05)
  assert.equal(guest.applySnapshot(structuredClone(host.snapshot())), true)
  assert.equal(guest.tick, host.tick)
  assert.equal(guest.wallets[1].snacks, 70)
  assert.equal(guest.selected.size, 1)
  assert.equal(guest.applySnapshot({ ...host.snapshot(), tick: -1 }), false)
})
