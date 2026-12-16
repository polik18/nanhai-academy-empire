import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import WebSocket from 'ws'

const repository = 'polik18/nanhai-academy-empire'
const workflow = 'cross-network-wss.yml'
const url = process.env.AUTHORITY_WORKER_URL || 'wss://nanhai-conquest-signal.vote-platform-api.workers.dev/authority'
const browserOrigin = 'https://polik18.github.io'
const socket = new WebSocket(url, { origin: browserOrigin })
const queued = []
const waiters = []

socket.on('message', raw => {
  let message
  try { message = JSON.parse(raw.toString()) } catch { return }
  const index = waiters.findIndex(waiter => waiter.type === message.type && waiter.match(message))
  if (index < 0) queued.push(message)
  else {
    const [waiter] = waiters.splice(index, 1)
    clearTimeout(waiter.timer)
    waiter.resolve(message)
  }
})

function packet(type, match = () => true, timeout = 120_000) {
  const index = queued.findIndex(message => message.type === type && match(message))
  if (index >= 0) return Promise.resolve(queued.splice(index, 1)[0])
  return new Promise((resolve, reject) => {
    const waiter = { type, match, resolve, timer: setTimeout(() => { waiters.splice(waiters.indexOf(waiter), 1); reject(new Error(`Timed out waiting for ${type}`)) }, timeout) }
    waiters.push(waiter)
  })
}

let roomCode = ''
try {
  await new Promise((resolve, reject) => {
    socket.once('open', resolve)
    socket.once('error', reject)
    setTimeout(() => reject(new Error('Public WSS connection timed out')), 20_000)
  })
  const created = packet('created')
  socket.send(JSON.stringify({ type: 'create', capacity: 2, map: 'strait', mode: 'ffa', faction: 'jianguo', clientId: crypto.randomUUID() }))
  roomCode = (await created).code
  assert.match(roomCode, /^[A-HJ-NP-Z2-9]{6}$/)
  const dispatchedAt = Date.now()
  execFileSync('gh', ['workflow', 'run', workflow, '--repo', repository, '--ref', 'main', '-f', `room_code=${roomCode}`], { stdio: 'inherit' })

  await packet('room-status', status => status.connected === 2)
  const ready = packet('room-status', status => status.connected === 2 && status.players.every(player => player.connected && player.ready))
  socket.send(JSON.stringify({ type: 'ready', ready: true }))
  await ready
  const started = packet('start')
  socket.send(JSON.stringify({ type: 'start', map: 'strait', mode: 'ffa' }))
  await started

  await packet('room-status', status => status.connected === 1)
  const remoteResult = packet('snapshot', snapshot => snapshot.state?.state?.winner === 1)
  socket.send(JSON.stringify({ type: 'action', action: { kind: 'surrender' } }))
  await remoteResult

  let runId = null
  const runDeadline = Date.now() + 180_000
  while (Date.now() < runDeadline) {
    const runs = JSON.parse(execFileSync('gh', ['run', 'list', '--repo', repository, '--workflow', workflow, '--branch', 'main', '--limit', '5', '--json', 'databaseId,event,createdAt,status,conclusion'], { encoding: 'utf8' }))
    const run = runs.find(candidate => candidate.event === 'workflow_dispatch' && Date.parse(candidate.createdAt) >= dispatchedAt - 5000)
    if (run) { runId = String(run.databaseId); break }
    await delay(5000)
  }
  assert.ok(runId, 'GitHub-hosted external player workflow was not created')

  const completionDeadline = Date.now() + 300_000
  let finalRun
  while (Date.now() < completionDeadline) {
    finalRun = JSON.parse(execFileSync('gh', ['run', 'view', runId, '--repo', repository, '--json', 'status,conclusion'], { encoding: 'utf8' }))
    if (finalRun.status === 'completed') break
    await delay(5000)
  }
  assert.equal(finalRun?.status, 'completed', 'external-player workflow did not finish')
  assert.equal(finalRun.conclusion, 'success', `external-player workflow failed: ${runId}`)
  console.log(`CROSS-NETWORK WSS HOST PASS：room ${roomCode}, GitHub Actions run ${runId}`)
} finally {
  socket.close()
}
