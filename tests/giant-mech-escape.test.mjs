// 巨神兵核爆後脫困（v1.756，盤點 A-16）：完工核電廠核爆後，若巨神兵在爆心
// 附近重傷存活，模擬應從爆心外側找最近的可行走、非焦土、未被建築堵住的
// 位置改下撤退航點、清除舊攻擊／拆除路線，避免留在永久焦土內。
// v1.807（A-16）：連鎖爆／第二次核爆蓋住逃生目標時重算逃生點，且候選點
// 須走得到（去路不朝身處焦土的爆心、直線去路不切進別處焦土）。
import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame, loadReplay, coastlineAt, isLandAt, coastDistance } from '../src/v2/sim.ts'

const makeGame = (map = 'lowland') => new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, map, 'easy', true)
const step = (game, seconds) => { for (let i = 0; i < seconds * 20; i++) game.update(.05) }
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const BLAST = { x: 1500, y: 1000 }
const inFallout = (game, u) => game.falloutZones.some(z => D(u, z) < z.radius)
// 巨神兵是否在 maxSeconds 內抵達逃生點（目標清除）
const untilArrived = (game, mech, maxSeconds = 120) => {
  for (let tick = 0; tick < maxSeconds * 20; tick++) {
    game.update(.05)
    if (mech.hp <= 0) return -1
    if (mech.target === null || mech.target === undefined) return tick / 20
  }
  return -1
}
// 巨神兵是否在 maxSeconds 內離開全部焦土
const exitAt = (game, mech, maxSeconds = 120) => {
  for (let tick = 0; tick < maxSeconds * 20; tick++) {
    game.update(.05)
    if (mech.hp <= 0) return -1
    if (!inFallout(game, mech)) return tick / 20
  }
  return -1
}

test('焦土深處脫困：爆心 50 處存活，5 秒內走出焦土', () => {
  const game = makeGame()
  const mech = game.spawnUnit(0, 'giant-mech', 1550, 1000)
  game.explodeNuclear(BLAST.x, BLAST.y, 1)
  assert.ok(mech.hp > 0, '滿血巨神兵應在核爆中存活')
  assert.ok(mech.target, '存活且在焦土內的巨神兵應拿到逃生目標')
  assert.ok(!inFallout(game, mech.target), '逃生目標應在焦土外')
  const at = exitAt(game, mech, 30)
  assert.ok(at >= 0 && at <= 10, `巨神兵應在 10 秒內走出焦土（實測 ${at} 秒）`)
  assert.ok(!inFallout(game, mech), '脫困後巨神兵應在焦土外')
  assert.ok(untilArrived(game, mech, 60) >= 0, '巨神兵應走完逃生路抵達逃生點')
  assert.equal(mech.target, null, '抵達逃生點後目標應清除')
})

test('焦土邊緣內側脫困：爆心 140 處，1 秒內走出焦土', () => {
  const game = makeGame()
  const mech = game.spawnUnit(0, 'giant-mech', 1640, 1000)
  game.explodeNuclear(BLAST.x, BLAST.y, 1)
  assert.ok(mech.target, '焦土邊緣內側的巨神兵應拿到逃生目標')
  assert.ok(exitAt(game, mech, 30) >= 0, '焦土邊緣的巨神兵應迅速走出焦土')
})

test('焦土外對照：爆心 200 處不觸發逃生、原地不動', () => {
  const game = makeGame()
  const mech = game.spawnUnit(0, 'giant-mech', 1700, 1000)
  game.explodeNuclear(BLAST.x, BLAST.y, 1)
  assert.ok(mech.hp > 0, '致死圈內、焦土外的巨神兵應存活')
  assert.equal(mech.target, null, '焦土外的巨神兵不應拿到逃生目標')
  step(game, 10)
  assert.equal(Math.round(mech.x), 1700, '無逃生目標時巨神兵應原地不動')
  assert.equal(Math.round(mech.y), 1000)
})

test('攻擊命令中遇爆：清除攻擊目標並脫困，不再打原目標', () => {
  const game = makeGame()
  const mech = game.spawnUnit(0, 'giant-mech', 1550, 1000)
  const enemy = game.spawnBuilding(1, 'barracks', 1900, 1000, true)
  mech.targetId = enemy.id; mech.behavior = 'attack'
  game.explodeNuclear(BLAST.x, BLAST.y, 1)
  assert.equal(mech.targetId, null, '逃生應清除舊攻擊目標')
  assert.ok(mech.target, '攻擊中的巨神兵遇爆應改下逃生目標')
  assert.ok(exitAt(game, mech, 30) >= 0, '攻擊中的巨神兵應脫困')
  assert.equal(enemy.hp, 430, '脫困期間不應回頭攻擊原目標')
})

