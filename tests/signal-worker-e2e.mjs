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

  const host = await connect(origin.replace('http:', 'ws:')); sockets.push(host)
  const createdPromise = packet(host, 'created')
  host.send(JSON.stringify({ type: 'create', capacity: 4 }))
  const { code, capacity } = await createdPromise
  assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/)
  assert.equal(capacity, 4)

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
  const late = await connect(origin.replace('http:', 'ws:')); sockets.push(late)
  const lateError = packet(late, 'error')
  late.send(JSON.stringify({ type: 'join', code }))
  assert.match((await lateError).message, /戰局已開始.*無法加入/)
  const host2 = await connect(origin.replace('http:', 'ws:')); sockets.push(host2)
  const created2 = packet(host2, 'created'); host2.send(JSON.stringify({ type: 'create', capacity: 4 })); const { code: code2 } = await created2
  const reconnect = await connect(origin.replace('http:', 'ws:')); sockets.push(reconnect)
  const reconnectJoin = packet(reconnect, 'joined'); reconnect.send(JSON.stringify({ type: 'join', code: code2, clientId: reconnectId })); assert.equal((await reconnectJoin).peerId, 'p1')
  host2.send(JSON.stringify({ type: 'lock-room' }))
  const returning = await connect(origin.replace('http:', 'ws:')); sockets.push(returning)
  const returningJoin = packet(returning, 'joined'); returning.send(JSON.stringify({ type: 'join', code: code2, clientId: reconnectId })); assert.equal((await returningJoin).peerId, 'p2', 'a known room member can reclaim a seat after launch')

  const host3 = await connect(origin.replace('http:', 'ws:')); sockets.push(host3)
  const created3 = packet(host3, 'created'); host3.send(JSON.stringify({ type: 'create', capacity: 2 })); const { code: code3 } = await created3
  const kickedGuest = await connect(origin.replace('http:', 'ws:')); sockets.push(kickedGuest)
  const kickedJoin = packet(kickedGuest, 'joined'); kickedGuest.send(JSON.stringify({ type: 'join', code: code3, clientId: 'worker-kicked-client-0001' })); assert.equal((await kickedJoin).peerId, 'p1')
  const kickedError = packet(kickedGuest, 'error'); host3.send(JSON.stringify({ type: 'kick-peer', peerId: 'p1' })); assert.match((await kickedError).message, /房主已將你移出/)
  const kickedReturn = await connect(origin.replace('http:', 'ws:')); sockets.push(kickedReturn)
  const blocked = packet(kickedReturn, 'error'); kickedReturn.send(JSON.stringify({ type: 'join', code: code3, clientId: 'worker-kicked-client-0001' })); assert.match((await blocked).message, /無法重新加入/)
  console.log('CLOUDFLARE SIGNAL WORKER E2E PASS：健康檢查、建房、加入、SDP 路由、離席、開戰拒絕、既有玩家重連與踢人封鎖')
} catch (error) {
  console.error(logs)
  throw error
} finally {
  for (const socket of sockets) socket.close()
  child.kill('SIGTERM')
  if (child.exitCode === null) await once(child, 'exit').catch(() => {})
}
