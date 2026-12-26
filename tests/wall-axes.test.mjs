import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { RTSGame, fortificationAxes, fortificationDirectNeighbors, wallLineSegments } from '../src/v2/sim.ts'

// 牆角渲染與碰撞用同一連接軸（計畫 v1.766，盤點 A-14）：
// A-13 只收斂了渲染側（一步直連），模擬 structureAxes 仍取 90 內所有鄰段，
// 轉角相鄰段會把另一臂首段（對角約 65 處）當成連接方向，多出一條 45° 幽靈軸，
// 碰撞擋住渲染上是開口的對角缺口（(930,830) 距 (914,800) 修復前 9.9、修復後 30.0）；
// 城門主軸也會被對角鄰段拉偏約 12°（78° vs 90°）。
// 修法：sim.ts 抽出共用 helper fortificationDirectNeighbors（一步直連鄰段，
// 兩段拼接間距＋8：牆 54、門 64）與 fortificationAxes（主軸＋去重連接軸），
// structureAxes 與 render.ts building() 牆／門分支皆改用同一組。
// 渲染行為以探測腳本 ~/workspace/probes-a14/probe-axes.mjs（錄製式假 canvas
// 直接呼叫 building()）實測驗證，修復後 12 處分歧全數收斂為 0。
const makeGame = () => {
  const game = new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'lowland', 'easy', true)
  game.wallets[0] = { food: 2000, wood: 100000, stone: 100000, metal: 20000, fuel: 0 }
  return game
}
// 與 A-13 測試相同的落點迴圈（本地分支，main.ts runBuildAt 的等價邏輯）
const runLine = (game, type, start, end, workerId) => {
  const length = Math.hypot(end.x - start.x, end.y - start.y)
  const { steps, segments } = wallLineSegments(type, length)
  let placed = 0, joined = 0
  for (let index = 0; index < segments; index++) {
    const ratio = steps === 0 ? 0 : index / steps
    const sx = start.x + (end.x - start.x) * ratio
    const sy = start.y + (end.y - start.y) * ratio
    if (game.fortificationJoined(type, sx, sy, 0)) { joined++; continue }
    if (game.buildFailureReason(type, sx, sy, 0, [workerId]) || !game.build(type, sx, sy, 0, [workerId])) break
    placed++
  }
  return { placed, joined, segments }
}
const walls = game => game.buildings.filter(b => b.type === 'wall' || b.type === 'gate')
const at = (game, x, y, type = 'wall') => game.buildings.find(b => b.x === x && b.y === y && b.type === type)
// 無向軸向比對：正規化到 [0,π)，容差 1e-9
const norm = a => ((a % Math.PI) + Math.PI) % Math.PI
const assertAxes = (actual, expected, message) => {
  const a = actual.map(norm).sort((x, y) => x - y)
  const e = expected.map(norm).sort((x, y) => x - y)
  assert.equal(a.length, e.length, `${message}：軸數應為 ${e.length}，實際 ${JSON.stringify(a)}`)
  a.forEach((v, i) => assert.ok(Math.abs(v - e[i]) < 1e-9, `${message}：軸 ${i} 應為 ${e[i]}，實際 ${v}`))
}
const buildL = game => {
  const worker = game.spawnUnit(0, 'worker', 371, 1022)
  runLine(game, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, worker.id)
  runLine(game, 'wall', { x: 960, y: 800 }, { x: 960, y: 800 + 46 * 6 }, worker.id)
  for (const b of game.buildings) b.progress = 1
  return worker
}

test('fortificationDirectNeighbors：一步直連門檻排除對角二階鄰段', () => {
  const game = makeGame()
  buildL(game)
  // (914,800) 的一步鄰段只有東西兩段；東南對角 (960,846) 距 65.1 應排除
  const neighbors = fortificationDirectNeighbors(game.buildings, at(game, 914, 800))
  assert.deepEqual(neighbors.map(b => [b.x, b.y]), [[868, 800], [960, 800]])
  // (960,846) 的一步鄰段只有南北兩段；西北對角 (914,800) 距 65.1 應排除
  assert.deepEqual(fortificationDirectNeighbors(game.buildings, at(game, 960, 846)).map(b => [b.x, b.y]), [[960, 800], [960, 892]])
  // 非牆／門建築沒有直連鄰段
  const barracks = game.buildings.find(b => b.type === 'barracks')
  assert.deepEqual(fortificationDirectNeighbors(game.buildings, barracks), [])
})

