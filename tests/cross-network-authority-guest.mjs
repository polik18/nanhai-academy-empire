import assert from 'node:assert/strict'
import WebSocket from 'ws'

const code = String(process.argv[2] || process.env.ROOM_CODE || '').trim().toUpperCase()
assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/, 'room code must be a six-character authority room')
const url = process.env.AUTHORITY_WORKER_URL || 'wss://nanhai-conquest-signal.vote-platform-api.workers.dev/authority'
const socket = new WebSocket(url, { origin: 'https://polik18.github.io' })
const queued = []
const waiters = []
const snapshotTrace = []

socket.on('message', raw => {
  let message
  try { message = JSON.parse(raw.toString()) } catch { return }
  if (message.type === 'snapshot') {
    snapshotTrace.push({ tick: message.state?.state?.tick, ownFood: message.state?.state?.wallets?.[1]?.food })
    if (snapshotTrace.length > 8) snapshotTrace.shift()
  }
  const index = waiters.findIndex(waiter => waiter.type === message.type && waiter.match(message))
  if (index < 0) queued.push(message)
  else {
    const [waiter] = waiters.splice(index, 1)
    clearTimeout(waiter.timer)
    waiter.resolve(message)
  }
})

function packet(type, match = () => true, timeout = 30_000) {
  const index = queued.findIndex(message => message.type === type && match(message))
  if (index >= 0) return Promise.resolve(queued.splice(index, 1)[0])
  return new Promise((resolve, reject) => {
    const waiter = { type, match, resolve, timer: setTimeout(() => { waiters.splice(waiters.indexOf(waiter), 1); reject(new Error(`Timed out waiting for ${type}; recent snapshots=${JSON.stringify(snapshotTrace)}`)) }, timeout) }
    waiters.push(waiter)
  })
}

try {
  await new Promise((resolve, reject) => {
    socket.once('open', resolve)
    socket.once('error', reject)
    setTimeout(() => reject(new Error('Public WSS connection timed out')), 20_000)
  })
  const joined = packet('joined')
  socket.send(JSON.stringify({ type: 'join', code, faction: 'guoyu', clientId: crypto.randomUUID() }))
  const seat = await joined
  assert.equal(seat.team, 1, 'remote runner must join the guest seat')
  await packet('room-status', status => status.connected === 2)

  const started = packet('start')
  socket.send(JSON.stringify({ type: 'ready', ready: true }))
  const actionAccepted = packet('action-accepted')
  const finalResult = packet('snapshot', snapshot => snapshot.state?.state?.winner === 0)
  await started
  socket.send(JSON.stringify({ type: 'action', action: { kind: 'surrender' } }))
  await actionAccepted
  const result = await finalResult
  assert.equal(result.state.state.winner, 0, 'remote surrender must resolve to the other seat as winner')
  assert.equal(result.state.state.wallets[0].food, 0, 'remote guest must not receive host private resources')
  console.log(`CROSS-NETWORK WSS GUEST PASS：joined room ${code}, surrendered remotely, authoritative result received`)
} finally {
  socket.close()
}
