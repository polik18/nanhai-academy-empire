// v1.787（26 項「多人一致停戰」）權威伺服器測試：Node server/authority.mjs。
// 覆蓋：提議廣播、全員同意才生效（快照帶停戰區間）、一人拒絕即告吹、
// 提議者更改秒數（舊案作廢開新案）、提議者撤回、投降使提議作廢、
// 停戰進行中再提議被拒、非法秒數歸一化為預設 60 秒。
// Worker 版（server/signal-worker/src/authority.mjs）為手動鏡像，邏輯相同，
// 未以 wrangler 驗證（與 23 項的處理方式一致）；停戰本身的 tick 邏輯見 tests/ceasefire.test.mjs。
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { randomUUID } from 'node:crypto'
import WebSocket from 'ws'

async function freePort() {
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  await new Promise(resolve => server.close(resolve))
  return port
}

function packet(socket, predicate, timeout = 60_000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { cleanup(); reject(new Error('等待伺服器封包逾時')) }, timeout)
    const onMessage = raw => {
      let value
      try { value = JSON.parse(raw.toString()) } catch { return }
      if (!predicate(value)) return
      cleanup(); resolve(value)
    }
    const cleanup = () => { clearTimeout(timer); socket.off('message', onMessage) }
    socket.on('message', onMessage)
  })
}

async function connect(url) {
  const socket = new WebSocket(url)
  await once(socket, 'open')
  return socket
}

// 開一間 2 人權威房並開戰，回傳雙方 socket 與房號。
async function openRoom(url, sockets) {
  const hostId = randomUUID()
  const guestId = randomUUID()
  const host = await connect(url); sockets.push(host)
  const created = packet(host, p => p.type === 'created')
  host.send(JSON.stringify({ type: 'create', capacity: 2, mode: 'ffa', map: 'lowland', faction: 'jianguo', clientId: hostId }))
  const room = await created
  const guest = await connect(url); sockets.push(guest)
  const joined = packet(guest, p => p.type === 'joined')
  guest.send(JSON.stringify({ type: 'join', code: room.code, faction: 'guoyu', clientId: guestId }))
  const seat = await joined
  assert.equal(seat.team, 1)
  const allReady = packet(host, p => p.type === 'room-status' && p.players?.length === 2 && p.players.filter(player => player.connected).every(player => player.ready))
  host.send(JSON.stringify({ type: 'ready', ready: true }))
  guest.send(JSON.stringify({ type: 'ready', ready: true }))
  await allReady
  const hostStart = packet(host, p => p.type === 'start')
  const guestStart = packet(guest, p => p.type === 'start')
  host.send(JSON.stringify({ type: 'start', map: 'lowland', mode: 'ffa', nuclearEraEnabled: false }))
  const hostCheckpoint = await hostStart
  const guestCheckpoint = await guestStart
  assert.equal(hostCheckpoint.roundId, 1)
  assert.equal(guestCheckpoint.roundId, 1)
  return { host, guest, code: room.code, roundId: 1 }
}

