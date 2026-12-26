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
let browser
const contexts = []

try {
  await Promise.all([waitForUrl(signalHealthUrl), waitForUrl('http://127.0.0.1:' + webPort + '/')])
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows']
  })
  const pages = []
    for (let i = 0; i < 4; i++) {
    const context = await browser.newContext()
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
          relayPolicy: resolveRtcConfiguration('[{"urls":"turn:turn.example.test:3478","username":"test","credential":"test"}]', 'relay').iceTransportPolicy,
          malformed: collectError(() => resolveRtcConfiguration('{')),
          relayWithoutTurn: collectError(() => resolveRtcConfiguration('[]', 'relay')),
          missingTurnCredentials: collectError(() => resolveRtcConfiguration('[{"urls":"turn:turn.example.test:3478"}]'))
        }
      }
      const state = { ready: [], joined: [], left: [], messages: [], statuses: [], disconnects: 0 }
      const network = new V2Multiplayer()
      network.onReady = peerId => state.ready.push(peerId)
      network.onPeerJoined = (peerId, team) => state.joined.push({ peerId, team })
      network.onPeerLeft = peerId => state.left.push(peerId)
      network.onPacket = (packet, peerId) => state.messages.push({ packet, peerId })
      network.onStatus = message => state.statuses.push(message)
      network.onDisconnect = () => state.disconnects++
      window.__v2State = state
      window.__v2Network = network
    }, i === 0)
    pages.push(page)
  }

  const iceChecks = await pages[0].evaluate(() => window.__iceConfigChecks)
  assert.equal(iceChecks.defaultPolicy, 'all')
  assert.equal(iceChecks.defaultStunCount, 5)
  assert.equal(iceChecks.relayPolicy, 'relay')
  assert.match(iceChecks.malformed, /JSON 陣列/)
  assert.match(iceChecks.relayWithoutTurn, /沒有設定 TURN/)
  assert.match(iceChecks.missingTurnCredentials, /username 與 credential/)

  const host = pages[0]
  await host.evaluate(() => window.__v2Network.create(4))
  await waitFor(host, () => window.__v2Network.code.length === 6, 'host did not create room')
  const code = await host.evaluate(() => window.__v2Network.code)

  for (let i = 1; i <= 3; i++) await pages[i].evaluate(code => window.__v2Network.join(code), code)
  for (const page of pages) {
    await waitFor(page, () => window.__v2Network.connectedCount === (window.__v2Network.role === 'host' ? 3 : 1), 'RTC peer mesh did not open')
  }
  assert.equal(await pages[1].evaluate(() => window.__v2Network.team), 1)
  assert.equal(await pages[2].evaluate(() => window.__v2Network.team), 2)
  assert.equal(await pages[3].evaluate(() => window.__v2Network.team), 3)

  await pages[1].evaluate(() => window.__v2Network.restartPeer('p1',window.__v2Network.peers.get('p1')))
  await waitFor(host, () => ['connected','completed'].includes(window.__v2Network.peers.get('p1')?.connection.iceConnectionState) && window.__v2Network.peers.get('p1')?.restartAttempts === 0, 'host could not restore its ICE path after a guest restart request')
  await waitFor(pages[1], () => ['connected','completed'].includes(window.__v2Network.peers.get('p1')?.connection.iceConnectionState) && window.__v2Network.connectedCount === 1, 'guest lost its peer during ICE restart')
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
  await Promise.all(eightPages.map(page=>page.evaluate(()=>window.__v2Network.close())))

  await Promise.all(eightPages.map(page=>page.goto('http://127.0.0.1:'+webPort+'/?test-christmas=off')))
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
  for(let i=1;i<8;i++){await eightPages[i].locator('#player-nickname').fill(`南海玩家${i+1}`);await joinRoomFromUi(eightPages[i],eightRoom)}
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
  await gamePages[0].locator('#start-online').click()
  await gamePages[0].locator('#top-hud').waitFor({ state: 'visible' })
  await Promise.all(gamePages.slice(1).map(page => page.locator('#top-hud').waitFor({ state: 'visible' })))
  const inGameChatLayout=await gamePages[1].evaluate(()=>{const rect=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return{top:r.top,bottom:r.bottom,left:r.left,right:r.right}};return{panel:rect('#chat-panel'),toggle:rect('#chat-toggle'),hud:rect('#bottom-hud'),help:rect('#map-help'),topHud:rect('#top-hud'),dock:rect('#chat-dock'),width:innerWidth,height:innerHeight,match:document.querySelector('#chat-dock').classList.contains('in-match')}})
  assert.ok(inGameChatLayout.match&&inGameChatLayout.panel.left>=0&&inGameChatLayout.panel.right<=inGameChatLayout.width&&(inGameChatLayout.panel.right-inGameChatLayout.panel.left)<=inGameChatLayout.width&&inGameChatLayout.panel.top>=inGameChatLayout.help.bottom&&inGameChatLayout.panel.bottom<=inGameChatLayout.toggle.top&&inGameChatLayout.toggle.bottom<inGameChatLayout.hud.top&&inGameChatLayout.topHud.bottom<=inGameChatLayout.panel.top,`phone in-game chat should float below the top HUD and map hint without covering the command HUD: ${JSON.stringify(inGameChatLayout)}`)
  await gamePages[1].setViewportSize({ width: 1280, height: 720 })
  await Promise.all(gamePages.map(page => page.locator('#battle-info').filter({ hasText: '我方 12' }).waitFor()))
  await Promise.all(gamePages.map(page => page.locator('#battle-info').filter({ hasText: '地圖 大陸' }).waitFor()))
  if (await gamePages[1].locator('#chat-panel').isVisible()) await gamePages[1].locator('#chat-toggle').click()
  await gamePages[2].evaluate(()=>{const network=window.__gameNetwork;network.__chatSend=network.send.bind(network);network.send=(packet,...rest)=>packet.type==='chat-ack'?true:network.__chatSend(packet,...rest)})
  if (await gamePages[0].locator('#chat-panel').isHidden()) await gamePages[0].locator('#chat-toggle').click()
  await gamePages[0].locator('#chat-input').fill('開戰後也能聊天')
  await gamePages[0].locator('#chat-form button').click()
  await waitFor(gamePages[1], () => document.querySelector('#chat-log')?.textContent?.includes('開戰後也能聊天'), 'closed chat inbox should still store the received message')
  await gamePages[1].locator('#chat-notice').waitFor({ state: 'visible' })
  assert.equal(await gamePages[1].locator('#chat-toggle').textContent(), '聊天室（1）', '收合聊天室收到訊息時要增加未讀數')
  await gamePages[1].locator('#chat-notice-view').click()
  await gamePages[1].locator('#chat-notice').waitFor({ state: 'hidden' })
  await gamePages[1].locator('#chat-log').filter({ hasText: '開戰後也能聊天' }).waitFor()
  const hostChatRow=gamePages[0].locator('#chat-log .chat-message').filter({ hasText: '開戰後也能聊天' })
  await hostChatRow.locator('.chat-delivery').filter({ hasText: '已送達 2/3，尚未全員確認' }).waitFor()
  await hostChatRow.locator('[data-chat-retry]').waitFor()
  await gamePages[2].evaluate(()=>{const network=window.__gameNetwork;network.send=network.__chatSend;delete network.__chatSend})
  await hostChatRow.locator('[data-chat-retry]').click()
  await hostChatRow.locator('.chat-delivery').filter({ hasText: '已送達 3/3' }).waitFor()
  assert.equal(await gamePages[1].locator('#chat-toggle').textContent(), '聊天室', '查看通知後要清除未讀數')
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
  await gamePages[0].waitForFunction(() => document.querySelector('#network-status')?.textContent?.includes('離線；空席由 AI 接手'), undefined, { timeout: 30_000 }).catch(async error => { throw new Error(`disconnected seat was not taken over by AI; status=${await gamePages[0].locator('#network-status').textContent()}; cause=${error.message}`) })
  const rejoinPage = await contexts[3].newPage()
  rejoinPage.on('pageerror', error => { throw error })
  await rejoinPage.goto('http://127.0.0.1:' + webPort + '/?test-christmas=off')
  await rejoinPage.evaluate(clientId => localStorage.setItem('nanhai-v2-client-id', clientId), rejoiningClientId)
  await rejoinPage.locator('[data-faction="shiyou"]').click()
  await joinRoomFromUi(rejoinPage,roomCode)
  await waitFor(gamePages[0], () => document.querySelector('#network-status')?.textContent?.includes('玩家 p3 已重連，正在同步戰局'), 'host did not send the active match checkpoint to the returning player')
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
  await gamePages[0].locator('#room-size').selectOption('2')
  await gamePages[0].locator('#create-room').click()
  await waitFor(gamePages[0], () => document.querySelector('#network-status')?.textContent?.includes('房間代碼：'), 'kick-test room was not created')
  const kickRoomCode = await gamePages[0].locator('#room-share-code').textContent()
  await joinRoomFromUi(gamePages[1], kickRoomCode)
  await gamePages[0].locator('#room-roster [aria-label^="踢出"]').waitFor()
  await gamePages[0].locator('#room-roster [aria-label^="踢出"]').click()
  await waitFor(gamePages[1], () => document.querySelector('#toast')?.textContent?.includes('房主已將你移出此房間'), 'kicked player did not receive an immediate explanation')
  await joinRoomFromUi(gamePages[1], kickRoomCode)
  await waitFor(gamePages[1], () => document.querySelector('#toast')?.textContent?.includes('無法重新加入'), 'kicked player could rejoin the same room')

  console.log('V2 MULTI-RTC E2E PASS：八席直連、等待／開戰聊天、準備按鈕、既有玩家重連、開戰拒絕、房主踢人封鎖、回主畫面與 AI 接手')
} catch (error) {
  console.error(error)
  process.exitCode = 1
} finally {
  for (const context of contexts) await context.close().catch(() => {})
  await browser?.close()
  signal?.kill()
  web.kill()
}
