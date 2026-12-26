// v1.814（盤點 A-23「升級條件完整顯示＋遊戲內語氣載入文案」）共用的純邏輯。
// 不依賴 DOM、WebSocket 或瀏覽器全域，可由 node 單元測試直接驗證。
// 目的：時代升級與科技研究的「條件顯示」只有一種寫法，main.ts 的
// 時代面板與研究卡片共用；升級本身的數值與解鎖邏輯仍在 sim.ts，
// 本模組只決定「向玩家列出哪些條件、目前量與尚缺量」，不改任何
// 成本、時代、設施或研究時間。
// 與 25 項 opening.ts 同一做法：不 import 其他 src 模組，讓 node
// 單元測試可直接載入；時代／資源名稱與數值由呼叫端（main.ts，自
// sim.ts 匯入）傳入，兩邊一致性由 tests/upgrade-requirements.test.mjs
// 的交叉檢查測試把關。

export interface RequirementResource {
  name: string
  current: number
  required: number
}

export interface QueuedWork {
  name: string
  remainingSeconds: number
}

export interface EraRequirementInput {
  next: number
  nextName: string
  previousEraName: string
  maxEra: number
  maxEraName: string
  nuclearEraEnabled: boolean
  resources: RequirementResource[]
  durationSeconds: number
  researchQueue: QueuedWork | null
  eraQueue: { targetName: string; remainingSeconds: number; percent: number } | null
  gameEnded: boolean
}

function resourceLines(resources: RequirementResource[]): { lines: string[]; hasShortfall: boolean } {
  const lines = resources.map(resource => {
    const current = Math.floor(resource.current)
    const shortfall = Math.max(0, Math.ceil(resource.required - resource.current))
    return `${resource.name}　${current} / ${resource.required}${shortfall ? `　還差 ${shortfall}` : '　足額'}`
  })
  return { lines, hasShortfall: resources.some(resource => resource.current < resource.required) }
}

/**
 * 時代升級面板的完整條件文字（多行，以 \n 分隔，面板以 pre-line 顯示）。
 * 與舊版 eraRequirementText 相同格式：資源逐項列「目前量／需求量／尚缺量」、
 * 前置時代、其他阻擋原因、最後一行狀態。新增三處收斂：
 * (1) 超出本局最高時代時不再列出該時代的資源費用（核能房規關閉時，
 *     舊版仍把核能升級費用列成可升級的條件，與「已達最高時代」卡片矛盾）；
 * (2) 列出升級耗時（ERA_TIME，開局前玩家無從得知）；
 * (3) 研究佇列阻擋時列出研究名稱與約剩秒數（舊版只說「請等待研究完成」）。
 */
export function formatEraRequirements(input: EraRequirementInput): string {
  if (input.eraQueue) {
    return `正在升級至${input.eraQueue.targetName}\n升級進度 ${Math.floor(input.eraQueue.percent)}% · 約剩 ${Math.ceil(input.eraQueue.remainingSeconds)} 秒`
  }
  if (input.next > input.maxEra) {
    const lines = [`已達目前規則開放的最高時代：${input.maxEraName}。`]
    if (!input.nuclearEraEnabled && input.maxEra === 3) lines.push('本局房規未開啟核能時代。')
    return lines.join('\n')
  }
  const { lines, hasShortfall } = resourceLines(input.resources)
  const prerequisite = input.next > 1 ? `前置時代：${input.previousEraName}已完成` : '前置時代：無'
  const duration = `升級耗時：${input.durationSeconds} 秒`
  let otherBlocker = ''
  if (input.gameEnded) otherBlocker = '暫時不能開始：戰局已結束，不能升級時代。'
  else if (input.researchQueue) otherBlocker = `暫時不能開始：請等待「${input.researchQueue.name}」研究完成（約剩 ${Math.ceil(input.researchQueue.remainingSeconds)} 秒）後再升級時代。`
  const status = otherBlocker || hasShortfall ? '尚未符合升級條件' : '條件已齊，可以開始升級'
  return [`升至${input.nextName}需要`, ...lines, prerequisite, duration, otherBlocker, status].filter(Boolean).join('\n')
}

export interface ResearchBlockerInput {
  requiredEraName: string
  currentEraName: string
  eraMet: boolean
  eraQueue: QueuedWork | null
  /** 進行中的其他研究（不含本項自身）；沒有時為 null。 */
  researchQueue: QueuedWork | null
  facilityName: string
  facility: 'ready' | 'building' | 'missing'
  facilityProgressPercent?: number
  resources: RequirementResource[]
  gameEnded: boolean
}

/**
 * 研究卡片的阻擋原因摘要：全部未符合的條件以「 · 」串起，
 * 而非 sim.ts researchFailureReason 只回第一項阻擋。
 * 資源逐項列「還差多少（目前／需求）」，設施區分「尚未建造」與
 * 「施工中 N%」，時代列出目前時代。全部符合時回傳空字串。
 * 升級本身的判定仍在 sim.ts；本函數只做顯示。
 */
export function researchBlockerSummary(input: ResearchBlockerInput): string {
  if (input.gameEnded) return '戰局已結束，不能開始研究。'
  const parts: string[] = []
  if (!input.eraMet) parts.push(`需要${input.requiredEraName}（目前${input.currentEraName}）`)
  if (input.eraQueue) parts.push(`請等待「${input.eraQueue.name}」升級完成（約剩 ${Math.ceil(input.eraQueue.remainingSeconds)} 秒）`)
  if (input.researchQueue) parts.push(`請等待「${input.researchQueue.name}」研究完成（約剩 ${Math.ceil(input.researchQueue.remainingSeconds)} 秒）`)
  if (input.facility === 'missing') parts.push(`需要先建造${input.facilityName}`)
  else if (input.facility === 'building') parts.push(`${input.facilityName}施工中 ${Math.floor(input.facilityProgressPercent ?? 0)}%`)
  for (const resource of input.resources) {
    const shortfall = Math.max(0, Math.ceil(resource.required - resource.current))
    if (shortfall > 0) parts.push(`${resource.name}還差 ${shortfall}（目前 ${Math.floor(resource.current)}／需 ${resource.required}）`)
  }
  return parts.join(' · ')
}
