import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame } from '../src/v2/sim.ts'

// 困難 AI 更快擴張進攻（盤點 A-20，v1.763）：決策週期 1 秒、時代節奏
// 係數 0.78、常規總攻 480 秒、海軍出擊 240 秒、空軍出擊 360 秒、群島
// 登陸 180 秒、拓荒者目標與受威脅據點防禦塔目標提高。數值本身已在
// 程式內，本檔鎖住它們實際收斂的行為：建造者不得因威脅逃跑棄工
// （否則防禦塔永遠蓋不完）、偵察機應巡邏偵察（否則空軍出擊門檻開了
// 也因無可見目標而無攻勢）。
const makeGame = (difficulty = 'hard', mapId = 'lowland') => {
  const game = new RTSGame('jianguo', 'guoyu', true, 2, [1], undefined, mapId, difficulty, false)
  game.units = game.units.filter(u => u.team !== 1 || u.type === 'worker')
  return game
}
const rich = game => { game.wallets[1] = { food: 9000, wood: 9000, stone: 9000, metal: 9000, fuel: 9000 } }
const step = (game, seconds) => { for (let i = 0; i < seconds * 20; i++) game.update(.05) }

test('困難 AI 決策週期為 1 秒，標準 3 秒、容易 10 秒', () => {
  for (const [difficulty, expected] of [['hard', 10], ['standard', 3], ['easy', 1]]) {
    const game = makeGame(difficulty)
    let calls = 0
    const orig = game.aiTurn.bind(game)
    game.aiTurn = t => { calls++; return orig(t) }
    step(game, 10)
    assert.equal(calls, expected, `${difficulty} 10 秒內應有 ${expected} 次 aiTurn，實際 ${calls}`)
  }
})

test('各難度出擊門檻：困難總攻 480、海軍 240、空軍 360、群島登陸 180', () => {
  const gates = (difficulty, mapId = 'lowland') => {
    const game = makeGame(difficulty, mapId)
    game.era[1] = 3
    const at = t => { game.time = t; return game.aiShouldAssault(1) }
    const naval = t => { game.time = t; return game.aiShouldNavalSortie(1) }
    const air = t => { game.time = t; return game.aiShouldAirSortie(1) }
    return { at, naval, air }
  }
  const hard = gates('hard')
  assert.equal(hard.at(480), false, '困難總攻 480 秒整不應觸發')
  assert.equal(hard.at(481), true, '困難總攻 481 秒應觸發')
  assert.equal(hard.naval(240), false, '困難海軍 240 秒整不應出擊')
  assert.equal(hard.naval(241), true, '困難海軍 241 秒應出擊')
  assert.equal(hard.air(360), false, '困難空軍 360 秒整不應出擊')
  assert.equal(hard.air(361), true, '困難空軍 361 秒應出擊')
  const standard = gates('standard')
  assert.equal(standard.at(720), false, '標準總攻 720 秒整不應觸發')
  assert.equal(standard.at(721), true, '標準總攻 721 秒應觸發')
  assert.equal(standard.naval(361), true, '標準海軍 361 秒應出擊')
  assert.equal(standard.air(541), true, '標準空軍 541 秒應出擊')
  const easy = gates('easy')
  assert.equal(easy.at(1201), true, '容易總攻 1201 秒應觸發')
  assert.equal(easy.naval(661), true, '容易海軍 661 秒應出擊')
  assert.equal(easy.air(901), true, '容易空軍 901 秒應出擊')
  for (const [difficulty, closed, open] of [['hard', 180, 181], ['standard', 300, 301], ['easy', 720, 721]]) {
    const game = makeGame(difficulty, 'isles')
    game.era[1] = 1
    game.time = closed
    assert.equal(game.aiShouldLandOnIsles(1), false, `${difficulty} 群島登陸 ${closed} 秒不應觸發`)
    game.time = open
    assert.equal(game.aiShouldLandOnIsles(1), true, `${difficulty} 群島登陸 ${open} 秒應觸發`)
  }
})

