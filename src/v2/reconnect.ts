// v1.784（23 項「多人暫斷線重返戰場」）共用的純邏輯。
// 不依賴 DOM、WebSocket 或瀏覽器全域，可由 node 單元測試直接驗證。
// 連線狀態：transient（短暫中斷，仍可重連）、timed-out（本機等待／協商逾時，
// 不代表房主已完成 AI 接手）、room-ended（房間已結束，不可重連）。

export type ReconnectState = 'transient' | 'timed-out' | 'room-ended' | 'duplicate'

/** 訪客斷線後等待房主／伺服器歸隊的最長等待時間；超過即視為重連逾時。 */
export const RECONNECT_TIMEOUT_MS = 60_000
/** 與 src/v2/network.ts 的 PEER_DISCONNECT_GRACE_MS 一致：ICE 斷線後的寬限期。 */
export const RECONNECT_GRACE_MS = 20_000
/** 房主先保留離線席位供真人重連；逾時後才將該席交給 AI。 */
export const HUMAN_SEAT_TAKEOVER_GRACE_MS = 20_000
export const AUTHORITY_PERSISTENCE_CLOSE_CODE = 1013
export const AUTHORITY_PERSISTENCE_CLOSE_REASON = 'room persistence unavailable'
export const AUTHORITY_OVERSIZED_CLOSE_CODE = 1009
export const AUTHORITY_OVERSIZED_CLOSE_REASON = 'snapshot exceeds transport limit'

export const RECONNECT_STATE_COPY: Record<ReconnectState, string> = {
  transient: '網路短暫中斷，正在等待房主歸隊；戰局已暫停。',
  'timed-out': '連線重試已逾時；目前無法確認原房間的席位接手狀態。仍可按「重新連線」重試，或結束本局另開 AI 戰局。',
  'room-ended': '房間已結束，無法重返本局。可返回主畫面，或另開 AI 戰局；不會把中斷算作你的戰敗。',
  duplicate: '此席位仍在連線中，可能由另一個分頁或尚未結束的舊連線使用。請切回原分頁；若已關閉，等候連線釋放後再重試。'
}

/**
 * 依伺服器錯誤碼／訊息把連線失敗分類。回傳 null 表示無法判定，
 * 呼叫端應視為短暫中斷（transient），不要直接認定房間已結束。
 */
export function classifyRoomError(message: unknown, code?: unknown): ReconnectState | null {
  if (code === 'room-ended' || code === 'snapshot-too-large') return 'room-ended'
  if (code === 'duplicate-seat') return 'duplicate'
  if (code === 'room-full' || code === 'room-started') return 'transient'
  const text = typeof message === 'string' ? message : ''
  if (/房間不存在|房主已離開|房間已結束|房間逾時/.test(text)) return 'room-ended'
  if (/仍在連線中|重複加入|已在連線/.test(text)) return 'duplicate'
  if (/逾時|連線逾時|timeout/i.test(text)) return 'timed-out'
  return null
}

export function classifyAuthoritySocketClose(code: unknown, reason: unknown): ReconnectState | null {
  return code === AUTHORITY_PERSISTENCE_CLOSE_CODE && reason === AUTHORITY_PERSISTENCE_CLOSE_REASON || code === AUTHORITY_OVERSIZED_CLOSE_CODE && reason === AUTHORITY_OVERSIZED_CLOSE_REASON ? 'room-ended' : null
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
  const canAccept = (roundId: number, tick: number): boolean => Number.isInteger(roundId) && Number.isInteger(tick) && tick >= 0 && (roundId > lastRound || roundId === lastRound && tick >= lastTick)
  const commit = (roundId: number, tick: number): boolean => {
    if (!canAccept(roundId, tick)) return false
    if (roundId > lastRound) lastTick = -1
    lastRound = roundId
    lastTick = tick
    return true
  }
  return {
    canAccept,
    commit,
    accept(roundId: number, tick: number): boolean {
      return commit(roundId, tick)
    },
    reset() { lastRound = -1; lastTick = -1 }
  }
}

/**
 * 房主端命令去重：同一席位、同一回合、同一 requestId 的命令只執行一次，
 * 重送時直接回傳第一次的結果，避免斷線重連後命令被重複執行
 *（例如訓練兩次、扣兩次資源）。只保留最近 maxEntries 筆。
 */
