// v1.787（26 項「多人一致停戰」）測試。
// 覆蓋：純邏輯（提議／投票／拒絕／逾時／離線作廢）、模擬層（停戰期間零傷害、
// 到 tick 自動恢復、核打擊倒數凍結、快照／差量／重播還原停戰狀態）。
import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame, loadReplay, checkpointTransfer, applyCheckpointDelta } from '../src/v2/sim.ts'
import {
  CEASEFIRE_DURATIONS, CEASEFIRE_DEFAULT_SECONDS, CEASEFIRE_PROPOSAL_TIMEOUT_MS,
  createCeasefireProposal, voteCeasefire, cancelCeasefireProposal,
  ceasefireProposalExpired, ceasefireProposalAfterMemberLeft,
  ceasefireEndTick, ceasefireRemainingSeconds, isValidCeasefireDuration,
  normalizeCeasefireDuration, ceasefireActiveCopy, ceasefireProposalCopy
} from '../src/v2/ceasefire.ts'

test('模擬層接受的停戰秒數與 ceasefire.ts 的可選秒數一致（兩邊數值來源不同，需同步）', () => {
  for (const seconds of CEASEFIRE_DURATIONS) {
    const game = new RTSGame('jianguo', 'guoyu', false, 2, [], [0, 1], 'lowland', 'standard', true)
    assert.equal(game.startCeasefire(0, seconds), true, `模擬層應接受 ${seconds} 秒`)
    assert.equal(game.ceasefireState()?.endTick, seconds * 20, `${seconds} 秒應換算為 ${seconds * 20} tick`)
  }
  const game = new RTSGame('jianguo', 'guoyu', false, 2, [], [0, 1], 'lowland', 'standard', true)
  assert.equal(game.startCeasefire(0, 45), false, '模擬層不應接受非法秒數')
})

test('停戰秒數只接受 30／60／120／300，其餘歸一化為預設 60 秒', () => {
  for (const seconds of CEASEFIRE_DURATIONS) assert.equal(isValidCeasefireDuration(seconds), true, `${seconds} 應為合法秒數`)
  for (const bad of [0, 15, 45, 90, 600, '60', null, undefined, NaN, 60.5]) assert.equal(isValidCeasefireDuration(bad), false, `${String(bad)} 應為非法秒數`)
  assert.equal(normalizeCeasefireDuration(120), 120)
  assert.equal(normalizeCeasefireDuration(45), CEASEFIRE_DEFAULT_SECONDS)
  assert.equal(ceasefireEndTick(100, 60), 100 + 60 * 20)
  assert.equal(ceasefireRemainingSeconds(100, 1300, 100), 60)
  assert.equal(ceasefireRemainingSeconds(100, 1300, 1299), 1)
  assert.equal(ceasefireRemainingSeconds(100, 1300, 1300), 0)
})

test('提議建立時提議者即已同意，須至少兩名仍在局內的真人玩家', () => {
  const ok = createCeasefireProposal({ id: 'cf-1', roundId: 3, proposer: 0, durationSeconds: 60, electorate: [0, 1] })
  assert.equal(ok.ok, true)
  if (!ok.ok) return
  assert.deepEqual(ok.proposal.votes, [0])
  assert.equal(ok.proposal.status, 'pending')
  assert.equal(ceasefireProposalCopy(ok.proposal), '停戰提議：60 秒，等待確認 1/2')
  assert.equal(createCeasefireProposal({ id: 'cf-2', roundId: 3, proposer: 0, durationSeconds: 60, electorate: [0] }).ok, false, '單人不能停戰')
  assert.equal(createCeasefireProposal({ id: 'cf-3', roundId: 3, proposer: 0, durationSeconds: 45, electorate: [0, 1] }).ok, false, '非法秒數不能建立')
  assert.equal(createCeasefireProposal({ id: 'cf-4', roundId: 3, proposer: 1, durationSeconds: 60, electorate: [0, 2] }).ok, false, '提議者不在選民內不能建立')
  assert.equal(createCeasefireProposal({ id: 'cf-5', roundId: 3, proposer: 0, durationSeconds: 60, electorate: [0, 1, 1] }).ok, false, '選民重複不能建立')
})

