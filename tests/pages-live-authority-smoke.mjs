import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const url = process.env.PAGES_LIVE_AUTHORITY_URL || 'https://polik18.github.io/nanhai-academy-empire/?test-christmas=off'
const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), headless: true, args: ['--no-sandbox'] })
const contexts = []

async function makePage() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  contexts.push(context)
  const page = await context.newPage()
  page.setDefaultTimeout(30_000)
  await page.addInitScript(() => {
    const NativeWebSocket = window.WebSocket
    window.__pagesAuthoritySockets = []
    window.WebSocket = new Proxy(NativeWebSocket, {
      construct(Target, args) {
        const socket = new Target(...args)
        const record = { url: String(args[0]), open: false, sent: 0, received: 0, receivedTypes: [], sentActionKinds: [] }
        window.__pagesAuthoritySockets.push(record)
        socket.addEventListener('open', () => { record.open = true })
        socket.addEventListener('message', event => {
          record.received++
          if (typeof event.data !== 'string') return
          try {
            const message = JSON.parse(event.data)
            if (typeof message.type === 'string') record.receivedTypes.push(message.type)
          } catch {}
        })
        const send = socket.send.bind(socket)
        socket.send = data => {
          record.sent++
          if (typeof data === 'string') {
            try {
              const message = JSON.parse(data)
              if (message.type === 'action' && typeof message.action?.kind === 'string') record.sentActionKinds.push(message.action.kind)
            } catch {}
          }
          return send(data)
        }
        return socket
      }
    })
  })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.locator('#art-loading').waitFor({ state: 'hidden', timeout: 60_000 })
  const advanced = page.locator('#intro-advanced-settings')
  if (await advanced.count() && !(await advanced.evaluate(element => element.open))) await advanced.locator('summary').click()
  return page
}

try {
  const [host, guest] = await Promise.all([makePage(), makePage()])
  await host.locator('#create-room').click()
  await host.waitForFunction(() => /房間代碼：/.test(document.querySelector('#network-status')?.textContent || ''), undefined, { timeout: 20_000 })
  const roomCode = (await host.locator('#network-status').textContent()).match(/[A-HJ-NP-Z2-9]{6}/)?.[0]
  assert.ok(roomCode, 'public Pages authority host did not display a six-character room code')

  await guest.locator('#join-room-open').click()
  await guest.locator('#room-code').fill(roomCode)
  await guest.locator('#join-room').click()
  await host.waitForFunction(() => /真人 2\/2/.test(document.querySelector('#network-status')?.textContent || ''), undefined, { timeout: 20_000 })
  await Promise.all([host, guest].map(page => page.locator('#ready-online').click()))
  await host.waitForFunction(() => !document.querySelector('#start-online')?.disabled, undefined, { timeout: 10_000 })
  await host.locator('#start-online').click()

  for (const page of [host, guest]) {
    await page.locator('#top-hud').waitFor({ state: 'visible', timeout: 20_000 })
    await page.waitForFunction(() => document.querySelector('#battle-info')?.textContent?.startsWith('地圖 '), undefined, { timeout: 20_000 })
    await page.waitForFunction(() => window.__pagesAuthoritySockets?.some(socket => socket.url.endsWith('/authority') && socket.open && socket.sent > 0 && socket.received > 0), undefined, { timeout: 20_000 })
    await page.waitForFunction(() => window.__pagesAuthoritySockets?.some(socket => socket.url.endsWith('/authority') && socket.receivedTypes.includes('start') && socket.receivedTypes.some(type => type === 'snapshot' || type === 'snapshot-delta')), undefined, { timeout: 20_000 })
  }

  await host.keyboard.press('a')
  await host.keyboard.press('g')
  await host.locator('#world').click({ button: 'right', position: { x: 720, y: 420 } })
  await host.waitForFunction(() => window.__pagesAuthoritySockets?.some(socket => socket.url.endsWith('/authority') && socket.sentActionKinds.includes('command')), undefined, { timeout: 10_000 })
  await host.waitForFunction(() => window.__pagesAuthoritySockets?.some(socket => socket.url.endsWith('/authority') && socket.receivedTypes.includes('action-accepted')), undefined, { timeout: 10_000 })
  const guestSnapshotsAfterAcceptance = await guest.evaluate(() => window.__pagesAuthoritySockets?.filter(socket => socket.url.endsWith('/authority')).reduce((count, socket) => count + socket.receivedTypes.filter(type => type === 'snapshot' || type === 'snapshot-delta').length, 0) || 0)
  await guest.waitForFunction(previous => window.__pagesAuthoritySockets?.filter(socket => socket.url.endsWith('/authority')).reduce((count, socket) => count + socket.receivedTypes.filter(type => type === 'snapshot' || type === 'snapshot-delta').length, 0) > previous, guestSnapshotsAfterAcceptance, { timeout: 10_000 })

  const sockets = await Promise.all([host, guest].map(page => page.evaluate(() => window.__pagesAuthoritySockets)))
  assert.ok(sockets.every(rows => rows.some(socket => socket.url.endsWith('/authority') && socket.open && socket.sent > 0 && socket.receivedTypes.includes('start') && socket.receivedTypes.some(type => type === 'snapshot' || type === 'snapshot-delta'))), 'both published Pages clients must receive the initial game checkpoint and later state updates through the Authority Worker')
  assert.ok(sockets[0].some(socket => socket.url.endsWith('/authority') && socket.sentActionKinds.includes('command') && socket.receivedTypes.includes('action-accepted')), 'the host command must travel through the Authority Worker and receive its acceptance')
  console.log(`Published Pages Authority smoke passed for room ${roomCode}: both clients received Worker state, and a host command was accepted before the guest received a later update.`)
} finally {
  for (const context of contexts) await context.close().catch(() => {})
  await browser.close()
}
