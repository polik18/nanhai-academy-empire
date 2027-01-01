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

function queuedUnits(state, team) {
  return state.buildings.filter(building => building.team === team).reduce((total, building) => total + building.queue.length, 0)
}

const port = await freePort()
const externalUrl = process.env.AUTHORITY_WORKER_URL?.replace(/\/$/, '')
const origin = externalUrl ? new URL(externalUrl.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:')).origin : `http://127.0.0.1:${port}`
const authorityUrl = externalUrl || origin.replace('http:', 'ws:') + '/authority'
const browserOrigin = externalUrl ? 'https://polik18.github.io' : 'http://localhost:5173'
const authorityPath = externalUrl ? new URL(externalUrl.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:')).pathname.replace(/\/$/, '') : '/authority'
let child = null
function startWorker() {
  if (externalUrl) return null
  return spawn('wrangler', ['dev', '--config', 'server/signal-worker/wrangler.toml', '--var', 'REPORT_REVIEW_TOKEN:test-report-review-token', '--ip', '127.0.0.1', '--port', String(port)], {
    cwd: new URL('..', import.meta.url),
    stdio: ['ignore', 'ignore', 'pipe'],
    detached: process.platform !== 'win32'
  })
}
async function stopWorker(signal = 'SIGTERM') {
  if (!child) return
  const stopping = child
  child = null
  if (process.platform !== 'win32') {
    try { process.kill(-stopping.pid, signal) } catch { stopping.kill(signal) }
  } else stopping.kill(signal)
  if (stopping.exitCode === null) await once(stopping, 'exit').catch(() => {})
}
child = startWorker()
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
  const hostSeatToken = room.reconnectToken
  assert.match(room.code, /^[A-HJ-NP-Z2-9]{6}$/)

  if (child) {
    const unauthenticatedReports = await fetch(`${origin}${authorityPath}/prejoin-reports`)
    assert.equal(unauthenticatedReports.status, 401, 'authority report review must reject public reads')
    const prejoinVisitor = await connect(authorityUrl, browserOrigin); sockets.push(prejoinVisitor)
    const visitorPacket = listen(prejoinVisitor)
    const openedPrejoin = visitorPacket('pre-join-chat-opened')
    const startedPrejoin = hostPacket('pre-join-chat-started', message => message.code === room.code)
    prejoinVisitor.send(JSON.stringify({ type: 'pre-join-chat', code: room.code, nickname: '檢舉測試訪客' }))
    const prejoinSession = await openedPrejoin
    const startedPrejoinMsg = await startedPrejoin
    assert.equal(startedPrejoinMsg.code, room.code, 'authority Worker start events must carry the room code used by the client stale-room guard')
    const visitorReportAck = visitorPacket('pre-join-chat-report-received')
    prejoinVisitor.send(JSON.stringify({ type: 'pre-join-chat-report', visitorId: prejoinSession.visitorId, category: 'other' }))
    assert.match((await visitorReportAck).message, /檢舉已送達/)
    const hostReportAck = hostPacket('pre-join-chat-report-received')
    host.send(JSON.stringify({ type: 'pre-join-chat-report', visitorId: prejoinSession.visitorId, category: 'spam' }))
    assert.match((await hostReportAck).message, /檢舉已送達/)
    const authorityReportsResponse = await fetch(`${origin}${authorityPath}/prejoin-reports?limit=10`, { headers: { authorization: 'Bearer test-report-review-token' } })
    assert.equal(authorityReportsResponse.status, 200)
    const authorityReports = (await authorityReportsResponse.json()).reports.filter(report => report.code === room.code)
    assert.deepEqual(authorityReports.map(report => report.category).sort(), ['other', 'spam'], 'authority visitor and host reports should persist in the protected review endpoint')
    assert.ok(authorityReports.every(report => !('text' in report) && !('message' in report) && !('ip' in report)), 'authority reports must exclude chat text and IP fields')
    const visitorLeft = hostPacket('pre-join-chat-left', message => message.code === room.code && message.visitorId === prejoinSession.visitorId)
    prejoinVisitor.close()
    await visitorLeft
    sockets.splice(sockets.indexOf(prejoinVisitor), 1)
  }

  for (const nickname of ['', '玩家', '玩家 2', '匿名房主', 'AI（席位 1）']) {
    const rejectedInvite = hostPacket('invite-status')
    host.send(JSON.stringify({ type: 'publish-invite', nickname }))
    const result = await rejectedInvite
    assert.equal(result.ok, false, `AuthorityLobby must reject placeholder invite name ${JSON.stringify(nickname)}`)
    assert.equal(result.published, false, 'a rejected public name must not create an authority invite')
  }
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
  const rateLimitedChatId = crypto.randomUUID()
  const rateLimitedChat = players[1].packet('chat-error', error => error.messageId === rateLimitedChatId)
  players[1].socket.send(JSON.stringify({ type: 'chat', messageId: rateLimitedChatId, text: '過快的連發訊息' }))
  assert.match((await rateLimitedChat).message, /送得太快/,'authority rooms should throttle chat per seat and give the sender a visible rejection')
  const recipientAcks = players.filter((_, team) => team !== 1)
  const allAckedAtHost = recipientAcks.map(({ packet }, index) => hostPacket('chat-ack', ack => ack.messageId === messageId && ack.team === (index === 0 ? 0 : index + 1)))
  for (const [index, recipient] of recipientAcks.entries()) recipient.socket.send(JSON.stringify({ type: 'chat-ack', messageId }))
  const chatAcks = await Promise.all(allAckedAtHost)
  assert.equal(new Set(chatAcks.map(ack => ack.team)).size, 7, 'every other connected seat should be able to acknowledge delivery once')

  await new Promise(resolve => setTimeout(resolve, 650))
  const privateMessageId = crypto.randomUUID()
  const privateSender = players[1].packet('chat', chat => chat.messageId === privateMessageId)
  const privateRecipient = players[7].packet('chat', chat => chat.messageId === privateMessageId)
  const privateNonRecipientChecks = players.filter((_, team) => team !== 1 && team !== 7).map(({ packet }) => packet('chat', chat => chat.messageId === privateMessageId, 250).then(() => true, () => false))
  players[1].socket.send(JSON.stringify({ type: 'chat', messageId: privateMessageId, nickname: '偽造暱稱不採信', toTeam: 7, text: '只送給第八席的私訊' }))
  const [sentPrivate, receivedPrivate, leakedPrivateMessages] = await Promise.all([privateSender, privateRecipient, Promise.all(privateNonRecipientChecks)])
  assert.equal(sentPrivate.toTeam, 7)
  assert.equal(receivedPrivate.toTeam, 7)
  assert.equal(receivedPrivate.team, 1)
  assert.equal(receivedPrivate.text, '只送給第八席的私訊')
  assert.equal(receivedPrivate.nickname, '玩家 2', 'authority relay must use a sanitized seat identity rather than a client-supplied chat label')
  assert.equal(leakedPrivateMessages.some(Boolean), false, 'private chat must not be sent to non-recipient seats')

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

  const seatOneInfantry = states[1].state.state.units.find(unit => unit.team === 1 && unit.type === 'infantry')
  assert.ok(seatOneInfantry, 'seat one checkpoint should contain its starting infantry')
  const behaviorDefenseAccepted = players[1].packet('action-accepted', message => message.requestId === 'worker-behavior-defense')
  const behaviorDefenseSnapshot = players[1].packet('snapshot', snapshot => snapshot.state?.state?.units?.some(unit => unit.id === seatOneInfantry.id && unit.behavior === 'defense'))
  players[1].socket.send(JSON.stringify({ type: 'action', roundId: 1, requestId: 'worker-behavior-defense', action: { kind: 'command', mode: 'behavior-defense', x: 1280, y: 820, ids: [seatOneInfantry.id] } }))
  await behaviorDefenseAccepted
  assert.equal((await behaviorDefenseSnapshot).state.state.units.find(unit => unit.id === seatOneInfantry.id).behavior, 'defense', 'Worker command mode must preserve behavior-defense instead of falling back to move')
  const rejectedProducer = players[1].packet('error', message => message.requestId === 'worker-training-invalid-producer')
  players[1].socket.send(JSON.stringify({ type: 'action', roundId: 1, requestId: 'worker-training-invalid-producer', action: { kind: 'train', unit: 'infantry', producerId: 999999 } }))
  assert.match((await rejectedProducer).message, /所選建築不是可訓練步兵的兵營/,'Worker training must preserve and validate the selected producerId')

  const missingRequestId = players[1].packet('error', message => message.message?.includes('命令缺少有效識別碼'))
  players[1].socket.send(JSON.stringify({ type: 'action', roundId: 1, action: { kind: 'train', unit: 'bomber' } }))
  await missingRequestId
  const staleRoundError = players[1].packet('error', message => message.message?.includes('舊戰局'))
  players[1].socket.send(JSON.stringify({ type: 'action', roundId: 0, requestId: crypto.randomUUID(), action: { kind: 'train', unit: 'infantry' } }))
  await staleRoundError
  const rejectedUnknownUnitCommand = players[1].packet('error', message => message.requestId === 'worker-command-unknown-unit')
  players[1].socket.send(JSON.stringify({ type: 'action', roundId: 1, requestId: 'worker-command-unknown-unit', action: { kind: 'command', mode: 'guard', x: 1280, y: 820, ids: [999999] } }))
  assert.match((await rejectedUnknownUnitCommand).message, /操作未成功/,'Worker must reject a command when the simulation rejects its unit IDs instead of acknowledging it')
  const rejectedTraining = players[1].packet('error', message => message.message?.includes('需要進入新能源時代才能訓練轟炸機'))
  players[1].socket.send(JSON.stringify({ type: 'action', roundId: 1, requestId: 'worker-bomber-rejected', action: { kind: 'train', unit: 'bomber' } }))
  await rejectedTraining
  const duplicateRejectedTraining = players[1].packet('error', message => message.requestId === 'worker-bomber-rejected')
  players[1].socket.send(JSON.stringify({ type: 'action', roundId: 1, requestId: 'worker-bomber-rejected', action: { kind: 'train', unit: 'bomber' } }))
  assert.match((await duplicateRejectedTraining).message, /需要進入新能源時代才能訓練轟炸機/)

  const tickSnapshot = hostPacket('snapshot', snapshot => snapshot.state?.state?.tick > 0)
  const ticking = await tickSnapshot
  assert.ok(ticking.state.state.tick > 0, 'authoritative simulation must advance while a match is active')

  const hostSnapshot = hostPacket('snapshot', snapshot => snapshot.state?.state?.wallets?.[0]?.food === 365)
  const hostTrainRequestId = crypto.randomUUID()
  host.send(JSON.stringify({ type: 'action', roundId: 1, requestId: hostTrainRequestId, action: { kind: 'train', unit: 'infantry' } }))
  await hostPacket('action-accepted', message => message.requestId === hostTrainRequestId)
  const trained = await hostSnapshot
  assert.equal(trained.state.state.wallets[0].food, 365, 'authority host train action must spend the correct seat resources')
  assert.ok(trained.state.state.units.some(unit => unit.team === 0 && unit.type === 'infantry'))
  const hostQueueCountAfterTrain = queuedUnits(trained.state.state, 0)
  const duplicateHostAccepted = hostPacket('action-accepted', message => message.requestId === hostTrainRequestId)
  host.send(JSON.stringify({ type: 'action', roundId: 1, requestId: hostTrainRequestId, action: { kind: 'train', unit: 'infantry' } }))
  await duplicateHostAccepted
  const hostAfterDuplicate = hostPacket('snapshot', snapshot => snapshot.state?.state?.wallets?.[0]?.food === 365)
  host.send(JSON.stringify({ type: 'resync', roundId: 1, reason: 'full-checkpoint-rejected', tick: ticking.state.state.tick, hash: ticking.state.hash }))
  const resyncedHost = await hostAfterDuplicate
  if (child) {
    const diagnosticDeadline = Date.now() + 2_000
    while (!logs.includes('full-checkpoint-rejected') && Date.now() < diagnosticDeadline) await new Promise(resolve => setTimeout(resolve, 20))
    assert.match(logs, /\[snapshot-integrity\].*full-checkpoint-rejected/, 'authority resync must log the reported checkpoint failure')
    assert.match(logs, new RegExp(`"seat":0,"roundId":1,"reason":"full-checkpoint-rejected","tick":${ticking.state.state.tick}`), 'authority diagnostic must include seat, round and divergent tick')
  }
  assert.equal(queuedUnits(resyncedHost.state.state, 0), hostQueueCountAfterTrain, 'repeating the same requestId must not add another training queue item')
  host.send(JSON.stringify({ type: 'resync', roundId: 1, reason: 'duplicate-resync-suppressed', tick: resyncedHost.state.state.tick, hash: resyncedHost.state.hash }))
  if (child) {
    await new Promise(resolve => setTimeout(resolve, 120))
    assert.doesNotMatch(logs, /duplicate-resync-suppressed/, 'a seat cannot force repeated full snapshots inside the per-seat resync cooldown')
  }

  const reportedTick = resyncedHost.state.state.tick
  host.send(JSON.stringify({ type: 'snapshot-hash', roundId: 1, tick: resyncedHost.state.state.tick, hash: resyncedHost.state.hash.toUpperCase() }))
  if (child) {
    await new Promise(resolve => setTimeout(resolve, 120))
    assert.doesNotMatch(logs, new RegExp(`"tick":${resyncedHost.state.state.tick},"reason":"peer-hash-mismatch"`), 'matching uppercase hexadecimal hashes must not trigger a false divergence')
  }
  const hashMismatchSnapshot = hostPacket('snapshot', snapshot => snapshot.state?.state?.tick >= reportedTick)
  host.send(JSON.stringify({ type: 'snapshot-hash', roundId: 1, tick: reportedTick, hash: 'deadbeef' }))
  const afterHashMismatch = await hashMismatchSnapshot
  assert.ok(afterHashMismatch.state.state.tick >= reportedTick, 'authority hash mismatch must trigger a full checkpoint resync')
  if (child) {
    const hashDiagnosticDeadline = Date.now() + 2_000
    while (!logs.includes('peer-hash-mismatch') && Date.now() < hashDiagnosticDeadline) await new Promise(resolve => setTimeout(resolve, 20))
    assert.match(logs, /\[snapshot-integrity\].*peer-hash-mismatch.*"checkpointResyncSent":true/, 'authority Worker must log the mismatch and confirm a full checkpoint was sent')
    assert.match(logs, new RegExp(`"seat":0,"roundId":1,"tick":${reportedTick},"reason":"peer-hash-mismatch"`), 'authority hash diagnostic must identify the seat, round and divergent tick')
  }

  const concurrentHostSnapshot = hostPacket('snapshot', snapshot => snapshot.state?.state?.wallets?.[0]?.food === 310)
  const guestTrain = players[1].packet('snapshot', snapshot => snapshot.state?.state?.wallets?.[1]?.food === 365)
  const guestTrainRequestId = crypto.randomUUID()
  const concurrentHostRequestId = crypto.randomUUID()
  const concurrentHostAccepted = hostPacket('action-accepted', message => message.requestId === concurrentHostRequestId)
  const guestTrainAccepted = players[1].packet('action-accepted', message => message.requestId === guestTrainRequestId)
  host.send(JSON.stringify({ type: 'action', roundId: 1, requestId: concurrentHostRequestId, action: { kind: 'train', unit: 'infantry' } }))
  players[1].socket.send(JSON.stringify({ type: 'action', roundId: 1, requestId: guestTrainRequestId, action: { kind: 'train', unit: 'infantry' } }))
  await Promise.all([concurrentHostAccepted, guestTrainAccepted])
  assert.equal((await concurrentHostSnapshot).state.state.wallets[0].food, 310, 'concurrent seats must retain both durable actions')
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

  const stateBeforeHostLeaves = await activePacket('snapshot', snapshot => snapshot.state?.state?.tick > 0)
  const hostDisconnected = activePacket('room-status', status => status.connected === 7)
  host.close()
  await hostDisconnected
  const guestTrainAfterHostLeaves = players[1].packet('snapshot', snapshot => snapshot.state?.state?.wallets?.[1]?.food === 310 && snapshot.state?.state?.tick > stateBeforeHostLeaves.state.state.tick)
  const guestActionAcceptedAfterHostLeaves = players[1].packet('action-accepted', message => message.requestId === 'guest-action-after-host-left')
  players[1].socket.send(JSON.stringify({ type: 'action', roundId: 1, requestId: 'guest-action-after-host-left', action: { kind: 'train', unit: 'infantry' } }))
  await guestActionAcceptedAfterHostLeaves
  const guestStateAfterHostLeaves = await guestTrainAfterHostLeaves
  assert.ok(guestStateAfterHostLeaves.state.state.tick > stateBeforeHostLeaves.state.state.tick, 'authority Worker must keep advancing the match after host seat disconnects while guests remain connected')
  assert.ok(guestStateAfterHostLeaves.state.state.units.some(unit => unit.team === 1 && unit.type === 'infantry'), 'a connected guest must still issue valid simulation actions after the host seat disconnects')
  const returnedHost = await connect(authorityUrl, browserOrigin); sockets.push(returnedHost)
  const returnedHostPacket = listen(returnedHost)
  const returnedHostSeat = returnedHostPacket('joined')
  const returnedHostStart = returnedHostPacket('start')
  returnedHost.send(JSON.stringify({ type: 'join', code: room.code, faction: 'jianguo', clientId: crypto.randomUUID(), reconnectToken: hostSeatToken }))
  assert.equal((await returnedHostSeat).team, 0, 'the disconnected host must reclaim its original authority seat with the saved reconnect token')
  const returnedHostCheckpoint = await returnedHostStart
  assert.equal(returnedHostCheckpoint.roundId, 1, 'host return must stay in the same active round')
  assert.ok(returnedHostCheckpoint.state.state.tick > guestStateAfterHostLeaves.state.state.tick, 'host return must restore the progressed state instead of its pre-disconnect checkpoint')

  const health = await (await fetch(`${origin}${authorityPath}/health`)).json()
  assert.equal(health.ok, true)

  if (!externalUrl) {
    const recoveryHost = await connect(authorityUrl, browserOrigin); sockets.push(recoveryHost)
    const recoveryHostPacket = listen(recoveryHost)
    const recoveryRoomPromise = recoveryHostPacket('created')
    recoveryHost.send(JSON.stringify({ type: 'create', capacity: 4, map: 'lowland', mode: 'ffa', faction: 'jianguo', clientId: crypto.randomUUID() }))
    const recoveryRoom = await recoveryRoomPromise
    const recoveryGuest = await connect(authorityUrl, browserOrigin); sockets.push(recoveryGuest)
    const recoveryGuestPacket = listen(recoveryGuest)
    const recoveryJoined = recoveryGuestPacket('joined')
    recoveryGuest.send(JSON.stringify({ type: 'join', code: recoveryRoom.code, faction: 'guoyu', clientId: crypto.randomUUID() }))
    const recoverySeat = await recoveryJoined
    const recoveryObserver = await connect(authorityUrl, browserOrigin); sockets.push(recoveryObserver)
    const recoveryObserverPacket = listen(recoveryObserver)
    const recoveryObserverJoined = recoveryObserverPacket('joined')
    recoveryObserver.send(JSON.stringify({ type: 'join', code: recoveryRoom.code, faction: 'jianguo', clientId: crypto.randomUUID() }))
    await recoveryObserverJoined
    const recoveryReady = [recoveryHostPacket, recoveryGuestPacket, recoveryObserverPacket].map(packet => packet('room-status', status => status.players?.length === 4 && status.players.filter(player => player.connected).every(player => player.ready)))
    recoveryHost.send(JSON.stringify({ type: 'ready', ready: true }))
    recoveryGuest.send(JSON.stringify({ type: 'ready', ready: true }))
    await Promise.all(recoveryReady)
    const recoveryStarts = [recoveryHostPacket('start'), recoveryGuestPacket('start')]
    recoveryHost.send(JSON.stringify({ type: 'start', map: 'lowland', mode: 'ffa' }))
    const beforeRestart = await Promise.all(recoveryStarts)
    const recoveryTrainRequestId = 'durable-restart-training-once'
    const recoveryTrainAccepted = recoveryHostPacket('action-accepted', message => message.requestId === recoveryTrainRequestId)
    const recoveryTrainedSnapshot = recoveryHostPacket('snapshot', snapshot => snapshot.state?.state?.wallets?.[0]?.food === 365)
    recoveryHost.send(JSON.stringify({ type: 'action', roundId: beforeRestart[0].roundId, requestId: recoveryTrainRequestId, action: { kind: 'train', unit: 'infantry' } }))
    await recoveryTrainAccepted
    const recoveryTrained = await recoveryTrainedSnapshot
    const durableCheckpointTickFloor = recoveryTrained.state.state.tick + 150
    const recoverySnapshot = recoveryHostPacket('snapshot', snapshot => snapshot.state?.state?.tick >= durableCheckpointTickFloor, 25_000)
    const recoveryGuestSnapshot = recoveryGuestPacket('snapshot', snapshot => snapshot.state?.state?.tick >= durableCheckpointTickFloor, 25_000)
    const progressed = await Promise.all([recoverySnapshot, recoveryGuestSnapshot])
    const resumeHostToken = (await recoveryRoomPromise).reconnectToken
    const resumeHost = { room: recoveryRoom.code, seat: 0, token: resumeHostToken }
    const resumeGuest = { room: recoveryRoom.code, seat: recoverySeat.team, token: recoverySeat.reconnectToken }

    await stopWorker('SIGKILL')
    child = startWorker()
    if (child) {
      child.stderr.setEncoding('utf8')
      child.stderr.on('data', chunk => { logs = (logs + chunk).slice(-8000) })
    }
    let recoveredHealth = false
    for (let attempt = 0; attempt < 120; attempt++) {
      try { if ((await fetch(`${origin}${authorityPath}/health`)).ok) { recoveredHealth = true; break } } catch {}
      if (child?.exitCode !== null && child?.exitCode !== undefined) throw new Error(`wrangler dev restart exited ${child.exitCode}: ${logs}`)
      await new Promise(resolve => setTimeout(resolve, 100))
    }
    assert.ok(recoveredHealth, `Authority Worker did not recover after restart: ${logs}`)
    const reportsAfterRestartResponse = await fetch(`${origin}${authorityPath}/prejoin-reports?limit=10`, { headers: { authorization: 'Bearer test-report-review-token' } })
    assert.equal(reportsAfterRestartResponse.status, 200)
    const reportsAfterRestart = (await reportsAfterRestartResponse.json()).reports.filter(report => report.code === room.code)
    assert.deepEqual(reportsAfterRestart.map(report => report.category).sort(), ['other', 'spam'], 'Durable Object report records must survive a Worker restart')

    const recoveredSeats = []
    for (const savedSeat of [resumeHost, resumeGuest]) {
      const socket = await connect(authorityUrl, browserOrigin); sockets.push(socket)
      const packet = listen(socket)
      const reclaimed = packet('joined')
      const restored = packet('start')
      socket.send(JSON.stringify({ type: 'join', code: savedSeat.room, faction: savedSeat.seat === 0 ? 'jianguo' : 'guoyu', clientId: crypto.randomUUID(), reconnectToken: savedSeat.token }))
      assert.equal((await reclaimed).team, savedSeat.seat, 'restart recovery must reclaim the original seat')
      const checkpoint = await restored
      assert.equal(checkpoint.roundId, beforeRestart[0].roundId, 'restart recovery must preserve the same round')
      assert.ok(checkpoint.state.state.tick >= durableCheckpointTickFloor, 'restart recovery must restore a checkpoint at least 150 simulation ticks beyond the initial state')
      assert.equal(checkpoint.state.state.mapId, progressed[savedSeat.seat].state.state.mapId, 'restart recovery must preserve the match map')
      assert.equal(checkpoint.state.state.factions[savedSeat.seat], progressed[savedSeat.seat].state.state.factions[savedSeat.seat], 'restart recovery must preserve the seat faction')
      recoveredSeats.push({ socket, packet, seat: savedSeat.seat, checkpoint })
    }
    const recoveredHost = recoveredSeats.find(savedSeat => savedSeat.seat === 0)
    const duplicateRecoveryAction = recoveredHost.packet('action-accepted', message => message.requestId === recoveryTrainRequestId)
    recoveredHost.socket.send(JSON.stringify({ type: 'action', roundId: beforeRestart[0].roundId, requestId: recoveryTrainRequestId, action: { kind: 'train', unit: 'infantry' } }))
    await duplicateRecoveryAction
    const hostQueueCountBeforeDuplicate = queuedUnits(recoveredHost.checkpoint.state.state, 0)
    const recoveryDedupSnapshot = recoveredHost.packet('snapshot', snapshot => snapshot.state?.state?.buildings)
    recoveredHost.socket.send(JSON.stringify({ type: 'resync' }))
    const dedupCheckpoint = await recoveryDedupSnapshot
    assert.equal(queuedUnits(dedupCheckpoint.state.state, 0), hostQueueCountBeforeDuplicate, 'restart recovery must preserve action deduplication and avoid a second training queue item')
    for (const recoveredSeat of recoveredSeats) recoveredSeat.socket.close()
    console.log('AUTHORITY RESTART RECOVERY PASS：本機 Worker crash 後同房／同局／原席及 requestId 去重恢復')
  }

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
  winnerHost.send(JSON.stringify({ type: 'action', roundId: 1, requestId: crypto.randomUUID(), action: { kind: 'surrender' } }))
  await winnerHostPacket('action-accepted')
  assert.equal((await guestFinal).state.state.winner, 1, 'every remaining player must receive the final victory state')
  console.log('CLOUDFLARE AUTHORITY WORKER E2E PASS：8 席 4v4、權威模擬更新／訓練、逐席資源隔離、斷線接手／重連、勝負廣播與健康檢查')
} catch (error) {
  console.error(logs)
  throw error
} finally {
  for (const socket of sockets) socket.close()
  await stopWorker()
}
