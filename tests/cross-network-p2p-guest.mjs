import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright-core'
import { getP2PNetworkProfile } from './p2p-network-profiles.mjs'

const code = String(process.argv[2] || process.env.ROOM_CODE || '').trim().toUpperCase()
assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/, 'room code must be a six-character P2P room')
const appUrl = process.env.P2P_SMOKE_APP_URL || 'https://polik18.github.io/nanhai-academy-empire/'
const networkProfile = process.env.P2P_NETWORK_PROFILE || 'normal'
const impairmentProfile = getP2PNetworkProfile(networkProfile)
const soakMinutes = Number(process.env.P2P_SOAK_MINUTES || 0)
assert.ok(Number.isInteger(soakMinutes) && soakMinutes >= 0 && soakMinutes <= 120, 'P2P_SOAK_MINUTES must be an integer from 0 to 120')
if (impairmentProfile.kind === 'udp-blocked') assert.equal(soakMinutes, 0, 'UDP-blocked path checks do not run a connected-game soak')
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  headless: true,
  args: ['--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding']
})

let netemDevice = null
let udpBlockedDevice = null
try {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
  const page = await context.newPage()
  page.setDefaultTimeout(120_000)
  await page.addInitScript(() => {
    const NativePeerConnection = window.RTCPeerConnection
    window.__p2pSmoke = { peers: [], channels: [], candidates: [], iceErrors: [] }
    const capture = channel => {
      const record = { label: channel.label, state: channel.readyState, sent: 0, received: 0, snapshots: 0, lastSnapshotAt: 0 }
      window.__p2pSmoke.channels.push(record)
      channel.addEventListener('open', () => { record.state = 'open' })
      channel.addEventListener('close', () => { record.state = channel.readyState })
      channel.addEventListener('error', () => { record.error = true })
      channel.addEventListener('message', event => {
        record.received++
        if (typeof event.data === 'string') { try { if (['snapshot', 'snapshot-delta'].includes(JSON.parse(event.data).type)) { record.snapshots++; record.lastSnapshotAt = Date.now() } } catch {} }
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
  if (impairmentProfile.kind === 'netem') {
    const routes = execFileSync('ip', ['route', 'show', 'default'], { encoding: 'utf8' })
    netemDevice = routes.match(/\bdev\s+(\S+)/)?.[1] || null
    assert.ok(netemDevice, 'cannot identify the GitHub runner interface for packet-loss testing')
    execFileSync('sudo', ['tc', 'qdisc', 'replace', 'dev', netemDevice, 'root', 'netem', 'delay', `${impairmentProfile.delayMs}ms`, `${impairmentProfile.jitterMs}ms`, 'loss', `${impairmentProfile.lossPercent}%`])
    console.log(`P2P impairment enabled on guest egress (${netemDevice}): ${impairmentProfile.delayMs} ms ±${impairmentProfile.jitterMs} ms delay, ${impairmentProfile.lossPercent}% packet loss`)
  } else if (impairmentProfile.kind === 'udp-blocked') {
    const routes = execFileSync('ip', ['route', 'show', 'default'], { encoding: 'utf8' })
    udpBlockedDevice = routes.match(/\bdev\s+(\S+)/)?.[1] || null
    assert.ok(udpBlockedDevice, 'cannot identify the GitHub runner interface for UDP restriction testing')
    execFileSync('sudo', ['iptables', '-I', 'OUTPUT', '1', '-o', udpBlockedDevice, '-p', 'udp', '-j', 'REJECT'])
    console.log(`UDP egress blocked on guest interface ${udpBlockedDevice}; WebSocket signaling remains on TCP`)
  }
  await page.locator('#intro-advanced-settings > summary').click()
  await page.locator('#join-room-open').click()
  await page.locator('#room-code').fill(code)
  await page.locator('#join-room').click()
  const dataChannelReady = await page.waitForFunction(udpBlocked => {
    const channelOpen = window.__p2pSmoke.channels.some(channel => channel.label.startsWith('game-') && channel.state === 'open')
    const directConnectionFailed = /無法建立 WebRTC 直連/.test(document.querySelector('#network-status')?.textContent || '')
    return channelOpen || (udpBlocked && directConnectionFailed)
  }, networkProfile === 'udp-blocked', { timeout: networkProfile === 'udp-blocked' ? 90_000 : 120_000 }).then(() => page.evaluate(() => window.__p2pSmoke.channels.some(channel => channel.label.startsWith('game-') && channel.state === 'open'))).catch(async () => {
    const details = await page.evaluate(async () => ({
      status: document.querySelector('#network-status')?.textContent,
      peers: window.__p2pSmoke.peers.map(peer => ({ connectionState: peer.connectionState, iceConnectionState: peer.iceConnectionState, iceGatheringState: peer.iceGatheringState, signalingState: peer.signalingState, localDescriptionSet: Boolean(peer.localDescription), remoteDescriptionSet: Boolean(peer.remoteDescription) })),
      channels: window.__p2pSmoke.channels,
      gatheredCandidateTypes: window.__p2pSmoke.candidates,
      iceErrors: window.__p2pSmoke.iceErrors
    }))
    if (networkProfile === 'udp-blocked' && /無法建立 WebRTC 直連/.test(details.status || '')) {
      assert.ok(details.peers.length > 0, 'UDP-blocked test did not create a WebRTC peer')
      assert.match(details.status, /免費直連/, 'UDP-blocked UI should explain that only free direct connectivity is available')
      assert.match(details.status, /TURN 中繼/, 'UDP-blocked UI should explicitly identify that TURN relay is unavailable')
      console.log(`UDP-BLOCKED P2P EXPECTED FAILURE PASS：signaling stayed available over TCP, no P2P lobby formed, player was shown the no-TURN network error; ${JSON.stringify(details)}`)
      return false
    }
    throw new Error(`P2P DataChannel did not open before timeout; diagnostics=${JSON.stringify(details)}`)
  })
  if (networkProfile === 'udp-blocked') {
    if (dataChannelReady) {
      const route = await page.evaluate(async () => {
        const peer = window.__p2pSmoke.peers[0]
        if (!peer) return null
        const stats = await peer.getStats()
        const pair = [...stats.values()]
          .filter(item => item.type === 'candidate-pair' && item.state === 'succeeded' && item.nominated && item.bytesSent > 0 && item.bytesReceived > 0)
          .sort((a, b) => (b.bytesSent + b.bytesReceived) - (a.bytesSent + a.bytesReceived))[0]
        if (!pair) return { connectionState: peer.connectionState, iceConnectionState: peer.iceConnectionState, pairs: [...stats.values()].filter(item => item.type === 'candidate-pair') }
        const local = stats.get(pair.localCandidateId), remote = stats.get(pair.remoteCandidateId)
        return {
          connectionState: peer.connectionState,
          iceConnectionState: peer.iceConnectionState,
          pair: {
            protocol: pair.protocol,
            localCandidateType: local?.candidateType,
            localProtocol: local?.protocol,
            localTcpType: local?.tcpType,
            remoteCandidateType: remote?.candidateType,
            remoteProtocol: remote?.protocol,
            remoteTcpType: remote?.tcpType,
            bytesSent: pair.bytesSent,
            bytesReceived: pair.bytesReceived
          }
        }
      })
      assert.ok(route?.pair, `lobby became ready without a nominated ICE route: ${JSON.stringify(route)}`)
      assert.notEqual(route.pair.localCandidateType, 'relay', `zero-paid build must never use a local TURN relay candidate: ${JSON.stringify(route)}`)
      assert.notEqual(route.pair.remoteCandidateType, 'relay', `zero-paid build must never use a remote TURN relay candidate: ${JSON.stringify(route)}`)
      assert.ok(route.pair.protocol === 'tcp' || route.pair.localProtocol === 'tcp' || route.pair.remoteProtocol === 'tcp', `UDP-blocked guest connected without a direct TCP ICE route: ${JSON.stringify(route)}`)
      console.log(`UDP-BLOCKED P2P FREE DIRECT TCP PASS：UDP egress blocked and the game connected directly over TCP without a relay; ${JSON.stringify(route)}`)
    } else {
      const failure = await page.evaluate(() => ({
        status: document.querySelector('#network-status')?.textContent ?? '',
        peerCount: window.__p2pSmoke.peers.length,
        openGameChannels: window.__p2pSmoke.channels.filter(channel => channel.label.startsWith('game-') && channel.state === 'open').length
      }))
      assert.ok(failure.peerCount > 0, `UDP-blocked test did not create a WebRTC peer: ${JSON.stringify(failure)}`)
      assert.equal(failure.openGameChannels, 0, `UDP-blocked guest unexpectedly opened a game DataChannel: ${JSON.stringify(failure)}`)
      assert.match(failure.status, /無法建立 WebRTC 直連/, `UDP-blocked UI should explain the direct-connection failure: ${JSON.stringify(failure)}`)
      assert.match(failure.status, /免費直連/, `UDP-blocked UI should explain that only free direct connectivity is available: ${JSON.stringify(failure)}`)
      assert.match(failure.status, /TURN 中繼/, `UDP-blocked UI should explicitly identify that TURN relay is unavailable: ${JSON.stringify(failure)}`)
      console.log('UDP-BLOCKED P2P EXPECTED FAILURE PASS：signaling stayed available over TCP, no P2P lobby formed, and the player was shown the no-TURN network error')
    }
  } else {
  await page.locator('#ready-online').waitFor({ state: 'visible' })
  await page.locator('#ready-online').click()
  await page.locator('#top-hud').waitFor({ state: 'visible', timeout: 360_000 })

  await page.locator('[data-tab="train"]').click()
  await page.locator('#command-grid button').filter({ hasText: '步兵' }).click()
  await page.locator('#toast').filter({ hasText: '步兵已送至兵營佇列' }).waitFor()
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
  let priorSnapshots = await page.evaluate(() => window.__p2pSmoke.channels.find(item => item.label.startsWith('game-'))?.snapshots ?? 0)
  let disconnectedSince = null
  let recoveredDisconnects = 0
  while (Date.now() < end) {
    await delay(Math.min(15_000, end - Date.now()))
    const state = await page.evaluate(async () => {
      const peer = window.__p2pSmoke.peers[0]
      const channel = window.__p2pSmoke.channels.find(item => item.label.startsWith('game-'))
      const stats = peer ? await peer.getStats() : new Map()
      const pair = [...stats.values()].find(item => item.type === 'candidate-pair' && item.state === 'succeeded' && item.nominated)
      return {
        sampledAt: Date.now(),
        peer: peer?.connectionState,
        ice: peer?.iceConnectionState,
        channel: channel?.state,
        networkStatus: document.querySelector('#network-status')?.textContent ?? null,
        visibility: document.visibilityState,
        snapshots: channel?.snapshots ?? 0,
        snapshotAgeMs: channel?.lastSnapshotAt ? Date.now() - channel.lastSnapshotAt : null,
        bytesSent: pair?.bytesSent ?? 0,
        bytesReceived: pair?.bytesReceived ?? 0
      }
    })
    const diagnostic = JSON.stringify({ state, priorSnapshots, sampleCount: soakSamples.length, recentSamples: soakSamples.slice(-8) })
    assert.ok(state.peer === 'connected' || state.peer === 'disconnected', `peer entered a terminal/unexpected state: ${diagnostic}`)
    assert.ok(state.ice === 'connected' || state.ice === 'completed' || state.ice === 'disconnected', `ICE entered a terminal/unexpected state: ${diagnostic}`)
    assert.equal(state.channel, 'open', `game DataChannel closed during ${soakMinutes}-minute soak: ${diagnostic}`)
    assert.ok(state.snapshots > priorSnapshots, `no new host snapshots arrived during a 15-second soak interval: ${diagnostic}`)
    assert.ok(state.snapshotAgeMs !== null && state.snapshotAgeMs <= 30_000, `host snapshots stopped arriving: ${diagnostic}`)
    if (state.peer === 'disconnected' || state.ice === 'disconnected') {
      disconnectedSince ??= state.sampledAt
      assert.ok(state.sampledAt - disconnectedSince <= 30_000, `peer stayed disconnected for over 30 seconds: ${diagnostic}`)
    } else if (disconnectedSince !== null) {
      recoveredDisconnects++
      disconnectedSince = null
    }
    priorSnapshots = state.snapshots
    soakSamples.push(state)
  }
  assert.equal(disconnectedSince, null, `P2P had not recovered from a transient disconnect when the ${soakMinutes}-minute soak ended`)
  const sampleSummary={count:soakSamples.length,first:soakSamples.slice(0,2),last:soakSamples.slice(-2),maxSnapshotAgeMs:Math.max(0,...soakSamples.map(sample=>sample.snapshotAgeMs??0)),finalBytesSent:soakSamples.at(-1)?.bytesSent??0,finalBytesReceived:soakSamples.at(-1)?.bytesReceived??0}
  console.log(`CROSS-NETWORK P2P GUEST PASS：room ${code}; profile ${networkProfile}; soak ${soakMinutes} min (${soakSamples.length} intervals; ${recoveredDisconnects} recovered ICE disconnects); snapshots remained live; direct game DataChannel action applied; ICE ${JSON.stringify(route)}; samples ${JSON.stringify(sampleSummary)}`)
  }
  await context.close()
} finally {
  if (netemDevice) execFileSync('sudo', ['tc', 'qdisc', 'del', 'dev', netemDevice, 'root'], { stdio: 'ignore' })
  if (udpBlockedDevice) execFileSync('sudo', ['iptables', '-D', 'OUTPUT', '-o', udpBlockedDevice, '-p', 'udp', '-j', 'REJECT'], { stdio: 'ignore' })
  await browser.close().catch(() => {})
}
