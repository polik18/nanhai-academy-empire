import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame, ERAS, UNIT, BUILDING } from '../src/v2/sim.ts'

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

test('工人採集五資源，燃料井在陸地可到達', () => {
  const g = new RTSGame('guoyu')
  g.select(330, 680)
  g.command(630, 940)
  for (let i = 0; i < 280; i++) g.update(.05)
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
