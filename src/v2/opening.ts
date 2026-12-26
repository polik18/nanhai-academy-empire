// v1.791（25 項「開局稱呼／公開邀戰與素材排程」）共用的純邏輯。
// 不依賴 DOM、WebSocket 或瀏覽器全域，可由 node 單元測試直接驗證。
// 目的：開局稱呼與是否公開邀戰的判斷只有一種寫法，首頁開局區、
// 公開邀請按鈕與測試共用；公開邀請的顯示名稱只有一個來源（開局稱呼），
// 不再由首頁暱稱欄與房號分享區的邀請暱稱欄各自寫一套。
// 可公開辨識的名稱沿用 24 項 public-record.ts 的規則（「玩家」等
// 佔位名一律視為匿名），不另立一套佔位名清單；背景素材分批的
// 勢力去重與順序也在此集中定義，main.ts 只負責按此排程啟動載入。

// 與 23／24／26 項的純邏輯模組同一做法：不 import 其他 src 模組，
// 讓 node 單元測試可直接載入（TS 專案未開 allowImportingTsExtensions，
// 無副檔名的跨模組 import 在 node 測試下無法解析）。
// 可公開辨識名稱的規則與 24 項 public-record.ts 相同（三組佔位名
// 寫法），勢力清單與 sim.ts 的 FACTIONS 相同；兩處一致性由
// tests/opening.test.mjs 的交叉檢查測試把關，改一處忘一處會失敗。

/** 與 sim.ts 的 FACTIONS 鍵相同：健國、國語時小、國語實幼。 */
const FACTION_IDS = ['jianguo', 'guoyu', 'shiyou'] as const
type Faction = (typeof FACTION_IDS)[number]

const AI_PLACEHOLDER = /^AI（席位 [1-9]\d*）$/
const GENERIC_PLAYER = /^玩家( \d+)?$/
const ANONYMOUS_PREFIX = /^匿名/

/** 與 public-record.ts 的 isIdentifiableName 相同規則：非空白且不是系統佔位名。 */
function isIdentifiableName(name: unknown): boolean {
  if (typeof name !== 'string') return false
  const clean = name.trim()
  if (!clean) return false
  if (GENERIC_PLAYER.test(clean)) return false
  if (ANONYMOUS_PREFIX.test(clean)) return false
  if (AI_PLACEHOLDER.test(clean)) return false
  return true
}

/** 開局稱呼：去頭尾空白、去角括號、最多 16 字；未填回傳空字串（不代入「玩家」）。 */
export function normalizeOpeningNickname(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw.trim().replace(/[<>]/g, '').slice(0, 16)
}

export interface OpeningChoice {
  /** 已正規化的開局稱呼；未填為空字串，戰場上仍顯示「玩家」。 */
  nickname: string
  /** 是否公開邀戰：建立房間後自動公開邀請。 */
  wantsPublicInvite: boolean
}

export function validateOpeningChoice(input: { nickname: unknown; wantsPublicInvite: unknown }):
  | { ok: true; choice: OpeningChoice }
  | { ok: false; message: string } {
  const nickname = normalizeOpeningNickname(input.nickname)
  const wantsPublicInvite = input.wantsPublicInvite === true
  if (wantsPublicInvite && !isIdentifiableName(nickname)) {
    return {
      ok: false,
      message: '公開邀戰需要一個能認出你的稱呼：請先填寫稱呼，不能留空，也不能用「玩家」這類預設稱呼；公開後首頁會顯示這個稱呼。'
    }
  }
  return { ok: true, choice: { nickname, wantsPublicInvite } }
}

/**
 * v1.815（盤點 A-24）：戰局進行中才按「公開邀請」的驗證，與開局前
 * 公開邀請按鈕同一規則、同一拒絕文案。顯示名稱來源與開局前一致：
 * 開局稱呼優先，舊邀請暱稱欄只在開局稱呼不可辨識時沿用；兩者都
 * 不可辨識時拒絕，呼叫端不得建房、不得代入「玩家」或「匿名房主」
 * 上架。戰局中按鈕無法再回首頁填稱呼，拒絕時由呼叫端以 status／
 * toast 說明原因，玩家須離開戰局回首頁填寫稱呼後再公開。
 */
export function validateMidMatchInvite(input: { nickname: unknown; legacyInviteNickname?: unknown }):
  | { ok: true; displayName: string }
  | { ok: false; message: string } {
  const displayName = resolveInviteDisplayName(input.nickname, input.legacyInviteNickname)
  if (!isIdentifiableName(displayName)) {
    return {
      ok: false,
      message: '公開邀戰需要一個能認出你的稱呼：請先填寫稱呼，不能留空，也不能用「玩家」這類預設稱呼；公開後首頁會顯示這個稱呼。'
    }
  }
  return { ok: true, displayName }
}

/** 開局選擇一行文案：稱呼＋是否公開邀戰，不含工程術語或背景載入進度。 */
export function openingChoiceCopy(choice: OpeningChoice): string {
  const name = choice.nickname ? `稱呼：${choice.nickname}` : '稱呼：未填（戰場上顯示「玩家」）'
  const invite = choice.wantsPublicInvite
    ? '公開邀戰：建立房間後自動公開，首頁看得到房號與稱呼'
    : '公開邀戰：不公開，只和拿到房號的朋友玩'
  return `${name} · ${invite}`
}

/**
 * 公開邀請顯示名稱只有一個來源：開局稱呼。房號分享區舊的邀請
 * 暱稱欄若另填了可辨識名稱才沿用，否則忽略；兩者都不可辨識時
 * 回傳空字串（呼叫端不得代入「匿名房主」之類的佔位名公開）。
 */
export function resolveInviteDisplayName(openingNickname: unknown, legacyInviteNickname?: unknown): string {
  const primary = normalizeOpeningNickname(openingNickname)
  if (isIdentifiableName(primary)) return primary
  const legacy = normalizeOpeningNickname(legacyInviteNickname)
  if (isIdentifiableName(legacy)) return legacy
  return ''
}

/** 參戰勢力去重：只保留 FACTIONS 有的勢力、依首次出現順序；全數無效時回傳 ['jianguo']。 */
export function dedupeMatchFactions(factions: readonly unknown[]): Faction[] {
  const seen = new Set<Faction>()
  const out: Faction[] = []
  for (const faction of factions) {
    if (typeof faction !== 'string' || !(FACTION_IDS as readonly string[]).includes(faction) || seen.has(faction as Faction)) continue
    seen.add(faction as Faction)
    out.push(faction as Faction)
  }
  return out.length ? out : ['jianguo']
}

/** 尚未在背景載入過單位圖的參戰勢力：背景單位圖只補沒載過的，不重複請求同一勢力。 */
export function missingBackgroundFactions(loaded: readonly Faction[], wanted: readonly Faction[]): Faction[] {
  const have = new Set(loaded)
  return dedupeMatchFactions(wanted).filter(faction => !have.has(faction))
}

/** 背景分批載入的固定順序：海空圖 → 本局勢力單位圖 → 核能（只在規則開啟時） → 世界／時代圖。 */
export const BACKGROUND_BATCH_ORDER = ['sea-air', 'units', 'nuclear', 'world'] as const
export type BackgroundBatch = (typeof BACKGROUND_BATCH_ORDER)[number]

export function backgroundBatches(nuclearEraEnabled: boolean): BackgroundBatch[] {
  return nuclearEraEnabled
    ? [...BACKGROUND_BATCH_ORDER]
    : BACKGROUND_BATCH_ORDER.filter(batch => batch !== 'nuclear')
}
