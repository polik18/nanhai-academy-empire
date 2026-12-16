import { strict as assert } from 'node:assert'
import { chromium } from 'playwright-core'

const cdpUrl = process.env.REMOTE_CHROME_CDP_URL
if (!cdpUrl) throw new Error('Set REMOTE_CHROME_CDP_URL to the remote device Chrome DevTools endpoint')
const appUrl = process.env.CROSS_DEVICE_APP_URL || 'http://127.0.0.1:5173/'
const localBrowser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding']
})
const remoteBrowser = await chromium.connectOverCDP(cdpUrl)
const contexts = []

async function makePage(browser) {
  const context = await browser.newContext()
  contexts.push(context)
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  page.on('pageerror', error => console.error('PAGE ERROR', error.message))
  page.on('console', message => { if (message.type() === 'error') console.error('BROWSER ERROR', message.text()) })
  await page.addInitScript(() => {
    const NativePeerConnection = window.RTCPeerConnection
    window.__nanhaiCrossDeviceChannels = []
    window.__nanhaiRtcPeers = []
    const recordedChannels = new WeakSet()
    const recordChannel = channel => {
      if (recordedChannels.has(channel)) return
      recordedChannels.add(channel)
      const record = { label: channel.label, opened: channel.readyState === 'open', sent: 0, received: 0 }
      window.__nanhaiCrossDeviceChannels.push(record)
      channel.addEventListener('open', () => { record.opened = true })
      channel.addEventListener('message', () => { record.received++ })
      const send = channel.send.bind(channel)
      channel.send = data => { record.sent++; return send(data) }
    }
    window.RTCPeerConnection = new Proxy(NativePeerConnection, {
      construct(Target, args) {
        const peer = new Target(...args)
        window.__nanhaiRtcPeers.push(peer)
        peer.addEventListener('datachannel', event => recordChannel(event.channel))
        const createDataChannel = peer.createDataChannel.bind(peer)
        peer.createDataChannel = (label, options) => {
          const channel = createDataChannel(label, options)
          recordChannel(channel)
          return channel
        }
        return peer
      }
    })
  })
  await page.goto(appUrl)
  return page
}

try {
  // One Windows host and guest plus two Mac guests make a real cross-device 2v2.
  const windowsHost = await makePage(remoteBrowser)
  const windowsGuest = await makePage(remoteBrowser)
  const macGuestA = await makePage(localBrowser)
  const macGuestB = await makePage(localBrowser)
  const pages = [windowsHost, windowsGuest, macGuestA, macGuestB]

  assert.match(await windowsHost.evaluate(() => navigator.userAgent), /Windows NT/, 'remote browser is not running on Windows')
  for (const page of [macGuestA, macGuestB]) assert.match(await page.evaluate(() => navigator.userAgent), /Macintosh/, 'local browser is not running on macOS')

  await windowsHost.locator('#team-mode').selectOption('2v2')
  await windowsHost.locator('#map-choice').selectOption('lowland')
  await windowsHost.locator('#create-room').click()
  await windowsHost.waitForFunction(() => document.querySelector('#network-status')?.textContent?.includes('房間代碼：'), undefined, { timeout: 20000 }).catch(async () => {
    throw new Error('Windows host did not create a room: ' + await windowsHost.locator('#network-status').textContent().catch(() => 'status missing'))
  })
  const code = (await windowsHost.locator('#network-status').textContent()).match(/[A-Z0-9]{6}/)?.[0]
  assert.ok(code, 'cross-device room code missing')

  for (const page of [windowsGuest, macGuestA, macGuestB]) {
    await page.locator('#room-code').fill(code)
    await page.locator('#join-room').click()
  }
  await windowsHost.waitForFunction(() => document.querySelector('#network-status')?.textContent?.includes('4/4 人'))
  await windowsHost.locator('#start-online').click()
  await Promise.all(pages.map(page => page.locator('#top-hud').waitFor({ state: 'visible' })))
  await Promise.all(pages.map(page => page.waitForFunction(() => document.querySelector('#battle-info')?.textContent?.startsWith('地圖 '))))

  await macGuestA.locator('[data-tab="train"]').click()
  await macGuestA.locator('#command-grid button').filter({ hasText: '步兵' }).click()
  await macGuestA.waitForFunction(() => document.querySelector('#resource-hud .food strong')?.textContent === '365')
  for (const page of [windowsHost, windowsGuest, macGuestB]) assert.equal(await page.locator('#resource-hud .food strong').textContent(), '420', 'cross-device action leaked into another player wallet')

  for (const page of pages) {
    const channels = await page.evaluate(() => window.__nanhaiCrossDeviceChannels)
    assert.ok(channels.some(channel => channel.label.startsWith('game-') && channel.opened && channel.sent > 0 && channel.received > 0), 'a cross-device player did not exchange peer-to-peer game DataChannel packets')
  }
  const routeReports = []
  for (const page of pages) {
    const route = await page.evaluate(async () => {
      const peer = window.__nanhaiRtcPeers[0]
      if (!peer) return null
      const stats = await peer.getStats()
      const pair = [...stats.values()].filter(item => item.type === 'candidate-pair' && item.state === 'succeeded' && item.nominated && item.bytesSent > 0 && item.bytesReceived > 0).sort((a, b) => (b.bytesSent + b.bytesReceived) - (a.bytesSent + a.bytesReceived))[0]
      if (!pair) return { state: peer.connectionState, selectedPair: false }
      return {
        state: peer.connectionState,
        selectedPair: true,
        localCandidateType: stats.get(pair.localCandidateId)?.candidateType,
        remoteCandidateType: stats.get(pair.remoteCandidateId)?.candidateType,
        rttMs: Number.isFinite(pair.currentRoundTripTime) ? Math.round(pair.currentRoundTripTime * 1000) : null
      }
    })
    assert.ok(route?.selectedPair, 'cross-device browser has no nominated ICE pair carrying DataChannel traffic')
    routeReports.push(route)
  }
  console.log('CROSS-DEVICE E2E PASS：Windows + macOS 兩台設備完成 WebRTC P2P 2v2、房主端模擬、指令同步及陣營資源隔離；ICE 路徑 ' + JSON.stringify(routeReports))
} finally {
  for (const context of contexts) await context.close().catch(() => {})
  await remoteBrowser.close().catch(() => {})
  await localBrowser.close().catch(() => {})
}
