import { FACTIONS, Game, WORLD, type FactionId, type ResourceKind, type Unit, type Building, type Team, type UnitKind } from './game'
import { Multiplayer, type RemoteCommand } from './network'
import './style.css'

const app = document.querySelector<HTMLDivElement>('#app')!
let game: Game | null = null
let chosen: FactionId = 'jianguo'
let dragStart: { x: number; y: number } | null = null
let dragNow: { x: number; y: number } | null = null
let lastTime = 0
let accumulator = 0
let lastHud = 0
let localTeam: Team = 0
let network: Multiplayer | null = null
let paused = false
let seq = 0
let lastRemoteSeq = 0
let packetWindow = 0
let packetCount = 0
let lastSentTick = -1

app.innerHTML = `
  <div class="app-shell">
    <header class="topbar">
      <div class="brand"><span class="brand-mark">✦</span><div><strong>南海爭霸</strong><small>NANHAI CONQUEST · 即時戰略試玩版</small></div></div>
      <div class="topbar-right"><span class="pill">P2 連線原型</span><span class="topbar-note">原創校園策略遊戲</span></div>
    </header>
    <main class="main-layout">
      <section class="arena-panel">
        <div class="arena-heading"><div><span class="eyebrow">TACTICAL FIELD</span><h1>學園榮耀之戰</h1></div><div class="arena-status"><span class="status-dot"></span><span id="match-status">等待出征</span></div></div>
        <div class="canvas-wrap"><canvas id="battlefield" width="1200" height="720" aria-label="南海爭霸遊戲地圖"></canvas><div id="game-overlay" class="game-overlay"><div class="overlay-card"><span class="overlay-icon">✦</span><span class="eyebrow">WELCOME TO THE FIELD</span><h2>打造你的學園傳奇</h2><p>選擇陣營，採集資源、建立工坊，率隊佔領中央旗台。</p><button id="overlay-start" class="primary-button">單機立即開始 <span>→</span></button></div></div></div>
        <div class="arena-footer"><span><kbd>左鍵</kbd> 選取 / 拖曳框選</span><span><kbd>右鍵</kbd> 移動、採集或競賽</span><span><kbd>Shift</kbd> 多選</span><span><kbd>A</kbd> 全選隊員</span></div>
      </section>
      <aside class="sidebar">
        <section class="side-section faction-section"><div class="section-title"><span class="eyebrow">01 / FACTION</span><h2>選擇你的陣營</h2></div><div id="factions" class="faction-list"></div><button id="start-button" class="primary-button">單機對戰 <span>→</span></button></section>
        <section class="side-section online-section"><div class="section-title"><span class="eyebrow">WEBRTC / 1V1</span><h2>好友連線對戰</h2></div><div class="online-controls"><button id="create-room" class="online-button">建立房間</button><div class="join-row"><input id="room-input" placeholder="輸入 6 碼房號" maxlength="6" aria-label="房間代碼"/><button id="join-room" class="online-button">加入</button></div></div><div id="network-status" class="network-status">需先啟動訊號服務；建立房間後將代碼傳給好友。</div></section>
        <section class="side-section"><div class="section-title"><span class="eyebrow">02 / RESOURCES</span><h2>學園資源</h2></div><div class="resource-grid"><div class="resource-card books"><span>▤</span><div><small>書本</small><strong id="books">—</strong></div></div><div class="resource-card materials"><span>◆</span><div><small>材料</small><strong id="materials">—</strong></div></div><div class="resource-card snacks"><span>●</span><div><small>點心</small><strong id="snacks">—</strong></div></div></div></section>
        <section class="side-section action-section"><div class="section-title"><span class="eyebrow">03 / COMMAND</span><h2>指揮中心</h2></div><div id="selection-label" class="selection-label">尚未選取單位</div><div class="action-grid"><button data-action="scout"><span>✧</span><strong>探索隊</strong><small>35 點心</small></button><button data-action="builder"><span>▣</span><strong>建造隊</strong><small>20 材料 + 25 點心</small></button><button data-action="workshop"><span>⌂</span><strong>建立工坊</strong><small>25 書本 + 90 材料</small></button><button data-action="champion"><span>✦</span><strong>菁英隊</strong><small>45 書本 + 25 材料 + 55 點心</small></button></div></section>
        <section class="side-section objective-section"><div class="section-title"><span class="eyebrow">04 / OBJECTIVE</span><h2>勝利條件</h2></div><p>佔領中央旗台累計 <b>90 秒</b>，或讓對手主基地的能量歸零。</p><div class="progress-top"><span>旗台控制</span><strong id="flag-label">尚未佔領</strong></div><div class="progress-track"><span id="flag-bar"></span></div><div id="event-log" class="event-log">選擇陣營，開始你的第一局。</div></section>
      </aside>
    </main>
    <footer class="page-footer"><span>本機原型 · RTCDataChannel 好友房需自行啟動訊號服務</span><span>所有視覺圖形皆為原創程式繪製</span></footer>
  </div>`

