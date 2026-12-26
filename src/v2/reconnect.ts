// v1.784（23 項「多人暫斷線重返戰場」）共用的純邏輯。
// 不依賴 DOM、WebSocket 或瀏覽器全域，可由 node 單元測試直接驗證。
// 三種斷線狀態：transient（短暫中斷，仍可重連）、timed-out（重連逾時，
// 空席已由 AI 接手）、room-ended（房間已結束，不可重連）。

export type ReconnectState = 'transient' | 'timed-out' | 'room-ended' | 'duplicate'

/** 訪客斷線後等待房主／伺服器歸隊的最長等待時間；超過即視為重連逾時。 */
export const RECONNECT_TIMEOUT_MS = 60_000
/** 與 src/v2/network.ts 的 PEER_DISCONNECT_GRACE_MS 一致：ICE 斷線後的寬限期。 */
export const RECONNECT_GRACE_MS = 20_000

export const RECONNECT_STATE_COPY: Record<ReconnectState, string> = {
  transient: '網路短暫中斷，正在等待房主歸隊；戰局已暫停。',
  'timed-out': '重連逾時：等待已超過 60 秒，空席已由 AI 接手。可結束本局另開 AI 戰局。',
  'room-ended': '房間已結束，無法重返本局。可返回主畫面，或另開 AI 戰局；不會把中斷算作你的戰敗。',
  duplicate: '此席位仍在連線中，請勿重複加入。'
}

/**
 * 依伺服器錯誤碼／訊息把連線失敗分類。回傳 null 表示無法判定，
 * 呼叫端應視為短暫中斷（transient），不要直接認定房間已結束。
 */
export function classifyRoomError(message: unknown, code?: unknown): ReconnectState | null {
  if (code === 'room-ended') return 'room-ended'
  if (code === 'duplicate-seat') return 'duplicate'
  if (code === 'room-full' || code === 'room-started') return 'transient'
  const text = typeof message === 'string' ? message : ''
  if (/房間不存在|房主已離開|房間已結束|房間逾時/.test(text)) return 'room-ended'
  if (/仍在連線中|重複加入|已在連線/.test(text)) return 'duplicate'
  if (/逾時|連線逾時|timeout/i.test(text)) return 'timed-out'
  return null
}

export function reconnectTimedOut(startedAt: number, now = Date.now(), timeoutMs = RECONNECT_TIMEOUT_MS): boolean {
  return Number.isFinite(startedAt) && startedAt > 0 && now - startedAt > timeoutMs
}

/**
 * 拒絕舊快照覆寫新局：同一回合內只接受 tick 單調不減的快照；
 * 回合 ID 變大時（再戰／新局）才重置 tick 基準。
 * tick 不是有限整數時一律拒絕，避免損毀的快照覆寫戰局。
 */
export function createSnapshotGuard() {
  let lastRound = -1
  let lastTick = -1
  return {
    accept(roundId: number, tick: number): boolean {
      if (!Number.isInteger(roundId) || !Number.isInteger(tick) || tick < 0) return false
      if (roundId > lastRound) { lastRound = roundId; lastTick = tick; return true }
      if (roundId === lastRound && tick >= lastTick) { lastTick = tick; return true }
      return false
    },
    reset() { lastRound = -1; lastTick = -1 }
  }
}

/**
 * 房主端命令去重：同一席位、同一回合、同一 requestId 的命令只執行一次，
 * 重送時直接回傳第一次的結果，避免斷線重連後命令被重複執行
 *（例如訓練兩次、扣兩次資源）。只保留最近 maxEntries 筆。
 */
export function createActionDedup(maxEntries = 500) {
  const seen = new Map<string, { ok: boolean; message: string }>()
  const key = (peerId: string, requestId: string, roundId: number) => `${peerId}|${roundId}|${requestId}`
  return {
    check(peerId: string, requestId: string, roundId: number): { ok: boolean; message: string } | null {
      if (!requestId) return null
      return seen.get(key(peerId, requestId, roundId)) ?? null
    },
    remember(peerId: string, requestId: string, roundId: number, result: { ok: boolean; message: string }) {
      if (!requestId) return
      seen.set(key(peerId, requestId, roundId), result)
      while (seen.size > maxEntries) seen.delete(seen.keys().next().value!)
    }
  }
}
