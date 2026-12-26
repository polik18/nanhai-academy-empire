import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { RTSGame, wallLineSegments } from '../src/v2/sim.ts'

// 牆線轉角／分叉跟連接方向（計畫 v1.765，盤點 A-13）：
// (1) 落點：從既有牆段起筆拉新線時，首段被重疊規則擋下，舊 runBuildAt
//     直接 break，L 轉角／T 分叉／銳角／轉角城門／十字穿過整條 0 段；
//     修法：段位落在既有己方牆／門上視為已銜接（fortificationJoined，
//     門檻與 buildFailureReason 的重疊判定一致），跳過不扣費、整條線續建。
// (2) 渲染：落成渲染按 90 內所有鄰段取連接方向，轉角相鄰段會把對角約
//     65 處的二階鄰段也當成一向，多畫 44 度幽靈斜向、T 分叉首段畫三向；
//     修法：連接方向只取一步直連的鄰段（兩段拼接間距＋8：牆 54、門 64）。
// main.ts 無法在 node --test 下 import（DOM），故落點迴圈如 A-11 測試以
// 生產 helper（game.fortificationJoined）複寫，並以原始碼斷言鎖住
// main.ts 的接線；渲染行為以探測腳本 ~/workspace/probes-a13/probe-render.mjs
//（錄製式假 canvas 直接呼叫 building()）實測驗證，原始碼斷言鎖住門檻。
const makeGame = () => {
  const game = new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'lowland', 'easy', true)
  game.wallets[0] = { food: 2000, wood: 100000, stone: 100000, metal: 20000, fuel: 0 }
  return game
}
// 與修復後 main.ts runBuildAt 相同的落點迴圈（本地分支）
const runLine = (game, type, start, end, workerId) => {
  const length = Math.hypot(end.x - start.x, end.y - start.y)
  const { steps, segments } = wallLineSegments(type, length)
  let placed = 0, joined = 0, failedReason = ''
  for (let index = 0; index < segments; index++) {
    const ratio = steps === 0 ? 0 : index / steps
    const sx = start.x + (end.x - start.x) * ratio
    const sy = start.y + (end.y - start.y) * ratio
    if (game.fortificationJoined(type, sx, sy, 0)) { joined++; continue }
    const reason = game.buildFailureReason(type, sx, sy, 0, [workerId])
    if (reason || !game.build(type, sx, sy, 0, [workerId])) { failedReason = reason || '資源或工地狀態已改變'; break }
    placed++
  }
  return { placed, joined, segments, failedReason }
}
const walls = game => game.buildings.filter(b => b.type === 'wall' || b.type === 'gate')

test('fortificationJoined：門檻與 buildFailureReason 的重疊判定一致', () => {
  const game = makeGame()
  const worker = game.spawnUnit(0, 'worker', 371, 1022)
  runLine(game, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, worker.id)
  // 牆－牆重疊門檻 18+18+8=44：43 內算已銜接，44 外不算（嚴格小於）
  assert.equal(game.fortificationJoined('wall', 960, 843, 0), true)
  assert.equal(game.fortificationJoined('wall', 960, 844, 0), false)
  assert.equal(game.fortificationJoined('wall', 960, 845, 0), false)
  // 門－牆重疊門檻 23+18+8=49：48 內算已銜接，49 外不算
  assert.equal(game.fortificationJoined('gate', 960, 848, 0), true)
  assert.equal(game.fortificationJoined('gate', 960, 849, 0), false)
  // 與 buildFailureReason 一致：44 外不擋、43 內擋
  assert.equal(game.buildFailureReason('wall', 960, 844, 0, [worker.id]), '')
  assert.match(game.buildFailureReason('wall', 960, 843, 0, [worker.id]), /被其他建築擋住/)
})

test('fortificationJoined：敵方牆段與非牆建築不算已銜接', () => {
  const game = makeGame()
  const worker = game.spawnUnit(0, 'worker', 371, 1022)
  runLine(game, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, worker.id)
  game.buildings.push({ id: 9999, type: 'wall', team: 1, x: 1200, y: 800, hp: 560, maxHp: 560, progress: 1 })
  assert.equal(game.fortificationJoined('wall', 1200, 800, 0), false, '敵方牆段不應視為已銜接')
  const barracks = game.buildings.find(b => b.type === 'barracks')
  assert.ok(barracks, '應有兵營可供對照')
  assert.equal(game.fortificationJoined('wall', barracks.x, barracks.y, 0), false, '非牆建築不應視為已銜接')
})

test('端到端：從既有牆段起筆拉 L 轉角', () => {
  const game = makeGame()
  const worker = game.spawnUnit(0, 'worker', 371, 1022)
  assert.deepEqual(runLine(game, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, worker.id), { placed: 11, joined: 0, segments: 11, failedReason: '' })
  // 舊行為：首段被擋、整條 0 段；修復後接點跳過、其餘 6 段續建
  assert.deepEqual(runLine(game, 'wall', { x: 960, y: 800 }, { x: 960, y: 800 + 46 * 6 }, worker.id), { placed: 6, joined: 1, segments: 7, failedReason: '' })
  assert.equal(walls(game).length, 17)
  const corner = walls(game).find(b => b.x === 960 && b.y === 800)
  assert.ok(corner, '轉角接點應仍是原線段')
  assert.ok(walls(game).some(b => b.x === 960 && b.y === 800 + 46 * 6), '線尾應落在終點')
})

