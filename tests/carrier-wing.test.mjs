import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame, UNIT, CARRIER_WING_SIZE, CARRIER_WING_SERVICE_SECONDS, CARRIER_WING_REBUILD_SECONDS, AIR_SORTIE_SECONDS, diffCheckpoint, applyCheckpointDelta, loadReplay } from '../src/v2/sim.ts'

// v1.788（20 項）：航母七機編隊。海峽地圖的海在 y 約 1414 以下
// （WORLD 高 1960），所以航母與敵艦都放在 y 1600–1850 的海域。
const makeGame = () => new RTSGame('jianguo', 'guoyu', false, 2, [], [0, 1], 'strait', 'standard')
const step = (game, seconds) => { for (let i = 0; i < seconds * 20; i++) game.update(.05) }
const carrierAt = (game, x = 1100, y = 1600) => game.spawnUnit(0, 'carrier', x, y)
const planesOf = (game, carrier) => game.units.filter(unit => unit.type === 'carrier-plane' && unit.carrierId === carrier.id)

test('航母生成後編隊為七架待命，尚未出動時沒有艦載機單位', () => {
  const game = makeGame()
  const carrier = carrierAt(game)
  game.update(.05)
  assert.equal(carrier.carrierWingReady, CARRIER_WING_SIZE, '新航母應攜帶七架待命艦載機')
  assert.equal(planesOf(game, carrier).length, 0, '待命的艦載機不是戰場單位，不應出現在單位清單')
  assert.equal(game.units.filter(unit => unit.type === 'carrier-plane').length, 0)
})

test('航母拆除命令會對指定的己方建築累積拆除傷害', () => {
  const game = makeGame()
  const carrier = carrierAt(game)
  const building = game.spawnBuilding(0, 'airfield', 1250, 1600, true)
  const initialHp = building.hp
  assert.equal(game.command(building.x, building.y, 0, [carrier.id], 'demolish'), true)
  step(game, 3)
  assert.ok(building.hp < initialHp, '航母投射物應能傷害指定的己方拆除目標')
  assert.ok(building.demolishWork > 0, '命中應計入拆除進度')
})

test('艦載機不可手動訓練', () => {
  const game = makeGame()
  game.era[0] = 4
  assert.equal(game.train('carrier-plane'), false)
  assert.match(game.trainFailureReason('carrier-plane', 0), /不需手動訓練/)
})

test('敵艦進入航母作戰範圍後七架艦載機自動出動，席位唯一且帶目標', () => {
  const game = makeGame()
  const carrier = carrierAt(game)
  const enemy = game.spawnUnit(1, 'warship', 1100, 1850)
  step(game, 1)
  const planes = planesOf(game, carrier)
  assert.equal(planes.length, CARRIER_WING_SIZE, '七架艦載機應全部出動')
  assert.equal(carrier.carrierWingReady, 0, '出動後待命數應歸零')
  assert.deepEqual(planes.map(unit => unit.carrierSlot).sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6], '七架應佔用 0–6 席位且不重複')
  for (const plane of planes) {
    assert.equal(plane.carrierState, 'sortie')
    assert.equal(plane.targetId, enemy.id, '出動的艦載機應以範圍內敵艦為目標')
    // 出動後續航會隨每 tick 遞減，1 秒後應約為 42−1。
    assert.ok(plane.airFlightRemaining > 40 && plane.airFlightRemaining <= AIR_SORTIE_SECONDS['carrier-plane'])
  }
})

test('敵艦在航母作戰範圍外時艦載機不出動', () => {
  const game = makeGame()
  const carrier = carrierAt(game)
  game.spawnUnit(1, 'warship', 2000, 1850)
  step(game, 2)
  assert.equal(planesOf(game, carrier).length, 0, '射程外目標不應引發出動')
  assert.equal(carrier.carrierWingReady, CARRIER_WING_SIZE)
})

test('自動出動依目標類型選目標：同距離先打運輸船而非戰艦', () => {
  const game = makeGame()
  const carrier = carrierAt(game)
  game.spawnUnit(1, 'warship', 850, 1600)
  const transport = game.spawnUnit(1, 'transport', 1350, 1600)
  step(game, 1)
  const planes = planesOf(game, carrier)
  assert.equal(planes.length, CARRIER_WING_SIZE)
  // 運輸船的相剋係數 1.8 高於戰艦 1.25，同距離下應優先。
  assert.ok(planes.every(unit => unit.targetId === transport.id), '同距離應先打相剋係數較高的運輸船')
})

