import test from 'node:test'
import assert from 'node:assert/strict'
import {
  formatLobbyStage,
  inviteVisibilityCopy,
  lobbyPhase,
  roleCopy,
  validateRoomCode
} from '../src/v2/lobby.ts'

const base = {
  started: false,
  online: false,
  roomReady: false,
  joining: false,
  role: null,
  code: '',
  seat: null,
  capacity: 2,
  connected: 0,
  ready: 0,
  published: false,
  inConversation: false,
  notReadyNames: []
}

test('22 項：房號事前檢查，空白／不足 6 碼／含符號先攔下，小寫轉大寫', () => {
  assert.deepEqual(validateRoomCode(''), { ok: false, message: '請先輸入房間代碼。' })
  assert.deepEqual(validateRoomCode('   '), { ok: false, message: '請先輸入房間代碼。' })
  const short = validateRoomCode('ABC')
  assert.equal(short.ok, false)
  if (!short.ok) assert.match(short.message, /目前輸入了 3 碼/)
  const long = validateRoomCode('ABCDEFG')
  assert.equal(long.ok, false)
  if (!long.ok) assert.match(long.message, /目前輸入了 7 碼/)
  const symbol = validateRoomCode('AB-123')
  assert.equal(symbol.ok, false)
  if (!symbol.ok) assert.match(symbol.message, /只能是 6 碼英數/)
  assert.deepEqual(validateRoomCode('ab12cd'), { ok: true, code: 'AB12CD' })
  assert.deepEqual(validateRoomCode('  AB12CD  '), { ok: true, code: 'AB12CD' })
})

test('22 項：階段推導，閒置／加入中／洽談／分享／等待／全員準備／戰局中', () => {
  assert.equal(lobbyPhase(base), 'idle')
  assert.equal(lobbyPhase({ ...base, joining: true, code: 'AB12CD' }), 'joining')
  assert.equal(lobbyPhase({ ...base, online: true, roomReady: true, inConversation: true, role: 'guest', seat: 1 }), 'conversation')
  assert.equal(lobbyPhase({ ...base, online: true, roomReady: true, role: 'host', seat: 0, code: 'AB12CD', connected: 1, ready: 1 }), 'sharing')
  assert.equal(lobbyPhase({ ...base, online: true, roomReady: true, role: 'host', seat: 0, connected: 2, ready: 1, notReadyNames: ['小明'] }), 'waiting')
  assert.equal(lobbyPhase({ ...base, online: true, roomReady: true, role: 'host', seat: 0, connected: 2, ready: 2 }), 'ready')
  assert.equal(lobbyPhase({ ...base, started: true }), 'in-match')
})

test('22 項：階段文案一行說清階段、房主／席位與下一步，等待時點名尚未準備者', () => {
  assert.match(formatLobbyStage(base), /步驟 1 · 還沒建立房間。下一步：選「建立真人房間」/)
  assert.match(
    formatLobbyStage({ ...base, online: true, roomReady: true, role: 'host', seat: 0, code: 'AB12CD', connected: 1, ready: 1 }),
    /步驟 2 · 房間已建立，房號 AB12CD · 你是房主。下一步：把房號傳給朋友，或按「公開邀請」/
  )
  assert.match(
    formatLobbyStage({ ...base, online: true, roomReady: true, role: 'host', seat: 0, code: 'AB12CD', connected: 1, ready: 1, published: true }),
    /邀請已公開/
  )
  assert.match(
    formatLobbyStage({ ...base, online: true, roomReady: true, role: 'guest', seat: 1, code: 'AB12CD', connected: 2, ready: 1, notReadyNames: ['小明'] }),
    /步驟 3 · 等待席位準備：真人 2\/2 人，1\/2 人已準備。下一步：等小明按「準備開戰」；全員準備後，房主按「開始多人戰局」。/
  )
  assert.match(
    formatLobbyStage({ ...base, online: true, roomReady: true, role: 'guest', seat: 1, connected: 2, ready: 2 }),
    /步驟 4 · 全員已準備（2\/2 人）。下一步：等房主按「開始多人戰局」。/
  )
  assert.match(
    formatLobbyStage({ ...base, online: true, roomReady: true, role: 'host', seat: 0, connected: 2, ready: 2 }),
    /步驟 4 · 全員已準備（2\/2 人）。下一步：房主按「開始多人戰局」。/
  )
  assert.match(formatLobbyStage({ ...base, joining: true, code: 'AB12CD' }), /步驟 2 · 正在加入房間 AB12CD。下一步：等待房主回應，請不要重複送出挑戰。/)
  assert.match(formatLobbyStage({ ...base, started: true }), /戰局進行中。下一步：專心作戰/)
})

test('22 項：房主／訪客稱呼含席位，未知時不硬編席位', () => {
  assert.equal(roleCopy('host', 0), '你是房主')
  assert.equal(roleCopy('guest', 1), '你是訪客 · 席位 2')
  assert.equal(roleCopy('guest', null), '你是訪客')
  assert.equal(roleCopy(null, null), '')
})

test('22 項：邀請可見性只有公開／未公開兩種寫法，公開時可帶剩餘分鐘', () => {
  assert.equal(inviteVisibilityCopy(false), '邀請未公開：只有拿到房號的朋友能加入。')
  assert.equal(inviteVisibilityCopy(true), '邀請已公開：首頁看得到房號與稱呼。')
  assert.equal(
    inviteVisibilityCopy(true, 29.2),
    '邀請已公開：首頁看得到房號與稱呼，約 30 分鐘後自動下架。'
  )
})