test('fortificationDirectNeighbors：城門門檻 64 含一步 56、排除對角 72.5', () => {
  const game = makeGame()
  const worker = game.spawnUnit(0, 'worker', 371, 1022)
  runLine(game, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, worker.id)
  runLine(game, 'gate', { x: 960, y: 800 }, { x: 960, y: 800 + 56 * 4 }, worker.id)
  for (const b of game.buildings) b.progress = 1
  // 門線首段 (960,856)：一步鄰段為轉角牆 (960,800) 與下一門 (960,912)；
  // 西北對角牆 (914,800) 距 72.5 應排除（修復前在 90 內，會把主軸拉偏至 78°）
  assert.deepEqual(fortificationDirectNeighbors(game.buildings, at(game, 960, 856, 'gate')).map(b => [b.x, b.y]), [[960, 800], [960, 912]])
})

test('structureAxes：L 轉角各段與渲染同一軸向，無幽靈斜向', () => {
  const game = makeGame()
  buildL(game)
  assertAxes(game.structureAxes(at(game, 960, 800)), [0, Math.PI / 2], '轉角段應雙向')
  assertAxes(game.structureAxes(at(game, 914, 800)), [0], '轉角西鄰段應只沿東西向')
  assertAxes(game.structureAxes(at(game, 960, 846)), [Math.PI / 2], '轉角南首段應只沿南北向')
  assertAxes(game.structureAxes(at(game, 960, 892)), [Math.PI / 2], '轉角南次段應只沿南北向')
  assertAxes(game.structureAxes(at(game, 730, 800)), [0], '線中段應只沿東西向')
})

test('structureAxes：T 分叉與十字交會各段與渲染同一軸向', () => {
  const game = makeGame()
  const worker = game.spawnUnit(0, 'worker', 371, 1022)
  runLine(game, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, worker.id)
  runLine(game, 'wall', { x: 730, y: 800 }, { x: 730, y: 800 + 46 * 6 }, worker.id)
  for (const b of game.buildings) b.progress = 1
  assertAxes(game.structureAxes(at(game, 730, 800)), [0, Math.PI / 2], '分叉段應雙向')
  assertAxes(game.structureAxes(at(game, 684, 800)), [0], '分叉西鄰段應只沿東西向')
  assertAxes(game.structureAxes(at(game, 776, 800)), [0], '分叉東鄰段應只沿東西向')
  assertAxes(game.structureAxes(at(game, 730, 846)), [Math.PI / 2], '分叉南首段應只沿南北向')

  const cross = makeGame()
  const w2 = cross.spawnUnit(0, 'worker', 371, 1022)
  runLine(cross, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, w2.id)
  runLine(cross, 'wall', { x: 730, y: 800 - 46 }, { x: 730, y: 800 + 46 * 3 }, w2.id)
  for (const b of cross.buildings) b.progress = 1
  assertAxes(cross.structureAxes(at(cross, 730, 800)), [0, Math.PI / 2], '交會段應雙向')
  assertAxes(cross.structureAxes(at(cross, 730, 754)), [Math.PI / 2], '交會北段應只沿南北向')
  assertAxes(cross.structureAxes(at(cross, 684, 800)), [0], '交會西鄰段應只沿東西向')
})

test('structureAxes：城門主軸不再被對角鄰段拉偏', () => {
  const game = makeGame()
  const worker = game.spawnUnit(0, 'worker', 371, 1022)
  runLine(game, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, worker.id)
  runLine(game, 'gate', { x: 960, y: 800 }, { x: 960, y: 800 + 56 * 4 }, worker.id)
  for (const b of game.buildings) b.progress = 1
  // 修復前門線首段主軸 78°（對角牆 (914,800) 在 90 內拉偏），修復後 90°
  assertAxes(game.structureAxes(at(game, 960, 856, 'gate')), [Math.PI / 2], '門線首段主軸應為南北向 90°')
  assertAxes(game.structureAxes(at(game, 960, 800)), [0, Math.PI / 2], '轉角段應雙向')
})

