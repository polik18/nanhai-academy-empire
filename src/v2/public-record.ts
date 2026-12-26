// v1.790（24 項「匿名對戰不公開留紀錄」）共用的純邏輯。
// 不依賴 DOM、WebSocket 或瀏覽器全域，可由 node 單元測試直接驗證。
// 目的：公開戰績（南海風雲錄）整場可公開性的判斷只有一種寫法，
// 房主客端（送出前）與訊號 Worker（寫入前）共用同一規則：
// 只有「每名真人參賽者都有可公開辨識的名稱、且明確同意公開」時，
// 整場才可加入公開戰績；任一真人匿名或未同意，整場都不送出，
// 不以佔位名、城市或匿名席位資料代替。
// 註：AI 補位席位不是參賽者，不參與同意判斷；城市仍依既有
// 「同意顯示城市」選項逐席決定，不在本模組處理。

export interface PublicRecordSeat {
  /** 該席位在公開戰績裡的顯示名稱（客端為 game.playerNames，Worker 為 record-match 酬載）。 */
  name: string
  /** 是否為真人席位；AI 補位席位不參與同意判斷。 */
  isHuman: boolean
  /** 該席位是否明確同意公開戰績：房主須公開過邀請，訪客須在邀請公開時加入。 */
  consented: boolean
}

const AI_PLACEHOLDER = /^AI（席位 [1-9]\d*）$/
const GENERIC_PLAYER = /^玩家( \d+)?$/
const ANONYMOUS_PREFIX = /^匿名/

/** AI 補位席位在戰績酬載裡的佔位寫法。 */
export function isAiPlaceholderName(name: unknown): boolean {
  return typeof name === 'string' && AI_PLACEHOLDER.test(name.trim())
}

/**
 * 可公開辨識的名稱：非空白、不是系統佔位名。
 * 「玩家」「玩家 N」是未填暱稱的預設值，「匿名…」是伺服器／客端對
 * 空白名稱的代稱，「AI（席位 N）」是補位席位佔位，三者都不是
 * 玩家提供的可公開辨識名稱；玩家若真的把暱稱取成這些字樣，
 * 為防洩漏一律視為匿名（不記錄整場），不另作例外。
 */
export function isIdentifiableName(name: unknown): boolean {
  if (typeof name !== 'string') return false
  const clean = name.trim()
  if (!clean) return false
  if (GENERIC_PLAYER.test(clean)) return false
  if (ANONYMOUS_PREFIX.test(clean)) return false
  if (AI_PLACEHOLDER.test(clean)) return false
  return true
}

/**
 * 整場是否可加入公開戰績。判斷是整場一致的：須至少兩名真人，
 * 且每名真人都有可公開辨識的名稱並明確同意公開；任一條件不符，
 * 整場都不送出，不改為只記錄其中同意的玩家。
 */
export function assessPublicRecord(seats: PublicRecordSeat[]): { recordable: boolean; reason: string } {
  const humans = seats.filter(seat => seat.isHuman)
  if (humans.length < 2) return { recordable: false, reason: '公開戰績至少需要兩名真人參賽者' }
  if (humans.some(seat => !isIdentifiableName(seat.name))) {
    return { recordable: false, reason: '有參賽者未提供可公開辨識的名稱（匿名參賽），整場不加入公開戰績' }
  }
  if (humans.some(seat => !seat.consented)) {
    return { recordable: false, reason: '有參賽者未明確同意公開戰績，整場不加入公開戰績' }
  }
  return { recordable: true, reason: '' }
}
