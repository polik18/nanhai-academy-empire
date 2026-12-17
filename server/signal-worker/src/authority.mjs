import { DurableObject } from 'cloudflare:workers'
import { BUILDING, diffCheckpoint, FACTIONS, MAPS, RTSGame, TECHNOLOGIES, UNIT } from '../../../src/v2/sim.ts'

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
    this.rates = new WeakMap()
    this.tickTimer = null
    this.lastTickAt = 0
  }

  async fetch(request) {
    const url = new URL(request.url)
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

  connected(room) { return [...room.seats.values()].filter(seat => seat.socket?.readyState === WebSocket.OPEN).length }

  broadcastLobby(room) {
    const state = { type: 'room-status', capacity: room.capacity, mode: room.mode, connected: this.connected(room), started: room.started, players: [...room.seats.values()].map(seat => ({ team: seat.team, connected: Boolean(seat.socket && seat.socket.readyState === WebSocket.OPEN), ready: seat.ready, faction: seat.faction, latency: seat.latency })) }
    for (const seat of room.seats.values()) send(seat.socket, state)
  }

  snapshot(room, seat, forceFull = false) {
    const checkpoint = room.game.checkpointFor(seat.team)
    const previous = room.lastSnapshots.get(seat.team)
    if (!forceFull && previous?.hash === checkpoint.hash) return
    const delta = previous && diffCheckpoint(previous, checkpoint)
    if (!forceFull && delta && room.snapshotNumber % 40 !== 0) send(seat.socket, { type: 'snapshot-delta', delta })
    else send(seat.socket, { type: 'snapshot', state: checkpoint })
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
      const finished = room.game.winner !== null || room.game.draw
      if (!finished && !this.connected(room)) continue
      if (!finished) {
        for (let i = 0; i < steps; i++) room.game.update(dt)
        room.game.drainEvents()
      }
      if (now - room.lastSnapshot < SNAPSHOT_INTERVAL) continue
      room.lastSnapshot = now
      room.snapshotNumber++
      for (const seat of room.seats.values()) if (seat.socket) this.snapshot(room, seat, finished)
      if (finished) room.finalSnapshotSent = true
    }
    this.refreshTimer()
  }

  aiTeams(room) { return [...room.seats.values()].filter(seat => !seat.socket).map(seat => seat.team) }

  drop(socket) {
    const session = this.sessions.get(socket)
    if (!session) return
    this.sessions.delete(socket)
    const room = this.rooms.get(session.code)
    if (!room) return
    const seat = room.seats.get(session.team)
    if (seat?.socket === socket) {
      seat.socket = null
      if (!room.started) seat.ready = false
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
      send(socket, { type: 'start', state: checkpoint })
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
    const room = { code, capacity, mode, map: packet.map, hostFaction: packet.faction, seats, game: null, started: false, created: Date.now(), lastActivity: Date.now(), lastSnapshot: 0, snapshotNumber: 0, lastSnapshots: new Map() }
    this.rooms.set(code, room)
    this.acceptSeat(socket, room, seats.get(0), true)
  }

  joinRoom(socket, packet) {
    const code = typeof packet.code === 'string' ? packet.code.toUpperCase().trim() : ''
    const room = this.rooms.get(code)
    if (!room) throw new Error('房間不存在或已結束')
    const id = clientId(packet.clientId)
    let seat = typeof packet.reconnectToken === 'string' ? [...room.seats.values()].find(candidate => candidate.reconnectToken === packet.reconnectToken && !candidate.socket) : null
    if (!seat) seat = [...room.seats.values()].find(candidate => !candidate.socket && !candidate.clientId)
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
    const game = new RTSGame(factions[0], factions[1] ?? 'jianguo', false, room.capacity, [], alliancesFor(room.mode, room.capacity), room.map)
    game.disableReplayRecording()
    factions.forEach((faction, team) => game.setFaction(team, faction))
    room.game = game
    room.started = true
    game.setAiTeams(this.aiTeams(room))
    for (const seat of room.seats.values()) if (seat.socket) {
      const checkpoint = game.checkpointFor(seat.team)
      room.lastSnapshots.set(seat.team, checkpoint)
      send(seat.socket, { type: 'start', state: checkpoint })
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
    if (value.kind === 'advance') return game.advance(team)
    if (value.kind === 'research' && typeof value.tech === 'string' && value.tech in TECHNOLOGIES) return game.research(value.tech, team)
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
      const session = this.sessions.get(socket)
      if (!session) return
      const room = this.rooms.get(session.code)
      const seat = room?.seats.get(session.team)
      if (!room || !seat || seat.socket !== socket) return
      room.lastActivity = now
      if (packet.type === 'hello' && !room.started && typeof packet.faction === 'string' && packet.faction in FACTIONS) {
        seat.faction = packet.faction
        seat.ready = false
        send(socket, { type: 'hello-accepted', team: seat.team })
        this.broadcastLobby(room)
      } else if (packet.type === 'ready' && !room.started && typeof packet.ready === 'boolean') {
        seat.ready = packet.ready
        this.broadcastLobby(room)
      } else if (packet.type === 'start') this.startRoom(socket, room, packet)
      else if (packet.type === 'resync' && room.started && room.game) this.snapshot(room, seat, true)
      else if (packet.type === 'action' && room.started) {
      const requestId = typeof packet.requestId === 'string' ? packet.requestId : undefined
        if (this.applyAction(room, seat.team, packet.action)) {
        send(socket, { type: 'action-accepted', requestId })
          this.snapshot(room, seat, true)
      } else send(socket, { type: 'error', requestId, message: '操作未成功：請確認資源、時代、建築與人口條件' })
      } else if (packet.type === 'chat' && typeof packet.text === 'string') {
        const chat = { type: 'chat', team: seat.team, nickname: String(packet.nickname || `玩家 ${seat.team + 1}`).slice(0, 16), text: packet.text.trim().slice(0, 240) }
        if (chat.text) for (const member of room.seats.values()) if (member.connected) send(member.socket, chat)
      } else if (packet.type === 'ping') send(socket, { type: 'pong', nonce: packet.nonce, time: now })
      else if (packet.type === 'latency-report' && Number.isFinite(packet.milliseconds)) {
        seat.latency = Math.max(0, Math.min(60_000, Math.round(packet.milliseconds)))
        this.broadcastLobby(room)
      }
    } catch (error) { send(socket, { type: 'error', message: error instanceof Error ? error.message : '訊息格式錯誤' }) }
  }
}