const canvas = document.querySelector<HTMLCanvasElement>('#battlefield')!
const ctx = canvas.getContext('2d')!
const overlay = document.querySelector<HTMLDivElement>('#game-overlay')!
const factionList = document.querySelector<HTMLDivElement>('#factions')!

for (const [id, faction] of Object.entries(FACTIONS) as Array<[FactionId, typeof FACTIONS[FactionId]]>) {
  const button = document.createElement('button')
  button.className = 'faction-card'
  button.dataset.faction = id
  button.innerHTML = `<span class="faction-emblem" style="--faction-color:${faction.color}">${id === 'jianguo' ? '城' : id === 'guoyu' ? '書' : '星'}</span><span class="faction-text"><strong>${faction.name}</strong><small>${faction.subtitle}</small></span><span class="faction-check">✓</span>`
  button.addEventListener('click', () => { chosen = id; renderFactionSelection() })
  factionList.append(button)
}
function renderFactionSelection() {
  factionList.querySelectorAll<HTMLButtonElement>('button').forEach(b => b.classList.toggle('active', b.dataset.faction === chosen))
}
renderFactionSelection()

function startGame() {
  network?.close(); network = null
  localTeam = 0; paused = false
  game = new Game(chosen)
  lastSentTick = -1
  overlay.classList.add('hidden')
  document.querySelector<HTMLButtonElement>('#start-button')!.innerHTML = '重新開始 <span>↻</span>'
  document.querySelector<HTMLSpanElement>('#match-status')!.textContent = '對局進行中'
  accumulator = 0
  updateHud()
}
function status(message: string) { document.getElementById('network-status')!.textContent = message }
function beginOnline(role: 'host' | 'guest') {
  network?.close()
  network = new Multiplayer()
  game = null; paused = false; seq = 0; lastRemoteSeq = 0
  localTeam = role === 'host' ? 0 : 1
  network.onStatus = status
  network.onDisconnect = () => { paused = true; status('連線已中斷；可建立新房間或改玩單機。') }
  network.onReady = () => {
    status(role === 'host' ? `房間 ${network!.code}：已連線，等待對手選擇陣營` : `房間 ${network!.code}：已連線，準備進入對局`)
    if (role === 'guest') network!.send({ type: 'hello', faction: chosen })
  }
  network.onPacket = packet => {
    if (role === 'host') {
      if (packet.type === 'hello' && packet.faction in FACTIONS && !game) {
        game = new Game(chosen, packet.faction, false)
        lastSentTick = -1
        network!.send({ type: 'start', hostFaction: chosen, guestFaction: packet.faction })
        network!.send({ type: 'snapshot', state: game.snapshot() })
        overlay.classList.add('hidden')
        status(`房間 ${network!.code}：對局進行中`)
      } else if (packet.type === 'command' && game && !paused) {
        const now = Date.now()
        if (now - packetWindow > 1000) { packetWindow = now; packetCount = 0 }
        if (++packetCount > 20) return
        applyRemoteCommand(packet.command)
      }
    } else if (packet.type === 'start' && packet.hostFaction in FACTIONS && packet.guestFaction in FACTIONS) {
      game = new Game(packet.hostFaction, packet.guestFaction, false)
      overlay.classList.add('hidden')
      status(`房間 ${network!.code}：對局進行中`)
    } else if (packet.type === 'snapshot' && game) {
      game.applySnapshot(packet.state)
    }
    updateHud()
  }
  const code = document.querySelector<HTMLInputElement>('#room-input')!.value.trim()
  const request = role === 'host' ? network.create() : network.join(code)
  request.then(() => status(role === 'host' ? `房間代碼 ${network!.code}：請傳給好友` : `已加入房間 ${network!.code}，正在建立直連`)).catch(error => status(String(error)))
}
function applyRemoteCommand(command: RemoteCommand) {
  if (!game || !command || !Number.isSafeInteger(command.seq) || command.seq <= lastRemoteSeq) return
  lastRemoteSeq = command.seq
  if (command.type === 'move') {
    if (!Number.isFinite(command.x) || !Number.isFinite(command.y) || command.x < 0 || command.x > WORLD.width || command.y < 0 || command.y > WORLD.height || !Array.isArray(command.unitIds) || command.unitIds.length > 100) return
    game.command(command.x, command.y, 1, command.unitIds.filter(Number.isSafeInteger))
  } else if (command.type === 'workshop') {
    if (!Array.isArray(command.unitIds) || command.unitIds.length > 100) return
    game.buildWorkshop(1, command.unitIds.filter(Number.isSafeInteger))
  } else if (command.type === 'recruit' && ['scout', 'builder', 'champion'].includes(command.kind)) game.recruit(command.kind, 1)
}
document.querySelector<HTMLButtonElement>('#create-room')!.addEventListener('click', () => beginOnline('host'))
document.querySelector<HTMLButtonElement>('#join-room')!.addEventListener('click', () => beginOnline('guest'))
document.querySelector<HTMLButtonElement>('#start-button')!.addEventListener('click', startGame)
document.querySelector<HTMLButtonElement>('#overlay-start')!.addEventListener('click', startGame)
document.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(button => button.addEventListener('click', () => {
  if (!game) return
  const action = button.dataset.action
  if (paused || (network?.role === 'guest' && !network.connected)) return
  if (network?.role === 'guest') {
    if (action === 'workshop') network.send({ type: 'command', command: { type: 'workshop', seq: ++seq, unitIds: [...game.selected] } })
    else if (action === 'scout' || action === 'builder' || action === 'champion') network.send({ type: 'command', command: { type: 'recruit', seq: ++seq, kind: action } })
  } else if (action === 'workshop') game.buildWorkshop(localTeam)
  else if (action === 'scout' || action === 'builder' || action === 'champion') game.recruit(action as UnitKind, localTeam)
  updateHud()
}))