test('端到端：T 分叉', () => {
  const game = makeGame()
  const worker = game.spawnUnit(0, 'worker', 371, 1022)
  runLine(game, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, worker.id)
  assert.deepEqual(runLine(game, 'wall', { x: 730, y: 800 }, { x: 730, y: 800 + 46 * 6 }, worker.id), { placed: 6, joined: 1, segments: 7, failedReason: '' })
  assert.equal(walls(game).length, 17)
})

test('端到端：30 度銳角轉角', () => {
  const game = makeGame()
  const worker = game.spawnUnit(0, 'worker', 371, 1022)
  runLine(game, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, worker.id)
  const ang = Math.PI / 6
  const end = { x: 960 + 46 * 6 * Math.cos(ang), y: 800 + 46 * 6 * Math.sin(ang) }
  assert.deepEqual(runLine(game, 'wall', { x: 960, y: 800 }, end, worker.id), { placed: 6, joined: 1, segments: 7, failedReason: '' })
  assert.equal(walls(game).length, 17)
})

test('端到端：轉角處城門線', () => {
  const game = makeGame()
  const worker = game.spawnUnit(0, 'worker', 371, 1022)
  runLine(game, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, worker.id)
  assert.deepEqual(runLine(game, 'gate', { x: 960, y: 800 }, { x: 960, y: 800 + 56 * 4 }, worker.id), { placed: 4, joined: 1, segments: 5, failedReason: '' })
  assert.equal(walls(game).filter(b => b.type === 'gate').length, 4)
  assert.ok(walls(game).some(b => b.type === 'gate' && b.x === 960 && b.y === 800 + 56 * 4), '門線尾段應落在終點')
})

test('端到端：十字穿過既有牆線中段', () => {
  const game = makeGame()
  const worker = game.spawnUnit(0, 'worker', 371, 1022)
  runLine(game, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, worker.id)
  assert.deepEqual(runLine(game, 'wall', { x: 730, y: 800 - 46 }, { x: 730, y: 800 + 46 * 3 }, worker.id), { placed: 4, joined: 1, segments: 5, failedReason: '' })
  assert.deepEqual(walls(game).filter(b => b.x === 730).map(b => b.y).sort((a, b) => a - b), [754, 800, 846, 892, 938])
})

test('端到端：線終點落在既有牆上', () => {
  const game = makeGame()
  const worker = game.spawnUnit(0, 'worker', 371, 1022)
  runLine(game, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, worker.id)
  assert.deepEqual(runLine(game, 'wall', { x: 960, y: 754 }, { x: 960, y: 800 }, worker.id), { placed: 1, joined: 1, segments: 2, failedReason: '' })
  assert.deepEqual(walls(game).filter(b => b.x === 960).map(b => b.y).sort((a, b) => a - b), [754, 800])
})

test('端到端：整條線壓在既有牆上不扣費、不重建', () => {
  const game = makeGame()
  const worker = game.spawnUnit(0, 'worker', 371, 1022)
  runLine(game, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, worker.id)
  const before = { ...game.wallets[0] }
  assert.deepEqual(runLine(game, 'wall', { x: 500, y: 800 }, { x: 960, y: 800 }, worker.id), { placed: 0, joined: 11, segments: 11, failedReason: '' })
  assert.equal(walls(game).length, 11)
  assert.deepEqual(game.wallets[0], before, '全部接點跳過，不應扣任何資源')
})

test('一步直連門檻：對角二階鄰段必被排除', () => {
  // 牆一步 46、對角二階鄰段 46√2≈65.1，門檻 54 介於其間；門一步 56、對角 79.2，門檻 64 介於其間
  assert.ok(46 * Math.SQRT2 > 54, '牆對角鄰段 65.1 應大於門檻 54')
  assert.ok(56 * Math.SQRT2 > 64, '門對角鄰段 79.2 應大於門檻 64')
  assert.ok(56 <= 64 && 46 <= 54, '一步直連鄰段應在門檻內')
})

test('原始碼鎖定：runBuildAt 接點跳過、渲染只取一步直連', () => {
  const mainSource = readFileSync(new URL('../src/v2/main.ts', import.meta.url), 'utf8')
  const runBuildAt = mainSource.slice(mainSource.indexOf('function runBuildAt'), mainSource.indexOf('function issueNuclearGroundStrike'))
  assert.ok(runBuildAt.includes('game.fortificationJoined(type,sx,sy,playerTeam)'), 'runBuildAt 應以 fortificationJoined 判定接點')
  assert.ok(runBuildAt.includes('joined++'), '接點段應計入 joined 並跳過')
  assert.ok(runBuildAt.includes('沿線已有'), '全線皆接點時應提示無需新增牆段')
  const renderSource = readFileSync(new URL('../src/v2/render.ts', import.meta.url), 'utf8')
  const buildingWallGate = renderSource.slice(renderSource.indexOf("if(b.type==='wall'||b.type==='gate')"), renderSource.indexOf("if(b.type==='mine'||b.type==='quarry')"))
  assert.ok(buildingWallGate.includes('fortificationDirectNeighbors(game.buildings,b)'), '渲染鄰段應改用共用 helper（v1.766，A-14；一步直連門檻見 sim.ts helper）')
  assert.ok(buildingWallGate.includes("b.type==='wall'&&connectionAngles.length>1?connectionAngles:[angle]"), '多向補畫規則應保留：牆多向、門單一主要方向')
  const simSource = readFileSync(new URL('../src/v2/sim.ts', import.meta.url), 'utf8')
  assert.ok(simSource.includes('Math.max(BUILDING[building.type].radius, BUILDING[other.type].radius) * 2 + 18'), '一步直連門檻（兩段拼接間距＋8）應在 sim.ts 共用 helper 內')
})