test('structureAxes：直線與斜線對照組', () => {
  const game = makeGame()
  const worker = game.spawnUnit(0, 'worker', 371, 1022)
  runLine(game, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, worker.id)
  for (const b of game.buildings) b.progress = 1
  assertAxes(game.structureAxes(at(game, 500, 800)), [0], '直線線頭應只沿東西向')
  assertAxes(game.structureAxes(at(game, 730, 800)), [0], '直線線中應只沿東西向')
  assertAxes(game.structureAxes(at(game, 960, 800)), [0], '直線線尾應只沿東西向')
  // 非牆／門建築沿用舊規則 [0]
  const barracks = game.buildings.find(b => b.type === 'barracks')
  assert.deepEqual(game.structureAxes(barracks), [0])

  // 斜線（-30°，浮點進位致步數多一格、接點跳段，實測間距 82）：兩側皆視為
  // 無一步鄰段、軸向一致回落 0°；法向外側點與渲染同為開口
  const diag = makeGame()
  const w2 = diag.spawnUnit(0, 'worker', 371, 1022)
  const ang = -Math.PI / 6
  runLine(diag, 'wall', { x: 500, y: 800 }, { x: 500 + 46 * 8 * Math.cos(ang), y: 800 + 46 * 8 * Math.sin(ang) }, w2.id)
  for (const b of diag.buildings) b.progress = 1
  const segs = walls(diag)
  assert.ok(segs.length >= 3, '斜線應至少建成 3 段')
  const mid = segs[Math.floor(segs.length / 2)]
  assertAxes(diag.structureAxes(mid), [0], '間距 82 的斜線中段應與渲染同為 0°（無一步鄰段）')
  assert.ok(diag.structureDistance(mid, { x: mid.x + 30, y: mid.y - 30 }) >= 24.54, '斜線法向外側點應為開口')
})

test('structureDistance：對角開口點不再被幽靈軸擋住，牆身仍擋住', () => {
  const game = makeGame()
  buildL(game)
  const WALL_CLEAR = 18 * .53 + 15
  // (930,830)：距所有真實牆段膠囊皆 30.0；修復前距 (914,800) 的 45° 幽靈軸僅 9.9
  assert.equal(game.structureDistance(at(game, 914, 800), { x: 930, y: 830 }), 30)
  assert.ok(game.structureDistance(at(game, 914, 800), { x: 930, y: 830 }) >= WALL_CLEAR, '開口點應在步兵淨距外')
  assert.equal(game.structureDistance(at(game, 914, 800), { x: 944, y: 830 }), 30)
  // 牆身上的點仍擋住
  assert.equal(game.structureDistance(at(game, 960, 800), { x: 960, y: 830 }), 0)
  assert.equal(game.structureDistance(at(game, 960, 800), { x: 990, y: 800 }), 0)
  // 城門：南側 30 處仍擋住（門身沿東西向），東側線上 30 處為開口
  const gateGame = makeGame()
  const worker = gateGame.spawnUnit(0, 'worker', 371, 1022)
  runLine(gateGame, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, worker.id)
  runLine(gateGame, 'gate', { x: 960, y: 800 }, { x: 960, y: 800 + 56 * 4 }, worker.id)
  for (const b of gateGame.buildings) b.progress = 1
  const GATE_CLEAR = 23 * .53 + 15
  assert.ok(gateGame.structureDistance(at(gateGame, 960, 856, 'gate'), { x: 960, y: 886 }) < GATE_CLEAR, '門段南側 30 應仍擋住')
  assert.ok(gateGame.structureDistance(at(gateGame, 960, 856, 'gate'), { x: 990, y: 856 }) >= GATE_CLEAR, '門段東側 30 應為開口')
})

test('端到端：步兵可走到渲染開口點，修復前被幽靈軸擋在約 15 外', () => {
  const game = makeGame()
  buildL(game)
  const foot = game.spawnUnit(0, 'infantry', 900, 870)
  game.command(930, 830, 0, [foot.id], 'move')
  let reachedAt = -1
  for (let i = 0; i < 600; i++) {
    game.update(1 / 30)
    if (reachedAt < 0 && Math.hypot(foot.x - 930, foot.y - 830) < 10) reachedAt = i
  }
  assert.ok(reachedAt >= 0, `步兵應在 20 秒內走到開口點 (930,830) 附近，終點=(${foot.x.toFixed(0)},${foot.y.toFixed(0)})`)
})

