// 困難 AI 克制兵種擴張（盤點 A-19，v1.767）：困難 AI 依可見敵軍兵種與
// 陣營克制，以需求比例 1.7、單一兵種上限 7 補反制兵；敵機對應防空車
// 上限 8；騎兵近襲沿用上限 7；仍依存活／排隊兵力、可用兵營與既有資源
// 判斷，不產生免費單位；其他難度與多人規則不變。
// 關鍵修復：舊的 score>.6 門檻（score=counterValue-count*.7）會在需求
// 目標之前先截斷擴編——10 名遠處騎兵只補 3 名步兵（目標 5）、6 名步兵
// 只補 3 名弓兵（目標 4）、2 名遠處騎兵完全不補（目標 1）。擴編與否
// 改為只看有沒有克制關係（counterValue>0），再由 target 決定補到幾名；
// score 仍留作反制兵種排序依據。無克制關係的威脅（如巨神兵）仍不生產。
import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame } from '../src/v2/sim.ts'

const makeGame = (difficulty = 'hard') => {
  const game = new RTSGame('jianguo', 'guoyu', true, 2, [1], undefined, 'lowland', difficulty, false)
  const hq = game.buildings.find(b => b.team === 1 && b.type === 'hq')
  game.units = []
  for (const r of ['food', 'wood', 'stone', 'metal', 'fuel']) game.wallets[1][r] = 99999
  // 10 座民居把人口上限抬到 100，避免訓練被人口擋住
  for (let i = 0; i < 10; i++) game.spawnBuilding(1, 'house', hq.x + 300 + (i % 5) * 90, hq.y + 300 + Math.floor(i / 5) * 90, true)
  return { game, hq }
}
const committed = (game, types) =>
  game.units.filter(u => u.team === 1 && types.includes(u.type)).length +
  game.buildings.filter(b => b.team === 1).reduce((n, b) => n + b.queue.filter(q => types.includes(q.type)).length, 0)
const aiTurns = (game, n) => { for (let i = 0; i < n; i++) game.aiTurn(1) }
const fill = (game, hq, type, n) => { for (let i = 0; i < n; i++) game.spawnUnit(1, type, hq.x + 100, hq.y + i * 5) }
// 遠處威脅需前方觀察機提供視野（主城視野 380 不及 800 外），同時距主城
// 超過 520、不觸發騎兵近襲繞道，才能單獨測 score 門檻的修復效果
const farThreat = (game, hq, type, n) => {
  game.spawnUnit(1, 'aircraft', hq.x - 750, hq.y)
  for (let i = 0; i < n; i++) game.spawnUnit(0, type, hq.x - 800, hq.y - 60 + i * 25)
}
const nearThreat = (game, hq, type, n, dx = -200) => {
  for (let i = 0; i < n; i++) game.spawnUnit(0, type, hq.x + dx, hq.y - 60 + i * 25)
}

test('困難 AI 10 名遠處騎兵應補步兵至 5 名（目標＝ceil(10×0.25×1.7)）', () => {
  const { game, hq } = makeGame('hard')
  fill(game, hq, 'archer', 24) // 壓住一般步兵／弓兵線，只剩反制分支會訓步兵
  farThreat(game, hq, 'cavalry', 10)
  aiTurns(game, 20)
  assert.equal(committed(game, ['infantry']), 5, '修復前 score 門檻只補到 3 名')
})

test('困難 AI 6 名步兵應補弓兵至 4 名（目標＝ceil(6×0.35×1.7)）', () => {
  const { game, hq } = makeGame('hard')
  fill(game, hq, 'infantry', 24)
  nearThreat(game, hq, 'infantry', 6)
  aiTurns(game, 20)
  assert.equal(committed(game, ['archer']), 4, '修復前 score 門檻只補到 3 名')
})

test('困難 AI 3 名遠處騎兵應補步兵至 2 名（目標＝ceil(3×0.25×1.7)）', () => {
  const { game, hq } = makeGame('hard')
  fill(game, hq, 'archer', 24)
  farThreat(game, hq, 'cavalry', 3)
  aiTurns(game, 20)
  assert.equal(committed(game, ['infantry']), 2, '修復前 score 門檻只補到 1 名')
})

