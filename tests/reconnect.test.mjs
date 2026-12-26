import test from 'node:test'
import assert from 'node:assert/strict'
import {
  RECONNECT_TIMEOUT_MS,
  classifyRoomError,
  createActionDedup,
  createSnapshotGuard,
  reconnectTimedOut
} from '../src/v2/reconnect.ts'

test('23 項：連線錯誤依 code／訊息分類為房間已結束、重複加入或重連逾時', () => {
  assert.equal(classifyRoomError('房間不存在或已結束', 'room-ended'), 'room-ended')
  assert.equal(classifyRoomError('房間不存在或房主已離開'), 'room-ended')
  assert.equal(classifyRoomError('房間逾時', 'room-ended'), 'room-ended')
  assert.equal(classifyRoomError('此席位仍在連線中，請勿重複加入。', 'duplicate-seat'), 'duplicate')
  assert.equal(classifyRoomError('此席位仍在連線中，請勿重複加入。'), 'duplicate')
  assert.equal(classifyRoomError('權威伺服器連線逾時'), 'timed-out')
  assert.equal(classifyRoomError('訊號服務連線逾時'), 'timed-out')
  assert.equal(classifyRoomError('無法連接訊號服務，請先啟動 npm run signal'), null)
  assert.equal(classifyRoomError('房間已滿，無法加入', 'room-full'), 'transient')
})

test('23 項：短暫中斷 60 秒後才視為重連逾時，60 秒內仍可重連', () => {
  assert.equal(RECONNECT_TIMEOUT_MS, 60_000)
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
  assert.equal(guard.accept(0, 99), false, '舊回合的快照不可覆寫新局')
  assert.equal(guard.accept(1, -1), false)
  assert.equal(guard.accept(1, 1.5), false)
  guard.reset()
  assert.equal(guard.accept(0, 0), true)
})

test('23 項：房主命令去重，同一 requestId 重送只執行一次並回傳第一次結果', () => {
  const dedup = createActionDedup()
  assert.equal(dedup.check('p1', 'req-1', 0), null)
  dedup.remember('p1', 'req-1', 0, { ok: true, message: '步兵已加入訓練佇列' })
  assert.deepEqual(dedup.check('p1', 'req-1', 0), { ok: true, message: '步兵已加入訓練佇列' })
  assert.equal(dedup.check('p1', 'req-1', 1), null, '不同回合的相同 requestId 不視為重複')
  assert.equal(dedup.check('p2', 'req-1', 0), null, '不同席位不共用去重紀錄')
  assert.equal(dedup.check('p1', '', 0), null, '沒有 requestId 不去重')
  const small = createActionDedup(2)
  small.remember('p1', 'a', 0, { ok: true, message: 'a' })
  small.remember('p1', 'b', 0, { ok: true, message: 'b' })
  small.remember('p1', 'c', 0, { ok: true, message: 'c' })
  assert.equal(small.check('p1', 'a', 0), null, '超過上限時最舊的去重紀錄會被淘汰')
  assert.deepEqual(small.check('p1', 'c', 0), { ok: true, message: 'c' })
})