test('玩家指定集火目標後，出動中的艦載機跟著換目標', () => {
  const game = makeGame()
  const carrier = carrierAt(game)
  // 驅逐艦相剋係數 1.35 高於戰艦 1.25，同距離下自動出動先打驅逐艦；
  // 玩家改指戰艦後，艦載機應集火戰艦。
  const first = game.spawnUnit(1, 'gunboat', 1100, 1850)
  const focus = game.spawnUnit(1, 'warship', 850, 1600)
  step(game, 1)
  assert.ok(planesOf(game, carrier).every(unit => unit.targetId === first.id), '出動時應先打第一個目標')
  game.select(carrier.x, carrier.y)
  assert.equal(game.command(focus.x, focus.y, 0, [carrier.id]), true)
  step(game, 1)
  assert.ok(planesOf(game, carrier).every(unit => unit.targetId === focus.id), '航母改打新目標後，艦載機應集火新目標')
})

test('艦載機攻擊會扣血，且航母本身不再發射抽象投射物', () => {
  const game = makeGame()
  const carrier = carrierAt(game)
  const enemy = game.spawnUnit(1, 'warship', 1100, 1850)
  const before = enemy.hp
  let sawCarrierProjectile = false
  for (let i = 0; i < 200; i++) {
    game.update(.05)
    if (game.projectiles.some(p => p.type === 'carrier')) sawCarrierProjectile = true
  }
  assert.equal(sawCarrierProjectile, false, '航母本身不應再發射抽象投射物，火力只由艦載機打')
  assert.ok(enemy.hp < before, `艦載機應造成傷害（${before} → ${enemy.hp}）`)
  assert.ok(planesOf(game, carrier).length > 0, '攻擊期間編隊應仍在空中')
})

test('艦載機成功返艦消失時不得建立死亡殘骸特效', () => {
  const game = makeGame()
  const carrier = carrierAt(game)
  game.spawnUnit(1, 'transport', 1100, 1800)
  step(game, 1)
  const planes = planesOf(game, carrier)
  assert.equal(planes.length, CARRIER_WING_SIZE, '前提：艦載機已正常出動')
  const returningPlaneIds = new Set(planes.map(plane => plane.id))
  for (const plane of planes) plane.airFlightRemaining = .05
  step(game, 3)
  assert.equal(planesOf(game, carrier).length, 0, '返艦中的編隊應降落並從戰場單位移除')
  assert.equal(game.effects.some(effect => effect.deathUnitId !== undefined && returningPlaneIds.has(effect.deathUnitId)), false, '成功返艦不是擊落，不應產生飛機死亡殘骸')
  assert.equal(carrier.carrierWingServicing.length, CARRIER_WING_SIZE, '成功返艦的七架飛機應進入整補佇列')
})

test('續航將盡時艦載機返艦整補，整補後重新出擊', () => {
  const game = makeGame()
  const carrier = carrierAt(game)
  const enemy = game.spawnUnit(1, 'warship', 1100, 1850)
  enemy.hp = 100000; enemy.maxHp = 100000
  step(game, 1)
  assert.equal(planesOf(game, carrier).length, CARRIER_WING_SIZE)
  for (const plane of planesOf(game, carrier)) plane.airFlightRemaining = 2
  step(game, 15)
  // 返艦（約 2 秒）＋整補 6 秒後應再次出動七架。
  const planes = planesOf(game, carrier)
  assert.equal(planes.length, CARRIER_WING_SIZE, '整補完成後編隊應重新出擊')
  assert.ok(planes.every(unit => unit.carrierState === 'sortie'), '重新出擊的艦載機應為出擊狀態')
  assert.ok(planes.every(unit => unit.airFlightRemaining > 30), '重新出擊後續航應重置')
})

