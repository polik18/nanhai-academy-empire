import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { setTimeout as delay } from 'node:timers/promises'

const port = 15176
const signalPort = 15177
const origin = `http://127.0.0.1:${port}`
const signal = spawn(process.execPath, ['server/signaling.mjs'], { cwd: process.cwd(), env: { ...process.env, HOST: '127.0.0.1', PORT: String(signalPort) }, stdio: 'ignore' })
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: process.cwd(), env: { ...process.env, VITE_SIGNAL_URL: `ws://127.0.0.1:${signalPort}` }, stdio: 'ignore' })
let browser
const contexts = []
async function ready() {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(origin)).ok && (await fetch(`http://127.0.0.1:${signalPort}/health`)).ok) return } catch {}
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  throw new Error('Vite did not become ready')
}
async function instrument(page) {
  await page.addInitScript(() => {
    const Native = window.RTCPeerConnection
    window.__sync = { packets: [], channels: [], sizes: {} }
    const capture = channel => {
      window.__sync.channels.push(channel)
      channel.addEventListener('message', event => {
        if (typeof event.data !== 'string') return
        try { const packet = JSON.parse(event.data); window.__sync.packets.push(packet); window.__sync.sizes[packet.type] = (window.__sync.sizes[packet.type] || 0) + event.data.length } catch {}
      })
    }
    window.RTCPeerConnection = new Proxy(Native, {
      construct(Target, args) {
        const peer = new Target(...args)
        peer.addEventListener('datachannel', event => capture(event.channel))
        const create = peer.createDataChannel.bind(peer)
        peer.createDataChannel = (...args) => { const channel = create(...args); capture(channel); return channel }
        return peer
      }
    })
  })
}
try {
  await ready()
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox', '--disable-background-timer-throttling'] })
  for (let i = 0; i < 2; i++) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    contexts.push(context)
    const page = await context.newPage()
    await instrument(page)
    await page.goto(`${origin}/?test-christmas=off`)
    await page.locator('#intro h1').waitFor()
  }
  const [host, guest] = await Promise.all(contexts.map(context => context.pages()[0]))
  await host.locator('#nuclear-era-enabled').check()
  await host.locator('#create-room').click()
  await host.waitForFunction(() => document.querySelector('#network-status')?.textContent?.includes('房間代碼：'))
  const code = (await host.locator('#network-status').textContent()).match(/[A-HJ-NP-Z2-9]{6}/)[0]
  await guest.locator('#join-room-open').click()
  await guest.locator('#room-code').fill(code)
  await guest.locator('#join-room').click()
  await Promise.all([host, guest].map(page => page.locator('#ready-online').waitFor({ state: 'visible' })))
  await guest.locator('#ready-online').click()
  await host.locator('#ready-online').click()
  await host.locator('#start-online').waitFor({ state: 'visible' })
  await host.locator('#start-online').click()
  await Promise.all([host, guest].map(page => page.locator('#top-hud').waitFor({ state: 'visible' })))
  await guest.waitForFunction(() => window.__sync.packets.some(packet => packet.type === 'snapshot-delta'), undefined, { timeout: 20_000 })
  await guest.evaluate(() => {
    const channel = window.__sync.channels.find(candidate => candidate.label.startsWith('game-') && candidate.readyState === 'open')
    if (!channel) throw new Error('guest game DataChannel was not open')
    channel.send(JSON.stringify({ type: 'resync' }))
  })
  await guest.waitForFunction(() => window.__sync.packets.some(packet => packet.type === 'snapshot' && packet.state), undefined, { timeout: 10_000 })
  const stats = await guest.evaluate(() => ({ deltas: window.__sync.packets.filter(packet => packet.type === 'snapshot-delta').length, starts: window.__sync.packets.filter(packet => packet.type === 'start' && packet.state).length, fullSnapshots: window.__sync.packets.filter(packet => packet.type === 'snapshot' && packet.state).length, deltaBytes: window.__sync.sizes['snapshot-delta'] || 0, startBytes: window.__sync.sizes.start || 0 }))
  assert.ok(stats.deltas > 0, 'host should stream checkpoint deltas to the P2P guest')
  assert.ok(stats.starts >= 1 && stats.fullSnapshots >= 1, 'host should send a full match checkpoint and a full checkpoint on guest resync')
  assert.ok(stats.deltaBytes > 0 && stats.deltaBytes < stats.startBytes, 'streamed delta payloads should use less data than the initial full checkpoint')
  assert.equal(await host.evaluate(() => window.__gameDebug.triggerNuclearSyncScenario()), true, 'host debug scenario should arm one B-2 nuclear detonation')
  await Promise.all([host, guest].map(page => page.waitForFunction(() => window.__gameDebug.falloutZones().length === 1, undefined, { timeout: 10_000 })))
  const [hostFallout, guestFallout] = await Promise.all([host, guest].map(page => page.evaluate(() => window.__gameDebug.falloutZones())))
  assert.deepEqual(guestFallout, hostFallout, 'guest should reconstruct the same permanent fallout state from the live host checkpoint')
  assert.equal(guestFallout.length, 1, 'the B-2 should create one synchronized fallout zone')
  await Promise.all([host, guest].map(page => page.waitForFunction(() => window.__gameDebug.nuclearShockZones().length === 1, undefined, { timeout: 10_000 })))
  const [hostShock, guestShock] = await Promise.all([host, guest].map(page => page.evaluate(() => window.__gameDebug.nuclearShockZones())))
  assert.deepEqual(guestShock.map(({x,y,radius,duration})=>({x,y,radius,duration})), hostShock.map(({x,y,radius,duration})=>({x,y,radius,duration})), 'guest should reconstruct the same temporary shock area and duration from live host checkpoints')
  assert.equal(guestShock[0].remaining > 0 && hostShock[0].remaining > 0, true, 'the temporary shock should be active on both peers')
  const nuclearTransfer = await guest.evaluate(() => window.__sync.packets.find(packet => (packet.type === 'snapshot' && packet.state?.state?.falloutZones?.length === 1) || (packet.type === 'snapshot-delta' && packet.delta?.fields?.falloutZones?.length === 1)))
  assert.ok(nuclearTransfer, 'live P2P snapshot traffic should carry the nuclear fallout state')
  const shockTransfer = await guest.evaluate(() => window.__sync.packets.find(packet => (packet.type === 'snapshot' && packet.state?.state?.nuclearShockZones?.length === 1) || (packet.type === 'snapshot-delta' && packet.delta?.fields?.nuclearShockZones?.length === 1)))
  assert.ok(shockTransfer, 'live P2P snapshot traffic should carry the temporary nuclear shock state')
  assert.equal(await host.evaluate(() => window.__gameDebug.triggerNuclearPlantSyncScenario()), true, 'host should trigger a nuclear plant accident through the simulation damage path')
  await Promise.all([host, guest].map(page => page.waitForFunction(() => window.__gameDebug.falloutZones().length === 2 && window.__gameDebug.nuclearShockZones().length === 2, undefined, { timeout: 10_000 })))
  const [hostPlantShock, guestPlantShock] = await Promise.all([host, guest].map(page => page.evaluate(() => window.__gameDebug.nuclearShockZones().map(({x,y,radius,duration})=>({x,y,radius,duration})))) )
  assert.deepEqual(guestPlantShock, hostPlantShock, 'nuclear plant accident should synchronize the second broad shock zone to the guest')
  assert.equal(hostPlantShock[1].x, hostPlantShock[0].x + 600, 'the plant accident should create its own shock at the plant location')
  const plantShockTransfer = await guest.evaluate(() => window.__sync.packets.find(packet => (packet.type === 'snapshot' && packet.state?.state?.nuclearShockZones?.length === 2) || (packet.type === 'snapshot-delta' && packet.delta?.fields?.nuclearShockZones?.length === 2)))
  assert.ok(plantShockTransfer, 'live P2P traffic should carry the nuclear plant accident shock state')
  await host.locator('#menu-button').click()
  await host.locator('#resume').waitFor({ state: 'visible' })
  // Let a checkpoint already queued before the pause drain from the RTC channel.
  await delay(1200)
  const pausedPacketCount = await guest.evaluate(() => window.__sync.packets.filter(packet => packet.type === 'snapshot-delta' || packet.type === 'snapshot').length)
  await delay(800)
  assert.equal(await guest.evaluate(() => window.__sync.packets.filter(packet => packet.type === 'snapshot-delta' || packet.type === 'snapshot').length), pausedPacketCount, 'an unchanged paused simulation should not broadcast redundant snapshots')
  console.log(`V2 P2P SYNC E2E PASS: host streamed ${stats.deltas} deltas, recovered guest with a full checkpoint, and synchronized B-2 and nuclear plant shock zones (${code})`)
} finally {
  for (const context of contexts) await context.close().catch(() => {})
  await browser?.close().catch(() => {})
  server.kill('SIGTERM')
  signal.kill('SIGTERM')
}
