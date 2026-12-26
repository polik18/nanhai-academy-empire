import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame, loadReplay, diffCheckpoint, applyCheckpointDelta, checkpointTransfer } from '../src/v2/sim.ts'

// 空軍攻擊盤旋重播雜湊調查（盤點 A-25，v1.816）：
// 移動路徑表（A* 航線／停滯追蹤／重試視窗／沿岸脫困方向）只存在
// sim.ts 的四張 Map 裡，不在快照內。原局戰艦沿航線走，中途還原的
// 戰艦失去航線、改朝目標直航，還原後第一個 tick 即與原局分歧；追
// 打它的轟炸機因攻擊盤旋中心跟著戰艦走，也同步分歧。修復：四表
// 納入快照（非空才寫入，無航線的局雜湊不變）與還原。
// 海峽斜向航行：戰艦由 (300,1600) 往 (1900,1450)，途中會建 A* 航線。
const setup = () => {
  const game = new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'strait', 'easy', false)
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const ship = game.spawnUnit(1, 'warship', 300, 1600)
  const bomber = game.spawnUnit(0, 'bomber', 400, 1000)
  game.replayStart = game.checkpoint()
  game.command(1900, 1450, 1, [ship.id])
  game.command(ship.x, ship.y, 0, [bomber.id])
  return { game, ship, bomber }
}
test('轟炸機攻擊移動戰艦：完整重播逐 tick 雜湊應與原局一致', () => {
  const { game } = setup()
  const hashes = []
  for (let i = 0; i < 120 * 20; i++) {
    game.update(.05)
    if (i % 20 === 0) game.drainEvents()
    hashes.push(game.stateHash())
  }
  const data = JSON.parse(JSON.stringify(game.replayData()))
  const playback = loadReplay(data)
  assert.ok(playback, '重播應能載入')
  let first = -1
  for (let i = 0; i < 120 * 20; i++) {
    playback.update(.05)
    if (i % 20 === 0) playback.drainEvents()
    if (first < 0 && playback.stateHash() !== hashes[i]) first = i
  }
  playback.drainEvents()
  assert.equal(first, -1, '完整重播 120 秒內不應有任何 tick 分歧')
  assert.equal(playback.replayVerified, true, '重播終局雜湊應驗證通過')
})

test('戰艦航線進行中還原：還原後繼續模擬逐 tick 雜湊應與原局一致', () => {
  const { game, ship } = setup()
  let restoredAt = -1
  for (let i = 0; i < 60 * 20; i++) {
    game.update(.05)
    if (i % 20 === 0) game.drainEvents()
    if (restoredAt < 0 && game.movementRoutes.size > 0) { restoredAt = i; break }
  }
  assert.ok(restoredAt >= 0, '戰艦應在 60 秒內建出 A* 航線')
  assert.ok(game.movementRoutes.has(ship.id), '航線應掛在戰艦身上')
  const checkpoint = JSON.parse(JSON.stringify(game.checkpoint()))
  const restored = new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'strait', 'easy', false)
  assert.equal(restored.restoreCheckpoint(checkpoint), true, '航線進行中的快照應能還原')
  assert.equal(restored.stateHash(), game.stateHash(), '還原當下雜湊應一致')
  assert.ok(restored.movementRoutes.has(ship.id), '還原後戰艦應仍有航線')
  assert.deepEqual(
    restored.movementRoutes.get(ship.id),
    game.movementRoutes.get(ship.id),
    '還原後的航線（目標／路點／進度）應與原局相同',
  )
  let first = -1
  for (let i = 0; i < 60 * 20; i++) {
    game.update(.05); restored.update(.05)
    if (i % 20 === 0) { game.drainEvents(); restored.drainEvents() }
    if (first < 0 && game.stateHash() !== restored.stateHash()) first = i
  }
  // 修復前：還原後第一個 tick 即分歧（戰艦改朝目標直航，航向差約 0.12 弧度）。
  assert.equal(first, -1, `航線進行中還原後 60 秒內不應有任何 tick 分歧，首次分歧在 update#${first}`)
})

test('重試視窗與沿岸脫困方向進行中還原：還原後繼續模擬應一致', () => {
  const { game, ship } = setup()
  // 直接在原局種下兩張表（白箱）：重試視窗在未來 100 tick，脫困方向
  // 為當前航向；兩者皆為 move() 下個 tick 就會讀到的內部狀態。
  game.movementRetryAt.set(ship.id, { goal: { x: 1900, y: 1450 }, tick: game.tick + 100 })
  game.movementCoastEscape.set(ship.id, { heading: ship.heading ?? 0, tick: game.tick })
  const checkpoint = JSON.parse(JSON.stringify(game.checkpoint()))
  assert.ok(checkpoint.state.movementRetryAt?.some(entry => entry.id === ship.id), '快照應含重試視窗')
  assert.ok(checkpoint.state.movementCoastEscape?.some(entry => entry.id === ship.id), '快照應含沿岸脫困方向')
  const restored = new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'strait', 'easy', false)
  assert.equal(restored.restoreCheckpoint(checkpoint), true, '含重試／脫困表的快照應能還原')
  assert.deepEqual(restored.movementRetryAt.get(ship.id), game.movementRetryAt.get(ship.id))
  assert.deepEqual(restored.movementCoastEscape.get(ship.id), game.movementCoastEscape.get(ship.id))
  let first = -1
  for (let i = 0; i < 30 * 20; i++) {
    game.update(.05); restored.update(.05)
    if (i % 20 === 0) { game.drainEvents(); restored.drainEvents() }
    if (first < 0 && game.stateHash() !== restored.stateHash()) first = i
  }
  assert.equal(first, -1, `重試／脫困表還原後 30 秒內不應分歧，首次分歧在 update#${first}`)
})

