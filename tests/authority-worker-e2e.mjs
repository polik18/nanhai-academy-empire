import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import WebSocket from 'ws'

async function freePort() {
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  await new Promise(resolve => server.close(resolve))
  return port
}

function listen(socket) {
  const queued = []
  const waiters = []
  socket.on('message', raw => {
    let message
    try { message = JSON.parse(raw.toString()) } catch { return }
    if (message.type === 'error') console.error('AUTHORITY WORKER ERROR PACKET:', message.message)
    const index = waiters.findIndex(waiter => waiter.type === message.type && waiter.match(message))
    if (index >= 0) {
      const [waiter] = waiters.splice(index, 1)
      clearTimeout(waiter.timer)
      waiter.resolve(message)
    } else queued.push(message)
  })
  return (type, match = () => true, timeout = 10000) => {
    const index = queued.findIndex(message => message.type === type && match(message))
    if (index >= 0) return Promise.resolve(queued.splice(index, 1)[0])
    return new Promise((resolve, reject) => {
      const waiter = { type, match, resolve, timer: setTimeout(() => { waiters.splice(waiters.indexOf(waiter), 1); reject(new Error(`等待權威 Worker 封包逾時：${type} ${match.toString()}`)) }, timeout) }
      waiters.push(waiter)
    })
  }
}

async function connect(url, origin) {
  const socket = new WebSocket(url, { origin })
  await once(socket, 'open')
  return socket
}

