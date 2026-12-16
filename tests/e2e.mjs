import { spawn } from 'node:child_process'
import { strict as assert } from 'node:assert'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'

const chrome = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const webPort = 15173
const signalPort = 18787
const children = []
let browser
function launch(file, args, env = {}) {
  const child = spawn(process.execPath, [file, ...args], { stdio: 'pipe', env: { ...process.env, ...env }, cwd: process.cwd() })
  children.push(child)
  child.stdout.on('data', data => process.stdout.write(`[server] ${data}`))
  child.stderr.on('data', data => process.stderr.write(`[server] ${data}`))
  return child
}
async function waitUrl(url) {
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(url)).ok) return } catch { /* retry */ }
    await new Promise(resolve => setTimeout(resolve, 150))
  }
  throw new Error(`服務未就緒：${url}`)
}

try {
  launch('server/signaling.mjs', [], { PORT: String(signalPort), HOST: '127.0.0.1' })
  launch('node_modules/vite/bin/vite.js', ['--host', '127.0.0.1', '--port', String(webPort), '--strictPort'], { VITE_SIGNAL_URL: `ws://127.0.0.1:${signalPort}` })
  await Promise.all([waitUrl(`http://127.0.0.1:${signalPort}/health`), waitUrl(`http://127.0.0.1:${webPort}/`)])
  browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] })
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
  const host = await context.newPage()
  const guest = await context.newPage()
  const errors = []
  for (const page of [host, guest]) page.on('pageerror', e => errors.push(e.message))
  await Promise.all([host.goto(`http://127.0.0.1:${webPort}/legacy.html`), guest.goto(`http://127.0.0.1:${webPort}/legacy.html`)])
  await host.locator('[data-faction="guoyu"]').click()
  await guest.locator('[data-faction="kindergarten"]').click()
  await host.locator('#create-room').click()
  await host.locator('#network-status').filter({ hasText: /房間代碼 [A-Z2-9]{6}/ }).waitFor({ timeout: 10000 })
  const code = (await host.locator('#network-status').textContent()).match(/[A-Z2-9]{6}/)?.[0]
  assert.ok(code, '未取得房間代碼')
  await guest.locator('#room-input').fill(code)
  await guest.locator('#join-room').click()
  await host.locator('#game-overlay').waitFor({ state: 'hidden', timeout: 15000 })
  await guest.locator('#game-overlay').waitFor({ state: 'hidden', timeout: 15000 })
  await guest.locator('#snacks').filter({ hasText: /^100$/ }).waitFor({ timeout: 10000 })
  await guest.locator('[data-action="scout"]').click()
  await guest.locator('#snacks').filter({ hasText: /^70$/ }).waitFor({ timeout: 10000 })
  assert.equal(errors.length, 0, `瀏覽器執行錯誤：${errors.join('; ')}`)
  console.log(`E2E PASS：兩分頁 RTCDataChannel 連線、房間 ${code}、遠端招募與狀態同步成功`)
} catch (error) {
  await mkdir('test-results', { recursive: true })
  if (browser) for (const [index, page] of browser.contexts()[0]?.pages().entries() || []) await page.screenshot({ path: `test-results/failure-${index}.png` }).catch(() => {})
  console.error(error)
  process.exitCode = 1
} finally {
  await browser?.close()
  for (const child of children) child.kill()
}
