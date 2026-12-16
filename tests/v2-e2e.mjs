import { spawn } from 'node:child_process'
import { strict as assert } from 'node:assert'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'

const chrome = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const port = 15174
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: process.cwd(), stdio: 'pipe' })
server.stderr.on('data', d => process.stderr.write(String(d)))
let browser
async function ready() { for (let i = 0; i < 80; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) return } catch {} await new Promise(r => setTimeout(r, 150)) } throw Error('Vite 啟動逾時') }
try {
  await ready()
  browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] })
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(`http://127.0.0.1:${port}/`)
  await page.locator('#intro h1').waitFor()
  await page.locator('[data-faction="guoyu"]').click()
  const music = page.waitForResponse(r => r.url().includes('The%20March%20of%20Kings.mp3'), { timeout: 10000 })
  await page.locator('#play').click()
  const audioResponse = await music
  assert.ok([200, 206].includes(audioResponse.status()), `音樂載入 HTTP ${audioResponse.status()}`)
  await page.locator('#intro').waitFor({ state: 'hidden' })
  await page.locator('#top-hud').waitFor({ state: 'visible' })
  await page.mouse.click(330, 400)
  await page.locator('#selection-name').filter({ hasText: '拓荒者' }).waitFor()
  await page.locator('#command-grid button').filter({ hasText: '民居' }).click()
  await page.mouse.click(570, 470)
  await page.locator('#toast').filter({ hasText: '民居開始建造' }).waitFor()
  await page.locator('[data-tab="train"]').click()
  await page.locator('#command-grid button').filter({ hasText: '步兵' }).click()
  await page.locator('#toast').filter({ hasText: '步兵已加入訓練佇列' }).waitFor()
  await page.locator('#menu-button').click()
  await mkdir('test-results', { recursive: true })
  const replayDownload = page.waitForEvent('download')
  await page.locator('#export-replay').click()
  await (await replayDownload).saveAs('test-results/v2-replay.json')
  await page.locator('#save-checkpoint').click()
  await page.locator('#toast').filter({ hasText: '戰局已儲存在此裝置' }).waitFor()
  const savedTime = await page.locator('#time-label').textContent()
  await page.locator('#resume').click()
  await page.reload()
  await page.locator('#play').click()
  await page.locator('#menu-button').click()
  await page.locator('#load-checkpoint').click()
  await page.locator('#toast').filter({ hasText: '已載入儲存的戰局' }).waitFor()
  await page.locator('#time-label').filter({ hasText: savedTime }).waitFor()
  await page.locator('#replay-file').setInputFiles('test-results/v2-replay.json')
  await page.locator('#toast').filter({ hasText: '重播播放中' }).waitFor()
  await page.waitForFunction(() => document.querySelector('#toast')?.textContent?.includes('重播結束'), undefined, { timeout: 20000 })
  await page.locator('#toast').filter({ hasText: '狀態驗證通過' }).waitFor()
  await page.goto(`http://127.0.0.1:${port}/`)
  await page.locator('#match-size').selectOption('4')
  await page.locator('#map-choice').selectOption('isles')
  await page.locator('#play').click()
  await page.locator('#battle-info').filter({ hasText: '地圖 南岸' }).waitFor()
  await page.locator('#battle-info').filter({ hasText: '敵方 18' }).waitFor()
  await mkdir('test-results', { recursive: true })
  await page.screenshot({ path: 'test-results/v2-screen.png', fullPage: true })
  assert.equal(errors.length, 0, `瀏覽器錯誤：${errors.join('; ')}`)
  console.log('V2 E2E PASS：滿版畫面、建造訓練、checkpoint、重播匯出／載入／雜湊核對與四方 FFA／多地圖成功')
} catch (error) {
  await mkdir('test-results', { recursive: true })
  if (browser?.contexts()[0]?.pages()[0]) await browser.contexts()[0].pages()[0].screenshot({ path: 'test-results/v2-failure.png' }).catch(() => {})
  console.error(error); process.exitCode = 1
} finally { await browser?.close(); server.kill() }
