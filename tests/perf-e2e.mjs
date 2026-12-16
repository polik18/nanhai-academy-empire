import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { writeFile } from 'node:fs/promises'
import os from 'node:os'
import { chromium } from 'playwright-core'

async function freePort() {
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  const port = server.address().port
  await new Promise(resolve => server.close(resolve))
  return port
}

const port = await freePort()
const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: process.cwd(), stdio: 'ignore' })
let browser
try {
  for (let attempt = 0; attempt < 80; attempt++) {
    try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break } catch {}
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows']
  })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
  await page.goto(`http://127.0.0.1:${port}/`)
  const result = await page.evaluate(async () => {
    const [{ RTSGame, UNIT }, { Renderer }] = await Promise.all([import('/src/v2/sim.ts'), import('/src/v2/render.ts')])
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99999'
    document.body.append(canvas)
    const renderer = new Renderer(canvas)
    renderer.resize()
    const types = ['worker', 'infantry', 'infantry', 'archer', 'cavalry', 'cannon', 'transport', 'gunboat', 'warship', 'aircraft', 'interceptor', 'bomber']
    const createGame = highPressure => {
      const alliances = highPressure ? [0, 0, 0, 0, 1, 1, 1, 1] : Array(8).fill(0)
      const game = new RTSGame('jianguo', 'guoyu', false, 8, [], alliances, 'strait')
      for (let i = game.units.length; i < 400; i++) {
        const team = i % 8
        const type = types[i % types.length]
        const x = highPressure ? 1100 + (team < 4 ? -1 : 1) * (35 + (i % 7) * 15) : 80 + (i % 26) * 80
        const y = highPressure && UNIT[type].domain !== 'sea' ? 500 + (i % 18) * 12 : UNIT[type].domain === 'sea' ? 1080 : 80 + (Math.floor(i / 26) % 10) * 78
        game.spawnUnit(team, type, x, y)
      }
      if (highPressure) for (const unit of game.units) { unit.hp = unit.maxHp = 1_000_000; unit.x = 1100 + (unit.team < 4 ? -1 : 1) * 50; unit.y = UNIT[unit.type].domain === 'sea' ? 1080 : 600 + (unit.id % 12) * 3 }
      return game
    }
    const measure = async (game, name) => {
      let frame = 0, lastFrame = 0, started = 0
      const frameIntervals = [], renderTimes = [], simulationTimes = []
      return await new Promise(resolve => {
        const draw = now => {
          if (!started) { started = now; lastFrame = now }
          if (frame % 3 === 0) {
            const simStart = performance.now()
            game.update(.05)
            game.drainEvents()
            simulationTimes.push(performance.now() - simStart)
          }
          const renderStart = performance.now()
          renderer.render(game, now / 1000, 0)
          const renderDuration = performance.now() - renderStart
          if (frame >= 60) { frameIntervals.push(now - lastFrame); renderTimes.push(renderDuration) }
          lastFrame = now
          frame++
          if (frame < 360) requestAnimationFrame(draw)
          else {
            frameIntervals.sort((a, b) => a - b); renderTimes.sort((a, b) => a - b); simulationTimes.sort((a, b) => a - b)
            const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length
            const percentile = (values, p) => values[Math.min(values.length - 1, Math.floor(values.length * p))]
            resolve({ name, startingUnits: 400, endingUnits: game.units.length, resolution: `${innerWidth}x${innerHeight}`, devicePixelRatio, browser: navigator.userAgent, measuredFrames: frameIntervals.length, meanFps: 1000 / mean(frameIntervals), p95FrameMs: percentile(frameIntervals, .95), meanRenderMs: mean(renderTimes), p95RenderMs: percentile(renderTimes, .95), p95SimulationMs: percentile(simulationTimes, .95) })
          }
        }
        requestAnimationFrame(draw)
      })
    }
    const standard = await measure(createGame(false), '400 units, low combat')
    const highPressure = await measure(createGame(true), '400 units, 8-seat 4v4 combat')
    return [standard, highPressure]
  })
  const hardware = { machine: os.cpus()[0]?.model || 'unknown', logicalCores: os.cpus().length, memoryGiB: Math.round(os.totalmem() / 1024 ** 3), node: process.version }
  console.log(JSON.stringify({ hardware, runs: result }, null, 2))
  const table = result.map(run => `| ${run.name} | ${run.startingUnits}→${run.endingUnits} | ${run.meanFps.toFixed(2)} | ${run.p95FrameMs.toFixed(2)} | ${run.meanRenderMs.toFixed(2)} | ${run.p95RenderMs.toFixed(2)} | ${run.p95SimulationMs.toFixed(2)} |`).join('\n')
  await writeFile('docs/performance-report.md', `# 南海爭霸效能實測\n\n- 日期：${new Date().toISOString()}\n- 設備：${hardware.machine}，${hardware.logicalCores} logical cores，${hardware.memoryGiB} GiB RAM\n- 軟體：Chrome (${result[0].browser})；Node ${hardware.node}\n- 畫面：1920×1080，devicePixelRatio=${result[0].devicePixelRatio}\n- 每場先暖機 60 frame，再統計 300 frame；同一瀏覽器工作階段逐場量測。\n- 高壓局使用 8 席 4v4 對立聯盟，400 單位集中交戰，單位生命值提高以避免量測期間大規模淘汰。\n- 測量值：FPS 為 requestAnimationFrame 間隔；render 為 Canvas 呼叫耗時；simulation 為每次 50ms 模擬更新耗時。\n\n| 場景 | 單位數 | 平均 FPS | p95 frame ms | 平均 render ms | p95 render ms | p95 simulation ms |\n|---|---:|---:|---:|---:|---:|---:|\n${table}\n\n結果只代表此設備與 headless Chrome；其他一般桌面仍需實測。\n`)
  if (result.some(run => run.startingUnits !== 400 || run.endingUnits !== 400 || run.resolution !== '1920x1080')) throw new Error('performance run did not sustain 400 units at 1920x1080')
  if (result[0].meanFps < 59 || result[0].p95FrameMs > 20 || result[1].meanFps < 30 || result[1].p95FrameMs > 33.3) process.exitCode = 1
} finally {
  await browser?.close().catch(() => {})
  vite.kill()
  if (vite.exitCode === null) await new Promise(resolve => vite.once('exit', resolve))
}
