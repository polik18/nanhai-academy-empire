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

function packet(socket, predicate, timeout = 60000) {
  return new Promise((resolve, reject) => {
    const observedTypes = []
    const expectation = String(predicate).replace(/\s+/g, ' ').slice(0, 180)
    const timer = setTimeout(() => { cleanup(); reject(new Error(`等待封包逾時：${expectation}；最近封包：${observedTypes.join(', ') || '無'}`)) }, timeout)
    const onMessage = raw => {
      let value
      try { value = JSON.parse(raw.toString()) } catch { return }
      observedTypes.push(typeof value.type === 'string' ? value.type : '(缺少 type)')
      if (observedTypes.length > 8) observedTypes.shift()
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

test('Node Authority 拒絕任何 TURN 中繼設定以維持零付費連線', async t => {
  const port = await freePort()
  const child = spawn(process.execPath, ['server/authority.mjs'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, AUTHORITY_HOST: '127.0.0.1', AUTHORITY_PORT: String(port), AUTHORITY_ICE_SERVERS: JSON.stringify([{ urls: 'turn:relay.example.invalid:3478', username: 'unused', credential: 'unused' }]) },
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
  const socket = await connect(url)
  t.after(() => socket.close())
  const rejected = packet(socket, value => value.type === 'error')
  socket.send(JSON.stringify({ type: 'rtc-offer', description: { type: 'offer', sdp: 'v=0\\r\\n' } }))
  assert.match((await rejected).message, /只允許 STUN URL.*停用 TURN/)
})

test('authoritative server runs an eight seat 4v4 match and reclaims a disconnected seat', async t => {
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
  const ids = Array.from({ length: 8 }, () => randomUUID())
  const factions = ['jianguo', 'guoyu', 'shiyou', 'jianguo', 'guoyu', 'shiyou', 'jianguo', 'guoyu']
  const host = await connect(url); sockets.push(host)
  const created = packet(host, p => p.type === 'created')
  host.send(JSON.stringify({ type: 'create', capacity: 8, mode: '4v4', map: 'isles', faction: factions[0], clientId: ids[0] }))
  const room = await created
  const players = [host]
  const reconnectTokens = [room.reconnectToken]
  for (let team = 1; team < 8; team++) {
    const socket = await connect(url); sockets.push(socket); players.push(socket)
    const joined = packet(socket, p => p.type === 'joined')
    socket.send(JSON.stringify({ type: 'join', code: room.code, faction: factions[team], clientId: ids[team] }))
    const seat = await joined
    assert.equal(seat.team, team)
    reconnectTokens[team] = seat.reconnectToken
  }
  assert.equal(new Set(reconnectTokens).size, 8, 'each occupied seat must receive a private reconnect token')

  const notReady = packet(host, p => p.type === 'error' && p.message.includes('準備'))
  host.send(JSON.stringify({ type: 'start', map: 'isles', mode: '4v4', nuclearEraEnabled: true }))
  await notReady
  const starts = players.map((socket, team) => packet(socket, p => p.type === 'start' || p.type === 'error', 120_000).then(message => {
    assert.equal(message.type, 'start', `席位 ${team} 無法開戰：${message.message || '伺服器未回報錯誤原因'}`)
    return message
  }))
  const nuclearRule = packet(host, p => p.type === 'room-status' && p.nuclearEraEnabled === true)
  host.send(JSON.stringify({ type: 'room-rules', nuclearEraEnabled: true }))
  await nuclearRule
  const allReady = packet(host, p => p.type === 'room-status' && p.players?.length === 8 && p.players.every(player => player.connected && player.ready))
  for (const socket of players) socket.send(JSON.stringify({ type: 'ready', ready: true }))
  await allReady
  host.send(JSON.stringify({ type: 'start', map: 'isles', mode: '4v4', nuclearEraEnabled: true }))
  const checkpoints = await Promise.all(starts)
  assert.deepEqual(checkpoints.map((p, team) => p.state.state.factions.length === 8 ? team : -1), [0, 1, 2, 3, 4, 5, 6, 7])
  assert.deepEqual(checkpoints[0].state.state.alliances, [0, 0, 0, 0, 1, 1, 1, 1])
  assert.ok(checkpoints.every(checkpoint => checkpoint.state.state.nuclearEraEnabled === true), 'enabled room rule must be copied into every authoritative seat checkpoint')

  const rejectedTraining = packet(players[7], p => p.type === 'error' && p.message.includes('轟炸機'))
  players[7].send(JSON.stringify({ type: 'action', roundId: 1, requestId: randomUUID(), action: { kind: 'train', unit: 'bomber' } }))
  assert.match((await rejectedTraining).message, /需要進入.*才能訓練轟炸機/)

  const trainedSeat = packet(players[7], p => p.type === 'snapshot' && p.state.state.wallets[7].food === 365)
  players[7].send(JSON.stringify({ type: 'action', roundId: 1, requestId: randomUUID(), action: { kind: 'train', unit: 'infantry' } }))
  const trainedCheckpoint = await trainedSeat
  assert.equal(trainedCheckpoint.state.state.wallets[7].food, 365, 'authoritative guest training must spend the correct seat resources')
  const infantry = trainedCheckpoint.state.state.units.find(unit => unit.team === 7 && unit.type === 'infantry')
  assert.ok(infantry, '權威伺服器應訓練指定席位的步兵')
  const attackMoveSnapshot = packet(players[7], p => p.type === 'snapshot' && p.state.state.units.some(unit => unit.id === infantry.id && unit.attackMove === true && unit.target))
  players[7].send(JSON.stringify({ type: 'action', roundId: 1, requestId: randomUUID(), action: { kind: 'command', mode: 'attack-move', x: 1200, y: 850, ids: [infantry.id] } }))
  const attackMoveCheckpoint = await attackMoveSnapshot
  assert.equal(attackMoveCheckpoint.state.state.units.find(unit => unit.id === infantry.id).attackMove, true, '權威模式應保留攻擊移動命令狀態')
  const patrolSnapshot = packet(players[7], p => p.type === 'snapshot' && p.state.state.units.some(unit => unit.id === infantry.id && unit.patrol && unit.target))
  players[7].send(JSON.stringify({ type: 'action', roundId: 1, requestId: randomUUID(), action: { kind: 'command', mode: 'patrol', x: 1250, y: 850, ids: [infantry.id] } }))
  const patrolCheckpoint = await patrolSnapshot
  assert.equal(patrolCheckpoint.state.state.units.find(unit => unit.id === infantry.id).patrol.towardDestination, true, '權威伺服器應同步巡邏端點與方向')
  const guardSnapshot = packet(players[7], p => p.type === 'snapshot' && p.state.state.units.some(unit => unit.id === infantry.id && unit.guardPoint))
  players[7].send(JSON.stringify({ type: 'action', roundId: 1, requestId: randomUUID(), action: { kind: 'command', mode: 'guard', x: 1280, y: 820, ids: [infantry.id] } }))
  const guardCheckpoint = await guardSnapshot
  assert.ok(guardCheckpoint.state.state.units.find(unit => unit.id === infantry.id).guardPoint, '權威伺服器應同步守衛位置')
  const behaviorDefenseSnapshot = packet(players[7], p => p.type === 'snapshot' && p.state.state.units.some(unit => unit.id === infantry.id && unit.behavior === 'defense'))
  players[7].send(JSON.stringify({ type: 'action', roundId: 1, requestId: randomUUID(), action: { kind: 'command', mode: 'behavior-defense', x: 1280, y: 820, ids: [infantry.id] } }))
  assert.equal((await behaviorDefenseSnapshot).state.state.units.find(unit => unit.id === infantry.id).behavior, 'defense', '權威伺服器必須保留 behavior-defense 模式')
  const invalidProducer = packet(players[7], p => p.type === 'error' && p.requestId === 'node-training-invalid-producer')
  players[7].send(JSON.stringify({ type: 'action', roundId: 1, requestId: 'node-training-invalid-producer', action: { kind: 'train', unit: 'infantry', producerId: 999999 } }))
  assert.match((await invalidProducer).message, /所選建築不是可訓練步兵的兵營/, '權威伺服器必須保留並驗證選取的 producerId')
  const invalidCommand = packet(players[7], p => p.type === 'error' && p.requestId === 'node-command-unknown-unit')
  players[7].send(JSON.stringify({ type: 'action', roundId: 1, requestId: 'node-command-unknown-unit', action: { kind: 'command', mode: 'guard', x: 1280, y: 820, ids: [999999] } }))
  assert.match((await invalidCommand).message, /操作未成功/, '權威伺服器不得回報模擬器已拒絕的單位命令成功')

  players[7].send(JSON.stringify({ type: 'action', roundId: 1, requestId: randomUUID(), action: { kind: 'advance' } }))
  const advanced = await packet(players[7], p => p.type === 'snapshot' && p.state.state.era[7] > 0)
  assert.equal(advanced.state.state.era[7], 1)

  const status = packet(players[1], p => p.type === 'room-status' && p.connected === 7)
  players[0].close()
  await status
  const impostor = await connect(url); sockets.push(impostor)
  const rejected = packet(impostor, p => p.type === 'error')
  impostor.send(JSON.stringify({ type: 'join', code: room.code, faction: factions[0], clientId: ids[0] }))
  assert.match((await rejected).message, /房間已滿/)
  impostor.close()
  const rejoined = await connect(url); sockets.push(rejoined)
  const reclaimed = packet(rejoined, p => p.type === 'joined')
  rejoined.send(JSON.stringify({ type: 'join', code: room.code, faction: factions[0], clientId: ids[0], reconnectToken: reconnectTokens[0] }))
  assert.equal((await reclaimed).team, 0)
  const restored = await packet(rejoined, p => p.type === 'start')
  assert.ok(restored.state.state.tick >= advanced.state.state.tick)

  const threeHost = await connect(url); sockets.push(threeHost)
  const threeCreated = packet(threeHost, p => p.type === 'created')
  threeHost.send(JSON.stringify({ type: 'create', capacity: 6, mode: '3v3', map: 'lowland', faction: 'jianguo', clientId: randomUUID() }))
  const threeRoom = await threeCreated
  const threePlayers = [threeHost]
  for (let seat = 1; seat < 6; seat++) {
    const socket = await connect(url); sockets.push(socket); threePlayers.push(socket)
    const joined = packet(socket, p => p.type === 'joined')
    socket.send(JSON.stringify({ type: 'join', code: threeRoom.code, faction: factions[seat], clientId: randomUUID() }))
    assert.equal((await joined).team, seat)
  }
  const threeReady = packet(threeHost, p => p.type === 'room-status' && p.players?.length === 6 && p.players.every(player => player.connected && player.ready))
  for (const socket of threePlayers) socket.send(JSON.stringify({ type: 'ready', ready: true }))
  await threeReady
  const threeStarts = threePlayers.map(socket => packet(socket, p => p.type === 'start'))
  threeHost.send(JSON.stringify({ type: 'start', map: 'lowland', mode: '3v3' }))
  const threeCheckpoints = await Promise.all(threeStarts)
  assert.deepEqual(threeCheckpoints[0].state.state.alliances, [0, 0, 0, 1, 1, 1])
})

test('authoritative server A-22：加入前洽談不佔席位，入房洽談狀態同步到房主名單', async t => {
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
  const host = await connect(url); sockets.push(host)
  const created = packet(host, p => p.type === 'created')
  host.send(JSON.stringify({ type: 'create', capacity: 2, mode: 'ffa', map: 'strait', faction: 'jianguo', clientId: randomUUID() }))
  const room = await created

  const started = packet(host, p => p.type === 'pre-join-chat-started' && p.code === room.code)
  const visitor = await connect(url); sockets.push(visitor)
  const opened = packet(visitor, p => p.type === 'pre-join-chat-opened')
  visitor.send(JSON.stringify({ type: 'pre-join-chat', code: room.code, nickname: '洽談訪客' }))
  const openedMsg = await opened
  assert.match(openedMsg.visitorId, /^v[1-9][0-9]*$/)
  const startedMsg = await started
  assert.equal(startedMsg.nickname, '洽談訪客')
  assert.equal(startedMsg.code, room.code, 'host-side start events must carry the room code used by the client stale-room guard')
  const toHost = packet(host, p => p.type === 'pre-join-chat' && p.text === '你好，請問要開戰嗎？')
  visitor.send(JSON.stringify({ type: 'pre-join-chat', text: '你好，請問要開戰嗎？', messageId: 'a-1' }))
  assert.equal((await toHost).messageId, 'a-1')
  const toVisitor = packet(visitor, p => p.type === 'pre-join-chat' && p.fromHost === true)
  host.send(JSON.stringify({ type: 'pre-join-chat', visitorId: openedMsg.visitorId, nickname: '房主', text: '歡迎。', messageId: 'a-2' }))
  assert.equal((await toVisitor).text, '歡迎。')

  // 洽談訪客不佔席位：之後加入的真人仍拿到席位 1。
  const guest = await connect(url); sockets.push(guest)
  const joined = packet(guest, p => p.type === 'joined')
  guest.send(JSON.stringify({ type: 'join', code: room.code, faction: 'guoyu', clientId: randomUUID() }))
  assert.equal((await joined).team, 1)
  // 訪客入房後仍在洽談：房主收到的名單把該席位標為洽談中。
  const inConversation = packet(host, p => p.type === 'room-status' && p.players?.find(player => player.team === 1)?.inConversation === true)
  guest.send(JSON.stringify({ type: 'conversation', active: true }))
  await inConversation
  const accepted = packet(host, p => p.type === 'room-status' && p.players?.find(player => player.team === 1)?.inConversation === false)
  guest.send(JSON.stringify({ type: 'conversation', active: false }))
  await accepted

  // 房主主動結束另一場洽談時，訪客收到 ended 通知。
  // 先關掉第一位訪客（一間房一次只談一方），等伺服器清掉洽談名額。
  const visitorLeft = packet(host, p => p.type === 'pre-join-chat-left' && p.code === room.code && p.visitorId === openedMsg.visitorId)
  visitor.close()
  const visitorLeftMsg = await visitorLeft
  assert.equal(visitorLeftMsg.code, room.code, 'host-side departure events must carry the room code used by the client stale-room guard')
  await new Promise(resolve => setTimeout(resolve, 500))
  const visitor2 = await connect(url); sockets.push(visitor2)
  const opened2 = packet(visitor2, p => p.type === 'pre-join-chat-opened')
  visitor2.send(JSON.stringify({ type: 'pre-join-chat', code: room.code, nickname: '第二訪客' }))
  const opened2Msg = await opened2
  const ended = packet(visitor2, p => p.type === 'pre-join-chat-ended')
  host.send(JSON.stringify({ type: 'pre-join-chat-end', visitorId: opened2Msg.visitorId, message: '房主已結束洽談。' }))
  assert.match((await ended).message, /房主已結束洽談/)
})