function pointFromEvent(e: MouseEvent) {
  const r = canvas.getBoundingClientRect()
  return { x: (e.clientX - r.left) * WORLD.width / r.width, y: (e.clientY - r.top) * WORLD.height / r.height }
}
canvas.addEventListener('mousedown', e => { if (e.button === 0 && game) { dragStart = pointFromEvent(e); dragNow = dragStart } })
canvas.addEventListener('mousemove', e => { if (dragStart) dragNow = pointFromEvent(e) })
window.addEventListener('mouseup', e => {
  if (!game || !dragStart || e.button !== 0) return
  const end = pointFromEvent(e)
  if (Math.hypot(end.x - dragStart.x, end.y - dragStart.y) > 12) game.selectRect(dragStart, end, e.shiftKey, localTeam)
  else game.selectAt(end.x, end.y, e.shiftKey, localTeam)
  dragStart = dragNow = null
  updateHud()
})
canvas.addEventListener('contextmenu', e => { e.preventDefault(); if (game && !paused) { const p = pointFromEvent(e); if (network?.role === 'guest') network.send({ type: 'command', command: { type: 'move', seq: ++seq, x: p.x, y: p.y, unitIds: [...game.selected] } }); else game.command(p.x, p.y, localTeam); updateHud() } })
window.addEventListener('keydown', e => { if (e.key.toLowerCase() === 'a' && game && !(e.target instanceof HTMLInputElement)) { game.selectAllUnits(localTeam); updateHud() } })

function updateHud() {
  const wallet = game?.wallets[localTeam]
  for (const kind of ['books', 'materials', 'snacks'] as ResourceKind[]) document.getElementById(kind)!.textContent = wallet ? String(Math.floor(wallet[kind])) : '—'
  const count = game?.selected.size ?? 0
  document.getElementById('selection-label')!.textContent = count ? `已選取 ${count} 個單位／設施` : '尚未選取單位'
  const flag = game?.flagOwner
  document.getElementById('flag-label')!.textContent = flag === null || flag === undefined ? '尚未佔領' : `${flag === localTeam ? '我方' : '對手'} ${Math.floor(game!.flagProgress)} / 90 秒`
  const bar = document.getElementById('flag-bar')!
  bar.style.width = `${Math.min(100, (game?.flagProgress ?? 0) / 90 * 100)}%`
  bar.classList.toggle('enemy', flag !== null && flag !== undefined && flag !== localTeam)
  document.getElementById('event-log')!.textContent = game?.log[0] ?? '選擇陣營，開始你的第一局。'
  if (game?.winner !== null && game?.winner !== undefined) {
    document.querySelector<HTMLSpanElement>('#match-status')!.textContent = game.winner === localTeam ? '我方勝利' : '對局結束'
  }
}

