// v1.814（盤點 A-23）：升級條件完整顯示＋遊戲內語氣載入文案。
// 時代面板與研究卡片的條件文字由 src/v2/upgrade-requirements.ts 的純函數產生；
// 本檔驗證：資源逐項列目前量／需求量／尚缺量、超出最高時代不再列費用、
// 研究阻擋附剩餘秒數、研究多重阻擋全部列出（非 sim 的第一項阻擋而已）、
// 與 sim.ts 的成本／時代／研究時間一致、載入文案不再出現百分比與工程術語。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { RTSGame, ERAS, ERA_COST, ERA_TIME, TECHNOLOGIES, RESEARCH_TIME, RESOURCE_NAMES, BUILDING_NAMES } from '../src/v2/sim.ts'
import { formatEraRequirements, nuclearUpgradeBlockerCopy, researchBlockerSummary } from '../src/v2/upgrade-requirements.ts'

const wallets = (over = {}) => ({ food: 1000, wood: 1000, stone: 1000, metal: 1000, fuel: 1000, ...over })

test('核能升級能源不足：說明採集燃料或建風力發電站的取得方式', () => {
  const copy = nuclearUpgradeBlockerCopy('資源不足：能源還差 120。')
  assert.match(copy, /工人採集燃料礦/)
  assert.match(copy, /研發「再生能源」後建造風力發電站/)
  assert.equal(nuclearUpgradeBlockerCopy('正在升級至航空時代，請等待完成。'), '正在升級至航空時代，請等待完成。')
})
const eraResources = (next, wallet) =>
  (Object.keys(RESOURCE_NAMES)).filter(r => ERA_COST[next][r] > 0)
    .map(r => ({ name: RESOURCE_NAMES[r], current: wallet[r], required: ERA_COST[next][r] }))
const baseEra = (over = {}) => ({
  next: 1, nextName: ERAS[1], previousEraName: ERAS[0], maxEra: 4, maxEraName: ERAS[4],
  nuclearEraEnabled: true, resources: eraResources(1, wallets()), durationSeconds: ERA_TIME[1],
  researchQueue: null, eraQueue: null, gameEnded: false, ...over,
})

test('時代 1 條件齊全：資源逐項列目前量／需求量／足額、前置時代無、升級耗時、條件已齊', () => {
  const text = formatEraRequirements(baseEra())
  assert.match(text, /升至工業時代需要/)
  assert.match(text, /食物　1000 \/ 320　足額/)
  assert.match(text, /木材　1000 \/ 200　足額/)
  assert.match(text, /前置時代：無/)
  assert.match(text, /升級耗時：14 秒/)
  assert.match(text, /條件已齊，可以開始升級/)
})

test('時代 1 資源不足：逐項列還差多少，不只一句籠統失敗原因', () => {
  const text = formatEraRequirements(baseEra({ resources: eraResources(1, wallets({ food: 100, wood: 50 })) }))
  assert.match(text, /食物　100 \/ 320　還差 220/)
  assert.match(text, /木材　50 \/ 200　還差 150/)
  assert.match(text, /尚未符合升級條件/)
})

test('核能房規關閉、已到新能源時代：不再列出核能升級費用，改說已達最高時代與房規未開啟', () => {
  const text = formatEraRequirements(baseEra({
    next: 4, nextName: ERAS[4], previousEraName: ERAS[3], maxEra: 3, maxEraName: ERAS[3],
    nuclearEraEnabled: false, resources: eraResources(4, wallets()), durationSeconds: ERA_TIME[4],
  }))
  assert.match(text, /已達目前規則開放的最高時代：新能源時代。/)
  assert.match(text, /本局房規未開啟核能時代。/)
  assert.ok(!text.includes('720'), '不得再把核能費用列成可升級的條件')
  assert.ok(!text.includes('還差'), '不得再列資源行')
})

test('已達核能時代：下一級同樣只說已達最高時代，不列費用', () => {
  const text = formatEraRequirements(baseEra({ next: 5, nextName: ERAS[4], maxEra: 4, maxEraName: ERAS[4] }))
  assert.match(text, /已達目前規則開放的最高時代：核能時代。/)
  assert.ok(!text.includes('升至'))
})

test('研究佇列不阻擋升級：顯示研究會並行，同時仍列資源行', () => {
  const text = formatEraRequirements(baseEra({
    researchQueue: { name: '補給網', remainingSeconds: 6.2 },
    resources: eraResources(1, wallets({ food: 100 })),
  }))
  assert.match(text, /科技「補給網」會在時代升級期間繼續研究（約剩 7 秒）。/)
  assert.match(text, /食物　100 \/ 320　還差 220/)
  assert.match(text, /尚未符合升級條件/)
})

test('升級進行中：沿用既有進度文案（遊戲內升級進度，非載入百分比）', () => {
  const text = formatEraRequirements(baseEra({ eraQueue: { targetName: ERAS[1], remainingSeconds: 9.4, percent: 32.8 } }))
  assert.match(text, /正在升級至工業時代\n升級進度 32% · 約剩 10 秒/)
})

test('戰局已結束：阻擋原因具體，不只說條件不足', () => {
  const text = formatEraRequirements(baseEra({ gameEnded: true }))
  assert.match(text, /戰局已結束，不能升級時代。/)
  assert.match(text, /尚未符合升級條件/)
  assert.ok(!text.includes('條件已齊，可以開始升級'))
})

