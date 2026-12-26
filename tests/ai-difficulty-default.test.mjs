import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { RTSGame } from '../src/v2/sim.ts'

// 單人 AI 預設困難（盤點 A-21，v1.761）：新單人戰局預設選擇「困難」
// 玩家仍可主動改選標準或容易；困難模式沿用既有 AI 邏輯，未加入資源作弊
// 或改動多人規則。main.ts 無法在 node 直接 import，本檔以原始碼斷言
// 鎖住開局接線，行為面以 sim 層驗證。
const main = readFileSync(new URL('../src/v2/main.ts', import.meta.url), 'utf8')

const makeGame = (difficulty = 'hard') =>
  new RTSGame('jianguo', 'guoyu', true, 2, [1], undefined, 'lowland', difficulty, false)
const step = (game, seconds) => { for (let i = 0; i < seconds * 20; i++) game.update(.05) }

test('首頁 AI 難度選單預設為困難', () => {
  assert.match(main, /<option value="hard" selected>困難（預設）<\/option>/)
  assert.match(main, /let aiDifficulty:'easy'\|'standard'\|'hard'='hard'/)
})

test('單人開局（start）走 beginMatch 且 online 為 false，難度取首頁選擇', () => {
  const start = main.match(/function start\(\)\{[^]*?beginMatch\(matchSize,Array\.from\(\{length:matchSize-1\}/)
  assert.ok(start, 'start() 應呼叫 beginMatch(matchSize, …)')
  assert.match(start[0], /online=false/)
  assert.match(start[0], /matchmakingAiGame=false/)
})

test('先玩 AI 等邀請：開局前先設 matchmakingAiGame，beginMatch 應取首頁難度', () => {
  const waiting = main.match(/async function startAiWhileWaiting\(\)\{[^]*?beginMatch\(matchSize,[^)]*\)/)
  assert.ok(waiting, 'startAiWhileWaiting() 應呼叫 beginMatch')
  assert.match(waiting[0], /matchmakingAiGame=true;online=true/)
  assert.match(
    main,
    /new RTSGame\(chosen,'jianguo',aiTeams\.length>0,count,aiTeams,alliances,chosenMap,\(\!online\|\|matchmakingAiGame\)&&aiTeams\.length\?aiDifficulty:'standard',nuclearEraEnabled\)/,
    '等邀請的 AI 戰局也是單人對 AI，不應因 online 而被壓回標準'
  )
})

test('多人開戰仍用標準：launchOnline 時 matchmakingAiGame 為 false', () => {
  const launch = main.match(/async function launchOnline\(\)\{[^]*?beginMatch\(roomCapacity,aiTeams\)/)
  assert.ok(launch, 'launchOnline() 應呼叫 beginMatch')
  assert.doesNotMatch(launch[0], /matchmakingAiGame=true/)
})

test('玩家改選標準或容易後，單人開局尊重選擇', () => {
  assert.match(main, /document\.getElementById\('ai-difficulty'\)!\.addEventListener\('change',e=>\{aiDifficulty=\(e\.target as HTMLSelectElement\)\.value as typeof aiDifficulty\}\)/)
  for (const difficulty of ['easy', 'standard']) {
    assert.equal(makeGame(difficulty).aiDifficulty, difficulty)
  }
})

test('各難度 AI 決策週期：困難 1 秒、標準 3 秒、容易 10 秒', () => {
  for (const [difficulty, expected] of [['hard', 10], ['standard', 3], ['easy', 1]]) {
    const game = makeGame(difficulty)
    let calls = 0
    const orig = game.aiTurn.bind(game)
    game.aiTurn = t => { calls++; return orig(t) }
    step(game, 10)
    assert.equal(calls, expected, `${difficulty} 10 秒內應有 ${expected} 次 aiTurn，實際 ${calls}`)
  }
})

test('困難單人戰局存檔往返保留困難', () => {
  const game = makeGame('hard')
  const checkpoint = game.checkpoint()
  assert.equal(checkpoint.state.aiDifficulty, 'hard')
  const restored = new RTSGame('jianguo')
  assert.equal(restored.restoreCheckpoint(checkpoint), true)
  assert.equal(restored.aiDifficulty, 'hard')
  let calls = 0
  const orig = restored.aiTurn.bind(restored)
  restored.aiTurn = t => { calls++; return orig(t) }
  step(restored, 10)
  assert.equal(calls, 10, '還原後的困難戰局 10 秒內應有 10 次 aiTurn')
})

test('標準單人戰局存檔往返仍為標準；刪去難度欄位會破壞雜湊，應被拒絕而非靜默降級', () => {
  const standard = makeGame('standard')
  const restoredStandard = new RTSGame('jianguo')
  assert.equal(restoredStandard.restoreCheckpoint(standard.checkpoint()), true)
  assert.equal(restoredStandard.aiDifficulty, 'standard')

  const hard = makeGame('hard')
  const tampered = JSON.parse(JSON.stringify(hard.checkpoint()))
  delete tampered.state.aiDifficulty
  const restoredTampered = new RTSGame('jianguo')
  assert.equal(restoredTampered.restoreCheckpoint(tampered), false, '刪欄位會破壞雜湊，存檔應被拒絕而非靜默降級為標準')
})
