import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:net'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { WebSocket } from 'ws'

async function freePort() {
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  await new Promise(resolve => server.close(resolve))
  return port
}

function waitFor(socket, predicate, timeout = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { cleanup(); reject(new Error('signaling message timeout')) }, timeout)
    const onMessage = data => {
      let message
      try { message = JSON.parse(data.toString()) } catch { return }
      if (!predicate(message)) return
      cleanup()
      resolve(message)
    }
    const cleanup = () => { clearTimeout(timer); socket.off('message', onMessage) }
    socket.on('message', onMessage)
  })
}

async function openClient(port, message) {
  const socket = new WebSocket('ws://127.0.0.1:' + port)
  await once(socket, 'open')
  socket.send(JSON.stringify(message))
  return socket
}

test('signaling 支援四席 RTC 房間、peer 路由與離席補位，且滿房會拒絕', async t => {
  const port = await freePort()
  const child = spawn(process.execPath, ['server/signaling.mjs'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
    stdio: 'ignore'
  })
  const sockets = []
  t.after(async () => {
    for (const socket of sockets) socket.close()
    child.kill()
    await once(child, 'exit').catch(() => {})
  })

  let healthy = false
  for (let i = 0; i < 50; i++) {
    try { healthy = (await fetch('http://127.0.0.1:' + port + '/health')).ok; if (healthy) break } catch {}
    await new Promise(resolve => setTimeout(resolve, 80))
  }
  assert.equal(healthy, true, 'signaling server should become healthy')

  const host = new WebSocket('ws://127.0.0.1:' + port)
  sockets.push(host)
  await once(host, 'open')
  const createdWait = waitFor(host, msg => msg.type === 'created')
  host.send(JSON.stringify({ type: 'create', capacity: 4 }))
  const created = await createdWait
  assert.equal(created.capacity, 4)

  const peers = []
  for (let seat = 1; seat <= 3; seat++) {
    const peerJoined = waitFor(host, msg => msg.type === 'peer-joined' && msg.team === seat)
    const guest = await openClient(port, { type: 'join', code: created.code, ...(seat === 1 ? { clientId: 'reconnect-member-00000001' } : {}) })
    sockets.push(guest)
    const joined = await waitFor(guest, msg => msg.type === 'joined')
    assert.equal(joined.peerId, 'p' + seat)
    assert.equal(joined.capacity, 4)
    assert.equal((await peerJoined).peerId, 'p' + seat)
    peers.push(guest)
  }

  const rejected = await openClient(port, { type: 'join', code: created.code })
  sockets.push(rejected)
  assert.match((await waitFor(rejected, msg => msg.type === 'error')).message, /已滿/)

  const offerToSecond = waitFor(peers[1], msg => msg.type === 'offer')
  host.send(JSON.stringify({ type: 'offer', peerId: 'p2', data: { type: 'offer', sdp: 'p2-only' } }))
  assert.equal((await offerToSecond).data.sdp, 'p2-only')

  const hostCandidate = waitFor(host, msg => msg.type === 'candidate' && msg.peerId === 'p3')
  peers[2].send(JSON.stringify({ type: 'candidate', data: { candidate: 'candidate-p3' } }))
  assert.equal((await hostCandidate).data.candidate, 'candidate-p3')

  const restartRequest = waitFor(host, msg => msg.type === 'restart-request' && msg.peerId === 'p1')
  peers[0].send(JSON.stringify({ type: 'restart-request', data: {} }))
  assert.deepEqual((await restartRequest).data, {}, 'guest should be able to ask the host to renegotiate a failed ICE path')

  const left = waitFor(host, msg => msg.type === 'peer-left' && msg.peerId === 'p2')
  peers[1].close()
  await left
  const replacementNotice = waitFor(host, msg => msg.type === 'peer-joined' && msg.team === 2)
  const replacement = await openClient(port, { type: 'join', code: created.code })
  sockets.push(replacement)
  assert.equal((await waitFor(replacement, msg => msg.type === 'joined')).peerId, 'p2')
  await replacementNotice

  host.send(JSON.stringify({ type: 'lock-room' }))
  const firstLeft = waitFor(host, msg => msg.type === 'peer-left' && msg.peerId === 'p1')
  peers[0].close()
  await firstLeft
  const resumed = await openClient(port, { type: 'join', code: created.code, clientId: 'reconnect-member-00000001' })
  sockets.push(resumed)
  assert.equal((await waitFor(resumed, msg => msg.type === 'joined')).peerId, 'p1', 'a player who belonged to the room may reconnect after the match starts')
  const lateGuest = await openClient(port, { type: 'join', code: created.code })
  sockets.push(lateGuest)
  assert.match((await waitFor(lateGuest, msg => msg.type === 'error')).message, /戰局已開始.*無法加入/)

  const hostLeft = waitFor(replacement, msg => msg.type === 'peer-left' && msg.peerId === 'p2')
  host.close()
  await hostLeft
})

