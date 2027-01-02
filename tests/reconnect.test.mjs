import test from 'node:test'
import assert from 'node:assert/strict'
import {
  AUTHORITY_PERSISTENCE_CLOSE_CODE,
  AUTHORITY_PERSISTENCE_CLOSE_REASON,
  AUTHORITY_OVERSIZED_CLOSE_CODE,
  AUTHORITY_OVERSIZED_CLOSE_REASON,
  RECONNECT_TIMEOUT_MS,
  RECONNECT_STATE_COPY,
  classifyAuthoritySocketClose,
  classifyRoomError,
  createActionDedup,
  createChatRateLimit,
  createSnapshotGuard,
  reconnectTimedOut
} from '../src/v2/reconnect.ts'

test('Authority persistence close is terminal while unrelated 1013 closes remain retryable', () => {
  assert.equal(classifyAuthoritySocketClose(AUTHORITY_PERSISTENCE_CLOSE_CODE, AUTHORITY_PERSISTENCE_CLOSE_REASON), 'room-ended')
  assert.equal(classifyAuthoritySocketClose(AUTHORITY_OVERSIZED_CLOSE_CODE, AUTHORITY_OVERSIZED_CLOSE_REASON), 'room-ended', 'an oversized checkpoint close must remain terminal even if its preceding error message is lost')
  assert.equal(classifyAuthoritySocketClose(1013, 'client is too slow'), null, 'slow-client eviction must not be mistaken for a storage failure')
  assert.equal(classifyAuthoritySocketClose(1006, ''), null, 'generic disconnects remain retryable')
  assert.equal(classifyRoomError('免費權威服務無法保存戰局，房間已結束，本局已停止；不會切換到付費服務。', 'room-ended'), 'room-ended')
})

test('23 項：連線錯誤依 code／訊息分類為房間已結束、重複加入或重連逾時', () => {
  assert.equal(classifyRoomError('房間不存在或已結束', 'room-ended'), 'room-ended')
  assert.equal(classifyRoomError('房間不存在或房主已離開'), 'room-ended')
  assert.equal(classifyRoomError('房間逾時', 'room-ended'), 'room-ended')
  assert.equal(classifyRoomError('房間已結束：已達兩小時上限。請建立新房間，本局不能接續。'), 'room-ended')
  const duplicateSeat='此席位仍在連線中，可能由另一個分頁或尚未結束的舊連線使用。請切回原分頁；若已關閉，等候連線釋放後再重試。'
  assert.equal(classifyRoomError(duplicateSeat, 'duplicate-seat'), 'duplicate')
  assert.equal(classifyRoomError(duplicateSeat), 'duplicate')
  assert.match(RECONNECT_STATE_COPY.duplicate,/切回原分頁.*等候連線釋放/)
  assert.equal(classifyRoomError('權威伺服器連線逾時'), 'timed-out')
  assert.equal(classifyRoomError('訊號服務連線逾時'), 'timed-out')
  assert.equal(classifyRoomError('無法連接訊號服務，請先啟動 npm run signal'), null)
  assert.equal(classifyRoomError('房間已滿，無法加入', 'room-full'), 'transient')
})

test('23 項：短暫中斷 60 秒後才視為重連逾時，60 秒內仍可重連', () => {
  assert.equal(RECONNECT_TIMEOUT_MS, 60_000)
  assert.match(RECONNECT_STATE_COPY['timed-out'],/目前無法確認.*席位接手狀態.*重新連線/)
  assert.doesNotMatch(RECONNECT_STATE_COPY['timed-out'],/AI 已接手|空席已由 AI 接手/,'a local timeout cannot claim that the remote host completed its AI takeover')
  assert.equal(reconnectTimedOut(1000, 1000 + 59_000), false)
  assert.equal(reconnectTimedOut(1000, 1000 + 60_001), true)
  assert.equal(reconnectTimedOut(0), false)
})

test('23 項：快照守衛拒絕同一回合 tick 倒退的舊快照，回合變大才重置', () => {
  const guard = createSnapshotGuard()
  assert.equal(guard.accept(0, 10), true)
  assert.equal(guard.accept(0, 10), true, '同一 tick 的重送快照可接受')
  assert.equal(guard.accept(0, 12), true)
  assert.equal(guard.accept(0, 11), false, '舊 tick 不可覆寫較新的戰局')
  assert.equal(guard.accept(0, 5), false)
  assert.equal(guard.accept(1, 0), true, '再戰新回合 tick 從 0 開始也接受')
  assert.equal(guard.accept(1, 0), true)
  assert.equal(guard.canAccept(1, 20), true, '還原前可檢查新快照但不先推進 guard')
  assert.equal(guard.canAccept(1, 15), true, '較新的候選若還原失敗，不應阻擋 Worker 重送的較早完整快照')
  assert.equal(guard.commit(1, 15), true, '只有還原成功後才提交 tick')
  assert.equal(guard.canAccept(1, 14), false, '提交後仍拒絕倒退快照')
  assert.equal(guard.accept(0, 99), false, '舊回合的快照不可覆寫新局')
  assert.equal(guard.accept(1, -1), false)
  assert.equal(guard.accept(1, 1.5), false)
  guard.reset()
  assert.equal(guard.accept(0, 0), true)
})

