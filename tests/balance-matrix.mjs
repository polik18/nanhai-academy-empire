import { RTSGame } from '../src/v2/sim.ts'

const factions = ['jianguo', 'guoyu', 'shiyou']
const factionNames = { jianguo: '健國中學', guoyu: '國語時小', shiyou: '國語實幼' }
const maps = ['strait', 'lowland', 'isles']
const mapNames = { strait: '海峽', lowland: '大陸', isles: '四島群島' }
const results = []

for (const map of maps) {
  for (let left = 0; left < factions.length; left++) {
    for (let right = left + 1; right < factions.length; right++) {
      for (const swap of [false, true]) {
        const first = factions[swap ? right : left]
        const second = factions[swap ? left : right]
        const game = new RTSGame(first, second, true, 2, [0, 1], [0, 1], map)
        for (let step = 0; step < 18_000 && game.winner === null && !game.draw; step++) game.update(.1)
        const winner = game.draw ? null : game.winner === null ? null : game.factions[game.winner]
        results.push({ map, first, second, winner, draw: game.draw, minutes: Math.round(game.time / 60 * 100) / 100 })
      }
    }
  }
}

const wins = Object.fromEntries(factions.map(faction => [faction, results.filter(result => result.winner === faction).length]))
const appearances = Object.fromEntries(factions.map(faction => [faction, results.filter(result => result.first === faction || result.second === faction).length]))
console.log(`AI 勢力配對矩陣：${results.length} 場，三地圖 × 三組配對 × 雙席位順序`)
console.log('| 勢力 | 勝場 | 樣本勝率 |')
console.log('|---|---:|---:|')
for (const faction of factions) console.log(`| ${factionNames[faction]} | ${wins[faction]}/${appearances[faction]} | ${Math.round(wins[faction] / appearances[faction] * 100)}% |`)
console.log(`未決／平局：${results.filter(result => result.winner === null).length}`)
console.log(`終局時間範圍：${Math.min(...results.map(result => result.minutes))}–${Math.max(...results.map(result => result.minutes))} 分鐘`)
for (const result of results) console.log(`${mapNames[result.map]}｜${factionNames[result.first]} vs ${factionNames[result.second]}｜${result.winner ? factionNames[result.winner] : result.draw ? '平局' : '未決'}｜${result.minutes} 分鐘`)

if (results.some(result => result.winner === null && !result.draw)) process.exitCode = 1