test('只有全部仍在局內玩家同意才生效；一人拒絕即告吹；重複／非選民投票無效', () => {
  const made = createCeasefireProposal({ id: 'cf-1', roundId: 3, proposer: 0, durationSeconds: 120, electorate: [0, 1, 2] })
  assert.equal(made.ok, true)
  if (!made.ok) return
  const proposal = made.proposal
  assert.equal(voteCeasefire(proposal, 2, true).status, 'pending')
  assert.equal(voteCeasefire(proposal, 2, true).status, 'pending', '重複投票不應多算')
  assert.deepEqual(proposal.votes, [0, 2])
  assert.equal(voteCeasefire(proposal, 3, true).status, 'pending', '非選民投票不應計入')
  assert.equal(voteCeasefire(proposal, 1, true).status, 'unanimous', '最後一名選民同意即全員一致')
  assert.equal(voteCeasefire(proposal, 1, true).status, 'unanimous', '已全員同意後重複投票仍為一致（權威端隨即啟動停戰並丟棄提議）')

  const declined = createCeasefireProposal({ id: 'cf-2', roundId: 3, proposer: 0, durationSeconds: 30, electorate: [0, 1] })
  assert.equal(declined.ok, true)
  if (!declined.ok) return
  assert.equal(voteCeasefire(declined.proposal, 1, false).status, 'declined')
  assert.equal(declined.proposal.status, 'declined')
  assert.equal(voteCeasefire(declined.proposal, 0, true).status, 'declined', '拒絕後不再接受投票')
})

test('提議逾時與選民離線／投降都會讓提議作廢，已生效的停戰不受提議作廢影響', () => {
  const made = createCeasefireProposal({ id: 'cf-1', roundId: 3, proposer: 0, durationSeconds: 60, electorate: [0, 1], now: 1000 })
  assert.equal(made.ok, true)
  if (!made.ok) return
  const proposal = made.proposal
  assert.equal(ceasefireProposalExpired(proposal, 1000 + CEASEFIRE_PROPOSAL_TIMEOUT_MS), false, '剛到 30 秒不算逾時')
  assert.equal(ceasefireProposalExpired(proposal, 1000 + CEASEFIRE_PROPOSAL_TIMEOUT_MS + 1), true)
  cancelCeasefireProposal(proposal, '逾時')
  assert.equal(proposal.status, 'cancelled')

  const second = createCeasefireProposal({ id: 'cf-2', roundId: 3, proposer: 0, durationSeconds: 60, electorate: [0, 1, 2] })
  assert.equal(second.ok, true)
  if (!second.ok) return
  assert.equal(ceasefireProposalAfterMemberLeft(second.proposal, 1), true, '選民離線應作廢提議')
  assert.equal(second.proposal.status, 'cancelled')
  assert.equal(ceasefireProposalAfterMemberLeft(second.proposal, 2), false, '已作廢的提議不再重複作廢')
  const third = createCeasefireProposal({ id: 'cf-3', roundId: 3, proposer: 0, durationSeconds: 60, electorate: [0, 1] })
  assert.equal(third.ok, true)
  if (!third.ok) return
  assert.equal(ceasefireProposalAfterMemberLeft(third.proposal, 2), false, '非選民離線不影響提議')
  assert.equal(third.proposal.status, 'pending')
})

function combatGame() {
  // 2 人、無 AI 的對戰：步兵在彼此射程內，箭塔會自動開火。
  const game = new RTSGame('jianguo', 'guoyu', false, 2, [], [0, 1], 'lowland', 'standard', true)
  const attacker = game.spawnUnit(0, 'infantry', 500, 500)
  const defender = game.spawnUnit(1, 'infantry', 520, 500)
  const tower = game.spawnBuilding(1, 'tower', 560, 500, true)
  attacker.targetId = defender.id
  return { game, attacker, defender, tower }
}

