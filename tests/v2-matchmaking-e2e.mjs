import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright-core'

const host = '127.0.0.1'
const appPort = 15178
const signalPort = 18787
const signalUrl = `ws://${host}:${signalPort}`
const signal = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--config', 'server/signal-worker/wrangler.toml', '--ip', host, '--port', String(signalPort)], {
  cwd: process.cwd(),
  stdio: 'pipe'
})
const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', host, '--port', String(appPort), '--strictPort'], {
  cwd: process.cwd(),
  env: { ...process.env, VITE_SIGNAL_URL: signalUrl },
  stdio: 'pipe'
})
let browser
async function waitForServer(url) {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(url)).ok) return } catch {}
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  throw new Error(`server did not start: ${url}`)
}
async function waitFor(page, predicate, label, timeout = 20_000) {
  await page.waitForFunction(predicate, undefined, { timeout }).catch(async error => {
    const status = await page.locator('#network-status').textContent().catch(() => 'missing')
    throw new Error(`${label}; network status=${status}; ${error.message}`)
  })
}

try {
  await waitForServer(`http://${host}:${signalPort}/health`)
  await waitForServer(`http://${host}:${appPort}/`)
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--no-sandbox']
  })

  const hostPage = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  // Keep the host logically foregrounded while this test exercises recovery.
  // Playwright opens later pages in the same headless window; Chromium can
  // otherwise emit a real hidden transition that races the recovery protocol.
  await hostPage.addInitScript(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
  })
  hostPage.on('pageerror', error => console.error(`HOST PAGE ERROR: ${error.message}`))
  await hostPage.goto(`http://${host}:${appPort}/?test-christmas=off`)
  // v1.815（盤點 A-24）：公開邀請須有可辨識稱呼，匿名不得公開；
  // E2E 先填稱呼，否則開局前公開邀請按鈕會依 25 項規則拒絕。
  await hostPage.locator('#player-nickname').fill('房主')
  await hostPage.locator('#create-room').click()
  await hostPage.locator('#room-share-code').filter({ hasText: /^[A-HJ-NP-Z2-9]{6}$/ }).waitFor()
  const code = await hostPage.locator('#room-share-code').textContent()
  await hostPage.locator('#publish-invite').click()
  await waitFor(hostPage, () => document.querySelector('#publish-invite')?.dataset.published === 'true', 'host failed to publish invite')
  await hostPage.locator('#play-ai-while-waiting').click()
  await hostPage.locator('#top-hud').waitFor({ state: 'visible' })
  assert.equal(await hostPage.locator('#matchmaking-toggle').textContent(), '取消公開邀請', 'AI game should keep the public invite open')

  const declinedPlayer = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  declinedPlayer.on('pageerror', error => console.error(`DECLINED PLAYER PAGE ERROR: ${error.message}`))
  await declinedPlayer.goto(`http://${host}:${appPort}/?test-christmas=off`)
  await declinedPlayer.locator('#join-room-open').click()
  await declinedPlayer.locator('#room-code').fill(code)
  await declinedPlayer.locator('#join-room').click()
  await hostPage.locator('#challenge-prompt').waitFor({ state: 'visible', timeout: 40_000 })
  await declinedPlayer.locator('#network-status').filter({ hasText: '房主正在決定' }).waitFor({ timeout: 15_000 })
  await hostPage.locator('#decline-challenge').click()
  await declinedPlayer.locator('#intro').waitFor({ state: 'visible', timeout: 10_000 })
  await hostPage.locator('#top-hud').waitFor({ state: 'visible' })
  assert.equal(await declinedPlayer.locator('#join-room').isDisabled(),false,'declined player can submit another challenge after the reply')
  assert.equal(await hostPage.locator('#challenge-prompt').isVisible(), false)
  assert.equal(await hostPage.locator('#matchmaking-toggle').textContent(), '取消公開邀請', 'declining a challenger should leave the invite available')
  await declinedPlayer.close()

  const cancelledPlayer=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  await cancelledPlayer.goto(`http://${host}:${appPort}/?test-christmas=off`)
  await cancelledPlayer.locator('#join-room-open').tap()
  await cancelledPlayer.locator('#room-code').fill(code)
  await cancelledPlayer.locator('#join-room').tap()
  await hostPage.locator('#challenge-prompt').waitFor({state:'visible',timeout:40_000})
  await cancelledPlayer.locator('#join-request-status button').tap()
  await hostPage.locator('#challenge-prompt').waitFor({state:'hidden',timeout:15_000})
  assert.equal(await cancelledPlayer.locator('#join-room').isDisabled(),false,'mobile challenger can cancel and unlock room entry')
  assert.match(await cancelledPlayer.locator('#join-request-status').textContent(),/已取消應戰/)
  await cancelledPlayer.close()

  const acceptedPlayer = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await acceptedPlayer.addInitScript(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
  })
  acceptedPlayer.on('pageerror', error => console.error(`ACCEPTED PLAYER PAGE ERROR: ${error.message}`))
  let releaseChallengerArt
  const challengerArtGate=new Promise(resolve=>{releaseChallengerArt=resolve})
  await acceptedPlayer.route('**/nanhai-building-atlas-v3.webp',async route=>{await challengerArtGate;await route.abort()})
  await acceptedPlayer.goto(`http://${host}:${appPort}/?test-christmas=off`,{waitUntil:'domcontentloaded'})
  await acceptedPlayer.locator('#join-room-open').click()
  await acceptedPlayer.locator('#room-code').fill(code)
  await acceptedPlayer.locator('#join-room').click()
  await hostPage.locator('#challenge-prompt').waitFor({ state: 'visible', timeout: 40_000 })
  await acceptedPlayer.locator('#join-request-status').filter({hasText:'挑戰已送出'}).waitFor()
  assert.equal(await acceptedPlayer.locator('#join-room').isDisabled(),true,'pending challenger must see a locked send button')
  await hostPage.evaluate(()=>{
    window.__challengeHiddenCount=0
    window.__challengeObserver=new MutationObserver(()=>{if(document.getElementById('challenge-prompt').classList.contains('hidden'))window.__challengeHiddenCount++})
    window.__challengeObserver.observe(document.getElementById('challenge-prompt'),{attributes:true,attributeFilter:['class']})
  })
  await acceptedPlayer.evaluate(()=>{for(let i=0;i<8;i++){document.getElementById('join-room').dispatchEvent(new MouseEvent('click',{bubbles:true}));window.__gameNetwork.send({type:'hello',faction:'jianguo',nickname:'應戰玩家'})}})
  await acceptedPlayer.waitForTimeout(1200)
  assert.equal(await hostPage.locator('#challenge-prompt').isVisible(),true,'repeated send attempts must keep one persistent challenge prompt')
  assert.equal(await hostPage.evaluate(()=>window.__challengeHiddenCount),0,'the host challenge prompt must never flash closed during repeated requests')
  await hostPage.evaluate(()=>window.__challengeObserver.disconnect())
  await hostPage.locator('#accept-challenge').click()
  await hostPage.locator('#battle-gate').waitFor({state:'visible'})
  await hostPage.waitForTimeout(1200)
  assert.equal(await hostPage.evaluate(()=>window.__gameDebug.tick()),0,'host must not advance while challenger artwork is still blocked')
  await hostPage.keyboard.press('Escape')
  assert.equal(await hostPage.locator('#pause').isVisible(),false,'Escape during preparation must not silently pause the host behind the gate')
  assert.equal(await acceptedPlayer.locator('#top-hud').isVisible(),false,'challenger must still be loading rather than starting late')
  releaseChallengerArt()
  await acceptedPlayer.locator('#art-retry').waitFor({state:'visible'})
  assert.equal(await hostPage.evaluate(()=>window.__gameDebug.tick()),0,'asset errors must not release the host either')
  await acceptedPlayer.unroute('**/nanhai-building-atlas-v3.webp')
  await acceptedPlayer.locator('#art-retry').click()
  await hostPage.locator('#battle-gate').waitFor({state:'hidden',timeout:45_000})
  await acceptedPlayer.locator('#battle-gate').waitFor({state:'hidden',timeout:45_000})
  await acceptedPlayer.locator('#top-hud').waitFor({ state: 'visible', timeout: 45_000 })
  await waitFor(acceptedPlayer, () => document.querySelector('#network-status')?.textContent?.includes('多人戰局進行中'), 'accepted player did not enter the live match', 45_000)
  await waitFor(hostPage, () => document.querySelector('#network-status')?.textContent?.includes('公平新戰局已開始'), 'host did not start a fresh fair match')
  assert.equal(await hostPage.locator('#matchmaking-toggle').isVisible(), false, 'matchmaking control should leave the screen after accepting the human match')

  // End two rounds quickly and verify rematches keep the same P2P room and both human seats.
  const surrenderHost = async () => {
    await hostPage.locator('#menu-button').click()
    await hostPage.locator('#surrender').click()
    await hostPage.locator('#result').waitFor({ state: 'visible', timeout: 15_000 })
    await acceptedPlayer.locator('#result').waitFor({ state: 'visible', timeout: 15_000 })
  }
  const originalRoom = await hostPage.evaluate(() => window.__gameNetwork.code)
  const originalHostRole = await hostPage.evaluate(() => window.__gameNetwork.role)
  const originalGuestRole = await acceptedPlayer.evaluate(() => window.__gameNetwork.role)
  await surrenderHost()
  const firstRound = await hostPage.evaluate(() => window.__gameDebug.roundId())
  assert.equal(firstRound, 0, 'the initial multiplayer match is round zero')
  await acceptedPlayer.locator('#again').click()
  await hostPage.locator('#rematch-prompt').waitFor({ state: 'visible' })
  await hostPage.locator('#rematch-accept').click()
  await waitFor(hostPage, () => window.__gameDebug.roundId() > 0 && document.querySelector('#battle-gate')?.classList.contains('hidden'), 'host did not start the rematch')
  await waitFor(acceptedPlayer, () => window.__gameDebug.roundId() > 0 && document.querySelector('#battle-gate')?.classList.contains('hidden'), 'guest did not start the rematch')
  assert.equal(await hostPage.evaluate(() => window.__gameDebug.roundId()), firstRound + 1, 'round id should increment once')
  assert.equal(await acceptedPlayer.evaluate(() => window.__gameDebug.roundId()), firstRound + 1, 'guest should receive the same round id')
  assert.equal(await hostPage.evaluate(() => window.__gameNetwork.code), originalRoom, 'host must remain in the original room')
  assert.equal(await acceptedPlayer.evaluate(() => window.__gameNetwork.code), originalRoom, 'guest must remain in the original room')
  assert.equal(await hostPage.evaluate(() => window.__gameNetwork.role), originalHostRole)
  assert.equal(await acceptedPlayer.evaluate(() => window.__gameNetwork.role), originalGuestRole)
  await waitFor(hostPage, () => window.__gameDebug.tick() > 0, 'rematch should advance after both players are ready')

  await surrenderHost()
  await hostPage.locator('#again').click()
  await acceptedPlayer.locator('#rematch-prompt').waitFor({ state: 'visible' })
  await acceptedPlayer.locator('#rematch-decline').click()
  await acceptedPlayer.locator('#rematch-prompt').waitFor({ state: 'hidden' })
  await hostPage.waitForTimeout(250)
  assert.equal(await hostPage.evaluate(() => window.__gameNetwork.code), originalRoom, 'declining must preserve the room')
  assert.equal(await acceptedPlayer.evaluate(() => window.__gameNetwork.code), originalRoom, 'declining must preserve the guest room')
  assert.equal(await hostPage.locator('#result').isVisible(), true, 'declining must keep the host at the prior result')
  assert.equal(await acceptedPlayer.locator('#result').isVisible(), true, 'declining must keep the guest at the prior result')
  await hostPage.locator('#again').click()
  await acceptedPlayer.locator('#rematch-prompt').waitFor({ state: 'visible' })
  await acceptedPlayer.locator('#rematch-accept').click()
  await waitFor(hostPage, () => window.__gameDebug.roundId() === 2 && document.querySelector('#battle-gate')?.classList.contains('hidden'), 'host-initiated rematch did not start')
  await waitFor(acceptedPlayer, () => window.__gameDebug.roundId() === 2 && document.querySelector('#battle-gate')?.classList.contains('hidden'), 'host-initiated rematch did not reach the guest')
  await waitFor(acceptedPlayer, () => window.__gameDebug.tick() > 0, 'third round should advance after all original players consent')

  await hostPage.evaluate(()=>{
    const network=window.__gameNetwork
    window.__realNetworkSend=network.send.bind(network)
    network.send=(packet,...rest)=>['snapshot','snapshot-delta'].includes(packet.type)?true:window.__realNetworkSend(packet,...rest)
  })
  await acceptedPlayer.locator('#battle-gate').waitFor({state:'visible',timeout:15_000})
  assert.match(await acceptedPlayer.locator('#battle-gate-copy').textContent(),/暫停|房主/,'stale updates must show recovery controls instead of an unresponsive battlefield')
  await hostPage.evaluate(()=>{window.__gameNetwork.send=window.__realNetworkSend})
  await Promise.all([hostPage,acceptedPlayer].map(page=>page.evaluate(()=>Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'visible'}))))
  await hostPage.locator('#battle-gate').waitFor({state:'hidden',timeout:15_000})
  await acceptedPlayer.locator('#battle-gate').waitFor({state:'hidden',timeout:15_000})
  await hostPage.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'hidden'});document.dispatchEvent(new Event('visibilitychange'))})
  await acceptedPlayer.locator('#battle-gate').waitFor({state:'visible'})
  const pausedTick=await hostPage.evaluate(()=>window.__gameDebug.tick())
  await hostPage.waitForTimeout(1200)
  assert.equal(await hostPage.evaluate(()=>window.__gameDebug.tick()),pausedTick,'background host must pause the shared simulation')
  await hostPage.evaluate(()=>{delete document.visibilityState;document.dispatchEvent(new Event('visibilitychange'))})
  await hostPage.locator('#battle-gate').waitFor({state:'hidden',timeout:15_000})
  await acceptedPlayer.locator('#battle-gate').waitFor({state:'hidden',timeout:15_000})
  await hostPage.locator('#menu-button').click()
  await hostPage.locator('#leave-match').click()
  await acceptedPlayer.locator('#battle-gate').waitFor({state:'visible',timeout:15_000})
  await acceptedPlayer.locator('#battle-new-ai').click()
  await acceptedPlayer.locator('#battle-gate').waitFor({state:'hidden'})
  await acceptedPlayer.locator('#top-hud').waitFor({state:'visible'})
  assert.equal(await acceptedPlayer.evaluate(()=>window.__gameNetwork.role),null,'new AI match must leave the interrupted multiplayer session')
  await acceptedPlayer.close()

  const soloPage = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  soloPage.on('pageerror', error => console.error(`SOLO PAGE ERROR: ${error.message}`))
  await soloPage.goto(`http://${host}:${appPort}/?test-christmas=off`)
  // v1.815（盤點 A-24）：戰局中公開邀請與開局前同一驗證，匿名不得公開；
  // E2E 先填稱呼，否則戰局中 toggle 會拒絕上架。
  await soloPage.locator('#player-nickname').fill('單人玩家')
  await soloPage.locator('#play').click()
  await soloPage.locator('#top-hud').waitFor({ state: 'visible' })
  await soloPage.locator('#matchmaking-toggle').click()
  await waitFor(soloPage, () => document.querySelector('#matchmaking-toggle')?.textContent === '取消公開邀請', 'in-game invite toggle failed to publish')
  await soloPage.locator('#matchmaking-toggle').click()
  await waitFor(soloPage, () => document.querySelector('#matchmaking-toggle')?.textContent === '公開邀請', 'in-game invite toggle failed to cancel')
  assert.equal(await soloPage.locator('#top-hud').isVisible(), true, 'canceling matchmaking should leave the AI game running')

  await soloPage.locator('#matchmaking-toggle').click()
  await waitFor(soloPage, () => document.querySelector('#matchmaking-toggle')?.textContent === '取消公開邀請', 'AI-first matchmaking invite failed to publish')
  await waitFor(soloPage, () => document.querySelector('#publish-invite')?.dataset.published === 'true', 'AI-first invite was not confirmed by the signaling service')
  const inviteResponse = await fetch(`http://${host}:${signalPort}/invites`, { headers: { origin: `http://${host}:${appPort}` } })
  assert.equal(inviteResponse.status, 200, 'public invite listing should be reachable after publishing from an AI game')
  const publishedInvites = await inviteResponse.json()
  const aiFirstCode = publishedInvites.invites.find(invite => invite.nickname)?.code
  assert.match(aiFirstCode ?? '', /^[A-HJ-NP-Z2-9]{6}$/, 'AI-first published invite should have a joinable room code')
  const aiFirstChallenger = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  aiFirstChallenger.on('pageerror', error => console.error(`AI-FIRST CHALLENGER PAGE ERROR: ${error.message}`))
  await aiFirstChallenger.goto(`http://${host}:${appPort}/?test-christmas=off`)
  await aiFirstChallenger.locator('#join-room-open').click()
  await aiFirstChallenger.locator('#room-code').fill(aiFirstCode)
  await aiFirstChallenger.locator('#join-room').click()
  await soloPage.locator('#challenge-prompt').waitFor({ state: 'visible', timeout: 40_000 })
  assert.match(await soloPage.locator('#challenge-copy').textContent(), /結束目前 AI 戰局/)
  await soloPage.locator('#accept-challenge').click()
  await aiFirstChallenger.locator('#top-hud').waitFor({ state: 'visible', timeout: 45_000 })
  await waitFor(aiFirstChallenger, () => document.querySelector('#network-status')?.textContent?.includes('多人戰局進行中'), 'AI-first challenger did not enter the live match', 45_000)
  await waitFor(soloPage, () => document.querySelector('#network-status')?.textContent?.includes('公平新戰局已開始'), 'AI-first host did not replace the AI game with a fair human match')
  assert.equal(await soloPage.locator('#challenge-prompt').isVisible(), false)
  assert.equal(await soloPage.locator('#matchmaking-toggle').isVisible(), false, 'invite control should disappear once the human match starts')
  await soloPage.locator('#battle-gate').waitFor({state:'hidden',timeout:15_000})
  await aiFirstChallenger.locator('#battle-gate').waitFor({state:'hidden',timeout:15_000})
  await soloPage.close()
  await aiFirstChallenger.locator('#battle-gate').waitFor({state:'visible',timeout:15_000})
  await aiFirstChallenger.locator('#battle-leave').click()
  await aiFirstChallenger.locator('#intro').waitFor({state:'visible'})
  await aiFirstChallenger.close()

  console.log('V2 MATCHMAKING E2E PASS：可先公開邀請再玩 AI；AI 對戰中也可公開邀請；應邀後可婉拒繼續 AI 或接受並切換為公平真人新局')
} finally {
  await browser?.close().catch(() => {})
  vite.kill('SIGTERM')
  signal.kill('SIGTERM')
}
