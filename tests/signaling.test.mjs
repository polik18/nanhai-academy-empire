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

  // 23 項：房主離開即房間結束，訪客收到明確的 room-ended，而不是 peer-left。
  const roomEnded = waitFor(replacement, msg => msg.type === 'room-ended')
  host.close()
  assert.match((await roomEnded).message, /房主已離開，房間已結束/)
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

test('signaling 23 項：多人同時斷線重連回到原席位、不錯位，舊連線由新連線接手，房主離開通知房間已結束', async t => {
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

  const clientIds = ['reconnect-a-00000001', 'reconnect-b-00000001', 'reconnect-c-00000001']
  const guests = []
  for (let seat = 1; seat <= 3; seat++) {
    const peerJoined = waitFor(host, msg => msg.type === 'peer-joined' && msg.team === seat)
    const guest = await openClient(port, { type: 'join', code: created.code, clientId: clientIds[seat - 1] })
    sockets.push(guest)
    assert.equal((await waitFor(guest, msg => msg.type === 'joined')).peerId, 'p' + seat)
    await peerJoined
    guests.push(guest)
  }

  host.send(JSON.stringify({ type: 'lock-room' }))
  // p1 與 p3 同時斷線；p3 先重連，必須回到 p3，不可被分到第一個空席 p1。
  const leftP3 = waitFor(host, msg => msg.type === 'peer-left' && msg.peerId === 'p3')
  const leftP1 = waitFor(host, msg => msg.type === 'peer-left' && msg.peerId === 'p1')
  guests[2].close()
  guests[0].close()
  await leftP3
  await leftP1

  const rejoinedP3AtHost = waitFor(host, msg => msg.type === 'peer-joined' && msg.peerId === 'p3')
  const rejoinedP3 = await openClient(port, { type: 'join', code: created.code, clientId: clientIds[2] })
  sockets.push(rejoinedP3)
  const rejoinedP3Msg = await waitFor(rejoinedP3, msg => msg.type === 'joined')
  assert.equal(rejoinedP3Msg.peerId, 'p3', '先重連的 p3 必須回到原席位 p3，不可錯位成 p1')
  assert.equal(rejoinedP3Msg.reconnected, true)
  await rejoinedP3AtHost

  const rejoinedP1 = await openClient(port, { type: 'join', code: created.code, clientId: clientIds[0] })
  sockets.push(rejoinedP1)
  const rejoinedP1Msg = await waitFor(rejoinedP1, msg => msg.type === 'joined')
  assert.equal(rejoinedP1Msg.peerId, 'p1')
  assert.equal(rejoinedP1Msg.reconnected, true)

  // p2 仍在連線時，同一 clientId 從另一條連線加入：舊連線由新連線接手，
  // 同一席位不會出現兩條連線；房主收到 peer-joined 後重新建立直連。
  const replacedJoined = waitFor(host, msg => msg.type === 'peer-joined' && msg.peerId === 'p2')
  const oldP2Closed = once(guests[1], 'close')
  const replacementP2 = await openClient(port, { type: 'join', code: created.code, clientId: clientIds[1] })
  sockets.push(replacementP2)
  assert.equal((await waitFor(replacementP2, msg => msg.type === 'joined')).peerId, 'p2')
  await oldP2Closed
  await replacedJoined

  // 房主離開：房間結束，訪客收到明確的 room-ended，而不是 peer-left。
  const roomEnded = waitFor(replacementP2, msg => msg.type === 'room-ended')
  host.close()
  assert.match((await roomEnded).message, /房主已離開，房間已結束/)
})

