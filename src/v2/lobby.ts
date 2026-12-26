// v1.786（22 項「公開邀請建房介面」）共用的純邏輯。
// 不依賴 DOM、WebSocket 或瀏覽器全域，可由 node 單元測試直接驗證。
// 目的：建房／加入流程的「連線階段」與「下一步」只有一種寫法，
// 首頁階段列、大廳狀態列與測試共用同一份文案，不再各處手寫。

export type LobbyPhase =
  | 'idle'
  | 'joining'
  | 'conversation'
  | 'sharing'
  | 'waiting'
  | 'ready'
  | 'in-match'

export interface LobbySummaryInput {
  started: boolean
  online: boolean
  roomReady: boolean
  /** 正在傳送加入挑戰（joinAttemptPending），尚未收到房主回應。 */
  joining: boolean
  role: 'host' | 'guest' | null
  /** 房間代碼；尚未建立時為空字串。 */
  code: string
  /** 己方席位（0 起算）；未知時為 null。 */
  seat: number | null
  capacity: number
  /** 已連線的真人數（含自己）。 */
  connected: number
  /** 已按「準備開戰」的真人數。 */
  ready: number
  /** 公開邀請是否已上架。 */
  published: boolean
  /** 是否正在公開邀請洽談（尚未接受應戰）。 */
  inConversation: boolean
  /** 尚未準備的已連線玩家名稱（用於告訴房主還在等誰）。 */
  notReadyNames: string[]
}

export function roleCopy(role: 'host' | 'guest' | null, seat: number | null): string {
  if (role === 'host') return '你是房主'
  if (role === 'guest') return seat === null ? '你是訪客' : `你是訪客 · 席位 ${seat + 1}`
  return ''
}

export function lobbyPhase(input: LobbySummaryInput): LobbyPhase {
  if (input.started) return 'in-match'
  if (input.joining) return 'joining'
  if (input.inConversation && input.roomReady) return 'conversation'
  if (!input.online || !input.roomReady) return 'idle'
  if (input.role === 'host' && input.connected <= 1) return 'sharing'
  if (input.connected > 0 && input.ready >= input.connected) return 'ready'
  return 'waiting'
}

/** 邀請可見性只有兩種狀態，房號分享區與階段列共用同一行文案。 */
export function inviteVisibilityCopy(published: boolean, expiresInMinutes?: number | null): string {
  if (!published) return '邀請未公開：只有拿到房號的朋友能加入。'
  if (typeof expiresInMinutes === 'number' && Number.isFinite(expiresInMinutes) && expiresInMinutes > 0) {
    return `邀請已公開：首頁看得到房號與稱呼，約 ${Math.ceil(expiresInMinutes)} 分鐘後自動下架。`
  }
  return '邀請已公開：首頁看得到房號與稱呼。'
}

const STEP = {
  idle: '步驟 1',
  joining: '步驟 2',
  conversation: '步驟 2',
  sharing: '步驟 2',
  waiting: '步驟 3',
  ready: '步驟 4',
  'in-match': '戰局進行中'
} as const

/**
 * 一行說清現在是哪個階段、房主／席位狀態，以及下一步要做什麼。
 * 23 項的斷線文案（transient／timed-out／room-ended）不在這裡處理，
 * 斷線時仍由 src/v2/reconnect.ts 的文案與戰場選單負責。
 */
export function formatLobbyStage(input: LobbySummaryInput): string {
  const phase = lobbyPhase(input)
  const who = roleCopy(input.role, input.seat)
  const whoSuffix = who ? ` · ${who}` : ''
  switch (phase) {
    case 'in-match':
      return '戰局進行中。下一步：專心作戰；斷線時可從戰場選單重新連線。'
    case 'idle':
      return '步驟 1 · 還沒建立房間。下一步：選「建立真人房間」，或輸入朋友分享的 6 碼房號加入；也可以直接從下方公開邀請加入。'
    case 'joining':
      return `步驟 2 · 正在加入房間 ${input.code}。下一步：等待房主回應，請不要重複送出挑戰。`
    case 'conversation': {
      const seat = input.seat === null ? '' : ` · 席位 ${input.seat + 1}`
      return `步驟 2 · 邀請洽談中${seat}。下一步：先和房主聊聊，再按「接受邀請並準備」，或按「婉拒邀請並離開」。`
    }
    case 'sharing':
      if (input.role === 'guest') {
        return `步驟 2 · 已加入房間 ${input.code}${whoSuffix}。下一步：正在建立直連，可先按「準備開戰」。`
      }
      return `步驟 2 · 房間已建立，房號 ${input.code}${whoSuffix}。下一步：把房號傳給朋友，或按「公開邀請」讓首頁看得到；${inviteVisibilityCopy(input.published)}`
    case 'waiting': {
      const waiting = input.notReadyNames.length > 0
        ? `等${input.notReadyNames.join('、')}按「準備開戰」；`
        : ''
      return `步驟 3 · 等待席位準備：真人 ${input.connected}/${input.capacity} 人，${input.ready}/${input.connected} 人已準備。下一步：${waiting}全員準備後，房主按「開始多人戰局」。`
    }
    case 'ready':
      return input.role === 'guest'
        ? `步驟 4 · 全員已準備（${input.ready}/${input.connected} 人）。下一步：等房主按「開始多人戰局」。`
        : `步驟 4 · 全員已準備（${input.ready}/${input.connected} 人）。下一步：房主按「開始多人戰局」。`
    default:
      return `${STEP[phase]} · 下一步：請選擇「建立真人房間」或「加入真人房間」。`
  }
}

/**
 * 房號事前檢查：送出加入挑戰之前就攔下格式錯誤，不要等訊號服務
 * 回錯誤才讓玩家猜。房號一律轉大寫；回傳的 code 可直接拿去加入。
 */
export function validateRoomCode(raw: unknown):
  | { ok: true; code: string }
  | { ok: false; message: string } {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return { ok: false, message: '請先輸入房間代碼。' }
  }
  const code = raw.trim().toUpperCase()
  if (code.length !== 6) {
    return { ok: false, message: `房間代碼是 6 碼英數，你目前輸入了 ${code.length} 碼，請確認朋友分享的代碼是否完整。` }
  }
  if (/[^A-Z0-9]/.test(code)) {
    return { ok: false, message: '房間代碼只能是 6 碼英數，請確認是否多打了符號或空格。' }
  }
  return { ok: true, code }
}
