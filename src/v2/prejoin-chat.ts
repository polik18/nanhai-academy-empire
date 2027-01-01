// v1.813（A-22「公開邀戰聊天室」，計畫 v1.754-13、v1.769、v1.776⑧）共用的純邏輯。
// 不依賴 DOM、WebSocket 或瀏覽器全域，可由 node 單元測試直接驗證。
// 目的：公開邀請的「加入前先聊」只有一種寫法——訪客在佔席位之前先經訊號
// 服務與房主洽談，接受後才真正加入；房間身分（洽談中／已接受）與逾時規則
// 由客戶端與訊號端共用同一份定義，不再各處手寫。

/** 洽談訊息與房間文字聊天同一上限（240 字）。 */
export const PREJOIN_CHAT_MAX_TEXT = 240
/** 洽談顯示名稱與房間聊天同一上限（16 字），沿用開局稱呼規則。 */
export const PREJOIN_CHAT_MAX_NICKNAME = 16
export const PREJOIN_CHAT_MAX_MESSAGE_ID = 128
/** 洽談逾時：5 分鐘沒有任何一方傳訊息，雙方各自結束洽談（v1.754-6 要求定義逾時）。 */
export const PREJOIN_CHAT_TIMEOUT_MS = 5 * 60 * 1000
/** 一間房同時只接受一位洽談訪客：房主一次只和一方談，談完下一位才能進來。 */
export const PREJOIN_CHAT_MAX_VISITORS_PER_ROOM = 1
/** 洽談記錄保留上限，與房間聊天記錄同一上限（60 則）。 */
export const PREJOIN_CHAT_MAX_MESSAGES = 60

export type PreJoinChatRole = 'host' | 'visitor'
export type PreJoinChatPhase = 'idle' | 'opening' | 'active' | 'ended'
export type PreJoinChatEndReason =
  | 'accepted'
  | 'declined'
  | 'ended-by-host'
  | 'visitor-left'
  | 'host-left'
  | 'room-ended'
  | 'room-started'
  | 'busy'
  | 'unknown-room'
  | 'timeout'
  | 'error'

export interface PreJoinChatState {
  phase: PreJoinChatPhase
  role: PreJoinChatRole | null
  /** 房間代碼；尚未開啟洽談時為空字串。 */
  code: string
  /** 訊號端配發的訪客編號（v1、v2…）；房主端收到訪客訊息後才知道。 */
  visitorId: string | null
  /** 對方顯示的稱呼（房主看到訪客、訪客看到房主）。 */
  peerNickname: string
  /** 最近一次收發訊息的時間（Date.now()）；逾時由此起算。 */
  lastActivityAt: number
  endReason: PreJoinChatEndReason | null
  endMessage: string
}

export function createPreJoinChatState(): PreJoinChatState {
  return { phase: 'idle', role: null, code: '', visitorId: null, peerNickname: '', lastActivityAt: 0, endReason: null, endMessage: '' }
}

/** 顯示名稱與開局稱呼同一規則：去角括號、去控制字元、最多 16 字，空白時顯示「玩家」。 */
export function sanitizePreJoinNickname(raw: unknown): string {
  if (typeof raw !== 'string') return '玩家'
  const clean = raw.replace(/[<>]/g, '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, PREJOIN_CHAT_MAX_NICKNAME)
  return clean || '玩家'
}

/** 洽談訊息內文：去前後空白、最多 240 字；空白視為無訊息。 */
export function sanitizePreJoinText(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw.trim().slice(0, PREJOIN_CHAT_MAX_TEXT)
}

export function isValidPreJoinMessageId(value: unknown): boolean {
  return typeof value === 'string' && value.length >= 1 && value.length <= PREJOIN_CHAT_MAX_MESSAGE_ID
}

/** 訊號端配發的訪客編號格式（v 加正整數）。 */
export function isValidPreJoinVisitorId(value: unknown): boolean {
  return typeof value === 'string' && /^v[1-9][0-9]*$/.test(value)
}

/**
 * 洽談開啟（訪客送出第一則訊號後收到 opened，或房主收到第一位訪客時）。
 * 只有 idle／opening 能進入 active；已結束的洽談不會被舊訊息復活。
 */
export function preJoinChatOpened(state: PreJoinChatState, input: { role: PreJoinChatRole; code: string; visitorId: string; peerNickname: string; now: number }): PreJoinChatState {
  if (state.phase === 'ended') return state
  if (!isValidPreJoinVisitorId(input.visitorId)) return state
  return { phase: 'active', role: input.role, code: input.code.toUpperCase().trim(), visitorId: input.visitorId, peerNickname: sanitizePreJoinNickname(input.peerNickname), lastActivityAt: input.now, endReason: null, endMessage: '' }
}

/** 洽談進行中標記活動（收發訊息都算），逾時計時重新起算；非 active 不變。 */
export function preJoinChatNoteActivity(state: PreJoinChatState, now: number): PreJoinChatState {
  if (state.phase !== 'active') return state
  return { ...state, lastActivityAt: now }
}

/** 洽談是否已逾時：active 且自上次活動起超過 5 分鐘。 */
export function preJoinChatExpired(state: PreJoinChatState, now: number): boolean {
  return state.phase === 'active' && state.lastActivityAt > 0 && now - state.lastActivityAt >= PREJOIN_CHAT_TIMEOUT_MS
}

/** 洽談結束：active／opening 才能結束；idle 直接結束也無妨，ended 保持原原因。 */
export function preJoinChatEnd(state: PreJoinChatState, reason: PreJoinChatEndReason, message = ''): PreJoinChatState {
  if (state.phase === 'ended') return state
  return { ...state, phase: 'ended', endReason: reason, endMessage: message || preJoinChatEndCopy(reason) }
}

/** 各結束原因的玩家可見文案（不揭露技術細節）。 */
export function preJoinChatEndCopy(reason: PreJoinChatEndReason): string {
  switch (reason) {
    case 'accepted': return '已接受邀請，正在加入房間。'
    case 'declined': return '已離開洽談，可重新選擇對手。'
    case 'ended-by-host': return '房主已結束洽談。'
    case 'visitor-left': return '對方已離開洽談。'
    case 'host-left': return '房主已離開，洽談已結束。'
    case 'room-ended': return '房間已結束，洽談已結束。'
    case 'room-started': return '戰局已開始，無法洽談。'
    case 'busy': return '房主正在與另一位玩家洽談，請稍後再試。'
    case 'unknown-room': return '房間不存在或房主已離開。'
    case 'timeout': return '洽談逾時已結束（5 分鐘沒有訊息）。'
    case 'error': return '洽談連線發生問題，已結束。'
    default: return '洽談已結束。'
  }
}

/**
 * 洽談面板在戰鬥畫面是否應自動消失（只留下房間聊天室，不擋戰場）。
 * - 真人對局／單人戰局開始（battleStarting 且非 AI 等候局）：一律消失，
 *   進行中的洽談由呼叫端先結束；已結束、只剩「關閉」的面板也一起消失。
 * - 房主公開邀請等待中先打 AI 的等候局：進行中的洽談保留，房主還要回覆、
 *   訪客還要按「接受邀請並加入」；已結束的面板則消失，不留在戰場上。
 * - 戰鬥進行中（started 且非 AI 等候局）：不准再彈出；AI 等候局與大廳照常顯示。
 */
export function preJoinChatShouldHideForBattle(input: { started: boolean; matchmakingAiGame: boolean; phase: PreJoinChatPhase; battleStarting?: boolean }): boolean {
  if (input.battleStarting) return !(input.matchmakingAiGame && input.phase === 'active')
  return input.started && !input.matchmakingAiGame
}