test('signaling A-22：加入前洽談不佔席位，雙向傳訊、第二位訪客被拒、離開與房主結束皆通知對方', async t => {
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
  host.send(JSON.stringify({ type: 'create', capacity: 2 }))
  const created = await createdWait

  // 不存在的房號不能開洽談。
  const ghost = new WebSocket('ws://127.0.0.1:' + port)
  sockets.push(ghost)
  await once(ghost, 'open')
  ghost.send(JSON.stringify({ type: 'pre-join-chat', code: 'ZZZZZZ', nickname: '路人' }))
  assert.match((await waitFor(ghost, msg => msg.type === 'error')).message, /房間不存在或房主已離開/)

  // 第一位訪客開洽談：收到 opened，房主收到 started；訪客不是 peer-joined，不佔席位。
  const started = waitFor(host, msg => msg.type === 'pre-join-chat-started')
  const visitor = new WebSocket('ws://127.0.0.1:' + port)
  sockets.push(visitor)
  await once(visitor, 'open')
  visitor.send(JSON.stringify({ type: 'pre-join-chat', code: created.code, nickname: '訪客甲' }))
  const opened = await waitFor(visitor, msg => msg.type === 'pre-join-chat-opened')
  assert.match(opened.visitorId, /^v[1-9][0-9]*$/)
  assert.equal(opened.code, created.code)
  const startedMsg = await started
  assert.equal(startedMsg.visitorId, opened.visitorId)
  assert.equal(startedMsg.nickname, '訪客甲')
  // 房主之後加入一名真人仍拿到 p1：洽談訪客沒有佔掉席位。
  const peerJoined = waitFor(host, msg => msg.type === 'peer-joined' && msg.team === 1)
  const guest = await openClient(port, { type: 'join', code: created.code })
  sockets.push(guest)
  assert.equal((await waitFor(guest, msg => msg.type === 'joined')).peerId, 'p1')
  await peerJoined

  // 訪客→房主、房主→訪客雙向傳訊，內容與編號原樣轉送。
  const toHost = waitFor(host, msg => msg.type === 'pre-join-chat' && msg.text === '你好，請問幾點開戰？')
  visitor.send(JSON.stringify({ type: 'pre-join-chat', text: '你好，請問幾點開戰？', messageId: 'm-1' }))
  const delivered = await toHost
  assert.equal(delivered.visitorId, opened.visitorId)
  assert.equal(delivered.nickname, '訪客甲')
  assert.equal(delivered.messageId, 'm-1')
  const toVisitor = waitFor(visitor, msg => msg.type === 'pre-join-chat' && msg.fromHost === true)
  host.send(JSON.stringify({ type: 'pre-join-chat', visitorId: opened.visitorId, nickname: '房主', text: '現在就可以，按接受加入吧。', messageId: 'm-2' }))
  const replied = await toVisitor
  assert.equal(replied.text, '現在就可以，按接受加入吧。')
  assert.equal(replied.nickname, '房主')
  assert.equal(replied.messageId, 'm-2')

  // 第二位訪客同時洽談會被拒絕（一間房一次只談一方）。
  const second = new WebSocket('ws://127.0.0.1:' + port)
  sockets.push(second)
  await once(second, 'open')
  second.send(JSON.stringify({ type: 'pre-join-chat', code: created.code, nickname: '訪客乙' }))
  assert.match((await waitFor(second, msg => msg.type === 'error')).message, /房主正在與另一位玩家洽談/)

  // 訪客離開：房主收到 pre-join-chat-left，席位仍是 p1 的真人玩家，不受影響。
  const left = waitFor(host, msg => msg.type === 'pre-join-chat-left' && msg.visitorId === opened.visitorId)
  visitor.close()
  await left

  // 下一位訪客可以接著洽談；房主主動結束時訪客收到 ended 通知。
  const started2 = waitFor(host, msg => msg.type === 'pre-join-chat-started')
  const visitor2 = new WebSocket('ws://127.0.0.1:' + port)
  sockets.push(visitor2)
  await once(visitor2, 'open')
  visitor2.send(JSON.stringify({ type: 'pre-join-chat', code: created.code, nickname: '訪客乙' }))
  const opened2 = await waitFor(visitor2, msg => msg.type === 'pre-join-chat-opened')
  assert.equal((await started2).visitorId, opened2.visitorId)
  const ended = waitFor(visitor2, msg => msg.type === 'pre-join-chat-ended')
  host.send(JSON.stringify({ type: 'pre-join-chat-end', visitorId: opened2.visitorId, message: '房主已結束洽談。' }))
  assert.match((await ended).message, /房主已結束洽談/)
})

test('signaling A-22：開戰後不能開洽談，房主離開時洽談訪客收到房間已結束', async t => {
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
  host.send(JSON.stringify({ type: 'create', capacity: 2 }))
  const created = await createdWait

  const visitor = new WebSocket('ws://127.0.0.1:' + port)
  sockets.push(visitor)
  await once(visitor, 'open')
  visitor.send(JSON.stringify({ type: 'pre-join-chat', code: created.code, nickname: '訪客甲' }))
  await waitFor(visitor, msg => msg.type === 'pre-join-chat-opened')
  await waitFor(host, msg => msg.type === 'pre-join-chat-started')

  const roomEnded = waitFor(visitor, msg => msg.type === 'room-ended')
  host.close()
  assert.match((await roomEnded).message, /房主已離開，房間已結束/)

  const host2 = new WebSocket('ws://127.0.0.1:' + port)
  sockets.push(host2)
  await once(host2, 'open')
  const created2Wait = waitFor(host2, msg => msg.type === 'created')
  host2.send(JSON.stringify({ type: 'create', capacity: 2 }))
  const created2 = await created2Wait
  host2.send(JSON.stringify({ type: 'lock-room' }))
  const late = new WebSocket('ws://127.0.0.1:' + port)
  sockets.push(late)
  await once(late, 'open')
  late.send(JSON.stringify({ type: 'pre-join-chat', code: created2.code, nickname: '訪客乙' }))
  assert.match((await waitFor(late, msg => msg.type === 'error')).message, /戰局已開始，無法洽談/)
})
