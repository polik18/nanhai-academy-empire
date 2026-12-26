import { DurableObject } from 'cloudflare:workers'
import { BUILDING, diffCheckpoint, FACTIONS, MAPS, RTSGame, TECHNOLOGIES, UNIT } from '../../../src/v2/sim.ts'
import { CEASEFIRE_PROPOSAL_TIMEOUT_MS, ceasefireProposalAfterMemberLeft, ceasefireProposalExpired, createCeasefireProposal, normalizeCeasefireDuration, voteCeasefire } from '../../../src/v2/ceasefire.ts'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const MAX_ROOMS = 64
const MAX_ACTIVE_GAMES = 8
const EMPTY_ROOM_TTL = 15 * 60 * 1000
const STEP = 0.05
const SNAPSHOT_INTERVAL = 150

function send(socket, packet) {
  if (!socket || socket.readyState !== WebSocket.OPEN) return false
  try { socket.send(JSON.stringify(packet)); return true } catch { return false }
}

function randomCode(rooms) {
  for (let attempt = 0; attempt < 32; attempt++) {
    const bytes = crypto.getRandomValues(new Uint8Array(6))
    const code = [...bytes].map(byte => ALPHABET[byte & 31]).join('')
    if (!rooms.has(code)) return code
  }
  throw new Error('房間代碼暫時無法建立')
}