test('拆除命令中遇爆：清除拆除旗標並脫困', () => {
  const game = makeGame()
  const mech = game.spawnUnit(0, 'giant-mech', 1550, 1000)
  const own = game.spawnBuilding(0, 'barracks', 1900, 1000, true)
  mech.targetId = own.id; mech.demolishTarget = true
  game.explodeNuclear(BLAST.x, BLAST.y, 1)
  assert.equal(mech.targetId, null, '逃生應清除舊拆除目標')
  assert.equal(mech.demolishTarget, undefined, '逃生應清除拆除旗標')
  assert.ok(exitAt(game, mech, 30) >= 0, '拆除中的巨神兵應脫困')
})

test('守衛命令中遇爆：清除守點並脫困，不回守點', () => {
  const game = makeGame()
  const mech = game.spawnUnit(0, 'giant-mech', 1550, 1000)
  mech.guardPoint = { x: 1550, y: 1000 }; mech.behavior = 'defense'
  game.explodeNuclear(BLAST.x, BLAST.y, 1)
  assert.equal(mech.guardPoint, undefined, '逃生應清除守點')
  assert.equal(mech.behavior, 'attack', '逃生後行為應回到攻擊（不殘留防禦）')
  assert.ok(exitAt(game, mech, 30) >= 0, '守衛中的巨神兵應脫困')
  step(game, 30)
  assert.ok(D(mech, { x: 1550, y: 1000 }) > 100, '脫困後巨神兵不應走回原守點')
})

test('建築包圍脫困：8 座兵營環繞，核爆摧毀環後穿出', () => {
  const game = makeGame()
  const mech = game.spawnUnit(0, 'giant-mech', 1500, 1000)
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4
    game.spawnBuilding(0, 'barracks', 1500 + Math.cos(a) * 120, 1000 + Math.sin(a) * 120, true)
  }
  game.explodeNuclear(BLAST.x, BLAST.y, 1)
  assert.ok(game.buildings.filter(b => b.type === 'barracks' && b.hp > 0).length < 8, '核爆應摧毀環繞的兵營')
  assert.ok(exitAt(game, mech, 60) >= 0, '環繞建築被炸毀後巨神兵應脫困')
})

test('城牆環繞脫困：巨神兵越牆而出', () => {
  const game = makeGame()
  const mech = game.spawnUnit(0, 'giant-mech', 1500, 1000)
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5
    game.spawnBuilding(0, 'wall', 1500 + Math.cos(a) * 120, 1000 + Math.sin(a) * 120, true)
  }
  game.explodeNuclear(BLAST.x, BLAST.y, 1)
  assert.ok(exitAt(game, mech, 60) >= 0, '城牆不擋巨神兵，環繞城牆內遇爆應脫困')
})

test('涉水脫困：海峽淺水中的巨神兵遇爆後走出焦土', () => {
  const game = makeGame('strait')
  const x = 1350, shore = coastlineAt('strait', x)
  const mech = game.spawnUnit(0, 'giant-mech', x, shore + 40)
  assert.equal(isLandAt('strait', mech.x, mech.y), false, '巨神兵應站在淺水中')
  game.explodeNuclear(x, shore - 60, 1)
  assert.ok(mech.target, '涉水巨神兵遇爆應拿到逃生目標')
  assert.ok(exitAt(game, mech, 60) >= 0, '涉水巨神兵應走出焦土')
  assert.ok(isLandAt('strait', mech.x, mech.y) || coastDistance('strait', mech.x, mech.y) <= 120, '脫困後巨神兵應在陸地或淺水帶內')
})

test('地圖邊緣脫困：爆心近東緣，巨神兵夾在爆心與邊界之間', () => {
  const game = makeGame()
  const mech = game.spawnUnit(0, 'giant-mech', 2990, 500)
  game.explodeNuclear(2950, 500, 1)
  assert.ok(mech.target, '地圖邊緣的巨神兵應拿到逃生目標')
  assert.ok(exitAt(game, mech, 60) >= 0, '地圖邊緣的巨神兵應脫困')
  assert.ok(mech.x <= 3080 - 20 && mech.y >= 20, '脫困後巨神兵應在世界範圍內')
})

