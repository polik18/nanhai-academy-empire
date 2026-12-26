import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame } from '../src/v2/sim.ts'

// 工坊返修點選對齊建築圖像（計畫 v1.773，盤點 A-10）：機甲工坊圖像
// 寬 180、圖像矩形頂部 130.8（與 render.ts buildingSprite 同一幾何，
// 專用圖 512/768、圖集備援取兩者較大者），但返修命令舊圓形半徑只有
// 102，點圖像上緣側邊（如 dx+81、dy-65，距中心 103.9）會落到圓外、
// 變成一般移動，巨神兵不會開始返修。本檔沿用 A-9 拆除點選的實測
// 幾何（圖像頂部中央可見像素距中心 92.8、圖像可見半寬 90），驗證
// 返修命令在圖像可見範圍內皆能下達、範圍外仍變移動、重疊時選最近
// 者、施工中工坊與滿血巨神兵不觸發返修。
const makeGame = () => new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'lowland', 'easy', true)
const makeDamagedMech = (game, x = 1300, y = 1000) => {
  const mech = game.spawnUnit(0, 'giant-mech', x, y)
  mech.hp = mech.maxHp * 0.5
  return mech
}
const step = (game, seconds) => { for (let i = 0; i < seconds * 20; i++) game.update(.05) }

test('點圖像頂部中央應下返修令', () => {
  const game = makeGame()
  const yard = game.spawnBuilding(0, 'mech-yard', 1450, 1000, true)
  const mech = makeDamagedMech(game)
  assert.equal(game.command(1450, 1000 - 92.8 * 0.9, 0, [mech.id], 'move'), true)
  assert.equal(mech.repairBuildingId, yard.id, '頂部中央點選應指定該工坊返修')
})

test('點圖像上緣側邊應下返修令（本項修復的缺口）', () => {
  const game = makeGame()
  const yard = game.spawnBuilding(0, 'mech-yard', 1450, 1000, true)
  const mech = makeDamagedMech(game)
  // dx+81、dy-65：距中心 103.9，舊圓形半徑 102 蓋不住，過去變成移動。
  assert.equal(game.command(1450 + 81, 1000 - 65, 0, [mech.id], 'move'), true)
  assert.equal(mech.repairBuildingId, yard.id, '上緣側邊點選應指定該工坊返修')
  assert.equal(mech.target, null, '返修令不應留下移動目標')
})

test('點圖像上緣角落與近矩形頂部應下返修令', () => {
  for (const [dx, dy] of [[95, -120], [0, -125], [-95, -120]]) {
    const game = makeGame()
    const yard = game.spawnBuilding(0, 'mech-yard', 1450, 1000, true)
    const mech = makeDamagedMech(game)
    assert.equal(game.command(1450 + dx, 1000 + dy, 0, [mech.id], 'move'), true, `dx${dx} dy${dy} 應被接受`)
    assert.equal(mech.repairBuildingId, yard.id, `dx${dx} dy${dy} 應指定該工坊返修`)
  }
})

test('點圖像水平外緣與下緣仍應下返修令（舊行為回歸）', () => {
  for (const [dx, dy] of [[90, 0], [-90, 0], [0, 25]]) {
    const game = makeGame()
    const yard = game.spawnBuilding(0, 'mech-yard', 1450, 1000, true)
    const mech = makeDamagedMech(game)
    assert.equal(game.command(1450 + dx, 1000 + dy, 0, [mech.id], 'move'), true)
    assert.equal(mech.repairBuildingId, yard.id, `dx${dx} dy${dy} 應指定該工坊返修`)
  }
})

test('點圖像範圍外應變成移動、不下返修令', () => {
  for (const [dx, dy] of [[120, 0], [0, -140], [110, -100]]) {
    const game = makeGame()
    const yard = game.spawnBuilding(0, 'mech-yard', 1450, 1000, true)
    const mech = makeDamagedMech(game)
    assert.equal(game.command(1450 + dx, 1000 + dy, 0, [mech.id], 'move'), true, `dx${dx} dy${dy} 仍是合法移動令`)
    assert.equal(mech.repairBuildingId, undefined, `dx${dx} dy${dy} 不應觸發返修`)
    assert.notEqual(mech.target, null, `dx${dx} dy${dy} 應留下移動目標`)
  }
})

test('相鄰重疊工坊應選中心最近者，等距依建築 ID 排序', () => {
  const game = makeGame()
  const near = game.spawnBuilding(0, 'mech-yard', 1500, 1000, true)
  const far = game.spawnBuilding(0, 'mech-yard', 1400, 1000, true)
  const mech = makeDamagedMech(game)
  assert.equal(game.command(1455, 1000, 0, [mech.id], 'move'), true)
  assert.equal(mech.repairBuildingId, near.id, '重疊區應選中心最近的工坊')
  assert.notEqual(mech.repairBuildingId, far.id)
  // 等距：兩座工坊距點擊皆 50，ID 較小者勝出。
  const game2 = makeGame()
  const first = game2.spawnBuilding(0, 'mech-yard', 1400, 1000, true)
  const second = game2.spawnBuilding(0, 'mech-yard', 1500, 1000, true)
  const mech2 = makeDamagedMech(game2)
  assert.equal(game2.command(1450, 1000, 0, [mech2.id], 'move'), true)
  assert.equal(mech2.repairBuildingId, first.id, '等距應依建築 ID 穩定排序')
  assert.notEqual(mech2.repairBuildingId, second.id)
})

test('施工中工坊點圖像頂部不應觸發返修', () => {
  const game = makeGame()
  const yard = game.spawnBuilding(0, 'mech-yard', 1450, 1000, false)
  yard.progress = 0.5
  const mech = makeDamagedMech(game)
  assert.equal(game.command(1450, 1000 - 120, 0, [mech.id], 'move'), true)
  assert.equal(mech.repairBuildingId, undefined, '施工中工坊不可返修')
  assert.notEqual(mech.target, null, '應變成一般移動')
})

test('滿血巨神兵點圖像頂部不應觸發返修', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'mech-yard', 1450, 1000, true)
  const mech = game.spawnUnit(0, 'giant-mech', 1300, 1000)
  assert.equal(mech.hp, mech.maxHp, '前提：巨神兵滿血')
  assert.equal(game.command(1450, 1000 - 120, 0, [mech.id], 'move'), true)
  assert.equal(mech.repairBuildingId, undefined, '滿血不需返修')
})

test('由圖像頂部下返修令後應走回工坊並修滿', () => {
  const game = makeGame()
  const yard = game.spawnBuilding(0, 'mech-yard', 1450, 1000, true)
  const mech = makeDamagedMech(game)
  assert.equal(game.command(1450 + 81, 1000 - 65, 0, [mech.id], 'move'), true)
  assert.equal(mech.repairBuildingId, yard.id)
  let repairedAt = -1
  for (let tick = 0; tick < 20 * 300; tick++) {
    game.update(.05)
    if (mech.hp >= mech.maxHp - .5 && mech.repairBuildingId === undefined) { repairedAt = tick; break }
  }
  assert.notEqual(repairedAt, -1, '巨神兵應在 300 秒內修滿並清除返修旗標')
  assert.equal(mech.hp, mech.maxHp, '修滿後血量應為滿血')
})
