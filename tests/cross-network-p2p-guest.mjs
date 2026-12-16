import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright-core'

const code = String(process.argv[2] || process.env.ROOM_CODE || '').trim().toUpperCase()
assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/, 'room code must be a six-character P2P room')
const appUrl = process.env.P2P_SMOKE_APP_URL || 'https://polik18.github.io/nanhai-academy-empire/'
const networkProfile = process.env.P2P_NETWORK_PROFILE || 'normal'
const soakMinutes = Number(process.env.P2P_SOAK_MINUTES || 0)
assert.ok(['normal', 'lossy'].includes(networkProfile), 'P2P_NETWORK_PROFILE must be normal or lossy')
assert.ok(Number.isInteger(soakMinutes) && soakMinutes >= 0 && soakMinutes <= 8, 'P2P_SOAK_MINUTES must be an integer from 0 to 8')
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  headless: true,
  args: ['--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding']
})

let netemDevice = null
try {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
  const page = await context.newPage()
  page.setDefaultTimeout(120_000)
  await page.addInitScript(() => {
    const NativePeerConnection = window.RTCPeerConnection
    window.__p2pSmoke = { peers: [], channels: [], candidates: [], iceErrors: [] }
    const capture = channel => {
      const record = { label: channel.label, state: channel.readyState, sent: 0, received: 0, snapshots: 0 }
      window.__p2pSmoke.channels.push(record)
      channel.addEventListener('open', () => { record.state = 'open' })
      channel.addEventListener('message', event => {
        record.received++
        if (typeof event.data === 'string') { try { if (['snapshot', 'snapshot-delta'].includes(JSON.parse(event.data).type)) record.snapshots++ } catch {} }
      })
      const send = channel.send.bind(channel)
      channel.send = data => { record.sent++; return send(data) }
    }
    window.RTCPeerConnection = new Proxy(NativePeerConnection, {
      construct(Target, args) {
        const peer = new Target(...args)
        window.__p2pSmoke.peers.push(peer)
        peer.addEventListener('icecandidate', event => {
          if (event.candidate?.candidate) {
            const type = event.candidate.candidate.match(/\btyp\s+(\w+)/)?.[1] || 'unknown'
            window.__p2pSmoke.candidates.push(type)
          }
        })
        peer.addEventListener('icecandidateerror', event => window.__p2pSmoke.iceErrors.push({ code: event.errorCode, text: event.errorText }))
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
  if (networkProfile === 'lossy') {
    const routes = execFileSync('ip', ['route', 'show', 'default'], { encoding: 'utf8' })
    netemDevice = routes.match(/\bdev\s+(\S+)/)?.[1] || null
    assert.ok(netemDevice, 'cannot identify the GitHub runner interface for packet-loss testing')
    execFileSync('sudo', ['tc', 'qdisc', 'replace', 'dev', netemDevice, 'root', 'netem', 'delay', '80ms', '20ms', 'loss', '2%'])
    console.log(`P2P impairment enabled on guest egress (${netemDevice}): 80 ms ±20 ms delay, 2% packet loss`)
  }
  await page.locator('#room-code').fill(code)
  await page.locator('#join-room').click()
  await page.waitForFunction(() => !document.querySelector('#ready-online')?.classList.contains('hidden'), undefined, { timeout: 120_000 }).catch(async () => {
    const details = await page.evaluate(async () => ({
      status: document.querySelector('#network-status')?.textContent,
      peers: window.__p2pSmoke.peers.map(peer => ({ connectionState: peer.connectionState, iceConnectionState: peer.iceConnectionState, iceGatheringState: peer.iceGatheringState, signalingState: peer.signalingState, localDescriptionSet: Boolean(peer.localDescription), remoteDescriptionSet: Boolean(peer.remoteDescription) })),
      channels: window.__p2pSmoke.channels,
      gatheredCandidateTypes: window.__p2pSmoke.candidates,
      iceErrors: window.__p2pSmoke.iceErrors
    }))
    throw new Error(`P2P peer did not connect before lobby readiness; diagnostics=${JSON.stringify(details)}`)
  })
  await page.locator('#ready-online').click()
  await page.locator('#top-hud').waitFor({ state: 'visible', timeout: 360_000 })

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
  const soakSamples = []
  const end = Date.now() + soakMinutes * 60_000
  let priorReceived = channels.find(channel => channel.label.startsWith('game-'))?.received ?? 0
  while (Date.now() < end) {
    await delay(Math.min(15_000, end - Date.now()))
    const state = await page.evaluate(() => ({
      peer: window.__p2pSmoke.peers[0]?.connectionState,
      ice: window.__p2pSmoke.peers[0]?.iceConnectionState,
      channel: window.__p2pSmoke.channels.find(item => item.label.startsWith('game-'))?.state,
      snapshots: window.__p2pSmoke.channels.find(item => item.label.startsWith('game-'))?.snapshots ?? 0
    }))
    assert.equal(state.peer, 'connected', `peer disconnected during ${soakMinutes}-minute soak: ${JSON.stringify(state)}`)
    assert.ok(state.ice === 'connected' || state.ice === 'completed', `ICE disconnected during ${soakMinutes}-minute soak: ${JSON.stringify(state)}`)
    assert.equal(state.channel, 'open', `game DataChannel closed during ${soakMinutes}-minute soak: ${JSON.stringify(state)}`)
    assert.ok(state.snapshots > priorReceived, `no host snapshots arrived during 15-second soak interval: ${JSON.stringify(state)}`)
    priorReceived = state.snapshots
    soakSamples.push(state.snapshots)
  }
  console.log(`CROSS-NETWORK P2P GUEST PASS：room ${code}; profile ${networkProfile}; soak ${soakMinutes} min (${soakSamples.length} stable intervals); direct game DataChannel action applied; ICE ${JSON.stringify(route)}`)
  await context.close()
} finally {
  if (netemDevice) execFileSync('sudo', ['tc', 'qdisc', 'del', 'dev', netemDevice, 'root'], { stdio: 'ignore' })
  await browser.close().catch(() => {})
}