function token() {
  return [...crypto.getRandomValues(new Uint8Array(32))].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

function clientId(value) {
  return typeof value === 'string' && /^[a-f0-9-]{36}$/i.test(value) ? value : crypto.randomUUID()
}

// 23 項：帶 code 的錯誤，讓客戶端能區分「房間已結束」「重複加入」與一般失敗。
function codedError(message, code) {
  const error = new Error(message)
  error.code = code
  return error
}

function alliancesFor(mode, capacity) {
  if (mode === '2v2' && capacity === 4) return [0, 1, 1, 0]
  if (mode === '3v3' && capacity === 6) return [0, 0, 0, 1, 1, 1]
  if (mode === '4v4' && capacity === 8) return [0, 0, 0, 0, 1, 1, 1, 1]
  return Array.from({ length: capacity }, (_, team) => team)
}

export class AuthorityLobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.ctx = ctx
    this.rooms = new Map()
    this.sessions = new WeakMap()
    this.visitorSessions = new WeakMap()
    this.rates = new WeakMap()
    this.tickTimer = null
    this.lastTickAt = 0
  }

  async fetch(request) {
    const url = new URL(request.url)
    if (url.pathname === '/authority/invites') return this.invitesRequest(request)
    if (url.pathname === '/authority/health') {
      const rooms = [...this.rooms.values()]
      const seats = rooms.flatMap(room => [...room.seats.values()])
      return Response.json({ ok: true, rooms: rooms.length, activeGames: rooms.filter(room => room.started && room.game?.winner === null && !room.game?.draw).length, connectedPlayers: seats.filter(seat => seat.socket?.readyState === WebSocket.OPEN).length })
    }
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Expected a WebSocket connection', { status: 426 })
    const origin = request.headers.get('Origin')
    const allowedOrigin = this.env.ALLOWED_ORIGIN || 'https://polik18.github.io'
    if (origin && origin !== allowedOrigin && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return new Response('Origin is not allowed', { status: 403 })

    const pair = new WebSocketPair()
    const client = pair[0]
    const server = pair[1]
    server.accept()
    this.rates.set(server, { messages: 0, windowStart: Date.now() })
    server.addEventListener('message', event => { void this.onMessage(server, event.data) })
    server.addEventListener('close', () => this.drop(server))
    server.addEventListener('error', () => this.drop(server))
    return new Response(null, { status: 101, webSocket: client })
  }

  async invitesRequest(request) {
    const allowedOrigin = this.env.ALLOWED_ORIGIN || 'https://polik18.github.io'
    const origin = request.headers.get('Origin') || ''
    const allowed = origin === allowedOrigin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    const headers = { 'access-control-allow-origin': allowed ? (origin || allowedOrigin) : allowedOrigin, 'access-control-allow-methods': 'GET, OPTIONS', 'cache-control': 'no-store', vary: 'Origin' }
    if (request.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers })
    if (!allowed) return Response.json({ error: 'Origin is not allowed' }, { status: 403, headers })
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers })
    const now = Date.now()
    const invites = []
    for (const room of this.rooms.values()) {
      const host = room.seats.get(0)
      const invite = room.publicInvite
      const connected = [...room.seats.values()].filter(seat => seat.socket?.readyState === WebSocket.OPEN).length
      const available = room.capacity - connected
      if (!invite || room.started || !host?.socket || available <= 0 || invite.expiresAt <= now) continue
      invites.push({ code: room.code, nickname: invite.nickname, capacity: room.capacity, players: connected, available, createdAt: invite.createdAt, expiresAt: invite.expiresAt })
    }
    invites.sort((a, b) => a.createdAt - b.createdAt)
    return Response.json({ invites }, { headers: { ...headers, 'content-type': 'application/json; charset=utf-8' } })
  }

  connected(room) { return [...room.seats.values()].filter(seat => seat.socket?.readyState === WebSocket.OPEN).length }

  broadcastLobby(room) {
    const state = { type: 'room-status', capacity: room.capacity, mode: room.mode, nuclearEraEnabled: room.nuclearEraEnabled === true, connected: this.connected(room), started: room.started, players: [...room.seats.values()].map(seat => ({ team: seat.team, connected: Boolean(seat.socket && seat.socket.readyState === WebSocket.OPEN), ready: seat.ready, faction: seat.faction, latency: seat.latency, inConversation: seat.inConversation === true })) }
    for (const seat of room.seats.values()) send(seat.socket, state)
  }

  snapshot(room, seat, forceFull = false, audioEvents = []) {
    const checkpoint = room.game.checkpointFor(seat.team)
    const visibleAudioEvents = audioEvents.filter(event => {
      if (event.type === 'nuclear-global-alert') return true
      if (event.type === 'nuclear-warning') return event.team !== undefined && room.game.isAlly(seat.team, event.team)
      if (event.team === seat.team) return true
      return Number.isFinite(event.x) && Number.isFinite(event.y) && room.game.isVisible(seat.team, { x: event.x, y: event.y })
    })
    const previous = room.lastSnapshots.get(seat.team)
    if (!forceFull && previous?.hash === checkpoint.hash) {
      if (visibleAudioEvents.length) send(seat.socket, { type: 'battle-audio', roundId: room.roundId, events: visibleAudioEvents })
      return
    }
    const delta = previous && diffCheckpoint(previous, checkpoint)
    if (!forceFull && delta && room.snapshotNumber % 40 !== 0) send(seat.socket, { type: 'snapshot-delta', roundId: room.roundId, delta, audioEvents: visibleAudioEvents })
    else send(seat.socket, { type: 'snapshot', roundId: room.roundId, state: checkpoint, audioEvents: visibleAudioEvents })
    room.lastSnapshots.set(seat.team, checkpoint)
  }

  refreshTimer() {
    const active = [...this.rooms.values()].some(room => room.started && room.game && ((room.game.winner === null && !room.game.draw) || (!room.finalSnapshotSent && this.connected(room) > 0)))
    if (active && !this.tickTimer) {
      this.lastTickAt = Date.now()
      this.tickTimer = setInterval(() => this.tick(), STEP * 1000)
    } else if (!active && this.tickTimer) {
      clearInterval(this.tickTimer)
      this.tickTimer = null
    }
  }

  tick() {
    const now = Date.now()
    const elapsed = Math.min(0.5, Math.max(STEP, (now - this.lastTickAt) / 1000))
    this.lastTickAt = now
    const steps = Math.max(1, Math.min(10, Math.ceil(elapsed / STEP)))
    const dt = elapsed / steps
    for (const [code, room] of this.rooms) {
      if (!this.connected(room) && now - room.lastActivity > EMPTY_ROOM_TTL) { this.rooms.delete(code); continue }
      if (!room.started || !room.game) continue
      // 26 項：停戰提議 30 秒無人回覆即自動撤回。
      if (room.ceasefireProposal && ceasefireProposalExpired(room.ceasefireProposal, now, CEASEFIRE_PROPOSAL_TIMEOUT_MS)) this.cancelCeasefireProposal(room, '停戰提議逾時；戰局繼續。')
      const finished = room.game.winner !== null || room.game.draw
      if (!finished && !this.connected(room)) continue
      let drainedEvents = []
      if (!finished) {
        for (let i = 0; i < steps; i++) room.game.update(dt)
        drainedEvents = room.game.drainEvents()
        room.pendingAudioEvents.push(...drainedEvents.filter(event => ['work', 'shot', 'hit', 'blast', 'hoof', 'recycle', 'air-raid', 'air-raid-clear', 'nuclear-warning', 'nuclear-global-alert', 'nuclear-explosion'].includes(event.type)))
      }
      const remainingCountdowns = finished ? [] : room.game.units.filter(unit => unit.type === 'b2' && unit.nuclearCountdown !== undefined && unit.nuclearCountdown > 0).map(unit => unit.nuclearCountdown)
      if (remainingCountdowns.length) {
        if (drainedEvents.some(event => event.type === 'nuclear-global-alert')) { room.globalNuclearAlertActive = true; room.lastGlobalNuclearAlertAt = now }
        else if (!room.globalNuclearAlertActive || now - room.lastGlobalNuclearAlertAt >= 1000) {
          room.pendingAudioEvents.push({ type: 'nuclear-global-alert', countdownSeconds: Math.ceil(Math.min(...remainingCountdowns)), message: '全圖核警報：B-2 核打擊倒數，落點情報未公開。' })
          room.globalNuclearAlertActive = true
          room.lastGlobalNuclearAlertAt = now
        }
      } else if (room.globalNuclearAlertActive) {
        room.pendingAudioEvents.push({ type: 'nuclear-global-alert', countdownSeconds: 0 })
        room.globalNuclearAlertActive = false
        room.lastGlobalNuclearAlertAt = 0
      }
      if (now - room.lastSnapshot < SNAPSHOT_INTERVAL) continue
      room.lastSnapshot = now
      room.snapshotNumber++
      const audioEvents = room.pendingAudioEvents.splice(0)
      for (const seat of room.seats.values()) if (seat.socket) this.snapshot(room, seat, finished, audioEvents)
      if (finished) room.finalSnapshotSent = true
    }
    this.refreshTimer()
  }

  // 26 項「多人一致停戰」：權威伺服器是唯一能把提議變成停戰的一方（與 Node 權威伺服器相同邏輯）。
  connectedTeams(room) { return [...room.seats.values()].filter(seat => seat.socket?.readyState === WebSocket.OPEN).map(seat => seat.team).sort((a, b) => a - b) }

  broadcastCeasefire(room, packet) {
    for (const seat of room.seats.values()) if (seat.socket) send(seat.socket, packet)
  }

  ceasefireProposalPacket(room) {
    const proposal = room.ceasefireProposal
    return { type: 'ceasefire-proposal', proposalId: proposal.id, roundId: room.roundId, proposer: proposal.proposer, durationSeconds: proposal.durationSeconds, votes: [...proposal.votes], total: proposal.electorate.length, electorate: [...proposal.electorate] }
  }

  openCeasefireProposal(room, socket, proposer, durationSeconds, clientProposalId) {
    const electorate = this.connectedTeams(room)
    if (electorate.length < 2 || !electorate.includes(proposer)) {
      send(socket, { type: 'ceasefire-cancel', proposalId: clientProposalId, roundId: room.roundId, message: '停戰需要至少兩名仍在局內的真人玩家。' })
      return false
    }
    const made = createCeasefireProposal({ id: `${room.roundId}-${Date.now()}-${Math.random().toString(36).slice(2)}`, roundId: room.roundId, proposer, durationSeconds, electorate })
    if (!made.ok) {
      send(socket, { type: 'ceasefire-cancel', proposalId: clientProposalId, roundId: room.roundId, message: made.message })
      return false
    }
    room.ceasefireProposal = made.proposal
    this.broadcastCeasefire(room, this.ceasefireProposalPacket(room))
    return true
  }

  cancelCeasefireProposal(room, message) {
    const proposal = room.ceasefireProposal
    if (!proposal) return
    room.ceasefireProposal = null
    this.broadcastCeasefire(room, { type: 'ceasefire-cancel', proposalId: proposal.id, roundId: room.roundId, message })
  }

  activateCeasefire(room) {
    const proposal = room.ceasefireProposal
    if (!proposal || !room.game) return
    if (!room.game.startCeasefire(proposal.proposer, proposal.durationSeconds)) { room.ceasefireProposal = null; return }
    const state = room.game.ceasefireState()
    room.ceasefireProposal = null
    this.broadcastCeasefire(room, { type: 'ceasefire-started', proposalId: proposal.id, roundId: room.roundId, proposer: proposal.proposer, durationSeconds: proposal.durationSeconds, startTick: state.startTick, endTick: state.endTick })
  }

  aiTeams(room) { return [...room.seats.values()].filter(seat => !seat.socket).map(seat => seat.team) }

  drop(socket) {
    // v1.813（A-22）：洽談訪客離開只通知房主，不動房間與席位。
    const visitor = this.visitorSessions.get(socket)
    if (visitor) {
      this.visitorSessions.delete(socket)
      const room = this.rooms.get(visitor.code)
      if (room?.visitorSocket === socket) {
        room.visitorSocket = null
        room.visitorId = null
        const hostSeat = room.seats.get(0)
        if (hostSeat?.socket) send(hostSeat.socket, { type: 'pre-join-chat-left', visitorId: visitor.visitorId })
      }
      return
    }
    const session = this.sessions.get(socket)
    if (!session) return
    this.sessions.delete(socket)
    const room = this.rooms.get(session.code)
    if (!room) return
    const seat = room.seats.get(session.team)
    if (seat?.socket === socket) {
      seat.socket = null
      if (!room.started) seat.ready = false
      // v1.813（A-22）：房主離線，洽談中的訪客收到明確的結束通知。
      if (session.team === 0 && room.visitorSocket) {
        send(room.visitorSocket, { type: 'pre-join-chat-ended', message: '房主已離開，洽談已結束。' })
        const visitorSocket = room.visitorSocket
        room.visitorSocket = null
        room.visitorId = null
        try { visitorSocket.close(1000, '房主已離開') } catch {}
      }
      // 26 項：選民離線，進行中的停戰提議作廢（已生效的停戰不受影響）。
      if (room.started && room.ceasefireProposal && ceasefireProposalAfterMemberLeft(room.ceasefireProposal, session.team)) this.cancelCeasefireProposal(room, '有玩家離線，停戰提議已取消；已生效的停戰不受影響。')
      if (room.started && room.game) room.game.setAiTeams(this.aiTeams(room))
      for (const other of room.seats.values()) if (other.socket && other.team !== session.team) send(other.socket, { type: 'peer-left', peerId: `p${session.team}`, team: session.team })
    }
    this.broadcastLobby(room)
    this.refreshTimer()
  }

  acceptSeat(socket, room, seat, creator = false) {
    room.lastActivity = Date.now()
    seat.socket = socket
    seat.lastSeen = Date.now()
    this.sessions.set(socket, { code: room.code, team: seat.team })
    send(socket, { type: creator ? 'created' : 'joined', code: room.code, capacity: room.capacity, team: seat.team, peerId: `p${seat.team}`, clientId: seat.clientId, reconnectToken: seat.reconnectToken, authoritative: true })
    for (const other of room.seats.values()) if (other.socket && other.team !== seat.team) send(other.socket, { type: 'peer-joined', peerId: `p${seat.team}`, team: seat.team })
    if (room.started && room.game) {
      room.game.setAiTeams(this.aiTeams(room))
      const checkpoint = room.game.checkpointFor(seat.team)
      room.lastSnapshots.set(seat.team, checkpoint)
      send(socket, { type: 'start', roundId: room.roundId, state: checkpoint })
    }
    this.broadcastLobby(room)
    this.refreshTimer()
  }

  createRoom(socket, packet) {
    if (this.rooms.size >= MAX_ROOMS) throw new Error('目前房間數量已滿，請稍後再試')
    const capacity = [2, 4, 6, 8].includes(packet.capacity) ? packet.capacity : 2
    const mode = ['2v2', '3v3', '4v4'].includes(packet.mode) ? packet.mode : 'ffa'
    if ((mode === '2v2' && capacity !== 4) || (mode === '3v3' && capacity !== 6) || (mode === '4v4' && capacity !== 8)) throw new Error('隊伍模式與房間席位不符')
    if (typeof packet.faction !== 'string' || !(packet.faction in FACTIONS)) throw new Error('勢力設定無效')
    if (typeof packet.map !== 'string' || !(packet.map in MAPS)) throw new Error('地圖設定無效')
    const code = randomCode(this.rooms)
    const id = clientId(packet.clientId)
    const seats = new Map()
    for (let team = 0; team < capacity; team++) seats.set(team, { team, socket: null, clientId: team === 0 ? id : null, reconnectToken: team === 0 ? token() : null, faction: team === 0 ? packet.faction : 'jianguo', ready: false, latency: null, lastSeen: Date.now() })
    const room = { code, capacity, mode, map: packet.map, hostFaction: packet.faction, nuclearEraEnabled: packet.nuclearEraEnabled === true, seats, game: null, started: false, roundId: 0, ceasefireProposal: null, publicInvite: null, created: Date.now(), lastActivity: Date.now(), lastSnapshot: 0, snapshotNumber: 0, lastSnapshots: new Map(), pendingAudioEvents: [], globalNuclearAlertActive: false, lastGlobalNuclearAlertAt: 0 }
    this.rooms.set(code, room)
    this.acceptSeat(socket, room, seats.get(0), true)
  }

  joinRoom(socket, packet) {
    const code = typeof packet.code === 'string' ? packet.code.toUpperCase().trim() : ''
    const room = this.rooms.get(code)
    if (!room) throw codedError('房間不存在或已結束', 'room-ended')
    const id = clientId(packet.clientId)
    // 23 項：席位重回必須憑 reconnectToken（與 Node 權威伺服器相同規則）。
    const tokenSeat = typeof packet.reconnectToken === 'string' ? [...room.seats.values()].find(candidate => candidate.reconnectToken === packet.reconnectToken) : null
    if (tokenSeat?.socket) throw codedError('此席位仍在連線中，請勿重複加入。', 'duplicate-seat')
    let seat = tokenSeat ?? null
    if (!seat) {
      if ([...room.seats.values()].some(candidate => candidate.clientId && candidate.clientId === id)) throw new Error('房間已滿')
      seat = [...room.seats.values()].find(candidate => !candidate.socket && !candidate.clientId)
    }
    if (!seat) throw new Error('房間已滿')
    if (typeof packet.faction === 'string' && packet.faction in FACTIONS) seat.faction = packet.faction
    seat.ready = false
    seat.clientId = id
    if (!seat.reconnectToken) seat.reconnectToken = token()
    this.acceptSeat(socket, room, seat)
  }

  startRoom(socket, room, packet) {
    const session = this.sessions.get(socket)
    if (!session || session.team !== 0 || room.started) return
    const active = [...this.rooms.values()].filter(candidate => candidate.started && candidate.game?.winner === null && !candidate.game?.draw).length
    if (active >= MAX_ACTIVE_GAMES) { send(socket, { type: 'error', message: '目前對戰伺服器已滿，請稍後再試' }); return }
    if (packet.map !== room.map || packet.mode !== room.mode) { send(socket, { type: 'error', message: '房間地圖或隊伍設定不一致' }); return }
    if ([...room.seats.values()].some(seat => seat.socket?.readyState === WebSocket.OPEN && !seat.ready)) { send(socket, { type: 'error', message: '所有已連線玩家都要先準備才能開戰' }); return }
    const factions = [...room.seats.values()].map(seat => seat.faction)
    if ((packet.nuclearEraEnabled === true) !== room.nuclearEraEnabled) { send(socket, { type: 'error', message: '房間核能時代規則不一致，請重新同步設定' }); return }
    const game = new RTSGame(factions[0], factions[1] ?? 'jianguo', false, room.capacity, [], alliancesFor(room.mode, room.capacity), room.map, 'standard', room.nuclearEraEnabled)
    factions.forEach((faction, team) => game.setFaction(team, faction))
    room.game = game
    room.started = true
    room.publicInvite = null
    // 23 項：每開一局回合 ID 加一（與 Node 權威伺服器相同）。
    room.roundId++
    game.setAiTeams(this.aiTeams(room))
    game.enableReplayRecording()
    for (const seat of room.seats.values()) if (seat.socket) {
      const checkpoint = game.checkpointFor(seat.team)
      room.lastSnapshots.set(seat.team, checkpoint)
      send(seat.socket, { type: 'start', roundId: room.roundId, state: checkpoint })
    }
    this.broadcastLobby(room)
    this.refreshTimer()
  }

  applyAction(room, team, value) {
    const game = room.game
    if (!game || !value || typeof value !== 'object' || typeof value.kind !== 'string') return false
    if (value.kind === 'command' && Number.isFinite(value.x) && Number.isFinite(value.y) && Array.isArray(value.ids) && value.ids.length <= 200) {
      game.command(value.x, value.y, team, value.ids.filter(Number.isInteger), value.mode === 'attack-move' ? 'attack-move' : value.mode === 'patrol' ? 'patrol' : value.mode === 'guard' ? 'guard' : 'move')
      return true
    }
    if (value.kind === 'train' && typeof value.unit === 'string' && value.unit in UNIT) return game.train(value.unit, team)
    if (value.kind === 'cancel-training' && Number.isInteger(value.producerId) && Number.isInteger(value.queueIndex)) return game.cancelTraining(value.producerId, value.queueIndex, team)
    if (value.kind === 'advance') return game.advance(team)
    if (value.kind === 'research' && typeof value.tech === 'string' && value.tech in TECHNOLOGIES) return game.research(value.tech, team)
    if (value.kind === 'cancel-research') return game.cancelResearch(team)
    if (value.kind === 'trade' && ['food-metal','wood-energy','metal-food','metal-wood','food-wood'].includes(value.deal)) return game.trade(value.deal, team)
    if (value.kind === 'build' && typeof value.building === 'string' && value.building in BUILDING && Number.isFinite(value.x) && Number.isFinite(value.y) && Array.isArray(value.ids) && value.ids.length <= 200) return game.build(value.building, value.x, value.y, team, value.ids.filter(Number.isInteger))
    if (value.kind === 'surrender') return game.surrender(team)
    return false
  }

  async onMessage(socket, raw) {
    try {
      const now = Date.now()
      const rate = this.rates.get(socket) || { messages: 0, windowStart: now }
      if (now - rate.windowStart >= 1000) { rate.messages = 0; rate.windowStart = now }
      if (++rate.messages > 50) { socket.close(1008, 'message rate exceeded'); return }
      this.rates.set(socket, rate)
      if (typeof raw !== 'string' || new TextEncoder().encode(raw).byteLength > 64 * 1024) { send(socket, { type: 'error', message: '訊息過大或格式錯誤' }); return }
      const packet = JSON.parse(raw)
      if (!packet || typeof packet !== 'object' || typeof packet.type !== 'string') return
      if (packet.type === 'create') { if (!this.sessions.has(socket)) this.createRoom(socket, packet); return }
      if (packet.type === 'join') { if (!this.sessions.has(socket)) this.joinRoom(socket, packet); return }
      // v1.813（A-22）：加入前洽談。訪客經權威訊號與房主對話，不佔席位、
      // 不計入房間人數；一間房同時只接受一位洽談訪客。
      if (packet.type === 'pre-join-chat' || packet.type === 'pre-join-chat-end') {
        const cleanNickname = typeof packet.nickname === 'string' ? packet.nickname.replace(/[<>]/g, '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16) || '玩家' : '玩家'
        const cleanText = typeof packet.text === 'string' ? packet.text.trim().slice(0, 240) : ''
        const cleanMessageId = typeof packet.messageId === 'string' && packet.messageId.length >= 1 && packet.messageId.length <= 128 ? packet.messageId : ''
        const visitorSession = this.visitorSessions.get(socket)
        if (visitorSession) {
          const room = this.rooms.get(visitorSession.code)
          const hostSeat = room?.seats.get(0)
          if (packet.type === 'pre-join-chat' && room && hostSeat?.socket && cleanText && cleanMessageId) send(hostSeat.socket, { type: 'pre-join-chat', visitorId: visitorSession.visitorId, nickname: visitorSession.nickname, text: cleanText, messageId: cleanMessageId })
          return
        }
        const hostSession = this.sessions.get(socket)
        if (hostSession && hostSession.team === 0) {
          const room = this.rooms.get(hostSession.code)
          if (!room) return
          const visitorSocket = room.visitorSocket
          if (!visitorSocket) return
          if (packet.type === 'pre-join-chat-end') {
            send(visitorSocket, { type: 'pre-join-chat-ended', message: typeof packet.message === 'string' && packet.message.trim() ? packet.message.trim().slice(0, 120) : '房主已結束洽談。' })
            room.visitorSocket = null
            room.visitorId = null
            try { visitorSocket.close(1000, '房主已結束洽談') } catch {}
            return
          }
          if (cleanText && cleanMessageId) send(visitorSocket, { type: 'pre-join-chat', visitorId: room.visitorId, nickname: cleanNickname, text: cleanText, messageId: cleanMessageId, fromHost: true })
          return
        }
        if (hostSession) return
        // 尚未註冊的連線：第一則 pre-join-chat 是開洽談（須帶房號），不是訊息。
        const code = typeof packet.code === 'string' ? packet.code.toUpperCase().trim() : ''
        const room = this.rooms.get(code)
        const hostSeat = room?.seats.get(0)
        if (!room || !hostSeat?.socket) { send(socket, { type: 'error', message: '房間不存在或房主已離開' }); return }
        if (room.started) { send(socket, { type: 'error', message: '戰局已開始，無法洽談' }); return }
        if (room.visitorSocket) { send(socket, { type: 'error', message: '房主正在與另一位玩家洽談，請稍後再試' }); return }
        const visitorId = `v${(room.visitorSeq || 0) + 1}`
        room.visitorSeq = (room.visitorSeq || 0) + 1
        room.visitorSocket = socket
        room.visitorId = visitorId
        this.visitorSessions.set(socket, { code, visitorId, nickname: cleanNickname })
        send(socket, { type: 'pre-join-chat-opened', visitorId, code })
        send(hostSeat.socket, { type: 'pre-join-chat-started', visitorId, nickname: cleanNickname })
        return
      }
      const session = this.sessions.get(socket)
      if (!session) return
      const room = this.rooms.get(session.code)
      const seat = room?.seats.get(session.team)
      if (!room || !seat || seat.socket !== socket) return
      room.lastActivity = now
      if (packet.type === 'conversation' && !room.started && typeof packet.active === 'boolean') {
        // v1.813（A-22）：入房後洽談狀態（尚未接受應戰）同步給房主，
        // 房主名單才能把洽談者與一般等待準備的玩家區分開。
        seat.inConversation = packet.active
        this.broadcastLobby(room)
        return
      }
      if (packet.type === 'publish-invite' || packet.type === 'unpublish-invite') {
        if (session.team !== 0) { send(socket, { type: 'invite-status', ok: false, message: '只有房主可以管理公開邀請' }); return }
        if (room.started) { room.publicInvite = null; send(socket, { type: 'invite-status', ok: false, published: false, message: '戰局已開始，公開邀請已自動下架' }); return }
        if (packet.type === 'unpublish-invite') {
          room.publicInvite = null
          send(socket, { type: 'invite-status', ok: true, published: false, message: '公開邀請已取消' })
          return
        }
        const connected = [...room.seats.values()].filter(candidate => candidate.socket?.readyState === WebSocket.OPEN).length
        if (connected >= room.capacity) { send(socket, { type: 'invite-status', ok: false, published: false, message: '房間已滿，無法公開邀請' }); return }
        const nickname = typeof packet.nickname === 'string' ? packet.nickname.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24) || '匿名房主' : '匿名房主'
        room.publicInvite = { nickname, createdAt: now, expiresAt: now + 30 * 60 * 1000 }
        send(socket, { type: 'invite-status', ok: true, published: true, expiresAt: room.publicInvite.expiresAt, message: '公開邀請已上架，30 分鐘後自動失效' })
        return
      }
      if (packet.type === 'hello' && !room.started && typeof packet.faction === 'string' && packet.faction in FACTIONS) {
        seat.faction = packet.faction
        seat.ready = false
        send(socket, { type: 'hello-accepted', team: seat.team })
        this.broadcastLobby(room)
      } else if (packet.type === 'room-rules' && !room.started && session.team === 0 && typeof packet.nuclearEraEnabled === 'boolean') {
        room.nuclearEraEnabled = packet.nuclearEraEnabled
        for (const candidate of room.seats.values()) if (candidate.socket) candidate.ready = false
        this.broadcastLobby(room)
      } else if (packet.type === 'ready' && !room.started && typeof packet.ready === 'boolean') {
        seat.ready = packet.ready
        this.broadcastLobby(room)
      } else if (packet.type === 'start') this.startRoom(socket, room, packet)
      else if (packet.type === 'resync' && room.started && room.game) this.snapshot(room, seat, true)
      else if (packet.type === 'export-replay' && room.started && room.game) {
        const replay = room.game.replayData()
        send(socket, { type: 'replay-data', requestId: typeof packet.requestId === 'string' ? packet.requestId : undefined, replay, message: replay ? undefined : room.game.replayRecordingOverflowed ? '重播命令超過儲存上限，這場多人重播無法下載' : '目前無法匯出這場多人重播' })
      }
      else if (packet.type === 'action' && room.started) {
      const requestId = typeof packet.requestId === 'string' ? packet.requestId : undefined
      const action = packet.action
      const commandWarning = action?.kind === 'command' && Number.isFinite(action.x) && Number.isFinite(action.y) && Array.isArray(action.ids)
        ? room.game?.commandAirAttackWarning(action.x, action.y, seat.team, action.ids.filter(Number.isInteger))
        : undefined
      const failureMessage = action?.kind === 'train' && typeof action.unit === 'string' && action.unit in UNIT
        ? room.game?.trainFailureReason(action.unit, seat.team)
        : action?.kind === 'build' && typeof action.building === 'string' && action.building in BUILDING && Number.isFinite(action.x) && Number.isFinite(action.y) && Array.isArray(action.ids) && action.ids.length <= 200
          ? room.game?.buildFailureReason(action.building, action.x, action.y, seat.team, action.ids.filter(Number.isInteger))
        : undefined
        if (this.applyAction(room, seat.team, packet.action)) {
        // 26 項：投降者不再是「仍在局內」的選民，進行中的停戰提議作廢。
        if (action?.kind === 'surrender' && room.ceasefireProposal && ceasefireProposalAfterMemberLeft(room.ceasefireProposal, seat.team)) this.cancelCeasefireProposal(room, '有玩家投降，停戰提議已取消；已生效的停戰不受影響。')
        send(socket, { type: 'action-accepted', roundId: room.roundId, requestId, ...(commandWarning ? { message: commandWarning } : {}) })
          this.snapshot(room, seat, true)
      } else send(socket, { type: 'error', roundId: room.roundId, requestId, message: failureMessage || '操作未成功：請確認資源、時代、建築與人口條件' })
      } else if (packet.type === 'chat' && typeof packet.text === 'string') {
        const members = [...room.seats.values()].filter(member => member.socket?.readyState === WebSocket.OPEN)
        const chat = { type: 'chat', messageId: typeof packet.messageId === 'string' ? packet.messageId.slice(0, 128) : undefined, team: seat.team, recipientCount: members.filter(member => member.team !== seat.team).length, nickname: String(packet.nickname || `玩家 ${seat.team + 1}`).slice(0, 16), text: packet.text.trim().slice(0, 240) }
        if (chat.text) for (const member of members) send(member.socket, chat)
      } else if (packet.type === 'chat-ack' && typeof packet.messageId === 'string' && packet.messageId.length <= 128) {
        const ack = { type: 'chat-ack', messageId: packet.messageId, team: seat.team }
        for (const member of room.seats.values()) if (member.socket?.readyState === WebSocket.OPEN) send(member.socket, ack)
      } else if (packet.type === 'ceasefire-propose' && room.started && room.game && typeof packet.proposalId === 'string') {
        // 26 項：只有權威伺服器能開案；提議者更改秒數時舊案作廢、開新案（全員重新投票）。
        const durationSeconds = normalizeCeasefireDuration(packet.durationSeconds)
        if (room.game.winner !== null || room.game.draw) send(socket, { type: 'ceasefire-cancel', proposalId: packet.proposalId, roundId: room.roundId, message: '戰局已結束，無法提議停戰。' })
        else if (room.game.isCeasefireActive()) send(socket, { type: 'ceasefire-cancel', proposalId: packet.proposalId, roundId: room.roundId, message: '停戰進行中，無法再提議停戰。' })
        else if (room.ceasefireProposal && room.ceasefireProposal.proposer === seat.team) {
          this.cancelCeasefireProposal(room, `玩家 ${seat.team + 1} 把停戰秒數改為 ${durationSeconds} 秒，舊提議已撤回。`)
          this.openCeasefireProposal(room, socket, seat.team, durationSeconds, packet.proposalId)
        } else if (room.ceasefireProposal) send(socket, { type: 'ceasefire-cancel', proposalId: packet.proposalId, roundId: room.roundId, message: '已有停戰提議進行中，請稍後再提。' })
        else this.openCeasefireProposal(room, socket, seat.team, durationSeconds, packet.proposalId)
      } else if (packet.type === 'ceasefire-vote' && room.started && room.ceasefireProposal && packet.proposalId === room.ceasefireProposal.id && packet.roundId === room.roundId) {
        const result = voteCeasefire(room.ceasefireProposal, seat.team, packet.yes === true)
        if (result.status === 'declined') this.cancelCeasefireProposal(room, result.message)
        else if (result.status === 'unanimous') this.activateCeasefire(room)
        else this.broadcastCeasefire(room, { type: 'ceasefire-progress', proposalId: room.ceasefireProposal.id, roundId: room.roundId, votes: room.ceasefireProposal.votes.length, total: room.ceasefireProposal.electorate.length })
      } else if (packet.type === 'ceasefire-withdraw' && room.started && room.ceasefireProposal && packet.proposalId === room.ceasefireProposal.id && packet.roundId === room.roundId && room.ceasefireProposal.proposer === seat.team) {
        this.cancelCeasefireProposal(room, '提議者撤回停戰提議；戰局繼續。')
      } else if (packet.type === 'ping') send(socket, { type: 'pong', nonce: packet.nonce, time: now })
      else if (packet.type === 'latency-report' && Number.isFinite(packet.milliseconds)) {
        seat.latency = Math.max(0, Math.min(60_000, Math.round(packet.milliseconds)))
        this.broadcastLobby(room)
      }
    } catch (error) { send(socket, { type: 'error', ...(error instanceof Error && typeof error.code === 'string' ? { code: error.code } : {}), message: error instanceof Error ? error.message : '訊息格式錯誤' }) }
  }
}