test('端到端對照：步兵穿直線牆身仍須繞路，不可直穿', () => {
  const game = makeGame()
  const worker = game.spawnUnit(0, 'worker', 371, 1022)
  runLine(game, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, worker.id)
  for (const b of game.buildings) b.progress = 1
  const foot = game.spawnUnit(0, 'infantry', 900, 860)
  game.command(900, 740, 0, [foot.id], 'move')
  let minCross = Infinity, reached = false
  for (let i = 0; i < 900; i++) {
    game.update(1 / 30)
    minCross = Math.min(minCross, Math.hypot(foot.x - 900, foot.y - 800))
    if (Math.hypot(foot.x - 900, foot.y - 740) < 20) reached = true
  }
  assert.ok(minCross >= 20, `步兵不可直穿牆身，距穿越點最近應 ≥20，實際 ${minCross.toFixed(1)}`)
  assert.ok(reached, '步兵應繞過線端抵達牆北側')
})

test('fortificationAxes：主軸與去重連接軸與舊算法一致（除鄰段集合外）', () => {
  // 無鄰段：主軸回落 0°、無連接軸
  assert.deepEqual(fortificationAxes({ x: 0, y: 0, type: 'wall' }, []), { dominant: 0, connections: [] })
  // 東西雙向鄰段：主軸 0°、連接軸 [0°]
  const eastWest = fortificationAxes({ x: 0, y: 0, type: 'wall' }, [{ id: 1, x: 46, y: 0 }, { id: 2, x: -46, y: 0 }])
  assert.ok(Math.abs(norm(eastWest.dominant) - 0) < 1e-9, '東西雙向主軸應為 0°')
  assert.equal(eastWest.connections.length, 1)
  // 垂直雙向鄰段：主軸平均抵消、回落最近鄰（id 最小者，東向）0°，連接軸 [0°, 90°]
  const corner = fortificationAxes({ x: 0, y: 0, type: 'wall' }, [{ id: 1, x: 46, y: 0 }, { id: 2, x: 0, y: 46 }])
  assert.ok(Math.abs(norm(corner.dominant) - 0) < 1e-9, '垂直雙向主軸應回落最近鄰 0°')
  assert.equal(corner.connections.length, 2)
})

test('原始碼鎖定：渲染與模擬共用同一連接軸 helper', () => {
  const simSource = readFileSync(new URL('../src/v2/sim.ts', import.meta.url), 'utf8')
  const structureAxes = simSource.slice(simSource.indexOf('private structureAxes'), simSource.indexOf('private structureDistance'))
  assert.ok(structureAxes.includes('fortificationAxes(building,fortificationDirectNeighbors(this.buildings,building))'), 'structureAxes 應改用共用 helper')
  assert.ok(!structureAxes.includes('D(other,building)<90'), 'structureAxes 不應再取 90 內所有鄰段')
  const helper = simSource.slice(simSource.indexOf('export function fortificationDirectNeighbors'), simSource.indexOf('export function fortificationAxes'))
  assert.ok(helper.includes('Math.max(BUILDING[building.type].radius, BUILDING[other.type].radius) * 2 + 18'), '一步直連門檻應為兩段拼接間距＋8（牆 54、門 64）')
  const renderSource = readFileSync(new URL('../src/v2/render.ts', import.meta.url), 'utf8')
  const buildingWallGate = renderSource.slice(renderSource.indexOf("if(b.type==='wall'||b.type==='gate')"), renderSource.indexOf("if(b.type==='mine'||b.type==='quarry')"))
  assert.ok(buildingWallGate.includes('fortificationDirectNeighbors(game.buildings,b)'), '渲染鄰段應改用共用 helper')
  assert.ok(buildingWallGate.includes('fortificationAxes(b,neighbors)'), '渲染軸向應改用共用 helper')
  assert.ok(!buildingWallGate.includes('Math.hypot(other.x-b.x,other.y-b.y)<90'), '渲染不應再自算 90 內鄰段')
  assert.ok(buildingWallGate.includes("b.type==='wall'&&connectionAngles.length>1?connectionAngles:[angle]"), '多向補畫規則應保留：牆多向、門單一主要方向')
})
