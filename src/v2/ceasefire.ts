// v1.787（26 項「多人一致停戰」）共用的純邏輯。
// 不依賴 DOM、WebSocket 或瀏覽器全域，可由 node 單元測試直接驗證，
// 與 23 項的 reconnect.ts、22 項的 lobby.ts 同一做法。
// 權威端（P2P 房主瀏覽器模擬，或 Node／Cloudflare 權威伺服器）是唯一
// 能把提議變成停戰的一方；客戶端只提議／投票，絕不自行啟動停戰。
// 模擬層（src/v2/sim.ts）只認確定性的 tick 區間：startTick／endTick，
// 停戰期間 damage() 與核爆都不造成傷害，核打擊倒數凍結，到 tick 即恢復。

/** 模擬每秒 20 tick（src/v2/sim.ts 的 update 以 0.05 秒推進一 tick）。 */
export const CEASEFIRE_TICKS_PER_SECOND = 20
/** 可設定的停戰秒數（玩家在戰場選單的下拉選單選用）。 */
export const CEASEFIRE_DURATIONS = [30, 60, 120, 300] as const
export type CeasefireDuration = (typeof CEASEFIRE_DURATIONS)[number]
export const CEASEFIRE_DEFAULT_SECONDS: CeasefireDuration = 60
/** 提議無人回覆多久後自動撤回（與再戰提議的 30 秒同一做法）。 */
export const CEASEFIRE_PROPOSAL_TIMEOUT_MS = 30_000

export function isValidCeasefireDuration(value: unknown): value is CeasefireDuration {
  return typeof value === 'number' && Number.isInteger(value) &&
    (CEASEFIRE_DURATIONS as readonly number[]).includes(value)
}

export function normalizeCeasefireDuration(value: unknown): CeasefireDuration {
  return isValidCeasefireDuration(value) ? value : CEASEFIRE_DEFAULT_SECONDS
}

export function ceasefireEndTick(startTick: number, durationSeconds: number): number {
  return startTick + Math.max(0, Math.trunc(durationSeconds)) * CEASEFIRE_TICKS_PER_SECOND
}

export function ceasefireRemainingSeconds(startTick: number, endTick: number, currentTick: number): number {
  if (!Number.isInteger(startTick) || !Number.isInteger(endTick) || !Number.isInteger(currentTick)) return 0
  return Math.max(0, Math.ceil((endTick - currentTick) / CEASEFIRE_TICKS_PER_SECOND))
}

/** 席位（與 src/v2/sim.ts 的 Team 同一聯集；ceasefire.ts 不 import sim.ts 以免 Node 測試解析問題）。 */
export type CeasefireTeam = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7

export type CeasefireProposalStatus = 'pending' | 'unanimous' | 'declined' | 'cancelled'

export interface CeasefireProposal {
  id: string
  roundId: number
  proposer: CeasefireTeam
  durationSeconds: CeasefireDuration
  /** 仍在局內的真人席位（已排序，不含 AI 接手的空席）。 */
  electorate: CeasefireTeam[]
  /** 已同意的席位（提議者建立時即已同意）。 */
  votes: CeasefireTeam[]
  status: 'pending' | 'declined' | 'cancelled'
  createdAt: number
}

