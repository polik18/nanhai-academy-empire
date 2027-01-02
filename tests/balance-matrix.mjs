import { bootstrapMeanInterval, hashSeed } from '../src/v2/balance-evaluation.ts'
import { execFileSync } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { Worker } from 'node:worker_threads'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

const factions = ['jianguo', 'guoyu', 'shiyou']
const factionNames = { jianguo: '健國中學', guoyu: '國語時小', shiyou: '國語實幼' }
const maps = ['strait', 'lowland', 'isles']
const mapNames = { strait: '海峽', lowland: '大陸', isles: '四島群島' }
const args = new Map(process.argv.slice(2).filter(value => value.startsWith('--')).map(value => {
  const [key, ...parts] = value.slice(2).split('=')
  return [key, parts.join('=') || 'true']
}))
const replicateCount = Number(args.get('replicates') ?? process.env.BALANCE_REPLICATES ?? 10)
const baseSeed = Number(args.get('seed') ?? process.env.BALANCE_SEED ?? 202701)
const nuclearOption = String(args.get('nuclear') ?? process.env.BALANCE_NUCLEAR ?? 'true')
const outputPath = args.get('output')
const sourceRevision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
const sourceDirty = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim().length > 0
if (!['true', 'false'].includes(nuclearOption)) throw new Error('nuclear 必須是 true 或 false')
const nuclearEraEnabled = nuclearOption === 'true'
if (!Number.isInteger(replicateCount) || replicateCount < 2 || replicateCount > 100) throw new Error('replicates 必須是 2–100 的整數')
if (!Number.isSafeInteger(baseSeed) || baseSeed < 1 || baseSeed + (replicateCount - 1) * 7_919 > 0xffff_ffff) throw new Error('seed 序列必須是互異的 32 位正整數')
if (args.has('output') && (!outputPath || outputPath === 'true')) throw new Error('output 需要明確檔案路徑，例如 --output=reports/balance-seed-202701.json')

const jobs = []
let order = 0
for (let replicate = 0; replicate < replicateCount; replicate++) {
  const seed = baseSeed + replicate * 7_919
  if (!Number.isSafeInteger(seed)) throw new Error('seed 序列超出安全整數範圍')
  for (const map of maps) {
    for (let left = 0; left < factions.length; left++) {
      for (let right = left + 1; right < factions.length; right++) {
        for (const swap of [false, true]) {
          const first = factions[swap ? right : left]
          const second = factions[swap ? left : right]
          jobs.push({ order: order++, seed, map, first, second })
        }
      }
    }
  }
}

// Each seeded/map/faction/seat match is deterministic and independent. Run
// matches on worker threads so the full 10-seed matrix does not hold a CI
// runner in one long sequential JavaScript loop. Keep a hard upper bound to
// avoid starving the browser E2E and Worker gates that follow this step.
const workerCount = Math.min(4, Math.max(1, availableParallelism()), jobs.length)
const workerJobs = Array.from({ length: workerCount }, () => [])
jobs.forEach((job, index) => workerJobs[index % workerCount].push(job))
const resultsByWorker = await Promise.all(workerJobs.map(workerData => new Promise((resolveWorker, rejectWorker) => {
  const worker = new Worker(new URL('./balance-matrix-worker.mjs', import.meta.url), {
    workerData: { jobs: workerData, nuclearEraEnabled }
  })
  let received = false
  worker.once('message', results => {
    received = true
    resolveWorker(results)
  })
  worker.once('error', rejectWorker)
  worker.once('exit', code => {
    if (code !== 0) rejectWorker(new Error(`balance worker exited with code ${code}`))
    else if (!received) rejectWorker(new Error('balance worker exited without results'))
  })
})))
const results = resultsByWorker.flat().sort((a, b) => a.order - b.order).map(({ order: _order, ...result }) => result)

const perSeedRates = Object.fromEntries(factions.map(faction => [faction, []]))
const wins = Object.fromEntries(factions.map(faction => [faction, 0]))
const appearances = Object.fromEntries(factions.map(faction => [faction, 0]))
for (let replicate = 0; replicate < replicateCount; replicate++) {
  const seed = baseSeed + replicate * 7_919
  const seedResults = results.filter(result => result.seed === seed)
  for (const faction of factions) {
    const played = seedResults.filter(result => result.first === faction || result.second === faction)
    const victories = played.filter(result => result.winner === faction).length
    perSeedRates[faction].push(victories / played.length)
    wins[faction] += victories
    appearances[faction] += played.length
  }
}

console.log(`AI 勢力多種子矩陣：${results.length} 場，${replicateCount} 個不同資源庫存種子，每種子 18 組地圖／勢力／席位場景；核能規則${nuclearEraEnabled ? '開啟' : '關閉'}`)
console.log('每個地圖資源節點庫存以獨立確定性 PRNG 在 ±8% 內變動；勝率區間以種子為群組做 10,000 次 bootstrap。')
console.log('| 勢力 | 勝場／出賽 | 樣本勝率 | 95% CI（種子群組） |')
console.log('|---|---:|---:|---:|')
const summaries = {}
for (const faction of factions) {
  const [low, high] = bootstrapMeanInterval(perSeedRates[faction], hashSeed(`${baseSeed}:${faction}`))
  const rate = wins[faction] / appearances[faction]
  summaries[faction] = { wins: wins[faction], appearances: appearances[faction], winRate: rate, ci95: [low, high] }
  console.log(`| ${factionNames[faction]} | ${wins[faction]}/${appearances[faction]} | ${Math.round(rate * 100)}% | ${Math.round(low * 100)}–${Math.round(high * 100)}% |`)
}
console.log(`未決／平局：${results.filter(result => result.winner === null).length}`)
console.log(`終局時間範圍：${Math.min(...results.map(result => result.minutes))}–${Math.max(...results.map(result => result.minutes))} 分鐘`)
console.log('seed,地圖,先手勢力,後手勢力,勝者,終局分鐘')
for (const result of results) console.log(`${result.seed},${mapNames[result.map]},${factionNames[result.first]},${factionNames[result.second]},${result.winner ? factionNames[result.winner] : result.draw ? '平局' : '未決'},${result.minutes}`)

if (outputPath) {
  const reportPath = resolve(outputPath)
  const report = {
    schemaVersion: 1,
    source: { revision: sourceRevision, workingTreeDirty: sourceDirty },
    parameters: {
      baseSeed,
      seedStep: 7_919,
      seeds: Array.from({ length: replicateCount }, (_, replicate) => baseSeed + replicate * 7_919),
      replicates: replicateCount,
      matchesPerSeed: 18,
      nuclearEraEnabled,
      resourceInventoryVariation: 0.08,
      bootstrap: { method: 'seed-grouped-percentile', samples: 10_000, confidence: 0.95 }
    },
    summary: summaries,
    perSeedRates,
    matches: results
  }
  await mkdir(dirname(reportPath), { recursive: true })
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8')
  console.log(`逐局與 seed 群組結果已保存：${reportPath}`)
}

if (results.some(result => result.winner === null && !result.draw)) process.exitCode = 1
