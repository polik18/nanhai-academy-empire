import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright-core'

const repository = 'polik18/nanhai-academy-empire'
const workflow = 'cross-network-p2p.yml'
const appUrl = process.env.P2P_SMOKE_APP_URL || 'https://polik18.github.io/nanhai-academy-empire/'
const networkProfile = process.env.P2P_NETWORK_PROFILE || 'normal'
const soakMinutes = Number(process.env.P2P_SOAK_MINUTES || 0)
assert.ok(['normal', 'lossy', 'udp-blocked'].includes(networkProfile), 'P2P_NETWORK_PROFILE must be normal, lossy, or udp-blocked')
assert.ok(Number.isInteger(soakMinutes) && soakMinutes >= 0 && soakMinutes <= 120, 'P2P_SOAK_MINUTES must be an integer from 0 to 120')
if (networkProfile === 'udp-blocked') assert.equal(soakMinutes, 0, 'UDP-blocked path checks do not run a connected-game soak')
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding']
})
const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
const dispatchedAt = Date.now()

async function waitFor(page, expression, message, timeout = 120_000) {
  await page.waitForFunction(expression, undefined, { timeout }).catch(async () => {
    throw new Error(`${message}; status=${await page.locator('#network-status').textContent().catch(() => 'missing')}`)
  })
}

async function waitForRemoteRun() {
  const deadline = Date.now() + 180_000
  let delayMs = 5000
  let lastError = null
  while (Date.now() < deadline) {
    try {
      const runs = JSON.parse(execFileSync('gh', ['run', 'list', '--repo', repository, '--workflow', workflow, '--branch', 'main', '--limit', '5', '--json', 'databaseId,event,createdAt'], { encoding: 'utf8' }))
      const run = runs.find(candidate => candidate.event === 'workflow_dispatch' && Date.parse(candidate.createdAt) >= dispatchedAt - 5000)
      if (run) return String(run.databaseId)
      lastError = null
      delayMs = 5000
    } catch (error) {
      lastError = error.message
      console.warn(`GitHub Actions run discovery failed temporarily; retrying in ${delayMs / 1000}s: ${lastError}`)
      delayMs = Math.min(delayMs * 2, 30_000)
    }
    await delay(delayMs)
  }
  throw new Error(`external P2P workflow was not created before deadline${lastError ? `; last GitHub CLI error: ${lastError}` : ''}`)
}

async function waitForRemoteCompletion(runId, page) {
  const deadline = Date.now() + Math.max(660_000,soakMinutes*60_000+240_000)
  let delayMs = 5000
  let lastError = null
  let nextHeartbeatAt = Date.now()
  while (Date.now() < deadline) {
    if (page && Date.now() >= nextHeartbeatAt) {
      nextHeartbeatAt = Date.now() + 60_000
      try {
        const state = await page.evaluate(() => ({
          visibility: document.visibilityState,
          networkStatus: document.querySelector('#network-status')?.textContent ?? null,
          peers: window.__p2pSmoke.peers.map(peer => ({ connection: peer.connectionState, ice: peer.iceConnectionState })),
          channels: window.__p2pSmoke.channels.map(channel => ({ label: channel.label, state: channel.state, sent: channel.sent, received: channel.received }))
        }))
        console.log(`HOST P2P SOAK HEARTBEAT：${JSON.stringify(state)}`)
      } catch (error) {
        console.error(`HOST P2P SOAK PAGE UNAVAILABLE：${error.message}`)
      }
    }
    try {
      const result = JSON.parse(execFileSync('gh', ['run', 'view', runId, '--repo', repository, '--json', 'status,conclusion'], { encoding: 'utf8', timeout: 20_000 }))
      if (result.status === 'completed') return result
      lastError = null
      delayMs = 5000
    } catch (error) {
      lastError = error.message
      console.warn(`GitHub Actions status check failed temporarily for run ${runId}; keeping the game open and retrying in ${delayMs / 1000}s: ${lastError}`)
      delayMs = Math.min(delayMs * 2, 30_000)
    }
    await delay(delayMs)
  }
  throw new Error(`external guest workflow did not complete before deadline: ${runId}${lastError ? `; last GitHub CLI error: ${lastError}` : ''}`)
}