test('signaling 房主可踢出等待中的玩家，該玩家同一房間不可再加入', async t => {
  const port = await freePort()
  const child = spawn(process.execPath, ['server/signaling.mjs'], { cwd: process.cwd(), env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' }, stdio: 'ignore' })
  const sockets = []
  t.after(async () => { for (const socket of sockets) socket.close(); child.kill(); await once(child, 'exit').catch(() => {}) })
  let healthy = false
  for (let i = 0; i < 50; i++) { try { healthy = (await fetch(`http://127.0.0.1:${port}/health`)).ok; if (healthy) break } catch {}; await new Promise(resolve => setTimeout(resolve, 80)) }
  assert.equal(healthy, true)
  const host = new WebSocket(`ws://127.0.0.1:${port}`); sockets.push(host); await once(host, 'open')
  const createdWait = waitFor(host, msg => msg.type === 'created'); host.send(JSON.stringify({ type: 'create', capacity: 2 })); const { code } = await createdWait
  const clientId = 'kick-target-client-000001'
  const guest = await openClient(port, { type: 'join', code, clientId }); sockets.push(guest)
  assert.equal((await waitFor(guest, msg => msg.type === 'joined')).peerId, 'p1')
  const kicked = waitFor(guest, msg => msg.type === 'error')
  const left = waitFor(host, msg => msg.type === 'peer-left' && msg.peerId === 'p1')
  host.send(JSON.stringify({ type: 'kick-peer', peerId: 'p1' }))
  assert.match((await kicked).message, /房主已將你移出/)
  await left
  const returned = await openClient(port, { type: 'join', code, clientId }); sockets.push(returned)
  assert.match((await waitFor(returned, msg => msg.type === 'error')).message, /無法重新加入/)
})

test('signaling 支援八席房間、p7 訊息路由與離席席位重用', async t => {
  const port=await freePort()
  const child=spawn(process.execPath,['server/signaling.mjs'],{cwd:process.cwd(),env:{...process.env,PORT:String(port),HOST:'127.0.0.1'},stdio:'ignore'})
  const sockets=[]
  t.after(async()=>{for(const socket of sockets)socket.close();child.kill();await once(child,'exit').catch(()=>{})})
  let healthy=false
  for(let i=0;i<50;i++){try{healthy=(await fetch('http://127.0.0.1:'+port+'/health')).ok;if(healthy)break}catch{}await new Promise(resolve=>setTimeout(resolve,80))}
  assert.equal(healthy,true,'signaling server should become healthy')
  const host=new WebSocket('ws://127.0.0.1:'+port);sockets.push(host);await once(host,'open')
  const createdWait=waitFor(host,msg=>msg.type==='created');host.send(JSON.stringify({type:'create',capacity:8}));const created=await createdWait
  assert.equal(created.capacity,8)
  const guests=[]
  for(let seat=1;seat<=7;seat++){
    const joinedAtHost=waitFor(host,msg=>msg.type==='peer-joined'&&msg.team===seat)
    const guest=await openClient(port,{type:'join',code:created.code});sockets.push(guest)
    const joined=await waitFor(guest,msg=>msg.type==='joined')
    assert.equal(joined.peerId,'p'+seat);assert.equal(joined.capacity,8);assert.equal((await joinedAtHost).peerId,'p'+seat);guests.push(guest)
  }
  const rejected=await openClient(port,{type:'join',code:created.code});sockets.push(rejected)
  assert.match((await waitFor(rejected,msg=>msg.type==='error')).message,/已滿/)
  const offer=waitFor(guests[6],msg=>msg.type==='offer')
  host.send(JSON.stringify({type:'offer',peerId:'p7',data:{type:'offer',sdp:'eight-seat'}}))
  assert.equal((await offer).data.sdp,'eight-seat')
  const left=waitFor(host,msg=>msg.type==='peer-left'&&msg.peerId==='p4');guests[3].close();await left
  const rejoined=await openClient(port,{type:'join',code:created.code});sockets.push(rejoined)
  assert.equal((await waitFor(rejoined,msg=>msg.type==='joined')).peerId,'p4')
})

test('signaling 支援六席 3v3 房間並依序分配六個席位', async t => {
  const port = await freePort()
  const child = spawn(process.execPath, ['server/signaling.mjs'], { cwd: process.cwd(), env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' }, stdio: 'ignore' })
  const sockets = []
  t.after(async () => { for (const socket of sockets) socket.close(); child.kill(); await once(child, 'exit').catch(() => {}) })
  let healthy = false
  for (let i = 0; i < 50; i++) { try { healthy = (await fetch('http://127.0.0.1:' + port + '/health')).ok; if (healthy) break } catch {}; await new Promise(resolve => setTimeout(resolve, 80)) }
  assert.equal(healthy, true)
  const host = new WebSocket('ws://127.0.0.1:' + port); sockets.push(host); await once(host, 'open')
  const createdWait = waitFor(host, msg => msg.type === 'created')
  host.send(JSON.stringify({ type: 'create', capacity: 6 }))
  const created = await createdWait
  assert.equal(created.capacity, 6)
  for (let seat = 1; seat < 6; seat++) {
    const peerJoined = waitFor(host, msg => msg.type === 'peer-joined' && msg.team === seat)
    const guest = await openClient(port, { type: 'join', code: created.code }); sockets.push(guest)
    const joined = await waitFor(guest, msg => msg.type === 'joined')
    assert.equal(joined.peerId, 'p' + seat)
    assert.equal(joined.capacity, 6)
    await peerJoined
  }
  const full = await openClient(port, { type: 'join', code: created.code }); sockets.push(full)
  assert.match((await waitFor(full, msg => msg.type === 'error')).message, /已滿/)
})