test('停戰期間步兵與箭塔都不能造成傷害；到 tick 自動恢復交戰後傷害恢復', () => {
  const { game, attacker, defender, tower } = combatGame()
  assert.equal(game.startCeasefire(0, 30), true)
  assert.equal(game.isCeasefireActive(), true)
  assert.equal(game.ceasefireRemainingSeconds(), 30)
  const defenderHp = defender.hp
  const attackerHp = attacker.hp
  for (let tick = 0; tick < 100; tick++) game.update(.05)
  assert.equal(defender.hp, defenderHp, '停戰期間步兵攻擊不應扣血')
  assert.equal(attacker.hp, attackerHp, '停戰期間箭塔（每 25 tick 開火）不應扣血')
  assert.equal(game.ceasefireRemainingSeconds(), 25, '100 tick 後應剩 25 秒')
  assert.equal(game.startCeasefire(1, 60), false, '停戰進行中不能再開一個停戰')
  // 30 秒＝600 tick；再跑 500 tick（共 600）即到期。
  for (let tick = 0; tick < 500; tick++) game.update(.05)
  assert.equal(game.isCeasefireActive(), false)
  assert.equal(game.ceasefireRemainingSeconds(), 0)
  assert.ok(game.events.some(event => event.message === '停戰結束，恢復交戰。'), '停戰結束應留下提示事件')
  const hpBefore = defender.hp
  const attackerHpBefore = attacker.hp
  // 固定跑 60 tick：箭塔每 25 tick 開火，須等到下一個開火 tick（625／650）才看得到恢復。
  for (let tick = 0; tick < 60; tick++) game.update(.05)
  assert.ok(defender.hp < hpBefore, '停戰結束後步兵攻擊應恢復扣血')
  assert.ok(attacker.hp < attackerHpBefore, '停戰結束後箭塔攻擊應恢復扣血')
  void tower
})

test('停戰期間移動照常、拆除無效、投降仍能判定勝負', () => {
  const { game, attacker } = combatGame()
  // 拆除只能拆己方建築：己方箭塔在工人旁邊，下拆除命令後停戰期間不應扣血。
  const ownTower = game.spawnBuilding(0, 'tower', 700, 500, true)
  const towerHp = ownTower.hp
  assert.equal(game.startCeasefire(0, 60), true)
  assert.equal(game.command(900, 500, 0, [attacker.id]), true, '停戰期間移動命令應照常接受')
  const xBefore = attacker.x
  for (let tick = 0; tick < 20; tick++) game.update(.05)
  assert.ok(Math.hypot(attacker.x - xBefore, attacker.y - 500) > 0, '停戰期間單位仍可移動')
  const worker = game.spawnUnit(0, 'worker', 690, 500)
  assert.equal(game.command(700, 500, 0, [worker.id], 'demolish'), true)
  for (let tick = 0; tick < 120; tick++) game.update(.05)
  assert.equal(ownTower.hp, towerHp, '停戰期間拆除不應扣血')
  assert.equal(game.surrender(1), true, '停戰期間投降仍應受理')
  for (let tick = 0; tick < 20; tick++) game.update(.05)
  assert.equal(game.winner, 0, '投降方主城歸零後應判定勝負，不被停戰擋下')
})

test('停戰期間 B-2 核打擊倒數凍結，恢復後才繼續倒數；核爆不發生', () => {
  const game = new RTSGame('jianguo', 'guoyu', false, 2, [], [0, 1], 'lowland', 'standard', true)
  const b2 = game.spawnUnit(0, 'b2', 800, 800)
  b2.nuclearBombLoaded = true
  b2.nuclearCountdown = 10
  const victim = game.spawnUnit(1, 'infantry', 900, 800)
  const victimHp = victim.hp
  assert.equal(game.startCeasefire(0, 30), true)
  for (let tick = 0; tick < 100; tick++) game.update(.05)
  assert.equal(b2.nuclearCountdown, 10, '停戰期間核倒數應凍結')
  assert.equal(victim.hp, victimHp, '停戰期間不應有核爆傷害')
  assert.equal(game.falloutZones.length, 0, '停戰期間不應留下核災焦土')
})