test('時代節奏：困難 0.78 係數使升時代早於標準、標準早於容易', () => {
  // 資源充足時實測升時代時間（探測值：困難時代 1 約 65 秒、標準約 82 秒、
  // 容易約 174 秒；困難時代 2 約 138 秒、標準約 173 秒）。直接以 aiTurn
  // 測門檻會被同一回合的研究佇列擋住（升時代需等研究完成），故以逐步
  // 推進的對局時間驗證，界線留有餘裕。
  const eraAt = (difficulty, seconds) => {
    const game = makeGame(difficulty)
    rich(game)
    step(game, seconds)
    return game.era[1]
  }
  assert.equal(eraAt('hard', 55), 0, '困難 55 秒尚未升時代 1')
  assert.ok(eraAt('hard', 90) >= 1, '困難 90 秒內應升時代 1')
  assert.ok(eraAt('hard', 160) >= 2, '困難 160 秒內應升時代 2')
  assert.equal(eraAt('standard', 70), 0, '標準 70 秒尚未升時代 1')
  assert.ok(eraAt('standard', 110) >= 1, '標準 110 秒內應升時代 1')
  assert.equal(eraAt('standard', 160), 1, '標準 160 秒應仍在時代 1')
  assert.equal(eraAt('easy', 150), 0, '容易 150 秒尚未升時代 1')
  assert.ok(eraAt('easy', 200) >= 1, '容易 200 秒內應升時代 1')
})

test('拓荒者目標：困難多於標準、標準多於容易', () => {
  for (const [difficulty, era, expected] of [
    ['hard', 0, 9], ['hard', 3, 11],
    ['standard', 0, 6], ['standard', 3, 8],
    ['easy', 0, 5], ['easy', 3, 7],
  ]) {
    const game = makeGame(difficulty)
    game.era[1] = era
    rich(game)
    const hq = game.buildings.find(b => b.team === 1 && b.type === 'hq')
    for (let i = 0; i < 6; i++) game.spawnBuilding(1, 'house', hq.x - 170 - i * 90, hq.y + 150, true)
    for (let i = 0; i < 40; i++) { game.aiTurn(1); step(game, 3) }
    const workers = game.units.filter(u => u.team === 1 && u.type === 'worker').length
    const queued = game.buildings.filter(b => b.team === 1).reduce((s, b) => s + b.queue.filter(q => q.type === 'worker').length, 0)
    assert.equal(workers + queued, expected, `${difficulty} 時代 ${era} 拓荒者目標應為 ${expected}，實際 ${workers + queued}`)
  }
})

test('受威脅據點防禦塔：困難蓋 3 座、標準蓋 1 座，建造者不得逃跑棄工', () => {
  for (const [difficulty, expected] of [['hard', 3], ['standard', 1]]) {
    const game = makeGame(difficulty)
    game.era[1] = 1
    rich(game)
    const hq = game.buildings.find(b => b.team === 1 && b.type === 'hq')
    const threat = game.spawnUnit(0, 'infantry', hq.x - 200, hq.y)
    threat.hp = 99999
    threat.maxHp = 99999
    step(game, 60)
    const towers = game.buildings.filter(b => b.team === 1 && b.type === 'tower')
    assert.equal(towers.length, expected, `${difficulty} 60 秒內受威脅據點應有 ${expected} 座防禦塔，實際 ${towers.length}`)
    assert.ok(towers.every(b => b.progress >= 1), `${difficulty} 防禦塔應在 60 秒內完工`)
  }
})

