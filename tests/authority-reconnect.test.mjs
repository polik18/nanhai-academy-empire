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

test('authority 23 項：快照帶 roundId、token 重連回原席、重複加入與冒用 clientId 被拒', async t => {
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
  const hostId = randomUUID()
  const guestId = randomUUID()
  const host = await connect(url); sockets.push(host)
  const created = packet(host, p => p.type === 'created')
  host.send(JSON.stringify({ type: 'create', capacity: 4, mode: 'ffa', map: 'isles', faction: 'jianguo', clientId: hostId }))
  const room = await created

  const guest = await connect(url); sockets.push(guest)
  const joined = packet(guest, p => p.type === 'joined')
  guest.send(JSON.stringify({ type: 'join', code: room.code, faction: 'guoyu', clientId: guestId }))
  const seat = await joined
  assert.equal(seat.team, 1)
  const guestToken = seat.reconnectToken
  assert.ok(typeof guestToken === 'string' && guestToken.length > 0, '席位必須拿到重連 token')

  const allReady = packet(host, p => p.type === 'room-status' && p.players?.length === 4 && p.players.filter(player => player.connected).every(player => player.ready))
  host.send(JSON.stringify({ type: 'ready', ready: true }))
  guest.send(JSON.stringify({ type: 'ready', ready: true }))
  await allReady

  const hostStart = packet(host, p => p.type === 'start')
  const guestStart = packet(guest, p => p.type === 'start')
  host.send(JSON.stringify({ type: 'start', map: 'isles', mode: 'ffa', nuclearEraEnabled: false }))
  const hostCheckpoint = await hostStart
  const guestCheckpoint = await guestStart
  assert.equal(hostCheckpoint.roundId, 1, '開局快照必須帶 roundId')
  assert.equal(guestCheckpoint.roundId, 1)

  const trained = packet(guest, p => p.type === 'snapshot' && p.state.state.wallets[1].food === 365)
  guest.send(JSON.stringify({ type: 'action', action: { kind: 'train', unit: 'infantry' } }))
  const trainedCheckpoint = await trained
  assert.equal(trainedCheckpoint.roundId, 1, '戰局快照必須帶同一 roundId')
  const trainedTick = trainedCheckpoint.state.state.tick

  // 席位仍在連線時，拿同一 token 再加入是重複加入，必須明確拒絕，
  // 不可悄悄分到另一個空席。
  const duplicate = await connect(url); sockets.push(duplicate)
  const duplicateError = packet(duplicate, p => p.type === 'error')
  duplicate.send(JSON.stringify({ type: 'join', code: room.code, faction: 'guoyu', clientId: randomUUID(), reconnectToken: guestToken }))
  const duplicateMsg = await duplicateError
  assert.equal(duplicateMsg.code, 'duplicate-seat')
  assert.match(duplicateMsg.message, /仍在連線中/)
  duplicate.close()

  // 沒有 token 只拿房主的 clientId 冒用，不得被分到從未有人坐過的空席。
  const impostor = await connect(url); sockets.push(impostor)
  const impostorError = packet(impostor, p => p.type === 'error')
  impostor.send(JSON.stringify({ type: 'join', code: room.code, faction: 'shiyou', clientId: hostId }))
  assert.match((await impostorError).message, /房間已滿/)
  impostor.close()

  // 斷線後憑 token 重連，回到原席位 1，並拿到不早於斷線前的戰局快照。
  guest.close()
  await packet(host, p => p.type === 'room-status' && p.connected === 1)
  const rejoined = await connect(url); sockets.push(rejoined)
  const reclaimed = packet(rejoined, p => p.type === 'joined')
  rejoined.send(JSON.stringify({ type: 'join', code: room.code, faction: 'guoyu', clientId: guestId, reconnectToken: guestToken }))
  assert.equal((await reclaimed).team, 1, '憑 token 重連必須回到原席位')
  const restored = await packet(rejoined, p => p.type === 'start')
  assert.equal(restored.roundId, 1)
  assert.ok(restored.state.state.tick >= trainedTick, '重連快照不可倒退回斷線前的舊戰局')

  // 不存在的房間：明確分類為 room-ended，客戶端不可再重試同一房間。
  const ghost = await connect(url); sockets.push(ghost)
  const ghostError = packet(ghost, p => p.type === 'error')
  ghost.send(JSON.stringify({ type: 'join', code: 'ZZZZZZ', faction: 'jianguo', clientId: randomUUID() }))
  const ghostMsg = await ghostError
  assert.equal(ghostMsg.code, 'room-ended')
  assert.match(ghostMsg.message, /房間不存在或已結束/)
  ghost.close()
})
