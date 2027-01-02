import { parentPort, workerData } from 'node:worker_threads'
import { RTSGame } from '../src/v2/sim.ts'
import { applyResourceSeed } from '../src/v2/balance-evaluation.ts'

const { jobs, nuclearEraEnabled } = workerData
const results = []
for (const job of jobs) {
  const game = new RTSGame(job.first, job.second, true, 2, [0, 1], [0, 1], job.map, 'easy', nuclearEraEnabled)
  applyResourceSeed(game, job.seed)
  for (let step = 0; step < 18_000 && game.winner === null && !game.draw; step++) game.update(.1)
  const winner = game.draw ? null : game.winner === null ? null : game.factions[game.winner]
  results.push({
    order: job.order,
    seed: job.seed,
    map: job.map,
    first: job.first,
    second: job.second,
    winner,
    draw: game.draw,
    minutes: Math.round(game.time / 60 * 100) / 100,
  })
}
parentPort.postMessage(results)