const port = await freePort()
const externalUrl = process.env.AUTHORITY_WORKER_URL?.replace(/\/$/, '')
const origin = externalUrl ? new URL(externalUrl.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:')).origin : `http://127.0.0.1:${port}`
const authorityUrl = externalUrl || origin.replace('http:', 'ws:') + '/authority'
const browserOrigin = externalUrl ? 'https://polik18.github.io' : 'http://localhost:5173'
const authorityPath = externalUrl ? new URL(externalUrl.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:')).pathname.replace(/\/$/, '') : '/authority'
const child = externalUrl ? null : spawn('wrangler', ['dev', '--config', 'server/signal-worker/wrangler.toml', '--ip', '127.0.0.1', '--port', String(port)], {
  cwd: new URL('..', import.meta.url),
  stdio: ['ignore', 'ignore', 'pipe']
})
let logs = ''
if (child) {
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', chunk => { logs = (logs + chunk).slice(-8000) })
}
const sockets = []
try {
  let healthy = false
  for (let attempt = 0; attempt < (child ? 120 : 1); attempt++) {
    try { if ((await fetch(`${origin}${authorityPath}/health`)).ok) { healthy = true; break } } catch {}
    if (child?.exitCode !== null && child?.exitCode !== undefined) throw new Error(`wrangler dev exited ${child.exitCode}: ${logs}`)
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  assert.ok(healthy, `Authority Worker did not start: ${logs}`)

  const host = await connect(authorityUrl, browserOrigin); sockets.push(host)
  const hostPacket = listen(host)
  const created = hostPacket('created')
  host.send(JSON.stringify({ type: 'create', capacity: 8, map: 'strait', mode: '4v4', faction: 'jianguo', clientId: crypto.randomUUID() }))
  const room = await created
  assert.match(room.code, /^[A-HJ-NP-Z2-9]{6}$/)

  const publicInviteStatus = hostPacket('invite-status')
  host.send(JSON.stringify({ type: 'publish-invite', nickname: '權威房主' }))
  assert.equal((await publicInviteStatus).published, true, 'authority host must be able to publish a public invite')
  const publishedInvitesResponse = await fetch(`${origin}/invites`, { headers: { origin: browserOrigin } })
  assert.equal(publishedInvitesResponse.status, 200)
  const publishedInvites = await publishedInvitesResponse.json()
  assert.ok(publishedInvites.invites.some(invite => invite.code === room.code && invite.nickname === '權威房主' && invite.available === 7), 'the public list must include authority rooms with available seats')
  const cancelledInviteStatus = hostPacket('invite-status')
  host.send(JSON.stringify({ type: 'unpublish-invite' }))
  assert.equal((await cancelledInviteStatus).published, false, 'authority host must receive confirmation when cancelling a public invite')
  const cancelledInvites = await (await fetch(`${origin}/invites`, { headers: { origin: browserOrigin } })).json()
  assert.equal(cancelledInvites.invites.some(invite => invite.code === room.code), false, 'cancelled authority invites must disappear from the public list')

  const players = [{ socket: host, packet: hostPacket }]
  let returningSeatToken = ''
  for (let team = 1; team < 8; team++) {
    const player = await connect(authorityUrl, browserOrigin); sockets.push(player)
    const playerPacket = listen(player)
    const joined = playerPacket('joined')
    const peerJoined = hostPacket('peer-joined', message => message.team === team)
    player.send(JSON.stringify({ type: 'join', code: room.code, faction: team === 1 ? 'guoyu' : 'jianguo', clientId: crypto.randomUUID() }))
    const seat = await joined
    assert.equal(seat.team, team)
    if (team === 7) returningSeatToken = seat.reconnectToken
    await peerJoined
    players.push({ socket: player, packet: playerPacket })
  }

  const messageId = crypto.randomUUID()
  const roomChats = players.map(({ packet }) => packet('chat', chat => chat.messageId === messageId))
  players[1].socket.send(JSON.stringify({ type: 'chat', messageId, nickname: '送達驗收', text: '確認七席訊息送達' }))
  const deliveredChats = await Promise.all(roomChats)
  assert.ok(deliveredChats.every(chat => chat.team === 1 && chat.recipientCount === 7 && chat.text === '確認七席訊息送達'), 'authority chat should relay the sender seat and recipient count to all eight clients')
  const recipientAcks = players.filter((_, team) => team !== 1)
  const allAckedAtHost = recipientAcks.map(({ packet }, index) => hostPacket('chat-ack', ack => ack.messageId === messageId && ack.team === (index === 0 ? 0 : index + 1)))
  for (const [index, recipient] of recipientAcks.entries()) recipient.socket.send(JSON.stringify({ type: 'chat-ack', messageId }))
  const chatAcks = await Promise.all(allAckedAtHost)
  assert.equal(new Set(chatAcks.map(ack => ack.team)).size, 7, 'every other connected seat should be able to acknowledge delivery once')

  const readyStates = players.map(({ packet }) => packet('room-status', status => status.players?.length === 8 && status.players.every(player => player.connected && player.ready)))
  for (const { socket } of players) socket.send(JSON.stringify({ type: 'ready', ready: true }))
  await Promise.all(readyStates)

  const starts = players.map(({ packet }) => packet('start'))
  host.send(JSON.stringify({ type: 'start', map: 'strait', mode: '4v4' }))
  const states = await Promise.all(starts)
  assert.equal(states.length, 8)
  for (const [team, start] of states.entries()) {
    assert.equal(start.state.state.factions.length, 8)
    assert.equal(start.state.state.wallets[team].food, 420)
    assert.equal(start.state.state.wallets.filter((_, index) => index !== team).every(wallet => wallet.food === 0), true, `seat ${team} checkpoint must hide opponent resources`)
  }

  const rejectedTraining = players[1].packet('error', message => message.message?.includes('需要進入新能源時代才能訓練轟炸機'))
  players[1].socket.send(JSON.stringify({ type: 'action', action: { kind: 'train', unit: 'bomber' } }))
  await rejectedTraining

  const tickSnapshot = hostPacket('snapshot', snapshot => snapshot.state?.state?.tick > 0)
  const ticking = await tickSnapshot
  assert.ok(ticking.state.state.tick > 0, 'authoritative simulation must advance while a match is active')

  const hostSnapshot = hostPacket('snapshot', snapshot => snapshot.state?.state?.wallets?.[0]?.food === 365)
  host.send(JSON.stringify({ type: 'action', action: { kind: 'train', unit: 'infantry' } }))
  await hostPacket('action-accepted')
  const trained = await hostSnapshot
  assert.equal(trained.state.state.wallets[0].food, 365, 'authority host train action must spend the correct seat resources')
  assert.ok(trained.state.state.units.some(unit => unit.team === 0 && unit.type === 'infantry'))

  const guestTrain = players[1].packet('snapshot', snapshot => snapshot.state?.state?.wallets?.[1]?.food === 365)
  players[1].socket.send(JSON.stringify({ type: 'action', action: { kind: 'train', unit: 'infantry' } }))
  await players[1].packet('action-accepted')
  const guestTrained = await guestTrain
  assert.equal(guestTrained.state.state.wallets[1].food, 365, 'authority guest train action must spend the correct seat resources')

  const disconnected = hostPacket('room-status', status => status.connected === 7)
  players[7].socket.close()
  await disconnected
  const returning = await connect(authorityUrl, browserOrigin); sockets.push(returning)
  const returningPacket = listen(returning)
  const restored = returningPacket('start')
  const reclaimed = returningPacket('joined')
  returning.send(JSON.stringify({ type: 'join', code: room.code, faction: 'jianguo', clientId: crypto.randomUUID(), reconnectToken: returningSeatToken }))
  assert.equal((await reclaimed).team, 7)
  const restoredCheckpoint = await restored
  assert.ok(restoredCheckpoint.state.state.tick >= states[7].state.state.tick, 'reconnected seat must restore the current authoritative state')

  const soakDuration = Number(process.env.AUTHORITY_SOAK_MS || 0)
  let activePacket = returningPacket
  if (Number.isFinite(soakDuration) && soakDuration > 0) {
    let activeSocket = returning
    let lastTick = restoredCheckpoint.state.state.tick
    const soakEndsAt = Date.now() + soakDuration
    let reconnectCycles = 0
    while (Date.now() < soakEndsAt) {
      await new Promise(resolve => setTimeout(resolve, Math.min(15_000, Math.max(1, soakEndsAt - Date.now()))))
      const disconnectedStatus = players[1].packet('room-status', status => status.connected === 7)
      activeSocket.close()
      await disconnectedStatus

      const resumedSocket = await connect(authorityUrl, browserOrigin); sockets.push(resumedSocket)
      const resumedPacket = listen(resumedSocket)
      const reclaimedSeat = resumedPacket('joined')
      const resumedState = resumedPacket('start')
      resumedSocket.send(JSON.stringify({ type: 'join', code: room.code, faction: 'jianguo', clientId: crypto.randomUUID(), reconnectToken: returningSeatToken }))
      const reclaimed = await reclaimedSeat
      const restoredState = await resumedState
      assert.equal(reclaimed.team, 7, 'soak reconnect must reclaim the original seat')
      assert.ok(restoredState.state.state.tick > lastTick, 'soak reconnect must restore a newer authoritative tick')
      assert.equal(restoredState.state.state.wallets.filter((_, index) => index !== 7).every(wallet => wallet.food === 0), true, 'soak reconnect must preserve per-seat resource isolation')
      lastTick = restoredState.state.state.tick
      activeSocket = resumedSocket
      activePacket = resumedPacket
      reconnectCycles++
    }
    assert.ok(reconnectCycles >= 1, 'soak run must complete at least one disconnect/reconnect cycle')
    const healthAfterSoak = await (await fetch(`${origin}${authorityPath}/health`)).json()
    assert.equal(healthAfterSoak.ok, true, 'authority Worker must remain healthy after soak')
    console.log(`AUTHORITY SOAK PASS：${Math.round(soakDuration / 1000)} 秒、${reconnectCycles} 次原席重連、最新 tick ${lastTick}`)
  }

  const hostDisconnected = activePacket('room-status', status => status.connected === 7)
  host.close()
  await hostDisconnected

  const health = await (await fetch(`${origin}${authorityPath}/health`)).json()
  assert.equal(health.ok, true)

  const winnerHost = await connect(authorityUrl, browserOrigin); sockets.push(winnerHost)
  const winnerHostPacket = listen(winnerHost)
  const winnerRoomPromise = winnerHostPacket('created')
  winnerHost.send(JSON.stringify({ type: 'create', capacity: 2, map: 'lowland', mode: 'ffa', faction: 'jianguo', clientId: crypto.randomUUID() }))
  const winnerRoom = await winnerRoomPromise
  const winnerGuest = await connect(authorityUrl, browserOrigin); sockets.push(winnerGuest)
  const winnerGuestPacket = listen(winnerGuest)
  const winnerJoined = winnerGuestPacket('joined')
  winnerGuest.send(JSON.stringify({ type: 'join', code: winnerRoom.code, faction: 'guoyu', clientId: crypto.randomUUID() }))
  await winnerJoined
  const winnerReadyStates = [winnerHostPacket, winnerGuestPacket].map(packet => packet('room-status', status => status.players?.length === 2 && status.players.every(player => player.connected && player.ready)))
  winnerHost.send(JSON.stringify({ type: 'ready', ready: true }))
  winnerGuest.send(JSON.stringify({ type: 'ready', ready: true }))
  await Promise.all(winnerReadyStates)
  const winnerStarts = [winnerHostPacket('start'), winnerGuestPacket('start')]
  winnerHost.send(JSON.stringify({ type: 'start', map: 'lowland', mode: 'ffa' }))
  await Promise.all(winnerStarts)
  const guestFinal = winnerGuestPacket('snapshot', snapshot => snapshot.state?.state?.winner === 1)
  winnerHost.send(JSON.stringify({ type: 'action', action: { kind: 'surrender' } }))
  await winnerHostPacket('action-accepted')
  assert.equal((await guestFinal).state.state.winner, 1, 'every remaining player must receive the final victory state')
  console.log('CLOUDFLARE AUTHORITY WORKER E2E PASS：8 席 4v4、權威模擬更新／訓練、逐席資源隔離、斷線接手／重連、勝負廣播與健康檢查')
} catch (error) {
  console.error(logs)
  throw error
} finally {
  for (const socket of sockets) socket.close()
  if (child) {
    child.kill('SIGTERM')
    if (child.exitCode === null) await once(child, 'exit').catch(() => {})
  }
}