export type ActionDedupResult={ok:boolean;message:string}
export type ActionDedupEntry={peerId:string;requestId:string;roundId:number;result:ActionDedupResult}
export type ActionDedupSnapshot={version:1;entries:ActionDedupEntry[]}
export type ChatRateDecision={allowed:boolean;retryAfterMs:number}
export function createChatRateLimit(maxEntries=500,maxMessages=8,windowMs=10_000,minIntervalMs=600){
  const entryLimit=Number.isInteger(maxEntries)?Math.max(1,Math.min(10_000,maxEntries)):500
  const messageLimit=Number.isInteger(maxMessages)?Math.max(1,Math.min(100,maxMessages)):8
  const window=Math.max(1000,Math.min(60_000,Number.isFinite(windowMs)?windowMs:10_000))
  const interval=Math.max(0,Math.min(window,Number.isFinite(minIntervalMs)?minIntervalMs:600))
  const recent=new Map<string,{startedAt:number;lastAt:number;count:number}>()
  return{
    consume(key:string,now:number):ChatRateDecision{
      if(typeof key!=='string'||!key||key.length>256||/[^\x20-\x7e]/.test(key)||!Number.isFinite(now))return{allowed:false,retryAfterMs:window}
      let row=recent.get(key)
      if(!row||now<row.startedAt||now-row.startedAt>=window)row={startedAt:now,lastAt:-Infinity,count:0}
      const retryAfterMs=Math.max(0,Math.ceil(Math.max(row.lastAt+interval-now,row.count>=messageLimit?row.startedAt+window-now:0)))
      if(retryAfterMs>0){recent.set(key,row);return{allowed:false,retryAfterMs}}
      row.count++;row.lastAt=now;recent.delete(key);recent.set(key,row)
      while(recent.size>entryLimit)recent.delete(recent.keys().next().value!)
      return{allowed:true,retryAfterMs:0}
    },
    clear(key?:string){if(key===undefined)recent.clear();else recent.delete(key)}
  }
}
export function createActionDedup(maxEntries = 500) {
  const limit=Number.isInteger(maxEntries)?Math.max(1,Math.min(10_000,maxEntries)):500
  const seen = new Map<string, ActionDedupEntry>()
  const key = (peerId: string, requestId: string, roundId: number) => JSON.stringify([peerId,roundId,requestId])
  const validRequestId = (requestId: string) => typeof requestId === 'string' && requestId.trim().length > 0 && requestId.length <= 128 && !/[\u0000-\u001f\u007f]/.test(requestId)
  const validPeerId=(peerId:string)=>typeof peerId==='string'&&peerId.length>0&&peerId.length<=256&&!/[\u0000-\u001f\u007f]/.test(peerId)
  const validResult=(result:unknown):result is ActionDedupResult=>!!result&&typeof result==='object'&&typeof (result as ActionDedupResult).ok==='boolean'&&typeof (result as ActionDedupResult).message==='string'&&(result as ActionDedupResult).message.length<=2048
  return {
    check(peerId: string, requestId: string, roundId: number): { ok: boolean; message: string } | null {
      if(!validPeerId(peerId))return{ok:false,message:'命令席位識別無效，未執行。'}
      if (!validRequestId(requestId)) return { ok: false, message: '命令缺少有效識別碼，未執行。' }
      if(!Number.isInteger(roundId)||roundId<0)return{ok:false,message:'命令回合識別無效，未執行。'}
      const entry=seen.get(key(peerId, requestId, roundId))
      return entry?{...entry.result}:null
    },
    remember(peerId: string, requestId: string, roundId: number, result: { ok: boolean; message: string }) {
      if (!validPeerId(peerId)||!validRequestId(requestId)||!Number.isInteger(roundId)||roundId<0||!validResult(result)) return
      const entry={peerId,requestId,roundId,result:{...result}}
      const id=key(peerId,requestId,roundId)
      seen.delete(id)
      seen.set(id,entry)
      while (seen.size > limit) seen.delete(seen.keys().next().value!)
    },
    snapshot():ActionDedupSnapshot{return{version:1,entries:[...seen.values()].map(entry=>({...entry,result:{...entry.result}}))}},
    restore(value:unknown):boolean{
      if(!value||typeof value!=='object')return false
      const snapshot=value as Partial<ActionDedupSnapshot>
      if(snapshot.version!==1||!Array.isArray(snapshot.entries)||snapshot.entries.length>limit)return false
      const restored=new Map<string,ActionDedupEntry>()
      for(const item of snapshot.entries){
        if(!item||typeof item!=='object'||!validPeerId(item.peerId)||!validRequestId(item.requestId)||!Number.isInteger(item.roundId)||item.roundId<0||!validResult(item.result))return false
        const id=key(item.peerId,item.requestId,item.roundId)
        if(restored.has(id))return false
        restored.set(id,{peerId:item.peerId,requestId:item.requestId,roundId:item.roundId,result:{...item.result}})
      }
      seen.clear()
      for(const [id,entry] of restored)seen.set(id,entry)
      return true
    },
    clear(){seen.clear()}
  }
}
