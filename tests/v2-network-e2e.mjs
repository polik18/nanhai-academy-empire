import { spawn } from 'node:child_process'
import { strict as assert } from 'node:assert'
import { createServer } from 'node:net'
import { chromium } from 'playwright-core'

async function freePort() {
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  const port = server.address().port
  await new Promise(resolve => server.close(resolve))
  return port
}
async function waitForUrl(url) {
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(url)).ok) return } catch {}
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  throw new Error('service did not become ready: ' + url)
}
async function waitFor(page, expression, message) {
  await page.waitForFunction(expression, undefined, { timeout: 15000 }).catch(async () => {
    const details=await page.evaluate(()=>({statuses:window.__v2State?.statuses,networkStatus:document.querySelector('#network-status')?.textContent,role:window.__gameNetwork?.role,lastSignalError:window.__gameNetwork?.lastSignalError,clientId:localStorage.getItem('nanhai-v2-client-id'),peers:[...(window.__gameNetwork?.peers??[])].map(([id,peer])=>({id,state:peer.connection.connectionState,ice:peer.connection.iceConnectionState,signaling:peer.connection.signalingState,channel:peer.channel?.readyState,restarts:peer.restartAttempts}))})).catch(()=>null)
    throw new Error(`${message}; diagnostics=${JSON.stringify(details)}`)
  })
}
async function clickLiveCommand(page, text) {
  const button=page.locator('#command-grid button').filter({hasText:text}).first()
  await button.waitFor({state:'visible'})
  await button.evaluate(element=>element.click())
}
async function joinRoomFromUi(page, code) {
  if(!await page.locator('#intro-advanced-settings').evaluate(element=>element.open))await page.locator('#intro-advanced-settings > summary').click()
  await page.locator('#join-room-open').click()
  await page.locator('#room-code').fill(code)
  await page.locator('#join-room').click()
}
async function leaveMatchForMenu(page) {
  page.once('dialog', dialog => dialog.accept())
  if(await page.locator('#battle-gate').isVisible())await page.locator('#battle-leave').click()
  else{await page.locator('#menu-button').click();await page.locator('#leave-match').click()}
  await page.locator('#intro').waitFor({ state: 'visible' })
}

const signalPort = await freePort()
const webPort = await freePort()
const relayWebPort = await freePort()
const signalUrl = process.env.VITE_SIGNAL_URL || 'ws://127.0.0.1:' + signalPort
const signalHealthUrl = signalUrl.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:') + '/health'
const signal = process.env.VITE_SIGNAL_URL ? null : spawn(process.execPath, ['server/signaling.mjs'], {
  cwd: process.cwd(), env: { ...process.env, HOST: '127.0.0.1', PORT: String(signalPort) }, stdio: 'ignore'
})
const web = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(webPort), '--strictPort'], {
  cwd: process.cwd(),
  env: { ...process.env, VITE_SIGNAL_URL: signalUrl },
  stdio: 'ignore'
})
const relayWeb = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(relayWebPort), '--strictPort'], {
  cwd: process.cwd(),
  env: { ...process.env, VITE_SIGNAL_URL: signalUrl, VITE_ICE_TRANSPORT_POLICY: 'relay' },
  stdio: 'ignore'
})
let browser
const contexts = []

