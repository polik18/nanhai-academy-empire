import { DurableObject } from 'cloudflare:workers'
import { BUILDING, diffCheckpoint, FACTIONS, MAPS, RTSGame, TECHNOLOGIES, UNIT } from '../../../src/v2/sim.ts'
import { encodeTransportPacket, TransportPacketAssembler } from '../../../src/v2/transport.ts'
import { CEASEFIRE_PROPOSAL_TIMEOUT_MS, ceasefireProposalAfterMemberLeft, ceasefireProposalExpired, createCeasefireProposal, normalizeCeasefireDuration, voteCeasefire } from '../../../src/v2/ceasefire.ts'
import { createActionDedup, createChatRateLimit } from '../../../src/v2/reconnect.ts'
import { deleteAuthorityRecord, enqueueAuthorityRoomWrite, isAuthorityRecordHeader, readAuthorityDailyBudget, readAuthorityRecord, reserveAuthorityWriteBudget, writeAuthorityRecord } from './authority-storage.mjs'
import { preJoinReportsRequest, storePreJoinReport } from './prejoin-reports.mjs'
import { isIdentifiablePublicInviteName, normalizePublicInviteName } from '../../public-invite.mjs'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const MAX_ROOMS = 64
const MAX_ACTIVE_GAMES = 8
const EMPTY_ROOM_TTL = 15 * 60 * 1000
const AUTHORITY_PERSISTENCE_FAILURE_MESSAGE = '免費權威服務無法保存戰局，房間已結束，本局已停止；不會切換到付費服務。請另開新房間。'
const AUTHORITY_DAILY_BUDGET_FAILURE_MESSAGE = 'Workers Free 權威房已達每日安全寫入界線，本局已停止；不會切換到付費服務。請等 UTC 午夜額度重置後再開房。'
const STEP = 0.05
const SNAPSHOT_INTERVAL_MS = 150
const DURABLE_CHECKPOINT_INTERVAL_TICKS = 150
const ROOM_STORAGE_PREFIX = 'nanhai-authority-room:v1:'
const ROOM_INDEX_KEY = `${ROOM_STORAGE_PREFIX}index`
const AUTHORITY_MATCH_HISTORY_KEY = 'authority-public-match-history'
const MAX_SOCKET_BUFFERED_BYTES = 5_000_000

