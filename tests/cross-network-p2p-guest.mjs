import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const code = String(process.argv[2] || process.env.ROOM_CODE || '').trim().toUpperCase()
assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/, 'room code must be a six-character P2P room')
const appUrl = process.env.P2P_SMOKE_APP_URL || 'https://polik18.github.io/nanhai-academy-empire/'
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  headless: true,
  args: ['--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding']
})

try {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
  const page = await context.newPage()
  page.setDefaultTimeout(45_000)
  await page.addInitScript(() => {
    const NativePeerConnection = window.RTCPeerConnection
    window.__p2pSmoke = { peers: [], channels: [] }
    const capture = channel => {
      const record = { label: channel.label, state: channel.readyState, sent: 0, received: 0 }
      window.__p2pSmoke.channels.push(record)
      channel.addEventListener('open', () => { record.state = 'open' })
      channel.addEventListener('message', () => { record.received++ })
      const send = channel.send.bind(channel)
      channel.send = data => { record.sent++; return send(data) }
    }
    window.RTCPeerConnection = new Proxy(NativePeerConnection, {
      construct(Target, args) {
        const peer = new Target(...args)
        window.__p2pSmoke.peers.push(peer)
        peer.addEventListener('datachannel', event => capture(event.channel))
        const create = peer.createDataChannel.bind(peer)
        peer.createDataChannel = (label, options) => {
          const channel = create(label, options)
          capture(channel)
          return channel
        }
        return peer
      }
    })
  })
  await page.goto(appUrl, { waitUntil: 'domcontentloaded' })
  await page.locator('#intro h1').waitFor()
  await page.locator('#room-code').fill(code)
  await page.locator('#join-room').click()
  await page.locator('#ready-online').waitFor({ state: 'visible' })
  await page.locator('#ready-online').click()
  await page.locator('#top-hud').waitFor({ state: 'visible', timeout: 360_000 })
  await page.waitForFunction(() => document.querySelector('#battle-info')?.textContent?.includes('敵方 3'), undefined, { timeout: 30_000 })

  await page.locator('[data-tab="train"]').click()
  await page.locator('#command-grid button').filter({ hasText: '步兵' }).click()
  await page.locator('#toast').filter({ hasText: '步兵已加入訓練佇列' }).waitFor()
  await page.waitForFunction(() => document.querySelector('#resource-hud .food strong')?.textContent === '365', undefined, { timeout: 45_000 })

  const channels = await page.evaluate(() => window.__p2pSmoke.channels)
  assert.ok(channels.some(channel => channel.label.startsWith('game-') && channel.state === 'open' && channel.sent > 0 && channel.received > 0), 'guest gameplay packets did not use its peer DataChannel')
  const route = await page.evaluate(async () => {
    const peer = window.__p2pSmoke.peers[0]
    if (!peer) return null
    const stats = await peer.getStats()
    const pair = [...stats.values()].filter(item => item.type === 'candidate-pair' && item.state === 'succeeded' && item.nominated && item.bytesSent > 0 && item.bytesReceived > 0).sort((a, b) => (b.bytesSent + b.bytesReceived) - (a.bytesSent + a.bytesReceived))[0]
    if (!pair) return null
    return {
      connectionState: peer.connectionState,
      localCandidateType: stats.get(pair.localCandidateId)?.candidateType,
      remoteCandidateType: stats.get(pair.remoteCandidateId)?.candidateType,
      roundTripTimeMs: Number.isFinite(pair.currentRoundTripTime) ? Math.round(pair.currentRoundTripTime * 1000) : null,
      bytesSent: pair.bytesSent,
      bytesReceived: pair.bytesReceived
    }
  })
  assert.ok(route, 'no nominated ICE candidate pair carried gameplay data')
  assert.equal(route.connectionState, 'connected')
  console.log(`CROSS-NETWORK P2P GUEST PASS：room ${code}; direct game DataChannel action applied; ICE ${JSON.stringify(route)}`)
  await context.close()
} finally {
  await browser.close().catch(() => {})
}