test('停戰狀態進快照與差量同步：重連還原後剩餘秒數一致', () => {
  const { game } = combatGame()
  assert.equal(game.startCeasefire(0, 60), true)
  for (let tick = 0; tick < 40; tick++) game.update(.05)
  const checkpoint = game.checkpoint()
  assert.equal(checkpoint.state.ceasefire?.durationSeconds, 60)
  assert.equal(checkpoint.state.ceasefire?.startTick, 0)
  assert.equal(checkpoint.state.ceasefire?.endTick, 1200)
  const restored = new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(JSON.parse(JSON.stringify(checkpoint))), true)
  assert.equal(restored.isCeasefireActive(), true)
  assert.equal(restored.ceasefireRemainingSeconds(), 58, '還原後剩餘秒數應與原局一致（40 tick＝2 秒已過）')
  assert.equal(restored.stateHash(), game.stateHash(), '還原後狀態雜湊應與原局一致')

  // 差量同步：從無停戰的快照出發，停戰開始時欄位集合改變，
  // checkpointTransfer 會退回整份快照傳送（與 airRaidActive 等條件欄位同一做法），
  // 對端還原後剩餘秒數仍一致。
  const before = new RTSGame('jianguo', 'guoyu', false, 2, [], [0, 1], 'lowland', 'standard', true)
  const beforeCheckpoint = before.checkpoint()
  const transfer = checkpointTransfer(beforeCheckpoint, checkpoint)
  assert.ok(transfer, '停戰開始應能以差量或整份快照傳送')
  const syncedState = transfer.kind === 'full' ? transfer.state : applyCheckpointDelta(beforeCheckpoint, transfer.delta)
  assert.ok(syncedState, '傳送的停戰狀態應可套用')
  const synced = new RTSGame('jianguo')
  assert.equal(synced.restoreCheckpoint(JSON.parse(JSON.stringify(syncedState))), true)
  assert.equal(synced.isCeasefireActive(), true)
  assert.equal(synced.ceasefireRemainingSeconds(), 58)
})

test('停戰動作進重播：重播後狀態驗證通過且停戰區間一致', () => {
  const game = new RTSGame('jianguo', 'guoyu', false, 2, [], [0, 1], 'lowland', 'standard', true)
  assert.equal(game.startCeasefire(1, 30), true)
  // 與既有重播測試同一寫法：原局每步 drainEvents，否則原局累積的事件
  // 會讓 finalHash 與每步都清空事件的重播端對不上。
  for (let tick = 0; tick < 50; tick++) { game.update(.05); game.drainEvents() }
  const replay = game.replayData()
  assert.ok(replay, '應能取得重播資料')
  assert.equal(replay.version, 5, '停戰案例使用目前重播格式；舊格式相容性另由 loadReplay 案例覆蓋')
  assert.ok(replay.actions.some(action => action.kind === 'ceasefire' && action.team === 1 && action.durationSeconds === 30), '重播動作應記錄停戰提議者與秒數')
  const loaded = loadReplay(JSON.parse(JSON.stringify(replay)))
  assert.ok(loaded, '重播應能載入')
  assert.equal(loaded.seekReplay(replay.endTick), true)
  assert.equal(loaded.replayComplete, true)
  assert.equal(loaded.replayVerified, true, '重播後狀態雜湊應與原局一致')
  assert.equal(loaded.isCeasefireActive(), true)
  assert.equal(loaded.ceasefireState()?.durationSeconds, 30)
  assert.equal(loaded.ceasefireState()?.proposer, 1)
  // 非法秒數的重播動作應被拒絕載入。
  const tampered = JSON.parse(JSON.stringify(replay))
  tampered.actions.find((action) => action.kind === 'ceasefire').durationSeconds = 45
  assert.equal(loadReplay(tampered), null, '非法秒數的停戰動作不應載入')
})

test('停戰文案明確寫出可做的事與不可做的事', () => {
  assert.match(ceasefireActiveCopy(60, 42), /不能造成傷害或摧毀建築/)
  assert.match(ceasefireActiveCopy(60, 42), /可以移動、採集、生產與聊天/)
  assert.match(ceasefireActiveCopy(60, 42), /自動恢復交戰/)
  assert.match(ceasefireActiveCopy(60, 42), /剩餘 42 秒/)
})
