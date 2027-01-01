import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createPreJoinChatState,
  isValidPreJoinMessageId,
  isValidPreJoinVisitorId,
  preJoinChatEnd,
  preJoinChatEndCopy,
  preJoinChatExpired,
  preJoinChatNoteActivity,
  preJoinChatOpened,
  preJoinChatShouldHideForBattle,
  PREJOIN_CHAT_MAX_TEXT,
  PREJOIN_CHAT_TIMEOUT_MS,
  sanitizePreJoinNickname,
  sanitizePreJoinText
} from '../src/v2/prejoin-chat.ts'

test('A-22：洽談顯示名稱沿用開局稱呼規則，去角括號、最多 16 字，空白顯示「玩家」', () => {
  assert.equal(sanitizePreJoinNickname('小明'), '小明')
  assert.equal(sanitizePreJoinNickname('  阿哲  '), '阿哲')
  assert.equal(sanitizePreJoinNickname('<script>'), 'script')
  assert.equal(sanitizePreJoinNickname(''), '玩家')
  assert.equal(sanitizePreJoinNickname('   '), '玩家')
  assert.equal(sanitizePreJoinNickname(123), '玩家')
  assert.equal(sanitizePreJoinNickname('12345678901234567890').length, 16)
})

test('A-22：洽談訊息去空白、最多 240 字，空白視為無訊息', () => {
  assert.equal(sanitizePreJoinText('  你好，請問要開戰嗎？  '), '你好，請問要開戰嗎？')
  assert.equal(sanitizePreJoinText(''), '')
  assert.equal(sanitizePreJoinText('   '), '')
  assert.equal(sanitizePreJoinText(42), '')
  assert.equal(sanitizePreJoinText('x'.repeat(300)).length, PREJOIN_CHAT_MAX_TEXT)
})

test('A-22：訊息 ID 與訪客編號格式檢查', () => {
  assert.equal(isValidPreJoinMessageId('abc-123'), true)
  assert.equal(isValidPreJoinMessageId(''), false)
  assert.equal(isValidPreJoinMessageId('x'.repeat(129)), false)
  assert.equal(isValidPreJoinMessageId(42), false)
  assert.equal(isValidPreJoinVisitorId('v1'), true)
  assert.equal(isValidPreJoinVisitorId('v12'), true)
  assert.equal(isValidPreJoinVisitorId('v0'), false)
  assert.equal(isValidPreJoinVisitorId('p1'), false)
  assert.equal(isValidPreJoinVisitorId(''), false)
})

test('A-22：洽談狀態機，開啟後才 active，結束後舊訊息不能復活', () => {
  const idle = createPreJoinChatState()
  assert.equal(idle.phase, 'idle')
  const opened = preJoinChatOpened(idle, { role: 'visitor', code: 'ab12cd', visitorId: 'v1', peerNickname: '房主', now: 1000 })
  assert.equal(opened.phase, 'active')
  assert.equal(opened.role, 'visitor')
  assert.equal(opened.code, 'AB12CD')
  assert.equal(opened.visitorId, 'v1')
  assert.equal(opened.peerNickname, '房主')
  assert.equal(opened.lastActivityAt, 1000)
  const badId = preJoinChatOpened(idle, { role: 'visitor', code: 'AB12CD', visitorId: 'p1', peerNickname: '房主', now: 1000 })
  assert.equal(badId.phase, 'idle')
  const ended = preJoinChatEnd(opened, 'declined')
  assert.equal(ended.phase, 'ended')
  assert.equal(ended.endReason, 'declined')
  assert.equal(ended.endMessage, '已離開洽談，可重新選擇對手。')
  const reopened = preJoinChatOpened(ended, { role: 'visitor', code: 'AB12CD', visitorId: 'v2', peerNickname: '房主', now: 2000 })
  assert.equal(reopened.phase, 'ended')
  assert.equal(preJoinChatEnd(ended, 'timeout').endReason, 'declined', '已結束的洽談保持原原因')
})

test('A-22：收發訊息重算逾時，5 分鐘無訊息才逾時', () => {
  const opened = preJoinChatOpened(createPreJoinChatState(), { role: 'host', code: 'AB12CD', visitorId: 'v1', peerNickname: '訪客', now: 1000 })
  assert.equal(preJoinChatExpired(opened, 1000 + PREJOIN_CHAT_TIMEOUT_MS - 1), false)
  assert.equal(preJoinChatExpired(opened, 1000 + PREJOIN_CHAT_TIMEOUT_MS), true)
  const active = preJoinChatNoteActivity(opened, 2000)
  assert.equal(active.lastActivityAt, 2000)
  assert.equal(preJoinChatExpired(active, 2000 + PREJOIN_CHAT_TIMEOUT_MS - 1), false)
  assert.equal(preJoinChatExpired(createPreJoinChatState(), 999999), false, '未開啟的洽談不會逾時')
  assert.equal(preJoinChatNoteActivity(createPreJoinChatState(), 5000).phase, 'idle', '未開啟的洽談不會因活動改變')
})

test('A-22：各結束原因都有玩家可見文案，不揭露技術細節', () => {
  assert.match(preJoinChatEndCopy('accepted'), /已接受邀請，正在加入房間/)
  assert.match(preJoinChatEndCopy('declined'), /已離開洽談/)
  assert.match(preJoinChatEndCopy('ended-by-host'), /房主已結束洽談/)
  assert.match(preJoinChatEndCopy('visitor-left'), /對方已離開洽談/)
  assert.match(preJoinChatEndCopy('host-left'), /房主已離開/)
  assert.match(preJoinChatEndCopy('room-ended'), /房間已結束/)
  assert.match(preJoinChatEndCopy('room-started'), /戰局已開始，無法洽談/)
  assert.match(preJoinChatEndCopy('busy'), /房主正在與另一位玩家洽談/)
  assert.match(preJoinChatEndCopy('unknown-room'), /房間不存在或房主已離開/)
  assert.match(preJoinChatEndCopy('timeout'), /洽談逾時已結束/)
  assert.match(preJoinChatEndCopy('error'), /洽談連線發生問題/)
})

test('洽談面板戰鬥時自動消失：真人／單人開戰一律藏，AI 等候局只保留進行中的洽談', () => {
  // 真人對局開始：進行中與已結束的面板都消失，只留房間聊天室
  assert.equal(preJoinChatShouldHideForBattle({ started: false, matchmakingAiGame: false, phase: 'active', battleStarting: true }), true)
  assert.equal(preJoinChatShouldHideForBattle({ started: true, matchmakingAiGame: false, phase: 'ended', battleStarting: true }), true)
  assert.equal(preJoinChatShouldHideForBattle({ started: false, matchmakingAiGame: false, phase: 'idle', battleStarting: true }), true)
  // AI 等候局開始：進行中的洽談保留（還要回覆／接受邀請），已結束的消失
  assert.equal(preJoinChatShouldHideForBattle({ started: false, matchmakingAiGame: true, phase: 'active', battleStarting: true }), false)
  assert.equal(preJoinChatShouldHideForBattle({ started: true, matchmakingAiGame: true, phase: 'ended', battleStarting: true }), true)
  // 戰鬥進行中不再彈出；AI 等候局與大廳照常顯示
  assert.equal(preJoinChatShouldHideForBattle({ started: true, matchmakingAiGame: false, phase: 'active' }), true)
  assert.equal(preJoinChatShouldHideForBattle({ started: true, matchmakingAiGame: true, phase: 'active' }), false)
  assert.equal(preJoinChatShouldHideForBattle({ started: false, matchmakingAiGame: false, phase: 'active' }), false)
})