test('23 項：房主命令去重，拒絕空識別碼並重送回傳第一次結果', () => {
  const dedup = createActionDedup()
  assert.equal(dedup.check('p1', 'req-1', 0), null)
  dedup.remember('p1', 'req-1', 0, { ok: true, message: '步兵已加入訓練佇列' })
  assert.deepEqual(dedup.check('p1', 'req-1', 0), { ok: true, message: '步兵已加入訓練佇列' })
  assert.equal(dedup.check('p1', 'req-1', 1), null, '不同回合的相同 requestId 不視為重複')
  assert.equal(dedup.check('p2', 'req-1', 0), null, '不同席位不共用去重紀錄')
  assert.deepEqual(dedup.check('p1', '', 0), { ok: false, message: '命令缺少有效識別碼，未執行。' }, '沒有 requestId 時必須拒絕命令')
  assert.deepEqual(dedup.check('p1', '   ', 0), { ok: false, message: '命令缺少有效識別碼，未執行。' }, '只有空白的識別碼也必須拒絕')
  assert.deepEqual(dedup.check('p1', 'x'.repeat(129), 0), { ok: false, message: '命令缺少有效識別碼，未執行。' }, '識別碼超長時必須拒絕')
  const small = createActionDedup(2)
  small.remember('p1', 'a', 0, { ok: true, message: 'a' })
  small.remember('p1', 'b', 0, { ok: true, message: 'b' })
  small.remember('p1', 'c', 0, { ok: true, message: 'c' })
  assert.equal(small.check('p1', 'a', 0), null, '超過上限時最舊的去重紀錄會被淘汰')
  assert.deepEqual(small.check('p1', 'c', 0), { ok: true, message: 'c' })
})

test('多人聊天依席位限速，回報可重試時間並支援視窗重置',()=>{
  const limit=createChatRateLimit(2,2,1000,250)
  assert.deepEqual(limit.consume('p1',1000),{allowed:true,retryAfterMs:0})
  assert.deepEqual(limit.consume('p1',1100),{allowed:false,retryAfterMs:150})
  assert.deepEqual(limit.consume('p1',1250),{allowed:true,retryAfterMs:0})
  assert.deepEqual(limit.consume('p1',1300),{allowed:false,retryAfterMs:700},'message window cap should block after two accepted messages')
  assert.deepEqual(limit.consume('p2',1300),{allowed:true,retryAfterMs:0},'another seat must have an independent limit')
  assert.deepEqual(limit.consume('p1',2000),{allowed:true,retryAfterMs:0},'the fixed window should reopen at its boundary')
})

test('房主命令去重快照可 JSON 持久化還原並拒絕損毀資料',()=>{
  const source=createActionDedup(3)
  source.remember('peer-a','request-1',4,{ok:true,message:'建造已接受'})
  source.remember('peer-b','request-2',4,{ok:false,message:'資源不足'})
  const saved=JSON.parse(JSON.stringify(source.snapshot()))
  const restored=createActionDedup(3)
  assert.equal(restored.restore(saved),true)
  assert.deepEqual(restored.check('peer-a','request-1',4),{ok:true,message:'建造已接受'})
  assert.deepEqual(restored.check('peer-b','request-2',4),{ok:false,message:'資源不足'})
  const before=restored.snapshot()
  assert.equal(restored.restore({version:1,entries:[{peerId:'peer-c',requestId:'bad',roundId:-1,result:{ok:true,message:'bad'}}]}),false)
  assert.deepEqual(restored.snapshot(),before,'損毀快照拒收時不得部分覆寫既有去重表')
  const full=createActionDedup(3)
  assert.equal(full.restore({...saved,entries:[...saved.entries,...saved.entries]}),false,'超過持久化上限必須整份拒收')
  const capped=createActionDedup()
  for(let index=0;index<501;index++)capped.remember('peer-cap',`request-${index}`,4,{ok:true,message:'ok'})
  assert.equal(capped.snapshot().entries.length,500,'持久化格式不得超過預設的 500 筆上限')
  assert.equal(capped.check('peer-cap','request-0',4),null,'淘汰最舊項目後不得還原已超出上限的命令')
})