export function createCeasefireProposal(input: {
  id: unknown
  roundId: unknown
  proposer: unknown
  durationSeconds: unknown
  electorate: unknown
  now?: number
}): { ok: true; proposal: CeasefireProposal } | { ok: false; message: string } {
  if (typeof input.id !== 'string' || input.id.length === 0 || input.id.length > 128) {
    return { ok: false, message: '停戰提議缺少有效的提議編號。' }
  }
  if (!Number.isInteger(input.roundId) || (input.roundId as number) < 0) {
    return { ok: false, message: '停戰提議的回合編號無效。' }
  }
  if (!Number.isInteger(input.proposer) || (input.proposer as number) < 0 || (input.proposer as number) > 7) {
    return { ok: false, message: '停戰提議者席位無效。' }
  }
  if (!isValidCeasefireDuration(input.durationSeconds)) {
    return { ok: false, message: '停戰秒數只能選 30、60、120 或 300 秒。' }
  }
  if (!Array.isArray(input.electorate) || input.electorate.length < 2 || input.electorate.length > 8 ||
    input.electorate.some(team => !Number.isInteger(team) || team < 0 || team > 7) ||
    new Set(input.electorate).size !== input.electorate.length) {
    return { ok: false, message: '停戰需要至少兩名仍在局內的真人玩家。' }
  }
  if (!input.electorate.includes(input.proposer as number)) {
    return { ok: false, message: '停戰提議者必須是仍在局內的玩家。' }
  }
  return {
    ok: true,
    proposal: {
      id: input.id,
      roundId: input.roundId as number,
      proposer: input.proposer as CeasefireTeam,
      durationSeconds: input.durationSeconds,
      electorate: [...input.electorate].sort((a, b) => a - b) as CeasefireTeam[],
      votes: [input.proposer as CeasefireTeam],
      status: 'pending',
      createdAt: typeof input.now === 'number' && Number.isFinite(input.now) ? input.now : Date.now()
    }
  }
}

/**
 * 記錄一票。回傳 unanimous 時權威端即可用確定性 tick 啟動停戰；
 * 任何一人拒絕，提議即告吹（不是等其他人投完）。
 * 重複投票、非選民投票、已結案的提議都不改變狀態。
 */
export function voteCeasefire(proposal: CeasefireProposal, team: unknown, yes: unknown):
  { status: 'pending' | 'unanimous' | 'declined' | 'cancelled'; message: string } {
  if (proposal.status !== 'pending') return { status: proposal.status === 'declined' ? 'declined' : 'cancelled', message: '停戰提議已結案。' }
  if (!Number.isInteger(team) || !proposal.electorate.includes(team as CeasefireTeam)) {
    return { status: 'pending', message: '你不是本次停戰提議的投票者。' }
  }
  if (yes !== true) {
    proposal.status = 'declined'
    return { status: 'declined', message: `玩家 ${Number(team) + 1} 婉拒停戰；戰局繼續。` }
  }
  if (!proposal.votes.includes(team as CeasefireTeam)) proposal.votes.push(team as CeasefireTeam)
  proposal.votes.sort((a, b) => a - b)
  if (proposal.votes.length >= proposal.electorate.length) return { status: 'unanimous', message: '全員同意停戰。' }
  return { status: 'pending', message: `等待停戰確認 ${proposal.votes.length}/${proposal.electorate.length}` }
}

export function cancelCeasefireProposal(proposal: CeasefireProposal, reason: string): void {
  if (proposal.status === 'pending') proposal.status = 'cancelled'
  void reason
}

export function ceasefireProposalExpired(proposal: CeasefireProposal, now = Date.now(), timeoutMs = CEASEFIRE_PROPOSAL_TIMEOUT_MS): boolean {
  return proposal.status === 'pending' && Number.isFinite(proposal.createdAt) &&
    proposal.createdAt > 0 && now - proposal.createdAt > timeoutMs
}

/**
 * 提議進行中有人離線／投降：選民不再是「仍在局內」的原班人馬，
 * 提議作廢而不是改由少數人決定。已生效的停戰不受影響——
 * 它是模擬層的確定性 tick 區間，斷線者重連後由快照還原剩餘秒數。
 */
export function ceasefireProposalAfterMemberLeft(proposal: CeasefireProposal, team: number): boolean {
  if (proposal.status !== 'pending') return false
  if (!proposal.electorate.includes(team as CeasefireTeam)) return false
  proposal.status = 'cancelled'
  return true
}

export function ceasefireProposalCopy(proposal: CeasefireProposal): string {
  return `停戰提議：${proposal.durationSeconds} 秒，等待確認 ${proposal.votes.length}/${proposal.electorate.length}`
}

export function ceasefireActiveCopy(durationSeconds: number, remainingSeconds: number): string {
  return `停戰中 · 剩餘 ${remainingSeconds} 秒（共 ${durationSeconds} 秒）：期間不能造成傷害或摧毀建築，但可以移動、採集、生產與聊天；到時自動恢復交戰。`
}