try {
  await Promise.all([waitForUrl(signalHealthUrl), waitForUrl('http://127.0.0.1:' + webPort + '/'), waitForUrl('http://127.0.0.1:' + relayWebPort + '/')])
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
    headless: true,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows']
  })
  const pages = []
  for (let i = 0; i < 4; i++) {
    const context = await browser.newContext({ hasTouch: true })
    contexts.push(context)
    const page = await context.newPage()
    page.on('pageerror', error => { throw error })
    await page.goto('http://127.0.0.1:' + webPort + '/?test-christmas=off')
    await page.evaluate(async checkIceConfig => {
      const { V2Multiplayer, resolveRtcConfiguration } = await import('/src/v2/network.ts')
      if (checkIceConfig) {
        const collectError = fn => { try { fn(); return '' } catch (error) { return error.message } }
        window.__iceConfigChecks = {
          defaultPolicy: resolveRtcConfiguration('[]').iceTransportPolicy,
          defaultStunCount: resolveRtcConfiguration('[]').iceServers.length,
          malformed: collectError(() => resolveRtcConfiguration('{')),
          relayPolicy: collectError(() => resolveRtcConfiguration('[]', 'relay')),
          turnUrl: collectError(() => resolveRtcConfiguration('[{"urls":"turn:turn.example.test:3478","username":"test","credential":"test"}]'))
        }
      }
      const state = { ready: [], joined: [], left: [], messages: [], statuses: [], disconnects: 0, promoted: null }
      const network = new V2Multiplayer()
      network.onReady = peerId => state.ready.push(peerId)
      network.onPeerJoined = (peerId, team) => state.joined.push({ peerId, team })
      network.onPeerLeft = peerId => state.left.push(peerId)
      network.onPacket = (packet, peerId) => state.messages.push({ packet, peerId })
      network.onStatus = message => state.statuses.push(message)
      network.onDisconnect = () => state.disconnects++
      network.onHostPromoted = handoff => { state.promoted = handoff; return true }
      window.__v2State = state
      window.__v2Network = network
    }, i === 0)
    pages.push(page)
  }
  const preJoinSignalClose=await pages[0].evaluate(async()=>{
    const OriginalWebSocket=globalThis.WebSocket
    class ClosingWebSocket{
      static OPEN=1
      readyState=0
      onopen=null
      onclose=null
      onerror=null
      constructor(){queueMicrotask(()=>{this.readyState=1;this.onopen?.({})})}
      send(){queueMicrotask(()=>{this.readyState=3;this.onclose?.({})})}
      close(){this.readyState=3;queueMicrotask(()=>this.onclose?.({}))}
    }
    globalThis.WebSocket=ClosingWebSocket
    const started=performance.now(),statuses=[]
    window.__v2Network.onStatus=message=>statuses.push(message)
    try{await window.__v2Network.create();return{resolved:true,elapsed:performance.now()-started,statuses}}
    catch(error){return{resolved:false,message:String(error),elapsed:performance.now()-started,statuses,socketCleared:window.__v2Network.socket===null,heartbeatCleared:window.__v2Network.signalHeartbeat===null}}
    finally{globalThis.WebSocket=OriginalWebSocket}
  })
  assert.equal(preJoinSignalClose.resolved,false,'a signaling socket closed before room creation must reject the pending create operation')
  assert.match(preJoinSignalClose.message,/訊號服務在建立房間前中斷/,'the pending create operation must preserve a specific pre-room close reason')
  assert.ok(preJoinSignalClose.elapsed<1500,'a pre-room signaling close should reject immediately instead of waiting for the eight-second timeout')
  assert.equal(preJoinSignalClose.socketCleared,true,'a failed pre-room socket must not remain as the active signaling connection')
  assert.equal(preJoinSignalClose.heartbeatCleared,true,'a failed pre-room socket must clear its heartbeat interval')
  const turnCredentialRequests = Array(pages.length).fill(0)
  for (const [index, page] of pages.entries()) {
    await page.route('**/turn-credentials', route => {
      turnCredentialRequests[index]++
      return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'TURN relay is disabled by the zero-paid-services policy' }) })
    })
  }

  const iceChecks = await pages[0].evaluate(() => window.__iceConfigChecks)
  assert.equal(iceChecks.defaultPolicy, 'all')
  assert.equal(iceChecks.defaultStunCount, 5)
  assert.match(iceChecks.malformed, /JSON 陣列/)
  assert.match(iceChecks.relayPolicy, /僅支援免費 STUN 直連/)
  assert.match(iceChecks.turnUrl, /只允許 STUN URL/)

  const protocolHostCode = await pages[0].evaluate(async () => {
    const { V2Multiplayer } = await import('/src/v2/network.ts')
    const network = new V2Multiplayer(), state = { ready: [], packets: [] }
    network.onReady = peerId => state.ready.push(peerId)
    network.onPacket = (packet, peerId) => state.packets.push({ packet, peerId })
    window.__protocolRejectState = state
    window.__protocolRejectHost = network
    await network.create(2)
    return network.code
  })
  await pages[1].evaluate(async code => {
    const { V2Multiplayer } = await import('/src/v2/network.ts')
    const network = new V2Multiplayer(), state = { ready: [], packets: [] }
    network.onReady = peerId => state.ready.push(peerId)
    network.onPacket = (packet, peerId) => state.packets.push({ packet, peerId })
    window.__protocolRejectState = state
    window.__protocolRejectGuest = network
    await network.join(code, false, '版本重整訪客')
  }, protocolHostCode)
  await Promise.all([
    pages[0].waitForFunction(() => window.__protocolRejectState?.ready.includes('p1'), undefined, { timeout: 20_000 }),
    pages[1].waitForFunction(() => window.__protocolRejectState?.ready.includes('host'), undefined, { timeout: 20_000 })
  ])
  const protocolRejectFallback = await pages[0].evaluate(() => {
    const network = window.__protocolRejectHost, socket = network.socket
    network.socket = null
    const accepted = network.rejectPeer('p1', '房間遊戲版本不相容；請重新整理後再加入。')
    network.socket = socket
    return accepted
  })
  assert.equal(protocolRejectFallback, true, 'protocol rejection should still use the live peer data channel when signaling is unavailable')
  await pages[1].waitForFunction(() => window.__protocolRejectState?.packets.some(entry => entry.packet.type === 'protocol-rejected'), undefined, { timeout: 10_000 })
  const protocolRejectPacket = await pages[1].evaluate(() => window.__protocolRejectState.packets.find(entry => entry.packet.type === 'protocol-rejected'))
  assert.deepEqual(protocolRejectPacket, { packet: { type: 'protocol-rejected', message: '房間遊戲版本不相容；請重新整理後再加入。' }, peerId: 'host' })
  await Promise.all([pages[0].evaluate(() => window.__protocolRejectHost.close()), pages[1].evaluate(() => window.__protocolRejectGuest.close())])

  const peerRecoveryStatus = await pages[0].evaluate(async () => {
    const { V2Multiplayer } = await import('/src/v2/network.ts')
    const network = new V2Multiplayer()
    const statuses = []
    network.onStatus = message => statuses.push(message)
    const peer = network.ensurePeer('p7')
    let state = 'disconnected'
    Object.defineProperty(peer.connection, 'connectionState', { configurable: true, get: () => state })
    peer.connection.onconnectionstatechange()
    state = 'connected'
    peer.connection.onconnectionstatechange()
    network.close()
    return statuses
  })
  assert.match(peerRecoveryStatus[0] ?? '', /連線暫時中斷.*保留原席位.*AI 接手流程/,'a transient peer disconnect should immediately explain that the seat is being preserved while recovery is checked')
  assert.match(peerRecoveryStatus[1] ?? '', /已恢復 RTC 直連.*原席位維持不變/,'a peer that recovers during the grace window should be reported as restored without seat takeover')
  assert.equal(peerRecoveryStatus.length,2,'a disconnect and recovery should each produce one clear status without duplicate notifications')

  const timeoutRelayDiagnostic = await pages[0].evaluate(async () => {
    const { V2Multiplayer } = await import('/src/v2/network.ts')
    const network = new V2Multiplayer()
    network.role = 'guest'
    const statuses = []
    let connectionState = null
    network.onStatus = message => statuses.push(message)
    network.onConnectionState = state => { connectionState = state }
    network.closePeer = () => {}
    network.peers.set('p7', { closing: false, restartTimer: null, restartAttempts: 5 })
    await network.restartPeer('p7', network.peers.get('p7'))
    return { statuses, connectionState }
  })
  assert.equal(timeoutRelayDiagnostic.statuses.length, 1, 'peer retry exhaustion should report one network diagnosis')
  assert.match(timeoutRelayDiagnostic.connectionState?.message ?? '', /免費 STUN 直連.*受限 NAT/, 'the visible connection-state path should explain the free direct-connect boundary after peer retries are exhausted')
  assert.match(timeoutRelayDiagnostic.connectionState?.message ?? '', /無法確認.*席位接手狀態.*重新連線重試/,'exhausted local peer retries must not claim that the remote host already completed AI takeover')
  assert.doesNotMatch(timeoutRelayDiagnostic.connectionState?.message ?? '',/空席交由 AI 接手/,'the local transport timeout occurs before the host seat-takeover grace has necessarily elapsed')
  assert.equal(timeoutRelayDiagnostic.connectionState?.message, timeoutRelayDiagnostic.statuses[0], 'home status and in-match connection gate should receive the same timeout diagnosis')
  const relayContext = await browser.newContext()
  contexts.push(relayContext)
  const relayPage = await relayContext.newPage()
  await relayPage.goto('http://127.0.0.1:' + relayWebPort + '/')
  let relayCredentialRequests = 0
  await relayPage.route('**/turn-credentials', route => {
    relayCredentialRequests++
    return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'TURN relay is disabled by the zero-paid-services policy' }) })
  })
  const relayPreflight = await relayPage.evaluate(async () => {
    const { V2Multiplayer } = await import('/src/v2/network.ts')
    const network = new V2Multiplayer()
    try { await network.create(2); return { message: '', role: network.role, code: network.code } }
    catch (error) { return { message: error instanceof Error ? error.message : String(error), role: network.role, code: network.code } }
  })
  assert.match(relayPreflight.message, /僅支援免費 STUN 直連.*受限 NAT/,'relay-only should clearly state that the free build has no TURN relay')
  assert.equal(relayPreflight.role, null, 'relay-only must stop before opening signaling in the zero-paid build')
  assert.equal(relayPreflight.code, '')
  assert.equal(relayCredentialRequests, 0, 'relay-only rejection must not request paid TURN credentials')

  const directPreflight = await pages[0].evaluate(async () => {
    const { V2Multiplayer } = await import('/src/v2/network.ts')
    const network = new V2Multiplayer()
    await network.create(2)
    const result = { role: network.role, notice: network.turnConnectionNotice }
    network.close()
    return result
  })
  assert.equal(directPreflight.role, 'host', 'direct ICE can create a room without a TURN preflight')
  assert.equal(directPreflight.notice, '', 'normal room creation should not depend on a paid relay service')

  const host = pages[0]
  await host.evaluate(() => window.__v2Network.create(4))
  await waitFor(host, () => window.__v2Network.code.length === 6, 'host did not create room')
  const code = await host.evaluate(() => window.__v2Network.code)

  for (let i = 1; i <= 3; i++) await pages[i].evaluate(code => window.__v2Network.join(code), code)
  for (const page of pages) {
    await waitFor(page, () => window.__v2Network.connectedCount === (window.__v2Network.role === 'host' ? 3 : 1), 'RTC peer mesh did not open')
  }
  assert.deepEqual(turnCredentialRequests, [0, 0, 0, 0], 'direct rooms must not request paid TURN credentials')
  assert.equal(await pages[1].evaluate(() => window.__v2Network.team), 1)
  assert.equal(await pages[2].evaluate(() => window.__v2Network.team), 2)
  assert.equal(await pages[3].evaluate(() => window.__v2Network.team), 3)

  await pages[1].evaluate(() => window.__v2Network.restartPeer('p1',window.__v2Network.peers.get('p1')))
  await waitFor(host, () => ['connected','completed'].includes(window.__v2Network.peers.get('p1')?.connection.iceConnectionState) && window.__v2Network.peers.get('p1')?.restartAttempts === 0, 'host could not restore its ICE path after a guest restart request')
  await waitFor(pages[1], () => ['connected','completed'].includes(window.__v2Network.peers.get('p1')?.connection.iceConnectionState) && window.__v2Network.connectedCount === 1, 'guest lost its peer during ICE restart')
  await host.evaluate(() => window.__v2Network.restartPeer('p2',window.__v2Network.peers.get('p2')))
  await waitFor(host, () => ['connected','completed'].includes(window.__v2Network.peers.get('p2')?.connection.iceConnectionState) && window.__v2Network.peers.get('p2')?.restartAttempts === 0, 'host-initiated ICE restart did not restore its second guest')
  await waitFor(pages[2], () => ['connected','completed'].includes(window.__v2Network.peers.get('p2')?.connection.iceConnectionState), 'guest did not complete the host-initiated ICE restart')
  assert.deepEqual(turnCredentialRequests, [0, 0, 0, 0], 'room creation and ICE restarts must not request paid TURN credentials')
  await host.evaluate(() => window.__v2Network.send({ type: 'after-ice-restart' }, 'p1'))
  await waitFor(pages[1], () => window.__v2State.messages.some(item => item.packet.type === 'after-ice-restart'), 'gameplay DataChannel stopped after ICE restart')

  await host.evaluate(() => window.__v2Network.send({ type: 'probe', target: 'p2' }, 'p2'))
  await waitFor(pages[2], () => window.__v2State.messages.length === 1, 'peer-targeted packet was not delivered')
  assert.equal(await pages[1].evaluate(() => window.__v2State.messages.some(item => item.packet.type === 'probe')), false)
  assert.equal(await pages[3].evaluate(() => window.__v2State.messages.some(item => item.packet.type === 'probe')), false)

  await pages[3].evaluate(() => window.__v2Network.send({ type: 'reply', value: 3 }))
  await waitFor(host, () => window.__v2State.messages.some(item => item.packet.type === 'reply'), 'guest packet did not reach host')
  assert.equal(await host.evaluate(() => window.__v2State.messages.find(item => item.packet.type === 'reply').peerId), 'p3')

  // Close only one guest's signaling socket. Closing the host socket is a
  // deliberate room-ending event in the signaling protocol, not a signaling
  // outage while the RTCDataChannel remains usable.
  await pages[1].evaluate(() => window.__v2Network.socket.close())
  await waitFor(pages[1], () => window.__v2State.statuses.some(message => message.includes('訊號服務中斷；玩家直連仍可繼續')), 'guest did not distinguish signaling loss from direct peer connectivity')
  assert.equal(await host.evaluate(() => window.__v2State.disconnects), 0, 'signaling loss must not be reported as a direct peer disconnect')
  assert.equal(await pages[1].evaluate(() => window.__v2State.disconnects), 0, 'guest signaling loss must not mark the active direct peer offline')
  await host.evaluate(() => window.__v2Network.send({ type: 'after-signal-close' }, 'p1'))
  await waitFor(pages[1], () => window.__v2State.messages.some(item => item.packet.type === 'after-signal-close'), 'RTCDataChannel stopped carrying gameplay after signaling disconnected')
  assert.equal(await host.evaluate(() => window.__v2State.left.length), 0, 'a signaling peer-left event must not close a still-live RTCDataChannel')

  // Verify the signaling service can elect the one guest that acknowledges
  // the checkpoint message, then rebuild the star from the new host.
  await host.evaluate(() => window.__v2Network.lockRoom())
  const malformedPromotions=await pages[2].evaluate(async()=>{const {V2Multiplayer}=await import('/src/v2/network.ts');async function run(packet){const probe=new V2Multiplayer(),statuses=[];probe.role='guest';probe.team=2;probe.publicMatch=true;probe.socket={readyState:WebSocket.OPEN,close(){}};probe.onStatus=message=>statuses.push(message);let restored=false;probe.onHostPromoted=()=>{restored=true;return true};await probe.handleSignal(JSON.stringify(packet),()=>{},()=>{});return{role:probe.role,statuses,restored,publicMatch:probe.publicMatch}}return{duplicateGuests:await run({type:'host-promoted',peerId:'p2',team:2,leaderEpoch:1,roundId:0,tick:100,guests:['p3','p3']}),wrongSeat:await run({type:'host-promoted',peerId:'p1',team:1,leaderEpoch:1,roundId:0,tick:100,guests:['p3']}),missingEvidence:await run({type:'host-promoted',peerId:'p2',team:2,leaderEpoch:1,roundId:0,tick:100,guests:['p3']}),publicMatchTransfer:await run({type:'host-promoted',peerId:'p2',team:2,leaderEpoch:1,roundId:0,tick:100,guests:['p3'],handoffEvidence:{positionTick:100,readyTick:100,positionHash:'0123abcd',readyHash:'0123abcd',positionAgeMs:2,readyAgeMs:2,readyAfterPositionMs:0},publicMatchEnded:true})}})
  for(const rejected of [malformedPromotions.duplicateGuests,malformedPromotions.wrongSeat]){assert.equal(rejected.role,null,'a malformed promotion must terminate safely rather than leave client and server in different roles');assert.equal(rejected.restored,false,'an invalid promotion must not invoke the restore callback')}
  assert.match(malformedPromotions.duplicateGuests.statuses.join(' '),/名單格式錯誤.*安全中止/,'a malformed guest roster should explain why the handoff was rejected')
  assert.match(malformedPromotions.wrongSeat.statuses.join(' '),/訊息格式錯誤.*安全中止/,'a promotion for another seat should explain why the handoff was rejected')
  assert.equal(malformedPromotions.missingEvidence.role,null,'a promotion without matching checkpoint evidence must stop before role transfer')
  assert.equal(malformedPromotions.missingEvidence.restored,false,'a promotion without matching checkpoint evidence must not invoke restore')
  assert.match(malformedPromotions.missingEvidence.statuses.join(' '),/缺少一致的 checkpoint 確認資料.*安全中止/,'a promotion without checkpoint evidence should explain why the handoff was rejected')
  assert.equal(malformedPromotions.publicMatchTransfer.publicMatch,false,'a promoted host must stop submitting under the departed host’s public-record consent')
  assert.match(malformedPromotions.publicMatchTransfer.statuses.join(' '),/公開戰績確認已取消/,'the promoted host should be told that public-record confirmation ended with host transfer')
  const reconnectLeaderState=await pages[2].evaluate(async()=>{const {V2Multiplayer}=await import('/src/v2/network.ts'),probe=new V2Multiplayer();probe.role='guest';await probe.handleSignal(JSON.stringify({type:'joined',code:'ABC234',peerId:'p4',capacity:8,seatToken:'12345678-1234-4234-9234-123456789abc',nickname:'重連席位',leaderEpoch:2,leaderPeerId:'p3'}),()=>{},()=>{});return{role:probe.role,team:probe.team,leaderEpoch:probe.leaderEpoch,leaderPeerId:probe.leaderPeerId}})
  assert.deepEqual(reconnectLeaderState,{role:'guest',team:4,leaderEpoch:2,leaderPeerId:'p3'},'a reconnecting seat should adopt the Worker’s current room leader epoch and identity')
  const staleDisconnectSession=await pages[2].evaluate(async()=>{const {V2Multiplayer}=await import('/src/v2/network.ts'),probe=new V2Multiplayer(),left=[];probe.role='host';probe.peerSessionIds.set('p1','session-current');probe.onPeerLeft=(peerId,sessionId)=>left.push({peerId,sessionId});for(const sessionId of ['session-stale','session-current','session-current'])await probe.handleSignal(JSON.stringify({type:'peer-left',peerId:'p1',sessionId}),()=>{},()=>{});return left})
  assert.deepEqual(staleDisconnectSession,[{peerId:'p1',sessionId:'session-current'}],'a delayed disconnect for an old Worker session must not clear a reconnected peer, and repeated current-session disconnect notices must be idempotent')
  const handoffAcks=await pages[2].evaluate(async()=>{const {V2Multiplayer}=await import('/src/v2/network.ts'),probe=new V2Multiplayer(),received=[];probe.onHandoffAck=ack=>received.push(ack);for(const packet of [{type:'handoff-position-accepted',roundId:4,tick:900,leaderEpoch:2,successorPeerId:'p2',hash:'0123abcd'},{type:'handoff-ready-accepted',roundId:4,tick:900,leaderEpoch:2,hash:'0123abcd'},{type:'handoff-ready-accepted',roundId:4,tick:900,leaderEpoch:2,hash:'invalid'}])await probe.handleSignal(JSON.stringify(packet),()=>{},()=>{});return received})
  assert.deepEqual(handoffAcks,[{type:'handoff-position-accepted',roundId:4,tick:900,leaderEpoch:2,hash:'0123abcd',successorPeerId:'p2'},{type:'handoff-ready-accepted',roundId:4,tick:900,leaderEpoch:2,hash:'0123abcd'}],'the client should report structurally valid handoff ACKs and ignore an ACK with an invalid checkpoint hash')
  assert.equal(await host.evaluate(() => window.__v2Network.announceHandoffPosition(0,100,0,'p2','0123abcd')),true)
  await host.evaluate(() => window.__v2Network.send({type:'handoff-checkpoint-probe',tick:100},'p2'))
  await waitFor(pages[2],() => window.__v2State.messages.some(item=>item.packet.type==='handoff-checkpoint-probe'),'handoff checkpoint message did not reach its selected candidate')
  assert.equal(await pages[2].evaluate(() => window.__v2Network.confirmHandoffReady(0,100,0,'0123abcd')),true)
  await new Promise(resolve => setTimeout(resolve,100))
  await host.evaluate(() => window.__v2Network.socket.close())
  await waitFor(pages[2],() => window.__v2Network.role==='host'&&window.__v2Network.team===2&&window.__v2State.promoted?.tick===100,'eligible guest was not promoted after the host signaling connection closed')
  const promotionEvidence=await pages[2].evaluate(()=>window.__v2State.promoted.evidence)
  assert.deepEqual({positionTick:promotionEvidence.positionTick,readyTick:promotionEvidence.readyTick,positionHash:promotionEvidence.positionHash,readyHash:promotionEvidence.readyHash},{positionTick:100,readyTick:100,positionHash:'0123abcd',readyHash:'0123abcd'},'the promoted client should receive the signal server position and ready evidence')
  assert.ok(promotionEvidence.positionAgeMs>=0&&promotionEvidence.positionAgeMs<=2500&&promotionEvidence.readyAgeMs>=0&&promotionEvidence.readyAgeMs<=2500,'the handoff evidence should show both signal packets met the freshness gate')
  assert.ok(Number.isFinite(promotionEvidence.readyAfterPositionMs),'the handoff evidence should include the signed server receive-time difference')
  await waitFor(pages[3],() => window.__v2Network.role==='guest'&&window.__v2Network.peers.has('p2')&&window.__v2Network.connectedCount===1,'remaining guest did not reconnect to the promoted host')
  assert.equal(await pages[2].evaluate(() => window.__v2Network.peers.has('p0')),false,'promoted host retained its former host peer connection')
  assert.equal(await pages[3].evaluate(() => window.__v2Network.peers.has('p0')),false,'remaining guest retained its former host peer connection')
  await pages[3].evaluate(() => window.__v2Network.socket.onmessage({data:JSON.stringify({type:'host-changed',peerId:'p2',leaderEpoch:1})}))
  assert.equal(await pages[3].evaluate(() => window.__v2Network.peers.has('p2')),true,'a delayed host-changed event closed the already connected promoted host')
  assert.equal(await pages[3].evaluate(() => window.__v2Network.connectedCount),1,'a delayed host-changed event dropped the live promoted-host channel')
  await pages[3].evaluate(() => window.__v2Network.send({type:'after-host-promotion'}))
  await waitFor(pages[2],() => window.__v2State.messages.some(item=>item.packet.type==='after-host-promotion'),'guest command did not reach the promoted host')
  await pages[3].evaluate(() => window.__v2Network.socket.onmessage({data:JSON.stringify({type:'host-changed',peerId:'p1',leaderEpoch:2})}))
  assert.equal(await pages[3].evaluate(() => window.__v2Network.peers.has('p2')),false,'a second host change did not close the previous promoted host peer')
  await pages[3].evaluate(() => window.__v2Network.socket.onmessage({data:JSON.stringify({type:'host-changed',peerId:'p2',leaderEpoch:1})}))
  assert.equal(await pages[3].evaluate(() => window.__v2Network.leaderEpoch),2,'a delayed older host-change message must not roll the client back to a prior epoch')
  assert.equal(await pages[3].evaluate(() => window.__v2Network.leaderPeerId),'p1','a delayed older host-change message must preserve the current leader identity')
  await pages[3].evaluate(async () => {
    window.__v2Network.onHostPromoted = () => false
    await window.__v2Network.handleSignal(JSON.stringify({type:'host-promoted',peerId:'p3',team:3,leaderEpoch:3,roundId:0,tick:100,guests:['p2'],handoffEvidence:{positionTick:100,readyTick:100,positionHash:'0123abcd',readyHash:'0123abcd',positionAgeMs:2,readyAgeMs:2,readyAfterPositionMs:0}}),()=>{},()=>{})
  })
  assert.equal(await pages[3].evaluate(() => window.__v2Network.role),null,'a guest that rejects checkpoint restoration must not remain a half-promoted host')
  assert.equal(await pages[2].evaluate(() => window.__v2Network.role),'host','a rejected promotion callback must not end the actual room host')

  const eightPages=[...pages]
  for(let i=0;i<4;i++){
    const context=await browser.newContext();contexts.push(context)
    const page=await context.newPage();page.on('pageerror',error=>{throw error});await page.goto('http://127.0.0.1:'+webPort+'/?test-christmas=off')
    await page.evaluate(async()=>{const {V2Multiplayer}=await import('/src/v2/network.ts');const state={ready:[],joined:[],left:[],messages:[]};const network=new V2Multiplayer();network.onReady=peerId=>state.ready.push(peerId);network.onPeerJoined=(peerId,team)=>state.joined.push({peerId,team});network.onPeerLeft=peerId=>state.left.push(peerId);network.onPacket=(packet,peerId)=>state.messages.push({packet,peerId});window.__v2State=state;window.__v2Network=network})
    eightPages.push(page)
  }
  await Promise.all(eightPages.map(page=>page.evaluate(()=>window.__v2Network.close())))
  await eightPages[0].evaluate(()=>window.__v2Network.create(8))
  await waitFor(eightPages[0],()=>window.__v2Network.code.length===6,'eight-seat host did not create room')
  const eightCode=await eightPages[0].evaluate(()=>window.__v2Network.code)
  for(let i=1;i<8;i++)await eightPages[i].evaluate(code=>window.__v2Network.join(code),eightCode)
  await Promise.all(eightPages.map(page=>waitFor(page,()=>window.__v2Network.connectedCount===(window.__v2Network.role==='host'?7:1),'eight-seat RTC star did not open')))
  assert.equal(await eightPages[7].evaluate(()=>window.__v2Network.team),7,'eighth player should receive seat seven')
  await eightPages[0].evaluate(()=>window.__v2Network.send({type:'eight-seat-probe'},'p7'))
  await waitFor(eightPages[7],()=>window.__v2State.messages.some(item=>item.packet.type==='eight-seat-probe'),'host packet did not reach eighth guest')
  assert.equal(await eightPages[1].evaluate(()=>window.__v2State.messages.some(item=>item.packet.type==='eight-seat-probe')),false,'targeted eighth-seat packet must stay private')
  const oversizedSnapshotPayload='x'.repeat(300_000)
  await eightPages[0].evaluate(payload=>window.__v2Network.send({type:'snapshot',state:{payload}},'p7'),oversizedSnapshotPayload)
  await waitFor(eightPages[7],()=>window.__v2State.messages.some(item=>item.packet.type==='snapshot'&&item.packet.state?.payload?.length===300_000),'fragmented oversized checkpoint did not reach the eighth guest')
  assert.equal(await eightPages[1].evaluate(()=>window.__v2State.messages.some(item=>item.packet.type==='snapshot'&&item.packet.state?.payload?.length===300_000)),false,'fragmented targeted checkpoint must not leak to another guest')
  await Promise.all(eightPages.map(page=>page.evaluate(()=>window.__v2Network.close())))

  await Promise.all(eightPages.map(page=>page.goto('http://127.0.0.1:'+webPort+'/?test-christmas=off')))
  await eightPages[0].locator('#intro-advanced-settings > summary').click()
  await eightPages[0].locator('#intro-map-settings > summary').click()
  await eightPages[0].locator('#team-mode').selectOption('4v4')
  await eightPages[0].locator('#map-choice').selectOption('lowland')
  await eightPages[0].locator('#create-room').click()
  await waitFor(eightPages[0],()=>document.querySelector('#network-status')?.textContent?.includes('房間代碼：'),'eight-seat game room was not created')
  const eightRoom=(await eightPages[0].locator('#room-share-code').textContent())
  assert.ok(eightRoom,'eight-seat UI did not show a room code')
  assert.equal(await eightPages[0].locator('#join-room-panel').isVisible(),false,'join code should stay hidden until the player chooses Join')
  assert.equal(await eightPages[0].locator('#room-share-code').isVisible(),true,'created room code should be prominently visible')
  assert.equal(await eightPages[0].locator('#copy-room-code').isVisible(),true,'created room should offer a copy button')
  await eightPages[0].evaluate(() => Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__copiedRoomCode=text}}}))
  await eightPages[0].locator('#copy-room-code').click()
  assert.equal(await eightPages[0].evaluate(() => window.__copiedRoomCode),eightRoom,'copy button should put the exact room code on the clipboard')
  for(let i=1;i<8;i++){await eightPages[i].locator('#intro-advanced-settings > summary').click();await eightPages[i].locator('#player-nickname').fill(`南海玩家${i+1}`);await joinRoomFromUi(eightPages[i],eightRoom)}
  await waitFor(eightPages[0],()=>document.querySelector('#network-status')?.textContent?.includes('真人 8/8'),'seven game guests did not connect')
  await waitFor(eightPages[0],()=>document.querySelector('[data-seat="8"]')?.textContent?.includes('南海玩家8'),'guest nickname did not synchronize to the host lobby')
  await waitFor(eightPages[0],()=>{const rows=[...document.querySelectorAll('#room-roster [data-seat]')];return rows.length===8&&rows.filter(row=>row.classList.contains('connected')).length===8&&rows.some(row=>row.textContent?.includes(' ms'))},'eight-seat lobby did not show connected seats and measured latency')
  await Promise.all(eightPages.map(page=>page.locator('#ready-online').waitFor({state:'visible'})))
  await Promise.all(eightPages.map(page=>page.locator('#ready-online').click()))
  await waitFor(eightPages[0],()=>[...document.querySelectorAll('#room-roster [data-seat]')].filter(row=>row.classList.contains('ready')).length===8,'eight-seat lobby did not show every player ready')
  await waitFor(eightPages[0],()=>{const button=document.querySelector('#start-online');return button&&!button.disabled},'eight-seat host should start after all humans are ready')
  await eightPages[0].locator('#start-online').click()
  await Promise.all(eightPages.map(page=>page.locator('#top-hud').waitFor({state:'visible'})))
  await Promise.all(eightPages.map(page=>page.locator('#battle-gate').waitFor({state:'hidden',timeout:30_000})))
  assert.equal(await eightPages[7].locator('#world').getAttribute('data-player-name'),'南海玩家8','nickname should remain attached to the guest seat after checkpoint sync')
  await Promise.all(eightPages.map(async(page,index)=>{
    try { await page.locator('#battle-info').filter({hasText:'我方 24'}).waitFor({timeout:30_000}) }
    catch (error) { throw new Error(`eight-seat HUD did not synchronize on seat ${index}: info=${await page.locator('#battle-info').textContent().catch(()=>'<missing>')}; status=${await page.locator('#network-status').textContent().catch(()=>'<missing>')}; cause=${error.message}`) }
  }))
  const snapshotFailurePatch=await eightPages[0].evaluate(()=>{
    const network=window.__gameNetwork
    if(!network)return false
    const original=network.send.bind(network)
    window.__restoreSnapshotFailurePatch=()=>{network.send=original;delete window.__restoreSnapshotFailurePatch}
    network.send=(packet,peerId)=>packet?.type==='snapshot-delta'&&['p1','p2'].includes(peerId)?false:original(packet,peerId)
    return true
  })
  assert.equal(snapshotFailurePatch,true,'the host test hook should be available for a controlled per-guest snapshot send failure')
  try{
    await eightPages[0].locator('#toast').filter({hasText:'的同步封包未送達'}).waitFor({timeout:5_000})
    const notice=await eightPages[0].locator('#toast').textContent()
    assert.ok(notice?.includes('南海玩家2')&&notice.includes('南海玩家3'),`simultaneous guest failures should be named in one batched notice: ${notice}`)
  }finally{
    await eightPages[0].evaluate(()=>window.__restoreSnapshotFailurePatch?.())
  }
  const eighthSeatUnitsBefore=await eightPages[7].evaluate(()=>window.__gameDebug.teamUnitCount(7))
  const lateGameCheckpoint=await eightPages[0].evaluate(()=>window.__gameDebug.sendLargeCheckpointFixture('p7',1800))
  assert.ok(lateGameCheckpoint?.sent&&lateGameCheckpoint.checkpointChars>256_000&&lateGameCheckpoint.checkpointChars<1_300_000,`the real eight-seat checkpoint fixture should exceed 256 KB and fit transport bounds: ${JSON.stringify(lateGameCheckpoint)}`)
  await eightPages[7].waitForFunction(({before,added})=>window.__gameDebug.teamUnitCount(7)>=before+added,{before:eighthSeatUnitsBefore,added:1800},{timeout:45_000})
  await eightPages[0].keyboard.press('a')
  const worldBox=await eightPages[0].locator('#world').boundingBox()
  await eightPages[0].keyboard.down('Shift')
  await eightPages[0].mouse.click(worldBox.x+worldBox.width*.58,worldBox.y+worldBox.height*.52,{button:'right'})
  await eightPages[0].keyboard.up('Shift')
  await waitFor(eightPages[0],()=>document.querySelector('#selection-detail')?.textContent?.includes('攻擊移動中'),'P2P shift-right-click did not issue an attack-move order')
  await eightPages[0].keyboard.press('p')
  await eightPages[0].mouse.click(worldBox.x+worldBox.width*.62,worldBox.y+worldBox.height*.56,{button:'right'})
  await waitFor(eightPages[0],()=>document.querySelector('#selection-detail')?.textContent?.includes('巡邏中'),'P2P patrol order was not applied to the selected force')
  await eightPages[0].keyboard.press('g')
  await eightPages[0].mouse.click(worldBox.x+worldBox.width*.6,worldBox.y+worldBox.height*.6,{button:'right'})
  await waitFor(eightPages[0],()=>document.querySelector('#selection-detail')?.textContent?.includes('守衛中'),'P2P guard order was not applied to the selected force')
  await eightPages[7].locator('[data-tab="train"]').click()
  await clickLiveCommand(eightPages[7], '步兵')
  await waitFor(eightPages[7],()=>Number(document.querySelector('#resource-hud .food strong')?.textContent)<420,'eighth-seat training order did not reach the host simulation')
  assert.equal(await eightPages[7].locator('#resource-hud .food strong').textContent(),'365','eighth seat resource change was not reflected')
  assert.equal(await eightPages[0].locator('#resource-hud .food strong').textContent(),'420','eighth seat action changed the host wallet')
  await Promise.all(eightPages.map(page=>page.goto('http://127.0.0.1:'+webPort+'/?test-christmas=off')))

  // Exercise the actual game UI and host-authoritative action/snapshot path.
  const gamePages = pages
  await Promise.all(gamePages.map(page => page.goto('http://127.0.0.1:' + webPort + '/?test-christmas=off')))
  await gamePages[0].locator('#intro-advanced-settings > summary').click()
  await gamePages[0].locator('#intro-map-settings > summary').click()
  await gamePages[0].locator('#team-mode').selectOption('4v4')
  assert.equal(await gamePages[0].locator('#room-size').inputValue(),'8','4v4 setup should select eight seats')
  assert.equal(await gamePages[0].locator('#room-size').isDisabled(),true,'4v4 setup should lock the room at eight seats')
  await gamePages[0].locator('#team-mode').selectOption('2v2')
  assert.equal(await gamePages[0].locator('#room-size').inputValue(),'4','2v2 setup should select four seats')
  await gamePages[0].locator('#team-mode').selectOption('3v3')
  assert.equal(await gamePages[0].locator('#room-size').inputValue(),'6','3v3 setup should select six seats')
  assert.equal(await gamePages[0].locator('#room-size').isDisabled(),true,'3v3 setup should lock the room at six seats')
  await gamePages[0].locator('#team-mode').selectOption('2v2')
  await gamePages[0].locator('#map-choice').selectOption('lowland')
  await gamePages[0].locator('#create-room').click()
  await waitFor(gamePages[0], () => document.querySelector('#network-status')?.textContent?.includes('房間代碼：'), 'game UI host room was not created')
  const roomCode = (await gamePages[0].locator('#room-share-code').textContent())
  assert.ok(roomCode, 'game UI did not show a room code')
  for (let i = 1; i < 4; i++) {
    if (i === 1) await gamePages[i].locator('[data-faction="guoyu"]').click()
    if (i === 2) await gamePages[i].locator('[data-faction="shiyou"]').click()
    await joinRoomFromUi(gamePages[i],roomCode)
  }
  await waitFor(gamePages[3],()=>document.querySelector('#sound')?.getAttribute('data-audio-ready')==='true','joining player audio should unlock on the room-code gesture before the asynchronous game-start packet')
  const rejoiningClientId = await gamePages[3].evaluate(() => localStorage.getItem('nanhai-v2-client-id'))
  assert.match(rejoiningClientId ?? '', /^[a-f0-9-]{36}$/i, 'each browser should have a persistent room identity for reconnect and kick protection')
  await waitFor(gamePages[0], () => document.querySelector('#network-status')?.textContent?.includes('真人 4/4'), 'three game UI guests did not connect')
  await waitFor(gamePages[0], () => { const rows=[...document.querySelectorAll('#room-roster [data-seat]')]; return rows.length===4&&rows.filter(row=>row.classList.contains('connected')).length===4 }, 'four-seat roster did not show all connected players')
  await Promise.all(gamePages.map(page => page.locator('#ready-online').waitFor({ state: 'visible' })))
  await gamePages[0].evaluate(()=>window.__gameNetwork.onStatus('玩家 p1 連線暫時中斷；正在保留原席位並觀察恢復狀況，確認離線後才會進入真人重連與 AI 接手流程。'))
  assert.match(await gamePages[0].locator('#toast').textContent(),/連線暫時中斷.*保留原席位/,'a P2P disconnect status must be visible in the live UI toast, not only the hidden menu status')
  await gamePages[0].evaluate(()=>window.__gameNetwork.onStatus('玩家 p1 已恢復 RTC 直連；原席位維持不變。'))
  assert.match(await gamePages[0].locator('#toast').textContent(),/已恢復 RTC 直連.*原席位維持不變/,'a recovered P2P seat must be visible in the live UI toast')
  assert.equal(await gamePages[1].locator('#ready-online').textContent(), '準備開戰', 'joined players should see the action to mark themselves ready')
  assert.equal(await gamePages[1].locator('#start-online').isVisible(), false, 'joined players should not see the host-only start action')
  assert.equal(await gamePages[0].locator('#start-online').isVisible(), true, 'the host should see the start action')
  await gamePages[1].setViewportSize({ width: 390, height: 844 })
  await gamePages[1].locator('#chat-toggle').click()
  const lobbyChatLayout = await gamePages[1].evaluate(() => { const box=(selector)=>{const r=document.querySelector(selector).getBoundingClientRect();return{left:r.left,right:r.right,top:r.top,bottom:r.bottom}};return{panel:box('#chat-panel'),toggle:box('#chat-toggle'),dock:box('#chat-dock'),network:box('.network-panel'),width:innerWidth,height:innerHeight,inside:document.querySelector('.network-panel')?.contains(document.querySelector('#chat-dock'))} })
  assert.ok(lobbyChatLayout.inside&&lobbyChatLayout.dock.left>=0&&lobbyChatLayout.dock.right<=lobbyChatLayout.width&&lobbyChatLayout.panel.left>=0&&lobbyChatLayout.panel.right<=lobbyChatLayout.width&&lobbyChatLayout.panel.bottom<=lobbyChatLayout.toggle.top&&lobbyChatLayout.toggle.bottom<=lobbyChatLayout.height,`phone lobby chat should stay inside room setup rather than overlay the screen: ${JSON.stringify(lobbyChatLayout)}`)
  await gamePages[1].evaluate(()=>{const network=window.__gameNetwork;network.__chatSend=network.send.bind(network);network.send=()=>false})
  await gamePages[1].locator('#chat-input').fill('送出失敗草稿')
  await gamePages[1].locator('#chat-form button').click()
  assert.equal(await gamePages[1].locator('#chat-input').inputValue(),'送出失敗草稿','failed chat sends must preserve the draft')
  await gamePages[1].evaluate(()=>{const network=window.__gameNetwork;network.send=network.__chatSend;delete network.__chatSend})
  await gamePages[1].locator('#chat-input').fill('等待時也能聊天')
  await gamePages[1].locator('#chat-form button').click()
  if (await gamePages[0].locator('#chat-panel').isHidden()) await gamePages[0].locator('#chat-toggle').click()
  await waitFor(gamePages[0], () => document.querySelector('#chat-log')?.textContent?.includes('等待時也能聊天'), 'open lobby should receive chat')
  await waitFor(gamePages[1], () => document.querySelector('#chat-log')?.textContent?.includes('等待時也能聊天'), 'sender should see the relayed chat echo')
  await gamePages[1].locator('#chat-log .chat-message').filter({ hasText: '等待時也能聊天' }).locator('.chat-delivery').filter({ hasText: '已送達 3/3' }).waitFor()
  assert.equal(await gamePages[1].locator('#chat-toggle').textContent(), '聊天室', 'a sender should not receive an unread alert for their own relayed message')
  assert.equal(await gamePages[1].locator('#chat-notice').isHidden(), true, 'a sender should not receive a notification for their own relayed message')
  await Promise.all(gamePages.map(page => page.locator('#ready-online').click()))
  await waitFor(gamePages[0], () => { const button = document.querySelector('#start-online'); return button && !button.disabled }, 'four-seat host should start after all humans are ready')
  await gamePages[0].evaluate(()=>{window.__snapshotHashDiagnostics=[];const warn=console.warn.bind(console);console.warn=(...args)=>{if(args[0]==='[snapshot-integrity]')window.__snapshotHashDiagnostics.push(String(args[1]));warn(...args)}})
  await gamePages[1].evaluate(()=>{const network=window.__gameNetwork,send=network.send.bind(network);window.__snapshotHashTampered=false;network.send=(packet,...rest)=>{if(packet?.type==='snapshot-hash'&&!window.__snapshotHashTampered){window.__snapshotHashTampered=true;packet={...packet,hash:packet.hash==='00000000'?'00000001':'00000000'}}return send(packet,...rest)}})
  await gamePages[0].locator('#start-online').click()
  await gamePages[0].locator('#top-hud').waitFor({ state: 'visible' })
  await Promise.all(gamePages.slice(1).map(page => page.locator('#top-hud').waitFor({ state: 'visible' })))
  await waitFor(gamePages[1],()=>window.__snapshotHashTampered,'guest did not send its accepted snapshot hash')
  await waitFor(gamePages[0],()=>document.querySelector('#network-status')?.textContent?.includes('快照雜湊不一致'),'host did not locate an injected snapshot hash mismatch')
  const hashMismatchReport=await gamePages[0].evaluate(()=>window.__snapshotHashDiagnostics.find(value=>value.includes('"source":"p2p-host"'))||'')
  assert.match(hashMismatchReport,/"tick":\d+/,'hash mismatch diagnostic should include the divergent tick')
  assert.equal(await gamePages[0].evaluate(()=>window.__gameDebug?.prepareNuclearEraActionScenario(1)),true,'the authoritative host should prepare an enabled nuclear-era match with a live research queue')
  await waitFor(gamePages[1],()=>{const state=window.__gameDebug?.nuclearEraActionState(1);return state?.enabled===true&&state.era===3&&state.research==='renewables'},'the guest should receive the nuclear-era prerequisite and active research state')
  await gamePages[1].locator('[data-tab="era"]').click()
  await clickLiveCommand(gamePages[1],'進入核能時代')
  await waitFor(gamePages[1],()=>document.querySelector('#toast')?.textContent==='時代升級已開始，研究會繼續進行','multiplayer era confirmation should explain that research continues in parallel')
  await waitFor(gamePages[0],()=>{const state=window.__gameDebug?.nuclearEraActionState(1);return state?.eraTarget===4&&state.research==='renewables'},'the host should accept the nuclear-era upgrade without cancelling active research')
  const inGameChatLayout=await gamePages[1].evaluate(()=>{const rect=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return{top:r.top,bottom:r.bottom,left:r.left,right:r.right}};return{panel:rect('#chat-panel'),toggle:rect('#chat-toggle'),hud:rect('#bottom-hud'),help:rect('#map-help'),topHud:rect('#top-hud'),dock:rect('#chat-dock'),width:innerWidth,height:innerHeight,match:document.querySelector('#chat-dock').classList.contains('in-match')}})
  assert.ok(inGameChatLayout.match&&inGameChatLayout.panel.left>=0&&inGameChatLayout.panel.right<=inGameChatLayout.width&&(inGameChatLayout.panel.right-inGameChatLayout.panel.left)<=inGameChatLayout.width&&inGameChatLayout.panel.top>=inGameChatLayout.help.bottom&&inGameChatLayout.panel.bottom<=inGameChatLayout.toggle.top&&inGameChatLayout.toggle.bottom<inGameChatLayout.hud.top&&inGameChatLayout.topHud.bottom<=inGameChatLayout.panel.top,`phone in-game chat should float below the top HUD and map hint without covering the command HUD: ${JSON.stringify(inGameChatLayout)}`)
  const mobileLiveChatClose=await gamePages[1].locator('#chat-close').boundingBox()
  assert.ok(mobileLiveChatClose&&mobileLiveChatClose.width>=44&&mobileLiveChatClose.height>=44,'live multiplayer chat should expose a 44 by 44 CSS pixel close target on a phone')
  await gamePages[1].locator('#chat-close').tap()
  await gamePages[1].locator('#chat-panel').waitFor({state:'hidden'})
  assert.deepEqual(await gamePages[1].locator('#chat-panel').evaluate(panel=>({hidden:panel.hidden,inert:panel.inert,ariaHidden:panel.getAttribute('aria-hidden')})),{hidden:true,inert:true,ariaHidden:'true'},'touching close in a live mobile room should immediately dismiss its chat panel')
  await gamePages[1].setViewportSize({ width: 1280, height: 720 })
  await Promise.all(gamePages.map(page => page.locator('#battle-info').filter({ hasText: '我方 12' }).waitFor()))
  await Promise.all(gamePages.map(page => page.locator('#battle-info').filter({ hasText: '地圖 大陸' }).waitFor()))
  if (await gamePages[1].locator('#chat-panel').isVisible()) {
    await gamePages[1].locator('#chat-close').click()
    await gamePages[1].locator('#chat-panel').waitFor({ state: 'hidden' })
    assert.deepEqual(await gamePages[1].locator('#chat-panel').evaluate(panel=>({hidden:panel.hidden,inert:panel.inert,ariaHidden:panel.getAttribute('aria-hidden')})),{hidden:true,inert:true,ariaHidden:'true'},'closing the live multiplayer chat must hide the conversation from layout and interaction')
  }
  await gamePages[2].evaluate(()=>{const network=window.__gameNetwork;network.__chatSend=network.send.bind(network);network.send=(packet,...rest)=>packet.type==='chat-ack'?true:network.__chatSend(packet,...rest)})
  if (await gamePages[0].locator('#chat-panel').isHidden()) await gamePages[0].locator('#chat-toggle').click()
  await gamePages[0].locator('#chat-input').fill('開戰後也能聊天')
  await gamePages[0].locator('#chat-form button').click()
  await waitFor(gamePages[1], () => document.querySelector('#chat-log')?.textContent?.includes('開戰後也能聊天'), 'closed chat inbox should still store the received message')
  await gamePages[1].locator('#chat-notice').waitFor({ state: 'visible' })
  assert.equal(await gamePages[1].locator('#chat-panel').isHidden(), true, 'incoming live chat must not reopen a panel dismissed with its close button')
  assert.equal(await gamePages[1].locator('#chat-toggle').textContent(), '聊天室（1）', '收合聊天室收到訊息時要增加未讀數')
  await gamePages[1].locator('#battle-log-toggle').click()
  await gamePages[1].locator('#battle-message-log').filter({ hasText: '聊天室新訊息' }).filter({ hasText: '開戰後也能聊天' }).waitFor()
  await gamePages[1].locator('#battle-log-toggle').click()
  await gamePages[1].locator('#chat-notice-view').click()
  await gamePages[1].locator('#chat-notice').waitFor({ state: 'hidden' })
  await gamePages[1].locator('#chat-log').filter({ hasText: '開戰後也能聊天' }).waitFor()
  await gamePages[1].locator('#chat-close').click()
  await gamePages[1].locator('#chat-panel').waitFor({ state: 'hidden' })
  assert.deepEqual(await gamePages[1].locator('#chat-panel').evaluate(panel=>({hidden:panel.hidden,inert:panel.inert,ariaHidden:panel.getAttribute('aria-hidden')})),{hidden:true,inert:true,ariaHidden:'true'},'the live invite chat should be dismissible after opening it from an incoming-message notice')
  const hostChatRow=gamePages[0].locator('#chat-log .chat-message').filter({ hasText: '開戰後也能聊天' })
  await hostChatRow.locator('.chat-delivery').filter({ hasText: '已送達 2/3，尚未全員確認' }).waitFor()
  await hostChatRow.locator('[data-chat-retry]').waitFor()
  await gamePages[2].evaluate(()=>{const network=window.__gameNetwork;network.send=network.__chatSend;delete network.__chatSend})
  await hostChatRow.locator('[data-chat-retry]').click()
  await hostChatRow.locator('.chat-delivery').filter({ hasText: '已送達 3/3' }).waitFor()
  assert.equal(await gamePages[1].locator('#chat-toggle').textContent(), '聊天室', '查看通知後要清除未讀數')
  const mutedSenderRow=gamePages[1].locator('#chat-log [data-chat-sender-team="0"]').first()
  await mutedSenderRow.locator('[data-chat-mute-team="0"]').click()
  assert.equal(await mutedSenderRow.locator('.chat-body').textContent(),'訊息已靜音','muting a sender should hide their earlier chat text locally')
  await gamePages[1].locator('#chat-toggle').click()
  await gamePages[0].locator('#chat-input').fill('靜音後仍要收到確認')
  await gamePages[0].locator('#chat-form button').click()
  await gamePages[1].locator('#chat-log .chat-message').filter({hasText:'訊息已靜音'}).last().waitFor()
  assert.equal(await gamePages[1].locator('#chat-log').filter({hasText:'靜音後仍要收到確認'}).count(),0,'muted chat content should not be rendered')
  assert.equal(await gamePages[1].locator('#chat-toggle').textContent(),'聊天室','muted messages should not create unread notifications')
  await gamePages[0].locator('#chat-log .chat-message').filter({hasText:'靜音後仍要收到確認'}).locator('.chat-delivery').filter({hasText:'已送達 3/3'}).waitFor()
  await gamePages[1].locator('#chat-toggle').click()
  await mutedSenderRow.locator('[data-chat-mute-team="0"]').click()
  assert.equal(await mutedSenderRow.locator('.chat-body').textContent(),'開戰後也能聊天','unmuting should restore visible local chat history')
  await gamePages[1].locator('#chat-recipient').selectOption('2')
  await gamePages[1].locator('#chat-input').fill('這是給第二席的私訊')
  await gamePages[1].locator('#chat-form button').click()
  await gamePages[2].locator('#chat-log .private-message').filter({hasText:'這是給第二席的私訊'}).waitFor()
  assert.equal(await gamePages[0].locator('#chat-log').filter({hasText:'這是給第二席的私訊'}).count(),0,'the P2P host relay must not render a guest-to-guest private message')
  assert.equal(await gamePages[3].locator('#chat-log').filter({hasText:'這是給第二席的私訊'}).count(),0,'a private message must not appear in another guest seat log')
  await gamePages[2].locator('#chat-notice-copy').filter({hasText:'私訊'}).waitFor()
  const privateBattleReport=gamePages[2].locator('#battle-message-log')
  await privateBattleReport.filter({hasText:'收到'}).filter({hasText:'私訊'}).waitFor()
  assert.doesNotMatch(await privateBattleReport.textContent()??'',/這是給第二席的私訊/,'battle reports should announce a private message without exposing its body')
  const guestPrivateRow=gamePages[1].locator('#chat-log .private-message').filter({hasText:'這是給第二席的私訊'})
  await guestPrivateRow.locator('.chat-delivery').filter({hasText:'已送達 1/1'}).waitFor()
  const guestPrivateMessageId=await guestPrivateRow.getAttribute('data-message-id')
  assert.ok(guestPrivateMessageId,'the guest private message should have a stable retry id')
  assert.equal(await gamePages[1].evaluate(({messageId})=>window.__gameNetwork.send({type:'chat',messageId,nickname:'重送測例',team:1,text:'這是給第二席的私訊',toTeam:2}),{messageId:guestPrivateMessageId}),true,'a retry for a completed private message should reach the host receipt cache')
  await guestPrivateRow.locator('.chat-delivery').filter({hasText:'已送達 1/1'}).waitFor()
  assert.equal(await gamePages[2].locator('#chat-log .private-message').filter({hasText:'這是給第二席的私訊'}).count(),1,'a retry with the same completed message id should not render a duplicate at the recipient')
  await gamePages[0].locator('#chat-recipient').selectOption('2')
  await gamePages[0].locator('#chat-input').fill('房主只送給第二席')
  await gamePages[0].locator('#chat-form button').click()
  await gamePages[2].locator('#chat-log .private-message').filter({hasText:'房主只送給第二席'}).waitFor()
  assert.equal(await gamePages[1].locator('#chat-log').filter({hasText:'房主只送給第二席'}).count(),0,'a host-originated private message must not be delivered to another guest')
  assert.equal(await gamePages[3].locator('#chat-log').filter({hasText:'房主只送給第二席'}).count(),0,'a host-originated private message must not be delivered to an unrelated guest')
  await Promise.all([gamePages[0], gamePages[1]].map(page => waitFor(page, () => {
    const badge = document.querySelector('#network-quality')
    return badge && !badge.classList.contains('hidden') && /p\d+ \d+ ms/.test(badge.textContent)
  }, 'RTCDataChannel latency was not shown in the in-game HUD')))
  await gamePages[1].locator('[data-tab="research"]').click()
  await clickLiveCommand(gamePages[1], '補給網')
  await waitFor(gamePages[1], () => document.querySelector('#toast')?.textContent === '已開始研發：補給網', 'guest did not receive confirmation that research started')
  await waitFor(gamePages[1], () => [...document.querySelectorAll('#command-grid button')].some(button => button.textContent.includes('補給網') && button.textContent.includes('已研發')), 'guest research action did not reach and refresh from the host simulation')
  const [hostResearchFood, guestResearchFood] = await Promise.all([0, 1].map(i => gamePages[i].locator('#resource-hud .food strong').textContent()))
  assert.equal(hostResearchFood, '420', 'guest research changed the host wallet')
  assert.equal(guestResearchFood, '355', 'guest research cost was not synced from the host')
  await gamePages[1].locator('[data-tab="train"]').click()
  await clickLiveCommand(gamePages[1], '步兵')
  await waitFor(gamePages[1], () => document.querySelector('#toast')?.textContent === '步兵已加入訓練佇列', 'guest did not receive confirmation that training was accepted')
  await gamePages[0].bringToFront()
  await waitFor(gamePages[1], () => Number(document.querySelector('#resource-hud .food strong')?.textContent) <= 300, 'guest unit training action did not reach and refresh from the host simulation')
  const [hostFood, guestFood] = await Promise.all([0, 1].map(i => gamePages[i].locator('#resource-hud .food strong').textContent()))
  assert.equal(hostFood, '420', 'guest action changed the host wallet')
  assert.equal(guestFood, '300', 'guest wallet did not receive the authoritative host snapshot')
  await gamePages[1].locator('#world').click({ position: { x: 8, y: 8 } })
  await gamePages[1].locator('#world').click({ button: 'right', position: { x: 8, y: 8 } })
  await waitFor(gamePages[1], () => document.querySelector('#toast')?.textContent === '請先選取己方部隊或生產建築', 'empty selection did not explain why a right-click command had no effect')
  await gamePages[3].close()
  await gamePages[0].waitForFunction(() => document.querySelector('#network-status')?.textContent?.includes('保留 20 秒供真人重連'), undefined, { timeout: 30_000 }).catch(async error => { throw new Error(`host did not announce the human reconnect grace window; status=${await gamePages[0].locator('#network-status').textContent()}; cause=${error.message}`) })
  const graceRejoinPage = await contexts[3].newPage()
  graceRejoinPage.on('pageerror', error => { throw error })
  await graceRejoinPage.goto('http://127.0.0.1:' + webPort + '/?test-christmas=off')
  await graceRejoinPage.evaluate(clientId => localStorage.setItem('nanhai-v2-client-id', clientId), rejoiningClientId)
  await graceRejoinPage.locator('[data-faction="shiyou"]').click()
  await joinRoomFromUi(graceRejoinPage,roomCode)
  await waitFor(gamePages[0], () => document.querySelector('#network-status')?.textContent?.includes('AI 接手已取消，正在同步戰局'), 'host did not cancel AI takeover after the original player reclaimed the seat')
  await graceRejoinPage.locator('#top-hud').waitFor({ state: 'visible' })
  assert.equal(await graceRejoinPage.locator('#intro').isVisible(), false, 'reconnected player should remain in the active battle after restoring the match snapshot')
  await graceRejoinPage.close()
  await gamePages[0].waitForFunction(() => document.querySelector('#network-status')?.textContent?.includes('保留 20 秒供真人重連'), undefined, { timeout: 30_000 }).catch(async error => { throw new Error(`host did not start a second reconnect grace window; status=${await gamePages[0].locator('#network-status').textContent()}; cause=${error.message}`) })
  await gamePages[0].waitForFunction(() => document.querySelector('#network-status')?.textContent?.includes('未在 20 秒內重連；空席現由 AI 接手'), undefined, { timeout: 60_000 }).catch(async error => { throw new Error(`disconnected seat was not taken over by AI after the grace window; status=${await gamePages[0].locator('#network-status').textContent()}; cause=${error.message}`) })
  const rejoinPage = await contexts[3].newPage()
  rejoinPage.on('pageerror', error => { throw error })
  await rejoinPage.goto('http://127.0.0.1:' + webPort + '/?test-christmas=off')
  await rejoinPage.evaluate(clientId => localStorage.setItem('nanhai-v2-client-id', clientId), rejoiningClientId)
  await rejoinPage.locator('[data-faction="shiyou"]').click()
  await joinRoomFromUi(rejoinPage,roomCode)
  await waitFor(gamePages[0], () => document.querySelector('#network-status')?.textContent?.includes('玩家 p3 已重連，正在同步戰局'), 'host did not send the active match checkpoint to the returning player after AI takeover')
  await rejoinPage.locator('#top-hud').waitFor({ state: 'visible' })
  await rejoinPage.locator('#battle-info').filter({ hasText: '我方 12' }).waitFor()
  assert.equal(await rejoinPage.locator('#intro').isVisible(), false, 'returning player should remain in the active battle after restoring the match snapshot')

  await leaveMatchForMenu(gamePages[1])
  await leaveMatchForMenu(gamePages[2])
  await leaveMatchForMenu(gamePages[0])
  await gamePages[0].locator('#team-mode').selectOption('ffa')
  await gamePages[0].locator('#room-size').selectOption('4')
  await gamePages[0].locator('#create-room').click()
  await waitFor(gamePages[0], () => document.querySelector('#network-status')?.textContent?.includes('房間代碼：'), 'new unlocked room was not created')
  const lockedRoomCode = await gamePages[0].locator('#room-share-code').textContent()
  await gamePages[0].evaluate(() => {
    const network=window.__gameNetwork,createOffer=network.createOffer.bind(network)
    network.createOffer=async(...args)=>{await new Promise(resolve=>setTimeout(resolve,1500));return createOffer(...args)}
  })
  await joinRoomFromUi(gamePages[2], lockedRoomCode)
  await gamePages[2].locator('#ready-online').waitFor({ state: 'visible' })
  assert.equal(await gamePages[2].evaluate(()=>window.__gameNetwork.connectedCount),0,'joined player should be able to prepare while the RTC data channel is still connecting')
  await gamePages[2].locator('#ready-online').click()
  await gamePages[2].locator('#ready-online').filter({hasText:'取消準備'}).waitFor()
  await waitFor(gamePages[0], () => document.querySelector('#network-status')?.textContent?.includes('真人 2/4'), 'two-seat pregame lobby did not form')
  await gamePages[0].locator('#ready-online').click()
  await waitFor(gamePages[0], () => { const button = document.querySelector('#start-online'); return button && !button.disabled }, 'host could not start with the joined player ready')
  await gamePages[0].locator('#start-online').click()
  await Promise.all([gamePages[0], gamePages[2]].map(page => page.locator('#top-hud').waitFor({ state: 'visible' })))
  await joinRoomFromUi(gamePages[1], lockedRoomCode)
  await waitFor(gamePages[1], () => document.querySelector('#toast')?.textContent?.includes('戰局已開始，無法加入'), 'late join attempt did not show clear in-game feedback')
  await waitFor(gamePages[1], () => document.querySelector('#network-status')?.textContent?.includes('戰局已開始，無法加入'), 'late join rejection was not kept in the room status')

  await leaveMatchForMenu(gamePages[0])
  await leaveMatchForMenu(gamePages[2])
  await gamePages[0].locator('#team-mode').selectOption('ffa')
  await gamePages[0].locator('#room-size').selectOption('4')
  await gamePages[0].locator('#create-room').click()
  await waitFor(gamePages[0], () => document.querySelector('#network-status')?.textContent?.includes('房間代碼：'), 'kick-test room was not created')
  const kickRoomCode = await gamePages[0].locator('#room-share-code').textContent()
  await joinRoomFromUi(gamePages[1], kickRoomCode)
  await gamePages[0].locator('#room-roster [aria-label^="踢出"]').waitFor()
  await gamePages[0].locator('#room-roster [aria-label^="踢出"]').click()
  await waitFor(gamePages[1], () => document.querySelector('#toast')?.textContent?.includes('房主已將你移出此房間'), 'kicked player did not receive an immediate explanation')
  await gamePages[1].evaluate(code => { localStorage.removeItem(`nanhai-v2-seat-token-${code}`); localStorage.removeItem('nanhai-v2-client-id') }, kickRoomCode)
  await gamePages[1].reload()
  await joinRoomFromUi(gamePages[1], kickRoomCode)
  await waitFor(gamePages[1], () => document.querySelector('#toast')?.textContent?.includes('停止接受新席位'), 'clearing local identity storage must not allow a kicked player to claim another open seat')

  const handoffContexts=[]
  const handoffPages=[]
  for(let index=0;index<3;index++){
    const context=await browser.newContext()
    contexts.push(context)
    handoffContexts.push(context)
    const page=await context.newPage()
    page.on('pageerror',error=>{throw error})
    await page.goto('http://127.0.0.1:'+webPort+'/?test-christmas=off&handoff-debug=1')
    handoffPages.push(page)
  }
  const [handoffHost,handoffCandidate,handoffGuest]=handoffPages
  await handoffHost.locator('#intro-advanced-settings > summary').click()
  await handoffHost.locator('#team-mode').selectOption('ffa')
  await handoffHost.locator('#room-size').selectOption('4')
  await handoffHost.locator('#create-room').click()
  await waitFor(handoffHost,()=>document.querySelector('#network-status')?.textContent?.includes('房間代碼：'),'host-handoff room was not created')
  const handoffCode=await handoffHost.locator('#room-share-code').textContent()
  await joinRoomFromUi(handoffCandidate,handoffCode)
  await joinRoomFromUi(handoffGuest,handoffCode)
  await waitFor(handoffHost,()=>document.querySelector('#network-status')?.textContent?.includes('真人 3/4'),'host-handoff guests did not connect')
  await Promise.all(handoffPages.map(page=>page.locator('#ready-online').waitFor({state:'visible'})))
  await Promise.all(handoffPages.map(page=>page.locator('#ready-online').click()))
  await waitFor(handoffHost,()=>{const button=document.querySelector('#start-online');return button&&!button.disabled},'host-handoff room did not become ready')
  await handoffHost.locator('#start-online').click()
  await Promise.all(handoffPages.map(page=>page.locator('#battle-info').waitFor({state:'visible'})))
  await handoffCandidate.waitForFunction(()=>window.__gameNetwork.role==='guest'&&window.__gameDebug.tick()>20,undefined,{timeout:20_000})
  await handoffGuest.waitForFunction(()=>window.__gameNetwork.connectedCount===1,undefined,{timeout:20_000})
  await handoffHost.waitForFunction(()=>window.__handoffDiagnostics?.some(entry=>entry.stage==='position-accepted'),undefined,{timeout:10_000})
  await handoffCandidate.waitForFunction(()=>window.__handoffDiagnostics?.some(entry=>entry.stage==='ready-accepted'),undefined,{timeout:10_000})
  assert.equal(await handoffGuest.evaluate(()=>window.__gameDebug.centerOn('barracks',2)),true,'the guest should have a live producer for the handoff freshness action')
  const handoffBarracks=await handoffGuest.evaluate(()=>window.__gameDebug.screenPointFor('barracks',2))
  await handoffGuest.mouse.click(handoffBarracks.x,handoffBarracks.y)
  await handoffGuest.locator('#selection-name').filter({hasText:'兵營'}).waitFor()
  await handoffGuest.locator('[data-tab="train"]').click()
  await clickLiveCommand(handoffGuest,'步兵')
  await handoffHost.waitForFunction(()=>window.__handoffDiagnostics?.some(entry=>entry.stage==='checkpoint-sent'&&entry.details?.reason==='guest-action'&&entry.details?.checkpointSent===true&&entry.details?.dedupEntries>0),undefined,{timeout:10_000})
  const actionHandoffCheckpoint=await handoffHost.evaluate(()=>window.__handoffDiagnostics?.findLast(entry=>entry.stage==='checkpoint-sent'&&entry.details?.reason==='guest-action'))
  await handoffCandidate.waitForFunction(hash=>window.__handoffDiagnostics?.some(entry=>entry.stage==='checkpoint-received'&&entry.hash===hash),actionHandoffCheckpoint.hash,{timeout:10_000})
  await new Promise(resolve=>setTimeout(resolve,1200))
  const oldHostTickBeforeExit=await handoffHost.evaluate(()=>window.__gameDebug.tick())
  const promotedTickAtReady=await handoffCandidate.evaluate(()=>window.__gameDebug.tick())
  const hostHandoffTrace=await handoffHost.evaluate(()=>window.__handoffDiagnostics?.slice(-8)??[])
  const hostExitAt=Date.now()
  await handoffHost.evaluate(()=>window.__gameNetwork.socket.close())
  await handoffHost.waitForFunction(()=>document.querySelector('#battle-gate')?.classList.contains('hidden')===false&&document.querySelector('#battle-gate-copy')?.textContent?.includes('本機模擬已暫停'),undefined,{timeout:10_000})
  assert.equal(await handoffHost.locator('#battle-wait').isDisabled(),true,'old host must not resume after the signaling server has started handoff')
  await handoffHost.waitForTimeout(1000)
  assert.equal(await handoffHost.evaluate(()=>window.__gameDebug.tick()),oldHostTickBeforeExit,'old host must stop advancing after signaling loss while the P2P handoff is pending')
  await handoffCandidate.waitForFunction(()=>window.__gameNetwork.role==='host'&&document.querySelector('#network-status')?.textContent?.includes('已接手第 2 席成為房主')&&document.querySelector('#battle-gate')?.classList.contains('hidden'),undefined,{timeout:60_000}).catch(async error=>{const candidateTrace=await handoffCandidate.evaluate(()=>window.__handoffDiagnostics?.slice(-12)??[]),guestTrace=await handoffGuest.evaluate(()=>window.__handoffDiagnostics?.slice(-8)??[]);throw new Error(`ready P2P guest did not take over after host closed; status=${await handoffCandidate.locator('#network-status').textContent()}; candidateRole=${await handoffCandidate.evaluate(()=>window.__gameNetwork.role)}; guestRole=${await handoffGuest.evaluate(()=>window.__gameNetwork.role)}; hostTrace=${JSON.stringify(hostHandoffTrace)}; candidateTrace=${JSON.stringify(candidateTrace)}; guestTrace=${JSON.stringify(guestTrace)}; cause=${error.message}`)})
  assert.ok(Date.now()-hostExitAt<60_000,'P2P host handoff must complete within the planned 60-second window')
  await handoffGuest.waitForFunction(()=>window.__gameNetwork.role==='guest'&&window.__gameNetwork.connectedCount===1,undefined,{timeout:20_000})
  await handoffCandidate.waitForFunction(tick=>window.__gameDebug.tick()>tick, promotedTickAtReady,{timeout:20_000})
  assert.equal(await handoffCandidate.locator('#top-hud').isVisible(),true,'promoted host should continue rendering the restored match')
  assert.equal(await handoffCandidate.evaluate(()=>window.__gameDebug.roundId()),await handoffGuest.evaluate(()=>window.__gameDebug.roundId()),'promoted host and remaining guest should remain in the same round')
  assert.equal(await handoffGuest.evaluate(()=>window.__gameDebug.centerOn('barracks',2)),true,'remaining guest should retain its seat buildings after takeover')
  const guestBarracks=await handoffGuest.evaluate(()=>window.__gameDebug.screenPointFor('barracks',2))
  assert.ok(guestBarracks,'remaining guest should retain an addressable barracks after takeover')
  await handoffGuest.mouse.click(guestBarracks.x,guestBarracks.y)
  await handoffGuest.locator('#selection-name').filter({hasText:'兵營'}).waitFor()
  const foodBeforeTakeoverCommand=Number(await handoffGuest.locator('#resource-hud .food strong').textContent())
  await handoffGuest.locator('[data-tab="train"]').click()
  await clickLiveCommand(handoffGuest,'步兵')
  await handoffGuest.waitForFunction(food=>Number(document.querySelector('#resource-hud .food strong')?.textContent)<food,foodBeforeTakeoverCommand,{timeout:20_000})

  console.log('V2 MULTI-RTC E2E PASS：零付費 relay-only 拒絕、STUN 直連／ICE 重連、八席連線、等待／開戰聊天、準備按鈕、既有玩家重連、開戰拒絕、房主踢人封鎖、AI 接手與 P2P 房主離線續局')
} catch (error) {
  console.error(error)
  process.exitCode = 1
} finally {
  for (const context of contexts) await context.close().catch(() => {})
  await browser?.close()
  signal?.kill()
  web.kill()
  relayWeb.kill()
}
