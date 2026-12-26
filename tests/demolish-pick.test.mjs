import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame } from '../src/v2/sim.ts'

// 拆除點選對齊建築圖像（計畫 v1.768，盤點 A-9）：圖像以建築中心為錨點
// 向上繪製（圖集錨點 0.88、礦坑／石礦／防空洞 0.78），只按寬度算的圓形
// 半徑蓋得住水平外緣，卻蓋不住圖像頂部——實測頂部中央可見像素距中心
// 60–123 單位、7–24% 可見像素落在圓外，點屋頂就命令失敗。本檔以實測
// 量到的圖像頂部中央距離（素材去背後 alpha>=128 的可見像素）為準，
// 驗證拆除命令在圖像可見範圍內皆能下達、範圍外仍拒絕、主城仍拒絕。
const makeGame = () => new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'lowland', 'easy', true)
// [建築型別, 圖像頂部中央可見像素距中心, 圖像可見半寬]
const EDGE_CASES = [
  ['barracks', 62.4, 47.3],
  ['mine', 100.3, 65.0],
  ['quarry', 95.7, 65.0],
  ['mech-yard', 92.8, 90.0],
  ['nuclear-plant', 72.4, 64.8],
  ['church', 90.9, 62.4],
  ['shelter', 71.0, 56.0],
  ['airfield', 70.5, 60.8],
  ['forge', 85.6, 54.0],
  ['farm', 67.3, 43.2],
]

test('點圖像頂部中央應下拆除令', () => {
  for (const [type, top] of EDGE_CASES) {
    const game = makeGame()
    const target = game.spawnBuilding(0, type, 1450, 1000, true)
    const worker = game.spawnUnit(0, 'worker', 1300, 1000)
    assert.equal(game.command(target.x, target.y - top * 0.9, 0, [worker.id], 'demolish'), true, `${type} 頂部中央點選應被接受`)
    assert.equal(worker.demolishTarget, true, `${type} 應標記為拆除任務`)
    assert.equal(worker.targetId, target.id, `${type} 拆除目標應為該建築`)
  }
})

test('點圖像上緣側邊應下拆除令', () => {
  for (const [type, top, halfWidth] of EDGE_CASES) {
    const game = makeGame()
    const target = game.spawnBuilding(0, type, 1450, 1000, true)
    const worker = game.spawnUnit(0, 'worker', 1300, 1000)
    assert.equal(game.command(target.x + halfWidth * 0.9, target.y - top * 0.7, 0, [worker.id], 'demolish'), true, `${type} 上緣側邊點選應被接受`)
    assert.equal(worker.targetId, target.id, `${type} 拆除目標應為該建築`)
  }
})

test('點圖像水平外緣仍應下拆除令（舊行為回歸）', () => {
  for (const [type, , halfWidth] of EDGE_CASES) {
    const game = makeGame()
    const target = game.spawnBuilding(0, type, 1450, 1000, true)
    const worker = game.spawnUnit(0, 'worker', 1300, 1000)
    assert.equal(game.command(target.x + halfWidth * 0.9, target.y, 0, [worker.id], 'demolish'), true, `${type} 水平外緣點選應被接受`)
  }
})

test('點圖像範圍外應拒絕拆除令', () => {
  const game = makeGame()
  const target = game.spawnBuilding(0, 'barracks', 1450, 1000, true)
  const worker = game.spawnUnit(0, 'worker', 1300, 1000)
  // 兵營圖像矩形頂部為 0.88*94.5+12=95.2、圓形半徑 59.2；110 單位上方兩者皆不及。
  assert.equal(game.command(target.x, target.y - 110, 0, [worker.id], 'demolish'), false, '圖像頂部之外應拒絕')
  assert.equal(worker.demolishTarget, undefined, '被拒的拆除令不應留下拆除旗標')
  // 兵營圖像矩形半寬為 94.5/2+12=59.25；75 單位側邊兩者皆不及。
  assert.equal(game.command(target.x + 75, target.y, 0, [worker.id], 'demolish'), false, '圖像側邊之外應拒絕')
})

test('點主城圖像頂部仍應拒絕拆除', () => {
  const game = makeGame()
  const hq = game.buildings.find(b => b.type === 'hq' && b.team === 0)
  const worker = game.spawnUnit(0, 'worker', hq.x - 200, hq.y)
  assert.equal(game.command(hq.x, hq.y - 110, 0, [worker.id], 'demolish'), false, '主城圖像頂部點選仍應拒絕')
  assert.equal(worker.demolishTarget, undefined, '被拒的拆除令不應留下拆除旗標')
})

test('相鄰重疊區應選中心最近的建築', () => {
  const game = makeGame()
  const near = game.spawnBuilding(0, 'barracks', 1500, 1000, true)
  const far = game.spawnBuilding(0, 'barracks', 1400, 1000, true)
  const worker = game.spawnUnit(0, 'worker', 1300, 1000)
  // 點擊在兩座兵營中間偏右：距近者 45、距遠者 55，兩者皆在點選範圍內。
  assert.equal(game.command(1455, 1000, 0, [worker.id], 'demolish'), true)
  assert.equal(worker.targetId, near.id, '重疊區應選中心最近的建築')
  assert.notEqual(worker.targetId, far.id)
  // 垂直重疊：點擊在兩座兵營之間、距下方者較近。
  const game2 = makeGame()
  const upper = game2.spawnBuilding(0, 'barracks', 1400, 1000, true)
  const lower = game2.spawnBuilding(0, 'barracks', 1400, 1150, true)
  const worker2 = game2.spawnUnit(0, 'worker', 1300, 1000)
  assert.equal(game2.command(1400, 1085, 0, [worker2.id], 'demolish'), true)
  assert.equal(worker2.targetId, lower.id, '垂直重疊區應選中心最近的建築')
  assert.notEqual(worker2.targetId, upper.id)
})

test('施工中建築點圖像頂部仍應下拆除令', () => {
  const game = makeGame()
  const target = game.spawnBuilding(0, 'barracks', 1450, 1000, false)
  target.progress = 0.5
  const worker = game.spawnUnit(0, 'worker', 1300, 1000)
  assert.equal(game.command(target.x, target.y - 56, 0, [worker.id], 'demolish'), true, '施工中建築的圖像頂部點選應被接受')
  assert.equal(worker.targetId, target.id)
})

test('點核電廠圖像頂部應下拆除令', () => {
  const game = makeGame()
  const target = game.spawnBuilding(0, 'nuclear-plant', 1450, 1000, true)
  const worker = game.spawnUnit(0, 'worker', 1300, 1000)
  assert.equal(game.command(target.x, target.y - 65, 0, [worker.id], 'demolish'), true, '核電廠圖像頂部點選應被接受')
  assert.equal(worker.demolishTarget, true)
  assert.equal(worker.targetId, target.id)
})