test('威脅逼近時施工中的拓荒者不棄工：同一建造者蓋完防禦塔', () => {
  const game = makeGame('hard')
  game.era[1] = 1
  rich(game)
  const hq = game.buildings.find(b => b.team === 1 && b.type === 'hq')
  const threat = game.spawnUnit(0, 'infantry', hq.x - 200, hq.y)
  threat.hp = 99999
  threat.maxHp = 99999
  let lastBuilderId = null
  let abandonCount = 0
  for (let s = 0; s < 30; s++) {
    step(game, 1)
    const tower = game.buildings.find(b => b.team === 1 && b.type === 'tower')
    const builder = tower ? game.units.find(u => u.buildingId === tower.id) : null
    if (lastBuilderId !== null && builder && builder.id !== lastBuilderId) abandonCount++
    if (builder) lastBuilderId = builder.id
  }
  const tower = game.buildings.find(b => b.team === 1 && b.type === 'tower')
  assert.ok(tower && tower.progress >= 1, `防禦塔應在 30 秒內完工，實際進度 ${tower?.progress}`)
  assert.equal(abandonCount, 0, `建造者 30 秒內不得換手，實際換手 ${abandonCount} 次`)
})

test('偵察機應巡邏偵察：未到出擊時間即派巡邏，有可見目標即接敵', () => {
  const game = makeGame('hard')
  game.era[1] = 3
  game.time = 300
  const hq = game.buildings.find(b => b.team === 1 && b.type === 'hq')
  const scout = game.spawnUnit(1, 'aircraft', hq.x + 100, hq.y)
  game.aiTurn(1)
  assert.ok(scout.patrol, '時代 3 偵察機在 300 秒（未到出擊時間）即應取得巡邏任務')
  assert.equal(scout.behavior, 'patrol', '偵察機行為應為巡邏')
  const enemy = game.spawnUnit(0, 'infantry', scout.x + 200, scout.y)
  game.time = 400
  game.aiTurn(1)
  assert.equal(scout.targetId, enemy.id, '360 秒出擊門檻開後，偵察機應接敵可見的敵軍')
})

test('無可見目標時攔截機與轟炸機仍維持舊行為：命令清空、原地待命', () => {
  const game = makeGame('hard')
  game.era[1] = 3
  game.time = 400
  const hq = game.buildings.find(b => b.team === 1 && b.type === 'hq')
  const interceptor = game.spawnUnit(1, 'interceptor', hq.x + 100, hq.y)
  const bomber = game.spawnUnit(1, 'bomber', hq.x + 130, hq.y)
  game.aiTurn(1)
  assert.equal(interceptor.targetId, null, '無可見目標時攔截機不應取得目標')
  assert.equal(bomber.targetId, null, '無可見目標時轟炸機不應取得目標')
  assert.equal(interceptor.patrol, undefined, '攔截機不應取得偵察巡邏')
  assert.equal(bomber.patrol, undefined, '轟炸機不應取得偵察巡邏')
})

test('完整對局：困難 AI 陸軍首攻在 480 秒總攻門檻發生，空軍則在 360 秒出擊門檻後接敵', () => {
  const game = makeGame('hard')
  const landTypes = ['infantry', 'archer', 'cavalry', 'cannon', 'aa-vehicle', 'giant-mech']
  const airTypes = ['aircraft', 'interceptor', 'bomber']
  let firstLandAssault = null
  let firstAirTarget = null
  for (let s = 0; s <= 500; s++) {
    step(game, 1)
    if (firstLandAssault === null) {
      const u = game.units.find(u => u.team === 1 && landTypes.includes(u.type) && u.targetId != null && game.buildings.some(b => b.id === u.targetId && b.team === 0))
      if (u) firstLandAssault = game.time
    }
    if (firstAirTarget === null) {
      const u = game.units.find(u => u.team === 1 && airTypes.includes(u.type) && u.targetId != null)
      if (u) firstAirTarget = game.time
    }
    if (game.winner !== null) break
  }
  assert.ok(firstLandAssault !== null, '困難 AI 陸軍應在 500 秒內發起首攻')
  assert.ok(firstLandAssault >= 480 && firstLandAssault <= 482, `困難 AI 陸軍首攻應在 480 秒門檻，實際 ${firstLandAssault}`)
  assert.ok(firstAirTarget !== null, '困難 AI 空軍應在 500 秒內接敵')
  assert.ok(firstAirTarget >= 360 && firstAirTarget < 480, `困難 AI 空軍首個目標應在 360 秒出擊門檻後、480 秒總攻前出現，實際 ${firstAirTarget}`)
})