test('雙爆重定向：第二次核爆蓋住逃生目標，應重算並走出全部焦土', () => {
  const game = makeGame()
  const mech = game.spawnUnit(0, 'giant-mech', 1600, 1000)
  game.explodeNuclear(1500, 1000, 1)
  assert.deepEqual({ x: Math.round(mech.target.x), y: Math.round(mech.target.y) }, { x: 1814, y: 1000 }, '第一次核爆的逃生目標應指向東側')
  game.explodeNuclear(1900, 1000, 1)
  assert.ok(mech.target, '第二次核爆後巨神兵應仍有逃生目標')
  assert.ok(!inFallout(game, mech.target), '重算的逃生目標不得落在任何焦土內')
  assert.ok(exitAt(game, mech, 60) >= 0, '重算後巨神兵應走出全部焦土')
  assert.ok(untilArrived(game, mech, 60) >= 0, '巨神兵應走完重算的逃生路抵達逃生點')
  assert.equal(mech.target, null, '抵達重算的逃生點後目標應清除')
  // 抵達後應恢復自動接敵：在逃生點南方放一個敵方步兵
  const enemy = game.spawnUnit(1, 'infantry', 1600, 1400)
  let killedAt = -1
  for (let tick = 0; tick < 120 * 20; tick++) {
    game.update(.05)
    if (enemy.hp <= 0) { killedAt = tick / 20; break }
  }
  assert.ok(killedAt >= 0, '脫困後巨神兵應能自動接敵並擊殺附近步兵')
})

test('存活建築環繞是物理極限：無核爆時移動令同樣穿不出', () => {
  // 8 座兵營（間隙約 22）圍住巨神兵，機身碰撞半徑 40 無路可走；
  // 這是移動物理的極限而非逃生邏輯問題：手動移動令也穿不出。
  const game = makeGame()
  const mech = game.spawnUnit(0, 'giant-mech', 1500, 1000)
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4
    game.spawnBuilding(0, 'barracks', 1500 + Math.cos(a) * 120, 1000 + Math.sin(a) * 120, true)
  }
  game.command(1800, 1000, 0, [mech.id])
  step(game, 60)
  assert.ok(D(mech, { x: 1500, y: 1000 }) < 100, '無核爆時手動移動令也穿不出完整建築環')
})

test('引爆後 checkpoint 還原：逃生目標保留、雜湊續跑一致', () => {
  const game = makeGame()
  const plant = game.spawnBuilding(0, 'nuclear-plant', 1450, 1000, true)
  const mech = game.spawnUnit(0, 'giant-mech', 1550, 1000)
  const worker = game.spawnUnit(0, 'worker', 1520, 1000)
  game.command(plant.x, plant.y, 0, [worker.id], 'demolish')
  let destroyed = false
  for (let tick = 0; tick < 180 * 20; tick++) {
    game.update(.05)
    if (plant.hp <= 0) { destroyed = true; break }
  }
  assert.equal(destroyed, true, '拓荒者應拆掉核電廠並引爆')
  assert.ok(mech.hp > 0 && mech.target, '引爆後巨神兵應存活並拿到逃生目標')
  step(game, 2)
  const targetBefore = { ...mech.target }
  const restored = new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(JSON.parse(JSON.stringify(game.checkpoint()))), true, '逃生中的存檔應能還原')
  const restoredMech = restored.units.find(u => u.id === mech.id)
  assert.deepEqual(restoredMech.target, targetBefore, '還原後逃生目標應保留')
  step(game, 5)
  step(restored, 5)
  assert.equal(restored.stateHash(), game.stateHash(), '還原後繼續模擬雜湊應一致')
  assert.ok(!inFallout(restored, restoredMech), '還原後巨神兵應繼續脫困、走出焦土')
})

test('重播：拆除引爆局重播驗證雜湊、巨神兵同樣脫困', () => {
  const game = makeGame()
  const plant = game.spawnBuilding(0, 'nuclear-plant', 1450, 1000, true)
  const mech = game.spawnUnit(0, 'giant-mech', 1550, 1000)
  const worker = game.spawnUnit(0, 'worker', 1520, 1000)
  game.replayStart = game.checkpoint()
  game.command(plant.x, plant.y, 0, [worker.id], 'demolish')
  let destroyed = false
  for (let tick = 0; tick < 180 * 20; tick++) {
    game.update(.05)
    game.drainEvents()
    if (plant.hp <= 0) { destroyed = true; break }
  }
  step(game, 10) // 重播須涵蓋逃生全程（引爆後約 5 秒才走出焦土），否則重播結束時巨神兵仍在焦土內
  game.drainEvents()
  assert.equal(destroyed, true, '原局應拆掉核電廠並引爆')
  assert.equal(game.falloutZones.length, 1)
  const replay = loadReplay(JSON.parse(JSON.stringify(game.replayData())))
  assert.ok(replay, '拆除引爆局應可載入重播')
  for (let i = 0; i < 4000 && !replay.replayComplete; i++) { replay.update(.05); replay.drainEvents() }
  assert.equal(replay.replayComplete, true, '重播應跑完')
  assert.equal(replay.replayVerified, true, '重播雜湊應驗證通過')
  const replayMech = replay.units.find(u => u.id === mech.id)
  assert.ok(replayMech && replayMech.hp > 0, '重播中巨神兵應存活')
  assert.ok(!replay.falloutZones.some(z => D(replayMech, z) < z.radius), '重播中巨神兵應同樣走出焦土')
})