test('航母沉沒時待命編隊隨艦消失，出動中的艦載機不直接墜毀且不再補編', () => {
  const game = makeGame()
  const carrier = carrierAt(game)
  game.spawnUnit(1, 'warship', 1100, 1850)
  step(game, 1)
  assert.equal(planesOf(game, carrier).length, CARRIER_WING_SIZE)
  carrier.hp = 0
  step(game, 1)
  assert.equal(game.units.some(unit => unit.type === 'carrier'), false, '航母應已沉沒')
  assert.equal(planesOf(game, carrier).length, CARRIER_WING_SIZE, '已出動的艦載機應留在空中，不隨航母消失')
  assert.equal(game.units.filter(unit => unit.type === 'carrier-plane' && unit.carrierId === carrier.id && unit.carrierState === 'returning').length, 0)
  step(game, 3)
  assert.equal(game.units.filter(unit => unit.type === 'carrier-plane').length, CARRIER_WING_SIZE, '沉沒後不應有新艦載機補充')
})

test('戰損的艦載機不立即重生，30 秒重建後編隊恢復七架', () => {
  const game = makeGame()
  const carrier = carrierAt(game)
  // 運輸船不會還擊，避免測試期間其他艦載機被擊落而干擾重建計時。
  const enemy = game.spawnUnit(1, 'transport', 1100, 1850)
  enemy.hp = 100000; enemy.maxHp = 100000
  step(game, 1)
  const victim = planesOf(game, carrier)[0]
  game.damage(victim, 100000, 'destroyer', 1)
  step(game, 1)
  assert.equal(planesOf(game, carrier).length, CARRIER_WING_SIZE - 1, '被擊落的艦載機應立即減少')
  assert.equal(carrier.carrierWingReady, 0, '戰損不應立即變成待命')
  assert.equal(carrier.carrierWingServicing.length, 1, '戰損應進整補佇列重建')
  assert.ok(carrier.carrierWingServicing[0].remaining <= CARRIER_WING_REBUILD_SECONDS)
  // 重建約 30 秒完成；但原出動的六架續航 42 秒也在同一窗口到期返艦
  // 整補（6 秒），所以等到 45 秒、整批重新出擊後再驗證。
  step(game, 45)
  assert.equal(planesOf(game, carrier).length, CARRIER_WING_SIZE, '重建 30 秒後編隊應恢復七架')
})

test('編隊狀態可由快照與差量還原，航母移動命令可重播驗證', () => {
  const game = makeGame()
  const carrier = carrierAt(game)
  const enemy = game.spawnUnit(1, 'warship', 1100, 1850)
  const before = game.checkpoint()
  step(game, 2)
  const after = game.checkpoint()
  const delta = diffCheckpoint(before, after)
  assert.ok(delta, '編隊出動應產生差量')
  assert.deepEqual(applyCheckpointDelta(before, delta), after, '差量應還原出動後的編隊狀態')
  const restored = new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(JSON.parse(JSON.stringify(after))), true, '帶編隊的快照應能還原')
  assert.equal(restored.stateHash(), after.hash)
  const restoredCarrier = restored.units.find(unit => unit.type === 'carrier')
  assert.equal(restoredCarrier.carrierWingReady, 0)
  assert.equal(restored.units.filter(unit => unit.type === 'carrier-plane' && unit.carrierId === restoredCarrier.id).length, CARRIER_WING_SIZE)
  // 重播：航母移動命令可重播驗證（獨立對局、無敵軍，避免空戰盤旋）。
  // 注意：空軍攻擊盤旋中的重播雜湊在乾淨基線（3b478b4）上即不同步
  // （普通飛機亦然），是既有問題，與 20 號編隊邏輯無關，
  // 故本測試不以空戰重播驗證。
  const moveGame = makeGame()
  const moveCarrier = carrierAt(moveGame)
  moveGame.enableReplayRecording()
  moveGame.select(moveCarrier.x, moveCarrier.y)
  moveGame.command(1400, 1800, 0, [moveCarrier.id])
  step(moveGame, 2)
  const replay = loadReplay(JSON.parse(JSON.stringify(moveGame.replayData())))
  assert.ok(replay, '應能載入帶航母的重播')
  assert.equal(replay.seekReplay(replay.replayEndTick), true)
  assert.equal(replay.replayVerified, true, '航母移動命令的重播狀態雜湊應驗證通過')
})

test('舊存檔的航母沒有編隊欄位時，第一次更新補滿七架待命', () => {
  const game = makeGame()
  const carrier = carrierAt(game)
  delete carrier.carrierWingReady
  delete carrier.carrierWingServicing
  game.update(.05)
  assert.equal(carrier.carrierWingReady, CARRIER_WING_SIZE, '舊存檔航母應在第一次更新時補滿編隊')
})
