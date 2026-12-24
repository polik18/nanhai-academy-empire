import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { setTimeout as delay } from 'node:timers/promises'

const minutes = Number(process.env.P2P_LOCAL_SOAK_MINUTES || 3)
assert.ok(Number.isInteger(minutes) && minutes >= 1 && minutes <= 120, 'P2P_LOCAL_SOAK_MINUTES must be an integer from 1 to 120')
const port = 15178, signalPort = 15179, origin = `http://127.0.0.1:${port}`
const signal = spawn(process.execPath, ['server/signaling.mjs'], { cwd: process.cwd(), env: { ...process.env, HOST: '127.0.0.1', PORT: String(signalPort) }, stdio: 'ignore' })
const web = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: process.cwd(), env: { ...process.env, VITE_SIGNAL_URL: `ws://127.0.0.1:${signalPort}` }, stdio: 'ignore' })
const contexts = []
let browser
async function ready() {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(origin)).ok && (await fetch(`http://127.0.0.1:${signalPort}/health`)).ok) return } catch {}
    await delay(100)
  }
  throw new Error('local Vite and signaling services did not become ready')
}
async function instrument(page) {
  await page.addInitScript(() => {
    const Native = window.RTCPeerConnection
    window.__soak = { peers: [], channels: [], packets: [], errors: [] }
    const capture = channel => {
      const record = { label: channel.label, state: channel.readyState, sent: 0, received: 0, snapshots: 0, lastSnapshotAt: 0 }
      window.__soak.channels.push(record)
      channel.addEventListener('open', () => { record.state = 'open' })
      channel.addEventListener('close', () => { record.state = channel.readyState })
      channel.addEventListener('error', () => { record.error = true })
      channel.addEventListener('message', event => {
        record.received++
        if (typeof event.data !== 'string') return
        try {
          const packet = JSON.parse(event.data)
          window.__soak.packets.push(packet.type)
          if (packet.type === 'snapshot' || packet.type === 'snapshot-delta') { record.snapshots++; record.lastSnapshotAt = Date.now() }
        } catch {}
      })
      const send = channel.send.bind(channel)
      channel.send = data => { record.sent++; return send(data) }
    }
    window.RTCPeerConnection = new Proxy(Native, { construct(Target, args) {
      const peer = new Target(...args)
      window.__soak.peers.push(peer)
      peer.addEventListener('connectionstatechange', () => window.__soak.packets.push(`peer:${peer.connectionState}`))
      peer.addEventListener('datachannel', event => capture(event.channel))
      const create = peer.createDataChannel.bind(peer)
      peer.createDataChannel = (...args) => { const channel = create(...args); capture(channel); return channel }
      return peer
    } })
  })
}
try {
  await ready()
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] })
  for (let i = 0; i < 2; i++) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    contexts.push(context)
    const page = await context.newPage(); await instrument(page); await page.goto(`${origin}/?test-christmas=off`); await page.locator('#intro h1').waitFor()
    page.on('pageerror', error => page.evaluate(message => window.__soak.errors.push(message), error.message).catch(() => {}))
  }
  const [host, guest] = contexts.map(context => context.pages()[0])
  await host.locator('#create-room').click()
  await host.waitForFunction(() => document.querySelector('#network-status')?.textContent?.includes('房間代碼：'))
  const code = (await host.locator('#network-status').textContent()).match(/[A-HJ-NP-Z2-9]{6}/)?.[0]
  assert.ok(code, 'host did not provide a room code')
  await guest.locator('#join-room-open').click(); await guest.locator('#room-code').fill(code); await guest.locator('#join-room').click()
  await Promise.all([host, guest].map(page => page.locator('#ready-online').waitFor({ state: 'visible' })))
  await guest.locator('#ready-online').click(); await host.locator('#ready-online').click()
  await host.locator('#start-online').waitFor({ state: 'visible' }); await host.locator('#start-online').click()
  await Promise.all([host, guest].map(page => page.locator('#top-hud').waitFor({ state: 'visible' })))
  await guest.waitForFunction(() => window.__soak.channels.some(channel => channel.label.startsWith('game-') && channel.state === 'open' && channel.snapshots > 0), undefined, { timeout: 20_000 })
  const end = Date.now() + minutes * 60_000
  let previous = 0, intervals = 0, reconnects = 0, disconnectedAt = null
  while (Date.now() < end) {
    await delay(Math.min(15_000, end - Date.now()))
    const state = await guest.evaluate(async () => {
      const peer = window.__soak.peers[0], channel = window.__soak.channels.find(item => item.label.startsWith('game-'))
      return { connection: peer?.connectionState, ice: peer?.iceConnectionState, channel: channel?.state, snapshots: channel?.snapshots ?? 0, snapshotAgeMs: channel?.lastSnapshotAt ? Date.now() - channel.lastSnapshotAt : null, sent: channel?.sent ?? 0, received: channel?.received ?? 0, errors: window.__soak.errors }
    })
    const details = JSON.stringify({ interval: intervals + 1, previous, ...state })
    assert.ok(['connected', 'disconnected'].includes(state.connection), `unexpected peer connection state: ${details}`)
    assert.ok(['connected', 'completed', 'disconnected'].includes(state.ice), `ICE entered a terminal state: ${details}`)
    assert.equal(state.channel, 'open', `P2P data channel closed during ${minutes}-minute local soak: ${details}`)
    assert.ok(state.snapshots > previous, `host snapshots stopped during a 15-second interval: ${details}`)
    assert.ok(state.snapshotAgeMs !== null && state.snapshotAgeMs <= 30_000, `host snapshot became stale: ${details}`)
    assert.equal(state.errors.length, 0, `guest browser raised a page error: ${details}`)
    if (state.connection === 'disconnected' || state.ice === 'disconnected') disconnectedAt ??= Date.now()
    else if (disconnectedAt !== null) { reconnects++; disconnectedAt = null }
    if (disconnectedAt !== null) assert.ok(Date.now() - disconnectedAt <= 30_000, `P2P remained disconnected for over 30 seconds: ${details}`)
    previous = state.snapshots; intervals++
  }
  assert.equal(disconnectedAt, null, 'P2P ended while a transient disconnect was unresolved')
  console.log(`V2 LOCAL P2P SOAK PASS：${minutes} 分鐘、${intervals} 次連續快照檢查、${reconnects} 次恢復、DataChannel 全程可用；room ${code}`)
} finally {
  for (const context of contexts) await context.close().catch(() => {})
  await browser?.close().catch(() => {})
  web.kill('SIGTERM'); signal.kill('SIGTERM')
}
