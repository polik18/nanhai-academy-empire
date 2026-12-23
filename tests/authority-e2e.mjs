import { spawn } from 'node:child_process'
import { strict as assert } from 'node:assert'
import { createServer } from 'node:net'
import { chromium } from 'playwright-core'

async function freePort() {
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  const port = server.address().port
  await new Promise(resolve => server.close(resolve))
  return port
}

async function waitForUrl(url) {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(url)).ok) return } catch {}
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  throw new Error('service did not become ready: ' + url)
}

async function waitFor(page, expression, message) {
  await page.waitForFunction(expression, undefined, { timeout: 20000 }).catch(() => { throw new Error(message) })
}

async function instrumentDataChannels(page) {
  await page.addInitScript(() => {
    const NativePeerConnection = window.RTCPeerConnection
    window.__nanhaiDataChannels = []
    window.RTCPeerConnection = new Proxy(NativePeerConnection, {
      construct(Target, args) {
        const peer = new Target(...args)
        const createDataChannel = peer.createDataChannel.bind(peer)
        peer.createDataChannel = (label, options) => {
          const channel = createDataChannel(label, options)
          const record = { label, opened: false, sent: 0, received: 0 }
          window.__nanhaiDataChannels.push(record)
          channel.addEventListener('open', () => { record.opened = true })
          channel.addEventListener('message', () => { record.received++ })
          const send = channel.send.bind(channel)
          channel.send = data => { record.sent++; return send(data) }
          return channel
        }
        return peer
      }
    })
    const NativeWebSocket = window.WebSocket
    window.__nanhaiWebSockets = []
    window.WebSocket = new Proxy(NativeWebSocket, {
      construct(Target, args) {
        const socket = new Target(...args)
        const record = { url: String(args[0]), opened: false, sent: 0, received: 0 }
        window.__nanhaiWebSockets.push(record)
        socket.addEventListener('open', () => { record.opened = true })
        socket.addEventListener('message', () => { record.received++ })
        const send = socket.send.bind(socket)
        socket.send = data => { record.sent++; return send(data) }
        return socket
      }
    })
  })
}

const authorityPort = await freePort()
const webPort = await freePort()
const authorityTransport = process.env.AUTHORITY_TRANSPORT || 'webrtc'
const externalAuthorityUrl = process.env.AUTHORITY_SERVER_URL?.replace(/\/$/, '')
const gameUrl = process.env.GAME_URL || `http://127.0.0.1:${webPort}/`
const healthUrl = externalAuthorityUrl
  ? `${externalAuthorityUrl.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:')}/health`
  : `http://127.0.0.1:${authorityPort}/health`
const authority = externalAuthorityUrl ? null : spawn(process.execPath, ['server/authority.mjs'], {
  cwd: process.cwd(), env: { ...process.env, AUTHORITY_HOST: '127.0.0.1', AUTHORITY_PORT: String(authorityPort) }, stdio: 'ignore'
})
const web = process.env.GAME_URL ? null : spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(webPort), '--strictPort'], {
  cwd: process.cwd(), env: { ...process.env, VITE_AUTH_SERVER_URL: externalAuthorityUrl || 'ws://127.0.0.1:' + authorityPort, VITE_AUTH_TRANSPORT: authorityTransport }, stdio: 'ignore'
})
let browser
const contexts = []

async function assertTransport(page, label) {
  const channels = await page.evaluate(() => window.__nanhaiDataChannels)
  const sockets = await page.evaluate(() => window.__nanhaiWebSockets)
  assert.ok(sockets.some(socket => socket.url.includes(externalAuthorityUrl || `127.0.0.1:${authorityPort}`) && socket.opened && socket.sent > 0 && socket.received > 0), `${label} browser did not exchange packets with the authority server over WebSocket`)
  if (authorityTransport === 'websocket') assert.equal(channels.length, 0, `${label} WebSocket-only client must not create WebRTC data channels`)
  else assert.ok(channels.some(channel => channel.label === 'nanhai-authority' && channel.opened && channel.sent > 0 && channel.received > 0), `${label} browser did not exchange authority packets over its WebRTC DataChannel`)
}

