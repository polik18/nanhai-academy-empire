import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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

function packet(socket, type, timeout = 5000, predicate = () => true) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { cleanup(); reject(new Error(`等待訊號封包逾時：${type}`)) }, timeout)
    const onMessage = raw => {
      let message
      try { message = JSON.parse(raw.toString()) } catch { return }
      if (message.type !== type || !predicate(message)) return
      cleanup()
      resolve(message)
    }
    const cleanup = () => { clearTimeout(timer); socket.off('message', onMessage) }
    socket.on('message', onMessage)
  })
}

async function attestMatch(host, guest, result, roomCode) {
  const hostAck = packet(host, 'match-recorded')
  const guestAck = packet(guest, 'match-recorded')
  host.send(JSON.stringify({ type: 'record-match', result }))
  const first = await hostAck
  assert.match(first.message, /等候其他真人席位確認/, 'one seat cannot publish a result before the other human seat attests')
  assert.equal(first.code, roomCode, 'a pending acknowledgement must identify its room as well as its round')
  assert.equal(first.roundId, result.roundId, 'a pending attestation acknowledgement must identify the exact round to stop only that retry loop')
  const pendingHistory = await (await fetch(`${origin}/matches`, { headers: { origin: 'http://localhost:5173' } })).json()
  assert.equal(pendingHistory.matches.some(match => match.id === `${roomCode}:${result.roundId}`), false, 'a pending attestation must not write the public result')
  guest.send(JSON.stringify({ type: 'record-match', result }))
  const second = await guestAck
  assert.equal(second.code, roomCode, 'the final acknowledgement must preserve the room identity')
  assert.equal(second.roundId, result.roundId, 'the final attestation acknowledgement must preserve the exact round identity')
  return [first, second]
}

async function rejectDisagreement(host, guest, hostResult, guestResult) {
  const hostAck = packet(host, 'match-recorded')
  host.send(JSON.stringify({ type: 'record-match', result: hostResult }))
  assert.match((await hostAck).message, /等候其他真人席位確認/)
  const guestAck = packet(guest, 'match-recorded')
  guest.send(JSON.stringify({ type: 'record-match', result: guestResult }))
  return guestAck
}

async function connect(url) {
  const socket = new WebSocket(url, { origin: 'http://localhost:5173' })
  await once(socket, 'open')
  return socket
}

