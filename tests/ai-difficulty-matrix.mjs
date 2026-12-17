import { RTSGame } from '../src/v2/sim.ts'

const difficulties = ['easy', 'standard', 'hard']
const scenarios = [
  ['strait', 'jianguo', 'guoyu'], ['lowland', 'guoyu', 'jianguo'], ['isles', 'shiyou', 'shiyou'],
  ['strait', 'guoyu', 'shiyou'], ['lowland', 'jianguo', 'shiyou'], ['isles', 'jianguo', 'guoyu'],
  ['strait', 'shiyou', 'jianguo'], ['lowland', 'shiyou', 'guoyu'], ['isles', 'guoyu', 'shiyou'],
  ['strait', 'jianguo', 'shiyou']
]
const rows = []
for (const difficulty of difficulties) {
  for (let scenario = 0; scenario < 10; scenario++) {
    const [map, human, ai] = scenarios[scenario]
    const game = new RTSGame(human, ai, true, 2, [1], undefined, map, difficulty)
    for (let tick = 0; tick < 48000 && game.winner === null && !game.draw; tick++) {
      game.update(.05)
      game.drainEvents()
    }
    const aiUnits = game.units.filter(unit => unit.team === 1)
    const row = {
      difficulty, scenario: scenario + 1, map, human, ai,
      result: game.draw ? 'draw' : game.winner === 1 ? 'ai-win' : game.winner === 0 ? 'human-win' : 'limit',
      seconds: Math.round(game.time), era: game.era[1],
      army: aiUnits.filter(unit => unit.type !== 'worker').length,
      aaVehicles: aiUnits.filter(unit => unit.type === 'aa-vehicle').length,
      ticks: game.tick
    }
    rows.push(row)
    process.stdout.write(`${difficulty},${row.scenario},${map},${human},${ai},${row.result},${row.seconds},${row.era},${row.army},${row.aaVehicles}\n`)
  }
}
for (const difficulty of difficulties) {
  const sample = rows.filter(row => row.difficulty === difficulty)
  const mean = sample.reduce((sum, row) => sum + row.seconds, 0) / sample.length
  const wins = sample.filter(row => row.result === 'ai-win').length
  process.stderr.write(`${difficulty}: AI ${wins}/10 wins; mean ${Math.round(mean)} game seconds\n`)
}