test('authority 26 項：全員同意才生效、拒絕即告吹、改秒數、撤回、投降作廢、停戰中再提議被拒', async t => {
  const port = await freePort()
  const child = spawn(process.execPath, ['server/authority.mjs'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, AUTHORITY_HOST: '127.0.0.1', AUTHORITY_PORT: String(port) },
    stdio: 'ignore'
  })
  t.after(async () => {
    child.kill()
    if (child.exitCode === null) await once(child, 'exit').catch(() => {})
  })
  const url = `ws://127.0.0.1:${port}`
  for (let attempt = 0; attempt < 60; attempt++) {
    try { if ((await fetch(`http://127.0.0.1:${port}/health`)).ok) break } catch {}
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  assert.equal((await fetch(`http://127.0.0.1:${port}/health`)).ok, true)
  const sockets = []
  t.after(() => sockets.forEach(socket => socket.close()))

  // A：客端提議 30 秒，房主同意，全員一致後生效；快照帶停戰區間；停戰中再提議被拒。
  {
    const { host, guest, roundId } = await openRoom(url, sockets)
    const hostProposal = packet(host, p => p.type === 'ceasefire-proposal' && p.roundId === roundId)
    const guestProposal = packet(guest, p => p.type === 'ceasefire-proposal' && p.roundId === roundId)
    guest.send(JSON.stringify({ type: 'ceasefire-propose', proposalId: 'cf-a-1', roundId, durationSeconds: 30 }))
    const proposal = await hostProposal
    const guestSeen = await guestProposal
    assert.equal(proposal.proposer, 1)
    assert.equal(proposal.durationSeconds, 30)
    assert.deepEqual(proposal.votes, [1])
    assert.equal(proposal.total, 2)
    assert.equal(guestSeen.proposalId, proposal.proposalId)
    const hostStarted = packet(host, p => p.type === 'ceasefire-started' && p.proposalId === proposal.proposalId)
    const guestStarted = packet(guest, p => p.type === 'ceasefire-started' && p.proposalId === proposal.proposalId)
    host.send(JSON.stringify({ type: 'ceasefire-vote', proposalId: proposal.proposalId, roundId, yes: true }))
    const started = await hostStarted
    await guestStarted
    assert.equal(started.proposer, 1)
    assert.equal(started.durationSeconds, 30)
    assert.equal(started.endTick - started.startTick, 600, '30 秒停戰應為 600 tick')
    const snapshot = await packet(host, p => p.type === 'snapshot' && p.state?.state?.ceasefire && p.state.state.ceasefire.startTick === started.startTick)
    assert.equal(snapshot.state.state.ceasefire.durationSeconds, 30)
    assert.equal(snapshot.state.state.ceasefire.endTick, started.endTick)
    // 停戰進行中再提議：只回覆提議者，不廣播新案。
    const refused = packet(guest, p => p.type === 'ceasefire-cancel' && p.proposalId === 'cf-a-2')
    guest.send(JSON.stringify({ type: 'ceasefire-propose', proposalId: 'cf-a-2', roundId, durationSeconds: 60 }))
    assert.match((await refused).message, /停戰進行中/)
    host.close(); guest.close()
  }

  // B：一人拒絕即告吹；非法秒數 45 歸一化為預設 60 秒。
  {
    const { host, guest, roundId } = await openRoom(url, sockets)
    const proposal = await (async () => {
      const seen = packet(host, p => p.type === 'ceasefire-proposal' && p.roundId === roundId)
      guest.send(JSON.stringify({ type: 'ceasefire-propose', proposalId: 'cf-b-1', roundId, durationSeconds: 45 }))
      return seen
    })()
    assert.equal(proposal.durationSeconds, 60, '非法秒數應歸一化為預設 60 秒')
    const hostCancel = packet(host, p => p.type === 'ceasefire-cancel' && p.proposalId === proposal.proposalId)
    const guestCancel = packet(guest, p => p.type === 'ceasefire-cancel' && p.proposalId === proposal.proposalId)
    host.send(JSON.stringify({ type: 'ceasefire-vote', proposalId: proposal.proposalId, roundId, yes: false }))
    assert.match((await hostCancel).message, /婉拒停戰/)
    assert.match((await guestCancel).message, /婉拒停戰/)
    // 拒絕後戰局繼續跑：下一份快照（完整或差量）不應帶停戰。
    const snapshot = await packet(host, p => p.type === 'snapshot' || p.type === 'snapshot-delta')
    if (snapshot.type === 'snapshot') assert.equal(snapshot.state.state.ceasefire, undefined, '拒絕後快照不應有停戰')
    else assert.equal('ceasefire' in (snapshot.delta.fields || {}), false, '拒絕後差量不應帶停戰')
    host.close(); guest.close()
  }

  // C：提議者更改秒數，舊案作廢、開新案（全員重新投票）；新案可再被拒絕。
  {
    const { host, guest, roundId } = await openRoom(url, sockets)
    const first = await (async () => {
      const seen = packet(host, p => p.type === 'ceasefire-proposal' && p.roundId === roundId)
      guest.send(JSON.stringify({ type: 'ceasefire-propose', proposalId: 'cf-c-1', roundId, durationSeconds: 30 }))
      return seen
    })()
    assert.equal(first.durationSeconds, 30)
    const cancel = packet(host, p => p.type === 'ceasefire-cancel' && p.proposalId === first.proposalId)
    const second = packet(host, p => p.type === 'ceasefire-proposal' && p.durationSeconds === 120 && p.roundId === roundId)
    guest.send(JSON.stringify({ type: 'ceasefire-propose', proposalId: 'cf-c-2', roundId, durationSeconds: 120 }))
    assert.match((await cancel).message, /改為 120 秒/)
    const changed = await second
    assert.equal(changed.proposer, 1)
    assert.deepEqual(changed.votes, [1])
    assert.notEqual(changed.proposalId, first.proposalId, '改秒數後應為新提議編號')
    const declined = packet(guest, p => p.type === 'ceasefire-cancel' && p.proposalId === changed.proposalId)
    host.send(JSON.stringify({ type: 'ceasefire-vote', proposalId: changed.proposalId, roundId, yes: false }))
    assert.match((await declined).message, /婉拒停戰/)
    host.close(); guest.close()
  }

  // D：提議者撤回，雙方收到取消；撤回後可再提議。
  {
    const { host, guest, roundId } = await openRoom(url, sockets)
    const proposal = await (async () => {
      const seen = packet(host, p => p.type === 'ceasefire-proposal' && p.roundId === roundId)
      guest.send(JSON.stringify({ type: 'ceasefire-propose', proposalId: 'cf-d-1', roundId, durationSeconds: 60 }))
      return seen
    })()
    const hostCancel = packet(host, p => p.type === 'ceasefire-cancel' && p.proposalId === proposal.proposalId)
    const guestCancel = packet(guest, p => p.type === 'ceasefire-cancel' && p.proposalId === proposal.proposalId)
    guest.send(JSON.stringify({ type: 'ceasefire-withdraw', proposalId: proposal.proposalId, roundId }))
    assert.match((await hostCancel).message, /撤回/)
    assert.match((await guestCancel).message, /撤回/)
    const reproposed = await (async () => {
      const seen = packet(host, p => p.type === 'ceasefire-proposal' && p.roundId === roundId)
      guest.send(JSON.stringify({ type: 'ceasefire-propose', proposalId: 'cf-d-2', roundId, durationSeconds: 60 }))
      return seen
    })()
    assert.equal(reproposed.durationSeconds, 60, '撤回後應可再提議')
    host.close(); guest.close()
  }

  // E：提議進行中提議者投降，提議作廢，戰局判定勝負（已生效的停戰不在此情境）。
  {
    const { host, guest, roundId } = await openRoom(url, sockets)
    const proposal = await (async () => {
      const seen = packet(host, p => p.type === 'ceasefire-proposal' && p.roundId === roundId)
      guest.send(JSON.stringify({ type: 'ceasefire-propose', proposalId: 'cf-e-1', roundId, durationSeconds: 60 }))
      return seen
    })()
    const cancel = packet(host, p => p.type === 'ceasefire-cancel' && p.proposalId === proposal.proposalId)
    const accepted = packet(guest, p => p.type === 'action-accepted')
    guest.send(JSON.stringify({ type: 'action', action: { kind: 'surrender' } }))
    await accepted
    assert.match((await cancel).message, /投降/)
    // 勝負判定後戰局雜湊不再變，伺服器不再發快照：帶勝方的那次更新
    // 可能是完整快照或差量，兩種都要接受；差量裡也不應出現停戰。
    const final = await packet(host, p => (p.type === 'snapshot' && p.state?.state?.winner === 0) || (p.type === 'snapshot-delta' && p.delta?.fields?.winner === 0))
    if (final.type === 'snapshot') assert.equal(final.state.state.ceasefire, undefined, '投降作廢的是提議，不應留下停戰')
    else assert.equal('ceasefire' in (final.delta.fields || {}), false, '投降作廢的是提議，差量不應帶停戰')
    host.close(); guest.close()
  }
})