try {
  const page = await context.newPage()
  page.on('close', () => console.error('HOST P2P SOAK PAGE CLOSED'))
  page.on('crash', () => console.error('HOST P2P SOAK PAGE CRASHED'))
  page.on('pageerror', error => console.error(`HOST P2P SOAK PAGE ERROR：${error.message}`))
  browser.on('disconnected', () => console.error('HOST P2P SOAK BROWSER DISCONNECTED'))
  page.setDefaultTimeout(30_000)
  await page.addInitScript(() => {
    const NativePeerConnection = window.RTCPeerConnection
    window.__p2pSmoke = { peers: [], channels: [] }
    const capture = channel => {
      const record = { label: channel.label, state: channel.readyState, sent: 0, received: 0, receivedTypes: [] }
      window.__p2pSmoke.channels.push(record)
      channel.addEventListener('open', () => { record.state = 'open' })
      channel.addEventListener('close', () => { record.state = channel.readyState })
      channel.addEventListener('error', () => { record.error = true })
      channel.addEventListener('message', event => {
        record.received++
        if (typeof event.data === 'string') { try { record.receivedTypes.push(JSON.parse(event.data).type) } catch {} }
      })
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
  await page.locator('#create-room').click()
  await waitFor(page, () => document.querySelector('#network-status')?.textContent?.includes('房間代碼：'), 'public host failed to create a room')
  const code = (await page.locator('#network-status').textContent()).match(/[A-Z0-9]{6}/)?.[0]
  assert.ok(code, 'host UI did not expose the temporary six-character room code')

  execFileSync('gh', ['workflow', 'run', workflow, '--repo', repository, '--ref', 'main', '-f', `room_code=${code}`, '-f', `network_profile=${networkProfile}`, '-f', `soak_minutes=${soakMinutes}`], { stdio: 'inherit' })
  if (networkProfile === 'udp-blocked') {
    const runId = await waitForRemoteRun()
    const result = await waitForRemoteCompletion(runId)
    assert.equal(result.conclusion, 'success', `UDP-blocked guest did not report the expected unsupported path: ${runId}`)
    const log = execFileSync('gh', ['run', 'view', runId, '--repo', repository, '--log'], { encoding: 'utf8' })
    assert.match(log, /UDP-BLOCKED P2P EXPECTED FAILURE PASS/, `remote guest did not verify the user-facing no-TURN error: ${runId}`)
    assert.match(log, /無法建立 WebRTC 直連/)
    assert.match(log, /此版本未設定 TURN 中繼/)
    console.log(`CROSS-NETWORK UDP-BLOCKED P2P LIMIT PASS：room ${code}; remote GitHub Actions run ${runId}; guest UDP egress was blocked, TCP signaling remained reachable, and the UI explained direct ICE failure without TURN`)
  } else {
  await waitFor(page, () => document.querySelector('#network-status')?.textContent?.includes('真人 2/2'), 'remote guest did not join through the public signaling service', 360_000)
  await page.locator('#ready-online').click()
  await waitFor(page, () => { const button = document.querySelector('#start-online'); return button && !button.disabled }, 'host could not start after the remote player was ready')
  await page.locator('#start-online').click()
  await page.locator('#top-hud').waitFor({ state: 'visible' })
  await waitFor(page, () => window.__p2pSmoke.channels.some(channel => channel.label.startsWith('game-') && channel.receivedTypes.includes('action')), 'guest gameplay command did not reach the host over RTCDataChannel')

  const channels = await page.evaluate(() => window.__p2pSmoke.channels)
  assert.ok(channels.some(channel => channel.label.startsWith('game-') && channel.state === 'open' && channel.sent > 0 && channel.received > 0), 'gameplay packets did not traverse an open peer DataChannel')
  let route
  const routeDeadline = Date.now() + 15_000
  while (Date.now() < routeDeadline) {
    route = await page.evaluate(async () => {
      const peer = window.__p2pSmoke.peers[0]
      if (!peer) return null
      const stats = await peer.getStats()
      const pairs = [...stats.values()].filter(item => item.type === 'candidate-pair').map(item => ({
        state: item.state,
        nominated: item.nominated,
        bytesSent: item.bytesSent,
        bytesReceived: item.bytesReceived,
        localCandidateType: stats.get(item.localCandidateId)?.candidateType,
        remoteCandidateType: stats.get(item.remoteCandidateId)?.candidateType,
        roundTripTimeMs: Number.isFinite(item.currentRoundTripTime) ? Math.round(item.currentRoundTripTime * 1000) : null
      }))
      const selected = pairs.filter(item => item.state === 'succeeded' && item.nominated && item.bytesSent > 0 && item.bytesReceived > 0).sort((a, b) => (b.bytesSent + b.bytesReceived) - (a.bytesSent + a.bytesReceived))[0]
      return { connectionState: peer.connectionState, iceConnectionState: peer.iceConnectionState, signalingState: peer.signalingState, selected: selected ?? null, pairs }
    })
    if (route?.selected) break
    await delay(1000)
  }
  assert.ok(route?.selected, `no nominated ICE candidate pair carried gameplay data within 15 seconds: ${JSON.stringify(route)}`)
  assert.equal(route.connectionState, 'connected')

  const runId = await waitForRemoteRun()
  const finalRun = await waitForRemoteCompletion(runId, page)
  assert.equal(finalRun.conclusion, 'success', `external guest P2P workflow failed: ${runId}`)
  console.log(`CROSS-NETWORK P2P HOST PASS：room ${code}; profile ${networkProfile}; soak ${soakMinutes} min; remote GitHub Actions run ${runId}; gameplay action reached host simulation; ICE ${JSON.stringify(route.selected)}`)
  }
} finally {
  await context.close().catch(() => {})
  await browser.close().catch(() => {})
}