test('研究多重阻擋：時代、設施、每項資源缺額全部列出，而非 sim 的第一項阻擋而已', () => {
  const game = new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'lowland', 'easy', true)
  const simReason = game.researchFailureReason('strategic-nuclear-weapons', 0)
  assert.match(simReason, /需要進入核能時代/)
  assert.ok(!simReason.includes('核電廠') && !simReason.includes('資源不足'), 'sim 本來只回第一項阻擋（對照用，不改 sim）')
  const summary = researchBlockerSummary({
    requiredEraName: ERAS[4], currentEraName: ERAS[0], eraMet: false, researchQueue: null,
    facilityName: BUILDING_NAMES['nuclear-plant'], facility: 'missing',
    resources: [{ name: '食物', current: 420, required: 440 }, { name: '石材', current: 240, required: 280 }, { name: '金屬', current: 220, required: 620 }, { name: '能源', current: 0, required: 520 }],
    gameEnded: false,
  })
  assert.match(summary, /需要核能時代（目前拓荒時代）/)
  assert.match(summary, /需要先建造核電廠/)
  assert.match(summary, /食物還差 20（目前 420／需 440）/)
  assert.match(summary, /金屬還差 400（目前 220／需 620）/)
  assert.match(summary, /能源還差 520（目前 0／需 520）/)
})

test('研究設施施工中：保留狀態提示，不顯示施工百分比', () => {
  const summary = researchBlockerSummary({
    requiredEraName: ERAS[2], currentEraName: ERAS[2], eraMet: true, researchQueue: null,
    facilityName: '港口', facility: 'building',
    resources: [{ name: '木材', current: 480, required: 100 }], gameEnded: false,
  })
  assert.match(summary, /港口施工中/)
  assert.doesNotMatch(summary, /%/)
  assert.ok(!summary.includes('還差'), '資源足額時不應列缺額')
})

test('研究條件齊全：時代升級期間仍可開始研究，只有另一項研究會阻擋', () => {
  const ready = {
    requiredEraName: ERAS[1], currentEraName: ERAS[1], eraMet: true, researchQueue: null,
    facilityName: '兵營', facility: 'ready', resources: [{ name: '食物', current: 420, required: 100 }], gameEnded: false,
  }
  assert.equal(researchBlockerSummary(ready), '')
  assert.match(researchBlockerSummary({ ...ready, researchQueue: { name: '補給網', remainingSeconds: 3.4 } }), /請等待「補給網」研究完成（約剩 4 秒）/)
  assert.equal(researchBlockerSummary({ ...ready, gameEnded: true }), '戰局已結束，不能開始研究。')
})

test('與 sim 交叉檢查：條件齊全的研究在 sim 也可開始；被擋的研究摘要非空', () => {
  const game = new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'lowland', 'easy', true)
  // weapons：時代 1、兵營已完工、資源足夠（開局錢包）——先升時代再驗
  game.era[0] = 1
  assert.equal(game.researchFailureReason('weapons', 0), '')
  assert.equal(researchBlockerSummary({
    requiredEraName: ERAS[1], currentEraName: ERAS[1], eraMet: true, researchQueue: null,
    facilityName: BUILDING_NAMES.barracks, facility: 'ready',
    resources: [{ name: '食物', current: game.wallets[0].food, required: TECHNOLOGIES.weapons.cost.food }],
    gameEnded: false,
  }), '')
  // 研究進行中時，其他研究在 sim 被擋，摘要也須非空且點名該研究
  assert.equal(game.research('logistics', 0), true)
  assert.match(game.researchFailureReason('weapons', 0), /請等待/)
  assert.match(researchBlockerSummary({
    requiredEraName: ERAS[1], currentEraName: ERAS[1], eraMet: true,
    researchQueue: { name: TECHNOLOGIES.logistics.name, remainingSeconds: game.researchQueue[0].remaining },
    facilityName: BUILDING_NAMES.barracks, facility: 'ready',
    resources: [{ name: '食物', current: game.wallets[0].food, required: TECHNOLOGIES.weapons.cost.food }],
    gameEnded: false,
  }), /請等待「補給網」研究完成/)
})

test('與 sim 交叉檢查：時代成本與耗時、研究時間與 sim 數值一致', () => {
  assert.deepEqual(ERA_COST[1], { food: 320, wood: 200, stone: 0, metal: 0, fuel: 0 })
  assert.deepEqual(ERA_COST[4], { food: 720, wood: 0, stone: 260, metal: 480, fuel: 420 })
  assert.deepEqual(ERA_TIME, { 1: 14, 2: 20, 3: 26, 4: 36 })
  assert.equal(RESEARCH_TIME['strategic-nuclear-weapons'], 30)
  assert.equal(TECHNOLOGIES['giant-mech-engineering'].building, 'forge')
  assert.equal(TECHNOLOGIES['nuclear-engineering'].building, 'forge')
  assert.equal(TECHNOLOGIES['strategic-nuclear-weapons'].building, 'nuclear-plant')
})

test('載入文案遊戲內語氣：開場／首戰載入不再顯示百分比，工程術語不出現在玩家文案', async () => {
  const main = await readFile(new URL('../src/v2/main.ts', import.meta.url), 'utf8')
  const index = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.ok(!index.includes('出征準備 · 0%'), '首頁開機遮罩不得顯示百分比')
  assert.ok(!main.includes('戰備 0%'), '戰場載入遮罩不得顯示百分比')
  for (const line of main.split('\n')) {
    if (line.includes('progressTitle')) assert.ok(!line.includes('%'), `載入進度標籤不得含百分比：${line.trim().slice(0, 120)}`)
  }
  assert.ok(!main.includes('補齊戰場圖像') && !index.includes('補齊戰場圖像'))
  assert.ok(!main.includes('必要圖片') && !main.includes('件數'))
  assert.ok(!main.includes('正在載入海戰音效') && !main.includes('海戰錄音無法載入'))
  assert.ok(main.includes('正在備妥海戰音效'), '音效預載文案應為遊戲內語氣')
  assert.ok(index.includes('出征準備中'), '開機遮罩保留遊戲內語氣的準備文案')
})