function send(socket, packet) {
  if (!socket || socket.readyState !== WebSocket.OPEN) return false
  const messages = encodeTransportPacket(packet)
  if (!messages) {
    console.warn('[authority-transport] packet exceeds fragment limit', JSON.stringify({ type: packet?.type ?? 'unknown' }))
    try {
      socket.send(JSON.stringify({ type: 'error', code: 'snapshot-too-large', message: '戰局同步資料超過免費連線可傳送的上限，本席已停止同步；請另開較小規模戰場。沒有切換到付費服務。' }))
      socket.close(1009, 'snapshot exceeds transport limit')
    } catch {}
    return false
  }
  const encoder = new TextEncoder()
  const encodedBytes = messages.reduce((total, message) => total + encoder.encode(message).byteLength, 0)
  // Do not let a slow authority guest build an unbounded WebSocket queue.
  // Returning false would hide lost action replies on a live socket, so close
  // the slow seat explicitly; reconnect starts with a fresh full checkpoint.
  if (!Number.isFinite(socket.bufferedAmount) || socket.bufferedAmount + encodedBytes > MAX_SOCKET_BUFFERED_BYTES) {
    try { socket.close(1013, 'client is too slow') } catch {}
    return false
  }
  try {
    for (const message of messages) socket.send(message)
    return true
  } catch { return false }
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

function cleanPlayerNickname(value, team) {
  const nickname = typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16) : ''
  return nickname || `玩家 ${team + 1}`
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
    this.pendingSeatRequests = new WeakSet()
    this.visitorSessions = new WeakMap()
    this.rates = new WeakMap()
    this.packetAssemblers = new WeakMap()
    this.privateChatDeliveries = new Map()
    this.tickTimer = null
    this.lastTickAt = 0
    this.roomWrites = new Map()
    this.roomMessageQueues = new Map()
    this.roomStartQueue = Promise.resolve()
    this.tickRunning = false
    this.storageUsageEstimate = { processStartedAt: Date.now(), logicalRowMutations: 0, writeTransactions: 0, peakRecordBytes: 0, peakChunkCount: 0 }
    this.roomsReady = this.restorePersistedRooms()
  }

  async fetch(request) {
    try { await this.roomsReady } catch (error) {
      console.error('authority durable room recovery failed', error)
      return Response.json({ ok: false, error: 'authority room recovery failed', message: '免費權威服務目前無法安全載入房間或每日寫入預算；請稍後重試，不會切換到付費服務。' }, { status: 503, headers: { 'cache-control': 'no-store' } })
    }
    const url = new URL(request.url)
    if (url.pathname === '/authority/invites') return this.invitesRequest(request)
    if (url.pathname === '/authority/matches') return this.matchesRequest(request)
    if (url.pathname === '/authority/prejoin-reports') return preJoinReportsRequest(request, this.env, this.ctx.storage)
    if (url.pathname === '/authority/health') {
      const rooms = [...this.rooms.values()]
      const seats = rooms.flatMap(room => [...room.seats.values()])
      const today = new Date().toISOString().slice(0, 10)
      const dailyBudget = this.dailyBudgetEstimate?.day === today ? this.dailyBudgetEstimate : { ...this.dailyBudgetEstimate, day: today, used: 0 }
      return Response.json({ ok: true, rooms: rooms.length, activeGames: rooms.filter(room => room.started && room.game?.winner === null && !room.game?.draw).length, connectedPlayers: seats.filter(seat => seat.socket?.readyState === WebSocket.OPEN).length, storageUsageEstimate: { ...this.storageUsageEstimate, scope: 'process-local diagnostics; logical row mutations, not Cloudflare account quota usage' }, dailyWriteBudget: { ...dailyBudget, accountQuotaGuarantee: false, scope: 'Authority Durable Object app budget; other Cloudflare usage is not observable here' } })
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
    server.addEventListener('close', () => { void this.drop(server).catch(error => console.error('authority room disconnect persistence failed', error)) })
    server.addEventListener('error', () => { void this.drop(server).catch(error => console.error('authority room disconnect persistence failed', error)) })
    return new Response(null, { status: 101, webSocket: client })
  }

  roomStorageKey(code) { return `${ROOM_STORAGE_PREFIX}${code}` }

  serializeRoom(room) {
    return {
      version: 1,
      code: room.code,
      capacity: room.capacity,
      mode: room.mode,
      map: room.map,
      hostFaction: room.hostFaction,
      nuclearEraEnabled: room.nuclearEraEnabled === true,
      seats: [...room.seats.values()].map(seat => ({ team: seat.team, clientId: seat.clientId, reconnectToken: seat.reconnectToken, nickname: cleanPlayerNickname(seat.nickname, seat.team), faction: seat.faction, ready: seat.ready, latency: seat.latency, lastSeen: seat.lastSeen, inConversation: seat.inConversation === true, joinedWhilePublic: seat.joinedWhilePublic === true })),
      started: room.started === true,
      roundId: room.roundId,
      publicMatch: room.publicMatch === true,
      publicMatchStartedAt: room.publicMatchStartedAt ?? null,
      publicMatchHostName: room.publicMatchHostName ?? null,
      publicRecordSaved: room.publicRecordSaved === true,
      ceasefireProposal: room.ceasefireProposal,
      publicInvite: room.publicInvite,
      created: room.created,
      lastActivity: room.lastActivity,
      snapshotNumber: room.snapshotNumber,
      finalSnapshotSent: room.finalSnapshotSent === true,
      globalNuclearAlertActive: room.globalNuclearAlertActive === true,
      lastGlobalNuclearAlertAt: room.lastGlobalNuclearAlertAt || 0,
      game: room.game?.checkpoint() ?? null,
      replay: room.game?.replayData() ?? null,
      replayRecordingOverflowed: room.game?.replayRecordingOverflowed === true,
      actionDedup: room.actionDedup?.snapshot() ?? { version: 1, entries: [] },
    }
  }

  async persistRoom(room) {
    const key = this.roomStorageKey(room.code)
    try {
      return await enqueueAuthorityRoomWrite(this.roomWrites, room, async () => {
        const record = this.serializeRoom(room)
        const result = await writeAuthorityRecord(this.ctx.storage, key, record, { key: ROOM_INDEX_KEY, value: room.code })
        this.recordStorageEstimate(result)
        room.lastPersistedTick = record.game?.state?.tick ?? 0
        return result
      }, async error => {
        // Every room mutation depends on durable storage, not just periodic game
        // checkpoints. Fail the room closed at this common boundary so a failed
        // ready/join/action write cannot leave an apparently live, unrecoverable
        // room running until its next checkpoint.
        await this.failRoomForPersistence(room, error)
      })
    } catch (error) {
      if (room.persistenceUnavailable) throw codedError(AUTHORITY_PERSISTENCE_FAILURE_MESSAGE, 'room-ended')
      throw error
    }
  }

  recordStorageEstimate(result) {
    if (!result || !Number.isSafeInteger(result.rowMutations) || result.rowMutations < 0) return
    this.storageUsageEstimate.logicalRowMutations += result.rowMutations + (Number.isSafeInteger(result.budgetRowWrites) ? result.budgetRowWrites : 0)
    this.storageUsageEstimate.writeTransactions++
    this.storageUsageEstimate.peakRecordBytes = Math.max(this.storageUsageEstimate.peakRecordBytes, Number(result.bytes) || 0)
    this.storageUsageEstimate.peakChunkCount = Math.max(this.storageUsageEstimate.peakChunkCount, Number(result.chunks) || 0)
    if (result.dailyBudget) this.dailyBudgetEstimate = result.dailyBudget
  }

  async restorePersistedRooms() {
    this.dailyBudgetEstimate = await readAuthorityDailyBudget(this.ctx.storage)
    const codes = await this.ctx.storage.get(ROOM_INDEX_KEY) ?? []
    if (!Array.isArray(codes) || codes.length > MAX_ROOMS || codes.some(code => typeof code !== 'string' || code.length !== 6 || [...code].some(character => !ALPHABET.includes(character))) || new Set(codes).size !== codes.length) throw new Error('Authority room index is invalid; refusing to start without room recovery')
    for (const code of codes) {
      const key = this.roomStorageKey(code)
      const header = await this.ctx.storage.get(`${key}:head`)
      if (!isAuthorityRecordHeader(header)) throw new Error(`Authority room checkpoint header is missing or invalid for ${code}`)
      const record = await readAuthorityRecord(this.ctx.storage, key)
      if (!record || record.version !== 1 || record.code !== code || ![2, 4, 6, 8].includes(record.capacity) || !['ffa', '2v2', '3v3', '4v4'].includes(record.mode) || !(record.map in MAPS) || !(record.hostFaction in FACTIONS) || !Array.isArray(record.seats) || record.seats.length !== record.capacity) throw new Error(`Authority room checkpoint is corrupt or unsupported for ${code}`)
      if (Number.isFinite(record.lastActivity) && Date.now() - record.lastActivity > EMPTY_ROOM_TTL) {
        this.recordStorageEstimate(await deleteAuthorityRecord(this.ctx.storage, key, { key: ROOM_INDEX_KEY, value: code }))
        continue
      }
      const seats = new Map()
      for (const storedSeat of record.seats) {
        if (!storedSeat || !Number.isInteger(storedSeat.team) || storedSeat.team < 0 || storedSeat.team >= record.capacity || seats.has(storedSeat.team) || (storedSeat.clientId !== null && typeof storedSeat.clientId !== 'string') || (storedSeat.reconnectToken !== null && (typeof storedSeat.reconnectToken !== 'string' || !/^[a-f0-9]{64}$/.test(storedSeat.reconnectToken))) || typeof storedSeat.faction !== 'string' || !(storedSeat.faction in FACTIONS)) { seats.clear(); break }
        seats.set(storedSeat.team, { ...storedSeat, nickname: cleanPlayerNickname(storedSeat.nickname, storedSeat.team), socket: null })
      }
      if (seats.size !== record.capacity) throw new Error(`Authority room seat data is corrupt for ${code}`)
      const actionDedup = createActionDedup(500)
      if (record.actionDedup !== undefined && !actionDedup.restore(record.actionDedup)) throw new Error(`Authority room action dedup data is corrupt for ${code}`)
      const room = {
        code: record.code, capacity: record.capacity, mode: record.mode, map: record.map,
        hostFaction: record.hostFaction, nuclearEraEnabled: record.nuclearEraEnabled === true,
        seats, actionDedup, game: null, started: record.started === true, roundId: Number.isInteger(record.roundId) ? record.roundId : 0,
        publicMatch: record.publicMatch === true,
        publicMatchStartedAt: Number.isFinite(record.publicMatchStartedAt) ? record.publicMatchStartedAt : null,
        publicMatchHostName: typeof record.publicMatchHostName === 'string' ? record.publicMatchHostName : null,
        publicRecordSaved: record.publicRecordSaved === true,
        ceasefireProposal: record.ceasefireProposal ?? null, publicInvite: record.publicInvite ?? null,
        created: Number.isFinite(record.created) ? record.created : Date.now(),
        lastActivity: Number.isFinite(record.lastActivity) ? record.lastActivity : Date.now(),
        lastSnapshot: 0, lastPersistedTick: record.game?.state?.tick ?? 0, snapshotNumber: Number.isInteger(record.snapshotNumber) ? record.snapshotNumber : 0,
        lastSnapshots: new Map(), snapshotHashHistory: new Map(), snapshotHashReportAt: new Map(), snapshotResyncAt: new Map(), pendingAudioEvents: [], chatRateLimit: createChatRateLimit(),
        globalNuclearAlertActive: record.globalNuclearAlertActive === true,
        lastGlobalNuclearAlertAt: Number.isFinite(record.lastGlobalNuclearAlertAt) ? record.lastGlobalNuclearAlertAt : 0,
        finalSnapshotSent: record.finalSnapshotSent === true,
      }
      if (record.game) {
        const state = record.game.state
        if (!room.started || !state || !Array.isArray(state.factions) || state.factions.length !== room.capacity) throw new Error(`Authority room simulation checkpoint is corrupt for ${code}`)
        const game = new RTSGame(state.factions[0], state.factions[1] ?? 'jianguo', false, room.capacity, [], state.alliances, state.mapId, state.aiDifficulty ?? 'standard', state.nuclearEraEnabled === true)
        if (!game.restoreCheckpoint(record.game)) throw new Error(`Authority room simulation checkpoint is unsupported for ${code}`)
        if (!game.restoreReplayRecording(record.replay, record.replayRecordingOverflowed === true)) game.disableReplayRecording()
        room.game = game
        game.setAiTeams(this.aiTeams(room))
        for (const seat of room.seats.values()) this.rememberSnapshotHash(room, seat.team, game.checkpointFor(seat.team))
      }
      if (room.started && !room.game) throw new Error(`Authority room is missing its simulation checkpoint for ${code}`)
      if (this.rooms.size < MAX_ROOMS) this.rooms.set(room.code, room)
    }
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

  async matchesRequest(request) {
    const allowedOrigin = this.env.ALLOWED_ORIGIN || 'https://polik18.github.io'
    const origin = request.headers.get('Origin') || ''
    const allowed = origin === allowedOrigin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    const headers = { 'access-control-allow-origin': allowed ? (origin || allowedOrigin) : allowedOrigin, 'access-control-allow-methods': 'GET, OPTIONS', 'cache-control': 'no-store', vary: 'Origin' }
    if (request.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers })
    if (!allowed) return Response.json({ error: 'Origin is not allowed' }, { status: 403, headers })
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers })
    const matches = await this.ctx.storage.get(AUTHORITY_MATCH_HISTORY_KEY) || []
    return Response.json({ matches: matches.slice(0, 10).map(({ id, ...match }) => match) }, { headers })
  }

  connected(room) { return [...room.seats.values()].filter(seat => seat.socket?.readyState === WebSocket.OPEN).length }

  broadcastLobby(room) {
    const state = { type: 'room-status', capacity: room.capacity, mode: room.mode, nuclearEraEnabled: room.nuclearEraEnabled === true, connected: this.connected(room), started: room.started, players: [...room.seats.values()].map(seat => ({ team: seat.team, connected: Boolean(seat.socket && seat.socket.readyState === WebSocket.OPEN), ready: seat.ready, faction: seat.faction, nickname: cleanPlayerNickname(seat.nickname, seat.team), latency: seat.latency, inConversation: seat.inConversation === true })) }
    for (const seat of room.seats.values()) send(seat.socket, state)
  }

  rememberSnapshotHash(room, team, checkpoint) {
    const tick = checkpoint?.state?.tick
    const hash = checkpoint?.hash
    if (!Number.isInteger(tick) || typeof hash !== 'string') return
    let history = room.snapshotHashHistory.get(team)
    if (!history) { history = new Map(); room.snapshotHashHistory.set(team, history) }
    let hashes = history.get(tick)
    if (!hashes) { hashes = new Set(); history.set(tick, hashes) }
    hashes.add(hash.toLowerCase())
    if (hashes.size > 4) hashes.delete(hashes.values().next().value)
    while (history.size > 256) history.delete(history.keys().next().value)
  }

  checkSnapshotHash(room, seat, packet) {
    if (packet.roundId !== room.roundId || !Number.isInteger(packet.tick) || packet.tick < 0 || typeof packet.hash !== 'string' || !/^[a-f0-9]{8,128}$/i.test(packet.hash)) return
    const hashes = room.snapshotHashHistory.get(seat.team)?.get(packet.tick)
    if (hashes?.has(packet.hash.toLowerCase())) return
    const now = Date.now(), lastReportAt = room.snapshotHashReportAt.get(seat.team) ?? 0
    if (now - lastReportAt < 4000) return
    room.snapshotHashReportAt.set(seat.team, now)
    const checkpointResyncSent = this.snapshot(room, seat, true)
    console.warn('[snapshot-integrity]', JSON.stringify({ source: 'authority-worker', room: room.code, seat: seat.team, roundId: room.roundId, tick: packet.tick, reason: hashes ? 'peer-hash-mismatch' : 'hash-window-miss', expected: hashes ? [...hashes].map(hash => hash.slice(0, 16)) : [], actual: packet.hash.slice(0, 16), checkpointResyncSent }))
  }

  snapshot(room, seat, forceFull = false, audioEvents = []) {
    const checkpoint = room.game.checkpointFor(seat.team)
    const visibleAudioEvents = audioEvents.filter(event => {
      if (event.type === 'nuclear-global-alert') return true
      if (event.type === 'nuclear-warning' || event.type === 'nuclear-detected') return event.team !== undefined && room.game.isAlly(seat.team, event.team)
      if (event.team === seat.team) return true
      return Number.isFinite(event.x) && Number.isFinite(event.y) && room.game.isVisible(seat.team, { x: event.x, y: event.y })
    })
    const previous = room.lastSnapshots.get(seat.team)
    if (!forceFull && previous?.hash === checkpoint.hash) {
      if (visibleAudioEvents.length) send(seat.socket, { type: 'battle-audio', roundId: room.roundId, events: visibleAudioEvents })
      return false
    }
    const delta = previous && diffCheckpoint(previous, checkpoint)
    const sent = !forceFull && delta && room.snapshotNumber % 40 !== 0
      ? send(seat.socket, { type: 'snapshot-delta', roundId: room.roundId, delta, audioEvents: visibleAudioEvents })
      : send(seat.socket, { type: 'snapshot', roundId: room.roundId, state: checkpoint, audioEvents: visibleAudioEvents })
    if (sent) {
      room.lastSnapshots.set(seat.team, checkpoint)
      this.rememberSnapshotHash(room, seat.team, checkpoint)
    }
    return sent
  }

  refreshTimer() {
    const active = [...this.rooms.values()].some(room => !room.persistenceUnavailable && room.started && room.game && ((room.game.winner === null && !room.game.draw) || (!room.finalSnapshotSent && this.connected(room) > 0)))
    if (active && !this.tickTimer) {
      this.lastTickAt = Date.now()
      this.tickTimer = setInterval(() => { void this.tick().catch(error => console.error('authority tick failed', error)) }, STEP * 1000)
    } else if (!active && this.tickTimer) {
      clearInterval(this.tickTimer)
      this.tickTimer = null
    }
  }

  async tick() {
    if (this.tickRunning) return
    this.tickRunning = true
    try {
      const now = Date.now()
      const elapsed = Math.min(0.5, Math.max(STEP, (now - this.lastTickAt) / 1000))
      this.lastTickAt = now
      const steps = Math.max(1, Math.min(10, Math.ceil(elapsed / STEP)))
      const dt = elapsed / steps
      for (const [code, room] of this.rooms) await this.withRoomMessageQueue(code, () => this.tickRoom(code, room, now, steps, dt))
      this.refreshTimer()
    } finally { this.tickRunning = false }
  }

  async tickRoom(code, room, now, steps, dt) {
    if (this.rooms.get(code) !== room || room.persistenceUnavailable) return
    if (!this.connected(room) && now - room.lastActivity > EMPTY_ROOM_TTL) {
      this.rooms.delete(code)
      this.privateChatDeliveries.delete(code)
      this.recordStorageEstimate(await deleteAuthorityRecord(this.ctx.storage, this.roomStorageKey(code), { key: ROOM_INDEX_KEY, value: code }))
      return
    }
    if (!room.started || !room.game) return
    // 26 項：停戰提議 30 秒無人回覆即自動撤回。
    if (room.ceasefireProposal && ceasefireProposalExpired(room.ceasefireProposal, now, CEASEFIRE_PROPOSAL_TIMEOUT_MS)) this.cancelCeasefireProposal(room, '停戰提議逾時；戰局繼續。')
    const finished = room.game.winner !== null || room.game.draw
    if (!finished && !this.connected(room)) return
    let drainedEvents = []
    if (!finished) {
      for (let i = 0; i < steps; i++) room.game.update(dt)
      drainedEvents = room.game.drainEvents()
      room.pendingAudioEvents.push(...drainedEvents.filter(event => ['work', 'shot', 'hit', 'blast', 'hoof', 'recycle', 'air-raid', 'air-raid-clear', 'nuclear-detected', 'nuclear-warning', 'nuclear-global-alert', 'nuclear-explosion'].includes(event.type)))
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
    const finalSnapshotDue = finished && !room.finalSnapshotSent
    if (finalSnapshotDue && room.publicMatch && !room.publicRecordSaved) {
      try { await this.recordPublicMatch(room, now) } catch (error) {
        await this.failRoomForPersistence(room, error)
        return
      }
      if (this.rooms.get(code) !== room || room.persistenceUnavailable) return
    }
    const snapshotDue = now - room.lastSnapshot >= SNAPSHOT_INTERVAL_MS || finalSnapshotDue
    if (snapshotDue) {
      room.lastSnapshot = now
      room.snapshotNumber++
      const audioEvents = room.pendingAudioEvents.splice(0)
      for (const seat of room.seats.values()) if (seat.socket) this.snapshot(room, seat, finished, audioEvents)
      if (finished) room.finalSnapshotSent = true
    }
    const currentTick = room.game.state.tick
    const durableCheckpointDue = currentTick - (room.lastPersistedTick ?? 0) >= DURABLE_CHECKPOINT_INTERVAL_TICKS
    if (durableCheckpointDue || finalSnapshotDue) {
      try {
        await this.persistRoom(room)
      } catch (error) {
        await this.failRoomForPersistence(room, error)
      }
    }
  }

  async failRoomForPersistence(room, error) {
    if (room.persistenceUnavailable) return
    room.persistenceUnavailable = true
    const message = error?.code === 'authority-free-budget-exhausted' ? AUTHORITY_DAILY_BUDGET_FAILURE_MESSAGE : AUTHORITY_PERSISTENCE_FAILURE_MESSAGE
    console.error('[authority-persistence-failed]', JSON.stringify({ room: room.code, tick: room.game?.state?.tick ?? null, error: String(error?.message || error).slice(0, 240) }))
    for (const seat of room.seats.values()) {
      const socket = seat.socket
      if (!socket) continue
      send(socket, { type: 'room-ended', code: room.code, reason: 'persistence-unavailable', message })
      seat.socket = null
      this.sessions.delete(socket)
      try { socket.close(1013, 'room persistence unavailable') } catch {}
    }
    this.refreshTimer()
    // Best effort: remove the stale checkpoint so a later Worker restart cannot
    // present an older saved game as the continuation of this failed round.
    try {
      let cleanupError = null
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          this.recordStorageEstimate(await deleteAuthorityRecord(this.ctx.storage, this.roomStorageKey(room.code), { key: ROOM_INDEX_KEY, value: room.code }, { cleanup: true }))
          cleanupError = null
          break
        } catch (error) {
          cleanupError = error
          if (attempt < 3) await new Promise(resolve => setTimeout(resolve, 25 * attempt))
        }
      }
      if (cleanupError) console.error('[authority-persistence-cleanup-failed]', JSON.stringify({ room: room.code, attempts: 3, error: String(cleanupError?.message || cleanupError).slice(0, 240) }))
    } finally {
      // Even if storage is still unavailable, do not leave a dead room in the
      // live in-memory registry. A restart may restore the last durable copy;
      // that boundary is logged above when cleanup could not be persisted.
      this.rooms.delete(room.code)
      this.privateChatDeliveries.delete(room.code)
    }
  }

  async recordPublicMatch(room, now) {
    const humanSeats = [...room.seats.values()].filter(seat => typeof seat.clientId === 'string' && seat.clientId.length > 0)
    const names = [...room.seats.values()].sort((a, b) => a.team - b.team).map(seat => {
      if (typeof seat.clientId !== 'string' || !seat.clientId) return `AI（席位 ${seat.team + 1}）`
      return seat.team === 0 ? cleanPlayerNickname(room.publicMatchHostName, 0) : cleanPlayerNickname(seat.nickname, seat.team)
    })
    const invalidPublicName = name => !name || /^玩家(?:\s*\d+)?$/i.test(name) || /^匿名/i.test(name) || /^AI（席位\s*\d+）$/i.test(name)
    const consented = humanSeats.length >= 2 && humanSeats.every(seat => seat.team === 0 || seat.joinedWhilePublic === true)
    if (!consented || humanSeats.some(seat => invalidPublicName(names[seat.team]))) {
      room.publicRecordSaved = true
      console.info('[authority-public-match-skipped]', JSON.stringify({ room: room.code, roundId: room.roundId, humans: humanSeats.length, consented }))
      return false
    }

    const alliances = alliancesFor(room.mode, room.capacity)
    const draw = room.game.draw === true
    const winnerTeam = Number.isInteger(room.game.winner) ? room.game.winner : null
    const winnerAlliance = winnerTeam === null ? null : alliances[winnerTeam]
    const entry = {
      id: `authority:${room.code}:${room.roundId}`,
      playedAt: Number.isFinite(room.publicMatchStartedAt) ? room.publicMatchStartedAt : Math.max(0, now - Math.floor(room.game.time) * 1000),
      endedAt: now,
      map: MAPS[room.map].name,
      players: names.map(name => ({ name, city: null })),
      winner: draw || winnerAlliance == null ? null : names.filter((_, team) => alliances[team] === winnerAlliance).join('、'),
      defeated: draw || winnerAlliance == null ? [] : names.filter((_, team) => alliances[team] !== winnerAlliance),
      draw,
      durationSeconds: Math.max(0, Math.floor(room.game.time)),
    }
    let historyWritten = false
    const historyBudget = await this.ctx.storage.transaction(async storage => {
      const stored = await storage.get(AUTHORITY_MATCH_HISTORY_KEY) ?? []
      if (!Array.isArray(stored)) throw new Error('Authority public match history is corrupt')
      if (stored.some(match => match?.id === entry.id)) return
      const dailyBudget = await reserveAuthorityWriteBudget(storage, 1)
      await storage.put(AUTHORITY_MATCH_HISTORY_KEY, [entry, ...stored].slice(0, 10))
      historyWritten = true
      return dailyBudget
    })
    if (historyWritten) this.recordStorageEstimate({ rowMutations: 1, budgetRowWrites: 1, dailyBudget: historyBudget })
    room.publicRecordSaved = true
    for (const seat of humanSeats) send(seat.socket, { type: 'match-recorded', code: room.code, roundId: room.roundId, ok: true, message: 'Worker 已依權威戰局結果加入公開戰績。' })
    return true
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

  async drop(socket) {
    const session = this.sessions.get(socket)
    if (session) return this.withRoomMessageQueue(session.code, () => this.dropNow(socket))
    return this.dropNow(socket)
  }

  async dropNow(socket) {
    // v1.813（A-22）：洽談訪客離開只通知房主，不動房間與席位。
    const visitor = this.visitorSessions.get(socket)
    if (visitor) {
      this.visitorSessions.delete(socket)
      const room = this.rooms.get(visitor.code)
      if (room?.visitorSocket === socket) {
        room.visitorSocket = null
        room.visitorId = null
        const hostSeat = room.seats.get(0)
        if (hostSeat?.socket) send(hostSeat.socket, { type: 'pre-join-chat-left', code: visitor.code, visitorId: visitor.visitorId })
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
      await this.persistRoom(room)
    }
    this.broadcastLobby(room)
    this.refreshTimer()
  }

  async withRoomMessageQueue(code, operation) {
    const previous = this.roomMessageQueues.get(code) ?? Promise.resolve()
    const next = previous.catch(() => {}).then(operation)
    this.roomMessageQueues.set(code, next)
    try { return await next } finally { if (this.roomMessageQueues.get(code) === next) this.roomMessageQueues.delete(code) }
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
      if (send(socket, { type: 'start', roundId: room.roundId, state: checkpoint })) {
        room.lastSnapshots.set(seat.team, checkpoint)
        this.rememberSnapshotHash(room, seat.team, checkpoint)
      }
    }
    this.broadcastLobby(room)
    this.refreshTimer()
  }

  async createRoom(socket, packet) {
    for (const code of [...this.rooms.keys()]) await this.withRoomMessageQueue(code, async () => {
      const room = this.rooms.get(code)
      if (!room || this.connected(room) || Date.now() - (room.lastActivity ?? 0) <= EMPTY_ROOM_TTL) return
      this.recordStorageEstimate(await deleteAuthorityRecord(this.ctx.storage, this.roomStorageKey(code), { key: ROOM_INDEX_KEY, value: code }))
      this.rooms.delete(code)
      this.privateChatDeliveries.delete(code)
    })
    if (this.rooms.size >= MAX_ROOMS) throw new Error('目前房間數量已滿，請稍後再試')
    const capacity = [2, 4, 6, 8].includes(packet.capacity) ? packet.capacity : 2
    const mode = ['2v2', '3v3', '4v4'].includes(packet.mode) ? packet.mode : 'ffa'
    if ((mode === '2v2' && capacity !== 4) || (mode === '3v3' && capacity !== 6) || (mode === '4v4' && capacity !== 8)) throw new Error('隊伍模式與房間席位不符')
    if (typeof packet.faction !== 'string' || !(packet.faction in FACTIONS)) throw new Error('勢力設定無效')
    if (typeof packet.map !== 'string' || !(packet.map in MAPS)) throw new Error('地圖設定無效')
    const code = randomCode(this.rooms)
    const id = clientId(packet.clientId)
    const seats = new Map()
    for (let team = 0; team < capacity; team++) seats.set(team, { team, socket: null, clientId: team === 0 ? id : null, reconnectToken: team === 0 ? token() : null, nickname: team === 0 ? cleanPlayerNickname(packet.nickname, team) : cleanPlayerNickname('', team), faction: team === 0 ? packet.faction : 'jianguo', ready: false, latency: null, lastSeen: Date.now(), joinedWhilePublic: false })
    const room = { code, capacity, mode, map: packet.map, hostFaction: packet.faction, nuclearEraEnabled: packet.nuclearEraEnabled === true, seats, actionDedup: createActionDedup(500), chatRateLimit: createChatRateLimit(), game: null, started: false, roundId: 0, publicMatch: false, publicMatchStartedAt: null, publicMatchHostName: null, publicRecordSaved: false, ceasefireProposal: null, publicInvite: null, created: Date.now(), lastActivity: Date.now(), lastSnapshot: 0, lastPersistedTick: 0, snapshotNumber: 0, lastSnapshots: new Map(), snapshotHashHistory: new Map(), snapshotHashReportAt: new Map(), snapshotResyncAt: new Map(), pendingAudioEvents: [], globalNuclearAlertActive: false, lastGlobalNuclearAlertAt: 0 }
    this.rooms.set(code, room)
    try { await this.persistRoom(room) } catch (error) { this.rooms.delete(code); this.privateChatDeliveries.delete(code); throw error }
    this.acceptSeat(socket, room, seats.get(0), true)
  }

  async joinRoom(socket, packet) {
    const code = typeof packet.code === 'string' ? packet.code.toUpperCase().trim() : ''
    const room = this.rooms.get(code)
    if (!room) throw codedError('房間不存在或已結束', 'room-ended')
    if (room.persistenceUnavailable) throw codedError(AUTHORITY_PERSISTENCE_FAILURE_MESSAGE, 'room-ended')
    const id = clientId(packet.clientId)
    // 23 項：席位重回必須憑 reconnectToken（與 Node 權威伺服器相同規則）。
    const tokenSeat = typeof packet.reconnectToken === 'string' ? [...room.seats.values()].find(candidate => candidate.reconnectToken === packet.reconnectToken) : null
    if (room.started && !tokenSeat) throw codedError('戰局已開始，不能用舊房號加入進行中的對戰；請向房主索取下一局邀請。', 'room-ended')
    if (tokenSeat?.socket) throw codedError('此席位仍在連線中，可能由另一個分頁或尚未結束的舊連線使用。請切回原分頁；若已關閉，等候連線釋放後再重試。', 'duplicate-seat')
    let seat = tokenSeat ?? null
    if (!seat) {
      if ([...room.seats.values()].some(candidate => candidate.clientId && candidate.clientId === id)) throw new Error('房間已滿')
      seat = [...room.seats.values()].find(candidate => !candidate.socket && !candidate.clientId)
    }
    if (!seat) throw new Error('房間已滿')
    const previousSeat = { ...seat }
    if (typeof packet.faction === 'string' && packet.faction in FACTIONS) seat.faction = packet.faction
    seat.nickname = cleanPlayerNickname(packet.nickname, seat.team)
    seat.ready = false
    seat.clientId = id
    if (!seat.reconnectToken) seat.reconnectToken = token()
    if (!tokenSeat) seat.joinedWhilePublic = Boolean(room.publicInvite && room.publicInvite.expiresAt > Date.now())
    try { await this.persistRoom(room) } catch (error) { Object.assign(seat, previousSeat); throw error }
    this.acceptSeat(socket, room, seat)
  }

  async startRoom(socket, room, packet) {
    const previous = this.roomStartQueue
    let unlock
    this.roomStartQueue = new Promise(resolve => { unlock = resolve })
    await previous.catch(() => {})
    try { return await this.startRoomNow(socket, room, packet) } finally { unlock() }
  }

  async startRoomNow(socket, room, packet) {
    const session = this.sessions.get(socket)
    if (!session || session.team !== 0 || room.started) return false
    const active = [...this.rooms.values()].filter(candidate => candidate.started && candidate.game?.winner === null && !candidate.game?.draw).length
    if (active >= MAX_ACTIVE_GAMES) { send(socket, { type: 'error', message: '目前免費權威服務同時對戰已達上限；稍後再試，沒有切換到付費服務。' }); return false }
    if (packet.map !== room.map || packet.mode !== room.mode) { send(socket, { type: 'error', message: '房間地圖或隊伍設定不一致' }); return false }
    if ([...room.seats.values()].some(seat => seat.socket?.readyState === WebSocket.OPEN && !seat.ready)) { send(socket, { type: 'error', message: '所有已連線玩家都要先準備才能開戰' }); return false }
    const factions = [...room.seats.values()].map(seat => seat.faction)
    if ((packet.nuclearEraEnabled === true) !== room.nuclearEraEnabled) { send(socket, { type: 'error', message: '房間核能時代規則不一致，請重新同步設定' }); return false }
    const game = new RTSGame(factions[0], factions[1] ?? 'jianguo', false, room.capacity, [], alliancesFor(room.mode, room.capacity), room.map, 'standard', room.nuclearEraEnabled)
    factions.forEach((faction, team) => game.setFaction(team, faction))
    for (const seat of room.seats.values()) game.setPlayerName(seat.team, cleanPlayerNickname(seat.nickname, seat.team))
    const previousInvite = room.publicInvite
    const previousRoundId = room.roundId
    const previousPublicState = { publicMatch: room.publicMatch, publicMatchStartedAt: room.publicMatchStartedAt, publicMatchHostName: room.publicMatchHostName, publicRecordSaved: room.publicRecordSaved }
    room.game = game
    room.started = true
    room.publicMatch = Boolean(previousInvite && previousInvite.expiresAt > Date.now())
    room.publicMatchStartedAt = room.publicMatch ? Date.now() : null
    room.publicMatchHostName = room.publicMatch ? cleanPlayerNickname(previousInvite.nickname, 0) : null
    room.publicRecordSaved = false
    room.publicInvite = null
    // 23 項：每開一局回合 ID 加一（與 Node 權威伺服器相同）。
    room.roundId++
    game.setAiTeams(this.aiTeams(room))
    game.enableReplayRecording()
    try { await this.persistRoom(room) } catch (error) {
      room.game = null
      room.started = false
      room.roundId = previousRoundId
      room.publicInvite = previousInvite
      Object.assign(room, previousPublicState)
      room.lastSnapshots.clear()
      room.snapshotHashHistory.clear()
      throw error
    }
    for (const seat of room.seats.values()) if (seat.socket) {
      const checkpoint = game.checkpointFor(seat.team)
      if (send(seat.socket, { type: 'start', roundId: room.roundId, state: checkpoint })) {
        room.lastSnapshots.set(seat.team, checkpoint)
        this.rememberSnapshotHash(room, seat.team, checkpoint)
      }
    }
    this.broadcastLobby(room)
    this.refreshTimer()
    return true
  }

  applyAction(room, team, value) {
    const game = room.game
    if (!game || !value || typeof value !== 'object' || typeof value.kind !== 'string') return false
    if (value.kind === 'command' && Number.isFinite(value.x) && Number.isFinite(value.y) && Array.isArray(value.ids) && value.ids.length <= 200) {
      const modes = ['move', 'attack-move', 'patrol', 'guard', 'rally', 'behavior-attack', 'behavior-defense', 'demolish', 'takeoff', 'nuclear-strike']
      const mode = modes.includes(value.mode) ? value.mode : 'move'
      return game.command(value.x, value.y, team, value.ids.filter(Number.isInteger), mode)
    }
    if (value.kind === 'train' && typeof value.unit === 'string' && value.unit in UNIT) return game.train(value.unit, team, Number.isInteger(value.producerId) ? value.producerId : undefined)
    if (value.kind === 'cancel-training' && Number.isInteger(value.producerId) && Number.isInteger(value.queueIndex)) return game.cancelTraining(value.producerId, value.queueIndex, team)
    if (value.kind === 'advance') return game.advance(team)
    if (value.kind === 'research' && typeof value.tech === 'string' && value.tech in TECHNOLOGIES) return game.research(value.tech, team)
    if (value.kind === 'cancel-research') return game.cancelResearch(team)
    if (value.kind === 'manufacture-nuclear-bomb') return game.manufactureNuclearBomb(team)
    if (value.kind === 'cancel-nuclear-bomb') return game.cancelNuclearBomb(team)
    if (value.kind === 'cancel-b2-reload' && Number.isInteger(value.unitId)) return game.cancelB2Reload(value.unitId, team)
    if (value.kind === 'trade' && ['food-metal','wood-energy','metal-food','metal-wood','food-wood'].includes(value.deal)) return game.trade(value.deal, team)
    if (value.kind === 'build' && typeof value.building === 'string' && value.building in BUILDING && Number.isFinite(value.x) && Number.isFinite(value.y) && Array.isArray(value.ids) && value.ids.length <= 200) return game.build(value.building, value.x, value.y, team, value.ids.filter(Number.isInteger))
    if (value.kind === 'cancel-construction' && Number.isInteger(value.buildingId)) return game.cancelConstruction(value.buildingId, team)
    if (value.kind === 'shelter' && Number.isInteger(value.buildingId) && Array.isArray(value.ids) && value.ids.length <= 8 && typeof value.enter === 'boolean') {
      return value.enter ? game.shelterWorkers(value.buildingId, value.ids.filter(Number.isInteger), team) : game.evacuateShelter(value.buildingId, team)
    }
    if (value.kind === 'surrender') return game.surrender(team)
    return false
  }

  async onMessage(socket, raw) {
    const session = this.sessions.get(socket)
    if (session) return this.withRoomMessageQueue(session.code, () => this.processMessage(socket, raw))
    return this.processMessage(socket, raw)
  }

  async processMessage(socket, raw) {
    try {
      const now = Date.now()
      if (typeof raw !== 'string' || new TextEncoder().encode(raw).byteLength > 64 * 1024) { send(socket, { type: 'error', message: '訊息過大或格式錯誤' }); return }
      let packet = JSON.parse(raw)
      if (!packet || typeof packet !== 'object' || typeof packet.type !== 'string') return
      const rate = this.rates.get(socket) || { messages: 0, windowStart: now }
      if (now - rate.windowStart >= 1000) { rate.messages = 0; rate.windowStart = now }
      rate.messages += packet.type === 'transport-fragment' ? .5 : 1
      if (rate.messages > 50) { socket.close(1008, 'message rate exceeded'); return }
      this.rates.set(socket, rate)
      if (packet.type === 'transport-fragment') {
        let assembler = this.packetAssemblers.get(socket)
        if (!assembler) { assembler = new TransportPacketAssembler(); this.packetAssemblers.set(socket, assembler) }
        const encoded = assembler.accept(packet, now)
        if (encoded === null) return
        packet = JSON.parse(encoded)
        if (!packet || typeof packet !== 'object' || typeof packet.type !== 'string' || packet.type === 'transport-fragment') return
      }
    if (packet.type === 'create' || packet.type === 'join') {
      if (this.sessions.has(socket)) return
      if (this.pendingSeatRequests.has(socket)) {
        send(socket, { type: 'error', code: 'duplicate-seat', message: '此連線已有建房或加入作業進行中，請稍候。' })
        return
      }
      this.pendingSeatRequests.add(socket)
      try {
        if (packet.type === 'create') await this.createRoom(socket, packet)
        else {
          const code = typeof packet.code === 'string' ? packet.code.toUpperCase().trim() : ''
          await this.withRoomMessageQueue(code, () => this.joinRoom(socket, packet))
        }
      } finally {
        this.pendingSeatRequests.delete(socket)
      }
      return
    }
      // v1.813（A-22）：加入前洽談。訪客經權威訊號與房主對話，不佔席位、
      // 不計入房間人數；一間房同時只接受一位洽談訪客。
      if (packet.type === 'pre-join-chat' || packet.type === 'pre-join-chat-end' || packet.type === 'pre-join-chat-report') {
        const cleanNickname = typeof packet.nickname === 'string' ? packet.nickname.replace(/[<>]/g, '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16) || '玩家' : '玩家'
        const cleanText = typeof packet.text === 'string' ? packet.text.trim().slice(0, 240) : ''
        const cleanMessageId = typeof packet.messageId === 'string' && packet.messageId.length >= 1 && packet.messageId.length <= 128 ? packet.messageId : ''
        const visitorSession = this.visitorSessions.get(socket)
        if (visitorSession) {
          const room = this.rooms.get(visitorSession.code)
          const hostSeat = room?.seats.get(0)
          if (packet.type === 'pre-join-chat-report') {
            if (visitorSession.visitorId !== packet.visitorId || visitorSession.preJoinReportSubmitted) return
            visitorSession.preJoinReportSubmitted = true
            const reportId = crypto.randomUUID()
            const report = { reportId, code: visitorSession.code, visitorId: visitorSession.visitorId, reporterRole: 'visitor', category: ['harassment', 'spam', 'other'].includes(packet.category) ? packet.category : 'other', createdAt: now }
            this.recordStorageEstimate(await storePreJoinReport(this.ctx.storage, report))
            console.warn('[prejoin-report]', JSON.stringify({ ...report, persisted: true }))
            send(socket, { type: 'pre-join-chat-report-received', visitorId: visitorSession.visitorId, message: `檢舉已送達訊號服務（編號 ${reportId.slice(0, 8)}）。` })
            return
          }
          if (packet.type === 'pre-join-chat' && room && hostSeat?.socket && cleanText && cleanMessageId) send(hostSeat.socket, { type: 'pre-join-chat', visitorId: visitorSession.visitorId, nickname: visitorSession.nickname, text: cleanText, messageId: cleanMessageId })
          return
        }
        const hostSession = this.sessions.get(socket)
        if (hostSession && hostSession.team === 0) {
          const room = this.rooms.get(hostSession.code)
          if (!room) return
          const visitorSocket = room.visitorSocket
          if (!visitorSocket) return
          if (packet.type === 'pre-join-chat-report') {
            if (room.visitorId !== packet.visitorId) return
            room.preJoinReportedVisitors ||= new Set()
            if (room.preJoinReportedVisitors.has(packet.visitorId)) return
            room.preJoinReportedVisitors.add(packet.visitorId)
            const reportId = crypto.randomUUID()
            const report = { reportId, code: room.code, visitorId: room.visitorId, reporterRole: 'host', category: ['harassment', 'spam', 'other'].includes(packet.category) ? packet.category : 'other', createdAt: now }
            this.recordStorageEstimate(await storePreJoinReport(this.ctx.storage, report))
            console.warn('[prejoin-report]', JSON.stringify({ ...report, persisted: true }))
            send(socket, { type: 'pre-join-chat-report-received', visitorId: room.visitorId, message: `檢舉已送達訊號服務（編號 ${reportId.slice(0, 8)}）。` })
            return
          }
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
        send(hostSeat.socket, { type: 'pre-join-chat-started', code, visitorId, nickname: cleanNickname })
        return
      }
      const session = this.sessions.get(socket)
      if (!session) return
      const room = this.rooms.get(session.code)
      const seat = room?.seats.get(session.team)
      if (!room || !seat || seat.socket !== socket) return
      if (room.persistenceUnavailable) {
        send(socket, { type: 'room-ended', code: room.code, reason: 'persistence-unavailable', message: AUTHORITY_PERSISTENCE_FAILURE_MESSAGE })
        return
      }
      room.lastActivity = now
      if (packet.type === 'conversation' && !room.started && typeof packet.active === 'boolean') {
        // v1.813（A-22）：入房後洽談狀態（尚未接受應戰）同步給房主，
        // 房主名單才能把洽談者與一般等待準備的玩家區分開。
        seat.inConversation = packet.active
        await this.persistRoom(room)
        this.broadcastLobby(room)
        return
      }
      if (packet.type === 'matchmaking-wait' && session.team === 0 && !room.started) {
        const guest = [...room.seats.values()].find(candidate => candidate.team !== 0 && candidate.socket?.readyState === WebSocket.OPEN)
        if (guest) send(guest.socket, { type: 'matchmaking-wait', nickname: cleanPlayerNickname(packet.nickname, 0) })
        return
      }
      if (packet.type === 'matchmaking-accept') {
        if (session.team !== 0) { send(socket, { type: 'error', message: '只有房主可以接受公開邀戰' }); return }
        if (room.started || room.capacity !== 2 || !room.publicInvite || room.publicInvite.expiresAt <= now) {
          send(socket, { type: 'invite-status', ok: false, published: Boolean(room.publicInvite && room.publicInvite.expiresAt > now && !room.started), message: '公開邀請已失效或房間狀態已改變；AI 戰局仍可繼續。' })
          return
        }
        const active = [...this.rooms.values()].filter(candidate => candidate.started && candidate.game?.winner === null && !candidate.game?.draw).length
        if (active >= MAX_ACTIVE_GAMES) {
          send(socket, { type: 'invite-status', ok: false, published: true, message: '免費權威服務目前已達同時對戰上限；這次邀戰未開始，AI 戰局與公開邀請仍可繼續。沒有切換到付費服務。' })
          return
        }
        const guests = [...room.seats.values()].filter(candidate => candidate.team !== 0 && candidate.socket?.readyState === WebSocket.OPEN)
        if (guests.length !== 1) {
          send(socket, { type: 'invite-status', ok: false, published: true, message: '應邀玩家已離開；AI 戰局與公開邀請仍可繼續。' })
          return
        }
        const previousReady = [...room.seats.values()].map(candidate => candidate.ready)
        for (const candidate of room.seats.values()) if (candidate.socket?.readyState === WebSocket.OPEN) candidate.ready = true
        try { await this.persistRoom(room) } catch (error) {
          for (const [index, candidate] of [...room.seats.values()].entries()) candidate.ready = previousReady[index]
          throw error
        }
        const started = await this.startRoom(socket, room, { map: room.map, mode: room.mode, nuclearEraEnabled: room.nuclearEraEnabled })
        if (!started && !room.started && !room.persistenceUnavailable) {
          for (const [index, candidate] of [...room.seats.values()].entries()) candidate.ready = previousReady[index]
          await this.persistRoom(room)
          this.broadcastLobby(room)
          send(socket, { type: 'invite-status', ok: false, published: Boolean(room.publicInvite && room.publicInvite.expiresAt > Date.now()), message: '這次邀戰未能開始；準備狀態已還原，AI 戰局與公開邀請仍可繼續。' })
        }
        return
      }
      if (packet.type === 'matchmaking-decline') {
        if (session.team !== 0) { send(socket, { type: 'error', message: '只有房主可以婉拒公開邀戰' }); return }
        if (room.started) { send(socket, { type: 'error', message: '戰局已開始，無法婉拒這次邀戰。' }); return }
        const guest = [...room.seats.values()].find(candidate => candidate.team !== 0 && candidate.socket?.readyState === WebSocket.OPEN)
        if (!guest) { send(socket, { type: 'error', message: '應邀玩家已離開；公開邀請仍有效。' }); return }
        const guestSocket = guest.socket
        const previous = { socket: guest.socket, clientId: guest.clientId, reconnectToken: guest.reconnectToken, ready: guest.ready, joinedWhilePublic: guest.joinedWhilePublic }
        guest.socket = null
        guest.clientId = null
        guest.reconnectToken = null
        guest.ready = false
        guest.joinedWhilePublic = false
        try { await this.persistRoom(room) } catch (error) { Object.assign(guest, previous); throw error }
        this.sessions.delete(guestSocket)
        for (const other of room.seats.values()) if (other.socket && other.team !== guest.team) send(other.socket, { type: 'peer-left', peerId: `p${guest.team}`, team: guest.team })
        send(guestSocket, { type: 'room-ended', code: room.code, reason: 'challenge-declined', message: '房主婉拒了這次邀戰；公開邀請仍有效。' })
        try { guestSocket.close(1000, 'challenge-declined') } catch {}
        send(socket, { type: 'invite-status', ok: true, published: Boolean(room.publicInvite && room.publicInvite.expiresAt > now), message: '已婉拒這位玩家；公開邀請仍有效。' })
        this.broadcastLobby(room)
        return
      }
      if (packet.type === 'publish-invite' || packet.type === 'unpublish-invite') {
        if (session.team !== 0) { send(socket, { type: 'invite-status', ok: false, message: '只有房主可以管理公開邀請' }); return }
        if (room.started) { room.publicInvite = null; send(socket, { type: 'invite-status', ok: false, published: false, message: '戰局已開始，公開邀請已自動下架' }); return }
        if (packet.type === 'unpublish-invite') {
        room.publicInvite = null
        await this.persistRoom(room)
          send(socket, { type: 'invite-status', ok: true, published: false, message: '公開邀請已取消' })
          return
        }
        const connected = [...room.seats.values()].filter(candidate => candidate.socket?.readyState === WebSocket.OPEN).length
        if (connected >= room.capacity) { send(socket, { type: 'invite-status', ok: false, published: false, message: '房間已滿，無法公開邀請' }); return }
        const nickname = normalizePublicInviteName(packet.nickname)
        if (!isIdentifiablePublicInviteName(nickname)) { send(socket, { type: 'invite-status', ok: false, published: Boolean(room.publicInvite && room.publicInvite.expiresAt > now), message: '公開邀請需要可辨識的房主稱呼；請改用真實稱呼後再試。' }); return }
        room.publicInvite = { nickname, createdAt: now, expiresAt: now + 30 * 60 * 1000 }
        await this.persistRoom(room)
        send(socket, { type: 'invite-status', ok: true, published: true, expiresAt: room.publicInvite.expiresAt, message: '公開邀請已上架，30 分鐘後自動失效' })
        return
      }
      if (packet.type === 'hello' && !room.started && typeof packet.faction === 'string' && packet.faction in FACTIONS) {
        seat.faction = packet.faction
        seat.ready = false
        await this.persistRoom(room)
        send(socket, { type: 'hello-accepted', team: seat.team })
        this.broadcastLobby(room)
      } else if (packet.type === 'room-rules' && !room.started && session.team === 0 && typeof packet.nuclearEraEnabled === 'boolean') {
        room.nuclearEraEnabled = packet.nuclearEraEnabled
        for (const candidate of room.seats.values()) if (candidate.socket) candidate.ready = false
        await this.persistRoom(room)
        this.broadcastLobby(room)
      } else if (packet.type === 'ready' && !room.started && typeof packet.ready === 'boolean') {
        seat.ready = packet.ready
        await this.persistRoom(room)
        this.broadcastLobby(room)
      } else if (packet.type === 'start') await this.startRoom(socket, room, packet)
      else if (packet.type === 'snapshot-hash' && room.started && room.game) this.checkSnapshotHash(room, seat, packet)
      else if (packet.type === 'resync' && room.started && room.game) {
        const lastResyncAt = room.snapshotResyncAt.get(seat.team) ?? 0
        if (now - lastResyncAt < 2000) return
        room.snapshotResyncAt.set(seat.team, now)
        console.warn('[snapshot-integrity]', JSON.stringify({ source: 'authority-worker', room: room.code, seat: session.team, roundId: room.roundId, reason: typeof packet.reason === 'string' ? packet.reason.slice(0, 48) : 'client-resync', tick: Number.isInteger(packet.tick) && packet.tick >= 0 ? packet.tick : null, hash: typeof packet.hash === 'string' && /^[a-f0-9]{8,128}$/i.test(packet.hash) ? packet.hash.slice(0, 16) : null }))
        this.snapshot(room, seat, true)
      }
      else if (packet.type === 'export-replay' && room.started && room.game) {
        const replay = room.game.replayData()
        send(socket, { type: 'replay-data', requestId: typeof packet.requestId === 'string' ? packet.requestId : undefined, replay, message: replay ? undefined : room.game.replayRecordingOverflowed ? '重播命令超過儲存上限，這場多人重播無法下載' : '目前無法匯出這場多人重播' })
      }
      else if (packet.type === 'action' && room.started) {
      const rawRequestId = packet.requestId
      const requestId = typeof rawRequestId === 'string' && rawRequestId.trim() && rawRequestId.length <= 128 && !/[\u0000-\u001f\u007f]/.test(rawRequestId) ? rawRequestId : undefined
      if (!requestId) {
        send(socket, { type: 'error', roundId: room.roundId, message: '命令缺少有效識別碼，未執行。' })
        return
      }
      if (packet.roundId !== room.roundId) {
        send(socket, { type: 'error', roundId: room.roundId, requestId, message: '命令屬於舊戰局，未執行。請重新同步目前戰局。' })
        return
      }
      const action = packet.action
      const cachedAction = room.actionDedup.check(`p${seat.team}`, requestId, room.roundId)
      if (cachedAction) {
        send(socket, { type: cachedAction.ok ? 'action-accepted' : 'error', roundId: room.roundId, requestId, message: cachedAction.message })
        return
      }
      const commandWarning = action?.kind === 'command' && Number.isFinite(action.x) && Number.isFinite(action.y) && Array.isArray(action.ids)
        ? room.game?.commandAirAttackWarning(action.x, action.y, seat.team, action.ids.filter(Number.isInteger))
        : undefined
      const failureMessage = action?.kind === 'train' && typeof action.unit === 'string' && action.unit in UNIT
        ? room.game?.trainFailureReason(action.unit, seat.team, Number.isInteger(action.producerId) ? action.producerId : undefined)
        : action?.kind === 'build' && typeof action.building === 'string' && action.building in BUILDING && Number.isFinite(action.x) && Number.isFinite(action.y) && Array.isArray(action.ids) && action.ids.length <= 200
          ? room.game?.buildFailureReason(action.building, action.x, action.y, seat.team, action.ids.filter(Number.isInteger))
          : undefined
        const checkpointBefore = room.game.checkpoint()
        const replayBefore = room.game.replayData()
        const replayOverflowBefore = room.game.replayRecordingOverflowed
        const ceasefireBefore = room.ceasefireProposal ? structuredClone(room.ceasefireProposal) : null
        const actionDedupBefore = room.actionDedup.snapshot()
        const actionSucceeded = this.applyAction(room, seat.team, packet.action)
        const actionMessage = commandWarning ?? (actionSucceeded ? '命令已接受' : failureMessage || '操作未成功：請確認資源、時代、建築與人口條件')
        room.actionDedup.remember(`p${seat.team}`, requestId, room.roundId, { ok: actionSucceeded, message: actionMessage })
        if (actionSucceeded) {
          // 26 項：投降者不再是「仍在局內」的選民，進行中的停戰提議作廢。
          if (action?.kind === 'surrender' && room.ceasefireProposal && ceasefireProposalAfterMemberLeft(room.ceasefireProposal, seat.team)) this.cancelCeasefireProposal(room, '有玩家投降，停戰提議已取消；已生效的停戰不受影響。')
        }
        try { await this.persistRoom(room) } catch (error) {
          room.game.restoreCheckpoint(checkpointBefore)
          if (replayBefore || replayOverflowBefore) room.game.restoreReplayRecording(replayBefore, replayOverflowBefore)
          else room.game.disableReplayRecording()
          room.ceasefireProposal = ceasefireBefore
          room.actionDedup.restore(actionDedupBefore)
          throw error
        }
        if (actionSucceeded) {
          send(socket, { type: 'action-accepted', roundId: room.roundId, requestId, message: actionMessage })
          this.snapshot(room, seat, true)
        } else send(socket, { type: 'error', roundId: room.roundId, requestId, message: actionMessage })
      } else if (packet.type === 'chat' && typeof packet.text === 'string') {
        const text = packet.text.trim().slice(0, 240)
        if (!text) return
        const members = [...room.seats.values()].filter(member => member.socket?.readyState === WebSocket.OPEN)
        if (typeof packet.messageId === 'string' && packet.messageId.length > 128) {
          send(socket, { type: 'chat-error', message: '訊息識別碼無效，請重新送出。' })
          return
        }
        const messageId = typeof packet.messageId === 'string' ? packet.messageId : undefined
        const recipientTeam = Number.isInteger(packet.toTeam) ? packet.toTeam : undefined
        if (recipientTeam !== undefined && (recipientTeam === seat.team || !members.some(member => member.team === recipientTeam))) {
          send(socket, { type: 'chat-error', messageId, message: '收件人已離開房間，請重新選擇。' })
          return
        }
        const rate = room.chatRateLimit.consume(String(seat.team), Date.now())
        if (!rate.allowed) {
          send(socket, { type: 'chat-error', messageId, message: `聊天訊息送得太快，請等 ${Math.max(1, Math.ceil(rate.retryAfterMs / 1000))} 秒再傳。` })
          return
        }
        const privateRoutes = this.privateChatDeliveries.get(room.code)
        const now = Date.now()
        if (privateRoutes) for (const [id, route] of privateRoutes) if (now - route.createdAt > 5 * 60 * 1000) privateRoutes.delete(id)
        const existingPrivateRoute = messageId ? privateRoutes?.get(messageId) : undefined
        if (existingPrivateRoute && (recipientTeam !== existingPrivateRoute.recipientTeam || seat.team !== existingPrivateRoute.senderTeam)) {
          send(socket, { type: 'chat-error', messageId, message: '訊息識別碼已使用，請重新送出。' })
          return
        }
        if (recipientTeam !== undefined && (!messageId || messageId.length < 1)) {
          send(socket, { type: 'chat-error', messageId, message: '私訊識別碼無效，請重新送出。' })
          return
        }
        if (recipientTeam !== undefined) {
          const routes = privateRoutes ?? new Map()
          if (!routes.has(messageId)) routes.set(messageId, { senderTeam: seat.team, recipientTeam, createdAt: now, acked: false })
          while (routes.size > 500) routes.delete(routes.keys().next().value)
          if (!privateRoutes) this.privateChatDeliveries.set(room.code, routes)
        }
        const recipients = recipientTeam === undefined ? members : members.filter(member => member.team === seat.team || member.team === recipientTeam)
        const chat = { type: 'chat', messageId, team: seat.team, toTeam: recipientTeam, recipientCount: recipientTeam === undefined ? members.filter(member => member.team !== seat.team).length : 1, nickname: cleanPlayerNickname(seat.nickname, seat.team), text }
        for (const member of recipients) send(member.socket, chat)
      } else if (packet.type === 'chat-ack' && typeof packet.messageId === 'string' && packet.messageId.length <= 128) {
        const ack = { type: 'chat-ack', messageId: packet.messageId, team: seat.team }
        const privateRoute = this.privateChatDeliveries.get(room.code)?.get(packet.messageId)
        if (privateRoute) {
          if (privateRoute.recipientTeam !== seat.team || privateRoute.acked) return
          privateRoute.acked = true
          const sender = room.seats.get(privateRoute.senderTeam)
          if (sender?.socket?.readyState === WebSocket.OPEN) send(sender.socket, ack)
          return
        }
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
        await this.persistRoom(room)
      } else if (packet.type === 'ceasefire-vote' && room.started && room.ceasefireProposal && packet.proposalId === room.ceasefireProposal.id && packet.roundId === room.roundId) {
        const result = voteCeasefire(room.ceasefireProposal, seat.team, packet.yes === true)
        if (result.status === 'declined') this.cancelCeasefireProposal(room, result.message)
        else if (result.status === 'unanimous') this.activateCeasefire(room)
        else this.broadcastCeasefire(room, { type: 'ceasefire-progress', proposalId: room.ceasefireProposal.id, roundId: room.roundId, votes: room.ceasefireProposal.votes.length, total: room.ceasefireProposal.electorate.length })
        await this.persistRoom(room)
      } else if (packet.type === 'ceasefire-withdraw' && room.started && room.ceasefireProposal && packet.proposalId === room.ceasefireProposal.id && packet.roundId === room.roundId && room.ceasefireProposal.proposer === seat.team) {
        this.cancelCeasefireProposal(room, '提議者撤回停戰提議；戰局繼續。')
        await this.persistRoom(room)
      } else if (packet.type === 'ping') send(socket, { type: 'pong', nonce: packet.nonce, time: now })
      else if (packet.type === 'latency-report' && Number.isFinite(packet.milliseconds)) {
        seat.latency = Math.max(0, Math.min(60_000, Math.round(packet.milliseconds)))
        this.broadcastLobby(room)
      }
    } catch (error) { send(socket, { type: 'error', ...(error instanceof Error && typeof error.code === 'string' ? { code: error.code } : {}), message: error instanceof Error ? error.message : '訊息格式錯誤' }) }
  }
}
