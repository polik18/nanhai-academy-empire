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

function packet(socket, type, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { cleanup(); reject(new Error(`等待訊號封包逾時：${type}`)) }, timeout)
    const onMessage = raw => {
      let message
      try { message = JSON.parse(raw.toString()) } catch { return }
      if (message.type !== type) return
      cleanup()
      resolve(message)
    }
    const cleanup = () => { clearTimeout(timer); socket.off('message', onMessage) }
    socket.on('message', onMessage)
  })
}

async function connect(url) {
  const socket = new WebSocket(url, { origin: 'http://localhost:5173' })
  await once(socket, 'open')
  return socket
}

const port = await freePort()
const origin = `http://127.0.0.1:${port}`
const child = spawn('wrangler', ['dev', '--config', 'server/signal-worker/wrangler.toml', '--ip', '127.0.0.1', '--port', String(port)], {
  cwd: new URL('..', import.meta.url),
  stdio: ['ignore', 'ignore', 'pipe']
})
let logs = ''
child.stderr.setEncoding('utf8')
child.stderr.on('data', chunk => { logs = (logs + chunk).slice(-5000) })
const sockets = []
try {
  let healthy = false
  for (let attempt = 0; attempt < 100; attempt++) {
    try { if ((await fetch(`${origin}/health`)).ok) { healthy = true; break } } catch {}
    if (child.exitCode !== null) throw new Error(`wrangler dev exited ${child.exitCode}: ${logs}`)
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  assert.ok(healthy, `Worker health check did not start: ${logs}`)

  const turnOptions = await fetch(`${origin}/turn-credentials`, { method: 'OPTIONS', headers: { origin: 'http://localhost:5173' } })
  assert.equal(turnOptions.status, 204, 'the optional TURN route should support browser preflight')
  const turnDisabled = await fetch(`${origin}/turn-credentials`, { headers: { origin: 'http://localhost:5173' } })
  assert.equal(turnDisabled.status, 503, 'TURN must stay disabled without server-side key secrets')
  assert.deepEqual(await turnDisabled.json(), { error: 'TURN relay is not configured' })
  const turnForbidden = await fetch(`${origin}/turn-credentials`, { headers: { origin: 'https://attacker.example' } })
  assert.equal(turnForbidden.status, 403, 'TURN credentials must not be issued to unapproved origins')

  const host = await connect(origin.replace('http:', 'ws:')); sockets.push(host)
  const createdPromise = packet(host, 'created')
  host.send(JSON.stringify({ type: 'create', capacity: 4 }))
  const { code, capacity } = await createdPromise
  assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/)
  assert.equal(capacity, 4)

  const publishResult = packet(host, 'invite-status')
  host.send(JSON.stringify({ type: 'publish-invite', nickname: '  海風玩家  ' }))
  assert.equal((await publishResult).published, true)
  const publicInvitesResponse = await fetch(`${origin}/invites`, { headers: { origin: 'http://localhost:5173' } })
  assert.equal(publicInvitesResponse.status, 200)
  const publicInvites = await publicInvitesResponse.json()
  assert.equal(publicInvites.invites[0].nickname, '海風玩家')
  assert.equal(publicInvites.invites[0].code, code)
  assert.equal(publicInvites.invites[0].available, 3)
  assert.ok(publicInvites.invites[0].expiresAt > Date.now())

  const unpublishResult = packet(host, 'invite-status')
  host.send(JSON.stringify({ type: 'unpublish-invite' }))
  const unpublished = await unpublishResult
  assert.equal(unpublished.ok, true, 'the host should receive confirmation when cancelling a public invite')
  assert.equal(unpublished.published, false)
  const cancelledInvites = await (await fetch(`${origin}/invites`, { headers: { origin: 'http://localhost:5173' } })).json()
  assert.equal(cancelledInvites.invites.some(invite => invite.code === code), false, 'cancelled invitations must disappear from the public listing')
  const republishResult = packet(host, 'invite-status')
  host.send(JSON.stringify({ type: 'publish-invite', nickname: '海風玩家' }))
  assert.equal((await republishResult).published, true, 'the host should be able to publish the same room again')

  const pong = packet(host, 'pong')
  host.send(JSON.stringify({ type: 'ping', nonce: 1700000000 }))
  assert.deepEqual(await pong, { type: 'pong', nonce: 1700000000 }, 'signal keepalive should receive an acknowledgment')

  const guest = await connect(origin.replace('http:', 'ws:')); sockets.push(guest)
  const reconnectId = 'worker-reconnect-client-0001'
  const peerJoined = packet(host, 'peer-joined')
  const joined = packet(guest, 'joined')
  guest.send(JSON.stringify({ type: 'join', code: code.toLowerCase(), clientId: reconnectId }))
  assert.equal((await joined).peerId, 'p1')
  assert.equal((await peerJoined).team, 1)
  const activeInvite = (await (await fetch(`${origin}/invites`, { headers: { origin: 'http://localhost:5173' } })).json()).invites[0]
  assert.equal(activeInvite.players, 2)
  assert.equal(activeInvite.available, 2)

  const hostOffer = packet(guest, 'offer')
  host.send(JSON.stringify({ type: 'offer', peerId: 'p1', data: { sdp: 'offer', type: 'offer' } }))
  assert.deepEqual((await hostOffer).data, { sdp: 'offer', type: 'offer' })

  const guestAnswer = packet(host, 'answer')
  guest.send(JSON.stringify({ type: 'answer', data: { sdp: 'answer', type: 'answer' } }))
  assert.deepEqual((await guestAnswer).data, { sdp: 'answer', type: 'answer' })

  const restartRequest = packet(host, 'restart-request')
  guest.send(JSON.stringify({ type: 'restart-request', data: {} }))
  assert.deepEqual((await restartRequest).data, {}, 'guest ICE recovery requests should route to the host')

  const third = await connect(origin.replace('http:', 'ws:')); sockets.push(third)
  const thirdJoin = packet(third, 'joined')
  third.send(JSON.stringify({ type: 'join', code }))
  assert.equal((await thirdJoin).peerId, 'p2')

  const fourth = await connect(origin.replace('http:', 'ws:')); sockets.push(fourth)
  const fourthJoin = packet(fourth, 'joined')
  fourth.send(JSON.stringify({ type: 'join', code }))
  assert.equal((await fourthJoin).peerId, 'p3')

  const rejected = await connect(origin.replace('http:', 'ws:')); sockets.push(rejected)
  const full = packet(rejected, 'error')
  rejected.send(JSON.stringify({ type: 'join', code }))
  assert.match((await full).message, /房間已滿/)

  const left = packet(host, 'peer-left')
  guest.close()
  assert.equal((await left).peerId, 'p1')
  host.send(JSON.stringify({ type: 'lock-room' }))
  assert.equal((await (await fetch(`${origin}/invites`, { headers: { origin: 'http://localhost:5173' } })).json()).invites.length, 0, 'published invite should be removed when the game starts')
  const late = await connect(origin.replace('http:', 'ws:')); sockets.push(late)
  const lateError = packet(late, 'error')
  late.send(JSON.stringify({ type: 'join', code }))
  assert.match((await lateError).message, /戰局已開始.*無法加入/)
  const host2 = await connect(origin.replace('http:', 'ws:') + '?shareCity=1'); sockets.push(host2)
  const created2 = packet(host2, 'created'); host2.send(JSON.stringify({ type: 'create', capacity: 4 })); const { code: code2 } = await created2
  const publish2 = packet(host2, 'invite-status'); host2.send(JSON.stringify({ type: 'publish-invite', nickname: '房主二號' })); assert.equal((await publish2).published, true)
  const reconnect = await connect(origin.replace('http:', 'ws:')); sockets.push(reconnect)
  const reconnectJoin = packet(reconnect, 'joined'); reconnect.send(JSON.stringify({ type: 'join', code: code2, clientId: reconnectId })); assert.equal((await reconnectJoin).peerId, 'p1')
  host2.send(JSON.stringify({ type: 'lock-room' }))
  const returning = await connect(origin.replace('http:', 'ws:') + '?shareCity=1'); sockets.push(returning)
  const returningJoin = packet(returning, 'joined'); returning.send(JSON.stringify({ type: 'join', code: code2, clientId: reconnectId, shareCity: true })); assert.equal((await returningJoin).peerId, 'p2', 'a known room member can reclaim a seat after launch')
  const recordResult = packet(host2, 'match-recorded'); host2.send(JSON.stringify({ type: 'record-match', result: { map: 'isles', players: ['房主二號', '匿名玩家', '重連玩家'], winnerTeam: 0, alliances: [0, 1, 2], draw: false, durationSeconds: 95, roundId: 0 } })); assert.equal((await recordResult).ok, true)
  const secondRoundResult = packet(host2, 'match-recorded'); host2.send(JSON.stringify({ type: 'record-match', result: { map: 'isles', players: ['房主二號', '匿名玩家', '重連玩家'], winnerTeam: 1, alliances: [0, 1, 2], draw: false, durationSeconds: 42, roundId: 1 } })); assert.equal((await secondRoundResult).ok, true, 'a rematch in the same room must be recorded separately')
  const duplicateRoundResult = packet(host2, 'match-recorded'); host2.send(JSON.stringify({ type: 'record-match', result: { map: 'isles', players: ['房主二號', '匿名玩家', '重連玩家'], winnerTeam: 1, alliances: [0, 1, 2], draw: false, durationSeconds: 42, roundId: 1 } })); assert.equal((await duplicateRoundResult).ok, true, 'retries of the same round should be idempotent')
  const historyResponse = await fetch(`${origin}/matches`, { headers: { origin: 'http://localhost:5173' } })
  assert.equal(historyResponse.status, 200)
  const history = (await historyResponse.json()).matches
  assert.ok(history.length <= 10, 'public history must retain at most ten matches')
  const recordedMatch = history.find(match => match.players.some(player => player.name === '房主二號'))
  assert.ok(recordedMatch, 'public match should appear in the recent history')
  assert.equal(history.slice(0, 2).filter(match => match.players.some(player => player.name === '房主二號')).length, 2, 'same-room rounds should have distinct latest history entries while duplicate round reports replace their prior record')
  assert.equal(recordedMatch.winner, '匿名玩家', 'the newest round should be at the top of the public history')
  assert.equal(recordedMatch.map, '群島')
  assert.equal(recordedMatch.winner, '匿名玩家')
  assert.deepEqual(recordedMatch.defeated, ['房主二號', '重連玩家'])
  assert.ok(recordedMatch.players[0].city === null || (typeof recordedMatch.players[0].city.city === 'string' && typeof recordedMatch.players[0].city.country === 'string'), 'opt-in location may only contain the approximate country and city')

  const host3 = await connect(origin.replace('http:', 'ws:')); sockets.push(host3)
  const created3 = packet(host3, 'created'); host3.send(JSON.stringify({ type: 'create', capacity: 2 })); const { code: code3 } = await created3
  const privateResult = packet(host3, 'match-recorded'); host3.send(JSON.stringify({ type: 'record-match', result: { map: 'strait', players: ['房主', '訪客'], winnerTeam: 0, alliances: [0, 1], draw: false, durationSeconds: 60 } })); assert.equal((await privateResult).ok, false, 'private room results must not enter the public history')
  const kickedGuest = await connect(origin.replace('http:', 'ws:')); sockets.push(kickedGuest)
  const kickedJoin = packet(kickedGuest, 'joined'); kickedGuest.send(JSON.stringify({ type: 'join', code: code3, clientId: 'worker-kicked-client-0001' })); assert.equal((await kickedJoin).peerId, 'p1')
  const kickedError = packet(kickedGuest, 'error'); host3.send(JSON.stringify({ type: 'kick-peer', peerId: 'p1' })); assert.match((await kickedError).message, /房主已將你移出/)
  const kickedReturn = await connect(origin.replace('http:', 'ws:')); sockets.push(kickedReturn)
  const blocked = packet(kickedReturn, 'error'); kickedReturn.send(JSON.stringify({ type: 'join', code: code3, clientId: 'worker-kicked-client-0001' })); assert.match((await blocked).message, /無法重新加入/)
  console.log('CLOUDFLARE SIGNAL WORKER E2E PASS：RTC 訊號、公開邀請清單與開戰下架、南海風雲錄、離席重連與踢人封鎖')
} catch (error) {
  console.error(logs)
  throw error
} finally {
  for (const socket of sockets) socket.close()
  child.kill('SIGTERM')
  if (child.exitCode === null) await once(child, 'exit').catch(() => {})
}