test('困難 AI 2 名遠處騎兵應補 1 名步兵（目標＝max(1,ceil(2×0.25×1.7))）', () => {
  const { game, hq } = makeGame('hard')
  fill(game, hq, 'archer', 24)
  farThreat(game, hq, 'cavalry', 2)
  aiTurns(game, 20)
  assert.equal(committed(game, ['infantry']), 1, '修復前 score 0.5 未過 0.6 門檻，完全不補')
})

test('困難 AI 20 名騎兵應補步兵至上限 7 名', () => {
  const { game, hq } = makeGame('hard')
  fill(game, hq, 'archer', 24)
  nearThreat(game, hq, 'cavalry', 20)
  aiTurns(game, 20)
  assert.equal(committed(game, ['infantry']), 7, '單一兵種需求上限 7')
})

test('困難 AI 8 架轟炸機應補防空車至 8 輛（敵機對應上限）', () => {
  const { game, hq } = makeGame('hard')
  game.era[1] = 2
  game.spawnBuilding(1, 'forge', hq.x + 270, hq.y - 205, true)
  fill(game, hq, 'infantry', 24)
  nearThreat(game, hq, 'bomber', 8, -260)
  aiTurns(game, 20)
  assert.equal(committed(game, ['aa-vehicle']), 8, '防空車上限由 6 提至 8')
})

test('標準 AI 8 架轟炸機防空車上限仍為 4 輛', () => {
  const { game, hq } = makeGame('standard')
  game.era[1] = 2
  game.spawnBuilding(1, 'forge', hq.x + 270, hq.y - 205, true)
  fill(game, hq, 'infantry', 24)
  nearThreat(game, hq, 'bomber', 8, -260)
  aiTurns(game, 20)
  assert.equal(committed(game, ['aa-vehicle']), 4, '標準目標＝min(4,ceil(8×1.25))')
})

test('標準 AI 10 名騎兵步兵只補至 3 名（比例 1、上限 5，難度差異仍在）', () => {
  const { game, hq } = makeGame('standard')
  fill(game, hq, 'archer', 24)
  farThreat(game, hq, 'cavalry', 10)
  aiTurns(game, 20)
  assert.equal(committed(game, ['infantry']), 3, '標準目標＝min(5,ceil(2.5×1))')
})

test('容易 AI 10 名騎兵步兵只補至 2 名（比例 0.5）', () => {
  const { game, hq } = makeGame('easy')
  fill(game, hq, 'archer', 24)
  farThreat(game, hq, 'cavalry', 10)
  aiTurns(game, 20)
  assert.equal(committed(game, ['infantry']), 2, '容易目標＝min(5,ceil(2.5×0.5))')
})

test('多威脅應優先補最高分反制：6 步兵＋6 弓兵先補弓兵至 4 名', () => {
  const { game, hq } = makeGame('hard')
  fill(game, hq, 'infantry', 24)
  nearThreat(game, hq, 'infantry', 6)
  nearThreat(game, hq, 'archer', 6, -260)
  aiTurns(game, 10)
  assert.equal(committed(game, ['archer']), 4, '弓兵克步兵 CV 2.1 為首選，目標 4')
  assert.equal(committed(game, ['infantry']), 24, '不應多訓步兵')
})

test('無兵營時不訓練反制兵，也不報錯', () => {
  const { game, hq } = makeGame('hard')
  game.buildings = game.buildings.filter(b => !(b.team === 1 && b.type === 'barracks'))
  nearThreat(game, hq, 'cavalry', 10)
  aiTurns(game, 5)
  assert.equal(committed(game, ['infantry']), 0, '生產者不存在時不得訓練')
})

test('零資源時不產生免費反制兵', () => {
  const { game, hq } = makeGame('hard')
  for (const r of ['food', 'wood', 'stone', 'metal', 'fuel']) game.wallets[1][r] = 0
  fill(game, hq, 'archer', 24)
  nearThreat(game, hq, 'cavalry', 10)
  aiTurns(game, 5)
  assert.equal(committed(game, ['infantry']), 0, '資源不足時不得免費生產')
})

test('巨神兵威脅無克制兵種，不應生產任何反制兵', () => {
  const { game, hq } = makeGame('hard')
  fill(game, hq, 'archer', 24)
  nearThreat(game, hq, 'giant-mech', 2)
  const before = committed(game, ['infantry', 'archer', 'cavalry', 'cannon'])
  aiTurns(game, 10)
  assert.equal(committed(game, ['infantry', 'archer', 'cavalry', 'cannon']), before,
    'COUNTERS 表無任何兵種克制巨神兵，counterValue 皆為 0，不得生產')
})