test('移動表可經差量同步：航線出現前後的差量應還原出同一快照', () => {
  const { game, ship } = setup()
  const before = game.checkpoint()
  let after = null
  for (let i = 0; i < 60 * 20; i++) {
    game.update(.05)
    if (i % 20 === 0) game.drainEvents()
    if (game.movementRoutes.has(ship.id)) { after = game.checkpoint(); break }
  }
  assert.ok(after, '戰艦應在 60 秒內建出航線')
  // 航線出現使快照欄位集合變化，差量把「缺欄位」視為空表，仍應能
  // 直接算出差量（而非退回完整快照）；checkpointTransfer 亦同。
  const direct = diffCheckpoint(before, after)
  assert.ok(direct, '航線出現前後應能算出差量')
  assert.deepEqual(applyCheckpointDelta(before, direct), after, '差量應還原出航線出現後的快照')
  const transfer = checkpointTransfer(before, after)
  assert.ok(transfer, '航線出現前後應能傳送（差量或完整快照）')
  const applied = transfer.kind === 'full' ? transfer.state : applyCheckpointDelta(before, transfer.delta)
  assert.ok(applied, '傳送內容應能套用／還原')
  assert.deepEqual(applied, after, '傳送後應等於航線出現後的快照')
  const restored = new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'strait', 'easy', false)
  assert.equal(restored.restoreCheckpoint(JSON.parse(JSON.stringify(applied))), true)
  assert.equal(restored.stateHash(), after.hash)
  // 航線消失（新命令清表）亦應能以差量傳送：差量以空陣列刪欄位。
  game.command(300, 1600, 1, [ship.id])
  const cleared = game.checkpoint()
  assert.equal(cleared.state.movementRoutes, undefined, '新命令應清除戰艦航線')
  const clearDelta = diffCheckpoint(after, cleared)
  assert.ok(clearDelta, '航線消失前後應能算出差量')
  assert.deepEqual(applyCheckpointDelta(after, clearDelta), cleared, '差量套用後航線欄位應消失')
})

test('分席快照只留己方航線：敵艦航線不應外洩，己方航線應保留', () => {
  const { game, ship, bomber } = setup()
  for (let i = 0; i < 60 * 20; i++) {
    game.update(.05)
    if (i % 20 === 0) game.drainEvents()
    if (game.movementRoutes.has(ship.id)) break
  }
  assert.ok(game.movementRoutes.has(ship.id), '戰艦應有航線')
  const enemyView = game.checkpointFor(0)
  assert.ok(!enemyView.state.movementRoutes?.some(entry => entry.id === ship.id), '分席快照不應含敵艦航線')
  const ownShip = game.spawnUnit(0, 'warship', 300, 1600)
  game.command(1900, 1450, 0, [ownShip.id])
  for (let i = 0; i < 60 * 20; i++) {
    game.update(.05)
    if (i % 20 === 0) game.drainEvents()
    if (game.movementRoutes.has(ownShip.id)) break
  }
  assert.ok(game.movementRoutes.has(ownShip.id), '己方戰艦應建出航線')
  const ownView = game.checkpointFor(0)
  assert.equal(ownView.state.movementRoutes?.some(entry => entry.id === ownShip.id), true, '分席快照應保留己方航線')
  assert.ok(bomber, '轟炸機仍在局內')
})

test('舊版無移動表快照仍可還原，移動表為空', () => {
  // 未動過航線的對局取出的快照即為舊格式（無移動表欄位）。
  const plain = new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'strait', 'easy', false)
  const plainCheckpoint = plain.checkpoint()
  assert.equal(plainCheckpoint.state.movementRoutes, undefined, '無航線的快照不應寫入移動表')
  assert.equal(plainCheckpoint.state.movementProgress, undefined)
  assert.equal(plainCheckpoint.state.movementRetryAt, undefined)
  assert.equal(plainCheckpoint.state.movementCoastEscape, undefined)
  const restored = new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'strait', 'easy', false)
  assert.equal(restored.restoreCheckpoint(JSON.parse(JSON.stringify(plainCheckpoint))), true, '舊版無移動表快照應能還原')
  assert.equal(restored.movementRoutes.size, 0)
  assert.equal(restored.movementProgress.size, 0)
  assert.equal(restored.movementRetryAt.size, 0)
  assert.equal(restored.movementCoastEscape.size, 0)
})

test('移動表遭竄改應拒絕還原', () => {
  const { game, ship } = setup()
  for (let i = 0; i < 60 * 20; i++) {
    game.update(.05)
    if (i % 20 === 0) game.drainEvents()
    if (game.movementRoutes.has(ship.id)) break
  }
  assert.ok(game.movementRoutes.has(ship.id), '戰艦應有航線')
  const base = JSON.parse(JSON.stringify(game.checkpoint()))
  const tamperedGoal = JSON.parse(JSON.stringify(base))
  tamperedGoal.state.movementRoutes[0].goal.x = 99999
  const restoredGoal = new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'strait', 'easy', false)
  assert.equal(restoredGoal.restoreCheckpoint(tamperedGoal), false, '目標出界的竄改快照應被拒絕')
  const tamperedDup = JSON.parse(JSON.stringify(base))
  tamperedDup.state.movementRoutes.push({ ...tamperedDup.state.movementRoutes[0] })
  const restoredDup = new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'strait', 'easy', false)
  assert.equal(restoredDup.restoreCheckpoint(tamperedDup), false, '重複單位 id 的移動表應被拒絕')
})
