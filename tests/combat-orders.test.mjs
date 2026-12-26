import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame } from '../src/v2/sim.ts'

// 攻／防／巡邏命令狀態收斂（盤點 A-2，v1.793）：攻擊持續追擊、防禦只在守備
// 範圍內交戰、巡邏只在路線附近接戰且戰後返線；命令狀態轉移要一致，不讓
// 防禦／巡邏在守點／路線消失後變成無限追擊。v1.780 只做了源碼覆核，未改
// 規則；本檔案驗的是下列仍未收斂的案例。
const makeGame = () => new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'lowland', 'easy', true)
const step = (game, seconds) => { for (let i = 0; i < seconds * 20; i++) game.update(.05) }
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

test('防禦守軍被射程外目標吸住時，應轉打射程內的敵人', () => {
  const game = makeGame()
  // 前哨提供視野，讓 240 外的野戰炮可見，排除戰爭迷霧干擾。
  game.spawnBuilding(0, 'outpost', 620, 850, true)
  const defender = game.spawnUnit(0, 'aa-vehicle', 500, 700)
  const cannon = game.spawnUnit(1, 'cannon', 740, 700)
  game.units = [defender, cannon] // 隔離起始部隊，避免路過單位干擾
  game.command(500, 700, 0, [defender.id], 'guard')
  game.update(.05)
  assert.equal(defender.targetId, cannon.id, '守軍應先取得守區內的野戰炮')
  const worker = game.spawnUnit(1, 'worker', 560, 700)
  step(game, 2.8)
  assert.ok(worker.hp < worker.maxHp, '守軍應轉打射程內的拓荒者，而非盯著打不到的野戰炮')
  assert.ok(defender.hp > 0, '2.8 秒內守軍應仍存活')
})

test('防禦守軍只有射程外目標時，應繼續等它走近，不清空目標', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'outpost', 620, 850, true)
  const defender = game.spawnUnit(0, 'aa-vehicle', 500, 700)
  const cannon = game.spawnUnit(1, 'cannon', 740, 700)
  game.units = [defender, cannon]
  game.command(500, 700, 0, [defender.id], 'guard')
  step(game, 1)
  assert.equal(defender.targetId, cannon.id, '沒有包絡內目標時，守軍應繼續等射程外目標走近')
})

test('無目標的防禦單位應走回守點', () => {
  const game = makeGame()
  const unit = game.spawnUnit(0, 'infantry', 700, 700)
  unit.behavior = 'defense'
  unit.guardPoint = { x: 500, y: 700 }
  unit.target = null
  unit.targetId = null
  step(game, 10)
  assert.ok(D(unit, { x: 500, y: 700 }) < 20, `防禦單位應走回守點，實際在 (${unit.x.toFixed(0)},${unit.y.toFixed(0)})`)
})

test('巨神兵核爆逃生後不應再掛防禦行為', () => {
  const game = makeGame()
  const mech = game.spawnUnit(0, 'giant-mech', 1500, 1500)
  game.command(1500, 1500, 0, [mech.id], 'behavior-defense')
  assert.equal(mech.behavior, 'defense')
  assert.ok(mech.guardPoint)
  const b2 = game.spawnUnit(1, 'b2', 400, 400)
  b2.nuclearBombLoaded = true
  b2.nuclearCountdown = 0.05
  b2.nuclearAim = { x: mech.x, y: mech.y }
  game.update(.05)
  game.update(.05)
  assert.ok(mech.hp > 0 && mech.hp < mech.maxHp, '巨神兵應重傷存活並逃生')
  assert.equal(mech.guardPoint, undefined, '逃生已清除守點')
  assert.equal(mech.behavior, 'attack', '守點消失後行為應同步回到攻擊，不可頂著防禦去無限追擊')
})

test('防禦單位接拆除命令後，行為應改回攻擊', () => {
  const game = makeGame()
  const farm = game.spawnBuilding(0, 'farm', 1450, 1000, true)
  const unit = game.spawnUnit(0, 'infantry', 500, 700)
  game.command(500, 700, 0, [unit.id], 'behavior-defense')
  assert.equal(unit.behavior, 'defense')
  game.command(farm.x, farm.y, 0, [unit.id], 'demolish')
  assert.equal(unit.guardPoint, undefined, '拆除命令應清除守點')
  assert.equal(unit.behavior, 'attack', '守點消失後行為應同步回到攻擊')
})

test('防禦巨神兵進廠維修後，行為應改回攻擊', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'mech-yard', 900, 700, true)
  const mech = game.spawnUnit(0, 'giant-mech', 500, 700)
  mech.hp = mech.maxHp * 0.5
  game.command(500, 700, 0, [mech.id], 'behavior-defense')
  game.command(900, 700, 0, [mech.id], 'move')
  assert.ok(mech.repairBuildingId !== undefined, '巨神兵應開始進廠維修')
  assert.equal(mech.guardPoint, undefined, '維修應清除守點')
  assert.equal(mech.behavior, 'attack', '守點消失後行為應同步回到攻擊')
})

test('巡邏不應被線外目標拖延，應立即接戰路線上的敵人', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'outpost', 700, 900, true)
  const cannon = game.spawnUnit(0, 'cannon', 500, 1000)
  const offLine = game.spawnUnit(1, 'infantry', 500, 815)
  const onLine = game.spawnUnit(1, 'archer', 760, 1000)
  game.command(500, 815, 1, [offLine.id], 'guard')
  game.command(760, 1000, 1, [onLine.id], 'guard')
  game.units = [cannon, offLine, onLine]
  game.command(1500, 1000, 0, [cannon.id], 'patrol')
  step(game, 1)
  assert.ok(onLine.hp < onLine.maxHp || !game.units.includes(onLine), '巡邏應立即接戰路線上的弓箭兵，不被距線 185 的步兵拖延')
})

test('巡邏命令點敵方建築，走近射程後應開火', () => {
  const game = makeGame()
  game.spawnBuilding(0, 'outpost', 700, 850, true)
  const cannon = game.spawnUnit(0, 'cannon', 500, 700)
  const barracks = game.spawnBuilding(1, 'barracks', 785, 710, true)
  game.units = [cannon]
  game.command(785, 710, 0, [cannon.id], 'patrol')
  step(game, 8)
  assert.ok(barracks.hp < barracks.maxHp, '巡邏點建築走近射程後應開火，不可永遠不打')
})

test('攻擊移動單位擊殺途中目標後，應繼續前往目的地', () => {
  const game = makeGame()
  const unit = game.spawnUnit(0, 'infantry', 500, 700)
  const enemy = game.spawnUnit(1, 'worker', 700, 700)
  enemy.hp = 1
  game.command(900, 700, 0, [unit.id], 'attack-move')
  step(game, 30)
  assert.equal(game.units.includes(enemy), false, '攻擊移動應擊殺途中敵人')
  assert.ok(Math.abs(unit.x - 900) < 60, `擊殺後應繼續前往目的地，實際在 (${unit.x.toFixed(0)},${unit.y.toFixed(0)})`)
})