const colors: Record<ResourceKind, string> = { books: '#68b8f5', materials: '#d9b385', snacks: '#f5a97b' }
const names: Record<ResourceKind, string> = { books: '書', materials: '材', snacks: '點' }
function rr(x: number, y: number, w: number, h: number, r: number, fill: string) { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill() }
function text(value: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', weight = 600) { ctx.fillStyle = color; ctx.font = `${weight} ${size}px system-ui, sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(value, x, y) }
function health(x: number, y: number, width: number, value: number, max: number, team: number) {
  rr(x - width / 2, y, width, 5, 3, '#142236')
  rr(x - width / 2, y, width * Math.max(0, value / max), 5, 3, team === localTeam ? '#72dec4' : '#fa8c88')
}
function drawMap() {
  const gradient = ctx.createLinearGradient(0, 0, WORLD.width, WORLD.height)
  gradient.addColorStop(0, '#143a43'); gradient.addColorStop(.48, '#1a4543'); gradient.addColorStop(1, '#223944')
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, WORLD.width, WORLD.height)
  ctx.strokeStyle = 'rgba(190,226,205,.055)'; ctx.lineWidth = 1
  for (let x = 0; x < WORLD.width; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD.height); ctx.stroke() }
  for (let y = 0; y < WORLD.height; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD.width, y); ctx.stroke() }
  ctx.strokeStyle = 'rgba(236,211,138,.2)'; ctx.lineWidth = 58; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(130, 590); ctx.bezierCurveTo(360, 540, 420, 420, 600, 360); ctx.bezierCurveTo(780, 290, 865, 185, 1065, 130); ctx.stroke()
  ctx.strokeStyle = 'rgba(234,212,162,.17)'; ctx.lineWidth = 2; ctx.setLineDash([10, 12]); ctx.stroke(); ctx.setLineDash([])
  for (const [x, y, r] of [[100,100,70],[1050,600,85],[580,100,48],[610,640,55],[375,125,34],[820,590,42]] as number[][]) {
    ctx.fillStyle = 'rgba(13,52,55,.32)'; ctx.beginPath(); ctx.ellipse(x,y,r,r*.38,0,0,Math.PI*2); ctx.fill()
    for (let j = 0; j < 5; j++) { ctx.fillStyle = j % 2 ? '#37756c' : '#30655e'; ctx.beginPath(); ctx.arc(x + Math.cos(j*2.4)*r*.62, y + Math.sin(j*2.4)*r*.3, 10+(j%3)*3, 0, Math.PI*2); ctx.fill() }
  }
  ctx.fillStyle = 'rgba(106,173,234,.10)'; ctx.beginPath(); ctx.arc(145, 570, 135, 0, Math.PI*2); ctx.fill()
  ctx.fillStyle = 'rgba(245,154,122,.10)'; ctx.beginPath(); ctx.arc(1060, 145, 135, 0, Math.PI*2); ctx.fill()
  text(localTeam === 0 ? '我方學園' : '對手學園', 145, 690, 16, localTeam === 0 ? '#a8e0e2' : '#ffcab7')
  text(localTeam === 1 ? '我方學園' : '對手學園', 1055, 34, 16, localTeam === 1 ? '#a8e0e2' : '#ffcab7')
}
function drawFlag() {
  ctx.save(); ctx.translate(600, 360)
  ctx.strokeStyle = 'rgba(250,226,167,.56)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0,0,54,0,Math.PI*2); ctx.stroke()
  ctx.strokeStyle = 'rgba(250,226,167,.24)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0,0,69,0,Math.PI*2); ctx.stroke()
  rr(-20,-19,40,38,10,'#d8b671'); text('✦',0,1,22,'#24393c')
  ctx.strokeStyle = game?.flagOwner === 0 ? '#77d8d5' : game?.flagOwner === 1 ? '#fb9b83' : '#f8d58d'
  ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0,0,61,-Math.PI/2,-Math.PI/2 + (game?.flagProgress ?? 0)/90*Math.PI*2); ctx.stroke()
  ctx.restore()
  text('中央旗台', 600, 445, 16, '#fff0c9')
}
function drawResources() {
  if (!game) return
  for (const n of game.resources) {
    if (n.amount <= 0) continue
    const c = colors[n.kind]
    ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); ctx.ellipse(n.x,n.y+18,26,10,0,0,Math.PI*2); ctx.fill()
    ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(n.x-18,n.y-19,36,34,9); ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2; ctx.stroke()
    text(names[n.kind],n.x,n.y-2,17,'#243246')
    rr(n.x-19,n.y+22,38,4,2,'#1b2a38'); rr(n.x-19,n.y+22,38*n.amount/n.maxAmount,4,2,c)
  }
}
function drawBuilding(b: Building) {
  const color = b.team === localTeam ? game!.profile(localTeam).color : '#f39b82'
  const base = b.kind === 'base', w = base ? 74 : 58, h = base ? 58 : 47
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(b.x,b.y+23,w*.68,16,0,0,Math.PI*2); ctx.fill()
  rr(b.x-w/2,b.y-h/2,w,h,10,b.team === localTeam ? '#315767' : '#694c52')
  rr(b.x-w/2+5,b.y-h/2+5,w-10,13,5,color)
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(b.x-w/2-7,b.y-h/2+6); ctx.lineTo(b.x,b.y-h/2-20); ctx.lineTo(b.x+w/2+7,b.y-h/2+6); ctx.closePath(); ctx.fill()
  text(base ? '★' : '⌂',b.x,b.y+6,base ? 25 : 22,'#e8f3e8')
  health(b.x,b.y+h/2+8,w,b.hp,b.maxHp,b.team)
  if (game?.selected.has(b.id)) { ctx.strokeStyle = '#fff1a7'; ctx.lineWidth = 2; ctx.strokeRect(b.x-w/2-6,b.y-h/2-22,w+12,h+35) }
}
function drawUnit(u: Unit) {
  const color = u.team === localTeam ? game!.profile(localTeam).color : '#f39b82'
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(u.x,u.y+11,15,7,0,0,Math.PI*2); ctx.fill()
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(u.x,u.y,13,0,Math.PI*2); ctx.fill()
  ctx.strokeStyle = '#f7f2db'; ctx.lineWidth = 2; ctx.stroke()
  text(u.kind === 'builder' ? '◆' : u.kind === 'champion' ? '✦' : '•',u.x,u.y,15,'#193444')
  health(u.x,u.y-23,28,u.hp,u.maxHp,u.team)
  if (game?.selected.has(u.id)) { ctx.strokeStyle = '#fff1a7'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(u.x,u.y,18,0,Math.PI*2); ctx.stroke() }
  if (u.harvestId) { ctx.fillStyle = '#fcecae'; ctx.beginPath(); ctx.arc(u.x+11,u.y-12,3,0,Math.PI*2); ctx.fill() }
}
function drawMiniMap() {
  if (!game) return
  const x=986,y=568,w=190,h=128
  rr(x,y,w,h,8,'rgba(10,28,36,.83)')
  ctx.strokeStyle = 'rgba(209,234,220,.3)'; ctx.strokeRect(x+7,y+7,w-14,h-14)
  for (const u of game.units) { ctx.fillStyle = u.team === localTeam ? '#79d7dc' : '#ff9d86'; ctx.fillRect(x+7+u.x/WORLD.width*(w-14),y+7+u.y/WORLD.height*(h-14),3,3) }
  for (const b of game.buildings) { ctx.fillStyle = b.team === localTeam ? '#79d7dc' : '#ff9d86'; ctx.fillRect(x+7+b.x/WORLD.width*(w-14)-2,y+7+b.y/WORLD.height*(h-14)-2,6,6) }
  text('地圖',x+22,y+16,11,'#c1d6d0','left')
}
function render() {
  drawMap(); drawFlag(); drawResources()
  if (game) { game.buildings.forEach(drawBuilding); game.units.forEach(drawUnit); drawMiniMap() }
  if (dragStart && dragNow) { ctx.strokeStyle = '#fff0a2'; ctx.lineWidth = 2; ctx.setLineDash([7,5]); ctx.strokeRect(dragStart.x,dragStart.y,dragNow.x-dragStart.x,dragNow.y-dragStart.y); ctx.setLineDash([]) }
  if (game?.winner !== null && game?.winner !== undefined) { rr(367,287,466,146,16,'rgba(12,27,37,.88)'); text(game.winner === localTeam ? '學園榮耀，屬於你！' : '本局結束，再接再厲！',600,342,30,'#fff2c3'); text('按右側「單機對戰」再挑戰一次',600,389,16,'#b9d3d4') }
}
function loop(time: number) {
  const dt = lastTime ? Math.min(.25,(time-lastTime)/1000) : 0
  lastTime = time
  if (game && game.winner === null && !paused && network?.role !== 'guest') {
    accumulator += dt
    let steps = 0
    while (accumulator >= .05 && steps < 5) { game.update(.05); accumulator -= .05; steps++ }
    if (network?.role === 'host' && network.connected && (game.tick % 2 === 0 || game.winner !== null) && game.tick !== lastSentTick) {
      network.send({ type: 'snapshot', state: game.snapshot() }); lastSentTick = game.tick
    }
    if (time-lastHud > 150) { updateHud(); lastHud = time }
  }
  render()
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