async function selectBarracks(page, team) {
  const point = await page.evaluate(teamId => window.__gameDebug?.screenPointFor('barracks', teamId), team)
  assert.ok(point, `seat ${team + 1} starting barracks was not available`)
  await page.mouse.click(point.x, point.y)
  await page.locator('#selection-name').filter({ hasText: '兵營' }).waitFor()
}

try {
  await Promise.all([waitForUrl(healthUrl), waitForUrl(gameUrl)])
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows']
  })
  const pages = []
  for (let i = 0; i < 8; i++) {
    const context = await browser.newContext()
    contexts.push(context)
    const page = await context.newPage()
    await instrumentDataChannels(page)
    page.on('pageerror', error => console.error('PAGE ERROR', error))
    page.on('console', message => { if (message.type() === 'error') console.error('BROWSER ERROR', message.text()) })
    await page.goto(gameUrl)
    pages.push(page)
  }
  const host = pages[0]
  await host.locator('#team-mode').selectOption('4v4')
  await host.locator('#map-choice').selectOption('lowland')
  await host.locator('#nuclear-era-enabled').check()
  await host.locator('#create-room').click()
  await waitFor(host, () => document.querySelector('#network-status')?.textContent?.includes('房間代碼：'), 'authority host room was not created: ' + await host.locator('#network-status').textContent().catch(() => 'missing status'))
  const code = (await host.locator('#network-status').textContent()).match(/[A-Z0-9]{6}/)?.[0]
  assert.ok(code, 'authority room code missing')
  for (let i = 1; i < 8; i++) {
    await pages[i].locator('#join-room-open').click()
    await pages[i].locator('#room-code').fill(code)
    await pages[i].locator('#join-room').click()
  }
  await waitFor(host, () => document.querySelector('#network-status')?.textContent?.includes('真人 8/8'), 'all eight players did not connect to the authority')
  await Promise.all(pages.map((page, team) => waitFor(page, () => document.querySelector('#network-status')?.textContent?.includes('核能時代開啟'), `seat ${team + 1} did not receive the enabled nuclear-era room rule`)))
  await waitFor(host, () => { const rows=[...document.querySelectorAll('#room-roster [data-seat]')]; return rows.length===8&&rows.filter(row=>row.classList.contains('connected')).length===8&&rows.some(row=>row.textContent?.includes(' ms')) }, 'authority lobby did not show eight connected seats with measured latency')
  assert.equal(await pages[7].evaluate(() => window.localStorage.getItem('nanhai-v2-client-id') !== null), true)
  await Promise.all(pages.map(page => page.locator('#ready-online').waitFor({ state: 'visible' })))
  await Promise.all(pages.map(page => page.locator('#ready-online').click()))
  await waitFor(host, () => [...document.querySelectorAll('#room-roster [data-seat]')].filter(row=>row.classList.contains('ready')).length===8, 'authority lobby did not render eight ready players')
  await waitFor(host, () => { const button = document.querySelector('#start-online'); return button && !button.disabled }, 'authority host did not enable start after every player was ready')
  await host.locator('#start-online').click()
  await Promise.all(pages.map(page => page.locator('#top-hud').waitFor({ state: 'visible' })))
  await Promise.all(pages.map(page => page.locator('#battle-info').filter({ hasText: '我方 24' }).waitFor()))
  await host.keyboard.press('a')
  const worldBox = await host.locator('#world').boundingBox()
  await host.keyboard.down('Shift')
  await host.mouse.click(worldBox.x + worldBox.width * .58, worldBox.y + worldBox.height * .52, { button: 'right' })
  await host.keyboard.up('Shift')
  await waitFor(host, () => document.querySelector('#selection-detail')?.textContent?.includes('攻擊移動中'), 'authority shift-right-click order did not reach and restore from the server')
  await host.keyboard.press('p')
  await host.mouse.click(worldBox.x + worldBox.width * .62, worldBox.y + worldBox.height * .56, { button: 'right' })
  await waitFor(host, () => document.querySelector('#selection-detail')?.textContent?.includes('巡邏中'), 'authority patrol order was not synchronized back from the server')
  await host.keyboard.press('g')
  await host.mouse.click(worldBox.x + worldBox.width * .6, worldBox.y + worldBox.height * .6, { button: 'right' })
  await waitFor(host, () => document.querySelector('#selection-detail')?.textContent?.includes('守衛中'), 'authority guard order was not synchronized back from the server')
  await waitFor(host, () => {
    const badge = document.querySelector('#network-quality')
    return badge && !badge.classList.contains('hidden') && /伺服器 \d+ ms/.test(badge.textContent)
  }, 'authority server latency was not shown in the in-game HUD')
  await selectBarracks(pages[7], 7)
  await pages[7].locator('[data-tab="train"]').click()
  await pages[7].locator('#command-grid button').filter({ hasText: '步兵' }).click()
  await waitFor(pages[7], () => Number(document.querySelector('#resource-hud .food strong')?.textContent) < 420, 'eighth-seat action did not receive an authoritative state update')
  assert.equal(await pages[7].locator('#resource-hud .food strong').textContent(), '365')
  assert.equal(await pages[0].locator('#resource-hud .food strong').textContent(), '420', 'guest action leaked into host private wallet')
  assert.equal(await pages[4].locator('#resource-hud .food strong').textContent(), '420', 'guest action leaked into allied private wallet')
  await selectBarracks(host, 0)
  await host.locator('[data-tab="train"]').click()
  await host.locator('#command-grid button').filter({ hasText: '步兵' }).click()
  await waitFor(host, () => document.querySelector('#resource-hud .food strong')?.textContent === '365', 'authority host action did not update from the server snapshot')
  assert.equal(await pages[7].locator('#resource-hud .food strong').textContent(), '365', 'host action leaked into guest private wallet')
  await pages[7].close()
  await waitFor(host, () => document.querySelector('#network-status')?.textContent?.includes('7/8 人'), 'disconnected authority seat did not transition to AI control')
  await host.close()
  await waitFor(pages[1], () => document.querySelector('#network-status')?.textContent?.includes('6/8 人'), 'authority game stopped or host seat was not marked disconnected')
  await selectBarracks(pages[1], 1)
  await pages[1].locator('[data-tab="train"]').click()
  await pages[1].locator('#command-grid button').filter({ hasText: '步兵' }).click()
  await waitFor(pages[1], () => document.querySelector('#resource-hud .food strong')?.textContent === '365', 'remaining players could not issue actions after creator disconnected')
  const returningHost = await contexts[0].newPage()
  await instrumentDataChannels(returningHost)
  returningHost.on('pageerror', error => console.error('PAGE ERROR', error))
  await returningHost.goto(gameUrl)
  await returningHost.locator('#join-room-open').click()
  await returningHost.locator('#room-code').fill(code)
  await returningHost.locator('#join-room').click()
  await returningHost.locator('#top-hud').waitFor({ state: 'visible' })
  await waitFor(pages[1], () => document.querySelector('#network-status')?.textContent?.includes('7/8 人'), 'disconnected room creator did not reclaim its original seat')
  assert.equal(await returningHost.locator('#resource-hud .food strong').textContent(), '365', 'returning room creator did not restore its private authoritative state')
  const returningPlayer = await contexts[7].newPage()
  await instrumentDataChannels(returningPlayer)
  returningPlayer.on('pageerror', error => console.error('PAGE ERROR', error))
  await returningPlayer.goto(gameUrl)
  await returningPlayer.locator('#join-room-open').click()
  await returningPlayer.locator('#room-code').fill(code)
  await returningPlayer.locator('#join-room').click()
  await returningPlayer.locator('#top-hud').waitFor({ state: 'visible' })
  await waitFor(returningHost, () => document.querySelector('#network-status')?.textContent?.includes('8/8 人'), 'reconnecting authority player did not reclaim its seat')
  assert.equal(await returningPlayer.locator('#resource-hud .food strong').textContent(), '365', 'reconnecting player did not restore the latest private state')
  const connectedPages = [...pages.slice(1, 7), returningHost, returningPlayer]
  for (const page of connectedPages) await assertTransport(page, '4v4')
  await Promise.all(connectedPages.map(page => page.close()))

  const ffaPages = []
  for (let i = 0; i < 8; i++) {
    const page = await contexts[i].newPage()
    await instrumentDataChannels(page)
    page.on('pageerror', error => console.error('PAGE ERROR', error))
    await page.goto(gameUrl)
    ffaPages.push(page)
  }
  await ffaPages[0].locator('#room-size').selectOption('8')
  await ffaPages[0].locator('#team-mode').selectOption('ffa')
  await ffaPages[0].locator('#create-room').click()
  await waitFor(ffaPages[0], () => document.querySelector('#network-status')?.textContent?.includes('房間代碼：'), 'authority FFA host room was not created')
  const ffaCode = (await ffaPages[0].locator('#network-status').textContent()).match(/[A-Z0-9]{6}/)?.[0]
  assert.ok(ffaCode, 'authority FFA room code missing')
  for (let i = 1; i < 8; i++) {
    await ffaPages[i].locator('#join-room-open').click()
    await ffaPages[i].locator('#room-code').fill(ffaCode)
    await ffaPages[i].locator('#join-room').click()
  }
  await waitFor(ffaPages[0], () => document.querySelector('#network-status')?.textContent?.includes('真人 8/8'), 'eight FFA players did not connect over DataChannel')
  await waitFor(ffaPages[0], () => [...document.querySelectorAll('#room-roster [data-seat]')].length===8, 'authority FFA lobby did not render all eight seats')
  await Promise.all(ffaPages.map(page => page.locator('#ready-online').waitFor({ state: 'visible' })))
  await Promise.all(ffaPages.map(page => page.locator('#ready-online').click()))
  await waitFor(ffaPages[0], () => { const button = document.querySelector('#start-online'); return button && !button.disabled }, 'authority FFA host did not enable start after every player was ready')
  await ffaPages[0].locator('#start-online').click()
  await Promise.all(ffaPages.map(page => page.locator('#top-hud').waitFor({ state: 'visible' })))
  await Promise.all(ffaPages.map(page => waitFor(page, () => document.querySelector('#battle-info')?.textContent?.startsWith('地圖 '), 'FFA battle state was not rendered for every player')))
  await selectBarracks(ffaPages[7], 7)
  await ffaPages[7].locator('[data-tab="train"]').click()
  await ffaPages[7].locator('#command-grid button').filter({ hasText: '步兵' }).click()
  await waitFor(ffaPages[7], () => document.querySelector('#resource-hud .food strong')?.textContent === '365', 'eighth-seat FFA action did not receive an authoritative DataChannel snapshot')
  assert.equal(await ffaPages[0].locator('#resource-hud .food strong').textContent(), '420', 'FFA player action leaked into host private wallet')
  for (let i = 0; i < 7; i++) {
    await ffaPages[i].locator('#menu-button').click()
    await ffaPages[i].locator('#surrender').click()
  }
  await waitFor(ffaPages[7], () => document.querySelector('#result-title')?.textContent === '征服勝利', 'authority FFA did not declare the sole surviving player as winner')
  await waitFor(ffaPages[0], () => document.querySelector('#result-title')?.textContent === '戰役失利', 'surrendering authority FFA player did not receive the final result')
  assert.equal(await ffaPages[0].locator('#result-title').textContent(), '戰役失利', 'surrendering FFA player received the wrong result')
  for (const page of ffaPages) {
    await assertTransport(page, 'FFA')
  }
  console.log(`AUTHORITY UI E2E PASS：8 席 4v4／FFA ${authorityTransport}、FFA 勝負、重連及私人資源隔離`)
} finally {
  for (const context of contexts) await context.close().catch(() => {})
  await browser?.close()
  if (authority) authority.kill()
  if (web) web.kill()
}