const port = await freePort()
const origin = `http://127.0.0.1:${port}`
const persistTo = await mkdtemp(join(tmpdir(), 'nanhai-signal-worker-'))
const child = spawn('wrangler', ['dev', '--config', 'server/signal-worker/wrangler.toml', '--persist-to', persistTo, '--var', 'REPORT_REVIEW_TOKEN:test-report-review-token', '--ip', '127.0.0.1', '--port', String(port)], {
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

  const reportsUnauthorized = await fetch(`${origin}/prejoin-reports`)
  assert.equal(reportsUnauthorized.status, 401, 'pre-join reports must never be public')
  const reportsWrongToken = await fetch(`${origin}/prejoin-reports`, { headers: { authorization: 'Bearer wrong-token' } })
  assert.equal(reportsWrongToken.status, 401, 'report review must reject an invalid management token')
  const reportsWrongMethod = await fetch(`${origin}/prejoin-reports`, { method: 'POST', headers: { authorization: 'Bearer test-report-review-token' } })
  assert.equal(reportsWrongMethod.status, 405, 'report review is read-only')

  const turnOptions = await fetch(`${origin}/turn-credentials`, { method: 'OPTIONS', headers: { origin: 'http://localhost:5173' } })
  assert.equal(turnOptions.status, 204, 'the optional TURN route should support browser preflight')
  const turnDisabled = await fetch(`${origin}/turn-credentials`, { headers: { origin: 'http://localhost:5173' } })
  assert.equal(turnDisabled.status, 503, 'TURN must stay disabled without server-side key secrets')
  assert.deepEqual(await turnDisabled.json(), { error: 'TURN relay is disabled by the zero-paid-services policy' })
  const turnForbidden = await fetch(`${origin}/turn-credentials`, { headers: { origin: 'https://attacker.example' } })
  assert.equal(turnForbidden.status, 403, 'TURN credentials must not be issued to unapproved origins')

  const host = await connect(origin.replace('http:', 'ws:')); sockets.push(host)
  const createdPromise = packet(host, 'created')
  host.send(JSON.stringify({ type: 'create', capacity: 4 }))
  const { code, capacity } = await createdPromise
  assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/)
  assert.equal(capacity, 4)

  for (const nickname of ['', '玩家', '玩家 2', '匿名房主', 'AI（席位 1）']) {
    const rejectedInvite = packet(host, 'invite-status')
    host.send(JSON.stringify({ type: 'publish-invite', nickname }))
    const result = await rejectedInvite
    assert.equal(result.ok, false, `SignalLobby must reject placeholder invite name ${JSON.stringify(nickname)}`)
    assert.equal(result.published, false, 'a rejected public name must not create an invite')
  }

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
  const joinAttemptNotice = packet(host, 'peer-joining')
  const joined = packet(guest, 'joined')
  guest.send(JSON.stringify({ type: 'join', code: code.toLowerCase(), clientId: reconnectId }))
  assert.equal((await joined).peerId, 'p1')
  assert.equal((await peerJoined).team, 1)
  assert.deepEqual(Object.keys(await joinAttemptNotice), ['type'], 'attempt notices must not expose visitor details')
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
  const hostFailureNotice = packet(host, 'peer-join-failed')
  rejected.send(JSON.stringify({ type: 'join', code }))
  assert.match((await full).message, /房間已滿/)
  assert.match((await hostFailureNotice).message, /房間已滿/)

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
  const invalidTeamCapacity = packet(host2, 'error'); host2.send(JSON.stringify({ type: 'create', capacity: 2, mode: '2v2' })); assert.match((await invalidTeamCapacity).message, /隊伍模式與房間席位不符/)
  const created2 = packet(host2, 'created'); host2.send(JSON.stringify({ type: 'create', capacity: 4, mode: '2v2' })); const { code: code2 } = await created2
  const publish2 = packet(host2, 'invite-status'); host2.send(JSON.stringify({ type: 'publish-invite', nickname: '房主二號' })); assert.equal((await publish2).published, true)
  const reconnect = await connect(origin.replace('http:', 'ws:')); sockets.push(reconnect)
  const reconnectJoin = packet(reconnect, 'joined'); reconnect.send(JSON.stringify({ type: 'join', code: code2, clientId: reconnectId, nickname: '第二玩家' })); const reconnectSeat = await reconnectJoin; assert.equal(reconnectSeat.peerId, 'p1'); assert.match(reconnectSeat.seatToken, /^[0-9a-f-]{36}$/i)
  host2.send(JSON.stringify({ type: 'lock-room' }))
  const reconnectLeft = packet(host2, 'peer-left')
  reconnect.close()
  assert.equal((await reconnectLeft).peerId, 'p1')
  const returning = await connect(origin.replace('http:', 'ws:') + '?shareCity=1'); sockets.push(returning)
  const returningJoin = packet(returning, 'joined'); returning.send(JSON.stringify({ type: 'join', code: code2, clientId: reconnectId, seatToken: reconnectSeat.seatToken, shareCity: true, nickname: '冒名重連' })); const returningSeat = await returningJoin; assert.equal(returningSeat.peerId, 'p1', 'a room-issued seat token must reclaim the same seat after launch'); assert.equal(returningSeat.nickname, '第二玩家', 'a reconnect must restore the Worker-bound nickname'); assert.equal(returningSeat.publicMatch, true, 'a reconnecting guest must learn that its Worker-registered seat may attest the public match')
  for (const invalidRoundId of [undefined, -1, 1.5, 1_000_001]) {
    const invalidRoundPacket = packet(host2, 'match-recorded')
    const invalidResult = { map: 'isles', players: ['房主二號', '第二玩家', '玩家 3', '玩家 4'], winnerTeam: 0, alliances: [0, 1, 1, 0], draw: false, durationSeconds: 95, roundId: invalidRoundId }
    host2.send(JSON.stringify({ type: 'record-match', result: invalidResult }))
    const invalidResponse = await invalidRoundPacket
    assert.equal(invalidResponse.ok, false, `invalid roundId ${invalidRoundId} must not default to or create round zero`)
    assert.match(invalidResponse.message, /回合識別無效/)
  }
  for (const [label, outcome] of [
    ['invalid alliance seat', { draw: false, winnerTeam: 0, alliances: [0, 1, 2, 8], durationSeconds: 95 }],
    ['missing winner', { draw: false, winnerTeam: null, alliances: [0, 1, 1, 0], durationSeconds: 95 }],
    ['draw with a winner', { draw: true, winnerTeam: 0, alliances: [0, 1, 1, 0], durationSeconds: 95 }],
    ['negative duration', { draw: false, winnerTeam: 0, alliances: [0, 1, 1, 0], durationSeconds: -1 }],
    ['alliance topology mismatch', { draw: false, winnerTeam: 0, alliances: [0, 1, 2, 3], durationSeconds: 95 }]
  ]) {
    const invalidOutcomePacket = packet(host2, 'match-recorded')
    host2.send(JSON.stringify({ type: 'record-match', result: { map: 'isles', players: ['房主二號', '第二玩家', '玩家 3', '玩家 4'], roundId: 7, ...outcome } }))
    const invalidOutcomeResponse = await invalidOutcomePacket
    assert.equal(invalidOutcomeResponse.ok, false, `${label} must not be accepted as a public result`)
  }
  const invalidOutcomeHistory = await (await fetch(`${origin}/matches`, { headers: { origin: 'http://localhost:5173' } })).json()
  assert.equal(invalidOutcomeHistory.matches.some(match => match.id === `${code2}:7`), false, 'rejected outcome payloads must not create a public record')
  const recordResult = await attestMatch(host2, returning, { map: 'isles', players: ['房主二號', '第二玩家', '玩家 3', '玩家 4'], winnerTeam: 0, alliances: [0, 1, 1, 0], draw: false, durationSeconds: 95, roundId: 0 }, code2); assert.ok(recordResult.every(result => result.ok), 'host and guest must attest the same first result')
  const secondRoundResult = await attestMatch(host2, returning, { map: 'isles', players: ['房主二號', '第二玩家', '玩家 3', '玩家 4'], winnerTeam: 1, alliances: [0, 1, 1, 0], draw: false, durationSeconds: 42, roundId: 1 }, code2); assert.ok(secondRoundResult.every(result => result.ok), 'a rematch must be recorded after both seats attest')
  const duplicateRoundResult = packet(host2, 'match-recorded'); host2.send(JSON.stringify({ type: 'record-match', result: { map: 'isles', players: ['房主二號', '第二玩家', '玩家 3', '玩家 4'], winnerTeam: 1, alliances: [0, 1, 1, 0], draw: false, durationSeconds: 42, roundId: 1 } })); assert.equal((await duplicateRoundResult).ok, true, 'retries of the same round should be idempotent')
  const overwrittenRoundResult = packet(host2, 'match-recorded'); host2.send(JSON.stringify({ type: 'record-match', result: { map: 'isles', players: ['房主二號', '第二玩家', '玩家 3', '玩家 4'], winnerTeam: 0, alliances: [0, 1, 1, 0], draw: false, durationSeconds: 999, roundId: 1 } })); assert.equal((await overwrittenRoundResult).ok, false, 'a different result with the same roundId must be rejected')
  const impersonatedNicknameResult = packet(host2, 'match-recorded'); host2.send(JSON.stringify({ type: 'record-match', result: { map: 'isles', players: ['房主二號', '冒名第三人', '玩家 3', '玩家 4'], winnerTeam: 0, alliances: [0, 1, 1, 0], draw: false, durationSeconds: 42, roundId: 3 } })); assert.equal((await impersonatedNicknameResult).ok, false, 'the host must not replace a Worker-registered guest nickname')
  const disguisedSeatResult = packet(host2, 'match-recorded'); host2.send(JSON.stringify({ type: 'record-match', result: { map: 'isles', players: ['房主二號', 'AI（席位 2）', '玩家 3', '玩家 4'], winnerTeam: 0, alliances: [0, 1, 1, 0], draw: false, durationSeconds: 42, roundId: 4 } })); assert.equal((await disguisedSeatResult).ok, false, 'a registered human seat must not be hidden as an AI placeholder')
  const disputedHostResult = { map: 'isles', players: ['房主二號', '第二玩家', '玩家 3', '玩家 4'], winnerTeam: 0, alliances: [0, 1, 1, 0], draw: false, durationSeconds: 42, roundId: 6 }
  const disputedGuestResult = { ...disputedHostResult, winnerTeam: 1 }
  assert.equal((await rejectDisagreement(host2, returning, disputedHostResult, disputedGuestResult)).ok, false, 'different seat attestations must reject the disputed result')
  // 24 項：任一參賽者匿名，整場都不加入公開戰績。
  const anonymousResult = packet(host2, 'match-recorded'); host2.send(JSON.stringify({ type: 'record-match', result: { map: 'isles', players: ['房主二號', '匿名玩家', '玩家 3', '玩家 4'], winnerTeam: 1, alliances: [0, 1, 1, 0], draw: false, durationSeconds: 42, roundId: 2 } })); assert.equal((await anonymousResult).ok, false, 'a match with an anonymous player must not enter the public history')
  const forgedHostNickname = await attestMatch(host2, returning, { map: 'isles', players: ['冒名房主', '第二玩家', '玩家 3', '玩家 4'], winnerTeam: 0, alliances: [0, 1, 1, 0], draw: false, durationSeconds: 42, roundId: 5 }, code2); assert.ok(forgedHostNickname.every(result => result.ok), 'the host name must be replaced by the Worker-registered public invite name')
  const historyResponse = await fetch(`${origin}/matches`, { headers: { origin: 'http://localhost:5173' } })
  assert.equal(historyResponse.status, 200)
  const history = (await historyResponse.json()).matches
  assert.ok(history.length <= 10, 'public history must retain at most ten matches')
  const recordedMatch = history.find(match => match.id === `${code2}:1`)
  assert.ok(recordedMatch, 'public match should appear in the recent history')
  assert.equal(history.slice(0, 2).filter(match => match.players.some(player => player.name === '房主二號')).length, 2, 'same-room rounds should have distinct entries and a duplicate roundId must not replace its prior record')
  const hostNicknameBoundMatch = history.find(match => match.id === `${code2}:5`)
  assert.equal(hostNicknameBoundMatch?.players[0]?.name, '房主二號', 'the host cannot replace its registered public invite name in the result')
  assert.equal(recordedMatch.winner, '第二玩家、AI（席位 3）', 'a 2v2 result should preserve the room-registered winning alliance')
  assert.equal(recordedMatch.map, '群島')
  assert.deepEqual(recordedMatch.defeated, ['房主二號', 'AI（席位 4）'])
  assert.ok(!history.some(match => match.players.some(player => player.name === '匿名玩家')), '24 項：被拒絕的匿名戰績不得出現在公開紀錄')
  assert.ok(recordedMatch.players[0].city === null || (typeof recordedMatch.players[0].city.city === 'string' && typeof recordedMatch.players[0].city.country === 'string'), 'opt-in location may only contain the approximate country and city')

  // A room seat token is a bearer credential for one seat. Two simultaneous
  // reconnects with the same token must not both be accepted into that seat.
  const handoffHost6 = await connect(origin.replace('http:', 'ws:')); sockets.push(handoffHost6)
  const handoffCreated6 = packet(handoffHost6, 'created'); handoffHost6.send(JSON.stringify({ type: 'create', capacity: 4 })); const { code: handoffCode6 } = await handoffCreated6
  const originalSeat6 = await connect(origin.replace('http:', 'ws:')); sockets.push(originalSeat6)
  const originalJoin6 = packet(originalSeat6, 'joined'); originalSeat6.send(JSON.stringify({ type: 'join', code: handoffCode6, clientId: 'worker-race-client-0001' })); const original6 = await originalJoin6
  const originalLeft6 = packet(handoffHost6, 'peer-left')
  originalSeat6.close()
  await originalLeft6
  const racingGuests = await Promise.all([connect(origin.replace('http:', 'ws:')), connect(origin.replace('http:', 'ws:'))]); sockets.push(...racingGuests)
  const racingResults = racingGuests.map(guest => Promise.race([packet(guest, 'joined'), packet(guest, 'error')]))
  for (const guest of racingGuests) guest.send(JSON.stringify({ type: 'join', code: handoffCode6, clientId: 'worker-race-client-0001', seatToken: original6.seatToken }))
  const raceOutcomes = await Promise.all(racingResults)
  assert.equal(raceOutcomes.filter(result => result.type === 'joined').length, 1, 'only one concurrent reconnect may claim a room seat token')
  assert.equal(raceOutcomes.filter(result => result.type === 'error').length, 1, 'the other concurrent reconnect must receive an explicit occupied-seat error')
  assert.equal(raceOutcomes.find(result => result.type === 'joined')?.peerId, 'p1', 'reconnect race must preserve the token’s original seat')
  assert.match(raceOutcomes.find(result => result.type === 'error')?.message ?? '', /仍在連線中.*切回原分頁.*等候連線釋放/)

  // 24 項：訪客在邀請公開「之前」就以房號加入，未明確同意公開戰績；
  // 房主事後才公開邀請並開戰，整場仍不加入公開戰績。
  // 房間須留空席才能公開邀請（滿房時 publish-invite 會被拒），故用 4 席。
  const host4 = await connect(origin.replace('http:', 'ws:') + '?shareCity=1'); sockets.push(host4)
  const created4 = packet(host4, 'created'); host4.send(JSON.stringify({ type: 'create', capacity: 4 })); const { code: code4 } = await created4
  const earlyGuest = await connect(origin.replace('http:', 'ws:')); sockets.push(earlyGuest)
  const earlyJoin = packet(earlyGuest, 'joined'); earlyGuest.send(JSON.stringify({ type: 'join', code: code4, clientId: 'worker-early-client-0001' })); const earlySeat = await earlyJoin; assert.equal(earlySeat.peerId, 'p1')
  const earlyDisconnect = packet(host4, 'peer-left'); earlyGuest.close(); await earlyDisconnect
  const publish4 = packet(host4, 'invite-status'); host4.send(JSON.stringify({ type: 'publish-invite', nickname: '房主四號' })); assert.equal((await publish4).published, true)
  const earlyReturn = await connect(origin.replace('http:', 'ws:')); sockets.push(earlyReturn)
  const earlyReturnJoin = packet(earlyReturn, 'joined'); earlyReturn.send(JSON.stringify({ type: 'join', code: code4, clientId: 'worker-early-retry-0001', seatToken: earlySeat.seatToken })); assert.equal((await earlyReturnJoin).peerId, 'p1')
  host4.send(JSON.stringify({ type: 'lock-room' }))
  const earlyResult = packet(host4, 'match-recorded'); host4.send(JSON.stringify({ type: 'record-match', result: { map: 'strait', players: ['房主四號', '早到訪客'], winnerTeam: 0, alliances: [0, 1], draw: false, durationSeconds: 60, roundId: 0 } })); assert.equal((await earlyResult).ok, false, 'a seat that joined before publication must stay non-consenting after token reconnect with a new clientId')
  const historyAfterEarly = (await (await fetch(`${origin}/matches`, { headers: { origin: 'http://localhost:5173' } })).json()).matches
  assert.equal(historyAfterEarly.some(match => match.players.some(player => player.name === '早到訪客')), false, '24 項：未同意公開的對局不得出現在公開紀錄')

  // A-22：加入前洽談經 Worker 訊號轉送，訪客不佔席位；房主回覆、第二位訪客被拒、房主結束皆通知對方。
  const host5 = await connect(origin.replace('http:', 'ws:')); sockets.push(host5)
  const created5 = packet(host5, 'created'); host5.send(JSON.stringify({ type: 'create', capacity: 2 })); const { code: code5 } = await created5
  const started5 = packet(host5, 'pre-join-chat-started', 5000, message => message.code === code5)
  const visitor5 = await connect(origin.replace('http:', 'ws:')); sockets.push(visitor5)
  const opened5 = packet(visitor5, 'pre-join-chat-opened'); visitor5.send(JSON.stringify({ type: 'pre-join-chat', code: code5, nickname: '洽談訪客', clientId: 'worker-prejoin-open-client-0001' })); const opened5msg = await opened5
  assert.match(opened5msg.visitorId, /^v[1-9][0-9]*$/)
  const started5msg = await started5
  assert.equal(started5msg.code, code5, 'signal Worker start events must carry the exact room code used by the client stale-room guard')
  assert.equal(started5msg.visitorId, opened5msg.visitorId)
  assert.equal(started5msg.nickname, '洽談訪客')
  const toHost5 = packet(host5, 'pre-join-chat'); visitor5.send(JSON.stringify({ type: 'pre-join-chat', text: '你好，請問要開戰嗎？', messageId: 'w-1' })); const delivered5 = await toHost5
  assert.equal(delivered5.text, '你好，請問要開戰嗎？')
  assert.equal(delivered5.messageId, 'w-1')
  const visitorReport5 = packet(visitor5, 'pre-join-chat-report-received'); visitor5.send(JSON.stringify({ type: 'pre-join-chat-report', visitorId: opened5msg.visitorId, category: 'spam' })); assert.match((await visitorReport5).message, /檢舉已送達/)
  const hostReport5 = packet(host5, 'pre-join-chat-report-received'); host5.send(JSON.stringify({ type: 'pre-join-chat-report', visitorId: opened5msg.visitorId, category: 'harassment' })); assert.match((await hostReport5).message, /檢舉已送達/)
  const reportsResponse = await fetch(`${origin}/prejoin-reports?limit=10`, { headers: { authorization: 'Bearer test-report-review-token' } })
  assert.equal(reportsResponse.status, 200, 'a valid management token should read persisted reports')
  const reportRecords = (await reportsResponse.json()).reports.filter(report => report.code === code5)
  assert.deepEqual(reportRecords.map(report => report.category).sort(), ['harassment', 'spam'], 'both visitor and host reports should persist with normalized categories')
  assert.ok(reportRecords.every(report => report.reportId && report.visitorId === opened5msg.visitorId && ['host', 'visitor'].includes(report.reporterRole) && Number.isFinite(report.createdAt)), 'stored reports should include review metadata')
  assert.ok(reportRecords.every(report => !('text' in report) && !('message' in report) && !('ip' in report) && !('sourceAddress' in report)), 'report records must exclude chat content and raw network addresses')
  const visitorRateLimited5 = packet(visitor5, 'pre-join-chat-rate-limited')
  visitor5.send(JSON.stringify({ type: 'pre-join-chat', text: '補充訊息', messageId: 'w-1-fast' }))
  const visitorRateLimited5msg = await visitorRateLimited5
  assert.match(visitorRateLimited5msg.message, /送得太快/)
  assert.ok(visitorRateLimited5msg.retryAfterMs > 0, 'pre-join chat throttling should report a retry delay')
  const toVisitor5 = packet(visitor5, 'pre-join-chat'); host5.send(JSON.stringify({ type: 'pre-join-chat', visitorId: opened5msg.visitorId, nickname: '房主五號', text: '歡迎，接受後就加入吧。', messageId: 'w-2' })); const replied5 = await toVisitor5
  assert.equal(replied5.fromHost, true)
  assert.equal(replied5.text, '歡迎，接受後就加入吧。')
  // 洽談訪客不佔席位：之後加入的真人仍拿到 p1。
  const guest5 = await connect(origin.replace('http:', 'ws:')); sockets.push(guest5)
  const joined5 = packet(guest5, 'joined'); guest5.send(JSON.stringify({ type: 'join', code: code5 })); assert.equal((await joined5).peerId, 'p1')
  const second5 = await connect(origin.replace('http:', 'ws:')); sockets.push(second5)
  const busy5 = packet(second5, 'error'); second5.send(JSON.stringify({ type: 'pre-join-chat', code: code5, nickname: '第二訪客' })); assert.match((await busy5).message, /房主正在與另一位玩家洽談/)
  const ended5 = packet(visitor5, 'pre-join-chat-ended'); host5.send(JSON.stringify({ type: 'pre-join-chat-end', visitorId: opened5msg.visitorId, message: '房主已結束洽談。' })); assert.match((await ended5).message, /房主已結束洽談/)
  for (const [label, expectedAllowed] of [['第二次', true], ['第三次', true], ['第四次', false]]) {
    const repeatVisitor = await connect(origin.replace('http:', 'ws:')); sockets.push(repeatVisitor)
    if (expectedAllowed) {
      const repeatOpened = packet(repeatVisitor, 'pre-join-chat-opened')
      repeatVisitor.send(JSON.stringify({ type: 'pre-join-chat', code: code5, nickname: '重複洽談訪客', clientId: 'worker-prejoin-open-client-0001' }))
      const repeatOpenedMsg = await repeatOpened
      const repeatLeft = packet(host5, 'pre-join-chat-left', 5000, message => message.code === code5 && message.visitorId === repeatOpenedMsg.visitorId)
      repeatVisitor.close()
      const repeatLeftMsg = await repeatLeft
      assert.equal(repeatLeftMsg.code, code5, 'signal Worker departure events must preserve the visitor room code')
    } else {
      const openLimited = packet(repeatVisitor, 'pre-join-chat-rate-limited')
      repeatVisitor.send(JSON.stringify({ type: 'pre-join-chat', code: code5, nickname: '重複洽談訪客', clientId: 'worker-prejoin-open-client-0001' }))
      const limited = await openLimited
      assert.match(limited.message, /多次開啟/)
      assert.ok(limited.retryAfterMs > 0, `${label}洽談應提供可再試時間`)
    }
  }

  const host3 = await connect(origin.replace('http:', 'ws:')); sockets.push(host3)
  const created3 = packet(host3, 'created'); host3.send(JSON.stringify({ type: 'create', capacity: 4 })); const { code: code3 } = await created3
  const privateResult = packet(host3, 'match-recorded'); host3.send(JSON.stringify({ type: 'record-match', result: { map: 'strait', players: ['房主', '訪客'], winnerTeam: 0, alliances: [0, 1], draw: false, durationSeconds: 60 } })); assert.equal((await privateResult).ok, false, 'private room results must not enter the public history')
  const kickedGuest = await connect(origin.replace('http:', 'ws:')); sockets.push(kickedGuest)
  const kickedJoin = packet(kickedGuest, 'joined'); kickedGuest.send(JSON.stringify({ type: 'join', code: code3, clientId: 'worker-kicked-client-0001' })); const kickedSeat = await kickedJoin; assert.equal(kickedSeat.peerId, 'p1')
  const otherGuest = await connect(origin.replace('http:', 'ws:')); sockets.push(otherGuest)
  const otherJoined = packet(otherGuest, 'joined'); otherGuest.send(JSON.stringify({ type: 'join', code: code3, clientId: 'worker-other-client-0001' })); const otherSeat = await otherJoined; assert.equal(otherSeat.peerId, 'p2')
  const kickedError = packet(kickedGuest, 'error'); host3.send(JSON.stringify({ type: 'kick-peer', peerId: 'p1' })); assert.match((await kickedError).message, /房主已將你移出/)
  const kickedReturn = await connect(origin.replace('http:', 'ws:')); sockets.push(kickedReturn)
  const blocked = packet(kickedReturn, 'error'); kickedReturn.send(JSON.stringify({ type: 'join', code: code3, clientId: 'worker-kicked-client-0001', seatToken: kickedSeat.seatToken })); assert.match((await blocked).message, /封鎖這張房間席位憑證/)
  const clearedStorageReturn = await connect(origin.replace('http:', 'ws:')); sockets.push(clearedStorageReturn)
  const blockedWithoutToken = packet(clearedStorageReturn, 'error'); clearedStorageReturn.send(JSON.stringify({ type: 'join', code: code3, clientId: 'new-cleared-storage-client-0001' })); assert.match((await blockedWithoutToken).message, /停止接受新席位/)
  const otherLeft = packet(host3, 'peer-left'); otherGuest.close(); await otherLeft
  const otherReturn = await connect(origin.replace('http:', 'ws:')); sockets.push(otherReturn)
  const restoredOther = packet(otherReturn, 'joined'); otherReturn.send(JSON.stringify({ type: 'join', code: code3, clientId: 'worker-other-client-0001', seatToken: otherSeat.seatToken })); assert.equal((await restoredOther).peerId, 'p2', 'join lock must keep valid seats reconnectable')

  const hostVersion = await connect(origin.replace('http:', 'ws:')); sockets.push(hostVersion)
  const createdVersion = packet(hostVersion, 'created'); hostVersion.send(JSON.stringify({ type: 'create', capacity: 2 })); const { code: versionCode } = await createdVersion
  const oldVersionGuest = await connect(origin.replace('http:', 'ws:')); sockets.push(oldVersionGuest)
  const oldVersionSeatWait = packet(oldVersionGuest, 'joined'); oldVersionGuest.send(JSON.stringify({ type: 'join', code: versionCode, clientId: 'worker-protocol-reject-0001' })); const oldVersionSeat = await oldVersionSeatWait
  const versionError = packet(oldVersionGuest, 'error'); const versionLeft = packet(hostVersion, 'peer-left')
  hostVersion.send(JSON.stringify({ type: 'reject-peer', peerId: oldVersionSeat.peerId, data: { message: '房間遊戲版本不相容；請重新整理後再加入。' } }))
  assert.match((await versionError).message, /版本不相容/); assert.equal((await versionLeft).peerId, oldVersionSeat.peerId)
  const compatibleRetry = await connect(origin.replace('http:', 'ws:')); sockets.push(compatibleRetry)
  const retryJoined = packet(compatibleRetry, 'joined'); compatibleRetry.send(JSON.stringify({ type: 'join', code: versionCode, clientId: 'worker-protocol-reject-0001' })); assert.equal((await retryJoined).peerId, 'p1', 'a protocol mismatch rejection must not persist as a kick or consume the room seat')

  // P2P host handoff: promote only the announced, recently synchronized seat and route new RTC offers through it.
  const host6 = await connect(origin.replace('http:', 'ws:')); sockets.push(host6)
  const created6 = packet(host6, 'created'); host6.send(JSON.stringify({ type: 'create', capacity: 4 })); const { code: code6 } = await created6
  const invite6 = packet(host6, 'invite-status'); host6.send(JSON.stringify({ type: 'publish-invite', nickname: '接手測例房主' })); assert.equal((await invite6).published, true)
  const guest6a = await connect(origin.replace('http:', 'ws:')); sockets.push(guest6a)
  const guest6b = await connect(origin.replace('http:', 'ws:')); sockets.push(guest6b)
  const joined6a = packet(guest6a, 'joined'); guest6a.send(JSON.stringify({ type: 'join', code: code6, clientId: 'worker-handoff-seat-0001', nickname: '接手玩家一' })); assert.equal((await joined6a).peerId, 'p1')
  const joined6b = packet(guest6b, 'joined'); guest6b.send(JSON.stringify({ type: 'join', code: code6, clientId: 'worker-handoff-seat-0002', nickname: '接手玩家二' })); const guest6bSeat = await joined6b; assert.equal(guest6bSeat.peerId, 'p2')
  host6.send(JSON.stringify({ type: 'lock-room' }))
  const position6Accepted = packet(host6, 'handoff-position-accepted')
  host6.send(JSON.stringify({ type: 'handoff-position', roundId: 2, tick: 500, leaderEpoch: 0, successorPeerId: 'p1', hash: 'a'.repeat(64) }))
  assert.deepEqual(await position6Accepted, { type: 'handoff-position-accepted', roundId: 2, tick: 500, leaderEpoch: 0, successorPeerId: 'p1', hash: 'a'.repeat(64) }, 'Worker should confirm the exact position and checkpoint hash it stored')
  guest6b.send(JSON.stringify({ type: 'handoff-ready', roundId: 2, tick: 500, leaderEpoch: 0, hash: 'b'.repeat(64) }))
  guest6a.send(JSON.stringify({ type: 'handoff-ready', roundId: 2, tick: 500, leaderEpoch: 0, hash: 'c'.repeat(64) }))
  const ready6Accepted = packet(guest6a, 'handoff-ready-accepted', 5000, msg => msg.hash === 'a'.repeat(64))
  const hostReady6Accepted = packet(host6, 'handoff-ready-accepted', 5000, msg => msg.peerId === 'p1' && msg.roundId === 2 && msg.tick === 500 && msg.leaderEpoch === 0 && msg.hash === 'a'.repeat(64))
  guest6a.send(JSON.stringify({ type: 'handoff-ready', roundId: 2, tick: 500, leaderEpoch: 0, hash: 'a'.repeat(64) }))
  assert.deepEqual(await ready6Accepted, { type: 'handoff-ready-accepted', peerId: 'p1', roundId: 2, tick: 500, leaderEpoch: 0, hash: 'a'.repeat(64) }, 'Worker should confirm the exact ready tick and hash it stored')
  assert.deepEqual(await hostReady6Accepted, { type: 'handoff-ready-accepted', peerId: 'p1', roundId: 2, tick: 500, leaderEpoch: 0, hash: 'a'.repeat(64) }, 'Worker should tell the host which guest confirmed the exact checkpoint')
  const promoted6 = packet(guest6a, 'host-promoted')
  host6.close()
  const promotion6 = await promoted6
  assert.equal(promotion6.leaderEpoch, 1)
  assert.deepEqual({ positionTick: promotion6.handoffEvidence.positionTick, readyTick: promotion6.handoffEvidence.readyTick, positionHash: promotion6.handoffEvidence.positionHash, readyHash: promotion6.handoffEvidence.readyHash }, { positionTick: 500, readyTick: 500, positionHash: 'a'.repeat(64), readyHash: 'a'.repeat(64) })
  assert.ok(promotion6.handoffEvidence.positionAgeMs >= 0 && promotion6.handoffEvidence.positionAgeMs <= 2500)
  assert.ok(promotion6.handoffEvidence.readyAgeMs >= 0 && promotion6.handoffEvidence.readyAgeMs <= 2500)
  assert.ok(Number.isFinite(promotion6.handoffEvidence.readyAfterPositionMs), 'the Worker should expose the signed ordering delta between position and ready')
  const noEarlyHostChanged6 = packet(guest6b, 'host-changed', 350, () => true).then(() => true, () => false)
  assert.equal(await noEarlyHostChanged6, false, 'remaining guests must wait until the promoted host confirms checkpoint restoration before switching topology')
  assert.equal(promotion6.publicMatchEnded, true, 'public match attestation must stop when host transfer removes the original human host seat')
  const retryPromotion6 = packet(guest6a, 'host-promoted', 5000, msg => msg.leaderEpoch === promotion6.leaderEpoch && msg.handoffEvidence?.readyHash === promotion6.handoffEvidence.readyHash)
  const retryPong6 = packet(guest6a, 'pong', 5000, msg => msg.nonce === 6101)
  guest6a.send(JSON.stringify({ type: 'ping', nonce: 6101 }))
  assert.deepEqual(await retryPromotion6, promotion6, 'the existing free signaling heartbeat should resend the same pending promotion until the promoted host restores its checkpoint')
  await retryPong6
  const changed6 = packet(guest6b, 'host-changed')
  guest6a.send(JSON.stringify({ type: 'host-promotion-ack', roundId: promotion6.roundId, tick: promotion6.tick, leaderEpoch: promotion6.leaderEpoch, hash: promotion6.handoffEvidence.readyHash }))
  const ackPong6 = packet(guest6a, 'pong', 5000, msg => msg.nonce === 6102)
  const noRetryPromotion6 = packet(guest6a, 'host-promoted', 350, () => true).then(() => true, () => false)
  guest6a.send(JSON.stringify({ type: 'ping', nonce: 6102 }))
  await ackPong6
  const changedResult6 = await changed6
  assert.equal(changedResult6.peerId, 'p1')
  assert.equal(changedResult6.publicMatchEnded, true, 'all remaining human seats must learn that host transfer ended public-record consent collection')
  assert.equal(await noRetryPromotion6, false, 'the Worker should stop resending promotion after the matching checkpoint-restore ACK')
  const recordAfterHandoff6 = packet(guest6a, 'match-recorded'); guest6a.send(JSON.stringify({ type: 'record-match', result: { roundId: 0 } }))
  assert.equal((await recordAfterHandoff6).ok, false, 'Worker must reject public records after a host handoff')
  const offer6 = packet(guest6b, 'offer'); guest6a.send(JSON.stringify({ type: 'offer', peerId: 'p2', data: { type: 'offer', sdp: 'replacement' } }))
  assert.equal((await offer6).peerId, 'p2', 'the promoted seat must signal replacement RTC links')
  const answer6 = packet(guest6a, 'answer'); guest6b.send(JSON.stringify({ type: 'answer', peerId: 'p2', data: { type: 'answer', sdp: 'replacement-answer' } }))
  assert.equal((await answer6).peerId, 'p2', 'replacement RTC answers must route back to the promoted host')
  const peerLeftAfterHandoff6 = packet(guest6a, 'peer-left', 5000, msg => msg.peerId === 'p2')
  guest6b.close()
  await peerLeftAfterHandoff6
  const reconnectAfterHandoff6 = await connect(origin.replace('http:', 'ws:')); sockets.push(reconnectAfterHandoff6)
  const rejoinedAfterHandoff6 = packet(reconnectAfterHandoff6, 'joined')
  reconnectAfterHandoff6.send(JSON.stringify({ type: 'join', code: code6, clientId: 'worker-handoff-seat-0002', seatToken: guest6bSeat.seatToken, nickname: '過時暱稱' }))
  const rejoinedSeat6 = await rejoinedAfterHandoff6
  assert.equal(rejoinedSeat6.peerId, 'p2', 'a promoted room must restore the existing token to its original guest seat')
  assert.equal(rejoinedSeat6.leaderEpoch, 1, 'a seat-token reconnect after promotion must receive the current leader epoch')
  assert.equal(rejoinedSeat6.leaderPeerId, 'p1', 'a seat-token reconnect after promotion must receive the current promoted host identity')
  const host7 = await connect(origin.replace('http:', 'ws:')); sockets.push(host7)
  const created7 = packet(host7, 'created'); host7.send(JSON.stringify({ type: 'create', capacity: 2 })); const { code: code7 } = await created7
  const guest7 = await connect(origin.replace('http:', 'ws:')); sockets.push(guest7)
  const joined7 = packet(guest7, 'joined'); guest7.send(JSON.stringify({ type: 'join', code: code7 })); assert.equal((await joined7).peerId, 'p1')
  host7.send(JSON.stringify({ type: 'lock-room' }))
  host7.send(JSON.stringify({ type: 'handoff-position', roundId: 0, tick: 20, leaderEpoch: 0, successorPeerId: 'p1', hash: 'd'.repeat(64) }))
  guest7.send(JSON.stringify({ type: 'handoff-ready', roundId: 0, tick: 20, leaderEpoch: 0, hash: 'f'.repeat(64) }))
  const ended7 = packet(guest7, 'room-ended'); host7.close()
  assert.match((await ended7).message, /沒有可用的完整接手快照/, 'a ready tick with a different checkpoint hash must not authorize promotion')
  const host8 = await connect(origin.replace('http:', 'ws:')); sockets.push(host8)
  const created8 = packet(host8, 'created'); host8.send(JSON.stringify({ type: 'create', capacity: 2 })); const { code: code8 } = await created8
  const guest8 = await connect(origin.replace('http:', 'ws:')); sockets.push(guest8)
  const joined8 = packet(guest8, 'joined'); guest8.send(JSON.stringify({ type: 'join', code: code8 })); assert.equal((await joined8).peerId, 'p1')
  host8.send(JSON.stringify({ type: 'lock-room' }))
  host8.send(JSON.stringify({ type: 'handoff-position', roundId: 0, tick: 20, leaderEpoch: 0, successorPeerId: 'p1', hash: 'e'.repeat(64) }))
  guest8.send(JSON.stringify({ type: 'handoff-ready', roundId: 0, tick: 20, leaderEpoch: 0, hash: 'c'.repeat(64) }))
  const explicitlyEnded8 = packet(guest8, 'room-ended'); host8.send(JSON.stringify({ type: 'end-room' }))
  assert.match((await explicitlyEnded8).message, /房主已結束房間/)
  const host9 = await connect(origin.replace('http:', 'ws:')); sockets.push(host9)
  const created9 = packet(host9, 'created'); host9.send(JSON.stringify({ type: 'create', capacity: 2 })); const { code: code9 } = await created9
  const original9 = await connect(origin.replace('http:', 'ws:')); sockets.push(original9)
  const originalJoin9 = packet(original9, 'joined'); original9.send(JSON.stringify({ type: 'join', code: code9, clientId: 'original-takeover-seat-0009', nickname: '原玩家' })); const originalSeat9 = await originalJoin9
  host9.send(JSON.stringify({ type: 'lock-room' }))
  const occupiedTicket9 = packet(host9, 'seat-takeover-ticket'); host9.send(JSON.stringify({ type: 'create-seat-takeover', team: 1 })); assert.equal((await occupiedTicket9).ok, false, 'the Worker must not issue a takeover ticket while the original human is connected')
  const guestTicket9 = packet(original9, 'seat-takeover-ticket'); original9.send(JSON.stringify({ type: 'create-seat-takeover', team: 1 })); assert.equal((await guestTicket9).ok, false, 'a guest must not issue seat takeover tickets')
  const staleSessionMark9 = packet(host9, 'seat-disconnected-accepted'); host9.send(JSON.stringify({ type: 'mark-seat-disconnected', peerId: 'p1', team: 1, sessionId: '00000000-0000-4000-8000-000000000000' })); assert.equal((await staleSessionMark9).ok, false, 'a stale host disconnect report must not evict a newer player session')
  const originalClosed9 = once(original9, 'close')
  const markedDisconnected9 = packet(host9, 'seat-disconnected-accepted'); host9.send(JSON.stringify({ type: 'mark-seat-disconnected', peerId: 'p1', team: 1, sessionId: originalSeat9.sessionId }))
  assert.equal((await markedDisconnected9).team, 1, 'the Worker must accept a host report for the exact disconnected peer seat')
  await originalClosed9
  const graceTicket9 = packet(host9, 'seat-takeover-ticket'); host9.send(JSON.stringify({ type: 'create-seat-takeover', team: 1 })); assert.equal((await graceTicket9).ok, false, 'the Worker must preserve the original player reconnect window before allowing takeover')
  await new Promise(resolve => setTimeout(resolve, 20_050))
  const ticket9 = packet(host9, 'seat-takeover-ticket'); host9.send(JSON.stringify({ type: 'create-seat-takeover', team: 1 })); const issued9 = await ticket9
  assert.equal(issued9.ok, true, 'only a disconnected registered seat in a started room should receive a takeover ticket')
  assert.equal(issued9.team, 1)
  assert.ok(issued9.expiresAt > Date.now() && issued9.expiresAt <= Date.now() + 10 * 60_000, 'takeover tickets should have a short expiry')
  const originalReturn9 = await connect(origin.replace('http:', 'ws:')); sockets.push(originalReturn9)
  const originalReturnJoin9 = packet(originalReturn9, 'joined'); originalReturn9.send(JSON.stringify({ type: 'join', code: code9, seatToken: originalSeat9.seatToken, nickname: '原玩家重連' })); assert.equal((await originalReturnJoin9).peerId, 'p1', 'the original player must keep the reconnect right while an unused takeover ticket exists')
  const originalReturnLeft9 = packet(host9, 'peer-left', 5000, message => message.peerId === 'p1'); originalReturn9.close(); await originalReturnLeft9
  await new Promise(resolve => setTimeout(resolve, 20_050))
  const refreshedTicket9 = packet(host9, 'seat-takeover-ticket'); host9.send(JSON.stringify({ type: 'create-seat-takeover', team: 1 })); const issuedAfterReturn9 = await refreshedTicket9
  assert.equal(issuedAfterReturn9.ok, true, 'a fresh disconnect after original-player reconnect should allow a new grace-bound ticket')
  const replacement9 = await connect(origin.replace('http:', 'ws:')); sockets.push(replacement9)
  const replacementNotice9 = packet(host9, 'peer-joined', 5000, message => message.peerId === 'p1' && message.takeover === true)
  const replacementJoin9 = packet(replacement9, 'joined'); replacement9.send(JSON.stringify({ type: 'join', code: code9, seatToken: originalSeat9.seatToken, takeoverToken: issuedAfterReturn9.ticket, nickname: '接手玩家' })); const replacementSeat9 = await replacementJoin9
  assert.equal(replacementSeat9.peerId, 'p1', 'a one-time ticket should assign the exact disconnected seat')
  assert.equal(replacementSeat9.nickname, '接手玩家', 'a takeover must replace the former player nickname with the new human identity')
  assert.notEqual(replacementSeat9.seatToken, originalSeat9.seatToken, 'accepting takeover must rotate and revoke the previous seat token')
  const takeoverNoticeData9 = await replacementNotice9
  assert.equal(takeoverNoticeData9.team, 1, 'the host must be told that a visitor claimed the released AI seat')
  assert.equal(takeoverNoticeData9.nickname, '接手玩家', 'the host must learn who took over the AI seat')
  const replacementLeft9 = packet(host9, 'peer-left', 5000, message => message.peerId === 'p1'); replacement9.close(); await replacementLeft9
  const oldTokenSocket9 = await connect(origin.replace('http:', 'ws:')); sockets.push(oldTokenSocket9)
  const oldTokenRejected9 = packet(oldTokenSocket9, 'error')
  oldTokenSocket9.send(JSON.stringify({ type: 'join', code: code9, seatToken: originalSeat9.seatToken }))
  assert.match((await oldTokenRejected9).message, /戰局已開始/, 'the previous seat token must not reclaim a seat after a takeover rotation')
  const spentTicketSocket9 = await connect(origin.replace('http:', 'ws:')); sockets.push(spentTicketSocket9)
  const spentTicketRejected9 = packet(spentTicketSocket9, 'error')
  spentTicketSocket9.send(JSON.stringify({ type: 'join', code: code9, takeoverToken: issuedAfterReturn9.ticket }))
  assert.match((await spentTicketRejected9).message, /戰局已開始/, 'a consumed ticket must not be reused')
  const revokedTicketSocket9 = await connect(origin.replace('http:', 'ws:')); sockets.push(revokedTicketSocket9)
  const revokedTicketRejected9 = packet(revokedTicketSocket9, 'error')
  revokedTicketSocket9.send(JSON.stringify({ type: 'join', code: code9, takeoverToken: issued9.ticket }))
  assert.match((await revokedTicketRejected9).message, /戰局已開始/, 'the original reconnect must revoke any ticket issued for its earlier disconnect')
  console.log('CLOUDFLARE SIGNAL WORKER E2E PASS：RTC 訊號、房主接手、一次性離席接手票券、公開邀請清單與戰績、離席重連與踢人封鎖')
} catch (error) {
  console.error(logs)
  throw error
} finally {
  for (const socket of sockets) socket.close()
  child.kill('SIGTERM')
  if (child.exitCode === null) await once(child, 'exit').catch(() => {})
  await rm(persistTo, { recursive: true, force: true })
}
