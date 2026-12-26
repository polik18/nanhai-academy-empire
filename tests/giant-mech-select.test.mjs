import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame } from '../src/v2/sim.ts'

// 巨神兵觸摸全身選取（計畫 v1.778，盤點 A-15）：模擬選取區已是完整機身
// 矩形（中心左右 108、向上 210、向下 38 世界單位），觸控 runTouchTap 與
// 滑鼠選取、雙擊同兵種皆共用 selectableUnitAt；素材實測可見像素在各姿態下
// 為 x [-92,+95]、y [-172,+15]，矩形全數蓋住且留邊。本檔把盤點探測到的
// 收斂行為鎖成回歸測試，生產程式零改動。
const makeGame = () => new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'lowland', 'easy', true)
const makeMech = (game, x = 1500, y = 1000) => game.spawnUnit(0, 'giant-mech', x, y)

test('點頭／胸／手臂／武器／腳底皆可選中巨神兵', () => {
  const game = makeGame()
  const mech = makeMech(game)
  for (const [name, dx, dy] of [
    ['頭', 0, -165], ['胸', 0, -100], ['左臂', -80, -100], ['右臂', 80, -100],
    ['武器', 90, -60], ['腳底', 0, 0], ['矩形頂緣', 0, -205],
  ]) {
    game.select(1500 + dx, 1000 + dy, false, 0)
    assert.equal(game.selected.has(mech.id), true, `${name}（${dx},${dy}）應選中巨神兵`)
  }
})

test('點矩形範圍外不選中巨神兵', () => {
  const game = makeGame()
  const mech = makeMech(game)
  for (const [name, dx, dy] of [['頂部外', 0, -215], ['側邊外', 110, -100], ['下方外', 0, 45]]) {
    game.select(1500 + dx, 1000 + dy, false, 0)
    assert.equal(game.selected.has(mech.id), false, `${name}（${dx},${dy}）不應選中巨神兵`)
  }
})

test('觸控與滑鼠共用同一命中解析：selectableUnitAt 命中軀幹', () => {
  const game = makeGame()
  const mech = makeMech(game)
  assert.equal(game.selectableUnitAt(1500, 1000 - 150, 0)?.id, mech.id, '軀幹點應由共用命中解析回傳巨神兵')
  assert.equal(game.selectableUnitAt(1500, 1000 - 215, 0), undefined, '矩形外應無命中')
})

test('重疊時遮擋排序：胸口選巨神兵、腳底選後生的步兵', () => {
  const game = makeGame()
  const mech = makeMech(game)
  const inf = game.spawnUnit(0, 'infantry', 1500, 1000)
  game.select(1500, 1000 - 150, false, 0)
  assert.equal(game.selected.has(mech.id), true, '胸口點選應選中巨神兵')
  assert.equal(game.selected.has(inf.id), false, '胸口點選不應選中腳底步兵')
  game.select(1500, 1000, false, 0)
  assert.equal(game.selected.has(inf.id), true, '腳底點選應選中畫在上層的步兵')
  assert.equal(game.selected.has(mech.id), false, '腳底點選不應再選中巨神兵')
})

test('框選只框住頭部仍可選中巨神兵', () => {
  const game = makeGame()
  const mech = makeMech(game)
  game.selectRect({ x: 1440, y: 780 }, { x: 1560, y: 860 }, false, 0)
  assert.equal(game.selected.has(mech.id), true, '只框頭部的框選應選中巨神兵')
})

test('雙擊同兵種：身體在畫面內、中心在畫面外仍全選', () => {
  const game = makeGame()
  const m1 = makeMech(game, 1500, 1000)
  const m2 = makeMech(game, 1800, 1000)
  const count = game.selectSameTypeVisible(1800, 1000, 0, { left: 1600, top: 0, right: 3000, bottom: 2000 })
  assert.equal(count, 2, '兩台巨神兵都應被全選')
  assert.equal(game.selected.has(m1.id), true, '中心在畫面外但身體在畫面內的巨神兵應被全選')
  assert.equal(game.selected.has(m2.id), true, '點中的巨神兵應被全選')
})

test('敵方巨神兵軀幹點選不選中（只選己方）', () => {
  const game = makeGame()
  const enemy = game.spawnUnit(1, 'giant-mech', 1500, 1000)
  game.select(1500, 1000 - 150, false, 0)
  assert.equal(game.selected.size, 0, '敵方巨神兵不應被選中')
  assert.equal(game.selected.has(enemy.id), false, '敵方巨神兵不應被選中')
})
