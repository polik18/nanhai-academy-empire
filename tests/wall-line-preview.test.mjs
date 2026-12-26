import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame, WORLD, wallLineSegments } from '../src/v2/sim.ts'

// 長城牆建造預覽 64 段上限（計畫 v1.781，盤點 A-11）：正式送出的段數
// 早已不截斷（main.ts runBuildAt 按起終點距離與牆／門半徑算完整段數），
// 但預覽（render.ts ghost）仍寫死 Math.min(64, ...)，長線預覽只畫 65 段
// 且以全長均分——全地圖對角線 3651 單位應建 81 段牆，預覽只畫 65 段，
// 落點與實際最多差 730 單位。本檔驗證預覽與實際共用的唯一算法
// wallLineSegments（sim.ts），以及沿用 runBuildAt 同一落點迴圈的端到端
// 實際建牆位置與預覽位置一致。
const makeGame = () => new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'lowland', 'easy', true)

// 預覽落點：ghost() 以 ratio=index/steps 沿起終點畫段
const previewPositions = (start, end, steps) => {
  const out = []
  const segments = steps === 0 ? 1 : steps + 1
  for (let index = 0; index < segments; index++) {
    const ratio = steps === 0 ? 0 : index / steps
    out.push({ x: start.x + (end.x - start.x) * ratio, y: start.y + (end.y - start.y) * ratio })
  }
  return out
}

test('短牆段數與段距', () => {
  const line = wallLineSegments('wall', 200)
  assert.equal(line.spacing, 46)
  assert.equal(line.steps, 5)
  assert.equal(line.segments, 6)
})

test('剛好 64 步距不截斷也不多算', () => {
  const line = wallLineSegments('wall', 46 * 64)
  assert.equal(line.steps, 64)
  assert.equal(line.segments, 65)
})

test('超過 64 步距不再截斷', () => {
  const line = wallLineSegments('wall', 46 * 64 + 1)
  assert.equal(line.steps, 65)
  assert.equal(line.segments, 66)
})

test('全地圖對角線牆段完整且無缺口', () => {
  const length = Math.hypot(WORLD.width, WORLD.height)
  const line = wallLineSegments('wall', length)
  assert.equal(line.steps, 80)
  assert.equal(line.segments, 81)
  const points = previewPositions({ x: 0, y: 0 }, { x: WORLD.width, y: WORLD.height }, line.steps)
  assert.equal(points.length, 81)
  for (let index = 1; index < points.length; index++) {
    const gap = Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y)
    assert.ok(gap <= line.spacing + 1e-9, `相鄰段距 ${gap} 不應大於拼接間距 ${line.spacing}`)
  }
  const last = points[points.length - 1]
  assert.ok(Math.abs(last.x - WORLD.width) < 1e-9 && Math.abs(last.y - WORLD.height) < 1e-9, '末段應落在終點')
})

test('全地圖對角線城門段數', () => {
  const length = Math.hypot(WORLD.width, WORLD.height)
  const line = wallLineSegments('gate', length)
  assert.equal(line.spacing, 56)
  assert.equal(line.steps, 66)
  assert.equal(line.segments, 67)
})

test('零長度只建一段', () => {
  assert.deepEqual(wallLineSegments('wall', 0), { spacing: 46, steps: 0, segments: 1 })
  assert.deepEqual(wallLineSegments('gate', 0), { spacing: 56, steps: 0, segments: 1 })
})

test('端到端：66 段長牆實際落點與預覽一致', () => {
  const game = makeGame()
  game.wallets[0] = { food: 2000, wood: 10000, stone: 10000, metal: 2000, fuel: 0 }
  const worker = game.spawnUnit(0, 'worker', 371, 1022)
  const start = { x: 50, y: 800 }
  const end = { x: 3035, y: 800 }
  const length = Math.hypot(end.x - start.x, end.y - start.y)
  const { steps, segments } = wallLineSegments('wall', length)
  assert.equal(steps, 65)
  assert.equal(segments, 66)
  const expected = previewPositions(start, end, steps)
  const before = game.buildings.filter(building => building.type === 'wall').length
  let placed = 0
  for (let index = 0; index < segments; index++) {
    const ratio = steps === 0 ? 0 : index / steps
    const sx = start.x + (end.x - start.x) * ratio
    const sy = start.y + (end.y - start.y) * ratio
    assert.equal(game.buildFailureReason('wall', sx, sy, 0, [worker.id]), '', `第 ${index + 1} 段應可建造`)
    assert.ok(game.build('wall', sx, sy, 0, [worker.id]), `第 ${index + 1} 段應建出`)
    placed++
  }
  assert.equal(placed, 66)
  const walls = game.buildings.filter(building => building.type === 'wall').slice(before)
  assert.equal(walls.length, 66)
  for (const [index, wall] of walls.entries()) {
    assert.ok(Math.abs(wall.x - expected[index].x) < 1e-9 && Math.abs(wall.y - expected[index].y) < 1e-9, `第 ${index + 1} 段實際落點應與預覽一致`)
  }
  for (let index = 1; index < walls.length; index++) {
    const gap = Math.hypot(walls[index].x - walls[index - 1].x, walls[index].y - walls[index - 1].y)
    assert.ok(gap <= 46 + 1e-9, `相鄰牆段距 ${gap} 不應大於拼接間距 46`)
  }
})
